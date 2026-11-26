// DOTIVA — katalog, cene i obračun korpe.
// Ovaj fajl koriste i sajt (pregledač) i server (Netlify funkcije), pa cene
// uvek računa server, a ne pregledač. Menjaj cene i tekstove samo ovde.

export const COUNTRIES = {
  RS: { code: 'RS', name: 'Srbija', currency: 'RSD', phone: '+381', phoneHint: '6x xxx xxxx', postalHint: '11000', shipping: 390, freeFrom: 4000, delivery: '1–2 radna dana' },
  BA: { code: 'BA', name: 'Bosna i Hercegovina', currency: 'BAM', phone: '+387', phoneHint: '6x xxx xxx', postalHint: '71000', shipping: 9, freeFrom: 70, delivery: '2–4 radna dana' },
  ME: { code: 'ME', name: 'Crna Gora', currency: 'EUR', phone: '+382', phoneHint: '6x xxx xxx', postalHint: '81000', shipping: 4.9, freeFrom: 35, delivery: '2–4 radna dana' },
};

export const CURRENCY_LABEL = { RSD: 'RSD', BAM: 'KM', EUR: '€' };

// Popust po broju kesica od 30 flastera (probni set se ne računa).
export const TIERS = [
  { min: 5, rate: 0.20, label: '−20%' },
  { min: 3, rate: 0.15, label: '−15%' },
  { min: 2, rate: 0.10, label: '−10%' },
];

export const PRODUCTS = [
  {
    id: 'jutro', name: 'Jutro', cyr: 'Јутро', kind: 'pouch', count: 30,
    ritual: 'Tvoj jutarnji ritual', time: '06:30', icon: 'sun',
    color: '#FFD43B', onColor: '#17162A', dark: false,
    headline: ['Kafa i ti.', 'I jedna tačka.'],
    copy: 'Jutarnji ritual sa ekstraktom guarane i B vitaminima. Zalepi uz prvu kafu i kreni u dan svojim tempom.',
    descriptor: 'kozmetički flaster za kožu sa kofeinom iz guarane',
    notes: ['guarana', 'B vitamini', 'biotin'],
    ingredients: [
      ['Ekstrakt guarane (kofein)', '15 mg'],
      ['Vitamin B1 (tiamin mononitrat)', '18,13 mg'],
      ['Vitamin B2 (riboflavin)', '18,13 mg'],
      ['Vitamin B3 (nikotinamid)', '18,13 mg'],
      ['Vitamin B7 (biotin)', '54,37 mcg'],
      ['Vitamin B9 (folat, 5-MTHF)', '72,5 mcg'],
    ],
    when: 'Ujutru, uz prvu kafu.',
    warning: 'Sadrži kofein. Ne preporučuje se trudnicama, dojiljama, deci i osobama osetljivim na kofein.',
    price: { RSD: 2490, BAM: 42, EUR: 21.9 },
  },
  {
    id: 'mir', name: 'Mir', cyr: 'Мир', kind: 'pouch', count: 30,
    ritual: 'Pauza za tebe, bilo kad', time: '14:00', icon: 'wave',
    color: '#B8A7F2', onColor: '#17162A', dark: false,
    headline: ['Usred dana.', 'Pauza za tebe.'],
    copy: 'Lavanda tačka za trenutke kada ti treba predah. Na poslu, u gužvi, između dve obaveze. Mala pauza koju nosiš sa sobom.',
    descriptor: 'kozmetički flaster za kožu sa ekstraktom magnolije i liči',
    notes: ['liči', 'magnolija', 'zeleni čaj'],
    ingredients: [
      ['Biljna mešavina: liči, kora magnolije, zeleni čaj, GABA', '13,25 mg'],
      ['Vitamin B kompleks (B1, B2, B3, B6, B9, B12)', '8,25 mg'],
      ['Ašvaganda', '3,5 mg'],
    ],
    when: 'Bilo kada tokom dana.',
    warning: 'Ne preporučuje se trudnicama, dojiljama i deci.',
    price: { RSD: 2490, BAM: 42, EUR: 21.9 },
  },
  {
    id: 'noc', name: 'Noć', cyr: 'Ноћ', kind: 'pouch', count: 30,
    ritual: 'Tvoj večernji ritual', time: '22:30', icon: 'moon',
    color: '#2B2A6B', onColor: '#FFFFFF', dark: true,
    headline: ['Kad se grad utiša.', 'Tvoj večernji ritual.'],
    copy: 'Magnezijum, pasiflora i L-teanin u ritualu koji kaže: dan je gotov. Zalepi posle tuširanja, ugasi ekran.',
    descriptor: 'kozmetički flaster za kožu sa magnezijumom i pasiflorom',
    notes: ['magnezijum', 'pasiflora', 'L-teanin'],
    ingredients: [
      ['Magnezijum L-treonat', '16,25 mg'],
      ['Magnezijum bisglicinat', '8 mg'],
      ['Ekstrakt pasiflore', '7,25 mg'],
      ['Ašvaganda', '5 mg'],
      ['L-teanin', '3,5 mg'],
    ],
    when: 'Uveče, pola sata pre spavanja.',
    warning: 'Ne preporučuje se trudnicama, dojiljama i deci.',
    price: { RSD: 2490, BAM: 42, EUR: 21.9 },
  },
  {
    id: 'reset', name: 'Reset', cyr: 'Ресет', kind: 'pouch', count: 30,
    ritual: 'Za jutro nakon žurke', time: '09:00', icon: 'spark',
    color: '#C6E85A', onColor: '#17162A', dark: true,
    headline: ['Pola Srbije slavi.', 'Pola ide u goste.'],
    copy: 'Za jutro nakon slave, svadbe ili žurke. B vitamini, glutation i holin, spakovani u jednu tačku koja čeka u džepu.',
    descriptor: 'kozmetički flaster za kožu sa vitaminima i biljnim ekstraktima',
    notes: ['B kompleks', 'glutation', 'holin'],
    ingredients: [
      ['Vitamin B kompleks (B1, B2, B3, B6, B9, B12)', '8,25 mg'],
      ['L-glutamin', '4,8 mg'],
      ['Holin', '4,8 mg'],
      ['Ekstrakt cvekle', '2,4 mg'],
      ['Glutation', '2,4 mg'],
      ['Kalijum hlorid', '2,3 mg'],
    ],
    when: 'Ujutru, nakon dugog slavlja.',
    warning: 'Samo za odrasle. Ne preporučuje se trudnicama i dojiljama.',
    price: { RSD: 2490, BAM: 42, EUR: 21.9 },
  },
  {
    id: 'ciklus', name: 'Ciklus', cyr: 'Циклус', kind: 'pouch', count: 30,
    ritual: 'Uz tebe, u tvojim danima', time: '28 dana', icon: 'ring',
    color: '#B8327F', onColor: '#FFFFFF', dark: true,
    headline: ['U tvojim danima.', 'Uz tebe.'],
    copy: 'Hladni dodir mentola i đumbira, sa lavandom i kamilicom. Za dane kada želiš malo više nežnosti prema sebi.',
    descriptor: 'kozmetički flaster za kožu sa mentolom i đumbirom',
    notes: ['mentol', 'đumbir', 'lavanda'],
    ingredients: [
      ['Ekstrakt korena đumbira', '20 mg'],
      ['Ulje lavande', '15 mg'],
      ['Ulje eukaliptusa', '8 mg'],
      ['Mentol', '5 mg'],
      ['Kamfor', '3 mg'],
      ['Ekstrakt kamilice', '3 mg'],
    ],
    when: 'Na stomak ili donji deo leđa, u tvojim danima.',
    warning: 'Sadrži mentol, kamfor i eterična ulja. Ne stavljati na oštećenu kožu. Ne preporučuje se trudnicama i deci.',
    price: { RSD: 2490, BAM: 42, EUR: 21.9 },
  },
];

export const TRIAL = {
  id: 'probni', name: 'Upoznaj Dotivu', kind: 'trial', count: 20,
  ritual: 'Probni set · 5 rituala × 4 flastera',
  color: '#F7F5F0', onColor: '#17162A',
  copy: 'Svih pet rituala u jednoj kutiji, po četiri flastera. Najlakši način da otkriješ koja tačka je tvoja.',
  price: { RSD: 1490, BAM: 25, EUR: 12.9 },
};

export const SETS = [
  { id: 'dan-i-noc', name: 'Dan i noć', items: ['jutro', 'noc'], line: 'Jutro za start, Noć za kraj dana.' },
  { id: 'slavski', name: 'Slavski set', items: ['reset', 'jutro'], line: 'Za sezonu slava, svadbi i dočeka.' },
  { id: 'njen', name: 'Njen set', items: ['ciklus', 'mir', 'noc'], line: 'Tri rituala za ceo mesec.' },
  { id: 'ceo-dan', name: 'Ceo dan', items: ['jutro', 'mir', 'noc', 'reset', 'ciklus'], line: 'Svih pet rituala. Najveća ušteda.' },
];

export const ALL_ITEMS = [...PRODUCTS, TRIAL];
export const byId = (id) => ALL_ITEMS.find((p) => p.id === id);

const round = (v, cur) => (cur === 'RSD' ? Math.round(v) : Math.round(v * 100) / 100);

export function tierFor(pouches) {
  return TIERS.find((t) => pouches >= t.min) || null;
}

export function nextTier(pouches) {
  const asc = [...TIERS].sort((a, b) => a.min - b.min);
  return asc.find((t) => pouches < t.min) || null;
}

// items: [{ id, qty }] → kompletan obračun u valuti zemlje.
export function computeTotals(items, countryCode = 'RS') {
  const country = COUNTRIES[countryCode] || COUNTRIES.RS;
  const cur = country.currency;
  const lines = [];
  let subtotal = 0;
  let pouchSubtotal = 0;
  let pouches = 0;
  for (const it of items || []) {
    const p = byId(it && it.id);
    const qty = Math.max(0, Math.min(20, Math.floor(Number(it && it.qty) || 0)));
    if (!p || !qty) continue;
    const unit = p.price[cur];
    const total = round(unit * qty, cur);
    lines.push({ id: p.id, name: p.name, kind: p.kind, qty, unit, total });
    subtotal += total;
    if (p.kind === 'pouch') { pouchSubtotal += total; pouches += qty; }
  }
  subtotal = round(subtotal, cur);
  const tier = tierFor(pouches);
  const discountRate = tier ? tier.rate : 0;
  const discount = round(pouchSubtotal * discountRate, cur);
  const afterDiscount = round(subtotal - discount, cur);
  const free = afterDiscount >= country.freeFrom;
  const shipping = lines.length === 0 ? 0 : free ? 0 : country.shipping;
  const total = round(afterDiscount + shipping, cur);
  return {
    country: country.code, currency: cur, lines, subtotal, pouches,
    discountRate, discount, afterDiscount, shipping, total,
    freeFrom: country.freeFrom,
    remainingForFree: free ? 0 : round(country.freeFrom - afterDiscount, cur),
    nextTier: nextTier(pouches),
  };
}

export function formatMoney(value, cur = 'RSD') {
  const v = Number(value) || 0;
  if (cur === 'RSD') {
    return Math.round(v).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.') + ' RSD';
  }
  const [i, d] = v.toFixed(2).split('.');
  const int = i.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return cur === 'EUR' ? `${int},${d} €` : `${int},${d} KM`;
}

export function setPrice(set, cur = 'RSD') {
  const t = computeTotals(set.items.map((id) => ({ id, qty: 1 })), cur === 'RSD' ? 'RS' : cur === 'BAM' ? 'BA' : 'ME');
  return { full: t.subtotal, price: t.afterDiscount, save: t.discount, rate: t.discountRate };
}

export const ORDER_STATUSES = [
  { id: 'nova', label: 'Nova', color: '#FFD43B' },
  { id: 'potvrdjena', label: 'Potvrđena', color: '#B8A7F2' },
  { id: 'spakovana', label: 'Spakovana', color: '#8FE3C0' },
  { id: 'poslata', label: 'Poslata', color: '#2D5BE3' },
  { id: 'isporucena', label: 'Isporučena', color: '#1F9D55' },
  { id: 'vracena', label: 'Vraćena', color: '#FF7F1E' },
  { id: 'otkazana', label: 'Otkazana', color: '#9A98A8' },
];

// Provera podataka kupca (isto pravilo na sajtu i na serveru).
export function validateCustomer(c, countryCode) {
  const e = {};
  const s = (v) => String(v == null ? '' : v).trim();
  const name = s(c.name), phone = s(c.phone).replace(/[\s\-\/().]/g, ''), email = s(c.email);
  const street = s(c.street), city = s(c.city), zip = s(c.zip);
  if (name.length < 3 || !/\s/.test(name)) e.name = 'Upiši ime i prezime.';
  if (!/^(\+?\d{8,15})$/.test(phone)) e.phone = 'Upiši ispravan broj telefona.';
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) e.email = 'Upiši ispravnu email adresu.';
  if (street.length < 4 || !/\d/.test(street)) e.street = 'Upiši ulicu i broj.';
  if (city.length < 2) e.city = 'Upiši mesto.';
  if (!/^\d{5}$/.test(zip)) e.zip = 'Poštanski broj ima 5 cifara.';
  if (!COUNTRIES[countryCode]) e.country = 'Izaberi zemlju.';
  return e;
}

export function normalizePhone(raw, countryCode) {
  const country = COUNTRIES[countryCode] || COUNTRIES.RS;
  let p = String(raw || '').replace(/[\s\-\/().]/g, '');
  if (p.startsWith('00')) p = '+' + p.slice(2);
  if (p.startsWith('+')) return p;
  if (p.startsWith('0')) p = p.slice(1);
  return country.phone + p;
}
