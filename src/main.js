// Punto di partenza dell'app: carica gli stili, collega le schermate e gestisce la navigazione.
// Caratteri tipografici salvati dentro l'app (niente Google Fonts: funzionano anche offline)
import '@fontsource/barlow/latin-400.css';
import '@fontsource/barlow/latin-500.css';
import '@fontsource/barlow/latin-600.css';
import '@fontsource/barlow-condensed/latin-600.css';
import '@fontsource/barlow-condensed/latin-700.css';
import './style.css';
import { initPwa } from './pwa.js';
import { loadStore, onReadOnly, onRender, onSaveError } from './store.js';
import { $, status } from './util.js';
import { initCampo, renderCampo } from './views/campo.js';
import { renderRot } from './views/rotazione.js';
import { initColture, opts, preview, renderPlants, renderScheda } from './views/colture.js';
import { renderCal } from './views/calendario.js';
import { initLavoro } from './views/lavoro.js';
import { initProduzione, renderProduzione } from './views/produzione.js';
import { initRese, renderRese } from './views/rese.js';
import { initConcimazione, renderConcimazione } from './views/concimazione.js';
import { initCatalogo, renderCatalogo } from './views/catalogo.js';
import { initBozza, renderBozza } from './views/bozza.js';
import { initEconomia, renderEconomia } from './views/economia.js';
import { initMeteo, renderMeteo } from './views/meteo.js';
import { applyCatalog } from './logic/catalogoUtente.js';
import { fillCrops } from './views/colture.js';
import { fillCropSel } from './views/produzione.js';
import { initRegistro, renderLog } from './views/registro.js';
import { fillCfg, initImpostazioni, renderAccount } from './views/impostazioni.js';
import { initSync, linkError, onSyncState, syncBar, syncText } from './sync.js';

// Sul telefono le tabelle diventano schede: ogni cella riceve l'etichetta della sua colonna.
new MutationObserver(() => {
  for (const c of document.querySelectorAll('.stack td:not([data-l])')) {
    let i = 0, p = c;
    while ((p = p.previousElementSibling)) i += p.colSpan;
    c.dataset.l = c.closest('table').rows[0].cells[i]?.textContent || '';
  }
}).observe(document, { childList: true, subtree: true });

// Navigazione tra le schede con l'indirizzo (#campo, #colture, …)
const VIEWS = ['campo', 'mappa', 'colture', 'calendario', 'registro', 'produzione', 'concimazione', 'economia', 'impostazioni'];
// La mappa (Leaflet) è pesante: la carico solo la prima volta che serve.
let mapMod = null, current = null;
function route() {
  const v = VIEWS.includes(location.hash.slice(1)) ? location.hash.slice(1) : 'campo';
  if (current === 'mappa' && v !== 'mappa') mapMod?.leaveMappa();
  current = v;
  VIEWS.forEach(x => $('#' + x).classList.toggle('on', x === v));
  document.querySelectorAll('#nav a').forEach(a => a.toggleAttribute('aria-current', a.getAttribute('href') === '#' + v));
  if (v === 'economia') renderEconomia();
  if (v === 'calendario') renderCal();
  if (v === 'mappa') {
    if (mapMod) mapMod.showMappa();
    else import('./views/mappa.js').then(m => { mapMod = m; if (current === 'mappa') m.showMappa(); })
      .catch(() => { $('#mapFigs').innerHTML = '<p class="warn">Non riesco a caricare la mappa: controlla la connessione e ricarica la pagina.</p>'; });
  }
}
addEventListener('hashchange', route);

// Catalogo del terreno (specie e cultivar modificate da te): se è cambiato rifaccio gli elenchi delle specie
function renderAll() { if (applyCatalog()) { fillCrops(); fillCropSel(); } renderScheda(); opts(); renderCampo(); renderRot(); renderPlants(); renderBozza(); renderCal(); renderLog(); fillCfg(); preview(); renderAccount(); renderProduzione(); renderRese(); renderConcimazione(); renderEconomia(); renderCatalogo(); renderMeteo(); mapMod?.renderMappa(); }
onRender(() => { renderAll(); showBar(); });

// Prima carico i dati dal dispositivo, poi disegno tutto
await loadStore();
applyCatalog();
onReadOnly(() => status('Questo terreno è condiviso con te in sola lettura: non puoi modificarlo.'));
onSaveError(() => status('Attenzione: salvataggio sul dispositivo non riuscito (memoria piena?). Copia un backup da Impostazioni.'));

initCampo();
initColture();
initProduzione();
initRese();
initConcimazione();
initCatalogo();
initMeteo();
initBozza();
initEconomia();
initRegistro();
initLavoro();
initImpostazioni();
// Se il link di accesso nell'email era scaduto, lo dico e apro Impostazioni
const err = linkError();
if (err) { location.hash = 'impostazioni'; $('#accCard').open = true; $('#accMsg').textContent = err; }

// Striscia di avviso in alto (modifiche non sincronizzate, terreno in sola lettura)
function showBar() {
  const b = syncBar();
  $('#syncBar').hidden = !b;
  if (b) $('#syncBar').innerHTML = b;
}
route();
renderAll();
onSyncState(() => {
  status(syncText());
  renderAccount();
  showBar();
});
initSync();
initPwa();
