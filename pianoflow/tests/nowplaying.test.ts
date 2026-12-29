import { describe, expect, it } from 'vitest';
import { parseSxmList, parseSxmNow } from '../src/lib/nowplaying';

describe('SiriusXM', () => {
  it('parses and sorts the channel list', () => {
    const l = parseSxmList({ results: [{ name: 'The Pulse', number: '5', deeplink: 'thepulse' }, { name: 'Hits 1', number: '2', deeplink: 'siriusxmhits1', genres: ['pop'] }, { name: 'x' }] });
    expect(l.map(c => c.deeplink)).toEqual(['siriusxmhits1', 'thepulse']);
  });
  it('parses the current song', () => {
    const t = parseSxmNow({ results: [{ timestamp: '2026-12-29T23:26:20.300Z', track: { title: 'Taste', artists: ['Sabrina Carpenter'] }, spotify: { id: 'abc', albumImageSmall: 's.jpg', albumImageLarge: 'l.jpg' } }] });
    expect(t).toMatchObject({ name: 'Taste', artist: 'Sabrina Carpenter', id: 'abc', uri: 'spotify:track:abc', imageSmall: 's.jpg' });
    expect(parseSxmNow({ results: [] })).toBeNull();
  });
});
