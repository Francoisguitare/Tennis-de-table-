/* Royaumes — images pré-calculées (modèles 3D originaux rendus par tools/art, voir README) :
   chargement progressif dès l'ouverture de la page, teinture aux couleurs du joueur, sols et eau.
   Si une image manque (hors ligne, fichier ouvert en local…), le dessin vectoriel de render.js prend le relais. */
(function (R) {
  'use strict';
  const M = R.ART;                      // manifeste (art/manifest.js)
  // on : les images indispensables sont là, le rendu peut les utiliser
  const art = R.art = { on: false, core: 0, all: 0, failed: 0, frame: function () { /* rien */ }, has: () => false, meta: () => null, onChange: function () { /* rien */ } };
  if (!M || typeof document === 'undefined' || typeof Image === 'undefined') { art.core = art.all = 1; return; }
  if (/[?&]vector\b/.test(location.search)) { art.core = art.all = 1; return; }   // ancien dessin (comparaison, dépannage)

  const US = 2.25;                      // échelle des planches d'unités
  const UK = 0.75;                      // échelle de leurs ombres
  art.US = US; art.UK = UK;
  // teintures (moins criardes que les couleurs de l'interface : le tissu garde ses plis)
  const DYES = ['#2b5fc4', '#b9302a', '#2d8a48', '#d3ae28', '#2399a6', '#7a49bf'];
  art.dye = ci => DYES[ci] || DYES[0];

  const mk = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.ceil(w)); c.height = Math.max(1, Math.ceil(h)); return c; };
  const c2d = c => { const x = c.getContext('2d'); x.imageSmoothingEnabled = true; x.imageSmoothingQuality = 'high'; return x; };

  const types = {};

  // ---------- Chargement ----------
  const sheets = new Map(), listeners = [], lost = [];
  const here = (document.currentScript && document.currentScript.src || '').replace(/js\/art\.js.*$/, '');
  let total = 0, coreTotal = 0, got = 0, coreGot = 0, coreLeft = 0, next = 0, active = 0;
  M.files.forEach((f, i) => { total += f[1]; if (i < M.core) { coreTotal += f[1]; coreLeft++; } });
  art.has = n => sheets.has(n);
  art.onChange = fn => { listeners.push(fn); };
  const tell = n => { for (const f of listeners) try { f(n); } catch (e) { console.error(e); } };
  function finish(i, im) {
    const name = M.files[i][0], size = M.files[i][1], core = i < M.core;
    active--;
    if (im) { sheets.set(name, im); if (name.slice(0, 2) === 'u-' && types[name.slice(2)]) types[name.slice(2)].img = im; } else { art.failed++; lost.push(i); }
    got += size; art.all = Math.min(1, got / total);
    if (core) { coreGot += size; coreLeft--; art.core = coreLeft > 0 ? Math.min(0.99, coreGot / coreTotal) : 1; }
    pump();
    // sans les sols et la végétation, on garde l'ancien dessin partout : pas de mélange de styles
    if (!art.on && coreLeft <= 0 && ['g-grass', 'g-noise', 'g-forest', 'g-dirt', 'g-sand', 'g-dry', 'water', 'nature'].every(art.has)) { art.on = true; tell(null); }
    else if (im && art.on) tell(name);
  }
  function fetchOne(i, tries) {
    const name = M.files[i][0], im = new Image();
    im.decoding = 'async';
    im.onload = () => {
      // planches de décor : gardées décodées (aucun à-coup au changement de zoom) ; unités et icônes : l'image source ne sert qu'à la teinture
      const keep = name.slice(0, 2) !== 'u-' && name !== 'icons' && typeof createImageBitmap === 'function';
      const ok = keep ? createImageBitmap(im).catch(() => im) : im.decode ? im.decode().then(() => im, () => im) : Promise.resolve(im);
      ok.then(b => finish(i, b));
    };
    im.onerror = () => { if (tries < 3) setTimeout(() => fetchOne(i, tries + 1), 700 * Math.pow(3, tries)); else finish(i, null); };
    im.src = here + 'art/' + name + '.webp?v=' + M.v;
  }
  function pump() { while (active < 5 && next < M.files.length) { active++; fetchOne(next++, 0); } }
  // réseau revenu : nouvelle tentative pour les images manquantes
  window.addEventListener('online', () => {
    for (const i of lost.splice(0)) { art.failed--; got -= M.files[i][1]; if (i < M.core) { coreLeft++; coreGot -= M.files[i][1]; } active++; fetchOne(i, 0); }
  });
  // après le chargement de la page : le menu est utilisable tout de suite, même sur un réseau lent
  if (document.readyState === 'complete') pump(); else window.addEventListener('load', () => setTimeout(pump, 0));

  // ---------- Pièces fixes (bâtiments, arbres, ressources, décors) ----------
  const spr = new Map();
  for (const k in M.spr) {
    const a = M.spr[k];
    spr.set(k, { sh: a[0], s: a[1], x: a[2], y: a[3], w: a[4], h: a[5], ax: a[6], ay: a[7], o: a.slice(8, 12), top: a[12], m: a[13] || null, d: a[14] || null });
  }
  art.meta = k => { const q = spr.get(k); return q && sheets.has(q.sh) ? q : null; };
  art.sheet = n => sheets.get(n);
  // hauteur visible au-dessus de l'ancre (px monde)
  art.height = k => { const q = spr.get(k); return q ? (q.ay - q.top) / q.s : 30; };

  const tmps = [null, null, null];
  function tmp(i, w, h) {
    let c = tmps[i];
    w = Math.ceil(w); h = Math.ceil(h);
    if (!c) { c = tmps[i] = mk(w, h); c._x = c2d(c); }
    if (c.width < w || c.height < h) { c.width = Math.max(c.width, w); c.height = Math.max(c.height, h); c._x.imageSmoothingEnabled = true; c._x.imageSmoothingQuality = 'high'; }
    const x = c._x;
    x.setTransform(1, 0, 0, 1, 0, 0); x.globalAlpha = 1; x.globalCompositeOperation = 'source-over';
    x.clearRect(0, 0, c.width, c.height);
    return c;
  }
  // forte réduction : par moitiés successives, sinon les détails scintillent
  function scaled(x, src, sx, sy, sw, sh, dx, dy, dw, dh) {
    let i = 0;
    while (dw < sw * 0.5 && sw > 8) {
      const c = tmp(i & 1, sw / 2 + 1, sh / 2 + 1);
      c._x.drawImage(src, sx, sy, sw, sh, 0, 0, sw / 2, sh / 2);
      src = c; sx = sy = 0; sw /= 2; sh /= 2; i++;
    }
    x.drawImage(src, sx, sy, sw, sh, dx, dy, dw, dh);
  }
  art.scaled = scaled;
  // sprite à l'échelle sc (px physiques par px monde), teint aux couleurs du joueur
  art.sprite = function (key, sc, dye) {
    const q = art.meta(key); if (!q) return null;
    const src = sheets.get(q.sh), f = sc / q.s, w = q.w * f, h = q.h * f;
    const c = mk(w, h), x = c2d(c);
    scaled(x, src, q.x, q.y, q.w, q.h, 0, 0, w, h);
    if (dye && q.m) {
      const [mx, my, mw, mh, dx, dy] = q.m, X = Math.floor(dx * f), Y = Math.floor(dy * f), W = Math.min(c.width - X, Math.ceil(mw * f) + 2), H = Math.min(c.height - Y, Math.ceil(mh * f) + 2);
      if (W > 0 && H > 0) {
        const t = tmp(2, W, H), y = t._x;
        y.drawImage(c, X, Y, W, H, 0, 0, W, H);
        y.globalCompositeOperation = 'multiply'; y.fillStyle = dye; y.fillRect(0, 0, W, H);
        y.globalCompositeOperation = 'destination-in';
        scaled(y, src, mx, my, mw, mh, dx * f - X, dy * f - Y, mw * f, mh * f);
        x.globalCompositeOperation = 'source-atop'; x.drawImage(t, 0, 0, W, H, X, Y, W, H);
        x.globalCompositeOperation = 'source-over';
      }
    }
    const o = q.o, b = [Math.max(0, Math.floor(o[0] * f)), Math.max(0, Math.floor(o[1] * f)), Math.min(c.width, Math.ceil(o[2] * f)), Math.min(c.height, Math.ceil(o[3] * f))];
    return { c, sc, ox: -q.ax * f, oy: -q.ay * f, cw: c.width, ch: c.height, b, art: key, g: 1 / f };       // b : bornes du corps, sans l'ombre ; g : px de la planche par px du sprite
  };
  // même sprite sans son ombre : l'opacité élevée à la puissance 8 efface ce qui est translucide
  art.solid = function (s) {
    if (!s.solid) {
      const c = mk(s.cw, s.ch), x = c.getContext('2d');
      x.drawImage(s.c, 0, 0);
      x.globalCompositeOperation = 'destination-in';
      for (let i = 0; i < 3; i++) x.drawImage(c, 0, 0);
      s.solid = c;
    }
    return s.solid;
  };

  // ---------- Unités : planches teintes par type et par joueur ----------
  for (const t in M.units) {
    const u = M.units[t], o = types[t] = { sh: 'u-' + t, w: u.w, h: u.h, team: !!u.t, img: null, f: {}, s: {}, at: [] };
    const put = (dst, src) => { for (const k in src) { const m = /^(.*?)(\d*)$/.exec(k); (dst[m[1]] = dst[m[1]] || [])[+m[2] || 0] = Float32Array.from(src[k]); } };
    put(o.f, u.f); put(o.s, M.ush[t] || {});
  }
  art.unit = t => types[t] || null;
  const live = []; let livePx = 0, FR = 0, spent = 0;
  // px gardés pour les planches teintes : au-delà de SOFT, les nouvelles sont en demi-définition (4 fois plus légères) ; CAP : plafond (~72 Mo)
  const SOFT = 11e6, CAP = 18e6;
  let trimF = 0;
  function trim(max) {
    if (livePx <= max) return;
    live.sort((p, q) => p.u - q.u);
    while (livePx > max && live.length && FR - live[0].u > 240) { const d = live.shift(); d.t.at[d.i] = undefined; d.c.width = d.c.height = 0; livePx -= d.px; }
  }
  art.frame = function () { FR++; spent = 0; };
  // planche teinte { c, s } (s = 1 ou 1/2) ; null si elle n'est pas encore prête (une par image au moins, puis selon le temps passé)
  art.atlas = function (type, ci, half, now) {
    const u = types[type]; if (!u) return null;
    const img = u.img; if (!img) return null;
    if (!u.team) ci = -1;
    let i = (ci + 1) * 2 + (half ? 1 : 0), a = u.at[i];
    if (a) { a.u = FR; return a; }
    if (!half && livePx > SOFT) {
      if (trimF !== FR) { trimF = FR; trim(SOFT); }
      if (livePx > SOFT) { half = true; i++; a = u.at[i]; if (a) { a.u = FR; return a; } }
    }
    const alt = u.at[i ^ 1];
    if (spent > 4 && !now) { if (alt) { alt.u = FR; return alt; } return null; }
    const t0 = performance.now();
    const s = half ? 0.5 : 1, W = Math.round(u.w * s), H = Math.round(u.h * s), c = mk(W, H), x = c2d(c);
    x.drawImage(img, 0, 0, u.w, u.h, 0, 0, W, H);
    if (u.team && ci >= 0) {
      const t = mk(W, H), y = c2d(t);
      y.drawImage(c, 0, 0);
      y.globalCompositeOperation = 'multiply'; y.fillStyle = art.dye(ci); y.fillRect(0, 0, W, H);
      y.globalCompositeOperation = 'destination-in'; y.drawImage(img, 0, u.h, u.w, u.h, 0, 0, W, H);
      x.globalCompositeOperation = 'source-atop'; x.drawImage(t, 0, 0); x.globalCompositeOperation = 'source-over';
      t.width = t.height = 0;           // mémoire rendue tout de suite (plafond iOS)
    }
    a = u.at[i] = { c, s, u: FR, px: W * H, t: u, i };
    live.push(a); livePx += a.px; spent += performance.now() - t0 + 0.5;
    trim(CAP);
    return a;
  };
  art.memory = () => ({ atlas: livePx, sheets: sheets.size });

  // ---------- Toucher et icônes : jamais relus depuis la puce graphique (le jeu se figerait le temps qu'elle finisse son travail) ----------
  // silhouettes des corps opaques au quart de la définition, écrites dans le manifeste (voir silhouette() dans tools/art/pack.py)
  const shapes = new Map();
  function shape(sh) {
    let h = shapes.get(sh);
    if (!h) {
      const [w, n, s] = M.hit[sh] || [1, 1, ''], d = new Uint8Array(w * n);
      for (let i = 0, p = 0, on = 0, run = 0, mul = 1; i < s.length; i++) {
        const c = s.charCodeAt(i), q = c - (c > 92 ? 36 : 35);
        if (q >= 45) { run += (q - 45) * mul; mul *= 46; continue; }
        run += q * mul;
        if (on) d.fill(1, p, p + run);
        p += run; on ^= 1; run = 0; mul = 1;
      }
      for (let i = w; i < d.length; i++) d[i] ^= d[i - w];
      shapes.set(sh, h = { d, w });
    }
    return h;
  }
  // s : sprite fixe (art, g) ou vue d'unité (sh, x, y) ; le point (a, b) du sprite est plein si d[(y + b * k | 0) * w + (x + a * k | 0)] vaut 1
  art.hit = function (s) {
    const q = s.art ? spr.get(s.art) : s, h = shape(q.sh);
    return { d: h.d, w: h.w, x: q.x / 4, y: q.y / 4, k: (s.art ? s.g : 1) / 4 };
  };
  // icône de l'interface, teinte dans une toile ordinaire ; null si la planche n'est pas là
  const soft = n => { const c = mk(n, n), x = c._x = c.getContext('2d', { willReadFrequently: true }); x.imageSmoothingQuality = 'high'; return c; };
  art.icon = function (key, ci, size) {
    const q = M.icons[key], im = sheets.get('icons'); if (!q || !im) return null;
    const c = soft(size), x = c._x, k = size * 0.92 / Math.max(q[2], q[3]), f = Math.abs(k - 1) < 0.03 ? 1 : k, w = q[2] * f, h = q[3] * f, X = Math.round((size - w) / 2), Y = Math.round((size - h) / 2);
    x.drawImage(im, q[0], q[1], q[2], q[3], X, Y, w, h);
    if (q.length > 4 && ci >= 0) {
      const t = soft(size), y = t._x;
      y.drawImage(c, 0, 0);
      y.globalCompositeOperation = 'multiply'; y.fillStyle = art.dye(ci); y.fillRect(0, 0, size, size);
      y.globalCompositeOperation = 'destination-in'; y.drawImage(im, q[4], q[5], q[2], q[3], X, Y, w, h);
      x.globalCompositeOperation = 'source-atop'; x.drawImage(t, 0, 0); x.globalCompositeOperation = 'source-over';
    }
    return c;
  };

  // ---------- Sols : carreaux de 8 × 8 tuiles, mis à l'échelle une fois par niveau de zoom ----------
  const tiles = new Map(); let tileZs = 0;
  art.mean = M.mean;
  // motif répété, à poser dans un repère fixé sur l'origine de la carte (px physiques)
  art.tile = function (kind, zs) {
    if (tileZs !== zs) { tiles.clear(); tileZs = zs; }
    let p = tiles.get(kind);
    if (p) return p;
    const src = sheets.get('g-' + kind); if (!src) return null;
    const nat = src.width / 512, s = Math.min(zs, nat);
    const c = mk(Math.max(8, Math.round(512 * s)), Math.max(4, Math.round(256 * s)));
    scaled(c2d(c), src, 0, 0, src.width, src.height, 0, 0, c.width, c.height);
    p = c.getContext('2d').createPattern(c, 'repeat');
    if (zs > s + 1e-6 && p.setTransform && typeof DOMMatrix !== 'undefined') p.setTransform(new DOMMatrix([zs / s, 0, 0, zs / s, 0, 0]));
    tiles.set(kind, p);
    return p;
  };
  // carreau d'eau courant : fondu entre deux images de la boucle, rafraîchi une douzaine de fois par seconde
  let wat = null, watT = -1, watZs = 0;
  art.water = function (zs, t, still) {
    const src = sheets.get('water'), [n, w, h, cols] = M.water, s = Math.min(zs, 2);
    if (!wat || watZs !== s) { wat = mk(Math.round(512 * s), Math.round(256 * s)); wat._x = wat.getContext('2d', { alpha: false }); wat._x.imageSmoothingEnabled = true; watZs = s; watT = -1; }
    const k = still ? 0 : Math.floor(t * 12) % (n * 1000);
    if (k !== watT) {
      watT = k;
      const p = still ? 0 : (k / 12) / 3.2 * n, a = Math.floor(p) % n, b = (a + 1) % n, f = p - Math.floor(p), x = wat._x;
      const put = i => x.drawImage(src, (i % cols) * w, Math.floor(i / cols) * h, w, h, 0, 0, wat.width, wat.height);
      x.globalAlpha = 1; put(a);
      if (f > 0.04) { x.globalAlpha = f; put(b); x.globalAlpha = 1; }
    }
    return wat;
  };
})(typeof globalThis !== 'undefined' ? (globalThis.R = globalThis.R || {}) : (window.R = window.R || {}));
