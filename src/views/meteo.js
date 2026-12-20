// Campo > "Meteo e irrigazione": tempo dei prossimi giorni, pioggia caduta, avvisi e acqua da dare alle aiuole.
import { C, FAM } from '../data/catalogo.js';
import { KC_SRC } from '../data/kc.js';
import { METEO_SRC, alerts, balance, locOf, vmax, weather } from '../logic/meteo.js';
import { S, saveSite } from '../store.js';
import { $, esc, num, status } from '../util.js';
import { add, nice, pd, today } from '../logic/date.js';
import { activeOn } from '../logic/calendario.js';

const GG = ['dom', 'lun', 'mar', 'mer', 'gio', 'ven', 'sab'];
let open = false;
const L = v => v >= 1000 ? num(v / 1000, 1) + ' m³' : num(v) + ' L';

export function renderMeteo() {
  const el = $('#meteoCard'); if (!el) return;
  const loc = locOf();
  if (!loc) {
    el.innerHTML = `<h2 style="font-size:24px">Meteo e irrigazione</h2><p class="muted">Per il meteo serve la posizione del terreno: disegna qualcosa nella <a href="#mappa">Mappa</a> oppure, se sei sul posto, usa la tua posizione.</p><div class="row"><button type="button" id="mtHere">Usa la mia posizione</button></div>`;
    return;
  }
  const w = weather();
  if (!w?.d) {
    el.innerHTML = `<h2 style="font-size:24px">Meteo e irrigazione</h2><p class="muted">${w?.err ? `Non riesco a scaricare il meteo (${esc(w.err)}): controlla la connessione.` : 'Scarico il meteo…'}</p>`;
    return;
  }
  const now = today(), k = Object.keys(w.d).sort();
  const next = k.filter(d => d >= now).slice(0, 7);
  const sumP = n => k.filter(d => d <= now && d > add(now, -n)).reduce((s, d) => s + (w.d[d].p || 0), 0);
  const fc = next.map(d => { const x = w.d[d], dt = pd(d); return `<div class="mtd"><b>${d === now ? 'oggi' : GG[dt.getDay()] + ' ' + dt.getDate()}</b><span>${num(x.tmin, 0)}° / ${num(x.tmax, 0)}°</span><span>${x.p >= 0.5 ? '💧 ' + num(x.p, 1) + ' mm' : '—'}</span></div>`; }).join('');
  const al = alerts(w).map(a => a.t === 'gelo'
    ? `<p class="warn">❄️ ${nice(a.d)}: minima ${num(a.v, 0)} °C.${a.crops.length ? ` Proteggi ${esc(a.crops.join(', '))} (tessuto non tessuto o tunnel).` : ''}</p>`
    : `<p class="warn">🌡️ ${nice(a.d)}: massima ${num(a.v, 0)} °C.${a.crops.length ? ' Irriga presto al mattino; ombreggia insalate e trapianti giovani.' : ''}</p>`).join('');
  // aiuole con colture in campo oggi
  const rows = [];
  for (let b = 1; b <= S.cfg.beds; b++) for (const { p } of activeOn(b, now)) {
    const r = balance(p, w); if (r) rows.push({ p, r });
  }
  const ord = { irriga: 0, presto: 1, pioggia: 2, ok: 3 };
  rows.sort((a, b) => ord[a.r.state] - ord[b.r.state] || b.r.D - a.r.D);
  const need = rows.filter(x => x.r.state === 'irriga');
  const word = { irriga: '<b class="warn">Irriga</b>', presto: 'Entro 2 giorni', pioggia: 'Aspetta: pioggia prevista', ok: 'Ok' };
  const tab = rows.length ? `<div class="scroll"><table class="stack"><thead><tr><th>Aiuola</th><th>Coltura</th><th>Stato</th><th>Acqua mancante</th><th>Consumo</th><th>Ultimi 7 giorni</th></tr></thead><tbody>${rows.map(({ p, r }) =>
    `<tr><td>${p.bed}</td><td><span class="lg" style="background:${C[p.crop] ? FAM[C[p.crop].f][1] : 'var(--mut)'}"></span> ${esc(p.crop)}</td><td>${word[r.state]}${r.state !== 'irriga' && isFinite(r.daysLeft) ? `<br><span class="muted">tra ~${num(r.daysLeft)} giorni</span>` : ''}</td>
    <td>${num(r.D, 0)} mm · <b>${L(r.liters)}</b></td><td>${num(r.etcNext, 1)} mm/giorno (Kc ${num(r.kc, 2)})</td><td>pioggia ${num(r.rain7, 0)} mm, irrigato ${num(r.irr7, 0)} mm</td></tr>`).join('')}</tbody></table></div>` : '<p class="muted">Nessuna coltura in campo oggi.</p>';
  const tex = S.sites.find(x => x.id === S.site)?.props?.soil?.tex;
  el.innerHTML = `<h2 style="font-size:24px">Meteo e irrigazione</h2>
  <div class="mtw">${fc}</div>
  <p class="muted" style="margin:6px 0">Pioggia caduta: ${num(sumP(7), 0)} mm negli ultimi 7 giorni, ${num(sumP(30), 0)} mm negli ultimi 30.</p>
  ${al}
  <div class="figs"><div class="fig"><b>${need.length}</b><span>aiuole da irrigare oggi</span></div><div class="fig"><b>${L(need.reduce((s, x) => s + x.r.liters, 0))}</b><span>acqua per farlo</span></div><div class="fig"><b>${vmax()} mm</b><span>massimo per irrigazione${tex ? '' : ' (terreno medio impasto: metti la tessitura in Concimazione)'}</span></div></div>
  <details ${open ? 'open' : ''} id="mtDet"><summary>Acqua aiuola per aiuola (${rows.length})</summary>${tab}
  <p class="muted" style="font-size:13px">Conto: ogni giorno la coltura consuma ET0 × Kc (evapotraspirazione di riferimento del modello meteo × coefficiente della coltura nella sua fase, ${esc(KC_SRC)}); la pioggia e le irrigazioni che registri nel Registro (litri ÷ superficie dell'aiuola) la rimettono. Quando l'acqua mancante arriva al volume massimo per un'irrigazione dei disciplinari ER (35 mm terreno sciolto, 45 medio impasto, 55 argilloso) è ora di irrigare con quei litri. ${rows.some(x => x.r.partial) ? 'Per le colture in campo da più di 3 mesi il conto parte da 92 giorni fa con il terreno ben bagnato. ' : ''}È una stima: con la goccia conviene dare volumi più piccoli e più spesso, e un tensiometro o la prova della mano restano il controllo migliore.</p></details>
  <p class="muted" style="font-size:12px;margin:6px 0 0">${esc(METEO_SRC)} · posizione ${loc.src === 'mappa' ? 'dal centro della mappa' : 'salvata'} (${num(loc.lat, 3)}, ${num(loc.lon, 3)}) · aggiornato ${new Date(w.at).toLocaleString('it-IT', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })} · <a href="https://open-meteo.com/" target="_blank" rel="noopener">Weather data by Open-Meteo.com</a></p>`;
}

export function initMeteo() {
  $('#meteoCard').addEventListener('click', e => {
    if (e.target.id !== 'mtHere') return;
    if (!navigator.geolocation) { status('Questo dispositivo non dà la posizione'); return; }
    status('Cerco la posizione…');
    navigator.geolocation.getCurrentPosition(pos => {
      const s = S.sites.find(x => x.id === S.site);
      if (s) saveSite({ ...s, props: { ...s.props, loc: { lat: pos.coords.latitude, lon: pos.coords.longitude } } });
      status(`Posizione salvata (precisione ${Math.round(pos.coords.accuracy)} m)`);
    }, () => status('Posizione non disponibile: controlla il permesso del browser'), { enableHighAccuracy: false, timeout: 15000 });
  });
  $('#meteoCard').addEventListener('toggle', e => { if (e.target.id === 'mtDet') open = e.target.open; }, true);
}
