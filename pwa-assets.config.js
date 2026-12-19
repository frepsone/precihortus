// Genera le icone dell'app (per il telefono) a partire da public/logo.svg.
// Si lancia con: npm run icone
import { defineConfig, minimal2023Preset } from '@vite-pwa/assets-generator/config';

export default defineConfig({
  headLinkOptions: { preset: '2023' },
  preset: {
    ...minimal2023Preset,
    // sfondo verde anche per le icone "maskable" (Android) e per iPhone
    maskable: { ...minimal2023Preset.maskable, resizeOptions: { background: '#1f4a2c' } },
    apple: { ...minimal2023Preset.apple, resizeOptions: { background: '#1f4a2c' } },
  },
  images: ['public/logo.svg'],
});
