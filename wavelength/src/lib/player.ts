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
};
export type PlayerState = { paused: boolean; position: number; duration: number; uri?: string };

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

/** Fin de morceau détectée par le SDK : il repasse en pause à la position 0 juste après avoir joué. */
export const isTrackEnd = (prev: PlayerState | null, st: PlayerState) =>
  Boolean(prev && !prev.paused && prev.position > 0 && st.paused && st.position === 0 && (!prev.uri || prev.uri === st.uri));

export const onPlayerState = (cb: (s: PlayerState) => void) => {
  listeners.add(cb);
  return () => {
    listeners.delete(cb);
  };
};

/** Retourne l'id de l'appareil navigateur, ou null si indisponible (pas Premium, etc.). */
export function initPlayer(): Promise<string | null> {
  initPromise ??= new Promise((resolve) => {
    const timeout = setTimeout(() => resolve(null), 12_000);
    window.onSpotifyWebPlaybackSDKReady = () => {
      player = new window.Spotify!.Player({
        name: 'Wavelength',
        volume: 0.8,
        getOAuthToken: async (cb: (t: string) => void) => cb((await getAccessToken()) ?? ''),
      });
      player.addListener('ready', ({ device_id }: { device_id: string }) => {
        deviceId = device_id;
        clearTimeout(timeout);
        resolve(device_id);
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
        listeners.forEach((l) => l(st));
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

export const getDeviceId = () => deviceId;
export const togglePlay = () => player?.togglePlay();
export const pause = () => player?.pause();
/** Avance à `ms`, puis rafraîchit tout de suite l'affichage avec l'état réel du lecteur. */
export async function seek(ms: number) {
  if (!player) return;
  await player.seek(Math.max(0, Math.round(ms)));
  const s = await player.getCurrentState?.();
  if (s) listeners.forEach((l) => l({ paused: s.paused, position: s.position, duration: s.duration, uri: s.track_window?.current_track?.uri }));
}

/** À appeler pendant un clic : autorise le navigateur (surtout mobile) à jouer du son. */
export function unlockAudio() {
  player?.activateElement?.().catch(() => {});
}
