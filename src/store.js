// Dove vivono i dati dell'app: configurazione del campo, colture pianificate, registro, mappa.
// I dati stanno sempre anche sul dispositivo, in IndexedDB (il "database" del browser):
// così l'app funziona senza rete. Ogni modifica finisce anche in una "coda" di cose da
// mandare a Supabase (vedi sync.js): se manca la rete o non hai fatto il login, la coda
// aspetta e viene inviata appena possibile.
import { createStore, get, set } from 'idb-keyval';

const idb = createStore('precihortus', 'dati');
const LK = 'orto-precisione-v1'; // vecchie chiavi del localStorage (versioni precedenti)
const QK = 'precihortus-coda';

export const DEF = { k: 'cfg', id: 'cfg', beds: 40, len: 25, wid: 0.75, y0: new Date().getFullYear() };

// S non viene mai sostituito: si cambiano i suoi campi, così tutti i moduli vedono gli stessi dati.
export const S = { cfg: { ...DEF }, plants: [], logs: [], features: [] };
let queue = {};
let seq = Date.now();

function fill(saved) {
  saved = saved || {};
  S.cfg = { ...DEF, ...(saved.cfg || {}) };
  S.plants = Array.isArray(saved.plants) ? saved.plants : [];
  S.logs = Array.isArray(saved.logs) ? saved.logs : [];
  S.features = Array.isArray(saved.features) ? saved.features : []; // elementi della mappa
}
const readLocal = key => { try { return JSON.parse(localStorage.getItem(key)); } catch (e) { return null; } };

// Da chiamare una volta all'avvio, prima di disegnare le schermate.
export async function loadStore() {
  try {
    let [data, q] = await Promise.all([get('dati', idb), get('coda', idb)]);
    if (!data) {
      // primo avvio con IndexedDB: sposto i dati dal localStorage
      data = readLocal(LK);
      q = readLocal(QK);
      if (data) {
        await Promise.all([set('dati', data, idb), set('coda', q || {}, idb)]);
        localStorage.removeItem(LK); localStorage.removeItem(QK);
      }
    }
    fill(data);
    queue = q || {};
  } catch (e) {
    // IndexedDB non disponibile (navigazione privata su browser vecchi): uso il localStorage
    useLocal = true;
    fill(readLocal(LK));
    queue = readLocal(QK) || {};
  }
  // Chiedo al browser di non cancellare i dati quando lo spazio scarseggia
  try { await navigator.storage?.persist?.(); } catch (e) { /* non importa */ }
}

let useLocal = false;
let errorFn = () => {};
export const onSaveError = fn => { errorFn = fn; };
// Le scritture vanno in fila, una dopo l'altra, così l'ultima vince sempre.
let chain = Promise.resolve();
function write(key, value) {
  const copy = JSON.parse(JSON.stringify(value)); // fotografia del momento
  chain = chain.then(() => useLocal
    ? localStorage.setItem(key === 'dati' ? LK : QK, JSON.stringify(copy))
    : set(key, copy, idb)
  ).catch(e => errorFn(e));
  return chain;
}
// Attende che tutte le scritture siano finite (usato nelle prove e prima di uscire)
export const flushWrites = () => chain;

export function save() { write('dati', S); return true; }

/* ---------- Coda delle modifiche da inviare ---------- */
// Una voce per elemento ("plantings:p_abc"): vale solo l'ultima modifica.
// seq serve a capire se la voce è cambiata mentre la stavamo inviando.
const saveQueue = () => write('coda', queue);

export const pendingCount = () => Object.keys(queue).length;
export const pendingEntries = () => Object.entries(queue).map(([key, e]) => ({ key, ...e }));
export function donePending(key, s) {
  if (queue[key] && queue[key].seq === s) { delete queue[key]; saveQueue(); }
}
export function clearPending() { queue = {}; saveQueue(); }

function enqueue(table, id, op, item) {
  queue[table + ':' + id] = { table, id, op, item: op === 'up' ? item : null, seq: ++seq };
  saveQueue();
}

/* ---------- Avvisi agli altri moduli ---------- */
// Ridisegno di tutte le schermate: lo registra main.js.
let renderFn = () => {};
export const onRender = fn => { renderFn = fn; };
export const renderAll = () => renderFn();
// Dopo ogni modifica: sync.js prova a inviare la coda.
let changeFn = () => {};
export const onChange = fn => { changeFn = fn; };

function commit() {
  const ok = save();
  renderAll();
  changeFn();
  return ok;
}

/* ---------- Modifiche ai dati ---------- */
export function addPlant(doc) { S.plants.push(doc); enqueue('plantings', doc.id, 'up', doc); return commit(); }
export function removePlant(id) { S.plants = S.plants.filter(x => x.id !== id); enqueue('plantings', id, 'del'); return commit(); }
export function addLog(doc) { S.logs.push(doc); enqueue('logs', doc.id, 'up', doc); return commit(); }
export function removeLog(id) { S.logs = S.logs.filter(x => x.id !== id); enqueue('logs', id, 'del'); return commit(); }
export function saveFeature(f) {
  S.features = S.features.filter(x => x.id !== f.id).concat(f);
  enqueue('map_features', f.id, 'up', f);
  return commit();
}
export function saveFeatures(list) {
  const ids = new Set(list.map(f => f.id));
  S.features = S.features.filter(x => !ids.has(x.id)).concat(list);
  list.forEach(f => enqueue('map_features', f.id, 'up', f));
  return commit();
}
export function removeFeature(id) { S.features = S.features.filter(x => x.id !== id); enqueue('map_features', id, 'del'); return commit(); }
export function setCfg(cfg) { S.cfg = { ...S.cfg, ...cfg }; enqueue('config', 'cfg', 'up', S.cfg); return commit(); }

// Mette in coda tutti i dati presenti (per caricarli online la prima volta)
export function enqueueAll() {
  enqueue('config', 'cfg', 'up', S.cfg);
  S.plants.forEach(p => enqueue('plantings', p.id, 'up', p));
  S.logs.forEach(l => enqueue('logs', l.id, 'up', l));
  S.features.forEach(f => enqueue('map_features', f.id, 'up', f));
  changeFn();
}

// Sostituisce tutti i dati con quelli scaricati da Supabase.
// Le modifiche ancora in coda vengono riapplicate sopra, così non si perdono.
export function replaceFromServer(d) {
  S.cfg = { ...DEF, ...(d.cfg || {}), k: 'cfg', id: 'cfg' };
  S.plants = d.plants;
  S.logs = d.logs;
  S.features = d.features;
  for (const e of Object.values(queue)) {
    if (e.table === 'config') { S.cfg = { ...S.cfg, ...e.item }; continue; }
    const list = { plantings: 'plants', logs: 'logs', map_features: 'features' }[e.table];
    S[list] = S[list].filter(x => x.id !== e.id);
    if (e.op === 'up') S[list].push(e.item);
  }
  save();
  renderAll();
}

// Svuota i dati del dispositivo (all'uscita dall'account)
export function resetLocal() {
  S.cfg = { ...DEF }; S.plants = []; S.logs = []; S.features = [];
  clearPending();
  save();
  renderAll();
}

/* ---------- Backup ---------- */
// Formato della versione legacy: {cfg, plants, logs}, più "features" (la mappa) se presente
export const backup = () => JSON.stringify({ cfg: S.cfg, plants: S.plants, logs: S.logs, features: S.features });

export function importData(d) {
  if (!d || !Array.isArray(d.plants) || !Array.isArray(d.logs)) throw new Error('formato');
  // Ciò che c'era prima va cancellato anche online…
  S.plants.forEach(p => enqueue('plantings', p.id, 'del'));
  S.logs.forEach(l => enqueue('logs', l.id, 'del'));
  // La mappa viene sostituita solo se il backup la contiene (i backup della vecchia app non l'hanno)
  if (Array.isArray(d.features)) S.features.forEach(f => enqueue('map_features', f.id, 'del'));
  // …e sostituito dal contenuto del backup.
  S.cfg = { ...DEF, ...(d.cfg || {}), k: 'cfg', id: 'cfg' };
  S.plants = d.plants.filter(p => p && p.id && p.k === 'p');
  S.logs = d.logs.filter(l => l && l.id && l.k === 'l');
  if (Array.isArray(d.features)) S.features = d.features.filter(f => f && f.id && f.kind && f.geom);
  enqueueAll();
  if (!commit()) throw new Error('salvataggio');
}
