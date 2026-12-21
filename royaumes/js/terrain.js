/* Royaumes — sol en images : herbe, herbe sèche, sous-bois, terre et sable se recouvrent avec des bords
   irréguliers, l'eau animée passe dessous et laisse voir le sable près du rivage.
   Tout est composé une seule fois par tuile écran (256 px) puis recopié tel quel à chaque image. */
(function (R) {
  'use strict';
  const G = R.terrain = {};
  const CS = 256, BG = '#0b0d10';
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
  const smooth = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
  // couches présentes (bits, par tuile de la carte)
  const DRY = 1, FOR = 2, DIRT = 4, SAND = 8, WAT = 16;
  G.WAT = WAT;

  // Prépare les masques de la carte. h : fonctions partagées par render.js (lattice, vn, chamfer, mk)
  G.build = function (w, h) {
    const { lattice, vn, chamfer, mk } = h, N = w.N, T = w.T, art = R.art;
    const S = Math.max(6, Math.min(12, Math.round(960 / N))), M = N * S, M2 = Math.ceil(M / 2), I2 = N / M2;
    const INF = 1e4, dw = new Float32Array(N * N), dl = new Float32Array(N * N);
    for (let i = 0; i < N * N; i++) { dw[i] = T[i] === 1 ? INF : 0; dl[i] = T[i] === 1 ? 0 : INF; }
    chamfer(dw, N); chamfer(dl, N);
    const sd = new Float32Array(N * N);
    let water = false;
    for (let i = 0; i < N * N; i++) { if (T[i] === 1) water = true; sd[i] = T[i] === 1 ? Math.min(dw[i], 20) - 0.5 : -(Math.min(dl[i], 20) - 0.5); }
    // densité de forêt
    const F0 = new Float32Array(N * N), F = new Float32Array(N * N);
    for (const e of w.ents.values()) if (e.k === 'r' && e.t === 'tree') { const x = e.x | 0, y = e.y | 0; if (x >= 0 && y >= 0 && x < N && y < N) F0[y * N + x] = 1; }
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      let s = 0, n = 0;
      for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) { const xx = x + dx, yy = y + dy, q = 1 / (1 + dx * dx + dy * dy); n += q; if (xx >= 0 && yy >= 0 && xx < N && yy < N) s += F0[yy * N + xx] * q; }
      F[y * N + x] = Math.min(1, s / n * 1.7);
    }
    // bruits continus (4 échantillons par tuile)
    const rnd = R.rng(9137);
    const L1 = lattice(N, 0.07, rnd), Lb = lattice(N, 0.25, rnd), Lc = lattice(N, 0.9, rnd), Lw = lattice(N, 0.55, rnd), Lv = lattice(N, 0.55, rnd), Lr = lattice(N, 0.14, rnd), Lh = lattice(N, 0.11, rnd);
    const R4 = 4, FN = N * R4 + 3, sz = FN * FN;
    const fN = new Float32Array(sz), fH = new Float32Array(sz), fX = new Float32Array(sz), fY = new Float32Array(sz), fR = new Float32Array(sz), fW = new Float32Array(sz);
    for (let j = 0; j < FN; j++) for (let i = 0; i < FN; i++) {
      const x = i / R4, y = j / R4, k = j * FN + i, n1 = vn(L1, x, y);
      fN[k] = n1 * 0.42 + vn(Lb, x, y) * 0.36 + vn(Lc, x, y) * 0.22; fH[k] = n1;
      fX[k] = (vn(Lw, x, y) - 0.5) * 0.85; fY[k] = (vn(Lv, x, y) - 0.5) * 0.85;
      fR[k] = vn(Lr, x - 0.6, y - 0.6) - vn(Lr, x, y); fW[k] = vn(Lh, x, y);
    }
    let k = 0, w00 = 0, w10 = 0, w01 = 0, w11 = 0;
    const at = (wx, wy) => { const a = wx * R4, b = wy * R4, xi = a | 0, yi = b | 0, fx = a - xi, fy = b - yi; k = yi * FN + xi; w00 = (1 - fx) * (1 - fy); w10 = fx * (1 - fy); w01 = (1 - fx) * fy; w11 = fx * fy; };
    const get = f => f[k] * w00 + f[k + 1] * w10 + f[k + FN] * w01 + f[k + FN + 1] * w11;
    const grid = (g, x, y) => {      // échantillon bilinéaire d'une grille par tuile (centres)
      x = clamp(x - 0.5, 0, N - 1.001); y = clamp(y - 0.5, 0, N - 1.001);
      const ix = x | 0, iy = y | 0, tx = x - ix, ty = y - iy, i = iy * N + ix;
      return (g[i] * (1 - tx) + g[i + 1] * tx) * (1 - ty) + (g[i + N] * (1 - tx) + g[i + N + 1] * tx) * ty;
    };
    const has = new Uint8Array(N * N);
    const layer = m => { const c = mk(m, m), x = c.getContext('2d'), im = x.createImageData(m, m); return { c, x, im, d: im.data, m }; };
    const done = l => { l.x.putImageData(l.im, 0, 0); l.im = l.d = null; return l; };

    // 1) grandes nappes : herbe sèche, sous-bois, lumière (demi-définition)
    const dry = layer(M2), fo = layer(M2), mul = layer(M2);
    for (let v = 0, p = 0; v < M2; v++) for (let u = 0; u < M2; u++, p += 4) {
      const wx = (u + 0.5) * I2, wy = (v + 0.5) * I2, i = Math.min(N - 1, wy | 0) * N + Math.min(N - 1, wx | 0);
      at(wx, wy);
      const nn = get(fN), nh = get(fH), rl = get(fR), hu = get(fW), f = grid(F, wx + get(fX), wy + get(fY));
      const s = water ? grid(sd, wx, wy) : -9;
      const aF = smooth((f - 0.16) * 1.9 + (nn - 0.5) * 0.7);
      const aD = smooth((nh - 0.56) * 3.2 + (nn - 0.5) * 1.6) * 0.75 * (1 - aF);
      dry.d[p + 3] = aD * 255; fo.d[p + 3] = aF * 235;
      if (aD > 0.02) has[i] |= DRY; if (aF > 0.02) has[i] |= FOR;
      // lumière douce : creux et bosses, teinte qui varie lentement ; sable mouillé près de l'eau
      let lum = 0.885 + (nn - 0.5) * 0.24 + clamp(rl * 0.55, -0.08, 0.08) - f * 0.07;
      const wet = s > -0.75 ? smooth((s + 0.75) / 0.6) * 0.30 : 0;
      lum *= 1 - wet;
      const wm = (hu - 0.5) * 0.16;
      mul.d[p] = clamp(lum * (1 + wm) * 255, 0, 255); mul.d[p + 1] = clamp(lum * (1 + wm * 0.15) * 255, 0, 255); mul.d[p + 2] = clamp(lum * (1 - wm) * 255, 0, 255); mul.d[p + 3] = 255;
    }
    // 2) terre, sable, eau (pleine définition, seulement là où il y en a)
    const plain = new Uint8Array(N * N);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      let ok = 1;
      for (let dy = -2; dy <= 2 && ok; dy++) for (let dx = -2; dx <= 2; dx++) { const xx = x + dx, yy = y + dy; if (xx >= 0 && yy >= 0 && xx < N && yy < N && T[yy * N + xx] !== 0) { ok = 0; break; } }
      plain[y * N + x] = ok;
    }
    let anySand = false, anyDirt = false;
    for (let i = 0; i < N * N; i++) { if (T[i] === 1 || T[i] === 2) anySand = true; else if (T[i] === 3) anyDirt = true; }
    const sand = anySand ? layer(M) : null, dirt = anyDirt ? layer(M) : null, wat = water ? layer(M) : null, foam = water ? layer(M) : null, deep = water ? layer(M2) : null;
    const inv = N / M;
    if (anySand || anyDirt) for (let v = 0; v < M; v++) for (let u = 0; u < M; u++) {
      const wx = (u + 0.5) * inv, wy = (v + 0.5) * inv, ti = Math.min(N - 1, wy | 0) * N + Math.min(N - 1, wx | 0);
      if (plain[ti]) continue;
      const p = (v * M + u) * 4 + 3;
      at(wx, wy);
      const nn = get(fN), nh = get(fH), qx = wx + get(fX), qy = wy + get(fY);
      const gx = clamp(qx - 0.5, 0, N - 1.001), gy = clamp(qy - 0.5, 0, N - 1.001), ix = gx | 0, iy = gy | 0, tx = gx - ix, ty = gy - iy, i = iy * N + ix;
      const t0 = T[i], t1 = T[i + 1], t2 = T[i + N], t3 = T[i + N + 1];
      const hx = smooth((tx - 0.12) / 0.76), hy = smooth((ty - 0.12) / 0.76), b0 = (1 - hx) * (1 - hy), b1 = hx * (1 - hy), b2 = (1 - hx) * hy, b3 = hx * hy;
      let aS = (t0 === 1 || t0 === 2 ? b0 : 0) + (t1 === 1 || t1 === 2 ? b1 : 0) + (t2 === 1 || t2 === 2 ? b2 : 0) + (t3 === 1 || t3 === 2 ? b3 : 0);
      const aD = (t0 === 3 ? b0 : 0) + (t1 === 3 ? b1 : 0) + (t2 === 3 ? b2 : 0) + (t3 === 3 ? b3 : 0);
      if (water) {
        const s = grid(sd, qx, qy) + (nn - 0.5) * 0.35;
        if (s > -0.6) aS = Math.max(aS, smooth((s + 0.6) / 0.35));      // toujours une petite plage
        if (s > -0.05) {
          const a = s < 0.07 ? smooth((s + 0.05) / 0.12) * 0.48 : 0.48 + 0.52 * Math.min(1, Math.pow((s - 0.07) / 1.5, 0.75));
          wat.d[p] = a * 255; has[ti] |= WAT;
        }
        // écume : liseré au bord, et une seconde vague plus légère un peu au large
        const fm = Math.max(0, 1 - Math.abs(s - 0.06) / 0.13) * (0.45 + 0.5 * nh) + Math.max(0, 1 - Math.abs(s - 0.50 - (nn - 0.5) * 0.5) / 0.07) * 0.30 * clamp((nh - 0.3) * 3, 0, 1);
        if (fm > 0) foam.d[p] = Math.min(1, fm) * 255;
      }
      if (aS > 0.01) { sand.d[p] = Math.min(1, aS) * 255; has[ti] |= SAND; }
      if (aD > 0.01 && dirt) { dirt.d[p] = Math.min(1, aD) * 255; has[ti] |= DIRT; }
    }
    // 3) profondeur : bleu sombre au large
    if (water) for (let v = 0, p = 0; v < M2; v++) for (let u = 0; u < M2; u++, p += 4) {
      const wx = (u + 0.5) * I2, wy = (v + 0.5) * I2; at(wx, wy);
      const s = grid(sd, wx + get(fX), wy + get(fY));
      if (s < 0.4) continue;
      deep.d[p] = 10; deep.d[p + 1] = 40; deep.d[p + 2] = 74; deep.d[p + 3] = smooth((s - 0.4) / 3.6) * (0.44 + (get(fN) - 0.5) * 0.22) * 255;
    }
    const L = { S, has, dw, F, N, dry: done(dry).c, forest: done(fo).c, mul: done(mul).c, sand: sand && done(sand).c, dirt: dirt && done(dirt).c, water: wat && done(wat).c, foam: foam && done(foam).c, deep: deep && done(deep).c };

    // 4) version basse définition, une seule image : zooms en cours et tuiles pas encore prêtes
    const c = mk(M2, M2), x = c.getContext('2d', { alpha: false }), t = mk(M2, M2), y = t.getContext('2d');
    const rgb = m => 'rgb(' + m[0] + ',' + m[1] + ',' + m[2] + ')', put = (img, col, n) => {
      if (!img) return;
      y.globalCompositeOperation = 'source-over'; y.clearRect(0, 0, M2, M2);
      for (let i = 0; i < n; i++) y.drawImage(img, 0, 0, M2, M2);
      y.globalCompositeOperation = 'source-in'; y.fillStyle = col; y.fillRect(0, 0, M2, M2);
      x.drawImage(t, 0, 0);
    };
    x.fillStyle = rgb(art.mean.grass); x.fillRect(0, 0, M2, M2);
    put(L.dry, rgb(art.mean.dry), 2); put(L.forest, rgb(art.mean.forest), 2); put(L.dirt, rgb(art.mean.dirt), 2); put(L.sand, rgb(art.mean.sand), 2);
    x.globalCompositeOperation = 'multiply'; x.drawImage(L.mul, 0, 0); x.globalCompositeOperation = 'source-over';
    put(L.water, rgb(art.mean.water), 1); if (L.deep) x.drawImage(L.deep, 0, 0); put(L.foam, 'rgba(236,244,244,0.5)', 1);
    L.terr = c; L.terrS = M2 / N;
    return L;
  };

  // ---------- Composition d'une tuile écran ----------
  let s1 = null;
  const pad = () => {
    if (!s1) { s1 = document.createElement('canvas'); s1.width = s1.height = CS; s1._x = s1.getContext('2d'); s1._x.imageSmoothingEnabled = true; }
    const x = s1._x; x.setTransform(1, 0, 0, 1, 0, 0); x.globalAlpha = 1; x.globalCompositeOperation = 'source-over'; x.clearRect(0, 0, CS, CS);
    return x;
  };
  // repère carte -> tuile écran pour une image de m px de côté couvrant N tuiles
  const iso = (x, zs, N, m, cx, cy) => { const k = zs * N / m; x.setTransform(k * 32, k * 16, -k * 32, k * 16, -cx * CS, -cy * CS); };
  const fill = (x, pat, cx, cy) => { x.setTransform(1, 0, 0, 1, -cx * CS, -cy * CS); x.fillStyle = pat; x.fillRect(cx * CS, cy * CS, CS, CS); x.setTransform(1, 0, 0, 1, 0, 0); };
  function cover(x, img, pat, zs, N, cx, cy, amp) {
    const y = pad();
    iso(y, zs, N, img.width, cx, cy); y.drawImage(img, 0, 0); y.setTransform(1, 0, 0, 1, 0, 0);
    // le bruit grignote le masque, puis on renforce : bord net et irrégulier
    y.globalCompositeOperation = 'destination-out'; fill(y, R.art.tile('noise', zs), cx, cy);
    y.globalCompositeOperation = 'lighter';
    for (let i = 0; i < amp; i++) y.drawImage(s1, 0, 0);
    y.globalCompositeOperation = 'source-in';
    if (typeof pat === 'string') { y.fillStyle = pat; y.fillRect(0, 0, CS, CS); } else fill(y, pat, cx, cy);
    x.drawImage(s1, 0, 0);
  }
  // b : bornes en tuiles de la zone couverte ; renvoie { c, w } (w : l'eau animée se voit au travers)
  G.chunk = function (r, zs, cx, cy, b) {
    const L = r.gl, N = L.N, art = R.art, x0 = Math.max(0, b[0]), y0 = Math.max(0, b[1]), x1 = Math.min(N - 1, b[2]), y1 = Math.min(N - 1, b[3]);
    let m = 0;
    for (let ty = y0; ty <= y1; ty++) for (let tx = x0, i = ty * N + x0; tx <= x1; tx++, i++) m |= L.has[i];
    const wet = !!(m & WAT), c = document.createElement('canvas'); c.width = c.height = CS;
    const x = c.getContext('2d', { alpha: wet });
    x.imageSmoothingEnabled = true;
    fill(x, art.tile('grass', zs), cx, cy);
    if (m & DRY) cover(x, L.dry, art.tile('dry', zs), zs, N, cx, cy, 2);
    if (m & FOR) cover(x, L.forest, art.tile('forest', zs), zs, N, cx, cy, 2);
    if (m & DIRT) cover(x, L.dirt, art.tile('dirt', zs), zs, N, cx, cy, 2);
    if (m & SAND) cover(x, L.sand, art.tile('sand', zs), zs, N, cx, cy, 2);
    x.globalCompositeOperation = 'multiply'; iso(x, zs, N, L.mul.width, cx, cy); x.drawImage(L.mul, 0, 0); x.setTransform(1, 0, 0, 1, 0, 0); x.globalCompositeOperation = 'source-over';
    if (wet) {
      x.globalCompositeOperation = 'destination-out'; iso(x, zs, N, L.water.width, cx, cy); x.drawImage(L.water, 0, 0);
      x.globalCompositeOperation = 'source-over'; iso(x, zs, N, L.deep.width, cx, cy); x.drawImage(L.deep, 0, 0); x.setTransform(1, 0, 0, 1, 0, 0);
      cover(x, L.foam, 'rgba(238,246,246,0.62)', zs, N, cx, cy, 1);
    }
    if (zs >= 0.8 && !r.eco) decals(x, r, zs, cx, cy, b);
    treeShade(x, r, zs, cx, cy, b);
    // au-delà de la carte : le noir du fond
    const k32 = 32 * zs, k16 = 16 * zs, ox = -cx * CS, oy = -cy * CS;
    if (b[0] < 0 || b[1] < 0 || b[2] >= N || b[3] >= N) {
      x.fillStyle = BG; x.beginPath(); x.rect(-1, -1, CS + 2, CS + 2);
      x.moveTo(ox, oy); x.lineTo(N * k32 + ox, N * k16 + oy); x.lineTo(ox, 2 * N * k16 + oy); x.lineTo(-N * k32 + ox, N * k16 + oy); x.closePath();
      x.fill('evenodd');
    }
    return { c, w: wet };
  };

  // ombres des arbres : réunies en une seule nappe (elles ne s'additionnent pas), incrustées dans le sol
  const SZ = [0.86, 1, 1.14];
  G.SZ = SZ;
  function treeShade(x, r, zs, cx, cy, b) {
    const N = r.w.N, tg = r.treeG, img = R.art.sheet('nature');
    if (!tg || !img) return;
    let y = null;
    const x0 = Math.max(0, b[0] - 3), y0 = Math.max(0, b[1] - 2), x1 = Math.min(N - 1, b[2] + 1), y1 = Math.min(N - 1, b[3] + 3);
    for (let ty = y0; ty <= y1; ty++) for (let tx = x0; tx <= x1; tx++) {
      const e = tg[ty * N + tx]; if (!e) continue;
      const q = R.art.meta('tree' + e._tf + '.' + e._tv); if (!q || !q.d) continue;
      const f = zs * SZ[e._ts], d = q.d, X = ((e.x - e.y) * 32 + e._jX) * zs - cx * CS - d[4] * f, Y = ((e.x + e.y) * 16 + e._jY) * zs - cy * CS - d[5] * f, w = d[2] * f, h = d[3] * f;
      if (X > CS || Y > CS || X + w < 0 || Y + h < 0) continue;
      if (!y) y = pad();
      y.drawImage(img, d[0], d[1], d[2], d[3], X, Y, w, h);
    }
    if (y) { x.globalAlpha = 0.6; x.drawImage(s1, 0, 0); x.globalAlpha = 1; }
  }

  // petits décors au sol : touffes, fleurs, cailloux, fougères, roseaux…
  const h2 = (a, b) => { let h = (Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263)) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16; return (h >>> 0) / 4294967296; };
  const TUFT = ['d_tuft0', 'd_tuft1', 'd_tuft2'], FLOW = ['d_white', 'd_yellow', 'd_poppy', 'd_blue'], WOOD = ['d_fern0', 'd_fern1', 'd_leaves', 'd_mush0', 'd_mush1', 'd_leaves'], ROCK = ['d_stones0', 'd_stones1', 'd_stones2'], REED = ['d_reeds0', 'd_reeds1'];
  function decals(x, r, zs, cx, cy, b) {
    const L = r.gl, N = L.N, T = r.w.T, art = R.art, k32 = 32 * zs, k16 = 16 * zs, ox = -cx * CS, oy = -cy * CS;
    const tx0 = Math.max(0, b[0]), ty0 = Math.max(0, b[1]), tx1 = Math.min(N - 1, b[2]), ty1 = Math.min(N - 1, b[3]);
    for (let d = tx0 + ty0; d <= tx1 + ty1; d++) for (let tx = Math.max(tx0, d - ty1); tx <= Math.min(tx1, d - ty0); tx++) {
      const ty = d - tx, i = ty * N + tx, t = T[i];
      if (t === 1) continue;
      const fo = L.F[i], near = t !== 1 && ((tx > 0 && T[i - 1] === 1) || (tx < N - 1 && T[i + 1] === 1) || (ty > 0 && T[i - N] === 1) || (ty < N - 1 && T[i + N] === 1));
      const patch = h2(tx >> 2, (ty >> 2) + 91);           // les fleurs poussent par taches
      for (let j = 0; j < 3; j++) {
        const h = h2(tx * 3 + j, ty * 7 + 1), g = h2(tx + j * 31, ty * 5 + 3); let n = null;
        if (near && t !== 3) { if (h < 0.20) n = REED[g * 2 | 0]; else if (h > 0.90) n = ROCK[g * 3 | 0]; }
        else if (t === 0) {
          if (fo > 0.45) { if (h < 0.20) n = WOOD[g * 6 | 0]; }
          else if (h < 0.20) n = TUFT[g * 3 | 0];
          else if (h < 0.225) n = 'd_dry0';
          else if (h > 0.985) n = ROCK[g * 3 | 0];
          else if (patch > 0.80 && h > 0.72) n = FLOW[(patch * 97 | 0) % 4];
          else if (h > 0.972) n = 'd_clover';
        } else if (h < 0.08) n = ROCK[g * 3 | 0];
        else if (h > 0.97) n = 'd_dry0';
        if (!n) continue;
        const q = art.meta(n); if (!q) continue;
        const wx = tx + 0.1 + h2(tx + j * 13, ty + 7) * 0.8, wy = ty + 0.1 + h2(tx + 5, ty + j * 17) * 0.8, f = zs / q.s * (0.8 + g * 0.45);
        const X = (wx - wy) * k32 + ox - q.ax * f, Y = (wx + wy) * k16 + oy - q.ay * f;
        if (X > CS || Y > CS || X + q.w * f < 0 || Y + q.h * f < 0) continue;
        x.drawImage(art.sheet(q.sh), q.x, q.y, q.w, q.h, X, Y, q.w * f, q.h * f);
      }
    }
  }
})(typeof globalThis !== 'undefined' ? (globalThis.R = globalThis.R || {}) : (window.R = window.R || {}));
