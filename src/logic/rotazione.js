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
export const bedArea = () => S.cfg.len * S.cfg.wid;
