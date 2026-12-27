// Scheda "Concimazione": analisi del terreno del terreno attuale e piano di concimazione delle colture.
import { C, FAM } from '../data/catalogo.js';
import { AUTO, FERT_SRC, TEXTURES, calAttClass, cscClass, ntotClass, phClass } from '../data/concimazione.js';
import { DPI } from '../data/dpi.js';
import { doseOf, fertOf, product, soilClasses, soilOf } from '../logic/concimazione.js';
import { S, saveSite } from '../store.js';
import { $, esc, num } from '../util.js';
import { nice, today } from '../logic/date.js';
import { METEO_SRC, winterBefore, winterRain } from '../logic/meteo.js';

const site = () => S.sites.find(x => x.id === S.site);
const setProps = props => { const s = site(); if (s) saveSite({ ...s, props: { ...s.props, ...props } }); };
let year = '', picked = false, open = null;

// Titolo "3-3-3" → {n, p, k}
const parseProd = t => { const m = String(t || '').replace(/,/g, '.').match(/^\s*([\d.]+)\s*[-–/ ]\s*([\d.]+)\s*[-–/ ]\s*([\d.]+)\s*$/); return m ? { n: +m[1], p: +m[2], k: +m[3] } : null; };
const CL = { scarsa: 'var(--bad, #b5462f)', normale: 'var(--ok, #3d7a3a)', elevata: '#2f6c9a' };
const badge = (lbl, c) => c ? `<span class="tag" style="background:${CL[c]}">${lbl}: ${c}</span>` : `<span class="tag" style="background:var(--mut)">${lbl}: manca</span>`;

// Riempie il modulo dell'analisi senza toccare il campo che stai scrivendo
function fillSoil() {
  const s = soilOf();
  for (const el of $('#soilForm').querySelectorAll('[data-k]')) {
    if (el === document.activeElement) continue;
    const v = s[el.dataset.k];
    if (el.type === 'checkbox') el.checked = !!v;
    else el.value = v ?? (el.tagName === 'SELECT' && el.dataset.k !== 'tex' ? el.options[0].value : '');
  }
  const pr = site()?.props?.fertProd;
  if (document.activeElement !== $('#cnProdN')) $('#cnProdN').value = pr?.name || '';
  if (document.activeElement !== $('#cnProd')) $('#cnProd').value = pr ? `${pr.n}-${pr.p}-${pr.k}` : '';
}

function renderSoil() {
  const s = soilOf(), c = soilClasses(s);
  const old = s.date && (new Date(today()) - new Date(s.date)) / 864e5 > 5 * 365;
  const info = [s.ph > 0 && `pH ${num(s.ph, 1)}: ${phClass(s.ph)}`, s.ntot > 0 && `azoto totale ${ntotClass(s.ntot)}`, s.csc > 0 && `CSC ${cscClass(s.csc)}`,
    s.calTot > 0 && `calcare totale ${s.calTot < 50 ? 'non calcareo' : s.calTot <= 400 ? 'calcareo' : 'estremamente calcareo'}`, s.cal !== undefined && s.cal !== '' && `calcare attivo ${calAttClass(s.cal)}`].filter(Boolean);
  $('#soilOut').innerHTML = `<p style="display:flex;flex-wrap:wrap;gap:6px;margin:10px 0 4px">${badge('Sostanza organica', c.so)} ${badge('Fosforo', c.p)} ${badge('Potassio', c.k)}</p>
  ${info.length ? `<p class="muted" style="margin:4px 0">${info.join(' · ')}</p>` : ''}
  ${!s.tex ? '<p class="warn">Scegli la tessitura: senza, sostanza organica e potassio non si possono giudicare.</p>' : ''}
  ${old ? '<p class="warn">L\'analisi ha più di 5 anni: per i disciplinari va rifatta (almeno sostanza organica, azoto totale, fosforo e potassio).</p>' : ''}
  <p class="muted" style="font-size:13px;margin:4px 0">Classi delle Norme generali 2026 (Allegato 4). Dove manca un dato il piano usa la dotazione "normale". ${s.kU === 'K2O' ? 'K₂O diviso 1,2 per avere K. ' : ''}${s.pU === 'P2O5' ? 'P₂O₅ diviso 2,29 per avere P. ' : ''}Con Mg/K oltre 6 il potassio è considerato scarso anche se il valore è più alto.</p>`;
}

function fillYears() {
  const ys = [...new Set(S.plants.map(p => p.date.slice(0, 4)))].sort();
  const now = String(new Date().getFullYear());
  if (!picked) year = ys.includes(now) ? now : ys.find(y => y > now) || ys.at(-1) || now;
  if (!ys.includes(year)) ys.push(year);
  $('#cnYear').innerHTML = ys.sort().map(y => `<option>${y}</option>`).join('');
  $('#cnYear').value = year;
}

// Pioggia degli inverni che precedono le colture dell'anno (dai dati meteo)
function rainNote(list) {
  const ys = [...new Set(list.map(p => winterBefore(p.date)))].sort();
  const t = ys.map(y => { const r = winterRain(y); return r == null ? null : `inverno ${y - 1}-${String(y).slice(2)}: ${num(r)} mm${r > 300 ? ' (oltre 300: +azoto per dilavamento)' : ''}`; }).filter(Boolean);
  return t.length ? `<p class="muted" style="font-size:13px;margin:4px 0">Pioggia dal 1° ottobre al 28 febbraio · ${t.join(' · ')}. ${esc(METEO_SRC)}.</p>` : '';
}

const kgs = v => v < 1 ? num(v * 1000) + ' g' : num(v, 1) + ' kg';
// Dettaglio di una coltura: le voci della scheda con le spunte
function detail(p, r) {
  const keys = new Map();
  for (const [el, list] of [['N', r.d.iN], ['P₂O₅', r.d.iP], ['K₂O', r.d.iK]])
    for (const [k, v, t] of list) { const o = keys.get(k) || { t, vals: [] }; o.vals.push(`${v > 0 ? '+' : '−'}${Math.abs(v)} ${el}`); keys.set(k, o); }
  const rows = [...keys].map(([k, o]) => `<label style="display:flex;gap:8px;align-items:flex-start;color:var(--ink);margin:6px 0">
    <input type="checkbox" data-fk="${k}" ${r.on(k) ? 'checked' : ''} style="width:auto;min-height:0;margin-top:3px">
    <span>${esc(o.t)} <b style="white-space:nowrap">(${o.vals.join(', ')} kg/ha)</b>${AUTO[k] && r.auto.has(k) ? ` <span class="muted" style="font-size:12px">· spuntata dall'app (${AUTO[k]})</span>` : ''}${k in r.user ? ' <span class="muted" style="font-size:12px">· scelta tua</span>' : ''}</span></label>`).join('');
  const prod = product(r.kgN, site()?.props?.fertProd);
  return `<div class="card" style="margin:6px 0 12px;background:var(--bg)">
    <p style="margin:0 0 6px"><b>Scheda: ${esc(r.d.s)}</b>${r.d.est ? ` <span class="warn">· stima: la Regione non ha una scheda per ${esc(p.crop)}, uso quella di ${esc(r.d.est)}</span>` : ''}</p>
    <p class="muted" style="margin:0 0 6px">Dose standard ${r.d.N} kg/ha di N per ${r.d.b ? `${num(r.d.b[0], 1)}–${num(r.d.b[1], 1)} t/ha` : 'la produzione normale'}; P₂O₅ ${r.d.P.join(' / ')} e K₂O ${r.d.K.join(' / ')} kg/ha con terreno scarso / normale / elevato.
    ${r.y != null ? `Resa attesa: <b>${num(r.y, 1)} t/ha</b> (dalla resa per pianta del piano).` : ''} Aumento massimo di azoto: ${r.d.Nx} kg/ha${r.capped ? ' <span class="warn">(raggiunto: gli aumenti spuntati sono di più)</span>' : ''}.</p>
    ${rows || '<p class="muted">Nessuna voce di aumento o riduzione nella scheda.</p>'}
    <div class="row" style="margin-top:6px"><button type="button" data-fr="${esc(p.id)}">Torna alle spunte automatiche</button></div>
    <p class="muted" style="font-size:13px;margin:8px 0 0">Superficie: ${num(r.bedM2, 1)} m² di aiuola (${num(r.ha * 1e4, 1)} m² con il camminamento, che conta nelle dosi per ettaro ma non si concima).
    Sull'aiuola: <b>${num(r.kgN * 1000 / r.bedM2, 1)} g/m² di N</b>, ${num(r.kgP * 1000 / r.bedM2, 1)} g/m² di P₂O₅, ${num(r.kgK * 1000 / r.bedM2, 1)} g/m² di K₂O.
    ${prod ? `Con ${esc(site().props.fertProd.name || 'il tuo concime')}: <b>${kgs(prod.kg)}</b> di prodotto per l'azoto (porta anche ${kgs(prod.P)} di P₂O₅ e ${kgs(prod.K)} di K₂O).` : ''}
    ${DPI[p.crop]?.n ? `<br><b>Come dividerlo:</b> ${esc(DPI[p.crop].n)}` : r.N > 100 ? '<br><b>Più di 100 kg/ha di azoto: dividilo in almeno due volte</b> (una parte alla semina o al trapianto, il resto in copertura).' : ''}</p></div>`;
}

function renderPlan() {
  fillYears();
  const list = S.plants.filter(p => p.date.slice(0, 4) === year).sort((a, b) => a.date < b.date ? -1 : a.date > b.date ? 1 : a.bed - b.bed);
  if (!list.length) { $('#cnOut').innerHTML = `<p class="muted">Nessuna coltura nel piano con semina o trapianto nel ${esc(year)}. Aggiungile da Colture.</p>`; return; }
  const prodDef = site()?.props?.fertProd;
  let tN = 0, tP = 0, tK = 0, tProd = 0, est = 0;
  const rows = list.map(p => {
    const r = doseOf(p);
    if (!r) return `<tr><td>${p.bed}</td><td>${esc(p.crop)}</td><td>${nice(p.date)}</td><td colspan="4" class="muted">Nessuna scheda regionale</td></tr>`;
    tN += r.kgN; tP += r.kgP; tK += r.kgK; if (r.d.est) est++;
    const pr = product(r.kgN, prodDef); if (pr) tProd += pr.kg;
    const col = C[p.crop] ? FAM[C[p.crop].f][1] : 'var(--mut)';
    return `<tr class="tap" data-fp="${esc(p.id)}"><td>${p.bed}</td><td><span class="lg" style="background:${col}"></span> ${esc(p.crop)}${p.cv ? ` <span class="muted">${esc(p.cv)}</span>` : ''}${r.d.est ? ' <span class="muted">(stima)</span>' : ''}</td><td>${nice(p.date)}</td>
      <td><b>${num(r.N)}</b> · ${num(r.P)} · ${num(r.K)}</td><td>${kgs(r.kgN)} · ${kgs(r.kgP)} · ${kgs(r.kgK)}</td><td>${pr ? kgs(pr.kg) : '—'}</td></tr>`
      + (open === p.id ? `<tr class="det"><td colspan="6">${detail(p, r)}</td></tr>` : '');
  }).join('');
  $('#cnOut').innerHTML = `<div class="figs">
    <div class="fig"><b>${kgs(tN)}</b><span>azoto (N) nel ${esc(year)}</span></div>
    <div class="fig"><b>${kgs(tP)}</b><span>fosforo (P₂O₅)</span></div>
    <div class="fig"><b>${kgs(tK)}</b><span>potassio (K₂O)</span></div>
    ${prodDef ? `<div class="fig"><b>${kgs(tProd)}</b><span>${esc(prodDef.name || 'concime')} per coprire l'azoto</span></div>` : ''}
  </div>
  ${rainNote(list)}<div class="scroll"><table class="stack" id="cnTab"><thead><tr><th>Aiuola</th><th>Coltura</th><th>In campo</th><th>kg/ha N · P₂O₅ · K₂O</th><th>Per la coltura N · P₂O₅ · K₂O</th><th>Concime</th></tr></thead><tbody>${rows}</tbody></table></div>
  <p class="muted" style="font-size:13px">${est ? `${est} colture con dose stimata da una specie simile (la Regione non ha la scheda). ` : ''}Le dosi sono il massimo ammesso dalla scheda: non vanno superate, e se il terreno è già ricco si può dare meno. Conta anche l'azoto di letame, compost o sovesci che hai già dato. ${!soilOf().tex ? '<b>Manca l\'analisi del terreno: P e K sono calcolati come per un terreno normale.</b> ' : ''}Fonte: ${esc(FERT_SRC)}</p>`;
}

export function renderConcimazione() { fillSoil(); renderSoil(); renderPlan(); }

export function initConcimazione() {
  $('#soTex').innerHTML = '<option value="">— scegli —</option>' + TEXTURES.map(([c, n]) => `<option value="${c}">${n} (${c})</option>`).join('');
  $('#soilForm').addEventListener('submit', e => e.preventDefault());
  $('#soilForm').addEventListener('change', e => {
    const el = e.target, k = el.dataset.k; if (!k) return;
    const v = el.type === 'checkbox' ? el.checked : el.type === 'number' ? (el.value === '' ? undefined : +el.value) : el.value || undefined;
    const soil = { ...soilOf(), [k]: v };
    if (v === undefined) delete soil[k];
    setProps({ soil });
  });
  const saveProd = () => {
    const t = parseProd($('#cnProd').value), name = $('#cnProdN').value.trim();
    if ($('#cnProd').value.trim() && !t) { $('#cnProd').setCustomValidity('Scrivi tre numeri, es. 3-3-3'); $('#cnProd').reportValidity(); return; }
    $('#cnProd').setCustomValidity('');
    setProps({ fertProd: t ? { name, ...t } : null });
  };
  $('#cnProd').addEventListener('change', saveProd);
  $('#cnProdN').addEventListener('change', saveProd);
  $('#cnYear').addEventListener('input', () => { year = $('#cnYear').value; picked = true; open = null; renderPlan(); });
  $('#cnOut').addEventListener('click', e => {
    const rb = e.target.closest('[data-fr]');
    if (rb) { const f = { ...fertOf() }; delete f[rb.dataset.fr]; setProps({ fert: f }); return; }
    const tr = e.target.closest('tr[data-fp]');
    if (tr) { open = open === tr.dataset.fp ? null : tr.dataset.fp; renderPlan(); }
  });
  $('#cnOut').addEventListener('change', e => {
    const k = e.target.dataset.fk; if (!k || !open) return;
    const f = fertOf(), mine = { ...(f[open] || {}), [k]: e.target.checked };
    setProps({ fert: { ...f, [open]: mine } });
  });
}
