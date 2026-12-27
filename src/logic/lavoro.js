// Ore di lavoro: per ogni riga del piano l'elenco dei lavori con data, durata e ore [veloce, medio, lento].
// I tempi per metro sono riportati al passo delle aiuole del terreno (larghezza + corridoio).
// I tuoi tempi (sites.props.lav.t, "Specie|lavoro") sostituiscono quelli predefiniti.
import * as T from '../data/lavoro.js';
import { S, saveSite } from '../store.js';
import { add, pd } from './date.js';
import { lenOf } from './rotazione.js';
import { ops, tl } from './calendario.js';
import { plantsOf, shareOf } from './produzione.js';

const site = () => S.sites.find(x => x.id === S.site);
export const lab = () => site()?.props?.lav || {};
export function setLab(o) { const s = site(); return s ? saveSite({ ...s, props: { ...s.props, lav: { ...lab(), ...o } } }) : false; }
export function setTime(crop, k, v) { const t = { ...lab().t }; if (v > 0) t[crop + '|' + k] = v; else delete t[crop + '|' + k]; return setLab({ t }); }

// A quale tempo corrisponde una lavorazione del calendario (null = nessun dato)
function keyOf(txt) {
  return /^Concimazione/.test(txt) ? 'conc' : /^Lavorazione principale/.test(txt) ? 'lav' : /^(Affinamento|Assolcatura)/.test(txt) ? 'letto'
    : /^Falsa semina|assaggio superficiale/.test(txt) ? 'falsa' : /^Stesura/.test(txt) ? 'ala' : /archiatura|^Diserbo/.test(txt) ? 'sarch'
    : /legatura e sfemm|^Legatura e sfemm|^Posa dei tutori|^Tutoraggio|^Montaggio della rete|^Posa di rete/.test(txt) ? 'lega' : /incalzatura/.test(txt) ? 'rinc' : null;
}
// Tempo di un lavoro per una specie: { u, v: [veloce, medio, lento], src, est, own }
export function timeOf(c, k) {
  const n = c.n, telo = ops(c).some(x => /telo pacciamante/.test(x[1]));
  const own = lab().t?.[n + '|' + k];
  const sum = (a, b) => ({ u: 'm', v: a.v.map((x, i) => x + b.v[i]), src: `${a.src}. ${b.src}` });
  const hasAla = ops(c).some(x => /ala gocciolante|ali gocciolanti/.test(x[1]));
  const d = {
    conc: T.CONC, lav: lab().hand ? T.LAVH : T.LAVM, letto: T.LETTO, falsa: T.FALSA, ala: telo ? (hasAla ? sum(T.ALA, T.TELO) : T.TELO) : T.ALA,
    imp: T.IMP[n] || (c.m === 'T' ? T.IMP_T : T.IMP_D), sarch: T.SARCH[n] || (telo ? T.SARCH_T : T.SARCH_X), lega: n === 'Pomodoro' ? T.LEGA : T.TUT, rinc: T.RINC,
    irr: T.IRR, dif: T.DIF[n], racc: T.RACC[n], vend: T.RACC[n]?.all ? null : T.RACC[n] ? T.VEND[n] || T.VEND_X : null, fine: T.FINE[n] || T.FINE_X,
  }[k];
  if (!d) return own ? { u: k === 'racc' || k === 'vend' ? 'kg' : 'm', v: [own, own, own], src: 'tempo messo da te', own: true } : null;
  return own ? { ...d, v: [own, own, own], src: 'tempo messo da te', est: 0, own: true } : d;
}
// Lavori che una specie richiede, nell'ordine
export function keysOf(c) {
  const s = new Set(['conc', 'lav', 'letto', 'falsa', 'ala', 'imp', 'sarch', 'lega', 'rinc'].filter(k => k === 'imp' || k === 'sarch' || ops(c).some(x => keyOf(x[1]) === k)));
  return [...s, 'irr', ...(T.DIF[c.n] || lab().t?.[c.n + '|dif'] ? ['dif'] : []), 'racc', ...(T.RACC[c.n]?.all ? [] : ['vend']), 'fine'];
}

// Tutti i lavori di una riga. kg = raccolto previsto in kg (null = non si sa).
// at/to: giorno di inizio e fine; to manca = lavoro di un giorno solo. h = null: tempo sconosciuto
export function jobs(p, kg, t = tl(p)) {
  if (!t) return [];
  const c = t.c, sh = shareOf(p), len = lenOf(p.bed) * sh, pitch = (S.cfg.wid + S.cfg.cor) / T.PITCH, out = [];
  const qty = { m: len * pitch, pl: plantsOf(p), kg };
  const memo = {}, put = (k, l, at, to, part = 1) => {
    const x = memo[k] !== undefined ? memo[k] : memo[k] = k ? timeOf(c, k) : null, q = x && qty[x.u];
    // il tempo messo da te è per metro della tua aiuola: niente correzione del passo
    const f = x?.own && x.u === 'm' ? len : q;
    out.push({ k, l, at, to, h: x && f != null ? x.v.map(v => v * f * part) : null, est: !!x?.est, own: !!x?.own });
  };
  const list = ops(c), nS = list.filter(x => keyOf(x[1]) === 'sarch').length;
  list.forEach(([d, l]) => {
    const k = keyOf(l), cont = /poi ogni/.test(l);
    put(k, l, add(p.date, d), cont ? t.he : null, k === 'sarch' ? 1 / nS : 1);
  });
  if (!nS) put('sarch', 'Diserbo dei bordi e dei corridoi', add(p.date, 14), t.hs);
  put('imp', c.m === 'T' ? 'Trapianto' : 'Semina diretta', t.field);
  put('irr', T.JOBS.irr, t.field, t.he);
  if (timeOf(c, 'dif')) put('dif', T.JOBS.dif, add(t.field, 7), t.hs);
  put('racc', T.JOBS.racc, t.hs, t.he);
  if (!T.RACC[c.n]?.all) put('vend', T.JOBS.vend, t.hs, t.he);
  put('fine', T.JOBS.fine, t.he);
  return out;
}
export const total = js => js.reduce((a, j) => j.h ? a.map((x, i) => x + j.h[i]) : a, [0, 0, 0]);

/* ---------- Settimane ---------- */
export const dn = d => { const x = pd(d); return Date.UTC(x.getFullYear(), x.getMonth(), x.getDate()) / 864e5; };
export const wkOf = n => Math.floor((n + 3) / 7); // settimane dal lunedì
export const wkDate = i => new Date((i * 7 - 3) * 864e5).toISOString().slice(0, 10);
// Divide un lavoro tra i giorni che dura e chiama f(giorno, quota) — quota = parte delle ore
export function each(j, f) {
  const a = dn(j.at), z = j.to ? Math.max(a + 1, dn(j.to)) : a + 1;
  for (let d = a; d < z; d++) f(d, 1 / (z - a));
}

// Ore settimana per settimana di un anno solare, persone e spesa.
// rows = [{ jobs }]; own = ore a settimana coperte da voi; hw = ore a settimana di un operaio; wage = €/ora
export function staff(rows, year, { own = 0, hw = T.WEEK_H.v, wage = null } = {}) {
  const a = Date.UTC(year, 0, 1) / 864e5, z = Date.UTC(year + 1, 0, 1) / 864e5, w = new Map(), miss = new Set();
  for (let d = a; d < z; d++) { const i = wkOf(d); w.has(i) || w.set(i, { i, d: wkDate(i), h: [0, 0, 0], days: 0 }); w.get(i).days++; }
  const cat = {};
  for (const r of rows) for (const j of r.jobs) {
    if (!j.h) { if (j.k === 'racc' && j.at.slice(0, 4) === String(year)) miss.add(r.p.crop); continue; }
    each(j, (d, q) => { if (d < a || d >= z) return; const o = w.get(wkOf(d)).h; j.h.forEach((x, n) => { o[n] += x * q; }); cat[j.k] = (cat[j.k] || 0) + j.h[1] * q; });
  }
  const weeks = [...w.values()].map(x => {
    const cap = own * x.days / 7, extra = x.h.map(h => Math.max(0, h - cap));
    return { ...x, cap, extra, n: extra.map(e => Math.ceil(e / (hw * x.days / 7) - 1e-9)) };
  });
  const sum = f => [0, 1, 2].map(n => weeks.reduce((s, x) => s + f(x)[n], 0)), extra = sum(x => x.extra);
  return { year, weeks, h: sum(x => x.h), extra, cost: wage > 0 ? extra.map(e => e * wage) : null, max: [0, 1, 2].map(n => Math.max(...weeks.map(x => x.n[n]))), cat, miss };
}
