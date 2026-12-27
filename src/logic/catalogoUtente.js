// Catalogo modificabile: le tue correzioni alle specie, le specie nuove e le tue cultivar.
// Si salvano nel terreno scelto (props.catalog) e si applicano sopra il catalogo originale,
// che resta intatto qui sotto: "Ripristina" torna sempre ai valori di partenza.
//
// props.catalog = {
//   crops: { [specie]: { f, m, v, g, w, file, dist, ali, bot, note, q, waste, loss } },   // q = resa q/ha (pianura)
//   cv:    { [specie]: [[nome, descrizione, da, a, cicloMin, cicloMax], …] }         // come data/cultivar.js
// }
import { BOT, C, CROPS, PER } from '../data/catalogo.js';
import { CV } from '../data/cultivar.js';
import { RESE } from '../data/rese.js';
import { S } from '../store.js';

// copia dei valori originali (presa una volta sola, prima di ogni modifica)
const O = {
  crops: CROPS.map(r => [...r]), per: { ...PER }, bot: { ...BOT },
  cv: Object.fromEntries(Object.entries(CV).map(([k, v]) => [k, v.map(x => [...x])])),
  rese: Object.fromEntries(Object.entries(RESE).map(([k, v]) => [k, [...v]])),
};
export const original = name => {
  const r = O.crops.find(x => x[0] === name);
  return r && { f: r[1], m: r[2], v: r[3], g: r[4], w: r[5], file: r[6], dist: r[7], bot: O.bot[name] || '', note: O.per[name] || '', q: O.rese[name]?.[0], waste: O.rese[name]?.[3], loss: O.rese[name]?.[4] };
};
export const isBuiltin = name => O.crops.some(r => r[0] === name);
export const catalogOf = () => S.sites.find(x => x.id === S.site)?.props?.catalog || { crops: {}, cv: {} };

const refill = (obj, src) => { for (const k of Object.keys(obj)) delete obj[k]; Object.assign(obj, src); };
let sig = '';
// Rimette il catalogo originale e ci applica quello del terreno. Restituisce true se è cambiato qualcosa.
export function applyCatalog() {
  const cat = catalogOf(), s = JSON.stringify(cat);
  if (s === sig) return false;
  sig = s;
  CROPS.length = 0; O.crops.forEach(r => CROPS.push([...r]));
  refill(PER, O.per); refill(BOT, O.bot);
  refill(CV, Object.fromEntries(Object.entries(O.cv).map(([k, v]) => [k, v.map(x => [...x])])));
  refill(RESE, Object.fromEntries(Object.entries(O.rese).map(([k, v]) => [k, [...v]])));
  for (const [n, o] of Object.entries(cat.crops || {})) {
    let row = CROPS.find(r => r[0] === n);
    if (!row) { row = [n, 'leg', 'T', 0, 60, 30, 2, 30]; CROPS.push(row); }
    ['f', 'm', 'v', 'g', 'w', 'file', 'dist'].forEach((k, i) => { if (o[k] != null && o[k] !== '') row[i + 1] = o[k]; });
    if (o.note != null) PER[n] = o.note;
    if (o.bot) BOT[n] = o.bot;
    if (o.q > 0 || o.waste != null || o.loss != null) {
      const r = RESE[n] || [null, null, 'tuo', 10, 10, ''];
      RESE[n] = [o.q > 0 ? o.q : r[0], o.q > 0 ? null : r[1], o.q > 0 ? 'tuo' : r[2], o.waste ?? r[3], o.loss ?? r[4], r[5]];
      if (!(RESE[n][0] > 0)) delete RESE[n];
    }
  }
  refill(C, Object.fromEntries(CROPS.map(r => [r[0], { n: r[0], f: r[1], m: r[2], v: r[3], g: r[4], w: r[5], file: r[6], dist: r[7], ali: cat.crops?.[r[0]]?.ali ?? null }])));
  for (const [crop, list] of Object.entries(cat.cv || {})) if (C[crop]) CV[crop] = (CV[crop] || []).concat(list.map(x => [...x]));
  return true;
}
