// GPS del telefono (navigator.geolocation).
// Attenzione: il GPS di uno smartphone sbaglia di solito di 3-10 metri, di più sotto gli alberi,
// vicino a muri o con cielo coperto. Ogni posizione porta con sé la sua precisione ("acc", in metri).
import { toXY } from './geo.js';

export const GPS_NOTE = 'Il GPS del telefono sbaglia di solito di 3–10 m (di più sotto gli alberi, vicino ai muri o appena acceso): la posizione è indicativa, non un rilievo topografico.';

export const available = () => 'geolocation' in navigator;

const fixOf = p => ({ lon: p.coords.longitude, lat: p.coords.latitude, acc: p.coords.accuracy, t: p.timestamp || Date.now() });

export function errorText(e) {
  if (!e) return 'Posizione non disponibile.';
  if (e.code === 1) return 'Il permesso di usare la posizione è stato negato. Su iPhone: Impostazioni › Privacy e sicurezza › Localizzazione › Siti web di Safari › "Mentre usi l\'app". Su Android: tocca il lucchetto accanto all\'indirizzo › Autorizzazioni › Posizione.';
  if (e.code === 2) return 'Il telefono non riesce a trovare la posizione: controlla che la localizzazione sia attiva e spostati all\'aperto.';
  if (e.code === 3) return 'Il GPS ci mette troppo: riprova all\'aperto, lontano da edifici.';
  return 'Posizione non disponibile: ' + (e.message || e);
}

// Colore e parola per la precisione
export function accLevel(acc) {
  if (acc <= 5) return { cls: 'gps-ok', txt: 'buona' };
  if (acc <= 15) return { cls: 'gps-mid', txt: 'discreta' };
  return { cls: 'gps-bad', txt: 'scarsa' };
}

/* ---------- Posizione continua ---------- */
let watchId = null, last = null, lastErr = null;
const subs = new Set();

export const lastFix = () => last;
export const watching = () => watchId !== null;

export function startWatch() {
  if (!available() || watchId !== null) return;
  watchId = navigator.geolocation.watchPosition(
    p => { last = fixOf(p); lastErr = null; subs.forEach(fn => fn(last, null)); },
    e => { lastErr = e; subs.forEach(fn => fn(null, e)); },
    { enableHighAccuracy: true, maximumAge: 0, timeout: 30000 },
  );
}
export function stopWatch() {
  if (watchId !== null) navigator.geolocation.clearWatch(watchId);
  watchId = null; last = null;
}
// Ricevi ogni nuova posizione (fix) o errore. Restituisce la funzione per smettere.
export function onFix(fn) { subs.add(fn); return () => subs.delete(fn); }
export const lastError = () => lastErr;

/* ---------- Una posizione sola (per il registro) ---------- */
// Usa l'ultima posizione se recente, altrimenti ne chiede una nuova.
export function getPosition(maxAgeMs = 10000) {
  if (last && Date.now() - last.t < maxAgeMs) return Promise.resolve(last);
  return new Promise((resolve, reject) => {
    if (!available()) { reject(new Error('Questo browser non dà la posizione.')); return; }
    navigator.geolocation.getCurrentPosition(p => resolve(fixOf(p)), reject, { enableHighAccuracy: true, maximumAge: 0, timeout: 20000 });
  });
}

/* ---------- Media di più posizioni (per segnare un punto) ---------- */
// Raccoglie le posizioni per alcuni secondi e fa una media pesata: chi è più preciso conta di più.
export function averagePosition(seconds, onProgress) {
  return new Promise((resolve, reject) => {
    const samples = [];
    startWatch();
    const off = onFix((f, e) => {
      if (e) return;
      samples.push(f);
      onProgress?.(samples.length, f);
    });
    setTimeout(() => {
      off();
      if (!samples.length) { reject(lastErr || new Error('nessuna posizione')); return; }
      // scarto le posizioni molto peggiori della migliore
      const best = Math.min(...samples.map(s => s.acc));
      const good = samples.filter(s => s.acc <= Math.max(best * 2, best + 5));
      let w = 0, lon = 0, lat = 0;
      for (const s of good) { const k = 1 / (s.acc * s.acc); w += k; lon += s.lon * k; lat += s.lat * k; }
      // precisione stimata: non meglio della migliore misura (gli errori del GPS non si annullano davvero)
      resolve({ lon: lon / w, lat: lat / w, acc: Math.round(best * 10) / 10, n: good.length, t: Date.now() });
    }, seconds * 1000);
  });
}

/* ---------- Percorso (camminando) ---------- */
// Tiene un punto solo se abbastanza preciso e lontano almeno minStep metri dall'ultimo.
export function makeTrack({ maxAcc = 20, minStep = 1.5 } = {}) {
  const pts = [];
  let skipped = 0;
  return {
    pts,
    get skipped() { return skipped; },
    add(f) {
      if (f.acc > maxAcc) { skipped++; return false; }
      const p = pts[pts.length - 1];
      if (p) { const d = toXY([p.lon, p.lat], [f.lon, f.lat]); if (Math.hypot(d[0], d[1]) < minStep) return false; }
      pts.push(f);
      return true;
    },
  };
}

/* ---------- Schermo acceso ---------- */
// Mentre si registra un percorso lo schermo non deve spegnersi: se si spegne, il browser smette di ricevere il GPS.
let wake = null;
export async function keepAwake(on) {
  try {
    if (on && 'wakeLock' in navigator && !wake) { wake = await navigator.wakeLock.request('screen'); wake.addEventListener('release', () => { wake = null; }); }
    if (!on && wake) { await wake.release(); wake = null; }
  } catch (e) { /* non supportato o negato: pazienza */ }
}
