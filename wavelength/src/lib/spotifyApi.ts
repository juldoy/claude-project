import { getAccessToken } from './spotifyAuth';

export type TrackLite = {
  id: string;
  uri: string;
  name: string;
  artists: string;
  album: string;
  image?: string;
  url: string;
  durationMs: number;
  year?: number;
  releaseDate?: string;
  /** 0–100, quand Spotify le fournit. */
  popularity?: number;
};

export type Me = { id: string; display_name: string; product?: string; images?: { url: string }[] };

export class SpotifyError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export async function api<T = unknown>(path: string, init: RequestInit = {}, retry = 0): Promise<T> {
  const token = await getAccessToken(retry > 0);
  if (!token) throw new SpotifyError(401, 'Non connecté à Spotify');
  const res = await fetch(`https://api.spotify.com/v1${path}`, {
    ...init,
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json', ...init.headers },
  });
  if (res.status === 401 && retry === 0) return api(path, init, 1);
  if (res.status === 429 && retry < 3) {
    await sleep(Number(res.headers.get('Retry-After') ?? 1) * 1000);
    return api(path, init, retry + 1);
  }
  if (!res.ok) {
    let msg = `Erreur Spotify ${res.status}`;
    try {
      msg = (await res.json()).error?.message ?? msg;
    } catch {
      /* corps vide */
    }
    throw new SpotifyError(res.status, msg);
  }
  const text = await res.text();
  return (text ? JSON.parse(text) : undefined) as T;
}

type RawTrack = {
  id: string;
  uri: string;
  name: string;
  duration_ms: number;
  popularity?: number;
  external_urls: { spotify: string };
  artists: { name: string }[];
  album: { name: string; release_date?: string; images: { url: string; width: number }[] };
};

const toLite = (t: RawTrack): TrackLite => ({
  id: t.id,
  uri: t.uri,
  name: t.name,
  artists: t.artists.map((a) => a.name).join(', '),
  album: t.album.name,
  image: [...t.album.images].sort((a, b) => b.width - a.width)[0]?.url,
  url: t.external_urls.spotify,
  durationMs: t.duration_ms,
  year: t.album.release_date ? Number(t.album.release_date.slice(0, 4)) : undefined,
  releaseDate: t.album.release_date,
  popularity: t.popularity,
});

export const getMe = () => api<Me>('/me');

// Les apps en mode développement sont limitées à 10 résultats par recherche.
export async function searchTracks(q: string, limit = 10, offset = 0): Promise<TrackLite[]> {
  const params = new URLSearchParams({ q, type: 'track', limit: String(limit), offset: String(offset) });
  const res = await api<{ tracks: { items: (RawTrack | null)[] } }>(`/search?${params}`);
  return res.tracks.items.filter((t): t is RawTrack => Boolean(t)).map(toLite);
}

/** Essaie l'endpoint récent puis l'ancien si Spotify ne le reconnaît pas. */
async function withFallback<T>(primary: () => Promise<T>, legacy: () => Promise<T>): Promise<T> {
  try {
    return await primary();
  } catch (e) {
    if (e instanceof SpotifyError && [400, 403, 404, 405, 410].includes(e.status)) return legacy();
    throw e;
  }
}

export const saveTrack = (t: TrackLite) =>
  withFallback(
    () => api(`/me/library?uris=${encodeURIComponent(t.uri)}`, { method: 'PUT' }),
    () => api(`/me/tracks?ids=${t.id}`, { method: 'PUT' }),
  );

export const unsaveTrack = (t: TrackLite) =>
  withFallback(
    () => api(`/me/library?uris=${encodeURIComponent(t.uri)}`, { method: 'DELETE' }),
    () => api(`/me/tracks?ids=${t.id}`, { method: 'DELETE' }),
  );

export async function createPlaylist(me: Me, name: string): Promise<string> {
  const body = JSON.stringify({ name, public: false, description: 'Mes découvertes via Wavelength ✨' });
  const res = await withFallback(
    () => api<{ id: string }>('/me/playlists', { method: 'POST', body }),
    () => api<{ id: string }>(`/users/${me.id}/playlists`, { method: 'POST', body }),
  );
  return res.id;
}

export const addToPlaylist = (playlistId: string, t: TrackLite) => {
  const body = JSON.stringify({ uris: [t.uri] });
  return withFallback(
    () => api(`/playlists/${playlistId}/items`, { method: 'POST', body }),
    () => api(`/playlists/${playlistId}/tracks`, { method: 'POST', body }),
  );
};

export const playOnDevice = (deviceId: string, uri: string) =>
  api(`/me/player/play?device_id=${deviceId}`, { method: 'PUT', body: JSON.stringify({ uris: [uri] }) });

export type Device = { id: string; is_active: boolean; type: string; name: string };
export const getDevices = async (): Promise<Device[]> =>
  ((await api('/me/player/devices')) as { devices?: Device[] } | null)?.devices ?? [];
export const playUrisOnDevice = (deviceId: string, uris: string[]) =>
  api(`/me/player/play?device_id=${deviceId}`, { method: 'PUT', body: JSON.stringify({ uris }) });

/** Rend l'appareil actif sur le compte (sans lancer la lecture). */
export const transferPlayback = (deviceId: string) => api('/me/player', { method: 'PUT', body: JSON.stringify({ device_ids: [deviceId], play: false }) });
