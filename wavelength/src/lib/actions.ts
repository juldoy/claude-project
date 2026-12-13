import { useStore, type Suggestion } from '../store/useStore';
import { ensureTrack, nextSuggestion } from './discovery';
import { getDeviceId, initPlayer } from './player';
import type { Mode } from './suggest';
import { addToPlaylist, createPlaylist, getDevices, playOnDevice, playUrisOnDevice, saveTrack, unsaveTrack, type Device } from './spotifyApi';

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

export async function playSuggestion(s: Suggestion) {
  const { me, play } = useStore.getState();
  if (!me) return notify('Connecte Spotify (en haut à droite) pour écouter ici.');
  if (!s.track) {
    const full = await ensureTrack(s);
    if (!full.track) return notify('Chanson introuvable sur Spotify — essaie ⏭');
    // On remplace la suggestion partout où elle est affichée.
    useStore.setState((st) => ({ current: st.current?.key === s.key ? full : st.current }));
    s = full;
  }
  play(s);
  const uri = s.track!.uri;
  const device = await initPlayer();
  if (!device) return; // le mini-lecteur bascule sur le lecteur intégré Spotify
  try {
    await playOnDevice(device, uri);
  } catch (e) {
    notify(`Lecture impossible : ${(e as Error).message}`);
  }
}

export const spotifyLink = (s: Suggestion) =>
  s.track?.url ?? `https://open.spotify.com/search/${encodeURIComponent(`${s.title} ${s.artist.split(/ featuring | & /i)[0]}`)}`;

export const RADIO_SIZE = 25;

/** Appareil cible : l'app Spotify (téléphone de préférence), pas le lecteur web de Wavelength. */
export function pickDevice(devices: Device[], ownId: string | null): Device | null {
  const others = devices.filter((d) => d.id !== ownId);
  return others.find((d) => d.is_active) ?? others.find((d) => d.type === 'Smartphone') ?? others[0] ?? devices[0] ?? null;
}

/**
 * Mode radio : génère une file de suggestions et l'envoie à l'app Spotify,
 * qui continue de les enchaîner même si Wavelength est fermée.
 */
export async function startRadio(mode: Mode, first?: Suggestion | null, onProgress?: (n: number) => void): Promise<boolean> {
  const { me, markSeen } = useStore.getState();
  if (!me) {
    notify('Connecte Spotify pour lancer la radio.');
    return false;
  }
  try {
    const device = pickDevice(await getDevices(), getDeviceId());
    if (!device) {
      notify('📱 Ouvre l’app Spotify sur ton téléphone, puis réessaie.');
      return false;
    }
    const picked: Suggestion[] = first?.track ? [first] : [];
    const keys = picked.map((s) => s.key);
    const uris = new Set(picked.map((s) => s.track!.uri));
    let misses = 0;
    while (picked.length < RADIO_SIZE && misses < 3) {
      const batch = await Promise.all(Array.from({ length: 5 }, () => nextSuggestion(mode, keys).catch(() => null)));
      let added = 0;
      for (const s of batch) {
        if (!s?.track || keys.includes(s.key) || uris.has(s.track.uri) || picked.length >= RADIO_SIZE) continue;
        picked.push(s);
        keys.push(s.key);
        uris.add(s.track.uri);
        added++;
      }
      misses = added ? 0 : misses + 1;
      onProgress?.(picked.length);
    }
    if (!picked.length) {
      notify('Aucune chanson trouvée pour la radio.');
      return false;
    }
    await playUrisOnDevice(device.id, [...uris]);
    picked.forEach((s) => s !== first && markSeen(s));
    notify(`📻 ${picked.length} chansons envoyées à Spotify (${device.name})`);
    return true;
  } catch (e) {
    const msg = (e as Error).message;
    notify(/premium/i.test(msg) ? 'La radio demande Spotify Premium.' : `Radio impossible : ${msg}`);
    return false;
  }
}
