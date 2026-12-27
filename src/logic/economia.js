// Conto economico del piano: costi, ricavi, ore e margini per ogni riga, poi riepiloghi.
//
// PLV = resa (kg/m² di campo) × superficie di campo × quota vendibile × prezzo medio ponderato tra i canali.
// Superficie di campo = (larghezza aiuola + corridoio) × lunghezza: le rese per ettaro comprendono i passaggi.
// Costi diretti = piantine o semi + concimi + difesa + acqua + materiali (quota dell'anno).
// Manodopera = solo le ore degli assunti (deciso con l'utente): settimana per settimana, quelle oltre le ore coperte
// dalle persone dell'azienda (Calendario, Ore e persone), divise tra le colture in proporzione alle ore di ognuna.
// Margine lordo = PLV − costi diretti − manodopera. Margine netto = margine lordo − spese generali
// (divise in proporzione ai m² di aiuola). Resa dell'ora di lavoro = (PLV − costi diretti) / ore.
// Un anno comprende le colture che INIZIANO la raccolta in quell'anno.
// Un dato che manca vale zero nei conti ma viene sempre segnalato: il risultato è incompleto.
import { C } from '../data/catalogo.js';
import { DOSI } from '../data/concimazione.js';
import { ISMEA, ISMEA_SRC } from '../data/ismea.js';
import { PREZZI } from '../data/prezzi.js';
import { CROP_P, DEF_FAL, DEF_QV, GEN_P, LAB_SRC, WHOLE_SRC, YIELD_SRC, labour } from '../data/economia.js';
import { S, saveSite } from '../store.js';
import { MN, pd, today } from './date.js';
import { BL, bedArea, blockOf, lenOf, secOf } from './rotazione.js';
import { dripOf, tl } from './calendario.js';
import { corridor, plantsOf, plantsPerBed, shareOf, zoneOf } from './produzione.js';
import { doseOf, product } from './concimazione.js';
import { cropOf } from './rese.js';
import { each, jobs, lab as labSet, total, wkDate, wkOf } from './lavoro.js';

const site = () => S.sites.find(x => x.id === S.site);
const eco = () => site()?.props?.eco || {};
const has = v => v != null && v !== '';
export const refLen = () => lenOf(1); // aiuola di riferimento dei valori "per aiuola"
const PER = new Set(CROP_P.filter(p => p.per === 'bed').map(p => p.k));

/* ---------- Parametri ---------- */
export const unitOf = (crop, cv = '') => { const c = eco().c || {}; return c[crop + '|' + cv]?.u || c[crop + '|']?.u || 'kg'; };

export function gen(k) {
  const own = eco().g?.[k], p = GEN_P.find(x => x.k === k);
  return has(own) ? { v: own, own: true, src: 'confermato da te' } : p.d != null ? { v: p.d, src: p.s } : { v: null };
}
// Tipo di prodotto del terreno: convenzionale, se non hai scelto biologico certificato
export const isBio = () => !!eco().g?.bio;
// Prezzo all'origine medio nei giorni di raccolta delle colture indicate (senza colture: media dei 12 mesi)
function ismea(crop, ts) {
  const r = ISMEA[crop]; if (!r) return { v: null };
  const days = Array(12).fill(0);
  ts.forEach(t => { const z = pd(t.he); for (const d = pd(t.hs); d < z; d.setDate(d.getDate() + 1)) days[d.getMonth()]++; });
  if (!ts.length) days.fill(1);
  const used = days.map((n, i) => n ? i : -1).filter(i => i >= 0), ok = used.filter(i => r[i + 1] != null), names = l => l.map(i => MN[i]).join(', ');
  if (!ok.length) return { v: null, src: `${ISMEA_SRC} ("${r[0]}"): nessun prezzo nei mesi di raccolta (${names(used)})` };
  const w = ok.reduce((a, i) => a + days[i], 0), miss = used.filter(i => !ok.includes(i));
  return { v: ok.reduce((a, i) => a + days[i] * r[i + 1], 0) / w, src: `${ISMEA_SRC} ("${r[0]}"): media ${ts.length ? 'nei mesi di raccolta' : 'dell\'anno'} (${names(ok)}), da dicembre 2025 a novembre 2026${miss.length ? `. Senza quotazione: ${names(miss)}` : ''}` };
}
// Valore di un parametro di coltura: cultivar → specie → predefinito con la fonte. I valori "per aiuola" sono per metro.
// t = tempi di una riga del piano: serve al prezzo, che dipende dai mesi di raccolta
export function par(crop, cv, k, t) {
  const c = eco().c || {}, a = cv ? c[crop + '|' + cv]?.[k] : null, b = c[crop + '|']?.[k];
  if (has(a)) return { v: a, own: true, src: `confermato da te per ${cv}` };
  if (k === 'pd') { const o = site()?.props?.prices?.[crop]; return has(o) && unitOf(crop, cv) === 'kg' ? { v: o, own: true, src: 'prezzo messo da te (vale anche nella scheda Produzione)' } : has(b) ? { v: b, own: true, src: 'confermato da te' } : { v: null }; }
  if (has(b)) return { v: b, own: true, src: 'confermato da te' };
  const pz = unitOf(crop, cv) === 'pz', cc = C[crop], d = DOSI[crop], gross = S.cfg.wid + corridor();
  if (k === 'y') {
    if (pz) return { v: cc.file * 100 / cc.dist * (1 - par(crop, cv, 'fal').v / 100) / gross, src: 'calcolato: un pezzo per ogni pianta, tolte le fallanze' };
    if (!d?.b) return { v: null };
    return { v: (d.b[0] + d.b[1]) / 2 / 10, est: !!d.est, src: `${YIELD_SRC} "${d.s}": metà tra ${d.b[0]} e ${d.b[1]} t/ha${d.est ? `. La Regione non ha una scheda per questa specie: è quella di ${d.est}` : ''}` };
  }
  if (k === 'qv') return { v: DEF_QV.v, src: DEF_QV.s };
  if (k === 'fal') return { v: DEF_FAL.v, src: DEF_FAL.s };
  if (k === 'dir') return gen('dir');
  if (k === 'pi' && !isBio()) return pz ? { v: null } : ismea(crop, t ? [t] : S.plants.filter(p => p.crop === crop && (!cv || p.cv === cv)).map(tl).filter(Boolean));
  if (k === 'pi') { const r = PREZZI[crop]; return !pz && r?.[1] === 'BO' ? { v: r[0], src: WHOLE_SRC + (r[2] ? ` (${r[2]})` : '') } : { v: null }; }
  if (k === 'h' && byJobs()) { // somma dei tempi dei lavori, sull'aiuola di riferimento
    const y = par(crop, cv, 'y').v, kg = pz || y == null ? null : y * gross * refLen(), js = jobs({ crop, cv, bed: 1, date: today() }, kg);
    if (js.length && js.find(j => j.k === 'racc').h) return { v: total(js)[1] / refLen(), est: js.some(j => j.est), src: 'somma dei tempi dei singoli lavori (Calendario, Tempi dei lavori)' };
  }
  if (k === 'h') { const l = labour(crop, zoneOf()); return { v: l.days * 8 / 1e4 * gross, est: l.est, src: `${LAB_SRC}: "${l.row}", ${l.days} giornate/ha${l.est ? '. Per questa specie a raccolta manuale la tabella non ha una voce' : ''}` }; }
  return { v: null };
}
// Ore dai tempi dei singoli lavori, oppure dalla tabella regionale per ettaro (scelta in Calendario)
export const byJobs = () => !site()?.props?.lav?.rer;
function patch(f) { const s = site(); if (!s) return false; const props = structuredClone(s.props || {}); f(props); return saveSite({ ...s, props }); }
export const setGen = (k, v) => patch(p => { p.eco = { ...p.eco, g: { ...p.eco?.g } }; if (has(v)) p.eco.g[k] = v; else delete p.eco.g[k]; });
// v = null torna al predefinito
export function setPar(crop, cv, k, v) {
  return patch(p => {
    if (k === 'pd' && !cv && unitOf(crop) === 'kg') { p.prices = { ...p.prices }; if (has(v)) p.prices[crop] = v; else delete p.prices[crop]; return; }
    const key = crop + '|' + (cv || ''), c = p.eco?.c || {}, o = { ...c[key] };
    if (has(v)) o[k] = v; else delete o[k];
    // cambiando unità (kg o pezzi) resa, prezzi e tempi scritti prima non valgono più
    if (k === 'u') ['y', 'pi', 'pd', 'hr', 'hv'].forEach(x => delete o[x]);
    p.eco = { ...p.eco, c: { ...c, [key]: o } };
    if (!Object.keys(o).length) delete p.eco.c[key];
  });
}
// Prezzo medio al kg di una riga del piano, lo stesso del conto (scenario medio senza variazioni): ingrosso e vendita
// diretta pesati con la quota. null = manca un prezzo, oppure la coltura si vende a pezzi (pz)
export function kgPrice(p, t = tl(p)) {
  const cv = p.cv || '', q = k => par(p.crop, cv, k, t).v, d = q('dir') / 100, pi = q('pi'), pd = d > 0 ? q('pd') : 0;
  if (unitOf(p.crop, cv) === 'pz') return { v: null, pz: true };
  return { pi, v: (has(pi) || d >= 1) && has(pd) ? (1 - d) * (pi || 0) + d * pd : null };
}
export const perBed = k => PER.has(k);

/* ---------- Conto di una riga del piano ---------- */
export const PHASES = ['hp', 'hs', 'hc', 'hr', 'hv'];
export function calc(p, ctx = {}) {
  const c = C[p.crop], t = tl(p); if (!c || !t) return null;
  const cv = p.cv || '', g = k => ctx.g ? (ctx.g[k] ??= gen(k)).v : gen(k).v;
  const cache = ctx.c ? (ctx.c[p.crop + '|' + cv] ??= {}) : {}, v = k => (cache[k] ??= par(p.crop, cv, k)).v;
  const sh = shareOf(p), len = lenOf(p.bed) * sh, m2 = bedArea(p.bed) * sh, field = (S.cfg.wid + corridor()) * len, miss = new Set();
  const need = (x, k) => { if (!has(x)) miss.add(k); return +x || 0; };
  const sc = ctx.sc || 'm', fy = 1 + g(sc + 'Y') / 100, fp = 1 + g(sc + 'P') / 100;
  const pi = () => { const x = (cache.pi ??= par(p.crop, cv, 'pi')); return x.own || isBio() ? x.v : par(p.crop, cv, 'pi', t).v; };
  // ricavi
  const kgRaw = need(v('y'), 'y') * field * fy, kg = kgRaw * v('qv') / 100, dir = v('dir') / 100;
  let price = 0;
  if (dir < 1) price += (1 - dir) * need(pi(), 'pi');
  if (dir > 0) price += dir * need(v('pd'), 'pd');
  price = miss.has('pi') || miss.has('pd') ? 0 : price * fp; // con un prezzo mancante il ricavo non si calcola
  const plv = kg * price;
  // costi diretti
  const plants = plantsOf(p), cost = {};
  if (c.m === 'T') cost.pia = plants / (1 - v('fal') / 100) * need(v('pp'), 'pp');
  else cost.pia = need(v('seed'), 'seed') * len;
  if (has(v('conc'))) cost.conc = v('conc') * len;
  else {
    const pr = g('cfert') != null ? product(doseOf(p)?.kgN || 0, site()?.props?.fertProd) : null;
    if (pr) cost.conc = pr.kg * g('cfert'); else { cost.conc = 0; miss.add('conc'); }
  }
  const nt = need(v('nt'), 'nt'); cost.dif = nt ? nt * need(v('ct'), 'ct') * len : 0;
  const water = ctx.water?.[p.id] && t.he < today() ? ctx.water[p.id] / 1000 : need(v('mm'), 'mm') * m2 / 1000; // m³: a fine coltura quelli del Registro
  cost.acq = water * need(g('water'), 'water');
  const y1 = x => Math.max(1, +v(x) || 1), n = dripOf(c), bed = ctx.drip?.[p.bed] || { max: n, sum: n };
  // l'aiuola ha le ali della coltura che ne vuole di più; il costo si divide tra le colture dell'anno in proporzione alle ali di ognuna
  const ala = n ? need(g('ala'), 'ala') * bed.max * n / bed.sum : 0, alaY = n ? need(g('alaY'), 'alaY') : 0;
  cost.mat = ((v('telo') || 0) / y1('teloY') + (v('tut') || 0) / y1('tutY') + (v('rete') || 0) / y1('reteY')) * len + (alaY ? ala * lenOf(p.bed) / alaY : 0);
  const direct = cost.pia + cost.conc + cost.dif + cost.acq + cost.mat;
  // ore: la somma delle fasi, se ne hai scritta almeno una; altrimenti il totale
  const byPhase = PHASES.some(k => has(v(k)));
  const ph = byPhase ? { hp: (v('hp') || 0) * len, hs: (v('hs') || 0) * len, hc: (v('hc') || 0) * len, hr: (v('hr') || 0) * kgRaw, hv: (v('hv') || 0) * kg } : null;
  const js = jobs(p, unitOf(p.crop, cv) === 'kg' && has(v('y')) ? kgRaw : null, t), useJobs = !ph && byJobs() && !par(p.crop, cv, 'h').own && !!js.find(j => j.k === 'racc').h;
  const hours = ph ? PHASES.reduce((a, k) => a + ph[k], 0) : useJobs ? total(js)[1] : need(v('h'), 'h') * len;
  const lab = hours * need(g('wage'), 'wage');
  return { p, t, c, drip: n, u: unitOf(p.crop, cv), m2, field, plants, kg, kgRaw, price, plv, cost, direct, hours, ph, jobs: js, useJobs, lab, water, gm: plv - direct - lab, miss };
}

const harvestYear = p => (t => t ? +t.hs.slice(0, 4) : null)(tl(p));
export const ecoYears = () => [...new Set(S.plants.map(harvestYear).filter(Boolean))].sort();
export const FIX = ['rent', 'amm', 'ass', 'gen'];

// Ore a settimana coperte dalle persone dell'azienda
export const ownHours = () => (+labSet().ppl || 0) * (+labSet().hw || 0);
// Ore di una riga divise per settimana: f(settimana, ore)
function hoursBy(r, f) {
  const sp = (a, b, tot) => { if (!tot) return; const n = Math.max(1, b - a); for (let d = a; d < a + n; d++) f(wkOf(d), tot / n); };
  const s = dn(r.t.field), a = dn(r.t.hs), z = dn(r.t.he);
  if (r.ph) { sp(s - 28, s, r.ph.hp); sp(s, s + 7, r.ph.hs); sp(s + 7, z, r.ph.hc); sp(a, z, r.ph.hr + r.ph.hv); }
  else if (r.useJobs) r.jobs.forEach(j => j.h && each(j, (d, q) => f(wkOf(d), j.h[1] * q)));
  else sp(s - 28, z, r.hours);
}

export function budget(year, sc = 'm') {
  const plants = S.plants.filter(p => harvestYear(p) === +year && +p.bed >= 1 && +p.bed <= S.cfg.beds);
  const ids = new Set(plants.map(p => p.id)), drip = {}, water = {}, real = {}, byBed = {};
  plants.forEach(p => { const n = dripOf(C[p.crop]), o = drip[p.bed] ||= { max: 0, sum: 0 }; o.max = Math.max(o.max, n); o.sum += n; });
  let orphan = 0;
  for (const l of S.logs) {
    if (!['racc', 'vend', 'irr', 'fert'].includes(l.t)) continue;
    const c = cropOf(l), id = c?.p?.id;
    if (!id) { if (l.t === 'vend' && l.date.slice(0, 4) === String(year)) orphan += +l.q || 0; continue; }
    if (!ids.has(id)) continue;
    const r = real[id] || (real[id] = { kg: 0, eur: 0 });
    if (l.t === 'racc') r.kg += +l.q || 0; else if (l.t === 'vend') r.eur += +l.q || 0; else water[id] = (water[id] || 0) + (+l.q || 0);
  }
  const ctx = { sc, drip, water, g: {}, c: {} };
  const rows = plants.map(p => calc(p, ctx)).filter(Boolean);
  // ore di tutto il piano per settimana: anche le colture di altri anni occupano le vostre ore
  const cap = ownHours(), wk = new Map(), others = S.plants.filter(p => !ids.has(p.id)).map(p => calc(p, { sc, g: ctx.g, c: ctx.c })).filter(Boolean);
  rows.concat(others).forEach(r => hoursBy(r, (i, h) => wk.set(i, (wk.get(i) || 0) + h)));
  const wage = gen('wage').v;
  rows.forEach(r => {
    r.hired = 0; hoursBy(r, (i, h) => { r.hired += h * Math.max(0, 1 - cap / wk.get(i)); });
    r.lab = r.hired * (has(wage) ? +wage : 0); r.gm = r.plv - r.direct - r.lab;
    if (r.hired < .01) r.miss.delete('wage');
  });
  const fixed = FIX.reduce((a, k) => a + (gen(k).v || 0), 0), m2t = rows.reduce((a, r) => a + r.m2, 0);
  rows.forEach(r => { r.fix = m2t ? fixed * r.m2 / m2t : 0; r.real = real[r.p.id] || { kg: 0, eur: 0 }; byBed[r.p.bed] = bedArea(r.p.bed); });
  const missG = FIX.filter(k => !has(gen(k).v));
  // metri di ala da posare e aiuole per numero di ali
  const ala = { m: 0, n: {} };
  for (const b in drip) { ala.m += drip[b].max * lenOf(+b); ala.n[drip[b].max] = (ala.n[drip[b].max] || 0) + 1; }
  return { year, sc, cap, rows, fixed, missG, orphan, ala, land: Object.values(byBed).reduce((a, x) => a + x, 0) };
}

// Somma di più righe. land = m² di terreno (un'aiuola con due colture conta una volta sola)
export function sum(rows) {
  const o = { n: rows.length, plv: 0, direct: 0, lab: 0, gm: 0, fix: 0, hours: 0, hired: 0, m2: 0, kg: 0, pz: 0, kgR: 0, eurR: 0, water: 0, cost: { pia: 0, conc: 0, dif: 0, acq: 0, mat: 0 }, miss: new Set() };
  const beds = {};
  for (const r of rows) {
    for (const k of ['plv', 'direct', 'lab', 'gm', 'fix', 'hours', 'hired', 'm2', 'water']) o[k] += r[k];
    for (const k in o.cost) o.cost[k] += r.cost[k];
    o[r.u] += r.kg; o.kgR += r.real.kg; o.eurR += r.real.eur; r.miss.forEach(m => o.miss.add(m));
    beds[r.p.bed] = bedArea(r.p.bed);
  }
  o.land = Object.values(beds).reduce((a, x) => a + x, 0);
  o.net = o.gm - o.fix;
  o.own = o.hours - o.hired;
  o.perOwn = o.own >= 1 ? o.net / o.own : null; // quanto resta per ogni ora di lavoro vostra
  o.gmM2 = o.land ? o.gm / o.land : null;
  o.perH = o.hours ? (o.plv - o.direct) / o.hours : null;
  const q = o.kg && !o.pz ? o.kg : !o.kg && o.pz ? o.pz : 0; // il pareggio ha senso solo con una sola unità
  o.be = q ? (o.direct + o.lab + o.fix) / q : null; o.beU = o.pz ? 'pz' : 'kg';
  return o;
}
export const GROUPS = {
  crop: ['Coltura', r => r.p.crop], block: ['Blocco', r => 'Blocco ' + BL[blockOf(r.p.bed)]],
  sec: ['Settore', r => 'Settore ' + secOf(r.p.bed)], bed: ['Aiuola', r => 'Aiuola ' + r.p.bed],
};
export function groupBy(rows, by) {
  const m = new Map(), f = GROUPS[by][1];
  rows.forEach(r => { const k = f(r); (m.get(k) || m.set(k, []).get(k)).push(r); });
  return [...m].map(([key, l]) => ({ key, first: Math.min(...l.map(r => +r.p.bed)), ...sum(l) }));
}

// Ore e incassi per settimana. Ore senza fasi: uniformi da 28 giorni prima dell'impianto a fine raccolta.
// Con le fasi: preparazione nei 28 giorni prima, impianto nella prima settimana, cure fino a fine raccolta,
// raccolta e preparazione alla vendita (e incassi) uniformi nei giorni di raccolta.
const dn = d => { const x = pd(d); return Date.UTC(x.getFullYear(), x.getMonth(), x.getDate()) / 864e5; };
export function weeks(rows) {
  const w = new Map();
  const spread = (a, b, tot, k) => {
    if (!tot) return;
    const n = Math.max(1, b - a), q = tot / n;
    for (let d = a; d < a + n; d++) { const i = Math.floor((d + 3) / 7); const o = w.get(i) || w.set(i, { h: 0, e: 0 }).get(i); o[k] += q; }
  };
  for (const r of rows) {
    hoursBy(r, (i, h) => { (w.get(i) || w.set(i, { h: 0, e: 0 }).get(i)).h += h; });
    const a = dn(r.t.hs), z = dn(r.t.he);
    spread(a, z, r.plv, 'e');
  }
  if (!w.size) return [];
  const ks = [...w.keys()], out = [];
  for (let i = Math.min(...ks); i <= Math.max(...ks); i++) {
    const d = new Date((i * 7 - 3) * 864e5);
    out.push({ d: d.toISOString().slice(0, 10), ...(w.get(i) || { h: 0, e: 0 }) });
  }
  return out;
}

// Valori mancanti o ancora predefiniti ("da verificare") per le colture dell'anno, raggruppati per parametro
export function toCheck(b) {
  const crops = [...new Set(b.rows.map(r => r.p.crop + '|' + (r.p.cv || '')))].map(x => x.split('|')), out = [];
  GEN_P.forEach(p => { const x = gen(p.k); if (!x.own && !(p.opt && !has(x.v))) out.push({ l: p.l, g: true, miss: has(x.v) ? [] : ['generale'], def: has(x.v) ? ['generale'] : [] }); });
  CROP_P.forEach(p => {
    const miss = new Set(), def = new Set();
    crops.forEach(([crop, cv]) => {
      const c = C[crop], q = k => par(crop, cv, k).v; if (p.m && c.m !== p.m) return;
      if (p.k === 'h' && PHASES.some(k => has(q(k)))) return;
      if (p.k === 'pi' && q('dir') >= 100 || p.k === 'pd' && !(q('dir') > 0)) return;
      if (p.k === 'ct' && q('nt') === 0) return;
      if (p.k === 'conc' && b.rows.some(r => r.p.crop === crop && !r.miss.has('conc'))) return;
      const x = par(crop, cv, p.k);
      if (p.k === 'pi' && b.rows.some(r => r.p.crop === crop && r.miss.has('pi'))) { miss.add(crop); return; }
      if (!has(x.v)) { if (!p.opt) miss.add(crop); } else if (!x.own) def.add(crop);
    });
    if (miss.size || def.size) out.push({ l: p.l, miss: [...miss], def: [...def] });
  });
  return out;
}
