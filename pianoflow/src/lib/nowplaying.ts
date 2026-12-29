import type { Track } from './spotify';
import { getRelay } from './ugtab';

/* ---------- SiriusXM (via le relais : xmplaylist.com) ---------- */
export interface SxmChannel { name: string; number: string; deeplink: string; genres: string[] }
const SXM_KEY = 'pianoflow.sxm';

export const getSxmChannel = (): SxmChannel | null => {
  try { return JSON.parse(localStorage.getItem(SXM_KEY) || 'null'); } catch { return null; }
};
export const setSxmChannel = (c: SxmChannel | null) =>
  c ? localStorage.setItem(SXM_KEY, JSON.stringify(c)) : localStorage.removeItem(SXM_KEY);

export function parseSxmList(d: any): SxmChannel[] {
  return (d?.results || [])
    .filter((x: any) => x && x.deeplink && x.name)
    .map((x: any) => ({ name: String(x.name), number: String(x.number ?? ''), deeplink: String(x.deeplink), genres: Array.isArray(x.genres) ? x.genres : [] }))
    .sort((a: SxmChannel, b: SxmChannel) => (parseInt(a.number) || 9999) - (parseInt(b.number) || 9999));
}

/** Dernière chanson diffusée → Track (null si rien). */
export function parseSxmNow(d: any): (Track & { at: number }) | null {
  const x = d?.results?.[0];
  if (!x?.track?.title) return null;
  const sid = x.spotify?.id || '';
  return {
    id: sid, uri: sid ? 'spotify:track:' + sid : '', name: x.track.title,
    artist: (x.track.artists || []).join(', '), album: '',
    image: x.spotify?.albumImageLarge || x.spotify?.albumImageSmall || '', imageSmall: x.spotify?.albumImageSmall || '',
    durationMs: 0, year: 0, at: Date.parse(x.timestamp) || 0,
  };
}

async function relayJson(params: Record<string, string>) {
  const r = getRelay();
  if (!r) throw new Error('Configure ton relais dans Réglages.');
  const res = await fetch(r + '/?' + new URLSearchParams(params));
  if (!res.ok) throw new Error('SiriusXM ne répond pas pour le moment. Réessaie.');
  return res.json();
}

let listCache: SxmChannel[] | null = null;
export async function sxmChannels(): Promise<SxmChannel[]> {
  if (listCache) return listCache;
  const l = parseSxmList(await relayJson({ sxm: 'list' }));
  if (!l.length) throw new Error('Relais à mettre à jour (Réglages).');
  return (listCache = l);
}

export async function sxmNow(c: SxmChannel): Promise<Track> {
  const t = parseSxmNow(await relayJson({ sxm: c.deeplink }));
  if (!t) throw new Error(`Rien trouvé sur ${c.name} pour l'instant.`);
  return t;
}

/* ---------- Apple Music (MusicKit JS, nécessite une clé Apple Developer dans le relais) ---------- */
let appleOk: boolean | null = null;
export async function appleAvailable(): Promise<boolean> {
  if (appleOk !== null) return appleOk;
  const r = getRelay(); if (!r) return (appleOk = false);
  try { appleOk = !!(await (await fetch(r + '/')).json()).apple; } catch { appleOk = false; }
  return appleOk;
}

function loadMusicKit(): Promise<any> {
  const w = window as any;
  if (w.MusicKit) return Promise.resolve(w.MusicKit);
  return new Promise((res, rej) => {
    document.addEventListener('musickitloaded', () => res(w.MusicKit), { once: true });
    const s = document.createElement('script');
    s.src = 'https://js-cdn.music.apple.com/musickit/v3/musickit.js';
    s.async = true; s.onerror = () => rej(new Error('Apple Music ne se charge pas.'));
    document.head.appendChild(s);
  });
}

export async function appleNow(): Promise<Track> {
  const tok = (await relayJson({ amtoken: '1' })).token;
  if (!tok) throw new Error('Apple Music non configuré.');
  const MK = await loadMusicKit();
  const mk = await MK.configure({ developerToken: tok, app: { name: 'PianoFlow', build: '1' } });
  if (!mk.isAuthorized) await mk.authorize();
  const d = await mk.api.music('/v1/me/recent/played/tracks', { limit: 1, types: 'songs' });
  const a = d?.data?.data?.[0]?.attributes;
  if (!a) throw new Error('Aucune écoute récente sur Apple Music.');
  const art = (w: number) => a.artwork?.url?.replace('{w}', String(w)).replace('{h}', String(w)) || '';
  return { id: '', uri: '', name: a.name, artist: a.artistName, album: a.albumName || '', image: art(600), imageSmall: art(128), durationMs: a.durationInMillis || 0, year: parseInt(a.releaseDate) || 0 };
}
