// Spotify Web Playback SDK : transforme le navigateur en appareil Spotify (Premium requis).
import { getAccessToken } from './spotifyAuth';

type SdkPlayer = {
  connect: () => Promise<boolean>;
  addListener: (ev: string, cb: (arg: never) => void) => void;
  togglePlay: () => Promise<void>;
  pause: () => Promise<void>;
  seek: (ms: number) => Promise<void>;
  getCurrentState?: () => Promise<{ paused: boolean; position: number; duration: number; track_window?: { current_track?: { uri: string } } } | null>;
  activateElement?: () => Promise<void>;
  disconnect?: () => void;
};
/** `at` : moment (Date.now) où `position` était exacte. */
export type PlayerState = { paused: boolean; position: number; duration: number; uri?: string; at?: number };

declare global {
  interface Window {
    onSpotifyWebPlaybackSDKReady?: () => void;
    Spotify?: { Player: new (opts: object) => SdkPlayer };
  }
}

let player: SdkPlayer | null = null;
let deviceId: string | null = null;
let initPromise: Promise<string | null> | null = null;
const listeners = new Set<(s: PlayerState) => void>();
const readyWaiters = new Set<(id: string) => void>();


let lastState: PlayerState | null = null;
const remember = (st: PlayerState) => {
  lastState = st;
};

/** Relit la position exacte du lecteur web (le SDK n'émet un état qu'aux changements : lecture, pause, saut…). */
export async function refreshState() {
  if (remote || !player) return;
  const s = await player.getCurrentState?.();
  if (s) emitState({ paused: s.paused, position: s.position, duration: s.duration, uri: s.track_window?.current_track?.uri });
}
export const onPlayerState = (cb: (s: PlayerState) => void) => {
  listeners.add(cb);
  // Un composant qui apparaît en cours de lecture reçoit tout de suite le dernier état connu.
  if (lastState) cb(lastState);
  return () => {
    listeners.delete(cb);
  };
};

/** Retourne l'id de l'appareil navigateur, ou null si indisponible (pas Premium, etc.). */
export function initPlayer(): Promise<string | null> {
  // Le Web Playback SDK ne fonctionne pas sur les navigateurs mobiles : inutile d'attendre 12 s.
  if (isMobile()) return Promise.resolve(null);
  initPromise ??= new Promise((resolve) => {
    const timeout = setTimeout(() => resolve(null), 12_000);
    window.onSpotifyWebPlaybackSDKReady = () => {
      player = new window.Spotify!.Player({
        name: 'Wavelength',
        volume: 0.8,
        getOAuthToken: async (cb: (t: string) => void) => cb((await getAccessToken()) ?? ''),
      });
      // « ready » revient après chaque reconnexion, parfois avec un nouvel id d'appareil.
      player.addListener('ready', ({ device_id }: { device_id: string }) => {
        deviceId = device_id;
        clearTimeout(timeout);
        resolve(device_id);
        readyWaiters.forEach((w) => w(device_id));
        readyWaiters.clear();
      });
      player.addListener('not_ready', () => {
        deviceId = null;
      });
      const fail = () => {
        clearTimeout(timeout);
        resolve(null);
      };
      player.addListener('account_error', fail);
      player.addListener('authentication_error', fail);
      player.addListener('initialization_error', fail);
      player.addListener('player_state_changed', (s: { paused: boolean; position: number; duration: number; track_window?: { current_track?: { uri: string } } } | null) => {
        if (!s) return;
        const st = { paused: s.paused, position: s.position, duration: s.duration, uri: s.track_window?.current_track?.uri };
        emitState(st);
      });
      player.connect();
    };
    const script = document.createElement('script');
    script.src = 'https://sdk.scdn.co/spotify-player.js';
    script.onerror = () => resolve(null);
    document.body.appendChild(script);
  });
  return initPromise;
}

export const isMobile = () => typeof navigator !== 'undefined' && /iPhone|iPad|iPod|Android/i.test(navigator.userAgent);
export const getDeviceId = () => deviceId;

/** Lecture à distance (Spotify Connect, ex. l'app Spotify du téléphone) : commandes déléguées. */
type RemoteControl = { toggle: () => Promise<void>; pause: () => Promise<void>; seek: (ms: number) => Promise<void> };
let remote: RemoteControl | null = null;
export const setRemoteControl = (r: RemoteControl | null) => {
  remote = r;
};
export const isRemote = () => remote !== null;
export const emitState = (state: PlayerState) => {
  const st = { ...state, at: state.at ?? Date.now() };
  remember(st);
  listeners.forEach((l) => l(st));
};

/**
 * Reconnecte le lecteur web quand Spotify ne trouve plus l'appareil
 * (onglet resté longtemps en arrière-plan, connexion perdue…). Retourne le nouvel id.
 */
export async function reconnectPlayer(): Promise<string | null> {
  if (!player) return initPlayer();
  const next = new Promise<string | null>((resolve) => {
    const t = setTimeout(() => resolve(null), 10_000);
    readyWaiters.add((id) => {
      clearTimeout(t);
      resolve(id);
    });
  });
  deviceId = null;
  player.disconnect?.();
  await player.connect();
  return next;
}
export const togglePlay = () => (remote ? remote.toggle() : player?.togglePlay());
export const pause = () => (remote ? remote.pause() : player?.pause());
/** Avance à `ms`, puis rafraîchit tout de suite l'affichage avec l'état réel du lecteur. */
export async function seek(ms: number) {
  if (remote) return remote.seek(Math.max(0, Math.round(ms)));
  if (!player) return;
  await player.seek(Math.max(0, Math.round(ms)));
  const s = await player.getCurrentState?.();
  if (s) emitState({ paused: s.paused, position: s.position, duration: s.duration, uri: s.track_window?.current_track?.uri });
}

/** À appeler pendant un clic : autorise le navigateur (surtout mobile) à jouer du son. */
export function unlockAudio() {
  player?.activateElement?.().catch(() => {});
}
