// DOTIVA — admin panel za narudžbine.
import { ORDER_STATUSES, COUNTRIES, byId, formatMoney } from '../js/shop-data.js';
import { COMPANY } from '../js/config.js';
import { getMode, adminLogin, adminLogout, hasAdminToken, adminListOrders, adminUpdateOrder } from '../js/api.js';

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = (v) => String(v == null ? '' : v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const ST = Object.fromEntries(ORDER_STATUSES.map((s) => [s.id, s]));
const DAY = 86400000;

let orders = [];
let filter = { q: '', status: '', range: 'all', country: '' };
let openId = null;
let knownIds = null;
let mode = 'demo';

const fmtTime = (iso) => {
  const d = new Date(iso);
  return d.toLocaleString('sr-Latn-RS', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
};
const sumByCur = (list) => {
  const m = {};
  list.forEach((o) => { m[o.currency] = (m[o.currency] || 0) + (Number(o.total) || 0); });
  const parts = Object.entries(m).sort((a, b) => (a[0] === 'RSD' ? -1 : 1)).map(([c, v]) => formatMoney(v, c));
  return parts.length ? parts.join(' + ') : formatMoney(0, 'RSD');
};
const counted = (o) => !['otkazana', 'vracena'].includes(o.status);

function toast(t) { const el = $('[data-toast]'); el.textContent = t; el.classList.add('show'); setTimeout(() => el.classList.remove('show'), 2200); }

// ---------- prijava ----------
async function init() {
  mode = await getMode();
  if (!hasAdminToken()) return showLogin();
  showApp();
}
function showLogin() {
  $('[data-app]').hidden = true; $('[data-login]').hidden = false;
  $('[data-demo-hint]').hidden = mode !== 'demo';
  $('[data-login-form] input').focus();
}
$('[data-login-form]').addEventListener('submit', async (e) => {
  e.preventDefault();
  const err = $('[data-login-err]'); err.hidden = true;
  const btn = e.target.querySelector('button'); btn.disabled = true;
  try { await adminLogin(e.target.password.value); e.target.reset(); showApp(); }
  catch (x) { err.hidden = false; err.textContent = x.message; }
  finally { btn.disabled = false; }
});
function showApp() {
  $('[data-login]').hidden = true; $('[data-app]').hidden = false;
  const m = $('[data-mode]');
  m.textContent = mode === 'demo' ? 'Demo · samo ovaj pregledač' : 'Server · uživo';
  m.classList.toggle('demo', mode === 'demo');
  load();
}
$('[data-logout]').addEventListener('click', () => { adminLogout(); showLogin(); });

// ---------- podaci ----------
async function load(silent) {
  try {
    const list = await adminListOrders();
    list.sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
    if (knownIds && silent) {
      const fresh = list.filter((o) => !knownIds.has(o.id));
      if (fresh.length) { chime(); toast(`Nova narudžbina: ${fresh[0].id}`); document.title = `(${fresh.length}) DOTIVA · Admin`; }
    }
    knownIds = new Set(list.map((o) => o.id));
    orders = list;
    $('[data-updated]').textContent = 'Osveženo ' + new Date().toLocaleTimeString('sr-Latn-RS', { hour: '2-digit', minute: '2-digit' });
    render();
    if (openId) renderDetail(openId);
  } catch (e) {
    if (e.auth) return showLogin();
    toast(e.message || 'Greška pri učitavanju');
  }
}
setInterval(() => { if (!document.hidden && !$('[data-app]').hidden) load(true); }, 30000);
document.addEventListener('visibilitychange', () => { if (!document.hidden) document.title = 'DOTIVA · Admin'; });

function chime() {
  try {
    const ac = new (window.AudioContext || window.webkitAudioContext)();
    [660, 990].forEach((f, i) => {
      const o = ac.createOscillator(), g = ac.createGain();
      o.frequency.value = f; o.type = 'sine';
      g.gain.setValueAtTime(0.0001, ac.currentTime + i * 0.14);
      g.gain.exponentialRampToValueAtTime(0.2, ac.currentTime + i * 0.14 + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + i * 0.14 + 0.3);
      o.connect(g).connect(ac.destination); o.start(ac.currentTime + i * 0.14); o.stop(ac.currentTime + i * 0.14 + 0.32);
    });
  } catch { /* */ }
}

function phoneKey(p) { return String(p || '').replace(/\D/g, '').slice(-8); }
function historyFor(o) {
  const k = phoneKey(o.customer.phone);
  const same = orders.filter((x) => x.id !== o.id && phoneKey(x.customer.phone) === k);
  return { count: same.length, refused: same.filter((x) => x.status === 'vracena').length, delivered: same.filter((x) => x.status === 'isporucena').length };
}

function filtered() {
  const q = filter.q.trim().toLowerCase();
  const now = Date.now();
  return orders.filter((o) => {
    if (filter.status && o.status !== filter.status) return false;
    if (filter.country && o.country !== filter.country) return false;
    if (filter.range !== 'all') {
      const days = +filter.range;
      const start = days === 1 ? new Date().setHours(0, 0, 0, 0) : now - days * DAY;
      if (new Date(o.createdAt).getTime() < start) return false;
    }
    if (q) {
      const hay = [o.id, o.customer.name, o.customer.phone, o.customer.email, o.customer.city, o.tracking].join(' ').toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
}

// ---------- prikaz ----------
function render() {
  const today = new Date().setHours(0, 0, 0, 0);
  const valid = orders.filter(counted);
  const todays = valid.filter((o) => new Date(o.createdAt).getTime() >= today);
  const week = valid.filter((o) => new Date(o.createdAt).getTime() >= Date.now() - 7 * DAY);
  const rsd = valid.filter((o) => o.currency === 'RSD');
  const aov = rsd.length ? rsd.reduce((a, o) => a + o.total, 0) / rsd.length : 0;
  const fresh = orders.filter((o) => o.status === 'nova').length;
  const shipped = orders.filter((o) => o.status === 'poslata').length;
  const done = orders.filter((o) => ['isporucena', 'vracena'].includes(o.status));
  const refusal = done.length ? Math.round((done.filter((o) => o.status === 'vracena').length / done.length) * 100) : 0;
  $('[data-kpis]').innerHTML = `
    <div class="kpi hot"><span>Za obradu</span><b>${fresh}</b><small>novih narudžbina</small></div>
    <div class="kpi"><span>Danas</span><b>${todays.length}</b><small>${sumByCur(todays)}</small></div>
    <div class="kpi"><span>7 dana</span><b>${week.length}</b><small>${sumByCur(week)}</small></div>
    <div class="kpi"><span>Ukupno</span><b>${valid.length}</b><small>${sumByCur(valid)}</small></div>
    <div class="kpi"><span>Prosečna korpa</span><b>${formatMoney(aov, 'RSD')}</b><small>Srbija, bez otkazanih</small></div>
    <div class="kpi"><span>Na putu · odbijeno</span><b>${shipped} · ${refusal}%</b><small>u poslatim / odbijenih paketa</small></div>`;

  const counts = Object.fromEntries(ORDER_STATUSES.map((s) => [s.id, 0]));
  orders.forEach((o) => { counts[o.status] = (counts[o.status] || 0) + 1; });
  $('[data-status-chips]').innerHTML = `<button class="chip ${!filter.status ? 'on' : ''}" data-st="">Sve <em>${orders.length}</em></button>` +
    ORDER_STATUSES.map((s) => `<button class="chip ${filter.status === s.id ? 'on' : ''}" data-st="${s.id}" style="--c:${s.color}"><i></i>${s.label} <em>${counts[s.id] || 0}</em></button>`).join('');

  const list = filtered();
  $('[data-rows]').innerHTML = list.map((o) => {
    const h = historyFor(o);
    const dots = o.items.flatMap((l) => Array.from({ length: Math.min(l.qty, 6) }, () => `<i style="--c:${(byId(l.id) || {}).color || '#ccc'}"></i>`)).join('');
    const n = o.items.reduce((a, l) => a + l.qty, 0);
    return `<tr data-open="${esc(o.id)}" class="${o.status === 'nova' ? 'new' : ''}">
      <td><span class="oid">${esc(o.id)}</span></td>
      <td>${fmtTime(o.createdAt)}</td>
      <td><b>${esc(o.customer.name)}</b>${h.refused ? `<span class="flag">odbio ${h.refused}×</span>` : h.delivered ? '<span class="flag ok">vraća se</span>' : ''}<br><span class="muted small">${esc(o.customer.city)} · ${esc((COUNTRIES[o.country] || {}).name || o.country)}</span></td>
      <td>${esc(o.customer.phone)}</td>
      <td><span class="items">${dots}</span> <span class="muted small">${n} kom</span></td>
      <td class="r"><b>${formatMoney(o.total, o.currency)}</b></td>
      <td><span class="pill" style="--c:${(ST[o.status] || {}).color}">${esc((ST[o.status] || {}).label || o.status)}</span></td>
    </tr>`;
  }).join('');
  $('[data-empty]').hidden = list.length > 0;
  if (!orders.length) $('[data-empty] h2').textContent = 'Još nema narudžbina';
  else if (!list.length) $('[data-empty] h2').textContent = 'Nema narudžbina za ovaj filter';

  // po ritualu
  const per = {};
  valid.forEach((o) => o.items.forEach((l) => { per[l.id] = (per[l.id] || 0) + l.qty; }));
  const max = Math.max(1, ...Object.values(per));
  $('[data-by-product]').innerHTML = Object.keys(per).length
    ? Object.entries(per).sort((a, b) => b[1] - a[1]).map(([id, q]) => { const p = byId(id) || { name: id, color: '#ccc' }; return `<div class="bar"><span>${esc(p.name)}</span><span class="track"><i style="width:${(q / max) * 100}%;--c:${p.color}"></i></span><span class="r">${q} kom</span></div>`; }).join('')
    : '<p class="muted">Pojaviće se kad stignu prve narudžbine.</p>';

  // podsetnik za ponovnu kupovinu
  const rem = orders.filter((o) => {
    if (o.status !== 'isporucena') return false;
    const ts = new Date((o.history || []).filter((h) => h.status === 'isporucena').pop()?.at || o.updatedAt || o.createdAt).getTime();
    const age = (Date.now() - ts) / DAY;
    return age >= 25 && age <= 35 && !o.reminded;
  });
  $('[data-reminders]').innerHTML = rem.length
    ? rem.map((o) => `<div class="rem"><span><b>${esc(o.customer.name)}</b> · ${esc(o.items.map((l) => (byId(l.id) || {}).name).join(', '))}</span><a class="btn sm" href="${smsLink(o, true)}">SMS podsetnik</a></div>`).join('')
    : '<p class="muted">Kupci kojima uskoro ističe kesica od 30 dana pojaviće se ovde, sa dugmetom za SMS.</p>';
}

function smsLink(o, reminder) {
  const first = String(o.customer.name || '').split(/\s+/)[0];
  const body = reminder
    ? `Zdravo ${first}! Tvoja DOTIVA kesica od 30 flastera je pri kraju. Za novu porudžbinu: https://${COMPANY.domain} 💛`
    : `Zdravo ${first}, ovde DOTIVA. Potvrđujemo narudžbinu ${o.id} na iznos ${formatMoney(o.total, o.currency)}, adresa: ${o.customer.street}, ${o.customer.city}. Odgovori sa DA za potvrdu. Hvala!`;
  return `sms:${o.customer.phone}?&body=${encodeURIComponent(body)}`;
}

function renderDetail(id) {
  const o = orders.find((x) => x.id === id); if (!o) return closeDetail();
  const c = o.customer;
  const h = historyFor(o);
  const cur = o.currency;
  const viber = `viber://chat?number=${encodeURIComponent(c.phone)}`;
  $('[data-detail]').innerHTML = `
    <div class="d-head">
      <div><h2>${esc(o.id)}</h2><p class="muted small" style="margin:6px 0 0">${fmtTime(o.createdAt)} · ${esc((COUNTRIES[o.country] || {}).name || o.country)} · pouzećem${o.demo ? ' · demo' : ''}</p></div>
      <button class="btn" data-close>✕</button>
    </div>
    <div class="card"><h4>Status</h4>
      <div class="pipeline">${ORDER_STATUSES.map((s) => `<button data-set-status="${s.id}" class="${o.status === s.id ? 'on' : ''}" style="--c:${s.color}"><i></i>${s.label}</button>`).join('')}</div>
    </div>
    <div class="card"><h4>Kupac ${h.refused ? `<span class="flag">ranije odbio paket ${h.refused}×</span>` : h.count ? `<span class="flag ok">${h.count} ranijih narudžbina</span>` : ''}</h4>
      <dl class="kv">
        <dt>Ime</dt><dd>${esc(c.name)}</dd>
        <dt>Telefon</dt><dd><a href="tel:${esc(c.phone)}">${esc(c.phone)}</a></dd>
        <dt>Email</dt><dd><a href="mailto:${esc(c.email)}">${esc(c.email)}</a></dd>
        <dt>Adresa</dt><dd>${esc(c.street)}<br>${esc(c.zip)} ${esc(c.city)}</dd>
        ${c.note ? `<dt>Napomena</dt><dd>${esc(c.note)}</dd>` : ''}
        ${o.source && (o.source.utm_source || o.source.referrer) ? `<dt>Izvor</dt><dd class="muted small">${esc([o.source.utm_source, o.source.utm_campaign, o.source.referrer].filter(Boolean).join(' · '))}</dd>` : ''}
      </dl>
      <div class="actions">
        <a class="btn sm" href="tel:${esc(c.phone)}">📞 Pozovi</a>
        <a class="btn sm" href="${viber}">Viber</a>
        <a class="btn sm" href="${smsLink(o)}">SMS potvrda</a>
        <button class="btn sm" data-copy>Kopiraj adresu</button>
        <button class="btn sm" data-print>Štampaj otpremnicu</button>
      </div>
    </div>
    <div class="card"><h4>Stavke</h4>
      <table class="lines">
        ${o.items.map((l) => `<tr><td><span class="items"><i style="--c:${(byId(l.id) || {}).color}"></i></span> ${esc(l.name)} × ${l.qty}</td><td>${formatMoney(l.total, cur)}</td></tr>`).join('')}
        ${o.discount ? `<tr><td>Popust ${Math.round(o.discountRate * 100)}%</td><td>−${formatMoney(o.discount, cur)}</td></tr>` : ''}
        <tr><td>Dostava</td><td>${o.shipping ? formatMoney(o.shipping, cur) : 'besplatna'}</td></tr>
        <tr class="tot"><td>Otkupnina (pouzeće)</td><td>${formatMoney(o.total, cur)}</td></tr>
      </table>
    </div>
    <div class="card"><h4>Kurir i beleška</h4>
      <label class="fld"><span>Broj pošiljke</span><input data-tracking value="${esc(o.tracking || '')}" placeholder="npr. DE123456789"></label>
      <label class="fld" style="margin-top:10px"><span>Interna beleška</span><textarea data-note rows="3" placeholder="Potvrđeno telefonom, dostava posle 17h…">${esc(o.adminNote || '')}</textarea></label>
      <div class="actions"><button class="btn solid" style="height:40px" data-save>Sačuvaj</button></div>
    </div>
    <div class="card"><h4>Istorija</h4><ul class="hist">${(o.history || []).map((x) => `<li>${fmtTime(x.at)} · ${esc((ST[x.status] || {}).label || x.status)}${x.by ? ' · ' + esc(x.by) : ''}${x.note ? ' · ' + esc(x.note) : ''}</li>`).join('')}</ul></div>`;
}
function openDetail(id) {
  openId = id; renderDetail(id);
  $('[data-drawer]').classList.add('open'); $('[data-drawer]').setAttribute('aria-hidden', 'false'); $('[data-scrim]').hidden = false;
}
function closeDetail() {
  openId = null; $('[data-drawer]').classList.remove('open'); $('[data-drawer]').setAttribute('aria-hidden', 'true'); $('[data-scrim]').hidden = true;
}

async function update(id, patch, msg) {
  try {
    const upd = await adminUpdateOrder(id, patch);
    const i = orders.findIndex((o) => o.id === id); if (i >= 0) orders[i] = upd;
    render(); if (openId === id) renderDetail(id);
    toast(msg || 'Sačuvano');
  } catch (e) { if (e.auth) return showLogin(); toast(e.message || 'Greška'); }
}

function printSlip(o) {
  const c = o.customer, C = COMPANY;
  const w = window.open('', '_blank', 'width=720,height=900');
  if (!w) return toast('Dozvoli iskačuće prozore za štampu.');
  const rows = o.items.map((l) => `<tr><td>${esc(l.name)}</td><td style="text-align:center">${l.qty}</td><td style="text-align:right">${formatMoney(l.total, o.currency)}</td></tr>`).join('');
  w.document.write(`<!DOCTYPE html><html lang="sr-Latn"><head><meta charset="utf-8"><title>Otpremnica ${esc(o.id)}</title>
    <style>body{font:14px/1.45 system-ui,sans-serif;color:#17162A;padding:28px;max-width:640px;margin:auto}h1{font-size:22px;margin:0}table{width:100%;border-collapse:collapse;margin-top:14px}td,th{border-bottom:1px solid #ddd;padding:7px 4px;text-align:left}.box{border:2px solid #17162A;border-radius:10px;padding:12px 14px;margin-top:14px}.big{font-size:22px;font-weight:800}.grid{display:grid;grid-template-columns:1fr 1fr;gap:14px}small{color:#666}</style></head><body>
    <div style="display:flex;justify-content:space-between;align-items:flex-end"><h1>DOTIVA · Otpremnica</h1><b>${esc(o.id)}</b></div>
    <small>${new Date(o.createdAt).toLocaleString('sr-Latn-RS')}</small>
    <div class="grid">
      <div class="box"><small>Pošiljalac</small><br><b>${esc(C.legalName)}</b><br>${esc(C.address)}<br>${esc(C.phone)}</div>
      <div class="box"><small>Primalac</small><br><b>${esc(c.name)}</b><br>${esc(c.street)}<br>${esc(c.zip)} ${esc(c.city)}, ${esc((COUNTRIES[o.country] || {}).name || '')}<br>${esc(c.phone)}</div>
    </div>
    <table><thead><tr><th>Proizvod</th><th style="text-align:center">Kom</th><th style="text-align:right">Iznos</th></tr></thead><tbody>${rows}
    ${o.discount ? `<tr><td colspan="2">Popust ${Math.round(o.discountRate * 100)}%</td><td style="text-align:right">−${formatMoney(o.discount, o.currency)}</td></tr>` : ''}
    <tr><td colspan="2">Dostava</td><td style="text-align:right">${o.shipping ? formatMoney(o.shipping, o.currency) : 'besplatna'}</td></tr></tbody></table>
    <div class="box"><small>Otkupnina (pouzeće)</small><div class="big">${formatMoney(o.total, o.currency)}</div></div>
    ${c.note ? `<p><b>Napomena:</b> ${esc(c.note)}</p>` : ''}
    <p><small>Kozmetički proizvodi. Pravo na odustanak 14 dana od prijema (BiH 15) za neotvorene kesice. ${esc(C.email)}</small></p>
    <script>window.onload=()=>window.print()<\/script></body></html>`);
  w.document.close();
}

function exportCSV() {
  const list = filtered();
  if (!list.length) return toast('Nema narudžbina za izvoz.');
  const head = ['Broj', 'Datum', 'Status', 'Ime i prezime', 'Telefon', 'Email', 'Ulica i broj', 'Mesto', 'Poštanski broj', 'Zemlja', 'Otkupnina', 'Valuta', 'Sadržaj', 'Broj komada', 'Napomena', 'Broj pošiljke'];
  const q = (v) => `"${String(v == null ? '' : v).replace(/"/g, '""')}"`;
  const rows = list.map((o) => [o.id, new Date(o.createdAt).toLocaleString('sr-Latn-RS'), (ST[o.status] || {}).label || o.status, o.customer.name, o.customer.phone, o.customer.email, o.customer.street, o.customer.city, o.customer.zip, o.country, String(o.total).replace('.', ','), o.currency, o.items.map((l) => `${l.name} x${l.qty}`).join(', '), o.items.reduce((a, l) => a + l.qty, 0), o.customer.note || '', o.tracking || ''].map(q).join(';'));
  const blob = new Blob(['﻿' + [head.map(q).join(';'), ...rows].join('\r\n')], { type: 'text/csv;charset=utf-8' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `dotiva-narudzbine-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

// ---------- događaji ----------
document.addEventListener('click', (e) => {
  const t = e.target.closest('[data-open],[data-st],[data-close],[data-scrim],[data-set-status],[data-save],[data-copy],[data-print],[data-refresh],[data-export]');
  if (!t) return;
  if (t.dataset.open) openDetail(t.dataset.open);
  else if (t.dataset.st !== undefined) { filter.status = t.dataset.st; render(); }
  else if ('close' in t.dataset || 'scrim' in t.dataset) closeDetail();
  else if (t.dataset.setStatus) update(openId, { status: t.dataset.setStatus }, 'Status: ' + ST[t.dataset.setStatus].label);
  else if ('save' in t.dataset) update(openId, { tracking: $('[data-tracking]').value.trim(), adminNote: $('[data-note]').value });
  else if ('copy' in t.dataset) { const o = orders.find((x) => x.id === openId); const c = o.customer; navigator.clipboard && navigator.clipboard.writeText(`${c.name}\n${c.street}\n${c.zip} ${c.city}\n${c.phone}`).then(() => toast('Adresa kopirana')); }
  else if ('print' in t.dataset) printSlip(orders.find((x) => x.id === openId));
  else if ('refresh' in t.dataset) load();
  else if ('export' in t.dataset) exportCSV();
});
$('[data-search]').addEventListener('input', (e) => { filter.q = e.target.value; render(); });
$('[data-range]').addEventListener('change', (e) => { filter.range = e.target.value; render(); });
$('[data-country]').addEventListener('change', (e) => { filter.country = e.target.value; render(); });
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') closeDetail();
  if (e.key === 'r' && !e.target.closest('input,textarea,select') && !$('[data-app]').hidden) load();
});

init();
