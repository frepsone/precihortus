# PreciHortus

App per organizzare un orto di precisione: aiuole, rotazioni, calendario colturale, lavorazioni e registro di campo.

## Provarla sul computer

```bash
npm install
npm run dev
```

Poi apri http://localhost:5173/precihortus/

## Struttura

- `index.html` – la pagina (schede Campo, Rotazione, Colture, Calendario, Registro, Impostazioni)
- `src/data/` – catalogo delle specie e cultivar Orto Mio 2025
- `src/logic/` – date, rotazione, calcolo di vivaio/trapianto/raccolta/lavorazioni
- `src/views/` – il codice di ciascuna schermata (la Mappa, `mappa.js`, si carica solo quando la apri)
- `src/logic/geo.js` – aree, lunghezze e generazione delle serie di aiuole
- `src/store.js` – dati sul dispositivo (IndexedDB), coda delle modifiche e backup
- `src/pwa.js` – app installabile, funzionamento offline, avviso di nuova versione
- `public/logo.svg` – icona dell'app; dopo averla cambiata, `npm run icone` rigenera le icone per il telefono
- `src/sync.js` – login via email e sincronizzazione con Supabase
- `src/config.js` – indirizzo del progetto Supabase e chiave publishable (pubblica)
- `supabase/schema.sql` – tabelle e regole di sicurezza (da eseguire nel SQL Editor di Supabase)
- `supabase/02-posizione-registro.sql` – colonne della posizione GPS nel registro (Fase 3)
- `src/logic/gps.js` – posizione, media delle letture, registrazione dei percorsi
- `legacy/index.html` – la versione originale, tenuta come riferimento

Ogni push sul ramo `main` pubblica l'app su GitHub Pages (`.github/workflows/deploy.yml`).

## Mappa: fonti delle immagini

- Satellite: Esri World Imagery (attribuzione mostrata sulla mappa).
- Ortofoto 2023-24 della Regione Emilia-Romagna, licenza CC BY 4.0 (WMS `RER2023_24_RGB`,
  [scheda sul Geoportale](https://geoportale.regione.emilia-romagna.it/servizi/servizi-ogc/elenco-capabilities-dei-servizi-wms/cartografia-di-base/service-47)).
  Non copre tutta la regione: dove manca si vede il satellite.

## Fase 5: più terreni e pendenza

- Esegui una volta `supabase/03-terreni.sql` nel SQL Editor di Supabase (tabella `sites`, colonna `site` in tutte le tabelle).
- Pendenze e quote: DTM della Regione Emilia-Romagna (LiDAR RER 2023-24 a 0,5 m; dove manca, DTM 5x5 m), letto con `getSamples` dell'ImageServer pubblico, licenza CC BY 4.0 (https://dati.emilia-romagna.it/dataset/r_emiro_2024-01-31t143926). Codice in `src/logic/dtm.js`.
- Le misure "in pianta" restano quelle di catasto e PAC; quelle "sul terreno" usano superficie × √(1+p²).
