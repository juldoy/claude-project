// OAuth 2.0 Authorization Code + PKCE : aucun secret, aucun serveur.
const ID_KEY = 'wl.clientId';
/** Client ID : .env, sinon saisi dans l'app, sinon celui de PianoFlow (même site). */
export function getClientId(): string {
  const env = import.meta.env.VITE_SPOTIFY_CLIENT_ID as string | undefined;
  if (env) return env;
  try {
    return localStorage.getItem(ID_KEY) || JSON.parse(localStorage.getItem('pianoflow.spotify') || '{}').clientId || '';
  } catch {
    return '';
  }
}
export const setClientId = (id: string) => localStorage.setItem(ID_KEY, id.trim());
export const REDIRECT_URI =
  (import.meta.env.VITE_SPOTIFY_REDIRECT_URI as string | undefined) ?? location.origin + import.meta.env.BASE_URL;
const SCOPES = [
  'streaming',
  'user-read-email',
  'user-read-private',
  'user-library-read',
  'user-library-modify',
  'playlist-read-private',
  'playlist-modify-private',
  'playlist-modify-public',
  'user-read-playback-state',
  'user-modify-playback-state',
].join(' ');

const TOKEN_KEY = 'wl.tokens';
const VERIFIER_KEY = 'wl.verifier';

type Tokens = { access: string; refresh: string; expiresAt: number };

export const isConfigured = () => Boolean(getClientId());

function readTokens(): Tokens | null {
  try {
    return JSON.parse(localStorage.getItem(TOKEN_KEY) ?? 'null');
  } catch {
    return null;
  }
}

function saveTokens(json: { access_token: string; refresh_token?: string; expires_in: number }) {
  const prev = readTokens();
  const t: Tokens = {
    access: json.access_token,
    refresh: json.refresh_token ?? prev?.refresh ?? '',
    expiresAt: Date.now() + json.expires_in * 1000,
  };
  localStorage.setItem(TOKEN_KEY, JSON.stringify(t));
}

const base64url = (buf: ArrayBuffer | Uint8Array) =>
  btoa(String.fromCharCode(...new Uint8Array(buf)))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');

export async function login() {
  const CLIENT_ID = getClientId();
  if (!CLIENT_ID) throw new Error('Client ID Spotify manquant');
  const verifier = base64url(crypto.getRandomValues(new Uint8Array(64)));
  const challenge = base64url(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier)));
  localStorage.setItem(VERIFIER_KEY, verifier);
  const params = new URLSearchParams({
    client_id: CLIENT_ID,
    response_type: 'code',
    redirect_uri: REDIRECT_URI,
    scope: SCOPES,
    code_challenge_method: 'S256',
    code_challenge: challenge,
  });
  location.href = `https://accounts.spotify.com/authorize?${params}`;
}

async function tokenRequest(body: Record<string, string>) {
  const res = await fetch('https://accounts.spotify.com/api/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ client_id: getClientId(), ...body }),
  });
  if (!res.ok) throw new Error(`Échec d'authentification Spotify (${res.status})`);
  saveTokens(await res.json());
}

let callbackPromise: Promise<string | null> | null = null;

/** À appeler au démarrage : termine la connexion si on revient de Spotify (une seule fois). */
export function handleCallback(): Promise<string | null> {
  callbackPromise ??= doHandleCallback();
  return callbackPromise;
}

async function doHandleCallback(): Promise<string | null> {
  const url = new URL(location.href);
  const code = url.searchParams.get('code');
  const error = url.searchParams.get('error');
  if (!code && !error) return null;
  history.replaceState(null, '', import.meta.env.BASE_URL);
  if (error) return `Connexion refusée : ${error}`;
  const verifier = localStorage.getItem(VERIFIER_KEY) ?? '';
  localStorage.removeItem(VERIFIER_KEY);
  try {
    await tokenRequest({ grant_type: 'authorization_code', code: code!, redirect_uri: REDIRECT_URI, code_verifier: verifier });
    return null;
  } catch (e) {
    return (e as Error).message;
  }
}

let refreshing: Promise<void> | null = null;

export async function getAccessToken(force = false): Promise<string | null> {
  const t = readTokens();
  if (!t) return null;
  if (!force && t.expiresAt - Date.now() > 60_000) return t.access;
  if (!t.refresh) return null;
  refreshing ??= tokenRequest({ grant_type: 'refresh_token', refresh_token: t.refresh }).finally(() => {
    refreshing = null;
  });
  try {
    await refreshing;
  } catch {
    logout();
    return null;
  }
  return readTokens()?.access ?? null;
}

export const hasSession = () => readTokens() !== null;

export function logout() {
  localStorage.removeItem(TOKEN_KEY);
}
