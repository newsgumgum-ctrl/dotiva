// DOTIVA — sajt: priča, prodavnica, korpa, kviz, kasa.
import {
  PRODUCTS, TRIAL, SETS, COUNTRIES, CURRENCY_LABEL, byId, computeTotals, formatMoney, setPrice,
  validateCustomer, TIERS,
} from './shop-data.js';
import { COMPANY } from './config.js';
import { placeOrder, getMode, addToOrder } from './api.js';
import { CHAPTERS, SKY, chapterState, clockFor, mixHex, smooth } from './story.js';
import { LEGAL } from './legal.js';
import { createStage, createSpinViewer } from './stage.js';

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = (v) => String(v == null ? '' : v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const root = document.documentElement;
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const coarse = matchMedia('(pointer: coarse)').matches;

// ---------- stanje ----------
const store = {
  get(k, f) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : f; } catch { return f; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* */ } },
};
let cart = store.get('dotiva.cart', []).filter((l) => byId(l.id));
let country = store.get('dotiva.country', 'RS');
if (!COUNTRIES[country]) country = 'RS';
const images = {};

const cur = () => COUNTRIES[country].currency;
const money = (v) => formatMoney(v, cur());
const perDay = (p) => {
  const v = p.price[cur()] / p.count;
  return cur() === 'RSD' ? `${Math.round(v)} RSD po danu` : `${formatMoney(v, cur())} po danu`;
};

// izvor posete (za oglase)
(() => {
  try {
    const q = new URLSearchParams(location.search);
    const keys = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'fbclid', 'gclid', 'ttclid'];
    const found = {};
    keys.forEach((k) => { if (q.get(k)) found[k] = q.get(k).slice(0, 120); });
    if (Object.keys(found).length || !sessionStorage.getItem('dotiva.src')) {
      sessionStorage.setItem('dotiva.src', JSON.stringify({ ...found, referrer: document.referrer.slice(0, 200), landing: location.pathname }));
    }
  } catch { /* */ }
})();

function track(event, data = {}) {
  try {
    (window.dataLayer = window.dataLayer || []).push({ event, ...data });
    const map = { add_to_cart: 'AddToCart', begin_checkout: 'InitiateCheckout', purchase: 'Purchase', view_item: 'ViewContent' };
    if (window.fbq && map[event]) window.fbq('track', map[event], { value: data.value, currency: data.currency });
  } catch { /* */ }
}

// ---------- slike ----------
function cssPouch(p, small = true) {
  return `<span class="css-pouch ${small ? 'small' : ''}" style="--c:${p.color};--on:${p.onColor}"><span class="cp-mark">DOTIVA</span><span class="cp-dot"><b>${esc(p.kind === 'trial' ? '5×4' : p.name)}</b></span><span class="cp-foot">${p.count} flastera</span></span>`;
}
function imgSrc(id) { return `media/${id}-thumb.webp`; }
function img(id) {
  const p = byId(id);
  return `<span class="pimg" data-img="${id}"><img src="${imgSrc(id)}" alt="DOTIVA ${esc(p.name)}, kesica" loading="lazy" decoding="async"></span>`;
}
function refreshImages() { /* slike su statične (renderi) */ }

// ---------- priča: natpisi ----------
function renderStory() {
  const host = $('[data-product-caps]');
  host.outerHTML = PRODUCTS.map((p, i) => `
    <article class="cap cap-product" data-ch="${p.id}" style="--c:${p.color}">
      <div class="cap-meta"><i class="dot"></i><span>${String(i + 1).padStart(2, '0')} / 05</span><span class="cap-name">${esc(p.name)}</span></div>
      <p class="eyebrow">${esc(p.ritual)}</p>
      <h2 class="display">${esc(p.headline[0])}<br>${esc(p.headline[1])}</h2>
      <p class="cap-copy">${esc(p.copy)}</p>
      <ul class="chips">${p.notes.map((n) => `<li>${esc(n)}</li>`).join('')}</ul>
      <div class="cap-buy">
        <div class="price"><b data-price="${p.id}"></b><small>30 flastera · <span data-perday="${p.id}"></span></small></div>
        <button type="button" class="btn btn-solid" data-add="${p.id}">Dodaj u korpu</button>
        <button type="button" class="btn btn-ghost" data-detail="${p.id}">Detalji</button>
      </div>
    </article>`).join('');
  $('[data-chapter-nav]').innerHTML = PRODUCTS.map((p) => `<button type="button" data-jump="${p.id}" style="--c:${p.color}" aria-label="${esc(p.name)}"><i></i></button>`).join('');
}

// ---------- prodavnica ----------
function renderShop() {
  $('[data-product-list]').innerHTML = PRODUCTS.map((p, i) => `
    <li class="prow" style="--c:${p.color}">
      <span class="prow-num">${String(i + 1).padStart(2, '0')}</span>
      <button type="button" class="prow-img" data-detail="${p.id}" aria-label="Detalji: ${esc(p.name)}">${img(p.id)}</button>
      <div class="prow-main">
        <h3 class="prow-name"><span class="dot"></span>${esc(p.name)}</h3>
        <p class="prow-ritual">${esc(p.ritual)}${p.time.includes(':') ? ' · ' + p.time : ''}</p>
        <p class="prow-notes">${p.notes.map(esc).join(' · ')}</p>
      </div>
      <div class="prow-buy">
        <div class="price"><b data-price="${p.id}"></b><small data-perday="${p.id}"></small></div>
        <div class="btns"><button type="button" class="btn btn-solid" data-add="${p.id}">Dodaj</button><button type="button" class="btn btn-ghost" data-detail="${p.id}">Detalji</button></div>
      </div>
    </li>`).join('');
  $('[data-trial]').innerHTML = `
    <button type="button" class="prow-img" data-add="probni" aria-label="Dodaj probni set">${img('probni')}</button>
    <div><span class="badge">Za početak</span><h3>${esc(TRIAL.name)}</h3><p>${esc(TRIAL.copy)}</p></div>
    <div class="prow-buy"><div class="price"><b data-price="probni"></b><small>20 flastera · 5 rituala</small></div><button type="button" class="btn btn-solid" data-add="probni">Dodaj probni set</button></div>`;
  renderSets();
}

function renderSets() {
  $('[data-sets]').innerHTML = SETS.map((s) => {
    const pr = setPrice(s, cur());
    const n = s.items.length;
    const stack = s.items.map((id, i) => {
      const off = (i - (n - 1) / 2) * (n > 3 ? 15 : 24);
      return `<span style="transform:translateX(calc(-50% + ${off}%)) rotate(${(i - (n - 1) / 2) * 5}deg);z-index:${10 - Math.abs(i - (n - 1) / 2)}">${img(id)}</span>`;
    }).join('');
    return `<article class="set">
      <span class="badge set-save">−${Math.round(pr.rate * 100)}%</span>
      <div class="set-stack">${stack}</div>
      <div class="dots">${s.items.map((id) => `<i style="--c:${byId(id).color}"></i>`).join('')}</div>
      <h3>${esc(s.name)}</h3>
      <p>${esc(s.line)} ${s.items.map((id) => byId(id).name).join(' + ')}.</p>
      <div class="set-price"><b>${money(pr.price)}</b><s>${money(pr.full)}</s></div>
      <button type="button" class="btn btn-solid" data-set="${s.id}">Dodaj set · uštedi ${money(pr.save)}</button>
    </article>`;
  }).join('');
}

const FAQ = [
  ['Kako se koristi flaster?', 'Skini zaštitnu foliju, zalepi flaster na čistu, suvu kožu bez dlačica (unutrašnja strana zgloba, rame, donji deo leđa) i pritisni desetak sekundi. Nosi ga do 8 sati, jedan dnevno.'],
  ['Da li su DOTIVA flasteri lek ili suplement?', 'Ne. To su kozmetički proizvodi za spoljnu upotrebu. Ne leče i ne zamenjuju lek ni savet lekara. Ako imaš zdravstveno stanje, trudna si ili dojiš, posavetuj se sa lekarom pre upotrebe.'],
  ['Šta ako imam osetljivu kožu?', 'Probaj prvo na maloj površini. Ako se pojavi crvenilo ili svrab, skini flaster i ne koristi ga dalje. Ne stavljaj flaster na oštećenu ili iritiranu kožu.'],
  ['Kako plaćam?', 'Pouzećem: plaćaš kuriru gotovinom kada paket stigne. Ne treba ti kartica ni nalog na sajtu.'],
  ['Koliko košta i koliko traje dostava?', `Srbija: ${formatMoney(COUNTRIES.RS.shipping, 'RSD')}, besplatno od ${formatMoney(COUNTRIES.RS.freeFrom, 'RSD')}, ${COUNTRIES.RS.delivery}. BiH: ${formatMoney(COUNTRIES.BA.shipping, 'BAM')}, besplatno od ${formatMoney(COUNTRIES.BA.freeFrom, 'BAM')}. Crna Gora: ${formatMoney(COUNTRIES.ME.shipping, 'EUR')}, besplatno od ${formatMoney(COUNTRIES.ME.freeFrom, 'EUR')}. BiH i Crna Gora: ${COUNTRIES.BA.delivery}.`],
  ['Mogu li da vratim proizvod?', 'Da. Imaš 14 dana od prijema (u BiH 15) da odustaneš bez objašnjenja, za neotvorene kesice. Iz higijenskih razloga otvorena kesica se ne može vratiti. Ako stigne oštećeno ili pogrešno, javi nam se i rešavamo reklamaciju.'],
  ['Kako funkcioniše popust?', 'Dve kesice od 30 flastera: −10%. Tri ili četiri: −15%. Pet ili više: −20%. Možeš da kombinuješ bilo koje rituale, popust se računa sam u korpi.'],
  ['Koliko flastera ima u kesici?', 'Svaka kesica ima 30 flastera, dovoljno za 30 dana. Probni set ima 20 flastera: po četiri od svakog rituala.'],
];
function renderFaq() {
  $('[data-faq]').innerHTML = FAQ.map(([q, a]) => `<details><summary>${esc(q)}</summary><p>${esc(a)}</p></details>`).join('');
}

function renderFooter() {
  const C = COMPANY;
  $('[data-footer]').innerHTML = `
    <div class="footer-grid">
      <div>
        <span class="fw">DOTIVA</span>
        <p>Mala tačka. Veliki dan.<br>Kozmetički flasteri za pet trenutaka tvog dana.</p>
        <p>${esc(C.email)}<br>${esc(C.phone)} · ${esc(C.phoneHours)}</p>
      </div>
      <div><h4>Kupovina</h4><ul>
        <li><a href="#/dostava">Dostava i plaćanje</a></li><li><a href="#/odustanak">Pravo na odustanak</a></li>
        <li><a href="#/reklamacije">Reklamacije</a></li><li><a href="#/uslovi">Uslovi kupovine</a></li><li><a href="#/privatnost">Politika privatnosti</a></li></ul></div>
      <div><h4>Prati nas</h4><ul>
        <li><a href="https://instagram.com/${esc(C.instagram)}" rel="noopener" target="_blank">Instagram @${esc(C.instagram)}</a></li>
        <li><a href="https://tiktok.com/@${esc(C.tiktok)}" rel="noopener" target="_blank">TikTok @${esc(C.tiktok)}</a></li></ul></div>
    </div>
    <div class="footer-legal">
      <span>${esc(C.legalName)} · ${esc(C.address)} · PIB ${esc(C.pib)} · MB ${esc(C.mb)}</span>
      <span>DOTIVA flasteri su kozmetički proizvodi. Nisu lek i ne zamenjuju savet lekara. Sve cene su sa PDV-om.</span>
      <span>© ${new Date().getFullYear()} DOTIVA · Дотива</span>
    </div>`;
}

function paintPrices() {
  $$('[data-price]').forEach((el) => { const p = byId(el.dataset.price); if (p) el.textContent = money(p.price[cur()]); });
  $$('[data-perday]').forEach((el) => { const p = byId(el.dataset.perday); if (p) el.textContent = perDay(p); });
  const c = COUNTRIES[country];
  const meta = $('.meta'); if (meta) meta.textContent = `Besplatna dostava od ${formatMoney(c.freeFrom, c.currency)}`;
  $$('.tier-strip').forEach(() => {});
}

// ---------- korpa ----------
function saveCart() { store.set('dotiva.cart', cart); paintCount(); if ($('[data-drawer]').classList.contains('open')) renderCart(); }
function paintCount() {
  const n = cart.reduce((a, l) => a + l.qty, 0);
  $$('[data-count]').forEach((el) => { el.textContent = n; });
  const t = $('[data-count-text]'); if (t) t.textContent = n ? `(${n})` : '';
}
function addItem(id, qty = 1, from) {
  const p = byId(id); if (!p) return;
  const l = cart.find((x) => x.id === id);
  if (l) l.qty = Math.min(20, l.qty + qty); else cart.push({ id, qty });
  saveCart();
  flyDot(from, p.color);
  toast(p, `${p.kind === 'trial' ? 'Probni set' : p.name} je u korpi`);
  track('add_to_cart', { item_id: id, value: p.price[cur()] * qty, currency: cur() });
}
function setQty(id, qty) {
  cart = cart.map((l) => (l.id === id ? { ...l, qty: clamp(qty, 0, 20) } : l)).filter((l) => l.qty > 0);
  saveCart();
}

function flyDot(from, color) {
  const btn = $('[data-cart]');
  if (!from || !btn || reduced) { btn && btn.classList.add('bump'); setTimeout(() => btn && btn.classList.remove('bump'), 400); return; }
  const a = from.getBoundingClientRect(), b = btn.getBoundingClientRect();
  const d = document.createElement('i');
  Object.assign(d.style, { position: 'fixed', zIndex: 140, left: `${a.left + a.width / 2 - 11}px`, top: `${a.top + a.height / 2 - 11}px`, width: '22px', height: '22px', borderRadius: '50%', background: color, boxShadow: '0 0 0 1.5px rgba(23,22,42,.4)', pointerEvents: 'none' });
  document.body.appendChild(d);
  const dx = b.left + b.width - 24 - (a.left + a.width / 2), dy = b.top + b.height / 2 - (a.top + a.height / 2);
  const anim = d.animate([
    { transform: 'translate(0,0) scale(1)' },
    { transform: `translate(${dx * 0.5}px, ${dy * 0.5 - 120}px) scale(1.3)`, offset: 0.5 },
    { transform: `translate(${dx}px, ${dy}px) scale(.4)` },
  ], { duration: 800, easing: 'cubic-bezier(.5,0,.3,1)' });
  anim.onfinish = () => { d.remove(); btn.classList.add('bump'); setTimeout(() => btn.classList.remove('bump'), 400); };
}

let toastTimer = 0;
function toast(p, text) {
  const t = $('[data-toast]');
  t.innerHTML = `<i class="t-dot" style="--c:${p.color};box-shadow:0 0 0 1.5px rgba(247,245,240,.4)"></i><span>${esc(text)}</span><button type="button" data-cart>Korpa →</button>`;
  t.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('show'), 3200);
}

const COMPLEMENT = { jutro: 'noc', noc: 'jutro', mir: 'noc', reset: 'jutro', ciklus: 'mir' };
function upsellFor() {
  const ids = cart.map((l) => l.id);
  for (const id of ids) { const c = COMPLEMENT[id]; if (c && !ids.includes(c)) return byId(c); }
  if (!ids.length) return null;
  const any = PRODUCTS.find((p) => !ids.includes(p.id));
  return any || (!ids.includes('probni') ? TRIAL : null);
}

function renderCart() {
  const body = $('[data-cart-body]'), foot = $('[data-cart-foot]');
  const t = computeTotals(cart, country);
  const c = COUNTRIES[country];
  const countrySel = `<label class="fine" style="display:flex;gap:8px;align-items:center;justify-content:space-between;margin:0 0 14px;text-align:left">Isporuka u
      <select data-country style="font:inherit;padding:6px 10px;border-radius:999px;border:1px solid var(--line);background:var(--paper)">
        ${Object.values(COUNTRIES).map((k) => `<option value="${k.code}" ${k.code === country ? 'selected' : ''}>${k.name} (${CURRENCY_LABEL[k.currency]})</option>`).join('')}
      </select></label>`;
  if (!t.lines.length) {
    body.innerHTML = `${countrySel}<div class="empty"><div class="qc-dots"><i></i><i></i><i></i><i></i><i></i></div><h3>Korpa je prazna</h3><p>Izaberi ritual ili kreni od probnog seta sa svih pet.</p>
      <button type="button" class="btn btn-solid" data-add="probni">Probni set · ${money(TRIAL.price[cur()])}</button>
      <p style="margin-top:14px"><button type="button" class="link-btn" data-quiz>Pronađi svoj ritual</button></p></div>`;
    foot.innerHTML = '';
    return;
  }
  const pouchColors = [];
  cart.forEach((l) => { const p = byId(l.id); if (p.kind === 'pouch') for (let i = 0; i < l.qty; i++) pouchColors.push(p.color); });
  const nt = t.nextTier;
  const tierMsg = nt
    ? `Dodaj još <b>${nt.min - t.pouches}</b> ${nt.min - t.pouches === 1 ? 'kesicu' : 'kesice'} i dobijaš <b>${nt.label}</b> na sve kesice.`
    : `<b>Maksimalni popust ${TIERS[0].label}</b> je uračunat.`;
  const shipMsg = t.remainingForFree > 0
    ? `Još <b>${money(t.remainingForFree)}</b> do besplatne dostave.`
    : '<b>Dostava je besplatna.</b>';
  const shipPct = clamp(t.afterDiscount / t.freeFrom) * 100;
  const up = upsellFor();
  body.innerHTML = `${countrySel}
    <div class="meter">
      <p>${t.pouches ? tierMsg : 'Dve kesice bilo kog rituala: <b>−10%</b>. Pet: <b>−20%</b>.'}</p>
      <div class="meter-dots">${[0, 1, 2, 3, 4].map((i) => `<i class="${pouchColors[i] ? 'on' : ''}" style="--c:${pouchColors[i] || 'transparent'}"></i>`).join('')}</div>
      <p style="margin:12px 0 0">${shipMsg}</p>
      <div class="ship-bar"><i style="--w:${shipPct}%"></i></div>
    </div>
    ${t.lines.map((l) => { const p = byId(l.id); return `
      <div class="line">
        <span class="thumb">${img(l.id)}</span>
        <div><h3>${esc(p.kind === 'trial' ? p.name : p.name)}</h3><small>${esc(p.kind === 'trial' ? '5 rituala × 4 flastera' : p.ritual)}</small>
          <div class="qty" role="group" aria-label="Količina ${esc(p.name)}"><button type="button" data-dec="${l.id}" aria-label="Manje">−</button><span>${l.qty}</span><button type="button" data-inc="${l.id}" aria-label="Više">+</button></div></div>
        <div class="lp">${money(l.total)}<br><button type="button" class="rm" data-rm="${l.id}">Ukloni</button></div>
      </div>`; }).join('')}
    ${up ? `<div class="upsell"><span class="thumb">${img(up.id)}</span><div><b>Uz to: ${esc(up.name)}</b><small>${esc(up.kind === 'trial' ? 'Svih pet rituala' : up.ritual)}${up.kind === 'pouch' && t.pouches >= 1 ? ' · uz popust' : ''}</small></div><button type="button" class="btn btn-ghost" data-add="${up.id}">+ Dodaj</button></div>` : ''}`;
  foot.innerHTML = `
    <div class="sum">
      <div><span>Međuzbir</span><span>${money(t.subtotal)}</span></div>
      ${t.discount ? `<div class="disc"><span>Popust ${Math.round(t.discountRate * 100)}%</span><span>−${money(t.discount)}</span></div>` : ''}
      <div><span>Dostava (${esc(c.name)})</span><span>${t.shipping ? money(t.shipping) : 'Besplatna'}</span></div>
      <div class="tot"><span>Ukupno</span><span>${money(t.total)}</span></div>
    </div>
    <a class="btn btn-solid btn-block btn-big" href="#/kasa">Nastavi na plaćanje · ${money(t.total)}</a>
    <p class="fine">Plaćaš pouzećem kad paket stigne. Cene su sa PDV-om.</p>`;
}

function openDrawer() {
  renderCart();
  $('[data-drawer]').classList.add('open');
  $('[data-drawer]').setAttribute('aria-hidden', 'false');
  const s = $('[data-scrim]'); s.hidden = false; requestAnimationFrame(() => s.classList.add('show'));
  root.classList.add('lock');
  setTimeout(() => $('[data-drawer] [data-close]').focus(), 50);
}
function closeDrawer() {
  $('[data-drawer]').classList.remove('open');
  $('[data-drawer]').setAttribute('aria-hidden', 'true');
  const s = $('[data-scrim]'); s.classList.remove('show'); setTimeout(() => { s.hidden = true; }, 350);
  if (!$('.modal.open') && !$('.page.open')) root.classList.remove('lock');
}

// ---------- detalji proizvoda ----------
let viewer = null, pmQty = 1, pmId = null;
let stage = null;
async function openProduct(id) {
  const p = byId(id); if (!p || p.kind !== 'pouch') return;
  pmId = id; pmQty = 1;
  const modal = $('[data-product-modal]');
  const view = $('[data-pm-view]');
  view.style.setProperty('--c', p.color);
  $$('[data-pm-mode]').forEach((b) => b.classList.toggle('on', b.dataset.pmMode === 'pouch'));
  renderPmInfo();
  openModal(modal);
  track('view_item', { item_id: id, value: p.price[cur()], currency: cur() });
  if (viewer) { viewer.dispose(); viewer = null; }
  viewer = createSpinViewer(view, id, { reducedMotion: reduced });
}
function renderPmInfo() {
  const p = byId(pmId);
  const t = computeTotals([{ id: p.id, qty: pmQty }], country);
  $('[data-pm-info]').innerHTML = `
    <p class="eyebrow" style="display:flex;gap:10px;align-items:center"><i style="width:12px;height:12px;border-radius:50%;background:${p.color};box-shadow:0 0 0 1px rgba(23,22,42,.35)"></i>${esc(p.time.includes(':') ? p.time + ' · ' : '')}30 flastera</p>
    <h2>${esc(p.name)}</h2>
    <p class="ritual">${esc(p.ritual)}</p>
    <p class="copy">${esc(p.copy)}</p>
    <div class="pm-buy">
      <div class="price"><b>${money(p.price[cur()])}</b><small>${perDay(p)}</small></div>
    </div>
    <div class="pm-buy">
      <div class="qty"><button type="button" data-pm-dec aria-label="Manje">−</button><span>${pmQty}</span><button type="button" data-pm-inc aria-label="Više">+</button></div>
      <button type="button" class="btn btn-solid" data-pm-add>Dodaj u korpu · ${money(t.afterDiscount)}</button>
    </div>
    <p class="pm-tiers">${t.discount ? `Uračunat popust ${Math.round(t.discountRate * 100)}% (uštediš ${money(t.discount)}).` : 'Uz još jednu kesicu bilo kog rituala: −10%. Pet kesica: −20%.'}</p>
    <div class="pm-sec"><h3>Sastav po flasteru</h3><table class="ing">${p.ingredients.map(([n, q]) => `<tr><td>${esc(n)}</td><td>${esc(q)}</td></tr>`).join('')}</table>
      <p class="note">Pun spisak sastojaka (INCI) nalazi se na pakovanju.</p></div>
    <div class="pm-sec"><h3>Kada i kako</h3><p style="margin:0">${esc(p.when)} Zalepi na čistu, suvu kožu i nosi do 8 sati. Jedan flaster dnevno.</p></div>
    <div class="pm-sec"><h3>Važno</h3><p style="margin:0">${esc(p.warning)} Samo za spoljnu upotrebu. Ako se pojavi crvenilo, skini flaster.</p>
      <p class="note">Kozmetički proizvod. Nije lek i ne zamenjuje savet lekara. Zemlja porekla: ${esc(COMPANY.origin)}.</p></div>
    <div class="pm-sec"><h3>Dostava</h3><p style="margin:0">${esc(COUNTRIES[country].name)}: ${t.afterDiscount >= COUNTRIES[country].freeFrom ? 'besplatna dostava' : `${money(COUNTRIES[country].shipping)}, besplatno od ${money(COUNTRIES[country].freeFrom)}`} · ${esc(COUNTRIES[country].delivery)} · plaćanje pouzećem.</p></div>`;
}

// ---------- modali i strane ----------
let lastFocus = null;
function openModal(m) {
  lastFocus = document.activeElement;
  m.classList.add('open'); m.setAttribute('aria-hidden', 'false'); root.classList.add('lock');
  setTimeout(() => { const f = m.querySelector('[data-close], button, a, input'); f && f.focus({ preventScroll: true }); }, 60);
}
function closeModal(m) {
  m.classList.remove('open'); m.setAttribute('aria-hidden', 'true');
  if (m.matches('[data-product-modal]') && viewer) { const v = viewer; viewer = null; setTimeout(() => v.dispose(), 350); }
  if (!$('.modal.open') && !$('.page.open') && !$('[data-drawer].open')) root.classList.remove('lock');
  lastFocus && lastFocus.focus && lastFocus.focus({ preventScroll: true });
}
function openPage(el) { el.classList.add('open'); el.setAttribute('aria-hidden', 'false'); el.scrollTop = 0; root.classList.add('lock'); }
function closePage(el) { el.classList.remove('open'); el.setAttribute('aria-hidden', 'true'); if (!$('.modal.open') && !$('.page.open') && !$('[data-drawer].open')) root.classList.remove('lock'); }

// ---------- kviz ----------
const QUIZ = [
  { q: 'Kada ti najviše prija mali ritual?', sub: 'Možeš izabrati više odgovora.', multi: true, opts: [
    ['Ujutru, uz prvu kafu', { jutro: 3 }, '#FFD43B'], ['Usred dana, kad je gužva', { mir: 3 }, '#B8A7F2'],
    ['Uveče, kad se sve utiša', { noc: 3 }, '#2B2A6B'], ['Posle slave ili žurke', { reset: 3 }, '#C6E85A'], ['U mojim danima', { ciklus: 3 }, '#B8327F']] },
  { q: 'Kakav je tvoj tipičan dan?', sub: 'Izaberi ono što je najbliže.', opts: [
    ['Brz tempo, puno obaveza', { jutro: 2, mir: 2 }], ['Kasno ležem, rano ustajem', { noc: 2, jutro: 1 }],
    ['Puno druženja i izlazaka', { reset: 2, jutro: 1 }], ['Želim više vremena za sebe', { mir: 2, noc: 1, ciklus: 1 }]] },
  { q: 'Za koga biraš?', sub: 'Poslednje pitanje.', opts: [['Za sebe', {}], ['Na poklon', { gift: 1 }], ['Za nas dvoje', { duo: 1 }]] },
];
let quiz = { step: 0, answers: [] };
function openQuiz() { quiz = { step: 0, answers: [[], [], []] }; renderQuiz(); openModal($('[data-quiz-modal]')); }
function renderQuiz() {
  const body = $('[data-quiz-body]');
  const close = '<button type="button" class="icon-btn modal-x" data-close aria-label="Zatvori">✕</button>';
  if (quiz.step >= QUIZ.length) return renderQuizResult(body, close);
  const Q = QUIZ[quiz.step];
  const sel = quiz.answers[quiz.step];
  body.innerHTML = `${close}
    <p class="q-step">Pitanje ${quiz.step + 1} od ${QUIZ.length}</p>
    <h2>${esc(Q.q)}</h2><p class="q-sub">${esc(Q.sub)}</p>
    <div class="q-opts" role="${Q.multi ? 'group' : 'radiogroup'}">${Q.opts.map(([t, , c], i) => `<button type="button" class="q-opt ${sel.includes(i) ? 'sel' : ''}" data-qopt="${i}" style="${c ? `--c:${c}` : ''}" aria-pressed="${sel.includes(i)}"><i></i>${esc(t)}</button>`).join('')}</div>
    <div class="q-nav">
      <div class="q-progress">${QUIZ.map((_, i) => `<i class="${i <= quiz.step ? 'on' : ''}"></i>`).join('')}</div>
      <div style="display:flex;gap:8px">${quiz.step ? '<button type="button" class="btn btn-ghost" data-qback>Nazad</button>' : ''}${Q.multi ? `<button type="button" class="btn btn-solid" data-qnext ${sel.length ? '' : 'disabled'}>Dalje</button>` : ''}</div>
    </div>`;
}
function quizScores() {
  const sc = { jutro: 0, mir: 0, noc: 0, reset: 0, ciklus: 0, gift: 0, duo: 0 };
  quiz.answers.forEach((sel, qi) => sel.forEach((oi) => { const w = QUIZ[qi].opts[oi][1]; Object.entries(w).forEach(([k, v]) => { sc[k] += v; }); }));
  return sc;
}
function quizPick() {
  const sc = quizScores();
  const ranked = PRODUCTS.map((p) => [p.id, sc[p.id]]).filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]);
  let pick = ranked.slice(0, 2).map(([id]) => id);
  if (ranked[2] && ranked[2][1] >= 3) pick.push(ranked[2][0]);
  if (!pick.length) pick = ['jutro', 'noc'];
  if (pick.length === 1) pick.push(COMPLEMENT[pick[0]]);
  return { pick, gift: sc.gift > 0, duo: sc.duo > 0 };
}
function renderQuizResult(body, close) {
  const { pick, gift, duo } = quizPick();
  const qty = duo ? 2 : 1;
  const t = computeTotals(pick.map((id) => ({ id, qty })), country);
  body.innerHTML = `${close}
    <p class="q-step">Tvoj rezultat</p>
    <h2>${gift ? 'Poklon koji se pamti' : 'Tvoj ritual je spreman'}</h2>
    <p class="q-sub">${gift ? 'Za poklon preporučujemo kombinaciju ispod ili probni set sa svih pet rituala.' : 'Na osnovu tvojih odgovora, ovo su tvoje tačke:'}</p>
    <div class="q-result">${pick.map((id) => { const p = byId(id); return `<div class="q-card" style="--c:${p.color}"><span class="thumb">${img(id)}</span><div><b>${esc(p.name)}${qty > 1 ? ' × 2' : ''}</b><small>${esc(p.ritual)}</small></div><span style="width:14px;height:14px;border-radius:50%;background:${p.color};box-shadow:0 0 0 1px rgba(23,22,42,.35)"></span></div>`; }).join('')}</div>
    <div class="sum"><div><span>Zajedno</span><span><s style="color:var(--ink-2);font-weight:400;margin-right:8px">${money(t.subtotal)}</s><b>${money(t.afterDiscount)}</b></span></div>
    ${t.discount ? `<div class="disc"><span>Popust ${Math.round(t.discountRate * 100)}% za set</span><span>−${money(t.discount)}</span></div>` : ''}</div>
    <div class="cap-actions" style="margin-top:16px">
      <button type="button" class="btn btn-solid" data-qadd="${pick.join(',')}" data-qqty="${qty}">Dodaj moj ritual u korpu</button>
      <button type="button" class="btn btn-ghost" data-add="probni">Ili probni set · ${money(TRIAL.price[cur()])}</button>
    </div>
    <p class="fine" style="text-align:left;margin-top:16px"><button type="button" class="link-btn" data-qrestart>Ponovi kviz</button></p>`;
}

// ---------- kasa ----------
function checkoutHTML() {
  const t = computeTotals(cart, country);
  const c = COUNTRIES[country];
  const saved = store.get('dotiva.customer', {});
  const f = (name, label, opts = {}) => `
    <div class="field ${opts.full ? 'full' : ''} ${opts.pre ? 'has-pre' : ''}" data-field="${name}">
      ${opts.pre ? `<span class="pre" data-pre>${esc(opts.pre)}</span>` : ''}
      <input id="f-${name}" name="${name}" type="${opts.type || 'text'}" placeholder=" " autocomplete="${opts.ac || 'on'}" ${opts.inputmode ? `inputmode="${opts.inputmode}"` : ''} value="${esc(saved[name] || '')}" ${opts.max ? `maxlength="${opts.max}"` : ''}>
      <label for="f-${name}">${esc(label)}</label>
      <p class="err" data-err="${name}"></p>
    </div>`;
  return `
  <header class="page-head">
    <a class="wordmark" href="#" data-close-page aria-label="Nazad na sajt">DOTIVA</a>
    <div class="steps-ind"><span>Korpa</span><span>→</span><b>Podaci</b><span>→</span><span>Potvrda</span></div>
    <button type="button" class="btn btn-ghost" data-close-page style="min-height:42px">← Nazad</button>
  </header>
  <div class="checkout">
    <form class="co-form" data-co-form novalidate>
      <h1>Gde da pošaljemo?</h1>
      <p class="sub">Bez registracije. Plaćaš kuriru pouzećem kad paket stigne.</p>
      <fieldset class="fset"><legend>Plaćanje</legend>
        <div class="pay">
          <label class="on"><input type="radio" name="payment" value="pouzece" checked><span><b>Pouzećem</b><small>Gotovinom kuriru pri preuzimanju. Bez dodatne naknade.</small></span></label>
          <label class="off"><input type="radio" name="payment" value="kartica" disabled><span><b>Platnom karticom</b><small>Uskoro.</small></span></label>
        </div>
      </fieldset>
      <fieldset class="fset"><legend>Zemlja isporuke</legend>
        <div class="seg">${Object.values(COUNTRIES).map((k) => `<label><input type="radio" name="country" value="${k.code}" ${k.code === country ? 'checked' : ''}><span>${esc(k.name)}</span></label>`).join('')}</div>
      </fieldset>
      <fieldset class="fset"><legend>Tvoji podaci</legend>
        <div class="fgrid">
          ${f('name', 'Ime i prezime', { full: true, ac: 'name', max: 80 })}
          ${f('phone', 'Broj telefona', { type: 'tel', ac: 'tel-national', inputmode: 'tel', pre: c.phone, max: 20 })}
          ${f('email', 'Email (za potvrdu)', { type: 'email', ac: 'email', inputmode: 'email', max: 120 })}
          ${f('street', 'Ulica i broj', { full: true, ac: 'street-address', max: 120 })}
          ${f('city', 'Mesto', { ac: 'address-level2', max: 60 })}
          ${f('zip', 'Poštanski broj', { ac: 'postal-code', inputmode: 'numeric', max: 5 })}
          <div class="full" data-note-wrap>
            <button type="button" class="link-btn" data-note-toggle>+ Napomena za kurira</button>
            <div class="field" data-field="note" hidden><textarea id="f-note" name="note" placeholder=" " maxlength="300"></textarea><label for="f-note">Napomena (sprat, interfon, vreme)</label></div>
          </div>
          <div class="hp" aria-hidden="true"><label>Website<input name="website" tabindex="-1" autocomplete="off"></label></div>
        </div>
      </fieldset>
      <div class="preinfo">
        <p><b>Pre nego što poručiš:</b> imaš 14 dana od prijema (u BiH 15) da odustaneš od neotvorenih kesica. Iz higijenskih razloga otvorena kesica se ne može vratiti.</p>
        <p>Potvrdu narudžbine, uslove kupovine i obrazac za odustanak šaljemo na tvoj email. <a href="#/uslovi" data-legal-link>Uslovi kupovine</a> · <a href="#/odustanak" data-legal-link>Pravo na odustanak</a></p>
      </div>
      <label class="consent" data-consent><input type="checkbox" name="consent"><span>Pročitao/la sam i prihvatam <a href="#/uslovi" data-legal-link>Uslove kupovine</a> i <a href="#/privatnost" data-legal-link>Politiku privatnosti</a>.</span></label>
      <p class="form-error" data-form-error hidden></p>
      <div class="submit-wrap"><button type="submit" class="btn btn-solid btn-big" data-submit>Naruči uz obavezu plaćanja · <span data-co-total>${money(t.total)}</span></button></div>
      <p class="fine">Klikom na dugme narudžbina postaje obavezujuća i plaćaš je kuriru pri preuzimanju.</p>
    </form>
    <aside class="summary" data-co-summary></aside>
  </div>`;
}
function renderSummary() {
  const t = computeTotals(cart, country);
  const c = COUNTRIES[country];
  const s = $('[data-co-summary]'); if (!s) return;
  s.innerHTML = `<h2>Tvoja narudžbina</h2>
    ${t.lines.map((l) => { const p = byId(l.id); return `<div class="line"><span class="thumb">${img(l.id)}</span><div><h3>${esc(p.name)} × ${l.qty}</h3><small>${esc(p.kind === 'trial' ? '20 flastera' : '30 flastera')}</small></div><div class="lp">${money(l.total)}</div></div>`; }).join('')}
    <div class="sum">
      <div><span>Međuzbir</span><span>${money(t.subtotal)}</span></div>
      ${t.discount ? `<div class="disc"><span>Popust ${Math.round(t.discountRate * 100)}%</span><span>−${money(t.discount)}</span></div>` : ''}
      <div><span>Dostava</span><span>${t.shipping ? money(t.shipping) : 'Besplatna'}</span></div>
      <div class="tot"><span>Ukupno za plaćanje</span><span>${money(t.total)}</span></div>
    </div>
    <div class="assure"><span>Plaćaš kuriru pouzećem</span><span>Dostava ${esc(c.delivery)}</span><span>14 dana za odustanak (BiH 15)</span><span>Sve cene su sa PDV-om</span></div>`;
  const tot = $('[data-co-total]'); if (tot) tot.textContent = money(t.total);
}
function openCheckout() {
  const t = computeTotals(cart, country);
  if (!t.lines.length) { location.hash = ''; openDrawer(); return; }
  const page = $('[data-checkout]');
  page.innerHTML = checkoutHTML();
  renderSummary();
  closeDrawer();
  openPage(page);
  track('begin_checkout', { value: t.total, currency: t.currency });
  const form = $('[data-co-form]', page);
  form.addEventListener('change', (e) => {
    if (e.target.name === 'country') {
      country = e.target.value; store.set('dotiva.country', country);
      $('[data-pre]', page).textContent = COUNTRIES[country].phone;
      renderSummary(); paintPrices(); renderSets();
    }
  });
  form.addEventListener('input', (e) => {
    const fld = e.target.closest('[data-field]'); if (fld) fld.classList.remove('bad');
    if (e.target.name === 'zip') e.target.value = e.target.value.replace(/\D/g, '').slice(0, 5);
  });
  form.addEventListener('focusout', (e) => {
    const name = e.target.name; if (!name || !e.target.value) return;
    const errs = validateCustomer(readForm(form), country);
    showErr(page, name, errs[name]);
  });
  $('[data-note-toggle]', page).addEventListener('click', (e) => { e.target.hidden = true; const n = $('[data-field="note"]', page); n.hidden = false; $('textarea', n).focus(); });
  form.addEventListener('submit', (e) => { e.preventDefault(); submitOrder(form, page); });
  setTimeout(() => $('#f-name', page).focus({ preventScroll: true }), 120);
}
function readForm(form) {
  const fd = new FormData(form);
  return { name: fd.get('name'), phone: fd.get('phone'), email: fd.get('email'), street: fd.get('street'), city: fd.get('city'), zip: fd.get('zip'), note: fd.get('note') || '' };
}
function showErr(page, name, msg) {
  const fld = $(`[data-field="${name}"]`, page); if (!fld) return;
  fld.classList.toggle('bad', !!msg);
  const er = $(`[data-err="${name}"]`, page); if (er) er.textContent = msg || '';
}
let submitting = false;
async function submitOrder(form, page) {
  if (submitting) return;
  const customer = readForm(form);
  const errs = validateCustomer(customer, country);
  ['name', 'phone', 'email', 'street', 'city', 'zip'].forEach((k) => showErr(page, k, errs[k]));
  const consent = form.consent.checked;
  $('[data-consent]', page).classList.toggle('bad', !consent);
  const fe = $('[data-form-error]', page);
  if (Object.keys(errs).length || !consent) {
    fe.hidden = false; fe.textContent = !consent && !Object.keys(errs).length ? 'Potrebno je da prihvatiš uslove kupovine.' : 'Proveri označena polja.';
    const first = $('.field.bad input', page) || form.consent; first && first.focus();
    return;
  }
  fe.hidden = true;
  const btn = $('[data-submit]', page);
  submitting = true; btn.classList.add('loading');
  store.set('dotiva.customer', { ...customer, note: '' });
  let source = {}; try { source = JSON.parse(sessionStorage.getItem('dotiva.src') || '{}'); } catch { /* */ }
  try {
    const order = await placeOrder({ items: cart, country, customer, consent: true, website: form.website.value, source });
    try { sessionStorage.setItem('dotiva.lastOrder', JSON.stringify(order)); } catch { /* */ }
    track('purchase', { transaction_id: order.id, value: order.total, currency: order.currency });
    cart = []; saveCart();
    location.hash = '#/hvala/' + order.id;
  } catch (err) {
    fe.hidden = false; fe.textContent = err.message || 'Narudžbina nije poslata. Pokušaj ponovo.';
    if (err.errors) Object.entries(err.errors).forEach(([k, v]) => showErr(page, k, v));
  } finally { submitting = false; btn.classList.remove('loading'); }
}

// ---------- hvala ----------
function renderThanks(id) {
  const page = $('[data-thanks]');
  let o = null; try { o = JSON.parse(sessionStorage.getItem('dotiva.lastOrder') || 'null'); } catch { /* */ }
  if (!o || o.id !== id) {
    page.innerHTML = `<header class="page-head"><a class="wordmark" href="#" data-close-page>DOTIVA</a></header><div class="thanks"><h1>Narudžbina ${esc(id)}</h1><p class="lead">Hvala! Ako imaš pitanje o narudžbini, piši nam na ${esc(COMPANY.email)}.</p><p><a class="btn btn-solid" href="#" data-close-page>Nazad na sajt</a></p></div>`;
    openPage(page); return;
  }
  const c = COUNTRIES[o.country] || COUNTRIES.RS;
  const first = String(o.customer.name || '').trim().split(/\s+/)[0];
  const bought = o.items.map((l) => l.id);
  const offers = [...PRODUCTS.filter((p) => !bought.includes(p.id)).slice(0, 2)];
  const cols = ['#FFD43B', '#B8A7F2', '#2B2A6B', '#C6E85A', '#B8327F'];
  const burst = Array.from({ length: 10 }, (_, i) => { const a = (i / 10) * Math.PI * 2; return `<i style="--c:${cols[i % 5]};--x:${Math.cos(a) * 70}px;--y:${Math.sin(a) * 70}px;animation-delay:${i * 30}ms"></i>`; }).join('');
  const m = (v) => formatMoney(v, o.currency);
  page.innerHTML = `
    <header class="page-head"><a class="wordmark" href="#" data-close-page>DOTIVA</a><div class="steps-ind"><span>Korpa</span><span>→</span><span>Podaci</span><span>→</span><b>Potvrda</b></div><span></span></header>
    <div class="thanks">
      <div class="burst" aria-hidden="true">${burst}<b>✓</b></div>
      <h1>Hvala${first ? ', ' + esc(first) : ''}!<br>Tvoja tačka stiže.</h1>
      <span class="oid">${esc(o.id)}</span>
      <p class="lead">Narudžbina je primljena. ${o.demo ? 'U demo režimu email se ne šalje.' : `Potvrdu šaljemo na <b>${esc(o.customer.email)}</b>.`}</p>
      <ol class="timeline">
        <li><i style="--c:#FFD43B">1</i><div><b>Potvrda</b><span>Javićemo se pozivom ili SMS-om na ${esc(o.customer.phone)} da potvrdimo adresu.</span></div></li>
        <li><i style="--c:#B8A7F2">2</i><div><b>Pakujemo</b><span>Šaljemo u roku od jednog radnog dana.</span></div></li>
        <li><i style="--c:#C6E85A">3</i><div><b>Kurir dolazi</b><span>Dostava ${esc(c.delivery)}. Plaćaš <b data-th-total>${m(o.total)}</b> kuriru.</span></div></li>
      </ol>
      ${o.key && offers.length ? `<section class="addon"><h2>Dodaj u istu pošiljku</h2><p>Bez dodatne dostave, dok paket još nije spakovan. Popust se preračunava sam.</p>
        ${offers.map((p) => `<div class="q-card"><span class="thumb">${img(p.id)}</span><div><b>${esc(p.name)}</b><small>${esc(p.ritual)}</small></div><button type="button" class="btn btn-ghost" data-addon="${p.id}">+ Dodaj</button></div>`).join('')}
        <p class="fine" data-addon-msg style="text-align:left"></p></section>` : ''}
      <div class="cap-actions center"><a class="btn btn-solid" href="#" data-close-page>Nazad na sajt</a><a class="btn btn-ghost" href="https://instagram.com/${esc(COMPANY.instagram)}" target="_blank" rel="noopener">Prati @${esc(COMPANY.instagram)}</a></div>
    </div>`;
  openPage(page);
}
async function doAddon(btn, productId) {
  let o = null; try { o = JSON.parse(sessionStorage.getItem('dotiva.lastOrder') || 'null'); } catch { /* */ }
  if (!o) return;
  btn.classList.add('loading');
  const msg = $('[data-addon-msg]');
  try {
    const upd = await addToOrder(o.id, o.key, productId);
    const merged = { ...o, ...upd, key: o.key };
    sessionStorage.setItem('dotiva.lastOrder', JSON.stringify(merged));
    btn.outerHTML = '<span class="added">Dodato ✓</span>';
    const tt = $('[data-th-total]'); if (tt) tt.textContent = formatMoney(merged.total, merged.currency);
    msg.textContent = `Novi iznos za plaćanje kuriru: ${formatMoney(merged.total, merged.currency)}.`;
    track('add_to_cart', { item_id: productId, value: byId(productId).price[merged.currency], currency: merged.currency, post_purchase: true });
  } catch (e) {
    msg.textContent = e.message || 'Dodavanje nije uspelo. Napiši nam napomenu na email.';
  } finally { btn.classList && btn.classList.remove('loading'); }
}

// ---------- pravne strane ----------
function openLegal(key) {
  const L = LEGAL[key]; if (!L) return;
  const page = $('[data-legal]');
  page.innerHTML = `<header class="page-head"><a class="wordmark" href="#" data-close-page>DOTIVA</a><button type="button" class="btn btn-ghost" data-close-page style="min-height:42px">← Nazad</button></header><article class="legal"><h1>${esc(L.title)}</h1>${L.html}</article>`;
  openPage(page);
}

// ---------- ruter ----------
function closeAll(except) {
  if (except !== 'drawer' && $('[data-drawer]').classList.contains('open')) closeDrawer();
  $$('.modal.open').forEach((m) => { if (m !== except) closeModal(m); });
  $$('.page.open').forEach((p) => { if (p !== except) closePage(p); });
}
function route() {
  const h = location.hash;
  if (!h.startsWith('#/')) { closeAll(); return; }
  const [, a, b] = h.split('/');
  if (a === 'kasa') { closeAll($('[data-checkout]')); openCheckout(); }
  else if (a === 'hvala' && b) { closeAll($('[data-thanks]')); closePage($('[data-checkout]')); renderThanks(decodeURIComponent(b)); }
  else if (a === 'proizvod' && b) { closeAll($('[data-product-modal]')); openProduct(b); }
  else if (a === 'kviz') { closeAll($('[data-quiz-modal]')); openQuiz(); }
  else if (a === 'korpa') { closeAll('drawer'); openDrawer(); }
  else if (LEGAL[a]) { openLegal(a); }
}
function go(hash) { if (location.hash === hash) { route(); return; } history.pushState({ dotiva: 1 }, '', hash); lastRoute = { h: hash, t: Date.now() }; route(); }
function back() {
  if (history.state && history.state.dotiva) { history.back(); return; }
  if (location.hash.startsWith('#/')) {
    const legalOpen = $('[data-legal].open');
    if (legalOpen && ($('[data-checkout].open') || $('[data-thanks].open'))) { closePage(legalOpen); return; }
    history.replaceState(null, '', location.pathname + location.search);
  }
  closeAll();
}

// ---------- događaji ----------
document.addEventListener('click', (e) => {
  const t = e.target.closest('[data-add],[data-detail],[data-quiz],[data-cart],[data-close],[data-set],[data-inc],[data-dec],[data-rm],[data-jump],[data-qopt],[data-qnext],[data-qback],[data-qadd],[data-qrestart],[data-pm-mode],[data-pm-reset],[data-pm-inc],[data-pm-dec],[data-pm-add],[data-close-page],[data-scrim],[data-view-reset],[data-addon],[data-legal-link]');
  if (!t) return;
  const d = t.dataset;
  if (d.add) { e.preventDefault(); addItem(d.add, 1, t); if ($('[data-drawer]').classList.contains('open')) renderCart(); }
  else if (d.detail) { e.preventDefault(); go('#/proizvod/' + d.detail); }
  else if ('quiz' in d) { e.preventDefault(); go('#/kviz'); }
  else if ('cart' in d) { e.preventDefault(); $('[data-toast]').classList.remove('show'); go('#/korpa'); }
  else if ('close' in d || 'scrim' in d) { e.preventDefault(); back(); }
  else if ('closePage' in d) { e.preventDefault(); back(); }
  else if (d.set) { const s = SETS.find((x) => x.id === d.set); s.items.forEach((id) => { const l = cart.find((x) => x.id === id); if (l) l.qty = Math.min(20, l.qty + 1); else cart.push({ id, qty: 1 }); }); saveCart(); flyDot(t, byId(s.items[0]).color); toast(byId(s.items[0]), `${s.name} je u korpi`); track('add_to_cart', { item_id: s.id, currency: cur() }); }
  else if (d.inc) { const l = cart.find((x) => x.id === d.inc); setQty(d.inc, (l ? l.qty : 0) + 1); }
  else if (d.dec) { const l = cart.find((x) => x.id === d.dec); setQty(d.dec, (l ? l.qty : 0) - 1); }
  else if (d.rm) setQty(d.rm, 0);
  else if (d.jump) { e.preventDefault(); jumpTo(d.jump); }
  else if (d.qopt !== undefined) {
    const i = +d.qopt; const Q = QUIZ[quiz.step]; const sel = quiz.answers[quiz.step];
    if (Q.multi) { const k = sel.indexOf(i); k >= 0 ? sel.splice(k, 1) : sel.push(i); renderQuiz(); }
    else { quiz.answers[quiz.step] = [i]; renderQuiz(); setTimeout(() => { quiz.step++; renderQuiz(); }, 220); }
  }
  else if ('qnext' in d) { quiz.step++; renderQuiz(); }
  else if ('qback' in d) { quiz.step = Math.max(0, quiz.step - 1); renderQuiz(); }
  else if ('qrestart' in d) { quiz = { step: 0, answers: [[], [], []] }; renderQuiz(); }
  else if (d.qadd) { const qty = +d.qqty || 1; d.qadd.split(',').forEach((id) => { const l = cart.find((x) => x.id === id); if (l) l.qty = Math.min(20, l.qty + qty); else cart.push({ id, qty }); }); saveCart(); track('add_to_cart', { item_id: 'quiz:' + d.qadd, currency: cur() }); history.replaceState(null, '', location.pathname + location.search); closeAll(); openDrawer(); history.pushState({ dotiva: 1 }, '', '#/korpa'); }
  else if (d.pmMode) { $$('[data-pm-mode]').forEach((b) => b.classList.toggle('on', b === t)); viewer && viewer.show(d.pmMode); }
  else if ('pmReset' in d) viewer && viewer.reset();
  else if ('pmInc' in d) { pmQty = Math.min(20, pmQty + 1); renderPmInfo(); }
  else if ('pmDec' in d) { pmQty = Math.max(1, pmQty - 1); renderPmInfo(); }
  else if ('pmAdd' in d) { addItem(pmId, pmQty, t); back(); }
  else if ('viewReset' in d) { stage && stage.resetDrag(); t.hidden = true; }
  else if (d.addon) doAddon(t, d.addon);
  else if ('legalLink' in d) { e.preventDefault(); openLegal(t.getAttribute('href').slice(2)); }
});
document.addEventListener('change', (e) => {
  if (e.target.matches('[data-country]')) { country = e.target.value; store.set('dotiva.country', country); paintPrices(); renderSets(); refreshImages(); renderCart(); }
});
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') { if ($('.modal.open') || $('[data-drawer].open') || $('.page.open')) back(); }
});
let lastRoute = { h: null, t: 0 };
function routeOnce() {
  if (lastRoute.h === location.hash && Date.now() - lastRoute.t < 80) return;
  lastRoute = { h: location.hash, t: Date.now() };
  route();
}
window.addEventListener('hashchange', routeOnce);
window.addEventListener('popstate', routeOnce);
// interne veze: rute ostavljaju trag u istoriji (dugme „nazad“ zatvara prozor), sidra se glatko skroluju
window.addEventListener('click', (e) => {
  const a = e.target.closest('a[href^="#"]');
  if (!a || e.defaultPrevented) return;
  const href = a.getAttribute('href');
  if (href.startsWith('#/')) {
    if (a.hasAttribute('data-legal-link')) return;
    e.preventDefault(); go(href); return;
  }
  if (a.hasAttribute('data-jump')) return;
  const id = href.slice(1);
  if (a.hasAttribute('data-close-page')) return;
  const el = id ? document.getElementById(id) : null;
  if (id === 'top' || href === '#') { e.preventDefault(); window.scrollTo({ top: 0, behavior: reduced ? 'auto' : 'smooth' }); return; }
  if (el) { e.preventDefault(); if ($('.page.open') || $('.modal.open') || $('[data-drawer].open')) { back(); } setTimeout(() => el.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth' }), 30); }
}, true);

// ---------- skrol priče ----------
const track_ = $('#top');
const sticky = $('[data-sticky]');
const caps = $$('.cap');
const railFill = $('[data-rail-fill]');
const clockEl = $('[data-clock]'), clockLabel = $('[data-clock-label]');
const chapterNav = $('[data-chapter-nav]');
const hint = $('[data-scroll-hint]');
const chrome = $('[data-chrome]');
let target = 0, smoothP = 0, uiRaf = 0, storyVisible = true;

function rawProgress() {
  const r = track_.getBoundingClientRect();
  const span = track_.offsetHeight - window.innerHeight;
  return clamp(-r.top / span);
}
function jumpTo(key) {
  const c = CHAPTERS.find((x) => x.key === key); if (!c) return;
  const span = track_.offsetHeight - window.innerHeight;
  const y = track_.offsetTop + (c.a + (c.b - c.a) * 0.3) * span;
  window.scrollTo({ top: y, behavior: reduced ? 'auto' : 'smooth' });
}
function capRange(key) { return CHAPTERS.find((c) => c.key === key); }
function paintStory(p) {
  const cs = chapterState(p);
  const theme = SKY[cs.blend < 0.5 ? cs.key : cs.next];
  sticky.classList.toggle('is-light', !theme.dark);
  chrome.classList.toggle('light', !theme.dark || root.classList.contains('past-story'));
  const sa = SKY[cs.key], sb = SKY[cs.next];
  const bg = mixHex(sa.bg, sb.bg, cs.blend);
  root.style.setProperty('--bg', bg);
  root.style.setProperty('--bg-light', mixHex(bg, '#ffffff', 0.28));
  root.style.setProperty('--bg-dark', mixHex(bg, '#000000', 0.16));
  const L = (x, y) => x + (y - x) * cs.blend;
  root.style.setProperty('--gobo-op', L(sa.gobo[0], sb.gobo[0]).toFixed(3));
  root.style.setProperty('--gobo-rot', L(sa.gobo[1], sb.gobo[1]).toFixed(2) + 'deg');
  root.style.setProperty('--gobo-x', (L(sa.gobo[2], sb.gobo[2]) + cs.local * 3).toFixed(2) + 'vw');
  root.style.setProperty('--blinds', L(sa.blinds || 0, sb.blinds || 0).toFixed(3));
  root.style.setProperty('--bokeh', L(sa.bokeh, sb.bokeh).toFixed(3));
  for (const el of caps) {
    const c = capRange(el.dataset.ch); if (!c) continue;
    const local = (p - c.a) / (c.b - c.a);
    let op;
    if (c.key === 'hero') op = 1 - smooth((local - 0.6) / 0.22);
    else if (c.key === 'outro') op = smooth((local - 0.05) / 0.25);
    else op = smooth((local - 0.03) / 0.13) * (1 - smooth((local - 0.74) / 0.13));
    if (local < -0.05 || local > 1.05) op = 0;
    if (c.key === 'hero' && p <= 0) op = 1;
    el.style.opacity = op.toFixed(3);
    const y = (1 - op) * 14;
    el.style.transform = c.key === 'outro' ? `translate(-50%, ${y}px)` : `translateY(${y}px)`;
    el.classList.toggle('on', op > 0.02);
  }
  railFill.style.setProperty('--p', p.toFixed(4));
  const [lab, time] = clockFor(p);
  if (root.classList.contains('scene-ready')) clockLabel.textContent = lab;
  clockEl.textContent = time;
  const pk = PRODUCTS.find((x) => x.id === (cs.blend < 0.5 ? cs.key : cs.next));
  chapterNav.classList.toggle('show', p > 0.18 && p < 0.9);
  $$('button', chapterNav).forEach((b) => b.classList.toggle('on', pk && b.dataset.jump === pk.id));
  hint.style.opacity = p < 0.02 ? 1 : 0;
}
let lastT = 0;
function uiLoop(now = performance.now()) {
  uiRaf = requestAnimationFrame(uiLoop);
  const dt = Math.min(0.25, Math.max(0.001, (now - (lastT || now - 16)) / 1000)); lastT = now;
  target = rawProgress();
  smoothP += (target - smoothP) * (reduced ? 1 : 1 - Math.pow(1 - 0.14, dt * 60));
  if (Math.abs(target - smoothP) < 0.00008) smoothP = target;
  paintStory(smoothP);
  if (stage) stage.setProgress(smoothP);
}
const io = new IntersectionObserver(([en]) => {
  storyVisible = en.isIntersecting;
  root.classList.toggle('past-story', !storyVisible && window.scrollY > 100);
  chrome.classList.toggle('light', !storyVisible);
  if (storyVisible) { if (!uiRaf) uiLoop(); stage && stage.start(); }
  else { cancelAnimationFrame(uiRaf); uiRaf = 0; stage && stage.stop(); }
}, { threshold: 0 });

document.addEventListener('visibilitychange', () => {
  if (!stage) return;
  if (document.hidden) stage.stop(); else if (storyVisible) stage.start();
});

// ---------- fotografska scena ----------
function setLoad(v) { root.style.setProperty('--load', v); }
function bootStage() {
  const canvas = $('#photo');
  stage = createStage(canvas, { reducedMotion: reduced, onProgress: (v, k) => {
    setLoad(v);
    if (k === 'hero' && !root.classList.contains('scene-ready')) {
      root.classList.add('scene-ready'); canvas.classList.add('ready'); clockLabel.textContent = clockFor(smoothP)[0];
    }
    if (v >= 1) setTimeout(() => root.classList.add('loaded'), 400);
  } });
  stage.setProgress(smoothP);
  if (storyVisible) stage.start();
  // prevlačenje okreće kesicu (vertikalni skrol ostaje)
  let dragging = false, lx = 0, moved = 0;
  canvas.addEventListener('pointerdown', (e) => { dragging = true; moved = 0; lx = e.clientX; });
  window.addEventListener('pointermove', (e) => {
    if (!dragging) return;
    const dx = e.clientX - lx; lx = e.clientX; moved += Math.abs(dx);
    stage.addDrag(dx / 45);
    if (moved > 30) $('[data-view-reset]').hidden = false;
  }, { passive: true });
  window.addEventListener('pointerup', () => { dragging = false; });
}

// ---------- start ----------
renderStory();
renderShop();
renderFaq();
renderFooter();
paintPrices();
paintCount();
// natpisi su sada u DOM-u
caps.splice(0, caps.length, ...$$('.cap'));
io.observe(track_);
uiLoop();
route();
getMode().then((m) => { if (m === 'demo' && !sessionStorage.getItem('dotiva.demoHidden')) $('.demo-bar').hidden = false; });
$('[data-demo-close]').addEventListener('click', () => { $('.demo-bar').hidden = true; try { sessionStorage.setItem('dotiva.demoHidden', '1'); } catch { /* */ } });
bootStage();
