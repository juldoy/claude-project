import { matchKey, slug, type Genre, type Song } from '../data/catalog';
import type { Track } from './spotify';

export const UG_SEARCH = 'https://www.ultimate-guitar.com/search.php?search_type=title&value=';

/** "Let It Be - Remastered 2009", "Song (feat. X)", "Song [Live]" → titre nu, pour la recherche UG. */
export const cleanTitle = (title: string) =>
  title.replace(/\s+-\s+.*$/, '').replace(/\s*[([](feat\.?|ft\.?|with|featuring)\b[^)\]]*[)\]]/gi, '').replace(/\s*\[[^\]]*\]/g, '').trim() || title;

export const ugSearchUrl = (artist: string, title: string) =>
  UG_SEARCH + encodeURIComponent(`${artist.split(',')[0].trim()} ${cleanTitle(title)}`.trim()).replace(/%20/g, '+');

/* ---------- Écoute au micro + AudD ---------- */
const TOKEN_KEY = 'pianoflow.audd';
/** Public demo token: ~10 recognitions a day, no account needed. */
export const DEMO_TOKEN = 'test';
export const getAuddToken = () => localStorage.getItem(TOKEN_KEY) || '';
export const setAuddToken = (t: string) => t.trim() ? localStorage.setItem(TOKEN_KEY, t.trim()) : localStorage.removeItem(TOKEN_KEY);

export class RecognizeError extends Error {
  constructor(public code: 'mic' | 'nomatch' | 'limit' | 'network' | 'unsupported', message: string) { super(message); }
}

/** First audio format this browser can record (iPhone: mp4, Chrome: webm). */
export function pickMime(isSupported: (m: string) => boolean): string {
  return ['audio/mp4', 'audio/webm;codecs=opus', 'audio/webm', 'audio/ogg'].find(m => isSupported(m)) || '';
}

export async function recordClip(ms = 8000, onTick?: (left: number) => void): Promise<Blob> {
  if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined')
    throw new RecognizeError('unsupported', "Ce navigateur ne permet pas d'enregistrer le son.");
  let stream: MediaStream;
  try { stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } }); }
  catch { throw new RecognizeError('mic', "Accès au micro refusé. Autorise le micro pour PianoFlow dans les réglages du téléphone."); }
  const mime = pickMime(m => MediaRecorder.isTypeSupported(m));
  const rec = new MediaRecorder(stream, mime ? { mimeType: mime } : undefined);
  const chunks: Blob[] = [];
  rec.ondataavailable = e => e.data.size && chunks.push(e.data);
  const done = new Promise<Blob>(res => { rec.onstop = () => res(new Blob(chunks, { type: rec.mimeType || mime || 'audio/webm' })); });
  rec.start();
  const t0 = Date.now();
  const iv = setInterval(() => onTick?.(Math.max(0, Math.ceil((ms - (Date.now() - t0)) / 1000))), 250);
  await new Promise(r => setTimeout(r, ms));
  clearInterval(iv);
  rec.stop();
  const blob = await done;
  stream.getTracks().forEach(t => t.stop());
  return blob;
}

export interface Hit { title: string; artist: string; album?: string; year?: number; image?: string; spotifyId?: string }

/** AudD JSON → Hit (null = not recognized). Throws on API errors. */
export function parseAudd(d: any): Hit | null {
  if (d?.status === 'error') {
    const c = d.error?.error_code;
    if (c === 901 || c === 902 || c === 900) throw new RecognizeError('limit', 'Limite de reconnaissances gratuites atteinte pour aujourd\'hui. Ajoute ton jeton AudD gratuit dans Réglages.');
    throw new RecognizeError('network', d.error?.error_message || 'Erreur du service de reconnaissance.');
  }
  const r = d?.result;
  if (!r?.title) return null;
  return {
    title: r.title, artist: r.artist, album: r.album, year: parseInt(r.release_date) || undefined,
    image: r.spotify?.album?.images?.[1]?.url || r.spotify?.album?.images?.[0]?.url || r.apple_music?.artwork?.url?.replace('{w}x{h}', '300x300'),
    spotifyId: r.spotify?.id,
  };
}

export async function identify(blob: Blob, token = getAuddToken() || DEMO_TOKEN): Promise<Hit> {
  const fd = new FormData();
  fd.append('api_token', token);
  fd.append('return', 'spotify,apple_music');
  fd.append('file', blob, 'clip.' + (blob.type.includes('mp4') ? 'm4a' : blob.type.includes('ogg') ? 'ogg' : 'webm'));
  let d: unknown;
  try { d = await (await fetch('https://api.audd.io/', { method: 'POST', body: fd })).json(); }
  catch { throw new RecognizeError('network', 'Impossible de joindre le service de reconnaissance. Vérifie ta connexion.'); }
  const hit = parseAudd(d);
  if (!hit) throw new RecognizeError('nomatch', "Chanson non reconnue. Rapproche le téléphone de la musique et réessaie.");
  return hit;
}

/**
 * Écoute progressive : un premier essai après `stages[0]` ms ; si la chanson n'est pas reconnue,
 * l'enregistrement continue et un nouvel essai part à chaque palier (jusqu'à 12 s par défaut).
 */
export async function listenAndIdentify(stages = [6000, 12000], onTick?: (sec: number, stage: number) => void): Promise<Hit> {
  if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined')
    throw new RecognizeError('unsupported', "Ce navigateur ne permet pas d'enregistrer le son.");
  let stream: MediaStream;
  try { stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } }); }
  catch { throw new RecognizeError('mic', "Accès au micro refusé. Autorise le micro pour PianoFlow dans les réglages du téléphone."); }
  const mime = pickMime(m => MediaRecorder.isTypeSupported(m));
  const rec = new MediaRecorder(stream, mime ? { mimeType: mime } : undefined);
  const chunks: Blob[] = [];
  let waiter: (() => void) | null = null;
  rec.ondataavailable = e => { if (e.data.size) chunks.push(e.data); waiter?.(); waiter = null; };
  const snapshot = () => new Promise<Blob>(res => {
    waiter = () => res(new Blob(chunks, { type: rec.mimeType || mime || 'audio/webm' }));
    rec.requestData();
  });
  const t0 = Date.now();
  let stage = 0;
  const iv = setInterval(() => onTick?.(Math.floor((Date.now() - t0) / 1000), stage), 250);
  const cleanup = () => { clearInterval(iv); try { if (rec.state !== 'inactive') rec.stop(); } catch { /* */ } stream.getTracks().forEach(t => t.stop()); };
  rec.start();
  try {
    for (stage = 0; stage < stages.length; stage++) {
      const wait = stages[stage] - (Date.now() - t0);
      if (wait > 0) await new Promise(r => setTimeout(r, wait));
      const clip = await snapshot();
      try { const hit = await identify(clip); cleanup(); return hit; }
      catch (e) { if (!(e instanceof RecognizeError && e.code === 'nomatch') || stage === stages.length - 1) throw e; }
    }
    throw new RecognizeError('nomatch', 'Chanson non reconnue.');
  } finally { cleanup(); }
}

/** Texte partagé par Shazam (ou « Titre - Artiste ») → titre + artiste. */
export function parseShareText(raw: string): { title: string; artist: string } | null {
  const text = (raw || '').replace(/https?:\/\/\S+/g, '').replace(/\s+/g, ' ').trim();
  if (!text) return null;
  const clean = (s: string) => s.replace(/^["«“\s]+|["»”.!\s]+$/g, '').trim();
  const pats = [
    /d[ée]couv(?:rir|ert)\s+(.+?)\s+(?:(?:de|par)\s+|d['’])(.+?)(?:\s+(?:avec|sur|grâce)\s.*)?\.?$/i,
    /discover(?:ed)?\s+(.+?)\s+by\s+(.+?)(?:\s+(?:with|on|using)\b.*)?\.?$/i,
  ];
  for (const re of pats) { const m = text.match(re); if (m) return { title: clean(m[1]), artist: clean(m[2]) }; }
  const dash = text.split(/\s+[-–—]\s+/);
  if (dash.length === 2) return { title: clean(dash[0]), artist: clean(dash[1]) };
  const by = text.match(/^(.+?)\s+(?:by|de|par)\s+(.+)$/i);
  if (by) return { title: clean(by[1]), artist: clean(by[2]) };
  return null;
}

export const hitToTrack = (h: Hit): Track => ({ id: h.spotifyId || '', uri: h.spotifyId ? 'spotify:track:' + h.spotifyId : '', name: h.title, artist: h.artist, album: h.album || '', image: h.image || '', imageSmall: h.image || '', durationMs: 0, year: h.year || 0 });

export function trackToSong(t: Track, genre?: Genre): Song {
  return { id: slug(t.artist + ' ' + t.name), title: t.name, artist: t.artist, year: t.year, genre, top100: false, lang: genre === 'Québec' || genre === 'Chanson française' ? 'fr' : 'en', custom: true };
}

/** Catalog song matching a Spotify track (ignores "- Remastered" suffixes), else undefined. */
export function findInCatalog(t: Track, songs: Song[]): Song | undefined {
  const clean = t.name.replace(/\s+-\s+.*$/, '');
  const keys = new Set([matchKey(t.name, t.artist), matchKey(clean, t.artist)]);
  return songs.find(s => keys.has(matchKey(s.title, s.artist)));
}
