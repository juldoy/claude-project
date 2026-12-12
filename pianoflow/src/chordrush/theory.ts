// Chord theory shared by Chord Rush and the chord sheets (ported from the Chord Rush artifact).
export const DISP = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];
export const NS = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
const LET: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const FR: Record<string, string> = { do: 'C', 'ré': 'D', re: 'D', mi: 'E', fa: 'F', sol: 'G', la: 'A', si: 'B' };
export const QMAP: Record<string, number[]> = {
  '': [0, 4, 7], maj: [0, 4, 7], M: [0, 4, 7], m: [0, 3, 7], min: [0, 3, 7], '-': [0, 3, 7],
  '7': [0, 4, 7, 10], maj7: [0, 4, 7, 11], M7: [0, 4, 7, 11], m7: [0, 3, 7, 10], min7: [0, 3, 7, 10],
  dim: [0, 3, 6], dim7: [0, 3, 6, 9], m7b5: [0, 3, 6, 10], aug: [0, 4, 8], '+': [0, 4, 8],
  sus4: [0, 5, 7], sus: [0, 5, 7], sus2: [0, 2, 7], '6': [0, 4, 7, 9], m6: [0, 3, 7, 9],
  add9: [0, 2, 4, 7], '9': [0, 2, 4, 7, 10], m9: [0, 2, 3, 7, 10], '5': [0, 7],
  // extras often found on Ultimate Guitar
  maj9: [0, 2, 4, 7, 11], '7sus4': [0, 5, 7, 10], madd9: [0, 2, 3, 7], '11': [0, 4, 5, 7, 10], '13': [0, 4, 7, 9, 10],
  m11: [0, 3, 5, 7, 10], '6/9': [0, 2, 4, 7, 9], '°': [0, 3, 6], ø: [0, 3, 6, 10]
};

export interface Chord {
  sym: string; root: number; pcs: number[]; key: string; vec: Float32Array;
  midis: number[]; tones: string[]; quality: string; bass: number | null;
}

const pcOf = (letter: string, acc: string) => ((LET[letter] + (acc === '#' ? 1 : acc === 'b' ? -1 : 0)) % 12 + 12) % 12;

export function parseChord(tok: string): Chord | null {
  let t = String(tok).trim().replace(/♯/g, '#').replace(/♭/g, 'b');
  if (!t) return null;
  let slash: string | null = null;
  const si = t.indexOf('/');
  if (si > 0 && !/^6\/9/.test(t.slice(si - 1))) { slash = t.slice(si + 1); t = t.slice(0, si); }
  let letter: string, acc: string, q: string;
  let m = t.match(/^(do|r[eé]|mi|fa|sol|la|si)([#b]?)(.*)$/i);
  if (m) { letter = FR[m[1].toLowerCase()]; acc = m[2]; q = m[3]; }
  else {
    m = t.match(/^([A-Ga-g])([#b]?)(.*)$/);
    if (!m) return null;
    letter = m[1].toUpperCase(); acc = m[2]; q = m[3];
  }
  const root = pcOf(letter, acc);
  const iv = QMAP[q] || QMAP[q.toLowerCase()];
  if (!iv) return null;
  const set = new Set(iv.map(x => (root + x) % 12));
  let bass: number | null = null;
  if (slash) {
    const sm = slash.match(/^([A-Ga-g])([#b]?)$/);
    if (!sm) return null;
    bass = pcOf(sm[1].toUpperCase(), sm[2]);
    set.add(bass);
  }
  const pcs = [...set].sort((a, b) => a - b);
  const vec = new Float32Array(12);
  pcs.forEach(p => (vec[p] = 1 / Math.sqrt(pcs.length)));
  const rel = [...new Set(iv.map(x => x % 12))].sort((a, b) => a - b);
  return {
    sym: (acc === '#' ? NS[root] : DISP[root]) + q + (slash ? '/' + slash : ''),
    root, pcs, key: pcs.join(','), vec, quality: q, bass,
    midis: rel.map(x => 48 + root + x), tones: rel.map(x => DISP[(root + x) % 12])
  };
}

const TQ: [string, number[]][] = [['', [0, 4, 7]], ['m', [0, 3, 7]], ['7', [0, 4, 7, 10]], ['maj7', [0, 4, 7, 11]], ['m7', [0, 3, 7, 10]], ['dim', [0, 3, 6]], ['aug', [0, 4, 8]], ['sus4', [0, 5, 7]], ['sus2', [0, 2, 7]], ['6', [0, 4, 7, 9]], ['m7b5', [0, 3, 6, 10]], ['dim7', [0, 3, 6, 9]]];
export interface Tpl { name: string; key: string; vec: Float32Array }
export const TPL: Tpl[] = [];
export const BYKEY: Record<string, string> = {};
for (let r = 0; r < 12; r++) for (const [q, iv] of TQ) {
  const pcs = [...new Set(iv.map(x => (r + x) % 12))].sort((a, b) => a - b), vec = new Float32Array(12);
  pcs.forEach(p => (vec[p] = 1 / Math.sqrt(pcs.length)));
  const o = { name: DISP[r] + q, key: pcs.join(','), vec };
  TPL.push(o);
  if (!BYKEY[o.key]) BYKEY[o.key] = o.name;
}

/** Compare a 12-bin chroma vector with the target chord. */
export function analyse(ch: ArrayLike<number>, T: Chord) {
  let n = 0;
  for (let i = 0; i < 12; i++) n += ch[i] * ch[i];
  n = Math.sqrt(n) || 1;
  const dot = (v: Float32Array) => { let s = 0; for (let i = 0; i < 12; i++) s += ch[i] * v[i]; return s / n; };
  let best = TPL[0], bs = -1, bo = -1;
  for (const t of TPL) { const s = dot(t.vec); if (s > bs) { bs = s; best = t; } if (t.key !== T.key && s > bo) bo = s; }
  const ct = dot(T.vec);
  let name = best.name;
  if (best.key === T.key || ct >= bs) { name = T.sym; bs = Math.max(bs, ct); }
  return { ct, bo, bs, name, bestKey: best.key };
}

/** Transpose a chord symbol by n semitones, keeping its quality. Unknown symbols are returned unchanged. */
export function transposeChord(sym: string, n: number, preferSharp = false): string {
  if (!n) return sym;
  const c = parseChord(sym);
  if (!c) return sym;
  const names = preferSharp ? NS : DISP;
  const r = names[(c.root + n + 120) % 12];
  const b = c.bass === null ? '' : '/' + names[(c.bass + n + 120) % 12];
  return r + c.quality + b;
}
