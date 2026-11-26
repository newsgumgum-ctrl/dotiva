// DOTIVA — fotorealistična scena: renderovani kadrovi (Blender Cycles) koje skrol i prst okreću.
import { CHAPTERS, chapterState, smooth } from './story.js';

const PRODUCT_IDS = ['jutro', 'mir', 'noc', 'reset', 'ciklus'];
export const TURN_FRAMES = 9;

export const ASSETS = {
  hero: ['media/hero-0.webp', 'media/hero-1.webp'],
  patch: ['media/patch.webp'],
  outro: ['media/outro.webp'],
};
PRODUCT_IDS.forEach((id) => { ASSETS[id] = Array.from({ length: TURN_FRAMES }, (_, i) => `media/${id}-${i}.webp`); });

const LOAD_ORDER = ['hero', 'patch', 'jutro', 'mir', 'noc', 'reset', 'ciklus', 'outro'];
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));

export function createStage(canvas, { reducedMotion = false, onProgress } = {}) {
  const ctx = canvas.getContext('2d');
  const imgs = {};
  let total = 0, done = 0;
  LOAD_ORDER.forEach((k) => { total += ASSETS[k].length; });

  function loadKey(k) {
    return Promise.all(ASSETS[k].map((src, i) => new Promise((res) => {
      const im = new Image();
      im.decoding = 'async';
      im.onload = () => { (imgs[k] = imgs[k] || [])[i] = im; done++; onProgress && onProgress(done / total, k); res(); };
      im.onerror = () => { done++; onProgress && onProgress(done / total, k); res(); };
      im.src = src;
    })));
  }
  const ready = (async () => {
    await loadKey('hero');
    for (const k of LOAD_ORDER.slice(1)) await loadKey(k);
  })();

  const st = { p: 0, drag: 0, dragT: 0, w: 0, h: 0, dpr: 1, t: 0, raf: 0, running: false };

  function resize() {
    st.dpr = Math.min(window.devicePixelRatio || 1, 2);
    st.w = canvas.clientWidth || window.innerWidth; st.h = canvas.clientHeight || window.innerHeight;
    canvas.width = Math.round(st.w * st.dpr); canvas.height = Math.round(st.h * st.dpr);
    draw();
  }

  // gde stoji fotografija: desno na širokom ekranu, gore na telefonu
  function region(key) {
    const portrait = st.w / st.h < 1.05;
    const wide = key === 'hero' || key === 'outro';
    if (portrait) {
      const top = 56, hgt = st.h * (wide ? 0.46 : 0.5);
      return { x: 0, y: top, w: st.w, h: hgt };
    }
    if (key === 'outro') return { x: st.w * 0.08, y: st.h * 0.34, w: st.w * 0.84, h: st.h * 0.66 };
    const x = st.w * (wide ? 0.36 : 0.46);
    return { x, y: st.h * 0.04, w: st.w - x - st.w * 0.06, h: st.h * 0.96 };
  }

  function drawImg(im, key, alpha, dx = 0, scale = 1) {
    if (!im || alpha <= 0.002) return;
    const r = region(key);
    // kadrovi imaju dosta vazduha oko kesice: povećaj, ivice su ionako utopljene
    const boost = PRODUCT_IDS.includes(key) ? (st.w / st.h < 1.05 ? 1.3 : 1.24) : key === 'patch' ? 1.15 : 1.08;
    const s = Math.min(r.w / im.naturalWidth, r.h / im.naturalHeight) * scale * boost;
    const w = im.naturalWidth * s, h = im.naturalHeight * s;
    const x = r.x + (r.w - w) / 2 + dx, y = r.y + (r.h - h) / 2;
    ctx.globalAlpha = alpha;
    ctx.drawImage(im, x * st.dpr, y * st.dpr, w * st.dpr, h * st.dpr);
  }

  function framesFor(key, local) {
    const list = imgs[key];
    if (!list || !list.length) return [];
    if (PRODUCT_IDS.includes(key)) {
      // skrol okreće kesicu od −40° do +40°, prst dodaje svoje
      const base = smooth((local - 0.04) / 0.86) * (TURN_FRAMES - 1);
      const f = clamp(base + st.drag, 0, TURN_FRAMES - 1);
      const i = Math.floor(f), fr = smooth((f - i - 0.38) / 0.24); // kratak prelaz: bez duplih ivica
      return [[list[i], 1 - fr], [list[Math.min(i + 1, TURN_FRAMES - 1)], fr]];
    }
    if (list.length === 1) return [[list[0], 1]];
    const f = clamp(local, 0, 0.999) * (list.length - 1);
    const i = Math.floor(f), fr = smooth((f - i - 0.42) / 0.16);
    return [[list[i], 1 - fr], [list[Math.min(i + 1, list.length - 1)], fr]];
  }

  function draw() {
    if (!st.w) return;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    const cs = chapterState(st.p);
    const a = cs.key, b = cs.next, w = cs.blend;
    const move = reducedMotion ? 0 : 1;
    const breathe = 1 + (reducedMotion ? 0 : Math.sin(st.t * 0.6) * 0.004);
    const zoomA = 1 + cs.local * 0.035 * move;
    // trenutno poglavlje izlazi ulevo, sledeće ulazi zdesna
    for (const [im, al] of framesFor(a, cs.local)) drawImg(im, a, al * (1 - w), -w * st.w * 0.06 * move, zoomA * breathe);
    if (w > 0) for (const [im, al] of framesFor(b, 0)) drawImg(im, b, al * w, (1 - w) * st.w * 0.06 * move, breathe);
    ctx.globalAlpha = 1;
  }

  function frame(now) {
    if (!st.running) return;
    st.raf = requestAnimationFrame(frame);
    st.t = now / 1000;
    st.drag += (st.dragT - st.drag) * 0.12;
    draw();
  }

  window.addEventListener('resize', resize);
  resize();

  return {
    ready,
    imgs,
    setProgress(p) { st.p = clamp(p); },
    addDrag(dFrames) { st.dragT = clamp(st.dragT + dFrames, -(TURN_FRAMES - 1), TURN_FRAMES - 1); },
    resetDrag() { st.dragT = 0; },
    start() { if (st.running) return; st.running = true; st.raf = requestAnimationFrame(frame); },
    stop() { st.running = false; cancelAnimationFrame(st.raf); },
    resize,
  };
}

// 3D okretanje u detaljima proizvoda: isti renderovani kadrovi, prevlačenje prstom
export function createSpinViewer(host, productId, { reducedMotion = false } = {}) {
  const frames = ASSETS[productId] || [];
  const wrap = document.createElement('div');
  wrap.className = 'spin';
  wrap.tabIndex = 0;
  wrap.setAttribute('role', 'img');
  wrap.setAttribute('aria-label', 'Fotografija kesice. Prevuci levo-desno ili koristi strelice za okretanje.');
  wrap.innerHTML = frames.map((src, i) => `<img src="${src}" alt="" draggable="false" style="opacity:${i === 4 ? 1 : 0}">`).join('') + '<img class="spin-patch" src="media/patch.webp" alt="" draggable="false" style="opacity:0">';
  host.appendChild(wrap);
  const els = [...wrap.querySelectorAll('img:not(.spin-patch)')];
  const patchEl = wrap.querySelector('.spin-patch');
  let f = 4, target = 4, touched = false, alive = true, raf = 0, mode = 'pouch', dragging = false, lx = 0, t0 = performance.now();
  function paint() {
    const i = Math.floor(f), fr = Math.min(1, Math.max(0, (f - i - 0.38) / 0.24));
    els.forEach((el, k) => { el.style.opacity = mode === 'patch' ? 0 : k === i ? 1 - fr : k === i + 1 ? fr : 0; });
    patchEl.style.opacity = mode === 'patch' ? 1 : 0;
  }
  function loop(now) {
    if (!alive) return;
    raf = requestAnimationFrame(loop);
    if (!touched && !reducedMotion) target = 4 + Math.sin((now - t0) / 1400) * 3.2;
    f += (target - f) * 0.14;
    paint();
  }
  raf = requestAnimationFrame(loop);
  wrap.addEventListener('pointerdown', (e) => { dragging = true; touched = true; lx = e.clientX; wrap.setPointerCapture(e.pointerId); });
  wrap.addEventListener('pointermove', (e) => { if (!dragging) return; target = clamp(target + (e.clientX - lx) / 38, 0, frames.length - 1); lx = e.clientX; });
  const up = () => { dragging = false; };
  wrap.addEventListener('pointerup', up); wrap.addEventListener('pointercancel', up);
  wrap.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowLeft') { touched = true; target = clamp(target - 1, 0, frames.length - 1); }
    if (e.key === 'ArrowRight') { touched = true; target = clamp(target + 1, 0, frames.length - 1); }
  });
  return {
    reset() { touched = true; target = 4; },
    show(m) { mode = m; paint(); },
    dispose() { alive = false; cancelAnimationFrame(raf); wrap.remove(); },
  };
}
