import { beforeEach, describe, expect, it, vi } from 'vitest';

const search = vi.fn();
const playOnDevice = vi.fn();
vi.mock('./spotifyApi', () => ({ searchTracks: (...a: unknown[]) => search(...a), playOnDevice: (...a: unknown[]) => playOnDevice(...a) }));
vi.mock('./player', () => ({ initPlayer: async () => 'web', getDeviceId: () => 'web' }));

type St = Record<string, unknown> & { me: unknown; trackCache: Record<string, unknown>; current: unknown; nowPlaying: unknown };
const state: St = { me: { id: 'u' }, trackCache: {}, current: null, nowPlaying: null };
Object.assign(state, {
  notify: vi.fn(),
  cacheTrack: (k: string, t: unknown) => (state.trackCache[k] = t),
  play: (s: unknown) => (state.nowPlaying = s),
});
vi.mock('../store/useStore', () => ({
  useStore: { getState: () => state, setState: (f: (s: St) => Partial<St>) => Object.assign(state, f(state)) },
}));

import { playSuggestion } from './actions';

const track = (name: string, artists: string) => ({ id: name, uri: `spotify:track:${name}`, name, artists, album: '', url: '', durationMs: 1 });
const sugg = () => ({ key: 'k', title: 'Señorita', artist: 'Shawn Mendes & Camila Cabello', source: 'billboard', modeLabel: '', shownAt: 0 }) as never;

describe('bouton ▶', () => {
  beforeEach(() => {
    search.mockReset();
    playOnDevice.mockReset();
    (state.notify as ReturnType<typeof vi.fn>).mockReset();
    state.me = { id: 'u' };
    state.trackCache = {};
    state.nowPlaying = null;
  });

  it('cherche la piste manquante puis joue (3e essai : titre seul, bon artiste)', async () => {
    search.mockResolvedValueOnce([]).mockResolvedValueOnce([]).mockResolvedValueOnce([track('Other', 'Someone'), track('Señorita', 'Shawn Mendes, Camila Cabello')]);
    const s = sugg();
    state.current = s;
    await playSuggestion(s);
    expect(playOnDevice).toHaveBeenCalledWith('web', 'spotify:track:Señorita');
    expect((state.current as { track?: unknown }).track).toBeTruthy();
  });

  it('sans connexion : message, aucune lecture', async () => {
    state.me = null;
    await playSuggestion(sugg());
    expect(playOnDevice).not.toHaveBeenCalled();
    expect(state.notify).toHaveBeenCalledWith(expect.stringMatching(/Connecte Spotify/));
  });

  it('introuvable : message, aucune lecture', async () => {
    search.mockResolvedValue([]);
    await playSuggestion(sugg());
    expect(playOnDevice).not.toHaveBeenCalled();
    expect(state.notify).toHaveBeenCalledWith(expect.stringMatching(/introuvable/));
  });
});
