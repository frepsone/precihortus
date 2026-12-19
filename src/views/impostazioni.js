// Schermata "Impostazioni": account, dimensioni del campo e backup (copia / ripristina).
import { S, backup, importData, pendingCount, setCfg } from '../store.js';
import { $, esc, num, status } from '../util.js';
import { bedArea } from '../logic/rotazione.js';
import { enabled, getUser, needsUpload, sendLink, signOut, syncNow, uploadLocal, verifyCode } from '../sync.js';

export function fillCfg() {
  $('#cBeds').value = S.cfg.beds; $('#cLen').value = S.cfg.len; $('#cWid').value = S.cfg.wid; $('#cY0').value = S.cfg.y0;
  $('#cInfo').textContent = `${S.cfg.beds} aiuole da ${num(bedArea(), 2)} m² = ${num(S.cfg.beds * bedArea())} m² coltivati. Con corridoi da 45 cm occupano circa ${num(S.cfg.beds * S.cfg.len * (S.cfg.wid + 0.45))} m² di terreno. Le aiuole sono divise in 5 blocchi intercalati (A, B, C, D, E, A…), così due aiuole vicine non hanno mai la stessa famiglia.`;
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
    const ok = setCfg({ beds: Math.max(5, +$('#cBeds').value | 0), len: +$('#cLen').value, wid: +$('#cWid').value, y0: +$('#cY0').value | 0 });
    status(ok ? 'Impostazioni salvate' : 'Attenzione: salvataggio sul dispositivo non riuscito');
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
      $('#bMsg').textContent = `Backup ripristinato: ${S.plants.length} colture e ${S.logs.length} registrazioni.`;
    } catch (e) {
      $('#bMsg').textContent = e.message === 'salvataggio' ? 'Dati caricati ma non salvati sul dispositivo (memoria piena?).' : 'Il testo incollato non è un backup valido.';
    }
  });
}
