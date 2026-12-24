import { Builder } from './build.js';
import a1 from './a1.js';
import a2 from './a2.js';
import a3 from './a3.js';
import a4 from './a4.js';
import a5 from './a5.js';
export const ADV = [a1, a2, a3, a4, a5];
export const LEVELS = {}; for (const a of ADV) a.acts.forEach((c, i) => { c.adv = a; c.n = i; LEVELS[c.id] = c; });
export function buildLevel(id) { let s = 7; for (const c of id) s = s * 31 + c.charCodeAt(0) | 0; const B = new Builder(s); LEVELS[id].build(B); return B.finish(LEVELS[id].lm || 1024); }
