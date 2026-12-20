'use strict';
/* Sirocco : client (menus, commandes, tir, HUD). */
(function () {
  const S = SIM, $ = (id) => document.getElementById(id), WP = S.WP;
  const isTouch = matchMedia('(pointer:coarse)').matches || ('ontouchstart' in window && navigator.maxTouchPoints > 0);
  document.body.classList.add(isTouch ? 'touch-ui' : 'desk');
  const LS = (() => { try { return window.localStorage; } catch (e) { return null; } })();
  const set = Object.assign({ name: '', sens: 1, vol: 0.8, q: isTouch ? 1.25 : 1.5, aim: 1, voiceTeam: 1, left: 1, inv: 0 }, (() => { try { return JSON.parse(LS.getItem('sirocco') || '{}'); } catch (e) { return {}; } })());
  const save = () => { try { LS.setItem('sirocco', JSON.stringify(set)); } catch (e) { /* */ } };
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const q = new URLSearchParams(location.search);
  const roomParam = (q.get('room') || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 5);

  // ---------- état
  let game = null, net = null, peer = null, mode = 'menu', isHost = false, online = false, hostTimer = 0;
  const st = { id: 0, snaps: [], snap: null, roster: new Map(), inv: null, cur: 's', gk: 'he', armor: 0, kit: 0, tp: -1, alive: false, team: 'S', hp: 100, money: 800, phase: 'lobby', cfg: {}, prog: 0, joinTeam: null };
  const me = { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, onG: true, yaw: 0, pitch: 0, cr: 0 };
  const W = { fireCd: 0, reload: 0, reloadMax: 0, draw: 0, punch: 0, punchY: 0, spray: 0, lastShot: 0, scoped: 0, nadeHold: false, lastSlot: 's', semiHeld: false };
  const RS = new Map(); // état rendu des autres joueurs
  let specId = 0, deathT = 0, killerId = 0, specIdx = 0, shake = 0, flashA = 0, stepT = 0, lastSend = 0, bombBeepT = 0, lastHp = 100, wasOnG = true;

  // ---------- rendu
  REN.init($('c'), set.q);
  addEventListener('resize', () => REN.resize());

  // ---------- réseau local / distant
  function deliver(m) { try { handle(m); } catch (e) { console.error(e); } }
  function startLocalGame(cfg) {
    game = new S.Game(cfg);
    const cid = game.connect((m) => deliver(JSON.parse(JSON.stringify(m))), (m) => deliver(JSON.parse(JSON.stringify(m))));
    net = { send: (m) => game.msg(cid, m), sendU: (m) => game.msg(cid, m) };
    clearInterval(hostTimer);
    let last = performance.now();
    hostTimer = setInterval(() => { const now = performance.now(); let dt = (now - last) / 1000; last = now; dt = Math.min(dt, 0.25); while (dt > 0) { const s = Math.min(dt, 1 / 30); game.tick(s); dt -= s; } }, 1000 / 30);
  }
  function joinPayload() { return { t: 'join', name: set.name || 'Joueur', team: st.joinTeam, peer: peer ? peer.id : '' }; }

  function hostOnline() {
    SND.init(); isHost = true; online = true;
    startLocalGame(cfgFromUI());
    toast('Création de la partie…');
    NET.host(game, {
      ready: (code, p) => {
        peer = p; NET.Voice.init(p, SND.ctx); net.send(joinPayload());
        const link = location.origin + location.pathname + '?room=' + code;
        showLobby(code, link); toast('');
      },
      error: (e) => { toast('Connexion au serveur de mise en relation impossible (' + (e.type || e) + '). Tu peux jouer contre les bots.', 6000); leave(); },
    });
  }
  function solo() {
    SND.init(); isHost = true; online = false;
    startLocalGame(cfgFromUI());
    net.send(joinPayload());
    showLobby(null, null);
  }
  function joinOnline(code) {
    SND.init(); isHost = false; online = true; toast('Connexion à la partie ' + code + '…');
    peer = NET.join(code, {
      open: (p, n) => { net = n; NET.Voice.init(p, SND.ctx); net.send(joinPayload()); toast(''); },
      msg: (m) => deliver(m),
      close: () => { toast("L'hôte a quitté la partie.", 5000); leave(); },
      error: (e) => { toast(e.type === 'peer-unavailable' ? 'Partie introuvable : vérifie le lien, ou l\'hôte a fermé la partie.' : 'Connexion impossible (' + (e.type || 'erreur') + ').', 6000); leave(); },
    });
  }
  function leave() {
    clearInterval(hostTimer); hostTimer = 0;
    try { if (peer) peer.destroy(); } catch (e) { /* */ }
    peer = null; game = null; net = null; mode = 'menu'; st.id = 0; st.snaps = []; st.snap = null; st.phase = 'lobby';
    for (const r of RS.values()) REN.scene.remove(r.mesh); RS.clear(); REN.syncItems([]); REN.syncNades([]); REN.syncBomb(null, false); REN.clearRound();
    show('menu'); document.body.classList.remove('ingame', 'dead');
    if (document.pointerLockElement) document.exitPointerLock();
    NET.Voice.talk(false);
  }

  // ---------- messages du serveur
  function handle(m) {
    switch (m.t) {
      case 'hi': st.id = m.id; st.cfg = m.cfg || {}; break;
      case 'ro':
        st.roster = new Map(m.L.map(r => [r[0], { name: r[1], bot: !!r[2], peer: r[3] }])); st.cfg = m.cfg || st.cfg;
        if (peer) NET.Voice.setPeers(m.L.map(r => r[3]).filter(Boolean));
        if (mode === 'lobby') renderLobby();
        break;
      case 's': onSnap(m); break;
      case 'e': for (const ev of m.L) onEvent(ev); break;
      case 'inv': st.inv = m.inv; st.armor = m.armor; st.kit = m.kit; if (m.cur && m.cur !== st.cur) { st.cur = m.cur; W.draw = 0.5; W.reload = 0; W.scoped = 0; } if (!slotValid(st.cur)) st.cur = 'k'; buildSlots(); break;
      case 'tp': me.x = m.x; me.y = m.y; me.z = m.z; me.yaw = m.yaw; me.pitch = 0; me.vx = me.vz = me.vy = 0; st.tp = m.tp; W.punch = W.punchY = 0; break;
      case 'bought': SND.buy(); break;
    }
  }
  function onSnap(m) {
    const now = performance.now();
    st.snaps.push({ t: now, m }); if (st.snaps.length > 40) st.snaps.shift();
    const prev = st.phase; st.snap = m; st.phase = m.ph;
    const mine = m.P.find(p => p[0] === st.id);
    if (mine) {
      const team = mine[1] === 1 ? 'T' : mine[1] === 2 ? 'CT' : 'S';
      if (team !== st.team) { st.team = team; buildSlots(); }
      const wasAlive = st.alive; st.alive = !!mine[2]; st.hp = mine[10]; st.armor = mine[11]; st.money = mine[12]; st.prog = mine[16];
      if (wasAlive && !st.alive) { deathT = 2.5; W.scoped = 0; NET.Voice.applyMute(); }
      if (!wasAlive && st.alive) { RS.forEach(r => { r.dead = false; }); }
    }
    if (prev === 'lobby' && m.ph !== 'lobby') enterGame();
    if (mode === 'lobby') renderLobbyTeams();
  }
  function enterGame() {
    mode = 'game'; show('hud'); document.body.classList.add('ingame');
    if (isTouch) goFullscreen();
  }

  // ---------- événements de jeu
  const nameOf = (id) => (st.roster.get(id) || {}).name || '?';
  const teamOf = (id) => { const p = st.snap && st.snap.P.find(x => x[0] === id); return p ? (p[1] === 1 ? 'T' : p[1] === 2 ? 'CT' : 'S') : 'S'; };
  function posOf(id) { const r = RS.get(id); if (r) return [r.x, r.y + 1.4, r.z]; if (id === st.id) return [me.x, me.y + 1.5, me.z]; return null; }
  function onEvent(ev) {
    switch (ev.t) {
      case 'sh': {
        if (ev.id === st.id) break;
        const w = WP[S.WIDS[ev.w]] || WP.glock;
        if (w.melee) { SND.knife(ev.o); break; }
        SND.shot(w.snd, ev.o);
        const r = RS.get(ev.id); if (r) { r.flashT = 0.05; }
        if (ev.e && ev.e.length) {
          const from = r ? gunTip(r) : ev.o;
          if (Math.random() < 0.6) REN.tracer(from, ev.e[0]);
          if (!ev.h) for (const e of ev.e.slice(0, 3)) REN.puff(e, 0xd8c09a, 0.4, 0.3, 0.4);
        }
        break;
      }
      case 'hit': {
        if (ev.v === st.id) {
          SND.hurt(); hurtFx(ev.d); if (ev.a && ev.a !== st.id) dmgIndicator(ev.x, ev.z);
          if (ev.p === 'h' && ev.a) SND.dink();
        } else {
          const p = posOf(ev.v); if (p && ev.a !== st.id) { REN.blood([p[0], p[1] - 0.2, p[2]]); SND.hit(p); }
        }
        break;
      }
      case 'k': {
        addFeed(ev);
        if (ev.v === st.id) { killerId = ev.a; deathT = 2.5; const kn = ev.a && ev.a !== st.id ? nameOf(ev.a) : ''; center(kn ? 'Éliminé par ' + kn : 'Éliminé', ev.hs ? 'Dans la tête' : '', 2500); }
        if (ev.a === st.id && ev.v !== st.id) { SND.hitmark(); }
        const r = RS.get(ev.v); if (r) r.dead = true;
        break;
      }
      case 'rs': REN.clearRound(); W.scoped = 0; W.punch = W.punchY = 0; W.spray = 0; flashA = 0; center('Manche ' + ev.rd, st.team === 'S' ? 'Tu regardes la partie' : (st.team === 'T' ? 'Rebelles : posez la bombe sur A ou B' : "Unité : protégez les sites A et B"), 3000); if (isTouch && canBuyLocal()) hint('Touche $ pour acheter', 3000); for (const r of RS.values()) r.dead = false; break;
      case 'go': SND.say('Allez, allez, allez !'); break;
      case 're': {
        const msg = ev.w === 'T' ? 'Les Rebelles gagnent la manche' : "L'Unité gagne la manche";
        const why = { elim: 'Équipe adverse éliminée', bomb: 'La bombe a explosé', defuse: 'Bombe désamorcée', time: 'Temps écoulé' }[ev.r] || '';
        center(msg, why, 4500); SND.say(ev.w === 'T' ? 'Les Rebelles gagnent.' : "L'Unité gagne.");
        break;
      }
      case 'mo': setTimeout(() => { showScore(true); }, 1200); setTimeout(() => { $('score').classList.add('hide'); }, 13500); center(ev.w === 'T' ? 'Victoire des Rebelles' : "Victoire de l'Unité", 'Nouvelle partie dans quelques secondes', 8000); break;
      case 'bpl': center('La bombe est posée', 'Site ' + ev.site, 3000); SND.say('La bombe est posée.'); bombBeepT = 0; break;
      case 'bdf': center('Bombe désamorcée', nameOf(ev.id), 3000); SND.say('Bombe désamorcée.'); break;
      case 'bx': REN.explosion([ev.x, 0.5, ev.z], true); SND.explode([ev.x, 0, ev.z], true); { const d = Math.hypot(me.x - ev.x, me.z - ev.z); shake = Math.max(shake, Math.max(0.2, 1.2 - d / 60)); } break;
      case 'bd': if (st.team === 'T') hint('La bombe est au sol', 2500); break;
      case 'bp': if (ev.id === st.id) { hint('Tu portes la bombe : pose-la sur A ou B', 3500); SND.pickup(); buildSlots(); } break;
      case 'he': REN.explosion([ev.x, ev.y, ev.z], false); SND.explode([ev.x, ev.y, ev.z]); { const d = Math.hypot(me.x - ev.x, me.z - ev.z); if (d < 18) shake = Math.max(shake, 0.6 * (1 - d / 18)); } break;
      case 'fl': flashEv(ev); break;
      case 'smk': REN.smoke(ev.x, ev.z, 18); SND.smoke([ev.x, 0, ev.z]); break;
      case 'nb': SND.bounce([ev.x, 0.2, ev.z]); break;
      case 'nt': if (ev.id !== st.id) { const p = posOf(ev.id); if (p) SND.knife(p); } break;
      case 'pk': if (ev.id === st.id) SND.pickup(); break;
      case 'pl0': case 'df0': { const p = posOf(ev.id); if (p) SND.plant(); break; }
      case 'msg': addFeedText(ev.m); break;
      case 'chat': addFeedText(nameOf(ev.id) + ' : ' + ev.m); break;
    }
  }

  // ---------- armes du joueur
  function slotValid(s) { const i = st.inv; if (!i) return s === 'k'; return s === 'k' || (s === 'p' && !!i.p) || (s === 's' && !!i.s) || (s === 'g' && (i.he || i.fl || i.sm) > 0) || (s === 'b' && !!i.bomb); }
  function curWid() {
    const i = st.inv; if (!i) return 'knife';
    if (st.cur === 'p' && i.p) return i.p.w; if (st.cur === 's' && i.s) return i.s.w;
    if (st.cur === 'g') { if (!(i[st.gk] > 0)) st.gk = i.he ? 'he' : i.fl ? 'fl' : i.sm ? 'sm' : 'he'; return i[st.gk] > 0 ? st.gk : 'knife'; }
    if (st.cur === 'b' && i.bomb) return 'bomb'; return 'knife';
  }
  function curSlotObj() { const i = st.inv; if (!i) return null; return st.cur === 'p' ? i.p : st.cur === 's' ? i.s : null; }
  function selectSlot(s) {
    if (s === 'g' && st.cur === 'g' && st.inv) { const ks = ['he', 'fl', 'sm'].filter(k => st.inv[k] > 0); if (ks.length > 1) { st.gk = ks[(ks.indexOf(st.gk) + 1) % ks.length]; buildSlots(); SND.draw(); } return; }
    if (!slotValid(s) || s === st.cur) return;
    W.lastSlot = st.cur; st.cur = s; W.draw = 0.45; W.reload = 0; W.scoped = 0; W.nadeHold = false; SND.draw(); buildSlots();
  }
  function startReload() {
    const s = curSlotObj(); if (!s || W.reload > 0) return; const w = WP[s.w];
    if (s.mag >= w.mag || s.res <= 0) return;
    W.reload = w.rl; W.reloadMax = w.rl; W.scoped = 0; SND.reload();
  }
  function finishReload() {
    const s = curSlotObj(); if (!s) return; const w = WP[s.w], take = Math.min(w.mag - s.mag, s.res); s.mag += take; s.res -= take; net && net.send({ t: 'reload' });
  }
  const canShootPhase = () => st.phase === 'live' || st.phase === 'post' || st.phase === 'over';
  function eyeY() { return me.y + (me.cr ? S.EYE_CR : S.EYE); }
  function tryFire(edge) {
    if (!st.alive || W.draw > 0 || !canShootPhase() || $('buy').classList.contains('hide') === false) return;
    const wid = curWid(), w = WP[wid];
    if (w.cls === 'nade') { if (edge) W.nadeHold = true; return; }
    if (w.cls === 'bomb') return;
    if (W.fireCd > 0) return;
    if (!w.melee && !w.auto && !edge) { if (!isTouch || W.semiHeld < w.rate * 1.7) return; }
    if (w.melee) return meleeSwing(wid, w);
    const s = curSlotObj(); if (!s) return;
    if (W.reload > 0) return;
    if (s.mag <= 0) { if (edge) SND.empty(); startReload(); W.fireCd = 0.25; return; }
    s.mag--; W.fireCd = w.rate; W.semiHeld = 0;
    const speed = Math.hypot(me.vx, me.vz);
    let sp = (w.scope ? (W.scoped ? w.ssp : w.sp) : w.sp) + w.msp * Math.min(1, speed / 5.2) + (me.onG ? 0 : 0.12) + W.spray * (w.rc || 0) * 0.3;
    if (me.cr) sp *= 0.75; if (isTouch) sp *= 0.85; if (W.spray === 0 && speed < 1.2) sp *= 0.5;
    const yaw = me.yaw + W.punchY, pitch = me.pitch + W.punch;
    const base = S.dirOf(yaw, pitch), o = [me.x, eyeY(), me.z];
    const dirs = []; for (let i = 0; i < (w.pel || 1); i++) dirs.push(S.spreadDir(base, sp));
    const hits = [], ends = []; let anyHit = false, head = false;
    for (const d of dirs) {
      const wr = S.rayWorld(o[0], o[1], o[2], d[0], d[1], d[2], 150);
      let best = null, bid = 0;
      for (const [id, r] of RS) {
        if (r.dead || !r.alive || r.team === st.team) continue;
        const hit = S.rayPlayer(o[0], o[1], o[2], d[0], d[1], d[2], r, best ? best.t : wr.t);
        if (hit) { best = hit; bid = id; }
      }
      const t = best ? best.t : wr.t, end = [o[0] + d[0] * t, o[1] + d[1] * t, o[2] + d[2] * t];
      ends.push(end.map(v => Math.round(v * 100) / 100));
      if (best) { hits.push([bid, best.part, Math.round(best.t * 10) / 10]); anyHit = true; if (best.part === 'h') head = true; REN.blood(end); }
      else if (wr.n) REN.impact(end, wr.n);
    }
    net.send({ t: 'fire', w: wid, hits, o: o.map(v => Math.round(v * 100) / 100), e: ends, hp: anyHit ? 1 : 0 });
    SND.shot(w.snd, null); REN.viewKick(w.cls === 'sniper' || w.cls === 'shotgun' ? 1.2 : w.cls === 'pistol' ? 0.6 : 0.4);
    if (Math.random() < 0.5 || w.cls === 'sniper') REN.tracer(muzzleWorld(), ends[0]);
    if (anyHit) { SND.hitmark(); if (head) SND.dink(); }
    // recul
    W.punch += (w.rc || 0) * (1 + 0.1 * Math.min(W.spray, 10)) * (isTouch ? 0.8 : 1);
    if (W.spray > 4) W.punchY += (Math.random() - 0.5) * (w.rc || 0) * 1.2;
    W.spray++; W.lastShot = performance.now();
    if (w.scope && W.scoped) { W.scoped = 0; W.rescope = w.rate * 0.95; }
    if (s.mag === 0 && s.res > 0) setTimeout(() => { if (curSlotObj() === s && s.mag === 0) startReload(); }, 250);
  }
  function meleeSwing(wid, w) {
    W.fireCd = w.rate; SND.knife(null); REN.viewKick(0.8);
    const d = S.dirOf(me.yaw, me.pitch), o = [me.x, eyeY(), me.z]; const hits = [];
    for (const [id, r] of RS) {
      if (r.dead || !r.alive || r.team === st.team) continue;
      const h = S.rayPlayer(o[0], o[1], o[2], d[0], d[1], d[2], r, w.range) || S.rayPlayer(o[0], o[1] - 0.4, o[2], d[0], d[1], d[2], r, w.range);
      if (h) { hits.push([id, h.part, Math.round(h.t * 10) / 10]); REN.blood([o[0] + d[0] * h.t, o[1] + d[1] * h.t, o[2] + d[2] * h.t]); SND.hit(null); break; }
    }
    net.send({ t: 'fire', w: wid, hits, o, e: [[o[0] + d[0], o[1] + d[1], o[2] + d[2]]] });
  }
  function releaseNade() {
    if (!W.nadeHold) return; W.nadeHold = false;
    const k = curWid(); if (!['he', 'fl', 'sm'].includes(k) || !st.alive || !canShootPhase()) return;
    const d = S.dirOf(me.yaw, me.pitch + 0.12), sp = 15;
    net.send({ t: 'nade', k, o: [me.x, eyeY() - 0.1, me.z], v: [d[0] * sp + me.vx * 0.6, d[1] * sp + 2, d[2] * sp + me.vz * 0.6] });
    st.inv[k]--; SND.knife(null); REN.viewKick(0.8);
    if (!slotValid('g')) selectSlot(slotValid(W.lastSlot) && W.lastSlot !== 'g' ? W.lastSlot : (st.inv.p ? 'p' : 's')); else buildSlots();
  }
  function muzzleWorld() {
    const f = S.dirOf(me.yaw, me.pitch), r = [Math.cos(me.yaw), 0, -Math.sin(me.yaw)];
    return [me.x + f[0] * 0.6 + r[0] * 0.15, eyeY() - 0.12 + f[1] * 0.6, me.z + f[2] * 0.6 + r[2] * 0.15];
  }
  function gunTip(r) { const f = S.dirOf(r.yaw, r.pitch), rr = [Math.cos(r.yaw), 0, -Math.sin(r.yaw)]; return [r.x + f[0] * 0.9 + rr[0] * 0.1, r.y + (r.cr ? 0.95 : 1.38) + f[1] * 0.9, r.z + f[2] * 0.9 + rr[2] * 0.1]; }

  // ---------- commandes
  const IN = { fwd: 0, str: 0, lookDX: 0, lookDY: 0, fire: false, fireEdge: false, jump: false, walk: false, use: false, keys: {} };
  function setUse(on) { if (IN.use === on) return; IN.use = on; net && net.send({ t: 'use', on }); }
  // clavier / souris
  addEventListener('keydown', (e) => {
    if (mode !== 'game' || e.target.tagName === 'INPUT') return;
    const k = e.code; IN.keys[k] = true;
    if (k === 'Tab') { e.preventDefault(); showScore(false); }
    if (e.repeat) return;
    if (k === 'Space') IN.jump = true;
    if (k === 'KeyR') startReload();
    if (k === 'KeyE') setUse(true);
    if (k === 'KeyB') toggleBuy();
    if (k === 'KeyG') net.send({ t: 'drop' });
    if (k === 'Digit1') selectSlot('p'); if (k === 'Digit2') selectSlot('s'); if (k === 'Digit3') selectSlot('k'); if (k === 'Digit4') selectSlot('g'); if (k === 'Digit5') selectSlot('b');
    if (k === 'KeyQ') selectSlot(W.lastSlot);
    if (k === 'KeyV') micDown();
    if (k === 'ControlLeft' || k === 'KeyC') me.cr = 1;
    if (k === 'Escape' && !document.pointerLockElement) togglePause();
  });
  addEventListener('keyup', (e) => {
    const k = e.code; IN.keys[k] = false;
    if (k === 'Tab') $('score').classList.add('hide');
    if (k === 'KeyE') setUse(false);
    if (k === 'KeyV') micUp();
    if (k === 'ControlLeft' || k === 'KeyC') me.cr = 0;
  });
  addEventListener('blur', () => { IN.keys = {}; IN.fire = false; setUse(false); micUp(); });
  const cv = $('c');
  cv.addEventListener('mousedown', (e) => {
    if (mode !== 'game' || isTouch) return;
    if (!document.pointerLockElement) { cv.requestPointerLock && cv.requestPointerLock(); return; }
    if (e.button === 0) { IN.fire = true; IN.fireEdge = true; }
    if (e.button === 2) toggleScope();
  });
  addEventListener('mouseup', (e) => { if (e.button === 0) { IN.fire = false; releaseNade(); } });
  addEventListener('contextmenu', (e) => e.preventDefault());
  addEventListener('mousemove', (e) => { if (document.pointerLockElement === cv) { IN.lookDX += e.movementX; IN.lookDY += e.movementY; } });
  document.addEventListener('pointerlockchange', () => { if (!document.pointerLockElement && mode === 'game' && !isTouch && $('buy').classList.contains('hide')) { /* la souris est libérée */ } });
  addEventListener('wheel', (e) => { if (mode !== 'game') return; const order = ['p', 's', 'k', 'g', 'b'].filter(slotValid); const i = order.indexOf(st.cur); if (order.length) selectSlot(order[(i + (e.deltaY > 0 ? 1 : -1) + order.length) % order.length]); });

  // tactile
  const touches = new Map(); const joy = $('joy'), joyKnob = joy.querySelector('i');
  let joyVec = [0, 0];
  function onTouchStart(e) {
    if (mode !== 'game') return;
    NET.Voice.resume();
    for (const t of e.changedTouches) {
      const el = t.target.closest ? t.target.closest('button, .ov, #slots') : null;
      if (el && el.closest('.ov')) continue;
      if (el && el.id === 'bFire' || el && el.id === 'bFireL') { touches.set(t.identifier, { role: 'fire', x: t.clientX, y: t.clientY }); IN.fire = true; IN.fireEdge = true; el.classList.add('on'); e.preventDefault(); continue; }
      if (el) continue; // autres boutons : gérés par leurs propres écouteurs
      e.preventDefault();
      if (t.clientX < innerWidth * 0.42) {
        touches.set(t.identifier, { role: 'move', x0: t.clientX, y0: t.clientY });
        joy.style.display = 'block'; joy.style.left = t.clientX + 'px'; joy.style.top = t.clientY + 'px'; joyKnob.style.transform = '';
      } else touches.set(t.identifier, { role: 'look', x: t.clientX, y: t.clientY });
    }
  }
  function onTouchMove(e) {
    if (mode !== 'game') return;
    for (const t of e.changedTouches) {
      const s = touches.get(t.identifier); if (!s) continue; e.preventDefault();
      if (s.role === 'move') {
        let dx = t.clientX - s.x0, dy = t.clientY - s.y0; const R = 55, l = Math.hypot(dx, dy);
        if (l > R) { s.x0 += dx * (1 - R / l); s.y0 += dy * (1 - R / l); dx = t.clientX - s.x0; dy = t.clientY - s.y0; joy.style.left = s.x0 + 'px'; joy.style.top = s.y0 + 'px'; }
        joyVec = [dx / R, dy / R]; joyKnob.style.transform = `translate(${dx}px,${dy}px)`;
      } else { IN.lookDX += t.clientX - s.x; IN.lookDY += t.clientY - s.y; s.x = t.clientX; s.y = t.clientY; }
    }
  }
  function onTouchEnd(e) {
    for (const t of e.changedTouches) {
      const s = touches.get(t.identifier); if (!s) continue; touches.delete(t.identifier);
      if (s.role === 'move') { joyVec = [0, 0]; joy.style.display = 'none'; }
      if (s.role === 'fire') { if (![...touches.values()].some(x => x.role === 'fire')) { IN.fire = false; releaseNade(); $('bFire').classList.remove('on'); $('bFireL').classList.remove('on'); } }
    }
  }
  document.addEventListener('touchstart', onTouchStart, { passive: false });
  document.addEventListener('touchmove', onTouchMove, { passive: false });
  document.addEventListener('touchend', onTouchEnd); document.addEventListener('touchcancel', onTouchEnd);
  const press = (id, down, up) => { const el = $(id); el.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); down && down(e); }); if (up) { el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up); el.addEventListener('pointerleave', up); } };
  press('bJump', () => { IN.jump = true; });
  press('bCrouch', () => { me.cr = me.cr ? 0 : 1; $('bCrouch').classList.toggle('on', !!me.cr); });
  press('bReload', () => startReload());
  press('bScope', () => toggleScope());
  press('bUse', () => setUse(true), () => setUse(false));
  press('bBuy', () => toggleBuy());
  press('bScore', () => showScore(false), () => { if (isTouch) setTimeout(() => $('score').classList.add('hide'), 1500); });
  press('bMenu', () => togglePause());
  press('bSpecNext', () => { specIdx++; });
  let micT = 0, micLatched = false, micPressed = false;
  async function micDown() {
    micT = performance.now(); micPressed = true;
    if (!peer) { micPressed = false; toast('Le micro sert en partie en ligne.', 2000); return; }
    if (micLatched) { micLatched = false; micPressed = false; NET.Voice.talk(false); updMic(); return; }
    if (!NET.Voice.mic) {
      const ok = await NET.Voice.enableMic();
      if (!ok) { micPressed = false; toast('Micro refusé : autorise-le dans le navigateur.', 3500); return; }
      if (!micPressed) { toast('Micro prêt : maintiens le bouton pour parler', 2500); return; }
    }
    NET.Voice.talk(true); updMic();
  }
  function micUp() {
    if (!micPressed) return; micPressed = false;
    if (!NET.Voice.on) return;
    if (isTouch && performance.now() - micT < 260 && !micLatched) { micLatched = true; updMic(); return; }
    if (micLatched) return;
    NET.Voice.talk(false); updMic();
  }
  function updMic() { $('bMic').classList.toggle('live', NET.Voice.on && !micLatched); $('bMic').classList.toggle('latched', micLatched); }
  press('bMic', micDown, micUp);
  function toggleScope() { const w = WP[curWid()]; if (!w.scope || W.reload > 0) return; W.scoped = W.scoped ? 0 : 1; W.rescope = 0; }

  // ---------- boutique
  const BUY = [
    ['Pistolets', ['glock', 'usp', 'deagle']],
    ['Mitraillette et pompe', ['smg', 'pump']],
    ['Fusils', ['ak', 'm4', 'awp']],
    ['Équipement', ['vest', 'vesthelm', 'kit']],
    ['Grenades', ['he', 'fl', 'sm']],
  ];
  const itemInfo = (it) => WP[it] && WP[it].price ? WP[it] : S.GEAR[it];
  function canBuyLocal() { return st.alive && (st.phase === 'freeze' || (st.phase === 'live' && st.snap && S.ROUND - st.snap.tm < S.BUY_T)) && S.zoneAt(me.x, me.z) === (st.team === 'T' ? 1 : 2); }
  function renderBuy() {
    $('buyMoney').textContent = '$' + st.money;
    $('buyGrid').innerHTML = BUY.map(([cat, list]) => '<div class="buycol"><h4>' + cat + '</h4>' + list.filter(it => { const i = itemInfo(it); return !i.team || i.team === st.team; }).map(it => { const i = itemInfo(it); return `<button data-buy="${it}" ${i.price > st.money ? 'disabled' : ''}>${esc(i.n)}<span>$${i.price}</span></button>`; }).join('') + '</div>').join('');
    const rifle = st.team === 'T' ? 'ak' : 'm4';
    const quick = [[`${WP[rifle].n} + casque`, [rifle, 'vesthelm']], ['SMG + gilet', ['smg', 'vest']], ['Grenades', ['he', 'fl', 'sm']]];
    $('quick').innerHTML = quick.map((q, i) => `<button data-quick="${i}" class="${i === 0 ? 'pri' : ''}">${esc(q[0])}</button>`).join('');
    $('quick').onclick = (e) => { const b = e.target.closest('[data-quick]'); if (!b) return; for (const it of quick[+b.dataset.quick][1]) net.send({ t: 'buy', it }); setTimeout(renderBuy, 150); };
  }
  $('buyGrid').addEventListener('click', (e) => { const b = e.target.closest('[data-buy]'); if (!b) return; net.send({ t: 'buy', it: b.dataset.buy }); setTimeout(renderBuy, 150); });
  function toggleBuy() {
    const el = $('buy');
    if (el.classList.contains('hide')) { if (!canBuyLocal()) { hint(st.alive ? 'Achats possibles dans ta zone de départ, en début de manche' : 'Tu es éliminé', 2000); return; } renderBuy(); el.classList.remove('hide'); if (document.pointerLockElement) document.exitPointerLock(); }
    else el.classList.add('hide');
  }
  $('bBuyClose').onclick = () => $('buy').classList.add('hide');

  // ---------- tableau des scores
  function showScore(final) {
    if (!st.snap) return;
    const rows = st.snap.P.map(p => ({ id: p[0], team: p[1] === 1 ? 'T' : p[1] === 2 ? 'CT' : 'S', alive: p[2], k: p[13], d: p[14], money: p[12], f: p[8] }));
    const tbl = (team, title) => {
      const list = rows.filter(r => r.team === team).sort((a, b) => b.k - a.k || a.d - b.d);
      return `<h2 style="color:var(--${team === 'T' ? 't' : 'ct'})">${title} · ${st.snap.sc[team === 'T' ? 0 : 1]}</h2><table class="sb"><tr><th>Joueur</th><th class="n">Tués</th><th class="n">Morts</th><th class="n">Argent</th></tr>` +
        list.map(r => { const ro = st.roster.get(r.id) || {}; return `<tr class="${r.alive ? '' : 'dead'} ${r.id === st.id ? 'me' : ''}"><td>${esc(ro.name || '?')}${ro.bot ? ' <span class="tiny">bot</span>' : ''}${r.f & 4 && (team === st.team) ? ' <span class="tiny" style="color:var(--red)">bombe</span>' : ''}${r.f & 2 ? ' <span class="tiny" style="color:var(--green)">parle</span>' : ''}</td><td class="n">${r.k}</td><td class="n">${r.d}</td><td class="n">${team === st.team ? '$' + r.money : ''}</td></tr>`; }).join('') + '</table>';
    };
    const specs = rows.filter(r => r.team === 'S').map(r => esc(nameOf(r.id))).join(', ');
    $('scoreBody').innerHTML = (final ? '<h2>Fin de la partie</h2>' : `<div class="tiny" style="margin-bottom:6px">Manche ${st.snap.rd} · premier à ${st.cfg.win || 8}</div>`) + tbl('T', 'Rebelles') + tbl('CT', 'Unité') + (specs ? `<div class="tiny">Spectateurs : ${specs}</div>` : '') + (isTouch ? '<div class="row" style="margin-top:8px"><button id="bScoreClose" class="tap">Fermer</button></div>' : '');
    $('score').classList.remove('hide');
    const c = $('bScoreClose'); if (c) c.onclick = () => $('score').classList.add('hide');
  }

  // ---------- effets d'interface
  let centerT = 0, hintT = 0, toastT = 0;
  function center(a, b, ms) { $('c1').textContent = a; $('c2').textContent = b || ''; centerT = performance.now() + (ms || 2500); $('center').style.opacity = 1; }
  function hint(t, ms) { const h = $('hint'); h.textContent = t; h.classList.remove('hide'); hintT = performance.now() + (ms || 2000); }
  function toast(t, ms) { const el = $('toast'); if (!t) { el.classList.add('hide'); return; } el.textContent = t; el.classList.remove('hide'); clearTimeout(toastT); toastT = setTimeout(() => el.classList.add('hide'), ms || 4000); }
  function hurtFx(d) { const el = $('hurt'); el.style.transition = 'none'; el.style.opacity = Math.min(1, 0.3 + d / 60); requestAnimationFrame(() => { el.style.transition = 'opacity .6s'; el.style.opacity = 0; }); }
  function dmgIndicator(x, z) {
    const a = S.angDiff(me.yaw, S.yawTo(x - me.x, z - me.z)); const b = document.createElement('b'); b.style.transform = `rotate(${-a}rad)`; b.style.transition = 'opacity 1.2s'; $('dmg').appendChild(b);
    requestAnimationFrame(() => { b.style.opacity = 0; }); setTimeout(() => b.remove(), 1300);
  }
  function flashEv(ev) {
    SND.flash([ev.x, ev.y, ev.z]);
    if (!st.alive) return;
    const dx = ev.x - me.x, dy = ev.y - eyeY(), dz = ev.z - me.z, d = Math.hypot(dx, dy, dz); if (d > 28) return;
    const r = S.rayWorld(me.x, eyeY(), me.z, dx / d, dy / d, dz / d, d); if (r.t < d - 0.4) return;
    const face = Math.abs(S.angDiff(me.yaw, S.yawTo(dx, dz)));
    const k = (1 - d / 28) * (face < 0.9 ? 1 : face < 1.8 ? 0.45 : 0.15);
    flashA = Math.max(flashA, Math.min(1, k * 3.4)); if (k > 0.3) SND.ring(1.6 * k);
  }
  const feed = [];
  function addFeed(ev) {
    const w = WP[S.WIDS[ev.w]] || {}; const at = ev.a ? teamOf(ev.a) : '', vt = teamOf(ev.v);
    const html = (ev.a && ev.a !== ev.v ? `<span class="${at}">${esc(nameOf(ev.a))}</span>` : '') + `<span class="w">${esc(ev.w >= 0 ? (w.n || '') : '')}${ev.hs ? ' · tête' : ''}</span><span class="${vt}">${esc(nameOf(ev.v))}</span>`;
    pushFeed(html, ev.a === st.id || ev.v === st.id);
  }
  function addFeedText(t) { pushFeed(`<span class="w">${esc(t)}</span>`, false); }
  function pushFeed(html, mine) { feed.push({ html, mine, t: performance.now() }); if (feed.length > 5) feed.shift(); renderFeed(); }
  function renderFeed() { $('feed').innerHTML = feed.map(f => `<div class="${f.mine ? 'me' : ''}">${f.html}</div>`).join(''); }

  // barre d'armes
  function buildSlots() {
    const i = st.inv; const el = $('slots');
    if (!i) { el.innerHTML = ''; return; }
    const L = [];
    if (i.p) L.push(['p', WP[i.p.w].n]); if (i.s) L.push(['s', WP[i.s.w].n]); L.push(['k', 'Couteau']);
    const nk = ['he', 'fl', 'sm'].filter(k => i[k] > 0); if (nk.length) L.push(['g', (st.cur === 'g' ? WP[st.gk].n : WP[nk[0]].n) + (nk.length > 1 || i.fl > 1 ? ' +' : '')]);
    if (i.bomb) L.push(['b', 'Bombe']);
    el.innerHTML = L.map(([s, n]) => `<button class="${s === st.cur ? 'cur' : ''}" data-slot="${s}">${esc(n)}${s === st.cur && (s === 'p' || s === 's') ? '<b class="am" id="slotAm"></b>' : ''}</button>`).join('');
    hudCache.slotAm = null;
  }
  $('slots').addEventListener('pointerdown', (e) => { const b = e.target.closest('[data-slot]'); if (!b) return; e.preventDefault(); selectSlot(b.dataset.slot); });
  $('slots').addEventListener('dblclick', () => net && net.send({ t: 'drop' }));

  // radar
  const radarBG = document.createElement('canvas'); radarBG.width = S.W * 8; radarBG.height = S.H * 8;
  (() => {
    const g = radarBG.getContext('2d');
    for (let z = 0; z < S.H; z++) for (let x = 0; x < S.W; x++) {
      const v = S.grid[S.ix(x, z)], zn = S.zone[S.ix(x, z)];
      g.fillStyle = v === 1 ? 'rgba(30,20,10,0.85)' : v ? '#7a5a36' : zn === 3 || zn === 4 ? '#c9a77c' : '#b8956a'; g.fillRect(x * 8, z * 8, 8, 8);
    }
    g.fillStyle = '#5a1810'; g.font = 'bold 40px "Chakra Petch",sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('A', 40 * 8, 6.5 * 8); g.fillText('B', 7 * 8, 6.5 * 8);
  })();
  const rctx = $('radar').getContext('2d');
  const seenEnemy = new Map();
  function drawRadar(cx, cz, yaw) {
    const g = rctx, Rr = 128, sc = 2.6 * 2; // px par mètre (canevas 256)
    g.clearRect(0, 0, 256, 256); g.save(); g.beginPath(); g.arc(128, 128, Rr - 2, 0, 7); g.clip();
    g.translate(128, 128); g.rotate(yaw);
    g.drawImage(radarBG, -cx * sc, -cz * sc, S.W * S.TILE * sc, S.H * S.TILE * sc);
    const dot = (x, z, col, r) => { g.fillStyle = col; g.beginPath(); g.arc((x - cx) * sc, (z - cz) * sc, r, 0, 7); g.fill(); };
    const now = performance.now();
    for (const [id, r] of RS) {
      if (!r.alive || r.dead) continue;
      if (r.team === st.team) dot(r.x, r.z, r.team === 'T' ? '#e8a23a' : '#4aa3ff', 7);
      else if (seenEnemy.get(id) > now) dot(r.x, r.z, '#ff3b2f', 7);
    }
    const b = st.snap && st.snap.b;
    if (b && (b[0] === 2 || b[0] === 3) && (st.team === 'T' || b[0] === 3)) { g.fillStyle = b[0] === 3 && (now % 600 < 300) ? '#ff2020' : '#c03020'; g.fillRect((b[1] - cx) * sc - 7, (b[2] - cz) * sc - 7, 14, 14); }
    g.restore();
    g.fillStyle = '#fff'; g.beginPath(); g.moveTo(128, 116); g.lineTo(137, 138); g.lineTo(128, 133); g.lineTo(119, 138); g.closePath(); g.fill();
  }

  // ---------- boucle
  let lastT = performance.now(), fpsAcc = 0, fpsN = 0, radarT = 0, hudT = 0, spotT = 0;
  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min(0.05, (now - lastT) / 1000); lastT = now;
    if (mode === 'game') gameFrame(dt, now);
    else menuFrame(now);
    REN.updateFx(dt);
    fpsAcc += dt; fpsN++;
  }
  function menuFrame(now) {
    const t = now / 1000 * 0.05, cx = S.W * S.TILE / 2, cz = S.H * S.TILE / 2;
    REN.setCam(cx + Math.cos(t) * 46, 26, cz + Math.sin(t) * 40, Math.atan2(-(cx - (cx + Math.cos(t) * 46)), -(cz - (cz + Math.sin(t) * 40))), -0.5, 60);
    syncOthers(0.016, now);
    REN.render(false);
  }
  function gameFrame(dt, now) {
    // visée
    const sensBase = 0.0042 * set.sens * (isTouch ? 1.15 : 0.55) * (W.scoped ? 0.35 : 1);
    let assist = 1;
    if (isTouch && set.aim && st.alive) assist = aimAssist();
    me.yaw -= IN.lookDX * sensBase * assist; me.pitch -= IN.lookDY * sensBase * assist * (set.inv ? -1 : 1);
    me.pitch = Math.max(-1.5, Math.min(1.5, me.pitch));
    const ldx = IN.lookDX, ldy = IN.lookDY; IN.lookDX = IN.lookDY = 0;

    const wid = curWid(), w = WP[wid];
    W.fireCd -= dt; W.semiHeld += IN.fire ? dt : 0; if (!IN.fire) W.semiHeld = 0;
    if (W.draw > 0) W.draw -= dt;
    if (W.reload > 0) { W.reload -= dt; if (W.reload <= 0) finishReload(); }
    if (W.rescope > 0) { W.rescope -= dt; if (W.rescope <= 0 && WP[curWid()].scope && IN.fire === false) W.scoped = isTouch ? 1 : W.scoped; }
    const firingRecent = now - W.lastShot < (w.rate || 0.1) * 1000 * 1.3;
    if (!firingRecent) { W.punch -= W.punch * Math.min(1, dt * 6); W.punchY -= W.punchY * Math.min(1, dt * 6); if (now - W.lastShot > 300) W.spray = 0; }

    if (st.alive) {
      // déplacement
      let fwd = 0, str = 0, walk = false;
      if (isTouch) { const l = Math.hypot(joyVec[0], joyVec[1]); if (l > 0.12) { fwd = -joyVec[1]; str = joyVec[0]; if (l < 0.6) walk = true; else { fwd /= l; str /= l; } } }
      else { const k = IN.keys; fwd = (k.KeyW || k.ArrowUp ? 1 : 0) - (k.KeyS || k.ArrowDown ? 1 : 0); str = (k.KeyD || k.ArrowRight ? 1 : 0) - (k.KeyA || k.ArrowLeft ? 1 : 0); walk = !!(k.ShiftLeft || k.ShiftRight); }
      const frozen = st.phase === 'freeze' || IN.use && (st.prog > 0);
      const fx = -Math.sin(me.yaw), fz = -Math.cos(me.yaw), rx = Math.cos(me.yaw), rz = -Math.sin(me.yaw);
      let wx = fx * fwd + rx * str, wz = fz * fwd + rz * str;
      if (frozen) { wx = wz = 0; }
      const sp = S.BASE_SPEED * (w.spd || 1) * (me.cr ? 0.34 : walk ? 0.52 : 1) * (W.scoped ? 0.55 : 1) * (isTouch && walk ? Math.max(0.35, Math.hypot(joyVec[0], joyVec[1]) / 0.6 * 0.52) / 0.52 : 1);
      S.stepMove(me, wx, wz, sp, IN.jump && !frozen && !me.cr, dt);
      if (!wasOnG && me.onG) SND.land(null); wasOnG = me.onG;
      IN.jump = false;
      const speed = Math.hypot(me.vx, me.vz);
      if (speed > 3.4 && me.onG && !walk && !me.cr) { stepT -= dt; if (stepT <= 0) { stepT = 0.36; SND.step(null, 0.22); } }
      // tir
      if (IN.fire) tryFire(IN.fireEdge); IN.fireEdge = false;
      // envoi d'état
      if (now - lastSend > 33 && net) {
        lastSend = now;
        net.sendU({ t: 'st', x: Math.round(me.x * 100) / 100, y: Math.round(me.y * 100) / 100, z: Math.round(me.z * 100) / 100, yaw: Math.round(me.yaw * 1000) / 1000, pitch: Math.round((me.pitch + W.punch * 0.5) * 1000) / 1000, cr: me.cr, talk: NET.Voice.on ? 1 : 0, wk: walk ? 1 : 0, cur: st.cur, gk: st.gk, tp: st.tp });
      }
      // caméra
      const sh = shake > 0 ? shake : 0; shake = Math.max(0, shake - dt * 1.5);
      const fov = W.scoped ? 22 : 74;
      REN.setCam(me.x + (Math.random() - 0.5) * sh * 0.1, eyeY() + (Math.random() - 0.5) * sh * 0.1, me.z, me.yaw + W.punchY, me.pitch + W.punch, fov);
      REN.setViewWeapon(w.cls, st.team);
      REN.updateView(dt, speed, me.onG, W.reload > 0 ? 1 - W.reload / W.reloadMax : 0, !!W.scoped, ldx, ldy);
      SND.L.x = me.x; SND.L.z = me.z; SND.L.yaw = me.yaw;
    } else {
      // spectateur / mort
      if (net && now - lastSend > 100) { lastSend = now; net.sendU({ t: 'st', yaw: me.yaw, pitch: me.pitch, talk: NET.Voice.on ? 1 : 0 }); }
      deathT -= dt;
      const mates = [...RS.entries()].filter(([, r]) => r.alive && !r.dead && (r.team === st.team || st.team === 'S'));
      let camSet = false;
      if (deathT > 0 && st.team !== 'S') {
        const k = RS.get(killerId); const yaw = k ? S.yawTo(k.x - me.x, k.z - me.z) : me.yaw;
        REN.setCam(me.x, 0.6 + Math.min(1, 2.5 - deathT) * 0.8, me.z, yaw, -0.2, 74); camSet = true; SND.L.x = me.x; SND.L.z = me.z; SND.L.yaw = yaw;
        $('spec').classList.add('hide');
      } else if (mates.length) {
        const [id, r] = mates[((specIdx % mates.length) + mates.length) % mates.length];
        REN.setCam(r.x, r.y + (r.cr ? S.EYE_CR : S.EYE), r.z, r.yaw, r.pitch, 74); camSet = true;
        SND.L.x = r.x; SND.L.z = r.z; SND.L.yaw = r.yaw;
        $('spec').classList.remove('hide'); $('specName').textContent = 'Tu regardes ' + nameOf(id);
        specId = id;
      }
      if (!camSet) { const t = now / 1000 * 0.08, cx = S.W * S.TILE / 2, cz = S.H * S.TILE / 2; REN.setCam(cx + Math.cos(t) * 30, 34, cz + Math.sin(t) * 26, Math.atan2(Math.cos(t) * 30, Math.sin(t) * 26), -0.75, 70); $('spec').classList.add('hide'); }
    }
    if (st.alive || deathT > 0) specId = 0;
    syncOthers(dt, now);
    // bombe
    const b = st.snap && st.snap.b;
    if (b && b[0] === 3) {
      const tl = b[4], iv = Math.max(0.12, Math.min(1, tl / 40));
      bombBeepT -= dt; if (bombBeepT <= 0) { bombBeepT = iv; SND.beep([b[1], 0.3, b[2]], tl < 10); }
    }
    REN.syncBomb(b, (now % 1000) < 250 || (b && b[4] < 10 && (now % 300) < 150));
    if (st.snap) { REN.syncItems(st.snap.it); REN.syncNades(st.snap.gr); }
    REN.render(st.alive);
    // repérage pour le radar
    spotT -= dt; if (spotT <= 0 && st.alive) { spotT = 0.2; spot(); }
    radarT -= dt; if (radarT <= 0) { radarT = 0.05; drawRadar(st.alive ? me.x : SND.L.x, st.alive ? me.z : SND.L.z, st.alive ? me.yaw : SND.L.yaw); }
    hudT -= dt; if (hudT <= 0) { hudT = 0.08; updateHud(w); }
    // écran blanc des flashs
    if (flashA > 0) { flashA = Math.max(0, flashA - dt * 0.45); }
    $('flash').style.opacity = Math.min(1, flashA);
    crosshair(w);
  }
  function spot() {
    const now = performance.now(), eye = eyeY();
    for (const [id, r] of RS) {
      if (!r.alive || r.dead || r.team === st.team) continue;
      const dx = r.x - me.x, dz = r.z - me.z, dy = r.y + 1.3 - eye, L = Math.hypot(dx, dy, dz);
      if (L > 80 || Math.abs(S.angDiff(me.yaw, S.yawTo(dx, dz))) > 1.1) continue;
      const h = S.rayWorld(me.x, eye, me.z, dx / L, dy / L, dz / L, L);
      if (h.t >= L - 0.4) seenEnemy.set(id, now + 1500);
    }
  }
  function aimAssist() {
    const eye = eyeY(), d = S.dirOf(me.yaw, me.pitch);
    for (const r of RS.values()) {
      if (!r.alive || r.dead || r.team === st.team) continue;
      const dx = r.x - me.x, dy = r.y + (r.cr ? 0.9 : 1.3) - eye, dz = r.z - me.z, L = Math.hypot(dx, dy, dz);
      if (L > 60) continue;
      const dot = (dx * d[0] + dy * d[1] + dz * d[2]) / L;
      if (dot > Math.cos(Math.max(0.03, Math.atan(0.9 / L)))) { const h = S.rayWorld(me.x, eye, me.z, dx / L, dy / L, dz / L, L); if (h.t >= L - 0.4) return 0.45; }
    }
    return 1;
  }
  function crosshair(w) {
    const speed = Math.hypot(me.vx, me.vz);
    const base = w.melee || w.cls === 'nade' || w.cls === 'bomb' ? 0.01 : (w.scope ? w.sp : w.sp) + w.msp * Math.min(1, speed / 5.2) + (me.onG ? 0 : 0.12) + W.spray * (w.rc || 0) * 0.3;
    const gap = Math.round(4 + base * innerHeight * 0.9);
    const c = $('cross').children;
    c[0].style.top = (-gap - 9) + 'px'; c[1].style.top = gap + 'px'; c[2].style.left = (-gap - 9) + 'px'; c[3].style.left = gap + 'px';
    $('cross').style.display = st.alive && !W.scoped && !(w.scope && !W.scoped && false) ? '' : 'none';
    $('scope').classList.toggle('hide', !(W.scoped && st.alive));
  }
  const hudCache = {};
  function setText(id, v) { if (hudCache[id] !== v) { hudCache[id] = v; $(id).textContent = v; } }
  function updateHud(w) {
    const s = st.snap; if (!s) return;
    setText('scT', String(s.sc[0])); setText('scCT', String(s.sc[1]));
    const bomb = s.b && s.b[0] === 3;
    const tm = bomb ? s.b[4] : Math.max(0, s.tm);
    const label = s.ph === 'freeze' ? '0:' + String(Math.ceil(tm)).padStart(2, '0') : Math.floor(tm / 60) + ':' + String(Math.floor(tm % 60)).padStart(2, '0');
    setText('timer', bomb ? 'BOMBE' : label); $('timer').classList.toggle('bomb', !!bomb);
    const counts = { T: [0, 0], CT: [0, 0] }; for (const p of s.P) { const t = p[1] === 1 ? 'T' : p[1] === 2 ? 'CT' : null; if (t) { counts[t][0]++; if (p[2]) counts[t][1]++; } }
    const pips = (t) => Array.from({ length: counts[t][0] }, (_, i) => `<i class="${i < counts[t][1] ? '' : 'd'}"></i>`).join('');
    const pt = pips('T'), pc = pips('CT'); if (hudCache.aT !== pt) { hudCache.aT = pt; $('aT').innerHTML = pt; } if (hudCache.aCT !== pc) { hudCache.aCT = pc; $('aCT').innerHTML = pc; }
    setText('money', '$' + st.money);
    setText('hp', String(Math.max(0, st.hp))); $('hp').classList.toggle('low', st.hp <= 25);
    setText('ar', String(st.armor));
    const sl = curSlotObj();
    const am = $('slotAm'); if (am && sl) { const v = sl.mag + '/' + sl.res; if (hudCache.slotAm !== v) { hudCache.slotAm = v; am.textContent = v; } }
    setText('wname', w.n || ''); setText('mag', sl ? String(sl.mag) : (w.cls === 'nade' ? String(st.inv ? st.inv[curWid()] || 0 : 0) : '-')); setText('res', sl ? String(sl.res) : '-');
    $('hpbox').style.visibility = $('ammobox').style.visibility = st.alive ? 'visible' : 'hidden';
    document.body.classList.toggle('dead', !st.alive);
    // boutons contextuels
    const inSite = S.zoneAt(me.x, me.z) >= 3;
    let use = '';
    if (st.alive && st.team === 'T' && st.inv && st.inv.bomb && inSite && s.ph === 'live') use = 'Poser la bombe';
    if (st.alive && st.team === 'CT' && bomb && Math.hypot(me.x - s.b[1], me.z - s.b[2]) < 1.9) use = st.kit ? 'Désamorcer (kit)' : 'Désamorcer';
    $('bUse').classList.toggle('hide', !use); if (use) setText('bUse', use);
    if (!use && IN.use) setUse(false);
    if (!isTouch && use && !IN.use) hint('Maintiens E : ' + use.toLowerCase(), 300);
    $('prog').classList.toggle('hide', !(st.prog > 0)); $('prog').firstElementChild.style.width = st.prog + '%';
    $('bBuy').style.opacity = canBuyLocal() ? 1 : 0.35;
    $('bScope').classList.toggle('hide', !w.scope);
    $('bFireL').classList.toggle('hide', !set.left);
    if (!st.alive) $('buy').classList.add('hide');
    if (!$('buy').classList.contains('hide')) { if (!canBuyLocal()) $('buy').classList.add('hide'); else setText('buyMoney', '$' + st.money); }
    // qui parle
    const talk = s.P.filter(p => p[8] & 2).map(p => esc(nameOf(p[0]))).map(n => `<div>${n} parle</div>`).join('');
    if (hudCache.talk !== talk) { hudCache.talk = talk; $('talkers').innerHTML = talk; }
    const now = performance.now();
    if (now > centerT) $('center').style.opacity = 0;
    if (now > hintT) $('hint').classList.add('hide');
    if (feed.length && now - feed[0].t > 7000) { feed.shift(); renderFeed(); }
    if (st.hp < lastHp && st.alive) { /* déjà signalé */ } lastHp = st.hp;
    if (peer) NET.Voice.applyMute();
  }

  // ---------- autres joueurs (interpolation)
  function syncOthers(dt, now) {
    const snaps = st.snaps; if (!snaps.length) return;
    const rt = now - 110;
    let a = snaps[snaps.length - 1], b = a, k = 0;
    for (let i = snaps.length - 1; i > 0; i--) { if (snaps[i - 1].t <= rt) { a = snaps[i - 1]; b = snaps[i]; k = Math.max(0, Math.min(1, (rt - a.t) / ((b.t - a.t) || 1))); break; } }
    const seen = new Set();
    const prevMap = new Map(a.m.P.map(p => [p[0], p]));
    for (const p of b.m.P) {
      const id = p[0]; if (id === st.id) continue; seen.add(id);
      const team = p[1] === 1 ? 'T' : p[1] === 2 ? 'CT' : 'S';
      let r = RS.get(id);
      if (!r || r.team !== team) {
        if (r) REN.scene.remove(r.mesh);
        r = { id, team, mesh: REN.makeChar(team), x: p[3], y: p[4], z: p[5], yaw: p[6], pitch: p[7], cr: 0, alive: false, dead: false, px: p[3], pz: p[5], stepT: 0, flashT: 0, tag: null };
        REN.scene.add(r.mesh); RS.set(id, r);
      }
      const q0 = prevMap.get(id) || p;
      const x = q0[3] + (p[3] - q0[3]) * k, y = q0[4] + (p[4] - q0[4]) * k, z = q0[5] + (p[5] - q0[5]) * k;
      const yaw = q0[6] + S.angDiff(q0[6], p[6]) * k, pitch = q0[7] + (p[7] - q0[7]) * k;
      const spd = dt > 0 ? Math.hypot(x - r.x, z - r.z) / dt : 0;
      r.spd = r.spd === undefined ? spd : r.spd + (Math.min(8, spd) - r.spd) * Math.min(1, dt * 10);
      r.x = x; r.y = y; r.z = z; r.yaw = yaw; r.pitch = pitch; r.cr = p[8] & 1; r.alive = !!p[2]; r.flags = p[8];
      if (!r.alive) r.dead = true; else if (r.dead && r.alive) r.dead = false;
      const showDead = !r.alive && (st.phase === 'live' || st.phase === 'post' || st.phase === 'over');
      r.mesh.visible = team !== 'S' && (r.alive || showDead) && id !== specId;
      r.mesh.position.set(x, y, z); r.mesh.rotation.y = yaw;
      const wid = S.WIDS[p[9]] || 'knife'; REN.setCharWeapon(r.mesh, (WP[wid] || WP.knife).cls);
      REN.animChar(r.mesh, dt, r.spd, r.cr, pitch, !r.alive, y > 0.05);
      const u = r.mesh.userData; if (r.flashT > 0) { r.flashT -= dt; u.flash.visible = true; u.flash.material.rotation = Math.random() * 6; } else u.flash.visible = false;
      // nom au-dessus des coéquipiers
      const wantTag = r.alive && team === st.team && st.team !== 'S';
      if (r.tag && (!wantTag || r.tagName !== nameOf(id))) { r.mesh.remove(r.tag); r.tag = null; }
      if (wantTag && !r.tag) { r.tagName = nameOf(id); r.tag = REN.nameSprite(r.tagName, team === 'T' ? '#f2b45a' : '#7cc0ff'); r.tag.position.y = 2.15; r.mesh.add(r.tag); }
      // pas
      if (r.alive && r.spd > 3.4 && y < 0.05 && !(p[8] & 512) && !r.cr && mode === 'game') { r.stepT -= dt; if (r.stepT <= 0) { r.stepT = 0.36; SND.step([x, 0, z], 0.5); } }
    }
    for (const [id, r] of RS) if (!seen.has(id)) { REN.scene.remove(r.mesh); RS.delete(id); }
  }

  // ---------- salon
  function cfgFromUI() { return { teamSize: +$('sSize').value, bots: $('sBots').value === '1', diff: +$('sDiff').value, win: +$('sWin').value }; }
  function show(id) { for (const s of ['menu', 'lobby', 'hud']) $(s).classList.toggle('hide', s !== id); }
  function showLobby(code, link) {
    mode = 'lobby'; show('lobby');
    $('lobTitle').textContent = code ? 'Partie en ligne · envoie ce lien à tes amis' : 'Partie hors ligne contre les bots';
    $('lobCode').textContent = code || 'SOLO';
    $('lobLink').textContent = link || ''; $('lobLink').classList.toggle('hide', !link);
    $('shareRow').classList.toggle('hide', !link);
    $('hostSet').classList.toggle('hide', !isHost); $('bStart').classList.toggle('hide', !isHost);
    $('bMicLobby').classList.toggle('hide', !online);
    $('lobNote').textContent = isHost ? (online ? 'Garde cette page ouverte : la partie tourne sur ton appareil. Jusqu’à 8 joueurs, les bots complètent les équipes.' : '') : 'En attente du lancement par l’hôte…';
    $('bCopy').onclick = async () => { try { await navigator.clipboard.writeText(link); toast('Lien copié'); } catch (e) { toast('Copie impossible : sélectionne le lien à la main'); } };
    $('bShare').onclick = async () => { if (navigator.share) { try { await navigator.share({ title: 'Sirocco', text: 'Viens jouer à Sirocco avec moi', url: link }); } catch (e) { /* annulé */ } } else { try { await navigator.clipboard.writeText(link); toast('Lien copié'); } catch (e) { /* */ } } };
    renderLobby();
  }
  function renderLobby() { renderLobbyTeams(); }
  function renderLobbyTeams() {
    if (!st.snap) return;
    const list = (t) => st.snap.P.filter(p => p[1] === (t === 'T' ? 1 : 2)).map(p => { const r = st.roster.get(p[0]) || {}; return `<div class="pl"><span>${esc(r.name || '…')}${p[0] === st.id ? ' (toi)' : ''}</span><span class="b">${r.bot ? 'bot' : (p[8] & 2 ? 'parle' : '')}</span></div>`; }).join('') || '<div class="tiny">Personne</div>';
    const a = list('T'), b = list('CT');
    if (hudCache.lT !== a) { hudCache.lT = a; $('lT').innerHTML = a; } if (hudCache.lCT !== b) { hudCache.lCT = b; $('lCT').innerHTML = b; }
  }
  ['sSize', 'sBots', 'sDiff', 'sWin'].forEach(id => $(id).addEventListener('change', () => { if (isHost && net) net.send({ t: 'cfg', cfg: cfgFromUI() }); }));
  $('bSwap').onclick = () => net && net.send({ t: 'team', team: st.team === 'T' ? 'CT' : 'T' });
  $('bStart').onclick = () => { if (!net) return; net.send({ t: 'cfg', cfg: cfgFromUI() }); net.send({ t: 'start' }); };
  $('bLeave').onclick = () => leave();
  $('bMicLobby').onclick = async () => { const ok = await NET.Voice.enableMic(); toast(ok ? 'Micro prêt : maintiens le bouton micro en jeu pour parler' : 'Micro refusé par le navigateur', 3500); };

  // ---------- menu principal
  $('name').value = set.name || '';
  $('name').addEventListener('change', () => { set.name = $('name').value.trim().slice(0, 16); save(); });
  const needName = () => { set.name = ($('name').value.trim() || set.name || ('Joueur' + Math.floor(Math.random() * 90 + 10))).slice(0, 16); $('name').value = set.name; save(); };
  $('bHost').onclick = () => { needName(); st.joinTeam = null; hostOnline(); };
  $('bSolo').onclick = () => { needName(); st.joinTeam = null; solo(); };
  if (roomParam) {
    $('joinBox').classList.remove('hide'); $('joinCode').textContent = roomParam; $('bHost').classList.remove('pri');
    const pick = (t, id) => { st.joinTeam = t; ['jT', 'jCT', 'jAuto'].forEach(x => $(x).classList.toggle('pri', x === id)); };
    $('jT').onclick = () => pick('T', 'jT'); $('jCT').onclick = () => pick('CT', 'jCT'); $('jAuto').onclick = () => pick(null, 'jAuto');
    $('bJoin').onclick = () => { needName(); joinOnline(roomParam); showLobby(roomParam, location.origin + location.pathname + '?room=' + roomParam); };
  }
  function goFullscreen() {
    const el = document.documentElement;
    try { const p = el.requestFullscreen ? el.requestFullscreen({ navigationUI: 'hide' }) : el.webkitRequestFullscreen && el.webkitRequestFullscreen(); if (p && p.then) p.then(() => { try { screen.orientation.lock('landscape').catch(() => {}); } catch (e) { /* */ } }).catch(() => {}); } catch (e) { /* */ }
  }
  ['bHost', 'bSolo', 'bJoin'].forEach(id => $(id).addEventListener('click', () => { if (isTouch) goFullscreen(); }));

  // réglages
  function togglePause() {
    const el = $('pause'); const open = el.classList.contains('hide');
    if (open) { $('oSens').value = set.sens; $('oVol').value = set.vol; $('oQ').value = String(set.q); $('oAim').value = String(set.aim); $('oVoice').value = String(set.voiceTeam); $('oLeft').value = String(set.left); $('oInv').value = String(set.inv); $('bQuit').classList.toggle('hide', mode === 'menu'); el.classList.remove('hide'); if (document.pointerLockElement) document.exitPointerLock(); }
    else el.classList.add('hide');
  }
  $('bSettings').onclick = togglePause; $('bResume').onclick = togglePause;
  $('bQuit').onclick = () => { togglePause(); leave(); };
  $('bHelp').onclick = () => $('help').classList.remove('hide'); $('bHelpClose').onclick = () => $('help').classList.add('hide');
  const bindSet = (id, key, num, fn) => $(id).addEventListener('input', () => { set[key] = num ? +$(id).value : $(id).value; save(); fn && fn(); });
  bindSet('oSens', 'sens', true); bindSet('oVol', 'vol', true, () => SND.setVol(set.vol)); bindSet('oQ', 'q', true, () => REN.setQuality(set.q));
  bindSet('oAim', 'aim', true); bindSet('oVoice', 'voiceTeam', true); bindSet('oLeft', 'left', true); bindSet('oInv', 'inv', true);
  SND.setVol(set.vol);
  NET.Voice.mutedFn = (pid) => {
    if (!set.voiceTeam || st.phase === 'lobby') return false;
    for (const [id, r] of st.roster) if (r.peer === pid) { const t = teamOf(id); return t !== st.team && t !== 'S' && st.team !== 'S'; }
    return false;
  };
  addEventListener('beforeunload', (e) => { if (isHost && online && mode !== 'menu') { e.preventDefault(); e.returnValue = ''; } });
  document.addEventListener('visibilitychange', () => { if (document.hidden) { IN.fire = false; setUse(false); micUp(); } });

  // accès pour les tests automatisés
  window.__sirocco = { st, me, W, RS, get game() { return game; }, get net() { return net; }, selectSlot, tryFire, IN };
  requestAnimationFrame(frame);
})();
