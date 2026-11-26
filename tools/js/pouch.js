// DOTIVA — proceduralna 3D kesica i flaster (Three.js), bez spoljnih modela.
import * as THREE from 'three';

export const POUCH_W = 1.36;
export const POUCH_H = 2.0;
const SEAL_V = 0.87; // od ove visine naviše je zavareni gornji deo
const T = 0.17; // najveća polu-debljina

const INK = '#17162A';
const BASE = '#F7F5F0';

function rng(seed) {
  let s = seed >>> 0;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// ---------- geometrija ----------
function thickness(u, v) {
  const s = Math.pow(Math.max(0, 1 - Math.pow(2 * u - 1, 2)), 0.55);
  const edge = smooth(0.0, 0.035, u) * smooth(0.0, 0.035, 1 - u);
  const bottom = smooth(0.0, 0.07, v);
  const top = 1 - smooth(0.5, SEAL_V - 0.01, v);
  const bulge = 1 + 0.32 * (1 - smooth(0.06, 0.55, v));
  const body = bottom * Math.pow(top, 0.75) * bulge;
  return Math.max(0.004, T * s * edge * body);
}

function face(sign) {
  const NU = 56, NV = 84;
  const pos = [], uv = [], idx = [];
  for (let j = 0; j <= NV; j++) {
    // gušće redove pri vrhu (rajsferšlus i šav)
    const t = j / NV;
    const v = t < 0.7 ? t * 0.78 / 0.7 : 0.78 + (t - 0.7) / 0.3 * 0.22;
    for (let i = 0; i <= NU; i++) {
      const u = i / NU;
      let z = thickness(u, v);
      // blagi reljef rajsferšlusa
      z += 0.006 * Math.exp(-Math.pow((v - 0.835) / 0.006, 2)) * smooth(0.04, 0.1, u) * smooth(0.04, 0.1, 1 - u);
      pos.push((u - 0.5) * POUCH_W, (v - 0.5) * POUCH_H, z * sign);
      uv.push(sign > 0 ? u : 1 - u, v);
    }
  }
  const row = NU + 1;
  for (let j = 0; j < NV; j++) {
    for (let i = 0; i < NU; i++) {
      const a = j * row + i, b = a + 1, c = a + row, d = c + 1;
      if (sign > 0) idx.push(a, b, d, a, d, c); else idx.push(a, d, b, a, c, d);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

let _geo = null;
export function pouchGeometries() {
  if (!_geo) _geo = { front: face(1), back: face(-1) };
  return _geo;
}

// ---------- crtanje ----------
const TW = 1024, TH = Math.round(1024 / (POUCH_W / POUCH_H));

function spaced(ctx, text, x, y, spacing, align = 'center') {
  const chars = [...text];
  const widths = chars.map((c) => ctx.measureText(c).width);
  const total = widths.reduce((a, b) => a + b, 0) + spacing * (chars.length - 1);
  let cx = align === 'center' ? x - total / 2 : align === 'right' ? x - total : x;
  const prev = ctx.textAlign; ctx.textAlign = 'left';
  chars.forEach((c, i) => { ctx.fillText(c, cx, y); cx += widths[i] + spacing; });
  ctx.textAlign = prev;
  return total;
}

export function drawWordmark(ctx, x, y, size, _dot, ink = INK, align = 'center') {
  // DOTIVA logo: Barlow SemiBold, velika slova, širok razmak
  ctx.save();
  ctx.font = `600 ${size}px Barlow, sans-serif`;
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = ink;
  const w = spaced(ctx, 'DOTIVA', -10000, -10000, size * 0.2, 'left');
  const sx = align === 'center' ? x - w / 2 : align === 'right' ? x - w : x;
  spaced(ctx, 'DOTIVA', sx, y, size * 0.2, 'left');
  ctx.restore();
  return w;
}

function hexToRgb(hex) { const n = parseInt(hex.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }
export function isLight(hex) { const [r, g, b] = hexToRgb(hex); return (0.299 * r + 0.587 * g + 0.114 * b) > 170; }
function shade(hex, k) {
  const [r, g, b] = hexToRgb(hex);
  const f = (c) => Math.max(0, Math.min(255, Math.round(k > 0 ? c + (255 - c) * k : c * (1 + k))));
  return `rgb(${f(r)},${f(g)},${f(b)})`;
}

export function drawIcon(ctx, type, x, y, r, color) {
  ctx.save();
  ctx.translate(x, y);
  ctx.strokeStyle = color; ctx.fillStyle = color; ctx.lineWidth = r * 0.16; ctx.lineCap = 'round';
  if (type === 'sun') {
    ctx.beginPath(); ctx.arc(0, 0, r * 0.42, 0, Math.PI * 2); ctx.fill();
    for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; ctx.beginPath(); ctx.moveTo(Math.cos(a) * r * 0.62, Math.sin(a) * r * 0.62); ctx.lineTo(Math.cos(a) * r * 0.92, Math.sin(a) * r * 0.92); ctx.stroke(); }
  } else if (type === 'moon') {
    ctx.beginPath(); ctx.arc(0, 0, r * 0.8, 0, Math.PI * 2); ctx.fill();
    ctx.globalCompositeOperation = 'destination-out';
    ctx.beginPath(); ctx.arc(r * 0.38, -r * 0.3, r * 0.7, 0, Math.PI * 2); ctx.fill();
  } else if (type === 'wave') {
    for (let k = -1; k <= 1; k++) {
      ctx.beginPath();
      for (let i = 0; i <= 20; i++) { const px = -r + (2 * r * i) / 20; const py = k * r * 0.45 + Math.sin(i / 20 * Math.PI * 2) * r * 0.16; i ? ctx.lineTo(px, py) : ctx.moveTo(px, py); }
      ctx.stroke();
    }
  } else if (type === 'spark') {
    ctx.beginPath();
    for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4 - Math.PI / 2; const rr = i % 2 ? r * 0.3 : r * 0.95; ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); }
    ctx.closePath(); ctx.fill();
  } else if (type === 'ring') {
    for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; ctx.beginPath(); ctx.arc(Math.cos(a) * r * 0.72, Math.sin(a) * r * 0.72, r * (i === 0 ? 0.2 : 0.1), 0, Math.PI * 2); ctx.fill(); }
  } else if (type === 'dots') {
    for (let i = 0; i < 5; i++) { const a = i * Math.PI * 2 / 5 - Math.PI / 2; ctx.beginPath(); ctx.arc(Math.cos(a) * r * 0.6, Math.sin(a) * r * 0.6, r * 0.24, 0, Math.PI * 2); ctx.fill(); }
  }
  ctx.restore();
}

function baseLayer(ctx, seed, back, grain = 9000) {
  ctx.fillStyle = BASE; ctx.fillRect(0, 0, TW, TH);
  // fino zrno papira / folije
  const r = rng(seed);
  for (let i = 0; i < grain; i++) {
    ctx.fillStyle = r() > 0.5 ? 'rgba(23,22,42,0.035)' : 'rgba(255,255,255,0.5)';
    ctx.fillRect(r() * TW, r() * TH, 1.4, 1.4);
  }
  // gornji šav sa rebrima
  const sealH = TH * (1 - SEAL_V);
  ctx.fillStyle = '#EEEAE1'; ctx.fillRect(0, 0, TW, sealH);
  ctx.fillStyle = 'rgba(23,22,42,0.07)';
  for (let x = 0; x < TW; x += 7) ctx.fillRect(x, 0, 2, sealH * 0.82);
  // bočni šavovi
  ctx.fillStyle = 'rgba(23,22,42,0.05)';
  ctx.fillRect(0, 0, TW * 0.03, TH); ctx.fillRect(TW * 0.97, 0, TW * 0.03, TH);
  // rajsferšlus
  const zy = TH * (1 - 0.835);
  ctx.fillStyle = 'rgba(23,22,42,0.16)'; ctx.fillRect(TW * 0.05, zy - 3, TW * 0.9, 4);
  ctx.fillStyle = 'rgba(255,255,255,0.9)'; ctx.fillRect(TW * 0.05, zy + 2, TW * 0.9, 2);
  // rupa za kačenje i zarezi za cepanje (prava rupa — providnost)
  ctx.save();
  ctx.globalCompositeOperation = 'destination-out';
  ctx.beginPath(); ctx.ellipse(TW / 2, TH * 0.055, 52, 18, 0, 0, Math.PI * 2); ctx.fill();
  const ny = TH * 0.1;
  ctx.beginPath(); ctx.moveTo(0, ny - 12); ctx.lineTo(22, ny); ctx.lineTo(0, ny + 12); ctx.fill();
  ctx.beginPath(); ctx.moveTo(TW, ny - 12); ctx.lineTo(TW - 22, ny); ctx.lineTo(TW, ny + 12); ctx.fill();
  ctx.restore();
  if (!back) {
    ctx.fillStyle = 'rgba(23,22,42,0.45)';
    ctx.font = '600 15px "Source Sans 3", sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText('OTVORI OVDE', TW - 34, ny + 5);
  }
}

function fitFont(ctx, text, weight, family, maxW, start) {
  let s = start;
  do { ctx.font = `${weight} ${s}px ${family}`; s -= 2; } while (ctx.measureText(text).width > maxW && s > 10);
  return s + 2;
}

export const FRONT_CIRCLE = { cx: 0.80, cy: 0.50, r: 0.36 };
export function frontCanvas(p, S = 1, grain = 9000) {
  const c = document.createElement('canvas'); c.width = TW * S; c.height = TH * S;
  const ctx = c.getContext('2d'); ctx.scale(S, S);
  baseLayer(ctx, 7 + p.id.length * 13, false, grain);
  const trial = p.kind === 'trial';
  const L = TW * 0.085;
  // krug = flaster, izlazi preko desne ivice
  const cx = TW * FRONT_CIRCLE.cx, cy = TH * FRONT_CIRCLE.cy, R = TW * FRONT_CIRCLE.r;
  ctx.save();
  ctx.beginPath(); ctx.rect(TW * 0.03, TH * (1 - SEAL_V) + 30, TW * 0.94, TH); ctx.clip();
  if (trial) {
    const cols = ['#FFD43B', '#B8A7F2', '#2B2A6B', '#C6E85A', '#B8327F'];
    cols.forEach((col, i) => {
      const yy = TH * 0.27 + i * TH * 0.083, xx = TW * 0.82 - Math.abs(i - 2) * TW * 0.03;
      ctx.beginPath(); ctx.arc(xx, yy, TW * 0.072, 0, Math.PI * 2); ctx.fillStyle = col; ctx.fill();
    });
  } else {
    const g = ctx.createRadialGradient(cx - R * 0.4, cy - R * 0.45, R * 0.05, cx, cy, R);
    g.addColorStop(0, shade(p.color, 0.12)); g.addColorStop(1, shade(p.color, -0.04));
    ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2); ctx.fillStyle = g; ctx.fill();
  }
  ctx.restore();
  // logo
  drawWordmark(ctx, L, TH * 0.235, 50, null, INK, 'left');
  ctx.fillStyle = INK; ctx.textAlign = 'left';
  ctx.font = '600 19px "Source Sans 3", sans-serif'; ctx.globalAlpha = 0.6;
  spaced(ctx, 'WELLNESS RITUAL', L + 2, TH * 0.268, 4.5, 'left'); ctx.globalAlpha = 1;
  // ime proizvoda
  const name = trial ? 'Probni set' : p.name;
  fitFont(ctx, name, 600, 'Barlow, sans-serif', TW * 0.62, 168);
  ctx.fillText(name, L - 6, TH * 0.745);
  ctx.font = '600 31px "Source Sans 3", sans-serif'; ctx.globalAlpha = 0.82;
  ctx.fillText(trial ? '5 rituala × 4 flastera' : p.ritual, L, TH * 0.79);
  ctx.globalAlpha = 1;
  ctx.fillStyle = 'rgba(23,22,42,0.25)'; ctx.fillRect(L, TH * 0.818, TW * 0.4, 2);
  ctx.fillStyle = INK; ctx.font = '700 27px "Source Sans 3", sans-serif';
  ctx.fillText(trial ? '20 flastera' : '30 flastera · 30 dana', L, TH * 0.858);
  ctx.font = '400 22px "Source Sans 3", sans-serif'; ctx.globalAlpha = 0.72;
  ctx.fillText('1 dnevno · do 8 h · bez gutanja', L, TH * 0.886);
  ctx.globalAlpha = 0.55; ctx.font = '400 17px "Source Sans 3", sans-serif';
  ctx.fillText(trial ? 'kozmetički flasteri za kožu' : p.descriptor, L, TH * 0.945);
  ctx.globalAlpha = 1;
  return c;
}

export function backCanvas(p, S = 1, grain = 9000) {
  const c = document.createElement('canvas'); c.width = TW * S; c.height = TH * S;
  const ctx = c.getContext('2d'); ctx.scale(S, S);
  baseLayer(ctx, 99 + p.id.length * 7, true, grain);
  const L = TW * 0.1, Rr = TW * 0.9;
  ctx.textAlign = 'left'; ctx.fillStyle = INK;
  drawWordmark(ctx, L, TH * 0.235, 30, null, INK, 'left');
  ctx.font = '600 52px Barlow, sans-serif';
  ctx.fillText(p.name, L, TH * 0.3);
  ctx.font = '400 21px "Source Sans 3", sans-serif'; ctx.globalAlpha = 0.8;
  ctx.fillText(p.ritual, L, TH * 0.33); ctx.globalAlpha = 1;
  let y = TH * 0.385;
  ctx.font = '700 20px "Source Sans 3", sans-serif';
  ctx.fillText('KAKO SE KORISTI', L, y); y += 34;
  const steps = ['Skini zaštitnu foliju.', 'Zalepi na čistu, suvu kožu.', 'Pritisni 10 sekundi.', 'Nosi do 8 sati, 1 dnevno.'];
  ctx.font = '400 21px "Source Sans 3", sans-serif';
  steps.forEach((s, i) => {
    ctx.beginPath(); ctx.arc(L + 12, y - 7, 12, 0, Math.PI * 2); ctx.fillStyle = p.color || '#FFD43B'; ctx.fill();
    ctx.fillStyle = isLight(p.color || '#FFD43B') ? INK : '#fff'; ctx.font = '700 14px "Source Sans 3", sans-serif'; ctx.textAlign = 'center';
    ctx.fillText(String(i + 1), L + 12, y - 2);
    ctx.textAlign = 'left'; ctx.fillStyle = INK; ctx.font = '400 21px "Source Sans 3", sans-serif';
    ctx.fillText(s, L + 36, y); y += 32;
  });
  y += 14;
  ctx.font = '700 20px "Source Sans 3", sans-serif';
  ctx.fillText('SASTAV (PO FLASTERU)', L, y); y += 30;
  ctx.font = '400 18px "Source Sans 3", sans-serif';
  (p.ingredients || [['Mešavina svih pet rituala', '']]).forEach(([n, q]) => {
    ctx.fillText(n.length > 52 ? n.slice(0, 50) + '…' : n, L, y);
    ctx.textAlign = 'right'; ctx.fillText(q, Rr, y); ctx.textAlign = 'left'; y += 25;
  });
  y += 14;
  ctx.font = '700 20px "Source Sans 3", sans-serif'; ctx.fillText('UPOZORENJA', L, y); y += 28;
  ctx.font = '400 17px "Source Sans 3", sans-serif'; ctx.globalAlpha = 0.85;
  const warn = 'Samo za spoljnu upotrebu. Ne stavljati na oštećenu kožu. Čuvati van domašaja dece. Kozmetički proizvod.';
  wrap(ctx, warn, L, y, Rr - L, 22); ctx.globalAlpha = 1;
  // bar-kod i QR
  const r = rng(p.id.length * 31 + 5);
  const bx = L, by = TH * 0.86;
  for (let x = 0; x < 230;) { const w = 1 + Math.floor(r() * 4); if (r() > 0.4) { ctx.fillStyle = INK; ctx.fillRect(bx + x, by, w, 70); } x += w + 1; }
  const qx = Rr - 96, qy = by - 26, cell = 96 / 21;
  for (let i = 0; i < 21; i++) for (let j = 0; j < 21; j++) {
    const finder = (i < 7 && j < 7) || (i > 13 && j < 7) || (i < 7 && j > 13);
    const on = finder ? (i % 6 === 0 || j % 6 === 0 || (i > 1 && i < 5 && j > 1 && j < 5) || (i > 15 && i < 19 && j > 1 && j < 5) || (i > 1 && i < 5 && j > 15 && j < 19) || i === 20 || j === 20) && !(i > 13 && (j === 20)) : r() > 0.55;
    if (on) { ctx.fillStyle = INK; ctx.fillRect(qx + i * cell, qy + j * cell, cell + 0.5, cell + 0.5); }
  }
  ctx.font = '600 17px "Source Sans 3", sans-serif'; ctx.fillStyle = INK;
  ctx.fillText('@dotiva · dotiva.rs', L, TH * 0.965);
  return c;
}

function wrap(ctx, text, x, y, maxW, lh) {
  const words = text.split(' '); let line = '';
  for (const w of words) {
    const test = line ? line + ' ' + w : w;
    if (ctx.measureText(test).width > maxW && line) { ctx.fillText(line, x, y); line = w; y += lh; } else line = test;
  }
  if (line) ctx.fillText(line, x, y);
  return y;
}

function roughCanvas() {
  const c = document.createElement('canvas'); c.width = 256; c.height = Math.round(256 * TH / TW);
  const ctx = c.getContext('2d');
  ctx.fillStyle = 'rgb(165,165,165)'; ctx.fillRect(0, 0, c.width, c.height);
  ctx.fillStyle = 'rgb(205,205,205)'; ctx.fillRect(0, 0, c.width, c.height * (1 - SEAL_V));
  // sjajni lak samo na krugu
  ctx.beginPath(); ctx.arc(c.width / 2, c.height * 0.53, c.width * 0.33, 0, Math.PI * 2);
  ctx.fillStyle = 'rgb(48,48,48)'; ctx.fill();
  return c;
}

const _roughTex = { tex: null };
function roughTexture() {
  if (!_roughTex.tex) { _roughTex.tex = new THREE.CanvasTexture(roughCanvas()); }
  return _roughTex.tex;
}

function tex(canvas, maxAniso) {
  const t = new THREE.CanvasTexture(canvas);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = maxAniso || 8;
  return t;
}

// Kesica kao grupa (prednja + zadnja strana). Materijali se keširaju po proizvodu.
const _mat = new Map();
export function pouchMaterials(p, maxAniso) {
  if (_mat.has(p.id)) return _mat.get(p.id);
  const common = { roughness: 1, metalness: 0, clearcoat: 0.25, clearcoatRoughness: 0.5, alphaTest: 0.5, side: THREE.FrontSide };
  const front = new THREE.MeshPhysicalMaterial({ ...common, map: tex(frontCanvas(p), maxAniso), roughnessMap: roughTexture() });
  const back = new THREE.MeshPhysicalMaterial({ ...common, map: tex(backCanvas(p), maxAniso), roughness: 0.66, roughnessMap: null });
  const m = { front, back };
  _mat.set(p.id, m);
  return m;
}

export function makePouch(p, maxAniso) {
  const g = pouchGeometries();
  const m = pouchMaterials(p, maxAniso);
  const group = new THREE.Group();
  const f = new THREE.Mesh(g.front, m.front);
  const b = new THREE.Mesh(g.back, m.back);
  group.add(f, b);
  group.userData.product = p.id;
  return group;
}

// ---------- flaster ----------
let _patchGeo = null;
export function patchGeometry() {
  if (_patchGeo) return _patchGeo;
  const R = 0.5, h = 0.028, r = 0.024;
  const pts = [new THREE.Vector2(0.0001, -h)];
  pts.push(new THREE.Vector2(R - r, -h));
  for (let i = 0; i <= 8; i++) { const a = -Math.PI / 2 + (i / 8) * Math.PI; pts.push(new THREE.Vector2(R - r + Math.cos(a) * r, Math.sin(a) * h)); }
  pts.push(new THREE.Vector2(0.0001, h));
  _patchGeo = new THREE.LatheGeometry(pts, 72);
  _patchGeo.rotateX(Math.PI / 2); // lice flastera gleda ka kameri (+z)
  return _patchGeo;
}

export function linerCanvas(text, color, S = 1) {
  const c = document.createElement('canvas'); c.width = c.height = 512 * S;
  const ctx = c.getContext('2d'); ctx.scale(S, S);
  ctx.fillStyle = '#FBFAF7'; ctx.beginPath(); ctx.arc(256, 256, 256, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(23,22,42,0.08)'; ctx.lineWidth = 2;
  for (let i = 1; i < 6; i++) { ctx.beginPath(); ctx.arc(256, 256, 256 - i * 34, 0, Math.PI * 2); ctx.stroke(); }
  ctx.fillStyle = INK; ctx.textAlign = 'center';
  ctx.font = '600 54px Barlow, sans-serif';
  ctx.fillText(text, 256, 262);
  drawWordmark(ctx, 256, 330, 22, color);
  return c;
}

let _decal = null;
function decalTexture() {
  if (_decal) return _decal;
  const c = document.createElement('canvas'); c.width = c.height = 512;
  const ctx = c.getContext('2d');
  ctx.strokeStyle = 'rgba(255,255,255,0.22)'; ctx.lineWidth = 3;
  for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.arc(256, 256, 236 - i * 16, 0, Math.PI * 2); ctx.stroke(); }
  ctx.fillStyle = 'rgba(255,255,255,0.28)';
  ctx.font = '700 30px Unbounded, sans-serif'; ctx.textAlign = 'center';
  spaced(ctx, 'DOTIVA', 256, 400, 9);
  const g = ctx.createRadialGradient(170, 150, 10, 200, 190, 260);
  g.addColorStop(0, 'rgba(255,255,255,0.35)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(256, 256, 250, 0, Math.PI * 2); ctx.fill();
  _decal = new THREE.CanvasTexture(c); _decal.colorSpace = THREE.SRGBColorSpace;
  return _decal;
}

export function makePatch(color, liner = 'Dobro jutro', maxAniso) {
  const group = new THREE.Group();
  const mat = new THREE.MeshPhysicalMaterial({ color: new THREE.Color(color), roughness: 0.42, clearcoat: 0.6, clearcoatRoughness: 0.25, sheen: 0.4, sheenColor: new THREE.Color('#ffffff') });
  const disc = new THREE.Mesh(patchGeometry(), mat);
  disc.position.z = 0.012;
  const decal = new THREE.Mesh(new THREE.CircleGeometry(0.47, 64), new THREE.MeshBasicMaterial({ map: decalTexture(), transparent: true, depthWrite: false, toneMapped: false }));
  decal.position.z = 0.012 + 0.0285;
  group.add(decal);
  const linerMat = new THREE.MeshStandardMaterial({ map: tex(linerCanvas(liner, color), maxAniso), roughness: 0.7, transparent: true });
  const linerMesh = new THREE.Mesh(new THREE.CircleGeometry(0.52, 72), linerMat);
  linerMesh.rotation.y = Math.PI;
  linerMesh.position.z = -0.02;
  group.add(disc, linerMesh);
  group.userData = { disc, linerMesh, mat, linerMat };
  return group;
}
