/* ---------- sons ---------- */
export let AC = null,
  MASTER = null,
  NBUF = null,
  VOICES = 0;
export const ac = () => {
  try {
    if (!AC) {
      AC = new (window.AudioContext || window.webkitAudioContext)();
      const cp = AC.createDynamicsCompressor();
      cp.threshold.value = -8;
      cp.knee.value = 6;
      cp.ratio.value = 4;
      cp.attack.value = 0.002;
      cp.release.value = 0.15;
      MASTER = AC.createGain();
      MASTER.gain.value = 1;
      MASTER.connect(cp);
      cp.connect(AC.destination);
    }
    if (AC.state !== 'running') AC.resume();
  } catch (e) {}
  return AC;
};
export let _unl = false;
export const unlockAudio = () => {
  const a = ac();
  if (!a) return;
  if (a.state !== 'running') a.resume();
  if (!_unl) {
    _unl = true;
    try {
      const b = a.createBuffer(1, 1, 22050),
        src = a.createBufferSource();
      src.buffer = b;
      src.connect(a.destination);
      src.start(0);
    } catch (e) {}
    try {
      const el = document.createElement('audio');
      el.setAttribute('playsinline', '');
      el.src = 'data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAESsAACJWAAACABAAZGF0YQAAAAA=';
      el.loop = true;
      el.volume = 0.01;
      el.play().catch(() => {});
    } catch (e) {}
  }
};
export function tone(f, d, when = 0, type = 'triangle', v = 0.14) {
  const a = ac();
  if (!a) return null;
  if (when < 0.05) {
    if (VOICES > 64) return null;
    VOICES++;
    setTimeout(() => VOICES--, (d + 0.1) * 1000);
  }
  const o = a.createOscillator(),
    g = a.createGain();
  o.type = type;
  o.frequency.value = f;
  const t0 = a.currentTime + when;
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.linearRampToValueAtTime(v, t0 + 0.015);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + d);
  o.connect(g).connect(MASTER || a.destination);
  o.start(t0);
  o.stop(t0 + d + 0.05);
  o._g = g;
  o._t0 = t0;
  return o;
}
export function noise(d, freq, v, when = 0) {
  const a = ac();
  if (!a) return;
  if (VOICES > 64) return;
  VOICES++;
  setTimeout(() => VOICES--, (d + 0.1) * 1000);
  if (!NBUF) {
    const n = Math.floor(a.sampleRate * 3);
    NBUF = a.createBuffer(1, n, a.sampleRate);
    const c = NBUF.getChannelData(0);
    for (let i = 0; i < n; i++) c[i] = Math.random() * 2 - 1;
  }
  const s = a.createBufferSource(),
    f = a.createBiquadFilter(),
    g = a.createGain(),
    t0 = a.currentTime + when;
  f.type = 'bandpass';
  f.frequency.value = freq;
  g.gain.setValueAtTime(v, t0);
  g.gain.exponentialRampToValueAtTime(0.0005, t0 + Math.max(0.03, d));
  s.buffer = NBUF;
  s.connect(f)
    .connect(g)
    .connect(MASTER || a.destination);
  s.start(t0, Math.random() * Math.max(0, 3 - d - 0.05), Math.min(d + 0.02, 3));
}
export const crunch = () => noise(0.13, 1900, 0.6),
  sizzle = () => noise(1.7, 5200, 0.25),
  kaching = () => {
    tone(1318, 0.12, 0, 'square', 0.06);
    tone(1760, 0.3, 0.09, 'square', 0.06);
  };
export let melody = [];
export function stopMelody() {
  const a = AC,
    now = a ? a.currentTime : 0;
  melody.forEach(o => {
    if (!o) return;
    try {
      const g = o._g;
      if (g && a) {
        g.gain.cancelScheduledValues(now);
        g.gain.setValueAtTime(o._t0 != null && o._t0 > now ? 0 : Math.max(g.gain.value, 0.0001), now);
        g.gain.linearRampToValueAtTime(0, now + 0.06);
        o.stop(now + 0.08);
      } else o.stop();
    } catch (e) {}
  });
  melody = [];
}
/* note de piano : partiels légèrement inharmoniques, attaque franche, décroissance naturelle, petit coup de marteau */
export function pianoNote(when, f, dur, v = 0.12, partials = 4) {
  const a = ac();
  if (!a) return null;
  const t0 = a.currentTime + Math.max(0, when),
    g = a.createGain(),
    lp = a.createBiquadFilter(),
    tau = Math.min(1.6, Math.max(0.25, 1.3 * Math.sqrt(262 / f)));
  lp.type = 'lowpass';
  lp.frequency.value = Math.min(9000, f * 6);
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.linearRampToValueAtTime(v, t0 + 0.005);
  g.gain.setTargetAtTime(v * 0.25, t0 + 0.005, tau * 0.35);
  g.gain.setTargetAtTime(0.0001, t0 + Math.max(0.08, dur), 0.09);
  lp.connect(g).connect(MASTER || a.destination);
  let first = null;
  for (let n = 1; n <= partials; n++) {
    const o = a.createOscillator(),
      pg = a.createGain();
    o.type = 'sine';
    o.frequency.value = f * n * (1 + 0.0004 * n * n);
    pg.gain.value = [0, 1, 0.42, 0.18, 0.09, 0.05][n] || 0.03;
    o.connect(pg).connect(lp);
    o.start(t0);
    o.stop(t0 + dur + 0.7);
    if (!first) first = o;
  }
  first._g = g;
  first._t0 = t0;
  melody.push(first);
  return first;
}
export function playMelody() {
  stopMelody();
  const N = { G3: 196, C: 261.6, D: 293.7, E: 329.6, F: 349.2, G: 392 };
  const q = 0.42,
    song = [
      ['E', 1],
      ['E', 1],
      ['F', 1],
      ['G', 1],
      ['G', 1],
      ['F', 1],
      ['E', 1],
      ['D', 1],
      ['C', 1],
      ['C', 1],
      ['D', 1],
      ['E', 1],
      ['E', 1.5],
      ['D', 0.5],
      ['D', 2],
      ['E', 1],
      ['E', 1],
      ['F', 1],
      ['G', 1],
      ['G', 1],
      ['F', 1],
      ['E', 1],
      ['D', 1],
      ['C', 1],
      ['C', 1],
      ['D', 1],
      ['E', 1],
      ['D', 1.5],
      ['C', 0.5],
      ['C', 2],
    ];
  let w = 0.05;
  for (const [n, d] of song) {
    melody.push(tone(N[n], d * q * 1.4, w, 'triangle', 0.16));
    w += d * q;
  }
  for (let k = 0; k < 8; k++)
    melody.push(tone([130.8, 98, 130.8, 98, 130.8, 98, 98, 130.8][k], q * 3.6, 0.05 + k * q * 4, 'sine', 0.08));
}

export function init() {
  try {
    if (navigator.audioSession) navigator.audioSession.type = 'playback';
  } catch (e) {}
  ['pointerdown', 'touchend', 'click', 'keydown'].forEach(ev => addEventListener(ev, unlockAudio, { passive: true }));
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && AC && AC.state !== 'running') AC.resume();
  });
}
