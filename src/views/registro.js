// Schermata "Registro": irrigazione, fertirrigazione, raccolti, vendite, trattamenti, osservazioni.
import { TYPES } from '../data/catalogo.js';
import { S, save, renderAll } from '../store.js';
import { $, esc, num, status, uid } from '../util.js';
import { nice, today } from '../logic/date.js';
import { bedArea } from '../logic/rotazione.js';

const setQL = () => { const u = TYPES[$('#lType').value][1]; $('#lQL').textContent = u ? 'Quantità (' + u + ')' : 'Quantità (facoltativa)'; };

export function renderLog() {
  const tot = k => S.logs.filter(l => l.t === k).reduce((a, l) => a + (+l.q || 0), 0);
  const area = S.cfg.beds * bedArea();
  $('#lFigs').innerHTML = `<div class="fig"><b>${num(tot('irr') + tot('fert'))} L</b><span>acqua totale</span></div><div class="fig"><b>${num(tot('racc'), 1)} kg</b><span>raccolto totale</span></div><div class="fig"><b>${num(tot('vend'), 2)} €</b><span>incassato</span></div><div class="fig"><b>${num(tot('vend') / (area || 1), 2)} €/m²</b><span>resa economica media</span></div>`;
  const beds = [...new Set(S.logs.map(l => +l.bed).filter(b => b > 0))].sort((a, b) => a - b);
  const by = (b, k) => S.logs.filter(l => +l.bed === b && l.t === k).reduce((a, l) => a + (+l.q || 0), 0);
  $('#sumTab').innerHTML = '<thead><tr><th>Aiuola</th><th>Acqua L</th><th>Raccolto kg</th><th>Incasso €</th><th>€/m²</th><th>L per kg</th></tr></thead><tbody>' +
    (beds.length ? beds.map(b => { const w = by(b, 'irr') + by(b, 'fert'), k = by(b, 'racc'), v = by(b, 'vend'); return `<tr><td>${b}</td><td>${num(w)}</td><td>${num(k, 1)}</td><td>${num(v, 2)}</td><td>${num(v / bedArea(), 2)}</td><td>${k ? num(w / k, 1) : ''}</td></tr>`; }).join('') : '<tr><td colspan="6" class="muted">I dati compaiono quando registri acqua, raccolti o vendite su un\'aiuola.</td></tr>') + '</tbody>';
  const last = [...S.logs].sort((a, b) => a.date === b.date ? (b.ts || 0) - (a.ts || 0) : (a.date < b.date ? 1 : -1)).slice(0, 60);
  $('#lTab').innerHTML = '<thead><tr><th>Data</th><th>Aiuola</th><th>Tipo</th><th>Quantità</th><th>Note</th><th></th></tr></thead><tbody>' +
    (last.length ? last.map(l => `<tr><td>${nice(l.date)}</td><td>${l.bed ? l.bed : 'Tutto'}</td><td>${TYPES[l.t] ? TYPES[l.t][0] : ''}</td><td>${l.q != null ? num(l.q, 2) + ' ' + (TYPES[l.t]?.[1] || '') : ''}</td><td>${esc(l.note)}</td><td><button type="button" data-dell="${esc(l.id)}">Elimina</button></td></tr>`).join('') : '<tr><td colspan="6" class="muted">Ancora nessuna registrazione.</td></tr>') + '</tbody>';
}

export function initRegistro() {
  $('#lDate').value = today();
  $('#lType').addEventListener('input', setQL);
  setQL();
  $('#lForm').addEventListener('submit', e => {
    e.preventDefault();
    const doc = { k: 'l', id: 'l_' + uid(), date: $('#lDate').value, bed: +$('#lBed').value, t: $('#lType').value, q: $('#lQ').value === '' ? null : +$('#lQ').value, note: $('#lNote').value.trim(), ts: Date.now() };
    S.logs.push(doc);
    const ok = save();
    $('#lQ').value = ''; $('#lNote').value = ''; renderAll();
    status(ok ? 'Registrato: ' + TYPES[doc.t][0].toLowerCase() : 'Attenzione: salvataggio sul dispositivo non riuscito');
  });
  document.addEventListener('click', e => {
    const l = e.target.closest('[data-dell]');
    if (l) { const id = l.dataset.dell; S.logs = S.logs.filter(x => x.id !== id); save(); renderAll(); }
  });
}
