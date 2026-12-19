// Schermata "Mappa": immagine satellitare o ortofoto, disegno di aiuole, settori, camminamenti,
// siepi, alberi, strutture e linee irrigue; aiuole colorate con la coltura del giorno; misure.
// Questo file viene caricato solo la prima volta che apri la Mappa, così il resto dell'app parte veloce.
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import '@geoman-io/leaflet-geoman-free';
import '@geoman-io/leaflet-geoman-free/dist/leaflet-geoman.css';

import { FAM } from '../data/catalogo.js';
import { S, removeFeature, saveFeature, saveFeatures } from '../store.js';
import { $, esc, num, uid } from '../util.js';
import { nice, pd, today } from '../logic/date.js';
import { BL, blockOf, rot, secOf } from '../logic/rotazione.js';
import { activeOn } from '../logic/calendario.js';
import { area, bedSeries, length, longestSide } from '../logic/geo.js';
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
};
const ORDER = ['sector', 'path', 'structure', 'bed', 'hedge', 'drip', 'tree']; // dal basso verso l'alto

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
  }
  return sel;
}

/* ---------- Misure ---------- */
const bedLen = f => +f.props?.len || longestSide(f.geom);
const dripOfBed = f => (+f.props?.drip || 0) * bedLen(f);
function measureText(f) {
  if (f.kind === 'tree') return `chioma di ${num(f.props?.diameter, 1)} m di diametro`;
  if (f.geom.type === 'LineString') return `${num(length(f.geom), 1)} m`;
  return `${num(area(f.geom), 1)} m²`;
}

/* ---------- Stato della schermata ---------- */
let map = null, group = null, layers = {};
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
  L.control.layers({ 'Satellite Esri': esri }, { [RER_NAME]: rer }, { collapsed: true }).addTo(map);
  map.on('overlayadd overlayremove', e => { if (e.name === RER_NAME) localStorage.setItem('precihortus-ortofoto', e.type === 'overlayadd' ? 'si' : 'no'); });
  L.control.scale({ imperial: false }).addTo(map);

  group = L.featureGroup().addTo(map);

  // Inquadratura: l'ultima usata, altrimenti tutti gli elementi, altrimenti Bologna
  let view = null;
  try { view = JSON.parse(localStorage.getItem('precihortus-vista')); } catch (e) { /* niente */ }
  if (view) map.setView(view.c, view.z);
  else map.setView([44.4949, 11.3426], 13);
  map.on('moveend', () => localStorage.setItem('precihortus-vista', JSON.stringify({ c: map.getCenter(), z: map.getZoom() })));
  const lowZoom = () => map.getContainer().classList.toggle('lowzoom', map.getZoom() < 19);
  map.on('zoomend', () => { lowZoom(); restyle(); }); lowZoom();

  // Disegno (Leaflet-Geoman), in italiano e senza la sua barra: usiamo i nostri pulsanti
  map.pm.setLang('it');
  map.pm.setGlobalOptions({ snappable: true, snapDistance: 15, allowSelfIntersection: false });
  map.on('pm:create', onCreate);
  map.on('pm:drawend', () => { drawingKind = null; $('#mapDrawing').hidden = true; redraw(); });

  map.on('click', e => {
    if (gen) { setOrigin([e.latlng.lng, e.latlng.lat]); return; }
    if (!editing()) select(null);
  });

  redraw();
  if (!view && S.features.length) fitAll();
}

/* ---------- Disegno degli elementi ---------- */
function makeLayer(f) {
  const g = f.geom;
  if (f.kind === 'tree' && g.type === 'Point') return L.circle([g.coordinates[1], g.coordinates[0]], { radius: (+f.props?.diameter || 4) / 2 });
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
    ly.setStyle(styleOf(f, f.id === selected));
    if (f.kind === 'bed' && f.props?.bed) ly.bindTooltip(String(f.props.bed), { permanent: true, direction: 'center', className: 'bedlbl' });
    ly.on('click', e => { if (gen || editing()) return; L.DomEvent.stop(e); select(f.id); $('#mapInfo').scrollIntoView({ behavior: 'smooth', block: 'nearest' }); });
    // Dopo una modifica di forma o uno spostamento, salvo la nuova geometria
    ly.on('pm:edit pm:dragend', () => updateGeom(f.id, ly));
    ly.addTo(group);
    layers[f.id] = ly;
  }
  renderFigs();
}

// Aggiorna solo i colori, senza ridisegnare (funziona anche durante le modifiche)
function restyle() {
  for (const [id, ly] of Object.entries(layers)) { const f = featById(id); if (f) ly.setStyle(styleOf(f, id === selected)); }
}

function geomOf(ly) {
  if (ly instanceof L.Circle) {
    const c = ly.getLatLng();
    return { geom: { type: 'Point', coordinates: [c.lng, c.lat] }, diameter: Math.round(ly.getRadius() * 2 * 10) / 10 };
  }
  return { geom: ly.toGeoJSON().geometry };
}

function updateGeom(id, ly) {
  const f = featById(id); if (!f) return;
  const { geom, diameter } = geomOf(ly);
  saveFeature({ ...f, geom, props: diameter ? { ...f.props, diameter } : f.props });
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
}

function startDraw() {
  closeSeries();
  stopModes();
  const kind = $('#mapKind').value;
  drawingKind = kind;
  map.pm.enableDraw(KINDS[kind].shape, { snappable: true, snapDistance: 15 });
  $('#mapHint').textContent = KINDS[kind].hint;
  $('#mapDrawing').hidden = false;
  select(null);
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
  if (!on) { closeSeries(); select(null); map.pm.enableGlobalEditMode(); $('#mapEdit').textContent = 'Fine modifiche'; }
  else redraw();
}
function toggleMove() {
  const on = map.pm.globalDragModeEnabled();
  stopModes();
  if (!on) { closeSeries(); select(null); map.pm.enableGlobalDragMode(); $('#mapMove').textContent = 'Fine spostamento'; }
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
  <p class="muted">${measureText(f)}${f.kind === 'bed' ? ` · lunga ${num(bedLen(f), 1)} m · ${num(dripOfBed(f), 1)} m di ala gocciolante` : ''}</p>`;
  if (f.kind === 'bed' && +f.props?.bed) {
    const b = +f.props.bed, d = dateOf(), y = pd(d).getFullYear(), a = activeOn(b, d);
    h += `<p>Settore ${secOf(b)} · blocco ${BL[blockOf(b)]} · nel ${y}: <b>${FAM[rot(blockOf(b), y)][0]}</b><br>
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
  h += `<div style="flex:0 0 auto"><button class="pri" type="submit">Salva</button></div></form>
  <div class="row" style="margin-top:8px">${f.kind === 'bed' && +f.props?.bed ? '<button type="button" id="fOpen">Apri nel piano</button>' : ''}<button type="button" id="fDel">Elimina</button></div>`;
  box.innerHTML = h;

  $('#fForm').addEventListener('submit', e => {
    e.preventDefault();
    const props = { ...f.props };
    if (f.kind === 'bed') { props.bed = Math.max(0, +$('#fBed').value | 0); props.drip = Math.max(0, +$('#fDrip').value || 0); }
    if (f.kind === 'tree') props.diameter = Math.max(.5, +$('#fDia').value || 4);
    saveFeature({ ...f, name: $('#fName').value.trim(), props });
    renderInfo();
  });
  $('#fDel').addEventListener('click', () => {
    if (!confirm(`Eliminare questo elemento (${k.label.toLowerCase()}) dalla mappa?`)) return;
    selected = null; removeFeature(f.id); renderInfo();
  });
  $('#fOpen')?.addEventListener('click', () => openBed(+f.props.bed));
}

/* ---------- Riepilogo misure ---------- */
function renderFigs() {
  const of = k => S.features.filter(f => f.kind === k);
  const sumA = l => l.reduce((s, f) => s + area(f.geom), 0);
  const sumL = l => l.reduce((s, f) => s + length(f.geom), 0);
  const beds = of('bed');
  const dripBeds = beds.reduce((s, f) => s + dripOfBed(f), 0), dripLines = sumL(of('drip'));
  $('#mapFigs').innerHTML = `
  <div class="fig"><b>${beds.length}</b><span>aiuole sulla mappa · ${num(sumA(beds))} m²</span></div>
  <div class="fig"><b>${num(sumA(of('path')))} m²</b><span>camminamenti</span></div>
  <div class="fig"><b>${num(sumL(of('hedge')))} m</b><span>di siepe</span></div>
  <div class="fig"><b>${num(dripBeds + dripLines)} m</b><span>ala gocciolante (${num(dripBeds)} nelle aiuole + ${num(dripLines)} disegnati)</span></div>
  <div class="fig"><b>${of('tree').length}</b><span>alberi</span></div>
  <div class="fig"><b>${num(sumA(of('structure')))} m²</b><span>strutture</span></div>`;
}

function fitAll() {
  if (group && group.getLayers().length) map.fitBounds(group.getBounds(), { padding: [20, 20], maxZoom: 20 });
}

/* ---------- Generatore di serie di aiuole ---------- */
function openSeries() {
  stopModes(); select(null);
  if (gen) return;
  gen = { origin: null, marker: null, preview: L.featureGroup().addTo(map) };
  $('#sW').value = S.cfg.wid; $('#sL').value = S.cfg.len;
  $('#sFirst').value = nextBedNumber() || 1;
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
    $('#mapSeriesBtn').addEventListener('click', openSeries);
    $('#sClose').addEventListener('click', closeSeries);
    $('#sCreate').addEventListener('click', createSeries);
    ['#sN', '#sW', '#sL', '#sC', '#sA', '#sFirst', '#sDrip', '#sSec'].forEach(s => $(s).addEventListener('input', previewSeries));
    initMap();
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
  redraw();
}
