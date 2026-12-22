// Rilievo di un'area: pendenza media e massima, dislivello, linee di livello.
// Le quote arrivano dal DTM della Regione (vedi dtm.js) su una griglia regolare di punti.
//
// Pendenza in ogni punto = quanto cambia la quota spostandosi di qualche metro nelle due direzioni.
// Prima le quote vengono "lisciate" su circa 5 m: altrimenti solchi, baulature e il rumore del
// rilievo (circa 10 cm) darebbero pendenze massime senza senso.
//   media   = media delle pendenze di tutti i punti dell'area
//   massima = il punto più ripido (sempre su un tratto di circa 5 m)
import { area, pointInPolygon, toLonLat, toXY } from './geo.js';

const SCALE = 2.5; // metri per lato: liscio e misuro la pendenza su circa il doppio
const r1 = x => Math.round(x * 10) / 10;

const ringsOf = g => (g.type === 'Polygon' ? [g.coordinates[0]] : g.coordinates.map(p => p[0]));
const inside = (geoms, ll) => geoms.some(g => pointInPolygon(ll, g));

// Scarica le quote. geoms = poligoni dell'area; sample = funzione che dà le quote (elevations di dtm.js)
export async function grid(geoms, sample, maxPts = 2500) {
  const o = ringsOf(geoms[0])[0][0];
  const xy = geoms.flatMap(ringsOf).flat().map(p => toXY(o, p));
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const [x, y] of xy) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
  const A = geoms.reduce((s, g) => s + area(g), 0);
  // passo: abbastanza fitto per l'area, ma senza una griglia enorme se i campi sono lontani tra loro
  const step = Math.max(0.5, Math.sqrt(A / maxPts), Math.sqrt((x1 - x0) * (y1 - y0) / 200000));
  x0 -= step; y0 -= step;
  const nx = Math.ceil((x1 - x0) / step) + 2, ny = Math.ceil((y1 - y0) / step) + 2;
  const inn = new Uint8Array(nx * ny);
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) if (inside(geoms, toLonLat(o, [x0 + i * step, y0 + j * step]))) inn[j * nx + i] = 1;
  // chiedo i punti dentro l'area e quelli subito fuori (servono per portare le linee fino al bordo)
  const idx = [];
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    let near = false;
    for (let b = -1; b <= 1 && !near; b++) for (let a = -1; a <= 1; a++) if (inn[(j + b) * nx + i + a] && i + a >= 0 && i + a < nx) { near = true; break; }
    if (near) idx.push(j * nx + i);
  }
  const { z, source } = await sample(idx.map(k => toLonLat(o, [x0 + (k % nx) * step, y0 + Math.floor(k / nx) * step])));
  const keep = idx.map((k, n) => [k, z[n]]).filter(p => p[1] != null);
  return { o, x0, y0, nx, ny, step, idx: keep.map(p => p[0]), z: keep.map(p => Math.round(p[1] * 1000) / 1000), src: source };
}

// Quote lisciate (media dei punti vicini) in un array nx × ny; NaN dove manca il dato
function smooth(g) {
  const { nx, ny } = g, raw = new Float64Array(nx * ny).fill(NaN), out = new Float64Array(nx * ny).fill(NaN);
  g.idx.forEach((k, n) => { raw[k] = g.z[n]; });
  const r = Math.max(1, Math.round(SCALE / g.step));
  // finestra simmetrica: se da una parte manca il dato tolgo anche il punto opposto, così al bordo la pendenza non si falsa
  for (const k of g.idx) {
    const i = k % nx, j = Math.floor(k / nx);
    let s = 0, n = 0;
    for (let b = -r; b <= r; b++) for (let a = -r; a <= r; a++) {
      if (i + a < 0 || i + a >= nx || j + b < 0 || j + b >= ny || i - a < 0 || i - a >= nx || j - b < 0 || j - b >= ny) continue;
      const v = raw[(j + b) * nx + i + a], w = raw[(j - b) * nx + i - a];
      if (Number.isNaN(v) || Number.isNaN(w)) continue;
      s += v; n++;
    }
    out[k] = s / n;
  }
  return out;
}

// Pendenze (%), quote ed esposizione. null se l'area è troppo piccola per una misura sensata.
export function stats(g, geoms) {
  const { nx, ny, step, o, x0, y0 } = g, z = smooth(g), d = Math.max(1, Math.round(SCALE / step));
  // differenza lungo un asse: centrata, o da un lato solo vicino al bordo
  const diff = (k, i, n, s) => {
    let a = 0, b = 0;
    while (a < d && i - a - 1 >= 0 && !Number.isNaN(z[k - (a + 1) * s])) a++;
    while (b < d && i + b + 1 < n && !Number.isNaN(z[k + (b + 1) * s])) b++;
    return a + b < Math.min(d + 1, 2 * d) ? NaN : (z[k + b * s] - z[k - a * s]) / ((a + b) * step);
  };
  let sum = 0, n = 0, max = -1, at = null, sx = 0, sy = 0, zmin = Infinity, zmax = -Infinity;
  for (const k of g.idx) {
    const i = k % nx, j = Math.floor(k / nx), ll = toLonLat(o, [x0 + i * step, y0 + j * step]);
    if (!inside(geoms, ll)) continue;
    zmin = Math.min(zmin, z[k]); zmax = Math.max(zmax, z[k]);
    const a = diff(k, i, nx, 1), b = diff(k, j, ny, nx);
    if (Number.isNaN(a) || Number.isNaN(b)) continue;
    const p = Math.hypot(a, b);
    sum += p; n++; sx += a; sy += b;
    if (p > max) { max = p; at = ll; }
  }
  if (n < 12) return null;
  // esposizione solo se c'è un verso prevalente (non in piano, né su un dosso o in una valletta simmetrica)
  const asp = sum / n >= 0.005 && Math.hypot(sx, sy) >= sum * 0.3 ? Math.round((Math.atan2(-sx, -sy) * 180 / Math.PI + 360) % 360) : null;
  return { slope: r1(sum / n * 100), slopeMax: r1(max * 100), at, zmin: r1(zmin), zmax: r1(zmax), ...(asp == null ? {} : { aspect: asp }) };
}

/* ---------- Linee di livello ---------- */
export const STEPS = [0.1, 0.25, 0.5, 1, 2, 5, 10, 25];
// Equidistanza automatica: la più fitta che dà al massimo una dozzina di linee
export const autoStep = dz => STEPS.find(s => dz / s <= 12) || 50;

// "Marching squares": in ogni quadretto della griglia la linea passa dove la quota vale L;
// i pezzetti vengono poi uniti e tagliati sul bordo dell'area. Restituisce [{ z, line: [[lon, lat]…] }]
export function contours(g, geoms, eq) {
  const { nx, ny, step, o, x0, y0 } = g, z = smooth(g);
  let lo = Infinity, hi = -Infinity;
  for (const k of g.idx) { lo = Math.min(lo, z[k]); hi = Math.max(hi, z[k]); }
  const out = [];
  if ((hi - lo) / eq > 300) return out;
  for (let m = Math.ceil(lo / eq); m * eq <= hi; m++) {
    const L = m * eq, seg = new Map(); // lato della griglia → lati collegati
    const link = (p, q) => { for (const [a, b] of [[p, q], [q, p]]) { if (!seg.has(a)) seg.set(a, []); seg.get(a).push(b); } };
    const up = k => z[k] >= L;
    for (const k of g.idx) {
      if (k % nx === nx - 1 || k + nx >= nx * ny) continue;
      const c = [k, k + 1, k + nx + 1, k + nx];
      if (c.some(q => Number.isNaN(z[q]))) continue;
      // lati: sotto, destra, sopra, sinistra (h = orizzontale, v = verticale)
      const e = ['h' + k, 'v' + (k + 1), 'h' + (k + nx), 'v' + k], u = c.map(up);
      const cut = [0, 1, 2, 3].filter(i => u[i] !== u[(i + 1) % 4]);
      if (cut.length === 2) link(e[cut[0]], e[cut[1]]);
      else if (cut.length === 4) { // sella: decide la quota al centro
        const mid = c.reduce((s, q) => s + z[q], 0) / 4 >= L;
        if (mid === u[0]) { link(e[0], e[1]); link(e[2], e[3]); } else { link(e[0], e[3]); link(e[1], e[2]); }
      }
    }
    const pos = s => {
      const k = +s.slice(1), q = s[0] === 'h' ? k + 1 : k + nx, t = (L - z[k]) / (z[q] - z[k]);
      return [x0 + ((k % nx) + (s[0] === 'h' ? t : 0)) * step, y0 + (Math.floor(k / nx) + (s[0] === 'v' ? t : 0)) * step];
    };
    // unisco i pezzetti: prima le linee aperte (partendo da un capo), poi quelle chiuse
    const seen = new Set();
    const walk = s => { const l = [s]; seen.add(s); for (let c = s; ;) { const nxt = seg.get(c).find(q => !seen.has(q)); if (!nxt) { if (l.length > 2 && seg.get(c).includes(s)) l.push(s); return l; } seen.add(nxt); l.push(nxt); c = nxt; } };
    const chains = [];
    for (const [s, q] of seg) if (q.length === 1 && !seen.has(s)) chains.push(walk(s));
    for (const s of seg.keys()) if (!seen.has(s)) chains.push(walk(s));
    for (const ch of chains) for (const line of clip(ch.map(pos).map(p => toLonLat(o, p)), geoms)) out.push({ m, z: Math.round(L * 100) / 100, line });
  }
  return out;
}
// Tiene solo i tratti dentro l'area; il punto di uscita si trova dimezzando il segmento
function clip(line, geoms) {
  const out = []; let cur = [];
  const edge = (a, b) => { for (let i = 0; i < 12; i++) { const m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; if (inside(geoms, m)) a = m; else b = m; } return a; }; // a dentro, b fuori
  let was = false;
  line.forEach((p, i) => {
    const now = inside(geoms, p);
    if (now) { if (!was && i) cur.push(edge(p, line[i - 1])); cur.push(p); }
    else if (was) { cur.push(edge(line[i - 1], p)); out.push(cur); cur = []; }
    was = now;
  });
  out.push(cur);
  return out.filter(l => l.length > 1);
}
