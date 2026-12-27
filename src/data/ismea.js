// Prezzi medi mensili ALL'ORIGINE (quelli che incassa il produttore), prodotto convenzionale, medie nazionali.
// Fonte: ISMEA Mercati, "Ortaggi - Prezzi medi mensili per prodotto", letti il 27/12/2026:
// https://www.ismeamercati.it/flex/cm/pages/ServeBLOB.php/L/IT/IDPagina/508
// Per ogni mese l'ultimo valore disponibile: dicembre 2025 e da gennaio a novembre 2026. null = nessuna quotazione.
// Non ci sono (la pagina non li riportava): zucchine, melanzane e cetrioli di pieno campo, meloni, angurie, zucche,
// piselli, porri, barbabietole, cavolo nero, cavolo rapa, cavoli asiatici, cime di rapa.
export const ISMEA_SRC = 'ISMEA Mercati, prezzi medi mensili all\'origine, prodotto convenzionale, media nazionale';
// specie: [nome ISMEA, gen, feb, mar, apr, mag, giu, lug, ago, set, ott, nov 2026, dic 2025]  €/kg
export const ISMEA = {
  Aglio: ['Agli', 2.936, 2.635, null, null, 2.263, 2.25, 2.51, 2.688, 2.654, 3.124, 3.209, 3.098],
  Bietola: ['Bieta', 0.513, 0.56, 0.544, 0.58, 0.554, null, null, null, null, 0.665, 0.596, 0.496],
  Carota: ['Carote', 0.248, 0.245, 0.765, 1.01, 1.263, 0.804, 0.758, 0.834, 0.289, 0.28, 0.276, 0.245],
  Cavolfiore: ['Cavolfiori', 0.576, 0.552, 0.534, 0.624, 1.675, 0.95, 1.1, 1.438, 2.05, 0.94, 0.704, 0.606],
  Broccolo: ['Cavoli broccoli', 0.572, 0.538, 0.533, 0.602, null, null, null, null, null, 0.683, 0.721, 0.55],
  'Cavolo cappuccio': ['Cavoli cappucci', 0.768, 0.756, 0.769, 0.793, null, null, null, null, null, 1.1, 0.797, 0.8],
  Verza: ['Cavolo verza', 0.538, 0.524, 0.479, 0.432, 1.075, 0.488, 0.5, 0.775, 0.825, 0.669, 0.613, 0.555],
  Cicoria: ['Cicoria', 0.6, null, null, null, null, null, null, 0.55, 0.663, 0.634, 0.638, 0.6],
  Cipolla: ['Cipolle', 0.496, 0.503, 0.546, 0.593, 0.704, 0.813, 0.502, 0.408, 0.48, 0.533, 0.548, 0.475],
  Fagiolino: ['Fagiolini', null, null, null, null, 2.967, 1.759, 1.739, 1.763, 2.676, 2.515, 2.533, null],
  Finocchio: ['Finocchi', 0.349, 0.291, 0.296, 0.348, 0.365, 0.935, 0.858, 1.025, 1.471, 1.219, 0.465, 0.454],
  'Indivia e scarola': ['Indivia', 0.571, 0.573, 0.568, 0.672, 0.65, 0.794, 0.58, 0.425, 0.425, 0.832, 0.77, 0.555],
  Lattuga: ['Lattuga', 0.66, 0.711, 0.709, 0.755, 0.739, 0.693, 0.923, 1.375, 1.614, 0.936, 0.69, 0.668],
  Patata: ['Patate comuni', 0.576, 0.604, 0.604, 0.605, 0.606, null, 0.513, 0.48, 0.57, 0.627, 0.637, 0.571],
  Peperone: ['Peperoni', null, null, null, null, 0.8, 0.823, 0.834, 1.027, 0.977, 1.225, 1.025, null],
  Pomodoro: ['Pomodori', null, null, null, null, 1.2, 1.113, 0.917, 0.963, 1.185, 1.671, 2, 1.1],
  Radicchio: ['Radicchio', 0.587, 0.583, 0.683, 0.935, 1.352, 1.5, 1.258, 0.488, 2.061, 1.314, 0.708, 0.454],
  Ravanello: ['Ravanelli', 0.76, 0.7, 0.725, 0.78, 0.588, 0.525, 0.575, 0.525, 0.475, 0.467, 0.475, 0.7],
  Spinacio: ['Spinaci', 0.881, 0.866, 0.822, 0.833, 0.75, null, null, null, 1.1, 0.95, 0.914, 0.884],
};
