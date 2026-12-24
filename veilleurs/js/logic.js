/* Règles du jeu. Une seule machine (l'hôte) fait tourner Sim ; l'autre reçoit l'état S et l'affiche.
   Tout ce que les deux écrans ont besoin de savoir est dans S (petit, JSON). */
import { LEVELS, buildLevel } from './levels.js';
import { groundY } from './build.js';
const hyp = Math.hypot, D2 = (a, b) => hyp(a.x - b[0], a.z - b[1]);
export const isHold = o => !!o.hold || o.k === 'biglever';
export const POWER_CD = 1.1, FREE_T = 1.1;
export const LOOSE = new Set(['gate', 'handle', 'lantern', 'bell', 'mark', 'pull', 'metro', 'spot', 'musicbox', 'toy', 'place', 'nameplate', 'crank', 'lever', 'safe', 'switch', 'valve', 'phone', 'item', 'mirror', 'wheel', 'use', 'ear', 'button', 'charge', 'pendulum', 'prop', 'book']);

/* collisions d'un objet fermé */
export function objCol(o) { if (o.k === 'mark') return null; let w, d; if (o.col) [w, d] = o.col; else if (LOOSE.has(o.k)) return null; else if (o.w) { w = o.w; d = .3; } else return null; if (o.ry && Math.abs(Math.sin(o.ry)) > .7) [w, d] = [d, w]; return [o.p[0] - w / 2, o.p[2] - d / 2, o.p[0] + w / 2, o.p[2] + d / 2, o.see ? 0 : 1]; }
export function dynCols(act, S) { const out = []; for (const id in act.objs) { const o = act.objs[id]; if (o.hide && !shown(act, S, id)) continue; const c = objCol(o); if (!c) continue; const fixed = !['gate', 'door', 'door2', 'portc', 'block', 'slide', 'bars'].includes(o.k); if (fixed || (S.o[id] || 0) < (o.k === 'portc' ? .55 : .5)) out.push(c); } return out; }
export const shown = (act, S, id) => { const h = act.objs[id].hide; return !h || S.st >= h; };
export function slide(cols, x, z, r, x0, z0) { // repousse un disque hors des rectangles
  for (let k = 0; k < 3; k++) { let hit = 0; for (const c of cols) { const px = Math.max(c[0], Math.min(x, c[2])), pz = Math.max(c[1], Math.min(z, c[3])), dx = x - px, dz = z - pz, d = dx * dx + dz * dz; if (d >= r * r) continue; hit = 1; if (d > 1e-8) { const l = Math.sqrt(d); x = px + dx / l * r; z = pz + dz / l * r; } else { const a = x - c[0], b = c[2] - x, e = z - c[1], f = c[3] - z, m = Math.min(a, b, e, f); if (m === a) x = c[0] - r; else if (m === b) x = c[2] + r; else if (m === e) z = c[1] - r; else z = c[3] + r; } } if (!hit) break; } return [x, z];
}
export function los(cols, x0, z0, x1, z1) { const dx = x1 - x0, dz = z1 - z0; for (const c of cols) { if (!c[4]) continue; let t0 = 0, t1 = 1, ok = 1; for (const [p, d, a, b] of [[x0, dx, c[0], c[2]], [z0, dz, c[1], c[3]]]) { if (Math.abs(d) < 1e-9) { if (p < a || p > b) { ok = 0; break; } } else { let u = (a - p) / d, v = (b - p) / d; if (u > v) [u, v] = [v, u]; t0 = Math.max(t0, u); t1 = Math.min(t1, v); if (t0 > t1) { ok = 0; break; } } } if (ok) return false; } return true; }

const holds = (s, i, id) => s.pl[i].h === id;
const other = i => 1 - i;
/* Étapes : start(sim), tap(sim,i,id,val), tick(sim,dt), can(S,step,act,i,id) → true | 'raison' | false */
export const STEP = {
  duo: {
    can: (S, st, act, i, id) => id === st.a || id === st.b ? (act.objs[id].who ?? i) === i || 'Ce n’est pas ton nom.' : false,
    tick(s, dt, st) { const P = s.S.pl, a = P.findIndex(p => p.h === st.a), b = P.findIndex(p => p.h === st.b); const ok = a >= 0 && b >= 0 && a !== b; s.S.d.p = Math.max(0, Math.min(1, (s.S.d.p || 0) + (ok ? dt / st.time : -dt * .7))); for (const k of [st.a, st.b]) s.S.o[k] = P.some(p => p.h === k) ? 1 : 0; if (s.S.d.p >= 1) s.next(); },
    solo: (S, st, i) => { const h = S.pl[i].h; return h === st.a ? st.b : h === st.b ? st.a : null; },
  },
  powers: { can: () => false, pow(s, i, id, st) { if (st.ids.includes(id) && s.act.objs[id].pw === i && !s.S.o[id]) { s.S.o[id] = 1; s.fx('ok'); if (st.ids.every(k => s.S.o[k])) s.next(); return true; } } },
  order: {
    start(s) { s.S.d.n = 0; },
    can: (S, st, act, i, id) => st.ids.includes(id) ? (st.who === undefined || st.who === i ? !S.d.w : st.no || 'Cela ne réagit pas à toi.') : false,
    tap(s, i, id, v, st) { const d = s.S.d; s.S.o[id] = (s.S.o[id] || 0) + 1; if (st.seq[d.n] === id) { d.n++; d.last = id; s.fx('ok'); if (d.n >= st.seq.length) s.next(); } else { d.n = 0; d.w = 1.2; s.fx('bad'); if (st.miss) s.spawn(st.miss, 'miss'); } },
    tick(s, dt) { const d = s.S.d; if (d.w) d.w = Math.max(0, d.w - dt); },
  },
  calm: { can: () => false, tick(s) { if (s.S.dt > 1.2 && !s.S.cr.some(c => c.s < 4) && !s.q.length) s.next(); } },
  winch: {
    can: (S, st, act, i, id) => id === st.hold ? !S.d.l : id === st.latch ? !S.d.l : false,
    tick(s, dt, st) { const d = s.S.d, P = s.S.pl, on = P.some(p => p.h === st.hold), stuck = P.some(p => p.c); let v = s.S.o[st.gate] || 0; v += (on || d.l ? .55 : stuck ? 0 : -.35) * dt; s.S.o[st.gate] = Math.max(0, Math.min(1, v)); s.S.o[st.hold] = on ? 1 : 0; const g = s.act.objs[st.gate].p, o = s.act.objs[st.hold].p, wz = Math.abs(Math.sin(s.act.objs[st.gate].ry || 0)) > .7; const side = (x, z) => wz ? Math.sign(x - g[0]) : Math.sign(z - g[2]), h = side(o[0], o[2]); if (!d.sp) for (const p of s.pose) if (side(p.x, p.z) !== h && Math.abs(wz ? p.x - g[0] : p.z - g[2]) > 1.2 && hyp(p.x - g[0], p.z - g[2]) < 14) { d.sp = 1; if (st.spawnAt) s.spawn(st.spawnAt, 'spawnAt'); break; }
      if (d.l && s.S.o[st.gate] >= 1) s.next(); },
    tap(s, i, id, v, st) { if (id === st.latch) { s.S.d.l = 1; s.S.o[id] = 1; s.fx('ok'); } },
    solo: (S, st, i, sim) => S.d.l ? null : S.pl[i].h === st.hold ? st.latch : (S.o[st.gate] || 0) > .05 || sim.near(i, st.latch, 9) || sim.near(i, st.gate, 1.8) ? st.hold : null,
  },
  choose: {
    start(s) { s.S.d.n = 0; }, can: (S, st, act, i, id) => st.ids.includes(id) ? !S.d.w : false,
    tap(s, i, id, v, st) { const d = s.S.d, R = st.rounds[d.n]; if (st.ids.indexOf(id) === R[2]) { d.n++; s.S.o[id] = (s.S.o[id] || 0) + 1; s.fx('ok'); if (d.n >= st.rounds.length) { d.n = st.rounds.length - 1; d.fin = 1; s.next(); } } else { d.w = 1.2; d.n = 0; s.fx('bad'); if (st.miss) s.spawn(st.miss, 'miss'); } },
    tick(s, dt) { const d = s.S.d; if (d.w) d.w = Math.max(0, d.w - dt); },
  },
  melody: {
    start(s) { s.S.d.n = 0; }, can: (S, st, act, i, id) => id === st.src || id === st.keys,
    tap(s, i, id, v, st) { if (id !== st.keys || typeof v !== 'number') return; const d = s.S.d, T = s.adv.tune; d.k = [(d.k ? d.k[0] : 0) + 1, v]; if (T[d.n] === v) { d.n++; if (d.n >= T.length) { d.n = 0; s.S.o[st.keys] = 1; s.fx('ok'); s.next(); } } else { d.n = T[0] === v ? 1 : 0; s.fx('bad'); } },
  },
  match: {
    can: (S, st, act, i, id) => { const it = S.pl[i].it; if (id in st.items) return !it && !(S.o[id] > 0); if (Object.values(st.items).includes(id)) return it && it in st.items ? true : false; return false; },
    tap(s, i, id, v, st) { const P = s.S.pl[i]; if (id in st.items) { if (P.it || s.S.o[id]) return; P.it = id; s.S.o[id] = 1 + i; s.fx('take'); } else if (P.it) { if (st.items[P.it] === id) { s.S.o[P.it] = 9; s.S.o[id] = 1; P.it = null; s.fx('ok'); if (Object.keys(st.items).every(k => s.S.o[k] === 9)) s.next(); } else { s.S.o[P.it] = 0; P.it = null; s.fx('bad'); } } },
  },
  dial: { // un joueur tourne, l'autre sent la vibration
    start(s) { s.S.d.n = 0; s.S.d.v = 0; }, can: (S, st, act, i, id) => id === st.o ? i === st.turn ? true : { l: 1 } : false,
    tap(s, i, id, v, st) { const d = s.S.d; if (i !== st.turn || typeof v !== 'number') return; const near = s.pose[other(i)] && D2(s.pose[other(i)], [s.act.objs[st.o].p[0], s.act.objs[st.o].p[2]]) < 3.2; if (v === 99) { if (d.v === st.code[d.n]) { d.n++; s.fx('ok'); if (d.n >= st.code.length) { s.S.o[st.o] = 1; s.next(); } } else { d.n = 0; s.fx('bad'); } } else d.v = ((d.v + Math.sign(v)) % 12 + 12) % 12; d.nr = near ? 1 : 0; },
  },
  switches: { can: (S, st, act, i, id) => st.ids.includes(id), tap(s, i, id, v, st) { s.S.o[id] = s.S.o[id] ? 0 : 1; s.fx('tick'); if (st.ids.every((k, j) => (s.S.o[k] || 0) === st.goal[j])) s.next(); } },
  mirrors: { can: (S, st, act, i, id) => st.ids.includes(id), tap(s, i, id, v, st) { s.S.o[id] = ((s.S.o[id] || 0) + 1) % 4; s.fx('tick'); if (st.ids.every((k, j) => (s.S.o[k] || 0) === st.goal[j])) s.next(); } },
  walk: { // dalles sûres vues par un seul ; l'autre traverse
    can: (S, st, act, i, id) => id === st.latch, tap(s, i, id, v, st) { s.S.o[id] = 1; if (st.set) s.S.o[st.set] = 1; s.S.d.l = 1; s.fx('ok'); s.next(); },
    tick(s, dt, st) { const d = s.S.d, [x0, z0, cw, ch, nx, nz] = st.grid; for (let i = 0; i < 2; i++) { const p = s.pose[i]; if (!p) continue; const c = Math.floor((p.x - x0) / cw), r = Math.floor((p.z - z0) / ch); if (c < 0 || r < 0 || c >= nx || r >= nz) { s.S.pl[i].fl = 0; continue; } if (st.path[r][c] !== '#') { s.S.pl[i].fl = (s.S.pl[i].fl || 0) + dt; if (s.S.pl[i].fl > .34) { s.S.pl[i].fl = 0; s.S.pl[i].tp = [(s.S.pl[i].tp ? s.S.pl[i].tp[0] : 0) + 1, st.back[0] + (i ? .5 : -.5), st.back[1]]; s.fx('splash'); } } else s.S.pl[i].fl = 0; } },
  },
  take: { can: (S, st, act, i, id) => id === st.o, tap(s, i, id, v, st) { s.S.o[id] = 8; s.fx('take'); s.next(); } },
  use: { can: (S, st, act, i, id) => id === st.o, tap(s, i, id) { s.S.o[id] = 1; s.fx('ok'); s.next(); } },
  goto: { can: () => false, tick(s, dt, st) { if (s.pose.every(p => p && D2(p, st.p) < st.r) && !s.S.pl.some(p => p.c)) s.next(); }, solo: (S, st, i, sim) => D2(sim.pose[i], st.p) < st.r ? { p: st.p, r: Math.min(1, st.r * .6) } : null },
  exit: { can: () => false, tick(s, dt, st) { if (s.pose.every(p => p && D2(p, st.p) < st.r) && !s.S.pl.some(p => p.c)) { s.S.d.t = (s.S.d.t || 0) + dt; if (s.S.d.t > .5) s.nextAct(); } else s.S.d.t = 0; }, solo: (S, st, i, sim) => D2(sim.pose[i], st.p) < st.r ? { p: st.p, r: .9 } : null },
  call: { start(s, st) { s.S.d.c = []; s.S.pl.forEach(p => { p.b = 1; p.h = null; }); }, can: () => false, tap(s, i, id, v, st) { const c = s.S.d.c; if (id === 'name' && st.names.includes(v) && !c.includes(v)) { c.push(v); s.fx('name'); if (c.length >= st.names.length) { s.S.pl.forEach(p => p.b = 0); s.next(); } } } },
  wind: {
    can: (S, st, act, i, id) => id === st.a || id === st.b, start(s) { s.S.d.p = 0; s.S.d.w = 0; s.S.d.tw = 2.5; },
    tick(s, dt, st) { const P = s.S.pl, d = s.S.d, a = P.findIndex(p => p.h === st.a), b = P.findIndex(p => p.h === st.b), ok = a >= 0 && b >= 0 && a !== b; for (const k of [st.a, st.b]) s.S.o[k] = P.some(p => p.h === k) ? ok ? 1 : .4 : 0; if (ok) d.p = Math.min(1, d.p + dt / st.time); d.tw -= dt; if (d.tw <= 0 && s.S.cr.filter(c => c.s < 4).length < 2 && d.p < .95) { const w = st.waves[d.w % st.waves.length]; s.spawn([w], 'waves', d.w % st.waves.length); d.w++; d.tw = 6.5; } if (d.p >= 1) { s.S.cr.forEach(c => { if (c.s < 4) s.kill(c); }); s.S.pl.forEach(p => { p.c = 0; }); s.next(); } },
    solo: (S, st, i) => { const h = S.pl[i].h; return h === st.a ? st.b : h === st.b ? st.a : null; },
  },
  choice: {
    can: (S, st, act, i, id) => id === st.a || id === st.b, tick(s, dt, st) { const P = s.S.pl, d = s.S.d; for (const k of [st.a, st.b]) s.S.o[k] = P.filter(p => p.h === k).length / 2; const h = P[0].h; if (h && h === P[1].h && (h === st.a || h === st.b)) { d.p = (d.p || 0) + dt / 2.2; if (d.p >= 1) { s.S.end = h === st.a ? 'a' : 'b'; s.fx('end'); } } else d.p = Math.max(0, (d.p || 0) - dt); },
    solo: (S, st, i) => [st.a, st.b].includes(S.pl[i].h) ? S.pl[i].h : null,
  },
  confess: { // aventure 5 : chacun sait en secret ; chacun répond en secret
    start(s) { s.S.d.v = [null, null]; if (s.S.who === undefined) s.S.who = Math.random() < .5 ? 0 : 1; }, can: () => false,
    tap(s, i, id, v) { if (id !== 'vote') return; const d = s.S.d; if (d.v[i] !== null) return; d.v[i] = v; if (s.solo) d.v[other(i)] = other(i) === s.S.who ? (v === 'moi' ? 'autre' : 'moi') : (v === 'moi' ? 'autre' : 'moi'); s.fx('tick'); if (d.v[0] !== null && d.v[1] !== null) { const w = s.S.who, self = d.v[w] === 'moi', oth = d.v[1 - w] === 'autre'; s.S.end = self && oth ? 'a' : self ? 'b' : oth ? 'c' : 'd'; s.fx('end'); } },
  },
};

export class Sim {
  constructor(actId, solo, keep) {
    this.solo = solo; this.pose = [null, null]; this.load(actId, keep);
  }
  load(id, keep) {
    this.act = LEVELS[id]; this.adv = this.act.adv; const B = buildLevel(id); this.B = B; this.stat = B.col; this.S = { a: id, st: 0, dt: 0, o: {}, d: {}, cr: [], nm: keep ? keep.nm : [], fx: [0, ''], rw: 0, tl: keep ? keep.tl : 0, who: keep && keep.who !== undefined ? keep.who : this.adv.secret ? Math.random() < .5 ? 0 : 1 : undefined, pl: [0, 1].map(() => ({ c: 0, h: null, it: null, pw: 0, cd: 0, b: 0, fr: 0 })) };
    this.pose = this.act.start.map(p => ({ x: p[0], z: p[1], ry: p[2], rx: 0 })); this.q = []; this.cid = 1; this.flow = [null, null]; this.ft = 0; this.ai = { t: 0, cd: 0, st: 0 }; this.grid(); this.enter(0);
  }
  get step() { return this.act.steps[this.S.st]; }
  enter(n) { this.S.st = n; this.S.dt = 0; this.S.d = {}; const st = this.step; if (!st) return; for (const p of this.S.pl) p.h = null; STEP[st.k].start && STEP[st.k].start(this, st); if (st.spawn) this.spawn(st.spawn, 'spawn'); }
  next() { const st = this.step; if (this.S.lock) return; for (const id of st.open || []) { this.S.o[id] = 1; for (const l of this.act.objs[id].link || []) this.S.o[l] = 1; } if (st.open) this.fx('door'); this.dirty = 1; this.enter(this.S.st + 1); }
  nextAct() { const i = this.act.n + 1; if (i >= this.adv.acts.length) return; const keep = { nm: this.S.nm, who: this.S.who, tl: this.S.tl }; this.load(this.adv.acts[i].id, keep); }
  fx(k) { this.S.fx = [this.S.fx[0] + 1, k]; }
  spawn(list, key, idx) { list.forEach((c, i) => this.q.push({ c, t: (c.after || 0) + .01, r: [this.S.st, key, idx ?? i], st: this.S.st })); }
  kill(c, by) { if (c.s === 4) return; if (c.s === 3) for (const p of this.S.pl) if (p.c === c.id) p.c = 0; c.s = 4; c.t = 0; if (c.n && !this.S.nm.includes(c.n)) this.S.nm.push(c.n); this.fx(c.n ? 'calm' : 'puff'); }
  near(i, id, r) { const o = this.act.objs[id], p = this.pose[i]; return hyp(p.x - o.p[0], p.z - o.p[2]) < r; }
  cols() { return this.stat.concat(dynCols(this.act, this.S)); }

  // ---- grille de déplacement (créatures et compagnon)
  grid() { const b = this.B.bounds, c = .4; this.g = { x: b[0], z: b[1], c, w: Math.ceil((b[2] - b[0]) / c), h: Math.ceil((b[3] - b[1]) / c) }; const { w, h } = this.g; this.blk0 = new Uint8Array(w * h); this.mark(this.blk0, this.stat); }
  mark(a, cols) { const { x, z, c, w, h } = this.g, r = .24; for (const k of cols) for (let j = Math.max(0, Math.floor((k[1] - r - z) / c)); j <= Math.min(h - 1, Math.floor((k[3] + r - z) / c)); j++) for (let i = Math.max(0, Math.floor((k[0] - r - x) / c)); i <= Math.min(w - 1, Math.floor((k[2] + r - x) / c)); i++) { const px = x + (i + .5) * c, pz = z + (j + .5) * c; if (px > k[0] - r && px < k[2] + r && pz > k[1] - r && pz < k[3] + r) a[j * w + i] = 1; } }
  field(tx, tz) { const { x, z, c, w, h } = this.g, f = new Int32Array(w * h).fill(-1), blk = this.blk; let i = Math.min(w - 1, Math.max(0, (tx - x) / c | 0)), j = Math.min(h - 1, Math.max(0, (tz - z) / c | 0)); const q = [j * w + i]; f[q[0]] = 0; if (blk[q[0]]) for (let R = 1; R < 7 && q.length < 2; R++) for (let a = -R; a <= R; a++) for (let b = -R; b <= R; b++) { const k = (j + a) * w + i + b; if (i + b >= 0 && i + b < w && j + a >= 0 && j + a < h && !blk[k] && f[k] < 0) { f[k] = 1; q.push(k); } } for (let n = 0; n < q.length; n++) { const k = q[n], a = k % w, b = k / w | 0; for (const [u, v] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const p = a + u, r = b + v; if (p < 0 || r < 0 || p >= w || r >= h) continue; const m = r * w + p; if (f[m] >= 0 || blk[m]) continue; f[m] = f[k] + 1; q.push(m); } } return f; }
  dir(f, x, z) { const g = this.g, i = (x - g.x) / g.c | 0, j = (z - g.z) / g.c | 0; let best = 1e9, bx = 0, bz = 0; for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const p = i + b, r = j + a; if (p < 0 || r < 0 || p >= g.w || r >= g.h) continue; const v = f[r * g.w + p]; if (v < 0) continue; if (a && b && (this.blk[j * g.w + p] || this.blk[r * g.w + i])) continue; const s = v + (a && b ? .4 : 0); if (s < best) { best = s; bx = g.x + (p + .5) * g.c - x; bz = g.z + (r + .5) * g.c - z; } } const l = hyp(bx, bz) || 1; return best > 1e8 ? null : [bx / l, bz / l, best * g.c]; }

  // ---- actions reçues d'un joueur
  can(i, id) { return canUse(this.S, i, id); }
  act_(i, a) { // a = [type, id, valeur]
    const [k, id, v] = a, P = this.S.pl[i], st = this.step; if (!st || this.S.end) return;
    if (k === 'pw') return this.power(i, id);
    if (P.c || (P.b && st.k !== 'call')) return;
    if (k === 'tap') { const h = STEP[st.k]; if (h.tap && (id === 'name' || id === 'vote' || this.can(i, id) === true)) { h.tap(this, i, id, v, st); this.dirty = 1; } }
  }
  power(i, cid) {
    const P = this.S.pl[i], p = this.pose[i]; if (P.cd > 0 || P.c || P.b) return; P.cd = POWER_CD; P.pw++; const cols = this.cols(), fx = -Math.sin(p.ry), fz = -Math.cos(p.ry); let n = 0;
    for (const c of this.S.cr) { if (c.s >= 4) continue; const dx = c.x - p.x, dz = c.z - p.z, d = hyp(dx, dz), cs = (dx * fx + dz * fz) / (d || 1); if ((c.id === cid && d < 11 || d < 7.5 && cs > .72 || d < 1.6) && los(cols, p.x, p.z, c.x, c.z) && n < 3) { this.kill(c, i); n++; } }
    const st = this.step, h = STEP[st.k]; if (h.pow) for (const id in this.act.objs) { const o = this.act.objs[id]; if (o.pw === undefined) continue; const dx = o.p[0] - p.x, dz = o.p[2] - p.z, d = hyp(dx, dz); if (d < 6.5 && (dx * fx + dz * fz) / d > .8) h.pow(this, i, id, st); }
  }
  /* inp[i] = {x,z,ry,rx,h} : pose et objet maintenu */
  tick(dt, inp) {
    const S = this.S, st = this.step; if (S.end) return; S.dt += dt; S.tl += dt; const h = STEP[st.k];
    for (let i = 0; i < 2; i++) { const P = S.pl[i], q = inp[i]; P.cd = Math.max(0, P.cd - dt); if (q) { this.pose[i] = q; let id = q.h; P.h = null; P.fr = Math.max(0, P.fr - dt * 1.5);
        if (id === 'free' && !P.c && !P.b) { const o = S.pl[1 - i], op = this.pose[1 - i]; if (o.c && op && hyp(op.x - q.x, op.z - q.z) < 2.9) { P.fr += dt * 2.5; P.h = 'free'; if (P.fr >= FREE_T) { P.fr = 0; const c = S.cr.find(c => c.id === o.c); if (c) this.kill(c, i); o.c = 0; this.fx('free'); } } }
        else if (id && !P.c && !P.b && this.act.objs[id] && isHold(this.act.objs[id]) && this.can(i, id) === true) { const ob = this.act.objs[id]; if (hyp(q.x - ob.p[0], q.z - ob.p[2]) < (ob.r || 2.2) + .5) P.h = id; } } }
    for (const e of this.q) e.t -= dt; for (const e of this.q.filter(e => e.t <= 0)) { if (e.r[1] === 'spawn' && e.st !== S.st && !e.c.n) continue; const f = this.flow[0] || this.flow[1]; if (f) { const g = this.g, i = (e.c.p[0] - g.x) / g.c | 0, j = (e.c.p[1] - g.z) / g.c | 0; let b = 99, q = null; for (let a = -8; a <= 8; a++) for (let c = -8; c <= 8; c++) { const x = i + c, z = j + a; if (x < 0 || z < 0 || x >= g.w || z >= g.h || f[z * g.w + x] < 0) continue; const d = hyp(a, c); if (d < b) { b = d; q = [g.x + (x + .5) * g.c, g.z + (z + .5) * g.c]; } } if (q && b > .8) e.c = { ...e.c, p: q }; } S.cr.push({ id: this.cid++, k: e.c.k, n: e.c.n, x: e.c.p[0], z: e.c.p[1], a: 0, s: 0, t: 0, r: e.r, sp: e.c.p, v: e.c.v || 0 }); } this.q = this.q.filter(e => e.t > 0);
    if (h.tick) h.tick(this, dt, st); if (this.S !== S) return;
    // créatures
    this.ft -= dt; if (this.ft <= 0) { this.ft = .35; this.blk = this.blk0.slice(); this.mark(this.blk, dynCols(this.act, S)); this.flow = this.pose.map(p => p ? this.field(p.x, p.z) : null); }
    const cols = S.cr.length ? this.cols() : null; const talk = st.k === 'call' || st.k === 'choice' || st.k === 'confess';
    for (const c of S.cr) { c.t += dt; if (c.s === 4) continue; if (c.s === 3) { const p = this.pose[c.h]; if (S.pl[c.h].c !== c.id) { this.kill(c); continue; } c.x = p.x - Math.sin(p.ry) * .62; c.z = p.z - Math.cos(p.ry) * .62; c.a = p.ry + Math.PI; continue; }
      if (c.s === 0) { if (c.t > (c.k === 'petit' ? 1.6 : .8)) { c.s = 1; c.t = 0; } continue; }
      let b = -1, bd = 1e9; for (let i = 0; i < 2; i++) { const p = this.pose[i]; if (!p || S.pl[i].c || S.pl[i].b) continue; const f = this.flow[i] && this.dir(this.flow[i], c.x, c.z); const d = f ? f[2] : 60 + hyp(p.x - c.x, p.z - c.z); if (d < bd) { bd = d; b = i; } } if (b < 0 || talk) continue; const p = this.pose[b], d = hyp(p.x - c.x, p.z - c.z);
      if (c.s === 2) { c.a = Math.atan2(p.x - c.x, p.z - c.z); if (c.t > .85) { if (d < 1.5 && los(cols, c.x, c.z, p.x, p.z) && !S.pl.some((q, k) => q.c && k === b)) { S.pl[b].c = c.id; S.pl[b].h = null; if (S.pl[b].it) { S.o[S.pl[b].it] = 0; S.pl[b].it = null; } c.s = 3; c.h = b; c.t = 0; this.fx('grab'); } else { c.s = 1; c.t = 0; } } continue; }
      if (d < 1.05) { c.s = 2; c.t = 0; continue; } const sp = (c.k === 'petit' ? 1.45 : 1.85) * (.75 + .25 * Math.sin(c.t * 2.1 + c.id)); const v = d < 1.8 && los(cols, c.x, c.z, p.x, p.z) ? [(p.x - c.x) / d, (p.z - c.z) / d] : this.flow[b] && this.dir(this.flow[b], c.x, c.z); if (!v) continue; let vx = v[0], vz = v[1]; for (const o of S.cr) if (o !== c && o.s < 3) { const ox = c.x - o.x, oz = c.z - o.z, l = hyp(ox, oz); if (l < .9 && l > .01) { vx += ox / l * (.9 - l); vz += oz / l * (.9 - l); } } [c.x, c.z] = slide(cols, c.x + vx * sp * dt, c.z + vz * sp * dt, .2); const ta = Math.atan2(vx, vz); let da = ta - c.a; da = Math.atan2(Math.sin(da), Math.cos(da)); c.a += da * Math.min(1, dt * 6); }
    S.cr = S.cr.filter(c => c.s !== 4 || c.t < 2.6);
    if (S.pl[0].c && S.pl[1].c) { S.bh = (S.bh || 0) + dt; if (S.bh > 4) { S.bh = 0; S.rw++; for (const c of S.cr) if (c.s === 3) { c.s = 0; c.t = -2.5; [c.x, c.z] = c.sp; } S.pl.forEach(p => { p.c = 0; }); } } else S.bh = 0;
  }
  /* compagnon : suit, aide, libère */
  companion(j, dt) {
    const S = this.S, i = 1 - j, me = this.pose[j], P = S.pl[j], st = this.step, h = STEP[st.k], out = { x: me.x, z: me.z, ry: me.ry, rx: me.rx * .9, h: null, w: 0 }; if (P.c || P.b || S.end) return out; let goal = null, r = 2.0, hold = null;
    if (S.pl[i].c) { goal = this.pose[i]; r = 1.7; hold = 'free'; } else { const w = h.solo && h.solo(S, st, i, this); if (w) { if (typeof w === 'string') { const o = this.act.objs[w]; goal = { x: o.p[0], z: o.p[2] }; r = 1.15; hold = w; } else { goal = { x: w.p[0], z: w.p[1] }; r = w.r; } } else { goal = this.pose[i]; r = 2.1; } }
    this.ai.cd -= dt; const tgt = S.cr.find(c => c.s > 0 && c.s < 4 && hyp(c.x - me.x, c.z - me.z) < 4.6 && los(this.cols(), me.x, me.z, c.x, c.z)); if (tgt) { this.ai.st += dt; if (this.ai.st > (tgt.s === 2 ? .45 : 1.6)) { out.ry = Math.atan2(-(tgt.x - me.x), -(tgt.z - me.z)); this.pose[j].ry = out.ry; this.power(j, tgt.id); this.ai.st = 0; } } else this.ai.st = 0;
    const d = hyp(goal.x - me.x, goal.z - me.z); this.ai.f = (this.ai.f || 0) - dt; if (this.ai.f <= 0 || !this.af) { this.ai.f = .4; if (this.blk) this.af = this.field(goal.x, goal.z); }
    if (d > r || (d > 1 && !los(this.cols(), me.x, me.z, goal.x, goal.z) && typeof hold === 'string' && hold !== 'free')) { const v = this.af && (d < 1.2 ? [(goal.x - me.x) / d, (goal.z - me.z) / d] : this.dir(this.af, me.x, me.z)); if (v) { const sp = d > 5 ? 3.6 : 2.7; let q = slide(this.cols(), me.x + v[0] * sp * dt, me.z + v[1] * sp * dt, .26); if (st.k === 'walk') { const [x0, z0, cw, ch, nx, nz] = st.grid, c = Math.floor((q[0] - x0) / cw), k = Math.floor((q[1] - z0) / ch); if (c >= 0 && k >= 0 && c < nx && k < nz && st.path[k][c] !== '#') q = [me.x, me.z]; } out.w = hyp(q[0] - me.x, q[1] - me.z) / dt; out.x = q[0]; out.z = q[1]; const ta = Math.atan2(-v[0], -v[1]); let da = ta - me.ry; da = Math.atan2(Math.sin(da), Math.cos(da)); out.ry = me.ry + da * Math.min(1, dt * 7); } }
    else { let da = Math.atan2(-(goal.x - me.x), -(goal.z - me.z)) - me.ry; da = Math.atan2(Math.sin(da), Math.cos(da)); if (d > .3) out.ry = me.ry + da * Math.min(1, dt * 5); if (hold) { const o = this.act.objs[hold]; if (hold === 'free' || (o && isHold(o))) out.h = hold; else if (o && this.can(j, hold) === true) { this.ai.t += dt; if (this.ai.t > .8) { this.ai.t = 0; this.act_(j, ['tap', hold]); } } } }
    return out;
  }
}
/* utilisable par l'hôte et par l'invité */
export function canUse(S, i, id) { const act = LEVELS[S.a], st = act.steps[S.st]; if (!st || !act.objs[id] || !shown(act, S, id)) return false; return STEP[st.k].can(S, st, act, i, id); }
export { groundY };
