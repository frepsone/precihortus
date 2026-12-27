// Schermata "Calendario": ore e persone, poi i lavori dei prossime 8 settimane più quella scorsa.
import { FAM } from '../data/catalogo.js';
import { S } from '../store.js';
import { $, esc, num } from '../util.js';
import { add, nice, today } from '../logic/date.js';
import { dn, each, wkDate, wkOf } from '../logic/lavoro.js';
import { renderLavoro, workRows } from './lavoro.js';

// Ore con un decimale sotto le 10, minuti sotto l'ora
const dur = h => h < 1 ? Math.max(1, Math.round(h * 60)) + ' min' : num(h, h < 10 ? 1 : 0) + (h >= .95 && h < 1.05 ? ' ora' : ' ore');

export function renderCal() {
  if (!$('#calendario').classList.contains('on')) return; // si calcola solo quando guardi la scheda
  const rows = workRows();
  renderLavoro(rows);
  // settimane intere, dal lunedì alla domenica
  const t0 = wkDate(wkOf(dn(today())) - 1), t1 = add(wkDate(wkOf(dn(today())) + 8), 6), td = today(), a = dn(t0), z = dn(t1), ev = [], wk = new Map();
  const W = i => wk.get(i) || wk.set(i, { h: 0, run: {} }).get(i);
  rows.forEach(r => {
    const t = r.t, f = t.c.f, p = r.p, n = p.crop;
    if (t.viv) ev.push([t.viv, `Semina in vivaio: ${n}`, p.bed, f]);
    ev.push([t.hs, 'Inizio raccolta: ' + n, p.bed, f]);
    r.jobs.forEach(j => {
      const main = j.k === 'imp' || j.k === 'fine';
      if (j.k === 'imp') ev.push([j.at, `${j.l}: ${n}`, p.bed, f, 0, j.h]);
      else if (j.k === 'fine') ev.push([j.at, `Fine raccolta: trinciare i residui e preparare il sovescio o la coltura successiva (${n})`, p.bed, f, 0, j.h]);
      else if (!j.to) ev.push([j.at, `${j.l} (${n})`, p.bed, f, 1, j.h]);
      else if (/poi ogni/.test(j.l)) ev.push([j.at, `${j.l} (${n})`, p.bed, f, 1]);
      if (j.h) each(j, (d, q) => { if (d < a || d > z) return; const w = W(wkOf(d)); w.h += j.h[1] * q; if (j.to && !main) { const k = j.k + '|' + n; w.run[k] = (w.run[k] || 0) + j.h[1] * q; } });
    });
  });
  // stesso lavoro, stessa coltura, stesso giorno: una riga sola con tutte le aiuole
  const g = new Map();
  ev.filter(e => e[0] >= t0 && e[0] <= t1).forEach(e => {
    const k = e[0] + '|' + e[1], o = g.get(k);
    if (!o) g.set(k, { d: e[0], l: e[1], beds: [+e[2]], f: e[3], sq: e[4], h: e[5] ? e[5][1] : null }); else { o.beds.push(+e[2]); if (e[5]) o.h = (o.h || 0) + e[5][1]; }
  });
  const list = [...g.values()].sort((x, y) => x.d < y.d ? -1 : x.d > y.d ? 1 : 0);
  if (!list.length && !wk.size) { $('#cal').innerHTML = '<p class="muted">Nessun lavoro in vista nelle prossime 8 settimane.' + (S.plants.length ? '' : ' Pianifica qualche coltura e il calendario si riempie da solo.') + '</p>'; return; }
  const by = {}; list.forEach(e => (by[wkOf(dn(e.d))] ||= []).push(e));
  const N = { racc: 'raccolta', vend: 'lavaggio e confezionamento', irr: 'irrigazione', dif: 'difesa', lega: 'legature', sarch: 'diserbo' };
  $('#cal').innerHTML = [...new Set([...Object.keys(by).map(Number), ...wk.keys()])].sort((x, y) => x - y).map(i => {
    const w = wk.get(i), run = Object.entries(w?.run || {}).filter(x => x[1] >= .25).sort((x, y) => y[1] - x[1]);
    return `<div class="wk"><h3>Settimana del ${nice(wkDate(i))}${w?.h ? ` <span class="muted" style="font-size:16px">circa ${dur(w.h)}</span>` : ''}</h3></div>`
      + (run.length ? `<details class="dpi"><summary><b>Lavori che durano più giorni: ${dur(run.reduce((s, x) => s + x[1], 0))}</b></summary><div><ul style="margin:0;padding-left:20px">${run.map(([k, h]) => { const [j, n] = k.split('|'); return `<li>${esc(n)}, ${N[j] || j}: ${dur(h)}</li>`; }).join('')}</ul></div></details>` : '')
      + (by[i] || []).map(e => `<div class="ev${e.d < td ? ' late' : ''}"><i style="background:${FAM[e.f][1]}${e.sq ? ';border-radius:3px' : ''}"></i><span class="d">${nice(e.d)}</span><span>${esc(e.l)} · ${e.beds.length === 1 ? 'aiuola' : 'aiuole'} ${e.beds.sort((x, y) => x - y).join(', ')}${e.h ? ` · <b>${dur(e.h)}</b>` : ''}${e.d < td ? ' <span class="warn">già passato</span>' : ''}</span></div>`).join('');
  }).join('');
}
