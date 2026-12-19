// Tipi di cultivar, per dividere i menu a tendina (es. pomodoro: datterini, ciliegini, da insalata…).
// Il tipo si ricava dal nome e dalla descrizione del catalogo Orto Mio: vale la prima regola che corrisponde,
// nell'ordine scritto; le cultivar che non corrispondono a nessuna regola vanno in "Altre varietà".
import { CV } from './cultivar.js';

const T = {
  Pomodoro: [
    ['Datterini', /datterin/i],
    ['Ciliegini e cocktail', /ciliegi|piccadilly|camone|cubelli|zebrin|minizorro/i],
    ['Da serbo e da appendere', /serbo|appender|appende|vesuvian|fiaschetto|siccagno|piennolo/i],
    ['San Marzano e da salsa', /san marzano|salsa|tipo roma|rio grande|ovale/i],
    ['Cuore di bue', /cuor/i],
    ['Costoluti e tipici', /costolut|marmande|pantano|canestrino|sorrento|belmonte|pera abruzzese|ande|crimea|gigante|ripieno/i],
    ['Tondi da insalata', /tondo|tuttapolpa|insalata/i],
  ],
  Peperone: [
    ['Da essiccare e da conserva', /essicc|paprika|sottaceto|conserva/i],
    ['Friggitelli e snack', /friggit|da friggere|snack/i],
    ['Topepo e papaccelle', /topepo|papaccella/i],
    ['A corno', /corno|pescarese/i],
    ['Quadrati', /quadrat/i],
    ['Altri dolci', /./],
  ],
  Melanzana: [
    ['Bianche, lilla e striate', /bianca|lilla|striata/i],
    ['Lunghe', /lunga|baby/i],
    ['Ovali', /ovale/i],
    ['Tonde', /tonda|campana|genovese/i],
  ],
  Zucchina: [
    ['Tonde e a disco', /tond|disco/i],
    ['Gialle e rugose', /giall|rugoso/i],
    ['Romanesche e costolute', /romanesc|costolut|striato d'italia/i],
    ['Chiare', /chiar|faentin|bolognese|bianco|alberello/i],
    ['Scure', /scur/i],
  ],
  Cetriolo: [
    ['Snack e da sottaceto', /snack|sottaceto/i],
    ['Lunghi (burpless)', /burpless/i],
    ['Tipici del Sud', /tortarello|carosello|meloncella/i],
    ['Classici digeribili', /digeribile|classico/i],
  ],
  Zucca: [
    ['Delica, Hokkaido e castagna', /delica|hokkaido|castagna|tetsukabuto/i],
    ['Moscate e butternut', /moscat|butternut|violina|lunga piena/i],
    ['Marine e mantovane', /chioggia|mantovana|beretta/i],
    ['Da consumare giovani', /giovane|lagenaria/i],
    ['Ornamentali e giganti', /ornament|esposizione/i],
  ],
  Melone: [
    ['Retati e cantalupo', /retato|cantalupo|charentais/i],
    ['Lisci', /liscio/i],
    ['Gialletti e verdi (invernali)', /gialletto|verde/i],
  ],
  Anguria: [
    ['Mini e Sugar Baby', /mini|sugar baby/i],
    ['Lunghe', /lunga/i],
    ['Tonde e ovali', /./],
  ],
  'Cavolo cappuccio': [['Rossi', /rosso|viola/i], ['Verdi e bianchi', /./]],
  Broccolo: [['Calabrese (a testa)', /calabrese/i], ['Broccoletti e da getti', /./]],
  Cavolfiore: [
    ['Romaneschi', /romanesc/i],
    ['Colorati', /verde|arancion|violett/i],
    ['Bianchi', /./],
  ],
  Cipolla: [
    ['Da cipollotto', /^cipollotto/i],
    ['Rosse', /rossa/i],
    ['Bianche', /bianca/i],
    ['Piatte e borettane', /borettana|piatta/i],
    ['Dorate e ramate', /dorata|ramata|gialla|giarratana/i],
  ],
  Fagiolino: [['Da sgranare', /sgranare/i], ['Rampicanti', /rampicant/i], ['Mangiatutto nani', /./]],
  Lattuga: [
    ['Cappuccio', /cappuccio/i],
    ['Romane', /romana/i],
    ['Gentili', /gentile/i],
    ['Batavia, iceberg e canasta', /batavia|brasiliana|iceberg|ghiacc|canasta/i],
    ['Da foglia e da taglio', /salanova|quercia|lollo|barba dei frati|quattro stagioni|pesciatina|rossa di trento|zuccherina/i],
  ],
  Radicchio: [
    ['Chioggia (rosso tondo)', /chioggia/i],
    ['Treviso', /treviso/i],
    ['Variegati e gialli', /variegat|gialla/i],
    ['Verona', /verona/i],
    ['Pan di zucchero', /pan di zucchero/i],
  ],
  Cicoria: [
    ['Catalogna e puntarelle', /catalogna|puntarell/i],
    ['Da taglio', /taglio/i],
    ['Variegate di Castelfranco', /castelfranco/i],
    ['Rosa', /rosa/i],
  ],
  'Indivia e scarola': [['Scarole', /scarola/i], ['Ricce', /riccia/i]],
  Fragola: [['Rifiorenti', /rifiorente/i], ['Unifere', /unifera/i]],
};

// Cultivar di una specie divise per tipo: [{ label, list }] nell'ordine delle regole.
// Una sola voce con label vuota se la specie non ha tipi.
export function cvGroups(crop) {
  const list = CV[crop] || [], rules = T[crop];
  if (!rules) return [{ label: '', list }];
  const g = rules.map(([label]) => ({ label, list: [] })), other = { label: 'Altre varietà', list: [] };
  for (const v of list) {
    const i = rules.findIndex(([, re]) => re.test(v[0] + ' | ' + v[1]));
    (i >= 0 ? g[i] : other).list.push(v);
  }
  return [...g, other].filter(x => x.list.length);
}

// <option> delle cultivar con i divisori per tipo (value = nome della cultivar)
export function cvOptions(crop, esc) {
  return cvGroups(crop).map(g => {
    const o = g.list.map(c => `<option value="${esc(c[0])}">${esc(c[0])}</option>`).join('');
    return g.label ? `<optgroup label="${esc(g.label)}">${o}</optgroup>` : o;
  }).join('');
}
