/* Royaumes — réseau pair-à-pair (WebRTC via PeerJS) : salon, synchronisation et chat vocal. */
(function (R) {
  'use strict';
  const PREFIX = 'royaumes-v1-';
  const ALPHA = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  const CHUNK = 48000;

  R.newCode = function () { let s = ''; for (let i = 0; i < 5; i++) s += ALPHA[Math.floor(Math.random() * ALPHA.length)]; return s; };
  R.cleanCode = function (c) { return String(c || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8); };

  function peerOptions() {
    const o = { debug: 0 };
    try {
      const q = new URLSearchParams(location.search);
      const ps = q.get('peer'); // ex. localhost:9000/myapp (tests)
      if (ps) {
        const m = ps.match(/^([^:/]+)(?::(\d+))?(\/.*)?$/);
        if (m) { o.host = m[1]; o.port = +(m[2] || 443); o.path = m[3] || '/'; o.secure = q.get('peersecure') === '1'; }
      }
      if (q.get('noturn') === '1') o.config = { iceServers: [] };
    } catch (e) { /* rien */ }
    return o;
  }

  // Découpe les gros messages (le canal WebRTC limite la taille)
  function sendStr(conn, s) {
    if (!conn || !conn.open) return false;
    try {
      if (s.length <= CHUNK) { conn.send(s); return true; }
      const id = Math.random().toString(36).slice(2, 8);
      const n = Math.ceil(s.length / CHUNK);
      for (let i = 0; i < n; i++) conn.send('~' + id + '|' + i + '|' + n + '|' + s.slice(i * CHUNK, (i + 1) * CHUNK));
      return true;
    } catch (e) { console.warn('send', e); return false; }
  }
  function Reasm() { this.parts = {}; }
  Reasm.prototype.push = function (s) {
    if (typeof s !== 'string') return null;
    if (s[0] !== '~') return s;
    const a = s.indexOf('|'), b = s.indexOf('|', a + 1), c = s.indexOf('|', b + 1);
    const id = s.slice(1, a), i = +s.slice(a + 1, b), n = +s.slice(b + 1, c);
    const p = this.parts[id] = this.parts[id] || { n, got: 0, arr: [] };
    if (p.arr[i] == null) { p.arr[i] = s.slice(c + 1); p.got++; }
    if (p.got === p.n) { delete this.parts[id]; return p.arr.join(''); }
    return null;
  };
  function parse(s) { try { return JSON.parse(s); } catch (e) { return null; } }

  // ---------- Voix ----------
  function Voice(net) {
    this.net = net; this.stream = null; this.on = false; this.deaf = false;
    this.out = new Map(); this.inc = new Map();
    this.box = document.getElementById('audios');
  }
  Voice.prototype.toggleMic = async function () {
    if (!this.stream) {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) throw new Error('Micro indisponible sur ce navigateur (HTTPS requis).');
      this.stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true }, video: false });
      this.on = true;
      this.callAll();
    } else {
      this.on = !this.on;
      for (const t of this.stream.getAudioTracks()) t.enabled = this.on;
    }
    this.net.sendMicState(this.on);
    return this.on;
  };
  Voice.prototype.callAll = function () {
    if (!this.stream || !this.net.peer) return;
    for (const id of this.net.voicePeers()) {
      if (this.out.has(id)) continue;
      try {
        const call = this.net.peer.call(id, this.stream, { metadata: { v: 1 } });
        if (!call) continue;
        this.out.set(id, call);
        const drop = () => { if (this.out.get(id) === call) this.out.delete(id); };
        call.on('close', drop); call.on('error', drop);
      } catch (e) { console.warn('call', e); }
    }
  };
  Voice.prototype.onCall = function (call) {
    try { call.answer(); } catch (e) { return; }
    call.on('stream', s => {
      let a = this.inc.get(call.peer);
      if (!a) {
        a = document.createElement('audio'); a.autoplay = true; a.setAttribute('playsinline', '');
        this.box.appendChild(a); this.inc.set(call.peer, a);
      }
      a.srcObject = s; a.muted = this.deaf;
      const p = a.play(); if (p && p.catch) p.catch(() => { this.needGesture = true; });
    });
    call.on('close', () => { const a = this.inc.get(call.peer); if (a) { a.srcObject = null; a.remove(); this.inc.delete(call.peer); } });
  };
  Voice.prototype.resume = function () {
    if (!this.needGesture) return;
    this.needGesture = false;
    for (const a of this.inc.values()) { const p = a.play(); if (p && p.catch) p.catch(() => { this.needGesture = true; }); }
  };
  Voice.prototype.toggleDeaf = function () {
    this.deaf = !this.deaf;
    for (const a of this.inc.values()) a.muted = this.deaf;
    return this.deaf;
  };
  Voice.prototype.stop = function () {
    for (const c of this.out.values()) try { c.close(); } catch (e) { /* rien */ }
    for (const a of this.inc.values()) { a.srcObject = null; a.remove(); }
    this.out.clear(); this.inc.clear();
    if (this.stream) for (const t of this.stream.getTracks()) t.stop();
    this.stream = null; this.on = false;
  };

  // ---------- Reprise après passage en arrière-plan ----------
  // Sur téléphone, partager le lien (WhatsApp…) met la page en veille : la liaison avec le
  // serveur de mise en relation se coupe. On la rétablit dès que possible, avec le même code.
  const live = new Set();
  const wakeAll = () => { for (const n of live) try { n.wake(); } catch (e) { /* rien */ } };
  if (typeof document !== 'undefined') {
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') wakeAll(); });
    window.addEventListener('online', wakeAll);
    window.addEventListener('pageshow', wakeAll);
    window.addEventListener('focus', wakeAll);
  }
  const randTok = () => Math.random().toString(36).slice(2) + Math.random().toString(36).slice(2);
  const SOFT = { 'peer-unavailable': 1, webrtc: 1 };

  // ---------- Hôte ----------
  function Host(cb) {
    this.cb = cb; this.conns = new Map(); this.peer = null; this.code = null;
    this.voice = new Voice(this);
    this.micStates = {};
    this.closed = false; this.up = false; this.fails = 0; this.rt = null; this.pending = null;
  }
  R.Host = Host;
  // want = { code, token } pour reprendre une partie (même lien) après rechargement de la page
  Host.prototype.start = function (want) {
    this.token = (want && want.token) || randTok();
    live.add(this);
    return new Promise((resolve, reject) => {
      let tries = 0, sameTries = 0;
      const go = () => {
        if (this.closed) return;
        if (want && want.code && sameTries < 15) this.code = R.cleanCode(want.code); else this.code = R.newCode();
        this.mk(this.code, () => resolve(this.code), (err, peer) => {
          try { peer.destroy(); } catch (e) { /* rien */ }
          if (err.type === 'unavailable-id') {
            // code repris encore tenu par l'ancienne page : le serveur le libère sous une minute
            if (want && want.code && sameTries++ < 15) { if (sameTries === 1 && this.cb.status) this.cb.status(false); setTimeout(go, 4000); return; }
            if (tries++ < 5) { want = null; go(); return; }
          }
          if ((err.type === 'network' || err.type === 'server-error' || err.type === 'socket-error' || err.type === 'socket-closed') && tries++ < 3) { setTimeout(go, 1500 * tries); return; }
          reject(err);
        });
      };
      go();
    });
  };
  Host.prototype.mk = function (code, onOpen, onFail) {
    const peer = new window.Peer(PREFIX + code, Object.assign(peerOptions(), { token: this.token }));
    this.pending = peer; this.lastTry = Date.now();
    let opened = false;
    peer.on('open', () => {
      if (this.closed) { try { peer.destroy(); } catch (e) { /* rien */ } return; }
      const first = !opened; opened = true;
      if (this.peer && this.peer !== peer) { try { this.peer.destroy(); } catch (e) { /* rien */ } }
      this.peer = peer; this.pending = null; this.fails = 0;
      this.setUp(true);
      if (first && onOpen) { const f = onOpen; onOpen = null; f(); }
    });
    peer.on('error', err => {
      if (!opened) { if (this.pending === peer) this.pending = null; if (onFail) onFail(err, peer); else this.kick(); return; }
      if (SOFT[err.type]) return;
      // erreurs de liaison avec le serveur : on se reconnecte sans alarmer le joueur
      this.setUp(false); this.kick();
    });
    peer.on('disconnected', () => { if (this.peer === peer) { this.setUp(false); this.kick(); } });
    peer.on('close', () => { if (this.peer === peer && !this.closed) { this.setUp(false); this.kick(); } });
    peer.on('connection', conn => this.accept(conn));
    peer.on('call', call => this.voice.onCall(call));
    return peer;
  };
  Host.prototype.setUp = function (up) {
    if (this.up === up) return;
    this.up = up;
    this.cb.status && this.cb.status(up);
  };
  Host.prototype.kick = function (now) {
    if (this.closed || !this.peer) return;
    if (this.peer.open && !this.peer.disconnected) { this.setUp(true); return; }
    if (this.rt && !now) return;
    clearTimeout(this.rt);
    const delay = now ? 0 : Math.min(12000, 800 * Math.pow(1.6, this.fails));
    this.rt = setTimeout(() => { this.rt = null; this.revive(); }, delay);
  };
  Host.prototype.revive = function () {
    if (this.closed) return;
    const p = this.peer;
    if (p && p.open && !p.disconnected) { this.setUp(true); return; }
    this.fails++;
    if (this.pending && !this.pending.destroyed && Date.now() - this.lastTry < 15000) { this.kick(); return; }
    if (p && !p.destroyed && p.disconnected && Date.now() - this.lastTry > 1000) {
      this.lastTry = Date.now();
      try { p.reconnect(); } catch (e) { /* rien */ }
    } else if ((!p || p.destroyed || Date.now() - this.lastTry > 20000)) {
      // le pair est perdu (ou bloqué) : on en recrée un avec le même code et le même jeton
      if (this.pending) { try { this.pending.destroy(); } catch (e) { /* rien */ } }
      this.mk(this.code, null, null);
    }
    this.kick();
  };
  Host.prototype.wake = function () { if (!this.peer || this.closed) return; if (!this.peer.open || this.peer.disconnected) this.kick(true); };
  Host.prototype.accept = function (conn) {
    const rs = new Reasm();
    const info = { conn, rs, name: '', cid: '', slot: -1, last: Date.now() };
    conn.on('open', () => { this.conns.set(conn.peer, info); });
    conn.on('data', d => {
      const s = rs.push(d); if (s == null) return;
      const m = parse(s); if (!m) return;
      info.last = Date.now();
      if (m.t === 'ping') { sendStr(conn, JSON.stringify({ t: 'pong', k: m.k })); return; }
      this.cb.message && this.cb.message(info, m);
    });
    conn.on('close', () => { if (this.conns.get(conn.peer) === info) { this.conns.delete(conn.peer); this.cb.leave && this.cb.leave(info); } });
    conn.on('error', () => { /* géré par close */ });
  };
  Host.prototype.send = function (info, obj) { return sendStr(info.conn, typeof obj === 'string' ? obj : JSON.stringify(obj)); };
  Host.prototype.broadcast = function (obj, filter) {
    const s = typeof obj === 'string' ? obj : JSON.stringify(obj);
    for (const info of this.conns.values()) if (!filter || filter(info)) sendStr(info.conn, s);
  };
  Host.prototype.voicePeers = function () { return [...this.conns.values()].filter(i => i.slot >= 0).map(i => i.conn.peer); };
  Host.prototype.sendMicState = function (on) { this.micStates.host = on; this.cb.mic && this.cb.mic('host', on); };
  Host.prototype.kickOut = function (info) { this.send(info, { t: 'kick' }); setTimeout(() => { try { info.conn.close(); } catch (e) { /* rien */ } }, 300); };
  Host.prototype.close = function () {
    this.closed = true; live.delete(this); clearTimeout(this.rt);
    this.voice.stop();
    try { this.peer && this.peer.destroy(); } catch (e) { /* rien */ }
    try { this.pending && this.pending.destroy(); } catch (e) { /* rien */ }
  };

  // ---------- Invité ----------
  const JOIN_WAIT = 150000, LOST_WAIT = 300000;
  function Client(cb) {
    this.cb = cb; this.peer = null; this.conn = null; this.rs = new Reasm();
    this.voice = new Voice(this);
    this.others = []; this.closed = false; this.rtt = 0;
  }
  R.Client = Client;
  Client.prototype.join = function (code, hello) {
    this.code = R.cleanCode(code); this.hello = hello;
    live.add(this);
    return new Promise((resolve, reject) => {
      const peer = new window.Peer(peerOptions());
      this.peer = peer;
      let done = false, waiting = false;
      const t0 = Date.now();
      const fin = () => { done = true; this.joining = null; clearTimeout(this.jt); };
      const fail = e => { if (!done) { fin(); reject(e); } };
      const ok = () => { if (!done) { fin(); resolve(); } };
      const again = ms => { clearTimeout(this.jt); this.jt = setTimeout(attempt, ms); };
      // tant que l'hôte est absent (il partage le lien, par exemple), on réessaie tout seul
      const attempt = () => {
        if (done || this.closed) return;
        if (Date.now() - t0 > JOIN_WAIT) { fail(new Error(waiting ? 'Partie introuvable : l’hôte n’est pas revenu dans le jeu. Vérifiez le code ou demandez-lui un nouveau lien.' : 'Délai dépassé : connexion impossible (réseau bloqué ?).')); return; }
        if (peer.destroyed) { fail(new Error('Impossible de joindre le serveur de mise en relation. Vérifiez votre connexion internet.')); return; }
        if (peer.disconnected) { try { peer.reconnect(); } catch (e) { /* rien */ } again(3000); return; }
        if (peer.open) this.connect(ok, () => {});
        again(9000);
      };
      this.joining = attempt;
      peer.on('open', () => { if (!done) { clearTimeout(this.jt); attempt(); } });
      peer.on('error', err => {
        if (err.type === 'peer-unavailable') {
          if (!done) { if (!waiting) { waiting = true; this.cb.waiting && this.cb.waiting(); } again(3000); }
          return;
        }
        if (!done) {
          if (peer.destroyed || !peer.open && !peer.disconnected) { fail(new Error('Impossible de joindre le serveur de mise en relation (' + (err.type || err.message) + '). Vérifiez votre connexion internet.')); return; }
          again(3000); return;
        }
        this.cb.error && this.cb.error(err);
      });
      peer.on('disconnected', () => { if (!peer.destroyed && !this.closed) setTimeout(() => { if (peer.disconnected && !peer.destroyed && !this.closed) try { peer.reconnect(); } catch (e) { /* rien */ } }, 1500); });
      peer.on('call', call => this.voice.onCall(call));
      again(12000);
    });
  };
  Client.prototype.connect = function (ok, fail) {
    if (this.conn && !this.conn.open) { try { this.conn.close(); } catch (e) { /* rien */ } }
    const conn = this.peer.connect(PREFIX + this.code, { reliable: true, serialization: 'raw' });
    this.conn = conn;
    let opened = false;
    conn.on('open', () => {
      if (this.conn !== conn || this.closed) { try { conn.close(); } catch (e) { /* rien */ } return; }
      opened = true; this.lastMsg = Date.now();
      this.send(Object.assign({ t: 'hello' }, this.hello));
      ok && ok();
    });
    conn.on('data', d => {
      if (this.conn !== conn) return;
      const s = this.rs.push(d); if (s == null) return;
      const m = parse(s); if (!m) return;
      this.lastMsg = Date.now();
      if (m.t === 'pong') { this.rtt = Date.now() - m.k; return; }
      this.cb.message && this.cb.message(m);
    });
    conn.on('close', () => { if (this.conn === conn && opened && !this.closed) this.lost(); });
    conn.on('error', e => { if (!opened) fail && fail(e); });
    clearInterval(this.pingT);
    this.pingT = setInterval(() => {
      if (this.closed || this.conn !== conn || !opened) return;
      this.send({ t: 'ping', k: Date.now() });
      if (this.lastMsg && Date.now() - this.lastMsg > 9000) { try { conn.close(); } catch (e) { /* rien */ } this.lost(); }
    }, 2000);
  };
  Client.prototype.lost = function () {
    if (this.reconnecting || this.closed) return;
    this.reconnecting = true;
    this.cb.lost && this.cb.lost();
    const t0 = Date.now();
    const retry = () => {
      if (this.closed || !this.reconnecting) return;
      if (Date.now() - t0 > LOST_WAIT) { this.reconnecting = false; this.cb.gone && this.cb.gone(); return; }
      if (this.peer.disconnected && !this.peer.destroyed) { try { this.peer.reconnect(); } catch (e) { /* rien */ } }
      else if (this.peer.open) this.connect(() => { this.reconnecting = false; clearTimeout(this.lt); this.cb.back && this.cb.back(); }, () => {});
      clearTimeout(this.lt); this.lt = setTimeout(retry, 3000);
    };
    this.retryNow = retry;
    clearTimeout(this.lt); this.lt = setTimeout(retry, 800);
  };
  Client.prototype.wake = function () {
    if (this.closed) return;
    this.lastMsg = Date.now(); // laisse le temps aux messages en attente d'arriver
    if (this.peer && this.peer.disconnected && !this.peer.destroyed) { try { this.peer.reconnect(); } catch (e) { /* rien */ } }
    if (this.joining) { clearTimeout(this.jt); this.jt = setTimeout(this.joining, 600); }
    else if (this.reconnecting && this.retryNow) { clearTimeout(this.lt); this.lt = setTimeout(this.retryNow, 600); }
  };
  Client.prototype.send = function (obj) { return sendStr(this.conn, JSON.stringify(obj)); };
  Client.prototype.voicePeers = function () { return this.others.filter(id => id && id !== this.peer.id); };
  Client.prototype.sendMicState = function (on) { this.send({ t: 'mic', on }); };
  Client.prototype.close = function () { this.closed = true; live.delete(this); clearInterval(this.pingT); clearTimeout(this.jt); clearTimeout(this.lt); this.voice.stop(); try { this.peer && this.peer.destroy(); } catch (e) { /* rien */ } };

  R.PEER_PREFIX = PREFIX;
})(typeof globalThis !== 'undefined' ? (globalThis.R = globalThis.R || {}) : (window.R = window.R || {}));
