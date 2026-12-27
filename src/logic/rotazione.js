// Rotazione a 5 blocchi intercalati: aiuola 1 = blocco A, 2 = B, … 6 = A.
// Così due aiuole vicine non hanno mai la stessa famiglia. Settori da 5 aiuole.
import { ORDER } from '../data/catalogo.js';
import { S } from '../store.js';

export const BL = 'ABCDE';
export const blockOf = b => (b - 1) % 5;
export const secOf = b => Math.ceil(b / 5);
export const bedsOf = bl => Array.from({ length: S.cfg.beds }, (_, i) => i + 1).filter(b => blockOf(b) === bl);
// Gruppo di rotazione del blocco bl nell'anno y
export const rot = (bl, y) => ORDER[((bl + y - S.cfg.y0) % 5 + 5) % 5];
// Lunghezza (m) dell'aiuola b: le aiuole sono numerate nell'ordine dei tipi della configurazione
export function lenOf(b = 1) {
  let i = 0;
  for (const [n, l] of S.cfg.types) { i += n; if (b <= i) return l; }
  return S.cfg.types.at(-1)?.[1] ?? S.cfg.len;
}
export const mixed = () => S.cfg.types.length > 1;
export const bedArea = (b = 1) => lenOf(b) * S.cfg.wid;
export const totalLen = () => S.cfg.types.reduce((a, t) => a + t[0] * t[1], 0);
export const totalArea = () => totalLen() * S.cfg.wid;
