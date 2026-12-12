import { parseChord, transposeChord } from '../chordrush/theory';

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
