// Spotify Web API with PKCE (no server). Playback goes through Spotify Connect:
// the Spotify app on the phone plays in the background while PianoFlow stays on screen.
const LS = 'pianoflow.spotify';
const SCOPES = 'user-read-playback-state user-modify-playback-state user-read-currently-playing';

interface Tok { access: string; refresh: string; exp: number }
interface Store { clientId: string; tok?: Tok; verifier?: string; state?: string }

function load(): Store { try { return { clientId: '', ...JSON.parse(localStorage.getItem(LS) || '{}') }; } catch { return { clientId: '' }; } }
function save(s: Store) { localStorage.setItem(LS, JSON.stringify(s)); }

export const redirectUri = () => location.origin + import.meta.env.BASE_URL;
export const getClientId = () => load().clientId;
export function setClientId(id: string) { const s = load(); s.clientId = id.trim(); save(s); }
export const isConnected = () => !!load().tok;
export function logout() { const s = load(); delete s.tok; save(s); }

const b64url = (buf: ArrayBuffer) => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
function rand(n = 64) { const a = new Uint8Array(n); crypto.getRandomValues(a); return b64url(a.buffer).slice(0, n); }

export async function login() {
  const s = load();
  if (!s.clientId) throw new Error('Ajoute ton Client ID Spotify dans Réglages.');
  s.verifier = rand(64); s.state = rand(16); save(s);
  const challenge = b64url(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s.verifier)));
  const p = new URLSearchParams({ client_id: s.clientId, response_type: 'code', redirect_uri: redirectUri(), code_challenge_method: 'S256', code_challenge: challenge, scope: SCOPES, state: s.state });
  location.assign('https://accounts.spotify.com/authorize?' + p);
}

async function tokenReq(body: Record<string, string>): Promise<Tok> {
  const r = await fetch('https://accounts.spotify.com/api/token', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams(body) });
  if (!r.ok) throw new Error('Connexion Spotify refusée (' + r.status + ')');
  const d = await r.json();
  return { access: d.access_token, refresh: d.refresh_token || load().tok?.refresh || '', exp: Date.now() + (d.expires_in - 60) * 1000 };
}

/** Call once at startup: finishes the OAuth redirect if ?code= is present. */
export async function handleRedirect(): Promise<string | null> {
  const q = new URLSearchParams(location.search);
  if (!q.has('code') && !q.has('error')) return null;
  history.replaceState(null, '', redirectUri());
  const s = load();
  if (q.get('error')) return 'Connexion Spotify annulée.';
  if (q.get('state') !== s.state || !s.verifier) return 'Connexion Spotify invalide, réessaie.';
  try {
    s.tok = await tokenReq({ grant_type: 'authorization_code', code: q.get('code')!, redirect_uri: redirectUri(), client_id: s.clientId, code_verifier: s.verifier });
    delete s.verifier; delete s.state; save(s);
    return 'ok';
  } catch (e) { return (e as Error).message; }
}

async function access(): Promise<string> {
  const s = load();
  if (!s.tok) throw new SpotifyError('not_connected', 'Connecte Spotify dans Réglages.');
  if (Date.now() > s.tok.exp) {
    try { s.tok = await tokenReq({ grant_type: 'refresh_token', refresh_token: s.tok.refresh, client_id: s.clientId }); save(s); }
    catch { logout(); throw new SpotifyError('not_connected', 'Session Spotify expirée, reconnecte-toi.'); }
  }
  return s.tok.access;
}

export class SpotifyError extends Error { constructor(public code: string, msg: string) { super(msg); } }

async function api<T = unknown>(path: string, init: RequestInit = {}): Promise<T | null> {
  const r = await fetch('https://api.spotify.com/v1' + path, { ...init, headers: { Authorization: 'Bearer ' + (await access()), 'Content-Type': 'application/json', ...(init.headers || {}) } });
  if (r.status === 204 || r.status === 202) return null;
  if (r.status === 401) { logout(); throw new SpotifyError('not_connected', 'Session Spotify expirée, reconnecte-toi.'); }
  if (r.status === 404 && path.startsWith('/me/player')) throw new SpotifyError('no_device', 'Ouvre l\'app Spotify sur ton téléphone, puis réessaie.');
  if (r.status === 403 && path.startsWith('/me/player')) throw new SpotifyError('premium', 'Spotify Premium est requis pour lancer la musique.');
  if (!r.ok) throw new SpotifyError('http', 'Erreur Spotify ' + r.status);
  return parseBody<T>(r);
}

/** Player commands may answer 200 with a plain-text body: only parse real JSON. */
export async function parseBody<T>(r: Response): Promise<T | null> {
  if (!(r.headers.get('content-type') || '').includes('json')) return null;
  const txt = await r.text();
  if (!txt) return null;
  try { return JSON.parse(txt) as T; } catch { return null; }
}

export interface Track { id: string; uri: string; name: string; artist: string; album: string; image: string; imageSmall: string; durationMs: number; year: number }
interface RawTrack { id: string; uri: string; name: string; duration_ms: number; artists: { name: string }[]; album: { name: string; release_date: string; images: { url: string; width: number }[] } }
const toTrack = (t: RawTrack): Track => ({
  id: t.id, uri: t.uri, name: t.name, artist: t.artists.map(a => a.name).join(', '), album: t.album.name,
  image: t.album.images[0]?.url || '', imageSmall: (t.album.images[t.album.images.length - 2] || t.album.images[0])?.url || '',
  durationMs: t.duration_ms, year: parseInt(t.album.release_date) || 0
});

export async function searchTracks(q: string, limit = 10, offset = 0): Promise<Track[]> {
  return (await searchPage(q, limit, offset)).items;
}
export async function searchPage(q: string, limit = 10, offset = 0): Promise<{ items: Track[]; total: number }> {
  const d = await api<{ tracks: { items: RawTrack[]; total: number } }>('/search?' + new URLSearchParams({ q, type: 'track', limit: String(limit), offset: String(offset) }));
  return { items: (d?.tracks.items || []).filter(Boolean).map(toTrack), total: d?.tracks.total || 0 };
}

/** Body of /me/player/currently-playing → Track (null when nothing plays or it is a podcast). */
export function parseNowPlaying(d: { item?: RawTrack | null; currently_playing_type?: string } | null): Track | null {
  const t = d?.item;
  if (!t || (d!.currently_playing_type && d!.currently_playing_type !== 'track') || !t.artists || !t.album) return null;
  return toTrack(t);
}
export async function nowPlaying(): Promise<Track | null> {
  return parseNowPlaying(await api<{ item: RawTrack | null; currently_playing_type: string }>('/me/player/currently-playing'));
}

const TRACK_CACHE = 'pianoflow.tracks';
export function cachedTrack(key: string): Track | undefined { try { return JSON.parse(localStorage.getItem(TRACK_CACHE) || '{}')[key]; } catch { return undefined; } }
export function cacheTrack(key: string, t: Track) {
  try { const all = JSON.parse(localStorage.getItem(TRACK_CACHE) || '{}'); all[key] = t; localStorage.setItem(TRACK_CACHE, JSON.stringify(all)); } catch { /* full */ }
}
/** Find the Spotify track for a catalog song (cached locally). */
export async function findTrack(key: string, title: string, artist: string): Promise<Track | null> {
  const c = cachedTrack(key);
  if (c) return c;
  const firstArtist = artist.split(/,| feat\.| &| et /i)[0].trim();
  let items = await searchTracks(`track:${title} artist:${firstArtist}`, 5);
  if (!items.length) items = await searchTracks(`${title} ${firstArtist}`, 5);
  const t = items[0];
  if (!t) return null;
  cacheTrack(key, t);
  return t;
}

export interface Device { id: string; name: string; type: string; is_active: boolean }
export async function devices(): Promise<Device[]> { return (await api<{ devices: Device[] }>('/me/player/devices'))?.devices || []; }

export interface PlayerState { playing: boolean; progressMs: number; trackId: string | null; durationMs: number; at: number }
export async function state(): Promise<PlayerState | null> {
  const d = await api<{ is_playing: boolean; progress_ms: number; item: { id: string; duration_ms: number } | null }>('/me/player');
  if (!d) return null;
  return { playing: d.is_playing, progressMs: d.progress_ms || 0, trackId: d.item?.id || null, durationMs: d.item?.duration_ms || 0, at: Date.now() };
}

async function withDevice<T>(fn: (dev?: string) => Promise<T>): Promise<T> {
  try { return await fn(); }
  catch (e) {
    if (!(e instanceof SpotifyError) || e.code !== 'no_device') throw e;
    // No active device: wake the phone's Spotify device if it is listed.
    const list = await devices();
    const d = list.find(x => x.type === 'Smartphone') || list[0];
    if (!d) throw e;
    return fn(d.id);
  }
}

export const play = (uri: string, positionMs = 0) => withDevice(dev => api('/me/player/play' + (dev ? '?device_id=' + dev : ''), { method: 'PUT', body: JSON.stringify({ uris: [uri], position_ms: positionMs }) }));
export const resume = () => withDevice(dev => api('/me/player/play' + (dev ? '?device_id=' + dev : ''), { method: 'PUT' }));
export const pause = () => api('/me/player/pause', { method: 'PUT' });
export const seek = (ms: number) => api('/me/player/seek?position_ms=' + Math.max(0, Math.round(ms)), { method: 'PUT' });
/** Opens the Spotify app (needed once so the phone becomes an available Connect device). */
export const openSpotifyApp = () => { location.href = 'spotify:'; };
