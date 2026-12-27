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
// Aiuole di più lunghezze: types = [[quante, lunghezza in m], …], numerate in quest'ordine; cor = corridoio in m.
// types e cor stanno nelle proprietà del terreno (sites.props); beds e len (= totale e prima lunghezza)
// restano nella configurazione. Se non tornano tra loro, la configurazione è stata cambiata da una
// versione vecchia dell'app: vale quella, con aiuole tutte uguali.
export const COR = 0.45;
export const cleanTypes = t => (Array.isArray(t) ? t : []).map(x => [Math.max(0, x?.[0] | 0), +x?.[1] || 0]).filter(x => x[0] > 0 && x[1] > 0);
export function normCfg(c, props = {}) {
  const n = { ...DEF, ...c }, t = cleanTypes(props.types);
  n.types = t.length && t.reduce((a, x) => a + x[0], 0) === n.beds && t[0][1] === n.len ? t : n.beds > 0 ? [[n.beds, n.len]] : [];
  n.cor = props.cor >= 0 ? +props.cor : COR;
  n.maxM2 = +props.maxM2 || null; // superficie massima del terreno, corridoi compresi (facoltativa)
  return n;
}
// Modello del pieno campo di Aquatilia: tre campi con scoline a distanza diversa (25, 17 e 20 m), aiuole da 75 cm
// a multipli di 5. Quante: la combinazione più grande che sta nei 5.000 m² (corridoi compresi, capezzagne escluse)
// con circa gli stessi metri di aiuola in ogni campo: 1.375 + 1.275 + 1.300 m × 1,25 m = 4.937,5 m².
export const AQUATILIA = { name: 'Aquatilia, pieno campo', wid: 0.75, cor: 0.5, types: [[55, 25], [75, 17], [65, 20]], y0: 2027, maxM2: 5000 };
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
  S.cfg = { ...normCfg(D.cfgs[S.site], D.sites.find(x => x.id === S.site)?.props), k: 'cfg', id: 'cfg' };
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

let hold = false; // nelle modifiche di centinaia di righe salvo la coda una volta sola, alla fine
// Ogni voce ricorda di chi è il terreno (o = proprietario, null = io; s = id del terreno online):
// serve per i terreni condivisi, che online restano nei dati del proprietario.
function enqueue(table, id, op, item, site) {
  const local = item?.site || site || (table === 'sites' || table === 'config' ? id : S.site);
  const r = siteRef(local);
  queue[table + ':' + id] = { table, id, op, item: op === 'up' ? item : null, site: local, o: r.owner, s: r.sid, seq: ++seq };
  if (!hold) saveQueue();
}

/* ---------- Terreni condivisi ---------- */
// Un terreno condiviso con me ha owner (id del proprietario), sid (il suo id online) e role:
// admin (modifica e invita), editor (modifica), viewer (solo lettura). I miei terreni non hanno owner.
export function siteRef(local) {
  const x = D.sites.find(s => s.id === local);
  return { owner: x?.owner || null, sid: x?.sid || local, role: x?.owner ? x.role || 'viewer' : 'owner' };
}
export const myRole = (local = S.site) => siteRef(local).role;
export const canEdit = (local = S.site) => myRole(local) !== 'viewer';
let roFn = () => {};
export const onReadOnly = fn => { roFn = fn; };
// Blocca le modifiche nei terreni in sola lettura
function ro(local = S.site) { if (canEdit(local)) return false; roFn(); return true; }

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
  if (ro(site.id)) return false;
  D.sites = D.sites.filter(x => x.id !== site.id).concat({ props: {}, ...site });
  enqueue('sites', site.id, 'up', D.sites.find(x => x.id === site.id));
  refresh(); return commit();
}
// Divide una configurazione tra la tabella config (beds, len, wid, y0, slope) e le proprietà del terreno (types, cor)
function splitCfg({ types, cor, maxM2, ...cfg }) {
  const props = {};
  if (types) { const t = cleanTypes(types); props.types = t; cfg.beds = t.reduce((a, x) => a + x[0], 0); if (t.length) cfg.len = t[0][1]; }
  if (cor >= 0) props.cor = +cor;
  if (maxM2 !== undefined) props.maxM2 = +maxM2 || null;
  return { cfg, props };
}
export function addSite(name, conf, id = 's_' + Date.now().toString(36)) {
  if (D.sites.some(x => x.id === id)) id = 's_' + Date.now().toString(36);
  const { cfg, props } = splitCfg(conf);
  D.sites.push({ id, name, props });
  D.cfgs[id] = { ...DEF, ...cfg };
  enqueue('sites', id, 'up', D.sites.at(-1));
  enqueue('config', id, 'up', { ...D.cfgs[id], site: id });
  S.site = id; refresh();
  return commit() && id;
}
// Cancella un terreno con tutti i suoi dati (solo se non è l'unico)
export function removeSite(id) {
  if (D.sites.length < 2) return false;
  const shared = !!siteRef(id).owner; // terreno di un altro: tolgo solo la copia sul dispositivo (per uscire si usa "Esci")
  if (!shared) {
    enqueue('sites', id, 'del');
    enqueue('config', id, 'del');
  }
  for (const [list, table] of [['plants', 'plantings'], ['logs', 'logs'], ['features', 'map_features']]) {
    if (!shared) D[list].filter(x => x.site === id).forEach(x => enqueue(table, x.id, 'del', null, id));
    D[list] = D[list].filter(x => x.site !== id);
  }
  D.sites = D.sites.filter(x => x.id !== id);
  delete D.cfgs[id];
  for (const k of Object.keys(queue)) if (queue[k].site === id && shared) delete queue[k];
  saveQueue();
  refresh(); return commit();
}

/* ---------- Modifiche ai dati (sempre nel terreno attuale) ---------- */
const here = x => ({ ...x, site: x.site || S.site });
function put(list, table, doc) {
  doc = here(doc);
  if (ro(doc.site)) return;
  D[list] = D[list].filter(x => x.id !== doc.id).concat(doc);
  enqueue(table, doc.id, 'up', doc);
}
function drop(list, table, id) {
  const x = D[list].find(y => y.id === id); if (!x || ro(x.site)) return;
  D[list] = D[list].filter(y => y.id !== id); enqueue(table, id, 'del', null, x.site);
}
const done = () => { refresh(); return commit(); };

export function addPlant(doc) { if (ro()) return false; put('plants', 'plantings', doc); return done(); }
export function addPlants(list) { if (ro()) return false; list.forEach(doc => put('plants', 'plantings', doc)); return done(); }
export function removePlant(id) { if (ro()) return false; drop('plants', 'plantings', id); return done(); }
// Toglie e aggiunge molte colture in un colpo solo (bozza automatica del piano)
export function replacePlants(ids, list) {
  if (ro()) return false;
  hold = true;
  try { ids.forEach(id => drop('plants', 'plantings', id)); list.forEach(doc => put('plants', 'plantings', doc)); } finally { hold = false; }
  saveQueue();
  return done();
}
export function addLog(doc) { if (ro()) return false; put('logs', 'logs', doc); return done(); }
export function removeLog(id) { if (ro()) return false; drop('logs', 'logs', id); return done(); }
export function saveFeature(f) { if (ro()) return false; put('features', 'map_features', f); return done(); }
export function saveFeatures(list) { if (ro()) return false; list.forEach(f => put('features', 'map_features', f)); return done(); }
export function removeFeature(id) { if (ro()) return false; drop('features', 'map_features', id); return done(); }
export function removeFeatures(ids) { if (ro()) return false; ids.forEach(id => drop('features', 'map_features', id)); return done(); }
export function setCfg(conf) {
  if (ro()) return false;
  const { cfg, props } = splitCfg(conf), s = D.sites.find(x => x.id === S.site);
  if (Object.keys(props).length) { s.props = { ...s.props, ...props }; enqueue('sites', s.id, 'up', s); }
  D.cfgs[S.site] = { ...DEF, ...(D.cfgs[S.site] || {}), ...cfg, k: 'cfg', id: 'cfg' };
  enqueue('config', S.site, 'up', { ...D.cfgs[S.site], site: S.site });
  return done();
}

// Mette in coda tutti i dati presenti (per caricarli online la prima volta). Solo i miei terreni.
export function enqueueAll() {
  const mine = x => !siteRef(x.site).owner;
  D.sites.filter(x => !x.owner).forEach(x => enqueue('sites', x.id, 'up', x));
  for (const x of D.sites.filter(x => !x.owner)) enqueue('config', x.id, 'up', { ...DEF, ...(D.cfgs[x.id] || {}), site: x.id });
  D.plants.filter(mine).forEach(p => enqueue('plantings', p.id, 'up', p));
  D.logs.filter(mine).forEach(l => enqueue('logs', l.id, 'up', l));
  D.features.filter(mine).forEach(f => enqueue('map_features', f.id, 'up', f));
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
// (solo i miei terreni: quelli condivisi con me sono già online)
export const hasAnyData = () => { const m = x => !siteRef(x.site).owner; return D.plants.some(m) || D.logs.some(m) || D.features.some(m) || D.sites.filter(x => !x.owner).length > 1; };

/* ---------- Backup ---------- */
// Formato 2: tutti i terreni. Si leggono anche i backup della vecchia app ({cfg, plants, logs})
// e quelli delle Fasi 1-4 ({cfg, plants, logs, features}): finiscono nel terreno attuale.
export const backup = () => JSON.stringify({ v: 2, ...D });

// Backup della versione nuova fatta in Claude (legacy-v2): { cfgs: { id: {name, types, wid, cor, y0} }, plants, logs }
// con il campo "site" su colture e registrazioni. "orto" (o nessun terreno) va nel primo terreno dell'app, gli altri
// tengono il loro nome. Si sostituiscono piano e registro dei terreni presenti nel backup; mappa e altri terreni restano.
function importLegacy2(d, okP, okL) {
  const plants = d.plants.filter(okP), logs = d.logs.filter(okL), of = x => x.site || 'orto';
  const own = D.sites.filter(x => !x.owner), first = (own.find(x => x.id === FIRST) || own[0])?.id || FIRST;
  for (const old of new Set([...Object.keys(d.cfgs), ...plants.map(of), ...logs.map(of)])) {
    const id = old === 'orto' ? first : old;
    // la vecchia app non salvava la configurazione finché non la cambiavi: per Aquatilia uso il modello
    const conf = d.cfgs[old] || (old === 'aq' ? AQUATILIA : null);
    let s = D.sites.find(x => x.id === id);
    if (!s) { s = { id, name: conf?.name || 'Terreno importato', props: {} }; D.sites.push(s); D.cfgs[id] = { ...DEF }; }
    if (conf) {
      const { cfg, props } = splitCfg({
        types: cleanTypes(conf.types).length ? conf.types : [[conf.beds || DEF.beds, conf.len || DEF.len]],
        cor: conf.cor ?? COR, wid: +conf.wid || DEF.wid, y0: +conf.y0 || DEF.y0,
      });
      D.cfgs[id] = { ...DEF, ...(D.cfgs[id] || {}), ...cfg };
      s.props = { ...s.props, ...props };
      if (conf.name && id !== first) s.name = conf.name;
    }
    D.plants.filter(x => x.site === id).forEach(p => enqueue('plantings', p.id, 'del', null, id));
    D.logs.filter(x => x.site === id).forEach(l => enqueue('logs', l.id, 'del', null, id));
    // le righe della bozza automatica (gen = anno) si riconoscono dall'inizio dell'id
    const gid = p => (p.gen && !/^g\d{4}_/.test(p.id) ? `g${p.gen}_${p.id}` : p.id);
    D.plants = D.plants.filter(x => x.site !== id).concat(plants.filter(x => of(x) === old).map(x => ({ ...x, id: gid(x), site: id })));
    D.logs = D.logs.filter(x => x.site !== id).concat(logs.filter(x => of(x) === old).map(x => ({ ...x, site: id })));
  }
}

export function importData(d) {
  if (!d || !Array.isArray(d.plants) || !Array.isArray(d.logs)) throw new Error('formato');
  const okP = p => p && p.id && p.k === 'p', okL = l => l && l.id && l.k === 'l', okF = f => f && f.id && f.kind && f.geom;
  if (d.v === 2) {
    // Backup completo: sostituisce tutti i MIEI terreni, anche online (quelli condivisi con me restano come sono)
    const sh = D.sites.filter(x => x.owner), isSh = x => sh.some(y => y.id === x.site);
    D.sites.filter(x => !x.owner).forEach(x => { enqueue('sites', x.id, 'del'); enqueue('config', x.id, 'del'); });
    D.plants.filter(x => !isSh(x)).forEach(p => enqueue('plantings', p.id, 'del', null, p.site));
    D.logs.filter(x => !isSh(x)).forEach(l => enqueue('logs', l.id, 'del', null, l.site));
    D.features.filter(x => !isSh(x)).forEach(f => enqueue('map_features', f.id, 'del', null, f.site));
    const bSites = arr(d.sites).filter(x => x && x.id && !x.owner), bOk = x => bSites.some(y => y.id === x.site);
    const keepCfg = Object.fromEntries(sh.map(x => [x.id, D.cfgs[x.id]]).filter(x => x[1]));
    D.sites = bSites.map(({ owner, sid, role, ...x }) => x).concat(sh);
    D.cfgs = { ...(d.cfgs || {}), ...keepCfg };
    D.plants = d.plants.filter(okP).map(inSite).filter(bOk).concat(D.plants.filter(isSh));
    D.logs = d.logs.filter(okL).map(inSite).filter(bOk).concat(D.logs.filter(isSh));
    D.features = arr(d.features).filter(okF).map(inSite).filter(bOk).concat(D.features.filter(isSh));
  } else if (d.cfgs) {
    importLegacy2(d, okP, okL);
  } else {
    // Backup di un solo terreno: sostituisce il terreno attuale
    if (ro()) throw new Error('sola lettura');
    const cur = S.site, mine = x => x.site === cur;
    D.plants.filter(mine).forEach(p => enqueue('plantings', p.id, 'del'));
    D.logs.filter(mine).forEach(l => enqueue('logs', l.id, 'del'));
    // La mappa viene sostituita solo se il backup la contiene (i backup della vecchia app non l'hanno)
    if (Array.isArray(d.features)) D.features.filter(mine).forEach(f => enqueue('map_features', f.id, 'del'));
    const { types, cor, ...c1 } = d.cfg || {};
    D.cfgs[cur] = { ...DEF, ...c1, k: 'cfg', id: 'cfg' };
    // la vecchia app aveva aiuole tutte uguali e corridoi da 45 cm
    const sc = D.sites.find(x => x.id === cur);
    sc.props = { ...sc.props }; delete sc.props.types; delete sc.props.cor;
    const put2 = x => ({ ...x, site: cur });
    D.plants = D.plants.filter(x => !mine(x)).concat(d.plants.filter(okP).map(put2));
    D.logs = D.logs.filter(x => !mine(x)).concat(d.logs.filter(okL).map(put2));
    if (Array.isArray(d.features)) D.features = D.features.filter(x => !mine(x)).concat(d.features.filter(okF).map(put2));
  }
  refresh();
  enqueueAll();
  if (!commit()) throw new Error('salvataggio');
}
