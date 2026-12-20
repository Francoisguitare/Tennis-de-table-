'use strict';
/* Sirocco : moteur partagé (carte, armes, physique, partie, bots).
   Le serveur de partie tourne chez l'hôte ; les clients envoient leurs entrées. */
window.SIM = (function () {
  const TILE = 2, W = 48, H = 40;
  const grid = new Uint8Array(W * H).fill(1); // 0 sol, 1 mur, 2 caisse basse, 3 caisse haute
  const hgt = new Float32Array(W * H);
  const zone = new Uint8Array(W * H); // 1 spawn Rebelles, 2 spawn Unité, 3 site A, 4 site B
  const ix = (x, y) => y * W + x;
  const rect = (a, b, c, d, f) => { for (let y = b; y <= d; y++) for (let x = a; x <= c; x++) f(x, y); };

  // ---- Carte « Kasbah » : rectangles creusés dans la roche
  [
    [17, 1, 30, 6],   // spawn Unité
    [1, 1, 13, 11],   // site B
    [13, 3, 17, 6],   // Unité -> B
    [34, 1, 46, 12],  // site A
    [30, 2, 34, 5],   // Unité -> A
    [22, 6, 25, 31],  // milieu
    [26, 9, 33, 11],  // passerelle milieu -> A
    [41, 13, 45, 30], // longue A
    [34, 28, 45, 32], // portes de la longue
    [31, 31, 37, 34], // spawn -> longue
    [12, 32, 34, 38], // spawn Rebelles
    [4, 13, 6, 33],   // tunnels B
    [4, 12, 6, 12],   // entrée B
    [7, 30, 12, 34],  // spawn -> tunnels
    [7, 20, 21, 21],  // tunnel bas (tunnels -> milieu)
    [14, 8, 21, 9],   // milieu -> B
  ].forEach(r => rect(r[0], r[1], r[2], r[3], (x, y) => { grid[ix(x, y)] = 0; }));
  [[39, 28], [39, 29], [39, 32], [22, 14], [25, 14]].forEach(([x, y]) => { grid[ix(x, y)] = 1; });
  rect(12, 32, 34, 38, (x, y) => zone[ix(x, y)] = 1);
  rect(17, 1, 30, 6, (x, y) => zone[ix(x, y)] = 2);
  rect(35, 2, 45, 11, (x, y) => zone[ix(x, y)] = 3);
  rect(2, 2, 12, 10, (x, y) => zone[ix(x, y)] = 4);
  const CRATES = [
    [38, 4, 1], [39, 4, 1], [38, 5, 0], [43, 8, 0], [44, 8, 0], [36, 10, 1], [45, 2, 0],
    [5, 4, 1], [6, 4, 1], [5, 5, 0], [9, 7, 0], [10, 9, 1], [2, 9, 0],
    [23, 18, 0], [24, 26, 1], [25, 7, 0],
    [20, 35, 0], [28, 36, 0], [15, 34, 1], [31, 37, 1],
    [44, 20, 0], [42, 24, 1], [43, 16, 0], [36, 30, 0],
    [6, 25, 0], [4, 17, 0], [19, 3, 0], [28, 3, 0], [29, 11, 0],
  ];
  CRATES.forEach(([x, y, t]) => { grid[ix(x, y)] = t ? 3 : 2; });
  const hash = (a, b) => { let h = (a * 374761393 + b * 668265263) | 0; h = (h ^ (h >>> 13)) * 1274126177; return ((h ^ (h >>> 16)) >>> 0); };
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const g = grid[ix(x, y)];
    if (g === 1) hgt[ix(x, y)] = (x === 0 || y === 0 || x === W - 1 || y === H - 1) ? 9 : 4.6 + (hash(x >> 2, y >> 2) % 4) * 0.9;
    else if (g === 2) hgt[ix(x, y)] = 1.1;
    else if (g === 3) hgt[ix(x, y)] = 2.2;
  }
  zone.forEach((z, i) => { if (grid[i]) zone[i] = 0; });

  const tileAt = (x, z) => { const tx = Math.floor(x / TILE), tz = Math.floor(z / TILE); return (tx < 0 || tz < 0 || tx >= W || tz >= H) ? -1 : ix(tx, tz); };
  const solidAt = (x, z) => { const i = tileAt(x, z); return i < 0 || grid[i] !== 0; };
  const zoneAt = (x, z) => { const i = tileAt(x, z); return i < 0 ? 0 : zone[i]; };
  const R = 0.38;
  const collides = (x, z, r = R) => solidAt(x - r, z - r) || solidAt(x + r, z - r) || solidAt(x - r, z + r) || solidAt(x + r, z + r);
  const tc = (t) => (t + 0.5) * TILE;

  // ---- Armes
  const WP = {
    knife: { n: 'Couteau', slot: 'k', dmg: 45, rate: 0.42, range: 2.1, melee: 1, spd: 1, kill: 1500, cls: 'knife' },
    glock: { n: 'G-18', slot: 's', price: 200, team: 'T', dmg: 28, rate: 0.13, mag: 20, res: 120, rl: 2.2, sp: 0.010, msp: 0.025, rc: 0.012, pen: 0.47, fall: 0.75, spd: 1, kill: 300, cls: 'pistol', snd: 'pistol' },
    usp: { n: 'P-45', slot: 's', price: 200, team: 'CT', dmg: 34, rate: 0.15, mag: 12, res: 72, rl: 2.2, sp: 0.008, msp: 0.025, rc: 0.014, pen: 0.5, fall: 0.79, spd: 1, kill: 300, cls: 'pistol', snd: 'pistol2' },
    deagle: { n: 'Magnum .50', slot: 's', price: 700, dmg: 60, rate: 0.24, mag: 7, res: 35, rl: 2.2, sp: 0.009, msp: 0.06, rc: 0.05, pen: 0.93, fall: 0.81, spd: 0.98, kill: 300, cls: 'pistol', snd: 'magnum' },
    smg: { n: 'SMG-5', slot: 'p', price: 1250, dmg: 26, rate: 0.08, mag: 30, res: 120, rl: 2.6, sp: 0.014, msp: 0.02, rc: 0.009, pen: 0.6, fall: 0.84, auto: 1, spd: 0.96, kill: 600, cls: 'smg', snd: 'smg' },
    pump: { n: 'Pompe-12', slot: 'p', price: 1700, dmg: 22, pel: 9, rate: 0.88, mag: 8, res: 32, rl: 3.0, sp: 0.055, msp: 0.03, rc: 0.06, pen: 0.75, fall: 0.45, spd: 0.92, kill: 900, cls: 'shotgun', snd: 'pump' },
    ak: { n: 'AK-R', slot: 'p', price: 2700, team: 'T', dmg: 36, rate: 0.1, mag: 30, res: 90, rl: 2.5, sp: 0.007, msp: 0.06, rc: 0.016, pen: 0.775, fall: 0.98, auto: 1, spd: 0.86, kill: 300, cls: 'rifle', snd: 'ak' },
    m4: { n: 'M4-C', slot: 'p', price: 3100, team: 'CT', dmg: 33, rate: 0.09, mag: 30, res: 90, rl: 3.1, sp: 0.006, msp: 0.05, rc: 0.013, pen: 0.7, fall: 0.97, auto: 1, spd: 0.9, kill: 300, cls: 'rifle', snd: 'm4' },
    awp: { n: 'Sniper .338', slot: 'p', price: 4750, dmg: 115, rate: 1.45, mag: 10, res: 30, rl: 3.6, sp: 0.09, ssp: 0.0015, msp: 0.15, rc: 0.06, pen: 0.97, fall: 0.99, spd: 0.82, kill: 100, cls: 'sniper', snd: 'awp', scope: 1 },
    he: { n: 'Grenade', slot: 'g', price: 300, max: 1, cls: 'nade' },
    fl: { n: 'Flash', slot: 'g', price: 200, max: 2, cls: 'nade' },
    sm: { n: 'Fumigène', slot: 'g', price: 300, max: 1, cls: 'nade' },
    bomb: { n: 'Bombe', slot: 'b', cls: 'bomb' },
  };
  const WIDS = Object.keys(WP);
  const GEAR = { vest: { n: 'Gilet', price: 650 }, vesthelm: { n: 'Gilet + casque', price: 1000 }, kit: { n: 'Kit de désamorçage', price: 400, team: 'CT' } };

  const BASE_SPEED = 5.2, GRAV = 16, JUMP_V = 5.2, EYE = 1.62, EYE_CR = 1.12;
  const FREEZE = 6, ROUND = 115, POST = 6, BOMB_T = 40, PLANT_T = 3.2, DEFUSE_T = 10, DEFUSE_KIT = 5, BUY_T = 25;

  function stepMove(p, wx, wz, maxs, jump, dt) {
    const l = Math.hypot(wx, wz); if (l > 1) { wx /= l; wz /= l; }
    const tx = wx * maxs, tz = wz * maxs;
    const k = p.onG ? Math.min(1, 12 * dt) : Math.min(1, 2 * dt);
    p.vx += (tx - p.vx) * k; p.vz += (tz - p.vz) * k;
    if (p.onG && jump) { p.vy = JUMP_V; p.onG = false; }
    p.vy -= GRAV * dt; p.y += p.vy * dt;
    if (p.y <= 0) { p.y = 0; p.vy = 0; p.onG = true; }
    const dx = p.vx * dt, dz = p.vz * dt;
    if (!collides(p.x + dx, p.z)) p.x += dx;
    else { const o = p.x; p.x = dx > 0 ? Math.floor((p.x + R + dx) / TILE) * TILE - R - 0.001 : Math.floor((p.x - R + dx) / TILE + 1) * TILE + R + 0.001; p.vx = 0; if (collides(p.x, p.z)) p.x = o; }
    if (!collides(p.x, p.z + dz)) p.z += dz;
    else { const o = p.z; p.z = dz > 0 ? Math.floor((p.z + R + dz) / TILE) * TILE - R - 0.001 : Math.floor((p.z - R + dz) / TILE + 1) * TILE + R + 0.001; p.vz = 0; if (collides(p.x, p.z)) p.z = o; }
  }

  // Lancer de rayon dans la grille (DDA). Renvoie {t, n:[nx,ny,nz]}
  function rayWorld(ox, oy, oz, dx, dy, dz, maxT) {
    let tx = Math.floor(ox / TILE), tz = Math.floor(oz / TILE);
    const sx = dx > 0 ? 1 : -1, sz = dz > 0 ? 1 : -1;
    const tdx = dx !== 0 ? TILE / Math.abs(dx) : 1e9, tdz = dz !== 0 ? TILE / Math.abs(dz) : 1e9;
    let tmx = dx > 0 ? ((tx + 1) * TILE - ox) / dx : dx < 0 ? (tx * TILE - ox) / dx : 1e9;
    let tmz = dz > 0 ? ((tz + 1) * TILE - oz) / dz : dz < 0 ? (tz * TILE - oz) / dz : 1e9;
    let t0 = 0, side = 0;
    for (let i = 0; i < 256; i++) {
      const t1 = Math.min(tmx, tmz, maxT);
      if (tx < 0 || tz < 0 || tx >= W || tz >= H) return { t: t0, n: side === 1 ? [-sx, 0, 0] : [0, 0, -sz] };
      const id = ix(tx, tz);
      if (grid[id]) {
        const h = hgt[id], y0 = oy + dy * t0, y1 = oy + dy * t1;
        if (y0 < h && t0 > 0) return { t: t0, n: side === 1 ? [-sx, 0, 0] : [0, 0, -sz] };
        if (y0 < h && t0 === 0) return { t: 0, n: [0, 1, 0] };
        if (y1 < h) return { t: (h - oy) / dy, n: [0, 1, 0] };
      }
      if (dy < 0) { const tg = -oy / dy; if (tg <= t1) return { t: tg, n: [0, 1, 0] }; }
      if (t1 >= maxT) return { t: maxT, n: null };
      if (tmx < tmz) { tx += sx; t0 = tmx; tmx += tdx; side = 1; } else { tz += sz; t0 = tmz; tmz += tdz; side = 2; }
    }
    return { t: maxT, n: null };
  }

  function rayPlayer(ox, oy, oz, dx, dy, dz, p, maxT) {
    const h = p.cr ? 1.32 : 1.8, by = p.y;
    let best = null;
    // tête
    const hx = p.x - ox, hy = by + h - 0.15 - oy, hz = p.z - oz, r = 0.19;
    const b = hx * dx + hy * dy + hz * dz, c = hx * hx + hy * hy + hz * hz - r * r, disc = b * b - c;
    if (disc >= 0) { const t = b - Math.sqrt(disc); if (t > 0 && t < maxT) best = { t, part: 'h' }; }
    // corps (cylindre)
    const a = dx * dx + dz * dz;
    if (a > 1e-6) {
      const qx = ox - p.x, qz = oz - p.z, rr = 0.32;
      const bb = 2 * (qx * dx + qz * dz), cc = qx * qx + qz * qz - rr * rr, dd = bb * bb - 4 * a * cc;
      if (dd >= 0) {
        const s = Math.sqrt(dd);
        for (const t of [(-bb - s) / (2 * a), (-bb + s) / (2 * a)]) {
          if (t <= 0 || t >= maxT) continue;
          const y = oy + dy * t - by;
          if (y >= 0 && y <= h - 0.32) { if (!best || t < best.t) best = { t, part: y < (p.cr ? 0.55 : 0.85) ? 'l' : 'b' }; break; }
        }
      }
    }
    return best;
  }

  function calcDamage(w, part, dist, armor, helm) {
    let d = w.dmg * Math.pow(w.fall || 1, dist / 10);
    d *= part === 'h' ? 4 : part === 'l' ? 0.75 : 1;
    let ar = 0;
    if (armor > 0 && part !== 'l' && (part !== 'h' || helm)) {
      const nd = d * w.pen; ar = (d - nd) * 0.5;
      if (ar > armor) { ar = armor; d = d - armor * 2; } else d = nd;
    }
    return { hp: Math.max(1, Math.round(d)), ar: Math.round(ar) };
  }

  const yawTo = (dx, dz) => Math.atan2(-dx, -dz);
  const angDiff = (a, b) => { let d = b - a; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return d; };
  const dirOf = (yaw, pitch) => [-Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch)];
  function spreadDir(d, s) {
    // dispersion conique
    const a = Math.random() * Math.PI * 2, r = Math.sqrt(Math.random()) * s;
    let ux = -d[2], uz = d[0]; const ul = Math.hypot(ux, uz) || 1; ux /= ul; uz /= ul;
    const vx = d[1] * uz, vy = d[2] * ux - d[0] * uz, vz = -d[1] * ux;
    const ca = Math.cos(a) * r, sa = Math.sin(a) * r;
    const x = d[0] + ux * ca + vx * sa, y = d[1] + vy * sa, z = d[2] + uz * ca + vz * sa, l = Math.hypot(x, y, z);
    return [x / l, y / l, z / l];
  }
  function smokeBlocks(smokes, ox, oy, oz, ex, ey, ez) {
    for (const s of smokes) {
      if (s.t < 0.5) continue;
      const dx = ex - ox, dy = ey - oy, dz = ez - oz, L = Math.hypot(dx, dy, dz) || 1;
      const ux = dx / L, uy = dy / L, uz = dz / L, px = s.x - ox, py = 1.6 - oy, pz = s.z - oz;
      const t = Math.max(0, Math.min(L, px * ux + py * uy + pz * uz));
      const qx = px - ux * t, qy = py - uy * t, qz = pz - uz * t;
      if (qx * qx + qy * qy + qz * qz < 3.4 * 3.4) return true;
    }
    return false;
  }

  // ---- Navigation (A* sur la grille)
  function astar(sx, sz, gx, gz) {
    const N = W * H, gs = new Float32Array(N).fill(1e9), from = new Int32Array(N).fill(-1), closed = new Uint8Array(N);
    const s = ix(sx, sz), g = ix(gx, gz);
    if (grid[g]) return null;
    const heap = [], push = (i, f) => { heap.push([f, i]); let k = heap.length - 1; while (k > 0) { const p = (k - 1) >> 1; if (heap[p][0] <= heap[k][0]) break; [heap[p], heap[k]] = [heap[k], heap[p]]; k = p; } };
    const pop = () => { const top = heap[0], last = heap.pop(); if (heap.length) { heap[0] = last; let k = 0; for (;;) { const l = 2 * k + 1, r = l + 1; let m = k; if (l < heap.length && heap[l][0] < heap[m][0]) m = l; if (r < heap.length && heap[r][0] < heap[m][0]) m = r; if (m === k) break; [heap[m], heap[k]] = [heap[k], heap[m]]; k = m; } } return top; };
    const hfn = (i) => { const x = i % W, y = (i / W) | 0, ax = Math.abs(x - gx), az = Math.abs(y - gz); return Math.max(ax, az) + 0.414 * Math.min(ax, az); };
    gs[s] = 0; push(s, hfn(s));
    while (heap.length) {
      const [, i] = pop(); if (closed[i]) continue; closed[i] = 1;
      if (i === g) break;
      const x = i % W, y = (i / W) | 0;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        if (!dx && !dy) continue;
        const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
        const ni = ix(nx, ny); if (grid[ni] || closed[ni]) continue;
        if (dx && dy && (grid[ix(x + dx, y)] || grid[ix(x, y + dy)])) continue;
        const ng = gs[i] + (dx && dy ? 1.414 : 1);
        if (ng < gs[ni]) { gs[ni] = ng; from[ni] = i; push(ni, ng + hfn(ni)); }
      }
    }
    if (from[g] < 0 && g !== s) return null;
    const path = []; let c = g; while (c !== s && c >= 0) { path.push([tc(c % W), tc((c / W) | 0)]); c = from[c]; }
    return path.reverse();
  }
  function walkLine(ax, az, bx, bz) {
    const L = Math.hypot(bx - ax, bz - az), n = Math.ceil(L / 0.4);
    for (let i = 1; i <= n; i++) { const t = i / n; if (collides(ax + (bx - ax) * t, az + (bz - az) * t, 0.46)) return false; }
    return true;
  }

  const POI = { A: [40, 7], B: [7, 7], mid: [23, 21], cat: [30, 10], longD: [37, 30], longM: [43, 21], tun: [5, 22], tunB: [5, 13], ctA: [33, 3], ctB: [14, 5], midTop: [23, 9], lower: [14, 20], aPlant: [41, 6], bPlant: [8, 6] };
  const T_ROUTES = { A: [['longD', 'longM', 'A'], ['mid', 'cat', 'A']], B: [['tun', 'tunB', 'B'], ['lower', 'tun', 'tunB', 'B']] };
  const HOLDS = {
    A: [{ p: [37, 2], look: [43, 13] }, { p: [44, 4], look: [43, 14] }, { p: [35, 6], look: [33, 10] }],
    B: [{ p: [8, 2], look: [5, 12] }, { p: [2, 6], look: [5, 12] }, { p: [11, 7], look: [13, 8] }],
    M: [{ p: [23, 7], look: [23, 22] }, { p: [21, 4], look: [16, 5] }],
  };
  const BOT_NAMES = ['Kasim', 'Rafa', 'Olek', 'Teddy', 'Mamba', 'Viktor', 'Yusuf', 'Bruno', 'Igor', 'Zed', 'Lupo', 'Fennec', 'Scorpio', 'Dingo', 'Nadir', 'Grizzly', 'Moss', 'Tarek', 'Sven', 'Coyote'];
  const DIFF = [
    { react: 0.75, turn: 4, err: 0.16, decay: 2.2, head: 0.1, spread: 1.7, stop: 0.3 },
    { react: 0.42, turn: 7, err: 0.1, decay: 3.5, head: 0.3, spread: 1.15, stop: 0.75 },
    { react: 0.24, turn: 11, err: 0.06, decay: 5.5, head: 0.55, spread: 0.85, stop: 1 },
  ];
  const r2 = (v) => Math.round(v * 100) / 100, r3 = (v) => Math.round(v * 1000) / 1000;
  const SPAWNS = { T: [], CT: [] };
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const z = zone[ix(x, y)]; if (!z || z > 2 || grid[ix(x, y)]) continue;
    let ok = true; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (grid[ix(x + dx, y + dy)]) ok = false;
    if (ok) SPAWNS[z === 1 ? 'T' : 'CT'].push([x, y]);
  }
  const MAPC = [tc(23), tc(20)];

  // ======================= Partie (serveur) =======================
  class Game {
    constructor(cfg) {
      this.cfg = Object.assign({ teamSize: 4, bots: true, diff: 1, win: 8 }, cfg || {});
      this.P = new Map(); this.cl = new Map(); this.nid = 1; this.ncid = 1;
      this.phase = 'lobby'; this.timer = 0; this.round = 0; this.score = { T: 0, CT: 0 }; this.loss = { T: 0, CT: 0 };
      this.items = []; this.nades = []; this.smokes = []; this.bomb = { s: 0 }; this.ev = [];
      this.snapAcc = 0; this.roAcc = 0; this.now = 0; this.botIdx = 0; this.plan = null; this.iid = 1;
    }
    // --- connexions
    connect(send, sendU) { const cid = this.ncid++; this.cl.set(cid, { send, sendU: sendU || send, pid: 0 }); return cid; }
    disconnect(cid) {
      const c = this.cl.get(cid); if (!c) return; this.cl.delete(cid);
      const p = this.P.get(c.pid); if (p) { if (p.alive) this.dropAll(p); this.P.delete(p.id); this.ev.push({ t: 'msg', m: p.name + ' a quitté la partie' }); }
      this.balanceBots(); this.roAcc = 99;
    }
    sendTo(p, m) { if (p && p.cid) { const c = this.cl.get(p.cid); if (c) c.send(m); } }
    humans(team) { let n = 0; for (const p of this.P.values()) if (!p.bot && (!team || p.team === team)) n++; return n; }
    count(team) { let n = 0; for (const p of this.P.values()) if (p.team === team) n++; return n; }
    newPlayer(name, team, bot) {
      const p = { id: this.nid++, name, team, bot: !!bot, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, onG: true, yaw: 0, pitch: 0, cr: 0, alive: false, hp: 0, armor: 0, helm: 0, kit: 0, money: 800, k: 0, d: 0, inv: null, cur: 's', talk: 0, use: 0, useT: 0, useX: 0, useZ: 0, tp: 0, peer: '', cid: 0, lastFire: 0, flashed: 0, ai: null, spray: 0 };
      if (bot) p.ai = { path: null, pi: 0, gx: -1, gz: -1, repath: 0, tgt: 0, vis: false, react: 0, ey: 0, ep: 0, scan: Math.random() * 0.1, last: null, alert: null, fireCd: 0, burst: 0, pause: 0, strafe: 1, strT: 0, reload: 0, stuckT: 0, sx: 0, sz: 0, route: null, ri: 0, hold: null, lookY: 0, wait: 0 };
      this.P.set(p.id, p); return p;
    }
    msg(cid, m) {
      const c = this.cl.get(cid); if (!c || !m || typeof m !== 'object') return;
      const p = this.P.get(c.pid);
      if (m.t === 'join' && !p) {
        let team = m.team === 'T' || m.team === 'CT' ? m.team : null;
        if (!team) team = this.humans('T') <= this.humans('CT') ? 'T' : 'CT';
        const np = this.newPlayer(String(m.name || 'Joueur').slice(0, 16), team, false);
        np.cid = cid; np.peer = String(m.peer || '').slice(0, 64); c.pid = np.id;
        if (this.phase === 'freeze' || this.phase === 'warm') this.spawn(np, true);
        c.send({ t: 'hi', id: np.id, cfg: this.cfg });
        this.ev.push({ t: 'msg', m: np.name + ' a rejoint ' + (team === 'T' ? 'les Rebelles' : "l'Unité") });
        this.balanceBots(); this.roAcc = 99; this.sendInv(np);
        return;
      }
      if (!p) return;
      switch (m.t) {
        case 'st': {
          if (typeof m.yaw === 'number') p.yaw = m.yaw; if (typeof m.pitch === 'number') p.pitch = Math.max(-1.5, Math.min(1.5, m.pitch));
          p.cr = m.cr ? 1 : 0; p.talk = m.talk ? 1 : 0; p.walk = m.wk ? 1 : 0;
          if (m.cur && ['p', 's', 'k', 'g', 'b'].includes(m.cur)) p.cur = m.cur; p.gk = m.gk;
          if (p.alive && m.tp === p.tp && this.phase !== 'freeze' && isFinite(m.x) && isFinite(m.z)) {
            const d = Math.hypot(m.x - p.x, m.z - p.z);
            if (d < 4 && !collides(m.x, m.z, 0.3)) { p.x = m.x; p.z = m.z; p.y = Math.max(0, Math.min(3, m.y || 0)); }
            else if (d >= 4) this.teleport(p);
          }
          break;
        }
        case 'fire': this.clientFire(p, m); break;
        case 'reload': this.doReload(p, p.cur); break;
        case 'buy': this.buy(p, m.it); break;
        case 'use': p.use = m.on ? 1 : 0; break;
        case 'drop': this.dropCur(p); break;
        case 'nade': this.throwNade(p, m); break;
        case 'team': if (['T', 'CT', 'S'].includes(m.team) && m.team !== p.team) { if (p.alive) { this.dropAll(p); p.alive = false; } p.team = m.team; p.money = Math.max(p.money, 800); this.balanceBots(); this.roAcc = 99; if (this.phase === 'freeze' || this.phase === 'warm') this.spawn(p, true); } break;
        case 'chat': this.ev.push({ t: 'chat', id: p.id, m: String(m.m || '').slice(0, 120) }); break;
        case 'cfg': if (c === this.cl.values().next().value) { Object.assign(this.cfg, m.cfg || {}); this.balanceBots(); this.roAcc = 99; } break;
        case 'start': if (c === this.cl.values().next().value) this.startMatch(); break;
      }
    }
    // --- bots
    balanceBots() {
      for (const team of ['T', 'CT']) {
        const humans = this.humans(team);
        const target = this.cfg.bots ? Math.max(this.cfg.teamSize, humans) : humans;
        let bots = [...this.P.values()].filter(p => p.bot && p.team === team);
        while (humans + bots.length > target && bots.length) { const b = bots.pop(); if (b.alive) this.dropAll(b); this.P.delete(b.id); }
        while (humans + bots.length < target) {
          const used = new Set([...this.P.values()].map(p => p.name));
          let name = BOT_NAMES.find(n => !used.has(n)) || ('Bot' + this.nid);
          const b = this.newPlayer(name, team, true); bots.push(b);
          if (this.phase === 'freeze' || this.phase === 'warm') this.spawn(b, true);
        }
      }
      this.roAcc = 99;
    }
    // --- déroulé
    startMatch() {
      this.score = { T: 0, CT: 0 }; this.loss = { T: 0, CT: 0 }; this.round = 0;
      for (const p of this.P.values()) { p.money = 800; p.k = 0; p.d = 0; p.alive = false; }
      this.balanceBots(); this.newRound();
    }
    newRound() {
      this.round++; this.phase = 'freeze'; this.timer = FREEZE; this.items = []; this.nades = []; this.smokes = [];
      this.bomb = { s: 0 };
      const site = Math.random() < 0.5 ? 'A' : 'B';
      this.plan = { site, route: Math.floor(Math.random() * 2) };
      const sp = { T: SPAWNS.T.slice().sort(() => Math.random() - 0.5), CT: SPAWNS.CT.slice().sort(() => Math.random() - 0.5) };
      const used = { T: 0, CT: 0 }; let ctRole = 0;
      for (const p of this.P.values()) {
        if (p.team !== 'T' && p.team !== 'CT') { p.alive = false; continue; }
        this.spawn(p, !p.alive, sp[p.team][used[p.team]++ % sp[p.team].length]);
        if (p.bot) this.botRound(p, ctRole++);
      }
      const ts = [...this.P.values()].filter(p => p.team === 'T' && p.alive);
      if (ts.length) {
        const humansT = ts.filter(p => !p.bot);
        const pool = humansT.length && Math.random() < 0.6 ? humansT : ts;
        const c = pool[Math.floor(Math.random() * pool.length)];
        c.inv.bomb = 1; this.bomb = { s: 1, c: c.id }; this.sendInv(c);
      }
      for (const p of this.P.values()) if (p.bot && p.alive) this.botBuy(p);
      this.ev.push({ t: 'rs', rd: this.round });
    }
    spawn(p, fresh, tile) {
      if (!tile) { const l = SPAWNS[p.team] || SPAWNS.T; tile = l[Math.floor(Math.random() * l.length)]; }
      if (fresh || !p.inv) {
        p.inv = { p: null, s: { w: p.team === 'T' ? 'glock' : 'usp', mag: 0, res: 0 }, he: 0, fl: 0, sm: 0, bomb: 0 };
        const w = WP[p.inv.s.w]; p.inv.s.mag = w.mag; p.inv.s.res = w.res; p.armor = 0; p.helm = 0; p.kit = 0;
      }
      p.inv.bomb = 0;
      p.alive = true; p.hp = 100; p.x = tc(tile[0]) + (Math.random() - 0.5) * 0.6; p.z = tc(tile[1]) + (Math.random() - 0.5) * 0.6; p.y = 0; p.vx = p.vz = p.vy = 0;
      p.yaw = yawTo(MAPC[0] - p.x, MAPC[1] - p.z); p.pitch = 0; p.cur = p.inv.p ? 'p' : 's'; p.use = 0; p.useT = 0; p.flashed = 0; p.spray = 0;
      this.teleport(p); this.sendInv(p);
    }
    teleport(p) { p.tp++; this.sendTo(p, { t: 'tp', x: p.x, y: p.y, z: p.z, yaw: p.yaw, tp: p.tp }); }
    sendInv(p) { if (p && !p.bot) this.sendTo(p, { t: 'inv', inv: p.inv, cur: p.cur, armor: p.armor, helm: p.helm, kit: p.kit }); }
    endRound(win, reason) {
      if (this.phase !== 'live') return;
      this.phase = 'post'; this.timer = POST; this.score[win]++;
      const lose = win === 'T' ? 'CT' : 'T';
      const wb = reason === 'bomb' || reason === 'defuse' ? 3500 : 3250;
      const lb = Math.min(3400, 1400 + 500 * this.loss[lose]);
      this.loss[win] = 0; this.loss[lose]++;
      for (const p of this.P.values()) {
        if (p.team === win) p.money += wb; else if (p.team === lose) p.money += lb + (lose === 'T' && this.bomb.planted ? 800 : 0);
        p.money = Math.min(16000, p.money);
      }
      this.ev.push({ t: 're', w: win, r: reason, sc: [this.score.T, this.score.CT] });
      if (this.score[win] >= this.cfg.win) { this.phase = 'over'; this.timer = 14; this.ev.push({ t: 'mo', w: win }); }
    }
    tick(dt) {
      this.now += dt;
      if (this.phase === 'lobby') { this.flush(dt); return; }
      this.timer -= dt;
      if (this.phase === 'freeze' && this.timer <= 0) { this.phase = 'live'; this.timer = ROUND; this.ev.push({ t: 'go' }); }
      else if (this.phase === 'live') {
        const aT = this.aliveCount('T'), aC = this.aliveCount('CT'), nT = this.count('T'), nC = this.count('CT');
        if (nT && nC) {
          if (this.bomb.s !== 3 && aT === 0) this.endRound('CT', 'elim');
          else if (aC === 0 && this.bomb.s !== 4) this.endRound('T', 'elim');
        }
        if (this.phase === 'live' && this.timer <= 0 && this.bomb.s !== 3) this.endRound('CT', 'time');
      } else if (this.phase === 'post' && this.timer <= 0) this.newRound();
      else if (this.phase === 'over' && this.timer <= 0) this.startMatch();

      for (const p of this.P.values()) {
        if (!p.alive) continue;
        if (p.flashed > 0) p.flashed -= dt;
        if (p.bot) this.botThink(p, dt);
      }
      this.useTick(dt);
      this.bombTick(dt);
      this.nadeTick(dt);
      for (const s of this.smokes) s.t -= dt; this.smokes = this.smokes.filter(s => s.t > 0);
      this.pickups();
      this.flush(dt);
    }
    aliveCount(team) { let n = 0; for (const p of this.P.values()) if (p.team === team && p.alive) n++; return n; }
    flush(dt) {
      if (this.ev.length) { const m = { t: 'e', L: this.ev }; for (const c of this.cl.values()) c.send(m); this.ev = []; }
      this.roAcc += dt;
      if (this.roAcc > 2) {
        this.roAcc = 0;
        const m = { t: 'ro', L: [...this.P.values()].map(p => [p.id, p.name, p.bot ? 1 : 0, p.peer]), cfg: this.cfg, ph: this.phase };
        for (const c of this.cl.values()) c.send(m);
      }
      this.snapAcc += dt;
      if (this.snapAcc >= 0.05) { this.snapAcc = 0; const s = this.snapshot(); for (const c of this.cl.values()) c.sendU(s); }
    }
    snapshot() {
      const P = [];
      for (const p of this.P.values()) {
        const f = (p.cr ? 1 : 0) | (p.talk ? 2 : 0) | (p.inv && p.inv.bomb ? 4 : 0) | (p.useT > 0 && p.team === 'T' ? 8 : 0) | (p.useT > 0 && p.team === 'CT' ? 16 : 0) | (p.helm ? 32 : 0) | (p.kit ? 64 : 0) | (p.bot ? 256 : 0) | (p.walk ? 512 : 0);
        const w = this.heldWeapon(p);
        P.push([p.id, p.team === 'T' ? 1 : p.team === 'CT' ? 2 : 0, p.alive ? 1 : 0, r2(p.x), r2(p.y), r2(p.z), r3(p.yaw), r3(p.pitch), f, WIDS.indexOf(w), p.hp, p.armor, p.money, p.k, p.d, p.tp, Math.round(Math.min(1, p.useT / (p.team === 'T' ? PLANT_T : (p.kit ? DEFUSE_KIT : DEFUSE_T))) * 100)]);
      }
      const b = this.bomb;
      return { t: 's', ph: this.phase, tm: Math.round(this.timer * 10) / 10, sc: [this.score.T, this.score.CT], rd: this.round, b: [b.s, r2(b.x || 0), r2(b.z || 0), b.c || 0, Math.round((b.t || 0) * 10) / 10], it: this.items.map(i => [i.id, WIDS.indexOf(i.w), r2(i.x), r2(i.z)]), gr: this.nades.map(n => [n.id, n.k, r2(n.x), r2(n.y), r2(n.z)]), sm: this.smokes.map(s => [r2(s.x), r2(s.z), Math.round(s.t)]), P };
    }
    heldWeapon(p) {
      if (!p.inv) return 'knife';
      if (p.cur === 'p' && p.inv.p) return p.inv.p.w;
      if (p.cur === 's' && p.inv.s) return p.inv.s.w;
      if (p.cur === 'g') return p.gk && p.inv[p.gk] ? p.gk : (p.inv.he ? 'he' : p.inv.fl ? 'fl' : p.inv.sm ? 'sm' : 'knife');
      if (p.cur === 'b' && p.inv.bomb) return 'bomb';
      return 'knife';
    }
    // --- combat
    canShoot() { return this.phase === 'live' || this.phase === 'post' || this.phase === 'over' || this.phase === 'warm'; }
    clientFire(p, m) {
      if (!p.alive || !this.canShoot()) return;
      const wid = m.w, w = WP[wid]; if (!w || (w.slot !== 'p' && w.slot !== 's' && w.slot !== 'k')) return;
      let slot = null;
      if (w.slot !== 'k') { slot = w.slot === 'p' ? p.inv.p : p.inv.s; if (!slot || slot.w !== wid) return; if (slot.mag <= 0) return; }
      if (this.now - p.lastFire < w.rate * 0.6) return;
      p.lastFire = this.now; if (slot) slot.mag--;
      const hits = Array.isArray(m.hits) ? m.hits.slice(0, w.pel || 1) : [];
      for (const h of hits) {
        const t = this.P.get(h[0]); if (!t || !t.alive || t.team === p.team) continue;
        const real = Math.hypot(t.x - p.x, t.z - p.z);
        if (w.melee && real > 3.2) continue;
        if (Math.abs(real - (+h[2] || 0)) > 6) continue;
        this.damage(t, p, wid, ['h', 'b', 'l'].includes(h[1]) ? h[1] : 'b', real);
      }
      if (Array.isArray(m.o) && Array.isArray(m.e)) this.ev.push({ t: 'sh', id: p.id, w: WIDS.indexOf(wid), o: m.o.map(r2), e: m.e.slice(0, 9).map(a => a.map(r2)), h: m.hp ? 1 : 0 });
      this.hearShot(p);
    }
    serverFire(p, wid, dirs) {
      const w = WP[wid]; const eye = p.y + (p.cr ? EYE_CR : EYE); const o = [p.x, eye, p.z]; const ends = [];
      if (w.melee) {
        const d = dirs[0];
        for (const t of this.P.values()) { if (!t.alive || t.team === p.team) continue; const r = rayPlayer(o[0], o[1], o[2], d[0], d[1], d[2], t, w.range); if (r) { this.damage(t, p, wid, r.part, r.t); break; } }
        this.ev.push({ t: 'sh', id: p.id, w: WIDS.indexOf(wid), o, e: [[o[0] + d[0], o[1] + d[1], o[2] + d[2]]], h: 0 }); return;
      }
      let anyHit = 0;
      for (const d of dirs) {
        const wr = rayWorld(o[0], o[1], o[2], d[0], d[1], d[2], 150);
        let best = null, bt = null;
        for (const t of this.P.values()) {
          if (!t.alive || t === p || t.team === p.team) continue;
          const r = rayPlayer(o[0], o[1], o[2], d[0], d[1], d[2], t, best ? best.t : wr.t);
          if (r) { best = r; bt = t; }
        }
        const tt = best ? best.t : wr.t;
        ends.push([o[0] + d[0] * tt, o[1] + d[1] * tt, o[2] + d[2] * tt]);
        if (best) { anyHit = 1; this.damage(bt, p, wid, best.part, best.t); }
      }
      this.ev.push({ t: 'sh', id: p.id, w: WIDS.indexOf(wid), o: o.map(r2), e: ends.map(a => a.map(r2)), h: anyHit });
      this.hearShot(p);
    }
    hearShot(p) {
      for (const b of this.P.values()) {
        if (!b.bot || !b.alive || b.team === p.team || b.ai.vis) continue;
        if (Math.hypot(b.x - p.x, b.z - p.z) < 38) b.ai.alert = { x: p.x, z: p.z, t: this.now + 2.5 };
      }
    }
    damage(t, a, wid, part, dist) {
      if (!t.alive) return;
      const w = WP[wid] || WP.knife;
      const d = wid === 'he' ? { hp: Math.round(dist), ar: 0 } : wid === 'bomb' ? { hp: Math.round(dist), ar: 0 } : calcDamage(w, part, dist, t.armor, t.helm);
      if (wid === 'he' && t.armor > 0) { d.hp = Math.round(d.hp * 0.55); d.ar = Math.min(t.armor, Math.round(dist * 0.25)); }
      t.hp -= d.hp; t.armor = Math.max(0, t.armor - d.ar);
      this.ev.push({ t: 'hit', v: t.id, a: a ? a.id : 0, d: d.hp, p: part, x: a ? r2(a.x) : 0, z: a ? r2(a.z) : 0 });
      if (t.bot && a && a !== t) { t.ai.alert = { x: a.x, z: a.z, t: this.now + 3 }; }
      if (t.hp <= 0) this.kill(t, a, wid, part === 'h');
    }
    kill(v, a, wid, hs) {
      v.hp = 0; v.alive = false; v.d++; v.use = 0; v.useT = 0;
      if (a && a !== v && a.team !== v.team) { a.k++; a.money = Math.min(16000, a.money + ((WP[wid] && WP[wid].kill) || 300)); }
      this.dropAll(v);
      this.ev.push({ t: 'k', a: a ? a.id : 0, v: v.id, w: WIDS.indexOf(wid), hs: hs ? 1 : 0 });
    }
    dropAll(p) {
      if (!p.inv) return;
      const it = p.inv.p || p.inv.s;
      if (it) this.addItem(it.w, p.x, p.z, it.mag, it.res);
      if (p.inv.bomb) { p.inv.bomb = 0; this.bomb = { s: 2, x: p.x, z: p.z }; this.ev.push({ t: 'bd' }); }
      p.inv = null;
    }
    addItem(w, x, z, mag, res) { this.items.push({ id: this.iid++, w, x: x + (Math.random() - 0.5) * 0.5, z: z + (Math.random() - 0.5) * 0.5, mag, res, t: this.now }); if (this.items.length > 30) this.items.shift(); }
    dropCur(p) {
      if (!p.alive || !p.inv) return;
      const fw = [p.x - Math.sin(p.yaw) * 1.4, p.z - Math.cos(p.yaw) * 1.4];
      const tx = collides(fw[0], fw[1], 0.2) ? p.x : fw[0], tz = collides(fw[0], fw[1], 0.2) ? p.z : fw[1];
      if (p.cur === 'b' && p.inv.bomb) { p.inv.bomb = 0; this.bomb = { s: 2, x: tx, z: tz, nt: this.now + 1 }; p.cur = p.inv.p ? 'p' : 's'; this.ev.push({ t: 'bd' }); }
      else if (p.cur === 'p' && p.inv.p) { const it = p.inv.p; p.inv.p = null; this.addItem(it.w, tx, tz, it.mag, it.res); this.items[this.items.length - 1].nt = this.now + 1; this.items[this.items.length - 1].by = p.id; p.cur = 's'; }
      else if (p.cur === 's' && p.inv.s) { const it = p.inv.s; p.inv.s = null; this.addItem(it.w, tx, tz, it.mag, it.res); this.items[this.items.length - 1].nt = this.now + 1; this.items[this.items.length - 1].by = p.id; p.cur = p.inv.p ? 'p' : 'k'; }
      else return;
      this.sendInv(p);
    }
    pickups() {
      for (const p of this.P.values()) {
        if (!p.alive || !p.inv) continue;
        if (this.bomb.s === 2 && p.team === 'T' && !(this.bomb.nt > this.now) && Math.hypot(p.x - this.bomb.x, p.z - this.bomb.z) < 1.1) {
          p.inv.bomb = 1; this.bomb = { s: 1, c: p.id }; this.sendInv(p); this.ev.push({ t: 'bp', id: p.id });
        }
        for (let i = 0; i < this.items.length; i++) {
          const it = this.items[i]; if (it.nt > this.now && it.by === p.id) continue;
          if (Math.hypot(p.x - it.x, p.z - it.z) > 1.1) continue;
          const w = WP[it.w]; const key = w.slot === 'p' ? 'p' : 's';
          if (p.inv[key]) continue;
          p.inv[key] = { w: it.w, mag: it.mag, res: it.res }; this.items.splice(i, 1); i--;
          if (p.bot) p.cur = p.inv.p ? 'p' : 's';
          this.sendInv(p); this.ev.push({ t: 'pk', id: p.id, w: WIDS.indexOf(it.w) });
        }
      }
    }
    doReload(p, slotKey) {
      if (!p.inv) return; const s = slotKey === 'p' ? p.inv.p : slotKey === 's' ? p.inv.s : null; if (!s) return;
      const w = WP[s.w], need = w.mag - s.mag, take = Math.min(need, s.res); s.mag += take; s.res -= take;
    }
    inBuyZone(p) { return zoneAt(p.x, p.z) === (p.team === 'T' ? 1 : 2); }
    canBuy(p) { return p.alive && (this.phase === 'freeze' || (this.phase === 'live' && ROUND - this.timer < BUY_T) || this.phase === 'warm') && this.inBuyZone(p); }
    buy(p, it) {
      if (!this.canBuy(p) || !p.inv) return;
      const w = WP[it], g = GEAR[it];
      if (w && w.price) {
        if (w.team && w.team !== p.team) return;
        if (w.slot === 'g') { if ((p.inv[it] || 0) >= w.max || p.money < w.price) return; p.money -= w.price; p.inv[it] = (p.inv[it] || 0) + 1; }
        else {
          if (p.money < w.price) return; const key = w.slot === 'p' ? 'p' : 's';
          if (p.inv[key] && p.inv[key].w === it) return;
          p.money -= w.price;
          if (p.inv[key]) { const o = p.inv[key]; this.addItem(o.w, p.x, p.z, o.mag, o.res); }
          p.inv[key] = { w: it, mag: w.mag, res: w.res }; p.cur = key;
        }
      } else if (g) {
        if (g.team && g.team !== p.team) return;
        if (it === 'vest') { if (p.armor >= 100 || p.money < 650) return; p.money -= 650; p.armor = 100; }
        if (it === 'vesthelm') {
          if (p.armor >= 100 && p.helm) return;
          const cost = p.armor >= 100 ? 350 : 1000; if (p.money < cost) return; p.money -= cost; p.armor = 100; p.helm = 1;
        }
        if (it === 'kit') { if (p.kit || p.money < 400) return; p.money -= 400; p.kit = 1; }
      } else return;
      this.sendInv(p); if (!p.bot) this.sendTo(p, { t: 'bought', it });
    }
    throwNade(p, m) {
      if (!p.alive || !p.inv || !['he', 'fl', 'sm'].includes(m.k) || !(p.inv[m.k] > 0) || !this.canShoot()) return;
      if (!Array.isArray(m.v) || !Array.isArray(m.o)) return;
      p.inv[m.k]--;
      const v = m.v.map(x => Math.max(-30, Math.min(30, +x || 0)));
      this.nades.push({ id: this.iid++, k: m.k, o: p.id, x: p.x, y: Math.max(0.3, Math.min(2, +m.o[1] || 1.5)), z: p.z, vx: v[0], vy: v[1], vz: v[2], t: 0 });
      this.ev.push({ t: 'nt', id: p.id }); this.sendInv(p);
    }
    nadeTick(dt) {
      const out = [];
      for (const n of this.nades) {
        const sub = 4, s = dt / sub;
        for (let i = 0; i < sub; i++) {
          n.vy -= 15 * s;
          const nx = n.x + n.vx * s, nz = n.z + n.vz * s;
          const blk = (x, z) => { const id = tileAt(x, z); return id < 0 || (grid[id] && n.y < hgt[id]); };
          if (blk(nx, n.z)) { n.vx = -n.vx * 0.45; if (Math.abs(n.vx) > 1) this.ev.push({ t: 'nb', x: r2(n.x), z: r2(n.z) }); } else n.x = nx;
          if (blk(n.x, nz)) { n.vz = -n.vz * 0.45; if (Math.abs(n.vz) > 1) this.ev.push({ t: 'nb', x: r2(n.x), z: r2(n.z) }); } else n.z = nz;
          n.y += n.vy * s;
          const id = tileAt(n.x, n.z), floor = id >= 0 && grid[id] ? hgt[id] : 0;
          if (n.y < floor + 0.08) { n.y = floor + 0.08; if (n.vy < -2) this.ev.push({ t: 'nb', x: r2(n.x), z: r2(n.z) }); n.vy = -n.vy * 0.35; n.vx *= 0.65; n.vz *= 0.65; if (Math.abs(n.vy) < 0.8) n.vy = 0; }
        }
        n.t += dt;
        const spd = Math.hypot(n.vx, n.vy, n.vz);
        if (n.k === 'he' && n.t >= 1.7) { this.explodeHE(n); continue; }
        if (n.k === 'fl' && n.t >= 1.5) { this.flash(n); continue; }
        if (n.k === 'sm' && (n.t > 3 || (spd < 0.6 && n.t > 1))) { this.smokes.push({ x: n.x, z: n.z, t: 18 }); this.ev.push({ t: 'smk', x: r2(n.x), z: r2(n.z) }); continue; }
        out.push(n);
      }
      this.nades = out;
    }
    explodeHE(n) {
      this.ev.push({ t: 'he', x: r2(n.x), y: r2(n.y), z: r2(n.z) });
      const a = this.P.get(n.o);
      for (const p of this.P.values()) {
        if (!p.alive) continue;
        const dx = p.x - n.x, dy = p.y + 1 - n.y, dz = p.z - n.z, d = Math.hypot(dx, dy, dz);
        if (d > 10) continue;
        const r = rayWorld(n.x, n.y + 0.3, n.z, dx / d, (dy - 0.3) / d, dz / d, d);
        if (r.t < d - 0.3) continue;
        if (a && p.team === a.team && p !== a) continue;
        this.damage(p, a, 'he', 'b', 98 * (1 - d / 10));
      }
    }
    flash(n) {
      this.ev.push({ t: 'fl', x: r2(n.x), y: r2(n.y), z: r2(n.z) });
      for (const p of this.P.values()) {
        if (!p.alive || !p.bot) continue;
        const dx = n.x - p.x, dz = n.z - p.z, d = Math.hypot(dx, dz); if (d > 25) continue;
        const r = rayWorld(p.x, p.y + EYE, p.z, dx / d, (n.y - p.y - EYE) / d, dz / d, d); if (r.t < d - 0.4) continue;
        const face = Math.abs(angDiff(p.yaw, yawTo(dx, dz)));
        if (face < 1.6) p.flashed = Math.max(p.flashed, 3.2 * (1 - d / 25) * (face < 0.8 ? 1 : 0.5));
      }
    }
    useTick(dt) {
      for (const p of this.P.values()) {
        if (!p.alive || !p.use) { if (p.useT) p.useT = 0; continue; }
        let ok = false;
        if (p.team === 'T' && p.inv && p.inv.bomb && this.phase === 'live' && (zoneAt(p.x, p.z) === 3 || zoneAt(p.x, p.z) === 4)) {
          ok = true;
          if (p.useT === 0) { p.useX = p.x; p.useZ = p.z; this.ev.push({ t: 'pl0', id: p.id }); }
          if (Math.hypot(p.x - p.useX, p.z - p.useZ) > 0.7) ok = false;
          else { p.useT += dt; if (p.useT >= PLANT_T) { p.inv.bomb = 0; p.cur = p.inv.p ? 'p' : 's'; this.bomb = { s: 3, x: p.x, z: p.z, t: BOMB_T, planted: 1, site: zoneAt(p.x, p.z) === 3 ? 'A' : 'B' }; p.money += 300; p.useT = 0; p.use = 0; this.ev.push({ t: 'bpl', id: p.id, site: this.bomb.site }); this.sendInv(p); } }
        } else if (p.team === 'CT' && this.bomb.s === 3 && Math.hypot(p.x - this.bomb.x, p.z - this.bomb.z) < 1.9) {
          ok = true;
          if (p.useT === 0) { p.useX = p.x; p.useZ = p.z; this.ev.push({ t: 'df0', id: p.id, kit: p.kit }); }
          if (Math.hypot(p.x - p.useX, p.z - p.useZ) > 0.7) ok = false;
          else { p.useT += dt; if (p.useT >= (p.kit ? DEFUSE_KIT : DEFUSE_T)) { this.bomb.s = 4; this.bomb.planted = 1; p.money += 300; p.useT = 0; p.use = 0; this.ev.push({ t: 'bdf', id: p.id }); this.endRound('CT', 'defuse'); } }
        }
        if (!ok) p.useT = 0;
      }
    }
    bombTick(dt) {
      const b = this.bomb;
      if (b.s === 1) { const c = this.P.get(b.c); if (!c || !c.alive) this.bomb = { s: 0 }; }
      if (b.s === 3 && (this.phase === 'live' || this.phase === 'post')) {
        b.t -= dt;
        if (b.t <= 0) {
          b.s = 5; this.ev.push({ t: 'bx', x: r2(b.x), z: r2(b.z) });
          for (const p of this.P.values()) {
            if (!p.alive) continue; const d = Math.hypot(p.x - b.x, p.z - b.z);
            if (d < 24) this.damage(p, null, 'bomb', 'b', Math.round(260 * Math.pow(1 - d / 24, 1.5) * (p.armor ? 0.8 : 1)));
          }
          if (this.phase === 'live') this.endRound('T', 'bomb');
        }
      }
    }

    // ======================= IA des bots =======================
    botRound(b, role) {
      const ai = b.ai; ai.tgt = 0; ai.vis = false; ai.last = null; ai.alert = null; ai.path = null; ai.gx = -1; ai.reload = 0; ai.burst = 0;
      ai.wait = Math.random() * 3;
      if (b.team === 'T') {
        const site = Math.random() < 0.8 ? this.plan.site : (this.plan.site === 'A' ? 'B' : 'A');
        const routes = T_ROUTES[site]; ai.route = routes[Math.random() < 0.7 ? this.plan.route : 1 - this.plan.route].concat([]); ai.ri = 0; ai.site = site;
        ai.hold = null;
      } else {
        const roles = ['A', 'B', 'M', 'A', 'B'], r = roles[role % roles.length];
        const list = HOLDS[r]; ai.hold = list[Math.floor(Math.random() * list.length)]; ai.route = null; ai.site = r;
      }
    }
    botBuy(b) {
      const inv = b.inv; let m = b.money; const T = b.team === 'T';
      const buy = (it) => this.buy(b, it);
      if (!inv.p) {
        if (m >= 4750 + 1000 && Math.random() < 0.18) buy('awp');
        else if (m >= (T ? 2700 : 3100) + 650) buy(T ? 'ak' : 'm4');
        else if (m >= 1250 + 650 && this.round > 1 && Math.random() < 0.6) buy(Math.random() < 0.75 ? 'smg' : 'pump');
        else if (m >= 700 + 650 && this.round > 1 && Math.random() < 0.4) buy('deagle');
      }
      if (b.money >= 1000) buy('vesthelm'); else if (b.money >= 650) buy('vest');
      if (!T && b.money >= 400) buy('kit');
      if (b.money >= 300 && Math.random() < 0.4) buy('he');
      b.cur = b.inv.p ? 'p' : 's';
    }
    botScan(b) {
      const ai = b.ai, eye = b.y + (b.cr ? EYE_CR : EYE);
      let best = null, bd = 1e9;
      const fov = (ai.alert && ai.alert.t > this.now) || ai.vis ? Math.PI : 1.45;
      if (b.flashed > 0.3) { ai.vis = false; return; }
      for (const e of this.P.values()) {
        if (!e.alive || e.team === b.team || e.team === 'S') continue;
        const dx = e.x - b.x, dz = e.z - b.z, d = Math.hypot(dx, dz);
        if (d > 85 || d > bd) continue;
        if (Math.abs(angDiff(b.yaw, yawTo(dx, dz))) > fov) continue;
        let seen = false;
        for (const hy of [e.cr ? 0.9 : 1.25, e.cr ? 1.2 : 1.66]) {
          const ty = e.y + hy, dy = ty - eye, L = Math.hypot(dx, dy, dz);
          const r = rayWorld(b.x, eye, b.z, dx / L, dy / L, dz / L, L);
          if (r.t >= L - 0.35 && !smokeBlocks(this.smokes, b.x, eye, b.z, e.x, ty, e.z)) { seen = true; break; }
        }
        if (seen) { best = e; bd = d; }
      }
      if (best) {
        const D = DIFF[this.cfg.diff] || DIFF[1];
        if (best.id !== ai.tgt || !ai.vis) {
          if (best.id !== ai.tgt || this.now - (ai.lostAt || 0) > 1.2) {
            ai.react = D.react * (0.75 + Math.random() * 0.6) * (Math.hypot(b.vx, b.vz) < 0.5 ? 0.7 : 1) + (bd > 40 ? 0.15 : 0);
            ai.ey = (Math.random() - 0.5) * 2 * D.err; ai.ep = (Math.random() - 0.5) * D.err;
            ai.head = Math.random() < D.head;
          }
          ai.tgt = best.id;
        }
        ai.vis = true; ai.last = { x: best.x, z: best.z, t: this.now };
      } else { if (ai.vis) ai.lostAt = this.now; ai.vis = false; }
    }
    botGoal(b) {
      const ai = b.ai, bomb = this.bomb;
      if (b.team === 'CT') {
        if (bomb.s === 3) return { x: bomb.x, z: bomb.z, defuse: true };
        if (ai.last && this.now - ai.last.t < 3 && Math.hypot(ai.last.x - b.x, ai.last.z - b.z) < 14) return { x: ai.last.x, z: ai.last.z };
        return { x: tc(ai.hold.p[0]), z: tc(ai.hold.p[1]), look: ai.hold.look };
      }
      // Rebelles
      if (bomb.s === 2) {
        let near = null, nd = 1e9; for (const p of this.P.values()) if (p.team === 'T' && p.alive) { const d = Math.hypot(p.x - bomb.x, p.z - bomb.z) + (p.bot ? 0 : 1e6); if (d < nd) { nd = d; near = p; } }
        if (near === b) return { x: bomb.x, z: bomb.z };
      }
      if (bomb.s === 3) {
        const a = (b.id * 2.4) % (Math.PI * 2);
        let gx = bomb.x + Math.cos(a) * 5, gz = bomb.z + Math.sin(a) * 5; if (collides(gx, gz, 0.5)) { gx = bomb.x; gz = bomb.z; }
        return { x: gx, z: gz, guard: true };
      }
      if (ai.last && this.now - ai.last.t < 4) return { x: ai.last.x, z: ai.last.z };
      if (b.inv && b.inv.bomb) {
        const z = zoneAt(b.x, b.z);
        if ((z === 3 || z === 4) && !ai.route) { const pp = POI[z === 3 ? 'aPlant' : 'bPlant']; return { x: tc(pp[0]), z: tc(pp[1]), plant: true }; }
      }
      if (ai.route && ai.ri < ai.route.length) {
        const pt = POI[ai.route[ai.ri]], gx = tc(pt[0]), gz = tc(pt[1]);
        if (Math.hypot(gx - b.x, gz - b.z) < 3.2) { ai.ri++; if (ai.ri >= ai.route.length) ai.route = null; }
        return { x: gx, z: gz };
      }
      const site = POI[(ai.site || 'A') === 'A' ? 'aPlant' : 'bPlant'];
      if (b.inv && b.inv.bomb) return { x: tc(site[0]), z: tc(site[1]), plant: true };
      const a = (b.id * 1.7) % (Math.PI * 2);
      let gx = tc(site[0]) + Math.cos(a) * 6, gz = tc(site[1]) + Math.sin(a) * 6; if (collides(gx, gz, 0.5)) { gx = tc(site[0]); gz = tc(site[1]); }
      return { x: gx, z: gz, guard: true };
    }
    botThink(b, dt) {
      const ai = b.ai, D = DIFF[this.cfg.diff] || DIFF[1];
      if (this.phase === 'freeze') { b.vx = b.vz = 0; return; }
      ai.scan -= dt; if (ai.scan <= 0) { ai.scan = 0.1 + Math.random() * 0.05; this.botScan(b); }
      const slotKey = b.inv && b.inv.p && (b.inv.p.mag > 0 || b.inv.p.res > 0) ? 'p' : (b.inv && b.inv.s && (b.inv.s.mag > 0 || b.inv.s.res > 0) ? 's' : 'k');
      if (b.cur !== slotKey && !b.use) b.cur = slotKey;
      const slot = slotKey === 'p' ? b.inv.p : slotKey === 's' ? b.inv.s : null;
      const wid = slot ? slot.w : 'knife', w = WP[wid];
      if (ai.reload > 0) { ai.reload -= dt; if (ai.reload <= 0) this.doReload(b, slotKey); }
      else if (slot && slot.mag === 0 && slot.res > 0) ai.reload = w.rl;
      else if (slot && !ai.vis && slot.mag < w.mag * 0.35 && slot.res > 0) ai.reload = w.rl;
      ai.fireCd -= dt; ai.pause -= dt;
      let wx = 0, wz = 0, walk = false, crouch = false;
      const tgt = ai.tgt ? this.P.get(ai.tgt) : null;
      const fighting = tgt && tgt.alive && ai.vis;
      const goal = this.botGoal(b);
      // déplacement vers l'objectif
      const navTo = (gx, gz) => {
        const tx = Math.floor(gx / TILE), tz = Math.floor(gz / TILE);
        ai.repath -= dt;
        if (tx !== ai.gx || tz !== ai.gz || ai.repath <= 0 || !ai.path) {
          ai.gx = tx; ai.gz = tz; ai.repath = 2.5;
          const p = astar(Math.floor(b.x / TILE), Math.floor(b.z / TILE), tx, tz); ai.path = p || []; ai.pi = 0;
          if (ai.path.length) ai.path[ai.path.length - 1] = [gx, gz];
        }
        if (!ai.path.length) return [0, 0];
        let tgtI = ai.pi;
        for (let i = Math.min(ai.path.length - 1, ai.pi + 5); i > ai.pi; i--) if (walkLine(b.x, b.z, ai.path[i][0], ai.path[i][1])) { tgtI = i; break; }
        ai.pi = tgtI;
        const [px, pz] = ai.path[ai.pi];
        const dx = px - b.x, dz = pz - b.z, d = Math.hypot(dx, dz);
        if (d < 0.5) { if (ai.pi < ai.path.length - 1) ai.pi++; else return [0, 0]; }
        return [dx / (d || 1), dz / (d || 1)];
      };
      const distGoal = Math.hypot(goal.x - b.x, goal.z - b.z);
      let wantUse = false;
      if (ai.wait > 0 && b.team === 'T' && this.phase === 'live') ai.wait -= dt;
      if (!fighting) {
        if (distGoal > 0.8 && !(ai.wait > 0 && b.team === 'T')) { [wx, wz] = navTo(goal.x, goal.z); }
        if (goal.defuse && distGoal < 1.5) { wx = wz = 0; wantUse = true; }
        if (goal.plant && distGoal < 1.2 && zoneAt(b.x, b.z) >= 3) { wx = wz = 0; wantUse = true; b.cur = 'b'; }
        // regard
        let ly;
        if (ai.alert && ai.alert.t > this.now) ly = yawTo(ai.alert.x - b.x, ai.alert.z - b.z);
        else if ((wx || wz)) ly = yawTo(wx, wz);
        else if (goal.look) { ai.lookT = (ai.lookT || 0) - dt; if (ai.lookT <= 0) { ai.lookT = 1.5 + Math.random() * 2; ai.lookJ = (Math.random() - 0.5) * 0.8; } ly = yawTo(tc(goal.look[0]) - b.x, tc(goal.look[1]) - b.z) + (ai.lookJ || 0); }
        else if (goal.guard || goal.defuse) { ai.lookT = (ai.lookT || 0) - dt; if (ai.lookT <= 0) { ai.lookT = 1.2 + Math.random() * 1.5; ai.lookA = Math.random() * Math.PI * 2; } ly = ai.lookA || b.yaw; }
        if (ly !== undefined) b.yaw += Math.max(-D.turn * 0.6 * dt, Math.min(D.turn * 0.6 * dt, angDiff(b.yaw, ly)));
        b.pitch += (0 - b.pitch) * Math.min(1, dt * 4);
      } else {
        // combat
        const eye = b.y + (b.cr ? EYE_CR : EYE);
        const ty = tgt.y + (ai.head ? (tgt.cr ? 1.17 : 1.65) : (tgt.cr ? 0.85 : 1.2));
        const dx = tgt.x - b.x, dz = tgt.z - b.z, dist = Math.hypot(dx, dz);
        const dy = yawTo(dx, dz) + ai.ey, dp = Math.atan2(ty - eye, dist) + ai.ep;
        const k = Math.exp(-dt * D.decay); ai.ey *= k; ai.ep *= k;
        const diff = angDiff(b.yaw, dy);
        b.yaw += Math.max(-D.turn * dt, Math.min(D.turn * dt, diff));
        b.pitch += (dp - b.pitch) * Math.min(1, dt * D.turn * 1.2);
        ai.react -= dt;
        const tol = Math.max(0.03, Math.atan(0.35 / Math.max(1, dist)));
        const canFire = ai.react <= 0 && ai.reload <= 0 && ai.fireCd <= 0 && ai.pause <= 0 && Math.abs(diff) < tol * 2.2 && b.flashed <= 0.3 && this.canShoot();
        if (canFire && (!slot || slot.mag > 0) && (!w.melee || dist < 2)) {
          const moving = Math.hypot(b.vx, b.vz);
          let sp = (w.scope ? w.ssp : w.sp) + w.msp * Math.min(1, moving / 5) + (b.onG ? 0 : 0.1) + b.spray * (w.rc || 0) * 0.6;
          if (b.cr) sp *= 0.75; sp *= D.spread;
          const base = dirOf(b.yaw, b.pitch); const dirs = [];
          for (let i = 0; i < (w.pel || 1); i++) dirs.push(spreadDir(base, sp));
          this.serverFire(b, wid, dirs);
          if (slot) slot.mag--;
          ai.fireCd = w.rate; b.spray = Math.min(10, b.spray + 1); b.lastFire = this.now;
          if (w.auto && dist > 14) { ai.burst++; if (ai.burst >= (dist > 30 ? 2 : 4)) { ai.burst = 0; ai.pause = 0.25 + Math.random() * 0.25; } }
          if (!w.auto) ai.fireCd = w.rate + Math.random() * 0.12 + (dist > 25 ? 0.15 : 0);
        }
        if (this.now - b.lastFire > 0.35) b.spray = 0;
        // mouvement en combat : arrêt pour tirer ou pas chassé
        ai.strT -= dt; if (ai.strT <= 0) { ai.strT = 0.4 + Math.random() * 0.8; ai.strafe = Math.random() < 0.5 ? -1 : 1; }
        const stopP = D.stop;
        if (w.melee) { [wx, wz] = navTo(tgt.x, tgt.z); }
        else if (Math.random() < stopP && ai.fireCd > 0 && ai.pause <= 0 && dist > 6) { wx = 0; wz = 0; if (w.cls === 'rifle' && dist > 25 && this.cfg.diff === 2) crouch = true; }
        else { const rx = Math.cos(b.yaw), rz = -Math.sin(b.yaw); wx = rx * ai.strafe; wz = rz * ai.strafe; if (collides(b.x + wx * 0.8, b.z + wz * 0.8)) { ai.strafe *= -1; wx = -wx; wz = -wz; } }
        if (slot && slot.mag === 0) { ai.reload = ai.reload > 0 ? ai.reload : w.rl; }
      }
      b.use = wantUse ? 1 : 0;
      if (b.use) { wx = 0; wz = 0; }
      b.cr = crouch ? 1 : 0;
      const sp = BASE_SPEED * (w.spd || 1) * (crouch ? 0.34 : walk ? 0.52 : 1) * (b.flashed > 0.5 ? 0.5 : 1);
      const ox = b.x, oz = b.z;
      stepMove(b, wx, wz, sp, false, dt);
      // anti-blocage
      if (wx || wz) {
        ai.stuckT += dt;
        if (ai.stuckT > 0.8) { if (Math.hypot(b.x - ai.sx, b.z - ai.sz) < 0.4) { ai.path = null; ai.repath = 0; b.x += (Math.random() - 0.5) * 0.3; if (collides(b.x, b.z)) b.x = ox; } ai.stuckT = 0; ai.sx = b.x; ai.sz = b.z; }
      }
      void oz;
    }
  }

  return { TILE, W, H, grid, hgt, zone, ix, tileAt, solidAt, zoneAt, collides, tc, R, WP, WIDS, GEAR, BASE_SPEED, EYE, EYE_CR, FREEZE, ROUND, BOMB_T, PLANT_T, DEFUSE_T, DEFUSE_KIT, BUY_T, stepMove, rayWorld, rayPlayer, calcDamage, yawTo, angDiff, dirOf, spreadDir, smokeBlocks, astar, Game, POI, SPAWNS, CRATES };
})();
