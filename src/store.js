// Dove vivono i dati dell'app: configurazione del campo, colture pianificate, registro.
// Nella versione Claude i dati andavano in claude.use("db"); qui si salvano nel
// localStorage del browser (restano sul dispositivo). In Fase 1 arriverà Supabase.

const LK = 'orto-precisione-v1'; // stessa chiave della versione legacy

export const DEF = { k: 'cfg', id: 'cfg', beds: 40, len: 25, wid: 0.75, y0: new Date().getFullYear() };

function loadLocal() {
  try { return JSON.parse(localStorage.getItem(LK)); } catch (e) { return null; }
}

const saved = loadLocal() || {};
// S non viene mai sostituito: si cambiano i suoi campi, così tutti i moduli vedono gli stessi dati.
export const S = {
  cfg: { ...DEF, ...(saved.cfg || {}) },
  plants: Array.isArray(saved.plants) ? saved.plants : [],
  logs: Array.isArray(saved.logs) ? saved.logs : [],
};

export function save() {
  try {
    localStorage.setItem(LK, JSON.stringify(S));
    return true;
  } catch (e) {
    return false;
  }
}

// Ridisegno di tutte le schermate: lo registra main.js, lo chiamano le viste dopo una modifica.
let renderFn = () => {};
export const onRender = fn => { renderFn = fn; };
export const renderAll = () => renderFn();

// Backup nel formato della versione legacy: {cfg, plants, logs}
export const backup = () => JSON.stringify({ cfg: S.cfg, plants: S.plants, logs: S.logs });

export function importData(d) {
  if (!d || !Array.isArray(d.plants) || !Array.isArray(d.logs)) throw new Error('formato');
  S.cfg = { ...DEF, ...(d.cfg || {}), k: 'cfg', id: 'cfg' };
  S.plants = d.plants.filter(p => p && p.id && p.k === 'p');
  S.logs = d.logs.filter(l => l && l.id && l.k === 'l');
  if (!save()) throw new Error('salvataggio');
  renderAll();
}
