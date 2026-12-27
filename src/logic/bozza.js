// Bozza automatica del piano colturale (nata da legacy-v2; blocchi bra, rad e leg cambiati il 27/12/2026).
// Regola: nella stessa aiuola mai due colture di fila della stessa famiglia, e i cavoli una volta sola
// nell'anno. Per questo nel blocco dei cavoli metà del ciclo va a leguminose e insalate.
// In ogni blocco vanno le colture del gruppo di rotazione dell'anno, divise per quote di aiuole,
// con trapianti a scaglioni e, dove c'è, un secondo ciclo. Se il secondo ciclo si sovrappone al
// primo, parte 7 giorni dopo la fine di quello.
import { S } from '../store.js';
import { uid } from '../util.js';
import { add } from './date.js';
import { bedsOf, rot } from './rotazione.js';
import { activeOn, tl } from './calendario.js';

// [quota di aiuole del blocco, n. scaglioni, giorni tra scaglioni, [coltura, cultivar, data mm-gg]...]
export const TPL={
sol:[[.35,3,14,[['Pomodoro','Ricciolino F1','04-25']]],[.15,2,14,[['Pomodoro','Lobello F1','05-01']]],[.15,2,14,[['Peperone','Alceste F1','05-10']]],[.15,2,14,[['Melanzana','Nilo F1','05-10']]],[.2,2,14,[['Patata','Agata','03-20']]]],
cuc:[[.35,4,25,[['Zucchina','Aloha F1','04-25']]],[.15,2,30,[['Cetriolo','Prymus F1','05-05']]],[.2,1,0,[['Zucca','Delica F1','05-10']]],[.15,3,14,[['Melone','Celestial F1','05-05']]],[.15,2,14,[['Anguria','Miyako Asahi F1','05-05']]]],
bra:[[.15,3,14,[['Cavolo cappuccio','Tourima F1','03-20'],['Fagiolino','Major','07-05']]],[.15,3,14,[['Pisello','Diablo','03-15'],['Cavolfiore','Saitama F1','07-15']]],[.125,2,14,[['Broccolo','Green Magic F1','04-01'],['Radicchio','Vasari F1','07-20']]],[.125,2,14,[['Lattuga','Impulsion','05-15'],['Verza','Wirosa F1','07-25']]],[.1,2,14,[['Cavolo rapa','Violetto','04-10'],['Fagiolino','Major','07-01']]],[.1,2,14,[['Spinacio','Semibolloso','03-15'],['Cavolo nero','Nero di Toscana','08-01']]],[.125,2,14,[['Cavoli asiatici','Asia mix','03-25'],['Lattuga','Impulsion','08-20']]],[.125,2,14,[['Fagiolino','Supermarconi','05-01'],['Cime di rapa','Sessantina','08-20']]]],
rad:[[.25,1,0,[['Cipolla','Dorata di Bologna F1','03-15'],['Finocchio','Leonardo Top F1','07-25']]],[.25,3,21,[['Carota','Allyance F1','03-25']]],[.075,2,14,[['Barbabietola','Detroit','04-05'],['Finocchio','Palladio F1','08-10']]],[.125,2,14,[['Barbabietola','Detroit','04-05'],['Aglio','Bianco Garcua top','10-25']]],[.15,2,14,[['Porro','Mako Nice F1','06-15']]],[.15,1,0,[['Cipolla','Cipollotto','03-01'],['Finocchio','Palladio F1','08-10']]]],
leg:[[.3,3,14,[['Lattuga','Aquino','03-20'],['Fagiolino','Supermarconi','06-05']]],[.25,2,14,[['Pisello','Diablo','03-15'],['Radicchio','Vasari F1','07-20']]],[.2,1,0,[['Bietola','Verde Lusiana','04-01']]],[.25,3,14,[['Fagiolino','Supermarconi','05-01'],['Indivia e scarola','Cardaki','08-10']]]]};

// Anno della bozza a cui appartiene una riga (null = inserita a mano). Sta anche all'inizio dell'id
// ("g2027_…"): così non si perde passando da Supabase, senza una colonna in più.
export const genOf = p => p.gen || +(/^g(\d{4})_/.exec(p.id)?.[1]) || null;

// Se nell'aiuola c'è ancora una coltura dell'anno prima (l'aglio, fino a luglio), le colture che dovrebbero
// partire intanto saltano; se non ne resta nessuna, dopo la raccolta va questa. Vale per il gruppo che segue l'aglio.
const AFTER = { leg: ['Radicchio', 'Vasari F1', '07-20'] };
// Fine della coltura cominciata prima dell'anno y e ancora in campo in quell'anno (null = aiuola libera)
function carry(bed, y) {
  const ends = S.plants.filter(p => +p.bed === bed && genOf(p) !== y && p.date < y + '-01-01').map(tl).filter(t => t && t.he >= y + '-01-01').map(t => t.he);
  return ends.length ? ends.sort().at(-1) : null;
}

// La lista ha anche late = aiuole in cui la bozza aspetta la coltura dell'anno prima
export function genPlan(y) {
  const out = []; out.late = [];
  for (let bl = 0; bl < 5; bl++) {
    const grp = rot(bl, y), lines = TPL[grp], beds = bedsOf(bl), n = beds.length;
    let i = 0;
    lines.forEach(([share, waves, gap, steps], li) => {
      const cnt = li === lines.length - 1 ? n - i : Math.round(share * n); // l'ultima riga prende le aiuole rimaste
      for (let j = 0; j < cnt && i < n; j++, i++) {
        const bed = beds[i], off = (j % waves) * gap, busy = AFTER[grp] ? carry(bed, y) : null;
        let last = null, todo = steps;
        if (busy) {
          todo = steps.filter(x => add(y + '-' + x[2], off) > busy);
          if (!todo.length) { todo = [AFTER[grp]]; last = busy; }
          if (todo.length < steps.length || last) out.late.push(bed);
        }
        todo.forEach(([crop, cv, md], k) => {
          let d = add(y + '-' + md, off);
          if (last && d <= last) d = add(last, 7);
          const p = { k: 'p', id: `g${y}_${uid()}${bed}_${k}`, bed, crop, cv, date: d, gen: y }, t = tl(p);
          if (t) { last = t.he; out.push(p); }
        });
      }
    });
  }
  return out;
}

// Righe della bozza che si sovrappongono, nella stessa aiuola, a colture che restano nel piano
export function clashes(list, y) {
  const keep = S.plants.filter(p => genOf(p) !== y).map(p => ({ p, t: tl(p) })).filter(x => x.t);
  return list.filter(p => { const t = tl(p); return keep.some(x => +x.p.bed === p.bed && x.t.field <= t.he && t.field <= x.t.he); });
}

// Riepilogo della bozza salvata: righe e aiuole per coltura, aiuole occupate a metà giugno
export function summary(y) {
  const rows = {}, day = y + '-06-15';
  S.plants.filter(p => genOf(p) === y).forEach(p => {
    const t = tl(p); if (!t) return;
    const r = rows[p.crop] || (rows[p.crop] = { crop: p.crop, f: t.c.f, n: 0, beds: new Set(), cv: new Set(), from: t.field, to: t.field });
    r.n++; r.beds.add(+p.bed); r.cv.add(p.cv);
    if (t.field < r.from) r.from = t.field;
    if (t.field > r.to) r.to = t.field;
  });
  const busy = {};
  let occupied = 0;
  for (let b = 1; b <= S.cfg.beds; b++) {
    const a = activeOn(b, day); if (!a.length) continue;
    occupied++;
    new Set(a.filter(x => genOf(x.p) === y).map(x => x.p.crop)).forEach(c => { busy[c] = (busy[c] || 0) + 1; });
  }
  return { rows: Object.values(rows), day, occupied, busy };
}
