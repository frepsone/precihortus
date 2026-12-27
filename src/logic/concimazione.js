// Piano di concimazione con le schede a dose standard della Regione Emilia-Romagna (vedi data/concimazione.js).
//
// Per ogni coltura del piano:
//  1. dose di partenza: N della scheda; P2O5 e K2O secondo la dotazione del terreno (dall'analisi);
//  2. voci della scheda che aumentano o riducono la dose. Alcune le spunta l'app da sola:
//     - resa attesa sotto/sopra la produzione normale della scheda (dalla resa per pianta che usi nel piano);
//     - sostanza organica scarsa/elevata e calcare attivo alto (dall'analisi);
//     - "dal terzo ciclo" se è almeno la terza volta che la stessa specie va nella stessa aiuola nell'anno;
//     - "successione a leguminosa" se prima, nella stessa aiuola, c'era una leguminosa (Fabacee);
//     - semine/trapianti precoci (data della coltura) e terreno compatto o inverno piovoso (dati del terreno);
//     le altre (ammendante, paglia interrata, …) le spunti tu, e puoi togliere anche quelle automatiche;
//  3. per l'azoto la somma degli aumenti non può superare il massimo della scheda (Nx).
// Le dosi sono per ettaro di campo (camminamenti compresi, come le rese regionali): per l'aiuola
// si moltiplica per la superficie (larghezza aiuola + camminamento) × lunghezza × parte occupata.
import { BOT, C } from '../data/catalogo.js';
import { DOSI, calAttClass, kClass, pClass, soClass } from '../data/concimazione.js';
import { S } from '../store.js';
import { tl } from './calendario.js';
import { bedArea, lenOf } from './rotazione.js';
import { corridor, expectedYield, plantsPerBed, shareOf } from './produzione.js';
import { winterBefore, winterRain } from './meteo.js';

const site = () => S.sites.find(x => x.id === S.site) || { props: {} };
export const soilOf = () => site().props?.soil || {};
export const fertOf = () => site().props?.fert || {};

// Classi di dotazione del terreno dall'analisi (null = dato mancante)
export function soilClasses(s = soilOf()) {
  const p = s.p > 0 ? (s.pU === 'P2O5' ? s.p / 2.29 : s.p) : null;
  const k = s.k > 0 ? (s.kU === 'K2O' ? s.k / 1.2 : s.k) : null;
  return { so: soClass(s.tex, s.so), p: pClass(p), k: kClass(s.tex, k, s.mgk), cal: calAttClass(s.cal) === 'alto' };
}

// Resa attesa della coltura in t/ha (dalla resa per pianta del piano)
export function yieldTha(p) {
  const c = C[p.crop], e = expectedYield(p.crop, p.cv);
  if (!c || !e?.y) return null;
  return e.y * plantsPerBed(c, p.bed) / ((S.cfg.wid + corridor()) * lenOf(p.bed)) * 10;
}

const MESI = { gennaio: 1, febbraio: 2, marzo: 3, aprile: 4, maggio: 5, giugno: 6, luglio: 7, agosto: 8, settembre: 9, ottobre: 10, novembre: 11, dicembre: 12 };
// "prima del 10 aprile" / "entro fine maggio" → la data della coltura rientra?
function early(text, date) {
  const md = date.slice(5);
  let m = text.match(/prima del (\d+)\s*°?\s*(\w+)/i);
  if (m && MESI[m[2].toLowerCase()]) return md < String(MESI[m[2].toLowerCase()]).padStart(2, '0') + '-' + String(m[1]).padStart(2, '0');
  m = text.match(/entro fine (\w+)/i);
  if (m && MESI[m[1].toLowerCase()]) return md <= String(MESI[m[1].toLowerCase()]).padStart(2, '0') + '-31';
  return false;
}
const threshold = t => { const m = t.match(/(\d+(?:,\d+)?)\s*t\s*\/\s*ha/); return m ? +m[1].replace(',', '.') : null; };

// Voci spuntate dall'app per una coltura del piano
export function autoKeys(p, d = DOSI[p.crop], cls = soilClasses()) {
  const on = new Set(), s = soilOf();
  if (!d) return on;
  const all = [...d.iN, ...d.iP, ...d.iK];
  // resa attesa (non per le specie senza scheda propria: la produzione normale è di un'altra coltura)
  const y = d.est ? null : yieldTha(p);
  if (y != null) for (const [k, , t] of all) {
    const th = threshold(t) ?? (k === 'yl' ? d.b?.[0] : d.b?.[1]);
    if (k === 'yl' && th && y < th) on.add('yl');
    if (k === 'yh' && th && y > th) on.add('yh');
  }
  if (cls.so === 'scarsa') on.add('soL');
  if (cls.so === 'elevata') on.add('soH');
  if (cls.cal) on.add('cal');
  // inverno piovoso: spunta tua nell'analisi, oppure più di 300 mm dal 1° ottobre al 28 febbraio nei dati meteo
  if (s.rain || winterRain(winterBefore(p.date)) > 300) on.add('pio');
  if (s.compact) on.add('cmp');
  for (const [k, , t] of all) if (k === 'pre' && early(t, p.date)) on.add('pre');
  // stessa aiuola: cicli ripetuti nell'anno e coltura precedente
  const bed = S.plants.filter(x => +x.bed === +p.bed && x.id !== p.id);
  const year = p.date.slice(0, 4);
  const before = bed.filter(x => x.date < p.date || (x.date === p.date && x.id < p.id));
  if (before.filter(x => x.crop === p.crop && x.date.slice(0, 4) === year).length >= 2) on.add('cic');
  const prev = before.map(x => ({ x, t: tl(x) })).filter(o => o.t && o.t.he <= p.date).sort((a, b) => a.t.he < b.t.he ? 1 : -1)[0];
  if (prev && BOT[prev.x.crop] === 'Fabacee') on.add('leg');
  return on;
}

// Dose di una coltura del piano. Restituisce le dosi per ettaro, le voci e i kg per la sua superficie.
export function doseOf(p) {
  const d = DOSI[p.crop], c = C[p.crop];
  if (!d || !c) return null;
  const cls = soilClasses(), auto = autoKeys(p, d, cls), user = fertOf()[p.id] || {};
  const on = k => k in user ? !!user[k] : auto.has(k);
  const ci = x => ({ scarsa: 0, normale: 1, elevata: 2 })[x] ?? 1;
  const sum = list => list.filter(([k]) => on(k)).reduce((a, [, v]) => a + v, 0);
  let up = d.iN.filter(([k, v]) => on(k) && v > 0).reduce((a, [, v]) => a + v, 0);
  const capped = up > d.Nx;
  up = Math.min(up, d.Nx);
  const N = Math.max(0, d.N + up + d.iN.filter(([k, v]) => on(k) && v < 0).reduce((a, [, v]) => a + v, 0));
  const P = Math.max(0, d.P[ci(cls.p)] + sum(d.iP));
  const K = Math.max(0, d.K[ci(cls.k)] + sum(d.iK));
  const share = shareOf(p);
  const ha = (S.cfg.wid + corridor()) * lenOf(p.bed) * share / 1e4;   // superficie di campo, camminamento compreso
  const bedM2 = bedArea(p.bed) * share;                   // superficie dell'aiuola da concimare
  return { d, cls, auto, user, on, N, P, K, capped, ha, bedM2, kgN: N * ha, kgP: P * ha, kgK: K * ha, y: d.est ? null : yieldTha(p) };
}

// Prodotto (concime) che copre l'azoto: kg di prodotto e quanto P2O5 e K2O porta con sé
export function product(kgN, prod) {
  if (!prod || !(prod.n > 0)) return null;
  const kg = kgN / (prod.n / 100);
  return { kg, P: kg * (prod.p || 0) / 100, K: kg * (prod.k || 0) / 100 };
}
