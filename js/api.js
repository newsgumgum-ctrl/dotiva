// DOTIVA — veza sa serverom za narudžbine.
// Na Netlify-ju koristi /api/* funkcije. Kad server nije dostupan (pregled,
// otvaranje fajla sa diska), radi u DEMO režimu: narudžbine se čuvaju samo u
// ovom pregledaču, da bi ceo tok kupovine i admin panel mogli da se isprobaju.
import { computeTotals, validateCustomer, normalizePhone } from './shop-data.js';
import { DEMO_ADMIN_PASSWORD } from './config.js';

const LS_ORDERS = 'dotiva.demo.orders';
let modePromise = null;

function safeGet(key, fallback) {
  try { const v = localStorage.getItem(key); return v ? JSON.parse(v) : fallback; } catch { return fallback; }
}
function safeSet(key, value) {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* privatni režim */ }
}

export function getMode() {
  if (!modePromise) {
    modePromise = (async () => {
      if (location.protocol === 'file:') return 'demo';
      try {
        const ctrl = new AbortController();
        const t = setTimeout(() => ctrl.abort(), 2500);
        const r = await fetch('/api/health', { signal: ctrl.signal, cache: 'no-store' });
        clearTimeout(t);
        if (!r.ok) return 'demo';
        const j = await r.json().catch(() => null);
        return j && j.ok ? 'server' : 'demo';
      } catch { return 'demo'; }
    })();
  }
  return modePromise;
}

export function makeOrderId() {
  const abc = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let s = '';
  const rnd = (crypto && crypto.getRandomValues) ? crypto.getRandomValues(new Uint32Array(5)) : Array.from({ length: 5 }, () => Math.random() * 1e9);
  for (let i = 0; i < 5; i++) s += abc[rnd[i] % abc.length];
  return 'DTV-' + s;
}

function buildDemoOrder(payload) {
  const totals = computeTotals(payload.items, payload.country);
  const now = new Date().toISOString();
  return {
    id: makeOrderId(), key: makeOrderId().slice(4) + makeOrderId().slice(4), createdAt: now, status: 'nova', demo: true,
    country: totals.country, currency: totals.currency,
    customer: { ...payload.customer, phone: normalizePhone(payload.customer.phone, payload.country) },
    items: totals.lines, subtotal: totals.subtotal, discountRate: totals.discountRate,
    discount: totals.discount, shipping: totals.shipping, total: totals.total,
    payment: 'pouzece', source: payload.source || {}, tracking: '', adminNote: '',
    history: [{ at: now, status: 'nova', by: 'kupac' }],
  };
}

export async function placeOrder(payload) {
  const mode = await getMode();
  if (mode === 'server') {
    const r = await fetch('/api/orders', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload),
    });
    const j = await r.json().catch(() => ({ ok: false, error: 'Server nije odgovorio.' }));
    if (!r.ok || !j.ok) throw Object.assign(new Error(j.error || 'Narudžbina nije poslata.'), { errors: j.errors });
    return j.order;
  }
  const errors = validateCustomer(payload.customer, payload.country);
  if (Object.keys(errors).length) throw Object.assign(new Error('Proveri podatke.'), { errors });
  const order = buildDemoOrder(payload);
  if (!order.items.length) throw new Error('Korpa je prazna.');
  const all = safeGet(LS_ORDERS, []);
  all.unshift(order);
  safeSet(LS_ORDERS, all.slice(0, 500));
  await new Promise((r) => setTimeout(r, 700));
  return order;
}

// Dodavanje proizvoda u istu pošiljku sa stranice zahvalnosti (dok je narudžbina „nova“).
export async function addToOrder(id, key, productId) {
  const mode = await getMode();
  if (mode === 'server') {
    const r = await fetch('/api/orders/addon', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id, key, productId }),
    });
    const j = await r.json().catch(() => ({}));
    if (!r.ok || !j.ok) throw new Error(j.error || 'Dodavanje nije uspelo.');
    return j.order;
  }
  const all = safeGet(LS_ORDERS, []);
  const o = all.find((x) => x.id === id && x.key === key);
  if (!o) throw new Error('Narudžbina nije pronađena.');
  if (o.status !== 'nova') throw new Error('Paket je već u pripremi. Piši nam i dodaćemo ručno.');
  const items = o.items.map((l) => ({ id: l.id, qty: l.qty }));
  const ex = items.find((l) => l.id === productId);
  if (ex) ex.qty += 1; else items.push({ id: productId, qty: 1 });
  const t = computeTotals(items, o.country);
  Object.assign(o, { items: t.lines, subtotal: t.subtotal, discountRate: t.discountRate, discount: t.discount, shipping: t.shipping, total: t.total, updatedAt: new Date().toISOString() });
  o.history = [...(o.history || []), { at: o.updatedAt, status: o.status, by: 'kupac', note: 'dodao ' + productId }];
  safeSet(LS_ORDERS, all);
  return o;
}

// ---------- admin ----------
const TOKEN_KEY = 'dotiva.admin.token';

export async function adminLogin(password) {
  const mode = await getMode();
  if (mode === 'server') {
    const r = await fetch('/api/admin/login', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ password }),
    });
    const j = await r.json().catch(() => ({}));
    if (!r.ok || !j.token) throw new Error(j.error || 'Pogrešna lozinka.');
    sessionStorage.setItem(TOKEN_KEY, j.token);
    return true;
  }
  if (password !== DEMO_ADMIN_PASSWORD) throw new Error('Pogrešna lozinka.');
  sessionStorage.setItem(TOKEN_KEY, 'demo');
  return true;
}

export function adminLogout() { sessionStorage.removeItem(TOKEN_KEY); }
export function hasAdminToken() { return !!sessionStorage.getItem(TOKEN_KEY); }

async function authed(path, opts = {}) {
  const token = sessionStorage.getItem(TOKEN_KEY);
  const r = await fetch(path, {
    ...opts,
    headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token, ...(opts.headers || {}) },
    cache: 'no-store',
  });
  if (r.status === 401) { adminLogout(); throw Object.assign(new Error('Sesija je istekla.'), { auth: true }); }
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error || 'Greška na serveru.');
  return j;
}

export async function adminListOrders() {
  const mode = await getMode();
  if (mode === 'server') return (await authed('/api/admin/orders')).orders || [];
  return safeGet(LS_ORDERS, []);
}

export async function adminUpdateOrder(id, patch) {
  const mode = await getMode();
  if (mode === 'server') {
    return (await authed('/api/admin/orders', { method: 'PATCH', body: JSON.stringify({ id, ...patch }) })).order;
  }
  const all = safeGet(LS_ORDERS, []);
  const o = all.find((x) => x.id === id);
  if (!o) throw new Error('Narudžbina nije pronađena.');
  const now = new Date().toISOString();
  if (patch.status && patch.status !== o.status) {
    o.status = patch.status;
    o.history = [...(o.history || []), { at: now, status: patch.status, by: 'admin' }];
  }
  if (typeof patch.tracking === 'string') o.tracking = patch.tracking.slice(0, 80);
  if (typeof patch.adminNote === 'string') o.adminNote = patch.adminNote.slice(0, 2000);
  o.updatedAt = now;
  safeSet(LS_ORDERS, all);
  return o;
}

export async function adminDeleteDemoOrders() {
  safeSet(LS_ORDERS, []);
}
