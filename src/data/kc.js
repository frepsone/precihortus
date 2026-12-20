// Coefficienti colturali (Kc) per il bilancio idrico: FAO Irrigation and Drainage Paper 56, Tabella 12
// (colture non stressate in clima sub-umido). [Kc iniziale, Kc a pieno sviluppo, Kc a fine ciclo].
// Il Kc iniziale è quello del gruppo (ortaggi piccoli 0,7, solanacee 0,6, cucurbitacee 0,5,
// radici 0,5, leguminose 0,4, perenni 0,5, mais 0,3) quando la tabella non ne dà uno proprio.
// Specie non in tabella: si usa quella più simile (indicata in "come").
export const KC_SRC = 'FAO-56 (Allen et al., 1998), Tabella 12';
export const KC = {
  Pomodoro: [0.6, 1.15, 0.8], Peperone: [0.6, 1.05, 0.9], Melanzana: [0.6, 1.05, 0.9], Patata: [0.5, 1.15, 0.75],
  Zucchina: [0.5, 0.95, 0.75], Cetriolo: [0.6, 1.0, 0.75], Zucca: [0.5, 1.0, 0.8], Melone: [0.5, 1.05, 0.75],
  'Cavolo cappuccio': [0.7, 1.05, 0.95], Broccolo: [0.7, 1.05, 0.95], Cavolfiore: [0.7, 1.05, 0.95], 'Cavolo nero': [0.7, 1.05, 0.95, 'cavolo'],
  Rucola: [0.7, 1.0, 0.95, 'spinacio'], Ravanello: [0.7, 0.9, 0.85], Carota: [0.7, 1.05, 0.95], Barbabietola: [0.5, 1.05, 0.95],
  Cipolla: [0.7, 1.05, 0.75], Aglio: [0.7, 1.0, 0.7], Porro: [0.7, 1.0, 1.0, 'cipolla verde'], Fagiolino: [0.5, 1.05, 0.9],
  Pisello: [0.5, 1.15, 1.1], Fava: [0.5, 1.15, 1.1], Lattuga: [0.7, 1.0, 0.95], Spinacio: [0.7, 1.0, 0.95], Bietola: [0.7, 1.0, 0.95, 'spinacio'],
  Peperoncino: [0.6, 1.05, 0.9, 'peperone'], Anguria: [0.4, 1.0, 0.75], 'Mais dolce': [0.3, 1.15, 1.05], Ocra: [0.6, 1.05, 0.9, 'peperone'],
  Verza: [0.7, 1.05, 0.95, 'cavolo'], 'Cavolo rapa': [0.7, 1.05, 0.95, 'cavolo'], 'Cavoletti di Bruxelles': [0.7, 1.05, 0.95], 'Cavoli asiatici': [0.7, 1.05, 0.95, 'cavolo'],
  'Cime di rapa': [0.7, 1.05, 0.95, 'cavolo'], Finocchio: [0.7, 1.05, 1.0, 'sedano'], Scalogno: [0.7, 1.05, 0.75, 'cipolla'], Batata: [0.5, 1.15, 0.65],
  Radicchio: [0.7, 1.0, 0.95, 'lattuga'], Cicoria: [0.7, 1.0, 0.95, 'lattuga'], 'Indivia e scarola': [0.7, 1.0, 0.95, 'lattuga'], 'Misticanza da taglio': [0.7, 1.0, 0.95, 'lattuga'],
  Cece: [0.4, 1.0, 0.35], Cardo: [0.5, 1.0, 0.95, 'carciofo'], Fragola: [0.4, 0.85, 0.75], Carciofo: [0.5, 1.0, 0.95], Asparago: [0.5, 0.95, 0.3],
};
// Durata delle fasi come parte del ciclo (dalla messa in campo a fine raccolta): iniziale, sviluppo,
// pieno sviluppo, finale. Proporzioni medie degli ortaggi della Tabella 11 FAO-56 (approssimazione).
export const STAGES = [0.2, 0.3, 0.3, 0.2];
// Kc del giorno: costante nelle fasi iniziale e piena, lineare in sviluppo e fase finale
export function kcAt(crop, frac) {
  const k = KC[crop] || [0.6, 1.0, 0.85];
  const [a, b, c] = [STAGES[0], STAGES[0] + STAGES[1], STAGES[0] + STAGES[1] + STAGES[2]];
  if (frac <= a) return k[0];
  if (frac <= b) return k[0] + (k[1] - k[0]) * (frac - a) / (b - a);
  if (frac <= c) return k[1];
  return k[1] + (k[2] - k[1]) * Math.min(1, (frac - c) / (1 - c));
}
// Volume massimo per ogni irrigazione (mm), Norme generali ER 2026 cap. 12, se la scheda di coltura non dice altro
export const VMAX = { sab: 35, med: 45, arg: 55 };
