// Registrazione del service worker: l'app resta sul telefono e si apre anche senza rete.
// Quando pubblichi una nuova versione, compare un avviso con il pulsante "Aggiorna".
import { registerSW } from 'virtual:pwa-register';
import { $ } from './util.js';

export function initPwa() {
  if (!('serviceWorker' in navigator)) return;
  const updateSW = registerSW({
    onNeedRefresh() {
      $('#updBar').hidden = false;
    },
    onOfflineReady() {
      $('#offReady').hidden = false;
      setTimeout(() => { $('#offReady').hidden = true; }, 8000);
    },
    onRegisteredSW(url, reg) {
      // Controllo se c'è una nuova versione quando riapri l'app e ogni ora
      if (!reg) return;
      const check = () => { if (navigator.onLine) reg.update().catch(() => {}); };
      document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') check(); });
      setInterval(check, 60 * 60 * 1000);
    },
  });
  $('#updBtn').addEventListener('click', () => updateSW(true));

  // Installazione: su Android/Chrome il browser ci passa un "invito" da mostrare quando vogliamo
  const standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
  $('#instDone').hidden = !standalone;
  $('#instHow').hidden = !!standalone;
  let invite = null;
  addEventListener('beforeinstallprompt', e => { e.preventDefault(); invite = e; $('#instBtn').hidden = false; });
  $('#instBtn').addEventListener('click', async () => {
    if (!invite) return;
    invite.prompt();
    await invite.userChoice;
    invite = null; $('#instBtn').hidden = true;
  });
  addEventListener('appinstalled', () => { $('#instBtn').hidden = true; });
}
