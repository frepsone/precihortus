// Punto di partenza dell'app: carica gli stili, collega le schermate e gestisce la navigazione.
import './style.css';
import { onRender } from './store.js';
import { $, status } from './util.js';
import { initCampo, renderCampo } from './views/campo.js';
import { renderRot } from './views/rotazione.js';
import { initColture, opts, preview, renderPlants, renderScheda } from './views/colture.js';
import { renderCal } from './views/calendario.js';
import { initRegistro, renderLog } from './views/registro.js';
import { fillCfg, initImpostazioni, renderAccount } from './views/impostazioni.js';
import { initSync, linkError, onSyncState, syncText } from './sync.js';

// Sul telefono le tabelle diventano schede: ogni cella riceve l'etichetta della sua colonna.
new MutationObserver(() => {
  for (const c of document.querySelectorAll('.stack td:not([data-l])')) {
    let i = 0, p = c;
    while ((p = p.previousElementSibling)) i += p.colSpan;
    c.dataset.l = c.closest('table').rows[0].cells[i]?.textContent || '';
  }
}).observe(document, { childList: true, subtree: true });

// Navigazione tra le schede con l'indirizzo (#campo, #colture, …)
const VIEWS = ['campo', 'mappa', 'rotazione', 'colture', 'calendario', 'registro', 'impostazioni'];
// La mappa (Leaflet) è pesante: la carico solo la prima volta che serve.
let mapMod = null, current = null;
function route() {
  const v = VIEWS.includes(location.hash.slice(1)) ? location.hash.slice(1) : 'campo';
  if (current === 'mappa' && v !== 'mappa') mapMod?.leaveMappa();
  current = v;
  VIEWS.forEach(x => $('#' + x).classList.toggle('on', x === v));
  document.querySelectorAll('#nav a').forEach(a => a.toggleAttribute('aria-current', a.getAttribute('href') === '#' + v));
  if (v === 'mappa') {
    if (mapMod) mapMod.showMappa();
    else import('./views/mappa.js').then(m => { mapMod = m; if (current === 'mappa') m.showMappa(); })
      .catch(() => { $('#mapFigs').innerHTML = '<p class="warn">Non riesco a caricare la mappa: controlla la connessione e ricarica la pagina.</p>'; });
  }
}
addEventListener('hashchange', route);

function renderAll() { renderScheda(); opts(); renderCampo(); renderRot(); renderPlants(); renderCal(); renderLog(); fillCfg(); preview(); renderAccount(); mapMod?.renderMappa(); }
onRender(renderAll);

initCampo();
initColture();
initRegistro();
initImpostazioni();
// Se il link di accesso nell'email era scaduto, lo dico e apro Impostazioni
const err = linkError();
if (err) { location.hash = 'impostazioni'; $('#accMsg').textContent = err; }

route();
renderAll();
onSyncState(() => { status(syncText()); renderAccount(); });
initSync();
