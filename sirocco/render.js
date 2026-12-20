'use strict';
/* Rendu Three.js : carte « Kasbah », personnages, arme en main, effets. */
window.REN = (function () {
  const S = SIM, T = S.TILE;
  let renderer, scene, cam, vscene, vcam, sunDir;
  const TEAMC = { T: 0xe8a23a, CT: 0x4aa3ff };

  // ---------- Textures procédurales
  function rnd(seed) { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }
  function tex(w, h, draw, srgb = true) {
    const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
    const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t;
  }
  function speckle(g, w, h, n, cols, r, a, R) { for (let i = 0; i < n; i++) { g.globalAlpha = a * (0.4 + R() * 0.6); g.fillStyle = cols[Math.floor(R() * cols.length)]; g.fillRect(R() * w, R() * h, r * (0.5 + R()), r * (0.5 + R())); } g.globalAlpha = 1; }
  const TX = {};
  function makeTextures() {
    TX.sand = tex(256, 256, (g, w, h) => {
      const R = rnd(7); g.fillStyle = '#c69c62'; g.fillRect(0, 0, w, h);
      // blocs de grès
      const bh = 32;
      for (let y = 0; y < h; y += bh) {
        const off = (y / bh) % 2 ? 40 : 0;
        for (let x = -off; x < w; x += 80) {
          const l = 0.9 + R() * 0.18; g.fillStyle = `rgb(${198 * l | 0},${156 * l | 0},${98 * l | 0})`; g.fillRect(x + 2, y + 2, 76, bh - 4);
          g.fillStyle = 'rgba(255,240,210,0.12)'; g.fillRect(x + 2, y + 2, 76, 3);
          g.fillStyle = 'rgba(80,50,20,0.15)'; g.fillRect(x + 2, y + bh - 5, 76, 3);
        }
      }
      speckle(g, w, h, 2500, ['#8f6a3a', '#e2c38f', '#a57c46'], 2, 0.35, R);
      g.strokeStyle = 'rgba(90,60,30,0.35)'; g.lineWidth = 1;
      for (let i = 0; i < 6; i++) { g.beginPath(); let x = R() * w, y = R() * h; g.moveTo(x, y); for (let k = 0; k < 5; k++) { x += (R() - 0.5) * 22; y += R() * 14; g.lineTo(x, y); } g.stroke(); }
    });
    TX.plaster = tex(256, 256, (g, w, h) => {
      const R = rnd(11); g.fillStyle = '#d9b985'; g.fillRect(0, 0, w, h);
      for (let i = 0; i < 70; i++) { const r = 10 + R() * 40; g.globalAlpha = 0.06 + R() * 0.08; g.fillStyle = R() < 0.5 ? '#f3dcae' : '#b48d58'; g.beginPath(); g.arc(R() * w, R() * h, r, 0, 7); g.fill(); }
      g.globalAlpha = 1; speckle(g, w, h, 1800, ['#a47d49', '#f0d6a4'], 1.6, 0.3, R);
      // plâtre écaillé qui laisse voir la brique
      for (let i = 0; i < 4; i++) {
        const x = R() * w, y = R() * h, ww = 30 + R() * 40, hh = 16 + R() * 20;
        g.fillStyle = '#b07a4a'; g.fillRect(x, y, ww, hh);
        g.strokeStyle = 'rgba(70,40,20,0.5)'; for (let yy = y; yy < y + hh; yy += 7) { g.beginPath(); g.moveTo(x, yy); g.lineTo(x + ww, yy); g.stroke(); }
        g.strokeStyle = 'rgba(255,235,200,0.5)'; g.strokeRect(x, y, ww, hh);
      }
    });
    TX.floor = tex(512, 512, (g, w, h) => {
      const R = rnd(3); g.fillStyle = '#cfa56c'; g.fillRect(0, 0, w, h);
      for (let i = 0; i < 160; i++) { const r = 20 + R() * 70; g.globalAlpha = 0.05 + R() * 0.07; g.fillStyle = R() < 0.5 ? '#e4c38c' : '#a98050'; g.beginPath(); g.ellipse(R() * w, R() * h, r, r * 0.6, R() * 3, 0, 7); g.fill(); }
      g.globalAlpha = 1; speckle(g, w, h, 9000, ['#9a7444', '#e9cc99', '#b78d58', '#7d5d38'], 2, 0.4, R);
      for (let i = 0; i < 90; i++) { g.fillStyle = 'rgba(120,95,70,0.6)'; const x = R() * w, y = R() * h, r = 1.5 + R() * 3; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); g.fillStyle = 'rgba(255,240,210,0.35)'; g.beginPath(); g.arc(x - r * 0.3, y - r * 0.3, r * 0.5, 0, 7); g.fill(); }
    });
    TX.pave = tex(256, 256, (g, w, h) => {
      const R = rnd(5); g.fillStyle = '#8f7350'; g.fillRect(0, 0, w, h);
      for (let y = 0; y < h; y += 64) for (let x = 0; x < w; x += 64) {
        const l = 0.85 + R() * 0.25; g.fillStyle = `rgb(${190 * l | 0},${165 * l | 0},${128 * l | 0})`; g.fillRect(x + 3, y + 3, 58, 58);
        g.fillStyle = 'rgba(255,245,220,0.15)'; g.fillRect(x + 3, y + 3, 58, 4);
      }
      speckle(g, w, h, 2000, ['#6f5838', '#e6d2ac'], 2, 0.3, R);
    });
    TX.crate = tex(128, 128, (g, w, h) => {
      const R = rnd(9); g.fillStyle = '#8c5f33'; g.fillRect(0, 0, w, h);
      for (let y = 0; y < h; y += 16) { const l = 0.85 + R() * 0.3; g.fillStyle = `rgb(${150 * l | 0},${102 * l | 0},${56 * l | 0})`; g.fillRect(0, y + 1, w, 14); }
      speckle(g, w, h, 500, ['#5e3e1f', '#b0804c'], 2, 0.5, R);
      g.strokeStyle = '#4e331a'; g.lineWidth = 12; g.strokeRect(6, 6, w - 12, h - 12);
      g.lineWidth = 10; g.beginPath(); g.moveTo(10, 10); g.lineTo(w - 10, h - 10); g.stroke();
      g.fillStyle = '#2b2b2b'; for (const [x, y] of [[8, 8], [w - 8, 8], [8, h - 8], [w - 8, h - 8]]) { g.beginPath(); g.arc(x, y, 3, 0, 7); g.fill(); }
    });
    TX.cloth = tex(64, 64, (g, w, h) => { for (let x = 0; x < w; x += 16) { g.fillStyle = (x / 16) % 2 ? '#efe2c4' : '#b2382c'; g.fillRect(x, 0, 16, h); } });
    TX.radial = tex(64, 64, (g, w, h) => { const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.35, 'rgba(255,255,255,0.6)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); });
    TX.smoke = tex(128, 128, (g, w, h) => { const R = rnd(4); for (let i = 0; i < 30; i++) { const x = 30 + R() * 68, y = 30 + R() * 68, r = 14 + R() * 30; const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, 'rgba(255,255,255,0.35)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); } });
    TX.flare = tex(64, 64, (g) => { g.translate(32, 32); for (let i = 0; i < 6; i++) { g.rotate(Math.PI / 3); const gr = g.createLinearGradient(0, 0, 30, 0); gr.addColorStop(0, 'rgba(255,240,180,1)'); gr.addColorStop(1, 'rgba(255,160,40,0)'); g.fillStyle = gr; g.beginPath(); g.moveTo(0, -5); g.lineTo(30, 0); g.lineTo(0, 5); g.fill(); } const gr = g.createRadialGradient(0, 0, 0, 0, 0, 14); gr.addColorStop(0, '#fff'); gr.addColorStop(1, 'rgba(255,200,80,0)'); g.fillStyle = gr; g.fillRect(-32, -32, 64, 64); });
    TX.hole = tex(32, 32, (g) => { const gr = g.createRadialGradient(16, 16, 0, 16, 16, 16); gr.addColorStop(0, 'rgba(20,15,10,0.95)'); gr.addColorStop(0.4, 'rgba(40,30,20,0.7)'); gr.addColorStop(1, 'rgba(60,40,20,0)'); g.fillStyle = gr; g.fillRect(0, 0, 32, 32); });
  }
  function letterTex(txt, col, arrow) {
    return tex(256, 256, (g, w, h) => {
      g.clearRect(0, 0, w, h); g.font = 'bold 190px Impact, "Arial Black", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillStyle = col; g.globalAlpha = 0.85; g.fillText(txt, w / 2, h / 2 + 10);
      if (arrow) { g.font = 'bold 90px sans-serif'; g.fillText(arrow, w / 2, h - 30); }
    });
  }

  // ---------- Géométrie fusionnée
  function GB() { return { p: [], n: [], uv: [], c: [] }; }
  function quad(b, v, n, uv, col) {
    const idx = [0, 1, 2, 0, 2, 3];
    for (const i of idx) { b.p.push(...v[i]); b.n.push(...n); b.uv.push(...uv[i]); b.c.push(col[i], col[i], col[i]); }
  }
  function toMesh(b, mat) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(b.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(b.n, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(b.uv, 2));
    g.setAttribute('color', new THREE.Float32BufferAttribute(b.c, 3));
    g.computeBoundingSphere();
    return new THREE.Mesh(g, mat);
  }
  function hash(a, b) { let h = (a * 73856093) ^ (b * 19349663); h = (h ^ (h >>> 13)) * 1274126177; return (h ^ (h >>> 16)) >>> 0; }

  function buildMap() {
    const sand = GB(), plaster = GB(), crate = GB(), pave = GB();
    const U = 2.5;
    const isWall = (x, z) => x < 0 || z < 0 || x >= S.W || z >= S.H || S.grid[S.ix(x, z)] === 1;
    for (let z = 0; z < S.H; z++) for (let x = 0; x < S.W; x++) {
      const g = S.grid[S.ix(x, z)], h = S.hgt[S.ix(x, z)];
      const x0 = x * T, x1 = x0 + T, z0 = z * T, z1 = z0 + T;
      if (g === 0) {
        const zn = S.zone[S.ix(x, z)];
        if (zn === 3 || zn === 4) quad(pave, [[x0, 0.01, z1], [x1, 0.01, z1], [x1, 0.01, z0], [x0, 0.01, z0]], [0, 1, 0], [[x0 / 4, z1 / 4], [x1 / 4, z1 / 4], [x1 / 4, z0 / 4], [x0 / 4, z0 / 4]], [1, 1, 1, 1]);
        continue;
      }
      if (g === 1) {
        const b = (hash(x >> 2, z >> 2) % 3) === 0 ? plaster : sand;
        quad(b, [[x0, h, z1], [x1, h, z1], [x1, h, z0], [x0, h, z0]], [0, 1, 0], [[x0 / U, z1 / U], [x1 / U, z1 / U], [x1 / U, z0 / U], [x0 / U, z0 / U]], [0.92, 0.92, 0.92, 0.92]);
        const sides = [[0, 1, [0, 0, 1]], [0, -1, [0, 0, -1]], [1, 0, [1, 0, 0]], [-1, 0, [-1, 0, 0]]];
        for (const [dx, dz, n] of sides) {
          const nx = x + dx, nz = z + dz;
          if (nx < 0 || nz < 0 || nx >= S.W || nz >= S.H) continue;
          const nh = isWall(nx, nz) ? S.hgt[S.ix(nx, nz)] : 0;
          if (nh >= h) continue;
          const cb = nh > 0 ? 0.88 : 0.58;
          let v, uv;
          if (dz === 1) { v = [[x0, nh, z1], [x1, nh, z1], [x1, h, z1], [x0, h, z1]]; uv = [[x0 / U, nh / U], [x1 / U, nh / U], [x1 / U, h / U], [x0 / U, h / U]]; }
          if (dz === -1) { v = [[x1, nh, z0], [x0, nh, z0], [x0, h, z0], [x1, h, z0]]; uv = [[x1 / U, nh / U], [x0 / U, nh / U], [x0 / U, h / U], [x1 / U, h / U]]; }
          if (dx === 1) { v = [[x1, nh, z1], [x1, nh, z0], [x1, h, z0], [x1, h, z1]]; uv = [[z1 / U, nh / U], [z0 / U, nh / U], [z0 / U, h / U], [z1 / U, h / U]]; }
          if (dx === -1) { v = [[x0, nh, z0], [x0, nh, z1], [x0, h, z1], [x0, h, z0]]; uv = [[z0 / U, nh / U], [z1 / U, nh / U], [z1 / U, h / U], [z0 / U, h / U]]; }
          quad(b, v, n, uv, [cb, cb, 1, 1]);
        }
      } else {
        // caisse(s)
        const i = 0.08, a0 = x0 + i, a1 = x1 - i, c0 = z0 + i, c1 = z1 - i, n = g === 3 ? 2 : 1, hh = h / n;
        for (let k = 0; k < n; k++) {
          const y0 = k * hh, y1 = y0 + hh - (k === n - 1 ? 0 : 0.02), lo = k === 0 ? 0.6 : 0.85;
          const uvq = [[0, 0], [1, 0], [1, 1], [0, 1]];
          quad(crate, [[a0, y0, c1], [a1, y0, c1], [a1, y1, c1], [a0, y1, c1]], [0, 0, 1], uvq, [lo, lo, 1, 1]);
          quad(crate, [[a1, y0, c0], [a0, y0, c0], [a0, y1, c0], [a1, y1, c0]], [0, 0, -1], uvq, [lo, lo, 1, 1]);
          quad(crate, [[a1, y0, c1], [a1, y0, c0], [a1, y1, c0], [a1, y1, c1]], [1, 0, 0], uvq, [lo, lo, 1, 1]);
          quad(crate, [[a0, y0, c0], [a0, y0, c1], [a0, y1, c1], [a0, y1, c0]], [-1, 0, 0], uvq, [lo, lo, 1, 1]);
          if (k === n - 1) quad(crate, [[a0, y1, c1], [a1, y1, c1], [a1, y1, c0], [a0, y1, c0]], [0, 1, 0], uvq, [1, 1, 1, 1]);
        }
      }
    }
    const M = (t, extra) => new THREE.MeshLambertMaterial(Object.assign({ map: t, vertexColors: true }, extra || {}));
    const group = new THREE.Group();
    group.add(toMesh(sand, M(TX.sand)), toMesh(plaster, M(TX.plaster)), toMesh(crate, M(TX.crate)), toMesh(pave, M(TX.pave, { polygonOffset: true, polygonOffsetFactor: -1 })));
    // sol
    const fg = new THREE.PlaneGeometry(S.W * T + 400, S.H * T + 400); fg.rotateX(-Math.PI / 2);
    const ft = TX.floor.clone(); ft.needsUpdate = true; ft.repeat.set((S.W * T + 400) / 12, (S.H * T + 400) / 12);
    const floor = new THREE.Mesh(fg, new THREE.MeshLambertMaterial({ map: ft })); floor.position.set(S.W * T / 2, 0, S.H * T / 2); group.add(floor);
    scene.add(group);
    decorate();
  }

  function decorate() {
    // lettres des sites et flèches
    const sign = (txt, col, x, y, z, ry, size, arrow) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(size, size), new THREE.MeshLambertMaterial({ map: letterTex(txt, col, arrow), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }));
      m.position.set(x, y, z); m.rotation.y = ry; scene.add(m);
    };
    sign('A', '#7a1f14', S.tc(40), 3.2, 2 + 0.02, 0, 3.4);
    sign('B', '#7a1f14', S.tc(7), 3.2, 2 + 0.02, 0, 3.4);
    sign('A', '#3a2a18', 40 * T - 0.02, 2.6, S.tc(29), -Math.PI / 2, 1.8, '↑');
    sign('B', '#3a2a18', 7 * T + 0.02, 2.6, S.tc(28), Math.PI / 2, 1.8, '↑');
    sign('A', '#3a2a18', 26 * T - 0.02, 2.6, S.tc(17), -Math.PI / 2, 1.6, '↗');
    sign('B', '#3a2a18', 22 * T + 0.02, 2.6, S.tc(19), Math.PI / 2, 1.6, '↙');
    // linteaux (arches au-dessus des passages)
    const stone = new THREE.MeshLambertMaterial({ map: TX.sand });
    const lintel = (x0, z0, x1, z1, y) => { const g = new THREE.BoxGeometry(Math.abs(x1 - x0) || 0.6, 0.9, Math.abs(z1 - z0) || 0.6); const m = new THREE.Mesh(g, stone); m.position.set((x0 + x1) / 2, y + 0.45, (z0 + z1) / 2); scene.add(m); };
    lintel(22 * T, 14 * T + 1, 26 * T, 14 * T + 1, 3.3);
    lintel(39 * T + 1, 30 * T, 39 * T + 1, 32 * T, 3.3);
    lintel(4 * T, 12 * T + 0.3, 7 * T, 12 * T + 0.3, 3.0);
    lintel(22 * T, 31 * T + 1.7, 26 * T, 31 * T + 1.7, 3.6);
    // portes en bois ouvertes à la longue
    const wood = new THREE.MeshLambertMaterial({ map: TX.crate, color: 0x8a6a4a });
    for (const [x, z, r] of [[39 * T + 0.2, 30 * T + 0.1, 0.25], [39 * T + 0.2, 32 * T - 0.1, -0.25]]) { const d = new THREE.Mesh(new THREE.BoxGeometry(0.12, 3.1, 1.9), wood); d.position.set(x + 0.9, 1.55, z + (r > 0 ? 0.95 : -0.95)); d.rotation.y = r > 0 ? 1.3 : -1.3; scene.add(d); }
    // auvents rayés
    const cloth = new THREE.MeshLambertMaterial({ map: TX.cloth, side: THREE.DoubleSide });
    const awn = (x, z, ry, w) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, 1.6), cloth); m.position.set(x, 2.9, z); m.rotation.set(-0.9, ry, 0, 'YXZ'); scene.add(m); };
    awn(S.tc(20), 38 * T + 1.2, Math.PI, 3.5); awn(S.tc(28), 32 * T - 0.6, 0, 3); awn(S.tc(44), 1 * T + 0.6, 0, 3); awn(S.tc(9), 1 * T + 0.6, 0, 3.4); awn(34 * T - 0.6, S.tc(10), -Math.PI / 2, 2.6);
    // palmiers derrière les murs
    const trunkM = new THREE.MeshLambertMaterial({ color: 0x7a5a3a }), leafM = new THREE.MeshLambertMaterial({ color: 0x5c7a2e, side: THREE.DoubleSide });
    let n = 0;
    for (let z = 1; z < S.H - 1 && n < 16; z++) for (let x = 1; x < S.W - 1 && n < 16; x++) {
      if (S.grid[S.ix(x, z)] !== 1 || hash(x, z) % 23 !== 0) continue;
      let open = 0; for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (S.grid[S.ix(x + dx, z + dz)] !== 1) open++;
      if (!open) continue;
      n++; const hgt = 7.5 + (hash(z, x) % 30) / 10;
      const p = new THREE.Group(); p.position.set(S.tc(x), 0, S.tc(z));
      const tr = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.26, hgt, 6), trunkM); tr.position.y = hgt / 2; tr.rotation.z = 0.06; p.add(tr);
      for (let i = 0; i < 7; i++) { const l = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 3.2), leafM); l.geometry.translate(0, 1.6, 0); l.position.y = hgt; l.rotation.set(1.0 + Math.random() * 0.4, i * 0.9, 0, 'YXZ'); p.add(l); }
      scene.add(p);
    }
    // dunes au loin
    const duneM = new THREE.MeshLambertMaterial({ color: 0xd8b17a, flatShading: true });
    for (let i = 0; i < 26; i++) {
      const a = (i / 26) * Math.PI * 2, r = 120 + (i % 3) * 25;
      const d = new THREE.Mesh(new THREE.SphereGeometry(30 + (i % 4) * 8, 7, 4, 0, Math.PI * 2, 0, Math.PI / 2), duneM);
      d.scale.y = 0.35 + (i % 5) * 0.06; d.position.set(S.W * T / 2 + Math.cos(a) * r, -2, S.H * T / 2 + Math.sin(a) * r); scene.add(d);
    }
    // ciel
    const sky = new THREE.Mesh(new THREE.SphereGeometry(400, 24, 12), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { sun: { value: sunDir } }, vertexShader: 'varying vec3 v;void main(){v=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'uniform vec3 sun;varying vec3 v;void main(){float h=max(v.y,0.);vec3 c=mix(vec3(0.93,0.82,0.62),vec3(0.36,0.58,0.86),pow(h,0.55));float s=max(dot(normalize(v),normalize(sun)),0.);c+=vec3(1.,0.85,0.55)*pow(s,300.)*2.+vec3(1.,0.8,0.5)*pow(s,8.)*0.25;gl_FragColor=vec4(c,1.);}' }));
    sky.position.set(S.W * T / 2, 0, S.H * T / 2); sky.renderOrder = -1; scene.add(sky);
  }

  // ---------- Personnages
  const box = (w, h, d, mat, x, y, z) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x || 0, y || 0, z || 0); return m; };
  const L = (c) => new THREE.MeshLambertMaterial({ color: c });
  const MATS = {
    T: { shirt: L(0x8a6a43), pants: L(0x4f4535), head: L(0x1e1c1a), skin: L(0xc99a74), acc: L(0xa33a2a), vest: L(0x5a5438) },
    CT: { shirt: L(0x2a3a50), pants: L(0x283240), head: L(0x2f3a46), skin: L(0xd2a27c), acc: L(0x111417), vest: L(0x1c2228) },
    metal: L(0x26282b), metalFP: L(0x4a4f55), wood: L(0x7a4c26), boot: L(0x1b1714),
  };
  function gunMesh(cls, scale, fp) {
    const g = new THREE.Group(), m = fp ? MATS.metalFP : MATS.metal, w = MATS.wood, s = scale || 1;
    const add = (o) => { g.add(o); return o; };
    if (cls === 'rifle' || cls === 'smg' || cls === 'shotgun' || cls === 'sniper') {
      const len = cls === 'smg' ? 0.45 : cls === 'sniper' ? 0.95 : 0.75;
      add(box(0.06, 0.09, len * 0.55, m, 0, 0, -len * 0.15));
      add(box(0.03, 0.03, len * 0.5, m, 0, 0.015, -len * 0.62));
      add(box(0.05, 0.08, len * 0.3, cls === 'smg' ? m : w, 0, -0.02, len * 0.25));
      if (cls !== 'shotgun') { const mg = add(box(0.04, 0.14, 0.06, m, 0, -0.1, -len * 0.18)); mg.rotation.x = cls === 'rifle' ? 0.25 : 0; }
      else add(box(0.05, 0.05, 0.22, w, 0, -0.05, -len * 0.45));
      if (cls === 'sniper') { const sc = add(new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.3, 8), m)); sc.rotation.x = Math.PI / 2; sc.position.set(0, 0.08, -0.15); }
      add(box(0.035, 0.08, 0.04, m, 0, -0.07, 0.02));
    } else if (cls === 'pistol') {
      add(box(0.045, 0.06, 0.2, m, 0, 0, -0.05)); const gr = add(box(0.04, 0.12, 0.05, m, 0, -0.08, 0.03)); gr.rotation.x = -0.25;
    } else if (cls === 'knife') {
      add(box(0.015, 0.04, 0.2, L(0xb8bcc0), 0, 0, -0.12)); add(box(0.03, 0.04, 0.1, MATS.boot, 0, 0, 0.03));
    } else if (cls === 'nade') {
      const n = add(new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.1, 8), L(0x3d4a2c))); n.position.z = -0.05;
    } else if (cls === 'bomb') {
      add(box(0.22, 0.1, 0.16, L(0x6a3a22), 0, 0, -0.05)); add(box(0.08, 0.04, 0.06, L(0x203020), 0.04, 0.06, -0.05));
    }
    g.scale.setScalar(s); return g;
  }
  const nameCache = {};
  function nameSprite(txt, col) {
    const k = txt + col; if (nameCache[k]) return nameCache[k].clone();
    const c = document.createElement('canvas'); c.width = 256; c.height = 48; const g = c.getContext('2d');
    g.font = '600 28px "Chakra Petch", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 5; g.strokeStyle = 'rgba(0,0,0,0.7)'; g.strokeText(txt, 128, 24); g.fillStyle = col; g.fillText(txt, 128, 24);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthTest: false, transparent: true })); s.scale.set(1.6, 0.3, 1); s.renderOrder = 10;
    nameCache[k] = s; return s.clone();
  }
  function makeChar(team) {
    const M = MATS[team] || MATS.T;
    const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
    const hip = new THREE.Group(); hip.position.y = 0.9; body.add(hip);
    const mkLeg = (x) => { const l = new THREE.Group(); l.position.set(x, 0, 0); l.add(box(0.17, 0.5, 0.2, M.pants, 0, -0.25, 0)); const k = new THREE.Group(); k.position.y = -0.5; k.add(box(0.16, 0.42, 0.19, M.pants, 0, -0.2, 0)); k.add(box(0.17, 0.1, 0.27, MATS.boot, 0, -0.39, -0.04)); l.add(k); l.knee = k; hip.add(l); return l; };
    const legL = mkLeg(-0.11), legR = mkLeg(0.11);
    const torso = new THREE.Group(); hip.add(torso);
    torso.add(box(0.46, 0.58, 0.26, M.shirt, 0, 0.3, 0));
    torso.add(box(0.48, 0.4, 0.3, M.vest, 0, 0.34, 0));
    const head = new THREE.Group(); head.position.y = 0.72; torso.add(head);
    head.add(box(0.24, 0.26, 0.25, M.head, 0, 0.02, 0));
    if (team === 'CT') { head.add(box(0.29, 0.1, 0.3, M.head, 0, 0.14, 0)); head.add(box(0.2, 0.06, 0.04, L(0x101010), 0, 0.03, -0.13)); head.add(box(0.18, 0.08, 0.03, M.skin, 0, -0.06, -0.125)); }
    else { head.add(box(0.2, 0.05, 0.03, M.skin, 0, 0.03, -0.125)); head.add(box(0.26, 0.08, 0.27, M.acc, 0, -0.11, 0)); }
    const arms = new THREE.Group(); arms.position.set(0, 0.5, 0); torso.add(arms);
    const aR = box(0.12, 0.12, 0.42, M.shirt, 0.2, -0.06, -0.18); aR.rotation.y = 0.35; arms.add(aR);
    const aL = box(0.12, 0.12, 0.46, M.shirt, -0.14, -0.06, -0.24); aL.rotation.y = -0.5; arms.add(aL);
    const gunHolder = new THREE.Group(); gunHolder.position.set(0.06, -0.04, -0.42); arms.add(gunHolder);
    const flash = new THREE.Sprite(new THREE.SpriteMaterial({ map: TX.flare, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true })); flash.scale.set(0.5, 0.5, 1); flash.visible = false; flash.position.set(0, 0.02, -0.75); gunHolder.add(flash);
    root.userData = { body, hip, legL, legR, torso, head, arms, gunHolder, flash, gun: null, cls: '', phase: 0, dead: 0, team };
    return root;
  }
  function setCharWeapon(ch, cls) {
    const u = ch.userData; if (u.cls === cls) return; u.cls = cls;
    if (u.gun) u.gunHolder.remove(u.gun); u.gun = gunMesh(cls, 1); u.gunHolder.add(u.gun);
    u.flash.position.z = cls === 'pistol' ? -0.25 : cls === 'smg' ? -0.45 : cls === 'sniper' ? -0.95 : -0.75;
  }
  function animChar(ch, dt, spd, cr, pitch, dead, air) {
    const u = ch.userData;
    if (dead) { u.dead = Math.min(1, u.dead + dt * 3); u.body.rotation.x = -u.dead * Math.PI / 2; u.body.position.y = u.dead * 0.15; u.body.position.z = u.dead * 0.6; return; }
    u.dead = 0; u.body.rotation.x = 0; u.body.position.set(0, 0, 0);
    u.phase += dt * spd * 2.2;
    const sw = Math.sin(u.phase) * Math.min(1, spd / 3) * 0.7;
    const crouch = cr ? 1 : 0;
    u.hip.position.y = 0.9 - crouch * 0.42;
    u.legL.rotation.x = sw - crouch * 1.1; u.legR.rotation.x = -sw - crouch * 1.1;
    u.legL.knee.rotation.x = Math.max(0, -sw) * 0.8 + crouch * 2.0; u.legR.knee.rotation.x = Math.max(0, sw) * 0.8 + crouch * 2.0;
    if (air) { u.legL.rotation.x = -0.5; u.legR.rotation.x = 0.2; u.legL.knee.rotation.x = 0.9; u.legR.knee.rotation.x = 0.6; }
    u.torso.rotation.x = crouch * 0.25;
    u.arms.rotation.x = pitch - crouch * 0.25; u.head.rotation.x = pitch * 0.6 - crouch * 0.25;
  }

  // ---------- Arme à la première personne
  const VM = { g: null, holder: null, cls: '', kick: 0, bob: 0, swap: 0, reload: 0, flash: null, flashT: 0, sway: [0, 0] };
  function setupView(team) {
    vscene.remove(VM.holder); VM.holder = new THREE.Group(); vscene.add(VM.holder); VM.cls = ''; VM.team = team;
    VM.flash = new THREE.Sprite(new THREE.SpriteMaterial({ map: TX.flare, blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false, transparent: true })); VM.flash.visible = false;
  }
  function fpGun(cls, team) {
    const g = new THREE.Group(), M = MATS[team] || MATS.T;
    const met = L(0x5d646b), met2 = L(0x41474d), wood = L(team === 'CT' ? 0x2e3236 : 0x8a5528), glove = L(0x2b241e), sleeve = M.shirt;
    const B = (w, h, d, m, x, y, z, rx, ry, rz) => { const o = box(w, h, d, m, x, y, z); if (rx || ry || rz) o.rotation.set(rx || 0, ry || 0, rz || 0); g.add(o); return o; };
    let tip = -0.3;
    if (cls === 'pistol') {
      B(0.034, 0.042, 0.19, met, 0, 0.03, -0.09); B(0.03, 0.03, 0.15, met2, 0, -0.005, -0.07);
      B(0.008, 0.012, 0.01, met2, 0, 0.056, -0.17); B(0.03, 0.105, 0.045, met2, 0, -0.06, 0.0, -0.28);
      B(0.062, 0.085, 0.075, glove, 0.004, -0.065, 0.01, -0.28); B(0.075, 0.075, 0.34, sleeve, 0.03, -0.13, 0.2, 0.55, -0.05);
      B(0.055, 0.06, 0.07, glove, -0.03, -0.06, -0.0, -0.2, 0.3);
      tip = -0.2;
    } else if (cls === 'knife') {
      B(0.012, 0.05, 0.2, L(0xb9bec4), 0, 0.02, -0.16); B(0.008, 0.02, 0.16, L(0xe6e9ec), 0, 0.048, -0.15);
      B(0.034, 0.04, 0.11, L(0x1f1b17), 0, 0.01, -0.02); B(0.06, 0.07, 0.08, glove, 0, 0, 0.0);
      B(0.075, 0.075, 0.34, sleeve, 0.02, -0.07, 0.2, 0.5);
      g.rotation.z = 0.25;
    } else if (cls === 'nade' || cls === 'bomb') {
      if (cls === 'nade') { const n = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.09, 10), L(0x46542f)); n.position.set(0, 0.05, -0.06); g.add(n); B(0.012, 0.06, 0.02, met, 0.02, 0.1, -0.06); }
      else { B(0.16, 0.08, 0.12, L(0x6a3a22), 0, 0.04, -0.08); B(0.07, 0.035, 0.05, L(0x1d3a1d), 0.03, 0.09, -0.08); B(0.02, 0.02, 0.1, L(0xb02020), -0.05, 0.085, -0.08); }
      B(0.07, 0.08, 0.08, glove, 0, 0, -0.02); B(0.075, 0.075, 0.34, sleeve, 0.02, -0.07, 0.17, 0.5);
    } else {
      const len = cls === 'smg' ? 0.26 : cls === 'sniper' ? 0.42 : 0.34;
      B(0.046, 0.072, len, met, 0, 0, -len / 2 + 0.05);                          // boîtier
      B(0.04, 0.02, len * 0.8, met2, 0, 0.044, -len / 2 + 0.05);                 // capot
      const bl = cls === 'sniper' ? 0.42 : cls === 'shotgun' ? 0.36 : cls === 'smg' ? 0.12 : 0.3;
      B(0.02, 0.02, bl, met2, 0, 0.012, -len + 0.05 - bl / 2);                  // canon
      tip = -len + 0.05 - bl;
      if (cls === 'shotgun') B(0.05, 0.05, 0.2, wood, 0, -0.03, -len - 0.08);
      else if (cls !== 'smg') B(0.054, 0.058, 0.17, wood, 0, -0.004, -len - 0.03); // garde-main
      if (cls === 'rifle') { const mg = B(0.034, 0.15, 0.065, met2, 0, -0.1, -len * 0.42, 0.35); mg.position.y = -0.1; }
      if (cls === 'smg') B(0.03, 0.14, 0.045, met2, 0, -0.1, -0.12);
      if (cls === 'sniper') { const sc = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.03, 0.26, 10), met2); sc.rotation.x = Math.PI / 2; sc.position.set(0, 0.085, -0.16); g.add(sc); B(0.03, 0.12, 0.05, met2, 0, -0.08, -0.12); }
      if (cls === 'rifle' || cls === 'sniper' || cls === 'shotgun') B(0.04, 0.075, 0.22, wood, 0, -0.025, 0.14);   // crosse
      B(0.032, 0.09, 0.04, met2, 0, -0.07, 0.03, -0.3);                          // poignée
      B(0.062, 0.085, 0.075, glove, 0.004, -0.075, 0.04, -0.3);                   // main droite
      B(0.075, 0.075, 0.34, sleeve, 0.04, -0.14, 0.24, 0.55, -0.1);
      B(0.06, 0.06, 0.09, glove, -0.012, -0.045, -len - 0.02, 0, 0, 0.5);        // main gauche
      B(0.075, 0.075, 0.38, sleeve, -0.1, -0.12, -len + 0.13, 0.25, -0.55);
    }
    g.userData.tip = tip;
    return g;
  }
  function setViewWeapon(cls, team) {
    if (VM.cls === cls && VM.team === team && VM.g) return;
    if (!VM.holder || VM.team !== team) setupView(team);
    VM.cls = cls; if (VM.g) VM.holder.remove(VM.g);
    const g = new THREE.Group(); const gun = fpGun(cls, team); g.add(gun);
    VM.flash.position.set(0, 0.012, gun.userData.tip - 0.02);
    VM.flash.scale.set(0.22, 0.22, 1); g.add(VM.flash);
    g.scale.setScalar(cls === 'nade' || cls === 'bomb' || cls === 'knife' ? 0.75 : 0.9);
    VM.g = g; VM.holder.add(g); VM.swap = 1;
  }
  function viewKick(amount) { VM.kick = Math.min(1.5, VM.kick + amount); VM.flashT = 0.05; VM.flash.material.rotation = Math.random() * 6; }
  function updateView(dt, speed, onG, reloadFrac, scoped, lookDX, lookDY) {
    if (!VM.g) return;
    VM.bob += dt * speed * 1.9;
    VM.kick *= Math.exp(-dt * 14); VM.swap = Math.max(0, VM.swap - dt * 3.5);
    VM.sway[0] += (Math.max(-0.05, Math.min(0.05, -lookDX * 0.002)) - VM.sway[0]) * Math.min(1, dt * 8);
    VM.sway[1] += (Math.max(-0.05, Math.min(0.05, lookDY * 0.002)) - VM.sway[1]) * Math.min(1, dt * 8);
    const b = Math.min(1, speed / 5) * (onG ? 1 : 0.3);
    const isK = VM.cls === 'knife' || VM.cls === 'nade' || VM.cls === 'bomb';
    const rl = reloadFrac > 0 ? Math.sin(reloadFrac * Math.PI) : 0;
    VM.g.position.set(0.15 + Math.sin(VM.bob) * 0.01 * b + VM.sway[0], -0.14 - Math.abs(Math.cos(VM.bob)) * 0.01 * b - VM.swap * 0.25 - rl * 0.08 + VM.sway[1], -0.3 + VM.kick * 0.05);
    VM.g.rotation.set(VM.kick * 0.1 + rl * 0.5 + (isK ? 0.15 : 0), 0.05 + (isK ? -0.25 : 0), rl * 0.35);
    VM.holder.visible = !scoped;
    if (VM.flashT > 0) { VM.flashT -= dt; VM.flash.visible = true; } else VM.flash.visible = false;
  }

  // ---------- Effets
  const FX = { list: [], holes: [], smokes: [] };
  function addFx(o, life, upd) { scene.add(o); FX.list.push({ o, life, t: 0, upd }); }
  function tracer(a, b, col) {
    const g = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(...a), new THREE.Vector3(...b)]);
    const m = new THREE.LineBasicMaterial({ color: col || 0xffe2a0, transparent: true, opacity: 0.9 });
    addFx(new THREE.Line(g, m), 0.07, (f, k) => { m.opacity = 0.9 * (1 - k); });
  }
  function puff(p, col, size, life, rise) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: TX.radial, color: col, transparent: true, depthWrite: false }));
    s.position.set(...p); s.scale.setScalar(size * 0.4);
    addFx(s, life, (f, k) => { s.scale.setScalar(size * (0.4 + k)); s.material.opacity = 1 - k; s.position.y += (rise || 0) * 0.016; });
  }
  function impact(p, n) {
    puff(p, 0xd8c09a, 0.5, 0.35, 0.5);
    if (n) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(0.12, 0.12), new THREE.MeshBasicMaterial({ map: TX.hole, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 }));
      m.position.set(p[0] + n[0] * 0.01, p[1] + n[1] * 0.01, p[2] + n[2] * 0.01); m.lookAt(p[0] + n[0], p[1] + n[1], p[2] + n[2]);
      scene.add(m); FX.holes.push(m); if (FX.holes.length > 80) scene.remove(FX.holes.shift());
    }
  }
  function blood(p) { puff(p, 0x8a1010, 0.45, 0.3, -0.3); puff([p[0], p[1] - 0.1, p[2]], 0x5a0808, 0.3, 0.4, -0.6); }
  function explosion(p, big) {
    const s = big ? 3 : 1;
    puff([p[0], p[1] + 0.5 * s, p[2]], 0xffc060, 5 * s, 0.35, 2);
    puff([p[0], p[1] + 0.8 * s, p[2]], 0xff7020, 3.5 * s, 0.5, 3);
    for (let i = 0; i < 8; i++) puff([p[0] + (Math.random() - 0.5) * 2 * s, p[1] + 0.6 + Math.random() * s, p[2] + (Math.random() - 0.5) * 2 * s], 0x504236, 3 * s, 1.6, 2);
  }
  function smoke(x, z, life) {
    const grp = new THREE.Group(); grp.position.set(x, 0, z);
    for (let i = 0; i < 16; i++) {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: TX.smoke, color: 0xc9c4bb, transparent: true, depthWrite: false, opacity: 0 }));
      const a = Math.random() * 6.28, r = Math.random() * 2.6; s.position.set(Math.cos(a) * r, 0.8 + Math.random() * 2.4, Math.sin(a) * r); s.userData.sz = 4 + Math.random() * 2.5; s.scale.setScalar(1);
      grp.add(s);
    }
    scene.add(grp); FX.smokes.push({ grp, t: 0, life: life || 18 });
  }
  function flashScreen() { /* géré dans l'interface */ }
  function updateFx(dt) {
    for (let i = FX.list.length - 1; i >= 0; i--) {
      const f = FX.list[i]; f.t += dt; const k = f.t / f.life;
      if (k >= 1) { scene.remove(f.o); if (f.o.geometry && f.o.type === 'Line') f.o.geometry.dispose(); FX.list.splice(i, 1); continue; }
      f.upd && f.upd(f, k);
    }
    for (let i = FX.smokes.length - 1; i >= 0; i--) {
      const s = FX.smokes[i]; s.t += dt;
      const fadeIn = Math.min(1, s.t / 1.2), fadeOut = Math.min(1, (s.life - s.t) / 2);
      for (const sp of s.grp.children) { sp.material.opacity = 0.92 * Math.min(fadeIn, fadeOut); sp.scale.setScalar(sp.userData.sz * (0.5 + 0.5 * fadeIn)); sp.material.rotation += dt * 0.05; }
      if (s.t > s.life) { scene.remove(s.grp); FX.smokes.splice(i, 1); }
    }
  }
  function clearRound() { for (const h of FX.holes) scene.remove(h); FX.holes = []; for (const s of FX.smokes) scene.remove(s.grp); FX.smokes = []; }

  // objets au sol, grenades, bombe
  const ITEMS = new Map(), NADES = new Map(); let bombMesh = null, bombLight = null;
  function syncItems(list) {
    const seen = new Set();
    for (const [id, wi, x, z] of list) {
      seen.add(id); let m = ITEMS.get(id);
      if (!m) { const w = S.WP[S.WIDS[wi]]; m = gunMesh(w ? w.cls : 'pistol', 1.2); m.rotation.set(0, Math.random() * 6, Math.PI / 2); m.position.set(x, 0.08, z); scene.add(m); ITEMS.set(id, m); }
    }
    for (const [id, m] of ITEMS) if (!seen.has(id)) { scene.remove(m); ITEMS.delete(id); }
  }
  function syncNades(list) {
    const seen = new Set();
    for (const [id, k, x, y, z] of list) {
      seen.add(id); let m = NADES.get(id);
      if (!m) { m = gunMesh('nade', 1.4); scene.add(m); NADES.set(id, m); }
      m.position.set(x, y, z); m.rotation.x += 0.3; m.rotation.z += 0.2;
    }
    for (const [id, m] of NADES) if (!seen.has(id)) { scene.remove(m); NADES.delete(id); }
  }
  function syncBomb(b, blink) {
    const show = b && (b[0] === 2 || b[0] === 3);
    if (!bombMesh) {
      bombMesh = gunMesh('bomb', 2); scene.add(bombMesh);
      bombLight = new THREE.Sprite(new THREE.SpriteMaterial({ map: TX.radial, color: 0xff2020, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false })); bombLight.scale.setScalar(0.6); scene.add(bombLight);
    }
    bombMesh.visible = !!show; bombLight.visible = !!show && b[0] === 3 && blink;
    if (show) { bombMesh.position.set(b[1], 0.1, b[2]); bombLight.position.set(b[1], 0.35, b[2]); }
  }

  function init(canvas, quality) {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: quality > 1, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, quality)); renderer.autoClear = false;
    scene = new THREE.Scene();
    scene.fog = new THREE.Fog(0xe6d2a6, 45, 190);
    cam = new THREE.PerspectiveCamera(70, 1, 0.05, 900); cam.rotation.order = 'YXZ'; scene.add(cam);
    sunDir = new THREE.Vector3(0.55, 0.7, 0.35).normalize();
    scene.add(new THREE.HemisphereLight(0xcfe3ff, 0xb08a56, 0.95));
    const sun = new THREE.DirectionalLight(0xfff0d6, 1.65); sun.position.copy(sunDir).multiplyScalar(100); scene.add(sun);
    vscene = new THREE.Scene(); vcam = new THREE.PerspectiveCamera(62, 1, 0.01, 10);
    vscene.add(new THREE.HemisphereLight(0xdde9ff, 0x9a7a52, 1.5)); const vs = new THREE.DirectionalLight(0xfff0d6, 1.8); vs.position.set(-0.4, 1, 0.6); vscene.add(vs);
    makeTextures(); buildMap();
    resize();
  }
  function setQuality(q) { renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, q)); resize(); }
  function resize() {
    const w = window.innerWidth, h = window.innerHeight; renderer.setSize(w, h, false);
    cam.aspect = w / h; vcam.aspect = w / h; cam.updateProjectionMatrix(); vcam.updateProjectionMatrix();
  }
  function setCam(x, y, z, yaw, pitch, fov) {
    cam.position.set(x, y, z); cam.rotation.set(pitch, yaw, 0);
    const f = fov || 70; if (cam.fov !== f) { cam.fov = f; cam.updateProjectionMatrix(); }
  }
  function render(showView) {
    renderer.clear(); renderer.render(scene, cam);
    if (showView) { renderer.clearDepth(); renderer.render(vscene, vcam); }
  }
  function project(x, y, z) { const v = new THREE.Vector3(x, y, z).project(cam); return { x: (v.x + 1) / 2 * window.innerWidth, y: (1 - v.y) / 2 * window.innerHeight, vis: v.z < 1 && v.z > -1 }; }
  return {
    init, resize, setQuality, setCam, render, project, TEAMC,
    get scene() { return scene; }, get cam() { return cam; },
    makeChar, setCharWeapon, animChar, nameSprite,
    setViewWeapon, viewKick, updateView,
    tracer, impact, blood, explosion, smoke, puff, updateFx, clearRound, flashScreen,
    syncItems, syncNades, syncBomb,
  };
})();
