// Schermata "Mappa": immagine satellitare o ortofoto, disegno di aiuole, settori, camminamenti,
// siepi, alberi, strutture e linee irrigue; aiuole colorate con la coltura del giorno; misure.
// Questo file viene caricato solo la prima volta che apri la Mappa, così il resto dell'app parte veloce.
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import '@geoman-io/leaflet-geoman-free';
import '@geoman-io/leaflet-geoman-free/dist/leaflet-geoman.css';

import { FAM } from '../data/catalogo.js';
import { S, removeFeature, removeFeatures, saveFeature, saveFeatures } from '../store.js';
import { $, esc, num, uid } from '../util.js';
import { nice, pd, today } from '../logic/date.js';
import { BL, blockOf, lenOf, rot, secOf } from '../logic/rotazione.js';
import { activeOn } from '../logic/calendario.js';
import { area, bedSeries, fillBeds, length, longestSide, longestSideAzimuth, pointInPolygon, toLonLat, toXY } from '../logic/geo.js';
import { autoStep, contours, grid, stats } from '../logic/rilievo.js';
import { DTM_CREDIT, areaSlope, aspectName, elevations, fieldSlope, lineProfile, pointElevation, slopeFactor } from '../logic/dtm.js';
import { GPS_NOTE, accLevel, available as gpsAvailable, averagePosition, errorText, keepAwake, lastFix, makeTrack, onFix, startWatch, stopWatch, watching } from '../logic/gps.js';
import { TYPES } from '../data/catalogo.js';
import { openBed } from './campo.js';
import { nav } from '../nav.js';

/* ---------- Tipi di elemento ---------- */
// shape = strumento di disegno di Leaflet-Geoman
export const KINDS = {
  bed:       { label: 'Aiuola',        shape: 'Polygon', hint: 'Tocca gli angoli dell\'aiuola; per chiudere tocca di nuovo il primo punto (o premi Fine).' },
  sector:    { label: 'Settore',       shape: 'Polygon', hint: 'Tocca gli angoli del settore; per chiudere tocca il primo punto (o premi Fine).' },
  path:      { label: 'Camminamento',  shape: 'Polygon', hint: 'Disegna il contorno del camminamento; per chiudere tocca il primo punto (o premi Fine).' },
  hedge:     { label: 'Siepe',         shape: 'Line',    hint: 'Tocca i punti lungo la siepe; per finire tocca di nuovo l\'ultimo punto (o premi Fine).' },
  tree:      { label: 'Albero',        shape: 'Circle',  hint: 'Tocca il tronco, poi tocca il bordo della chioma. Il diametro si può correggere dopo.' },
  structure: { label: 'Struttura',     shape: 'Polygon', hint: 'Disegna il contorno (serra, capanno, cisterna…); per chiudere tocca il primo punto.' },
  drip:      { label: 'Linea irrigua', shape: 'Line',    hint: 'Tocca i punti lungo la linea; per finire tocca di nuovo l\'ultimo punto (o premi Fine).' },
  point:     { label: 'Punto',         shape: 'CircleMarker', hint: 'Tocca il punto sulla mappa (pozzetto, rubinetto, campione di suolo…).' },
  field:     { label: 'Campo (seminativo)', shape: 'Polygon', hint: 'Tocca gli angoli del campo; per chiudere tocca il primo punto (o premi Fine).' },
  orchard:   { label: 'Frutteto',      shape: 'Polygon', hint: 'Disegna il contorno del frutteto; per chiudere tocca il primo punto (o premi Fine).' },
  vineyard:  { label: 'Vigneto',       shape: 'Polygon', hint: 'Disegna il contorno del vigneto; per chiudere tocca il primo punto (o premi Fine).' },
  meadow:    { label: 'Prato / pascolo', shape: 'Polygon', hint: 'Disegna il contorno del prato; per chiudere tocca il primo punto (o premi Fine).' },
  plot:      { label: 'Perimetro dell\'orto (da riempire di aiuole)', shape: 'Polygon', hint: 'Tocca gli angoli del perimetro; per chiudere tocca il primo punto (o premi Fine). Poi scegli le misure delle aiuole.' },
  wood:      { label: 'Bosco',         shape: 'Polygon', hint: 'Disegna il contorno del bosco; per chiudere tocca il primo punto (o premi Fine).' },
};
const ORDER = ['plot', 'wood', 'meadow', 'field', 'orchard', 'vineyard', 'sector', 'path', 'structure', 'bed', 'hedge', 'drip', 'tree', 'point']; // dal basso verso l'alto
const ROWS = new Set(['orchard', 'vineyard']); // impianti a filari

/* ---------- Colori ---------- */
// I colori delle famiglie sono variabili CSS (var(--sol)…): la mappa ha bisogno del valore vero.
function famHex(f) {
  const c = FAM[f][1];
  const m = /var\((--[\w-]+)\)/.exec(c);
  return m ? getComputedStyle(document.documentElement).getPropertyValue(m[1]).trim() : c;
}
const ACC = '#e8643c';

function styleOf(f, selected) {
  const sel = selected ? { color: ACC, weight: 5 } : {};
  switch (f.kind) {
    case 'bed': {
      const b = +f.props?.bed;
      if (!b) return { color: '#ffffff', weight: 2, fillColor: '#ffffff', fillOpacity: .2, ...sel };
      const d = dateOf(), a = activeOn(b, d);
      // da lontano le aiuole sono strisce sottili: bordo più fine per far vedere il colore della coltura
      return { color: famHex(rot(blockOf(b), pd(d).getFullYear())), weight: map && map.getZoom() >= 20 ? 3 : 1, fillColor: a.length ? famHex(a[0].t.c.f) : '#ffffff', fillOpacity: a.length ? .8 : .2, ...sel };
    }
    case 'sector': return { color: '#ffffff', weight: 2, dashArray: '6 6', fill: false, ...sel };
    case 'path': return { color: '#b9a77d', weight: 1, fillColor: '#e0d3ae', fillOpacity: .6, ...sel };
    case 'structure': return { color: '#616161', weight: 2, fillColor: '#bdbdbd', fillOpacity: .7, ...sel };
    case 'hedge': return { color: '#2e7d32', weight: 7, opacity: .9, ...sel };
    case 'drip': return { color: '#1e88e5', weight: 3, ...sel };
    case 'tree': return { color: '#1b5e20', weight: 2, fillColor: '#43a047', fillOpacity: .5, ...sel };
    case 'point': return { color: '#ffffff', weight: 2, fillColor: '#8e24aa', fillOpacity: 1, radius: 7, ...sel };
    case 'plot': return { color: '#ffffff', weight: 3, dashArray: '2 6', fill: false, ...sel };
    case 'field': return { color: '#f9a825', weight: 2, fillColor: '#fdd835', fillOpacity: .25, ...sel };
    case 'orchard': return { color: '#c62828', weight: 2, fillColor: '#ef9a9a', fillOpacity: .3, ...sel };
    case 'vineyard': return { color: '#6a1b9a', weight: 2, fillColor: '#ce93d8', fillOpacity: .3, ...sel };
    case 'meadow': return { color: '#9ccc65', weight: 2, fillColor: '#c5e1a5', fillOpacity: .25, ...sel };
    case 'wood': return { color: '#1b5e20', weight: 2, fillColor: '#2e7d32', fillOpacity: .35, ...sel };
  }
  return sel;
}

/* ---------- Misure ---------- */
// Misure "in pianta" (come catasto e PAC) e "sul terreno" (lungo la pendenza).
// Aiuole senza pendenza propria usano la pendenza media delle aiuole del terreno (Impostazioni).
const slopeOf = f => (f.props?.slope != null ? +f.props.slope : f.kind === 'bed' && S.cfg.slope != null ? +S.cfg.slope : null);
const bedLen = f => +f.props?.len || longestSide(f.geom);
// lunghezza vera dell'aiuola: con la pendenza lungo il lato lungo (dal DTM) o, se manca, con la pendenza intera
const bedLenReal = f => bedLen(f) * slopeFactor(f.props?.slopeLen ?? slopeOf(f));
const dripOfBed = f => (+f.props?.drip || 0) * bedLen(f);
const dripOfBedReal = f => (+f.props?.drip || 0) * bedLenReal(f);
const areaReal = f => area(f.geom) * slopeFactor(slopeOf(f));
const lineReal = f => (f.props?.len3d ? +f.props.len3d : length(f.geom) * slopeFactor(slopeOf(f)));
function measureText(f) {
  const z = f.props?.z != null ? ` · quota ${num(f.props.z, 1)} m` : '';
  if (f.kind === 'tree') return `chioma di ${num(f.props?.diameter, 1)} m di diametro${f.props?.acc ? ` · posizione GPS ±${num(f.props.acc)} m` : ''}${z}`;
  if (f.geom.type === 'Point') return `${f.geom.coordinates[1].toFixed(6)}, ${f.geom.coordinates[0].toFixed(6)}${f.props?.acc ? ` · posizione GPS ±${num(f.props.acc)} m` : ''}${z}`;
  const p = slopeOf(f);
  if (f.geom.type === 'LineString') return `${num(length(f.geom), 1)} m in pianta${p ? ` · <b>${num(lineReal(f), 1)} m sul terreno</b>` : ''}`;
  const a = area(f.geom);
  const big = a >= 5000 ? ` (${num(a / 10000, 2)} ha)` : '';
  return `${num(a, 1)} m² in pianta${big}${p ? ` · <b>${num(areaReal(f), 1)} m² sul terreno</b>` : ''}`;
}
function slopeText(f) {
  const p = f.props || {}, s = slopeOf(f);
  if (s == null) return f.geom.type === 'Point' ? '' : 'Pendenza non indicata: misure in pianta (come terreno piano).';
  let t = p.slopeMax != null ? `Pendenza media <b>${num(s, 1)}%</b>, massima <b>${num(p.slopeMax, 1)}%</b>` : `Pendenza ${num(s, 1)}%`;
  if (p.slope == null && f.kind === 'bed') t += ' (media delle aiuole, da Impostazioni)';
  if (p.aspect != null) t += `, esposta a ${aspectName(p.aspect)}`;
  if (p.slopeLen != null) t += ` · lungo l'aiuola ${num(p.slopeLen, 1)}%`;
  if (p.zmin != null) t += ` · quota ${num(p.zmin, 1)}–${num(p.zmax, 1)} m`;
  if (p.src) t += ` · da ${p.src}`;
  return t;
}

// Calcolo dal DTM della Regione e salvataggio nell'elemento
async function dtmFor(f) {
  const g = f.geom, props = { ...f.props };
  for (const k of ['slope', 'aspect', 'slopeMax', 'slopeLen', 'zmin', 'zmax', 'len3d', 'z', 'src']) delete props[k];
  if (g.type === 'Point') Object.assign(props, await pointElevation(g.coordinates));
  else if (g.type === 'Polygon' || g.type === 'MultiPolygon') {
    const r = f.kind === 'bed' ? await areaSlope(g, longestSideAzimuth(g)) : await fieldSlope(g);
    delete r.n;
    Object.assign(props, r);
  } else Object.assign(props, await lineProfile(g));
  return { ...f, props };
}

/* ---------- Stato della schermata ---------- */
let map = null, group = null, layers = {}, logsLayer = null;
let selected = null;           // id dell'elemento selezionato
let drawingKind = null;        // tipo in disegno
let gen = null;                // generatore di serie: { origin, marker, preview }
const dateOf = () => $('#mapData').value || today();
const editing = () => map && (map.pm.globalEditModeEnabled() || map.pm.globalDragModeEnabled() || !!drawingKind);
const featById = id => S.features.find(f => f.id === id);

/* ---------- Avvio ---------- */
function initMap() {
  map = L.map('map', { maxZoom: 22, zoomControl: true });

  const esri = L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', {
    maxZoom: 22, maxNativeZoom: 19,
    attribution: 'Immagini satellitari: Source: Esri, Vantor, Earthstar Geographics, and the GIS User Community',
  });
  // L'ortofoto regionale (20 cm) non copre tutta la regione: la chiedo in PNG trasparente
  // e la metto sopra al satellite Esri, così dove manca si vede il satellite.
  const rer = L.tileLayer.wms('https://servizigis.regione.emilia-romagna.it/arcgis/services/public/RER2023_24_RGB/ImageServer/WMSServer', {
    layers: 'RER2023_24_RGB', format: 'image/png', version: '1.3.0', transparent: true, maxZoom: 22,
    attribution: 'Ortofoto 2023-24 © <a href="https://geoportale.regione.emilia-romagna.it/servizi/servizi-ogc/elenco-capabilities-dei-servizi-wms/cartografia-di-base/service-47" target="_blank" rel="noopener">Regione Emilia-Romagna</a>, <a href="https://creativecommons.org/licenses/by/4.0/deed.it" target="_blank" rel="noopener">CC BY 4.0</a>',
  });
  esri.addTo(map);
  const RER_NAME = 'Ortofoto Emilia-Romagna 2023-24 (dove disponibile)';
  if (localStorage.getItem('precihortus-ortofoto') !== 'no') rer.addTo(map);
  // Nomi di paesi e località + strade, trasparenti sopra le immagini (stesso server Esri del satellite).
  // Stanno sotto alle aiuole e ai campi disegnati, così non li coprono.
  map.createPane('nomi').style.zIndex = 350;
  const ref = s => L.tileLayer(`https://server.arcgisonline.com/ArcGIS/rest/services/Reference/${s}/MapServer/tile/{z}/{y}/{x}`, {
    pane: 'nomi', maxZoom: 22, maxNativeZoom: 19,
    attribution: 'Nomi e strade: Esri, HERE, Garmin, © OpenStreetMap contributors, and the GIS user community',
  });
  const nomi = L.layerGroup([ref('World_Transportation'), ref('World_Boundaries_and_Places')]);
  const NOMI_NAME = 'Nomi dei luoghi e strade';
  if (localStorage.getItem('precihortus-nomi') !== 'no') nomi.addTo(map);
  map.on('overlayadd overlayremove', e => { if (e.name === NOMI_NAME) localStorage.setItem('precihortus-nomi', e.type === 'overlayadd' ? 'si' : 'no'); });
  logsLayer = L.layerGroup();
  const LOGS_NAME = 'Registrazioni con posizione';
  if (localStorage.getItem('precihortus-registrazioni') === 'si') logsLayer.addTo(map);
  levelsLayer = L.layerGroup();
  const LEV_NAME = 'Linee di livello';
  if (localStorage.getItem('precihortus-livelli') !== 'no') levelsLayer.addTo(map);
  map.on('overlayadd overlayremove', e => { if (e.name === LEV_NAME) localStorage.setItem('precihortus-livelli', e.type === 'overlayadd' ? 'si' : 'no'); });
  L.control.layers({ 'Satellite Esri': esri }, { [NOMI_NAME]: nomi, [RER_NAME]: rer, [LEV_NAME]: levelsLayer, [LOGS_NAME]: logsLayer }, { collapsed: true }).addTo(map);
  map.on('overlayadd overlayremove', e => { if (e.name === LOGS_NAME) localStorage.setItem('precihortus-registrazioni', e.type === 'overlayadd' ? 'si' : 'no'); });
  map.on('overlayadd overlayremove', e => { if (e.name === RER_NAME) localStorage.setItem('precihortus-ortofoto', e.type === 'overlayadd' ? 'si' : 'no'); });
  L.control.scale({ imperial: false }).addTo(map);

  group = L.featureGroup().addTo(map);
  // livello per la mia posizione GPS, sopra a tutto (anche ai numeri delle aiuole)
  map.createPane('gps').style.zIndex = 660;

  map.attributionControl.addAttribution(DTM_CREDIT);
  map.on('moveend', () => localStorage.setItem(viewKey(), JSON.stringify({ c: map.getCenter(), z: map.getZoom() })));
  const lowZoom = () => map.getContainer().classList.toggle('lowzoom', map.getZoom() < 19);
  map.on('zoomend', () => { lowZoom(); restyle(); drawPlus(); }); lowZoom();

  // Disegno (Leaflet-Geoman), in italiano e senza la sua barra: usiamo i nostri pulsanti
  map.pm.setLang('it');
  map.pm.setGlobalOptions({ snappable: true, snapDistance: 15, allowSelfIntersection: false });
  map.on('pm:create', onCreate);
  map.on('pm:drawend', () => { drawingKind = null; $('#mapDrawing').hidden = true; redraw(); });

  map.on('click', e => {
    if (gen) { setOrigin([e.latlng.lng, e.latlng.lat]); return; }
    if (grp) { if (grp.placing) moveGroupTo([e.latlng.lng, e.latlng.lat]); return; }
    if (!editing()) select(null);
  });

  redraw();
  goToSite();
}

// Inquadratura di ogni terreno: l'ultima usata, altrimenti tutti i suoi elementi, altrimenti Bologna
let shownSite = null;
const viewKey = () => 'precihortus-vista-' + S.site;
function goToSite() {
  shownSite = S.site;
  let view = null;
  try { view = JSON.parse(localStorage.getItem(viewKey()) || (S.site === 's1' ? localStorage.getItem('precihortus-vista') : 'null')); } catch (e) { /* niente */ }
  if (view) map.setView(view.c, view.z);
  else if (S.features.length) fitAll();
  else map.setView([44.4949, 11.3426], 13);
}

/* ---------- Ricerca di un luogo per nome ---------- */
// Servizio Nominatim di OpenStreetMap. Regole d'uso (https://operations.osmfoundation.org/policies/nominatim/):
// una richiesta solo quando premi "Cerca" (niente suggerimenti mentre scrivi), al massimo una al secondo,
// risultati tenuti in memoria, citazione di OpenStreetMap. Si manda solo il testo che scrivi.
const OSM_CREDIT = 'Ricerca: <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">© OpenStreetMap</a> (Nominatim)';
const searchCache = new Map();
let lastSearch = 0;
async function searchPlace(e) {
  e.preventDefault();
  const q = $('#mapQ').value.trim();
  const box = $('#mapQRes');
  if (q.length < 2) return;
  box.hidden = false;
  let list = searchCache.get(q.toLowerCase());
  if (!list) {
    if (!navigator.onLine) { box.innerHTML = '<p class="warn">La ricerca dei luoghi ha bisogno della rete.</p>'; return; }
    if (Date.now() - lastSearch < 1100) await new Promise(r => setTimeout(r, 1100));
    lastSearch = Date.now();
    box.innerHTML = '<p class="muted">Cerco…</p>';
    const u = new URL('https://nominatim.openstreetmap.org/search');
    // in Italia, preferendo l'Emilia-Romagna (ma senza escludere il resto)
    u.search = new URLSearchParams({ q, format: 'jsonv2', limit: '6', countrycodes: 'it', viewbox: '9.19,45.14,12.76,43.73', 'accept-language': 'it' });
    try {
      const r = await fetch(u);
      if (!r.ok) throw new Error(r.status);
      list = (await r.json()).map(x => ({ name: x.name || x.display_name.split(',')[0], where: x.display_name, lat: +x.lat, lon: +x.lon, bb: x.boundingbox.map(Number) }));
      searchCache.set(q.toLowerCase(), list);
    } catch (err) {
      box.innerHTML = '<p class="warn">Ricerca non riuscita: riprova tra poco.</p>'; return;
    }
  }
  box.innerHTML = (list.length ? list.map((x, i) => `<button type="button" data-res="${i}">${esc(x.name)}<small>${esc(x.where)}</small></button>`).join('')
    : '<p class="muted">Nessun luogo trovato: prova con il nome del comune o della frazione.</p>') + `<p class="muted" style="font-size:12px">${OSM_CREDIT}</p>`;
  box.querySelectorAll('[data-res]').forEach(b => b.addEventListener('click', () => {
    const x = list[+b.dataset.res];
    const [s, n, w, e2] = x.bb; // sud, nord, ovest, est
    map.fitBounds([[s, w], [n, e2]], { maxZoom: 18 });
    box.hidden = true;
    $('#map').scrollIntoView({ behavior: 'smooth', block: 'start' });
  }));
}

// Pendenza dal DTM per tutti gli elementi del terreno che non ce l'hanno ancora
async function dtmAll() {
  const todo = S.features.filter(f => !f.props?.src || /ricalcola/.test(f.props.src));
  if (!todo.length) { $('#mapDtmMsg').textContent = 'Tutti gli elementi hanno già i valori del DTM.'; return; }
  if (!confirm(`Calcolo pendenza e quote dal DTM della Regione per ${todo.length} elementi (serve la rete). Le pendenze scritte a mano verranno sostituite. Procedo?`)) return;
  $('#mapDtm').disabled = true;
  let ok = 0, ko = 0;
  for (const f of todo) {
    $('#mapDtmMsg').textContent = `Calcolo ${ok + ko + 1} di ${todo.length}…`;
    try { saveFeature(await dtmFor(featById(f.id) || f)); ok++; } catch (e) { ko++; if (!navigator.onLine) break; }
  }
  $('#mapDtm').disabled = false;
  $('#mapDtmMsg').textContent = `Fatto: ${ok} elementi calcolati${ko ? `, ${ko} non riusciti (zona non coperta o rete assente)` : ''}. ${DTM_CREDIT}.`;
}

/* ---------- Disegno degli elementi ---------- */
function makeLayer(f) {
  const g = f.geom;
  if (f.kind === 'tree' && g.type === 'Point') return L.circle([g.coordinates[1], g.coordinates[0]], { radius: (+f.props?.diameter || 4) / 2 });
  if (g.type === 'Point') return L.circleMarker([g.coordinates[1], g.coordinates[0]], { radius: 7 });
  if (g.type === 'Polygon' || g.type === 'MultiPolygon') return L.polygon(L.GeoJSON.coordsToLatLngs(g.coordinates, g.type === 'Polygon' ? 1 : 2));
  if (g.type === 'LineString' || g.type === 'MultiLineString') return L.polyline(L.GeoJSON.coordsToLatLngs(g.coordinates, g.type === 'LineString' ? 0 : 1));
  return null;
}

function redraw() {
  if (!map) return;
  group.clearLayers(); layers = {};
  const list = [...S.features].sort((a, b) => ORDER.indexOf(a.kind) - ORDER.indexOf(b.kind));
  for (const f of list) {
    const ly = makeLayer(f); if (!ly) continue;
    ly.setStyle(styleOf(f, f.id === selected || !!grp?.ids.has(f.id)));
    if (f.kind === 'bed' && f.props?.bed) ly.bindTooltip(String(f.props.bed), { permanent: true, direction: 'center', className: 'bedlbl' });
    ly.on('click', e => { if (gen || editing()) return; L.DomEvent.stop(e); if (grp) { toggleInGroup(f); return; } select(f.id); $('#mapInfo').scrollIntoView({ behavior: 'smooth', block: 'nearest' }); });
    // Dopo una modifica di forma o uno spostamento, salvo la nuova geometria
    ly.on('pm:edit pm:dragend', () => updateGeom(f.id, ly));
    ly.addTo(group);
    layers[f.id] = ly;
  }
  drawZones();
  drawPlus();
  renderRelief();
  // Registrazioni del registro fatte con la posizione GPS
  logsLayer.clearLayers();
  for (const l of S.logs) {
    if (l.lat == null) continue;
    L.circleMarker([l.lat, l.lon], { radius: 6, color: '#fff', weight: 2, fillColor: '#1e88e5', fillOpacity: 1, pmIgnore: true })
      .bindPopup(`<b>${esc(TYPES[l.t]?.[0] || '')}</b> · ${nice(l.date)}${l.bed ? ' · aiuola ' + l.bed : ''}${l.q != null ? '<br>' + num(l.q, 2) + ' ' + (TYPES[l.t]?.[1] || '') : ''}${l.note ? '<br>' + esc(l.note) : ''}<br><span style="color:#777">GPS ±${num(l.acc)} m</span>`)
      .addTo(logsLayer);
  }
  renderFigs();
}

/* ---------- Zone (gruppi di aiuole con un'etichetta: "Precoci", "Tardive"…) ---------- */
// La zona è scritta in ogni aiuola (props.zone). Sulla mappa: un contorno colorato attorno
// alle aiuole della zona, con il nome, e una legenda. I colori delle aiuole restano quelli delle colture.
const ZCOL = ['#ff4081', '#00e5ff', '#ffea00', '#b388ff', '#ff9100', '#76ff03', '#ffffff', '#f50057'];
export const zonesOf = feats => [...new Set(feats.filter(f => f.kind === 'bed' && f.props?.zone).map(f => f.props.zone))].sort((a, b) => a.localeCompare(b, 'it'));
const zoneColor = z => ZCOL[zonesOf(S.features).indexOf(z) % ZCOL.length];
let zonesLayer = null, legend = null;


// Inviluppo convesso dei punti (algoritmo "monotone chain"), in metri
function hull(pts) {
  const p = [...pts].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const cr = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lo = [], up = [];
  for (const q of p) { while (lo.length > 1 && cr(lo.at(-2), lo.at(-1), q) <= 0) lo.pop(); lo.push(q); }
  for (const q of p.reverse()) { while (up.length > 1 && cr(up.at(-2), up.at(-1), q) <= 0) up.pop(); up.push(q); }
  return lo.slice(0, -1).concat(up.slice(0, -1));
}
function drawZones() {
  if (!zonesLayer) zonesLayer = L.layerGroup().addTo(map);
  zonesLayer.clearLayers();
  const zones = zonesOf(S.features);
  for (const z of zones) {
    const beds = S.features.filter(f => f.kind === 'bed' && f.props?.zone === z && f.geom.type === 'Polygon');
    const o = beds[0].geom.coordinates[0][0];
    const pts = beds.flatMap(f => f.geom.coordinates[0].map(p => toXY(o, p)));
    // un po' di margine (30 cm) attorno alle aiuole
    const cx = pts.reduce((s, p) => s + p[0], 0) / pts.length, cy = pts.reduce((s, p) => s + p[1], 0) / pts.length;
    const ring = hull(pts).map(([x, y]) => { const d = Math.hypot(x - cx, y - cy) || 1; return toLonLat(o, [x + (x - cx) / d * .3, y + (y - cy) / d * .3]); });
    L.polygon(ring.map(([lon, lat]) => [lat, lon]), { color: zoneColor(z), weight: 3, dashArray: '8 5', fill: false, interactive: false, pmIgnore: true })
      .bindTooltip(z, { permanent: true, direction: 'top', className: 'zonelbl', offset: [0, -4] }).addTo(zonesLayer);
  }
  if (legend) { legend.remove(); legend = null; }
  if (zones.length) {
    legend = L.control({ position: 'bottomleft' });
    legend.onAdd = () => {
      const d = L.DomUtil.create('div', 'zonelegend');
      d.innerHTML = '<b>Zone</b>' + zones.map(z => {
        const beds = S.features.filter(f => f.kind === 'bed' && f.props?.zone === z);
        return `<div><i style="border-color:${zoneColor(z)}"></i>${esc(z)} <span>(${beds.length})</span></div>`;
      }).join('');
      L.DomEvent.disableClickPropagation(d);
      return d;
    };
    legend.addTo(map);
  }
}

// Aggiorna solo i colori, senza ridisegnare (funziona anche durante le modifiche)
function restyle() {
  for (const [id, ly] of Object.entries(layers)) { const f = featById(id); if (f) ly.setStyle(styleOf(f, id === selected || !!grp?.ids.has(id))); }
}

function geomOf(ly) {
  if (ly instanceof L.Circle) {
    const c = ly.getLatLng();
    return { geom: { type: 'Point', coordinates: [c.lng, c.lat] }, diameter: Math.round(ly.getRadius() * 2 * 10) / 10 };
  }
  if (ly instanceof L.CircleMarker) { const c = ly.getLatLng(); return { geom: { type: 'Point', coordinates: [c.lng, c.lat] } }; }
  return { geom: ly.toGeoJSON().geometry };
}

function updateGeom(id, ly) {
  const f = featById(id); if (!f) return;
  const { geom, diameter } = geomOf(ly);
  const props = { ...f.props, ...(diameter ? { diameter } : {}) };
  // la forma è cambiata: i valori presi dal DTM non valgono più (la pendenza resta, va ricalcolata)
  if (props.src) { for (const k of ['len3d', 'zmin', 'zmax', 'z', 'slopeLen', 'aspect', 'slopeMax']) delete props[k]; props.src = 'forma cambiata: ricalcola'; }
  saveFeature({ ...f, geom, props });
  if (selected === id) renderInfo();
}

/* ---------- Nuovo elemento disegnato ---------- */
function nextBedNumber() {
  const used = new Set(S.features.filter(f => f.kind === 'bed').map(f => +f.props?.bed));
  for (let b = 1; b <= S.cfg.beds; b++) if (!used.has(b)) return b;
  return 0;
}

function onCreate(e) {
  const kind = drawingKind || $('#mapKind').value;
  const { geom, diameter } = geomOf(e.layer);
  map.removeLayer(e.layer); // lo ridisegno io con lo stile giusto
  const props = {};
  if (kind === 'bed') { props.bed = nextBedNumber(); props.drip = 2; }
  if (kind === 'tree') props.diameter = diameter || 4;
  const f = { id: 'm_' + uid(), kind, name: '', geom, props };
  selected = f.id;
  saveFeature(f);
  renderInfo();
  if (kind === 'plot') openFill(f.id);
}

function startDraw() {
  closeSeries(); closeGroup(); closeFill();
  stopModes();
  const kind = $('#mapKind').value;
  drawingKind = kind;
  map.pm.enableDraw(KINDS[kind].shape, { snappable: true, snapDistance: 15 });
  $('#mapHint').textContent = KINDS[kind].hint;
  $('#mapDrawing').hidden = false;
  select(null);
  drawPlus();
  $('#mapDrawing').scrollIntoView({ behavior: 'smooth', block: 'start' });
}

/* ---------- Modifica e spostamento ---------- */
function stopModes() {
  if (map.pm.globalEditModeEnabled()) map.pm.disableGlobalEditMode();
  if (map.pm.globalDragModeEnabled()) map.pm.disableGlobalDragMode();
  $('#mapEdit').textContent = 'Modifica forme';
  $('#mapMove').textContent = 'Sposta forme';
}
function toggleEdit() {
  const on = map.pm.globalEditModeEnabled();
  stopModes();
  if (!on) { closeSeries(); closeGroup(); select(null); map.pm.enableGlobalEditMode(); $('#mapEdit').textContent = 'Fine modifiche'; drawPlus(); }
  else redraw();
}
function toggleMove() {
  const on = map.pm.globalDragModeEnabled();
  stopModes();
  if (!on) { closeSeries(); closeGroup(); select(null); map.pm.enableGlobalDragMode(); $('#mapMove').textContent = 'Fine spostamento'; drawPlus(); }
  else redraw();
}

/* ---------- Scheda dell'elemento selezionato ---------- */
function select(id) {
  selected = id;
  if (map && !editing()) redraw();
  renderInfo();
}

function renderInfo() {
  const box = $('#mapInfo');
  const f = selected && featById(selected);
  if (!f) { box.hidden = true; return; }
  box.hidden = false;
  const k = KINDS[f.kind];
  let h = `<h2 style="font-size:26px">${esc(k.label)}${f.kind === 'bed' && f.props?.bed ? ' ' + f.props.bed : ''}${f.name ? ' · ' + esc(f.name) : ''}</h2>
  <p class="muted">${measureText(f)}${f.kind === 'bed' ? ` · lunga ${num(bedLen(f), 1)} m · ${num(dripOfBedReal(f), 1)} m di ala gocciolante${slopeOf(f) ? ' (lungo la pendenza)' : ''}` : ''}</p>
  ${slopeText(f) ? `<p class="muted" style="margin-top:-6px">${slopeText(f)}</p>` : ''}`;
  if (ROWS.has(f.kind) && +f.props?.rowGap > 0) {
    const A = areaReal(f), rows = A / +f.props.rowGap;
    h += `<p>Circa <b>${num(rows)} m di filari</b>${+f.props?.plantGap > 0 ? ` e <b>${num(rows / +f.props.plantGap)} piante</b> (sesto ${num(f.props.rowGap, 2)} × ${num(f.props.plantGap, 2)} m)` : ''}, calcolati dalla superficie${slopeOf(f) ? ' sul terreno' : ''}.</p>`;
  }
  if (f.kind === 'bed' && +f.props?.bed) {
    const b = +f.props.bed, d = dateOf(), y = pd(d).getFullYear(), a = activeOn(b, d);
    h += `<p>${f.props?.zone ? `Zona <b style="color:${zoneColor(f.props.zone)}">${esc(f.props.zone)}</b> · ` : ''}Settore ${secOf(b)} · blocco ${BL[blockOf(b)]} · nel ${y}: <b>${FAM[rot(blockOf(b), y)][0]}</b><br>
    Il ${nice(d)}: ${a.length ? a.map(x => `<b>${esc(x.p.crop)}${x.p.cv ? ' ' + esc(x.p.cv) : ''}</b> (raccolta ${nice(x.t.hs)} → ${nice(x.t.he)})`).join(', ') : 'libera'}</p>`;
    if (b > S.cfg.beds) h += `<p class="warn">Il piano ha solo ${S.cfg.beds} aiuole: aumenta il numero in Impostazioni.</p>`;
    const dup = S.features.filter(x => x.kind === 'bed' && +x.props?.bed === b).length;
    if (dup > 1) h += `<p class="warn">Sulla mappa ci sono ${dup} aiuole col numero ${b}.</p>`;
  }
  h += `<form id="fForm" class="row" style="margin-top:8px">
    <div><label for="fName">Nome (facoltativo)</label><input id="fName" value="${esc(f.name)}"></div>`;
  if (f.kind === 'bed') h += `<div><label for="fBed">Numero nel piano</label><input type="number" id="fBed" min="0" max="300" value="${+f.props?.bed || 0}"></div>
    <div><label for="fDrip">Ali gocciolanti</label><input type="number" id="fDrip" min="0" max="10" value="${+f.props?.drip || 0}"></div>`;
  if (f.kind === 'tree') h += `<div><label for="fDia">Diametro chioma (m)</label><input type="number" id="fDia" min="0.5" step="0.5" value="${+f.props?.diameter || 4}"></div>`;
  if (f.kind === 'field' || f.kind === 'meadow') h += `<div><label for="fCrop">Coltura</label><input id="fCrop" value="${esc(f.props?.crop || '')}" placeholder="${f.kind === 'field' ? 'es. frumento tenero' : 'es. medica, prato stabile'}"></div>`;
  if (ROWS.has(f.kind)) h += `<div><label for="fCrop">Specie e varietà</label><input id="fCrop" value="${esc(f.props?.crop || '')}" placeholder="${f.kind === 'vineyard' ? 'es. Lambrusco Grasparossa' : 'es. ciliegio, susino'}"></div>
    <div><label for="fRow">Distanza tra le file (m)</label><input type="number" id="fRow" min="0" step="0.1" value="${+f.props?.rowGap || ''}"></div>
    <div><label for="fPlant">Distanza sulla fila (m)</label><input type="number" id="fPlant" min="0" step="0.1" value="${+f.props?.plantGap || ''}"></div>`;
  if (f.geom.type !== 'Point') h += `<div><label for="fSlope">Pendenza (%)</label><input type="number" id="fSlope" min="0" max="200" step="0.1" value="${f.props?.slope ?? ''}" placeholder="${f.kind === 'bed' && S.cfg.slope != null ? 'media: ' + S.cfg.slope : 'piano'}"></div>`;
  h += `<div style="flex:0 0 auto"><button class="pri" type="submit">Salva</button></div></form>
  <div class="row" style="margin-top:8px">${f.geom.type === 'Polygon' && f.kind !== 'bed' ? '<button type="button" class="pri" id="fFill">Riempi di aiuole</button>' : ''}<button type="button" id="fDtm">⛰️ ${f.geom.type === 'Point' ? 'Quota' : 'Pendenza'} dal DTM della Regione</button>${f.kind === 'bed' && +f.props?.bed ? '<button type="button" id="fOpen">Apri nel piano</button>' : ''}<button type="button" id="fDel">Elimina</button></div>
  <p class="muted" id="fDtmMsg" style="font-size:13px">${f.props?.src ? DTM_CREDIT : ''}</p>`;
  box.innerHTML = h;
  $('#fDtm').addEventListener('click', async () => {
    $('#fDtm').disabled = true;
    $('#fDtmMsg').textContent = 'Chiedo le quote al servizio della Regione…';
    try {
      saveFeature(await dtmFor(featById(f.id) || f));
      renderInfo();
    } catch (e) {
      $('#fDtmMsg').innerHTML = `<span class="warn">Calcolo non riuscito: ${esc(e.message)}.</span>`;
      $('#fDtm').disabled = false;
    }
  });

  $('#fForm').addEventListener('submit', e => {
    e.preventDefault();
    const props = { ...f.props };
    if (f.kind === 'bed') { props.bed = Math.max(0, +$('#fBed').value | 0); props.drip = Math.max(0, +$('#fDrip').value || 0); }
    if (f.kind === 'tree') props.diameter = Math.max(.5, +$('#fDia').value || 4);
    if ($('#fCrop')) props.crop = $('#fCrop').value.trim();
    if ($('#fRow')) { props.rowGap = +$('#fRow').value || null; props.plantGap = +$('#fPlant').value || null; }
    if ($('#fSlope')) {
      const v = $('#fSlope').value === '' ? null : Math.max(0, +$('#fSlope').value);
      // pendenza scritta a mano: i valori del DTM che non corrispondono più li tolgo
      if (v !== (f.props?.slope ?? null)) { for (const k of ['aspect', 'slopeMax', 'slopeLen', 'len3d', 'src']) delete props[k]; }
      if (v == null) delete props.slope; else props.slope = v;
    }
    saveFeature({ ...f, name: $('#fName').value.trim(), props });
    renderInfo();
  });
  $('#fDel').addEventListener('click', () => {
    if (!confirm(`Eliminare questo elemento (${k.label.toLowerCase()}) dalla mappa?`)) return;
    selected = null; removeFeature(f.id); renderInfo();
  });
  $('#fOpen')?.addEventListener('click', () => openBed(+f.props.bed));
  $('#fFill')?.addEventListener('click', () => openFill(f.id));
}

/* ---------- Pendenze e linee di livello ---------- */
// Il rilievo (griglia di quote) resta sul dispositivo, uno per terreno: così si rivede anche senza rete.
const AREAS = new Set(['plot', 'field', 'orchard', 'vineyard', 'meadow', 'wood']);
const isPoly = f => f.geom.type === 'Polygon' || f.geom.type === 'MultiPolygon';
const reliefKey = () => 'precihortus-rilievo-' + S.site;
let levelsLayer = null, relief = null, reliefSite = null, reliefDrawn = '', reliefBusy = false;

// Area da rilevare: un elemento scelto, oppure tutto il terreno (campi, frutteti, prati, perimetri…
// più il contorno delle aiuole che stanno fuori da quelli)
function reliefGeoms(id) {
  if (id !== 'all') { const f = featById(id); return f && isPoly(f) ? [f.geom] : []; }
  const big = S.features.filter(f => AREAS.has(f.kind) && isPoly(f)).map(f => f.geom);
  const first = f => (f.geom.type === 'Polygon' ? f.geom.coordinates[0][0] : f.geom.coordinates[0][0][0]);
  const beds = S.features.filter(f => (f.kind === 'bed' || f.kind === 'sector') && isPoly(f) && !big.some(g => pointInPolygon(first(f), g)));
  if (beds.length) {
    const o = first(beds[0]);
    const pts = beds.flatMap(f => (f.geom.type === 'Polygon' ? f.geom.coordinates[0] : f.geom.coordinates.flatMap(p => p[0]))).map(p => toXY(o, p));
    const ring = hull(pts).map(p => toLonLat(o, p));
    if (ring.length > 2) big.push({ type: 'Polygon', coordinates: [[...ring, ring[0]]] });
  }
  return big;
}
const reliefSig = id => JSON.stringify(reliefGeoms(id));

function renderRelief() {
  if (reliefSite !== S.site) {
    reliefSite = S.site; relief = null; reliefDrawn = '';
    try { relief = JSON.parse(localStorage.getItem(reliefKey())); } catch (e) { /* niente */ }
    $('#rlEq').value = relief?.eq || '0';
    $('#rlMsg').textContent = '';
  }
  // menu delle aree
  const list = S.features.filter(f => AREAS.has(f.kind) && isPoly(f));
  const cur = $('#rlArea').value || relief?.id || 'all';
  const html = '<option value="all">Tutto il terreno</option>' + list.map((f, i) => `<option value="${esc(f.id)}">${esc(KINDS[f.kind].label.replace(/ \(.*/, ''))} ${esc(f.name || i + 1)} · ${num(area(f.geom))} m²</option>`).join('');
  if ($('#rlArea').innerHTML !== html) $('#rlArea').innerHTML = html;
  $('#rlArea').value = cur === 'all' || list.some(f => f.id === cur) ? cur : 'all';
  const none = !reliefGeoms('all').length;
  $('#rlGo').disabled = reliefBusy || none;
  // se la forma è cambiata il rilievo non vale più
  const old = relief && reliefSig(relief.id) !== relief.sig;
  const key = relief && !old ? relief.sig + relief.at + $('#rlEq').value : '';
  if (key && key === reliefDrawn) return;
  reliefDrawn = key;
  levelsLayer.clearLayers();
  if (!key) {
    $('#rlOut').innerHTML = none ? '<p class="muted">Disegna prima un campo, un perimetro o delle aiuole.</p>' : old ? '<p class="warn">Le forme sulla mappa sono cambiate: premi di nuovo Calcola.</p>' : '';
    return;
  }
  const geoms = JSON.parse(relief.sig), st = stats(relief.g, geoms);
  if (!st) { $('#rlOut').innerHTML = '<p class="warn">Area troppo piccola o stretta per una misura sensata.</p>'; return; }
  const eq = +$('#rlEq').value || autoStep(st.zmax - st.zmin), dec = eq < 0.5 ? 2 : eq < 1 ? 1 : 0;
  const lines = contours(relief.g, geoms, eq), levels = new Set(lines.map(l => l.m));
  const ll = l => l.map(([lon, lat]) => [lat, lon]), opt = { interactive: false, pmIgnore: true };
  const master = l => levels.size <= 5 || l.m % 5 === 0; // una linea ogni 5 è più grossa e ha la quota
  for (const l of lines) L.polyline(ll(l.line), { ...opt, color: '#000', weight: master(l) ? 5 : 3.5, opacity: .45 }).addTo(levelsLayer);
  for (const l of lines) L.polyline(ll(l.line), { ...opt, color: '#ffd180', weight: master(l) ? 2.6 : 1.4 }).addTo(levelsLayer);
  // quota scritta sul tratto più lungo di ogni linea grossa
  for (const m of levels) {
    const best = lines.filter(l => l.m === m).sort((a, b) => length({ type: 'LineString', coordinates: b.line }) - length({ type: 'LineString', coordinates: a.line }))[0];
    if (!master(best)) continue;
    const [lon, lat] = best.line[Math.floor(best.line.length / 2)];
    L.marker([lat, lon], { ...opt, icon: L.divIcon({ className: 'levlbl', html: `<span>${num(best.z, dec)}</span>`, iconSize: [0, 0] }) }).addTo(levelsLayer);
  }
  if (st.slopeMax >= 1) L.marker([st.at[1], st.at[0]], { ...opt, icon: L.divIcon({ className: 'levlbl max', html: `<span>▲ max ${num(st.slopeMax, 1)}%</span>`, iconSize: [0, 0] }) }).addTo(levelsLayer);
  $('#rlOut').innerHTML = `<div class="figs"><div class="fig"><b>${num(st.slope, 1)}%</b><span>pendenza media</span></div>
  <div class="fig"><b>${num(st.slopeMax, 1)}%</b><span>pendenza massima${st.slopeMax >= 1 ? ' (▲ sulla mappa)' : ''}</span></div>
  <div class="fig"><b>${num(st.zmax - st.zmin, 1)} m</b><span>dislivello, da ${num(st.zmin, 1)} a ${num(st.zmax, 1)} m di quota</span></div>
  ${st.aspect != null ? `<div class="fig"><b>${aspectName(st.aspect)}</b><span>verso dove scende</span></div>` : ''}</div>
  <p class="muted" style="font-size:13px">${lines.length ? `Linee di livello ogni ${num(eq, eq < 0.5 ? 2 : 1)} m.` : 'Nessuna linea: il terreno è più piatto della distanza scelta.'}${eq < 0.25 && lines.length ? ' Così fitte sono solo indicative: il rilievo ha una precisione di circa 10 cm.' : ''}
  Le pendenze sono misurate su tratti di circa ${num(Math.max(5, relief.g.step * 3))} m: scarpate e fossi più corti risultano meno ripidi del vero. Rilievo del ${nice(relief.at.slice(0, 10))} da ${esc(relief.g.src)}. ${DTM_CREDIT}.</p>`;
}

async function calcRelief() {
  const id = $('#rlArea').value, geoms = reliefGeoms(id), site = S.site;
  if (!geoms.length || reliefBusy) return;
  reliefBusy = true; $('#rlGo').disabled = true;
  $('#rlMsg').textContent = 'Chiedo le quote al servizio della Regione…';
  try {
    const sig = JSON.stringify(geoms), g = await grid(geoms, elevations);
    if (g.idx.length < 9) throw new Error('nessuna quota disponibile in questa zona');
    const r = { id, sig, at: new Date().toISOString(), eq: $('#rlEq').value, g };
    try { localStorage.setItem('precihortus-rilievo-' + site, JSON.stringify(r)); } catch (e) { /* memoria piena: vale finché l'app è aperta */ }
    if (site === S.site) {
      relief = r; $('#rlMsg').textContent = '';
      if (!map.hasLayer(levelsLayer)) levelsLayer.addTo(map);
      const b = L.latLngBounds(geoms.flatMap(x => (x.type === 'Polygon' ? x.coordinates[0] : x.coordinates.flatMap(p => p[0]))).map(([lon, lat]) => [lat, lon]));
      if (!editing()) map.fitBounds(b, { padding: [20, 20], maxZoom: 20 });
    }
  } catch (e) { if (site === S.site) $('#rlMsg').innerHTML = `<span class="warn">Calcolo non riuscito: ${esc(e.message)}.</span>`; }
  reliefBusy = false;
  renderRelief();
}
function initRelief() {
  $('#rlGo').addEventListener('click', calcRelief);
  $('#rlEq').addEventListener('input', () => {
    if (relief) { relief.eq = $('#rlEq').value; try { localStorage.setItem(reliefKey(), JSON.stringify(relief)); } catch (e) { /* pazienza */ } }
    renderRelief();
  });
}

/* ---------- Riepilogo misure ---------- */
function renderFigs() {
  const of = k => S.features.filter(f => f.kind === k);
  const sumA = l => l.reduce((s, f) => s + area(f.geom), 0);
  const sumL = l => l.reduce((s, f) => s + length(f.geom), 0);
  const beds = of('bed');
  const sumAR = l => l.reduce((s, f) => s + areaReal(f), 0);
  const sumLR = l => l.reduce((s, f) => s + lineReal(f), 0);
  const sloped = S.features.some(f => slopeOf(f));
  const dripBeds = beds.reduce((s, f) => s + dripOfBedReal(f), 0), dripLines = sumLR(of('drip'));
  const real = (l, a = true) => (sloped && l.some(f => slopeOf(f)) ? ` · ${num(a ? sumAR(l) : sumLR(l))} ${a ? 'm²' : 'm'} sul terreno` : '');
  const ha = l => { const a = sumA(l); return a >= 5000 ? `${num(a / 10000, 2)} ha` : `${num(a)} m²`; };
  const extra = ['field', 'orchard', 'vineyard', 'meadow', 'wood'].filter(k => of(k).length)
    .map(k => `<div class="fig"><b>${ha(of(k))}</b><span>${KINDS[k].label.toLowerCase()} (${of(k).length})${real(of(k))}</span></div>`).join('');
  $('#mapFigs').innerHTML = `${extra}
  <div class="fig"><b>${beds.length}</b><span>aiuole sulla mappa · ${num(sumA(beds))} m²${real(beds)}</span></div>
  <div class="fig"><b>${num(sumA(of('path')))} m²</b><span>camminamenti</span></div>
  <div class="fig"><b>${num(sumLR(of('hedge')))} m</b><span>di siepe${sloped ? ' (sul terreno)' : ''}</span></div>
  <div class="fig"><b>${num(dripBeds + dripLines)} m</b><span>ala gocciolante (${num(dripBeds)} nelle aiuole + ${num(dripLines)} disegnati)${sloped ? ', lungo la pendenza' : ''}</span></div>
  <div class="fig"><b>${of('tree').length}</b><span>alberi</span></div>
  <div class="fig"><b>${num(sumA(of('structure')))} m²</b><span>strutture</span></div>`;
}

function fitAll() {
  if (group && group.getLayers().length) map.fitBounds(group.getBounds(), { padding: [20, 20], maxZoom: 20 });
}

/* ---------- Generatore di serie di aiuole ---------- */
function openSeries() {
  closeFill(); closeGroup(); stopModes(); select(null);
  if (gen) return;
  gen = { origin: null, marker: null, preview: L.featureGroup().addTo(map) };
  $('#sW').value = S.cfg.wid; $('#sC').value = S.cfg.cor;
  $('#sFirst').value = nextBedNumber() || 1;
  $('#sL').value = lenOf(+$('#sFirst').value);
  $('#sN').value = Math.min(10, Math.max(1, S.cfg.beds - (+$('#sFirst').value) + 1));
  $('#mapSeries').hidden = false;
  const c = map.getCenter();
  setOrigin([c.lng, c.lat]);
  $('#mapSeries').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}
function closeSeries() {
  if (!gen) return;
  map.removeLayer(gen.preview);
  if (gen.marker) map.removeLayer(gen.marker);
  gen = null;
  $('#mapSeries').hidden = true;
}
function setOrigin(o) {
  gen.origin = o;
  if (gen.marker) map.removeLayer(gen.marker);
  gen.marker = L.circleMarker([o[1], o[0]], { radius: 8, color: '#fff', weight: 2, fillColor: ACC, fillOpacity: 1, pmIgnore: true }).addTo(map);
  previewSeries();
}
function seriesParams() {
  return {
    n: Math.max(1, Math.min(300, +$('#sN').value | 0)), width: Math.max(.1, +$('#sW').value || .75), length: Math.max(.5, +$('#sL').value || 10),
    corridor: Math.max(0, +$('#sC').value || 0), angle: ((+$('#sA').value || 0) % 360 + 360) % 360,
    first: Math.max(1, +$('#sFirst').value | 0), drip: Math.max(0, +$('#sDrip').value || 0), sectors: $('#sSec').checked,
  };
}
function buildSeries() {
  const p = seriesParams();
  const { beds, span } = bedSeries({ origin: gen.origin, ...p });
  const feats = beds.map((ring, i) => ({ id: 'm_' + uid() + i, kind: 'bed', name: '', geom: { type: 'Polygon', coordinates: [ring] }, props: { bed: p.first + i, len: p.length, wid: p.width, drip: p.drip } }));
  if (p.sectors) {
    // un settore ogni 5 aiuole, allineato ai settori del piano (aiuole 1-5, 6-10…)
    let i = 0;
    while (i < p.n) {
      const s = secOf(p.first + i);
      let j = i; while (j + 1 < p.n && secOf(p.first + j + 1) === s) j++;
      feats.push({ id: 'm_' + uid() + 's' + s, kind: 'sector', name: 'Settore ' + s, geom: { type: 'Polygon', coordinates: [span(i, j)] }, props: { sector: s } });
      i = j + 1;
    }
  }
  return { p, feats };
}
function previewSeries() {
  if (!gen) return;
  const { p, feats } = buildSeries();
  gen.preview.clearLayers();
  feats.forEach(f => L.polygon(L.GeoJSON.coordsToLatLngs(f.geom.coordinates, 1), { color: f.kind === 'sector' ? '#fff' : ACC, weight: 2, dashArray: '4 4', fill: f.kind === 'bed', fillOpacity: .15, interactive: false, pmIgnore: true }).addTo(gen.preview));
  const last = p.first + p.n - 1;
  const used = new Set(S.features.filter(f => f.kind === 'bed').map(f => +f.props?.bed));
  const dup = [];
  for (let b = p.first; b <= last; b++) if (used.has(b)) dup.push(b);
  const tot = p.n * p.width + (p.n - 1) * p.corridor;
  let msg = `Aiuole ${p.first}–${last}: occupano ${num(tot, 2)} × ${num(p.length, 1)} m (${num(tot * p.length)} m²), ${num(p.n * p.width * p.length)} m² coltivati.`;
  if (last > S.cfg.beds) msg += ` <span class="warn">Il piano ha solo ${S.cfg.beds} aiuole: aumenta il numero in Impostazioni.</span>`;
  // lunghezza diversa da quella del piano (Impostazioni) per qualche aiuola della serie
  const diff = [];
  for (let b = p.first; b <= Math.min(last, S.cfg.beds); b++) if (Math.abs(lenOf(b) - p.length) > 0.01) diff.push(b);
  if (diff.length) msg += ` <span class="warn">Nel piano ${diff.length === 1 ? `l'aiuola ${diff[0]} è lunga` : `le aiuole da ${diff[0]} a ${diff.at(-1)} sono lunghe`} ${[...new Set(diff.map(b => num(lenOf(b), 1)))].join(' e ')} m: crea una serie per ogni lunghezza.</span>`;
  if (dup.length) msg += ` <span class="warn">Sulla mappa ci sono già le aiuole ${dup.join(', ')}.</span>`;
  $('#sMsg').innerHTML = msg;
  $('#sAv').textContent = p.angle + '°';
}
function createSeries() {
  const { feats } = buildSeries();
  closeSeries();
  saveFeatures(feats);
  map.fitBounds(L.polygon(feats.flatMap(f => L.GeoJSON.coordsToLatLngs(f.geom.coordinates[0], 0))).getBounds(), { padding: [20, 20], maxZoom: 21 });
}

/* ---------- Riempi un perimetro di aiuole ---------- */
let fill = null; // { id, preview }
function openFill(id) {
  const f = featById(id); if (!f) return;
  closeSeries(); closeGroup(); stopModes();
  if (fill) closeFill();
  fill = { id, preview: L.featureGroup().addTo(map) };
  $('#fW').value = S.cfg.wid; $('#fC').value = S.cfg.cor; $('#fDrip').value = 2;
  $('#fFirst').value = nextBedNumber() || 1;
  $('#fA').value = Math.round(longestSideAzimuth(f.geom) ?? 0) % 180;
  $('#fZone').value = f.kind === 'plot' && f.name ? f.name : '';
  $('#fZoneList').innerHTML = zonesOf(S.features).map(z => `<option value="${esc(z)}">`).join('');
  $('#mapFill').hidden = false;
  previewFill();
  drawPlus();
  $('#mapFill').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}
function closeFill() {
  if (!fill) return;
  map.removeLayer(fill.preview);
  fill = null;
  $('#mapFill').hidden = true;
  drawPlus();
}
function fillParams() {
  const n = (sel, d) => ($(sel).value === '' ? d : Math.max(0, +$(sel).value));
  return {
    width: Math.max(.1, n('#fW', .75)), corridor: n('#fC', S.cfg.cor), margin: n('#fM', .5),
    angle: ((+$('#fA').value || 0) % 360 + 360) % 360, maxLen: n('#fMax', 0), cross: n('#fX', 1), minLen: Math.max(.5, n('#fMin', 2)),
    first: Math.max(1, +$('#fFirst').value | 0), drip: n('#fDrip', 2), zone: $('#fZone').value.trim(),
  };
}
function buildFill() {
  const f = featById(fill.id), p = fillParams();
  const res = f ? fillBeds(f.geom, p) : [];
  return { p, f, beds: res.map((x, i) => ({ id: 'm_' + uid() + i, kind: 'bed', name: '', geom: { type: 'Polygon', coordinates: [x.ring] },
    props: { bed: p.first + i, len: Math.round(x.len * 100) / 100, wid: p.width, drip: p.drip, ...(p.zone ? { zone: p.zone } : {}) } })) };
}
function previewFill() {
  if (!fill) return;
  const { p, f, beds } = buildFill();
  fill.preview.clearLayers();
  beds.forEach(b => L.polygon(L.GeoJSON.coordsToLatLngs(b.geom.coordinates, 1), { color: ACC, weight: 1.5, dashArray: '4 3', fillOpacity: .2, interactive: false, pmIgnore: true }).addTo(fill.preview));
  $('#fAv').textContent = p.angle + '°';
  if (!beds.length) { $('#fMsg').innerHTML = '<span class="warn">Con queste misure non ci sta nessuna aiuola: prova a ridurre margine, larghezza o lunghezza minima.</span>'; return; }
  const A = beds.reduce((s, b) => s + area(b.geom), 0), tot = area(f.geom);
  const L0 = beds.map(b => b.props.len), last = p.first + beds.length - 1;
  const used = new Set(S.features.filter(x => x.kind === 'bed').map(x => +x.props?.bed));
  const dup = beds.map(b => b.props.bed).filter(b => used.has(b));
  $('#fMsg').innerHTML = `<b>${beds.length} aiuole</b> (n. ${p.first}–${last}), lunghe da ${num(Math.min(...L0), 1)} a ${num(Math.max(...L0), 1)} m · ${num(A)} m² coltivati su ${num(tot)} m² del perimetro (${num(A / tot * 100)}%) · ${num(L0.reduce((s, l) => s + l, 0) * p.drip)} m di ala gocciolante.`
    + (last > S.cfg.beds ? ` <span class="warn">Il piano ha solo ${S.cfg.beds} aiuole: aumenta il numero in Impostazioni (almeno ${last}).</span>` : '')
    + (dup.length ? ` <span class="warn">Sulla mappa ci sono già le aiuole ${compactNums(dup)}.</span>` : '');
}
function createFill() {
  const { beds } = buildFill();
  if (!beds.length) return;
  closeFill();
  saveFeatures(beds);
  $('#mapDtmMsg').textContent = `Create ${beds.length} aiuole. Puoi modificarle tutte insieme con "Modifica in gruppo".`;
}

/* ---------- Settori senza aiuole ---------- */
// Un settore è "vuoto" se nessuna aiuola (escluse quelle in "without") ha il centro dentro di lui
function emptySectors(without = new Set()) {
  const centers = S.features.filter(f => f.kind === 'bed' && !without.has(f.id) && f.geom.type === 'Polygon').map(f => {
    const r = f.geom.coordinates[0].slice(0, -1);
    return [r.reduce((s, p) => s + p[0], 0) / r.length, r.reduce((s, p) => s + p[1], 0) / r.length];
  });
  return S.features.filter(f => f.kind === 'sector' && !centers.some(c => pointInPolygon(c, f.geom)));
}
function cleanSectors() {
  const list = emptySectors();
  if (!list.length) { $('#mapDtmMsg').textContent = 'Nessun settore vuoto.'; return; }
  if (!confirm(`Eliminare ${list.length} settori che non contengono aiuole?`)) return;
  removeFeatures(list.map(f => f.id));
  $('#mapDtmMsg').textContent = `Eliminati ${list.length} settori vuoti.`;
}

/* ---------- Serie di aiuole e pulsanti "+" alle estremità ---------- */
// Riconosco le serie: aiuole con stessa direzione e misure, affiancate una dopo l'altra.
// A ogni estremità compare un "+": toccandolo si aggiunge un'aiuola uguale in quella direzione.
let plusLayer = null;
function findSeries() {
  const beds = S.features.filter(f => f.kind === 'bed' && f.geom.type === 'Polygon');
  if (!beds.length) return [];
  const o = beds[0].geom.coordinates[0][0];
  const B = beds.map(f => {
    const r = f.geom.coordinates[0].slice(0, -1).map(p => toXY(o, p));
    const len = longestSide(f.geom), az = (longestSideAzimuth(f.geom) ?? 0) % 180, t = az * Math.PI / 180;
    return { f, c: [r.reduce((s, p) => s + p[0], 0) / r.length, r.reduce((s, p) => s + p[1], 0) / r.length], len, wid: len ? area(f.geom) / len : 0, az,
      u: [Math.sin(t), Math.cos(t)], v: [Math.cos(t), -Math.sin(t)] };
  });
  const parent = B.map((_, i) => i), find = i => (parent[i] === i ? i : (parent[i] = find(parent[i])));
  for (let i = 0; i < B.length; i++) for (let j = i + 1; j < B.length; j++) {
    const a = B[i], b = B[j];
    const da = Math.abs(a.az - b.az); if (Math.min(da, 180 - da) > 3) continue;
    if (Math.abs(a.len - b.len) > .5 || Math.abs(a.wid - b.wid) > .15) continue;
    const d = [b.c[0] - a.c[0], b.c[1] - a.c[1]];
    const along = Math.abs(d[0] * a.u[0] + d[1] * a.u[1]), across = Math.abs(d[0] * a.v[0] + d[1] * a.v[1]);
    if (along < 1 && across > a.wid * .9 && across < a.wid + 3) parent[find(i)] = find(j);
  }
  const groups = {};
  B.forEach((b, i) => (groups[find(i)] ||= []).push(b));
  return Object.values(groups).map(list => {
    const { v } = list[0];
    list.forEach(b => { b.pv = b.c[0] * v[0] + b.c[1] * v[1]; });
    list.sort((a, b) => a.pv - b.pv);
    const n = list.length;
    const step = n > 1 ? (list[n - 1].pv - list[0].pv) / (n - 1) : list[0].wid + S.cfg.cor;
    return { o, list, v, step };
  });
}
function drawPlus() {
  if (!map) return;
  if (!plusLayer) plusLayer = L.layerGroup().addTo(map);
  plusLayer.clearLayers();
  if (map.getZoom() < 18 || editing() || gen || fill || grp?.placing) return;
  for (const sr of findSeries()) {
    for (const side of [-1, 1]) {
      const end = side < 0 ? sr.list[0] : sr.list.at(-1);
      // a un terzo della lunghezza, per non coprire i numeri delle aiuole (che stanno al centro)
      const { u } = end, off = end.len * .3;
      const [lon, lat] = toLonLat(sr.o, [end.c[0] + sr.v[0] * sr.step * side + u[0] * off, end.c[1] + sr.v[1] * sr.step * side + u[1] * off]);
      L.marker([lat, lon], {
        icon: L.divIcon({ className: 'plusbtn', html: '+', iconSize: [34, 34] }),
        title: 'Aggiungi un\'aiuola uguale da questa parte', keyboard: true, pmIgnore: true, zIndexOffset: 500,
      }).on('click', e => { L.DomEvent.stop(e); addBedAt(sr, side); }).addTo(plusLayer);
    }
  }
}
function addBedAt(sr, side) {
  const end = side < 0 ? sr.list[0] : sr.list.at(-1);
  const dx = sr.v[0] * sr.step * side, dy = sr.v[1] * sr.step * side;
  const ring = end.f.geom.coordinates[0].map(p => { const [x, y] = toXY(sr.o, p); return toLonLat(sr.o, [x + dx, y + dy]); });
  // numero: quello dopo (o prima) dell'aiuola all'estremità, se libero; altrimenti il primo libero del piano
  const used = new Set(S.features.filter(f => f.kind === 'bed').map(f => +f.props?.bed));
  const nums = sr.list.map(b => +b.f.props?.bed).filter(Boolean);
  const grows = nums.length > 1 ? Math.sign(+sr.list.at(-1).f.props?.bed - +sr.list[0].f.props?.bed) || 1 : 1;
  let nb = +end.f.props?.bed ? +end.f.props.bed + side * grows : 0;
  if (!nb || nb < 1 || used.has(nb)) nb = nextBedNumber();
  const props = clearDtm({ ...end.f.props, bed: nb });
  const f = { id: 'm_' + uid(), kind: 'bed', name: '', geom: { type: 'Polygon', coordinates: [ring] }, props };
  saveFeature(f);
  if (grp) { grp.ids.add(f.id); renderGroup(); restyle(); }
  $('#mapDtmMsg').innerHTML = nb ? `Aggiunta l'aiuola ${nb}${nb > S.cfg.beds ? ` <span class="warn">(il piano ha solo ${S.cfg.beds} aiuole: aumenta il numero in Impostazioni)</span>` : ''}.` : '<span class="warn">Aggiunta un\'aiuola senza numero: il piano è pieno, aumenta il numero di aiuole in Impostazioni.</span>';
}

/* ---------- Modifica in gruppo delle aiuole ---------- */
// Tocchi le aiuole per sceglierle (o le scegli per numero), poi cambi tutte insieme:
// dati (ali, pendenza), numerazione, forma e misure, posizione e rotazione, eliminazione.
let grp = null; // { ids: Set, placing: bool }
const grpBeds = () => S.features.filter(f => grp?.ids.has(f.id) && f.kind === 'bed' && f.geom.type === 'Polygon');

function openGroup() {
  closeFill(); closeSeries(); stopModes(); select(null);
  if (drawingKind) map.pm.disableDraw();
  grp = { ids: new Set(), placing: false };
  $('#mapGroup').hidden = false;
  $('#gFrom').value = ''; $('#gTo').value = '';
  renderGroup(); restyle();
  $('#mapGroup').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}
function closeGroup() {
  if (!grp) return;
  grp = null;
  $('#mapGroup').hidden = true;
  map?.getContainer().classList.remove('placing');
  restyle();
}
function toggleInGroup(f) {
  if (f.kind !== 'bed') return;
  grp.ids.has(f.id) ? grp.ids.delete(f.id) : grp.ids.add(f.id);
  renderGroup(); restyle();
}
function pickRange() {
  const a = +$('#gFrom').value | 0, b = +$('#gTo').value | 0 || a;
  if (!a) { grp.ids = new Set(S.features.filter(f => f.kind === 'bed').map(f => f.id)); }
  else for (const f of S.features) if (f.kind === 'bed' && +f.props?.bed >= Math.min(a, b) && +f.props?.bed <= Math.max(a, b)) grp.ids.add(f.id);
  renderGroup(); restyle();
}

// Misure di una serie di aiuole (dalla geometria): centro, direzione, ordine di posizione
function groupShape(beds) {
  const o = beds[0].geom.coordinates[0][0];
  const info = beds.map(f => {
    const r = f.geom.coordinates[0].slice(0, -1).map(p => toXY(o, p));
    const c = [r.reduce((s, p) => s + p[0], 0) / r.length, r.reduce((s, p) => s + p[1], 0) / r.length];
    const L0 = longestSide(f.geom);
    return { f, c, len: L0, wid: L0 ? area(f.geom) / L0 : 0 };
  });
  // direzione della lunghezza: quella della prima aiuola (le altre le allineo a lei)
  const angle = Math.round(longestSideAzimuth(beds[0].geom) ?? 0);
  const t = angle * Math.PI / 180, u = [Math.sin(t), Math.cos(t)], v = [Math.cos(t), -Math.sin(t)];
  info.forEach(x => { x.pv = x.c[0] * v[0] + x.c[1] * v[1]; });
  info.sort((a, b) => a.pv - b.pv); // da sinistra a destra, guardando lungo l'aiuola
  const n = info.length, mean = k => info.reduce((s, x) => s + x[k], 0) / n;
  const center = [info.reduce((s, x) => s + x.c[0], 0) / n, info.reduce((s, x) => s + x.c[1], 0) / n];
  const width = mean('wid'), len = mean('len');
  const corridor = n > 1 ? Math.max(0, (info[n - 1].pv - info[0].pv) / (n - 1) - width) : S.cfg.cor;
  return { o, info, angle, u, v, center, width, len, corridor };
}

function renderGroup() {
  const beds = grpBeds();
  const nums = beds.map(f => +f.props?.bed).filter(Boolean).sort((a, b) => a - b);
  const A = beds.reduce((s, f) => s + area(f.geom), 0);
  $('#gInfo').innerHTML = beds.length
    ? `<b>${beds.length} aiuole scelte</b> (${nums.length ? 'n. ' + compactNums(nums) : 'senza numero'}) · ${num(A)} m²`
    : 'Nessuna aiuola scelta: <b>tocca le aiuole sulla mappa</b> (toccata di nuovo si toglie), oppure scegli per numero.';
  const zones = zonesOf(S.features);
  $('#gZonePick').innerHTML = '<option value="">Scegli una zona…</option>' + zones.map(z => `<option>${esc(z)}</option>`).join('');
  $('#gZonePick').parentElement.hidden = !zones.length;
  $('#gZoneList').innerHTML = zones.map(z => `<option value="${esc(z)}">`).join('');
  $('#gTools').hidden = !beds.length;
  if (!beds.length) return;
  const bz = [...new Set(beds.map(f => f.props?.zone || ''))];
  $('#gZone').value = bz.length === 1 ? bz[0] : '';
  const g = groupShape(beds);
  $('#gW').value = +g.width.toFixed(2); $('#gL').value = +g.len.toFixed(2);
  $('#gC').value = +g.corridor.toFixed(2); $('#gA').value = g.angle;
  $('#gFirst').value = nums[0] || nextBedNumber() || 1;
  $('#gDx').value = ''; $('#gDy').value = ''; $('#gRot').value = '';
  $('#gDrip').value = ''; $('#gSlope').value = '';
  $('#gMsg').textContent = '';
}
const compactNums = a => {
  const out = [];
  for (let i = 0; i < a.length; i++) { let j = i; while (j + 1 < a.length && a[j + 1] === a[j] + 1) j++; out.push(j > i ? `${a[i]}–${a[j]}` : a[i]); i = j; }
  return out.join(', ');
};
const clearDtm = props => { if (props.src) { for (const k of ['len3d', 'zmin', 'zmax', 'z', 'slopeLen', 'aspect', 'slopeMax']) delete props[k]; props.src = 'forma cambiata: ricalcola'; } return props; };
function groupDone(msg, list) {
  if (list) saveFeatures(list);
  renderGroup(); restyle();
  $('#gMsg').innerHTML = msg;
}

// Dati: ali gocciolanti e pendenza uguali per tutte (vuoto = non cambiare)
function applyData() {
  const dr = $('#gDrip').value, sl = $('#gSlope').value;
  if (dr === '' && sl === '') { $('#gMsg').textContent = 'Scrivi almeno un valore da cambiare.'; return; }
  const list = grpBeds().map(f => {
    const props = { ...f.props };
    if (dr !== '') props.drip = Math.max(0, +dr);
    if (sl !== '') { props.slope = Math.max(0, +sl); for (const k of ['aspect', 'slopeMax', 'slopeLen', 'len3d', 'src']) delete props[k]; }
    return { ...f, props };
  });
  groupDone(`Cambiate ${list.length} aiuole.`, list);
}
function clearSlope() {
  const list = grpBeds().map(f => { const props = { ...f.props }; for (const k of ['slope', 'aspect', 'slopeMax', 'slopeLen', 'len3d', 'zmin', 'zmax', 'src']) delete props[k]; return { ...f, props }; });
  groupDone(`Tolta la pendenza a ${list.length} aiuole: ora usano la pendenza media delle Impostazioni (o pianura).`, list);
}

// Numerazione in ordine di posizione (da sinistra a destra guardando lungo le aiuole)
function applyNumbers() {
  const beds = grpBeds();
  const g = groupShape(beds);
  const order = $('#gRev').checked ? [...g.info].reverse() : g.info;
  const first = Math.max(1, +$('#gFirst').value | 0);
  const others = new Set(S.features.filter(f => f.kind === 'bed' && !grp.ids.has(f.id)).map(f => +f.props?.bed));
  const nums = order.map((x, i) => first + i);
  const clash = nums.filter(b => others.has(b));
  if (clash.length && !confirm(`Fuori dalla selezione ci sono già le aiuole ${compactNums(clash)}: avrai due aiuole con lo stesso numero. Continuare?`)) return;
  const list = order.map((x, i) => ({ ...x.f, props: { ...x.f.props, bed: first + i } }));
  const last = first + list.length - 1;
  groupDone(`Rinumerate dalla ${first} alla ${last}.${last > S.cfg.beds ? ` <span class="warn">Il piano ha solo ${S.cfg.beds} aiuole: aumenta il numero in Impostazioni.</span>` : ''} Le colture del piano restano legate al numero: controlla in Campo.`, list);
}

// Forma e misure: ricostruisco le aiuole come una serie regolare, con lo stesso centro
function applyShape() {
  const beds = grpBeds();
  const g = groupShape(beds);
  const W = Math.max(.1, +$('#gW').value || g.width), Lh = Math.max(.5, +$('#gL').value || g.len);
  const C = Math.max(0, +$('#gC').value || 0), A = ((+$('#gA').value || 0) % 360 + 360) % 360;
  const n = beds.length, tot = n * W + (n - 1) * C;
  const t = A * Math.PI / 180, u = [Math.sin(t), Math.cos(t)], v = [Math.cos(t), -Math.sin(t)];
  const originXY = [g.center[0] - u[0] * Lh / 2 - v[0] * tot / 2, g.center[1] - u[1] * Lh / 2 - v[1] * tot / 2];
  const { beds: rings } = bedSeries({ origin: toLonLat(g.o, originXY), n, width: W, length: Lh, corridor: C, angle: A });
  // le aiuole mantengono l'ordine: la prima a sinistra resta la prima
  const list = g.info.map((x, i) => ({ ...x.f, geom: { type: 'Polygon', coordinates: [rings[i]] }, props: clearDtm({ ...x.f.props, len: Lh, wid: W }) }));
  groupDone(`Ridisegnate ${n} aiuole da ${num(Lh, 2)} × ${num(W, 2)} m, corridoio ${num(C, 2)} m, orientamento ${A}°. I settori non vengono spostati: se serve, sistemali con "Modifica forme".`, list);
}

// Spostamento (metri verso est e verso nord) e rotazione (gradi, senso orario) attorno al centro
function transform(dx, dy, rot) {
  const beds = grpBeds();
  const g = groupShape(beds);
  const t = -rot * Math.PI / 180, cs = Math.cos(t), sn = Math.sin(t);
  const mv = p => {
    const [x, y] = toXY(g.o, p), rx = x - g.center[0], ry = y - g.center[1];
    return toLonLat(g.o, [g.center[0] + rx * cs - ry * sn + dx, g.center[1] + rx * sn + ry * cs + dy]);
  };
  return beds.map(f => ({ ...f, geom: { type: 'Polygon', coordinates: f.geom.coordinates.map(r => r.map(mv)) }, props: clearDtm({ ...f.props }) }));
}
function applyMove() {
  const dx = +$('#gDx').value || 0, dy = +$('#gDy').value || 0, rot = +$('#gRot').value || 0;
  if (!dx && !dy && !rot) { $('#gMsg').textContent = 'Scrivi di quanti metri spostare o di quanti gradi ruotare.'; return; }
  const parts = [dx && `${num(Math.abs(dx), 2)} m verso ${dx > 0 ? 'est' : 'ovest'}`, dy && `${num(Math.abs(dy), 2)} m verso ${dy > 0 ? 'nord' : 'sud'}`, rot && `ruotate di ${num(rot, 1)}°`].filter(Boolean);
  groupDone(`Fatto: ${parts.join(', ')}.`, transform(dx, dy, rot));
}
function nudge(dx, dy, rot) { saveFeatures(transform(dx, dy, rot)); renderGroup(); restyle(); $('#gMsg').textContent = rot ? `Ruotate di ${rot}°.` : `Spostate di ${num(Math.hypot(dx, dy), 2)} m.`; }
function startPlacing() {
  grp.placing = true;
  map.getContainer().classList.add('placing');
  drawPlus();
  $('#gMsg').innerHTML = '<b>Tocca la mappa</b> nel punto dove vuoi il centro delle aiuole scelte.';
  $('#map').scrollIntoView({ behavior: 'smooth', block: 'center' });
}
function moveGroupTo(ll) {
  grp.placing = false;
  map.getContainer().classList.remove('placing');
  const beds = grpBeds(); if (!beds.length) return;
  const g = groupShape(beds), [x, y] = toXY(g.o, ll);
  groupDone('Aiuole spostate nel punto toccato.', transform(x - g.center[0], y - g.center[1], 0));
}

function deleteGroup() {
  const beds = grpBeds();
  if (!confirm(`Eliminare dalla mappa ${beds.length} aiuole? Le colture del piano e il registro restano (sono legati al numero dell'aiuola). I settori che restano senza aiuole vengono eliminati anch'essi.`)) return;
  const ids = new Set(beds.map(f => f.id));
  removeFeatures([...ids, ...emptySectors(ids).map(f => f.id)]);
  grp.ids.clear();
  renderGroup(); restyle();
  $('#gMsg').textContent = `Eliminate ${beds.length} aiuole dalla mappa.`;
}

// Zona: etichetta uguale per tutte le aiuole scelte
function applyZone() {
  const z = $('#gZone').value.trim();
  if (!z) { $('#gMsg').textContent = 'Scrivi il nome della zona (es. Precoci).'; return; }
  const list = grpBeds().map(f => ({ ...f, props: { ...f.props, zone: z } }));
  groupDone(`${list.length} aiuole nella zona "${esc(z)}".`, list);
}
function clearZone() {
  const list = grpBeds().map(f => { const props = { ...f.props }; delete props.zone; return { ...f, props }; });
  groupDone(`Tolta la zona a ${list.length} aiuole.`, list);
}
function pickZone() {
  const z = $('#gZonePick').value;
  if (!z) return;
  for (const f of S.features) if (f.kind === 'bed' && f.props?.zone === z) grp.ids.add(f.id);
  $('#gZonePick').value = '';
  renderGroup(); restyle();
}

function initGroup() {
  $('#gZoneSet').addEventListener('click', applyZone);
  $('#gZoneDel').addEventListener('click', clearZone);
  $('#gZonePick').addEventListener('change', pickZone);
  $('#mapGroupBtn').addEventListener('click', () => (grp ? closeGroup() : openGroup()));
  $('#gClose').addEventListener('click', closeGroup);
  $('#gPick').addEventListener('click', pickRange);
  $('#gNone').addEventListener('click', () => { grp.ids.clear(); renderGroup(); restyle(); });
  $('#gData').addEventListener('click', applyData);
  $('#gNoSlope').addEventListener('click', clearSlope);
  $('#gNum').addEventListener('click', applyNumbers);
  $('#gShape').addEventListener('click', applyShape);
  $('#gMove').addEventListener('click', applyMove);
  $('#gPlace').addEventListener('click', startPlacing);
  $('#gDel').addEventListener('click', deleteGroup);
  document.querySelectorAll('[data-nudge]').forEach(b => b.addEventListener('click', () => {
    const st = Math.max(.05, +$('#gStep').value || .5);
    const [dx, dy, r] = { n: [0, st, 0], s: [0, -st, 0], e: [st, 0, 0], o: [-st, 0, 0], ra: [0, 0, 1], rb: [0, 0, -1] }[b.dataset.nudge];
    nudge(dx, dy, r);
  }));
}

/* ---------- GPS ---------- */
const TRACK_KEY = 'precihortus-percorso'; // percorso in corso, salvato nel caso la pagina si chiuda
let me = null;            // { dot, circle } posizione sulla mappa
let followFirst = false;  // al primo fix centro la mappa
let rec = null;           // percorso in registrazione: { track, line }
let pending = null;       // geometria in attesa di essere salvata: { geom, acc, from: 'point'|'track' }
let busyPoint = false;

function gpsText(f) {
  const l = accLevel(f.acc);
  return `Precisione <span class="${l.cls}">±${num(f.acc)} m (${l.txt})</span>. ${GPS_NOTE}`;
}

function showMe(f) {
  const ll = [f.lat, f.lon];
  if (!me) {
    me = {
      circle: L.circle(ll, { radius: f.acc, color: '#1e88e5', weight: 1, fillColor: '#1e88e5', fillOpacity: .15, interactive: false, pmIgnore: true }).addTo(map),
      dot: L.circleMarker(ll, { radius: 8, color: '#fff', weight: 3, fillColor: '#1e88e5', fillOpacity: 1, interactive: false, pmIgnore: true, pane: 'gps' }).addTo(map),
    };
  } else { me.circle.setLatLng(ll).setRadius(f.acc); me.dot.setLatLng(ll); }
  if (followFirst) { followFirst = false; map.setView(ll, Math.max(map.getZoom(), 19)); }
}

function onGps(f, e) {
  if (e) { $('#gpsStatus').innerHTML = `<span class="warn">${esc(errorText(e))}</span>`; return; }
  showMe(f);
  if (!rec && !busyPoint) $('#gpsStatus').innerHTML = gpsText(f);
  if (rec) {
    if (rec.track.add(f)) {
      rec.line.addLatLng([f.lat, f.lon]);
      localStorage.setItem(TRACK_KEY, JSON.stringify(rec.track.pts));
    }
    renderRec(f);
  }
}

let offGps = null;
function gpsToggle() {
  if (watching()) {
    if (rec && !confirm('Stai registrando un percorso: spegnendo il GPS lo perdi. Spegnere?')) return;
    cancelRec(); offGps?.(); offGps = null; stopWatch();
    if (me) { map.removeLayer(me.dot); map.removeLayer(me.circle); me = null; }
    $('#gpsStatus').textContent = '';
  } else {
    if (!gpsAvailable()) { $('#gpsStatus').textContent = 'Questo browser non dà la posizione.'; return; }
    followFirst = true;
    offGps = onFix(onGps);
    startWatch();
    $('#gpsStatus').textContent = 'Cerco la posizione… (la prima volta il telefono chiede il permesso)';
  }
  gpsButtons();
}
function gpsButtons() {
  const on = watching();
  $('#gpsBtn').textContent = on ? 'Spegni GPS' : '📍 Attiva GPS';
  $('#gpsBtn').classList.toggle('pri', !on);
  ['#gpsCenter', '#gpsPoint', '#gpsTrack'].forEach(s => { $(s).hidden = !on || !!rec || !!pending; });
}

// Segna un punto: media delle posizioni per 10 secondi, stando fermi
async function gpsPoint() {
  busyPoint = true; gpsButtons(); $('#gpsPoint').hidden = true;
  await keepAwake(true);
  $('#gpsStatus').textContent = 'Stai fermo sul punto: misuro per 10 secondi…';
  try {
    const p = await averagePosition(10, (n, f) => { $('#gpsStatus').innerHTML = `Stai fermo sul punto: ${n} misure, ultima ±${num(f.acc)} m…`; });
    askSave({ geom: { type: 'Point', coordinates: [p.lon, p.lat] }, acc: p.acc, from: 'point' },
      `Punto misurato con ${p.n} letture. Precisione stimata <span class="${accLevel(p.acc).cls}">±${num(p.acc)} m</span>.`);
  } catch (e) {
    $('#gpsStatus').innerHTML = `<span class="warn">${esc(errorText(e))}</span>`;
  }
  busyPoint = false; keepAwake(false); gpsButtons();
}

// Percorso: tengo i punti mentre cammini
function startRec(saved) {
  rec = { track: makeTrack({ maxAcc: 20, minStep: 1.5 }), line: L.polyline([], { color: ACC, weight: 4, dashArray: '6 6', interactive: false, pmIgnore: true }).addTo(map) };
  (saved || []).forEach(f => { rec.track.pts.push(f); rec.line.addLatLng([f.lat, f.lon]); });
  $('#gpsRec').hidden = false;
  keepAwake(true);
  gpsButtons(); renderRec(lastFix());
}
function renderRec(f) {
  const pts = rec.track.pts;
  const len = length({ type: 'LineString', coordinates: pts.map(p => [p.lon, p.lat]) });
  $('#gpsRecInfo').innerHTML = `Registrazione in corso: <b>${pts.length} punti, ${num(len, 1)} m</b>${rec.track.skipped ? ` · ${rec.track.skipped} letture scartate perché imprecise` : ''}${f ? `<br>Precisione ora: <span class="${accLevel(f.acc).cls}">±${num(f.acc)} m</span>` : ''}<br><span class="muted">Cammina piano lungo l'elemento. Tieni lo schermo acceso e l'app aperta: se il telefono si blocca, il browser smette di ricevere il GPS.</span>`;
  $('#gpsStatus').textContent = '';
}
function endRec() {
  const pts = rec.track.pts.map(p => [p.lon, p.lat]);
  const acc = rec.track.pts.length ? Math.max(...rec.track.pts.map(p => p.acc)) : 0;
  cancelRec();
  if (pts.length < 2) { $('#gpsStatus').textContent = 'Percorso troppo corto: servono almeno 2 punti.'; gpsButtons(); return; }
  askSave({ geom: { type: 'LineString', coordinates: pts }, acc: Math.round(acc), from: 'track' },
    `Percorso di ${pts.length} punti, ${num(length({ type: 'LineString', coordinates: pts }), 1)} m (precisione peggiore ±${num(acc)} m). Se scegli un'area, il percorso viene chiuso tornando al punto di partenza.`);
}
function cancelRec() {
  if (!rec) return;
  map.removeLayer(rec.line);
  rec = null;
  localStorage.removeItem(TRACK_KEY);
  $('#gpsRec').hidden = true;
  keepAwake(false);
  gpsButtons();
}

// Scelta di cosa diventa il punto o il percorso
function askSave(p, info) {
  pending = p;
  const kinds = p.from === 'point' ? ['point', 'tree'] : ['hedge', 'drip', 'path', 'bed', 'sector', 'structure', 'field', 'orchard', 'vineyard', 'meadow', 'wood'];
  $('#gpsKind').innerHTML = kinds.map(k => `<option value="${k}">${KINDS[k].label}${p.from === 'track' && KINDS[k].shape === 'Polygon' ? ' (area)' : ''}</option>`).join('');
  $('#gpsName').value = '';
  $('#gpsSaveInfo').innerHTML = info;
  $('#gpsDiaBox').hidden = true;
  $('#gpsSave').hidden = false;
  $('#gpsStatus').textContent = '';
  gpsButtons();
  $('#gpsSave').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}
function savePending(e) {
  e.preventDefault();
  const kind = $('#gpsKind').value;
  let geom = pending.geom;
  if (geom.type === 'LineString' && KINDS[kind].shape === 'Polygon') {
    const c = geom.coordinates;
    if (c.length < 3) { $('#gpsSaveInfo').textContent = 'Per un\'area servono almeno 3 punti.'; return; }
    geom = { type: 'Polygon', coordinates: [[...c, c[0]]] };
  }
  const props = { acc: pending.acc, gps: true };
  if (kind === 'tree') props.diameter = Math.max(.5, +$('#gpsDia').value || 4);
  if (kind === 'bed') { props.bed = nextBedNumber(); props.drip = 2; }
  const f = { id: 'm_' + uid(), kind, name: $('#gpsName').value.trim(), geom, props };
  pending = null;
  $('#gpsSave').hidden = true;
  selected = f.id;
  saveFeature(f);
  renderInfo();
  gpsButtons();
  if (watching() && lastFix()) $('#gpsStatus').innerHTML = gpsText(lastFix());
}
function discardPending() {
  pending = null;
  $('#gpsSave').hidden = true;
  gpsButtons();
}

function initGps() {
  $('#gpsBtn').addEventListener('click', gpsToggle);
  $('#gpsCenter').addEventListener('click', () => { const f = lastFix(); if (f) map.setView([f.lat, f.lon], Math.max(map.getZoom(), 19)); });
  $('#gpsPoint').addEventListener('click', gpsPoint);
  $('#gpsTrack').addEventListener('click', () => startRec());
  $('#gpsRecEnd').addEventListener('click', endRec);
  $('#gpsRecCancel').addEventListener('click', () => { if (confirm('Annullare il percorso registrato?')) cancelRec(); });
  $('#gpsSave').addEventListener('submit', savePending);
  $('#gpsDiscard').addEventListener('click', discardPending);
  $('#gpsKind').addEventListener('input', () => { $('#gpsDiaBox').hidden = $('#gpsKind').value !== 'tree'; });
  // Il blocco dello schermo si perde quando l'app va in secondo piano: lo richiedo al ritorno
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && rec) keepAwake(true); });
  // Percorso rimasto a metà (pagina chiusa o ricaricata durante la registrazione)
  let saved = null;
  try { saved = JSON.parse(localStorage.getItem(TRACK_KEY)); } catch (e) { /* niente */ }
  if (saved?.length) {
    localStorage.removeItem(TRACK_KEY);
    const pts = saved.map(p => [p.lon, p.lat]);
    if (pts.length >= 2) askSave({ geom: { type: 'LineString', coordinates: pts }, acc: Math.round(Math.max(...saved.map(p => p.acc))), from: 'track' },
      `<b>C'è un percorso non salvato</b> di ${pts.length} punti (${num(length({ type: 'LineString', coordinates: pts }), 1)} m), interrotto prima della fine. Vuoi salvarlo?`);
  }
  gpsButtons();
}

/* ---------- Funzioni usate da main.js ---------- */
let started = false;
export function showMappa() {
  if (!started) {
    started = true;
    $('#mapData').value = today();
    $('#mapKind').innerHTML = Object.entries(KINDS).map(([k, v]) => `<option value="${k}">${v.label}</option>`).join('');
    $('#mapData').addEventListener('input', () => { if (!editing()) redraw(); renderInfo(); });
    $('#mapDraw').addEventListener('click', startDraw);
    $('#mapFinish').addEventListener('click', () => { if (!map.pm.finishDraw()) $('#mapHint').textContent = 'Servono ancora punti: per una linea almeno 2, per un\'area almeno 3.'; });
    $('#mapCancel').addEventListener('click', () => { map.pm.disableDraw(); });
    $('#mapEdit').addEventListener('click', toggleEdit);
    $('#mapMove').addEventListener('click', toggleMove);
    $('#mapFit').addEventListener('click', fitAll);
    $('#mapDtm').addEventListener('click', dtmAll);
    $('#mapClean').addEventListener('click', cleanSectors);
    $('#fClose').addEventListener('click', closeFill);
    $('#fCreate').addEventListener('click', createFill);
    ['#fW', '#fC', '#fM', '#fA', '#fMax', '#fX', '#fMin', '#fFirst', '#fDrip'].forEach(x => $(x).addEventListener('input', previewFill));
    $('#mapSearch').addEventListener('submit', searchPlace);
    $('#mapSeriesBtn').addEventListener('click', openSeries);
    initGroup();
    initRelief();
    $('#sClose').addEventListener('click', closeSeries);
    $('#sCreate').addEventListener('click', createSeries);
    $('#sFirst').addEventListener('input', () => { if (+$('#sFirst').value > 0) $('#sL').value = lenOf(+$('#sFirst').value); });
    ['#sN', '#sW', '#sL', '#sC', '#sA', '#sFirst', '#sDrip', '#sSec'].forEach(s => $(s).addEventListener('input', previewSeries));
    initMap();
    initGps();
  } else {
    map.invalidateSize();
  }
  if (nav.focusBed) {
    const f = S.features.find(x => x.kind === 'bed' && +x.props?.bed === nav.focusBed);
    nav.focusBed = null;
    if (f) { select(f.id); map.fitBounds(layers[f.id].getBounds(), { maxZoom: 21, padding: [40, 40] }); }
  }
}

// Chiamata dopo ogni modifica ai dati (anche quelle arrivate dalla sincronizzazione)
export function renderMappa() {
  if (!map) return;
  if (fill && !featById(fill.id)) closeFill(); else if (fill) previewFill();
  if (shownSite !== S.site) { // cambiato terreno
    if (drawingKind) map.pm.disableDraw();
    stopModes(); closeSeries(); closeGroup(); closeFill(); selected = null;
    redraw(); goToSite(); renderInfo();
    return;
  }
  if (!editing()) redraw(); else renderFigs();
  if (selected && !featById(selected)) selected = null;
  renderInfo();
}

// Quando si lascia la Mappa: chiudo disegni e modalità aperte
export function leaveMappa() {
  if (!map) return;
  if (drawingKind) map.pm.disableDraw();
  stopModes();
  closeSeries();
  closeGroup();
  closeFill();
  redraw();
}
