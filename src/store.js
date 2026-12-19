// Dove vivono i dati dell'app: configurazione del campo, colture pianificate, registro, mappa.
// I dati stanno sempre anche sul dispositivo, in IndexedDB (il "database" del browser):
// così l'app funziona senza rete. Ogni modifica finisce anche in una "coda" di cose da
// mandare a Supabase (vedi sync.js): se manca la rete o non hai fatto il login, la coda
// aspetta e viene inviata appena possibile.
import { createStore, get, set } from 'idb-keyval';

const idb = createStore('precihortus', 'dati');
const LK = 'orto-precisione-v1'; // vecchie chiavi del localStorage (versioni precedenti)
const QK = 'precihortus-coda';

export const DEF = { k: 'cfg', id: 'cfg', beds: 40, len: 25, wid: 0.75, y0: new Date().getFullYear(), slope: null };
export const FIRST = 's1'; // il primo terreno (dove finiscono i dati delle versioni precedenti)

// D contiene TUTTI i terreni; S mostra solo quello scelto (S.site).
// Le schermate leggono S come prima: S.cfg, S.plants, S.logs, S.features del terreno attuale.
// S non viene mai sostituito: si cambiano i suoi campi, così tutti i moduli vedono gli stessi dati.
const D = { sites: [], cfgs: {}, plants: [], logs: [], features: [] };
export const S = { site: FIRST, sites: D.sites, cfg: { ...DEF }, plants: [], logs: [], features: [] };
let queue = {};
let seq = Date.now();

const arr = x => (Array.isArray(x) ? x : []);
const inSite = x => ({ ...x, site: x.site || FIRST });

// Aggiorna S dopo ogni cambiamento di D
function refresh() {
  if (!D.sites.length) D.sites.push({ id: FIRST, name: 'Il mio orto', props: {} });
  if (!D.sites.some(x => x.id === S.site)) S.site = D.sites[0].id;
  S.sites = D.sites;
  S.cfg = { ...DEF, ...(D.cfgs[S.site] || {}), k: 'cfg', id: 'cfg' };
  S.plants = D.plants.filter(x => x.site === S.site);
  S.logs = D.logs.filter(x => x.site === S.site);
  S.features = D.features.filter(x => x.site === S.site);
}

function fill(saved) {
  saved = saved || {};
  if (saved.v === 2) {
    D.sites = arr(saved.sites);
    D.cfgs = saved.cfgs || {};
    S.site = saved.cur || FIRST;
  } else {
    // formato delle versioni precedenti (un solo terreno): diventa il terreno s1
    D.sites = [];
    D.cfgs = { [FIRST]: { ...DEF, ...(saved.cfg || {}) } };
  }
  D.plants = arr(saved.plants).map(inSite);
  D.logs = arr(saved.logs).map(inSite);
  D.features = arr(saved.features).map(inSite);
  refresh();
}
// Le voci in coda delle versioni precedenti non avevano il terreno
function fixQueue(q) {
  const out = {};
  for (const [key, e] of Object.entries(q || {})) {
    if (e.table === 'config' && key === 'config:cfg') { out['config:' + FIRST] = { ...e, id: FIRST, item: { ...e.item, site: FIRST } }; continue; }
    out[key] = e.item ? { ...e, item: inSite(e.item) } : e;
  }
  return out;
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
    queue = fixQueue(q);
  } catch (e) {
    // IndexedDB non disponibile (navigazione privata su browser vecchi): uso il localStorage
    useLocal = true;
    fill(readLocal(LK));
    queue = fixQueue(readLocal(QK));
  }
  // Riscrivo subito nel formato attuale (dati delle versioni precedenti → terreno s1)
  save(); saveQueue();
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

export function save() { write('dati', { v: 2, cur: S.site, ...D }); return true; }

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

/* ---------- Terreni ---------- */
export const siteName = id => (D.sites.find(x => x.id === id) || {}).name || '';
export function setSite(id) {
  if (!D.sites.some(x => x.id === id)) return;
  S.site = id; refresh(); save(); renderAll();
}
export function saveSite(site) {
  D.sites = D.sites.filter(x => x.id !== site.id).concat({ props: {}, ...site });
  enqueue('sites', site.id, 'up', D.sites.find(x => x.id === site.id));
  refresh(); return commit();
}
export function addSite(name, cfg) {
  const id = 's_' + Date.now().toString(36);
  D.sites.push({ id, name, props: {} });
  D.cfgs[id] = { ...DEF, ...cfg };
  enqueue('sites', id, 'up', D.sites.at(-1));
  enqueue('config', id, 'up', { ...D.cfgs[id], site: id });
  S.site = id; refresh();
  return commit() && id;
}
// Cancella un terreno con tutti i suoi dati (solo se non è l'unico)
export function removeSite(id) {
  if (D.sites.length < 2) return false;
  for (const [list, table] of [['plants', 'plantings'], ['logs', 'logs'], ['features', 'map_features']]) {
    D[list].filter(x => x.site === id).forEach(x => enqueue(table, x.id, 'del'));
    D[list] = D[list].filter(x => x.site !== id);
  }
  D.sites = D.sites.filter(x => x.id !== id);
  delete D.cfgs[id];
  enqueue('sites', id, 'del');
  enqueue('config', id, 'del');
  refresh(); return commit();
}

/* ---------- Modifiche ai dati (sempre nel terreno attuale) ---------- */
const here = x => ({ ...x, site: x.site || S.site });
function put(list, table, doc) {
  doc = here(doc);
  D[list] = D[list].filter(x => x.id !== doc.id).concat(doc);
  enqueue(table, doc.id, 'up', doc);
}
function drop(list, table, id) { D[list] = D[list].filter(x => x.id !== id); enqueue(table, id, 'del'); }
const done = () => { refresh(); return commit(); };

export function addPlant(doc) { put('plants', 'plantings', doc); return done(); }
export function addPlants(list) { list.forEach(doc => put('plants', 'plantings', doc)); return done(); }
export function removePlant(id) { drop('plants', 'plantings', id); return done(); }
export function addLog(doc) { put('logs', 'logs', doc); return done(); }
export function removeLog(id) { drop('logs', 'logs', id); return done(); }
export function saveFeature(f) { put('features', 'map_features', f); return done(); }
export function saveFeatures(list) { list.forEach(f => put('features', 'map_features', f)); return done(); }
export function removeFeature(id) { drop('features', 'map_features', id); return done(); }
export function removeFeatures(ids) { ids.forEach(id => drop('features', 'map_features', id)); return done(); }
export function setCfg(cfg) {
  D.cfgs[S.site] = { ...DEF, ...(D.cfgs[S.site] || {}), ...cfg, k: 'cfg', id: 'cfg' };
  enqueue('config', S.site, 'up', { ...D.cfgs[S.site], site: S.site });
  return done();
}

// Mette in coda tutti i dati presenti (per caricarli online la prima volta)
export function enqueueAll() {
  D.sites.forEach(x => enqueue('sites', x.id, 'up', x));
  for (const x of D.sites) enqueue('config', x.id, 'up', { ...DEF, ...(D.cfgs[x.id] || {}), site: x.id });
  D.plants.forEach(p => enqueue('plantings', p.id, 'up', p));
  D.logs.forEach(l => enqueue('logs', l.id, 'up', l));
  D.features.forEach(f => enqueue('map_features', f.id, 'up', f));
  changeFn();
}

// Sostituisce tutti i dati con quelli scaricati da Supabase.
// Le modifiche ancora in coda vengono riapplicate sopra, così non si perdono.
export function replaceFromServer(d) {
  D.sites = d.sites; D.cfgs = d.cfgs;
  D.plants = d.plants.map(inSite); D.logs = d.logs.map(inSite); D.features = d.features.map(inSite);
  for (const e of Object.values(queue)) {
    if (e.table === 'config') {
      if (e.op === 'up') D.cfgs[e.id] = { ...(D.cfgs[e.id] || {}), ...e.item }; else delete D.cfgs[e.id];
      continue;
    }
    const list = { sites: 'sites', plantings: 'plants', logs: 'logs', map_features: 'features' }[e.table];
    D[list] = D[list].filter(x => x.id !== e.id);
    if (e.op === 'up') D[list].push(e.item);
  }
  refresh();
  save();
  renderAll();
}

// Svuota i dati del dispositivo (all'uscita dall'account)
export function resetLocal() {
  D.sites = []; D.cfgs = {}; D.plants = []; D.logs = []; D.features = [];
  S.site = FIRST;
  clearPending();
  refresh();
  save();
  renderAll();
}
// Tutti i dati di tutti i terreni (per il controllo "c'è qualcosa da caricare online?")
export const hasAnyData = () => D.plants.length > 0 || D.logs.length > 0 || D.features.length > 0 || D.sites.length > 1;

/* ---------- Backup ---------- */
// Formato 2: tutti i terreni. Si leggono anche i backup della vecchia app ({cfg, plants, logs})
// e quelli delle Fasi 1-4 ({cfg, plants, logs, features}): finiscono nel terreno attuale.
export const backup = () => JSON.stringify({ v: 2, ...D });

export function importData(d) {
  if (!d || !Array.isArray(d.plants) || !Array.isArray(d.logs)) throw new Error('formato');
  const okP = p => p && p.id && p.k === 'p', okL = l => l && l.id && l.k === 'l', okF = f => f && f.id && f.kind && f.geom;
  if (d.v === 2) {
    // Backup completo: sostituisce tutto, anche online
    D.sites.forEach(x => { enqueue('sites', x.id, 'del'); enqueue('config', x.id, 'del'); });
    D.plants.forEach(p => enqueue('plantings', p.id, 'del'));
    D.logs.forEach(l => enqueue('logs', l.id, 'del'));
    D.features.forEach(f => enqueue('map_features', f.id, 'del'));
    D.sites = arr(d.sites).filter(x => x && x.id);
    D.cfgs = d.cfgs || {};
    D.plants = d.plants.filter(okP).map(inSite);
    D.logs = d.logs.filter(okL).map(inSite);
    D.features = arr(d.features).filter(okF).map(inSite);
  } else {
    // Backup di un solo terreno: sostituisce il terreno attuale
    const cur = S.site, mine = x => x.site === cur;
    D.plants.filter(mine).forEach(p => enqueue('plantings', p.id, 'del'));
    D.logs.filter(mine).forEach(l => enqueue('logs', l.id, 'del'));
    // La mappa viene sostituita solo se il backup la contiene (i backup della vecchia app non l'hanno)
    if (Array.isArray(d.features)) D.features.filter(mine).forEach(f => enqueue('map_features', f.id, 'del'));
    D.cfgs[cur] = { ...DEF, ...(d.cfg || {}), k: 'cfg', id: 'cfg' };
    const put2 = x => ({ ...x, site: cur });
    D.plants = D.plants.filter(x => !mine(x)).concat(d.plants.filter(okP).map(put2));
    D.logs = D.logs.filter(x => !mine(x)).concat(d.logs.filter(okL).map(put2));
    if (Array.isArray(d.features)) D.features = D.features.filter(x => !mine(x)).concat(d.features.filter(okF).map(put2));
  }
  refresh();
  enqueueAll();
  if (!commit()) throw new Error('salvataggio');
}
