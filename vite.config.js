import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

// L'app è pubblicata su https://<utente>.github.io/precihortus/
// quindi tutti i file devono essere cercati sotto /precihortus/.
export default defineConfig({
  base: '/precihortus/',
  plugins: [
    // App installabile (PWA): manifest con nome e icone, più un "service worker"
    // che tiene una copia dell'app sul telefono, così si apre anche senza rete.
    VitePWA({
      registerType: 'prompt', // le nuove versioni si installano solo quando premi "Aggiorna"
      injectRegister: null,   // la registrazione la fa src/pwa.js
      includeAssets: ['favicon.ico', 'logo.svg', 'apple-touch-icon-180x180.png'],
      manifest: {
        name: 'PreciHortus',
        short_name: 'PreciHortus',
        description: 'Aiuole, rotazioni, calendario, registro di campo, mappa e GPS per l\'orto di precisione.',
        lang: 'it',
        theme_color: '#1f4a2c',
        background_color: '#1f4a2c',
        display: 'standalone',
        start_url: '/precihortus/',
        scope: '/precihortus/',
        icons: [
          { src: 'pwa-64x64.png', sizes: '64x64', type: 'image/png' },
          { src: 'pwa-192x192.png', sizes: '192x192', type: 'image/png' },
          { src: 'pwa-512x512.png', sizes: '512x512', type: 'image/png' },
          { src: 'maskable-icon-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,ico,woff2}'],
        cleanupOutdatedCaches: true,
        // Immagini della mappa: tengo una copia di quelle già viste, così in campo
        // senza rete la mappa delle zone che hai già aperto si vede lo stesso.
        runtimeCaching: [
          {
            urlPattern: /^https:\/\/server\.arcgisonline\.com\/ArcGIS\/rest\/services\/World_Imagery\/MapServer\/tile\//,
            handler: 'CacheFirst',
            options: {
              cacheName: 'mappa-satellite',
              expiration: { maxEntries: 3000, maxAgeSeconds: 60 * 60 * 24 * 90 },
              cacheableResponse: { statuses: [0, 200] },
            },
          },
          {
            urlPattern: /^https:\/\/server\.arcgisonline\.com\/ArcGIS\/rest\/services\/Reference\//,
            handler: 'CacheFirst',
            options: {
              cacheName: 'mappa-nomi',
              expiration: { maxEntries: 3000, maxAgeSeconds: 60 * 60 * 24 * 90 },
              cacheableResponse: { statuses: [0, 200] },
            },
          },
          {
            urlPattern: /^https:\/\/servizigis\.regione\.emilia-romagna\.it\/arcgis\/services\/public\/RER2023_24_RGB\//,
            handler: 'CacheFirst',
            options: {
              cacheName: 'mappa-ortofoto-rer',
              expiration: { maxEntries: 3000, maxAgeSeconds: 60 * 60 * 24 * 90 },
              cacheableResponse: { statuses: [0, 200] },
            },
          },
        ],
      },
    }),
  ],
});
