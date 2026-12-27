// Schermata "Campo": aiuole divise per settori, colorate con la coltura presente nel giorno scelto.
import { FAM } from '../data/catalogo.js';
import { S } from '../store.js';
import { $, esc, num } from '../util.js';
import { add, nice, pd, today } from '../logic/date.js';
import { BL, blockOf, bedArea, lenOf, mixed, rot, secOf, totalArea } from '../logic/rotazione.js';
import { activeOn, ops, tl } from '../logic/calendario.js';
import { editBed } from './colture.js';
import { nav } from '../nav.js';

let selBed = null;

export function renderCampo() {
  const d = $('#campoData').value || today(), y = pd(d).getFullYear();
  if (!S.cfg.beds) {
    $('#campoFigs').innerHTML = '';
    $('#campoBlocks').innerHTML = `<div class="card"><p>Questo terreno non ha un orto ad aiuole. Disegna campi, frutteti, vigneti, boschi e prati nella <a href="#mappa">Mappa</a>; il registro funziona anche per quelli.</p><p class="muted">Se qui c'è anche un orto, scrivi il numero di aiuole in <a href="#impostazioni">Impostazioni</a>.</p></div>`;
    $('#bedInfo').hidden = true;
    return;
  }
  let busy = 0, tiles = '';
  for (let b = 1; b <= S.cfg.beds; b++) {
    if (b % 5 === 1) tiles += `${b > 1 ? '</div></div>' : ''}<div class="sec"><h3>Settore ${secOf(b)} <span class="muted">aiuole ${b}–${Math.min(b + 4, S.cfg.beds)}</span></h3><div class="beds">`;
    const a = activeOn(b, d); if (a.length) busy++;
    const x = a[0], bl = blockOf(b), rf = FAM[rot(bl, y)][1];
    tiles += `<button type="button" class="bed${x ? ' full' : ''}${selBed === b ? ' sel' : ''}" data-bed="${b}" style="border-left:6px solid ${rf};${x ? 'background:' + FAM[x.t.c.f][1] : ''}"><small>${b} · ${BL[bl]}${mixed() ? ` · ${num(lenOf(b), 1)} m` : ''}</small><b>${x ? esc(x.p.crop) + (x.p.cv ? ' ' + esc(x.p.cv) : '') + (a.length > 1 ? ' +' + (a.length - 1) : '') : 'Libera'}</b></button>`;
  }
  tiles += '</div></div>';
  const adj = [];
  for (let b = 1; b < S.cfg.beds; b++) {
    const f1 = new Set(activeOn(b, d).map(x => x.t.c.f).filter(f => f !== 'per'));
    if (activeOn(b + 1, d).some(x => f1.has(x.t.c.f))) adj.push(b + '-' + (b + 1));
  }
  $('#campoBlocks').innerHTML = `<div class="blk"><h2 style="font-size:24px">Gruppi di rotazione nel ${y}</h2>
  <div style="display:flex;flex-wrap:wrap;gap:6px;margin:8px 0">${[0, 1, 2, 3, 4].map(bl => { const f = rot(bl, y); return `<span class="tag" style="background:${FAM[f][1]}">${BL[bl]}: ${FAM[f][0]}</span>`; }).join('')}</div>
  <p class="muted">Aiuole in ordine di campo, a gruppi di 5 per settore. Ogni settore contiene un'aiuola per blocco: i blocchi si alternano (A, B, C, D, E, A…): il bordo sinistro indica il gruppo previsto, così due aiuole vicine non ospitano mai la stessa famiglia.</p>
  ${adj.length ? `<p class="warn">Stessa famiglia in aiuole vicine il ${nice(d)}: ${adj.join(', ')}.</p>` : ''}
  ${tiles}</div>`;
  $('#campoFigs').innerHTML = `<div class="fig"><b>${S.cfg.beds}</b><span>aiuole${mixed() ? ': ' + S.cfg.types.map(t => `${t[0]} da ${num(t[1], 1)} m`).join(', ') : ` da ${num(bedArea(), 2)} m²`}</span></div><div class="fig"><b>${num(totalArea())} m²</b><span>superficie coltivata</span></div><div class="fig"><b>${busy}</b><span>aiuole occupate il ${nice(d)}</span></div>`;
  if (selBed) renderBed(selBed);
}

function renderBed(b) {
  const box = $('#bedInfo');
  if (!b || b > S.cfg.beds) { box.hidden = true; return; }
  const bl = blockOf(b), y = pd($('#campoData').value || today()).getFullYear();
  const ps = S.plants.filter(p => +p.bed === b).map(p => ({ p, t: tl(p) })).filter(x => x.t).sort((a, c) => a.t.field < c.t.field ? -1 : 1);
  const lg = S.logs.filter(l => +l.bed === b);
  const s = k => lg.filter(l => l.t === k).reduce((a, l) => a + (+l.q || 0), 0);
  box.hidden = false;
  box.innerHTML = `<h2 style="font-size:28px">Aiuola ${b} · settore ${secOf(b)} · blocco ${BL[bl]}</h2>
  <p class="muted">${(z => z ? `Zona <b>${esc(z)}</b> · ` : '')(S.features.find(f => f.kind === 'bed' && +f.props?.bed === b && f.props?.zone)?.props.zone)}Famiglia prevista nel ${y}: <b>${FAM[rot(bl, y)][0]}</b> · ${num(lenOf(b), 1)} × ${num(S.cfg.wid, 2)} m = ${num(bedArea(b), 2)} m²</p>
  <div class="figs"><div class="fig"><b>${num(s('irr') + s('fert'))} L</b><span>acqua</span></div><div class="fig"><b>${num(s('racc'), 1)} kg</b><span>raccolto</span></div><div class="fig"><b>${num(s('vend'), 2)} €</b><span>incasso · ${num(s('vend') / bedArea(b), 2)} €/m²</span></div></div>
  ${ps.length ? '<ul>' + ps.map(x => { const nx = ops(x.t.c).map(o => [add(x.p.date, o[0]), o[1]]).find(o => o[0] >= today()); return `<li><b>${esc(x.p.crop)}${x.p.cv ? ' ' + esc(x.p.cv) : ''}</b>${x.p.n ? ` (${num(x.p.n)} piante)` : ''}: in campo ${nice(x.t.field)}, raccolta ${nice(x.t.hs)} → ${nice(x.t.he)}${nx ? `<br><span class="muted">Prossima lavorazione ${nice(nx[0])}: ${esc(nx[1])}</span>` : ''}</li>`; }).join('') + '</ul>' : '<p class="muted">Nessuna coltura pianificata.</p>'}
  <div class="row"><button type="button" class="pri" id="bedAdd">Pianifica una coltura qui</button><button type="button" id="bedLog">Registra un dato</button>${S.features.some(f => f.kind === 'bed' && +f.props?.bed === b) ? '<button type="button" id="bedMap">Mostra sulla mappa</button>' : ''}</div>`;
  $('#bedAdd').onclick = () => editBed(b, $('#campoData').value || today());
  $('#bedLog').onclick = () => { $('#lBed').value = b; $('#lBed').dispatchEvent(new Event('input')); location.hash = 'registro'; };
  if ($('#bedMap')) $('#bedMap').onclick = () => { nav.focusBed = b; location.hash = 'mappa'; };
}

// Apre il Campo con la scheda dell'aiuola b (usata dalla Mappa)
export function openBed(b) {
  selBed = b;
  location.hash = 'campo';
  renderCampo();
  setTimeout(() => $('#bedInfo').scrollIntoView({ behavior: 'smooth', block: 'nearest' }), 50);
}

export function initCampo() {
  $('#campoData').value = today();
  $('#campoData').addEventListener('input', renderCampo);
  // Tocco su un'aiuola: mostra la sua scheda
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-bed]');
    // dal Campo: apro direttamente la pagina Colture per quell'aiuola, nel giorno mostrato
    if (b && b.closest('#campo')) editBed(+b.dataset.bed, $('#campoData').value || today());
  });
}
