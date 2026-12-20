'use strict';
/* Sons synthétisés (aucun fichier) + annonces radio par synthèse vocale. */
window.SND = (function () {
  let ctx = null, master = null, nb = null, vol = 0.8;
  const L = { x: 0, z: 0, yaw: 0 };
  function init() {
    if (ctx) { if (ctx.state !== 'running') ctx.resume(); return ctx; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return null;
    ctx = new AC(); master = ctx.createGain(); master.gain.value = vol;
    const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 4;
    master.connect(comp).connect(ctx.destination);
    nb = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate); const d = nb.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    return ctx;
  }
  function out(pos, v, range) {
    const g = ctx.createGain(); let pan = 0;
    if (pos) {
      const dx = pos[0] - L.x, dz = pos[2] - L.z, d = Math.hypot(dx, dz);
      v *= 1 / (1 + (d * d) / ((range || 18) * (range || 18)));
      const a = SIM.angDiff(L.yaw, SIM.yawTo(dx, dz)); pan = -Math.sin(a) * 0.75 * Math.min(1, d / 2);
    }
    g.gain.value = v;
    if (ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = pan; g.connect(p).connect(master); } else g.connect(master);
    return g;
  }
  function noise(dst, t, dur, f, q, type, v, attack) {
    const s = ctx.createBufferSource(); s.buffer = nb; const fl = ctx.createBiquadFilter(); fl.type = type || 'bandpass'; fl.frequency.value = f; fl.Q.value = q || 1;
    const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + (attack || 0.002)); g.gain.exponentialRampToValueAtTime(0.0005, t + dur);
    s.connect(fl).connect(g).connect(dst); s.start(t, Math.random() * 0.6); s.stop(t + dur + 0.05);
  }
  function tone(dst, t, dur, f0, f1, type, v) {
    const o = ctx.createOscillator(); o.type = type || 'sine'; o.frequency.setValueAtTime(f0, t); if (f1) o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    const g = ctx.createGain(); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.0005, t + dur);
    o.connect(g).connect(dst); o.start(t); o.stop(t + dur + 0.05);
  }
  const GUN = {
    pistol: { c: 3200, cv: 0.9, b: 1100, bv: 0.7, bd: 0.12, th: 150, tv: 0.5, tail: 0.25 },
    pistol2: { c: 2600, cv: 0.8, b: 900, bv: 0.7, bd: 0.13, th: 130, tv: 0.55, tail: 0.3 },
    magnum: { c: 2200, cv: 1, b: 700, bv: 1, bd: 0.25, th: 90, tv: 0.9, tail: 0.6 },
    smg: { c: 3000, cv: 0.7, b: 1000, bv: 0.6, bd: 0.09, th: 140, tv: 0.45, tail: 0.2 },
    pump: { c: 1800, cv: 0.9, b: 600, bv: 1.1, bd: 0.3, th: 80, tv: 1, tail: 0.7 },
    ak: { c: 2000, cv: 0.9, b: 750, bv: 1, bd: 0.16, th: 95, tv: 0.85, tail: 0.45 },
    m4: { c: 2600, cv: 0.8, b: 900, bv: 0.85, bd: 0.13, th: 110, tv: 0.7, tail: 0.4 },
    awp: { c: 1500, cv: 1, b: 500, bv: 1.2, bd: 0.45, th: 60, tv: 1.2, tail: 1.2 },
  };
  function shot(kind, pos) {
    if (!ctx) return; const g = GUN[kind] || GUN.pistol, t = ctx.currentTime, d = out(pos, 0.9, 30);
    noise(d, t, 0.06, g.c, 0.9, 'bandpass', g.cv);
    noise(d, t, g.bd, g.b, 0.7, 'lowpass', g.bv);
    tone(d, t, 0.14, g.th, 35, 'sine', g.tv);
    noise(d, t + 0.02, g.tail, 500, 0.5, 'lowpass', 0.25 * g.bv, 0.03);
  }
  const api = {
    init, L, get ctx() { return ctx; },
    setVol(v) { vol = v; if (master) master.gain.value = v; },
    shot,
    knife(pos) { if (!ctx) return; const d = out(pos, 0.6); noise(d, ctx.currentTime, 0.12, 4000, 2, 'bandpass', 0.6, 0.03); },
    step(pos, v) { if (!ctx) return; const d = out(pos, v || 0.35, 10), t = ctx.currentTime; noise(d, t, 0.07, 700 + Math.random() * 300, 1.2, 'bandpass', 0.8); noise(d, t, 0.04, 2400, 3, 'bandpass', 0.3); },
    land(pos) { if (!ctx) return; const d = out(pos, 0.5, 10); noise(d, ctx.currentTime, 0.12, 400, 1, 'lowpass', 1); },
    reload() { if (!ctx) return; const d = out(null, 0.5), t = ctx.currentTime; noise(d, t, 0.05, 2500, 4, 'bandpass', 0.8); noise(d, t + 0.45, 0.06, 1800, 4, 'bandpass', 1); noise(d, t + 0.9, 0.05, 3000, 5, 'bandpass', 0.9); },
    empty() { if (!ctx) return; noise(out(null, 0.5), ctx.currentTime, 0.03, 3500, 6, 'bandpass', 1); },
    draw() { if (!ctx) return; noise(out(null, 0.35), ctx.currentTime, 0.08, 2200, 3, 'bandpass', 1); },
    hit(pos) { if (!ctx) return; const d = out(pos, 0.8, 20); noise(d, ctx.currentTime, 0.1, 600, 1, 'lowpass', 1); },
    hurt() { if (!ctx) return; const d = out(null, 0.7), t = ctx.currentTime; noise(d, t, 0.15, 300, 1, 'lowpass', 1); tone(d, t, 0.1, 180, 90, 'triangle', 0.4); },
    dink() { if (!ctx) return; const d = out(null, 0.5), t = ctx.currentTime; tone(d, t, 0.25, 2400, 2200, 'sine', 0.5); tone(d, t, 0.18, 3700, 3600, 'sine', 0.2); },
    hitmark() { if (!ctx) return; const d = out(null, 0.3); tone(d, ctx.currentTime, 0.05, 1500, 1200, 'square', 0.15); },
    beep(pos, hi) { if (!ctx) return; const d = out(pos, 0.7, 25); tone(d, ctx.currentTime, 0.09, hi ? 1600 : 1250, 0, 'square', 0.35); },
    explode(pos, big) { if (!ctx) return; const d = out(pos, big ? 1.6 : 1.1, big ? 80 : 35), t = ctx.currentTime; noise(d, t, big ? 2.4 : 1.1, 180, 0.7, 'lowpass', 1.4, 0.01); noise(d, t, 0.3, 1400, 0.8, 'bandpass', 0.6); tone(d, t, big ? 1.2 : 0.6, 70, 25, 'sine', 1.2); },
    bounce(pos) { if (!ctx) return; const d = out(pos, 0.5, 15); tone(d, ctx.currentTime, 0.06, 1900, 1400, 'triangle', 0.4); },
    flash(pos) { if (!ctx) return; const d = out(pos, 1, 30), t = ctx.currentTime; noise(d, t, 0.5, 3000, 0.5, 'highpass', 1); tone(d, t, 0.3, 90, 40, 'sine', 0.8); },
    smoke(pos) { if (!ctx) return; const d = out(pos, 0.6, 25); noise(d, ctx.currentTime, 2.5, 900, 0.4, 'bandpass', 0.5, 0.2); },
    ring(sec) { if (!ctx) return; const d = out(null, 0.18); tone(d, ctx.currentTime, sec, 3600, 3500, 'sine', 0.4); },
    buy() { if (!ctx) return; const d = out(null, 0.4), t = ctx.currentTime; tone(d, t, 0.07, 900, 0, 'square', 0.2); tone(d, t + 0.07, 0.1, 1350, 0, 'square', 0.2); },
    pickup() { if (!ctx) return; noise(out(null, 0.5), ctx.currentTime, 0.12, 1500, 2, 'bandpass', 1); },
    tick() { if (!ctx) return; tone(out(null, 0.25), ctx.currentTime, 0.03, 1000, 0, 'square', 0.3); },
    plant() { if (!ctx) return; const d = out(null, 0.4); for (let i = 0; i < 4; i++) tone(d, ctx.currentTime + i * 0.12, 0.06, 1100 + i * 120, 0, 'square', 0.25); },
    say(text) {
      try {
        const ss = window.speechSynthesis; if (!ss) return; ss.cancel();
        const u = new SpeechSynthesisUtterance(text); u.lang = 'fr-FR'; u.rate = 1.12; u.pitch = 0.75; u.volume = 0.9;
        const v = ss.getVoices().find(v => /^fr/i.test(v.lang)); if (v) u.voice = v;
        ss.speak(u);
      } catch (e) { /* pas de voix */ }
    },
  };
  return api;
})();
