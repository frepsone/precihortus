// Piccoli aiuti usati in tutta l'app.

export const $ = s => document.querySelector(s);
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
export const num = (x, d = 0) => Number(x || 0).toLocaleString('it-IT', { maximumFractionDigits: d });
export const status = t => { $('#st').textContent = t; };
