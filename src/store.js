// Dove vivono i dati dell'app: configurazione del campo, colture pianificate, registro.
// I dati stanno sempre anche nel localStorage del browser, così l'app funziona senza rete.
// Ogni modifica finisce anche in una "coda" di cose da mandare a Supabase (vedi sync.js):
// se manca la rete o non hai fatto il login, la coda aspetta e viene inviata appena possibile.

const LK = 'orto-precisione-v1'; // stessa chiave della versione legacy
const QK = 'precihortus-coda';

export const DEF = { k: 'cfg', id: 'cfg', beds: 40, len: 25, wid: 0.75, y0: new Date().getFullYear() };

function read(key) {
  try { return JSON.parse(localStorage.getItem(key)); } catch (e) { return null; }
}
function write(key, value) {
  try { localStorage.setItem(key, JSON.stringify(value)); return true; } catch (e) { return false; }
}

const saved = read(LK) || {};
// S non viene mai sostituito: si cambiano i suoi campi, così tutti i moduli vedono gli stessi dati.
export const S = {
  cfg: { ...DEF, ...(saved.cfg || {}) },
  plants: Array.isArray(saved.plants) ? saved.plants : [],
  logs: Array.isArray(saved.logs) ? saved.logs : [],
};

export const save = () => write(LK, S);

/* ---------- Coda delle modifiche da inviare ---------- */
// Una voce per elemento ("plantings:p_abc"): vale solo l'ultima modifica.
// seq serve a capire se la voce è cambiata mentre la stavamo inviando.
let queue = read(QK) || {};
let seq = Date.now();
const saveQueue = () => write(QK, queue);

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
export function setCfg(cfg) { S.cfg = { ...S.cfg, ...cfg }; enqueue('config', 'cfg', 'up', S.cfg); return commit(); }

// Mette in coda tutti i dati presenti (per caricarli online la prima volta)
export function enqueueAll() {
  enqueue('config', 'cfg', 'up', S.cfg);
  S.plants.forEach(p => enqueue('plantings', p.id, 'up', p));
  S.logs.forEach(l => enqueue('logs', l.id, 'up', l));
  changeFn();
}

// Sostituisce tutti i dati con quelli scaricati da Supabase.
// Le modifiche ancora in coda vengono riapplicate sopra, così non si perdono.
export function replaceFromServer(d) {
  S.cfg = { ...DEF, ...(d.cfg || {}), k: 'cfg', id: 'cfg' };
  S.plants = d.plants;
  S.logs = d.logs;
  for (const e of Object.values(queue)) {
    if (e.table === 'config') { S.cfg = { ...S.cfg, ...e.item }; continue; }
    const list = e.table === 'plantings' ? 'plants' : 'logs';
    S[list] = S[list].filter(x => x.id !== e.id);
    if (e.op === 'up') S[list].push(e.item);
  }
  save();
  renderAll();
}

// Svuota i dati del dispositivo (all'uscita dall'account)
export function resetLocal() {
  S.cfg = { ...DEF }; S.plants = []; S.logs = [];
  clearPending();
  save();
  renderAll();
}

/* ---------- Backup ---------- */
// Formato della versione legacy: {cfg, plants, logs}
export const backup = () => JSON.stringify({ cfg: S.cfg, plants: S.plants, logs: S.logs });

export function importData(d) {
  if (!d || !Array.isArray(d.plants) || !Array.isArray(d.logs)) throw new Error('formato');
  // Ciò che c'era prima va cancellato anche online…
  S.plants.forEach(p => enqueue('plantings', p.id, 'del'));
  S.logs.forEach(l => enqueue('logs', l.id, 'del'));
  // …e sostituito dal contenuto del backup.
  S.cfg = { ...DEF, ...(d.cfg || {}), k: 'cfg', id: 'cfg' };
  S.plants = d.plants.filter(p => p && p.id && p.k === 'p');
  S.logs = d.logs.filter(l => l && l.id && l.k === 'l');
  enqueueAll();
  if (!commit()) throw new Error('salvataggio');
}
