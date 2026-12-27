// Schermata "Registro": irrigazione, fertirrigazione, raccolti, vendite, trattamenti, osservazioni.
import { CROPS, TYPES } from '../data/catalogo.js';
import { JOBS } from '../data/lavoro.js';
import { candidates, cropOf } from '../logic/rese.js';
import { S, addLog, removeLog } from '../store.js';
import { $, esc, num, status, uid } from '../util.js';
import { nice, today } from '../logic/date.js';
import { bedArea, totalArea } from '../logic/rotazione.js';
import { area as areaOf, bedAt, pointInPolygon } from '../logic/geo.js';
import { areaLabel, loggable } from '../data/aree.js';
import { GPS_NOTE, accLevel, errorText, getPosition } from '../logic/gps.js';

// Posizione GPS da allegare alla prossima registrazione
let lPos = null;
function setPos(p) {
  lPos = p;
  $('#lGps').textContent = p ? 'Togli la posizione' : '📍 Aggiungi la mia posizione';
  if (!p) $('#lGpsInfo').textContent = '';
}
async function gpsClick() {
  if (lPos) { setPos(null); return; }
  $('#lGps').disabled = true;
  $('#lGpsInfo').textContent = 'Cerco la posizione…';
  try {
    const f = await getPosition();
    setPos({ lat: +f.lat.toFixed(7), lon: +f.lon.toFixed(7), acc: Math.round(f.acc) });
    const b = bedAt(S.features, [f.lon, f.lat]);
    // fuori dalle aiuole: forse sono in un campo, frutteto, bosco… disegnato sulla mappa
    const ar = !b && loggable(S.features).find(x => pointInPolygon([f.lon, f.lat], x.geom));
    if (b) $('#lBed').value = String(b);
    else if (ar) $('#lBed').value = 'f:' + ar.id;
    fillCrop();
    const l = accLevel(f.acc);
    $('#lGpsInfo').innerHTML = `Posizione <span class="${l.cls}">±${num(f.acc)} m</span>${b ? ` · sei nell'aiuola <b>${b}</b> (impostata qui sopra: controlla che sia giusta)` : ar ? ` · sei in <b>${esc(areaLabel(ar))}</b> (impostato qui sopra: controlla)` : S.features.some(x => x.kind === 'bed' || loggable([x]).length) ? ' · non sei dentro un\'aiuola o un appezzamento della mappa' : ''}.<br>${GPS_NOTE}`;
  } catch (e) {
    setPos(null);
    $('#lGpsInfo').innerHTML = `<span class="warn">${esc(errorText(e))}</span>`;
  }
  $('#lGps').disabled = false;
}

const setQL = () => { const u = TYPES[$('#lType').value][1]; $('#lQL').textContent = u ? 'Quantità (' + u + ')' : 'Quantità (facoltativa)'; fillCrop(); };

// Coltura a cui va il raccolto / lo scarto / la vendita: proposta quella presente nell'aiuola
function fillCrop() {
  const t = $('#lType').value, w = $('#lBed').value, h = ['racc', 'vend', 'scarto', 'lav'].includes(t);
  $('#lCropW').hidden = !h || !w || w === '0';
  $('#lKgW').hidden = t !== 'vend'; $('#lJobW').hidden = t !== 'lav';
  if ($('#lCropW').hidden) return;
  const prev = $('#lCrop').value;
  if (w.startsWith('f:')) {
    $('#lCrop').innerHTML = '<option value="">Non specificata</option>' + CROPS.map(r => `<option value="c:${esc(r[0])}">${esc(r[0])}</option>`).join('');
  } else {
    const list = candidates(+w, $('#lDate').value || today(), t);
    const other = S.plants.filter(p => +p.bed === +w && !list.includes(p));
    const o = p => `<option value="p:${esc(p.id)}">${esc(p.crop)}${p.cv ? ' ' + esc(p.cv) : ''} (in campo ${nice(p.date)})</option>`;
    $('#lCrop').innerHTML = list.map(o).join('') + '<option value="">Non specificata</option>' + (other.length ? `<optgroup label="Altre colture dell'aiuola">${other.map(o).join('')}</optgroup>` : '');
  }
  if ([...$('#lCrop').options].some(x => x.value === prev && prev)) $('#lCrop').value = prev;
}
function cropFields() {
  if ($('#lCropW').hidden) return {};
  const v = $('#lCrop').value;
  if (v.startsWith('p:')) { const p = S.plants.find(x => x.id === v.slice(2)); return p ? { pid: p.id, crop: p.crop, cv: p.cv || '' } : {}; }
  if (v.startsWith('c:')) return { crop: v.slice(2), cv: '' };
  return {};
}

const where = l => {
  if (l.feat) { const f = S.features.find(x => x.id === l.feat); return f ? esc(areaLabel(f)) : '<span class="muted">elemento eliminato</span>'; }
  return l.bed ? 'Aiuola ' + l.bed : 'Tutto';
};

export function renderLog() {
  fillCrop();
  const tot = k => S.logs.filter(l => l.t === k).reduce((a, l) => a + (+l.q || 0), 0);
  const area = totalArea();
  $('#lFigs').innerHTML = `<div class="fig"><b>${num(tot('irr') + tot('fert'))} L</b><span>acqua totale</span></div><div class="fig"><b>${num(tot('racc'), 1)} kg</b><span>raccolto totale</span></div><div class="fig"><b>${num(tot('vend'), 2)} €</b><span>incassato</span></div><div class="fig"><b>${num(tot('vend') / (area || 1), 2)} €/m²</b><span>resa economica media</span></div>`;
  const beds = [...new Set(S.logs.map(l => +l.bed).filter(b => b > 0))].sort((a, b) => a - b);
  const by = (b, k) => S.logs.filter(l => +l.bed === b && l.t === k).reduce((a, l) => a + (+l.q || 0), 0);
  $('#sumTab').innerHTML = '<thead><tr><th>Aiuola</th><th>Acqua L</th><th>Raccolto kg</th><th>Incasso €</th><th>€/m²</th><th>L per kg</th></tr></thead><tbody>' +
    (beds.length ? beds.map(b => { const w = by(b, 'irr') + by(b, 'fert'), k = by(b, 'racc'), v = by(b, 'vend'); return `<tr><td>${b}</td><td>${num(w)}</td><td>${num(k, 1)}</td><td>${num(v, 2)}</td><td>${num(v / bedArea(b), 2)}</td><td>${k ? num(w / k, 1) : ''}</td></tr>`; }).join('') : '<tr><td colspan="6" class="muted">I dati compaiono quando registri acqua, raccolti o vendite su un\'aiuola.</td></tr>') + '</tbody>';
  // Riepilogo per appezzamento (campi, frutteti…): per ettaro, con la superficie della mappa
  const ars = loggable(S.features).filter(f => S.logs.some(l => l.feat === f.id));
  const byF = (id, k) => S.logs.filter(l => l.feat === id && l.t === k).reduce((a, l) => a + (+l.q || 0), 0);
  $('#sumArea').hidden = !ars.length;
  $('#sumAreaTab').innerHTML = '<thead><tr><th>Appezzamento</th><th>Superficie</th><th>Acqua L</th><th>Raccolto kg</th><th>kg/ha</th><th>Incasso €</th><th>€/ha</th></tr></thead><tbody>' +
    ars.map(f => { const ha = areaOf(f.geom) / 10000, k = byF(f.id, 'racc'), v = byF(f.id, 'vend'); return `<tr><td>${esc(areaLabel(f))}</td><td>${num(ha, 2)} ha</td><td>${num(byF(f.id, 'irr') + byF(f.id, 'fert'))}</td><td>${num(k, 1)}</td><td>${ha ? num(k / ha) : ''}</td><td>${num(v, 2)}</td><td>${ha ? num(v / ha) : ''}</td></tr>`; }).join('') + '</tbody>';
  const last = [...S.logs].sort((a, b) => a.date === b.date ? (b.ts || 0) - (a.ts || 0) : (a.date < b.date ? 1 : -1)).slice(0, 60);
  $('#lTab').innerHTML = '<thead><tr><th>Data</th><th>Dove</th><th>Tipo</th><th>Quantità</th><th>Note</th><th></th></tr></thead><tbody>' +
    (last.length ? last.map(l => `<tr><td>${nice(l.date)}</td><td>${where(l)}</td><td>${TYPES[l.t] ? TYPES[l.t][0] : ''}${l.job ? `<br><span class="muted">${esc(JOBS[l.job] || '')}</span>` : ''}${l.lat != null ? ` <span title="Con posizione GPS (±${num(l.acc)} m)">📍</span>` : ''}</td><td>${l.q != null ? num(l.q, 2) + ' ' + (TYPES[l.t]?.[1] || '') : ''}${l.kg != null ? ` · ${num(l.kg, 1)} kg` : ''}${(c => c && ['racc', 'vend', 'scarto', 'lav'].includes(l.t) ? `<br><span class="muted">${esc(c.crop)}${c.cv ? ' ' + esc(c.cv) : ''}</span>` : '')(cropOf(l))}</td><td>${esc(l.note)}</td><td><button type="button" data-dell="${esc(l.id)}">Elimina</button></td></tr>`).join('') : '<tr><td colspan="6" class="muted">Ancora nessuna registrazione.</td></tr>') + '</tbody>';
}

export function initRegistro() {
  $('#lDate').value = today();
  $('#lJob').innerHTML = Object.entries(JOBS).map(([k, l]) => `<option value="${k}">${l}</option>`).join('');
  $('#lType').addEventListener('input', setQL);
  ['#lBed', '#lDate'].forEach(s => $(s).addEventListener('input', fillCrop));
  $('#lGps').addEventListener('click', gpsClick);
  setQL();
  $('#lForm').addEventListener('submit', e => {
    e.preventDefault();
    const w = $('#lBed').value, feat = w.startsWith('f:') ? w.slice(2) : null;
    const doc = { k: 'l', id: 'l_' + uid(), date: $('#lDate').value, bed: feat ? 0 : +w, ...(feat ? { feat } : {}), t: $('#lType').value, q: $('#lQ').value === '' ? null : +$('#lQ').value, ...cropFields(), ...($('#lType').value === 'lav' ? { job: $('#lJob').value } : {}), ...($('#lType').value === 'vend' && $('#lKg').value !== '' ? { kg: +$('#lKg').value } : {}), note: $('#lNote').value.trim(), ts: Date.now(), ...(lPos || {}) };
    $('#lQ').value = ''; $('#lKg').value = ''; $('#lNote').value = ''; setPos(null);
    const ok = addLog(doc);
    status(ok ? 'Registrato: ' + TYPES[doc.t][0].toLowerCase() : 'Attenzione: salvataggio sul dispositivo non riuscito');
  });
  document.addEventListener('click', e => {
    const l = e.target.closest('[data-dell]');
    if (l) removeLog(l.dataset.dell);
  });
}
