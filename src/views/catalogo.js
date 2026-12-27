// Impostazioni > Catalogo colture: modifica delle specie, specie nuove e cultivar tue.
import { BOT, C, CROPS, FAM, ORDER, PER } from '../data/catalogo.js';
import { RESE } from '../data/rese.js';
import { catalogOf, isBuiltin, original } from '../logic/catalogoUtente.js';
import { MN, mtxt } from '../logic/date.js';
import { cvOf, dripOf } from '../logic/calendario.js';
import { S, saveSite } from '../store.js';
import { $, esc, num, status } from '../util.js';

const NEW = '+';
let cur = 'Pomodoro';
const site = () => S.sites.find(x => x.id === S.site);
function saveCat(cat) { const s = site(); if (s) saveSite({ ...s, props: { ...s.props, catalog: cat } }); }
const clone = () => { const c = catalogOf(); return { crops: { ...(c.crops || {}) }, cv: { ...(c.cv || {}) } }; };

function fillSelect() {
  const own = CROPS.filter(r => !isBuiltin(r[0])).map(r => r[0]);
  const changed = new Set(Object.keys(catalogOf().crops || {}));
  $('#ctCrop').innerHTML = ORDER.concat('per').map(f => `<optgroup label="${FAM[f][0]}">` + CROPS.filter(r => r[1] === f)
    .map(r => `<option value="${esc(r[0])}">${esc(r[0])}${own.includes(r[0]) ? ' (tua)' : changed.has(r[0]) ? ' (modificata)' : ''}</option>`).join('') + '</optgroup>').join('')
    + `<option value="${NEW}">＋ Nuova specie…</option>`;
  if (cur !== NEW && !C[cur]) cur = 'Pomodoro';
  $('#ctCrop').value = cur;
}

function fillForm() {
  const isNew = cur === NEW, c = C[cur], o = isNew ? null : original(cur), mine = catalogOf().crops?.[cur];
  $('#ctNameW').hidden = !isNew;
  $('#ctName').required = isNew;
  const v = isNew ? { f: 'leg', m: 'T', v: 30, g: 60, w: 30, file: 2, dist: 30, ali: '', bot: '', note: '', q: '', waste: 10, loss: 10 }
    : { f: c.f, m: c.m, v: c.v, g: c.g, w: c.w, file: c.file, dist: c.dist, ali: c.ali ?? '', bot: BOT[cur] || '', note: PER[cur] || '', q: RESE[cur]?.[0] ?? '', waste: RESE[cur]?.[3] ?? '', loss: RESE[cur]?.[4] ?? '' };
  if (isNew) $('#ctName').value = '';
  $('#ctF').value = v.f; $('#ctM').value = v.m; $('#ctV').value = v.v; $('#ctG').value = v.g; $('#ctW').value = v.w;
  $('#ctAli').value = v.ali; $('#ctFile').value = v.file; aliHint(); $('#ctDist').value = v.dist; $('#ctBot').value = v.bot; $('#ctBot').placeholder = FAM[v.f][0]; $('#ctNote').value = v.note;
  $('#ctQ').value = v.q; $('#ctWaste').value = v.waste; $('#ctLoss').value = v.loss;
  $('#ctReset').hidden = isNew || !o || !mine;
  $('#ctDel').hidden = isNew || !!o;
  $('#ctOrig').innerHTML = o ? `Valori originali: ${o.m === 'T' ? `trapianto, ${o.v} gg in vivaio` : 'semina diretta'}, raccolta dopo ${o.g} gg per ${o.w} gg, ${o.file} file a ${o.dist} cm${o.q ? `, resa ${num(o.q)} q/ha` : ''}.` : isNew ? 'Scegli il gruppo di rotazione giusto: decide in quali aiuole va la specie.' : 'Specie aggiunta da te.';
  $('#ctCvT').textContent = isNew ? 'questa specie' : cur;
  $('#ctCvForm').hidden = isNew;
  const list = isNew ? [] : catalogOf().cv?.[cur] || [];
  $('#ctCvList').innerHTML = list.length ? `<div class="scroll"><table class="stack"><thead><tr><th>Cultivar</th><th>Periodo</th><th>Ciclo</th><th></th></tr></thead><tbody>${list.map((x, i) =>
    `<tr><td><b>${esc(x[0])}</b>${x[1] ? `<br><span class="muted">${esc(x[1])}</span>` : ''}</td><td>${x[2] != null ? esc(mtxt(x[2]) + ' → ' + mtxt(x[3])) : '—'}</td><td>${x[4] != null ? `${x[4]}${x[5] !== x[4] ? '–' + x[5] : ''} gg` : 'della specie'}</td><td><button type="button" data-cvdel="${i}">Elimina</button></td></tr>`).join('')}</tbody></table></div>`
    : isNew ? '<p class="muted">Salva prima la specie.</p>' : '<p class="muted">Nessuna cultivar aggiunta da te. Quelle del catalogo Orto Mio sono nella scheda della specie in Colture.</p>';
}

const aliHint = () => { $('#ctAli').placeholder = 'automatico: ' + dripOf({ file: +$('#ctFile').value }); };

export function renderCatalogo() {
  if (document.activeElement?.closest('#catCard') && document.activeElement.tagName !== 'SUMMARY') return; // non disturbo chi sta scrivendo
  fillSelect(); fillForm();
  $('#ctBotL').innerHTML = [...new Set(Object.values(BOT))].sort().map(b => `<option value="${esc(b)}">`).join('');
}

function save(e) {
  e.preventDefault();
  const isNew = cur === NEW, name = isNew ? $('#ctName').value.trim().replace(/\s+/g, ' ') : cur;
  if (isNew && (C[name] || !name)) { $('#ctName').setCustomValidity(name ? 'Questa specie c\'è già' : 'Scrivi il nome'); $('#ctName').reportValidity(); return; }
  $('#ctName').setCustomValidity('');
  const n = id => $(id).value === '' ? null : +$(id).value;
  const o = { f: $('#ctF').value, m: $('#ctM').value, v: $('#ctM').value === 'T' ? n('#ctV') ?? 0 : 0, g: n('#ctG'), w: n('#ctW'), file: n('#ctFile'), dist: n('#ctDist'), ali: n('#ctAli'),
    bot: $('#ctBot').value.trim(), note: $('#ctNote').value.trim(), q: n('#ctQ'), waste: n('#ctWaste'), loss: n('#ctLoss') };
  // per le specie originali salvo solo quello che è diverso dall'originale
  const orig = original(name);
  if (orig) for (const k of Object.keys(o)) if (o[k] === orig[k] || (o[k] === null && orig[k] == null) || (o[k] === '' && !orig[k])) delete o[k];
  const cat = clone();
  if (orig && !Object.keys(o).length) delete cat.crops[name]; else cat.crops[name] = o;
  cur = name;
  saveCat(cat);
  document.activeElement?.blur(); renderCatalogo();
  status(isNew ? `Aggiunta la specie ${name}: la trovi in Colture` : `Salvate le modifiche a ${name}`);
}

export function initCatalogo() {
  $('#ctF').innerHTML = ORDER.concat('per').map(f => `<option value="${f}">${FAM[f][0]}</option>`).join('');
  const months = MN.flatMap((m, i) => [['inizio', .0], ['metà', .5], ['fine', .9]].map(([t, f]) => `<option value="${i + 1 + f}">${t} ${m}</option>`)).join('');
  $('#cvFrom').innerHTML = '<option value="">non so</option>' + months;
  $('#cvTo').innerHTML = '<option value="">non so</option>' + months;
  $('#ctCrop').addEventListener('input', () => { cur = $('#ctCrop').value; fillForm(); });
  $('#ctM').addEventListener('input', () => { $('#ctV').disabled = $('#ctM').value === 'D'; });
  $('#ctFile').addEventListener('input', aliHint);
  $('#ctForm').addEventListener('submit', save);
  $('#ctReset').addEventListener('click', () => {
    if (!confirm(`Torno ai valori originali di ${cur}? (le tue cultivar restano)`)) return;
    const cat = clone(); delete cat.crops[cur]; saveCat(cat); renderCatalogo(); status(`${cur}: valori originali`);
  });
  $('#ctDel').addEventListener('click', () => {
    const used = S.plants.filter(p => p.crop === cur).length;
    if (used) { alert(`${cur} è usata in ${used} colture del piano: toglile prima da Colture.`); return; }
    if (!confirm(`Elimino la specie ${cur} e le sue cultivar?`)) return;
    const cat = clone(); delete cat.crops[cur]; delete cat.cv[cur]; cur = 'Pomodoro'; saveCat(cat); renderCatalogo(); status('Specie eliminata');
  });
  $('#cvName').addEventListener('input', () => $('#cvName').setCustomValidity(''));
  $('#ctName').addEventListener('input', () => $('#ctName').setCustomValidity(''));
  $('#ctCvForm').addEventListener('submit', e => {
    e.preventDefault();
    const name = $('#cvName').value.trim(); if (!name) return;
    if (cvOf(cur, name) && !(catalogOf().cv?.[cur] || []).some(x => x[0] === name)) { $('#cvName').setCustomValidity('C\'è già nel catalogo Orto Mio'); $('#cvName').reportValidity(); return; }
    $('#cvName').setCustomValidity('');
    const f = $('#cvFrom').value, t = $('#cvTo').value, a = $('#cvMin').value, b = $('#cvMax').value;
    const row = [name, $('#cvDesc').value.trim(), f ? +f : null, f ? +(t || f) : null];
    if (a || b) row.push(+(a || b), +(b || a));
    if (row[4] > row[5]) [row[4], row[5]] = [row[5], row[4]];
    const cat = clone(); cat.cv[cur] = [...(cat.cv[cur] || []).filter(x => x[0] !== name), row];
    saveCat(cat);
    $('#ctCvForm').reset(); document.activeElement?.blur(); renderCatalogo(); status(`Aggiunta la cultivar ${name} a ${cur}`);
  });
  $('#ctCvList').addEventListener('click', e => {
    const b = e.target.closest('[data-cvdel]'); if (!b) return;
    const cat = clone(); cat.cv[cur] = (cat.cv[cur] || []).filter((_, i) => i !== +b.dataset.cvdel);
    if (!cat.cv[cur].length) delete cat.cv[cur];
    saveCat(cat); renderCatalogo();
  });
}
