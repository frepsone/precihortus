// Scheda Economia: risultati, grafici, parametri con la loro fonte, stampa e CSV.
import { C, FAM } from '../data/catalogo.js';
import { CROP_P, GEN_P, SCEN } from '../data/economia.js';
import { cvOptions } from '../data/tipi.js';
import { S, canEdit, siteName } from '../store.js';
import { $, esc, num, status } from '../util.js';
import { dripTxt } from '../logic/calendario.js';
import { MN, nice, pd, today } from '../logic/date.js';
import { BL, blockOf, lenOf, secOf, totalArea } from '../logic/rotazione.js';
import { FIX, ownHours, GROUPS, budget, ecoYears, gen, groupBy, isBio, par, perBed, refLen, setGen, setPar, sum, toCheck, unitOf, weeks } from '../logic/economia.js';

const f = { year: null, sc: 'm', by: 'crop' };
let formKey = '', last = null;
const eur = (x, d = 0) => (x < 0 ? '−' : '') + num(Math.abs(x), d) + ' €';
const e2 = x => (x < 0 ? '−' : '') + Math.abs(x).toLocaleString('it-IT', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' €';
const MISS = { y: 'resa', pi: 'prezzo all\'ingrosso', pd: 'prezzo in vendita diretta', pp: 'prezzo delle piantine', seed: 'costo dei semi', conc: 'concimazione', nt: 'numero di trattamenti', ct: 'costo dei trattamenti', mm: 'acqua per m²', water: 'costo dell\'acqua', ala: 'ala gocciolante', alaY: 'ala gocciolante', h: 'ore', wage: 'costo della manodopera' };
const missTxt = m => [...new Set([...m].map(k => MISS[k] || k))].join(', ');
const qty = t => [t.kg ? num(t.kg) + ' kg' : '', t.pz ? num(t.pz) + ' pezzi' : ''].filter(Boolean).join(' + ') || '—';

/* ---------- Risultati ---------- */
const fig = (v, l, w) => `<div class="fig"><b${w ? ' class="neg"' : ''}>${v}</b><span>${l}</span></div>`;
function notes(b, t) {
  const n = [], noPrice = [...new Set(b.rows.filter(r => r.miss.has('pi') || r.miss.has('pd')).map(r => r.p.crop))];
  if (t.miss.size || b.missG.length) n.push(`<b>Conto incompleto.</b> I dati che mancano valgono zero, quindi costi e margini qui sotto non sono ancora attendibili. Mancano: ${esc([missTxt(t.miss), b.missG.length ? 'spese generali (' + b.missG.map(k => GEN_P.find(p => p.k === k).l.toLowerCase()).join(', ') + ')' : ''].filter(Boolean).join(', '))}.`);
  if (!ownHours()) n.push('Non so quante ore lavorate voi, quindi conto <b>tutte le ore come assunte</b>. Scrivi quante persone siete in <a href="#calendario">Calendario, Ore e persone</a>.');
  if (noPrice.length) n.push(`Senza un prezzo di vendita il ricavo è contato zero per: ${esc(noPrice.join(', '))}.`);
  if (!isBio() && b.rows.some(r => !r.miss.has('pi') && !par(r.p.crop, r.p.cv, 'pi').own && par(r.p.crop, r.p.cv, 'dir').v < 100)) n.push('I prezzi predefiniti sono medie nazionali ISMEA dell\'ultimo anno, all\'origine: a Bologna e per piccole quantità possono essere diversi. Sostituiscili con i tuoi appena li hai.');
  if (isBio() && b.rows.some(r => !par(r.p.crop, r.p.cv, 'pi').own && par(r.p.crop, r.p.cv, 'pi').v != null && par(r.p.crop, r.p.cv, 'dir').v < 100)) n.push('I prezzi all\'ingrosso predefiniti sono del listino <b>biologico</b>: valgono solo se vendi prodotto certificato. In convenzionale i prezzi sono di solito molto più bassi: scrivi i tuoi.');
  return n;
}
function table(rows, by) {
  const g = groupBy(rows, by);
  g.sort((a, b) => by === 'crop' ? b.gm - a.gm : a.first - b.first);
  return `<div class="scroll"><table class="stack"><thead><tr><th>${GROUPS[by][0]}</th><th>Quantità vendibile</th><th>PLV</th><th>Costi diretti</th><th>Ore</th><th>Ore assunti</th><th>Costo assunti</th><th>Margine lordo</th><th>Margine per m²</th><th>Resa di un'ora di lavoro</th><th>Prezzo di pareggio</th></tr></thead><tbody>${g.map(r =>
    `<tr><td>${by === 'crop' ? `<span class="tag" style="background:${FAM[C[r.key].f][1]}">${esc(r.key)}</span>` : `<b>${esc(r.key)}</b>`} <span class="muted">${r.n} ${r.n === 1 ? 'riga' : 'righe'}, ${num(r.land)} m²</span></td><td>${qty(r)}</td><td>${r.miss.has('pi') || r.miss.has('pd') ? '<span class="warn">prezzo mancante</span>' + (r.plv ? ' ' + eur(r.plv) : '') : eur(r.plv)}</td><td>${eur(r.direct)}</td><td>${num(r.hours)}</td><td>${num(r.hired)}</td><td>${r.miss.has('wage') ? '—' : eur(r.lab)}</td><td><b>${r.miss.has('pi') || r.miss.has('pd') ? '—' : eur(r.gm)}</b>${r.miss.size ? ' <span class="muted">incompleto</span>' : ''}</td><td>${r.gmM2 == null || r.miss.has('pi') || r.miss.has('pd') ? '—' : e2(r.gmM2)}</td><td>${r.perH == null || r.miss.has('pi') || r.miss.has('pd') ? '—' : e2(r.perH)}</td><td>${r.be == null ? '—' : e2(r.be) + '/' + r.beU}</td></tr>`).join('')}</tbody></table></div>`;
}
// Barre del margine lordo per coltura: a destra dello zero se positivo, a sinistra se negativo
function bars(rows) {
  const all = groupBy(rows, 'crop').sort((a, b) => b.gm - a.gm), no = r => r.miss.has('pi') || r.miss.has('pd'), g = all.filter(r => !no(r)), out = all.filter(no), hi = Math.max(0, ...g.map(r => r.gm)), lo = Math.min(0, ...g.map(r => r.gm)), w = hi - lo || 1, z = -lo / w * 100;
  return `<div class="ebars" role="img" aria-label="Margine lordo per coltura, gli stessi valori della tabella">${g.map(r => {
    const x = Math.abs(r.gm) / w * 100;
    return `<div class="eb" title="${esc(r.key)}: ${eur(r.gm)}"><span>${esc(r.key)}</span><i><u style="left:${z}%"></u><s class="${r.gm < 0 ? 'n' : ''}" style="left:${r.gm < 0 ? z - x : z}%;width:${x}%"></s></i><em>${eur(r.gm)}</em></div>`;
  }).join('')}</div>${out.length ? `<p class="muted" style="font-size:13px">Senza prezzo di vendita, quindi non nel grafico: ${esc(out.map(r => r.key).join(', '))}.</p>` : ''}`;
}
function chart(ws, k, unit, id) {
  const max = Math.max(...ws.map(w => w[k]), 0); if (!max) return '<p class="muted">Nessun valore da mostrare.</p>';
  const mo = ws.map((w, i) => { const d = pd(w.d); return i === 0 || d.getDate() <= 7 ? [i, MN[d.getMonth()]] : null; }).filter(Boolean).filter((m, i, a) => i === a.length - 1 || a[i + 1][0] - m[0] >= Math.ceil(ws.length / 16));
  return `<div class="wkchart"><div class="wkax"><span>${num(max)} ${unit}</span><span>0</span></div><div class="wkbars">${ws.map(w =>
    `<button type="button" class="wk" data-tx="Settimana del ${nice(w.d)}: ${num(w[k])} ${unit}" data-to="${id}" aria-label="Settimana del ${nice(w.d)}: ${num(w[k])} ${unit}"><i class="r" style="height:${w[k] / max * 100}%;background:var(--leg)"></i></button>`).join('')}</div></div>
    <div class="wkmo">${mo.map(([i, m]) => `<span style="left:${i / ws.length * 100}%">${m}</span>`).join('')}</div><p class="muted" id="${id}" role="status" style="font-size:13px;margin:4px 0 14px">Tocca una barra per leggere il valore.</p>`;
}
function realTab(rows, by) {
  const g = groupBy(rows, by).filter(r => r.kgR || r.eurR);
  if (!g.length) return '<p class="muted">Quando scrivi raccolti e vendite nel Registro, qui li confronti con il preventivo.</p>';
  const d = (a, b) => b ? `${a >= b ? '+' : '−'}${num(Math.abs(a / b - 1) * 100)}%` : '—';
  return `<div class="scroll"><table class="stack"><thead><tr><th>${GROUPS[by][0]}</th><th>Raccolto previsto</th><th>Raccolto vero</th><th>Incasso previsto</th><th>Incasso vero</th><th>Differenza di incasso</th></tr></thead><tbody>${g.map(r =>
    `<tr><td><b>${esc(r.key)}</b></td><td>${qty({ kg: r.kg, pz: r.pz })}</td><td>${num(r.kgR, 1)} kg</td><td>${eur(r.plv)}</td><td>${eur(r.eurR)}</td><td>${d(r.eurR, r.plv)}</td></tr>`).join('')}</tbody></table></div><p class="muted" style="font-size:13px">Il raccolto previsto è quello vendibile.</p>`;
}
function scenTab() {
  const g = k => gen(k).v, s = Object.keys(SCEN).map(k => { const b = budget(f.year, k), t = sum(b.rows); return [k, t, t.gm - b.fixed]; });
  const sg = x => (x > 0 ? '+' : x < 0 ? '−' : '') + num(Math.abs(x)) + '%';
  return `<div class="scroll"><table class="stack"><thead><tr><th>Scenario</th><th>PLV</th><th>Margine lordo</th><th>Margine netto</th></tr></thead><tbody>${s.map(([k, t, n]) => `<tr><td><b>${SCEN[k]}</b> <span class="muted">resa ${sg(g(k + 'Y'))}, prezzo ${sg(g(k + 'P'))}</span></td><td>${eur(t.plv)}</td><td>${eur(t.gm)}</td><td><b>${eur(n)}</b></td></tr>`).join('')}</tbody></table></div>`;
}
const costs = (b, t) => [['Piantine, semi e tuberi', t.cost.pia], ['Concimazione', t.cost.conc], ['Difesa', t.cost.dif], ['Acqua ed energia', t.cost.acq], ['Materiali', t.cost.mat], ['Operai assunti', t.lab], ['Spese generali', b.fixed]];
const alaTxt = b => `Ala gocciolante calcolata dal piano: <b>${num(b.ala.m)} m</b> (${Object.entries(b.ala.n).map(([n, k]) => `${k} ${k === 1 ? 'aiuola' : 'aiuole'} con ${dripTxt(+n)}`).join(', ')}).`;
function checkTab(b) {
  const l = toCheck(b), m = l.filter(x => x.miss.length), d = l.filter(x => x.def.length);
  const li = (x, a) => `<li><b>${esc(x.l)}</b>${x.g ? ' (generale)' : `: ${esc(a.join(', '))}`}</li>`;
  return { m, d, html: `<p style="margin:0"><b>Mancano</b></p><ul>${m.map(x => li(x, x.miss)).join('') || '<li>Niente</li>'}</ul><p style="margin:0"><b>Predefiniti, da verificare</b></p><ul>${d.map(x => li(x, x.def)).join('') || '<li>Niente</li>'}</ul>` };
}

function renderOut() {
  const ys = ecoYears(), cur = new Date().getFullYear();
  if (!ys.includes(f.year)) f.year = ys.find(y => y >= cur && (y > cur || today().slice(5) < '10-01')) || ys.at(-1) || null;
  $('#ecYear').innerHTML = ys.map(y => `<option${y === f.year ? ' selected' : ''}>${y}</option>`).join('');
  $('#ecScen').innerHTML = Object.entries(SCEN).map(([k, l]) => `<option value="${k}"${k === f.sc ? ' selected' : ''}>${l}</option>`).join('');
  $('#ecTools').hidden = !f.year;
  if (!f.year) { last = null; $('#ecOut').innerHTML = '<p class="muted">Nessuna coltura nel piano di questo terreno. Aggiungile in <a href="#colture">Colture</a>, anche con la bozza automatica.</p>'; return; }
  const b = budget(f.year, f.sc), t = sum(b.rows), net = t.gm - b.fixed, nt = notes(b, t), ck = checkTab(b), ws = weeks(b.rows), q = totalArea();
  last = { b, t, net, nt, ck, ws };
  const open = new Set([...document.querySelectorAll('#ecOut details[open]')].map(x => x.dataset.d));
  const det = (id, title, body, dflt) => `<details data-d="${id}"${open.has(id) || (dflt && !$('#ecOut').dataset.ready) ? ' open' : ''}><summary><b>${title}</b></summary>${body}</details>`;
  const inc = t.miss.size || b.missG.length ? ' <em class="inc">incompleto</em>' : '';
  $('#ecOut').innerHTML = nt.map(x => `<p class="warnbox">${x}</p>`).join('') + `
  <div class="figs">${fig(eur(t.plv), 'PLV (ricavi)' + (t.miss.has('pi') || t.miss.has('pd') ? inc : ''))}${fig(eur(t.direct), 'costi diretti' + ([...t.miss].some(k => !['pi', 'pd', 'wage'].includes(k)) ? inc : ''))}${fig(t.miss.has('wage') ? '—' : eur(t.lab), `operai assunti, ${num(t.hired)} ore`)}${fig(eur(t.gm), 'margine lordo' + inc, t.gm < 0)}${fig(eur(b.fixed), 'spese generali' + (b.missG.length ? inc : ''))}${fig(eur(net), 'margine netto' + inc, net < 0)}
  ${fig(q ? e2(net / q) : '—', 'margine netto per m² coltivato' + inc, net < 0)}${fig(t.perH == null ? '—' : e2(t.perH), 'resa di un\'ora di lavoro, vostra o assunta' + inc)}${ownHours() ? fig(t.perOwn == null ? '—' : e2(t.perOwn), `vi resta per ogni ora vostra (${num(t.own)} ore)` + inc, t.perOwn < 0) : ''}</div>
  <p class="muted" style="font-size:13px">${b.rows.length} colture con raccolta che inizia nel ${f.year}. Margine lordo = PLV − costi diretti − operai assunti: le ore vostre non sono una spesa. Resa di un'ora = (PLV − costi diretti) ÷ ore: se è più bassa del costo orario, la coltura non ripaga un operaio. Quello che resta per ogni ora vostra è il margine netto ÷ le ore vostre. Prezzo di pareggio: quello che copre tutti i costi.${b.orphan ? ` Vendite del ${f.year} non collegate a una coltura: ${eur(b.orphan)}.` : ''}</p>
  ${det('sc', 'Scenari', scenTab(), 1)}
  ${det('ma', 'Margine lordo per coltura', bars(b.rows), 1)}
  ${det('ta', 'Tabella dei conti', `<div class="row"><div><label for="ecBy">Raggruppa per</label><select id="ecBy">${Object.entries(GROUPS).map(([k, [l]]) => `<option value="${k}"${k === f.by ? ' selected' : ''}>${l}</option>`).join('')}</select></div></div>` + table(b.rows, f.by))}
  ${det('co', 'Dove vanno i costi', `<table class="mtab"><tbody>${costs(b, t).map(([l, v]) => `<tr><td>${l}</td><td>${eur(v)}</td></tr>`).join('')}</tbody></table><p class="muted" style="font-size:13px">${alaTxt(b)}</p>`)}
  ${det('wk', 'Ore e incassi per settimana', `<p style="margin:0 0 4px"><b>Ore di lavoro</b></p>${chart(ws, 'h', 'ore', 'ecH')}<p style="margin:0 0 4px"><b>Incassi</b></p>${chart(ws, 'e', '€', 'ecE')}<p class="muted" style="font-size:13px">Le ore vengono dai tempi dei singoli lavori (Calendario, Ore e persone). Dove usi invece un totale per coltura, è distribuito in modo uniforme da 28 giorni prima dell'impianto alla fine della raccolta.</p>`)}
  ${det('re', 'Preventivo e dati veri', `<p style="margin:0"><b>Per coltura</b></p>${realTab(b.rows, 'crop')}<p style="margin:8px 0 0"><b>Per aiuola</b></p>${realTab(b.rows, 'bed')}`)}
  ${det('ck', `Valori da verificare (${ck.d.length}) o mancanti (${ck.m.length})`, ck.html)}`;
  $('#ecOut').dataset.ready = 1;
}

/* ---------- Parametri ---------- */
const crop = () => $('#ecCrop').value, cvS = () => $('#ecCv').value;
const uTxt = (p, u) => p.u.replace('{u}', u !== 'pz' ? 'kg' : p.k === 'y' ? 'pezzi' : 'pezzo').replace('{bed}', 'aiuola');
const shown = (p, v) => v == null ? '' : +(perBed(p.k) && p.crop ? v * refLen() : v).toPrecision(4);
const badge = x => x.v == null || x.v === '' ? '<span class="bdg m">manca</span>' : x.own ? '<span class="bdg o">confermato</span>' : `<span class="bdg d">${x.est ? 'stima, ' : ''}da verificare</span>`;
function line(p, x, u, ro) {
  const id = (p.crop ? 'c_' : 'g_') + p.k;
  return `<div class="epar" data-p="${id}"><label for="${id}">${p.l} <span>(${uTxt(p, u)})</span></label><div class="r"><input id="${id}" type="number" step="any" inputmode="decimal" ${p.neg ? 'min="-100"' : 'min="0"'}${p.max ? ` max="${p.max}"` : ''} value="${shown(p, x.v)}"${ro ? ' disabled' : ''}><span class="st">${state(p, x, ro)}</span></div>${p.tip ? `<small>${esc(p.tip)}</small>` : ''}<small class="src">${x.src ? esc(x.src) : ''}</small></div>`;
}
const state = (p, x, ro) => (p.opt && x.v == null ? '' : badge(x)) + (ro ? '' : x.own ? `<button type="button" data-undo="${p.k}" data-c="${p.crop ? 1 : ''}">Togli</button>` : x.v != null ? `<button type="button" data-ok="${p.k}" data-c="${p.crop ? 1 : ''}">Conferma</button>` : '');
function groups(list, get, u, ro) {
  let g = '';
  return list.map(p => (p.grp !== g ? `<h3>${(g = p.grp)}</h3>` : '') + line(p, get(p), u, ro)).join('');
}
const cropPars = () => CROP_P.filter(p => !p.m || p.m === C[crop()].m).map(p => ({ ...p, crop: true }));
function renderForms() {
  const inPlan = [...new Set(S.plants.map(p => p.crop))].filter(x => C[x]).sort(), all = Object.keys(C).filter(x => !inPlan.includes(x)).sort(), keep = crop();
  $('#ecCrop').innerHTML = (inPlan.length ? `<optgroup label="Nel piano">${inPlan.map(x => `<option>${esc(x)}</option>`).join('')}</optgroup>` : '') + `<optgroup label="Altre specie">${all.map(x => `<option>${esc(x)}</option>`).join('')}</optgroup>`;
  if (keep && C[keep]) $('#ecCrop').value = keep;
  const cv = cvS(); $('#ecCv').innerHTML = '<option value="">Tutte le cultivar</option>' + cvOptions(crop(), esc); if ($(`#ecCv option[value="${CSS.escape(cv)}"]`)) $('#ecCv').value = cv; else $('#ecCv').value = '';
  const u = unitOf(crop(), cvS()), ro = !canEdit(S.site); $('#ecUnit').value = u; $('#ecUnit').disabled = ro;
  $('#ecBio').value = isBio() ? '1' : '0'; $('#ecBio').disabled = ro;
  const key = [S.site, crop(), cvS(), u, refLen(), S.cfg.wid, S.cfg.cor, ro].join('|');
  if (key !== formKey) {
    formKey = key;
    $('#ecRef').textContent = `I valori "per aiuola" si riferiscono a un'aiuola da ${num(refLen(), 1)} × ${num(S.cfg.wid, 2)} m: per le altre lunghezze l'app li adatta in proporzione.`;
    $('#ecGen').innerHTML = groups(GEN_P, p => gen(p.k), u, ro);
    $('#ecCropF').innerHTML = groups(cropPars(), p => par(crop(), cvS(), p.k), u, ro);
    return;
  }
  // stesso modulo: aggiorno i valori senza ridisegnare, così non perdi il campo in cui scrivi
  const upd = (p, x) => {
    const el = $(`[data-p="${(p.crop ? 'c_' : 'g_') + p.k}"]`), i = el.querySelector('input'), v = String(shown(p, x.v));
    if (i !== document.activeElement && i.value !== v) i.value = v;
    el.querySelector('.st').innerHTML = state(p, x, ro); el.querySelector('.src').textContent = x.src || '';
  };
  GEN_P.forEach(p => upd(p, gen(p.k))); cropPars().forEach(p => upd(p, par(crop(), cvS(), p.k)));
}
export function renderEconomia() {
  if (!$('#economia').classList.contains('on')) return; // i conti si fanno solo quando guardi la scheda
  renderForms(); renderOut();
}

/* ---------- Stampa e CSV ---------- */
const n2 = x => x == null ? '' : String(Math.round(x * 100) / 100).replace('.', ',');
export function csv(b) {
  const h = ['Aiuola', 'Settore', 'Blocco', 'Lunghezza m', 'Coltura', 'Cultivar', 'In campo', 'Inizio raccolta', 'Fine raccolta', 'Piante', 'Ali gocciolanti', 'Quantità vendibile', 'Unità', 'Prezzo medio', 'PLV', 'Piantine e semi', 'Concimazione', 'Difesa', 'Acqua', 'Materiali', 'Costi diretti', 'Ore', 'Ore assunti', 'Costo assunti', 'Margine lordo', 'Quota spese generali', 'Margine netto', 'Raccolto vero kg', 'Incasso vero', 'Dati mancanti'];
  // un testo che comincia con = + - @ verrebbe letto come formula dal foglio di calcolo
  const q = x => { let s = String(x ?? ''); if (/^[=+\-@\t]/.test(s) && !/^-?[\d,]+$/.test(s)) s = "'" + s; return /[;"\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
  return '\ufeff' + [h, ...b.rows.slice().sort((a, c) => a.p.bed - c.p.bed || (a.t.field < c.t.field ? -1 : 1)).map(r => [r.p.bed, secOf(r.p.bed), BL[blockOf(r.p.bed)], n2(lenOf(r.p.bed)), r.p.crop, r.p.cv || '', r.t.field, r.t.hs, r.t.he, r.plants, r.drip, n2(r.kg), r.u, r.miss.has('pi') || r.miss.has('pd') ? '' : n2(r.price), n2(r.plv), n2(r.cost.pia), n2(r.cost.conc), n2(r.cost.dif), n2(r.cost.acq), n2(r.cost.mat), n2(r.direct), n2(r.hours), n2(r.hired), n2(r.lab), n2(r.gm), n2(r.fix), n2(r.gm - r.fix), n2(r.real.kg), n2(r.real.eur), missTxt(r.miss)])].map(r => r.map(q).join(';')).join('\r\n');
}
function saveCsv() {
  const a = document.createElement('a'), name = siteName(S.site).toLowerCase().replace(/[^a-z0-9]+/g, '-');
  a.href = URL.createObjectURL(new Blob([csv(last.b)], { type: 'text/csv;charset=utf-8' })); a.download = `economia-${name}-${f.year}.csv`;
  document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  status('File CSV creato: aprilo con Fogli Google o Excel');
}
export function report() {
  const { b, t, net, nt, ck, ws } = last, mm = {};
  ws.forEach(w => { const k = w.d.slice(0, 7); (mm[k] ||= { h: 0, e: 0 }).h += w.h; mm[k].e += w.e; });
  return `<h1>${esc(siteName(S.site))}: conto economico ${f.year}</h1><p>Preventivo, scenario ${SCEN[f.sc].toLowerCase()}. ${S.cfg.beds} aiuole, ${num(totalArea())} m² coltivati. Stampato il ${pd(today()).toLocaleDateString('it-IT')}.</p>${nt.map(x => `<p class="warnbox">${x}</p>`).join('')}
  <table><tbody><tr><td>PLV (ricavi)</td><td>${eur(t.plv)}</td></tr>${costs(b, t).map(([l, v]) => `<tr><td>− ${l}</td><td>${eur(v)}</td></tr>`).join('')}<tr><td><b>Margine netto</b></td><td><b>${eur(net)}</b></td></tr><tr><td>Ore di lavoro</td><td>${num(t.hours)}, di cui ${num(t.hired)} di operai assunti</td></tr></tbody></table><p>${alaTxt(b)}</p>
  <h2>Scenari</h2>${scenTab()}<h2>Per coltura</h2>${table(b.rows, 'crop')}
  <h2>Ore e incassi per mese</h2><table><thead><tr><th>Mese</th><th>Ore</th><th>Incassi</th></tr></thead><tbody>${Object.entries(mm).map(([k, v]) => `<tr><td>${MN[+k.slice(5) - 1]} ${k.slice(0, 4)}</td><td>${num(v.h)}</td><td>${eur(v.e)}</td></tr>`).join('')}</tbody></table><p>Ogni settimana è contata nel mese del suo lunedì.</p>
  <h2>Valori mancanti o da verificare</h2>${ck.html}`;
}
function print() {
  $('#ecoPrint').innerHTML = report(); document.body.classList.add('printing');
  addEventListener('afterprint', () => { document.body.classList.remove('printing'); $('#ecoPrint').innerHTML = ''; }, { once: true });
  window.print();
}

export function initEconomia() {
  $('#ecYear').addEventListener('change', e => { f.year = +e.target.value; renderOut(); });
  $('#ecScen').addEventListener('change', e => { f.sc = e.target.value; renderOut(); });
  $('#ecOut').addEventListener('change', e => { if (e.target.id === 'ecBy') { f.by = e.target.value; renderOut(); } });
  $('#ecOut').addEventListener('click', e => { const w = e.target.closest('.wk'); if (w) $('#' + w.dataset.to).textContent = w.dataset.tx; });
  $('#ecCrop').addEventListener('change', () => { $('#ecCv').value = ''; renderForms(); });
  $('#ecCv').addEventListener('change', renderForms);
  $('#ecUnit').addEventListener('change', e => setPar(crop(), cvS(), 'u', e.target.value === 'pz' ? 'pz' : cvS() ? 'kg' : null));
  $('#ecBio').addEventListener('change', e => setGen('bio', e.target.value === '1' ? 1 : null));
  const box = $('#ecPars');
  box.addEventListener('change', e => {
    const d = e.target.closest('[data-p]')?.dataset.p; if (!d) return;
    const isC = d[0] === 'c', k = d.slice(2);
    if (!e.target.checkValidity()) { e.target.reportValidity(); return; }
    const v = e.target.value === '' ? null : +e.target.value;
    if (isC) setPar(crop(), cvS(), k, v != null && perBed(k) ? v / refLen() : v); else setGen(k, v);
  });
  box.addEventListener('click', e => {
    const b = e.target.closest('[data-ok],[data-undo]'); if (!b) return;
    const k = b.dataset.ok || b.dataset.undo, ok = !!b.dataset.ok;
    if (b.dataset.c) { const x = par(crop(), cvS(), k); setPar(crop(), ok || !cvS() ? cvS() : x.src.includes(cvS()) ? cvS() : '', k, ok ? x.v : null); } else setGen(k, ok ? gen(k).v : null);
  });
  $('#ecCsv').addEventListener('click', saveCsv);
  $('#ecPrint').addEventListener('click', print);
}
