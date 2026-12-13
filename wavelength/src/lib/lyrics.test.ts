import { afterEach, describe, expect, it, vi } from 'vitest';
import { activeLine, cleanTitle, fetchLyrics, mainArtist, parseLrc } from './lyrics';

const json = (status: number, body: unknown) => ({ ok: status < 300, status, json: async () => body });

describe('paroles', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('lit le format LRC', () => {
    const l = parseLrc('[00:12.50] Ligne A\n[00:15.00]\n[01:02.00][01:30.00] Refrain\nbruit');
    expect(l.map((x) => x.t)).toEqual([12500, 15000, 62000, 90000]);
    expect(l[1].line).toBe('');
    expect(activeLine(l, 70000)).toBe(2);
    expect(activeLine(l, 1000)).toBe(-1);
  });

  it('nettoie titres et artistes', () => {
    expect(cleanTitle('Stairway to Heaven - Remaster')).toBe('Stairway to Heaven');
    expect(cleanTitle('Señorita (feat. Camila Cabello)')).toBe('Señorita');
    expect(cleanTitle('Hey Jude - 2015 Remastered Version')).toBe('Hey Jude');
    expect(mainArtist('Shawn Mendes, Camila Cabello')).toBe('Shawn Mendes');
  });

  it('se rabat sur la recherche si /get ne trouve rien', async () => {
    const fetch = vi.fn().mockResolvedValueOnce(json(404, {})).mockResolvedValueOnce(json(200, [{ plainLyrics: null }, { syncedLyrics: '[00:01.00] Bonjour', plainLyrics: 'Bonjour' }]));
    vi.stubGlobal('fetch', fetch);
    const l = await fetchLyrics({ title: 'Test - Remastered 2011', artist: 'Artiste' });
    expect(fetch.mock.calls[0][0]).toContain('/get?track_name=Test&artist_name=Artiste');
    expect(fetch.mock.calls[1][0]).toContain('/search?');
    expect(l?.synced?.[0]).toEqual({ t: 1000, line: 'Bonjour' });
  });

  it('signale un instrumental', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(json(200, { instrumental: true })));
    expect(await fetchLyrics({ title: 'Instru', artist: 'X' })).toEqual({ instrumental: true });
  });
});
