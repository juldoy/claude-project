import { useEffect, useState } from 'react';
import { cleanTitle, ugSearchUrl } from './recognize';
import { ugToChordPro } from './chordpro';

/**
 * Lien direct vers une partition UG (…/tab/artiste/chanson-chords-123).
 * Ces liens ouvrent l'app Ultimate Guitar directement sur la partition (lien universel iOS),
 * alors que la page de recherche passe par l'App Store et perd la chanson.
 * UG bloque la lecture depuis une autre page web : on passe par un relais public, avec repli sur la recherche.
 */
const allorigins = (u: string) => 'https://api.allorigins.win/raw?url=' + encodeURIComponent(u);
const codetabs = (u: string) => 'https://api.codetabs.com/v1/proxy?quest=' + u;
/** Les relais gratuits échouent souvent : on réessaie (≈ 60 % de réussite par essai). */
const PUBLIC_RELAYS = [allorigins, allorigins, codetabs, allorigins, allorigins];

/* ---------- Relais personnel (Cloudflare Worker, gratuit et fiable) ---------- */
const RELAY_KEY = 'pianoflow.relay';
export const getRelay = () => localStorage.getItem(RELAY_KEY) || '';
export const setRelay = (u: string) => {
  const v = u.trim().replace(/\/+$/, '');
  if (v) localStorage.setItem(RELAY_KEY, /^https?:\/\//.test(v) ? v : 'https://' + v); else localStorage.removeItem(RELAY_KEY);
};
const relays = () => PUBLIC_RELAYS;

/** Code du Worker Cloudflare à coller. Passe par l'API de l'app UG (le site web bloque Cloudflare). */
export const workerCode = (origin: string) => `// Relais PianoFlow v6 : accords Ultimate Guitar, chanson en cours SiriusXM, jeton Apple Music
const ALLOWED = [${JSON.stringify(origin)}, 'http://localhost:5173', 'http://localhost:4173'];
const slug = s => s.toLowerCase().replace(/['’]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const norm = s => s.normalize('NFD').replace(/[\\u0300-\\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]/g, '');
async function md5(s) {
  const h = await crypto.subtle.digest('MD5', new TextEncoder().encode(s));
  return [...new Uint8Array(h)].map(b => b.toString(16).padStart(2, '0')).join('');
}
async function ugHeaders() {
  const dev = [...crypto.getRandomValues(new Uint8Array(8))].map(b => b.toString(16).padStart(2, '0')).join('');
  const d = new Date();
  const key = await md5(dev + d.toISOString().slice(0, 10) + ':' + d.getUTCHours() + 'createLog()');
  return { 'User-Agent': 'UGT_ANDROID/7.6.0 (Pixel 7; Android 14)', 'X-UG-CLIENT-ID': dev, 'X-UG-API-KEY': key, Accept: 'application/json' };
}
async function ug(path) {
  const r = await fetch('https://api.ultimate-guitar.com/api/v1/' + path, { headers: await ugHeaders() });
  if (!r.ok) throw new Error('UG ' + r.status);
  return r.json();
}
async function search(params) {
  try { return (await ug('tab/search?' + new URLSearchParams({ ...params, page: '1' }) + '&type[]=300')).tabs || []; }
  catch (e) { if (e.message === 'UG 404') return []; throw e; } // 404 = aucun résultat, pas une panne
}
const who = s => norm(s.replace(/!/g, 'i').replace(/[$]/g, 's').replace(/œ/gi, 'oe').replace(/æ/gi, 'ae').replace(/ø/gi, 'o').trim().replace(/^(the|les) /i, ''));
// Vrai si l'artiste UG est un de ceux demandés (« A & B », « A feat. B », « A, B »…)
function sameArtist(asked, found) {
  const parts = [asked, ...asked.split(/,|&|[+]|\\b(?:feat|ft|featuring|with|and|et|x)\\b[.]?/i)].map(who).filter(Boolean), f = who(found);
  return !parts.length || (!!f && parts.some(p => f.includes(p) || (f.length > 2 && p.includes(f))));
}
function tabUrl(t) {
  const ascii = /^[\\x20-\\x7e]*$/.test(t.artist_name + t.song_name);
  return ascii ? 'https://tabs.ultimate-guitar.com/tab/' + slug(t.artist_name) + '/' + slug(t.song_name) + '-chords-' + t.id
               : 'https://tabs.ultimate-guitar.com/tab/' + t.id;
}
async function sxm(path) {
  const r = await fetch('https://xmplaylist.com/api/' + path, { headers: { 'User-Agent': 'Mozilla/5.0', Accept: 'application/json' } });
  if (!r.ok) throw new Error('SiriusXM ' + r.status);
  return r.json();
}
const b64u = b => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/=+$/, '').replace(/[+]/g, '-').replace(/[/]/g, '_');
const b64uStr = o => b64u(new TextEncoder().encode(JSON.stringify(o)));
let amTok = null, amExp = 0;
async function appleToken(env) {
  if (!env || !env.APPLE_KEY || !env.APPLE_TEAM || !env.APPLE_KID) return null;
  const now = Math.floor(Date.now() / 1000);
  if (amTok && amExp - now > 86400) return amTok;
  const pem = env.APPLE_KEY.replace(/-----[^-]+-----/g, '').replace(/[^A-Za-z0-9+/=]/g, '');
  const der = Uint8Array.from(atob(pem), c => c.charCodeAt(0));
  const key = await crypto.subtle.importKey('pkcs8', der, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
  amExp = now + 60 * 60 * 24 * 90;
  const data = b64uStr({ alg: 'ES256', kid: env.APPLE_KID, typ: 'JWT' }) + '.' + b64uStr({ iss: env.APPLE_TEAM, iat: now, exp: amExp, origin: ALLOWED });
  const sig = await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, key, new TextEncoder().encode(data));
  amTok = data + '.' + b64u(sig);
  return amTok;
}
export default {
  async fetch(req, env) {
    const origin = req.headers.get('Origin') || '';
    const headers = { 'Access-Control-Allow-Origin': ALLOWED.includes(origin) ? origin : ALLOWED[0], 'Vary': 'Origin', 'Content-Type': 'application/json' };
    const q = new URL(req.url).searchParams, a = (q.get('a') || '').slice(0, 100), t = (q.get('t') || '').slice(0, 150), id = q.get('id') || '';
    const cache = { ...headers, 'Cache-Control': 'public, max-age=86400' };
    try {
      const ch = q.get('sxm') || '';
      if (ch === 'list') {
        const d = await sxm('station');
        return new Response(JSON.stringify({ results: (d.results || []).map(x => ({ name: x.name, number: x.number, deeplink: x.deeplink, genres: x.genres || [] })) }), { headers: cache });
      }
      if (/^[a-z0-9_-]{2,60}$/i.test(ch)) {
        const d = await sxm('station/' + ch);
        return new Response(JSON.stringify({ results: (d.results || []).slice(0, 3).map(x => ({ timestamp: x.timestamp, track: x.track, spotify: x.spotify ? { id: x.spotify.id, albumImageSmall: x.spotify.albumImageSmall, albumImageLarge: x.spotify.albumImageLarge } : null })) }), { headers: { ...headers, 'Cache-Control': 'no-store' } });
      }
      if (q.has('amtoken')) {
        const tok = await appleToken(env);
        return new Response(JSON.stringify({ token: tok }), { status: tok ? 200 : 404, headers });
      }
      if (/^\\d{1,10}$/.test(id)) {
        const x = await ug('tab/info?' + new URLSearchParams({ tab_id: id, tab_access_type: 'public' }));
        return new Response(JSON.stringify({ id: x.id, artist: x.artist_name, title: x.song_name, capo: x.capo || 0, tonality: x.tonality_name || '', content: x.content || '' }), { headers: cache });
      }
      const qq = (q.get('q') || '').slice(0, 150).trim();
      if (qq) {
        const seen = new Set(), out = [];
        const all = (await search({ title: qq })).filter(x => x.type === 'Chords').sort((x, y) => (y.votes || 0) - (x.votes || 0));
        for (const x of all) { const k = norm(x.artist_name) + '|' + norm(x.song_name); if (seen.has(k)) continue; seen.add(k); out.push({ id: x.id, artist: x.artist_name, title: x.song_name }); if (out.length >= 8) break; }
        return new Response(JSON.stringify({ results: out }), { headers: cache });
      }
      if (!t) return new Response(JSON.stringify({ ok: true, version: 6, apple: !!(env && env.APPLE_KEY && env.APPLE_TEAM && env.APPLE_KID) }), { headers });
      let tabs = [];
      const bare = t.replace(/[(][^)]*[)]/g, ' ').replace(/ +/g, ' ').trim() || t;
      const tries = [{ title: t, artist: a }, { title: a + ' ' + t }, { title: t }];
      if (bare !== t) tries.push({ title: a + ' ' + bare }, { title: bare });
      for (const p of tries) {
        tabs = (await search(p)).filter(x => x.type === 'Chords' && sameArtist(a, x.artist_name));
        if (tabs.length) break;
      }
      const score = x => (x.votes || 0) * Math.max(0.1, (x.rating || 0) - 3);
      const best = tabs.sort((x, y) => score(y) - score(x))[0];
      return new Response(JSON.stringify({ url: best ? tabUrl(best) : null, id: best?.id, artist: best?.artist_name, title: best?.song_name }), { headers: cache });
    } catch (e) {
      return new Response(JSON.stringify({ url: null, error: String(e.message || e) }), { status: 502, headers });
    }
  },
};
`;

const personalUrl = (artist: string, title: string) =>
  getRelay() + '/?' + new URLSearchParams({ a: artist.trim(), t: cleanTitle(title) });

/** Ask the personal relay. undefined = relay unusable (fall back to public relays). */
async function askPersonal(artist: string, title: string): Promise<string | null | undefined> {
  for (let i = 0; i < 2; i++) {
    try {
      const r = await fetch(personalUrl(artist, title), { signal: AbortSignal.timeout(12000) });
      const d = await r.json().catch(() => null);
      if (d && 'url' in d && !d.error) return d.url;
    } catch { /* retry */ }
  }
  return undefined;
}

/** UG tab content → ChordPro (capo noted at the top). */
export function ugContentToSheet(content: string, capo = 0): string {
  const body = ugToChordPro(content.replace(/\r/g, '')).trim();
  return (capo ? `{comment: Capo ${capo}}\n` : '') + body;
}

/** Accords UG complets via le relais personnel (null = rien trouvé ou pas de relais). */
export async function fetchUgSheet(artist: string, title: string): Promise<{ sheet: string; url: string } | null> {
  if (!getRelay()) return null;
  const once = async (u: string) => { const r = await fetch(u, { signal: AbortSignal.timeout(10000) }); if (!r.ok) throw new Error(String(r.status)); return r.json(); };
  // Le relais ou UG rate parfois une réponse : un 2e essai avant d'afficher une erreur.
  const get = (u: string) => once(u).catch(() => new Promise(r => setTimeout(r, 600)).then(() => once(u)));
  const hit = await get(personalUrl(artist, title));
  if (!hit?.id) return null;
  if (hit.url) store(ugSearchUrl(artist, title), hit.url);
  const tab = await get(getRelay() + '/?id=' + hit.id);
  if (!tab?.content) return null;
  return { sheet: ugContentToSheet(tab.content, tab.capo), url: hit.url };
}

/** Teste le relais personnel et explique ce qui ne va pas. */
export async function testRelay(): Promise<{ ok: boolean; msg: string }> {
  let home: Response;
  try { home = await fetch(getRelay() + '/', { signal: AbortSignal.timeout(15000) }); }
  catch { return { ok: false, msg: "Le relais ne répond pas. Vérifie l'adresse (elle finit par .workers.dev) et que tu as cliqué Deploy." }; }
  const txt = await home.text();
  if (/relay OK/.test(txt)) return { ok: false, msg: "C'est l'ancien code. Dans Cloudflare : Edit code → efface tout → colle le nouveau code (bouton Copier le code ci-dessus) → Deploy, puis reteste." };
  if (/"version":2/.test(txt)) return { ok: false, msg: "C'est l'ancienne version (v2). Recolle le nouveau code (bouton Copier le code), puis Deploy." };
  if (!/"version"/.test(txt)) return { ok: false, msg: "Ce n'est pas le code PianoFlow. Recolle le code au complet, puis Deploy." };
  try {
    const r = await fetch(personalUrl('Jeff Buckley', 'Hallelujah'), { signal: AbortSignal.timeout(15000) });
    const d = await r.json();
    if (d.url) return { ok: true, msg: '✅ Ça marche ! Les boutons UG ouvriront directement la partition.' };
    return { ok: false, msg: 'Le relais fonctionne, mais UG a refusé la recherche (' + (d.error || 'aucun résultat') + ').' };
  } catch { return { ok: false, msg: 'Le relais a répondu de façon inattendue. Recolle le code au complet, puis Deploy.' }; }
}

const BUDGET_MS = 40000;
const CACHE = 'pianoflow.ugtabs';

interface UgResult { type?: string; rating?: number; votes?: number; tab_url?: string; marketing_type?: string }

const decode = (s: string) => s.replace(/&quot;/g, '"').replace(/&#039;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');

/** Best chord sheet in a UG search page (most votes, then rating). */
export function parseUgSearch(html: string): string | null {
  const m = html.match(/class="js-store" data-content="([^"]+)"/);
  if (!m) return null;
  let results: UgResult[] = [];
  try { results = JSON.parse(decode(m[1]))?.store?.page?.data?.results || []; } catch { return null; }
  const tabs = results.filter(r => r.tab_url && /\/tab\//.test(r.tab_url) && !r.marketing_type);
  const score = (r: UgResult) => (r.votes || 0) * Math.max(0, (r.rating || 0) - 3);
  const pick = (type: string) => tabs.filter(r => r.type === type).sort((a, b) => score(b) - score(a))[0];
  const best = pick('Chords') || pick('Ukulele Chords') || pick('Tabs') || tabs[0];
  return best?.tab_url?.replace(/^http:/, 'https:') || null;
}

function cached(key: string): string | null | undefined {
  try { return JSON.parse(localStorage.getItem(CACHE) || '{}')[key]; } catch { return undefined; }
}
function store(key: string, url: string) {
  try { const all = JSON.parse(localStorage.getItem(CACHE) || '{}'); all[key] = url; localStorage.setItem(CACHE, JSON.stringify(all)); } catch { /* full */ }
}


const pending = new Map<string, Promise<string | null>>();
export function findTabUrl(artist: string, title: string): Promise<string | null> {
  const search = ugSearchUrl(artist, title), key = search;
  const c = cached(key);
  if (c) return Promise.resolve(c);
  if (!pending.has(key)) pending.set(key, (async () => {
    if (getRelay()) {
      const u = await askPersonal(artist, title);
      if (u) { store(key, u); return u; }
      if (u === null) return null; // le relais a cherché : aucune partition d'accords
    }
    const t0 = Date.now();
    for (const relay of relays()) {
      const left = BUDGET_MS - (Date.now() - t0);
      if (left < 2000) break;
      try {
        const r = await fetch(relay(search), { signal: AbortSignal.timeout(Math.min(12000, left)) });
        if (!r.ok) continue;
        const html = await r.text();
        if (!html.includes('js-store')) continue; // page d'erreur du relais
        const url = parseUgSearch(html);
        if (url) { store(key, url); return url; }
        return null; // page lue mais aucune partition
      } catch { /* relais suivant */ }
    }
    return null;
  })().finally(() => pending.delete(key)));
  return pending.get(key)!;
}

/** href for a UG button: search page at first, direct tab link once found. */
export function useUgLink(artist: string, title: string) {
  const search = ugSearchUrl(artist, title);
  const [state, setState] = useState<{ key: string; href: string | null; loading: boolean }>({ key: '', href: null, loading: true });
  useEffect(() => {
    let live = true;
    setState({ key: search, href: cached(search) || null, loading: !cached(search) });
    if (!cached(search)) findTabUrl(artist, title).then(u => live && setState({ key: search, href: u, loading: false }));
    return () => { live = false; };
  }, [search]); // eslint-disable-line react-hooks/exhaustive-deps
  const fresh = state.key === search;
  return { href: (fresh && state.href) || search, direct: fresh && !!state.href, loading: !fresh || state.loading };
}
