// Calcoli geometrici per la mappa: aree, lunghezze, aiuole generate in serie.
// Per un orto di qualche ettaro basta una proiezione locale "piatta" intorno a un punto:
// l'errore è molto più piccolo di quello del GPS o del disegno a mano.

const R = 6371008.8; // raggio medio della Terra in metri
const rad = d => d * Math.PI / 180;

// Da [lon, lat] a metri (x verso est, y verso nord) rispetto all'origine o = [lon0, lat0]
export const toXY = (o, p) => [rad(p[0] - o[0]) * R * Math.cos(rad(o[1])), rad(p[1] - o[1]) * R];
// Da metri a [lon, lat]
export const toLonLat = (o, xy) => [o[0] + (xy[0] / (R * Math.cos(rad(o[1])))) * 180 / Math.PI, o[1] + (xy[1] / R) * 180 / Math.PI];

// Area in m² di un anello di coordinate [lon, lat] (formula del laccio)
function ringArea(ring) {
  if (ring.length < 3) return 0;
  const o = ring[0], pts = ring.map(p => toXY(o, p));
  let a = 0;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) a += (pts[j][0] + pts[i][0]) * (pts[j][1] - pts[i][1]);
  return Math.abs(a / 2);
}

// Lunghezza in metri di una linea [lon, lat]
export function lineLength(coords) {
  let l = 0;
  for (let i = 1; i < coords.length; i++) {
    const a = toXY(coords[i - 1], coords[i]);
    l += Math.hypot(a[0], a[1]);
  }
  return l;
}

// Area di una geometria GeoJSON (Polygon o MultiPolygon), fori esclusi
export function area(g) {
  if (!g) return 0;
  const poly = rings => rings.length ? ringArea(rings[0]) - rings.slice(1).reduce((s, r) => s + ringArea(r), 0) : 0;
  if (g.type === 'Polygon') return poly(g.coordinates);
  if (g.type === 'MultiPolygon') return g.coordinates.reduce((s, p) => s + poly(p), 0);
  return 0;
}

export function length(g) {
  if (!g) return 0;
  if (g.type === 'LineString') return lineLength(g.coordinates);
  if (g.type === 'MultiLineString') return g.coordinates.reduce((s, c) => s + lineLength(c), 0);
  return 0;
}

// Lato più lungo di un poligono: per un'aiuola disegnata a mano è la sua lunghezza
export function longestSide(g) {
  if (!g || g.type !== 'Polygon') return 0;
  const r = g.coordinates[0];
  let m = 0;
  for (let i = 1; i < r.length; i++) m = Math.max(m, lineLength([r[i - 1], r[i]]));
  return m;
}

// Serie di aiuole rettangolari affiancate.
// origin [lon, lat] = primo angolo; angle = direzione della lunghezza in gradi da nord (in senso orario);
// le aiuole si dispongono verso destra guardando nella direzione della lunghezza.
// Restituisce l'anello di coordinate di ogni aiuola e una funzione span(i, j) che dà il rettangolo
// che contiene le aiuole dalla i alla j (serve per disegnare i settori).
export function bedSeries({ origin, n, width, length: len, corridor, angle }) {
  const t = rad(angle);
  const u = [Math.sin(t), Math.cos(t)];   // lungo l'aiuola
  const v = [Math.cos(t), -Math.sin(t)];  // di traverso, verso destra
  const at = (a, b) => toLonLat(origin, [u[0] * a + v[0] * b, u[1] * a + v[1] * b]);
  const rect = (b0, b1) => [at(0, b0), at(len, b0), at(len, b1), at(0, b1), at(0, b0)];
  const step = width + corridor;
  const beds = Array.from({ length: n }, (_, i) => rect(i * step, i * step + width));
  const span = (i, j) => rect(i * step, j * step + width);
  return { beds, span };
}

// Il punto [lon, lat] è dentro il poligono? (metodo del raggio; fori esclusi)
function inRing(pt, ring) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i], [xj, yj] = ring[j];
    if ((yi > pt[1]) !== (yj > pt[1]) && pt[0] < (xj - xi) * (pt[1] - yi) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}
export function pointInPolygon(pt, g) {
  const poly = rings => inRing(pt, rings[0]) && !rings.slice(1).some(r => inRing(pt, r));
  if (g?.type === 'Polygon') return poly(g.coordinates);
  if (g?.type === 'MultiPolygon') return g.coordinates.some(poly);
  return false;
}

// Aiuola della mappa che contiene il punto [lon, lat] (0 se nessuna)
export function bedAt(features, pt) {
  const f = features.find(x => x.kind === 'bed' && +x.props?.bed && pointInPolygon(pt, x.geom));
  return f ? +f.props.bed : 0;
}

// Direzione del lato più lungo di un poligono, come azimut in gradi (0 = nord, 90 = est)
export function longestSideAzimuth(g) {
  if (!g || g.type !== 'Polygon') return null;
  const r = g.coordinates[0];
  let m = 0, az = null;
  for (let i = 1; i < r.length; i++) {
    const [x, y] = toXY(r[i - 1], r[i]);
    const d = Math.hypot(x, y);
    if (d > m) { m = d; az = (Math.atan2(x, y) * 180 / Math.PI + 360) % 360; }
  }
  return az;
}

// Aiuole rettangolari dentro un perimetro (Polygon, anche con fori).
// width = larghezza aiuola, corridor = camminamento tra le aiuole, margin = distanza dal bordo,
// angle = direzione della lunghezza (gradi da nord), maxLen/cross = lunghezza massima e passaggio
// trasversale (per spezzare le aiuole troppo lunghe), minLen = lunghezza minima di un'aiuola.
// Restituisce gli anelli [lon, lat] delle aiuole, in ordine da ovest a est (o da nord a sud), poi lungo la lunghezza.
export function fillBeds(g, { width, corridor, margin = 0, angle, maxLen = 0, cross = 1, minLen = 1 }) {
  if (!g || g.type !== 'Polygon') return [];
  const o = g.coordinates[0][0];
  const t = rad(angle), u = [Math.sin(t), Math.cos(t)], v = [Math.cos(t), -Math.sin(t)];
  // coordinate locali: a = lungo l'aiuola, b = di traverso
  const rings = g.coordinates.map(r => r.map(p => { const [x, y] = toXY(o, p); return [x * u[0] + y * u[1], x * v[0] + y * v[1]]; }));
  const bs = rings.flat().map(p => p[1]);
  const bmin = Math.min(...bs), bmax = Math.max(...bs);
  // tratti dentro al perimetro lungo la retta b = costante
  const scan = b => {
    const xs = [];
    for (const r of rings) for (let i = 1; i < r.length; i++) {
      const [a1, b1] = r[i - 1], [a2, b2] = r[i];
      if ((b1 > b) !== (b2 > b)) xs.push(a1 + (b - b1) * (a2 - a1) / (b2 - b1));
    }
    xs.sort((p, q) => p - q);
    const out = [];
    for (let i = 0; i + 1 < xs.length; i += 2) out.push([xs[i], xs[i + 1]]);
    return out;
  };
  const inter = (A, B) => {
    const out = [];
    for (const [a1, a2] of A) for (const [b1, b2] of B) { const lo = Math.max(a1, b1), hi = Math.min(a2, b2); if (hi > lo) out.push([lo, hi]); }
    return out;
  };
  const verts = rings.flat();
  const beds = [];
  const eps = 1e-6;
  for (let b0 = bmin + margin; b0 + width <= bmax - margin + eps; b0 += width + corridor) {
    const lo = b0 - margin + eps, hi = b0 + width + margin - eps;
    const lines = [lo, b0, b0 + width / 2, b0 + width, hi, ...verts.map(p => p[1]).filter(b => b > lo && b < hi)];
    let iv = scan(lines[0]);
    for (const b of lines.slice(1)) { iv = inter(iv, scan(b)); if (!iv.length) break; }
    for (let [a1, a2] of iv) {
      a1 += margin; a2 -= margin;
      while (a2 - a1 >= minLen - eps) {
        const end = maxLen > 0 ? Math.min(a1 + maxLen, a2) : a2;
        if (end - a1 >= minLen - eps) beds.push({ a1, a2: end, b0 });
        a1 = end + cross;
      }
    }
  }
  // numerazione sempre da ovest verso est (o da nord verso sud se le aiuole corrono est-ovest)
  if (Math.abs(v[0]) >= Math.abs(v[1]) ? v[0] < 0 : v[1] > 0) beds.sort((p, q) => q.b0 - p.b0 || p.a1 - q.a1);
  const at = (a, b) => toLonLat(o, [a * u[0] + b * v[0], a * u[1] + b * v[1]]);
  return beds.map(({ a1, a2, b0 }) => ({ ring: [at(a1, b0), at(a2, b0), at(a2, b0 + width), at(a1, b0 + width), at(a1, b0)], len: a2 - a1 }));
}
