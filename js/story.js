// DOTIVA — scenario priče (bez Three.js, da stranica može odmah da ga koristi).
export const CHAPTERS = [
  { key: 'hero', a: 0.0, b: 0.095 },
  { key: 'patch', a: 0.095, b: 0.205 },
  { key: 'jutro', a: 0.205, b: 0.34 },
  { key: 'mir', a: 0.34, b: 0.47 },
  { key: 'noc', a: 0.47, b: 0.6 },
  { key: 'reset', a: 0.6, b: 0.755 },
  { key: 'ciklus', a: 0.755, b: 0.895 },
  { key: 'outro', a: 0.895, b: 1.0 },
];

// Boja papira (pozadine seta) po poglavlju. Renderi imaju providnu pozadinu sa pravim senkama,
// pa ova boja postaje podloga i zid na fotografiji.
export const SKY = {
  // gobo = senka prozora preko pozadine (jačina, ugao, pomak), bokeh = zamućena svetla
  hero:   { bg: '#E9E2D6', dark: false, gobo: [0.10, -16, 0], bokeh: 0 },
  patch:  { bg: '#EFE9DF', dark: false, gobo: [0.06, -10, 6], bokeh: 0 },
  jutro:  { bg: '#F4D985', dark: false, gobo: [0.16, -22, -4], bokeh: 0 },
  mir:    { bg: '#DAD1F3', dark: false, gobo: [0.09, -4, 0], bokeh: 0, blinds: 1 },
  noc:    { bg: '#232150', dark: true, gobo: [0.22, 14, 8], bokeh: 0 },
  reset:  { bg: '#242B16', dark: true, gobo: [0, 0, 0], bokeh: 1 },
  ciklus: { bg: '#EDC4D5', dark: false, gobo: [0.08, 18, 4], bokeh: 0 },
  outro:  { bg: '#F1ECE4', dark: false, gobo: [0.05, -12, 0], bokeh: 0 },
};

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const smooth = (x) => { const t = clamp(x); return t * t * (3 - 2 * t); };

export function chapterState(p) {
  let i = CHAPTERS.findIndex((c) => p >= c.a && p < c.b);
  if (i < 0) i = p >= 1 ? CHAPTERS.length - 1 : 0;
  const c = CHAPTERS[i];
  const local = clamp((p - c.a) / (c.b - c.a));
  const blend = i < CHAPTERS.length - 1 ? smooth((local - 0.8) / 0.2) : 0;
  return { i, key: c.key, local, blend, next: CHAPTERS[Math.min(i + 1, CHAPTERS.length - 1)].key };
}

const hm = (m) => { m = ((Math.round(m) % 1440) + 1440) % 1440; return String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0'); };
const lerp = (a, b, t) => a + (b - a) * clamp(t);

// Sat u desnom uglu: priča je jedan dan.
export function clockFor(p) {
  const { key, local } = chapterState(p);
  switch (key) {
    case 'hero': return ['Pre zore', hm(lerp(312, 344, local))];
    case 'patch': return ['Svitanje', hm(lerp(344, 382, local))];
    case 'jutro': return ['Jutro', hm(lerp(390, 425, local))];
    case 'mir': return ['Popodne', hm(lerp(840, 875, local))];
    case 'noc': return ['Noć', hm(lerp(1350, 1385, local))];
    case 'reset': return local < 0.42 ? ['Slava', hm(lerp(100, 150, local / 0.42))] : ['Jutro posle', hm(lerp(540, 570, (local - 0.42) / 0.58))];
    case 'ciklus': return ['Ciklus', 'Dan ' + (1 + Math.floor(local * 27.99))];
    default: return ['Ceo dan', '24 h'];
  }
}

export function mixHex(a, b, t) {
  const pa = parseInt(a.slice(1), 16), pb = parseInt(b.slice(1), 16);
  const r = Math.round(((pa >> 16) & 255) + ((((pb >> 16) & 255) - ((pa >> 16) & 255)) * t));
  const g = Math.round(((pa >> 8) & 255) + ((((pb >> 8) & 255) - ((pa >> 8) & 255)) * t));
  const bl = Math.round((pa & 255) + (((pb & 255) - (pa & 255)) * t));
  return '#' + ((1 << 24) | (r << 16) | (g << 8) | bl).toString(16).slice(1);
}
