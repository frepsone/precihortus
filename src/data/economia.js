// Valori predefiniti e descrizione dei parametri economici. REGOLA: nessun numero inventato.
// Ogni predefinito dice da dove viene; dove non c'è una fonte il valore resta vuoto ("manca").
//
// ORE DI LAVORO: Regione Emilia-Romagna, "Tabella di richiesta di manodopera aziendale" (Allegato 3 alle
// indicazioni sull'imprenditore agricolo professionale, D.Lgs. 99/2004; BUR n. 215 del 6/8/2026):
// giornate da 8 ore per ettaro, [pianura, collina]. Sono i valori ufficiali per riconoscere la qualifica
// di IAP, non tempi misurati in un orto. Si usano le voci a raccolta manuale in pieno campo; per le
// specie senza una voce adatta si usa "Orto misto".
export const LAB_SRC = 'Regione Emilia-Romagna, tabella di richiesta di manodopera (BUR n. 215 del 6/8/2026)';
const MISTO = [100, 120, 'Orto misto'];
const CAV = [35, 42, 'Cavolo (varie tipologie)'], INS = [60, 72, 'Insalate in pieno campo (per ciclo)'];
const LAB = {
  Pomodoro: [400, 480, 'Pomodoro da mensa in pieno campo (indeterminato, con sostegni)'], Peperone: [250, 300, 'Peperone in pieno campo'],
  Melanzana: [300, 360, 'Melanzana in pieno campo'], Patata: [60, 72, 'Patate (racc. manuale)'], Zucchina: [80, 96, 'Zucchino'],
  Zucca: [25, 30, 'Zucche alimentari e ornamentali'], Melone: [60, 72, 'Melone in pieno campo'], Anguria: [45, 54, 'Cocomero a pieno campo'],
  'Cavolo cappuccio': CAV, Verza: CAV, Broccolo: CAV, Cavolfiore: CAV, 'Cavolo nero': CAV, 'Cavolo rapa': CAV, 'Cavoletti di Bruxelles': CAV, 'Cavoli asiatici': CAV,
  'Cime di rapa': [35, 42, 'Cime di rape'], Rucola: [85, 102, 'Rucola pieno campo (per ciclo e racc. manuale)'], Ravanello: [150, 180, 'Ravanello da campo (racc. manuale)'],
  Carota: [90, 108, 'Carota'], Cipolla: [33, 40, 'Cipolla (racc. manuale)'], Aglio: [50, 60, 'Aglio (racc. mano)'], Finocchio: [70, 84, 'Finocchio'],
  Pisello: [120, 144, 'Pisello da consumo fresco rampic.'], Fava: [17, 20, 'Fava'], Cece: [5, 5, 'Cece'], Lattuga: INS, 'Indivia e scarola': INS, 'Misticanza da taglio': INS,
  Spinacio: [70, 84, 'Spinaci raccolta manuale'], Bietola: [95, 114, 'Bietola da costa'], Radicchio: [85, 102, 'Radicchio in pieno campo'],
  Cicoria: [85, 102, 'Cicoria a pieno campo (raccolta a mano)'], Cardo: [70, 84, 'Cardo'], Carciofo: [80, 96, 'Carciofo'],
  Asparago: [90, 108, 'Asparago (piena produzione; raccolta a mano)'], Fragola: [300, 360, 'Fragola in pieno campo'],
};
export const labour = (crop, zone) => { const r = LAB[crop] || MISTO; return { days: r[zone === 'collina' ? 1 : 0], row: r[2], est: !LAB[crop] }; };

export const YIELD_SRC = 'Disciplinari di produzione integrata Emilia-Romagna 2026, scheda a dose standard';
export const WHOLE_SRC = 'Camera di Commercio di Bologna, listini all\'ingrosso BIOLOGICI, media di 3 settimane del 2025 (3/4, 19/6, 16/10)';

// Parametri per coltura. per: 'bed' = si scrive per un'aiuola di riferimento e si adatta alla lunghezza delle altre.
// grp = titolo del gruppo nel modulo; opt = facoltativo (vuoto = zero, non segnalato come mancante)
export const CROP_P = [
  { k: 'y', grp: 'Resa e vendita', l: 'Resa', u: '{u}/m² di campo', tip: 'corridoi compresi, come le rese per ettaro' },
  { k: 'qv', grp: 'Resa e vendita', l: 'Quota vendibile', u: '%', max: 100 },
  { k: 'pi', grp: 'Resa e vendita', l: 'Prezzo all\'ingrosso (o al produttore)', u: '€/{u}' },
  { k: 'pd', grp: 'Resa e vendita', l: 'Prezzo in vendita diretta', u: '€/{u}' },
  { k: 'dir', grp: 'Resa e vendita', l: 'Quota in vendita diretta', u: '%', max: 100 },
  { k: 'pp', grp: 'Impianto', l: 'Prezzo della piantina', u: '€/pianta', m: 'T' },
  { k: 'fal', grp: 'Impianto', l: 'Fallanze (piante in più da comprare)', u: '%', max: 90, m: 'T' },
  { k: 'seed', grp: 'Impianto', l: 'Semi, bulbi o tuberi', u: '€/{bed}', per: 'bed', m: 'D' },
  { k: 'conc', grp: 'Mezzi tecnici', l: 'Concimazione', u: '€/{bed}', per: 'bed' },
  { k: 'nt', grp: 'Mezzi tecnici', l: 'Trattamenti di difesa', u: 'numero' },
  { k: 'ct', grp: 'Mezzi tecnici', l: 'Costo di un trattamento', u: '€/{bed}', per: 'bed' },
  { k: 'mm', grp: 'Mezzi tecnici', l: 'Acqua di irrigazione', u: 'L/m² di aiuola' },
  { k: 'telo', grp: 'Materiali (vuoto = non usato)', l: 'Telo pacciamante', u: '€/{bed}', per: 'bed', opt: 1 },
  { k: 'teloY', grp: 'Materiali (vuoto = non usato)', l: 'Durata del telo', u: 'anni', opt: 1 },
  { k: 'tut', grp: 'Materiali (vuoto = non usato)', l: 'Tutori', u: '€/{bed}', per: 'bed', opt: 1 },
  { k: 'tutY', grp: 'Materiali (vuoto = non usato)', l: 'Durata dei tutori', u: 'anni', opt: 1 },
  { k: 'rete', grp: 'Materiali (vuoto = non usato)', l: 'Reti', u: '€/{bed}', per: 'bed', opt: 1 },
  { k: 'reteY', grp: 'Materiali (vuoto = non usato)', l: 'Durata delle reti', u: 'anni', opt: 1 },
  { k: 'h', grp: 'Ore di lavoro', l: 'Ore totali (se non scrivi le fasi)', u: 'ore/{bed}', per: 'bed' },
  { k: 'hp', grp: 'Ore di lavoro', l: 'Preparazione', u: 'ore/{bed}', per: 'bed', opt: 1 },
  { k: 'hs', grp: 'Ore di lavoro', l: 'Trapianto o semina', u: 'ore/{bed}', per: 'bed', opt: 1 },
  { k: 'hc', grp: 'Ore di lavoro', l: 'Cure colturali', u: 'ore/{bed}', per: 'bed', opt: 1 },
  { k: 'hr', grp: 'Ore di lavoro', l: 'Raccolta', u: 'ore/{u}', opt: 1 },
  { k: 'hv', grp: 'Ore di lavoro', l: 'Preparazione alla vendita', u: 'ore/{u}', opt: 1 },
];
const T = 'indicato da te nelle istruzioni di partenza';
// Parametri generali del terreno: d = predefinito, s = fonte
export const GEN_P = [
  { k: 'wage', grp: 'Lavoro e acqua', l: 'Costo della manodopera', u: '€/ora', tip: 'costo per l\'azienda, contributi compresi: chiedilo a un\'associazione agricola o al consulente del lavoro' },
  { k: 'water', grp: 'Lavoro e acqua', l: 'Acqua ed energia', u: '€/m³' },
  { k: 'cfert', grp: 'Lavoro e acqua', l: 'Prezzo del concime', u: '€/kg', opt: 1, tip: 'usato con i kg della scheda Concimazione, dove non hai scritto un costo per aiuola' },
  { k: 'dir', grp: 'Vendita', l: 'Quota in vendita diretta', u: '%', max: 100, d: 0, s: 'ipotesi di partenza: tutto all\'ingrosso, finché non scegli tu' },
  { k: 'ala', grp: 'Ala gocciolante', l: 'Prezzo dell\'ala', u: '€/m', tip: 'i metri li calcola l\'app dal piano: 1 ala se la coltura ha una fila, 2 se ne ha di più' },
  { k: 'alaY', grp: 'Ala gocciolante', l: 'Durata', u: 'anni' },
  { k: 'rent', grp: 'Spese generali dell\'anno', l: 'Affitto', u: '€/anno' },
  { k: 'amm', grp: 'Spese generali dell\'anno', l: 'Quota attrezzature e impianto irriguo', u: '€/anno', tip: 'prezzo diviso per gli anni di durata' },
  { k: 'ass', grp: 'Spese generali dell\'anno', l: 'Assicurazione', u: '€/anno' },
  { k: 'gen', grp: 'Spese generali dell\'anno', l: 'Altre spese generali', u: '€/anno' },
  { k: 'pY', grp: 'Scenari', l: 'Pessimistico: resa', u: '%', neg: 1, d: -20, s: T },
  { k: 'pP', grp: 'Scenari', l: 'Pessimistico: prezzo', u: '%', neg: 1, d: -20, s: T },
  { k: 'mY', grp: 'Scenari', l: 'Medio: resa', u: '%', neg: 1, d: 0, s: T },
  { k: 'mP', grp: 'Scenari', l: 'Medio: prezzo', u: '%', neg: 1, d: 0, s: T },
  { k: 'oY', grp: 'Scenari', l: 'Ottimistico: resa', u: '%', neg: 1, d: 15, s: T },
  { k: 'oP', grp: 'Scenari', l: 'Ottimistico: prezzo', u: '%', neg: 1, d: 15, s: T },
];
export const DEF_QV = { v: 85, s: T }, DEF_FAL = { v: 5, s: T };
export const SCEN = { p: 'Pessimistico', m: 'Medio', o: 'Ottimistico' };
