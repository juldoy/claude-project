import { useStore, type Suggestion } from '../store/useStore';
import { initPlayer } from './player';
import { addToPlaylist, createPlaylist, playOnDevice, saveTrack, unsaveTrack } from './spotifyApi';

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
  play(s);
  if (!me || !s.track) return;
  const device = await initPlayer();
  if (!device) return; // le mini-lecteur bascule sur le lecteur intégré Spotify
  try {
    await playOnDevice(device, s.track.uri);
  } catch (e) {
    notify(`Lecture impossible : ${(e as Error).message}`);
  }
}

export const spotifyLink = (s: Suggestion) =>
  s.track?.url ?? `https://open.spotify.com/search/${encodeURIComponent(`${s.title} ${s.artist.split(/ featuring | & /i)[0]}`)}`;
