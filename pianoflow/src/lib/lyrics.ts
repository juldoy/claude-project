export interface LrcLine { t: number; text: string } // t in ms
export interface Lyrics { synced: LrcLine[] | null; plain: string | null; instrumental: boolean }

export function parseLrc(lrc: string): LrcLine[] {
  const out: LrcLine[] = [];
  for (const line of lrc.split(/\r?\n/)) {
    const tags = [...line.matchAll(/\[(\d+):(\d+(?:\.\d+)?)\]/g)];
    if (!tags.length) continue;
    const text = line.replace(/\[[^\]]*\]/g, '').trim();
    for (const m of tags) out.push({ t: Math.round((+m[1] * 60 + +m[2]) * 1000), text });
  }
  return out.sort((a, b) => a.t - b.t);
}

/** Index of the line being sung at position ms (-1 before the first line). */
export function lineAt(lines: LrcLine[], ms: number): number {
  let lo = 0, hi = lines.length - 1, res = -1;
  while (lo <= hi) { const mid = (lo + hi) >> 1; if (lines[mid].t <= ms) { res = mid; lo = mid + 1; } else hi = mid - 1; }
  return res;
}

const cache = new Map<string, Lyrics | null>();
const API = 'https://lrclib.net/api';

/** Lyrics are fetched at runtime from LRCLIB (free public lyrics database). */
export async function fetchLyrics(artist: string, title: string, durationSec?: number): Promise<Lyrics | null> {
  const key = `${artist}|${title}`.toLowerCase();
  if (cache.has(key)) return cache.get(key)!;
  const toLyrics = (d: { syncedLyrics?: string | null; plainLyrics?: string | null; instrumental?: boolean }): Lyrics => ({
    synced: d.syncedLyrics ? parseLrc(d.syncedLyrics) : null, plain: d.plainLyrics || null, instrumental: !!d.instrumental
  });
  let res: Lyrics | null = null;
  try {
    const p = new URLSearchParams({ artist_name: artist, track_name: title });
    if (durationSec) p.set('duration', String(Math.round(durationSec)));
    const r = await fetch(`${API}/get?${p}`);
    if (r.ok) res = toLyrics(await r.json());
    if (!res || (!res.synced && !res.plain)) {
      const s = await fetch(`${API}/search?${new URLSearchParams({ q: `${artist} ${title}` })}`);
      if (s.ok) {
        const arr = (await s.json()) as { syncedLyrics?: string; plainLyrics?: string; instrumental?: boolean }[];
        const best = arr.find(x => x.syncedLyrics) || arr.find(x => x.plainLyrics);
        if (best) res = toLyrics(best);
      }
    }
  } catch { res = null; }
  cache.set(key, res);
  return res;
}
