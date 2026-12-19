// Schermata "Impostazioni": account, dimensioni del campo e backup (copia / ripristina).
import { S, addSite, backup, importData, pendingCount, removeSite, saveSite, setCfg, setSite, siteName } from '../store.js';
import { slopeFactor } from '../logic/dtm.js';
import { $, esc, num, status } from '../util.js';
import { bedArea } from '../logic/rotazione.js';
import { enabled, getUser, needsUpload, sendLink, signOut, syncNow, uploadLocal, verifyCode } from '../sync.js';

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
function renderSites() {
  $('#siteSel').innerHTML = S.sites.map(x => `<option value="${esc(x.id)}"${x.id === S.site ? ' selected' : ''}>${esc(x.name || 'Senza nome')}</option>`).join('')
    + '<option value="+">＋ Nuovo terreno…</option>';
  $('#sitesList').innerHTML = S.sites.map(x => `<div class="siterow" data-site="${esc(x.id)}">
    <input value="${esc(x.name)}" aria-label="Nome del terreno" maxlength="60">
    <button type="button" data-act="ren">Rinomina</button>
    ${x.id === S.site ? '<span class="muted">(scelto)</span>' : '<button type="button" data-act="go">Apri</button>'}
    ${S.sites.length > 1 ? '<button type="button" data-act="del">Elimina</button>' : ''}</div>`).join('');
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
  $('#sitesList').addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    const row = b.closest('[data-site]'), id = row.dataset.site, site = S.sites.find(x => x.id === id);
    if (b.dataset.act === 'go') setSite(id);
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
