// Schermata "Calendario": lavori dei prossimi 60 giorni più quelli della settimana scorsa.
import { FAM } from '../data/catalogo.js';
import { S } from '../store.js';
import { $, esc } from '../util.js';
import { add, fd, nice, pd, today } from '../logic/date.js';
import { ops, tl } from '../logic/calendario.js';

export function renderCal() {
  const t0 = add(today(), -7), t1 = add(today(), 60), td = today();
  const ev = [];
  S.plants.forEach(p => {
    const t = tl(p); if (!t) return; const f = t.c.f;
    if (t.viv) ev.push([t.viv, `Semina in vivaio: ${p.crop}`, p.bed, f]);
    ev.push([t.field, (t.c.m === 'T' ? 'Trapianto: ' : 'Semina diretta: ') + p.crop, p.bed, f]);
    ev.push([t.hs, 'Inizio raccolta: ' + p.crop, p.bed, f]);
    ops(t.c).forEach(x => ev.push([add(p.date, x[0]), x[1] + ' (' + p.crop + ')', p.bed, f, 1]));
    ev.push([t.he, 'Fine raccolta: trinciare i residui e preparare il sovescio o la coltura successiva (' + p.crop + ')', p.bed, f]);
  });
  const list = ev.filter(e => e[0] >= t0 && e[0] <= t1).sort((a, b) => a[0] < b[0] ? -1 : 1);
  if (!list.length) { $('#cal').innerHTML = '<p class="muted">Nessun lavoro in vista. Pianifica qualche coltura e il calendario si riempie da solo.</p>'; return; }
  let h = '', wk = '';
  list.forEach(e => {
    const d = pd(e[0]); const m = new Date(d); m.setDate(d.getDate() - ((d.getDay() + 6) % 7)); const k = fd(m);
    if (k !== wk) { wk = k; h += `<div class="wk"><h3>Settimana del ${nice(k)}</h3></div>`; }
    h += `<div class="ev${e[0] < td ? ' late' : ''}"><i style="background:${FAM[e[3]][1]}${e[4] ? ';border-radius:3px' : ''}"></i><span class="d">${nice(e[0])}</span><span>${esc(e[1])} · aiuola ${e[2]}${e[0] < td ? ' <span class="warn">già passato</span>' : ''}</span></div>`;
  });
  $('#cal').innerHTML = h;
}
