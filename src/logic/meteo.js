// Meteo del terreno (Open-Meteo, dati CC BY 4.0) e bilancio idrico delle aiuole.
//
// - Previsioni e ultimi 92 giorni: https://api.open-meteo.com/v1/forecast (past_days=92, forecast_days=7)
// - Inverni passati (pioggia dal 1° ottobre al 28 febbraio, per la concimazione): archivio ERA5
//   https://archive-api.open-meteo.com/v1/archive (arriva con circa 5 giorni di ritardo)
// I dati restano in memoria sul telefono (localStorage) per 3 ore, così funziona anche senza rete.
//
// Bilancio idrico (metodo FAO-56 con i volumi massimi dei disciplinari ER):
//   consumo del giorno (mm) = ET0 × Kc della coltura in quella fase
//   deficit di oggi = deficit di ieri + consumo − pioggia − irrigazioni (mai sotto zero)
//   si irriga quando il deficit arriva al volume massimo per intervento (35/45/55 mm per terreno
//   sciolto/medio/argilloso), dando al massimo quel volume.
import { C } from '../data/catalogo.js';
import { VMAX, kcAt } from '../data/kc.js';
import { S, renderAll } from '../store.js';
import { add, today } from './date.js';
import { tl } from './calendario.js';
import { bedArea, totalArea } from './rotazione.js';

export const METEO_SRC = 'Dati meteo: Open-Meteo.com (CC BY 4.0), modelli meteorologici nazionali e Copernicus ERA5';
const site = () => S.sites.find(x => x.id === S.site);

// Posizione del terreno: quella salvata, altrimenti il centro degli elementi disegnati sulla mappa
export function locOf() {
  const l = site()?.props?.loc;
  if (l?.lat) return { ...l, src: 'salvata' };
  const pts = [];
  const walk = c => Array.isArray(c[0]) ? c.forEach(walk) : pts.push(c);
  S.features.forEach(f => f.geom?.coordinates && walk(f.geom.coordinates));
  if (!pts.length) return null;
  return { lon: pts.reduce((s, p) => s + p[0], 0) / pts.length, lat: pts.reduce((s, p) => s + p[1], 0) / pts.length, src: 'mappa' };
}

const KEY = 'precihortus-meteo';
const cache = (() => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } })();
const keep = () => { try { localStorage.setItem(KEY, JSON.stringify(cache)); } catch { /* memoria piena: pazienza */ } };
const ll = l => `${l.lat.toFixed(2)},${l.lon.toFixed(2)}`;
const busy = new Set();
const days = d => Object.fromEntries(d.time.map((t, i) => [t, { p: d.precipitation_sum[i], et0: d.et0_fao_evapotranspiration[i], tmax: d.temperature_2m_max[i], tmin: d.temperature_2m_min[i] }]));

async function get(key, url) {
  if (busy.has(key)) return; busy.add(key);
  try {
    const r = await fetch(url);
    if (!r.ok) throw new Error('HTTP ' + r.status);
    const j = await r.json();
    cache[key] = { at: Date.now(), d: days(j.daily) };
    keep(); renderAll();
  } catch (e) { cache[key] = { ...(cache[key] || {}), err: String(e.message || e), at: cache[key]?.at || 0, tried: Date.now() }; }
  finally { busy.delete(key); }
}

// Giorni meteo (passati 92 + prossimi 7) del terreno, o null se non ancora scaricati
export function weather() {
  const l = locOf(); if (!l) return null;
  const k = 'f:' + ll(l), c = cache[k];
  if ((!c || Date.now() - c.at > 3 * 3600e3) && (!c?.tried || Date.now() - c.tried > 600e3) && navigator.onLine !== false)
    get(k, `https://api.open-meteo.com/v1/forecast?latitude=${l.lat.toFixed(4)}&longitude=${l.lon.toFixed(4)}&daily=precipitation_sum,et0_fao_evapotranspiration,temperature_2m_max,temperature_2m_min&past_days=92&forecast_days=7&timezone=Europe%2FRome`);
  return c?.d ? { d: c.d, at: c.at, err: c.err, loc: l } : c?.err ? { err: c.err, loc: l } : null;
}

// Pioggia dell'inverno che finisce il 28/29 febbraio dell'anno y (dal 1° ottobre dell'anno prima). null = non disponibile.
export function winterRain(y) {
  const l = locOf(); if (!l) return null;
  const end = `${y}-02-28`, endLeap = new Date(y, 1, 29).getMonth() === 1 ? `${y}-02-29` : end;
  if (endLeap > add(today(), -6)) return null; // inverno non ancora finito o dati non ancora nell'archivio
  const k = `w${y}:` + ll(l), c = cache[k];
  if (!c?.d) { if (!c?.tried || Date.now() - c.tried > 600e3) get(k, `https://archive-api.open-meteo.com/v1/archive?latitude=${l.lat.toFixed(4)}&longitude=${l.lon.toFixed(4)}&start_date=${y - 1}-10-01&end_date=${endLeap}&daily=precipitation_sum,et0_fao_evapotranspiration,temperature_2m_max,temperature_2m_min&timezone=Europe%2FRome`); return null; }
  return Math.round(Object.values(c.d).reduce((s, x) => s + (x.p || 0), 0));
}
// Inverno che precede una data di semina o trapianto
export const winterBefore = date => { const y = +date.slice(0, 4), m = +date.slice(5, 7); return m >= 3 ? y : y - 1; };

const texGroup = () => { const t = S.sites.find(x => x.id === S.site)?.props?.soil?.tex; return !t ? null : ['S', 'SF', 'FS'].includes(t) ? 'sab' : ['F', 'FL', 'FA', 'FSA', 'L'].includes(t) ? 'med' : 'arg'; };
export const vmax = () => VMAX[texGroup() || 'med'];

// mm di acqua di irrigazione registrati per un'aiuola in un giorno (litri ÷ superficie)
function irrMm(bed, date) {
  // (l'acqua data a un campo o frutteto della mappa ha "feat" e non riguarda le aiuole)
  return S.logs.filter(l => (l.t === 'irr' || l.t === 'fert') && l.date === date && l.q > 0 && !l.feat && (+l.bed === +bed || !+l.bed))
    .reduce((s, l) => s + l.q / (+l.bed ? bedArea(bed) : totalArea()), 0);
}

// Bilancio idrico di una coltura in campo fino a oggi, con la previsione dei prossimi giorni
export function balance(p, w) {
  const t = tl(p); if (!t || !w?.d) return null;
  const now = today(), first = Object.keys(w.d).sort()[0];
  if (t.field > now || t.he < now) return null;
  const len = Math.max(1, (new Date(t.he) - new Date(t.field)) / 864e5);
  const frac = d => Math.min(1, Math.max(0, (new Date(d) - new Date(t.field)) / 864e5 / len));
  let D = 0, d = t.field > first ? t.field : first, rain7 = 0, irr7 = 0, et7 = 0;
  for (; d <= now; d = add(d, 1)) {
    const x = w.d[d]; if (!x) continue;
    const etc = (x.et0 || 0) * kcAt(p.crop, frac(d)), irr = irrMm(p.bed, d);
    D = Math.max(0, D + etc - (x.p || 0) - irr);
    if (d > add(now, -7)) { rain7 += x.p || 0; irr7 += irr; et7 += etc; }
  }
  // prossimi giorni: consumo medio e pioggia prevista
  const next = Object.keys(w.d).filter(k => k > now).sort().slice(0, 3).map(k => ({ etc: (w.d[k].et0 || 0) * kcAt(p.crop, frac(k)), p: w.d[k].p || 0 }));
  const etcNext = next.length ? next.reduce((s, x) => s + x.etc, 0) / next.length : et7 / 7;
  const rainNext = next.reduce((s, x) => s + x.p, 0);
  const V = vmax(), bedM2 = bedArea(p.bed);
  const daysLeft = etcNext > 0 ? Math.max(0, (V - D) / etcNext) : Infinity;
  const state = D >= V ? 'irriga' : rainNext >= D + etcNext * 3 && D > 0 ? 'pioggia' : daysLeft <= 2 ? 'presto' : 'ok';
  return { D, V, kc: kcAt(p.crop, frac(now)), etcNext, rainNext, rain7, irr7, et7, daysLeft, state, liters: Math.min(D, V) * bedM2, partial: t.field < first };
}

// Avvisi: gelo o caldo forte nei prossimi 7 giorni con colture sensibili in campo
const TENDER = new Set(['sol', 'cuc']);
const TENDER_X = new Set(['Fagiolino', 'Mais dolce', 'Ocra', 'Batata', 'Basilico']);
export function alerts(w) {
  if (!w?.d) return [];
  const now = today(), fut = Object.keys(w.d).filter(k => k > now).sort();
  const inField = d => S.plants.filter(p => { const t = tl(p); return t && t.field <= d && d <= t.he; });
  const out = [];
  for (const d of fut) {
    const x = w.d[d];
    if (x.tmin != null && x.tmin <= 2) {
      const sens = [...new Set(inField(d).filter(p => TENDER.has(C[p.crop]?.f) || TENDER_X.has(p.crop)).map(p => p.crop))];
      out.push({ d, t: 'gelo', v: x.tmin, crops: sens });
    }
    if (x.tmax != null && x.tmax >= 35) out.push({ d, t: 'caldo', v: x.tmax, crops: [...new Set(inField(d).map(p => p.crop))] });
  }
  return out;
}
