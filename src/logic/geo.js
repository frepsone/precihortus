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
