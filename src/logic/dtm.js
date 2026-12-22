// Quote e pendenze dal modello digitale del terreno (DTM) della Regione Emilia-Romagna.
// Fonte: Regione Emilia-Romagna, DTM LiDAR RER 2023-24 (celle da 0,5 m) e DTM 5x5 m, licenza CC BY 4.0
// (https://dati.emilia-romagna.it/dataset/r_emiro_2024-01-31t143926).
// Il servizio vuole coordinate UTM fuso 32 (EPSG:7791): le converto qui da longitudine/latitudine.
// Le quote del DTM sono del terreno nudo (senza alberi né edifici); precisione verticale circa 10 cm.
import { area, pointInPolygon, toLonLat, toXY } from './geo.js';
import { grid, stats } from './rilievo.js';

const BASE = 'https://servizigis.regione.emilia-romagna.it/arcgis/rest/services/public/';
const SERVICES = [
  { name: 'DtmRER2023_24', label: 'DTM LiDAR 2023-24 (0,5 m)' },
  { name: 'Dtm5x5', label: 'DTM 5 m' },
];
export const DTM_CREDIT = 'Quote: DTM © Regione Emilia-Romagna, CC BY 4.0';

// Da longitudine/latitudine a UTM 32N (ellissoide GRS80, come ETRS89/RDN2008).
// Verificata con il servizio di proiezione della Regione: differenza sotto il millimetro.
export function toUTM32(lon, lat) {
  const a = 6378137, f = 1 / 298.257222101, e2 = f * (2 - f), ep2 = e2 / (1 - e2), k0 = 0.9996;
  const r = Math.PI / 180, ph = lat * r, la = (lon - 9) * r;
  const s = Math.sin(ph), c = Math.cos(ph), t = Math.tan(ph);
  const N = a / Math.sqrt(1 - e2 * s * s), T = t * t, C = ep2 * c * c, A = la * c;
  const e4 = e2 * e2, e6 = e4 * e2;
  const M = a * ((1 - e2 / 4 - 3 * e4 / 64 - 5 * e6 / 256) * ph - (3 * e2 / 8 + 3 * e4 / 32 + 45 * e6 / 1024) * Math.sin(2 * ph)
    + (15 * e4 / 256 + 45 * e6 / 1024) * Math.sin(4 * ph) - (35 * e6 / 3072) * Math.sin(6 * ph));
  const x = 500000 + k0 * N * (A + (1 - T + C) * A ** 3 / 6 + (5 - 18 * T + T * T + 72 * C - 58 * ep2) * A ** 5 / 120);
  const y = k0 * (M + N * t * (A * A / 2 + (5 - T + 9 * C + 4 * C * C) * A ** 4 / 24 + (61 - 58 * T + T * T + 600 * C - 330 * ep2) * A ** 6 / 720));
  return [x, y];
}

// Chiede al servizio le quote di una serie di punti UTM. Restituisce un array (null dove non c'è dato).
async function getSamples(service, pts) {
  const out = new Array(pts.length).fill(null);
  for (let i = 0; i < pts.length; i += 400) {
    const part = pts.slice(i, i + 400);
    const body = new URLSearchParams({
      geometry: JSON.stringify({ points: part.map(p => [Math.round(p[0] * 100) / 100, Math.round(p[1] * 100) / 100]), spatialReference: { wkid: 7791 } }),
      geometryType: 'esriGeometryMultipoint', returnFirstValueOnly: 'true', interpolation: 'RSP_BilinearInterpolation', f: 'json',
    });
    const res = await fetch(BASE + service + '/ImageServer/getSamples', { method: 'POST', body });
    if (!res.ok) throw new Error('servizio DTM non raggiungibile');
    const d = await res.json();
    if (d.error) continue; // punti fuori dalla zona coperta da questo DTM: restano senza quota
    for (const s of d.samples || []) {
      const v = parseFloat(s.value);
      if (Number.isFinite(v) && v > -100 && v < 5000) out[i + s.locationId] = v;
    }
  }
  return out;
}

// Quote dei punti: prima il LiDAR da 0,5 m; dove non c'è, il DTM da 5 m.
export async function elevations(lonlats) {
  if (!navigator.onLine) throw new Error('serve la connessione a internet');
  const pts = lonlats.map(([lon, lat]) => toUTM32(lon, lat));
  let z = await getSamples(SERVICES[0].name, pts);
  let used = SERVICES[0];
  const missing = z.map((v, i) => (v == null ? i : -1)).filter(i => i >= 0);
  if (missing.length > z.length * 0.3) {
    // il LiDAR non copre questa zona: uso il DTM da 5 m per tutto
    z = await getSamples(SERVICES[1].name, pts);
    used = SERVICES[1];
  } else if (missing.length) {
    const z2 = await getSamples(SERVICES[1].name, missing.map(i => pts[i]));
    missing.forEach((i, k) => { z[i] = z2[k]; });
  }
  return { z, source: used.label };
}

const r1 = x => Math.round(x * 10) / 10;
const ASPECTS = ['nord', 'nord-est', 'est', 'sud-est', 'sud', 'sud-ovest', 'ovest', 'nord-ovest'];
export const aspectName = deg => ASPECTS[Math.round((((deg % 360) + 360) % 360) / 45) % 8];

// Piano medio z = a·x + b·y + c con i minimi quadrati (x verso est, y verso nord, in metri)
function fitPlane(P) {
  const n = P.length;
  const mx = P.reduce((s, p) => s + p[0], 0) / n, my = P.reduce((s, p) => s + p[1], 0) / n, mz = P.reduce((s, p) => s + p[2], 0) / n;
  let sxx = 0, sxy = 0, syy = 0, sxz = 0, syz = 0;
  for (const [x, y, z] of P) { const dx = x - mx, dy = y - my, dz = z - mz; sxx += dx * dx; sxy += dx * dy; syy += dy * dy; sxz += dx * dz; syz += dy * dz; }
  const det = sxx * syy - sxy * sxy;
  if (Math.abs(det) < 1e-9) return { a: 0, b: 0 };
  return { a: (sxz * syy - syz * sxy) / det, b: (syz * sxx - sxz * sxy) / det };
}

// Pendenza di un'area (aiuola, campo, frutteto…): campiono una griglia di punti dentro il poligono
// e calcolo il piano medio. Restituisce pendenza %, esposizione, quote e (se serve) la pendenza
// lungo una direzione (per le aiuole: lungo il lato lungo, dove corrono le ali gocciolanti).
export async function areaSlope(geom, alongDeg = null) {
  const ring = geom.type === 'Polygon' ? geom.coordinates[0] : geom.coordinates[0][0];
  const o = ring[0];
  const xy = ring.map(p => toXY(o, p));
  const xs = xy.map(p => p[0]), ys = xy.map(p => p[1]);
  const minX = Math.min(...xs), maxX = Math.max(...xs), minY = Math.min(...ys), maxY = Math.max(...ys);
  // passo della griglia: al massimo circa 300 punti, non meno di 0,5 m (la cella del LiDAR)
  const step = Math.max(0.5, Math.sqrt(area(geom) / 300));
  const pts = [];
  for (let x = minX + step / 2; x < maxX; x += step) for (let y = minY + step / 2; y < maxY; y += step) {
    const ll = toLonLat(o, [x, y]);
    if (pointInPolygon(ll, geom)) pts.push(ll);
  }
  ring.slice(0, -1).forEach(p => pts.push(p)); // anche gli angoli, per le forme strette
  const { z, source } = await elevations(pts);
  const P = [];
  pts.forEach((ll, i) => { if (z[i] != null) { const [x, y] = toXY(o, ll); P.push([x, y, z[i]]); } });
  if (P.length < 3) throw new Error('nessuna quota disponibile in questa zona');
  const { a, b } = fitPlane(P);
  const g = Math.hypot(a, b);
  const zs = P.map(p => p[2]);
  const out = {
    slope: r1(g * 100),
    aspect: Math.round((Math.atan2(-a, -b) * 180 / Math.PI + 360) % 360), // verso dove scende
    zmin: r1(Math.min(...zs)), zmax: r1(Math.max(...zs)), src: source, n: P.length,
  };
  if (alongDeg != null) {
    const t = alongDeg * Math.PI / 180; // direzione come azimut (0 = nord)
    out.slopeLen = r1(Math.abs(a * Math.sin(t) + b * Math.cos(t)) * 100);
  }
  return out;
}

// Pendenza media e massima di un campo, frutteto, prato… (vedi rilievo.js).
// Per le aree molto piccole o strette, dove non avrebbe senso, resta il piano medio.
export async function fieldSlope(geom) {
  const g = await grid([geom], elevations); // stessa griglia del riquadro "Pendenze e linee di livello": così i valori coincidono
  if (!g.idx.length) throw new Error('nessuna quota disponibile in questa zona');
  const s = stats(g, [geom]);
  if (!s) return areaSlope(geom);
  delete s.at;
  return { ...s, src: g.src };
}

// Profilo di una linea (siepe, linea irrigua): quote ogni metro circa, lunghezza vera lungo il terreno.
export async function lineProfile(geom) {
  const line = geom.type === 'LineString' ? geom.coordinates : geom.coordinates.flat();
  const o = line[0];
  const xy = line.map(p => toXY(o, p));
  let plan = 0;
  for (let i = 1; i < xy.length; i++) plan += Math.hypot(xy[i][0] - xy[i - 1][0], xy[i][1] - xy[i - 1][1]);
  const step = Math.max(1, plan / 1000);
  const pts = [];
  for (let i = 1; i < xy.length; i++) {
    const [x0, y0] = xy[i - 1], [x1, y1] = xy[i], d = Math.hypot(x1 - x0, y1 - y0), n = Math.max(1, Math.ceil(d / step));
    for (let k = i === 1 ? 0 : 1; k <= n; k++) pts.push(toLonLat(o, [x0 + (x1 - x0) * k / n, y0 + (y1 - y0) * k / n]));
  }
  const { z, source } = await elevations(pts);
  let len3d = 0, prev = null, flat = 0;
  pts.forEach((ll, i) => {
    if (z[i] == null) return;
    const p = [...toXY(o, ll), z[i]];
    if (prev) { const d = Math.hypot(p[0] - prev[0], p[1] - prev[1]); flat += d; len3d += Math.hypot(d, p[2] - prev[2]); }
    prev = p;
  });
  const zs = z.filter(v => v != null);
  if (zs.length < 2) throw new Error('nessuna quota disponibile in questa zona');
  return {
    len3d: r1(len3d * (plan / (flat || plan))), // se mancano tratti, li stimo in proporzione
    slope: r1(Math.sqrt(Math.max(0, (len3d / (flat || 1)) ** 2 - 1)) * 100), // pendenza media lungo la linea
    zmin: r1(Math.min(...zs)), zmax: r1(Math.max(...zs)), src: source,
  };
}

// Quota di un punto (albero, pozzetto…)
export async function pointElevation([lon, lat]) {
  const { z, source } = await elevations([[lon, lat]]);
  if (z[0] == null) throw new Error('nessuna quota disponibile in questo punto');
  return { z: r1(z[0]), src: source };
}

// Fattore per passare dalla misura in pianta a quella vera sul terreno
export const slopeFactor = p => Math.sqrt(1 + ((+p || 0) / 100) ** 2);
