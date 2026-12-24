/* Liaison entre les deux joueurs. Chacun publie sans arrêt un instantané complet et numéroté : une perte ne casse rien.
   Trois transports : la salle d'un artefact claude.ai, PeerJS (page web classique), ou BroadcastChannel (deux onglets, pour les essais). */
export const newCode = () => { const A = 'abcdefghjkmnpqrstuvwxyz23456789'; let s = ''; for (let i = 0; i < 5; i++) s += A[Math.random() * A.length | 0]; return s; };
const test = new URLSearchParams(location.search).get('net');
let roomNS; export const inArtifact = () => !!(window.claude && window.claude.use);
async function room() { if (roomNS !== undefined) return roomNS; roomNS = await Promise.race([window.claude.use('room').catch(() => null), new Promise(r => setTimeout(() => r(null), 12000))]); return roomNS; }
export class Link {
  constructor(cb) { this.cb = cb; this.n = 0; this.last = -1; this.seen = 0; this.up = false; this.id = Math.random().toString(36).slice(2, 9); }
  got(m) { if (!m || typeof m !== 'object' || m.id === this.id) return; if (this.peerId !== m.id) { if (this.peerId && performance.now() - this.seen < 4000) return; this.peerId = m.id; this.last = -1; } if (m.n <= this.last) return; this.last = m.n; this.seen = performance.now(); if (!this.up) { this.up = true; this.cb.up && this.cb.up(); } this.cb.msg(m); }
  send(o) { o.n = ++this.n; o.id = this.id; if (this.tx) try { this.tx(o); } catch (e) { } }
  check() { if (this.up && performance.now() - this.seen > 5000) { this.up = false; this.cb.down && this.cb.down(); } }
  async open(code, host) {
    this.code = code; this.host = host;
    if (test === 'bc') { const c = new BroadcastChannel('veilleurs-' + code); c.onmessage = e => this.got(e.data); this.tx = o => c.postMessage(o); this.close = () => c.close(); return; }
    if (inArtifact()) { const ns = await room(); if (!ns) throw new Error('salle'); const r = await ns.join('v-' + code); r.onPeers(ch => { for (const p of ch.peers) if (!p.sameTab && p.presence && p.presence.s && p.presence.h !== (host ? 1 : 0)) this.got(p.presence.s); }, () => this.cb.fail && this.cb.fail()); this.tx = o => { r.presence({ s: o, h: host ? 1 : 0 }).catch(() => { }); }; this.close = () => r.leave().catch(() => { }); return; }
    await new Promise((ok, ko) => { if (window.Peer) return ok(); const s = document.createElement('script'); s.src = 'lib/peerjs.min.js'; s.onload = ok; s.onerror = () => ko(new Error('peerjs')); document.head.append(s); });
    const ps = new URLSearchParams(location.search).get('ps'), opt = ps ? { host: ps.split(':')[0], port: +ps.split(':')[1], path: '/', secure: false, config: { iceServers: [] } } : { config: { iceServers: [{ urls: 'stun:stun.l.google.com:19302' }, { urls: ['turn:eu-0.turn.peerjs.com:3478', 'turn:us-0.turn.peerjs.com:3478'], username: 'peerjs', credential: 'peerjsp' }] } };
    const wire = c => { this.con = c; c.on('data', m => this.got(m)); this.tx = o => { if (c.open && !(c.dataChannel && c.dataChannel.bufferedAmount > 60000)) c.send(o); }; };
    await new Promise((ok, ko) => { const P = this.peer = host ? new window.Peer('veilleurs-' + code, opt) : new window.Peer(opt); let done = false; const to = setTimeout(() => done || ko(new Error('délai')), 20000); P.on('error', e => { if (!done) { clearTimeout(to); ko(e); } }); P.on('disconnected', () => { try { P.destroyed || P.reconnect(); } catch (e) { } }); P.on('open', () => { if (host) { done = true; clearTimeout(to); ok(); } else dial(); }); P.on('connection', wire);
      const dial = () => { const c = P.connect('veilleurs-' + code, { reliable: false, serialization: 'json' }); c.on('open', () => { wire(c); if (!done) { done = true; clearTimeout(to); ok(); } }); c.on('close', () => setTimeout(() => P.destroyed || dial(), 1500)); }; this.close = () => P.destroy(); });
  }
}
