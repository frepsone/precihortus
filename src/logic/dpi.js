// Controllo della rotazione aiuola per aiuola con le regole dei disciplinari regionali (data/dpi.js).
import { BOT, C, FAM } from '../data/catalogo.js';
import { DPI } from '../data/dpi.js';
import { S } from '../store.js';

export const botOf = n => BOT[n] || (C[n] ? FAM[C[n].f][0] : '');
// I cavoli contano come una specie sola, e così radicchi, cicorie e indivie, peperoni e peperoncini: è la stessa scheda
const sheet = n => DPI[n]?.doc || n;

// Avvisi per una coltura (anche non ancora nel piano) in base a quello che c'è prima e dopo nella stessa aiuola
// (next = false: guarda solo indietro, così nel controllo del piano ogni coppia compare una volta)
export function rotWarn(p, plants = S.plants, next = true) {
  const d = DPI[p.crop];
  if (!C[p.crop] || C[p.crop].f === 'per') return [];
  const seq = plants.filter(x => +x.bed === +p.bed && x.id !== p.id && C[x.crop]).concat(p)
    .sort((a, b) => a.date < b.date ? -1 : a.date > b.date ? 1 : 0);
  const i = seq.indexOf(p), out = [];
  const Y = x => +x.date.slice(0, 4);
  const same = x => sheet(x.crop) === sheet(p.crop);
  // 1. quanto tempo è passato dall'ultima volta
  let j = i - 1; while (j >= 0 && !same(seq[j])) j--;
  if (d?.y && j >= 0) {
    const years = Y(p) - Y(seq[j]) - 1, cyc = i - j - 1;
    // pomodoro: si può ripetere una volta, ma non tre di fila
    const rep = d.rist && cyc === 0 && !(j > 0 && same(seq[j - 1]));
    if (!rep && years < d.y && !(d.cy && cyc >= d.cy)) out.push(`${seq[j].crop} era già qui nel ${Y(seq[j])}. Regola: ${d.rot}`);
  }
  // 2. la coltura subito prima e quella subito dopo, se della stessa famiglia
  for (const [x, w] of [[seq[i - 1], 'prima'], [next && seq[i + 1], 'dopo']]) {
    if (!x || same(x) || botOf(x.crop) !== botOf(p.crop)) continue;
    if (d?.fam || DPI[x.crop]?.fam) out.push(`Subito ${w} c'è ${x.crop} (${Y(x)}), della stessa famiglia (${botOf(p.crop).toLowerCase()}): il disciplinare non lo ammette.`);
  }
  return out;
}

// Tutto il piano: una voce per ogni coltura con almeno un avviso
export const rotCheck = (plants = S.plants) => plants.map(p => ({ p, w: rotWarn(p, plants, false) })).filter(x => x.w.length);
