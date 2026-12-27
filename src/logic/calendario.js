// Calcolo di vivaio, trapianto, raccolta e lavorazioni del terreno per ogni coltura.
import { C } from '../data/catalogo.js';
import { CV } from '../data/cultivar.js';
import { S } from '../store.js';
import { add, doy } from './date.js';

export const cvOf = (crop, name) => (CV[crop] || []).find(x => x[0] === name);
export const hasCyc = v => v && v[4] != null;

// Finestra di trapianto (a, b) e raccolta stimata (ha, hb) di una cultivar, in giorni dell'anno
export function cvWin(c, v) {
  if (!v || v[2] == null) return null;
  const a = doy(v[2]), b = doy(v[3]);
  return { a, b, ha: a + (hasCyc(v) ? v[4] : c.g), hb: b + (hasCyc(v) ? v[5] : c.g) + c.w };
}

// Tempi di una coltura pianificata: vivaio, messa in campo, inizio e fine raccolta
export function tl(p) {
  const c = C[p.crop]; if (!c) return null;
  const v = p.cv ? cvOf(p.crop, p.cv) : null;
  const g = hasCyc(v) ? Math.round((v[4] + v[5]) / 2) : c.g;
  const hs = add(p.date, g);
  return { c, viv: c.m === 'T' ? add(p.date, -c.v) : null, field: p.date, hs, he: add(hs, c.w) };
}

// Colture presenti in un'aiuola in una certa data
export const activeOn = (bed, d) => S.plants.filter(p => +p.bed === bed).map(p => ({ p, t: tl(p) })).filter(x => x.t && x.t.field <= d && d <= x.t.he);

// Ali gocciolanti: non si chiedono, si ricavano dalle file della coltura (1 fila = 1 ala, 2 o più file = 2 ali).
// Se per una specie non va bene, si corregge nel catalogo colture (c.ali).
export const dripOf = c => c.ali ?? (c.file > 1 ? 2 : 1);
export const dripTxt = n => n === 1 ? '1 ala gocciolante' : `${n} ali gocciolanti`;
// Ali di un'aiuola in un anno: quante ne servono alla coltura che ne vuole di più (0 = nessuna coltura)
export const bedDrip = (bed, y) => Math.max(0, ...S.plants.filter(p => +p.bed === bed).map(tl).filter(t => t && t.field.slice(0, 4) <= String(y) && t.he.slice(0, 4) >= String(y)).map(t => dripOf(t.c)));

// Lavorazioni: giorni rispetto alla data di semina/trapianto in campo (negativi = prima)
const PAC = new Set(['Pomodoro', 'Peperone', 'Melanzana', 'Zucchina', 'Cetriolo', 'Zucca', 'Melone', 'Peperoncino', 'Anguria', 'Ocra', 'Batata']);
const TUB = new Set(['Patata', 'Aglio']);
const CAV = [[25, 'Leggera rincalzatura']];
export const EXTRA = {Pomodoro:[[3,'Posa dei tutori'],[20,'Prima legatura e sfemminellatura'],[40,'Legatura e sfemminellatura (poi ogni 7-10 giorni)']],
Peperone:[[25,'Tutoraggio leggero con fili o paletti']],Melanzana:[[25,'Tutoraggio']],Cetriolo:[[10,'Montaggio della rete di sostegno']],
Patata:[[20,'Prima rincalzatura'],[40,'Seconda rincalzatura']],Porro:[[40,'Rincalzatura'],[70,'Seconda rincalzatura per imbianchire il fusto']],
'Cavolo cappuccio':CAV,Broccolo:CAV,Cavolfiore:[...CAV,[65,'Coprire i corimbi con le foglie']],'Cavolo nero':CAV,
Fagiolino:[[20,'Leggera rincalzatura']],Pisello:[[12,'Posa di rete o rametti di sostegno']],Fava:[[30,'Rincalzatura'],[80,'Cimatura degli apici contro gli afidi']],
Carota:[[25,'Diradamento a 4-5 cm']],Verza:CAV,'Cavoletti di Bruxelles':[...CAV,[60,'Sfogliatura delle foglie basse']],Finocchio:[[25,'Rincalzatura per imbianchire']],'Mais dolce':[[25,'Rincalzatura']],Batata:[[30,'Sollevare i tralci per evitare radicazioni secondarie']],Cardo:[[120,'Legatura e imbianchimento']],Barbabietola:[[20,'Diradamento a 8-10 cm']],Bietola:[[20,'Diradamento']]};

export function ops(c) {
  const n = dripOf(c), ala = n ? 'Stesura di ' + dripTxt(n) : '', telo = PAC.has(c.n) ? 'telo pacciamante' : '';
  const o = [[-28, 'Lavorazione principale: decompattare senza rivoltare (grelinette o ripuntatore)'], [-21, 'Concimazione di fondo: distribuire e incorporare compost o letame maturo']];
  if (c.m === 'T') { o.push([-7, 'Affinamento del letto (erpice o rastrello)']); if (ala || telo) o.push([-2, ala ? ala + (telo && ' e ' + telo) : 'Stesura ' + telo]); }
  else if (TUB.has(c.n)) { o.push([-7, 'Affinamento del letto'], [-1, 'Assolcatura per la messa a dimora']); }
  else { o.push([-14, 'Falsa semina: preparare e irrigare il letto per far nascere le infestanti'], [-2, (c.n === 'Carota' ? 'Pirodiserbo o p' : 'P') + 'assaggio superficiale (2-3 cm) per eliminare le infestanti nate']); if (ala) o.push([-1, ala]); }
  if (!PAC.has(c.n)) o.push([c.m === 'T' ? 14 : 20, 'Sarchiatura'], [c.m === 'T' ? 30 : 40, 'Seconda sarchiatura']);
  (EXTRA[c.n] || []).forEach(x => o.push(x));
  return o.filter(x => x[0] < c.g).sort((a, b) => a[0] - b[0]);
}
