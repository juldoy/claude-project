import { describe, expect, it } from 'vitest';
import { parseShazamUrl } from '../src/lib/nowsong';
describe('parseShazamUrl', () => {
  const url = (t: string, a: string) => `?shazam=1&title=${encodeURIComponent(t)}&artist=${encodeURIComponent(a)}`;
  it('accents, &, apostrophes', () => {
    expect(parseShazamUrl(url("L'étoile & moi + toi", 'Coeur de pirate'))).toEqual({ title: "L'étoile & moi + toi", artist: 'Coeur de pirate' });
  });
  it('non reconnue ou ouverture normale', () => {
    expect(parseShazamUrl('?shazam=1&title=&artist=')).toBeNull();
    expect(parseShazamUrl('?code=abc')).toBeUndefined();
    expect(parseShazamUrl('')).toBeUndefined();
  });
});
