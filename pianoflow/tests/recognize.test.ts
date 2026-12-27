import { describe, expect, it } from 'vitest';
import { findInCatalog, shortcutUrl, trackToSong, ugSearchUrl } from '../src/lib/recognize';
import { parseNowPlaying, type Track } from '../src/lib/spotify';
import type { Song } from '../src/data/catalog';

const raw = { id: 'x', uri: 'spotify:track:x', name: 'Let It Be - Remastered 2009', duration_ms: 243000, artists: [{ name: 'The Beatles' }], album: { name: 'Let It Be', release_date: '1970-03-06', images: [{ url: 'big', width: 640 }, { url: 'mid', width: 300 }, { url: 'sm', width: 64 }] } };

describe('recognize', () => {
  it('builds UG search urls with accents and &', () => {
    expect(ugSearchUrl('Céline Dion, Peabo Bryson', 'Beauty & the Beast')).toBe('https://www.ultimate-guitar.com/search.php?search_type=title&value=C%C3%A9line+Dion+Beauty+%26+the+Beast');
    expect(shortcutUrl()).toBe('shortcuts://run-shortcut?name=PianoFlow%20Shazam');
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
});
