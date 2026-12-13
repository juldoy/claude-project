import { GENRES } from '../data/genres';
import { useStore, type Suggestion } from '../store/useStore';
import { searchTracks, type TrackLite } from './spotifyApi';
import { chartPool, entryKey, genreYearRange, modeLabel, pickFromPool, songKey, surpriseMode, type ChartEntry, type Mode } from './suggest';

const clean = (s: string) => s.replace(/\(.*?\)|\[.*?\]/g, '').replace(/["']/g, '').trim();
const mainArtist = (a: string) => a.split(/,| & | featuring | feat\.? | with | x | and /i)[0].trim();

/** Trouve la piste Spotify correspondant à une entrée Billboard (avec cache). */
async function resolveTrack(e: ChartEntry): Promise<TrackLite | null> {
  const key = entryKey(e);
  const cache = useStore.getState().trackCache;
  if (key in cache) return cache[key];
  const title = clean(e.title);
  const artist = mainArtist(e.artist);
  let found: TrackLite | null = null;
  try {
    for (const q of [`track:${title} artist:${artist}`, `${title} ${artist}`]) {
      const res = await searchTracks(q, 5);
      found = res.find((t) => songKey(t.name, t.artists) === key) ?? res.find((t) => songKey(t.name, '') === songKey(title, '')) ?? null;
      if (found) break;
    }
  } catch {
    return null; // erreur réseau : on ne met pas en cache
  }
  useStore.getState().cacheTrack(key, found);
  return found;
}

async function fromGenre(genreId: string, seen: Set<string>, label: string): Promise<Suggestion | null> {
  const g = GENRES.find((x) => x.id === genreId);
  if (!g) return null;
  for (let attempt = 0; attempt < 5; attempt++) {
    const [from, to] = genreYearRange(genreId);
    const offset = Math.floor(Math.random() * (attempt < 2 ? 150 : 40));
    const tracks = await searchTracks(`genre:"${g.query}" year:${from}-${to}`, 10, offset);
    const fresh = tracks.filter((t) => !seen.has(songKey(t.name, t.artists)));
    if (fresh.length) {
      const t = fresh[Math.floor(Math.random() * fresh.length)];
      return {
        key: songKey(t.name, t.artists),
        title: t.name,
        artist: t.artists,
        year: t.year,
        source: 'genre',
        modeLabel: label,
        track: t,
        shownAt: Date.now(),
      };
    }
  }
  return null;
}

/**
 * Produit une suggestion inédite pour le mode demandé.
 * `extraSeen` : clés déjà en file d'attente (pour ne pas suggérer deux fois la même).
 * Retourne null si toutes les chansons du mode ont déjà été vues.
 */
export async function nextSuggestion(mode: Mode, extraSeen: string[] = []): Promise<Suggestion | null> {
  const { seen: seenArr, me } = useStore.getState();
  const seen = new Set([...seenArr, ...extraSeen]);
  const loggedIn = Boolean(me);

  for (let attempt = 0; attempt < (mode.kind === 'surprise' ? 6 : 1); attempt++) {
    const concrete = mode.kind === 'surprise' ? surpriseMode(loggedIn) : mode;
    const label = mode.kind === 'surprise' ? `Surprise · ${modeLabel(concrete)}` : modeLabel(concrete);

    if (concrete.kind === 'genre') {
      if (!loggedIn) throw new Error('Connecte Spotify pour explorer par style.');
      const s = await fromGenre(concrete.genreId, seen, label);
      if (s) return s;
      continue;
    }
    const e = pickFromPool(chartPool(concrete)!, seen);
    if (!e) continue;
    return {
      key: entryKey(e),
      title: e.title,
      artist: e.artist,
      year: e.year,
      rank: e.rank,
      peak: e.peak,
      weeks: e.weeks,
      peakDate: e.peakDate,
      peakWeeks: e.peakWeeks,
      source: 'billboard',
      modeLabel: label,
      track: loggedIn ? ((await resolveTrack(e)) ?? undefined) : undefined,
      shownAt: Date.now(),
    };
  }
  return null;
}
