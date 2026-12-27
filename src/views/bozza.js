// Riquadro "Bozza automatica del piano" (scheda Colture): genera, chiede conferma, elimina, riepiloga.
import { FAM, ORDER } from '../data/catalogo.js';
import { S, replacePlants, siteName } from '../store.js';
import { $, esc, num } from '../util.js';
import { nice } from '../logic/date.js';
import { clashes, genOf, genPlan, summary } from '../logic/bozza.js';

let ask = null; // conferma in attesa: { site, run }
const year = () => +$('#gYear').value | 0;
const rowsOf = y => S.plants.filter(p => genOf(p) === y);
const one = (n, s, p) => `${num(n)} ${n === 1 ? s : p}`;

const bedsTxt = l => { const b = [...new Set(l.map(p => p.bed))].sort((x, y) => x - y); return (b.length === 1 ? 'aiuola ' : 'aiuole ') + b.slice(0, 12).join(', ') + (b.length > 12 ? ` e altre ${b.length - 12}` : ''); };

function openAsk(html, ok, run) {
  ask = { site: S.site, run };
  $('#gTxt').innerHTML = html; $('#gOk').textContent = ok; $('#gMsg').textContent = '';
  $('#gAsk').hidden = false; $('#gOk').focus();
}
function closeAsk() { ask = null; $('#gAsk').hidden = true; }

function askNew() {
  const y = year();
  if (y < 2020 || y > 2100) { closeAsk(); $('#gMsg').textContent = 'Scegli un anno tra 2020 e 2100.'; return; }
  if (!S.cfg.beds) { closeAsk(); $('#gMsg').textContent = 'Questo terreno non ha aiuole: aggiungile in Impostazioni.'; return; }
  const list = genPlan(y), old = rowsOf(y), over = clashes(list, y), linked = linkedLogs(old);
  openAsk(`Aggiungo <b>${num(list.length)} colture</b> su ${S.cfg.beds} aiuole di "${esc(siteName(S.site))}" per il ${y}.`
    + (old.length ? ` Sostituisco la bozza ${y} che c'è già (${one(old.length, 'riga', 'righe')}): quelle che avevi eliminato tornano.` : '')
    + (list.late.length ? ` In ${one(list.late.length, 'aiuola', 'aiuole')} (${bedsTxt(list.late.map(bed => ({ bed })))}) c'è ancora una coltura dell'anno prima: la bozza parte dopo la raccolta.` : '')
    + (over.length ? ` <span class="warn">${one(over.length, 'riga si sovrappone', 'righe si sovrappongono')} a colture che restano nel piano (${bedsTxt(over)}): controllale dopo.</span>` : '')
    + linked, 'Genera', () => {
    if (replacePlants(old.map(p => p.id), list)) $('#gMsg').textContent = `Bozza ${y} creata: ${num(list.length)} colture. Le trovi qui sotto, nel Calendario e nel Campo.`;
  });
}
function askDel() {
  const y = year(), old = rowsOf(y);
  if (!old.length) { closeAsk(); $('#gMsg').textContent = `Nessuna bozza per il ${y}.`; return; }
  openAsk(`Elimino la bozza ${y} di "${esc(siteName(S.site))}" (${one(old.length, 'riga', 'righe')}). Le colture inserite a mano restano.${linkedLogs(old)}`, 'Elimina', () => {
    if (replacePlants(old.map(p => p.id), [])) $('#gMsg').textContent = `Bozza ${y} eliminata (${one(old.length, 'riga', 'righe')}).`;
  });
}
// Registrazioni (raccolti, vendite…) collegate a righe che sto per togliere
function linkedLogs(old) {
  const ids = new Set(old.map(p => p.id)), n = S.logs.filter(l => ids.has(l.pid)).length;
  return n ? ` <span class="warn">${n === 1 ? '1 registrazione del Registro è collegata a queste righe: resta, ma legata' : num(n) + ' registrazioni del Registro sono collegate a queste righe: restano, ma legate'} solo alla specie.</span>` : '';
}

export function renderBozza() {
  if (ask && ask.site !== S.site) { closeAsk(); $('#gMsg').textContent = ''; }
  const y = year(), s = summary(y);
  if (!s.rows.length) { $('#gSum').innerHTML = ''; return; }
  const tot = s.rows.reduce((a, r) => a + r.n, 0);
  s.rows.sort((a, b) => ORDER.indexOf(a.f) - ORDER.indexOf(b.f) || b.n - a.n);
  $('#gSum').innerHTML = `<div class="figs"><div class="fig"><b>${num(tot)}</b><span>righe nella bozza ${y}</span></div><div class="fig"><b>${num(s.occupied)} su ${S.cfg.beds}</b><span>aiuole occupate il ${nice(s.day)}</span></div></div>
  <details><summary><b>Righe per coltura (${s.rows.length})</b></summary><div class="scroll"><table class="stack"><thead><tr><th>Coltura</th><th>Righe</th><th>In campo</th><th>Aiuole occupate il ${nice(s.day)}</th></tr></thead><tbody>${s.rows.map(r =>
    `<tr><td><span class="tag" style="background:${FAM[r.f][1]}">${esc(r.crop)}</span> <span class="muted">${esc([...r.cv].join(', '))}</span></td><td>${r.n}</td><td>${nice(r.from)}${r.to !== r.from ? ' → ' + nice(r.to) : ''}</td><td>${s.busy[r.crop] || '—'}</td></tr>`).join('')}</tbody></table></div></details>`;
}

export function initBozza() {
  $('#gYear').value = new Date().getFullYear() + 1;
  $('#gYear').addEventListener('input', () => { closeAsk(); $('#gMsg').textContent = ''; renderBozza(); });
  $('#gBtn').addEventListener('click', askNew);
  $('#gDel').addEventListener('click', askDel);
  $('#gNo').addEventListener('click', closeAsk);
  $('#gOk').addEventListener('click', () => { const a = ask; closeAsk(); if (a && a.site === S.site) a.run(); });
}
