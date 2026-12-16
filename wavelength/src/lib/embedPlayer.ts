// Lecteur Spotify intégré (embed) piloté par l'API iFrame de Spotify : utilisé quand le
// lecteur web (SDK) n'est pas disponible, comme sur iPhone. Permet d'afficher notre barre
// de progression et d'avancer dans la chanson.
import type { PlayerState } from './player';

type Controller = {
  loadUri: (uri: string) => void;
  play: () => void;
  togglePlay: () => void;
  seek: (seconds: number) => void;
  destroy: () => void;
  addListener: (ev: string, cb: (e: { data: { isPaused: boolean; position: number; duration: number } }) => void) => void;
};
type IFrameAPI = { createController: (el: HTMLElement, opts: object, cb: (c: Controller) => void) => void };

declare global {
  interface Window {
    onSpotifyIframeApiReady?: (api: IFrameAPI) => void;
  }
}

let apiPromise: Promise<IFrameAPI | null> | null = null;
function loadApi() {
  apiPromise ??= new Promise((resolve) => {
    const timeout = setTimeout(() => resolve(null), 8000);
    window.onSpotifyIframeApiReady = (api) => {
      clearTimeout(timeout);
      resolve(api);
    };
    const script = document.createElement('script');
    script.src = 'https://open.spotify.com/embed/iframe-api/v1';
    script.async = true;
    script.onerror = () => resolve(null);
    document.body.appendChild(script);
  });
  return apiPromise;
}

let controller: Controller | null = null;
let currentUri: string | undefined;
const listeners = new Set<(s: PlayerState) => void>();

let lastState: PlayerState | null = null;
const remember = (st: PlayerState) => {
  lastState = st;
};
export const onEmbedState = (cb: (s: PlayerState) => void) => {
  listeners.add(cb);
  // Un composant qui apparaît en cours de lecture reçoit tout de suite le dernier état connu.
  if (lastState) cb(lastState);
  return () => {
    listeners.delete(cb);
  };
};

/** Crée le lecteur dans `host`. Retourne false si l'API n'est pas disponible (repli : iframe simple). */
export async function mountEmbed(host: HTMLElement, uri: string): Promise<boolean> {
  const api = await loadApi();
  if (!api || !host.isConnected) return false;
  const el = document.createElement('div');
  host.replaceChildren(el);
  currentUri = uri;
  await new Promise<void>((resolve) =>
    api.createController(el, { uri, width: '100%', height: 80 }, (c) => {
      controller = c;
      c.addListener('playback_update', (e) => {
        const st = { paused: e.data.isPaused, position: e.data.position, duration: e.data.duration, uri: currentUri, at: Date.now() };
        remember(st);
        listeners.forEach((l) => l(st));
      });
      c.addListener('ready', () => c.play());
      resolve();
    }),
  );
  return true;
}

export function loadEmbedUri(uri: string) {
  if (!controller || uri === currentUri) return;
  currentUri = uri;
  controller.loadUri(uri);
  controller.play();
}

export function unmountEmbed() {
  controller?.destroy();
  controller = null;
  currentUri = undefined;
}

export const embedSeek = (ms: number) => controller?.seek(Math.max(0, ms) / 1000);
export const embedTogglePlay = () => controller?.togglePlay();
