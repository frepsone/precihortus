// Schermata "Impostazioni": account, dimensioni del campo e backup (copia / ripristina).
import { AQUATILIA, S, addSite, backup, canEdit, importData, myRole, pendingCount, removeSite, saveSite, setCfg, setSite, siteName } from '../store.js';
import { slopeFactor } from '../logic/dtm.js';
import { $, esc, num, status } from '../util.js';
import { enabled, getUser, invite, leaveSite, members, needsUpload, removeMember, sendLink, signOut, syncNow, uploadLocal, verifyCode } from '../sync.js';

// Righe "quante aiuole × lunghezza" del modulo
const typeRow = ([n, l] = ['', '']) => `<div class="trow"><input type="number" min="5" max="300" step="5" inputmode="numeric" value="${n}" aria-label="Quante aiuole" placeholder="quante" required><span>aiuole da</span><input type="number" min="0.5" step="0.1" inputmode="decimal" value="${l}" aria-label="Lunghezza in metri" placeholder="m" required><span>m</span><button type="button" data-tdel aria-label="Togli questa riga">✕</button></div>`;
const readTypes = () => [...document.querySelectorAll('#cTypes .trow')].map(r => [...r.querySelectorAll('input')].map(i => +i.value)).filter(t => t[0] > 0 && t[1] > 0);
let dirty = false, shown = null; // modulo cambiato e non ancora salvato: non lo riscrivo sotto le dita
function fillForm(c) {
  $('#cTypes').innerHTML = c.types.map(typeRow).join('');
  $('#cWid').value = c.wid; $('#cCor').value = c.cor; $('#cMax').value = c.maxM2 || ''; $('#cY0').value = c.y0;
}
// Riepilogo delle misure: anche mentre scrivi, prima di salvare
function showInfo(c, draft) {
  const n = c.types.reduce((a, t) => a + t[0], 0), m = c.types.reduce((a, t) => a + t[0] * t[1], 0), k = slopeFactor(S.cfg.slope);
  const cult = m * c.wid, gross = m * (c.wid + c.cor), over = c.maxM2 && gross > c.maxM2 + 0.01, odd = c.types.some(t => t[0] % 5);
  $('#cInfo').innerHTML = (draft ? `<span class="warn">${draft}</span><br>` : '') + (!n ? 'Questo terreno non ha un orto ad aiuole: usa la Mappa per campi, frutteti, boschi e prati.' :
    `<b>${n} aiuole</b> (${typesTxt(c.types)}) larghe ${num(c.wid, 2)} m: <b>${num(cult)} m² coltivati</b>, <b>${num(gross)} m² con i corridoi</b> da ${num(c.cor * 100)} cm, capezzagne escluse.`
    + (c.maxM2 ? (over ? ` <span class="warn">Superi di ${num(gross - c.maxM2)} m² il massimo di ${num(c.maxM2)} m²: togli aiuole o stringi i corridoi.</span>` : ` Dentro il massimo di ${num(c.maxM2)} m²: ne restano ${num(c.maxM2 - gross)}.`) : '')
    + (odd ? ' <span class="warn">Le aiuole di ogni riga devono essere un multiplo di 5, altrimenti un settore ha lunghezze diverse.</span>' : '')
    + (S.cfg.slope ? ` Misure in pianta; sul terreno, con pendenza ${num(S.cfg.slope, 1)}%, i m² coltivati sono ${num(cult * k)}.` : '')
    + ' Le aiuole sono divise in 5 blocchi intercalati (A, B, C, D, E, A…), così due aiuole vicine non hanno mai la stessa famiglia.');
}
const readForm = () => ({ types: readTypes(), wid: +$('#cWid').value, cor: +$('#cCor').value, maxM2: +$('#cMax').value || null });
export function fillCfg() {
  if (shown !== S.site) { dirty = false; shown = S.site; }
  if (dirty) { renderSites(); return; }
  fillForm(S.cfg);
  $('#cSlope').value = S.cfg.slope ?? '';
  $('#cSite').textContent = siteName(S.site);
  showInfo(S.cfg);
  renderSites();
}

const typesTxt = t => t.map(x => `${x[0]} da ${num(x[1], 1)} m`).join(', ');
// Modello di Aquatilia: nuovo terreno, oppure le misure in un terreno che hai già chiamato così
function renderTpl() {
  const a = AQUATILIA, all = S.sites.filter(x => /aquatilia/i.test(x.name));
  // proposto finché un terreno Aquatilia non ha le misure con il limite di superficie
  const todo = all.filter(x => !x.props?.maxM2 && canEdit(x.id)), done = all.length && !todo.length;
  $('#siteTpl').innerHTML = done ? '' : `<div style="margin-top:14px"><b>Modello pronto: ${a.name}</b>
    <p class="muted" style="margin:4px 0 8px">${typesTxt(a.types)}; larghezza ${num(a.wid, 2)} m, corridoio ${num(a.cor, 2)} m, massimo ${num(a.maxM2)} m² con i corridoi, rotazione dal ${a.y0}. Le puoi correggere dopo.</p>
    <div class="row">${todo.map(x => `<button type="button" class="pri" data-tpl="${esc(x.id)}">Metti queste misure in "${esc(x.name)}"</button>`).join('')}${all.length ? '' : '<button type="button" class="pri" data-tpl="+">Crea come nuovo terreno</button>'}</div></div>`;
}

// Menu in alto ed elenco dei terreni in Impostazioni
export const ROLES = { owner: 'proprietario', admin: 'amministratore', editor: 'collaboratore', viewer: 'lettore' };
const ROLE_HELP = { admin: 'modifica tutto e invita altre persone', editor: 'modifica piano, registro e mappa', viewer: 'vede tutto, non modifica' };
let shareOpen = null; // terreno con il riquadro "Condividi" aperto

function renderSites() {
  $('#siteSel').innerHTML = S.sites.map(x => `<option value="${esc(x.id)}"${x.id === S.site ? ' selected' : ''}>${esc(x.name || 'Senza nome')}${x.owner ? ' 👥' : ''}</option>`).join('')
    + '<option value="+">＋ Nuovo terreno…</option>';
  if (document.activeElement?.closest?.('.share')) return; // non cancello quello che stai scrivendo
  $('#sitesList').innerHTML = S.sites.map(x => {
    const role = myRole(x.id), mng = role === 'owner' || role === 'admin';
    return `<div class="siterow" data-site="${esc(x.id)}">
    <input value="${esc(x.name)}" aria-label="Nome del terreno" maxlength="60"${canEdit(x.id) ? '' : ' readonly'}>
    ${canEdit(x.id) ? '<button type="button" data-act="ren">Rinomina</button>' : ''}
    ${x.id === S.site ? '<span class="muted">(scelto)</span>' : '<button type="button" data-act="go">Apri</button>'}
    ${mng && enabled ? `<button type="button" data-act="share">${shareOpen === x.id ? 'Chiudi' : 'Condividi'}</button>` : ''}
    ${x.owner ? '<button type="button" data-act="leave">Esci</button>' : S.sites.filter(y => !y.owner).length > 1 ? '<button type="button" data-act="del">Elimina</button>' : ''}
    ${x.owner ? `<span class="muted" style="flex-basis:100%">Condiviso con te · sei <b>${ROLES[role]}</b> (${ROLE_HELP[role]})</span>` : ''}
    ${shareOpen === x.id ? `<div class="share" style="flex-basis:100%"></div>` : ''}</div>`;
  }).join('');
  renderTpl();
  if (shareOpen) loadShare(shareOpen);
}

// Riquadro "Condividi": chi partecipa al terreno e invito di un collega
async function loadShare(id) {
  const box = $(`#sitesList [data-site="${CSS.escape(id)}"] .share`); if (!box) return;
  if (!getUser()) { box.innerHTML = '<p class="muted">Per condividere un terreno devi prima accedere (riquadro Account qui sotto).</p>'; return; }
  box.innerHTML = '<p class="muted">Carico chi partecipa…</p>';
  let list;
  try { list = await members(id); } catch (e) { box.innerHTML = `<p class="warn">Non riesco a leggere chi partecipa: ${esc(e.message)}</p>`; return; }
  const opt = r => Object.entries(ROLE_HELP).map(([k, h]) => `<option value="${k}"${k === r ? ' selected' : ''}>${ROLES[k]} – ${h}</option>`).join('');
  box.innerHTML = `<p style="margin:8px 0 4px"><b>Persone che vedono questo terreno</b></p>
    <p class="muted" style="margin:0 0 6px">${myRole(id) === 'owner' ? 'Tu sei il proprietario: puoi fare tutto, anche eliminarlo.' : 'Il proprietario può fare tutto.'}</p>
    ${list.length ? list.map(m => `<div class="row" data-mail="${esc(m.email)}" style="align-items:flex-end;margin:4px 0"><div style="flex:2 1 180px"><label>${esc(m.email)}</label><select data-act="role">${opt(m.role)}</select></div><div style="flex:0 0 auto"><button type="button" data-act="rm">Togli</button></div></div>`).join('') : '<p class="muted">Ancora nessuno.</p>'}
    <form class="row shareNew" style="margin-top:8px;align-items:flex-end">
      <div style="flex:2 1 180px"><label>Email del collega</label><input type="email" name="email" required placeholder="nome@esempio.it" autocomplete="off"></div>
      <div style="flex:2 1 180px"><label>Ruolo</label><select name="role">${opt('editor')}</select></div>
      <div style="flex:0 0 auto"><button class="pri" type="submit">Invita</button></div>
    </form>
    <p class="muted" style="font-size:13px">Il collega apre l'app, accede con questa email (link o codice come te) e trova il terreno nel menu in alto con 👥. Non riceve nessuna email da qui: avvisalo tu.</p>`;
}

// Riquadro "Account": modulo di accesso oppure utente collegato
export function renderAccount() {
  const u = getUser();
  $('#accOut').hidden = !enabled || !!u;
  $('#accCode').hidden = !enabled || !!u || !$('#accEmail').value;
  $('#accIn').hidden = !enabled || !u;
  $('#accOff').hidden = enabled;
  if (u) $('#accWho').innerHTML = `Collegato come <b>${esc(u.email)}</b>. I dati si sincronizzano tra tutti i dispositivi dove accedi.`;
  $('#bLocal').hidden = !needsUpload();
}

/* ---------- Riquadri richiudibili ---------- */
// Quali sono chiusi lo ricorda il dispositivo
const FOLD = 'precihortus-riquadri';
const folds = () => [...document.querySelectorAll('#impostazioni .fold')];
function foldLabel() { $('#foldAll').textContent = folds().some(d => d.open) ? 'Chiudi tutte' : 'Apri tutte'; }
// Apre un riquadro (se era chiuso) e lo porta sullo schermo
export function openFold(id) {
  $(id).open = true;
  requestAnimationFrame(() => $(id).scrollIntoView({ behavior: 'smooth' }));
}
function initFolds() {
  let shut = [];
  try { shut = JSON.parse(localStorage.getItem(FOLD)) || []; } catch (e) { /* tutti aperti */ }
  folds().forEach(d => {
    d.open = !shut.includes(d.id);
    d.addEventListener('toggle', () => {
      foldLabel();
      try { localStorage.setItem(FOLD, JSON.stringify(folds().filter(x => !x.open).map(x => x.id))); } catch (e) { /* pazienza */ }
    });
  });
  $('#foldAll').addEventListener('click', () => { const o = !folds().some(d => d.open); folds().forEach(d => { d.open = o; }); });
  foldLabel();
  // "Accedi" nell'avviso in alto porta al riquadro Account
  $('#syncBar').addEventListener('click', e => { if (e.target.closest('a[href="#impostazioni"]')) setTimeout(() => openFold('#accCard'), 0); });
}

export function initImpostazioni() {
  initFolds();
  $('#cForm').addEventListener('submit', e => {
    e.preventDefault();
    const sl = $('#cSlope').value === '' ? null : Math.max(0, +$('#cSlope').value);
    const types = readTypes(), tot = types.reduce((s, t) => s + t[0], 0);
    if (tot > 300) { status(`Le aiuole sono ${tot}: al massimo 300 per terreno`); return; }
    dirty = false;
    const ok = setCfg({ types, maxM2: +$('#cMax').value || null, wid: +$('#cWid').value, cor: +$('#cCor').value, y0: +$('#cY0').value | 0, slope: sl });
    status(ok ? 'Impostazioni salvate' : 'Attenzione: salvataggio sul dispositivo non riuscito');
  });

  const draft = () => { dirty = true; showInfo(readForm(), 'Modifiche non ancora salvate: premi Salva.'); };
  $('#cForm').addEventListener('input', draft);
  $('#cAddT').addEventListener('click', () => { dirty = true; $('#cTypes').insertAdjacentHTML('beforeend', typeRow()); $('#cTypes').lastElementChild.querySelector('input').focus(); });
  $('#cTypes').addEventListener('click', e => { if (e.target.closest('[data-tdel]')) { e.target.closest('.trow').remove(); draft(); } });
  $('#siteTpl').addEventListener('click', e => {
    const id = e.target.dataset.tpl; if (!id) return;
    const { name, ...conf } = AQUATILIA;
    if (id === '+') { addSite(name, conf, 'aq'); status(`Terreno creato: ${name}. Ora è quello scelto.`); }
    else { // solo proposte nel modulo: le salvi tu
      setSite(id); fillForm(conf); dirty = true;
      showInfo(conf, 'Misure del modello scritte qui sopra ma non ancora salvate: controllale e premi Salva.');
    }
    openFold('#cfgCard');
  });

  /* ---------- Terreni ---------- */
  $('#siteSel').addEventListener('change', e => {
    if (e.target.value === '+') {
      e.target.value = S.site;
      location.hash = 'impostazioni';
      setTimeout(() => { openFold('#sitesCard'); $('#snName').focus({ preventScroll: true }); }, 0);
      return;
    }
    setSite(e.target.value);
    status('Terreno: ' + siteName(S.site));
  });
  $('#siteNew').addEventListener('submit', e => {
    e.preventDefault();
    const name = $('#snName').value.trim();
    addSite(name, { beds: Math.max(0, +$('#snBeds').value | 0) });
    $('#snName').value = '';
    status('Terreno aggiunto: ' + name + '. Ora è quello scelto: disegnalo sulla Mappa.');
  });
  // Condivisione: invito, cambio ruolo, tolgo
  $('#sitesList').addEventListener('submit', async e => {
    if (!e.target.classList.contains('shareNew')) return;
    e.preventDefault();
    const id = e.target.closest('[data-site]').dataset.site, f = e.target.elements;
    const mail = f.email.value.trim().toLowerCase();
    if (mail === (getUser()?.email || '').toLowerCase()) { status('Questa è la tua email'); return; }
    try { await invite(id, mail, f.role.value); status(`${mail} ora partecipa a "${siteName(id)}"`); document.activeElement.blur(); loadShare(id); }
    catch (err) { status('Invito non riuscito: ' + err.message); }
  });
  $('#sitesList').addEventListener('change', async e => {
    if (e.target.dataset.act !== 'role') return;
    const id = e.target.closest('[data-site]').dataset.site, mail = e.target.closest('[data-mail]').dataset.mail;
    try { await invite(id, mail, e.target.value); status(`Ruolo di ${mail}: ${ROLES[e.target.value]}`); }
    catch (err) { status('Non riuscito: ' + err.message); loadShare(id); }
  });
  $('#sitesList').addEventListener('click', async e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.act === 'rm') {
      const id = b.closest('[data-site]').dataset.site, mail = b.closest('[data-mail]').dataset.mail;
      if (!confirm(`Togliere ${mail} dal terreno "${siteName(id)}"?`)) return;
      try { await removeMember(id, mail); status(mail + ' non vede più il terreno'); loadShare(id); }
      catch (err) { status('Non riuscito: ' + err.message); }
      return;
    }
    const row = b.closest('[data-site]'), id = row.dataset.site, site = S.sites.find(x => x.id === id);
    if (b.dataset.act === 'go') setSite(id);
    if (b.dataset.act === 'share') { shareOpen = shareOpen === id ? null : id; renderSites(); }
    if (b.dataset.act === 'leave') {
      if (!confirm(`Uscire dal terreno "${site.name}"? Non lo vedrai più finché il proprietario non ti invita di nuovo.`)) return;
      try { await leaveSite(id); removeSite(id); status('Sei uscito dal terreno'); }
      catch (err) { status('Non riuscito: ' + err.message); }
    }
    if (b.dataset.act === 'ren') { saveSite({ ...site, name: row.querySelector('input').value.trim() }); status('Nome salvato'); }
    if (b.dataset.act === 'del') {
      if (!confirm(`Eliminare il terreno "${site.name}" con la sua mappa, il suo piano e il suo registro? Non si può annullare (fai prima un backup).`)) return;
      removeSite(id);
    }
  });

  /* ---------- Account ---------- */
  $('#accOut').addEventListener('submit', async e => {
    e.preventDefault();
    const email = $('#accEmail').value.trim();
    const btn = $('#accSend');
    btn.disabled = true;
    $('#accMsg').textContent = 'Invio in corso…';
    try {
      await sendLink(email);
      $('#accMsg').textContent = `Ti ho mandato un'email a ${email}. Aprila su questo dispositivo e tocca il link per entrare, oppure scrivi qui sotto il codice. Se non arriva entro qualche minuto, guarda nello spam.`;
      $('#accCode').hidden = false;
    } catch (err) {
      $('#accMsg').textContent = /rate|security purposes|too many/i.test(err.message)
        ? 'Hai chiesto troppe email in poco tempo: aspetta un po\' e riprova (il servizio gratuito ne manda poche all\'ora).'
        : 'Invio non riuscito: ' + err.message;
    }
    btn.disabled = false;
  });
  $('#accCode').addEventListener('submit', async e => {
    e.preventDefault();
    $('#accMsg').textContent = 'Controllo il codice…';
    try {
      await verifyCode($('#accEmail').value.trim(), $('#accTok').value.trim());
      $('#accTok').value = '';
      $('#accMsg').textContent = 'Accesso riuscito.';
    } catch (err) {
      $('#accMsg').textContent = /expired|invalid/i.test(err.message) ? 'Codice sbagliato o scaduto: controlla l\'email più recente o chiedine uno nuovo.' : 'Accesso non riuscito: ' + err.message;
    }
  });
  $('#accSync').addEventListener('click', () => syncNow());
  $('#accOutBtn').addEventListener('click', async () => {
    const n = pendingCount();
    const msg = n
      ? `Ci sono ${n} modifiche non ancora sincronizzate: uscendo le perdi. Uscire lo stesso?`
      : 'Uscendo, i dati vengono tolti da questo dispositivo (restano salvati online). Uscire?';
    if (!confirm(msg)) return;
    await signOut();
    $('#accMsg').textContent = 'Sei uscito dall\'account.';
  });
  $('#bLocal').addEventListener('click', () => {
    uploadLocal();
    $('#bLocal').hidden = true;
    $('#bMsg').textContent = 'Caricamento online dei dati di questo dispositivo avviato.';
  });

  /* ---------- Backup ---------- */
  $('#bCopy').addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(backup());
      $('#bMsg').textContent = 'Backup copiato negli appunti.';
    } catch (e) {
      $('#bIn').value = backup();
      $('#bMsg').textContent = 'Copia non permessa: il backup è nel riquadro qui sopra, selezionalo e copialo.';
    }
  });

  // Ripristino: accetta anche il backup copiato dalla vecchia app dentro Claude ({cfg, plants, logs})
  $('#bImp').addEventListener('click', () => {
    let d;
    try { d = JSON.parse($('#bIn').value); } catch (e) { $('#bMsg').textContent = 'Il testo incollato non è un backup valido.'; return; }
    const where = getUser() ? 'su questo dispositivo e online' : 'su questo dispositivo';
    if (!confirm(`Il backup sostituisce tutti i dati attuali ${where}. Continuare?`)) return;
    try {
      importData(d);
      $('#bIn').value = '';
      $('#bMsg').textContent = d.v === 2 || d.cfgs ? `Backup ripristinato: ora hai ${S.sites.length} terreni.` : `Backup ripristinato nel terreno "${siteName(S.site)}": ${S.plants.length} colture e ${S.logs.length} registrazioni.`;
    } catch (e) {
      $('#bMsg').textContent = e.message === 'salvataggio' ? 'Dati caricati ma non salvati sul dispositivo (memoria piena?).' : 'Il testo incollato non è un backup valido.';
    }
  });
}
