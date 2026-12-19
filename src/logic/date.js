// Funzioni per le date. Le date sono stringhe "AAAA-MM-GG", come nei campi data del browser.

export const MD = [0, 31, 59, 90, 120, 151, 181, 212, 243, 273, 304, 334]; // giorno dell'anno a inizio mese
export const MN = ['gen', 'feb', 'mar', 'apr', 'mag', 'giu', 'lug', 'ago', 'set', 'ott', 'nov', 'dic'];

// Mese "frazionario" del catalogo (es. 4.5 = metà aprile) → giorno dell'anno
export const doy = v => { const m = Math.floor(v), f = v - m; return MD[m - 1] + (f < .3 ? 1 : f < .7 ? 15 : 28); };
// Mese "frazionario" → testo (es. "metà apr")
export const mtxt = v => { const m = Math.floor(v), f = v - m; return (f < .3 ? 'inizio ' : f < .7 ? 'metà ' : 'fine ') + MN[m - 1]; };

export const pd = s => { const [a, b, c] = String(s).split('-').map(Number); return new Date(a, b - 1, c); };
export const fd = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
export const add = (s, n) => { const d = pd(s); d.setDate(d.getDate() + n); return fd(d); };
export const today = () => fd(new Date());
export const nice = s => pd(s).toLocaleDateString('it-IT', { day: 'numeric', month: 'short' });
