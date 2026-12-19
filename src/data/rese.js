// Rese di riferimento per specie, scarti e fallanze, per pianificare il primo anno senza dati propri.
//
// FONTE PRINCIPALE (src 'ER'): Regione Emilia-Romagna, "Elenco aggiornato delle rese medie regionali
// definite per l'annualità assuntiva 2013" (Allegato A, BUR n. 98 del 03/04/2014, Piano assicurativo
// agricolo). Valori in quintali/ettaro, media regionale per fascia altimetrica (pianura, collina).
// https://bur.regione.emilia-romagna.it (Delibera G.R. 358/2013 e Determinazione 1830/2014, Allegato A)
// Sono rese medie di aziende professionali (in gran parte convenzionali): un'azienda biologica o al
// primo anno può stare sotto: in media le rese biologiche sono più basse del 20-35% (Seufert et al., Nature 2012;
// Ponisio et al., Proc. R. Soc. B 2015).
//
// STIME (src 'stima'): dove la tabella regionale non ha la coltura o la fascia, il valore è stimato:
// - collina mancante: pianura × 0,8 (rapporto medio collina/pianura delle orticole della stessa tabella);
// - specie mancanti: stima ragionata sul peso unitario del prodotto e su colture simili della tabella
//   (indicata nella nota).
//
// SCARTO (% del raccolto non vendibile) e FALLANZE (% di piante perse): stime. Riferimenti generali:
// FAO 2011 (Gustavsson et al., "Global food losses and food waste") stima per frutta e ortaggi in Europa
// perdite del 20% nella fase di produzione agricola, comprese le perdite prima e durante la raccolta;
// prove varietali biologiche (Michigan State Univ., Seed to Kitchen 2021) trovano 10-15% di frutti o cespi
// non commerciabili. I valori qui sotto sono più bassi per le colture "robuste" (cipolla, aglio, zucca)
// e più alti per quelle delicate (fragola, foglie, frutti che spaccano).
//
// Formato: specie: [pianura q/ha, collina q/ha o null (= stimata), fonte, scarto %, fallanze %, nota]
export const REF_SRC = 'Regione Emilia-Romagna, rese medie regionali 2013 (BUR n. 98 del 3/4/2014)';
export const RESE = {
  Pomodoro: [840, 724.17, 'ER', 12, 5, 'pomodoro da tavola'],
  Peperone: [405, 250, 'ER', 12, 5, ''],
  Melanzana: [511.5, 350, 'ER', 10, 5, ''],
  Patata: [478.36, 440, 'ER', 8, 5, ''],
  Zucchina: [396.67, 261.5, 'ER', 12, 5, 'frutti fuori misura e deformi'],
  Cetriolo: [500, 250, 'ER', 12, 5, 'cetriolo da mensa'],
  Zucca: [386, 269.5, 'ER', 8, 5, ''],
  Melone: [590, 325, 'ER', 12, 5, ''],
  Anguria: [682.5, 650, 'ER', 10, 5, 'cocomeri'],
  'Mais dolce': [250, 250, 'ER', 10, 10, ''],
  Peperoncino: [200, null, 'stima', 10, 5, 'non in tabella: circa 20 t/ha di bacche fresche, cioè 0,3-1 kg a pianta secondo la varietà'],
  Ocra: [100, null, 'stima', 15, 10, 'non in tabella: circa 10 t/ha di baccelli, raccolta molto frequente'],
  'Cavolo cappuccio': [383.33, 330, 'ER', 12, 5, ''],
  Verza: [360, 326.67, 'ER', 12, 5, 'cavolo verza'],
  Broccolo: [150, null, 'stima', 15, 5, 'non in tabella: testa principale 0,3-0,5 kg più qualche getto laterale'],
  Cavolfiore: [417.33, 351, 'ER', 15, 5, ''],
  'Cavolo nero': [200, null, 'stima', 10, 5, 'non in tabella: 20 t/ha di foglie raccolte in più passaggi'],
  'Cavoletti di Bruxelles': [130, null, 'stima', 15, 5, 'non in tabella: circa 0,7-1 kg di cavoletti a pianta'],
  'Cavolo rapa': [250, null, 'stima', 10, 5, 'non in tabella: rapa da 0,2-0,3 kg'],
  'Cavoli asiatici': [300, null, 'stima', 15, 5, 'non in tabella: cespo di pak choi o cavolo cinese da 0,3-0,5 kg'],
  'Cime di rapa': [120, null, 'stima', 15, 5, 'non in tabella: getti e foglie, 10-15 t/ha'],
  Rucola: [150, null, 'stima', 15, 20, 'non in tabella: 1,5 kg/m² circa per ciclo, sommando i tagli'],
  Ravanello: [300, 250, 'ER', 10, 20, ''],
  Carota: [715, null, 'ER', 15, 20, 'collina stimata; scarto per radici spaccate o biforcute'],
  Barbabietola: [350, null, 'stima', 10, 15, 'non in tabella (c\'è solo quella da zucchero): 30-40 t/ha'],
  Cipolla: [521.87, 372.33, 'ER', 8, 5, 'cipolle'],
  Aglio: [164.25, 120, 'ER', 8, 5, ''],
  Porro: [300, null, 'ER', 10, 5, 'collina stimata'],
  Finocchio: [450, null, 'ER', 12, 5, 'collina stimata'],
  Scalogno: [299.21, 300, 'ER', 8, 5, ''],
  Batata: [220, null, 'stima', 10, 10, 'non in tabella: 20-25 t/ha di tuberi'],
  Fagiolino: [97, 97, 'ER', 10, 15, 'fagiolini'],
  Pisello: [81.33, 75, 'ER', 10, 15, 'pisello fresco della tabella regionale; verifica se ti serve in baccello o sgranato'],
  Fava: [45, 40, 'ER', 10, 15, 'valore della tabella regionale, probabilmente da granella secca: in baccello fresco la resa in peso è circa il doppio'],
  Cece: [30, 21.5, 'ER', 8, 15, 'granella secca'],
  Lattuga: [396, 300, 'ER', 15, 5, 'scarto per foglie esterne e cespi saliti a seme'],
  Spinacio: [230, 180, 'ER', 15, 20, ''],
  Bietola: [387, 300, 'ER', 12, 15, 'bietola da coste'],
  Radicchio: [402.5, 325, 'ER', 25, 5, 'radicchio o cicoria; scarto alto per la toelettatura delle foglie esterne'],
  Cicoria: [402.5, 325, 'ER', 20, 5, 'radicchio o cicoria'],
  'Indivia e scarola': [416.67, 350, 'ER', 15, 5, 'indivia'],
  'Misticanza da taglio': [150, null, 'stima', 15, 10, 'non in tabella: 1,5 kg/m² circa sommando i tagli'],
  Cardo: [230, 200, 'ER', 20, 5, ''],
  Fragola: [343, 250, 'ER', 20, 5, 'scarto alto: marciumi, frutti piccoli o deformi'],
  Carciofo: [100, 80, 'ER', 10, 5, ''],
  Asparago: [86.67, 50, 'ER', 10, 5, 'in piena produzione (dal terzo anno)'],
};
export const ZONE = { pianura: 'pianura', collina: 'collina' };

// Correzione per tipo di cultivar, dalle caratteristiche del catalogo Orto Mio: è una stima.
// [espressione da cercare nella descrizione o nel nome, fattore, spiegazione]
const CV_RULES = [
  [/da taglio|baby leaf/i, 1, ''],
  [/ciliegin|datterin|cherry|snack|mini |mini$|baby|piccol/i, 0.8, 'frutti o cespi piccoli'],
  [/cuor di bue|cuore|costolut|gigante|oltre 1 kg|500 g|400-500|fino a 800/i, 1.1, 'pezzatura grossa'],
  [/molto produttiv|produttiv/i, 1.1, 'dichiarata produttiva'],
  [/precocissim/i, 0.85, 'precocissima, ciclo più corto'],
  [/canasta|croccante|iceberg|romana(?! mini)/i, 1.15, 'cespo pesante'],
];
export function cvFactor(cv, desc) {
  const s = `${cv || ''} ${desc || ''}`;
  for (const [re, f, why] of CV_RULES) if (re.test(s)) return { f, why };
  return { f: 1, why: '' };
}
