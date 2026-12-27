import { matchKey, slug, type Genre, type Song } from '../data/catalog';
import type { Track } from './spotify';

/** Name the iPhone Shortcut must have, exactly. */
export const SHORTCUT_NAME = 'PianoFlow Shazam';
export const UG_SEARCH = 'https://www.ultimate-guitar.com/search.php?search_type=title&value=';

export const ugSearchUrl = (artist: string, title: string) =>
  UG_SEARCH + encodeURIComponent(`${artist.split(',')[0].trim()} ${title}`.trim()).replace(/%20/g, '+');

export const shortcutUrl = (name = SHORTCUT_NAME) => 'shortcuts://run-shortcut?name=' + encodeURIComponent(name);

export function trackToSong(t: Track, genre?: Genre): Song {
  return { id: slug(t.artist + ' ' + t.name), title: t.name, artist: t.artist, year: t.year, genre, top100: false, lang: genre === 'Québec' || genre === 'Chanson française' ? 'fr' : 'en', custom: true };
}

/** Catalog song matching a Spotify track (ignores "- Remastered" suffixes), else undefined. */
export function findInCatalog(t: Track, songs: Song[]): Song | undefined {
  const clean = t.name.replace(/\s+-\s+.*$/, '');
  const keys = new Set([matchKey(t.name, t.artist), matchKey(clean, t.artist)]);
  return songs.find(s => keys.has(matchKey(s.title, s.artist)));
}
