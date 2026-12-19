// Scheda "Produzione": panoramica di rese, pesi, scarti, acqua e incassi, per specie o cultivar.
import { C, CROPS, FAM } from '../data/catalogo.js';
import { S } from '../store.js';
import { $, esc, num } from '../util.js';
import { MN, nice, pd } from '../logic/date.js';
import { tl } from '../logic/calendario.js';
import { overview, weekly, years } from '../logic/rese.js';

const f = { crop: '', cv: '', year: '' };
const yields = () => S.sites.find(x => x.id === S.site)?.props?.yields || {};
const n = (v, d = 0, u = '') => v == null || !isFinite(v) ? '—' : num(v, d) + u;
const color = crop => C[crop] ? FAM[C[crop].f][1] : 'var(--mut)';

function fillFilters() {
  const ys = years();
  if (f.year === '' && !$('#prYear').dataset.init && ys.length) { f.year = String(Math.max(...ys.filter(y => y <= new Date().getFullYear()), ys[ys.length - 1])); $('#prYear').dataset.init = 1; }
  $('#prYear').innerHTML = '<option value="">Tutti gli anni</option>' + ys.map(y => `<option>${y}</option>`).join('');
  $('#prYear').value = f.year;
  // specie con colture nel piano o registrazioni collegate; le altre più sotto
  const used = new Set([...S.plants.map(p => p.crop), ...S.logs.map(l => l.crop).filter(Boolean)]);
  const opt = r => `<option>${esc(r[0])}</option>`;
  $('#prCrop').innerHTML = '<option value="">Tutte le specie</option>'
    + `<optgroup label="Nel tuo piano">${CROPS.filter(r => used.has(r[0])).map(opt).join('')}</optgroup>`
    + `<optgroup label="Altre specie">${CROPS.filter(r => !used.has(r[0])).map(opt).join('')}</optgroup>`;
  $('#prCrop').value = f.crop;
  const cvs = [...new Set([...S.plants.filter(p => p.crop === f.crop).map(p => p.cv || ''), ...S.logs.filter(l => l.crop === f.crop).map(l => l.cv || '')])];
  $('#prCv').innerHTML = '<option value="">Tutte le cultivar</option>' + cvs.map(c => `<option value="${esc(c)}">${c ? esc(c) : 'Cultivar non specificata'}</option>`).join('');
  $('#prCv').value = f.cv;
  $('#prCv').disabled = !f.crop;
}

// Grafico a barre dei kg per settimana (barre = raccolto registrato, contorno = previsto)
function chart(o) {
  const { real, exp } = weekly(o, yields());
  const weeks = [...new Set([...Object.keys(real), ...Object.keys(exp || {})])].sort();
  if (!weeks.length) return '<p class="muted">Il grafico compare quando registri dei raccolti.</p>';
  // tutte le settimane tra la prima e l'ultima, anche quelle vuote
  const all = []; for (let w = weeks[0]; w <= weeks[weeks.length - 1]; w = (d => { d.setDate(d.getDate() + 7); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); })(pd(w))) all.push(w);
  const max = Math.max(...all.map(w => Math.max(real[w] || 0, exp?.[w] || 0)), 0.001);
  const col = f.crop ? color(f.crop) : 'var(--band)';
  const bars = all.map(w => {
    const r = real[w] || 0, e = exp?.[w] || 0, lbl = `Settimana del ${nice(w)}: ${num(r, 1)} kg raccolti${exp ? `, ${num(e, 1)} kg previsti` : ''}`;
    return `<button type="button" class="wk" title="${lbl}" aria-label="${lbl}" data-wk="${esc(lbl)}">`
      + (exp ? `<i class="e" style="height:${e / max * 100}%"></i>` : '')
      + `<i class="r" style="height:${r / max * 100}%;background:${col}"></i></button>`;
  }).join('');
  const months = all.map((w, i) => { const d = pd(w); return i === 0 || d.getDate() <= 7 ? `<span style="left:${i / all.length * 100}%">${MN[d.getMonth()]}</span>` : ''; }).join('');
  return `<div class="wkchart"><div class="wkax"><span>${num(max, max < 10 ? 1 : 0)} kg</span><span>0</span></div><div class="wkbars">${bars}</div></div>
  <div class="wkmo">${months}</div>
  <p class="muted" id="prWk" style="font-size:13px;margin:4px 0">Tocca una barra per leggere il valore.</p>
  <p class="muted" style="font-size:13px;margin:0"><span class="lg" style="background:${col}"></span> kg raccolti a settimana${exp ? ' · <span class="lg e"></span> previsti dal piano, con le rese per pianta salvate in "Pianifica da una produzione"' : ''}</p>`;
}

export function renderRese() {
  if (!$('#prOut')) return;
  fillFilters();
  const o = overview(f), t = o.tot;
  const what = f.cv ? `${esc(f.crop)} ${f.cv ? esc(f.cv) : ''}` : f.crop ? esc(f.crop) : 'tutte le colture';
  const yv = yields()[f.crop + '|' + f.cv] || (f.crop ? yields()[f.crop + '|'] : null);
  const head = o.level === 'crop' ? 'Specie' : o.level === 'cv' ? 'Cultivar' : 'Coltura (aiuola, data)';
  const name = r => o.level === 'crop' ? `<span class="tag" style="background:${color(r.crop)}">${esc(r.crop)}</span>`
    : o.level === 'cv' ? (r.cv ? esc(r.cv) : '<span class="muted">non specificata</span>')
    : r.p ? `Aiuola ${r.p.bed} · in campo ${nice(r.p.date)}${(t => t ? `<br><span class="muted">raccolta ${nice(t.hs)} → ${nice(t.he)}</span>` : '')(tl(r.p))}` : '<span class="muted">senza coltura del piano</span>';
  const drill = r => o.level === 'p' || (o.level === 'cv' && !r.cv) ? '' : ` data-dr="${esc(o.level === 'crop' ? r.crop : r.cv)}"`;
  $('#prOut').innerHTML = `
  <p class="muted" style="margin:4px 0 0">Stai guardando: <b>${what}</b>${f.year ? ` · raccolti del ${esc(f.year)}` : ''}.</p>
  <h3 style="font-size:22px;margin:14px 0 0">Economia</h3>
  <div class="figs">
    <div class="fig"><b>${n(t.eur, 2, ' €')}</b><span>incasso</span></div>
    <div class="fig"><b>${n(t.price, 2, ' €/kg')}</b><span>prezzo medio${t.price != null && !t.priceFromSold ? ' (stimato sui kg raccolti meno scarti)' : ''}</span></div>
    <div class="fig"><b>${n(t.eurM2, 2, ' €/m²')}</b><span>incasso per m² coltivato</span></div>
    <div class="fig"><b>${t.n ? n(t.eur / t.n, 2, ' €') : '—'}</b><span>incasso medio per aiuola</span></div>
  </div>
  <h3 style="font-size:22px;margin:14px 0 0">Rese e pesi</h3>
  <div class="figs">
    <div class="fig"><b>${n(t.kg, 1, ' kg')}</b><span>raccolto (lordo)</span></div>
    <div class="fig"><b>${n(t.waste, 1, ' kg')}</b><span>scarto${t.wastePct != null ? ' · ' + num(t.wastePct, 0) + '%' : ''}</span></div>
    <div class="fig"><b>${n(t.kgM2, 2, ' kg/m²')}</b><span>resa per superficie (${num(t.m2)} m², ${t.n} ${t.n === 1 ? 'coltura' : 'colture'})</span></div>
    <div class="fig"><b>${n(t.kgPl, 2, ' kg')}</b><span>per pianta (${num(t.nPl)} piante)${yv && f.crop ? ` · attesa ${num(yv.y, 2)} kg` : ''}</span></div>
    <div class="fig"><b>${n(t.water)} L</b><span>acqua${t.lKg != null ? ' · ' + num(t.lKg, 0) + ' L per kg' : ''}</span></div>
    ${t.kgSold ? `<div class="fig"><b>${n(t.kgSold, 1, ' kg')}</b><span>venduti · ${num(t.kgSold / (t.kg || t.kgSold) * 100, 0)}% del raccolto</span></div>` : ''}
  </div>
  <h3 style="font-size:22px;margin:14px 0 6px">Raccolto settimana per settimana</h3>
  ${chart(o)}
  <h3 style="font-size:22px;margin:18px 0 6px">Dettaglio per ${head.toLowerCase().split(' ')[0]}</h3>
  ${o.level !== 'p' ? '<p class="muted" style="font-size:13px;margin:0 0 4px">Tocca una riga per vedere solo quella.</p>' : ''}
  <div class="scroll"><table class="stack" id="prTab"><thead><tr><th>${head}</th><th>Colture</th><th>Raccolto kg</th><th>Scarto</th><th>kg/m²</th><th>kg/pianta</th><th>Incasso €</th><th>€/kg</th><th>€/m²</th><th>L per kg</th></tr></thead><tbody>
  ${o.rows.length ? o.rows.map(r => `<tr${drill(r)}${drill(r) ? ' class="tap"' : ''}><td>${name(r)}</td><td>${r.n}</td><td>${n(r.kg, 1)}</td><td>${r.wastePct != null ? num(r.wastePct, 0) + '%' : '—'}</td><td>${n(r.kgM2, 2)}</td><td>${n(r.kgPl, 2)}</td><td>${n(r.eur, 2)}</td><td>${n(r.price, 2)}</td><td>${n(r.eurM2, 2)}</td><td>${n(r.lKg, 0)}</td></tr>`).join('')
    : '<tr><td colspan="10" class="muted">Nessun dato con questi filtri. Pianifica le colture in "Colture" e registra raccolti e vendite nel "Registro".</td></tr>'}
  </tbody></table></div>
  ${o.orphan.length ? `<p class="warn">${o.orphan.length} registrazioni di raccolto o vendita non sono collegate a nessuna coltura (fatte su "Tutto il terreno" o su un'aiuola vuota in quella data): non sono contate per specie, ma nel totale del Registro sì.</p>` : ''}
  <p class="muted" style="font-size:13px">Come leggere i numeri: ogni raccolto, scarto o vendita del Registro è collegato alla coltura che scegli quando lo registri, o se non la scegli a quella presente nell'aiuola in quella data. Superficie e piante contano un'aiuola intera per ogni coltura del piano. L'acqua conta solo le irrigazioni fatte sulle singole aiuole. Il prezzo medio usa i "kg venduti" delle vendite: se non li scrivi, è stimato sui kg raccolti meno gli scarti.</p>`;
}

export function initRese() {
  $('#prCrop').addEventListener('input', () => { f.crop = $('#prCrop').value; f.cv = ''; renderRese(); });
  $('#prCv').addEventListener('input', () => { f.cv = $('#prCv').value; renderRese(); });
  $('#prYear').addEventListener('input', () => { f.year = $('#prYear').value; renderRese(); });
  $('#prReset').addEventListener('click', () => { f.crop = ''; f.cv = ''; renderRese(); });
  $('#prOut').addEventListener('click', e => {
    const w = e.target.closest('[data-wk]'); if (w) { $('#prWk').textContent = w.dataset.wk; return; }
    const r = e.target.closest('[data-dr]'); if (!r) return;
    if (!f.crop) f.crop = r.dataset.dr; else f.cv = r.dataset.dr;
    renderRese();
    $('#produzione').scrollIntoView({ behavior: 'smooth' });
  });
  renderRese();
}
