import { useStore, type Suggestion } from '../store/useStore';
import { ensureTrack, nextSuggestion } from './discovery';
import { nextQueued, onRemoteTrack, playWithQueue } from './autoQueue';
import { getStartedUri, stopConnect } from './connect';
import { initPlayer, isMobile, isRemote, onPlayerState, reconnectPlayer, type PlayerState } from './player';
import { isEnded } from './trackEnd';
import { addToPlaylist, createPlaylist, playOnDevice, saveTrack, transferPlayback, unsaveTrack } from './spotifyApi';

const notify = (m: string) => useStore.getState().notify(m);

export async function toggleLike(s: Suggestion) {
  const { liked, toggleLike: toggle } = useStore.getState();
  const wasLiked = liked.includes(s.key);
  toggle(s.key);
  if (!s.track) return notify(wasLiked ? 'Retiré de tes coups de cœur' : '❤️ Ajouté à tes coups de cœur');
  try {
    await (wasLiked ? unsaveTrack(s.track) : saveTrack(s.track));
    notify(wasLiked ? 'Retiré des Titres likés' : '❤️ Ajouté à tes Titres likés Spotify');
  } catch (e) {
    toggle(s.key);
    notify(`Oups : ${(e as Error).message}`);
  }
}

export async function addToWavelengthPlaylist(s: Suggestion) {
  const { me, playlistId, setPlaylistId } = useStore.getState();
  if (!me || !s.track) return notify('Connecte Spotify pour créer ta playlist.');
  try {
    let id = playlistId;
    if (!id) {
      id = await createPlaylist(me, 'Wavelength · Découvertes');
      setPlaylistId(id);
    }
    try {
      await addToPlaylist(id, s.track);
    } catch {
      // Playlist supprimée entre-temps : on en recrée une.
      id = await createPlaylist(me, 'Wavelength · Découvertes');
      setPlaylistId(id);
      await addToPlaylist(id, s.track);
    }
    notify('➕ Ajouté à « Wavelength · Découvertes »');
  } catch (e) {
    notify(`Oups : ${(e as Error).message}`);
  }
}

let lastStart = 0;

export async function playSuggestion(s: Suggestion) {
  lastStart = Date.now();
  const { me, play } = useStore.getState();
  if (!me) return notify('Connecte Spotify (en haut à droite) pour écouter ici.');
  if (!s.track) {
    const full = await ensureTrack(s);
    if (!full.track) return notify('Chanson introuvable sur Spotify — essaie ⏭');
    // On remplace la suggestion partout où elle est affichée.
    useStore.setState((st) => ({ current: st.current?.key === s.key ? full : st.current }));
    s = full;
  }
  const uri = s.track!.uri;
  if (isMobile()) {
    // Pas de lecteur web sur téléphone : on fait jouer l'app Spotify et on la pilote d'ici.
    const ok = await playWithQueue(s);
    if (!ok) stopConnect();
    // App Spotify en veille (iOS la retire de la liste des appareils) : on propose de la réveiller.
    useStore.setState({ wake: ok ? null : s });
    play(s);
    return;
  }
  play(s);
  const device = await initPlayer();
  if (!device) return; // le mini-lecteur bascule sur le lecteur intégré Spotify
  stopConnect();
  try {
    await playWithRetry(device, uri);
  } catch (e) {
    notify(`Lecture impossible : ${(e as Error).message}`);
  }
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const isDeviceLost = (e: unknown) => (e as { status?: number }).status === 404 || /device not found/i.test((e as Error).message);

/**
 * « Device not found » : l'appareil navigateur n'est pas encore (ou plus) connu de Spotify.
 * 1) on l'active puis on réessaie ; 2) on reconnecte le lecteur web et on réessaie.
 */
export async function playWithRetry(device: string, uri: string) {
  try {
    return await playOnDevice(device, uri);
  } catch (e) {
    if (!isDeviceLost(e)) throw e;
  }
  try {
    await transferPlayback(device);
    await sleep(700);
    return await playOnDevice(device, uri);
  } catch (e) {
    if (!isDeviceLost(e)) throw e;
  }
  const fresh = await reconnectPlayer();
  if (!fresh) throw new Error('le lecteur web ne répond plus, recharge la page');
  await sleep(700);
  try {
    return await playOnDevice(fresh, uri);
  } catch (e) {
    if (!isDeviceLost(e)) throw e;
    await transferPlayback(fresh);
    await sleep(1000);
    return playOnDevice(fresh, uri);
  }
}

export const spotifyLink = (s: Suggestion) =>
  s.track?.url ?? `https://open.spotify.com/search/${encodeURIComponent(`${s.title} ${s.artist.split(/ featuring | & /i)[0]}`)}`;

let advancing = false;

/**
 * Chanson suivante, de n'importe quel écran. Sur l'écran Découverte, c'est lui qui s'en charge
 * (animation de la carte) ; ailleurs, on tire une suggestion du même mode et on la joue.
 */
export async function playNext() {
  const st = useStore.getState();
  if (st.view === 'discover') return st.skip();
  if (isRemote() && nextQueued()) return;
  if (advancing) return;
  advancing = true;
  try {
    const s = await nextSuggestion(st.mode, [st.current?.key, st.nowPlaying?.key].filter((k): k is string => Boolean(k)));
    if (!s) return notify('Plus de suggestions dans ce mode — choisis-en un autre.');
    st.markSeen(s);
    useStore.setState({ current: s });
    await playSuggestion(s);
  } catch (e) {
    notify((e as Error).message);
  } finally {
    advancing = false;
  }
}

/** Enchaînement automatique, actif sur tous les écrans. */
export function startAutoAdvance() {
  let prev: (PlayerState & { at: number }) | null = null;
  return onPlayerState((st) => {
    const now = Date.now();
    // App Spotify : elle enchaîne elle-même sur notre file ; on suit simplement.
    const r = isRemote() && st.uri ? onRemoteTrack(st.uri) : 'unknown';
    if (r === 'synced' || r === 'stale') {
      prev = { ...st, at: now };
      lastStart = now;
      return;
    }
    // Juste après un lancement, les états reçus peuvent encore décrire l'ancienne chanson.
    const settling = now - lastStart < 5000;
    const ended = !settling && useStore.getState().nowPlaying && isEnded(prev, st, now, isRemote(), getStartedUri());
    prev = { ...st, at: now };
    if (ended) {
      lastStart = now; // une seule fois par fin de chanson
      void playNext();
    }
  });
}

/** Retour dans Safari après avoir ouvert l'app Spotify : on relance la chanson en attente. */
export function retryWhenBack() {
  const onVisible = () => {
    const s = useStore.getState().wake;
    if (document.visibilityState !== 'visible' || !s) return;
    // L'app Spotify met un instant à s'annoncer comme appareil disponible.
    setTimeout(() => {
      if (useStore.getState().wake?.key === s.key) void playSuggestion(s);
    }, 800);
  };
  document.addEventListener('visibilitychange', onVisible);
  return () => document.removeEventListener('visibilitychange', onVisible);
}
