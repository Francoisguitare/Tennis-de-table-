/* Constructeur de décors. Sans dépendance : tourne à l'identique dans le navigateur et dans l'outil
   de pré-calcul de la lumière (tools/bake.mjs). L'ordre de création des sommets doit rester déterministe. */

// ts : taille en mètres d'une répétition ; alb : couleur moyenne (linéaire) ; r : décalage de rugosité ; m : métal
export const MATS = {
  parquet: { ts: 2.2, alb: [.075, .036, .016], n: .9 }, papier: { ts: 1.5, alb: [.055, .061, .036] }, papier2: { ts: 1.5, alb: [.085, .03, .022] },
  platre: { ts: 3, alb: [.21, .18, .13] }, enduit: { ts: 3.2, alb: [.19, .22, .2] }, damier: { ts: 2.4, alb: [.129, .115, .087] },
  faience: { ts: 1.1, alb: [.28, .27, .21] }, pierre: { ts: 2.2, alb: [.097, .088, .072] }, dalles: { ts: 2.6, alb: [.03, .027, .023] },
  sol: { ts: 3.4, alb: [.039, .026, .014] }, gravier: { ts: 2.2, alb: [.047, .04, .029] }, ecorce: { ts: 1.3, alb: [.038, .027, .018] },
  lin: { ts: 1.6, alb: [.3, .27, .2] }, velours: { ts: 1.4, alb: [.1, .012, .012] }, fer: { ts: 1.6, alb: [.066, .041, .034], m: .55 },
  laiton: { ts: .9, alb: [.31, .18, .05], m: .85 }, tapis: { ts: 1, alb: [.061, .024, .013] }, ardoise: { ts: 2.4, alb: [.022, .025, .032] },
  planches: { ts: 2, alb: [.06, .034, .017] }, bois: { ts: 1.5, alb: [.05, .022, .010] }, roche: { ts: 3.6, alb: [.052, .046, .039], n: 1.3 },
  moquette: { ts: 1.6, alb: [.056, .013, .012] }, uni: { ts: 1, alb: [.5, .5, .5] },
};
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const len = a => Math.hypot(a[0], a[1], a[2]), norm = a => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
export const rnd = s => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };

export class Builder {
  constructor(seed = 1) {
    this.r = rnd(seed); this.buckets = new Map(); this.rects = []; this.col = []; this.lights = []; this.areas = []; this.flames = []; this.shafts = []; this.panes = [];
    this.opens = []; this.ramps = []; this.decals = []; this.stack = []; this.M = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0]; this.sun = null; this.sky = null; this.tint = [1, 1, 1]; this.zones = []; this.bounds = [1e9, 1e9, -1e9, -1e9];
  }
  // ---- repères
  push(x = 0, y = 0, z = 0, ry = 0, s = 1, rx = 0, rz = 0) {
    this.stack.push(this.M); const cy = Math.cos(ry), sy = Math.sin(ry), cx = Math.cos(rx), sx = Math.sin(rx), cz = Math.cos(rz), sz = Math.sin(rz);
    const R = [cy * cz + sy * sx * sz, -cy * sz + sy * sx * cz, sy * cx, x, cx * sz, cx * cz, -sx, y, -sy * cz + cy * sx * sz, sy * sz + cy * sx * cz, cy * cx, z];
    for (const i of [0, 1, 2, 4, 5, 6, 8, 9, 10]) R[i] *= s;
    const A = this.M, O = new Array(12);
    for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) O[r * 4 + c] = A[r * 4] * R[c] + A[r * 4 + 1] * R[4 + c] + A[r * 4 + 2] * R[8 + c] + (c === 3 ? A[r * 4 + 3] : 0);
    this.M = O; return this;
  }
  pop() { this.M = this.stack.pop(); return this; }
  at(x, y, z, ry, fn, s = 1, rx = 0, rz = 0) { this.push(x, y, z, ry, s, rx, rz); fn(this); this.pop(); return this; }
  P(p) { const m = this.M; return [m[0] * p[0] + m[1] * p[1] + m[2] * p[2] + m[3], m[4] * p[0] + m[5] * p[1] + m[6] * p[2] + m[7], m[8] * p[0] + m[9] * p[1] + m[10] * p[2] + m[11]]; }
  D(p) { const m = this.M; return [m[0] * p[0] + m[1] * p[1] + m[2] * p[2], m[4] * p[0] + m[5] * p[1] + m[6] * p[2], m[8] * p[0] + m[9] * p[1] + m[10] * p[2]]; }
  T(c, fn) { const o = this.tint; this.tint = c; fn(this); this.tint = o; return this; }
  bk(mat, lm) { const k = mat + (lm ? '|L' : '|V'); let b = this.buckets.get(k); if (!b) this.buckets.set(k, b = { mat, lm, pos: [], nor: [], uv: [], uv1: [], tint: [], idx: [] }); return b; }
  // ---- grand rectangle éclairé par texture de lumière
  quad(mat, o, U, V, uvo, ts) {
    o = this.P(o); U = this.D(U); V = this.D(V); const w = len(U), h = len(V); if (w < .004 || h < .004) return;
    const n = norm(cross(U, V)), t = ts || MATS[mat].ts, b = this.bk(mat, 1), i0 = b.pos.length / 3;
    const hu = Math.abs(n[1]) > .7; const uvp = p => uvo ? p : hu ? [p[0] / t, -p[2] / t] : [(Math.abs(n[0]) > .7 ? -p[2] * Math.sign(n[0]) : p[0] * Math.sign(n[2] || 1)) / t, p[1] / t];
    const c = [o, [o[0] + U[0], o[1] + U[1], o[2] + U[2]], [o[0] + U[0] + V[0], o[1] + U[1] + V[1], o[2] + U[2] + V[2]], [o[0] + V[0], o[1] + V[1], o[2] + V[2]]];
    const uo = uvo && [[uvo[0], uvo[1]], [uvo[2], uvo[1]], [uvo[2], uvo[3]], [uvo[0], uvo[3]]];
    c.forEach((p, i) => { b.pos.push(...p); b.nor.push(...n); b.uv.push(...(uo ? uo[i] : uvp(p))); b.uv1.push(0, 0); b.tint.push(...this.tint); });
    b.idx.push(i0, i0 + 1, i0 + 2, i0, i0 + 2, i0 + 3); this.rects.push({ b, i0, o, U, V, n, w, h });
  }
  // ---- maillages éclairés par sommet
  mesh(mat, pos, nor, uv, idx) {
    const b = this.bk(mat, 0), i0 = b.pos.length / 3;
    for (let i = 0; i < pos.length; i++) { b.pos.push(...this.P(pos[i])); b.nor.push(...norm(this.D(nor[i]))); b.uv.push(...uv[i]); b.tint.push(...this.tint); }
    for (const i of idx) b.idx.push(i0 + i);
  }
  box(mat, x, y, z, w, h, d, o = {}) { // centré en x,z ; posé en y
    const bv = Math.min(o.bv ?? .012, w * .3, h * .3, d * .3), t = MATS[mat].ts, pos = [], nor = [], uv = [], idx = [], S = o.seg || .7, u0 = this.r(), v0 = this.r();
    const c = [x, y + h / 2, z], H = [w / 2, h / 2, d / 2], skip = o.skip || '';
    const F = [[0, 1, 2, 1, 'e'], [0, 1, 2, -1, 'w'], [1, 2, 0, 1, 't'], [1, 2, 0, -1, 'b'], [2, 0, 1, 1, 's'], [2, 0, 1, -1, 'n']];
    for (const [a, b_, c_, s, nm] of F) {
      if (skip.includes(nm)) continue; const long = H[b_] >= H[c_];
      const nb = Math.max(1, Math.min(40, Math.ceil(2 * H[b_] / S))), nc = Math.max(1, Math.min(40, Math.ceil(2 * H[c_] / S))), i0 = pos.length;
      const n = [0, 0, 0]; n[a] = s;
      for (let j = 0; j <= nc; j++) for (let i = 0; i <= nb; i++) {
        const p = [0, 0, 0]; p[a] = s * H[a]; p[b_] = (i / nb * 2 - 1) * (H[b_] - bv); p[c_] = (j / nc * 2 - 1) * (H[c_] - bv);
        const q = [(p[b_] + H[b_]) / t + u0, (p[c_] + H[c_]) / t + v0]; pos.push([p[0] + c[0], p[1] + c[1], p[2] + c[2]]); nor.push(n.slice()); uv.push(long ? q : [q[1], q[0]]);
      }
      for (let j = 0; j < nc; j++) for (let i = 0; i < nb; i++) { const k = i0 + j * (nb + 1) + i, r = nb + 1; s > 0 ? idx.push(k, k + 1, k + r + 1, k, k + r + 1, k + r) : idx.push(k, k + r + 1, k + 1, k, k + r, k + r + 1); }
    }
    if (bv > .003 && !skip) for (let a = 0; a < 3; a++) { // chanfreins le long de l'axe a
      const b_ = (a + 1) % 3, c_ = (a + 2) % 3, na = Math.max(1, Math.min(40, Math.ceil(2 * H[a] / S)));
      for (const sb of [-1, 1]) for (const sc of [-1, 1]) {
        const i0 = pos.length, nn = [0, 0, 0]; nn[b_] = sb * .7071; nn[c_] = sc * .7071;
        for (let i = 0; i <= na; i++) for (const e of [0, 1]) { const p = [0, 0, 0]; p[a] = (i / na * 2 - 1) * (H[a] - bv); p[b_] = sb * (H[b_] - (e ? bv : 0)); p[c_] = sc * (H[c_] - (e ? 0 : bv)); pos.push([p[0] + c[0], p[1] + c[1], p[2] + c[2]]); nor.push(nn.slice()); uv.push([(p[a] + H[a]) / t + u0, e * bv / t + v0]); }
        for (let i = 0; i < na; i++) { const k = i0 + i * 2; sb * sc > 0 ? idx.push(k, k + 2, k + 1, k + 1, k + 2, k + 3) : idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); }
      }
    }
    this.mesh(mat, pos, nor, uv, idx); if (o.c) this.solid(x, z, w, d, o.los ?? h + y > 1.7, 0); return this;
  }
  lathe(mat, prof, n = 16, o = {}) { // profil [[rayon, y]…] du bas vers le haut
    const pos = [], nor = [], uv = [], idx = [], t = MATS[mat].ts, m = prof.length, a0 = o.a0 || 0, a1 = o.a1 ?? Math.PI * 2; let L = 0; const mr = Math.max(...prof.map(p => p[0]));
    for (let j = 0; j < m; j++) {
      const p = prof[j], q = prof[Math.min(m - 1, j + 1)], r = prof[Math.max(0, j - 1)]; if (j) L += Math.hypot(p[0] - r[0], p[1] - r[1]);
      let ny = -(q[0] - r[0]), nr = q[1] - r[1]; const l = Math.hypot(ny, nr) || 1; ny /= l; nr /= l;
      for (let i = 0; i <= n; i++) { const a = a0 + (a1 - a0) * i / n, w = 1 + (o.fl ? o.fl * Math.cos(a * (o.fn || 8)) : 0); pos.push([Math.cos(a) * p[0] * w, p[1], -Math.sin(a) * p[0] * w]); nor.push([Math.cos(a) * nr, ny, -Math.sin(a) * nr]); uv.push([i / n * Math.max(1, Math.round(6.28 * mr / t)), L / t]); }
    }
    for (let j = 0; j < m - 1; j++) for (let i = 0; i < n; i++) { const k = j * (n + 1) + i, r = n + 1; idx.push(k, k + 1, k + r + 1, k, k + r + 1, k + r); if (o.dbl) idx.push(k, k + r + 1, k + 1, k, k + r, k + r + 1); }
    this.mesh(mat, pos, nor, uv, idx); return this;
  }
  cyl(mat, x, y, z, r0, r1, h, n = 14, o = {}) {
    const seg = Math.max(1, Math.ceil(h / (o.seg || .7))), p = []; if (!o.open) p.push([.0001, 0], [r0 * .96, 0]); p.push([r0, .0001 + (o.open ? 0 : Math.min(.008, h * .1))]);
    for (let i = 1; i < seg; i++) p.push([r0 + (r1 - r0) * i / seg, h * i / seg]); p.push([r1, h - (o.open ? 0 : Math.min(.008, h * .1))]); if (!o.open) p.push([r1 * .96, h], [.0001, h]);
    this.at(x, y, z, 0, () => this.lathe(mat, p, n, o)); if (o.c) this.solid(x, z, r0 * 2, r0 * 2, o.los ?? h + y > 1.7); return this;
  }
  bar(mat, a, b, r = .02, n = 6, r2) { // barre entre deux points
    const d = sub(b, a), L = len(d), u = norm(d), s = norm(Math.abs(u[1]) > .9 ? cross(u, [1, 0, 0]) : cross(u, [0, 1, 0])), v = cross(u, s), pos = [], nor = [], uv = [], idx = [], g = Math.max(1, Math.ceil(L / .7));
    for (let j = 0; j <= g; j++) for (let i = 0; i <= n; i++) { const t = i / n * 6.28318, c = Math.cos(t), q = Math.sin(t), R = r2 === undefined ? r : r + (r2 - r) * j / g, N = [s[0] * c + v[0] * q, s[1] * c + v[1] * q, s[2] * c + v[2] * q]; pos.push([a[0] + d[0] * j / g + N[0] * R, a[1] + d[1] * j / g + N[1] * R, a[2] + d[2] * j / g + N[2] * R]); nor.push(N); uv.push([j / g * L, i / n * .2]); }
    for (let j = 0; j < g; j++) for (let i = 0; i < n; i++) { const k = j * (n + 1) + i, w = n + 1; idx.push(k, k + w + 1, k + 1, k, k + w, k + w + 1); }
    this.mesh(mat, pos, nor, uv, idx); return this;
  }
  tube(mat, pts, r = .02, n = 6) { for (let i = 0; i < pts.length - 1; i++) this.bar(mat, pts[i], pts[i + 1], r, n); return this; }
  ball(mat, x, y, z, rx, ry = rx, rz = rx, n = 12, o = {}) {
    const m = Math.max(4, n >> 1), pos = [], nor = [], uv = [], idx = [], a1 = o.half ? Math.PI / 2 : Math.PI;
    for (let j = 0; j <= m; j++) for (let i = 0; i <= n; i++) { const p = j / m * a1, t = i / n * 6.28318, d = [Math.sin(p) * Math.cos(t), Math.cos(p), -Math.sin(p) * Math.sin(t)], k = 1 + (o.nz ? (Math.sin(d[0] * 5 + x * 3) * Math.cos(d[2] * 6 + z) + Math.sin(d[1] * 7 + x)) * o.nz : 0); pos.push([x + d[0] * rx * k, y + d[1] * ry * k, z + d[2] * rz * k]); nor.push([d[0] / rx, d[1] / ry, d[2] / rz]); uv.push([i / n * rx * 5, j / m * ry * 3]); }
    for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const k = j * (n + 1) + i, w = n + 1; idx.push(k, k + w + 1, k + 1, k, k + w, k + w + 1); }
    this.mesh(mat, pos, nor, uv, idx); return this;
  }
  // nappe déformée : f(u,v) → [x,y,z]
  sheet(mat, f, nu, nv, o = {}) {
    const pos = [], nor = [], uv = [], idx = [], e = .004, t = o.ts || MATS[mat].ts, su = o.su || 1, sv = o.sv || 1;
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const u = i / nu, v = j / nv, p = f(u, v), a = sub(f(u + e, v), f(u - e, v)), b = sub(f(u, v + e), f(u, v - e)); pos.push(p); nor.push(norm(cross(a, b))); uv.push([u * su / t, v * sv / t]); }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const k = j * (nu + 1) + i, w = nu + 1; idx.push(k, k + 1, k + w + 1, k, k + w + 1, k + w); if (o.dbl) idx.push(k, k + w + 1, k + 1, k, k + w, k + w + 1); }
    this.mesh(mat, pos, nor, uv, idx); return this;
  }
  // ---- collisions (rectangles au sol, dans le repère courant ; rotations ramenées à la boîte englobante)
  solid(x, z, w, d, los = false) {
    let a = 1e9, b = 1e9, c = -1e9, e = -1e9;
    for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const p = this.P([x + i * w / 2, 0, z + j * d / 2]); a = Math.min(a, p[0]); c = Math.max(c, p[0]); b = Math.min(b, p[2]); e = Math.max(e, p[2]); }
    this.col.push([a, b, c, e, los ? 1 : 0]); return this;
  }
  light(x, y, z, c, i, r = .08, max = 14) { const p = this.P([x, y, z]); this.lights.push({ p, c: c.map(v => v * i), r, max }); return this; }
  flame(x, y, z, c = [1, .55, .2], s = 1, k = 'f') { this.flames.push({ p: this.P([x, y, z]), c, s, k }); return this; }
  decal(img, x, y, z, ry, w, h, o = {}) { this.decals.push({ img, p: this.P([x, y, z]), ry: ry + Math.atan2(-this.M[8], this.M[0]), w, h, ...o }); return this; }

  // ---- architecture
  open(x, z, w, h, o = {}) { this.opens.push({ x, z, w, h, y: 0, k: 'arch', ...o }); return this; } // ouverture : porte, arche, fenêtre (k:'win')
  floor(mat, x0, z0, x1, z1, y = 0, o = {}) { for (const [a, b] of cut(x0, x1, 9)) for (const [c, d] of cut(z0, z1, 9)) this.quad(mat, [a, y, d], [b - a, 0, 0], [0, 0, c - d], null, o.ts); this.bnd(x0, z0, x1, z1); return this; }
  ceil(mat, x0, z0, x1, z1, y) { for (const [a, b] of cut(x0, x1, 9)) for (const [c, d] of cut(z0, z1, 9)) this.quad(mat, [a, y, c], [b - a, 0, 0], [0, 0, d - c]); return this; }
  bnd(a, b, c, d) { const B = this.bounds; B[0] = Math.min(B[0], a); B[1] = Math.min(B[1], b); B[2] = Math.max(B[2], c); B[3] = Math.max(B[3], d); }
  /* pièce rectangulaire : murs tournés vers l'intérieur, épaisseur t vers l'extérieur */
  room(x0, z0, x1, z1, o) {
    const h = o.h || 3.4, t = o.t ?? .14; this.zones.push({ r: [x0, z0, x1, z1], h, nm: o.nm });
    if (o.floor) this.floor(o.floor, x0, z0, x1, z1, 0); if (o.ceil) this.ceil(o.ceil, x0, z0, x1, z1, h);
    const no = o.no || '';
    if (!no.includes('n')) this.wall([x0, z0], [x1, z0], h, t, o); if (!no.includes('e')) this.wall([x1, z0], [x1, z1], h, t, o);
    if (!no.includes('s')) this.wall([x1, z1], [x0, z1], h, t, o); if (!no.includes('w')) this.wall([x0, z1], [x0, z0], h, t, o);
    if (o.beams) for (let z = z0 + o.beams / 2; z < z1; z += o.beams) this.box('bois', (x0 + x1) / 2, h - .24, z, x1 - x0, .24, .2);
    return this;
  }
  /* mur de a vers b ; face visible à gauche du sens… (intérieur = normale (-dz,dx)) */
  wall2(a, b, h, t, o = {}) { const L = Math.hypot(b[0] - a[0], b[1] - a[1]), x = -(b[1] - a[1]) / L * t / 2, z = (b[0] - a[0]) / L * t / 2; this.wall([a[0] + x, a[1] + z], [b[0] + x, b[1] + z], h, t / 2, o); this.wall([b[0] - x, b[1] - z], [a[0] - x, a[1] - z], h, t / 2, o); } // visible des deux côtés
  wall(a, b, h, t, o = {}) {
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / L, uz = (b[1] - a[1]) / L, nx = -uz, nz = ux; // normale intérieure
    const ops = this.opens.filter(q => { const dx = q.x - a[0], dz = q.z - a[1], s = dx * ux + dz * uz, d = dx * nx + dz * nz; return Math.abs(d) < .45 && s > -.01 && s < L + .01 && (q.dir === undefined || (q.dir === 'x') === (Math.abs(ux) > .5)); }).map(q => ({ ...q, s: (q.x - a[0]) * ux + (q.z - a[1]) * uz })).sort((p, q) => p.s - q.s);
    const pt = (s, y, d = 0) => [a[0] + ux * s + nx * d, y, a[1] + uz * s + nz * d];
    const wh = o.wains || 0, mat = o.wall || 'platre';
    // la face visible regarde vers (nx,nz) : U doit être tel que U×V = n, V = +y → U = -(u)
    const face = (s0, s1, y0, y1) => { if (s1 - s0 < .01 || y1 - y0 < .01) return; for (const [p, q] of cut(s0, s1, 10)) { const lo = Math.max(y0, 0), mid = Math.min(Math.max(y0, wh), y1); const f = (m, ya, yb) => { if (yb - ya > .01) this.quad(m, pt(p, ya), [ux * (q - p), 0, uz * (q - p)], [0, yb - ya, 0]); }; if (wh && y0 < wh) f(o.wm || 'bois', lo, mid); f(mat, mid, y1); } };
    const trim = (s0, s1, y, hh, dp, m = o.trim || 'bois') => { if (s1 - s0 < .02) return; const c = pt((s0 + s1) / 2, 0, dp / 2); this.at(c[0], y, c[2], Math.atan2(-uz, ux), () => this.box(m, 0, 0, 0, s1 - s0, hh, dp, { bv: Math.min(.012, dp * .4) })); };
    const deco = (s0, s1) => { if (o.bare) return; trim(s0, s1, 0, o.base ?? .16, .025); if (wh) { trim(s0, s1, wh - .02, .06, .045); if (!o.flat) { const n = Math.max(1, Math.round((s1 - s0) / .8)), w = (s1 - s0) / n; for (let i = 0; i < n && w > .35; i++) { const c = s0 + (i + .5) * w; trim(c - w * .38, c + w * .38, wh * .24, .03, .018); trim(c - w * .38, c + w * .38, wh * .82, .03, .018); for (const e of [-1, 1]) trim(c + e * w * .38 - .015, c + e * w * .38 + .015, wh * .24, wh * .61, .018); } } } };
    const solid = (s0, s1, los = 1) => { if (s1 - s0 < .02) return; const p = pt(s0, 0, 0), q = pt(s1, 0, -Math.max(t, .3)); this.col.push([Math.min(p[0], q[0]), Math.min(p[2], q[2]), Math.max(p[0], q[0]), Math.max(p[2], q[2]), los]); };
    let s = 0; const T2 = t;
    for (const q of [...ops, null]) {
      const s1 = q ? q.s - q.w / 2 : L; face(s, s1, 0, h); deco(s, s1); solid(s, s1); if (!q) break;
      const e0 = q.s - q.w / 2, e1 = q.s + q.w / 2, y0 = q.y, y1 = q.y + q.h, m = q.jm || o.jm || mat;
      if (y0 > 0) { face(e0, e1, 0, y0); if (!q.pass) { deco(e0, e1); } } face(e0, e1, y1, h);
      if (y0 > .3) solid(e0, e1, q.k === 'win' ? 0 : 1); // fenêtre : on voit au travers
      // tableaux (épaisseur)
      const qd = (p, U, V) => this.quad(m, p, V, U), T = [-nx * T2, 0, -nz * T2];
      qd(pt(e0, y0), [0, y1 - y0, 0], T); qd(pt(e1, y0, -T2), [0, y1 - y0, 0], T.map(v => -v)); qd(pt(e1, y1), T, [-ux * q.w, 0, -uz * q.w]); if (y0 > 0) qd(pt(e0, y0), T, [ux * q.w, 0, uz * q.w]);
      // encadrement
      if (q.k !== 'hole' && !q.nof) { const f = q.fm || 'bois', w = .11, dp = .045; trim(e0 - w, e0, Math.max(0, y0 - (y0 ? .06 : 0)), y1 - y0 + (y0 ? .06 : 0) + w, dp, f); trim(e1, e1 + w, Math.max(0, y0 - (y0 ? .06 : 0)), y1 - y0 + (y0 ? .06 : 0) + w, dp, f); trim(e0, e1, y1, w, dp, f); if (y0 > 0) trim(e0 - w - .03, e1 + w + .03, y0 - .07, .06, .1, f); }
      if (q.k === 'win') this.window(pt(q.s, y0, -T2 * .7), Math.atan2(nx, nz), q, [nx, nz]);
      if (q.k === 'bars') { const c = pt(q.s, y0, -T2 * .5); this.at(c[0], c[1], c[2], Math.atan2(-uz, ux), () => { const n = Math.round(q.w / .13); for (let i = 0; i <= n; i++) this.bar('fer', [-q.w / 2 + i * q.w / n, 0, 0], [-q.w / 2 + i * q.w / n, q.h, 0], .012); for (const y of [.25, .75]) this.box('fer', 0, q.h * y, 0, q.w, .035, .02); }); if (y0 <= .3) solid(e0, e1, 0); }
      s = e1;
    }
    if (!o.bare && o.crown !== 0) { trim(0, L, h - .1, .1, .07, o.cm || 'platre'); trim(0, L, h - .17, .05, .035, o.cm || 'platre'); }
  }
  window(p, ry, q, n) {
    const w = q.w, h = q.h, c = q.c || [.32, .44, .62], i = q.i ?? 1;
    this.at(p[0], p[1], p[2], ry, () => {
      const nx = q.nx || Math.max(2, Math.round(w / .5)), ny = q.ny || Math.max(2, Math.round(h / .55)), f = q.fm || 'bois';
      for (const e of [-1, 1]) { this.box(f, e * (w / 2 - .03), 0, 0, .06, h, .06); this.box(f, 0, e < 0 ? 0 : h - .06, 0, w, .06, .06); }
      for (let k = 1; k < nx; k++) this.box(f, -w / 2 + k * w / nx, 0, 0, k * 2 === nx ? .06 : .028, h, .035, { bv: .006 });
      for (let k = 1; k < ny; k++) this.box(f, 0, k * h / ny - .014, 0, w, .028, .035, { bv: .006 });
      this.panes.push({ p: this.P([0, h / 2, -.05]), ry: ry + 0, w, h, c, i, nx, ny });
      if (i > 0) this.areas.push({ p: this.P([0, h / 2, .02]), U: this.D([w, 0, 0]), V: this.D([0, h, 0]), n: norm(this.D([0, 0, 1])), c: c.map(v => v * i) });
      if (this.sun && i > 0) { const d = this.sun.d, N = norm(this.D([0, 0, 1])); if (d[0] * N[0] + d[1] * N[1] + d[2] * N[2] > .12) this.shafts.push({ p: this.P([0, h / 2, 0]), U: this.D([w / 2, 0, 0]), V: this.D([0, h / 2, 0]), L: Math.min(9, (p[1] + h) / -d[1]) }); }
      if (q.curt) this.curtains(w + .5, h + (q.ch || .5), q.curt);
    });
  }
  curtains(w, h, mat) { for (const e of [-1, 1]) this.sheet(mat, (u, v) => { const k = e < 0 ? u : u - 1, tie = 1 - .28 * Math.exp(-Math.pow((v - .42) * 5, 2)); return [e * w / 2 + k * w * .24 * tie, -.28 + v * h, .20 + Math.sin(u * 30) * .04 * (1 - v * .3)]; }, 26, 8, { dbl: 1, su: w * .5, sv: h }); this.bar('laiton', [-w / 2 - .1, h - .25, .22], [w / 2 + .1, h - .25, .22], .018); }

  // ---- préparation : rangement des rectangles dans l'image de lumière
  finish(size = 1024) {
    const R = this.rects; let d = 17;
    for (; d > 2; d *= .95) if (pack(R, d, size)) break; this.density = d;
    for (const r of R) { const { b, i0, lx, ly, lw, lh } = r, s = size, u0 = (lx + .5) / s, u1 = (lx + lw - .5) / s, v0 = (ly + .5) / s, v1 = (ly + lh - .5) / s; b.uv1.splice(i0 * 2, 8, u0, v0, u1, v0, u1, v1, u0, v1); }
    this.size = size; return this;
  }
}
function cut(a, b, m) { const n = Math.max(1, Math.ceil((b - a) / m - 1e-6)), o = []; for (let i = 0; i < n; i++) o.push([a + (b - a) * i / n, a + (b - a) * (i + 1) / n]); return o; }
function pack(R, d, S) {
  for (const r of R) { r.lw = Math.max(2, Math.ceil(r.w * d) + 1); r.lh = Math.max(2, Math.ceil(r.h * d) + 1); }
  const o = R.map((r, i) => i).sort((a, b) => R[b].lh - R[a].lh || R[b].lw - R[a].lw || a - b); let x = 1, y = 1, H = 0;
  for (const i of o) { const r = R[i]; if (r.lw + 2 > S) return false; if (x + r.lw + 2 > S) { x = 1; y += H + 2; H = 0; } if (y + r.lh + 1 > S) return false; r.lx = x; r.ly = y; x += r.lw + 2; H = Math.max(H, r.lh); }
  return true;
}
/* hauteur du sol (rampes et marches) */
export function groundY(ramps, x, z) { let y = 0; for (const r of ramps) if (x >= r[0] && z >= r[1] && x <= r[2] && z <= r[3]) { const t = r[4] === 'x' ? (x - r[0]) / (r[2] - r[0]) : r[4] === 'z' ? (z - r[1]) / (r[3] - r[1]) : 0; y = Math.max(y, r[5] + (r[6] - r[5]) * t); } return y; }
