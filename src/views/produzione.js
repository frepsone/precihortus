// Pannello "Pianifica da una produzione" (scheda Colture): kg a settimana → piante, date, aiuole.
import { C, CROPS, FAM, ORDER } from '../data/catalogo.js';
import { cvOptions } from '../data/tipi.js';
import { S, addPlants, saveSite } from '../store.js';
import { $, esc, num, status, uid } from '../util.js';
import { add, nice, today } from '../logic/date.js';
import { assignBeds, plan, refYield, zoneOf } from '../logic/produzione.js';
import { REF_SRC } from '../data/rese.js';
import { schedaFrom } from './colture.js';

let last = null;
const key = () => $('#qCrop').value + '|' + $('#qCv').value;
const site = () => S.sites.find(x => x.id === S.site);
// Rese salvate per terreno (nelle proprietà del terreno, così si sincronizzano)
const saved = () => site()?.props?.yields || {};

function fillCv() {
  $('#qCv').innerHTML = '<option value="">Non specificata (ciclo medio)</option>' + cvOptions($('#qCrop').value, esc);
}
function fillInterval() {
  const p = plan({ crop: $('#qCrop').value, cv: $('#qCv').value, kgWeek: 1, start: today(), end: add(today(), 30), yieldPlant: 1 });
  const w = p ? p.w : 14, prev = +$('#qInt').value;
  const opts = [];
  for (let d = 7; d < w; d += 7) opts.push(d);
  opts.push(w);
  $('#qInt').innerHTML = opts.map(d => `<option value="${d}">${d === w ? `${d} giorni (un lotto finisce, parte il successivo)` : d % 7 ? d + ' giorni' : d / 7 + (d === 7 ? ' settimana' : ' settimane')}</option>`).join('');
  $('#qInt').value = opts.includes(prev) ? prev : (opts.find(d => w % d === 0 && d >= 14) || w);
}
// Resa, scarto e fallanze: quelli salvati per questa cultivar, altrimenti i valori di riferimento
function loadYield(useRef) {
  const y = useRef ? null : saved()[key()] || saved()[$('#qCrop').value + '|'];
  const r = refYield($('#qCrop').value, $('#qCv').value, $('#qZone').value);
  const v = y || r;
  $('#qYield').value = v?.y ?? '';
  $('#qWaste').value = v?.waste ?? 10;
  $('#qLoss').value = v?.loss ?? 10;
  srcText(y, r);
}
function srcText(y, r) {
  const t = r ? `<b>Riferimento</b> per ${esc($('#qCrop').value)} in ${r.zone}: ${num(r.qha / 10, 1)} t/ha (${num(r.kgm2, 1)} kg/m² di campo) → <b>${num(r.y, 2)} kg</b> a pianta con le tue aiuole, scarto ${r.waste}%, fallanze ${r.loss}%. `
    + (r.src === 'ER' ? `Fonte: ${REF_SRC}.` : r.src === 'tuo' ? `Valore del tuo catalogo${r.est ? ' (collina = pianura × 0,8)' : ''}.` : `<span class="warn">Stima</span>${r.est ? ' (in tabella c\'è solo la pianura: collina = pianura × 0,8)' : ''}.`)
    + (r.note ? ` ${esc(r.note.charAt(0).toUpperCase() + r.note.slice(1))}.` : '')
    + (r.cvf.why ? ` Cultivar: ${esc(r.cvf.why)}, resa × ${num(r.cvf.f, 2)} (stima).` : '')
    + ' Scarto e fallanze sono stime. Sono medie di aziende professionali: al primo anno o in biologico tieniti un margine.'
    : '<span class="muted">Per questa specie non ho un valore di riferimento: mettilo tu.</span>';
  $('#qSrc').innerHTML = (y ? `Stai usando i valori <b>salvati da te</b> (${num(y.y, 2)} kg a pianta). <button type="button" id="qRef">Usa il riferimento</button><br>` : '') + t;
  if ($('#qRef')) $('#qRef').onclick = () => { loadYield(true); render(); };
}

function render() {
  const crop = $('#qCrop').value, cv = $('#qCv').value;
  const c0 = plan({ crop, cv, kgWeek: 1, start: today(), end: add(today(), 30), yieldPlant: 1 });
  if (c0) {
    const c = c0.c;
    $('#qYieldL').textContent = c.w <= 25 ? 'Peso medio raccolto per pianta (kg)' : 'Resa per pianta in tutta la raccolta (kg)';
    $('#qHelp').innerHTML = `${esc(crop)}: ${c.m === 'T' ? `trapianto, ${c.v ? c.v + ' giorni in vivaio, ' : ''}` : 'semina diretta, '}raccolta dopo ${c0.toHarvest} giorni e per ${c0.w} giorni. `
      + `Quando avrai i tuoi dati, correggi la resa: l'app la ricorda per questo terreno. `
      + `Il calcolo considera la raccolta distribuita in modo uniforme nei ${c0.w} giorni.`;
  }
  const p = plan({
    crop, cv, kgWeek: +$('#qKg').value, start: $('#qFrom').value, end: $('#qTo').value, yieldPlant: +$('#qYield').value,
    waste: (+$('#qWaste').value || 0) / 100, loss: (+$('#qLoss').value || 0) / 100, interval: +$('#qInt').value,
  });
  last = p;
  if (!p) { $('#qOut').innerHTML = '<p class="muted">Compila kg a settimana, periodo e resa per pianta.</p>'; return; }
  assignBeds(p);
  const word = p.c.m === 'T' ? 'trapiantare' : 'seminare (piante da ottenere)';
  const miss = p.batches.reduce((s, b) => s + b.left, 0);
  const lens = [...new Set(S.cfg.types.map(t => t[1]))], per = l => p.c.file * Math.floor(Math.round(l * 100) / p.c.dist);
  $('#qOut').innerHTML = `
  <div class="figs">
    <div class="fig"><b>${p.batches.length}</b><span>lotti, uno ogni ${p.i} giorni</span></div>
    <div class="fig"><b>${num(p.trans)}</b><span>piante da ${p.c.m === 'T' ? 'trapiantare' : 'ottenere'} per lotto (${num(p.prod)} produttive)</span></div>
    <div class="fig"><b>${num(p.totalPlants)}</b><span>piante in totale</span></div>
    <div class="fig"><b>${num(p.minWeek, 1)} kg</b><span>vendibili a settimana, minimo (obiettivo ${num(+$('#qKg').value, 1)})</span></div>
  </div>
  <p class="muted" style="font-size:13px">Raccolto lordo necessario: ${num(p.gross, 1)} kg a settimana (con ${num(+$('#qWaste').value || 0)}% di scarto). Piante in più per le fallanze: ${num(p.trans - p.prod)} per lotto. ${lens.length ? `Un'aiuola da ${lens.map(l => `${num(l, 1)} m ne contiene ${num(per(l))}`).join(', da ')}` : 'Nessuna aiuola nel piano'} (${p.c.file} file a ${p.c.dist} cm).
  ${p.w - p.i > 0 ? `I primi lotti partono prima, così la produzione è piena già dal ${nice($('#qFrom').value)}: prima e dopo il periodo si raccoglie anche qualcosa in più.` : ''}</p>
  <div class="scroll"><table class="stack"><thead><tr><th>Lotto</th>${p.c.m === 'T' && p.c.v ? '<th>Semina in vivaio</th>' : ''}<th>${p.c.m === 'T' ? 'Trapianto' : 'Semina'}</th><th>Raccolta</th><th>Piante</th><th>Aiuole</th></tr></thead><tbody>
  ${p.batches.map((b, k) => `<tr><td>${k + 1}</td>${p.c.m === 'T' && p.c.v ? `<td>${nice(b.viv)}</td>` : ''}<td>${nice(b.field)}${b.warn.length ? `<br><span class="warn">${b.warn.join('; ')}</span>` : ''}</td><td>${nice(b.hs)} → ${nice(b.he)}</td><td>${num(b.trans)}</td><td>${b.bedList.length ? b.bedList.join(', ') : '—'}${b.left ? `<br><span class="warn">manca il posto per ${num(b.left)} piante</span>` : ''}${b.alloc.length === 1 && b.alloc[0].n < b.alloc[0].cap ? `<br><span class="muted">${num(b.alloc[0].n / b.alloc[0].cap * 100)}% dell'aiuola</span>` : ''}</td></tr>`).join('')}
  </tbody></table></div>
  <p class="muted" style="font-size:13px">Aiuole scelte tra quelle del gruppo di rotazione giusto (${FAM[p.c.f][0]}) e libere in quel periodo.${miss ? ` <span class="warn">Per ${num(miss)} piante non c'è posto: allunga l'intervallo, riduci l'obiettivo o aumenta le aiuole in Impostazioni.</span>` : ''}</p>
  <div class="row"><button type="button" class="pri" id="qAdd">Aggiungi al piano (${p.batches.reduce((s, b) => s + b.bedList.length, 0)} colture)</button></div>`;
  $('#qAdd').onclick = addToPlan;
}

function addToPlan() {
  const p = last; if (!p) return;
  const crop = $('#qCrop').value, cv = $('#qCv').value;
  // le piante del lotto vanno nelle aiuole una dopo l'altra: l'ultima può essere occupata solo in parte
  const list = p.batches.flatMap(b => b.alloc.map(({ bed, n, cap }) => ({ k: 'p', id: 'p_' + uid() + bed, bed, crop, cv, date: b.field, ...(n < cap ? { n } : {}) })));
  if (!list.length) return;
  if (!confirm(`Aggiungo al piano ${list.length} colture di ${crop}${cv ? ' ' + cv : ''} (${p.batches.length} lotti)?`)) return;
  addPlants(list);
  // ricordo resa, scarto e fallanze per questa cultivar in questo terreno
  const s = site();
  if (s) saveSite({ ...s, props: { ...s.props, yields: { ...saved(), [key()]: { y: +$('#qYield').value, waste: +$('#qWaste').value || 0, loss: +$('#qLoss').value || 0 } } } });
  status(`Aggiunte ${list.length} colture di ${crop} al piano`);
  last = null; // non ricalcolo: le aiuole ora sono occupate da questi lotti
  $('#qOut').innerHTML = `<p><b>Aggiunte al piano ${list.length} colture di ${esc(crop)}${cv ? ' ' + esc(cv) : ''}.</b> Le trovi nell'elenco qui sotto, nel Campo e nel Calendario. Cambia un valore qui sopra per un nuovo calcolo.</p>`;
}

// Elenco delle specie (rifatto anche quando cambi il catalogo)
export function fillCropSel() {
  const v = $('#qCrop').value;
  $('#qCrop').innerHTML = ORDER.concat('per').map(f => `<optgroup label="${FAM[f][0]}">` + CROPS.filter(r => r[1] === f).map(r => `<option>${esc(r[0])}</option>`).join('') + '</optgroup>').join('');
  if (v && C[v]) $('#qCrop').value = v;
}

export function initProduzione() {
  fillCropSel();
  $('#qCrop').value = 'Lattuga';
  const y = new Date().getFullYear() + 1;
  $('#qFrom').value = `${y}-05-01`; $('#qTo').value = `${y}-09-30`;
  $('#qZone').value = zoneOf();
  fillCv(); fillInterval(); loadYield();
  $('#qZone').addEventListener('input', () => { const s = site(); if (s) saveSite({ ...s, props: { ...s.props, zone: $('#qZone').value } }); loadYield(); render(); });
  $('#qCrop').addEventListener('input', () => { fillCv(); fillInterval(); loadYield(); render(); schedaFrom('q'); });
  $('#qCv').addEventListener('input', () => { fillInterval(); loadYield(); render(); schedaFrom('q'); });
  $('#qForm').addEventListener('input', e => { if (!['qCrop', 'qCv', 'qZone'].includes(e.target.id)) render(); });
  $('#qForm').addEventListener('submit', e => e.preventDefault());
  render();
}
// Dopo ogni modifica ai dati (le aiuole libere cambiano)
export function renderProduzione() { if (last) render(); }
