'use strict';
/* Réseau pair-à-pair (PeerJS / WebRTC) : l'hôte fait tourner la partie, les autres s'y connectent par lien.
   Voix : maillage d'appels audio, micro coupé sauf quand on appuie sur le bouton. */
window.NET = (function () {
  const PREFIX = 'sirocco-k1-';
  function opts() {
    const q = new URLSearchParams(location.search), ps = q.get('ps');
    const base = { debug: 1, config: { iceServers: [
      { urls: 'stun:stun.l.google.com:19302' },
      { urls: ['turn:eu-0.turn.peerjs.com:3478', 'turn:us-0.turn.peerjs.com:3478'], username: 'peerjs', credential: 'peerjsp' },
    ] } };
    if (ps) { const [h, p] = ps.split(':'); return Object.assign(base, { host: h, port: +p || 9000, path: '/', secure: false, config: { iceServers: [] } }); }
    return base;
  }
  const newCode = () => { const A = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; let s = ''; for (let i = 0; i < 5; i++) s += A[Math.floor(Math.random() * A.length)]; return s; };
  const safe = (c, m) => { try { if (c && c.open) c.send(m); } catch (e) { /* canal fermé */ } };

  // ---- Hôte
  function host(game, cb) {
    let tries = 0;
    const start = () => {
      const code = newCode();
      const peer = new Peer(PREFIX + code, opts());
      const pairs = {};
      peer.on('open', () => cb.ready(code, peer));
      peer.on('error', (e) => {
        if (e.type === 'unavailable-id' && tries++ < 4) { peer.destroy(); start(); return; }
        cb.error(e);
      });
      peer.on('disconnected', () => { try { peer.reconnect(); } catch (e) { /* */ } });
      peer.on('connection', (conn) => {
        const key = (conn.metadata && conn.metadata.k) || conn.peer;
        const pr = pairs[key] || (pairs[key] = {});
        pr[conn.label === 'u' ? 'u' : 'r'] = conn;
        conn.on('open', () => {
          if (conn.label !== 'u') {
            pr.cid = game.connect((m) => safe(pr.r, m), (m) => safe(pr.u && pr.u.open ? pr.u : pr.r, m));
            for (const q of pr.queue || []) game.msg(pr.cid, q);
          }
        });
        conn.on('data', (d) => { if (pr.cid) game.msg(pr.cid, d); else (pr.queue || (pr.queue = [])).push(d); });
        conn.on('close', () => { if (conn.label !== 'u' && pr.cid) { game.disconnect(pr.cid); delete pairs[key]; } });
        conn.on('error', () => {});
      });
    };
    start();
  }

  // ---- Client
  function join(code, h) {
    const peer = new Peer(opts());
    let r = null, u = null, opened = false;
    const to = setTimeout(() => { if (!opened) h.error({ type: 'timeout' }); }, 15000);
    peer.on('open', (id) => {
      r = peer.connect(PREFIX + code, { label: 'r', reliable: true, serialization: 'json', metadata: { k: id } });
      u = peer.connect(PREFIX + code, { label: 'u', reliable: false, serialization: 'json', metadata: { k: id } });
      r.on('open', () => { opened = true; clearTimeout(to); h.open(peer, { send: (m) => safe(r, m), sendU: (m) => safe(u && u.open ? u : r, m) }); });
      r.on('data', h.msg); u.on('data', h.msg);
      r.on('close', () => h.close()); r.on('error', () => {}); u.on('error', () => {});
    });
    peer.on('error', (e) => { clearTimeout(to); if (!opened) h.error(e); else if (e.type === 'peer-unavailable') {} });
    peer.on('disconnected', () => { try { peer.reconnect(); } catch (e) { /* */ } });
    return peer;
  }

  // ---- Voix
  const Voice = {
    peer: null, local: null, mic: null, calls: {}, audios: {}, known: new Set(), tries: {}, on: false, mutedFn: null,
    init(peer, actx) {
      this.peer = peer;
      try {
        const dst = actx.createMediaStreamDestination();
        const o = actx.createOscillator(), g = actx.createGain(); g.gain.value = 0; o.connect(g).connect(dst); o.start();
        this.local = dst.stream;
      } catch (e) { this.local = null; }
      peer.on('call', (call) => { this.attach(call); try { call.answer(this.stream()); } catch (e) { /* */ } });
    },
    stream() { return this.mic ? new MediaStream([this.mic]) : this.local; },
    attach(call) {
      const pid = call.peer, old = this.calls[pid];
      if (old && old !== call) { try { old.close(); } catch (e) { /* */ } }
      this.calls[pid] = call;
      call.on('stream', (s) => {
        let a = this.audios[pid];
        if (!a) { a = document.createElement('audio'); a.autoplay = true; a.setAttribute('playsinline', ''); document.body.appendChild(a); this.audios[pid] = a; }
        a.srcObject = s; a.play().catch(() => {}); this.applyMute();
      });
      call.on('close', () => { if (this.calls[pid] === call) delete this.calls[pid]; });
      call.on('error', () => { if (this.calls[pid] === call) delete this.calls[pid]; });
    },
    setPeers(list) {
      if (!this.peer || !this.peer.id) return;
      const me = this.peer.id, now = Date.now();
      this.known = new Set(list.filter(p => p && p !== me));
      for (const pid of this.known) {
        if (this.calls[pid] || me > pid) continue;
        if (this.tries[pid] && now - this.tries[pid] < 6000) continue;
        this.tries[pid] = now;
        const s = this.stream(); if (!s) continue;
        try { const c = this.peer.call(pid, s); if (c) this.attach(c); } catch (e) { /* */ }
      }
      for (const pid of Object.keys(this.audios)) if (!this.known.has(pid)) { const a = this.audios[pid]; a.srcObject = null; a.remove(); delete this.audios[pid]; }
    },
    async enableMic() {
      if (this.mic) return true;
      try {
        const s = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
        this.mic = s.getAudioTracks()[0]; this.mic.enabled = false;
        for (const c of Object.values(this.calls)) {
          const pc = c.peerConnection; if (!pc) continue;
          for (const snd of pc.getSenders()) if (!snd.track || snd.track.kind === 'audio') snd.replaceTrack(this.mic).catch(() => {});
        }
        return true;
      } catch (e) { return false; }
    },
    talk(on) { this.on = !!on; if (this.mic) this.mic.enabled = this.on; },
    applyMute() { for (const [pid, a] of Object.entries(this.audios)) a.muted = this.mutedFn ? !!this.mutedFn(pid) : false; },
    resume() { for (const a of Object.values(this.audios)) if (a.paused) a.play().catch(() => {}); },
  };

  return { host, join, Voice, PREFIX };
})();
