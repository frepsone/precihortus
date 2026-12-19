// Prezzi di riferimento per i prospetti di incasso (vendita diretta al consumatore, B2C).
//
// BASE (src 'BO'): Camera di Commercio di Bologna, "Listino settimanale dei prezzi all'ingrosso -
// prodotti ortofrutticoli biologici" (€/kg, fase intermedia della filiera), 2025: media dei listini
// n.14 (3 aprile), n.24 (19 giugno) e n.39 (16 ottobre), provenienza nazionale dove indicata.
// https://www.bo.camcom.it → Borsa merci e rilevazione prezzi → Borsa ortofrutticola biologica
//
// STIME (src 'stima'): specie che il listino non riporta, stimate da prodotti simili (vedi nota).
//
// PREZZO B2C = prezzo all'ingrosso × ricarico. Il ricarico predefinito (1,5) è una STIMA: chi vende
// direttamente incassa anche il margine di distribuzione. Per confronto, nei mercati rionali di Potenza ad
// aprile 2025 i prezzi medi AL DETTAGLIO di prodotti convenzionali erano simili a questi all'ingrosso biologici (lattuga a
// cappuccio 3,23 €/kg, zucchine circa 2,15 €/kg, melanzane 2,12 €/kg: Camera di Commercio della Basilicata).
// Il ricarico e ogni prezzo si possono cambiare nella scheda Produzione.
export const PRICE_SRC = 'Camera di Commercio di Bologna, listini dei prezzi all\'ingrosso dei prodotti biologici 2025';
export const MARKUP = 1.5;
// specie: [€/kg all'ingrosso bio, fonte, nota]
export const PREZZI = {
  Pomodoro: [3.1, 'BO', 'insalataro; ciliegino circa uguale, datterino circa 3,9 €/kg'],
  Peperone: [3.3, 'BO', 'media tra rossi/gialli (3,7) e verdi (2,7)'],
  Melanzana: [2.8, 'BO', 'ovale'],
  Patata: [1.8, 'BO', ''],
  Zucchina: [3.0, 'BO', 'scura media'],
  Cetriolo: [2.8, 'BO', ''],
  Zucca: [2.4, 'BO', 'varietà diverse'],
  Melone: [3.0, 'BO', 'solo nel listino di giugno'],
  Anguria: [2.0, 'BO', 'media tra mini e Crimson, solo giugno'],
  'Mais dolce': [2.5, 'stima', 'non in listino'],
  Ocra: [6, 'stima', 'non in listino: prodotto di nicchia'],
  Peperoncino: [6, 'stima', 'non in listino: fresco, venduto a piccole quantità'],
  'Cavolo cappuccio': [2.2, 'BO', ''],
  Verza: [2.2, 'stima', 'non in listino: come il cavolo cappuccio'],
  Broccolo: [2.7, 'BO', 'solo aprile'],
  Cavolfiore: [2.4, 'BO', 'solo aprile'],
  'Cavolo nero': [3, 'stima', 'non in listino: verdura a foglia da cuocere'],
  'Cavoletti di Bruxelles': [4, 'stima', 'non in listino'],
  'Cavolo rapa': [2.5, 'stima', 'non in listino'],
  'Cavoli asiatici': [3, 'stima', 'non in listino'],
  'Cime di rapa': [3, 'stima', 'non in listino'],
  Rucola: [8, 'stima', 'non in listino: foglia da taglio in vaschetta, prezzo al kg alto'],
  Ravanello: [3, 'stima', 'non in listino'],
  Carota: [1.8, 'BO', 'novelle'],
  Barbabietola: [2.2, 'stima', 'non in listino: poco sopra la carota'],
  Cipolla: [2.2, 'BO', 'media: 1,7 in aprile, 2,0 in giugno, 2,9 in ottobre'],
  Aglio: [7, 'BO', 'secco, nazionale'],
  Porro: [2.8, 'stima', 'non in listino: come il sedano verde (2,8)'],
  Finocchio: [2.7, 'BO', ''],
  Scalogno: [5, 'stima', 'non in listino: tra cipolla e aglio'],
  Batata: [3, 'stima', 'non in listino'],
  Fagiolino: [4.7, 'BO', ''],
  Pisello: [4.8, 'BO', 'solo aprile'],
  Fava: [3, 'stima', 'non in listino: in baccello fresco'],
  Cece: [5, 'stima', 'non in listino: secco'],
  Lattuga: [3.15, 'BO', 'gentile e trocadero'],
  Spinacio: [3.5, 'stima', 'non in listino: poco sopra la lattuga'],
  Bietola: [2.3, 'BO', 'da costa'],
  Radicchio: [2.9, 'BO', 'tipo Chioggia, solo aprile'],
  Cicoria: [2.7, 'stima', 'non in listino: come la scarola'],
  'Indivia e scarola': [2.7, 'BO', 'scarola'],
  'Misticanza da taglio': [8, 'stima', 'non in listino: foglia da taglio in vaschetta'],
  Cardo: [3, 'stima', 'non in listino'],
  Fragola: [9, 'BO', 'cestini da 500 g'],
  Carciofo: [4, 'stima', 'non in listino: circa 0,8-1 € a capolino'],
  Asparago: [4.6, 'BO', 'verde, mazzi da 500 g, aprile'],
};
