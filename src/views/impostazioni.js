// Schermata "Impostazioni": account, dimensioni del campo e backup (copia / ripristina).
import { S, addSite, backup, canEdit, importData, myRole, pendingCount, removeSite, saveSite, setCfg, setSite, siteName } from '../store.js';
import { slopeFactor } from '../logic/dtm.js';
import { $, esc, num, status } from '../util.js';
import { bedArea } from '../logic/rotazione.js';
import { enabled, getUser, invite, leaveSite, members, needsUpload, removeMember, sendLink, signOut, syncNow, uploadLocal, verifyCode } from '../sync.js';

export function fillCfg() {
  $('#cBeds').value = S.cfg.beds; $('#cLen').value = S.cfg.len; $('#cWid').value = S.cfg.wid; $('#cY0').value = S.cfg.y0;
  $('#cSlope').value = S.cfg.slope ?? '';
  $('#cSite').textContent = siteName(S.site);
  const k = slopeFactor(S.cfg.slope);
  $('#cInfo').textContent = !S.cfg.beds ? 'Questo terreno non ha un orto ad aiuole: usa la Mappa per campi, frutteti, boschi e prati.' :
    `${S.cfg.beds} aiuole da ${num(bedArea(), 2)} m² = ${num(S.cfg.beds * bedArea())} m² coltivati (misure in pianta${S.cfg.slope ? `; sul terreno, con pendenza ${num(S.cfg.slope, 1)}%, ${num(S.cfg.beds * bedArea() * k)} m² e aiuole lunghe ${num(S.cfg.len * k, 2)} m se corrono lungo la pendenza` : ''}). Con corridoi da 45 cm occupano circa ${num(S.cfg.beds * S.cfg.len * (S.cfg.wid + 0.45))} m² di terreno. Le aiuole sono divise in 5 blocchi intercalati (A, B, C, D, E, A…), così due aiuole vicine non hanno mai la stessa famiglia.`;
  renderSites();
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

export function initImpostazioni() {
  $('#cForm').addEventListener('submit', e => {
    e.preventDefault();
    const sl = $('#cSlope').value === '' ? null : Math.max(0, +$('#cSlope').value);
    const ok = setCfg({ beds: Math.max(0, +$('#cBeds').value | 0), len: +$('#cLen').value, wid: +$('#cWid').value, y0: +$('#cY0').value | 0, slope: sl });
    status(ok ? 'Impostazioni salvate' : 'Attenzione: salvataggio sul dispositivo non riuscito');
  });

  /* ---------- Terreni ---------- */
  $('#siteSel').addEventListener('change', e => {
    if (e.target.value === '+') {
      e.target.value = S.site;
      location.hash = 'impostazioni';
      $('#sitesCard').scrollIntoView({ behavior: 'smooth' });
      $('#snName').focus();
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
      $('#bMsg').textContent = d.v === 2 ? `Backup ripristinato: ${S.sites.length} terreni.` : `Backup ripristinato nel terreno "${siteName(S.site)}": ${S.plants.length} colture e ${S.logs.length} registrazioni.`;
    } catch (e) {
      $('#bMsg').textContent = e.message === 'salvataggio' ? 'Dati caricati ma non salvati sul dispositivo (memoria piena?).' : 'Il testo incollato non è un backup valido.';
    }
  });
}
