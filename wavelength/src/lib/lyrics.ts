// Paroles via LRCLIB (lrclib.net) : gratuit, sans clé, CORS ouvert. Récupérées à la volée.
const BASE = 'https://lrclib.net/api';

export type LrcLine = { t: number; line: string };
export type Lyrics = { synced?: LrcLine[]; plain?: string; instrumental?: boolean };
type Raw = { instrumental?: boolean; plainLyrics?: string | null; syncedLyrics?: string | null };

/** « Song - Remastered 2011 (feat. X) » → « Song » */
export const cleanTitle = (t: string) =>
  t
    .replace(/\s+-\s+.*(remaster|version|mix|edit|mono|stereo|live|single).*$/i, '')
    .replace(/\s*[([](feat\.?|ft\.?|with|from|remaster)[^)\]]*[)\]]/gi, '')
    .trim();
export const mainArtist = (a: string) => a.split(/,| featuring | feat\.? | & | x /i)[0].trim();

export function parseLrc(text: string): LrcLine[] {
  const out: LrcLine[] = [];
  for (const raw of text.split('\n')) {
    const times = [...raw.matchAll(/\[(\d+):(\d+(?:\.\d+)?)\]/g)];
    if (!times.length) continue;
    const line = raw.replace(/\[[^\]]*\]/g, '').trim();
    for (const m of times) out.push({ t: Math.round((Number(m[1]) * 60 + Number(m[2])) * 1000), line });
  }
  return out.sort((a, b) => a.t - b.t);
}

const toLyrics = (r: Raw): Lyrics | null => {
  if (r.instrumental) return { instrumental: true };
  const synced = r.syncedLyrics ? parseLrc(r.syncedLyrics) : undefined;
  if (!synced?.length && !r.plainLyrics) return null;
  return { synced: synced?.length ? synced : undefined, plain: r.plainLyrics ?? undefined };
};

const cache = new Map<string, Promise<Lyrics | null>>();

export function fetchLyrics(q: { title: string; artist: string; album?: string; durationMs?: number }): Promise<Lyrics | null> {
  const title = cleanTitle(q.title);
  const artist = mainArtist(q.artist);
  const key = `${artist}|${title}`.toLowerCase();
  if (!cache.has(key)) {
    const p = (async () => {
      const params = new URLSearchParams({ track_name: title, artist_name: artist });
      if (q.album) params.set('album_name', q.album);
      if (q.durationMs) params.set('duration', String(Math.round(q.durationMs / 1000)));
      const res = await fetch(`${BASE}/get?${params}`);
      if (res.ok) {
        const l = toLyrics(await res.json());
        if (l) return l;
      } else if (res.status !== 404) throw new Error(`Paroles indisponibles (${res.status})`);
      const s = await fetch(`${BASE}/search?${new URLSearchParams({ track_name: title, artist_name: artist })}`);
      if (!s.ok) throw new Error(`Paroles indisponibles (${s.status})`);
      for (const r of (await s.json()) as Raw[]) {
        const l = toLyrics(r);
        if (l) return l;
      }
      return null;
    })();
    p.catch(() => cache.delete(key));
    cache.set(key, p);
  }
  return cache.get(key)!;
}

/** Index de la ligne en cours (dernière ligne dont le temps est passé). */
export function activeLine(lines: LrcLine[], ms: number) {
  let lo = 0;
  let hi = lines.length - 1;
  let ans = -1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    if (lines[mid].t <= ms) {
      ans = mid;
      lo = mid + 1;
    } else hi = mid - 1;
  }
  return ans;
}
