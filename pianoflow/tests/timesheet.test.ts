import { describe, expect, it } from 'vitest';
import { lineAtTime, parseChordPro, timeSheet } from '../src/lib/chordpro';

const sheet = parseChordPro(`{comment: Intro}
[C] [Am] [F] [G]
[C]I heard there was a [Am]secret chord
That David [C]played, and it [Am]pleased the Lord
[F]But you don't really [G]care for music, do you?
[C] [G]`);
const lrc = [
  { t: 10000, text: 'I heard there was a secret chord' },
  { t: 15000, text: 'That David played and it pleased the Lord' },
  { t: 20000, text: "But you don't really care for music, do ya?" },
];

describe('timeSheet', () => {
  const times = timeSheet(sheet, lrc, 40000);
  it('matches lyric lines despite punctuation / small differences', () => {
    expect(times[2]).toBe(10000);
    expect(times[3]).toBe(15000);
    expect(times[4]).toBe(20000);
  });
  it('interpolates chord-only lines and leaves sections untimed', () => {
    expect(times[0]).toBeUndefined();
    expect(times[1]).toBeGreaterThanOrEqual(0);
    expect(times[1]).toBeLessThan(10000);
    expect(times[5]).toBeGreaterThan(20000);
  });
  it('finds the current line', () => {
    expect(lineAtTime(times, 16000)).toBe(3);
    expect(lineAtTime(times, 0)).toBe(1);
  });
  it('spreads lines over the duration without synced lyrics', () => {
    const t = timeSheet(sheet, null, 50000);
    expect(t[1]).toBe(0);
    expect(t[5]).toBe(40000);
  });
});
