// Spotify Connect : quand le lecteur web n'est pas disponible (iPhone), on fait jouer la
// chanson par l'app Spotify (téléphone, ordi…) et Wavelength la pilote à distance.
import { emitState, setRemoteControl, type PlayerState } from './player';
import { api, getDevices, playUrisOnDevice, type Device } from './spotifyApi';

type Playback = { is_playing: boolean; progress_ms: number | null; device?: { id: string }; item?: { uri: string; duration_ms: number } | null };

/** Sur téléphone : l'app Spotify du téléphone d'abord, puis l'appareil actif. */
export function pickConnectDevice(devices: Device[], ownId: string | null, mobile: boolean): Device | null {
  const others = devices.filter((d) => d.id !== ownId);
  const phone = others.find((d) => d.type === 'Smartphone');
  const active = others.find((d) => d.is_active);
  return (mobile ? (phone ?? active) : (active ?? phone)) ?? others[0] ?? null;
}

let deviceId: string | null = null;
/** Dernière chanson lancée par Wavelength sur l'app Spotify. */
let startedUri: string | null = null;
export const getStartedUri = () => startedUri;
let last: PlayerState | null = null;
let timer: ReturnType<typeof setInterval> | null = null;

async function poll() {
  if (typeof document !== 'undefined' && document.hidden) return;
  try {
    const p = await api<Playback | undefined>('/me/player');
    if (!p?.item) return;
    if (p.device && p.device.id !== deviceId) return stopConnect(); // la musique a été déplacée ailleurs
    last = { paused: !p.is_playing, position: p.progress_ms ?? 0, duration: p.item.duration_ms, uri: p.item.uri };
    emitState(last);
  } catch {
    /* réseau : on réessaie au prochain tour */
  }
}

function startPolling() {
  if (timer) clearInterval(timer);
  timer = setInterval(poll, 1000);
  void poll();
}

export function stopConnect() {
  if (timer) clearInterval(timer);
  timer = null;
  deviceId = null;
  last = null;
  setRemoteControl(null);
}

const control = {
  toggle: async () => {
    if (!deviceId) return;
    const playing = last && !last.paused;
    await api(`/me/player/${playing ? 'pause' : 'play'}?device_id=${deviceId}`, { method: 'PUT' });
    if (last) emitState((last = { ...last, paused: Boolean(playing) }));
  },
  pause: async () => {
    if (deviceId) await api(`/me/player/pause?device_id=${deviceId}`, { method: 'PUT' });
  },
  seek: async (ms: number) => {
    if (!deviceId) return;
    await api(`/me/player/seek?position_ms=${ms}&device_id=${deviceId}`, { method: 'PUT' });
    if (last) emitState((last = { ...last, position: ms }));
  },
};

/** Lance `uri` sur l'app Spotify. Retourne false si aucun appareil n'est disponible. */
export async function connectPlay(uri: string, ownId: string | null, mobile: boolean): Promise<boolean> {
  let devices: Device[];
  try {
    devices = await getDevices();
  } catch {
    return false;
  }
  const d = pickConnectDevice(devices, ownId, mobile);
  if (!d) return false;
  try {
    await playUrisOnDevice(d.id, [uri]);
  } catch {
    return false;
  }
  deviceId = d.id;
  startedUri = uri;
  setRemoteControl(control);
  emitState((last = { paused: false, position: 0, duration: last?.uri === uri ? last.duration : 0, uri }));
  startPolling();
  return true;
}

export const connectDeviceName = () => deviceId;

/** Reprend le contrôle d'une lecture déjà en cours sur un appareil Spotify (ex. après un rafraîchissement). */
export function attachConnect(id: string, uri?: string) {
  deviceId = id;
  startedUri = uri ?? null;
  setRemoteControl(control);
  startPolling();
}

/** Lecture en cours sur le compte, si elle vient d'un autre appareil que le lecteur web. */
export async function currentRemotePlayback(ownId: string | null) {
  try {
    const p = await api<Playback | undefined>('/me/player');
    if (!p?.item || !p.device || p.device.id === ownId) return null;
    return { deviceId: p.device.id, uri: p.item.uri, playing: p.is_playing };
  } catch {
    return null;
  }
}
