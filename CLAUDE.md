# PreciHortus

App per organizzare un orto di precisione: aiuole, rotazioni, calendario colturale, lavorazioni, registro di campo, mappa satellitare e GPS.

## Chi la usa

- Un solo utente: studente di Tecnologie Agrarie (Unibo), non è uno sviluppatore. Spiegagli in italiano, in modo semplice, cosa stai facendo e perché, e cosa deve fare lui (installazioni, account, click).
- La usa soprattutto dal telefono, in campo. Interfaccia in italiano, pensata prima per il mobile.
- Terreno: circa 2.000 m² (più 1.500 m² sbloccabili) in provincia di Bologna. In futuro anche la planimetria di un'azienda agricola mista in collina (Guiglia, MO).

## Punto di partenza

`legacy/index.html` è la versione attuale: un'app in un unico file HTML nata come artifact di Claude. **Contiene la logica e i dati da conservare tutti**:

- catalogo di 46 specie (`CROPS`, `PER`, `BOT`) e 395 cultivar del catalogo piantine Orto Mio 2025 (`CV` + `ADD`), con finestre di trapianto e cicli;
- rotazione a 5 gruppi (solanacee, cucurbitacee, brassicacee, radici e bulbi, leguminose e foglia) più perenni fuori rotazione;
- blocchi **intercalati** (aiuola 1 = blocco A, 2 = B, … 6 = A): due aiuole vicine non hanno mai la stessa famiglia. Settori da 5 aiuole;
- calcolo di vivaio, trapianto, raccolta, lavorazioni del terreno per coltura (`ops`, `EXTRA`), avvisi su rotazione, sovrapposizioni e famiglie uguali vicine;
- registro (irrigazione, fertirrigazione, raccolto, vendite, trattamenti) con riepilogo per aiuola: litri, kg, €/m², litri per kg.

Nel legacy i dati si salvano con `claude.use("db")`, che **fuori da Claude non esiste**: va sostituito. Il formato del backup (pulsante "Copia backup") è `{cfg, plants, logs}`: la nuova app deve saperlo importare, così l'utente sposta i suoi dati.

## Architettura scelta

- **Vite + JavaScript vanilla (moduli ES)**, niente framework: codice leggibile e facile da modificare. Dividi il legacy in moduli (`data/catalogo.js`, `data/cultivar.js`, `logic/rotazione.js`, `logic/calendario.js`, `views/…`).
- **Hosting: GitHub Pages**, con deploy automatico da GitHub Actions a ogni push su `main`.
- **Dati: Supabase** (piano gratuito). Login con link via email. Tabelle `config`, `plantings`, `logs`, `map_features`, ognuna con `user_id` e Row Level Security attiva (ogni utente vede solo i suoi dati). La chiave `anon` può stare nel codice; la `service_role` **mai**.
- **Offline: PWA** (`vite-plugin-pwa`). Le modifiche fatte senza rete vanno in una coda su IndexedDB e si sincronizzano quando torna la connessione.
- **Mappa: Leaflet** con disegno tramite Leaflet-Geoman. Base satellitare Esri World Imagery (con attribuzione). Aggiungi come livello l'ortofoto della Regione Emilia-Romagna via WMS: **verifica sul Geoportale regionale l'URL del servizio e le condizioni d'uso** prima di usarlo, non inventarlo.
- **GPS:** `navigator.geolocation.watchPosition`. Mostra sempre la precisione in metri: lo smartphone sbaglia di qualche metro, va detto chiaramente all'utente.

## Fasi (una alla volta, fermati alla fine di ognuna e fai provare l'utente)

0. **Base online.** Repository, Vite, porting del legacy in moduli con salvataggio locale (localStorage), deploy su GitHub Pages. Risultato: l'app attuale funziona a un indirizzo tipo `utente.github.io/precihortus`.
1. **Account e sincronizzazione.** Supabase, login, tabelle, import del backup legacy.
2. **Mappa.** Satellite, disegno di aiuole (anche generazione automatica di una serie di aiuole con larghezza, lunghezza, corridoio e orientamento), settori, camminamenti, siepi, alberi (punto + diametro chioma), strutture, linee irrigue. Le aiuole sulla mappa sono collegate a quelle del piano: colore della coltura del giorno e scheda al tocco. Calcolo di superfici, metri di siepe e di ala gocciolante.
3. **GPS.** Posizione sulla mappa, registrazione di punti e percorsi (per esempio camminando lungo una siepe), registrazioni del registro con posizione.
4. **Offline completo.** Installabile sul telefono, coda di sincronizzazione, avviso dei dati non ancora sincronizzati.
5. **Più siti.** Più terreni separati (orto di Sabbiuno, azienda di Guiglia), ciascuno con la sua mappa e il suo piano. **Pendenza** (deciso con l'utente): campo "pendenza %" su aree e aiuole, superficie reale = pianta × √(1+p²), correzione di ala gocciolante e lunghezze lungo la pendenza; poi eventualmente pendenza automatica dal DTM regionale (verificare servizio e licenza sul Geoportale). Le misure attuali sono in pianta (come catasto e PAC).
6. **Dopo:** fertilizzazione da analisi del suolo, dati da sensori (ESP32 → Supabase), catalogo colture modificabile.

## Piano di Aquatilia con costi e ricavi (dal 27/12/2026, una fase alla volta)

`legacy-v2/index.html` è la versione più recente dell'app fatta in Claude: da lì si portano `genPlan(y)` e `TPL` con gli stessi valori.

- **A. Terreni e aiuole di più lunghezze.** Fatta: `types` (`[[quante, lunghezza], …]`) e `cor` (corridoio) stanno in `sites.props`; per le misure usare sempre `lenOf(b)`, `bedArea(b)`, `totalArea()`, `plantsPerBed(c, b)`, mai `S.cfg.len`.
- Decisioni dell'utente: aiuole larghe 0,75 m, **sempre a multipli di 5** per ogni lunghezza (3 campi con scoline a 25, 17 e 20 m), massimo 5.000 m² **corridoi compresi**. Modello: 55×25, 75×17, 65×20 m con corridoio 0,5 = 4.937,5 m² lordi, 2.962,5 coltivati (sostituisce il 44/65/55 largo 1 m di legacy-v2).
- **B. Bozza automatica del piano.** Fatta (`logic/bozza.js`, `views/bozza.js`; all'inizio identica a legacy-v2, poi corretta per la rotazione: vedi Disciplinari regionali). Righe con `gen: anno`; l'id comincia con `g<anno>_` (così non serve una colonna nuova in Supabase). Conferma con un riquadro nella pagina, non `confirm()`.
- **C. Economia.** Fatta (`data/economia.js` fonti e parametri, `logic/economia.js` conti, `views/economia.js`). I valori dell'utente stanno in `sites.props.eco` (`g` generali, `c` per `Specie|cultivar`; quelli "per aiuola" sono salvati per metro). Ore: tabella manodopera RER 2026. Aquatilia vende **convenzionale** (deciso il 27/12/2026): prezzi ISMEA all'origine per mese (`data/ismea.js`), media sui mesi di raccolta di ogni riga; mancano 13 specie. Se `eco.g.bio` = 1 si usano i listini CCIAA biologici 2025 (media di 3 settimane). Parametri per terreno, tutti modificabili. Mai numeri inventati: ogni valore predefinito dice da dove viene ed è "da verificare" finché l'utente non lo conferma.
- **Ala gocciolante: mai chiederla per aiuola** (regola dell'utente). Si ricava dal piano: `dripOf(c)` in `logic/calendario.js` (1 fila = 1 ala, 2 o più file = 2 ali; eccezioni per specie nel catalogo, campo `ali`), `bedDrip(b, anno)` = massimo tra le colture dell'anno. Vale per Economia, Mappa, Colture e lavorazioni. Un vecchio `props.drip` sulla mappa o `eco.g.alaN` si ignora.
- **D. Controllo finale.** Fatto il 27/12/2026: conti rifatti a parte su 4 colture (pomodoro, zucchina, lattuga, fagiolino) e ricavi, quantità e ore ricalcolati sulle 283 righe del 2027, tutti uguali. Restano i valori dell'utente (piantine, semi, costi, 15 prezzi mancanti): elenco in Economia > "Valori da verificare". Anche la scheda Produzione usa i prezzi di Economia (`kgPrice`), senza più ricarico ×1,5 sui prezzi biologici.

## Disciplinari regionali (27/12/2026)

- `data/dpi.js`: rotazione, sesti, epoche, frazionamento dell'azoto, acqua, avversità, raccolta e conservazione per 40 specie, dai documenti in `~/Desktop/Disciplinari ER` (non nel repository). Si vedono nella scheda della specie in Colture; le dosi N-P-K restano in `data/concimazione.js`. **I prodotti fitosanitari non si riportano**: cambiano durante l'anno.
- `logic/dpi.js`: `rotWarn` (avviso mentre si aggiunge una coltura) e `rotCheck` (tutto il piano). Il disciplinare tratta tutti i cavoli come una specie sola, e così radicchi, cicorie e indivie.
- Senza disciplinare: barbabietola, fava, ocra, batata, misticanza, carciofo; finocchio ha solo raccolta e conservazione. Le tabelle dei volumi massimi per tessitura non sono inserite: il documento dice che non valgono per la microirrigazione.
- La bozza automatica (`TPL` in `logic/bozza.js`) rispetta la rotazione dei disciplinari: 0 avvisi su 10 anni (verificare con `rotCheck` dopo ogni modifica). I cavoli stanno una volta sola l'anno per aiuola, l'altra metà del ciclo è di leguminose e insalate. Non è quindi più identica a legacy-v2. L'aglio resta in campo fino a luglio dell'anno dopo: `genPlan` guarda il piano salvato (`carry`) e in quelle aiuole parte dopo la raccolta con radicchio (`AFTER`). Funziona se gli anni si generano in ordine.

## Ore di lavoro e persone (27/12/2026)

- `data/lavoro.js`: tempi per operazione [veloce, medio, lento] con la fonte: bilanci KPU 2015 (ore per aiuola da 1,22 × 30,48 m) e rese di raccolta cronometrate Biopousses 2013-2014. Nessun tempo senza fonte: se manca, resta vuoto. `est` = preso da una specie simile.
- `logic/lavoro.js`: `jobs(p, kg)` = lavori di una riga con date e ore; `staff(righe, anno, …)` = ore per settimana, ore scoperte, persone e spesa. `keyOf` riconosce le lavorazioni dal testo di `ops`: se cambi quei testi, controlla anche qui.
- Impostazioni in `sites.props.lav`: `ppl`, `hw`, `wk`, `hand`, `rer`, `t` ("Specie|lavoro" = tempo dell'utente, in ore per metro, pianta o kg). Il costo orario è `eco.g.wage`.
- Economia usa la somma dei tempi (circa 1.850 ore nel 2027), non più la tabella regionale per ettaro (circa 600), che si può riscegliere. Valgono prima le ore scritte dall'utente in Economia. **Manodopera = solo gli assunti** (deciso il 27/12/2026): `budget` toglie settimana per settimana le ore coperte dall'azienda (`ppl` × `hw`); `perOwn` = margine netto per ora vostra. Senza `ppl` e `hw` tutte le ore contano come assunte, con avviso.
- Registro: tipo `lav` con campo `job`; in Supabase va nella colonna `type` come `lav:racc`, senza migrazioni.

## Regole di lavoro

- Commit piccoli con messaggi chiari in italiano.
- Mai segreti nel repository; usa `.env` e mettilo in `.gitignore`.
- Prima di chiudere una fase: build senza errori, prova su viewport da telefono, istruzioni brevi per l'utente su come provarla.
- Le API e le librerie cambiano: controlla la documentazione attuale invece di andare a memoria.
