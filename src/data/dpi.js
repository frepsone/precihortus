// Dati dai Disciplinari di Produzione Integrata 2026 della Regione Emilia-Romagna (norme tecniche di
// coltura e schede di difesa) e dalle "Norme post raccolta orticole, prodotto fresco" (2025).
// Testi riassunti. Le dosi N-P-K stanno in concimazione.js.
// I prodotti fitosanitari NON sono riportati di proposito: cambiano durante l'anno e vanno letti
// sulla scheda di difesa aggiornata, sui bollettini e in etichetta.
//
// doc  documento (cartella)            come  specie di cui si usa la scheda, se manca quella propria
// y    anni di intervallo prima di ripetere la specie   cy  oppure cicli di altre colture
// fam  1 = la coltura prima e quella dopo non devono essere della stessa famiglia
// rot  regola di rotazione             ep   epoca e consigli di impianto
// se   sesti: [tipo, cm tra le file, cm sulla fila, piante/ha]
// n    frazionamento dell'azoto        irr  consigli di irrigazione
// mm   fabbisogno al giorno in mm: [fase, mm]; mmN nota
// lm   litri per metro di ala gocciolante in tunnel: [periodo, litri]; lmN turni
// vol  volume massimo di soluzione per i trattamenti, L/ha
// rac  quando e come raccogliere       con  conservazione
// dif  avversità: [nome, misure agronomiche, soglia o momento critico]
// cv   cultivar dell'app presenti nella lista varietale regionale
export const DPI_SRC = 'Disciplinari di Produzione Integrata 2026, Regione Emilia-Romagna';
export const POST_SRC = 'Norme post raccolta orticole, prodotto fresco (2025), Regione Emilia-Romagna';

const N100 = 'Oltre 100 kg/ha di azoto, dividi la dose in almeno due volte: una parte a semina o trapianto, il resto in copertura.';
const BATT = 'Rotazioni di almeno 4 anni, seme controllato, azoto e potassio equilibrati. Porta via le piante colpite senza interrarle; non usare acqua di canali o bacini mai ripuliti.';
const MIR = ['Miridi', 'Non sfalciare fossi e prati vicini in luglio e agosto.', ''];
const NEMC = ['Nematodi galligeni', 'Soprattutto nei terreni sabbiosi. Rotazione con specie poco sensibili, distruggi i residui, evita ristagni. In tunnel: solarizzazione tra giugno e agosto per almeno 50 giorni.', ''];
const NEMB = ['Nematode dello stelo', 'Rotazione di 5 anni con piante non ospiti (cereali, barbabietola da zucchero, soia). Evita prima e dopo erba medica, fragola, spinacio, pisello, sedano e le altre piante ospiti.', ''];
const VIRC = ['Virosi (CMV, ZYMV, WMV-2)', 'Le portano gli afidi: usa piantine di vivai protetti con reti.', ''];
const ELA = ['Elateridi', '', 'Controlla la presenza di larve prima dell\'impianto, soprattutto se c\'erano sulla coltura precedente.'];
const LIM = ['Limacce e chiocciole', '', 'Intervieni alla presenza, partendo dai bordi.'];

const CAV = {
  doc: 'Cavoli', y: 2, fam: 1, rot: 'Intervallo di 2 anni prima di ripetere i cavoli. Prima e dopo niente altre crucifere.', n: N100, vol: 600,
  dif: [
    ['Peronospora', 'Rotazioni ampie, terreno drenato, impianti non fitti; togli foglie infette e residui.', ''],
    ['Micosferella e alternariosi', 'Rotazioni ampie, elimina le piante malate, impianti non fitti.', 'Micosferella: umidità alta e 16-20 °C.'],
    ['Marciumi basali', 'Rotazioni ampie, varietà poco suscettibili, arieggia i tunnel.', 'Prime fasi vegetative.'],
    ['Batteriosi', 'Rotazioni di almeno 4 anni, azoto equilibrato, non irrigare a pioggia, evita ferite nei periodi umidi.', ''],
    ['Afidi', 'In inverno distruggi i fusti rimasti dopo la raccolta.', 'Alla comparsa delle infestazioni.'],
    ['Altica', '', 'Solo su piante giovani e con infestazione diffusa.'],
    ['Cavolaia, nottue e tignola', '', 'Alla comparsa dei primi danni. Trappole a feromoni per la tignola.'],
    ['Mosca del cavolo', 'Elimina le crucifere spontanee e i residui in inverno; controlla le uova con trappole.', ''],
    ['Aleurodidi (mosca bianca)', '', '10% di piante infestate.'],
  ],
};
const CIC = {
  doc: 'Cicorie, endivie e radicchi', y: 2, cy: 2, fam: 1, rot: 'Con un ciclo l\'anno: almeno 2 cicli di altre colture non composite. Con più cicli nell\'anno: 2 anni di intervallo. Prima e dopo niente altre composite (lattuga compresa).',
  ep: 'Irriga prima del trapianto per avere il terreno alla giusta umidità, poi di nuovo subito dopo.', n: N100, vol: 800,
  dif: [
    ['Peronospora', 'Rotazioni ampie, terreno drenato, piante più distanziate.', 'Alla comparsa dei sintomi.'],
    ['Marciume basale', 'Evita ristagni, elimina le piante malate.', 'Prime fasi vegetative.'],
    ['Marciume del colletto', 'Rotazioni ampie, piantine sane, poco azoto, buon drenaggio.', ''],
    ['Antracnosi', 'Seme sano o conciato, rotazioni ampie, varietà poco suscettibili.', ''],
    ['Batteriosi', BATT, ''],
    ['Afidi', '', 'Forti in primavera e autunno; in estate calano da soli.'],
    ['Nottue fogliari', '', 'Alla presenza, prima che la coltura copra il terreno.'],
    LIM,
  ],
};
const PEP = {
  doc: 'Peperone', y: 2, fam: 1, rot: 'Almeno 2 anni di intervallo (1 con piante innestate). Prima e dopo niente altre solanacee.',
  ep: 'Trapianto dalla seconda metà di marzo (coltura protetta). Allevamento in verticale con reti o fili. Pacciamatura consigliata.',
  se: [['Pieno campo, fila binata', '75-90', '25-30', '25.000-36.000'], ['Pieno campo, fila semplice', '90-100', '30-40', '25.000-37.000'], ['Serra, fila binata', '40-50', '25-30', '24.000-31.000'], ['Serra, fila semplice', '100', '40-50', '20.000-25.000']],
  n: 'Azoto frazionato a partire dal trapianto, meglio in fertirrigazione.', vol: 800, volS: 1500,
  rac: 'A sviluppo completo, verde oppure a piena colorazione. Taglia con le forbici lasciando un pezzetto di peduncolo.',
  con: 'Verde: non sotto 8 °C, umidità 90-95%, 2-3 settimane. Maturo: 5-7 °C per una settimana. Non con meloni, pomodori o mele.',
  dif: [
    ['Cancrena pedale', 'Seme e piantine sane, acqua non contaminata, varietà resistenti o innesto.', 'Ai primi sintomi.'],
    ['Muffa grigia', 'Arieggia il tunnel, irriga con manichetta, sesti non troppo fitti.', ''],
    ['Batteriosi', BATT, ''],
    ['Piralide', 'In tunnel, reti dalla prima settimana di maggio per tutto il ciclo. Trappole a feromoni da metà maggio.', 'Adulti nelle trappole, uova o fori: di solito metà giugno e metà luglio-metà agosto.'],
    ['Tripide americano', 'Trappole azzurre, 1 ogni 50 m².', 'Presenza.'],
    ['Ragnetto rosso', 'Lancio di 8-12 predatori/m².', 'Presenza.'],
    MIR, ['Cimici', 'Non sfalciare fossi e prati vicini in luglio e agosto.', 'Infestazione diffusa.'], NEMC,
  ],
};

export const DPI = {
  Pomodoro: {
    doc: 'Pomodoro da industria e da consumo a pieno campo', y: 2, rist: 1, fam: 1,
    rot: 'Si può ripetere subito una sola volta in 5 anni; dopo 2 cicli di fila servono 2 anni senza solanacee. Dopo un ciclo solo, niente melanzana, patata o peperone né prima né dopo.',
    se: [['Pieno campo da seme, fila singola', '130-150', '13-16', '40.000-60.000'], ['Pieno campo da seme, fila binata', '30-40 (interbina 150)', '17-20', '60.000-80.000'], ['Serra, monofusto', '100', '30-40', '25.000-33.000'], ['Serra, ad alberello', '100', '80-100', '10.000-12.000']],
    n: 'Prima dell\'impianto non più di 60 kg/ha di azoto di sintesi. In copertura, oltre 100 kg/ha dividi in almeno due volte.',
    mm: [['trapianto', 1.8], ['primi frutti', 3.3], ['frutti sul 2° palco', 4.4], ['10% bacche rosse', 3.8], ['25% bacche rosse', 2.1]], mmN: 'Trapianto del 10 maggio. Alla raccolta non irrigare.',
    lm: [['aprile, fino all\'attecchimento', 7], ['aprile, 1° e 2° palco in fiore', 13.5], ['maggio, prima della raccolta', 11.6], ['maggio, inizio produzione', 15.5], ['giugno', 19.8], ['luglio', 22]], lmN: 'nell\'esempio di maggio: 2 volte a settimana',
    vol: 1000, volS: 1500,
    rac: 'Per conservare o spedire: quando compare l\'alone rosa o il colore sta virando. Per le varietà vendute rosse: oltre il 90% della superficie rossa.',
    con: 'Con alone rosa: 10-13 °C. Rosso maturo: regge 0-5 °C, ma marcisce in fretta.',
    dif: [
      ['Peronospora', 'Segui i bollettini provinciali settimanali.', 'Umidità alta; si parte dalle indicazioni del bollettino.'],
      ['Alternariosi, septoriosi e antracnosi', 'Seme o piantine sane, rotazioni ampie, evita ristagni, limita le irrigazioni.', ''],
      ['Batteriosi', BATT + ' Sarchia.', ''],
      ['Moria delle piantine', 'Terreno drenato, rotazioni ampie.', ''],
      ['Nottua gialla', 'Trappole a feromoni.', '2 piante con uova o larve su 30 controllate.'],
      ['Afidi', 'Di solito si esauriscono in 10 giorni grazie agli insetti utili.', '10% delle piante con colonie in crescita.'],
      ['Nottue terricole', '', '1 larva ogni 5 metri di fila, su piante giovani.'],
      ['Cimici', 'Tratta solo i bordi, vicino a fossi e incolti.', 'Presenza diffusa.'],
      ['Ragnetto rosso', '', 'Solo con focolai precoci e foglie decolorate.'],
      ['Elateridi', 'Mai dopo erba medica per almeno 2 anni; lavorazioni superficiali tra le file.', ''],
    ],
    cv: ['Cartizze F1', 'Livio F1', 'Minuet F1', 'Rosamunda F1', 'Incas F1', 'Bingo F1'],
  },
  Peperone: PEP,
  Peperoncino: { ...PEP, come: 'Peperone' },
  Melanzana: {
    doc: 'Melanzana', y: 2, fam: 1, rot: 'Almeno 2 anni di intervallo (1 con piante innestate). Prima e dopo niente altre solanacee.',
    ep: 'Trapianto dalla seconda metà di marzo (coltura protetta). Allevamento in verticale con reti o fili. Pacciamatura consigliata.',
    se: [['Pieno campo', '80-100', '40-60', '16.000-31.000'], ['Serra, monofusto', '100', '30-40', '25.000-33.000'], ['Serra, ad alberello', '100', '80-100', '10.000-12.000']],
    n: 'Azoto frazionato a partire dal trapianto, in fertirrigazione.',
    lm: [['aprile, fino all\'attecchimento', 7], ['aprile, crescita', 9.1], ['maggio, crescita', 16.1], ['maggio, inizio produzione', 21.7], ['giugno', 27.7], ['luglio-agosto', 30.8]], lmN: 'nell\'esempio di maggio: 2 volte a settimana',
    vol: 800, volS: 1500,
    rac: 'Ancora immatura, a circa 2/3 dello sviluppo: polpa soda e buccia lucida. Se ritardi diventa opaca, spugnosa e piena di semi.',
    con: '10-12 °C, umidità non sotto il 90%, 2-3 settimane. Sotto i 10 °C può macchiarsi.',
    dif: [
      ['Verticilliosi', 'Rotazioni ampie, innesto su pomodoro resistente, distruggi le piante infette.', ''],
      ['Marciumi basali', 'Rotazioni ampie, buon drenaggio, concimazione equilibrata, sesti non fitti.', ''],
      ['Muffa grigia e peronospora', 'Arieggia il tunnel, irriga con manichetta, sesti non troppo fitti.', ''],
      ['Dorifora', '', 'Presenza di larve giovani: prima e seconda generazione.'],
      ['Aleurodidi', 'Trappole gialle, 1 ogni 100 m². In tunnel lanci di insetti utili.', '10 stadi giovanili per foglia.'],
      ['Tripide americano', 'Trappole azzurre, 1 ogni 50 m²; 1-2 predatori/m².', 'Presenza.'],
      ['Ragnetto rosso', 'Lanci ripetuti, 12-16 predatori/m².', 'Focolai con foglie decolorate.'],
      ['Tignola del pomodoro (Tuta)', 'Reti antinsetto.', ''], MIR, NEMC,
    ],
    cv: ['Fantastic F1', 'Nilo F1', 'Sabelle F1'],
  },
  Patata: {
    doc: 'Patata', y: 2, fam: 1, rot: 'Almeno 2 anni di intervallo senza altre solanacee. Contro rizottoniosi il documento consiglia 4-5 anni.',
    ep: 'Solo tuberi-seme certificati. Semina profonda, 8-10 cm, e rincalzatura accurata (contro la tignola).',
    se: [['Pieno campo', '75-90', '16-25', '50.000-70.000 tuberi']],
    n: 'In presemina non più di 60 kg/ha di azoto, il resto in copertura.',
    mm: [['semina', 0.6], ['emergenza', 1.1], ['inizio tuberizzazione', 2.4], ['massimo sviluppo', 4.3]], mmN: 'Fino all\'emergenza irriga solo se lo dice il bollettino; quando le foglie ingialliscono, smetti.',
    vol: 1000,
    rac: 'Buccia ben formata, che non si stacca premendo con il pollice, e foglie secche. Terreno in tempera; tieni i tuberi lontani dalla luce.',
    con: 'Prima 10-15 giorni a 15-20 °C per cicatrizzare le ferite, poi al fresco e al buio con umidità 88-93%. A 4-5 °C non germogliano, ma sotto i 6 °C diventano più dolci.',
    dif: [
      ['Peronospora', 'Tuberi sani, varietà poco suscettibili, elimina le piante nate da tuberi vecchi, impianti non fitti.', 'Piogge, nebbie e 10-25 °C.'],
      ['Alternariosi, sclerotinia e rizottoniosi', 'Rotazioni ampie, tuberi-seme sani.', ''],
      ['Virosi', 'Seme certificato rinnovato ogni anno, elimina piante spontanee e residue.', ''],
      ['Dorifora', '', 'Infestazione generalizzata.'],
      ['Tignola', 'Rincalza bene, raccogli in tempo e porta subito in magazzino.', '20 catture in 2 settimane nelle trappole a feromoni.'],
      ['Elateridi', 'Evita irrigazioni tardive vicino alla raccolta; sovesci di brassicacee negli anni prima.', 'Presenza di larve alla semina.'],
      ['Nematodi', 'Rotazioni lunghe con cereali, leguminose, composite, liliacee. Non con solanacee, cucurbitacee e carota.', ''],
    ],
    cv: ['Agata'],
  },
  Zucchina: {
    doc: 'Zucchino', y: 1, cy: 3, fam: 1, rot: 'Con un ciclo l\'anno: 1 anno oppure 3 cicli di altre colture brevi. Con più cicli nell\'anno: 2 anni (1 con piante innestate). Prima e dopo niente altre cucurbitacee.',
    ep: 'Trapianto dalla seconda metà di marzo (coltura protetta). Pacciamatura consigliata.',
    se: [['Serra, ad alberello (l\'unico indicato)', '100', '50-60', '17.000-20.000']], n: N100,
    lm: [['marzo-aprile, prima della fioritura', 2.2], ['aprile, fioritura', 3.7], ['maggio, fioritura', 5.3], ['maggio, dalla 1ª raccolta', 8], ['giugno, dalla 1ª raccolta', 10.5]], lmN: 'turno non chiaro nel documento: il suo esempio riporta i valori del cetriolo',
    vol: 800, volS: 1500,
    rac: 'Ogni 1-2 giorni, nelle ore meno calde, prima che il frutto si gonfi. Taglia a mano senza ammaccare.',
    con: '7-10 °C (mai sotto 7), umidità 90-95%, al massimo 10-14 giorni. Con il fiore solo pochi giorni.',
    dif: [
      ['Mal bianco', '', 'Ai primi sintomi, poi ogni 7-14 giorni secondo la stagione.'],
      ['Peronospora', 'Non irrigare a pioggia.', 'Umidità alta e 10-30 °C.'],
      ['Sclerotinia e muffa grigia', 'Arieggia il tunnel, limita le irrigazioni, sesti non fitti, elimina le piante malate.', ''],
      ['Batteriosi', BATT, ''], VIRC,
      ['Afide delle cucurbitacee', 'Se hai lanciato insetti utili, tratta solo i focolai.', 'Infestazione diffusa o a focolai.'],
      ['Ragnetto rosso', '1-2 lanci, 8-12 predatori/m².', 'Presenza.'],
      ['Aleurodidi', 'Trappole gialle, 1 ogni 100 m².', '10 stadi giovanili per foglia.'], MIR, NEMC,
    ],
    cv: ['Dozza F1', 'Galilée F1'],
  },
  Cetriolo: {
    doc: 'Cetriolo', y: 2, fam: 1, rot: 'In pieno campo almeno 2 anni; in coltura protetta bastano 3 cicli brevi di altre colture. Prima e dopo niente altre cucurbitacee.',
    ep: 'Trapianto dalla seconda metà di marzo (coltura protetta). Allevamento in verticale con reti o fili. Pacciamatura consigliata.',
    se: [['1 pianta per buca', '100-150', '40-50', '13.500-25.000'], ['2 piante per buca', '100-150', '40-50', '27.000-50.000']], n: N100,
    lm: [['prima del trapianto', 13], ['fino all\'attecchimento', 15.6], ['fino alla 1ª raccolta', 20.8], ['raccolte di maggio', 16.9], ['raccolte di giugno', 27], ['raccolte di luglio', 31]], lmN: 'nell\'esempio, fino alla 1ª raccolta: 1 volta a settimana',
    vol: 1500,
    rac: 'A sviluppo parziale, quando è ancora verde intenso: se ingiallisce non si vende.',
    con: '10-13 °C, umidità 95%, 10-15 giorni. Lontano da frutta che matura (etilene).',
    dif: [
      ['Peronospora', 'Fai circolare l\'aria, limita le irrigazioni.', ''],
      ['Mal bianco', 'Varietà resistenti o tolleranti.', 'Ai primi sintomi, poi ogni 7-14 giorni.'],
      ['Sclerotinia e botrite', 'Arieggia, evita ristagni e ferite, elimina le piante malate.', ''],
      ['Batteriosi', BATT, ''], VIRC,
      ['Afide delle cucurbitacee', '3-4 lanci di 1-2 insetti utili/m².', 'Infestazione generalizzata o focolai.'],
      ['Aleurodidi', 'Trappole gialle, 1 ogni 100 m².', '20 adulti per trappola a settimana.'],
      ['Tripide americano', 'Trappole azzurre, 1 ogni 50 m².', 'Presenza.'],
      ['Ragnetto rosso', '8-12 predatori/m².', 'Presenza.'],
      ['Cimice asiatica', 'Reti antinsetto.', ''], NEMC,
    ],
    cv: ['Induran F1'],
  },
  Zucca: {
    doc: 'Zucca', y: 2, fam: 1, rot: 'Almeno 2 anni di intervallo. Prima e dopo niente altre cucurbitacee.', ep: 'Impianto a maggio.',
    se: [['Pieno campo', '200-300', '100-200', '3.000']], n: N100, vol: 1000,
    rac: 'A completa maturità (il documento indica ottobre-novembre).',
    con: 'Prima 2 settimane a 25-28 °C in ambiente ventilato, poi 10-13 °C con umidità 60-70%: 3-6 mesi secondo la varietà.',
    dif: [
      ['Mal bianco', '', 'Ai primi sintomi, poi ogni 7-14 giorni.'],
      ['Peronospora', 'Distruggi i residui infetti, non irrigare a pioggia.', ''],
      ['Batteriosi', BATT + ' Non irrigare a pioggia.', ''],
      ['Virosi', 'Piantine sane, elimina le piante virosate.', ''],
      ['Afide delle cucurbitacee', '', 'Infestazione generalizzata o focolai.'],
      ['Ragnetto rosso', '8-12 predatori/m².', 'Presenza.'], ['Nottue fogliari', '', 'Presenza.'], ELA,
    ],
    cv: ['Delica F1', 'Marina di Chioggia', 'Violina'],
  },
  Melone: {
    doc: 'Melone', y: 2, fam: 1, rot: 'Almeno 2 anni di intervallo. Prima e dopo niente altre cucurbitacee. Eccezioni per piante innestate e varietà resistenti al fusarium.',
    se: [['Pieno campo, 2 piante per buca', '250', '120-150', '7.000-9.000'], ['Semiforzato, 2 piante per buca', '200-250', '120-140', '6.000-8.000'], ['Serra in verticale, 1 pianta', '100-150', '80-100', '7.000-12.000']],
    n: 'Oltre 100 kg/ha di azoto, almeno due interventi a partire dal trapianto, meglio in fertirrigazione.',
    lm: [['aprile, dopo l\'attecchimento', 11], ['maggio, prima dell\'allegagione', 7.5], ['maggio, dopo l\'allegagione', 9], ['giugno, prime raccolte', 18], ['luglio, raccolta', 20]], lmN: 'aprile 1 volta a settimana, poi 2; terreni sciolti, trapianto nella seconda metà di marzo',
    vol: 1000,
    rac: 'Quando il frutto si stacca dal peduncolo. Grado zuccherino almeno 11 °Brix.',
    con: 'Meglio non oltre 7 giorni in frigo (14 le varietà a lunga conservazione); da 0-2 a 8-10 °C secondo la varietà.',
    dif: [
      ['Peronospora', 'Distruggi i residui infetti, arieggia, non bagnare le foglie.', 'Periodi umidi, 10-30 °C.'],
      ['Mal bianco', 'Varietà resistenti, soprattutto per i cicli tardivi.', 'Ai primi sintomi, poi ogni 7-14 giorni.'],
      ['Fusariosi', 'Varietà resistenti o innesto; trapianta con vasetto di torba per non ferire le radici.', ''],
      ['Cancro gommoso', 'Seme sano, varietà tolleranti.', ''], ['Batteriosi', BATT, ''], VIRC,
      ['Afidi', '', 'Subito ai primi alati, prima che le foglie si accartoccino.'],
      ['Nottue fogliari', 'Trappole a feromoni.', '2 piante con uova o larve su 30.'],
      ['Ragnetto rosso', 'Almeno 8 predatori/m² con attacco generalizzato.', 'Prima comparsa.'], NEMC,
    ],
    cv: ['Bacir F1'],
  },
  Anguria: {
    doc: 'Anguria', y: 2, fam: 1, rot: 'Mai anguria dopo anguria: almeno 2 anni. Prima e dopo niente altre cucurbitacee. Con piante innestate: 3 anni su 5.',
    ep: 'Pacciamatura consigliata (telo PE fumé 0,05 mm). Semina diretta: 4-5 semi per postarella, a 2 cm.',
    se: [['Terreno medio-scarso', '200-250', '150-200', '2.000-3.000'], ['Terreno fertile, varietà vigorose', '300', '200', '1.700']], vol: 1000,
    rac: 'Macchia a terra crema o giallo pallido, viticcio vicino al frutto secco, suono cupo. Almeno 9,5 °Brix. Il momento giusto dura una decina di giorni. Taglia il peduncolo lungo.',
    con: '7-10 °C, umidità 90%, non oltre 7-10 giorni. Lontano da frutta che matura (etilene).',
    dif: [
      ['Peronospora', 'Distruggi i residui infetti, non bagnare le foglie.', ''],
      ['Oidio', '', 'Ai primi sintomi, poi ogni 7-10 giorni.'],
      ['Alternariosi e antracnosi', 'Rotazioni ampie, varietà tolleranti, seme sano.', ''],
      ['Batteriosi', BATT, ''], VIRC,
      ['Afidi', '', 'Subito ai primi alati, prima che le foglie si accartoccino.'],
      ['Nottue fogliari', '', '2 piante con uova o larve su 30.'],
      ['Ragnetto rosso', 'Almeno 8 predatori/m² con attacco generalizzato.', 'Focolai con foglie decolorate.'], NEMC,
    ],
  },
  'Cavolo cappuccio': { ...CAV, ep: 'Trapianto da fine giugno al 15 agosto (ciclo invernale).', se: [['Pieno campo', '50-70', '40-60', '28.000-35.000']], con: '0 °C, umidità 90-95%, 2-3 mesi.' },
  Verza: { ...CAV, ep: 'Trapianto da fine giugno al 15 agosto (ciclo invernale).', se: [['Pieno campo', '60-70', '30-60', '30.000-45.000']], con: '0-0,5 °C, umidità 85-90%, 2-3 mesi.' },
  Cavolfiore: { ...CAV, ep: 'Trapianto: 15 marzo-aprile, luglio-agosto, oppure settembre (non oltre la seconda decade).', se: [['Pieno campo', '60-80', '50-70', '25.000-30.000']], rac: 'Quando l\'infiorescenza è sviluppata ma ancora ben serrata.', con: '0 °C, umidità 90-95%, 20-30 giorni.' },
  Broccolo: { ...CAV, ep: 'Trapianto: gennaio-febbraio, luglio-agosto, oppure ottobre.', se: [['Pieno campo', '50-70', '40-70', '30.000-40.000']], rac: 'Quando l\'infiorescenza è sviluppata ma ancora ben serrata.', con: '0-2 °C, umidità 90-95%, 20 giorni.' },
  'Cavolo nero': { ...CAV, ep: 'Da gennaio a fine agosto (dato del cavolo riccio: il cavolo nero non ha una riga sua).', se: [['Cavolo riccio, il più vicino', '50-60', '25-40', '40.000-80.000']] },
  'Cime di rapa': { ...CAV, ep: 'Dal 10 agosto al 10 ottobre.', se: [['Pieno campo', '20-25', '3-5', '']], cv: ['Novantina', 'Sessantina'] },
  'Cavolo rapa': CAV,
  'Cavoletti di Bruxelles': CAV,
  'Cavoli asiatici': CAV,
  Rucola: {
    doc: 'Rucola', rot: 'Si possono fare più cicli nello stesso anno, purché tra due cicli ci sia una coltura di un\'altra famiglia o almeno 60 giorni senza coltura.',
    ep: 'Terreno profondo, drenato, pH tra 6 e 7. In inverno copri con tessuto non tessuto. Rucola selvatica: al massimo 8 kg/ha di seme.',
    se: [['Semina di precisione a prose', '30', '', '']], n: 'Con più tagli dividi l\'azoto e danne meno a quelli dopo il primo.', irr: 'Consigliata la microirrigazione.', vol: 800,
    rac: 'Evita ogni stress al taglio: è molto deperibile. Cura l\'igiene.',
    dif: [
      ['Peronospora', 'Rotazioni ampie, terreno drenato, piante più distanziate, varietà resistenti.', 'Piogge frequenti e umidità alta.'],
      ['Alternaria e fusarium', 'Seme sano, togli i residui infetti.', ''],
      ['Botrite e sclerotinia', 'Irriga con manichetta, evita ristagni, semine non fitte.', ''],
      ['Altiche', '', 'Presenza.'], ['Afidi', '', 'Presenza; in estate calano da soli.'],
      ['Aleurodidi', 'Pannelli gialli per il controllo.', 'Presenza.'], MIR, LIM,
    ],
  },
  Ravanello: {
    doc: 'Ravanello', y: 1, cy: 2, fam: 1, rot: '1 anno oppure 2 cicli di altre colture brevi. Prima e dopo niente crucifere. Non alternarlo con barbabietola da zucchero (nematode comune).',
    ep: 'Semina da fine settembre a inizio ottobre, oppure da fine febbraio ai primi di marzo.', se: [['Pieno campo', '10-15', '3-4', '2-3 milioni']],
    n: 'Azoto tutto in presemina o, meglio, diviso tra presemina e copertura.', vol: 600, rac: 'Dopo 30-60 giorni secondo varietà ed epoca.',
    con: 'Con foglie: 3-5 giorni a 0-1 °C. Senza foglie: 10-15 giorni a 0-1 °C. Umidità 92-95%.',
    dif: [
      ['Peronospora e alternariosi', 'Rotazioni ampie, seme sano, togli piante e residui infetti.', ''],
      ['Altica', '', 'Infestazione generalizzata, nelle prime ore del mattino.'], ['Nematode', 'Terreni senza Heterodera schachtii.', ''], ELA, LIM,
    ],
  },
  Carota: {
    doc: 'Carota', y: 3, fam: 1, rot: '3 anni di intervallo (2 se l\'analisi esclude i nematodi). Prima e dopo niente altre ombrellifere.',
    ep: 'Semine autunnali e invernali: copri con film PE per anticipare la raccolta di circa 20 giorni, seminando in solchetti di 10 cm.',
    se: [['A bande larghe 6-7 cm', '25-35 tra le bande', '', '1,4-1,8 milioni']], n: N100, vol: 600,
    rac: 'Non troppo presto (più zuccheri e carotene se matura) né troppo tardi: cuore legnoso, spaccature, colletto verde.',
    con: 'Da -1 a 0 °C, umidità oltre il 90%, fino a 9 mesi. Lontano da frutta che matura: diventa amara.',
    dif: [
      ['Alternariosi', 'Interra bene i residui, rotazioni ampie, seme sano, irriga con misura.', 'Ai primi sintomi.'],
      ['Marciumi basali', 'Poco azoto, rotazione con cereali.', ''],
      ['Mosca della carota', 'Trappole gialle, almeno 3. Dove è ricorrente, semina dopo il volo di luglio.', ''],
      ['Nematodi', 'Sovescio di rucola, senape o rafano interrato almeno 15 giorni prima della semina.', ''], ['Afidi', '', 'Presenza su piante in crescita.'], ELA,
    ],
    cv: ['Allyance F1'],
  },
  Cipolla: {
    doc: 'Cipolla', y: 1, fam: 1, rot: 'Almeno 1 anno con altre specie, non liliacee (aglio, porro, scalogno). Contro la fusariosi: 8-10 anni sul terreno contaminato.',
    ep: 'Semina a 2-3 cm: precocissime da metà agosto a inizio settembre, precoci a metà febbraio, medie e tardive a fine febbraio.',
    se: [['Precocissime e precoci', '16-18', '4-5', '1,2-1,4 milioni'], ['Medie, bulbo grosso', '20', '4-5', '900.000-1,1 milioni'], ['Tardive, bulbo grosso', '20', '5-6', '800.000-1 milione']],
    n: 'Azoto frazionato dalla semina all\'ingrossamento dei bulbi.',
    mm: [['semina', 0.6], ['emergenza', 1.1], ['2 foglie vere', 1.7], ['inizio bulbo', 3.1]], mmN: 'Fino all\'emergenza irriga solo se lo dice il bollettino; con il 20% delle piante piegate, smetti.', vol: 600,
    rac: 'Quando la maggior parte delle foglie è piegata a terra. Poi asciugatura al sole finché il collo non rotola tra le dita.',
    con: '0 °C con umidità 70-75%, 4-8 mesi. A temperatura ambiente 2-3 mesi. Bulbi ben asciutti; le bianche al buio.',
    dif: [
      ['Peronospora', 'Poco azoto, buon drenaggio.', 'Piogge ripetute e umidità alta: segui i bollettini.'],
      ['Fusariosi', 'Semi e bulbi sani, varietà tolleranti, bulbi ben asciutti in magazzino.', ''],
      ['Batteriosi', 'Rotazioni ampie, evita ferite, azoto equilibrato, asciuga bene i bulbi.', ''],
      ['Mosche dei bulbi', '', 'Primi danni dopo semine con temperature miti.'], ['Tripide', '', 'Presenza.'], NEMB, ELA,
    ],
    cv: ['Ramata di Milano'],
  },
  Aglio: {
    doc: 'Aglio', y: 3, fam: 1, rot: 'Almeno 3 anni di intervallo. Prima e dopo niente altre liliacee (cipolla, porro, scalogno).',
    ep: 'Pianta a 5-6 cm di profondità. Non rullare dopo l\'impianto.', se: [['Pieno campo', '30-33', '12-15', '250.000-270.000']],
    n: 'Azoto in almeno due volte: all\'emergenza e dalla ripresa di primavera alla 5ª-6ª foglia.', irr: 'Da metà maggio a fine giugno l\'acqua decide il bulbo: se non piove, 1-2 irrigazioni a pioggia da 30-35 mm.', vol: 600,
    rac: 'Da consumo fresco: dalla seconda metà di giugno. Da conservare: prima metà di luglio. Poi 10-15 giorni al sole.',
    con: 'In cella da -3 a -4 °C, umidità 70-75%. A temperatura ambiente 2-3 mesi, sotto il 75% di umidità.',
    dif: [
      ['Ruggine', 'Rotazioni lunghe.', 'Ai primi sintomi.'], ['Marciume dei bulbi', 'Evita ristagni, aglio da seme sano, sarchia, non ferire i bulbilli.', ''],
      ['Batteriosi', BATT, ''], ['Peronospora', '', 'Piogge ripetute e umidità alta.'], ['Mosca dell\'aglio', 'Catture con attrattivi alimentari.', ''], NEMB, ELA,
    ],
  },
  Porro: {
    doc: 'Porro', y: 1, rot: 'Un ciclo ogni 2 anni.', ep: 'Trapianto da marzo a luglio-agosto secondo la varietà. Interra le piantine a 8-15 cm.', se: [['Trapianto', '50-60', '10-15', '135.000-160.000']],
    n: 'Azoto frazionato dalla semina all\'ingrossamento.', vol: 600, rac: 'Quando il fusto ha il diametro della varietà, in giornate asciutte. Da luglio a marzo-aprile.', con: '0-1 °C, umidità 90-95%, circa 2 settimane. Meglio lasciarlo in campo e raccogliere al bisogno.',
    dif: [
      ['Peronospora', 'Poco azoto, meno irrigazioni, distruggi i residui infetti.', 'Piogge persistenti.'], ['Ruggine', 'Rotazioni lunghe, distruggi i residui.', 'Prime pustole.'],
      ['Marciumi basali', 'Rotazioni lunghe, evita ristagni.', ''], ['Mosche', 'Rotazioni ampie.', 'Primi danni.'], ['Tripidi', '', 'Focolai su piantine giovani, colture estive e autunnali.'], NEMB,
    ],
  },
  Scalogno: {
    doc: 'Scalogno', y: 5, fam: 1, rot: 'Almeno 5 anni di altre colture non liliacee. Attenzione: con una rotazione di 5 anni ne passano solo 4.',
    se: [['Da bulbilli', '45', '10-15', '140.000-200.000'], ['Da seme', '15-20', '3-5', '1,5-2 milioni']], ep: 'Profondità 1-2 cm.', vol: 800,
    rac: 'Quando la maggior parte delle foglie è piegata a terra. Lascia i bulbi in campo 5-6 giorni ad asciugare.', con: '0-2 °C, umidità 70-75%, con bulbi ben asciutti.',
    dif: [
      ['Peronospora e botrite', 'Buon drenaggio, irriga solo se serve, poco azoto, bulbi da seme sani.', ''], ['Fusariosi', 'Rotazioni di 8-10 anni sul terreno contaminato, varietà tolleranti, bulbi asciutti in magazzino.', ''],
      ['Batteriosi', 'Rotazioni ampie, evita ferite, non irrigare a pioggia.', ''], ['Tripide', '', 'Presenza.'], NEMB, ELA,
    ],
  },
  Fagiolino: {
    doc: 'Fagiolino', y: 1, cy: 2, rot: '1 anno oppure 2 cicli di altre colture brevi. Dopo 2 cicli di fila nello stesso anno: 1 anno.',
    ep: 'Semina dai primi di aprile ai primi di agosto, a 2-3 cm. Le semine di giugno sono le più difficili.', se: [['Da industria', '45-50', '4-5', '']],
    n: 'Azoto in presemina e in copertura a 4-5 foglie vere.', mm: [['semina', 1.2], ['emergenza', 2.1], ['4 foglie vere', 3.3], ['abbozzi fiorali', 4.4], ['baccello di 2 cm', 3.8]], mmN: 'Semina di maggio. Alla raccolta non irrigare.', vol: 800,
    rac: 'Baccelli con semi piccoli e senza filo. Raccogli a mano; in frigo entro 5-8 ore, mai al sole.', con: '7-8 °C, umidità 92-97%, al massimo 5-7 giorni (meglio 1-2).',
    dif: [
      ['Antracnosi', 'Varietà resistenti, rotazioni ampie, seme sano, distruggi i residui.', 'Piogge persistenti.'], ['Rizottonia e sclerotinia', 'Seme sano, rotazioni ampie, poco azoto.', ''],
      ['Batteriosi', BATT, ''], ['Ruggine', '', 'Dalla fioritura, con umidità alta e 20-24 °C.'], ['Mosca dei semi', 'Seme vigoroso, semine non precoci e non profonde.', ''],
      ['Afidi', '', 'Prime colonie in crescita.'], ['Piralide', '', 'Dalla formazione del baccello.'], ['Tripide', '', '8-10 individui per fiore (raccolte di agosto-settembre).'], ['Ragnetto rosso', '', '2-3 forme mobili per foglia, attacchi precoci.'],
    ],
  },
  Pisello: {
    doc: 'Pisello', y: 1, cy: 3, rot: 'Mai pisello dopo pisello: 1 anno oppure 3 cicli di altre colture brevi.', se: [['Da mercato fresco', '18-20', '4-5', '0,9-1,2 milioni di semi']], ep: 'Semina a 4-5 cm.',
    n: 'Azoto in copertura, dopo l\'emergenza.', irr: 'Di solito non serve irrigare. Solo su colture tardive, irrigazioni di soccorso.', vol: 800,
    dif: [
      ['Marciumi da funghi del terreno', 'Seme sano o conciato, rotazioni ampie, poco azoto.', ''], ['Peronospora e antracnosi', 'Rotazioni ampie, seme sano, varietà resistenti.', 'Solo attacchi precoci.'],
      ['Mal bianco', 'Varietà resistenti.', 'Solo con attacco elevato.'], ['Batteriosi', BATT, ''], ['Afidi', '', 'Infestazione diffusa e colonie in crescita.'], ['Nottue', '', '1 larva/m².'],
    ],
  },
  Cece: {
    doc: 'Cece', y: 1, cy: 3, fam: 1, rot: '1 anno oppure 3 cicli di altre colture brevi. Prima e dopo niente altre leguminose.', ep: 'Semina da febbraio a marzo, a 4-6 cm.',
    se: [['Pieno campo', '45-50', '6,5-8', '250.000-300.000']], n: 'Azoto in copertura a 4-5 foglie vere.', vol: 800,
    dif: [['Antracnosi', 'Seme controllato, rotazioni di almeno 4 anni.', ''], ['Mal bianco', 'Cultivar tolleranti.', 'Sintomi diffusi.'], ['Marciumi basali', 'Poco azoto, rotazione con cereali.', ''], ['Batteriosi', BATT, ''], ['Afidi', '', 'Prime colonie in crescita.']],
  },
  Lattuga: {
    doc: 'Lattuga', y: 1, cy: 1, fam: 1, rot: 'Con un ciclo l\'anno: almeno 1 ciclo di altre colture non composite. Con più cicli di fila nell\'anno: 1 anno. Prima e dopo niente radicchio, cicoria o indivia.',
    ep: 'Appoggia il cubetto con il colletto fuori terra, poi irriga. Nei periodi freddi copri con tessuto non tessuto.',
    se: [['Pieno campo, terreno sabbioso', '35', '35', '81.500'], ['Pieno campo, medio impasto', '30-35', '30-35', '81.500-111.000'], ['Iceberg', '40', '35-40', '62.500-71.500'], ['Serra', '30-35', '25-30', '95.000-133.000']], n: N100,
    irr: 'Tieni il terreno umido, meglio con microirrigazione. Quando si forma il cespo non bagnare le foglie: botrite e peronospora.', vol: 800,
    rac: 'La mattina presto, a cespo formato e prima che salga a fiore. In magazzino entro 6 ore.', con: '0 °C, umidità oltre il 95%, 20-30 giorni.',
    dif: [
      ['Peronospora', 'Varietà resistenti, rotazioni ampie, terreno drenato, piante più distanziate.', 'Piogge frequenti e umidità alta.'],
      ['Marciume basale', 'Pacciamatura e prose alte, evita ristagni, solarizzazione, elimina le piante malate.', 'Subito dopo il trapianto.'],
      ['Marciume del colletto', 'Rotazioni ampie, piantine sane, poco azoto, buon drenaggio.', 'Subito dopo il trapianto.'],
      ['Batteriosi', BATT, ''], ['Afidi', '', 'Presenza; forti in primavera e autunno.'], ['Nottue fogliari', '', 'Infestazione generalizzata; iceberg prima che il cespo si chiuda.'],
      ['Miridi', 'Non sfalciare fossi e prati vicini in luglio e agosto. Iceberg e romana le più colpite.', 'Presenza.'], ['Minatrice fogliare', 'Trappole gialle; insetti utili alla comparsa di 20 adulti.', 'Mine o punture sulle foglie.'], LIM,
    ],
    cv: ['Sandalina', 'Flavius'],
  },
  Radicchio: { ...CIC, se: [['Rosso di Chioggia, di Treviso, Castelfranco', '40-50', '25-35', '80.000-100.000'], ['Rosso di Verona precoce', '30-40', '12-18', '150.000-200.000'], ['Rosso di Verona tardivo', '30-40', '20-28', '80.000-140.000']], rac: 'Chioggia: foglie rosse e cespo sferico compatto; se ritardi si allunga. Meglio la mattina presto.', con: '0 °C, umidità 95-98%, al massimo 2 settimane. Chioggia da -2 a -3 °C, anche oltre 3 mesi.', cv: ['Vasari F1'] },
  Cicoria: { ...CIC, se: [['Catalogna', '40-50', '25-30', '80.000-100.000']], rac: 'Secondo dimensione, peso, forma e colore del cespo. Meglio la mattina presto.', con: '0 °C, umidità 95-98%, al massimo 2 settimane.' },
  'Indivia e scarola': { ...CIC, se: [['Riccia e scarola', '40', '35', '55.000-60.000']], con: '0 °C, umidità 90-95%, 20 giorni.', cv: ['Samoa', 'Quintana'] },
  Spinacio: {
    doc: 'Spinacio', y: 1, cy: 2, rot: '1 anno oppure 2 cicli di altre colture brevi. Con 2 cicli di fila nell\'anno: 2 anni.', se: [['Semina', '15-25', '2,8-3,5', '1,5-2,5 milioni di semi']], ep: 'Semina con 30-40 kg/ha di seme.', n: N100, vol: 700,
    dif: [
      ['Peronospora', 'Rotazioni molto ampie, varietà resistenti, seme sano, distruggi i residui.', 'Piogge ripetute e foglie bagnate a lungo.'], ['Marciumi basali e botrite', 'Buon drenaggio, semine non fitte, irriga con manichetta.', ''],
      ['Cercosporiosi', 'Non tenere bagnate a lungo le foglie.', 'Ai primi sintomi.'], ['Antracnosi', 'Seme sano, rotazioni ampie.', ''], ['Afidi e virosi', 'Varietà resistenti.', ''], ['Nottue fogliari', '', 'Focolai.'], LIM,
    ],
  },
  Bietola: {
    doc: 'Bietola da foglie e da coste', y: 2, cy: 2, rot: 'Con un ciclo l\'anno: almeno 2 cicli di altre colture. Con 2 cicli di fila nell\'anno: 2 anni.', se: [['Trapiantata', '30-35', '25-35', ''], ['Seminata', '20-25', 'fila continua', '']], n: N100,
    irr: 'In primavera irriga subito dopo la semina; in estate e autunno 4-5 giorni prima e subito dopo. Coefficienti: semina 0,38; emergenza 0,50; file chiuse 0,80; massima copertura 1,00; raccolta 0,60.', vol: 700,
    dif: [
      ['Cercospora', 'Rotazioni ampie.', 'Prime macchie sulle foglie esterne.'], ['Peronospora', 'Rotazioni ampie, seme sano.', ''], ['Mal vinato e marciume secco', 'Seme sano, evita ristagni, distruggi le piante malate e le vicine.', ''],
      ['Mosca', 'Rotazioni ampie.', ''], ['Lisso', 'Rotazione di almeno 4 anni.', ''], ['Afidi e altica', '', 'Infestazioni diffuse.'], LIM, ELA,
    ],
  },
  'Mais dolce': {
    doc: 'Mais dolce', cy: 1, y: 1, rot: 'Mai mais dopo mais.', ep: 'Semine precoci più fitte, tardive più rade.', se: [['Semina precoce', '75', '19,6-21', '63.000-68.000'], ['Semina tardiva', '75', '22-24', '55.000-60.000']],
    n: 'In presemina al massimo il 30% dell\'azoto e non oltre 70 kg/ha; il resto in copertura.', mm: [['semina', 0.9], ['6ª foglia', 1.8], ['levata', 3.3], ['pennacchio', 5.6], ['sete scure', 3.5]], mmN: 'Fino alla 6ª foglia irriga solo se lo dice il bollettino; a fine maturazione lattea, smetti.', vol: 600,
    dif: [
      ['Carbone', 'Concimazione equilibrata, rotazioni ampie, distruggi i tumori prima che liberino le spore.', ''], ['Marciume del fusto', 'Semine non fitte, poco azoto, ibridi resistenti.', ''],
      ['Piralide', 'Trincia gli stocchi e ara presto.', 'Adulti nelle trappole a feromoni.'], ['Elateridi', 'Non dopo prati stabili per 2 anni; sarchia più volte.', 'Presenza accertata alla semina.'], ['Virosi', 'Tieni puliti i campi dalle graminacee infestanti.', ''],
    ],
  },
  Cardo: {
    doc: 'Cardo', y: 2, cy: 3, rot: '2 anni oppure 3 cicli di altre colture.', ep: 'Semina non oltre maggio (3-4 semi per buca) o trapianto dalla prima decade di giugno.', se: [['Semina o trapianto', '120', '40-50', '17.000-21.000']], n: N100, vol: 1000,
    dif: [['Muffa grigia', 'Poco azoto, buon drenaggio.', 'Bagnature prolungate.'], ['Marciumi basali', 'Poco azoto, rotazione con cereali.', ''], ['Afidi', '', 'Infestazioni diffuse.'], ['Depressaria', '', '6-10 mine per foglia.'], ['Altri fitofagi', 'Rotazioni ampie.', ''], ELA],
  },
  Fragola: {
    doc: 'Fragola', y: 2, fam: 1, rot: 'Almeno 2 anni con specie non rosacee. Solo piante certificate esenti da virus.', ep: 'File binate su telo pacciamante. Pieno campo: piante frigoconservate dal 27 luglio al 5 agosto, fresche dal 20 al 30 agosto. Tunnel: dal 20 luglio al 10 agosto, coperto entro gennaio.',
    se: [['Pieno campo, frigoconservate', '30-35', '35-40', ''], ['Pieno campo, fresche', '30-35', '30-35', ''], ['Tunnel, frigoconservate', '30-35', '30-35', '']], n: 'Prima del trapianto non più di 60 kg/ha di azoto. In copertura, oltre 100 kg/ha dividi in almeno due volte, meglio in fertirrigazione.', vol: 800,
    rac: 'Quando ha il colore tipico della varietà, a mano con il calice e 5-10 mm di peduncolo. Le varietà di riferimento maturano nella seconda decade di maggio.', con: 'In frigo subito: 0 °C, umidità 95%, al massimo 5-8 giorni tra raccolta e consumo.',
    dif: [
      ['Oidio', 'Non eccedere con l\'azoto.', ''], ['Muffa grigia', 'Irriga con manichetta e non sopra la chioma, togli foglie vecchie e frutti colpiti, varietà poco suscettibili.', 'Fioritura, con foglie bagnate a lungo.'],
      ['Marciume bruno e antracnosi', 'Piante sane, non irrigare sopra la chioma, elimina le piante infette.', ''], ['Batteriosi', 'Stoloni controllati, rotazioni di 3-4 anni, concimazione equilibrata.', ''],
      ['Moscerino dei piccoli frutti', 'Trappole con aceto di mele, togli subito i frutti colpiti.', ''], ['Afidi', '18-20 larve di crisopa/m².', 'Alla comparsa.'], ['Ragnetto rosso', '5-8 predatori/m².', 'Infestazione generalizzata.'], ['Nematodi', 'Solarizzazione tra giugno e agosto per almeno 50 giorni.', ''],
    ],
    cv: ['Sandra'],
  },
  Asparago: {
    doc: 'Asparago', y: 5, rot: 'Almeno 5 anni prima di ripiantarlo. Mai dopo patata, erba medica, carota o barbabietola (mal vinato).', se: [['Pieno campo', '120-140', '30-35', '20.000-28.000']],
    n: 'All\'impianto: azoto frazionato dal trapianto a metà agosto. In produzione: prima della raccolta e da fine raccolta a metà agosto.', mm: [['fine raccolta', 2.5], ['bottone fiorale', 3.3], ['fiori e foglie', 4.2]], mmN: 'Con l\'80% di bacche rosse, smetti.', vol: 1000,
    rac: 'Dal 2° anno al massimo 6-7 giorni, al 3° anno 30-40, dal 4° in poi 60. Dopo il taglio tieni i turioni all\'ombra, coperti con teli bagnati.', con: '0 °C (10 giorni) poi 2 °C (altri 10), umidità 92-98%.',
    dif: [
      ['Ruggine', 'Distruggi la vegetazione in autunno, elimina gli asparagi selvatici vicini, varietà tolleranti.', ''], ['Stemfiliosi', 'In autunno e inverno elimina le stoppie e lavora il suolo.', ''],
      ['Fusariosi', 'Zampe e piantine sane, meglio le piantine.', ''], ['Mal vinato', 'Rotazione con piante poco sensibili, distruggi le piante malate e le vicine.', ''], ['Criocere', '', 'Elevata presenza di larve o adulti.'], ['Ipopta', 'Togli i foderi che emergono; prosegui la raccolta 20 giorni oltre il termine.', ''],
    ],
    cv: ['Vittorio F1'],
  },
  Finocchio: {
    post: 1, rac: 'Circa 80 giorni i precoci, 100-130 i medi e tardivi. In giornate asciutte, prima che le gemme interne ingrossino.', con: '0 °C, umidità 92-95%, al massimo 2-3 settimane; oltre 3-5 giorni proteggilo con un film.',
  },
};
