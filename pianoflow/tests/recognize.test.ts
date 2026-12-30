import { describe, expect, it } from 'vitest';
import { cleanTitle, findInCatalog, parseAudd, pickMime, trackToSong, ugSearchUrl } from '../src/lib/recognize';
import { parseNowPlaying, type Track } from '../src/lib/spotify';
import type { Song } from '../src/data/catalog';

const raw = { id: 'x', uri: 'spotify:track:x', name: 'Let It Be - Remastered 2009', duration_ms: 243000, artists: [{ name: 'The Beatles' }], album: { name: 'Let It Be', release_date: '1970-03-06', images: [{ url: 'big', width: 640 }, { url: 'mid', width: 300 }, { url: 'sm', width: 64 }] } };

describe('recognize', () => {
  it('builds UG search urls with accents and &', () => {
    expect(ugSearchUrl('Céline Dion, Peabo Bryson', 'Beauty & the Beast')).toBe('https://www.ultimate-guitar.com/search.php?search_type=title&value=C%C3%A9line+Dion+Beauty+%26+the+Beast');
  });
  it('cleans Spotify titles for UG search', () => {
    expect(cleanTitle('Let It Be - Remastered 2009')).toBe('Let It Be');
    expect(cleanTitle('Lose Control (feat. X)')).toBe('Lose Control');
    expect(cleanTitle('Hallelujah [Live]')).toBe('Hallelujah');
    expect(cleanTitle("Don't Stop Me Now (Live)")).toBe("Don't Stop Me Now");
    expect(ugSearchUrl('The Beatles', 'Let It Be - Remastered 2009')).toMatch(/value=The\+Beatles\+Let\+It\+Be$/);
  });
  it('parses currently-playing', () => {
    expect(parseNowPlaying(null)).toBeNull();
    expect(parseNowPlaying({ item: null })).toBeNull();
    expect(parseNowPlaying({ item: raw, currently_playing_type: 'episode' })).toBeNull();
    const t = parseNowPlaying({ item: raw, currently_playing_type: 'track' })!;
    expect(t.artist).toBe('The Beatles');
    expect(t.year).toBe(1970);
  });
  it('matches a Spotify track to the catalog, else makes a custom song', () => {
    const t = parseNowPlaying({ item: raw }) as Track;
    const songs: Song[] = [{ id: 'let-it-be', title: 'Let It Be', artist: 'The Beatles', year: 1970, top100: true, lang: 'en' }];
    expect(findInCatalog(t, songs)?.id).toBe('let-it-be');
    expect(findInCatalog(t, [])).toBeUndefined();
    expect(trackToSong(t).custom).toBe(true);
  });
  it('parses AudD responses', () => {
    expect(parseAudd({ status: 'success', result: null })).toBeNull();
    const h = parseAudd({ status: 'success', result: { title: 'Hallelujah', artist: 'Jeff Buckley', release_date: '1994-08-23', spotify: { id: 'abc', album: { images: [{ url: 'l' }, { url: 'm' }] } } } })!;
    expect(h).toMatchObject({ title: 'Hallelujah', artist: 'Jeff Buckley', year: 1994, image: 'm', spotifyId: 'abc' });
    expect(() => parseAudd({ status: 'error', error: { error_code: 901, error_message: 'limit' } })).toThrow(/Limite/);
  });
  it('picks a recording format', () => {
    expect(pickMime(m => m === 'audio/mp4')).toBe('audio/mp4');
    expect(pickMime(m => m.startsWith('audio/webm'))).toBe('audio/webm;codecs=opus');
    expect(pickMime(() => false)).toBe('');
  });
});

describe('cleanTitle : versions Shazam', () => {
  it('retire les précisions de version', () => {
    for (const [a, b] of [['Bohemian Rhapsody (Remastered 2011)', 'Bohemian Rhapsody'], ['Lose Control (Live)', 'Lose Control'], ['Layla (Acoustic Version)', 'Layla'], ['Hello (Radio Edit)', 'Hello'], ["Love Story (Taylor's Version)", 'Love Story'], ['Stay (with Justin Bieber)', 'Stay']])
      expect(cleanTitle(a)).toBe(b);
  });
  it('garde les parenthèses du vrai titre', () => {
    for (const t of ['A Bar Song (Tipsy)', "I'm Good (Blue)", "Don't You (Forget About Me)", '(I Can’t Get No) Satisfaction']) expect(cleanTitle(t)).toBe(t);
  });
});
