// Tempi di lavoro per operazione. REGOLA: nessun numero inventato, ogni voce dice da dove viene.
//
// KPU = Kwantlen Polytechnic University (Canada), "Southwest British Columbia Small-Scale Farm Enterprise
//   Budgets", 2015: 13 schede per coltura con le ore di ogni operazione, su aiuole da 4 × 100 piedi
//   (1,22 m di passo × 30,48 m) in piccole aziende orticole miste. Sono valori tipici raccolti dagli
//   agricoltori, non cronometrati. Qui si scrivono le ore e il numero di aiuole della scheda: il conto lo fa b().
// BIO = "Rendements de récolte en maraîchage biologique diversifié", M. Richir, Biopousses / CFPPA Coutances,
//   2013-2014, ripresa nella scheda n. 36 Agrobio Bretagne (2016): kg o pezzi raccolti in un'ora da una
//   persona, cronometrati; intervallo con più del 75% dei casi, senza lavaggio (salvo il porro).
//
// Ogni tempo è [veloce, medio, lento]. Con più schede: minimo, media, massimo. Nella raccolta il medio è la media
// tra il valore KPU e il centro dell'intervallo BIO. est = preso da una specie simile.
export const KPU = 'KPU (Canada) 2015, bilanci di piccole aziende orticole', BIO = 'Biopousses (Francia) 2013-2014, raccolte cronometrate';
export const PITCH = 1.2192; // m, passo delle aiuole KPU (corridoio compreso)
const b = (hours, beds) => hours / beds / 30.48; // ore per metro di aiuola
const mix = (...l) => [Math.min(...l), l.reduce((a, x) => a + x, 0) / l.length, Math.max(...l)];
const m = (v, src, est) => ({ u: 'm', v, src, est }), pl = (v, src, est) => ({ u: 'pl', v, src, est });
// raccolta: resa oraria [lenta, media, veloce] → ore per kg o per pezzo
const kgh = (s, x, f, src, est) => ({ u: 'kg', v: [1 / f, 1 / x, 1 / s], src, est });
const pzh = (s, f, src, est) => ({ u: 'pl', v: [1 / f, 2 / (s + f), 1 / s], src, est });
const like = (o, n) => ({ ...o, src: `${o.src}. Dato di ${n}, la voce più vicina`, est: 1 });

/* ---------- Preparazione ---------- */
export const CONC = m(mix(b(5, 5), b(2.5, 3), b(2.5, 3), b(7, 8), b(8, 11)), `${KPU}: distribuzione a mano di compost o letame (lattuga, spinacio, zucchina, pomodoro, zucca)`);
export const LAVM = m(mix(b(1, 7), b(1, 27), b(1.5, 54), b(.75, 11), b(3, 109)), `${KPU}: lavorazione con trattore da 25 CV (peperone, cavoli, bietola rossa, cavolo riccio, patata)`);
export const LAVH = m(mix(b(8, 8)), `${KPU}: pulizia e vangatura a mano (pomodoro)`);
export const LETTO = m(mix(b(2, 5), b(1, 3), b(2, 7), b(.5, 3)), `${KPU}: formazione dell'aiuola (lattuga, spinacio, aglio, zucchina)`);
export const ALA = m(mix(b(.5, 7), b(.5, 8), b(.5, 5), b(.5, 3)), `${KPU}: messa in opera dell'irrigazione (peperone, pomodoro, lattuga, zucchina)`);
export const TELO = m(mix(b(4, 7), b(5, 8), b(10, 3), b(30, 11)), `${KPU}: stesura della pacciamatura (peperone, pomodoro, zucchina, zucca). I valori vanno da 1 a 6 volte: dipende molto da come si stende`);
export const FALSA = m(mix(b(1, 54), b(10, 54)), `${KPU}: un passaggio di pirodiserbo o di zappa (carota)`, 1);

/* ---------- Impianto ---------- */
const pSol = pl(mix(25 / 1000, 15 / 1000), `${KPU}: trapianto con invasatura (peperone, pomodoro)`), pCuc = pl(mix(3 / 275, 8.5 / 800), `${KPU}: trapianto (zucchina, zucca)`);
const pCav = pl(mix(30 / 6000, 30 / 6000, 10 / 2000), `${KPU}: trapianto (broccolo, cavolo cappuccio, cavolo riccio)`), pLat = pl(mix(5 / 2160), `${KPU}: trapianto della lattuga`);
const sem = m(mix(b(2, 54), b(2, 54), b(1, 3)), `${KPU}: semina con seminatrice a spinta (bietola rossa, carota, spinacio)`), bulb = m(mix(b(4, 7)), `${KPU}: messa a dimora dell'aglio`);
export const IMP = { Pomodoro: pSol, Peperone: pSol, Peperoncino: like(pSol, 'peperone e pomodoro'), Melanzana: like(pSol, 'peperone e pomodoro'), Zucchina: pCuc, Zucca: pCuc, Lattuga: pLat, Aglio: bulb, Scalogno: like(bulb, 'aglio'), Patata: like(bulb, 'aglio') };
for (const x of ['Cetriolo', 'Melone', 'Anguria']) IMP[x] = like(pCuc, 'zucchina e zucca');
for (const x of ['Cavolo cappuccio', 'Broccolo', 'Cavolo nero']) IMP[x] = pCav;
for (const x of ['Cipolla', 'Porro', 'Finocchio', 'Radicchio', 'Cicoria', 'Indivia e scarola', 'Misticanza da taglio', 'Cavoli asiatici', 'Cavolo rapa', 'Cime di rapa']) IMP[x] = like(pLat, 'lattuga');
for (const x of ['Carota', 'Barbabietola', 'Spinacio']) IMP[x] = sem;
export const IMP_T = like(pCav, 'cavoli'), IMP_D = like(sem, 'carota, bietola rossa e spinacio');

/* ---------- Diserbo: ore di tutto il ciclo ---------- */
const wRad = m(mix(b(130, 54), b(171, 54)), `${KPU}: diserbo a mano e con la zappa (bietola rossa, carota)`), wFog = m(mix(b(12, 5), b(10, 3)), `${KPU}: diserbo (lattuga, spinacio)`);
const wCav = m(mix(b(20, 27), b(20, 27), b(16, 11)), `${KPU}: diserbo (broccolo, cavolo cappuccio, cavolo riccio)`), wTelo = m(mix(b(4, 7), b(20, 8)), `${KPU}: diserbo con pacciamatura (peperone, pomodoro)`);
export const SARCH = { Carota: wRad, Barbabietola: wRad, Lattuga: wFog, Spinacio: wFog, 'Cavolo cappuccio': wCav, Broccolo: wCav, 'Cavolo nero': wCav, Pomodoro: wTelo, Peperone: wTelo,
  Patata: m(mix(b(8, 109)), `${KPU}: diserbo con la zappa (patata, con rincalzatura a macchina)`), Aglio: m(mix(b(2.5, 7), b(130, 54)), `${KPU}: tra aglio pacciamato con paglia e bietola rossa senza pacciamatura`, 1) };
for (const x of ['Cipolla', 'Porro', 'Scalogno', 'Finocchio', 'Ravanello']) SARCH[x] = like(wRad, 'carota e bietola rossa');
for (const x of ['Bietola', 'Radicchio', 'Cicoria', 'Indivia e scarola', 'Misticanza da taglio', 'Rucola', 'Cavoli asiatici']) SARCH[x] = like(wFog, 'lattuga e spinacio');
export const SARCH_X = like(wCav, 'cavoli'), SARCH_T = like(wTelo, 'peperone e pomodoro');

/* ---------- Cure ---------- */
const leg = b(30, 8) / 3;
export const LEGA = m(mix(leg), `${KPU}: legatura e potatura del pomodoro, divise in parti uguali tra tutori, prima legatura e lavori successivi (la divisione è un'ipotesi)`);
export const TUT = like(LEGA, 'pomodoro'); // peperone, melanzana, cetriolo, pisello
export const RINC = m(mix(b(4, 109), b(10, 54)), `${KPU}: tra rincalzatura con trattore (patata) e un passaggio di zappa (carota)`, 1);
export const IRR = m(mix(b(10, 27), b(5, 11), b(4, 54), b(8, 109)), `${KPU}: gestione dell'irrigazione nel ciclo (cavoli, cavolo riccio, bietola rossa, patata)`);
const dSol = m(mix(b(2, 7), b(4, 8)), `${KPU}: trattamenti nel ciclo (peperone, pomodoro)`), dCav = m(mix(b(20, 27)), `${KPU}: trattamenti nel ciclo (broccolo, cavolo cappuccio)`);
export const DIF = { Pomodoro: dSol, Peperone: dSol, Peperoncino: like(dSol, 'peperone'), Melanzana: like(dSol, 'peperone e pomodoro'), Patata: m(mix(b(9, 109)), `${KPU}: trattamenti nel ciclo (patata)`), 'Cavolo cappuccio': dCav, Broccolo: dCav };
for (const x of ['Verza', 'Cavolfiore', 'Cavolo nero', 'Cavolo rapa', 'Cavoletti di Bruxelles', 'Cavoli asiatici', 'Cime di rapa']) DIF[x] = like(dCav, 'broccolo e cavolo cappuccio');
export const FINE = { Pomodoro: m(mix(b(4.5, 8)), `${KPU}: pulizia finale e rimozione dei tutori (pomodoro)`) };
export const FINE_X = m(mix(b(8, 109), b(4.5, 8)), `${KPU}: tra taglio della vegetazione (patata) e pulizia finale (pomodoro)`, 1);

/* ---------- Raccolta ---------- */
const BK = `${KPU} e ${BIO}`, lb = .4536;
const rZuc = kgh(4500 * lb / 30, 4500 * lb / 30, 4500 * lb / 30, `${KPU}: zucca`), rCap = kgh(10000 * lb / 75, 10000 * lb / 75, 10000 * lb / 75, `${KPU}: cavolo cappuccio`), rBro = kgh(2000 * lb / 15, 2000 * lb / 15, 2000 * lb / 15, `${KPU}: broccolo`);
const rLat = pzh(150, 275, `${BIO}: insalate, cespi all'ora`), rCip = kgh(25, (3175 / 45 + 42.5) / 2, 3175 / 45, `${BK}: bietola rossa`), rAgl = { ...kgh(650 * lb / 70, 650 * lb / 70, 650 * lb / 70, `${KPU}: aglio, compresa asciugatura e pulizia`), all: 1 };
export const RACC = {
  Pomodoro: kgh(3750 * lb / 48, (3750 * lb / 48 + 55) / 2, 70, `${BK}: pomodoro`), Peperone: kgh(1500 * lb / 24, (1500 * lb / 24 + 72.5) / 2, 85, `${BK}: peperone`), Zucchina: kgh(1200 * lb / 22, (1200 * lb / 22 + 55) / 2, 70, `${BK}: zucchina`),
  Melanzana: kgh(50, 87.5, 125, `${BIO}: melanzana`), Cetriolo: kgh(250, 300, 350, `${BIO}: cetriolo da frutto grande con sostegni; per cetriolini e snack il tempo è molto più lungo`),
  Patata: kgh(30, 60, 90, `${BIO}: patate novelle raccolte a mano con la forca`), Carota: kgh(50, (8000 * lb / 60 + 55) / 2, 8000 * lb / 60, `${BK}: carota`), Barbabietola: rCip, Finocchio: kgh(20, 37.5, 55, `${BIO}: finocchio`),
  Porro: { ...kgh(16, 18, 20, `${BIO}: porro, compresi preparazione e lavaggio`), all: 1 }, Aglio: rAgl, Scalogno: like(rAgl, 'aglio'), Cipolla: like(rCip, 'bietola rossa'),
  'Cavolo cappuccio': rCap, Verza: like(rCap, 'cavolo cappuccio'), Broccolo: rBro, Cavolfiore: like(rBro, 'broccolo'), 'Cime di rapa': like(rBro, 'broccolo'), 'Cavoletti di Bruxelles': kgh(15, 30, 45, `${BIO}: cavoletti di Bruxelles`),
  'Cavolo nero': { ...m(mix(b(120, 11)), `${KPU}: cavolo riccio a mazzi, compresi lavaggio e scelta`), all: 1 }, 'Cavolo rapa': like(rLat, 'insalate'), 'Cavoli asiatici': like(rLat, 'insalate'),
  Zucca: rZuc, Melone: like(rZuc, 'zucca'), Anguria: like(rZuc, 'zucca'),
  Lattuga: rLat, 'Indivia e scarola': rLat, Radicchio: like(rLat, 'insalate'), Cicoria: like(rLat, 'insalate'), Bietola: kgh(60, 75, 90, `${BIO}: bietola`), Spinacio: m(mix(b(18, 3)), `${KPU}: spinacio a mazzi`),
  Fagiolino: kgh(5, 10.75, 12, `${BIO}: fagiolini, 9,5-12 kg all'ora; il valore lento (5) è nel testo della stessa scheda`), Pisello: kgh(6, 9, 12, `${BIO}: piselli`), Fava: kgh(24, 25.5, 27, `${BIO}: fave`),
};
const vRad = { u: 'kg', v: mix(14 / (7000 * lb), 16 / (8000 * lb), 20 / (10000 * lb)), src: `${KPU}: lavaggio, scelta e confezionamento (bietola rossa, carota, patata)` }, vLat = pl(mix(6 / 2160), `${KPU}: lavaggio, scelta e confezionamento della lattuga`);
export const VEND = { Carota: vRad, Barbabietola: vRad, Patata: vRad, Lattuga: vLat, Spinacio: m(mix(b(30, 3)), `${KPU}: lavaggio, scelta e confezionamento dello spinacio`) };
for (const x of ['Radicchio', 'Cicoria', 'Indivia e scarola', 'Cavoli asiatici', 'Cavolo rapa']) VEND[x] = like(vLat, 'lattuga');
export const VEND_X = like(vRad, 'radici e patate');

// Tipi di lavoro: chiave → [nome, unità in cui si scrive il proprio tempo]
export const JOBS = {
  conc: 'Concimazione di fondo', lav: 'Lavorazione principale', letto: 'Affinamento del letto', falsa: 'Falsa semina', ala: 'Stesura di ala e telo', imp: 'Semina o trapianto',
  sarch: 'Diserbo e sarchiature', lega: 'Tutori e legature', rinc: 'Rincalzatura', irr: 'Gestione dell\'irrigazione', dif: 'Trattamenti di difesa', racc: 'Raccolta', vend: 'Lavaggio e confezionamento', fine: 'Pulizia finale', altro: 'Altro lavoro',
};
export const WEEK_H = { v: 39, src: 'orario settimanale ordinario del contratto nazionale degli operai agricoli: da confermare con chi ti segue le assunzioni' };
