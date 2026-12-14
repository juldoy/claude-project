// File de suggestions envoyée à l'app Spotify (iPhone) : la musique continue avec les choix de
// Wavelength même quand la page est fermée, sans bouton à presser.
import { useStore, type Suggestion } from '../store/useStore';
import { connectNext, connectPlay, connectQueue, getStartedUri, setStartedUri } from './connect';
import { nextSuggestion, reserved } from './discovery';

/** Nombre de chansons d'avance envoyées à Spotify. */
export const AHEAD = 12;

let buffer: Suggestion[] = []; // prêtes, pas encore envoyées
let ahead: Suggestion[] = []; // envoyées à Spotify, après la chanson en cours (dans l'ordre)
const stale = new Set<string>(); // envoyées pour une file précédente
let filling: Promise<void> | null = null;
let bufferMode = '';

const modeKey = () => JSON.stringify(useStore.getState().mode);
const release = (s: Suggestion) => reserved.delete(s.key);

/** Prépare (en arrière-plan) les prochaines suggestions du mode en cours. */
export function fillBuffer(): Promise<void> {
  const mk = modeKey();
  if (mk !== bufferMode) {
    buffer.forEach(release);
    buffer = [];
    bufferMode = mk;
  }
  filling ??= (async () => {
    let misses = 0;
    while (buffer.length < AHEAD && misses < 3 && modeKey() === mk) {
      const s = await nextSuggestion(useStore.getState().mode).catch(() => null);
      if (!s?.track || reserved.has(s.key)) {
        misses++;
        continue;
      }
      reserved.add(s.key);
      buffer.push(s);
      misses = 0;
    }
  })().finally(() => {
    filling = null;
  });
  return filling;
}

/** Complète la file de Spotify quand il reste peu de chansons d'avance. */
async function topUp() {
  if (ahead.length >= 3) return;
  if (!buffer.length || bufferMode !== modeKey()) await fillBuffer();
  const add = buffer.splice(0, AHEAD - ahead.length);
  for (const s of add) {
    try {
      await connectQueue(s.track!.uri);
      ahead.push(s);
    } catch {
      release(s);
    }
  }
  void fillBuffer();
}

/** Lance `s` sur l'app Spotify, suivie des suggestions déjà prêtes. */
export async function playWithQueue(s: Suggestion): Promise<boolean> {
  ahead.forEach((a) => {
    stale.add(a.track!.uri);
    release(a);
  });
  const list = bufferMode === modeKey() ? buffer.filter((b) => b.key !== s.key) : [];
  buffer = bufferMode === modeKey() ? [] : buffer;
  ahead = list;
  stale.delete(s.track!.uri);
  const ok = await connectPlay([s.track!.uri, ...list.map((x) => x.track!.uri)], null, true);
  if (!ok) {
    buffer = [...list, ...buffer];
    ahead = [];
    return false;
  }
  list.forEach((x) => stale.delete(x.track!.uri));
  void topUp();
  return true;
}

function sync(s: Suggestion) {
  release(s);
  setStartedUri(s.track!.uri);
  const st = useStore.getState();
  st.markSeen(s);
  useStore.setState({ current: s, nowPlaying: s, synced: s });
}

/**
 * L'app Spotify joue `uri` : si c'est la suivante de notre file, on met l'écran à jour ;
 * si c'est un reste d'une ancienne file, on la saute. 'unknown' : ce n'est pas à nous.
 */
export function onRemoteTrack(uri: string): 'same' | 'synced' | 'stale' | 'unknown' {
  if (uri === getStartedUri()) return 'same';
  const i = ahead.findIndex((a) => a.track!.uri === uri);
  if (i >= 0) {
    const s = ahead[i];
    ahead.slice(0, i).forEach(release);
    ahead = ahead.slice(i + 1);
    sync(s);
    void topUp();
    return 'synced';
  }
  if (stale.has(uri)) {
    void connectNext();
    return 'stale';
  }
  return 'unknown';
}

/** ⏭ : passe à la suivante déjà envoyée à Spotify. Null si la file est vide. */
export function nextQueued(): Suggestion | null {
  const s = ahead.shift();
  if (!s) return null;
  sync(s);
  void connectNext();
  void topUp();
  return s;
}

/** Pour les tests. */
export const _state = () => ({ buffer, ahead, stale });
export function _reset() {
  buffer = [];
  ahead = [];
  stale.clear();
  bufferMode = '';
  filling = null;
}
