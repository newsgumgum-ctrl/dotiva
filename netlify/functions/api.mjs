// DOTIVA — server za narudžbine (Netlify Functions + Netlify Blobs).
// Promenljive okruženja (Netlify → Site configuration → Environment variables):
//   ADMIN_PASSWORD  (obavezno) lozinka za admin panel
//   ADMIN_SECRET    (preporučeno) dug nasumičan tekst za potpis sesije
//   RESEND_API_KEY, MAIL_FROM, OWNER_EMAIL       (opciono) email potvrde
//   TELEGRAM_BOT_TOKEN, TELEGRAM_CHAT_ID          (opciono) obaveštenje o novoj narudžbini
import { getStore } from '@netlify/blobs';
import { computeTotals, validateCustomer, normalizePhone, byId, ORDER_STATUSES, formatMoney, COUNTRIES } from '../../js/shop-data.js';
import { COMPANY } from '../../js/config.js';

const env = (k) => (globalThis.Netlify && Netlify.env && Netlify.env.get(k)) || process.env[k] || '';
const json = (data, status = 200) => new Response(JSON.stringify(data), {
  status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
});
const orders = () => getStore({ name: 'orders', consistency: 'strong' });
const enc = new TextEncoder();
const ABC = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const rand = (n) => { const b = crypto.getRandomValues(new Uint8Array(n)); return [...b].map((x) => ABC[x % ABC.length]).join(''); };
const esc = (v) => String(v == null ? '' : v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const clip = (v, n) => String(v == null ? '' : v).trim().slice(0, n);

async function readJSON(req, max = 20000) {
  const text = await req.text();
  if (text.length > max) throw Object.assign(new Error('Zahtev je prevelik.'), { status: 413 });
  try { return JSON.parse(text || '{}'); } catch { throw Object.assign(new Error('Neispravan zahtev.'), { status: 400 }); }
}

// ---------- sesija admina (HMAC) ----------
async function hmac(data) {
  const secret = env('ADMIN_SECRET') || env('ADMIN_PASSWORD');
  const key = await crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const sig = await crypto.subtle.sign('HMAC', key, enc.encode(data));
  return btoa(String.fromCharCode(...new Uint8Array(sig))).replace(/[+/=]/g, (c) => ({ '+': '-', '/': '_', '=': '' }[c]));
}
function safeEqual(a, b) {
  a = String(a); b = String(b);
  let diff = a.length ^ b.length;
  for (let i = 0; i < Math.max(a.length, b.length); i++) diff |= (a.charCodeAt(i) || 0) ^ (b.charCodeAt(i) || 0);
  return diff === 0;
}
async function makeToken() {
  const exp = Date.now() + 12 * 3600 * 1000;
  return `${exp}.${await hmac('admin:' + exp)}`;
}
async function isAdmin(req) {
  if (!env('ADMIN_PASSWORD')) return false;
  const h = req.headers.get('authorization') || '';
  const tok = h.replace(/^Bearer\s+/i, '');
  const [exp, sig] = tok.split('.');
  if (!exp || !sig || Number(exp) < Date.now()) return false;
  return safeEqual(sig, await hmac('admin:' + exp));
}

// ---------- ograničenje broja zahteva ----------
async function tooMany(context, bucket, limit, windowMin) {
  try {
    const ip = (context && context.ip) || 'x';
    const slot = Math.floor(Date.now() / (windowMin * 60000));
    const store = getStore({ name: 'ratelimit' });
    const key = `${bucket}:${ip}:${slot}`;
    const n = Number((await store.get(key)) || 0) + 1;
    await store.set(key, String(n));
    return n > limit;
  } catch { return false; }
}

// ---------- obaveštenja ----------
async function withTimeout(p, ms = 4000) { return Promise.race([p, new Promise((r) => setTimeout(r, ms))]); }

async function telegram(text) {
  const token = env('TELEGRAM_BOT_TOKEN'), chat = env('TELEGRAM_CHAT_ID');
  if (!token || !chat) return;
  await withTimeout(fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ chat_id: chat, text, parse_mode: 'HTML', disable_web_page_preview: true }),
  }).catch(() => {}));
}

async function mail(to, subject, html) {
  const key = env('RESEND_API_KEY'), from = env('MAIL_FROM');
  if (!key || !from || !to) return false;
  const r = await withTimeout(fetch('https://api.resend.com/emails', {
    method: 'POST', headers: { 'content-type': 'application/json', authorization: `Bearer ${key}` },
    body: JSON.stringify({ from, to: [to], subject, html }),
  }).catch(() => null));
  return !!(r && r.ok);
}

function orderTable(o) {
  const m = (v) => formatMoney(v, o.currency);
  return `<table style="width:100%;border-collapse:collapse;font-size:14px">${o.items.map((l) => `<tr><td style="padding:6px 0;border-bottom:1px solid #eee">${esc(l.name)} × ${l.qty}</td><td style="text-align:right;border-bottom:1px solid #eee">${m(l.total)}</td></tr>`).join('')}
    ${o.discount ? `<tr><td style="padding:6px 0">Popust ${Math.round(o.discountRate * 100)}%</td><td style="text-align:right">−${m(o.discount)}</td></tr>` : ''}
    <tr><td style="padding:6px 0">Dostava</td><td style="text-align:right">${o.shipping ? m(o.shipping) : 'besplatna'}</td></tr>
    <tr><td style="padding:8px 0;font-weight:700">Ukupno za plaćanje pouzećem</td><td style="text-align:right;font-weight:700">${m(o.total)}</td></tr></table>`;
}

function customerEmail(o, site) {
  const C = COMPANY, c = o.customer;
  return `<div style="font-family:Arial,sans-serif;color:#17162A;max-width:560px;margin:auto;line-height:1.5">
    <h2 style="margin:0 0 6px">Hvala, ${esc(c.name.split(' ')[0])}! Narudžbina ${esc(o.id)} je primljena.</h2>
    <p>Ovo je potvrda prijema tvoje narudžbine. Javićemo se pozivom ili SMS-om na ${esc(c.phone)} da potvrdimo adresu, a zatim šaljemo paket.</p>
    ${orderTable(o)}
    <p><b>Adresa isporuke:</b><br>${esc(c.name)}<br>${esc(c.street)}<br>${esc(c.zip)} ${esc(c.city)}, ${esc((COUNTRIES[o.country] || {}).name || '')}</p>
    <p><b>Plaćanje:</b> pouzećem, kuriru pri preuzimanju.</p>
    <p><b>Pravo na odustanak:</b> u roku od 14 dana od prijema (u BiH 15 dana) možeš odustati od neotvorenih kesica bez navođenja razloga. Iz higijenskih razloga otvorena kesica se ne može vratiti. Izjavu pošalji na ${esc(C.email)}. Uslovi kupovine i obrazac za odustanak: <a href="${site}/#/uslovi">${site}/#/uslovi</a> · <a href="${site}/#/odustanak">${site}/#/odustanak</a></p>
    <p style="font-size:12px;color:#666">Prodavac: ${esc(C.legalName)}, ${esc(C.address)}, PIB ${esc(C.pib)}, MB ${esc(C.mb)}. DOTIVA flasteri su kozmetički proizvodi.</p></div>`;
}

function publicOrder(o, withKey) {
  const { adminNote, ...rest } = o;
  if (!withKey) delete rest.key;
  return rest;
}

// ---------- rute ----------
async function createOrder(req, context) {
  if (await tooMany(context, 'order', 8, 10)) return json({ ok: false, error: 'Previše pokušaja. Sačekaj nekoliko minuta.' }, 429);
  const body = await readJSON(req);
  if (body.website) return json({ ok: true, order: { id: 'DTV-' + rand(5), total: 0, currency: 'RSD', items: [], customer: {} } });
  const country = COUNTRIES[body.country] ? body.country : 'RS';
  const totals = computeTotals(Array.isArray(body.items) ? body.items.slice(0, 20) : [], country);
  if (!totals.lines.length) return json({ ok: false, error: 'Korpa je prazna.' }, 400);
  const raw = body.customer || {};
  const errors = validateCustomer(raw, country);
  if (Object.keys(errors).length) return json({ ok: false, error: 'Proveri podatke.', errors }, 400);
  if (body.consent !== true) return json({ ok: false, error: 'Potrebno je prihvatiti uslove kupovine.' }, 400);
  const customer = {
    name: clip(raw.name, 80), phone: normalizePhone(clip(raw.phone, 20), country), email: clip(raw.email, 120).toLowerCase(),
    street: clip(raw.street, 120), city: clip(raw.city, 60), zip: clip(raw.zip, 5), note: clip(raw.note, 300),
  };
  const src = body.source && typeof body.source === 'object' ? body.source : {};
  const source = Object.fromEntries(Object.entries(src).slice(0, 10).map(([k, v]) => [clip(k, 30), clip(v, 200)]));
  const store = orders();
  let id = 'DTV-' + rand(5);
  for (let i = 0; i < 3 && (await store.get(id)); i++) id = 'DTV-' + rand(5);
  const now = new Date().toISOString();
  const order = {
    id, key: rand(16), createdAt: now, status: 'nova', country, currency: totals.currency, customer,
    items: totals.lines, subtotal: totals.subtotal, discountRate: totals.discountRate, discount: totals.discount,
    shipping: totals.shipping, total: totals.total, payment: 'pouzece', consent: { terms: true, at: now },
    source, tracking: '', adminNote: '', history: [{ at: now, status: 'nova', by: 'kupac' }],
  };
  await store.setJSON(id, order);
  const site = new URL(req.url).origin;
  const m = (v) => formatMoney(v, order.currency);
  const sent = await mail(customer.email, `DOTIVA · potvrda narudžbine ${id}`, customerEmail(order, site));
  order.emailSent = !!sent;
  await Promise.all([
    telegram(`🟡 <b>Nova narudžbina ${id}</b>\n${esc(customer.name)} · ${esc(customer.city)}\n${order.items.map((l) => `${esc(l.name)} ×${l.qty}`).join(', ')}\n<b>${m(order.total)}</b> pouzećem\n📞 ${esc(customer.phone)}\n${site}/admin/`),
    env('OWNER_EMAIL') ? mail(env('OWNER_EMAIL'), `Nova narudžbina ${id} · ${m(order.total)}`, `<p>${esc(customer.name)}, ${esc(customer.phone)}</p>${orderTable(order)}<p><a href="${site}/admin/">Otvori admin panel</a></p>`) : null,
  ]);
  if (sent) await store.setJSON(id, order);
  return json({ ok: true, order: publicOrder(order, true) });
}

async function addon(req, context) {
  if (await tooMany(context, 'addon', 10, 10)) return json({ ok: false, error: 'Previše pokušaja.' }, 429);
  const { id, key, productId } = await readJSON(req, 2000);
  const p = byId(productId);
  if (!p) return json({ ok: false, error: 'Nepoznat proizvod.' }, 400);
  const store = orders();
  const o = await store.get(String(id || ''), { type: 'json' });
  if (!o || !key || !safeEqual(o.key, key)) return json({ ok: false, error: 'Narudžbina nije pronađena.' }, 404);
  if (o.status !== 'nova' || Date.now() - new Date(o.createdAt).getTime() > 2 * 3600 * 1000) {
    return json({ ok: false, error: 'Paket je već u pripremi. Piši nam i dodaćemo ručno.' }, 409);
  }
  const items = o.items.map((l) => ({ id: l.id, qty: l.qty }));
  const ex = items.find((l) => l.id === productId);
  if (ex) ex.qty = Math.min(20, ex.qty + 1); else items.push({ id: productId, qty: 1 });
  const t = computeTotals(items, o.country);
  const now = new Date().toISOString();
  Object.assign(o, { items: t.lines, subtotal: t.subtotal, discountRate: t.discountRate, discount: t.discount, shipping: t.shipping, total: t.total, updatedAt: now });
  o.history = [...(o.history || []), { at: now, status: o.status, by: 'kupac', note: 'dodao ' + p.name }];
  await store.setJSON(o.id, o);
  await telegram(`➕ <b>${o.id}</b>: kupac je dodao ${esc(p.name)}. Novi iznos: <b>${formatMoney(o.total, o.currency)}</b>`);
  return json({ ok: true, order: publicOrder(o, false) });
}

async function login(req, context) {
  if (!env('ADMIN_PASSWORD')) return json({ error: 'Admin lozinka nije podešena. Dodaj ADMIN_PASSWORD u Netlify podešavanjima.' }, 500);
  if (await tooMany(context, 'login', 10, 15)) return json({ error: 'Previše pokušaja. Sačekaj 15 minuta.' }, 429);
  const { password } = await readJSON(req, 2000);
  if (!safeEqual(password || '', env('ADMIN_PASSWORD'))) {
    await new Promise((r) => setTimeout(r, 600));
    return json({ error: 'Pogrešna lozinka.' }, 401);
  }
  return json({ token: await makeToken() });
}

async function adminOrders(req) {
  if (!(await isAdmin(req))) return json({ error: 'Prijavi se ponovo.' }, 401);
  const store = orders();
  if (req.method === 'GET') {
    const { blobs } = await store.list();
    const list = (await Promise.all(blobs.map((b) => store.get(b.key, { type: 'json' })))).filter(Boolean);
    list.sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
    return json({ orders: list.map((o) => { const { key, ...r } = o; return r; }) });
  }
  if (req.method === 'PATCH') {
    const { id, status, tracking, adminNote } = await readJSON(req, 6000);
    const o = await store.get(String(id || ''), { type: 'json' });
    if (!o) return json({ error: 'Narudžbina nije pronađena.' }, 404);
    const now = new Date().toISOString();
    if (status && status !== o.status) {
      if (!ORDER_STATUSES.some((s) => s.id === status)) return json({ error: 'Nepoznat status.' }, 400);
      o.status = status;
      o.history = [...(o.history || []), { at: now, status, by: 'admin' }];
    }
    if (typeof tracking === 'string') o.tracking = clip(tracking, 80);
    if (typeof adminNote === 'string') o.adminNote = clip(adminNote, 2000);
    o.updatedAt = now;
    await store.setJSON(o.id, o);
    const { key, ...r } = o;
    return json({ order: r });
  }
  return json({ error: 'Metoda nije dozvoljena.' }, 405);
}

export default async (req, context) => {
  const path = new URL(req.url).pathname.replace(/\/+$/, '');
  try {
    if (path === '/api/health') return json({ ok: true, admin: !!env('ADMIN_PASSWORD'), email: !!env('RESEND_API_KEY') });
    if (path === '/api/orders' && req.method === 'POST') return await createOrder(req, context);
    if (path === '/api/orders/addon' && req.method === 'POST') return await addon(req, context);
    if (path === '/api/admin/login' && req.method === 'POST') return await login(req, context);
    if (path === '/api/admin/orders') return await adminOrders(req);
    return json({ ok: false, error: 'Nije pronađeno.' }, 404);
  } catch (e) {
    console.error(e);
    return json({ ok: false, error: e.status ? e.message : 'Greška na serveru. Pokušaj ponovo.' }, e.status || 500);
  }
};

export const config = { path: ['/api/health', '/api/orders', '/api/orders/addon', '/api/admin/login', '/api/admin/orders'] };
