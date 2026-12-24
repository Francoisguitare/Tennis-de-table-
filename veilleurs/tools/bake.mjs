/* Pré-calcul de la lumière (radiosité par lancer de rayons, 3 rebonds).
   usage : node tools/bake.mjs <aventure-acte …|all> [--q=1] — nécessite three et three-mesh-bvh (NODE_DEPS=dossier contenant node_modules) */
import { Worker, isMainThread, parentPort, workerData } from 'worker_threads';
import { createRequire } from 'module'; import { fileURLToPath, pathToFileURL } from 'url'; import fs from 'fs'; import path from 'path'; import os from 'os';
const here = path.dirname(fileURLToPath(import.meta.url)), root = path.join(here, '..');
const req = createRequire(path.join(process.env.NODE_DEPS || root, 'x.js'));
const { MATS } = await import('../js/build.js'); const { LEVELS, buildLevel } = await import('../js/levels.js');
const quality = +(process.argv.find(a => a.startsWith('--q=')) || '--q=1').slice(4);

function gather(id) { // points d'échantillonnage : texels puis sommets
  const B = buildLevel(id), S = B.size; const pts = [], tris = { pos: [], uv1: [], alb: [], vl: [] }; let nv = 0; const texel = [];
  const tri = { v: [], a: [], kind: [], ref: [] };
  for (const r of B.rects) for (let j = 0; j < r.lh; j++) for (let i = 0; i < r.lw; i++) {
    const e = .012, u = Math.min(1 - e / r.w, Math.max(e / r.w, i / (r.lw - 1))), v = Math.min(1 - e / r.h, Math.max(e / r.h, j / (r.lh - 1)));
    pts.push(r.o[0] + r.U[0] * u + r.V[0] * v, r.o[1] + r.U[1] * u + r.V[1] * v, r.o[2] + r.U[2] * u + r.V[2] * v, r.n[0], r.n[1], r.n[2]); texel.push((r.ly + j) * S + r.lx + i);
  }
  const nt = pts.length / 6;
  for (const b of B.buckets.values()) {
    const al = MATS[b.mat].alb, base = nt + nv, n = b.pos.length / 3;
    if (!b.lm) { for (let i = 0; i < n; i++) pts.push(b.pos[i * 3], b.pos[i * 3 + 1], b.pos[i * 3 + 2], b.nor[i * 3], b.nor[i * 3 + 1], b.nor[i * 3 + 2]); nv += n; }
    for (let k = 0; k < b.idx.length; k += 3) { const q = [b.idx[k], b.idx[k + 1], b.idx[k + 2]]; for (const i of q) tri.v.push(b.pos[i * 3], b.pos[i * 3 + 1], b.pos[i * 3 + 2]); const t = q[0] * 3; tri.a.push(al[0] * b.tint[t], al[1] * b.tint[t + 1], al[2] * b.tint[t + 2]); if (b.lm) tri.ref.push(...q.flatMap(i => [b.uv1[i * 2], b.uv1[i * 2 + 1]]), 1); else tri.ref.push(base + q[0], base + q[1], base + q[2], 0, 0, 0, 0); }
  }
  // l'indirect, lisse, n'est calculé que sur une grille grossière puis interpolé
  const co = [], ST = 3, plan = []; let i0 = 0; for (const r of B.rects) { const gx = [], gy = []; for (let i = 0; i < r.lw - 1; i += ST) gx.push(i); gx.push(r.lw - 1); for (let j = 0; j < r.lh - 1; j += ST) gy.push(j); gy.push(r.lh - 1); for (const j of gy) for (const i of gx) co.push(i0 + j * r.lw + i); plan.push([i0, r.lw, r.lh, gx, gy]); i0 += r.lw * r.lh; }
  const same = new Map(), twin = []; for (let i = nt; i < nt + nv; i++) { const p = i * 6, k = [0, 1, 2].map(c => Math.round(pts[p + c] * 14)).join() + '|' + [3, 4, 5].map(c => Math.round(pts[p + c] * 2)).join(); const q = same.get(k); if (q === undefined) { same.set(k, i); co.push(i); } else twin.push([i, q]); }
  // sondes de lumière ambiante (objets mobiles)
  const [x0, z0, x1, z1] = B.bounds, st = 1, gw = Math.ceil((x1 - x0) / st) + 1, gh = Math.ceil((z1 - z0) / st) + 1, probes = [];
  for (let j = 0; j < gh; j++) for (let i = 0; i < gw; i++) probes.push(x0 + i * st, 1.15, z0 + j * st);
  return { B, S, co, plan, twin, pts: new Float32Array(pts), nt, nv, texel, tri, probes: new Float32Array(probes), grid: [x0, z0, st, gw, gh] };
}

if (!isMainThread) {
  const THREE = req('three'), { MeshBVH } = req('three-mesh-bvh');
  const { id, sab, psab, seed, lmMap } = workerData; const G = gather(id), { B, S, pts, nt, tri, probes, co } = G; const N = pts.length / 6, np = probes.length / 3;
  const E = new Float32Array(sab), PE = new Float32Array(psab), inv = new Int32Array(lmMap);
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(tri.v), 3)); geo.setIndex([...Array(tri.v.length / 3).keys()]); const bvh = new MeshBVH(geo, { maxLeafTris: 4 }); const ix = geo.index.array;
  let s0 = seed * 7919 + 1; const R = () => { s0 = s0 + 0x6D2B79F5 | 0; let t = Math.imul(s0 ^ s0 >>> 15, 1 | s0); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const ray = new THREE.Ray(), o = ray.origin, d = ray.direction, DS = THREE.DoubleSide; const E1 = new THREE.Vector3(), E2 = new THREE.Vector3(), PV = new THREE.Vector3();
  const occ = (x, y, z, dx, dy, dz, L) => { o.set(x, y, z); d.set(dx, dy, dz); const h = bvh.raycastFirst(ray, DS); return h && h.distance < L; };
  const direct = (x, y, z, nx, ny, nz, out, ns) => {
    out[0] = out[1] = out[2] = 0; x += nx * .01; y += ny * .01; z += nz * .01;
    for (const l of B.lights) { let ax = l.p[0] - x, ay = l.p[1] - y, az = l.p[2] - z, q = ax * ax + ay * ay + az * az; if (q > l.max * l.max) continue; const c = (ax * nx + ay * ny + az * nz) / Math.sqrt(q); if (c < -.05) continue; const w0 = Math.max(l.c[0], l.c[1], l.c[2]) / q; if (w0 < .0015) continue; const n = ns < 2 ? 1 : w0 < .02 ? 4 : ns; let v = 0;
      for (let k = 0; k < n; k++) { const bx = ax + (R() - .5) * 2 * l.r, by = ay + (R() - .5) * 2 * l.r, bz = az + (R() - .5) * 2 * l.r, L = Math.hypot(bx, by, bz), cc = (bx * nx + by * ny + bz * nz) / L; if (cc > 0 && !occ(x, y, z, bx / L, by / L, bz / L, L - l.r * 1.8 - .03)) v += cc / Math.max(.05, L * L); } const m = Math.sqrt(q) / l.max, f = v / n * (1 - m * m * m * m); out[0] += l.c[0] * f; out[1] += l.c[1] * f; out[2] += l.c[2] * f; }
    for (const a of B.areas) { const ax = a.p[0] - x, ay = a.p[1] - y, az = a.p[2] - z, q = ax * ax + ay * ay + az * az; if (-(ax * a.n[0] + ay * a.n[1] + az * a.n[2]) < 0 || q > 400) continue; const A = Math.hypot(...a.U) * Math.hypot(...a.V), n = ns < 2 ? 1 : q > 60 ? 3 : 8; let v = 0;
      for (let k = 0; k < n; k++) { const u = R() - .5, w = R() - .5, bx = ax + a.U[0] * u + a.V[0] * w, by = ay + a.U[1] * u + a.V[1] * w, bz = az + a.U[2] * u + a.V[2] * w, L2 = bx * bx + by * by + bz * bz, L = Math.sqrt(L2), c = (bx * nx + by * ny + bz * nz) / L, c2 = -(bx * a.n[0] + by * a.n[1] + bz * a.n[2]) / L; if (c > 0 && c2 > 0 && !occ(x, y, z, bx / L, by / L, bz / L, L - .04)) v += c * c2 / Math.max(.15, L2); } const f = v / n * A; out[0] += a.c[0] * f; out[1] += a.c[1] * f; out[2] += a.c[2] * f; }
    if (B.sun) { const u = B.sun, c0 = -(u.d[0] * nx + u.d[1] * ny + u.d[2] * nz); if (c0 > 0) { const n = ns < 2 ? 1 : 6; let v = 0; for (let k = 0; k < n; k++) { const j = u.soft ?? .02, a = -u.d[0] + (R() - .5) * j, b = -u.d[1] + (R() - .5) * j, c = -u.d[2] + (R() - .5) * j, L = Math.hypot(a, b, c); if (!occ(x, y, z, a / L, b / L, c / L, 200)) v++; } const f = c0 * v / n; out[0] += u.c[0] * f; out[1] += u.c[1] * f; out[2] += u.c[2] * f; } }
  };
  const hitRad = (h, src, out) => { const f = h.face, t = Math.floor(h.faceIndex); const a3 = ix[t * 3], T = a3 / 3 | 0, r = T * 7, rf = tri.ref;
    const p = (k, v) => v.fromArray(tri.v, T * 9 + k * 3); const A = p(0, new THREE.Vector3()); E1.copy(p(1, PV)).sub(A); const e2 = p(2, new THREE.Vector3()).sub(A); const q = h.point.clone().sub(A), d00 = E1.dot(E1), d01 = E1.dot(e2), d11 = e2.dot(e2), d20 = q.dot(E1), d21 = q.dot(e2), dn = d00 * d11 - d01 * d01 || 1e-9, v = (d11 * d20 - d01 * d21) / dn, w = (d00 * d21 - d01 * d20) / dn, u = 1 - v - w; let e0, e1, e2_;
    if (rf[r + 6]) { const U = u * rf[r] + v * rf[r + 2] + w * rf[r + 4], V = u * rf[r + 1] + v * rf[r + 3] + w * rf[r + 5], i = inv[Math.min(S - 1, V * S | 0) * S + Math.min(S - 1, U * S | 0)] * 3; if (i < 0) return out[0] = out[1] = out[2] = 0; e0 = src[i]; e1 = src[i + 1]; e2_ = src[i + 2]; }
    else { const i = rf[r] * 3, j = rf[r + 1] * 3, k = rf[r + 2] * 3; e0 = src[i] * u + src[j] * v + src[k] * w; e1 = src[i + 1] * u + src[j + 1] * v + src[k + 1] * w; e2_ = src[i + 2] * u + src[j + 2] * v + src[k + 2] * w; }
    out[0] = tri.a[T * 3] * e0 / Math.PI; out[1] = tri.a[T * 3 + 1] * e1 / Math.PI; out[2] = tri.a[T * 3 + 2] * e2_ / Math.PI; };
  const tmp = [0, 0, 0], T1 = new THREE.Vector3(), T2 = new THREE.Vector3(), NN = new THREE.Vector3();
  const ind = (x, y, z, nx, ny, nz, src, n, out) => { NN.set(nx, ny, nz); T1.set(Math.abs(ny) > .9 ? 1 : 0, Math.abs(ny) > .9 ? 0 : 1, 0).cross(NN).normalize(); T2.crossVectors(NN, T1); out[0] = out[1] = out[2] = 0; const ph = R(); const ox = x + nx * .012, oy = y + ny * .012, oz = z + nz * .012, m = Math.sqrt(n) | 0;
    for (let a = 0; a < m; a++) for (let b = 0; b < m; b++) { const u = (a + R()) / m, p = ((b + R()) / m + ph) * 6.28318, r = Math.sqrt(u), c = Math.sqrt(1 - u), cx = Math.cos(p) * r, cy = Math.sin(p) * r; o.set(ox, oy, oz); d.set(T1.x * cx + T2.x * cy + nx * c, T1.y * cx + T2.y * cy + ny * c, T1.z * cx + T2.z * cy + nz * c); const dy = d.y; const h = bvh.raycastFirst(ray, DS); if (h) { hitRad(h, src, tmp); out[0] += tmp[0]; out[1] += tmp[1]; out[2] += tmp[2]; } else if (B.sky && dy > -.15) { const k = B.sky; out[0] += k[0]; out[1] += k[1]; out[2] += k[2]; } }
    const f = Math.PI / (m * m); out[0] *= f; out[1] *= f; out[2] *= f; };
  const out = [0, 0, 0];
  parentPort.on('message', m => {
    if (m.k === 'end') process.exit(0);
    const W = N * 3 * m.dst; const src = m.src !== undefined ? E.subarray(N * 3 * m.src, N * 3 * (m.src + 1)) : null;
    if (m.k === 'dir') for (let i = m.a; i < m.b; i++) { const p = i * 6; direct(pts[p], pts[p + 1], pts[p + 2], pts[p + 3], pts[p + 4], pts[p + 5], out, 10 * quality); E[W + i * 3] = out[0]; E[W + i * 3 + 1] = out[1]; E[W + i * 3 + 2] = out[2]; }
    if (m.k === 'ind') for (let q = m.a; q < m.b; q++) { const i = co[q], p = i * 6; ind(pts[p], pts[p + 1], pts[p + 2], pts[p + 3], pts[p + 4], pts[p + 5], src, m.n, out); E[W + i * 3] = out[0]; E[W + i * 3 + 1] = out[1]; E[W + i * 3 + 2] = out[2]; }
    if (m.k === 'probe') for (let i = m.a; i < m.b; i++) { const s = [0, 0, 0]; for (const n of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]) { direct(probes[i * 3], probes[i * 3 + 1], probes[i * 3 + 2], ...n, out, 4); for (const c of [0, 1, 2]) s[c] += out[c]; ind(probes[i * 3], probes[i * 3 + 1], probes[i * 3 + 2], ...n, src, 36, out); for (const c of [0, 1, 2]) s[c] += out[c]; } for (const c of [0, 1, 2]) PE[i * 3 + c] = s[c] / 6; }
    parentPort.postMessage(1);
  });
} else {
  const args = process.argv.slice(2).filter(a => !a.startsWith('--')); const ids = args[0] === 'all' || !args.length ? Object.keys(LEVELS) : args; const sharp = req('sharp');
  for (const id of ids) {
    const t0 = Date.now(), G = gather(id), N = G.pts.length / 6, np = G.probes.length / 3, S = G.S; const sab = new SharedArrayBuffer(N * 12 * 5), psab = new SharedArrayBuffer(np * 12), lmMap = new SharedArrayBuffer(S * S * 4), inv = new Int32Array(lmMap).fill(-1); G.texel.forEach((t, i) => inv[t] = i);
    const nw = Math.min(4, os.cpus().length), ws = Array.from({ length: nw }, (_, i) => new Worker(fileURLToPath(import.meta.url), { workerData: { id, sab, psab, seed: i + 1, lmMap }, argv: process.argv.slice(2) })); const E = new Float32Array(sab), PE = new Float32Array(psab);
    const run = (n, m) => new Promise((ok, ko) => { const st = Math.max(64, Math.ceil(n / 160)); let a = 0, left = 0; const next = w => { if (a >= n) { if (!left) ok(); return; } const b = Math.min(n, a + st); w.postMessage({ ...m, a, b }); a = b; left++; }; ws.forEach(w => { w.removeAllListeners('message'); w.removeAllListeners('error'); w.on('error', ko); w.on('message', () => { left--; next(w); }); next(w); }); });
    const lay = k => E.subarray(N * 3 * k, N * 3 * (k + 1));
    const smooth = k => { const a = lay(k), t = new Float32Array(G.nt * 3); for (let it = 0; it < 2; it++) { let i0 = 0; for (const r of G.B.rects) { for (let j = 0; j < r.lh; j++) for (let i = 0; i < r.lw; i++) for (let c = 0; c < 3; c++) { let s = 0, w = 0; for (let y = -1; y <= 1; y++) for (let x = -1; x <= 1; x++) { const X = i + x, Y = j + y; if (X < 0 || Y < 0 || X >= r.lw || Y >= r.lh) continue; const q = (x ? 1 : 2) * (y ? 1 : 2); s += q * a[(i0 + Y * r.lw + X) * 3 + c]; w += q; } t[(i0 + j * r.lw + i) * 3 + c] = s / w; } i0 += r.lw * r.lh; } a.set(t); } };
    const spread = k => { const a = lay(k); for (const [i0, lw, lh, gx, gy] of G.plan) { for (const j of gy) for (let g = 0; g < gx.length - 1; g++) { const A = gx[g], C = gx[g + 1]; for (let i = A + 1; i < C; i++) for (let c = 0; c < 3; c++) { const t = (i - A) / (C - A), o = i0 + j * lw; a[(o + i) * 3 + c] = a[(o + A) * 3 + c] * (1 - t) + a[(o + C) * 3 + c] * t; } } for (let g = 0; g < gy.length - 1; g++) { const A = gy[g], C = gy[g + 1]; for (let j = A + 1; j < C; j++) for (let i = 0; i < lw * 3; i++) { const t = (j - A) / (C - A); a[(i0 + j * lw) * 3 + i] = a[(i0 + A * lw) * 3 + i] * (1 - t) + a[(i0 + C * lw) * 3 + i] * t; } } } for (const [i, q] of G.twin) for (let c = 0; c < 3; c++) a[i * 3 + c] = a[q * 3 + c]; smooth(k); };
    const nc = G.co.length, t1 = Date.now(); await run(N, { k: 'dir', dst: 0 }); const t2 = Date.now(); await run(nc, { k: 'ind', src: 0, dst: 1, n: 100 * quality }); spread(1); // rebond 1
    const add = (d, a, b) => { const D = lay(d), A = lay(a), C = lay(b); for (let i = 0; i < N * 3; i++) D[i] = A[i] + C[i]; };
    add(2, 0, 1); await run(nc, { k: 'ind', src: 2, dst: 1, n: 100 * quality }); spread(1); add(2, 0, 1); await run(nc, { k: 'ind', src: 2, dst: 1, n: 196 * quality }); spread(1); add(2, 0, 1); await run(np, { k: 'probe', src: 2, dst: 0 }); ws.forEach(w => w.postMessage({ k: 'end' }));
    const F = lay(2), amb = G.B.amb || [0, 0, 0], srt = Float32Array.from(F).sort(), M = Math.max(.05, Math.min(srt[srt.length * .9985 | 0], 12)); const enc = v => Math.round(255 * Math.min(1, Math.sqrt(Math.max(0, v) / M)));
    const img = Buffer.alloc(S * S * 3), set = new Uint8Array(S * S); G.texel.forEach((t, i) => { for (let c = 0; c < 3; c++) img[t * 3 + c] = enc(F[i * 3 + c] + amb[c]); set[t] = 1; });
    for (let it = 0; it < 2; it++) { const s2 = set.slice(); for (let y = 1; y < S - 1; y++) for (let x = 1; x < S - 1; x++) { const t = y * S + x; if (set[t]) continue; for (const q of [t - 1, t + 1, t - S, t + S]) if (set[q]) { img.copy(img, t * 3, q * 3, q * 3 + 3); s2[t] = 1; break; } } set.set(s2); }
    await sharp(img, { raw: { width: S, height: S, channels: 3 } }).webp({ quality: 92, smartSubsample: true }).toFile(path.join(root, 'lm', id + '.webp'));
    const hdr = Buffer.alloc(32); hdr.writeFloatLE(M, 0); hdr.writeUInt32LE(G.nv, 4); G.grid.forEach((v, i) => i < 3 ? hdr.writeFloatLE(v, 8 + i * 4) : hdr.writeUInt32LE(v, 8 + i * 4)); const vb = Buffer.alloc(G.nv * 3 + np * 3); for (let i = 0; i < G.nv * 3; i++) vb[i] = enc(F[G.nt * 3 + i] + amb[i % 3]); for (let i = 0; i < np * 3; i++) vb[G.nv * 3 + i] = enc(PE[i] + amb[i % 3]);
    fs.writeFileSync(path.join(root, 'lm', id + '.json'), JSON.stringify(Buffer.concat([hdr, vb]).toString('base64'))); console.log(id, 'direct', t2 - t1, 'ms, grossiers', nc, 'texels', G.nt, 'sommets', G.nv, 'tri', G.tri.v.length / 9, 'densité', G.B.density.toFixed(1), 'M', M.toFixed(2), ((Date.now() - t0) / 1000).toFixed(0) + 's');
  }
}
