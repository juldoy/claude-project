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
const RELAYS = [allorigins, allorigins, codetabs, allorigins, allorigins];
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
    for (const relay of RELAYS) {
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
