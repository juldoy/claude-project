import { parseChord } from '../chordrush/theory';

let AC: AudioContext | null = null;
const ac = () => {
  if (!AC) { try { AC = new (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)(); } catch { return null; } }
  if (AC.state === 'suspended') AC.resume();
  return AC;
};

/** Plays a chord softly (same sound as Chord Rush's "Écouter"). */
export function playChord(sym: string) {
  const c = ac(), ch = parseChord(sym);
  if (!c || !ch) return;
  const t = c.currentTime;
  const midis = ch.bass !== null ? [36 + ch.bass, ...ch.midis] : ch.midis;
  midis.forEach((m, i) => {
    const f = 440 * Math.pow(2, (m - 69) / 12);
    for (const [mul, type, vol, dur] of [[1, 'triangle', 0.16, 1.3], [2, 'sine', 0.03, 0.7]] as const) {
      const o = c.createOscillator(), g = c.createGain();
      o.type = type; o.frequency.value = f * mul;
      g.gain.setValueAtTime(0.0001, t + i * 0.012);
      g.gain.linearRampToValueAtTime(vol / Math.sqrt(midis.length), t + i * 0.012 + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, t + i * 0.012 + dur);
      o.connect(g); g.connect(c.destination); o.start(t + i * 0.012); o.stop(t + dur + 0.1);
    }
  });
}
