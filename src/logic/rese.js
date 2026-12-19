// Rese e conti della produzione: ogni registrazione (raccolto, scarto, vendita, acqua)
// viene collegata a una coltura del piano, così si possono fare i conti per specie e cultivar.
import { C } from '../data/catalogo.js';
import { S } from '../store.js';
import { add, pd } from './date.js';
import { bedArea } from './rotazione.js';
import { tl } from './calendario.js';
import { plantsPerBed } from './produzione.js';

const HARV = new Set(['racc', 'vend', 'scarto']);

// Colture di un'aiuola che possono aver dato quella registrazione, la più probabile per prima
export function candidates(bed, date, t = 'racc') {
  const h = HARV.has(t);
  return S.plants.filter(p => +p.bed === +bed).map(p => ({ p, t: tl(p) }))
    // il raccolto (e la vendita) può arrivare qualche settimana dopo la fine prevista
    .filter(x => x.t && x.t.field <= date && date <= add(x.t.he, h ? 30 : 0))
    .sort((a, b) => {
      if (h) { const ia = date >= add(a.t.hs, -21), ib = date >= add(b.t.hs, -21); if (ia !== ib) return ia ? -1 : 1; }
      return a.t.field < b.t.field ? 1 : -1;
    })
    .map(x => x.p);
}

// Coltura di una registrazione: quella scelta nel registro, altrimenti quella presente nell'aiuola
export function cropOf(l) {
  if (l.pid) { const p = S.plants.find(x => x.id === l.pid); if (p) return { crop: p.crop, cv: p.cv || '', p }; }
  if (l.crop) return { crop: l.crop, cv: l.cv || '', p: null };
  if (!(+l.bed)) return null;
  const p = candidates(l.bed, l.date, l.t)[0];
  return p ? { crop: p.crop, cv: p.cv || '', p } : null;
}

const harvestYear = p => (t => t ? pd(t.hs).getFullYear() : null)(tl(p));
export const years = () => [...new Set([...S.logs.map(l => +l.date.slice(0, 4)), ...S.plants.map(harvestYear)].filter(Boolean))].sort((a, b) => b - a);

// Numeri di un insieme di colture e registrazioni
function figures(plants, logs) {
  const s = k => logs.filter(l => l.t === k).reduce((a, l) => a + (+l.q || 0), 0);
  const kgSold = logs.filter(l => l.t === 'vend').reduce((a, l) => a + (+l.kg || 0), 0);
  const eurWithKg = logs.filter(l => l.t === 'vend' && +l.kg > 0).reduce((a, l) => a + (+l.q || 0), 0);
  const m2 = plants.length * bedArea();
  const nPl = plants.reduce((a, p) => a + (C[p.crop] ? plantsPerBed(C[p.crop]) : 0), 0);
  const kg = s('racc'), waste = s('scarto'), eur = s('vend'), water = s('irr') + s('fert');
  return {
    n: plants.length, m2, nPl, kg, waste, net: Math.max(0, kg - waste), eur, kgSold, water,
    wastePct: kg ? waste / kg * 100 : null,
    kgM2: m2 ? kg / m2 : null, kgPl: nPl ? kg / nPl : null, eurM2: m2 ? eur / m2 : null,
    // prezzo medio: dalle vendite con i kg indicati; se mancano, incasso / kg al netto degli scarti
    price: kgSold ? eurWithKg / kgSold : kg - waste > 0 ? eur / (kg - waste) : null, priceFromSold: !!kgSold,
    lKg: kg ? water / kg : null,
  };
}

// Panoramica filtrata. f = { crop, cv, year }. Le righe sono per specie, per cultivar
// (se è scelta la specie) o per singola coltura del piano (se è scelta anche la cultivar).
export function overview(f) {
  const inYear = d => !f.year || +String(d).slice(0, 4) === +f.year;
  const match = x => x && (!f.crop || x.crop === f.crop) && (!f.cv || x.cv === f.cv);
  const plants = S.plants.filter(p => match({ crop: p.crop, cv: p.cv || '' }) && (!f.year || harvestYear(p) === +f.year));
  const logs = S.logs.filter(l => ['racc', 'vend', 'scarto', 'irr', 'fert'].includes(l.t) && inYear(l.date))
    .map(l => ({ l, c: cropOf(l) }));
  const mine = logs.filter(x => match(x.c));
  const level = f.cv ? 'p' : f.crop ? 'cv' : 'crop';
  const keyP = p => level === 'p' ? p.id : level === 'cv' ? (p.cv || '') : p.crop;
  const keyL = x => level === 'p' ? (x.c.p ? x.c.p.id : '?') : level === 'cv' ? x.c.cv : x.c.crop;
  const keys = [...new Set([...plants.map(keyP), ...mine.map(keyL)])];
  const rows = keys.map(k => {
    const ps = plants.filter(p => keyP(p) === k), ls = mine.filter(x => keyL(x) === k).map(x => x.l);
    const p = level === 'p' ? S.plants.find(x => x.id === k) : null;
    return { key: k, p, crop: level === 'crop' ? k : f.crop, cv: level === 'cv' ? k : f.cv || '', ...figures(ps, ls) };
  }).filter(r => r.n || r.kg || r.eur || r.waste).sort((a, b) => b.eur - a.eur || b.kg - a.kg);
  // registrazioni di raccolto/vendita che non si riesce a collegare a nessuna coltura
  const orphan = !f.crop ? logs.filter(x => !x.c && HARV.has(x.l.t)).map(x => x.l) : [];
  return { level, rows, tot: figures(plants, mine.map(x => x.l)), orphan, plants, logs: mine.map(x => x.l) };
}

// Inizio settimana (lunedì) di una data
export const weekOf = d => { const x = pd(d), g = (x.getDay() + 6) % 7; return add(d, -g); };

// kg raccolti per settimana, e kg previsti dalle colture del piano con resa salvata
// (resa per pianta distribuita in modo uniforme nei giorni di raccolta)
export function weekly(o, yields) {
  const real = {}, exp = {};
  o.logs.filter(l => l.t === 'racc').forEach(l => { const w = weekOf(l.date); real[w] = (real[w] || 0) + (+l.q || 0); });
  let anyExp = false;
  o.plants.forEach(p => {
    const y = yields[p.crop + '|' + (p.cv || '')] || yields[p.crop + '|'], c = C[p.crop], t = tl(p);
    if (!y || !c || !t) return;
    anyExp = true;
    const days = Math.max(1, Math.round((pd(t.he) - pd(t.hs)) / 864e5)), perDay = plantsPerBed(c) * y.y / days;
    for (let d = t.hs; d < t.he; d = add(d, 1)) { const w = weekOf(d); exp[w] = (exp[w] || 0) + perDay; }
  });
  return { real, exp: anyExp ? exp : null };
}
