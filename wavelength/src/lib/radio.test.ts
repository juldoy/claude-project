import { beforeEach, describe, expect, it, vi } from 'vitest';

const state = { me: { id: 'u' }, seen: [] as string[], markSeen: vi.fn(), notify: vi.fn() };
vi.mock('../store/useStore', () => ({ useStore: { getState: () => state } }));
vi.mock('./player', () => ({ getDeviceId: () => 'web', initPlayer: vi.fn() }));
let n = 0;
vi.mock('./discovery', () => ({
  nextSuggestion: vi.fn(async (_m: unknown, keys: string[]) => {
    const i = n++ % 40; // doublons volontaires
    const key = `k${i}`;
    return keys.includes(key) ? null : { key, track: { uri: `spotify:track:${i}` } };
  }),
}));
const devices = vi.fn();
const play = vi.fn();
vi.mock('./spotifyApi', () => ({ getDevices: () => devices(), playUrisOnDevice: (...a: unknown[]) => play(...a) }));

import { RADIO_SIZE, pickDevice, startRadio } from './actions';

const d = (id: string, type = 'Computer', is_active = false) => ({ id, type, is_active, name: id });

describe('radio', () => {
  beforeEach(() => {
    n = 0;
    play.mockReset();
    state.notify.mockReset();
  });

  it('préfère l’appareil actif, puis le téléphone, jamais le lecteur web de Wavelength', () => {
    expect(pickDevice([d('web', 'Computer', true), d('mac'), d('iphone', 'Smartphone')], 'web')?.id).toBe('iphone');
    expect(pickDevice([d('mac', 'Computer', true), d('iphone', 'Smartphone')], 'web')?.id).toBe('mac');
    expect(pickDevice([], 'web')).toBeNull();
  });

  it('envoie 25 chansons uniques à l’app Spotify', async () => {
    devices.mockResolvedValue([d('iphone', 'Smartphone')]);
    expect(await startRadio({ kind: 'surprise' })).toBe(true);
    const [device, uris] = play.mock.calls[0];
    expect(device).toBe('iphone');
    expect(uris).toHaveLength(RADIO_SIZE);
    expect(new Set(uris).size).toBe(RADIO_SIZE);
  });

  it('demande d’ouvrir Spotify si aucun appareil', async () => {
    devices.mockResolvedValue([]);
    expect(await startRadio({ kind: 'surprise' })).toBe(false);
    expect(play).not.toHaveBeenCalled();
    expect(state.notify.mock.calls[0][0]).toMatch(/Ouvre l’app Spotify/);
  });
});
