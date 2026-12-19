import { defineConfig } from 'vite';

// L'app sarà pubblicata su https://<utente>.github.io/precihortus/
// quindi tutti i file devono essere cercati sotto /precihortus/.
export default defineConfig({
  base: '/precihortus/',
});
