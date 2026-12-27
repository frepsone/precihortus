// Schermata "Colture": aggiunta di una coltura, anteprima con avvisi, scheda della specie, elenco.
import { BOT, C, CROPS, FAM, ORDER, PER } from '../data/catalogo.js';
import { CV } from '../data/cultivar.js';
import { cvOptions } from '../data/tipi.js';
import { S, addPlant, removePlant } from '../store.js';
import { $, esc, num, status, uid } from '../util.js';
import { MD, MN, add, mtxt, nice, pd, today } from '../logic/date.js';
import { BL, bedArea, blockOf, lenOf, mixed, rot, secOf } from '../logic/rotazione.js';
import { areaLabel, loggable } from '../data/aree.js';
import { cvOf, cvWin, hasCyc, ops, tl, dripOf, dripTxt } from '../logic/calendario.js';
import { plantsPerBed } from '../logic/produzione.js';

// Barra di un periodo sulla linea dei 12 mesi (a e b in giorni dell'anno; può scavalcare dicembre)
function bar(a, b, col, op) {
  const o = [], L = Math.min(b, a + 364);
  const p = (x, y) => o.push(`<span style="left:${x / 365 * 100}%;width:${Math.max(.8, (y - x) / 365 * 100)}%;background:${col};opacity:${op}"></span>`);
  if (L <= 365) p(a, L); else { p(a, 365); p(0, L - 365); }
  return o.join('');
}

// Elenchi delle aiuole nei menu a tendina (Colture e Registro)
export function opts() {
  const beds = Array.from({ length: S.cfg.beds }, (_, i) => i + 1);
  const pb = $('#pBed').value, lb = $('#lBed').value;
  $('#pBed').innerHTML = beds.map(b => `<option value="${b}">Aiuola ${b} (settore ${secOf(b)}, blocco ${BL[blockOf(b)]}${mixed() ? `, ${num(lenOf(b), 1)} m` : ''})</option>`).join('');
  const areas = loggable(S.features);
  $('#lBed').innerHTML = `<option value="0">Tutto il terreno</option>`
    + (beds.length ? '<optgroup label="Aiuole">' + beds.map(b => `<option value="${b}">Aiuola ${b}</option>`).join('') + '</optgroup>' : '')
    + (areas.length ? '<optgroup label="Appezzamenti">' + areas.map(f => `<option value="f:${esc(f.id)}">${esc(areaLabel(f))}</option>`).join('') + '</optgroup>' : '');
  if (pb && +pb <= S.cfg.beds) $('#pBed').value = pb;
  if (lb && [...$('#lBed').options].some(o => o.value === lb)) $('#lBed').value = lb;
}

export function preview() {
  const c = C[$('#pCrop').value], d = $('#pDate').value, b = +$('#pBed').value;
  $('#pDateL').textContent = c && c.m === 'T' ? 'Data di trapianto' : 'Data di semina';
  if (!c || !d) { $('#pPrev').textContent = ''; return; }
  const v = cvOf(c.n, $('#pCv').value);
  const t = tl({ crop: c.n, cv: v ? v[0] : '', date: d });
  const plants = plantsPerBed(c, b);
  let h = `${c.m === 'T' ? (c.v ? `Semina in vivaio ${nice(t.viv)} · ` : '') + `trapianto ${nice(d)}` : `Semina diretta ${nice(d)}`} · raccolta ${nice(t.hs)} → ${nice(t.he)} · ${c.file === 1 ? '1 fila' : c.file + ' file'} a ${c.dist} cm, ${dripTxt(dripOf(c))}, circa ${num(plants)} ${c.dist <= 5 ? 'piante (densità da diradare)' : 'piante'} per aiuola.`;
  if (v) {
    const w = cvWin(c, v), dy = MD[pd(d).getMonth()] + pd(d).getDate();
    h += `<br><b>${esc(v[0])}</b>: piantine Orto Mio ${v[2] != null ? 'da ' + mtxt(v[2]) + ' a ' + mtxt(v[3]) : '(finestra non indicata nel catalogo)'}${hasCyc(v) ? ' · ciclo ' + v[4] + (v[5] !== v[4] ? '–' + v[5] : '') + ' giorni' : ' · ciclo medio della specie'}.`;
    if (w && (dy < w.a || dy > w.b)) h += `<br><span class="warn">La data è fuori dal periodo in cui Orto Mio vende questa cultivar.</span>`;
  }
  if (c.f === 'per') h += `<br><span class="warn">Coltura perenne: meglio un'area fuori dalla rotazione.</span>`;
  else {
    const exp = rot(blockOf(b), pd(d).getFullYear());
    if (exp !== c.f) h += `<br><span class="warn">Attenzione: nel ${pd(d).getFullYear()} il blocco ${BL[blockOf(b)]} è destinato a ${FAM[exp][0].toLowerCase()}, non a ${FAM[c.f][0].toLowerCase()}.</span>`;
  }
  const near = [b - 1, b + 1].filter(n => n >= 1 && n <= S.cfg.beds).filter(n => S.plants.some(p => +p.bed === n && C[p.crop] && C[p.crop].f === c.f && c.f !== 'per' && (x => x && x.field <= t.he && d <= x.he)(tl(p))));
  if (near.length) h += `<br><span class="warn">Nelle aiuole vicine (${near.join(', ')}) c'è già una coltura della stessa famiglia in quel periodo.</span>`;
  const clash = S.plants.filter(p => +p.bed === b).map(p => ({ p, t: tl(p) })).filter(x => x.t && x.t.field <= t.he && d <= x.t.he);
  if (clash.length) h += `<br><span class="warn">Si sovrappone a: ${clash.map(x => esc(x.p.crop) + ' (fino al ' + nice(x.t.he) + ')').join(', ')}.</span>`;
  h += '<div style="margin-top:10px"><b>Lavorazioni previste</b><ul style="margin:4px 0;padding-left:20px">' + ops(c).map(x => `<li>${nice(add(d, x[0]))}: ${esc(x[1])}</li>`).join('') + `<li>${nice(t.he)}: fine coltura, trinciare i residui e seminare un sovescio o preparare la coltura successiva</li></ul></div>`;
  $('#pPrev').innerHTML = h;
}

function fillCv() {
  $('#pCv').innerHTML = '<option value="">Non specificata</option>' + cvOptions($('#pCrop').value, esc);
}

// La scheda mostra la coltura (e la cultivar) dell'ultimo modulo toccato:
// "Aggiungi una coltura" (p) oppure "Pianifica da una produzione" (q).
let from = 'p';
export function schedaFrom(f) { from = f; renderScheda(); }
export function renderScheda() {
  const pick = from === 'q' && $('#qCrop')?.value ? { crop: $('#qCrop').value, cv: $('#qCv').value } : { crop: $('#pCrop').value, cv: $('#pCv').value };
  const c = C[pick.crop]; if (!c) return;
  const fc = FAM[c.f][1], bed = +$('#pBed').value || 1, pl = plantsPerBed(c, bed), dens = pl / bedArea(bed);
  const sp = [[FAM[c.f][0], 'gruppo di rotazione'], [BOT[c.n] || FAM[c.f][0], 'famiglia botanica'], [c.m === 'T' ? 'Trapianto' : 'Semina diretta', 'metodo'], [c.m === 'T' && c.v ? c.v + ' gg' : '—', 'in vivaio'], [c.g + ' gg', 'ciclo medio alla raccolta'], [c.w + ' gg', 'durata della raccolta'], [c.file + ' × ' + c.dist + ' cm', 'file per aiuola × distanza'], [num(pl) + ' · ' + num(dens, 1) + '/m²', `piante per aiuola${mixed() ? ` da ${num(lenOf(bed), 1)} m` : ''} · densità`]];
  const list = [...(CV[c.n] || [])].sort((a, b) => (b[0] === pick.cv) - (a[0] === pick.cv) || (a[2] ?? 99) - (b[2] ?? 99) || (a[4] ?? c.g) - (b[4] ?? c.g));
  const mo = `<div class="tlr"><span></span><div class="mo">${MN.map(m => `<span>${m[0].toUpperCase()}</span>`).join('')}</div></div>`;
  const rows = list.map(v => {
    const w = cvWin(c, v);
    const cyc = hasCyc(v) ? `ciclo ${v[4]}${v[5] !== v[4] ? '–' + v[5] : ''} gg` : `ciclo medio specie ${c.g} gg`;
    return `<div class="gr${v[0] === pick.cv ? ' cvsel' : ''}"><div><b>${esc(v[0])}</b>${v[0] === pick.cv ? ' <span class="muted">· scelta</span>' : ''}<em>${esc(v[1])}</em><span class="muted">${v[2] != null ? esc(mtxt(v[2]) + ' → ' + mtxt(v[3])) : 'periodo non indicato'} · ${cyc}</span></div>
    <div>${w ? `<div class="tlr"><span>Trapianto</span><div class="tl">${bar(w.a, w.b, fc, 1)}</div></div><div class="tlr"><span>Raccolta</span><div class="tl">${bar(w.ha, w.hb, fc, .45)}</div></div>` : '<span class="muted">Nessun periodo nel catalogo: chiedi al rivenditore.</span>'}</div></div>`;
  }).join('');
  $('#scheda').innerHTML = `<h2 style="font-size:28px">Scheda: ${esc(c.n)}</h2><p style="margin:6px 0">${esc(PER[c.n] || '')}</p>
  <div class="spec" style="--fc:${fc}">${sp.map(s => `<div><b>${esc(s[0])}</b><span>${esc(s[1])}</span></div>`).join('')}</div>
  <h3 style="font-size:22px;margin:16px 0 4px">Cultivar e scalarità (${list.length})</h3>
  <p class="muted" style="margin:0 0 6px">Barra piena: periodo in cui le piantine sono in vendita, cioè la finestra di trapianto. Barra chiara: raccolta stimata, calcolata con il ciclo dichiarato o, se manca, con quello medio della specie.</p>
  <div class="gt"><div class="gr" style="border:0;padding:0"><div></div><div>${mo}</div></div>${rows}</div>
  <p class="muted" style="margin-bottom:0">Fonte: catalogo piantine Orto Mio 2025. Le finestre valgono per tutta Italia: all'aperto in Emilia non trapiantare solanacee e cucurbitacee prima di metà aprile o inizio maggio, e d'inverno usa protezioni per insalate e cavoli. Patata, ravanello e rucola coltivata non sono piantine Orto Mio.</p>`;
}

export function renderPlants() {
  if ($('#pBedList')) renderBedPlants();
  const rows = S.plants.map(p => ({ p, t: tl(p) })).filter(x => x.t).sort((a, b) => a.t.field < b.t.field ? -1 : 1);
  $('#pTab').innerHTML = '<thead><tr><th>Aiuola</th><th>Coltura</th><th>Vivaio</th><th>In campo</th><th>Raccolta</th><th></th></tr></thead><tbody>' +
    (rows.length ? rows.map(x => `<tr><td>${x.p.bed}</td><td><span class="tag" style="background:${FAM[x.t.c.f][1]}">${esc(x.p.crop)}</span>${x.p.cv ? '<br>' + esc(x.p.cv) : ''}${x.p.n ? `<br><span class="muted">${num(x.p.n)} piante</span>` : ''}</td><td>${x.t.viv ? nice(x.t.viv) : ''}</td><td>${nice(x.t.field)}</td><td>${nice(x.t.hs)} → ${nice(x.t.he)}</td><td><button type="button" data-delp="${esc(x.p.id)}">Elimina</button></td></tr>`).join('') : '<tr><td colspan="6" class="muted">Nessuna coltura ancora. Aggiungine una qui sopra.</td></tr>') + '</tbody>';
}

// Elenco delle colture: la famiglia prevista dalla rotazione per l'aiuola scelta va per prima
export function fillCrops() {
  const b = +$('#pBed').value, d = $('#pDate').value || today();
  const exp = b ? rot(blockOf(b), pd(d).getFullYear()) : null;
  const cur = $('#pCrop').value;
  const fams = exp ? [exp, ...ORDER.filter(f => f !== exp), 'per'] : [...ORDER, 'per'];
  $('#pCrop').innerHTML = fams.map(f => `<optgroup label="${FAM[f][0]}${f === exp ? ` · prevista per l'aiuola ${b} nel ${pd(d).getFullYear()}` : ''}">` + CROPS.filter(r => r[1] === f).map(r => `<option>${r[0]}</option>`).join('') + '</optgroup>').join('');
  // tengo la coltura scelta se è della famiglia giusta, altrimenti propongo la prima della famiglia prevista
  const keep = cur && C[cur] && (!exp || C[cur].f === exp);
  $('#pCrop').value = keep ? cur : (CROPS.find(r => r[1] === exp) || CROPS[0])[0];
  if (!keep) { fillCv(); renderScheda(); }
  $('#pFam').innerHTML = exp ? `Aiuola <b>${b}</b> · settore ${secOf(b)} · blocco ${BL[blockOf(b)]} · nel ${pd(d).getFullYear()} è per <span class="tag" style="background:${FAM[exp][1]}">${FAM[exp][0]}</span>` : '';
  renderBedPlants();
}

// Colture già pianificate nell'aiuola scelta (si possono eliminare da qui)
function renderBedPlants() {
  const b = +$('#pBed').value;
  const rows = S.plants.filter(p => +p.bed === b).map(p => ({ p, t: tl(p) })).filter(x => x.t).sort((a, c) => (a.t.field < c.t.field ? -1 : 1));
  $('#pBedList').innerHTML = !b ? '' : rows.length
    ? `<b>Già nell'aiuola ${b}:</b><ul style="margin:4px 0;padding-left:20px">${rows.map(x => `<li><span class="tag" style="background:${FAM[x.t.c.f][1]}">${esc(x.p.crop)}</span>${x.p.cv ? ' ' + esc(x.p.cv) : ''}${x.p.n ? ` (${num(x.p.n)} piante)` : ''} · in campo ${nice(x.t.field)}, raccolta ${nice(x.t.hs)} → ${nice(x.t.he)} <button type="button" data-delp="${esc(x.p.id)}">Elimina</button></li>`).join('')}</ul>`
    : `<span class="muted">Nell'aiuola ${b} non c'è ancora nessuna coltura pianificata.</span>`;
}

// Arrivo dal Campo: aiuola e data già scelte, famiglia prevista in cima all'elenco
export function editBed(b, date) {
  $('#pBed').value = b;
  if (date) $('#pDate').value = date;
  location.hash = 'colture';
  fillCrops();
  preview();
  scrollTo({ top: 0, behavior: 'smooth' });
}

export function initColture() {
  fillCrops();
  fillCv();
  if (!$('#pDate').value) $('#pDate').value = today();
  $('#pCrop').addEventListener('input', () => { fillCv(); schedaFrom('p'); });
  $('#pCv').addEventListener('input', () => schedaFrom('p'));
  ['#pBed', '#pDate'].forEach(s => $(s).addEventListener('input', fillCrops));
  $('#pBed').addEventListener('input', renderScheda);
  ['#pBed', '#pCrop', '#pCv', '#pDate'].forEach(s => $(s).addEventListener('input', preview));
  $('#pForm').addEventListener('submit', e => {
    e.preventDefault();
    const doc = { k: 'p', id: 'p_' + uid(), bed: +$('#pBed').value, crop: $('#pCrop').value, cv: $('#pCv').value, date: $('#pDate').value };
    if (!doc.date) return;
    const ok = addPlant(doc);
    status(ok ? 'Coltura aggiunta: ' + doc.crop + ' in aiuola ' + doc.bed : 'Attenzione: salvataggio sul dispositivo non riuscito');
  });
  document.addEventListener('click', e => {
    const p = e.target.closest('[data-delp]');
    if (p) removePlant(p.dataset.delp);
  });
}
