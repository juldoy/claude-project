import { describe, expect, it } from 'vitest';
import { parseChord, analyse, transposeChord } from '../src/chordrush/theory';
import { parseChordPro, sheetChords, ugToChordPro, normalizeSheet, uniqueChords } from '../src/lib/chordpro';
import { parseLrc, lineAt } from '../src/lib/lyrics';
import { CATALOG, filterSongs, EMPTY_FILTERS, decadeOf } from '../src/data/catalog';

describe('parseChord', () => {
  it('parses English, French and slash chords', () => {
    expect(parseChord('Am')!.pcs).toEqual([0, 4, 9]);
    expect(parseChord('Sol')!.sym).toBe('G');
    expect(parseChord('Mim')!.sym).toBe('Em');
    expect(parseChord('C/E')!.bass).toBe(4);
    expect(parseChord('F#m7')!.sym).toBe('F#m7');
    expect(parseChord('Hello')).toBeNull();
  });
  it('analyse recognises a clean chroma', () => {
    const T = parseChord('G')!;
    const ch = new Float32Array(12); [7, 11, 2].forEach(i => (ch[i] = 1));
    const a = analyse(ch, T);
    expect(a.name).toBe('G');
    expect(a.ct).toBeGreaterThan(0.99);
  });
});

describe('transpose', () => {
  it('keeps quality and bass', () => {
    expect(transposeChord('Am7', 2)).toBe('Bm7');
    expect(transposeChord('C/E', -1)).toBe('B/Eb');
    expect(transposeChord('N.C.', 3)).toBe('N.C.');
  });
});

describe('ChordPro', () => {
  const src = '{c: Refrain}\n[C]Let it [G]be, let it [Am]be\n[F]   [C]';
  it('parses segments and sections', () => {
    const l = parseChordPro(src);
    expect(l[0]).toEqual({ kind: 'section', label: 'Refrain' });
    expect(l[1].kind === 'line' && l[1].segs.map(s => s.chord)).toEqual(['C', 'G', 'Am']);
  });
  it('extracts and transposes the chord list', () => {
    expect(sheetChords(src)).toEqual(['C', 'G', 'Am', 'F', 'C']);
    expect(uniqueChords(src, 2)).toEqual(['D', 'A', 'Bm', 'G']);
  });
});

describe('Ultimate Guitar paste', () => {
  it('merges chords over lyrics into ChordPro', () => {
    const ug = '[Verse 1]\nC         G\nWhen I find myself\nAm        F\nMother Mary comes\n\n[Chorus]\nC  G  Am  F';
    const out = ugToChordPro(ug);
    expect(out).toContain('{comment: Verse 1}');
    expect(out).toContain('[C]When I fin[G]d myself');
    expect(out).toContain('[Am]Mother Mar[F]y comes');
    expect(out).toContain('[C] [G] [Am] [F]');
  });
  it('strips [ch] tags and leaves ChordPro alone', () => {
    expect(normalizeSheet('[ch]Am[/ch]\nHello')).toBe('[Am]Hello');
    expect(normalizeSheet('[C]Hi')).toBe('[C]Hi');
  });
});

describe('LRC', () => {
  it('parses and finds the current line', () => {
    const l = parseLrc('[00:01.50] One\n[00:04.00] Two\n[01:00.00] Three');
    expect(l.map(x => x.t)).toEqual([1500, 4000, 60000]);
    expect(lineAt(l, 0)).toBe(-1);
    expect(lineAt(l, 4500)).toBe(1);
  });
});

describe('catalog', () => {
  it('has unique ids and filters work', () => {
    expect(new Set(CATALOG.map(s => s.id)).size).toBe(CATALOG.length);
    const r = filterSongs(CATALOG, { ...EMPTY_FILTERS, decades: [1970], top100: true });
    expect(r.length).toBeGreaterThan(5);
    expect(r.every(s => decadeOf(s.year) === 1970 && s.top100)).toBe(true);
    expect(filterSongs(CATALOG, { ...EMPTY_FILTERS, q: 'celine' }).length).toBeGreaterThan(3);
  });
});
