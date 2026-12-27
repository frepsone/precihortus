// Pianificazione "a ritroso": dai kg da raccogliere ogni settimana alle piante da trapiantare.
//
// Ipotesi (dette anche all'utente):
// - ogni lotto di piante dà la sua resa per pianta distribuita in modo uniforme nei giorni di raccolta
//   della specie (durata raccolta del catalogo, C.w);
// - per avere raccolta continua si trapianta un lotto ogni "intervallo" giorni (non più della durata
//   della raccolta). Con lotti sovrapposti, la produzione di una settimana viene da più lotti insieme.
// - scarto = parte del raccolto non vendibile/utilizzabile; fallanze = piante perse dopo il trapianto
//   (o semi che non nascono, nelle semine dirette).
//
// Conto: ogni pianta produce resa/w kg al giorno per w giorni (w = durata della raccolta).
// Con un lotto ogni i giorni, in ogni momento raccolgono almeno n = parte intera di (w / i) lotti.
// Perché anche la settimana "peggiore" arrivi all'obiettivo:
//   P (piante produttive per lotto) = kg lordi a settimana × w / (7 × resa per pianta × n)
// (se w è un multiplo di i non c'è esubero; altrimenti in alcuni giorni si raccoglie un po' di più)
//   kg lordi = kg voluti / (1 − scarto);   piante da trapiantare = P / (1 − fallanze).
// I lotti partono abbastanza presto da avere la produzione piena già dalla prima settimana:
// il primo inizia a raccogliere (durata raccolta − intervallo) giorni prima dell'inizio voluto.
import { C } from '../data/catalogo.js';
import { S } from '../store.js';
import { MD, add, pd, today } from './date.js';
import { blockOf, lenOf, rot } from './rotazione.js';
import { cvOf, cvWin, tl } from './calendario.js';
import { RESE, cvFactor } from '../data/rese.js';

const days = (a, b) => Math.round((pd(b) - pd(a)) / 864e5);
// Piante in un'aiuola piena (ogni aiuola ha la sua lunghezza)
export const plantsPerBed = (c, b = 1) => c.file * Math.floor(Math.round(lenOf(b) * 100) / c.dist);
// Piante di una coltura del piano: quelle indicate, altrimenti l'aiuola piena
export const plantsOf = p => C[p.crop] ? Math.min(p.n || Infinity, plantsPerBed(C[p.crop], p.bed)) : 0;
// Parte dell'aiuola occupata (1 = tutta)
export const shareOf = p => C[p.crop] && plantsPerBed(C[p.crop], p.bed) ? plantsOf(p) / plantsPerBed(C[p.crop], p.bed) : 1;

// Camminamento tra le aiuole usato per riportare le rese per ettaro alla singola pianta
export const corridor = () => S.cfg.cor;
// Zona delle rese di riferimento del terreno attuale (pianura o collina)
export const zoneOf = () => S.sites.find(x => x.id === S.site)?.props?.zone || 'pianura';

// Resa di riferimento per pianta, scarto e fallanze di una specie/cultivar (vedi data/rese.js).
// Le rese regionali sono per ettaro di campo, camminamenti compresi: ogni pianta "occupa"
// (larghezza aiuola + camminamento) × lunghezza aiuola / piante per aiuola.
export function refYield(crop, cv, zone = zoneOf()) {
  const r = RESE[crop], c = C[crop];
  if (!r || !c) return null;
  const est = zone === 'collina' && r[1] == null;
  const qha = zone === 'collina' ? (r[1] ?? r[0] * 0.8) : r[0];
  const ppb = plantsPerBed(c);
  if (!ppb) return null;
  const v = cv ? cvOf(crop, cv) : null, k = cvFactor(cv, v?.[1]);
  const m2pl = (S.cfg.wid + corridor()) * lenOf(1) / ppb; // per pianta: la lunghezza dell'aiuola non conta
  return {
    y: +(qha / 100 * m2pl * k.f).toPrecision(2), waste: r[3], loss: r[4], qha, kgm2: qha / 100,
    src: r[2] === 'ER' && !est ? 'ER' : r[2] === 'tuo' ? 'tuo' : 'stima', est, note: r[5], cvf: k, zone,
  };
}
// Resa per pianta attesa: quella salvata dall'utente, altrimenti quella di riferimento
export function expectedYield(crop, cv) {
  const s = S.sites.find(x => x.id === S.site)?.props?.yields || {};
  return s[crop + '|' + (cv || '')] || s[crop + '|'] || (r => r && { y: r.y, waste: r.waste, loss: r.loss, ref: true })(refYield(crop, cv));
}

export function plan({ crop, cv, kgWeek, start, end, yieldPlant, waste = 0, loss = 0, interval }) {
  const c = C[crop];
  if (!c || !(kgWeek > 0) || !(yieldPlant > 0) || !start || !end || end <= start) return null;
  // tempi della coltura (con il ciclo della cultivar, se il catalogo lo indica)
  const t0 = tl({ crop, cv, date: start });
  const toHarvest = days(t0.field, t0.hs), w = days(t0.hs, t0.he);
  const i = Math.max(1, Math.min(interval || w, w));
  const gross = kgWeek / (1 - Math.min(.95, waste));
  const over = Math.floor(w / i);                                   // lotti che raccolgono insieme (minimo)
  const prod = Math.ceil(gross * w / (7 * yieldPlant * over));     // piante produttive per lotto
  const trans = Math.ceil(prod / (1 - Math.min(.95, loss)));        // piante da trapiantare (o seminare)
  const v = cv ? cvOf(crop, cv) : null, win = cvWin(c, v);
  const ppb = plantsPerBed(c);
  const batches = [];
  // un lotto che coprirebbe meno di una settimana del periodo non lo faccio partire
  // (al massimo gli ultimi giorni del periodo sono un po' più scarsi)
  const lastStart = add(end, -7);
  for (let hs = add(start, -(w - i)); hs <= lastStart || hs === add(start, -(w - i)); hs = add(hs, i)) {
    const field = add(hs, -toHarvest);
    const t = tl({ crop, cv, date: field });
    const warn = [];
    if (field < today()) warn.push('data già passata');
    if (win) { const d = MD[pd(field).getMonth()] + pd(field).getDate(); if (d < win.a || d > win.b) warn.push('fuori dal periodo in cui Orto Mio vende questa cultivar'); }
    batches.push({ field, viv: t.viv, hs: t.hs, he: t.he, prod, trans, beds: trans / ppb, warn });
  }
  return {
    c, w, i, over, toHarvest, gross, prod, trans, ppb, batches,
    totalPlants: trans * batches.length,
    totalKg: prod * yieldPlant * batches.length * (1 - waste), // vendibili, comprese le settimane prima e dopo il periodo
    minWeek: prod * yieldPlant * 7 / w * over * (1 - waste),     // vendibili nella settimana più scarsa del periodo
    weeks: days(start, end) / 7,
  };
}

// Aiuole libere per ogni lotto: della famiglia giusta nella rotazione di quell'anno,
// senza colture che si sovrappongono (né del piano né degli altri lotti).
export function assignBeds(p) {
  const { c } = p;
  const taken = []; // { bed, from, to } dei lotti già sistemati
  const busy = (b, from, to) => S.plants.some(x => +x.bed === b && (t => t && t.field <= to && from <= t.he)(tl(x)))
    || taken.some(x => x.bed === b && x.from <= to && from <= x.to);
  for (const bt of p.batches) {
    let left = bt.trans; // le aiuole si riempiono una dopo l'altra, ognuna con le piante che contiene
    const y = pd(bt.field).getFullYear();
    bt.bedList = []; bt.alloc = [];
    for (let b = 1; b <= S.cfg.beds && left > 0; b++) {
      if (c.f !== 'per' && rot(blockOf(b), y) !== c.f) continue;
      if (busy(b, bt.field, bt.he)) continue;
      const cap = plantsPerBed(c, b); if (!cap) continue;
      bt.bedList.push(b); bt.alloc.push({ bed: b, n: Math.min(left, cap), cap }); left -= Math.min(left, cap);
      taken.push({ bed: b, from: bt.field, to: bt.he });
    }
    bt.left = left; // piante rimaste senza posto
  }
  return p;
}
