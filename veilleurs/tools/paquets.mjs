// Regroupe les fichiers pour la page : sons de tools/sons → snd/{fx,a1…a5}.json (base64) + snd/amb_*.mp3.
// À relancer après tools/sons.py ou un changement de voix : node tools/paquets.mjs
import fs from 'fs'; import path from 'path'; const D = path.join(import.meta.dirname, '..'), S = path.join(D, 'tools/sons'), P = {};
fs.mkdirSync(D + '/snd', { recursive: true });
for (const f of fs.readdirSync(S).sort()) { if (!f.endsWith('.mp3')) continue; const n = f.slice(0, -4); if (n.startsWith('amb_')) fs.copyFileSync(S + '/' + f, D + '/snd/' + f); else (P[/^a\d_/.test(n) ? n.slice(0, 2) : 'fx'] ||= {})[n] = fs.readFileSync(S + '/' + f).toString('base64'); }
for (const k in P) { fs.writeFileSync(`${D}/snd/${k}.json`, JSON.stringify(P[k])); console.log(k, Object.keys(P[k]).length, 'sons', (fs.statSync(`${D}/snd/${k}.json`).size / 1024 | 0) + ' ko'); }
