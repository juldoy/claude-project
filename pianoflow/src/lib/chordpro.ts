import { parseChord, transposeChord } from '../chordrush/theory';
import { DISP as FLATS, NS as SHARPS } from '../chordrush/theory';

export interface Segment { chord: string; text: string }
export type SheetLine =
  | { kind: 'section'; label: string }
  | { kind: 'line'; segs: Segment[] }
  | { kind: 'empty' };

/** Parse ChordPro text: [C]Hello [G]world, {comment: Verse} / {c: …} / {soc} directives. */
export function parseChordPro(src: string, transpose = 0): SheetLine[] {
  const out: SheetLine[] = [];
  for (const raw of src.replace(/\r/g, '').split('\n')) {
    const line = raw.replace(/\s+$/, '');
    if (!line.trim()) { out.push({ kind: 'empty' }); continue; }
    const dir = line.trim().match(/^\{\s*([a-z_]+)\s*(?::\s*(.*?))?\s*\}$/i);
    if (dir) {
      const d = dir[1].toLowerCase(), v = dir[2] || '';
      if (['c', 'comment', 'ci', 'section'].includes(d) && v) out.push({ kind: 'section', label: v });
      else if (d === 'soc' || d === 'start_of_chorus') out.push({ kind: 'section', label: v || 'Refrain' });
      else if (d === 'sov' || d === 'start_of_verse') out.push({ kind: 'section', label: v || 'Couplet' });
      continue;
    }
    const segs: Segment[] = [];
    const re = /\[([^\]]*)\]/g;
    let last = 0, chord = '', m: RegExpExecArray | null;
    while ((m = re.exec(line))) {
      const text = line.slice(last, m.index);
      if (text || chord) segs.push({ chord, text });
      chord = transposeChord(m[1].trim(), transpose);
      last = m.index + m[0].length;
    }
    segs.push({ chord, text: line.slice(last) });
    out.push({ kind: 'line', segs: segs.filter(s => s.chord || s.text) });
  }
  return out;
}

/** Ordered chord list of a sheet (consecutive repeats collapsed), for Chord Rush. */
export function sheetChords(src: string, transpose = 0): string[] {
  const res: string[] = [];
  for (const l of parseChordPro(src, transpose)) {
    if (l.kind !== 'line') continue;
    for (const s of l.segs) if (s.chord && parseChord(s.chord) && res[res.length - 1] !== s.chord) res.push(s.chord);
  }
  return res;
}

export function uniqueChords(src: string, transpose = 0): string[] {
  return [...new Set(sheetChords(src, transpose))];
}

export function hasChords(src: string) { return /\[[^\]]+\]/.test(src); }

/** Transpose all [chords] in the source text itself. */
export function transposeSource(src: string, n: number): string {
  return src.replace(/\[([^\]]*)\]/g, (_, c) => '[' + transposeChord(c.trim(), n) + ']');
}

/* ---------- Ultimate Guitar (copied text) to ChordPro ---------- */

const NOISE = /^(N\.?C\.?|x\d+|\d+x|\||-|%|\(|\)|\/)+$/i;
function isChordToken(t: string) {
  const c = t.replace(/^\(|\)$/g, '');
  return !!parseChord(c) || NOISE.test(t);
}
function isChordLine(line: string) {
  const toks = line.trim().split(/\s+/).filter(Boolean);
  if (!toks.length) return false;
  const real = toks.filter(t => parseChord(t.replace(/^\(|\)$/g, '')));
  return real.length > 0 && toks.every(isChordToken);
}
const isTabLine = (l: string) => /^[eBGDAEbgdae]\s*\|[-\d|hpbr/\\~x ]+/.test(l.trim());

/** Convert "chords over lyrics" text (as copied from Ultimate Guitar) into ChordPro. */
export function ugToChordPro(input: string): string {
  const lines = input.replace(/\r/g, '').replace(/\[\/?(ch|tab)\]/g, '').split('\n');
  const out: string[] = [];
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].replace(/\t/g, '    ').replace(/\s+$/, '');
    const sec = line.trim().match(/^\[([^\]]+)\]$/);
    if (sec && !parseChord(sec[1])) { out.push(`{comment: ${sec[1]}}`); continue; }
    if (isTabLine(line)) continue;
    if (isChordLine(line)) {
      const chords: { pos: number; c: string }[] = [];
      const re = /\S+/g;
      let m: RegExpExecArray | null;
      while ((m = re.exec(line))) {
        const c = m[0].replace(/^\(|\)$/g, '');
        if (parseChord(c)) chords.push({ pos: m.index, c });
      }
      const next = lines[i + 1] !== undefined ? lines[i + 1].replace(/\t/g, '    ').replace(/\s+$/, '') : undefined;
      const lyricNext = next !== undefined && next.trim() !== '' && !isChordLine(next) && !/^\[[^\]]+\]$/.test(next.trim()) && !isTabLine(next);
      if (lyricNext) {
        let txt = next!;
        const maxPos = Math.max(...chords.map(c => c.pos));
        if (txt.length < maxPos) txt = txt.padEnd(maxPos, ' ');
        for (let k = chords.length - 1; k >= 0; k--) txt = txt.slice(0, chords[k].pos) + `[${chords[k].c}]` + txt.slice(chords[k].pos);
        out.push(txt.replace(/\s+$/, ''));
        i++;
      } else {
        out.push(chords.map(c => `[${c.c}]`).join(' '));
      }
      continue;
    }
    out.push(line);
  }
  return out.join('\n').replace(/\n{3,}/g, '\n\n').trim();
}

/** Accepts either ChordPro or UG text; returns ChordPro. */
export function normalizeSheet(input: string): string {
  if (hasChords(input) && !/\[(ch|tab)\]/.test(input)) {
    // looks like ChordPro already if a bracket holds a chord
    const m = input.match(/\[([^\]]+)\]/g) || [];
    if (m.some(x => parseChord(x.slice(1, -1)))) return input.trim();
  }
  return ugToChordPro(input);
}

/* ---------- Touch chord placer model ---------- */

/** Marks a word piece glued to the previous one (chord in the middle of a word). */
export const GLUE = '\u2060';

export type PLine =
  | { kind: 'section'; label: string }
  | { kind: 'line'; words: string[]; chords: (string | null)[]; t?: number };

const SHARP_MAJ = [7, 2, 9, 4, 11, 6];
const SHARP_MIN = [4, 11, 6, 1, 8];
/** The 7 chords of a key (natural minor for minor keys), spelled with sharps or flats like the key. */
export function diatonicChords(root: number, minor: boolean): string[] {
  const names = (minor ? SHARP_MIN : SHARP_MAJ).includes(root) ? SHARPS : FLATS;
  const steps = minor ? [0, 2, 3, 5, 7, 8, 10] : [0, 2, 4, 5, 7, 9, 11];
  const qual = minor ? ['m', 'dim', '', 'm', 'm', '', ''] : ['', 'm', 'm', '', '', 'm', 'dim'];
  return steps.map((s, i) => names[(root + s) % 12] + qual[i]);
}
export const keyName = (root: number, minor: boolean) => ((minor ? SHARP_MIN : SHARP_MAJ).includes(root) ? SHARPS : FLATS)[root] + (minor ? 'm' : '');

/** Lyrics text (one line per lyric line) to editable lines. */
export function lyricsToLines(rows: { text: string; t?: number }[]): PLine[] {
  return rows.map(r => {
    const words = r.text.trim() ? r.text.trim().split(/\s+/) : [];
    return { kind: 'line' as const, words, chords: words.map(() => null), t: r.t };
  });
}

/** ChordPro to editable lines: each chord attaches to the word that follows it ('' = chord without lyric). */
export function fromChordPro(src: string): PLine[] {
  const out: PLine[] = [];
  for (const l of parseChordPro(src)) {
    if (l.kind === 'section') { out.push(l); continue; }
    if (l.kind === 'empty') { out.push({ kind: 'line', words: [], chords: [] }); continue; }
    const words: string[] = [], chords: (string | null)[] = [];
    for (const s of l.segs) {
      const ws = s.text.split(/\s+/);
      const glued = words.length > 0 && s.text !== '' && !/^\s/.test(s.text);
      ws.forEach((w, i) => {
        if (i === 0 && s.chord) { words.push(glued ? GLUE + w : w); chords.push(s.chord); }
        else if (i === 0 && glued && w) { words[words.length - 1] += w; }
        else if (w) { words.push(w); chords.push(null); }
      });
    }
    out.push({ kind: 'line', words, chords });
  }
  return out;
}

export function toChordPro(lines: PLine[]): string {
  return lines.map(l => {
    if (l.kind === 'section') return `{c: ${l.label}}`;
    return l.words.map((w, i) => (i && !w.startsWith(GLUE) ? ' ' : '') + (l.chords[i] ? `[${l.chords[i]}]` : '') + w.replace(GLUE, '')).join('').replace(/\s+$/, '');
  }).join('\n').replace(/\n{3,}/g, '\n\n').trim();
}

/** Set (or clear with null) the chord on a word; returns a new array. */
export function placeChordAt(lines: PLine[], li: number, wi: number, chord: string | null): PLine[] {
  return lines.map((l, i) => {
    if (i !== li || l.kind !== 'line') return l;
    const chords = [...l.chords];
    chords[wi] = chord;
    return { ...l, chords };
  });
}

/** Append a chord to the last chord-only line of the grid (creating it if needed). */
export function appendGridChord(lines: PLine[], chord: string): PLine[] {
  const out = [...lines];
  const last = out[out.length - 1];
  if (last && last.kind === 'line' && last.words.every(w => w === '') && last.words.length < 8) {
    out[out.length - 1] = { ...last, words: [...last.words, ''], chords: [...last.chords, chord] };
  } else out.push({ kind: 'line', words: [''], chords: [chord] });
  return out;
}
export function undoGrid(lines: PLine[]): PLine[] {
  const out = [...lines];
  const last = out[out.length - 1];
  if (!last) return out;
  if (last.kind === 'section' || last.words.length <= 1) out.pop();
  else out[out.length - 1] = { ...last, words: last.words.slice(0, -1), chords: last.chords.slice(0, -1) };
  return out;
}

/** Copy timestamps of synced lyrics onto lines whose text matches, in order. */
export function attachTimes(lines: PLine[], synced: { t: number; text: string }[]): PLine[] {
  const norm = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '');
  let k = 0;
  return lines.map(l => {
    if (l.kind !== 'line' || !l.words.some(Boolean)) return l;
    const txt = norm(l.words.join('').replace(/\u2060/g, ''));
    for (let j = k; j < Math.min(synced.length, k + 6); j++) {
      if (norm(synced[j].text) === txt) { k = j + 1; return { ...l, t: synced[j].t }; }
    }
    return l;
  });
}

/** Where to put a chord tapped at time ms: [line index, word index] estimated within the current lyric line. */
export function chordAtTime(lines: PLine[], ms: number): [number, number] | null {
  const timed = lines.map((l, i) => ({ l, i })).filter(x => x.l.kind === 'line' && x.l.t !== undefined && x.l.words.length) as { l: Extract<PLine, { kind: 'line' }>; i: number }[];
  let cur = -1;
  for (let j = 0; j < timed.length; j++) if (timed[j].l.t! <= ms) cur = j;
  if (cur < 0) return timed.length ? [timed[0].i, 0] : null;
  const { l, i } = timed[cur];
  const end = timed[cur + 1]?.l.t ?? l.t! + 4000;
  const frac = Math.max(0, Math.min(0.999, (ms - l.t!) / Math.max(1, end - l.t!)));
  return [i, Math.floor(frac * l.words.length)];
}

/* ---------- Feuille synchronisée avec la chanson ---------- */
const words = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);
const similarity = (a: string[], b: string[]) => {
  if (!a.length || !b.length) return 0;
  const bag = new Map<string, number>();
  for (const w of b) bag.set(w, (bag.get(w) || 0) + 1);
  let common = 0;
  for (const w of a) { const n = bag.get(w); if (n) { common++; bag.set(w, n - 1); } }
  return (2 * common) / (a.length + b.length);
};

/**
 * Heure (ms) de chaque ligne de la feuille, d'après les paroles synchronisées LRCLIB.
 * Correspondance approximative dans l'ordre ; les lignes sans correspondance (accords seuls, etc.)
 * sont interpolées. Sans paroles synchronisées : réparties sur la durée de la chanson.
 */
export function timeSheet(lines: SheetLine[], synced: { t: number; text: string }[] | null, durationMs = 0): (number | undefined)[] {
  const idx = lines.map((l, i) => (l.kind === 'line' ? i : -1)).filter(i => i >= 0);
  const out: (number | undefined)[] = lines.map(() => undefined);
  if (!idx.length) return out;
  const known = new Map<number, number>();
  if (synced?.length) {
    const lrc = synced.map(s => words(s.text));
    let k = 0;
    for (const i of idx) {
      const l = lines[i] as Extract<SheetLine, { kind: 'line' }>;
      const w = words(l.segs.map(s => s.text).join(''));
      if (w.length < 2) continue;
      let best = -1, score = 0.5;
      for (let j = k; j < Math.min(lrc.length, k + 10); j++) {
        const sc = similarity(w, lrc[j]) - (j - k) * 0.01;
        if (sc > score) { score = sc; best = j; }
      }
      if (best >= 0) { known.set(i, synced[best].t); k = best + 1; }
    }
  }
  if (!known.size) {
    if (!durationMs) return out;
    idx.forEach((i, n) => { out[i] = (n / idx.length) * durationMs; });
    return out;
  }
  // interpolation entre les lignes connues (en rang de ligne)
  const anchors = [...known.entries()];
  const endT = Math.max(durationMs, anchors[anchors.length - 1][1] + 4000);
  idx.forEach((i, n) => {
    if (known.has(i)) { out[i] = known.get(i); return; }
    const prev = [...anchors].reverse().find(([j]) => j < i), next = anchors.find(([j]) => j > i);
    const rank = (j: number) => idx.indexOf(j);
    if (prev && next) out[i] = prev[1] + ((next[1] - prev[1]) * (n - rank(prev[0]))) / (rank(next[0]) - rank(prev[0]));
    else if (next) out[i] = (next[1] * n) / Math.max(1, rank(next[0]));
    else if (prev) out[i] = prev[1] + ((endT - prev[1]) * (n - rank(prev[0]))) / Math.max(1, idx.length - rank(prev[0]));
  });
  return out;
}

/** Index of the sheet line being played at `ms` (-1 before the first). */
export function lineAtTime(times: (number | undefined)[], ms: number): number {
  let cur = -1;
  times.forEach((t, i) => { if (t !== undefined && t <= ms && (cur < 0 || t >= times[cur]!)) cur = i; });
  return cur;
}
