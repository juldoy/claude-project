import { beforeEach, describe, expect, it, vi } from 'vitest';

const search = vi.fn();
const playOnDevice = vi.fn();
const transfer = vi.fn();
const reconnect = vi.fn();
vi.mock('./spotifyApi', () => ({ searchTracks: (...a: unknown[]) => search(...a), playOnDevice: (...a: unknown[]) => playOnDevice(...a), transferPlayback: (...a: unknown[]) => transfer(...a) }));
let mobile = false;
const connectPlay = vi.fn();
vi.mock('./player', () => ({
  initPlayer: async () => 'web',
  getDeviceId: () => 'web',
  reconnectPlayer: () => reconnect(),
  isMobile: () => mobile,
}));
vi.mock('./connect', () => ({
  connectPlay: (...a: unknown[]) => connectPlay(...a),
  stopConnect: () => {},
  connectNext: async () => {},
  connectQueue: async () => {},
  getStartedUri: () => null,
  setStartedUri: () => {},
}));

type St = Record<string, unknown> & { me: unknown; trackCache: Record<string, unknown>; current: unknown; nowPlaying: unknown };
const state: St = { me: { id: 'u' }, trackCache: {}, current: null, nowPlaying: null };
Object.assign(state, {
  notify: vi.fn(),
  cacheTrack: (k: string, t: unknown) => (state.trackCache[k] = t),
  play: (s: unknown) => (state.nowPlaying = s),
});
vi.mock('../store/useStore', () => ({
  useStore: { getState: () => state, setState: (f: Partial<St> | ((s: St) => Partial<St>)) => Object.assign(state, typeof f === 'function' ? f(state) : f) },
}));

import { playSuggestion, playWithRetry } from './actions';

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

const lost = Object.assign(new Error('Device not found'), { status: 404 });

describe('« Device not found »', () => {
  beforeEach(() => {
    playOnDevice.mockReset();
    transfer.mockReset();
    reconnect.mockReset();
  });

  it('active l’appareil puis réessaie', async () => {
    playOnDevice.mockRejectedValueOnce(lost).mockResolvedValueOnce(null);
    await playWithRetry('web', 'u');
    expect(transfer).toHaveBeenCalledWith('web');
    expect(reconnect).not.toHaveBeenCalled();
    expect(playOnDevice).toHaveBeenCalledTimes(2);
  });

  it('reconnecte le lecteur web si l’appareil reste introuvable', async () => {
    playOnDevice.mockRejectedValueOnce(lost).mockRejectedValueOnce(lost).mockResolvedValueOnce(null);
    reconnect.mockResolvedValue('web2');
    await playWithRetry('web', 'u');
    expect(playOnDevice).toHaveBeenLastCalledWith('web2', 'u');
  });

  it('ne réessaie pas pour une autre erreur', async () => {
    playOnDevice.mockRejectedValueOnce(Object.assign(new Error('Premium required'), { status: 403 }));
    await expect(playWithRetry('web', 'u')).rejects.toThrow('Premium');
    expect(transfer).not.toHaveBeenCalled();
  });
});

describe('iPhone (sans lecteur web)', () => {
  beforeEach(() => {
    mobile = true;
    playOnDevice.mockReset();
    connectPlay.mockReset();
    (state.notify as ReturnType<typeof vi.fn>).mockReset();
    state.me = { id: 'u' };
  });

  it('fait jouer l’app Spotify via Spotify Connect', async () => {
    connectPlay.mockResolvedValue(true);
    const s = { ...(sugg() as object), track: track('X', 'Y') } as never;
    await playSuggestion(s);
    expect(connectPlay).toHaveBeenCalledWith(['spotify:track:X'], null, true);
    expect(state.nowPlaying).toBe(s);
    expect(state.notify).not.toHaveBeenCalled();
    mobile = false;
  });

  it('app Spotify en veille : on propose de la réveiller', async () => {
    connectPlay.mockResolvedValue(false);
    const s = { ...(sugg() as object), track: track('X', 'Y') } as never;
    await playSuggestion(s);
    expect(state.wake).toBe(s);
    connectPlay.mockResolvedValue(true);
    await playSuggestion(s);
    expect(state.wake).toBeNull();
    mobile = false;
  });
});

import { isEnded } from './trackEnd';
describe('fin de chanson', () => {
  const st = (uri: string, paused = false, position = 1000) => ({ uri, paused, position, duration: 200_000 });
  const at = (x: ReturnType<typeof st>, t = 0) => ({ ...x, at: t });
  it('lecteur web : retour à 0 en pause, seulement en fin de chanson', () => {
    expect(isEnded(at(st('a', false, 195_000)), st('a', true, 0), 2000, false, null)).toBe(true);
    // état reçu au début puis interpolé jusqu'à la fin
    expect(isEnded(at(st('a', false, 10_000)), st('a', true, 0), 190_000, false, null)).toBe(true);
    // pause / changement en plein milieu : pas une fin
    expect(isEnded(at(st('a', false, 50_000)), st('a', true, 0), 1000, false, null)).toBe(false);
  });
  it('app Spotify : elle passe à une autre chanson après la fin', () => {
    expect(isEnded(at(st('a', false, 199_000)), st('zz'), 1000, true, 'a')).toBe(true);
    // état en retard / changement demandé en plein milieu : pas une fin (cause des sauts en série)
    expect(isEnded(at(st('a', false, 3000)), st('zz'), 1000, true, 'a')).toBe(false);
    expect(isEnded(at(st('a')), st('b'), 1000, true, 'b')).toBe(false);
  });
});
