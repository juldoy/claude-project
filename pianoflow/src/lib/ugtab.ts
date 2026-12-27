import { useEffect, useState } from 'react';
import { ugSearchUrl } from './recognize';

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
const personal = (u: string) => getRelay() + '/?q=' + encodeURIComponent(new URL(u).searchParams.get('value') || '');
const relays = () => getRelay() ? [personal, personal, ...PUBLIC_RELAYS] : PUBLIC_RELAYS;

/** Code du Worker Cloudflare à coller (n'accepte que les recherches UG, et seulement depuis PianoFlow). */
export const workerCode = (origin: string) => `// Relais PianoFlow : recherche Ultimate Guitar seulement
const ALLOWED = [${JSON.stringify(origin)}, 'http://localhost:5173', 'http://localhost:4173'];
export default {
  async fetch(req) {
    const origin = req.headers.get('Origin') || '';
    const cors = { 'Access-Control-Allow-Origin': ALLOWED.includes(origin) ? origin : ALLOWED[0], 'Vary': 'Origin' };
    const q = new URL(req.url).searchParams.get('q') || '';
    if (!q || q.length > 200) return new Response('PianoFlow relay OK', { headers: cors });
    const r = await fetch('https://www.ultimate-guitar.com/search.php?search_type=title&value=' + encodeURIComponent(q), {
      headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0 Safari/537.36', 'Accept-Language': 'fr,en;q=0.8' },
      cf: { cacheTtl: 86400, cacheEverything: true },
    });
    return new Response(await r.text(), { status: r.status, headers: { ...cors, 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'public, max-age=86400' } });
  },
};
`;

/** Teste le relais personnel : renvoie le lien trouvé pour une chanson connue. */
export async function testRelay(): Promise<string | null> {
  const r = await fetch(personal(ugSearchUrl('Jeff Buckley', 'Hallelujah')), { signal: AbortSignal.timeout(15000) });
  return r.ok ? parseUgSearch(await r.text()) : null;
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
