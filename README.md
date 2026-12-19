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
- `src/views/` – il codice di ciascuna schermata
- `src/store.js` – salvataggio dei dati sul dispositivo (localStorage) e backup
- `legacy/index.html` – la versione originale, tenuta come riferimento

Ogni push sul ramo `main` pubblica l'app su GitHub Pages (`.github/workflows/deploy.yml`).
