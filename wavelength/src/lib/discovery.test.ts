import { describe, expect, it, vi } from 'vitest';

// Modules qui touchent au navigateur : inutiles pour ce test.
vi.mock('./spotifyApi', () => ({ searchTracks: vi.fn() }));
vi.mock('../store/useStore', () => ({ useStore: { getState: () => ({}) } }));

import { GENRES } from '../data/genres';
import { pickGenreTrack } from './discovery';
import type { TrackLite } from './spotifyApi';
import { songKey } from './suggest';

const t = (name: string, artists: string): TrackLite => ({ id: name, uri: `spotify:track:${name}`, name, artists, album: '', url: '', durationMs: 1 });
const classic = GENRES.find((g) => g.id === 'classic-rock')!;

describe('suggestions par style', () => {
  it('chaque style a au moins 15 artistes de référence', () => {
    for (const g of GENRES) expect(g.artists.length, g.label).toBeGreaterThanOrEqual(15);
  });

  it('cherche par artiste de référence et écarte reprises, live et remix', async () => {
    const queries: string[] = [];
    const search = async (q: string) => {
      queries.push(q);
      const artist = q.match(/artist:"(.+)"/)![1];
      return [t('Hit (Live)', artist), t('Hit Remix', artist), t('Hit', 'Some Cover Band'), t('Vrai Hit', `${artist}, Guest`)];
    };
    for (let i = 0; i < 20; i++) {
      const res = (await pickGenreTrack(classic, new Set(), search))!;
      expect(classic.artists).toContain(res.artist);
      expect(res.track.name).toBe('Vrai Hit');
    }
    expect(queries.every((q) => /^artist:".+"$/.test(q))).toBe(true);
  });

  it('reconnaît un artiste dont le nom contient une virgule', async () => {
    const funk = { ...GENRES.find((g) => g.id === 'funk')!, artists: ['Earth, Wind & Fire'] };
    const res = await pickGenreTrack(funk, new Set(), async () => [t('September', 'Earth, Wind & Fire'), t('Fake', 'Earth')]);
    expect(res?.track.name).toBe('September');
  });

  it('choisit parmi les titres les plus populaires de l’artiste', async () => {
    const pops = [10, 90, 20, 80, 30, 70, 40, 60];
    const search = async (q: string) => {
      const artist = q.match(/artist:"(.+)"/)![1];
      return pops.map((p) => ({ ...t(`Song ${p}`, artist), popularity: p }));
    };
    for (let i = 0; i < 30; i++) {
      const res = (await pickGenreTrack(classic, new Set(), search))!;
      expect(res.track.popularity).toBeGreaterThanOrEqual(60);
    }
  });

  it('ne répète pas une chanson déjà vue et essaie un autre artiste', async () => {
    const seen = new Set<string>();
    const search = async (q: string) => {
      const artist = q.match(/artist:"(.+)"/)![1];
      return [t(`Song of ${artist}`, artist)];
    };
    for (let i = 0; i < 6; i++) {
      const res = (await pickGenreTrack(classic, seen, search))!;
      const key = songKey(res.track.name, res.track.artists);
      expect(seen.has(key)).toBe(false);
      seen.add(key);
    }
  });
});
