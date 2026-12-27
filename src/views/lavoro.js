// Scheda Calendario: ore di lavoro, persone da assumere, spesa, tempi dei lavori e confronto con quelli veri.
import { C } from '../data/catalogo.js';
import { JOBS, PITCH, WEEK_H } from '../data/lavoro.js';
import { S, canEdit } from '../store.js';
import { $, esc, num } from '../util.js';
import { MN, nice, pd, today } from '../logic/date.js';
import { calc, gen, setGen } from '../logic/economia.js';
import { keysOf, lab, setLab, setTime, staff, timeOf, total } from '../logic/lavoro.js';
import { cropOf } from '../logic/rese.js';
import { lenOf } from '../logic/rotazione.js';
import { plantsOf, shareOf } from '../logic/produzione.js';

let year = null, crop = '';
const eur = x => num(x) + ' €', H = ['minimo', 'medio', 'massimo'];
const band = (v, f = num) => `${f(v[1])} <span class="muted" style="font-size:13px">(da ${f(v[0])} a ${f(v[2])})</span>`;
const team = () => { const l = lab(); return { ppl: +l.ppl || 0, hw: +l.hw || 0, own: (+l.ppl || 0) * (+l.hw || 0), wk: +l.wk || WEEK_H.v, wage: gen('wage').v }; };
// Righe del piano con i loro lavori, calcolate una volta per disegno
export const workRows = () => S.plants.map(p => calc(p)).filter(Boolean);

function setYear() {
  const ys = [...new Set(S.plants.flatMap(p => { const y = +p.date.slice(0, 4); return [y]; }))].sort(), cur = new Date().getFullYear();
  if (!ys.includes(year)) year = ys.includes(cur) && today().slice(5) < '10-01' ? cur : ys.find(y => y > cur) ?? ys.at(-1) ?? null;
  $('#lvYear').innerHTML = ys.map(y => `<option${y === year ? ' selected' : ''}>${y}</option>`).join('');
}
function chart(s, own) {
  const max = Math.max(...s.weeks.map(w => w.h[2]), own) || 1;
  const mo = s.weeks.map((w, i) => { const d = pd(w.d); return i && d.getDate() <= 7 ? [i, MN[d.getMonth()]] : null; }).filter(Boolean).filter((x, i) => i % 2 === 0);
  const t = w => `Settimana del ${nice(w.d)}: ${num(w.h[1])} ore (da ${num(w.h[0])} a ${num(w.h[2])})${own ? `, vostre ${num(w.cap)}, scoperte ${num(w.extra[1])}` : ''}`;
  return `<div class="wkchart"><div class="wkax"><span>${num(max)} ore</span><span>0</span></div><div class="wkbars" style="position:relative">${s.weeks.map(w =>
    `<button type="button" class="wk" data-lv="${t(w)}" aria-label="${t(w)}"><i style="height:${w.h[2] / max * 100}%;background:var(--leg);opacity:.35"></i><i class="r" style="height:${w.h[1] / max * 100}%;background:var(--leg)"></i></button>`).join('')}${own ? `<span class="lvcap" style="bottom:${own / max * 100}%"></span>` : ''}</div></div>
    <div class="wkmo">${mo.map(([i, m]) => `<span style="left:${i / s.weeks.length * 100}%">${m}</span>`).join('')}</div>
    <p class="muted" style="font-size:13px;margin:4px 0 0">Barra piena: tempo medio. Barra chiara: tempo massimo.${own ? ' Linea tratteggiata: le ore che coprite voi.' : ''}</p><p class="muted" id="lvTx" role="status" style="font-size:13px;margin:2px 0 14px">Tocca una barra per leggere il valore.</p>`;
}
function months(s, t) {
  const m = {};
  s.weeks.forEach(w => { const k = Math.max(0, w.d.slice(0, 4) === String(s.year) ? +w.d.slice(5, 7) - 1 : 0), o = m[k] ||= { h: 0, x: 0, n: 0 }; o.h += w.h[1]; o.x += w.extra[1]; o.n = Math.max(o.n, w.n[1]); });
  return `<div class="scroll"><table class="mtab"><thead><tr><th>Mese</th><th>Ore</th><th>Da assumere</th><th>Persone</th><th>Spesa</th></tr></thead><tbody>${Object.entries(m).filter(([, o]) => o.h >= .5).map(([k, o]) =>
    `<tr><td>${MN[k]}</td><td>${num(o.h)}</td><td>${num(o.x)}</td><td>${o.n || '—'}</td><td>${t.wage > 0 ? eur(o.x * t.wage) : '—'}</td></tr>`).join('')}</tbody></table></div><p class="muted" style="font-size:13px">Tempi medi. Ogni settimana è contata nel mese del suo lunedì. Persone: quante ne servono insieme nella settimana più carica del mese.</p>`;
}

function renderStaff(rows) {
  const t = team(), ro = !canEdit(S.site), l = lab(), s = staff(rows, year, { own: t.own, hw: t.wk, wage: t.wage });
  const set = (id, v) => { const e = $(id); e.disabled = ro; if (e !== document.activeElement) e.value = v ?? ''; };
  set('#lvPpl', l.ppl); set('#lvHw', l.hw); set('#lvWk', l.wk ?? WEEK_H.v); set('#lvWage', t.wage); set('#lvHand', l.hand ? '1' : '0'); set('#lvRer', l.rer ? '1' : '0');
  const peak = s.weeks.reduce((a, w) => w.h[1] > a.h[1] ? w : a), un = s.weeks.filter(w => w.extra[1] >= 1);
  const fig = (v, x) => `<div class="fig"><b>${v}</b><span>${x}</span></div>`;
  $('#lvOut').innerHTML = `<div class="figs">${fig(band(s.h), `ore di lavoro nel ${year}`)}${fig(num(peak.h[1]), `ore nella settimana più carica (${nice(peak.d)})`)}
    ${t.own ? fig(band(s.extra), 'ore da assumere') + fig(band(s.max), 'persone da assumere nel momento di punta') : ''}
    ${t.own && t.wage > 0 ? fig(band(s.cost, eur), 'spesa per gli assunti') : ''}</div>
    ${!t.own ? '<p class="warnbox">Scrivi qui sopra quante persone siete e quante ore a settimana potete dare al campo: così calcolo le ore scoperte e le persone da assumere.</p>'
      : un.length ? `<p>Con ${num(t.own)} ore vostre a settimana restano scoperte <b>${un.length} ${un.length === 1 ? 'settimana' : 'settimane'}</b>, tra quella del ${nice(un[0].d)} e quella del ${nice(un.at(-1).d)}.</p>` : '<p>Con i tempi medi le vostre ore bastano in tutte le settimane.' + (s.extra[2] >= 1 ? ' Con i tempi massimi no: tieni pronto un aiuto nei periodi di punta.' : '') + '</p>'}
    ${t.own && !(t.wage > 0) ? '<p class="warnbox">Manca il costo orario di un operaio: chiedilo a un\'associazione agricola o a un consulente del lavoro. Senza, la spesa non si calcola.</p>' : ''}
    ${s.miss.size ? `<p class="warnbox">Raccolta senza tempo o senza resa, quindi non contata: ${esc([...s.miss].join(', '))}.</p>` : ''}
    ${chart(s, t.own)}
    <details class="dpi" data-d="m"><summary><b>Mese per mese</b></summary><div>${months(s, t)}</div></details>
    <details class="dpi" data-d="c"><summary><b>Dove vanno le ore</b></summary><div><table class="mtab"><tbody>${Object.entries(s.cat).sort((a, b) => b[1] - a[1]).map(([k, v]) => `<tr><td>${JOBS[k]}</td><td>${num(v)} ore</td><td>${num(v / s.h[1] * 100)}%</td></tr>`).join('')}</tbody></table></div></details>
    <p class="muted" style="font-size:13px">Il conto comprende il lavoro in campo, il lavaggio e il confezionamento. <b>Non comprende</b> mercato, consegne, ufficio, manutenzione, vivaio e imprevisti. Minimo e massimo sommano tutti i tempi più veloci e tutti i più lenti: la realtà sta quasi sempre in mezzo.</p>`;
}

/* ---------- Tempi dei lavori ---------- */
// Come si mostra un tempo: minuti per metro, oppure piante o kg all'ora
const pitch = () => (S.cfg.wid + S.cfg.cor) / PITCH;
const UN = { m: ['minuti per metro di aiuola', x => x * 60], pl: ['piante all\'ora', x => 1 / x], kg: ['kg all\'ora', x => 1 / x] };
const back = (u, x) => u === 'm' ? x / 60 : 1 / x;
const show = (u, x) => +x.toPrecision(3);
function timesTab() {
  const c = C[crop], ro = !canEdit(S.site); if (!c) return '';
  return keysOf(c).map(k => {
    const x = timeOf(c, k), u = x?.u || (k === 'racc' || k === 'vend' ? 'kg' : 'm'), f = u === 'm' && !x?.own ? pitch() : 1;
    const v = x ? x.v.map(h => show(u, UN[u][1](h * f))) : null, lo = v && Math.min(...v), hi = v && Math.max(...v);
    return `<div class="epar"><label for="lt_${k}">${JOBS[k]} <span>(${UN[u][0]})</span></label><div class="r"><input id="lt_${k}" data-lt="${k}" data-u="${u}" type="number" min="0" step="any" inputmode="decimal" value="${v ? v[1] : ''}"${ro ? ' disabled' : ''}>
      <span class="st">${!x ? '<span class="bdg m">manca</span>' : x.own ? '<span class="bdg o">tuo</span>' + (ro ? '' : `<button type="button" data-lx="${k}">Togli</button>`) : `<span class="bdg d">${x.est ? 'stima, ' : ''}da verificare</span>`}</span></div>${x && !x.own && lo !== hi ? `<small>da ${num(lo, 2)} a ${num(hi, 2)}</small>` : ''}<small class="src">${x ? esc(x.src) : 'Nessuna fonte trovata: scrivi il tuo tempo quando lo misuri.'}</small></div>`;
  }).join('');
}
/* ---------- Tempi veri dal Registro ---------- */
function realRows(rows) {
  const g = {}, byId = new Map(rows.map(r => [r.p.id, r]));
  let other = 0;
  for (const l of S.logs) {
    if (l.t !== 'lav' || !(+l.q > 0)) continue;
    const r = byId.get(cropOf(l)?.p?.id); if (!r || !l.job || l.job === 'altro') { other += +l.q; continue; }
    const o = g[r.p.crop + '|' + l.job] ||= { crop: r.p.crop, k: l.job, h: 0, ids: new Map() }; o.h += +l.q; o.ids.set(r.p.id, r);
  }
  const list = Object.values(g).map(o => {
    const rs = [...o.ids.values()], est = rs.reduce((a, r) => a + total(r.jobs.filter(j => j.k === o.k))[1], 0), u = timeOf(C[o.crop], o.k)?.u || (o.k === 'racc' || o.k === 'vend' ? 'kg' : 'm');
    const qty = rs.reduce((a, r) => a + (u === 'm' ? lenOf(r.p.bed) * shareOf(r.p) : u === 'pl' ? plantsOf(r.p) : S.logs.filter(l => l.t === 'racc' && cropOf(l)?.p?.id === r.p.id).reduce((x, l) => x + (+l.q || 0), 0)), 0);
    return { ...o, n: rs.length, est, u, own: qty > 0 ? o.h / qty : null };
  });
  return { list, other };
}
function realTab(rows) {
  const { list, other } = realRows(rows), ro = !canEdit(S.site);
  if (!list.length && !other) return '<p class="muted">Quando fai un lavoro, scrivi le ore nel <a href="#registro">Registro</a> (tipo "Ore di lavoro"). Qui le confronti con la stima e puoi usare i tuoi tempi al posto di quelli predefiniti.</p>';
  return (list.length ? `<div class="scroll"><table class="stack"><thead><tr><th>Lavoro</th><th>Aiuole</th><th>Stima</th><th>Ore vere</th><th>Il tuo tempo</th><th></th></tr></thead><tbody>${list.map(o =>
    `<tr><td><b>${esc(o.crop)}</b>, ${JOBS[o.k].toLowerCase()}</td><td>${o.n}</td><td>${num(o.est, 1)} ore</td><td>${num(o.h, 1)} ore</td><td>${o.own ? `${num(UN[o.u][1](o.own), 2)} ${UN[o.u][0]}` : 'servono i kg raccolti nel Registro'}</td><td>${o.own && !ro ? `<button type="button" data-lu="${esc(o.crop)}|${o.k}" data-v="${o.own}">Usa il mio tempo</button>` : ''}</td></tr>`).join('')}</tbody></table></div><p class="muted" style="font-size:13px">Usa il tuo tempo solo quando il lavoro è finito in tutte le aiuole registrate: la stima è per il lavoro intero.</p>` : '') + (other ? `<p class="muted">Altre ore registrate, senza coltura o lavoro preciso: ${num(other, 1)}.</p>` : '');
}

export function renderLavoro(rows) {
  setYear();
  $('#lvCard').hidden = !year; $('#lvTimes').hidden = !year;
  if (!year) return;
  const open = new Set([...document.querySelectorAll('#lvOut details[open]')].map(x => x.dataset.d));
  renderStaff(rows);
  document.querySelectorAll('#lvOut details').forEach(x => { x.open = open.has(x.dataset.d); });
  const inPlan = [...new Set(S.plants.map(p => p.crop))].filter(x => C[x]).sort();
  if (!inPlan.includes(crop)) crop = inPlan[0];
  $('#lvCrop').innerHTML = inPlan.map(x => `<option${x === crop ? ' selected' : ''}>${esc(x)}</option>`).join('');
  $('#lvT').innerHTML = timesTab(); $('#lvReal').innerHTML = realTab(rows);
}

export function initLavoro() {
  $('#lvYear').addEventListener('change', e => { year = +e.target.value; renderLavoro(workRows()); });
  $('#lvCrop').addEventListener('change', e => { crop = e.target.value; $('#lvT').innerHTML = timesTab(); });
  const n = (id, f) => $(id).addEventListener('change', e => { if (!e.target.checkValidity()) { e.target.reportValidity(); return; } f(e.target.value === '' ? undefined : +e.target.value); });
  n('#lvPpl', v => setLab({ ppl: v })); n('#lvHw', v => setLab({ hw: v })); n('#lvWk', v => setLab({ wk: v })); n('#lvWage', v => setGen('wage', v));
  n('#lvHand', v => setLab({ hand: v ? 1 : undefined })); n('#lvRer', v => setLab({ rer: v ? 1 : undefined }));
  $('#lvOut').addEventListener('click', e => { const w = e.target.closest('[data-lv]'); if (w) $('#lvTx').textContent = w.dataset.lv; });
  $('#lvTimes').addEventListener('change', e => { const k = e.target.dataset.lt; if (!k) return; const v = +e.target.value; setTime(crop, k, v > 0 ? back(e.target.dataset.u, v) : null); });
  $('#lvTimes').addEventListener('click', e => {
    const x = e.target.closest('[data-lx]'), u = e.target.closest('[data-lu]');
    if (x) setTime(crop, x.dataset.lx, null);
    if (u) { const [c, k] = u.dataset.lu.split('|'); crop = c; setTime(c, k, +u.dataset.v); }
  });
}
