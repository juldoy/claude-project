import { beforeEach, describe, expect, it, vi } from 'vitest';

const connectPlay = vi.fn(async () => true);
const connectQueue = vi.fn(async () => {});
const connectNext = vi.fn(async () => {});
let started: string | null = null;
vi.mock('./connect', () => ({
  connectPlay: (...a: unknown[]) => connectPlay(...(a as [])),
  connectQueue: (...a: unknown[]) => connectQueue(...(a as [])),
  connectNext: () => connectNext(),
  getStartedUri: () => started,
  setStartedUri: (u: string) => (started = u),
}));
let n = 0;
vi.mock('./discovery', () => ({
  reserved: new Set<string>(),
  nextSuggestion: vi.fn(async () => {
    const i = n++;
    return { key: `k${i}`, title: `T${i}`, artist: 'A', track: { uri: `u${i}` } };
  }),
}));
const state = { mode: { kind: 'surprise' }, seen: [] as string[], current: null as unknown, nowPlaying: null as unknown, synced: null as unknown, markSeen: vi.fn() };
vi.mock('../store/useStore', () => ({ useStore: { getState: () => state, setState: (p: object) => Object.assign(state, p) } }));

import { AHEAD, _reset, _state, fillBuffer, nextQueued, onRemoteTrack, playWithQueue } from './autoQueue';
import { reserved } from './discovery';

const sug = (k: string) => ({ key: k, title: k, artist: 'A', track: { uri: `uri-${k}` } }) as never;

describe('file envoyée à l’app Spotify', () => {
  beforeEach(() => {
    _reset();
    reserved.clear();
    n = 0;
    started = null;
    connectPlay.mockClear();
    connectQueue.mockClear();
    connectNext.mockClear();
  });

  it('envoie la chanson suivie des suggestions prêtes', async () => {
    await fillBuffer();
    await playWithQueue(sug('x'));
    const uris = (connectPlay.mock.calls[0] as unknown[])[0] as string[];
    expect(uris[0]).toBe('uri-x');
    expect(uris).toHaveLength(1 + AHEAD);
    expect(new Set(uris).size).toBe(uris.length);
  });

  it('suit l’app Spotify quand elle enchaîne, et complète la file', async () => {
    await fillBuffer();
    await playWithQueue(sug('x'));
    started = 'uri-x';
    const next = _state().ahead[0];
    expect(onRemoteTrack(next.track!.uri)).toBe('synced');
    expect(state.current).toBe(next);
    expect(started).toBe(next.track!.uri);
    expect(onRemoteTrack(next.track!.uri)).toBe('same');
    expect(onRemoteTrack('spotify:autre')).toBe('unknown');
  });

  it('⏭ passe à la suivante de la file', async () => {
    await fillBuffer();
    await playWithQueue(sug('x'));
    const first = _state().ahead[0];
    expect(nextQueued()).toBe(first);
    expect(connectNext).toHaveBeenCalled();
  });

  it('saute les restes d’une ancienne file', async () => {
    await fillBuffer();
    await playWithQueue(sug('x'));
    const old = _state().ahead[2].track!.uri;
    await playWithQueue(sug('y'));
    started = 'uri-y';
    expect(onRemoteTrack(old)).toBe('stale');
    expect(connectNext).toHaveBeenCalled();
  });
});
