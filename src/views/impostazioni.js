// Schermata "Impostazioni": dimensioni del campo e backup (copia / ripristina).
import { S, backup, importData, save, renderAll } from '../store.js';
import { $, num, status } from '../util.js';
import { bedArea } from '../logic/rotazione.js';

export function fillCfg() {
  $('#cBeds').value = S.cfg.beds; $('#cLen').value = S.cfg.len; $('#cWid').value = S.cfg.wid; $('#cY0').value = S.cfg.y0;
  $('#cInfo').textContent = `${S.cfg.beds} aiuole da ${num(bedArea(), 2)} m² = ${num(S.cfg.beds * bedArea())} m² coltivati. Con corridoi da 45 cm occupano circa ${num(S.cfg.beds * S.cfg.len * (S.cfg.wid + 0.45))} m² di terreno. Le aiuole sono divise in 5 blocchi intercalati (A, B, C, D, E, A…), così due aiuole vicine non hanno mai la stessa famiglia.`;
}

export function initImpostazioni() {
  $('#cForm').addEventListener('submit', e => {
    e.preventDefault();
    S.cfg = { ...S.cfg, beds: Math.max(5, +$('#cBeds').value | 0), len: +$('#cLen').value, wid: +$('#cWid').value, y0: +$('#cY0').value | 0 };
    const ok = save(); renderAll();
    status(ok ? 'Impostazioni salvate' : 'Attenzione: salvataggio sul dispositivo non riuscito');
  });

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
    if (!confirm('Il backup sostituisce tutti i dati attuali su questo dispositivo. Continuare?')) return;
    try {
      importData(d);
      $('#bIn').value = '';
      $('#bMsg').textContent = `Backup ripristinato: ${S.plants.length} colture e ${S.logs.length} registrazioni.`;
    } catch (e) {
      $('#bMsg').textContent = e.message === 'salvataggio' ? 'Dati caricati ma non salvati sul dispositivo (memoria piena?).' : 'Il testo incollato non è un backup valido.';
    }
  });
}
