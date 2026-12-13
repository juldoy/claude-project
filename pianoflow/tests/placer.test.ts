import { describe, expect, it } from 'vitest';
import { diatonicChords, fromChordPro, toChordPro, placeChordAt, lyricsToLines, appendGridChord, undoGrid, chordAtTime, attachTimes, normalizeSheet } from '../src/lib/chordpro';
import { parseChord } from '../src/chordrush/theory';
import { PROGRESSIONS } from '../src/data/progressions';
import { CATALOG } from '../src/data/catalog';

describe('diatonic chords', () => {
  it('major and minor keys', () => {
    expect(diatonicChords(0, false)).toEqual(['C', 'Dm', 'Em', 'F', 'G', 'Am', 'Bdim']);
    expect(diatonicChords(9, true)).toEqual(['Am', 'Bdim', 'C', 'Dm', 'Em', 'F', 'G']);
    expect(diatonicChords(4, false)).toEqual(['E', 'F#m', 'G#m', 'A', 'B', 'C#m', 'D#dim']);
    expect(diatonicChords(5, false)).toEqual(['F', 'Gm', 'Am', 'Bb', 'C', 'Dm', 'Edim']);
  });
});

describe('placer model', () => {
  it('places and removes a chord on a word', () => {
    let l = lyricsToLines([{ text: 'Hello my friend' }]);
    l = placeChordAt(l, 0, 2, 'G');
    l = placeChordAt(l, 0, 0, 'C');
    expect(toChordPro(l)).toBe('[C]Hello my [G]friend');
    l = placeChordAt(l, 0, 2, null);
    expect(toChordPro(l)).toBe('[C]Hello my friend');
  });
  it('round-trips ChordPro, including mid-word chords and sections', () => {
    const src = '{c: Refrain}\n[C]When I fin[G]d myself\n[F] [C]';
    expect(toChordPro(fromChordPro(src))).toBe(src);
    expect(toChordPro(fromChordPro(normalizeSheet('Am   F\nMother Mary')))).toBe('[Am]Mothe[F]r Mary');
  });
  it('builds and undoes a grid', () => {
    let l = appendGridChord([{ kind: 'section', label: 'Couplet' }], 'C');
    l = appendGridChord(l, 'G');
    expect(toChordPro(l)).toBe('{c: Couplet}\n[C] [G]');
    expect(toChordPro(undoGrid(l))).toBe('{c: Couplet}\n[C]');
  });
  it('estimates the word for a live tap', () => {
    const l = lyricsToLines([{ text: 'one two three four', t: 1000 }, { text: 'five six', t: 5000 }]);
    expect(chordAtTime(l, 0)).toEqual([0, 0]);
    expect(chordAtTime(l, 3100)).toEqual([0, 2]);
    expect(chordAtTime(l, 6000)).toEqual([1, 0]);
    const att = attachTimes(fromChordPro('[C]One two\nThree'), [{ t: 10, text: 'one two' }, { t: 20, text: 'three' }]);
    expect(att.map(x => (x.kind === 'line' ? x.t : null))).toEqual([10, 20]);
  });
});

describe('starter grids', () => {
  it('match catalog songs and only use known chords', () => {
    const ids = new Set(CATALOG.map(s => s.id));
    for (const [id, g] of Object.entries(PROGRESSIONS)) {
      expect(ids.has(id), id).toBe(true);
      expect(parseChord(g.key), id).not.toBeNull();
      for (const [, seq] of g.sections) for (const c of seq.split(/\s+/)) expect(parseChord(c), `${id}: ${c}`).not.toBeNull();
    }
  });
});
