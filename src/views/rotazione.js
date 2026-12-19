// Tabella della rotazione (in Impostazioni): dei 5 blocchi per i prossimi 5 anni.
import { FAM } from '../data/catalogo.js';
import { $ } from '../util.js';
import { BL, bedsOf, rot } from '../logic/rotazione.js';

export function renderRot() {
  const y0 = new Date().getFullYear(); const ys = [0, 1, 2, 3, 4].map(i => y0 + i);
  let h = '<thead><tr><th>Blocco</th>' + ys.map(y => `<th>${y}</th>`).join('') + '</tr></thead><tbody>';
  for (let bl = 0; bl < 5; bl++) {
    h += `<tr><td><b>${BL[bl]}</b><br><span class="muted">aiuole ${bedsOf(bl).join(', ')}</span></td>` + ys.map(y => { const f = rot(bl, y); return `<td><span class="tag" style="background:${FAM[f][1]}">${FAM[f][0]}</span></td>`; }).join('') + '</tr>';
  }
  $('#rotTab').innerHTML = h + '</tbody>';
}
