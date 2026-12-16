import { GENRES, type Genre } from '../data/genres';
import { useStore, type Suggestion } from '../store/useStore';
import { searchTracks, type TrackLite } from './spotifyApi';
import { chartPool, entryKey, mixYears, modeLabel, pickFromPool, songKey, surpriseMode, type ChartEntry, type Mode } from './suggest';

const clean = (s: string) => s.replace(/\(.*?\)|\[.*?\]/g, '').replace(/["']/g, '').trim();
const mainArtist = (a: string) => a.split(/,| & | featuring | feat\.? | with | x | and /i)[0].trim();

/** Trouve la piste Spotify correspondant à une entrée Billboard (avec cache). */
async function resolveTrack(e: Pick<ChartEntry, 'title' | 'artist'>, retryMissing = false): Promise<TrackLite | null> {
  const key = songKey(e.title, e.artist);
  const cache = useStore.getState().trackCache;
  if (key in cache && (cache[key] || !retryMissing)) return cache[key];
  const title = clean(e.title);
  const artist = mainArtist(e.artist);
  const wanted = normName(artist);
  let found: TrackLite | null = null;
  try {
    for (const q of [`track:${title} artist:${artist}`, `${title} ${artist}`]) {
      const res = await searchTracks(q, 5);
      found = res.find((t) => songKey(t.name, t.artists) === key) ?? res.find((t) => songKey(t.name, '') === songKey(title, '')) ?? null;
      if (found) break;
    }
    // Dernier essai : le titre seul, en gardant un résultat du bon artiste (« featuring », accents…).
    if (!found && wanted) {
      const res = await searchTracks(title, 10);
      found = res.find((t) => normName(t.artists).includes(wanted)) ?? null;
    }
  } catch {
    return null; // erreur réseau : on ne met pas en cache
  }
  useStore.getState().cacheTrack(key, found);
  return found;
}

/** Complète une suggestion sans piste Spotify (créée avant la connexion, ou recherche ratée). */
export async function ensureTrack(s: Suggestion): Promise<Suggestion> {
  if (s.track || !useStore.getState().me || s.source !== 'billboard') return s;
  const track = await resolveTrack(s, true);
  return track ? { ...s, track } : s;
}

const EXCLUDED = /\b(live|karaoke|tribute|instrumental|remix|cover|acoustic version)\b/i;
// Garde les virgules : « Earth, Wind & Fire » doit rester un seul nom.
const normName = (s: string) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9,]/g, '');
const byArtist = (t: TrackLite, artist: string) => `,${normName(t.artists)},`.includes(`,${normName(artist)},`);

/**
 * Tire une chanson d'un style : un artiste de référence au hasard, puis un de ses titres populaires.
 * `search` est injectable pour les tests.
 */
export async function pickGenreTrack(
  genre: Genre,
  seen: Set<string>,
  search: (q: string, limit: number, offset: number) => Promise<TrackLite[]> = searchTracks,
  rng = Math.random,
  years?: [number, number],
): Promise<{ track: TrackLite; artist: string } | null> {
  const yq = years ? ` year:${years[0]}-${years[1]}` : '';
  const pool = [...genre.artists];
  for (let attempt = 0; attempt < 6 && pool.length; attempt++) {
    const artist = pool.splice(Math.floor(rng() * pool.length), 1)[0];
    // Les titres les plus populaires de l'artiste d'abord ; la page suivante seulement s'ils ont déjà été vus.
    for (const offset of [0, 10]) {
      const tracks = await search(`artist:"${artist}"${yq}`, 10, offset);
      const fresh = tracks
        .filter((t) => byArtist(t, artist) && !EXCLUDED.test(t.name) && !seen.has(songKey(t.name, t.artists)))
        .sort((a, b) => (b.popularity ?? 0) - (a.popularity ?? 0));
      if (fresh.length) return { track: fresh[Math.floor(rng() * Math.min(4, fresh.length))], artist };
    }
  }
  return null;
}

async function fromGenre(genreId: string, seen: Set<string>, label: string): Promise<Suggestion | null> {
  const g = GENRES.find((x) => x.id === genreId);
  if (!g) return null;
  const res = await pickGenreTrack(g, seen);
  if (!res) return null;
  const t = res.track;
  return {
    key: songKey(t.name, t.artists),
    title: t.name,
    artist: t.artists,
    year: t.year,
    source: 'genre',
    modeLabel: `${label} · ${res.artist}`,
    track: t,
    shownAt: Date.now(),
  };
}

/**
 * Produit une suggestion inédite pour le mode demandé.
 * `extraSeen` : clés déjà en file d'attente (pour ne pas suggérer deux fois la même).
 * Retourne null si toutes les chansons du mode ont déjà été vues.
 */
/** Suggestions déjà réservées pour la file envoyée à Spotify : on ne les propose pas deux fois. */
export const reserved = new Set<string>();

export async function nextSuggestion(mode: Mode, extraSeen: string[] = []): Promise<Suggestion | null> {
  const { seen: seenArr, me } = useStore.getState();
  const seen = new Set([...seenArr, ...extraSeen, ...reserved]);
  const loggedIn = Boolean(me);

  for (let attempt = 0; attempt < (mode.kind === 'surprise' ? 6 : 1); attempt++) {
    const concrete = mode.kind === 'surprise' ? surpriseMode(loggedIn) : mode;
    const label = mode.kind === 'surprise' ? `Surprise · ${modeLabel(concrete)}` : modeLabel(concrete);

    const e = pickFromPool(chartPool(concrete), seen);
    // Style : tout le palmarès Billboard du style d'abord, puis les titres Spotify des artistes de référence.
    if (!e && concrete.kind === 'genre') {
      if (!loggedIn) throw new Error('Connecte Spotify pour découvrir plus de chansons de ce style.');
      const s = await fromGenre(concrete.genreId, seen, label);
      if (s) return s;
      continue;
    }
    // Mix avec styles : quand Billboard est épuisé, on continue avec les titres Spotify des artistes du style.
    if (!e && concrete.kind === 'mix' && concrete.genres?.length && !concrete.chart && loggedIn) {
      const artists = [...new Set(concrete.genres.flatMap((id) => GENRES.find((g) => g.id === id)?.artists ?? []))];
      const res = await pickGenreTrack({ ...GENRES[0], artists }, seen, searchTracks, Math.random, mixYears(concrete));
      if (!res) continue;
      const t = res.track;
      return { key: songKey(t.name, t.artists), title: t.name, artist: t.artists, year: t.year, source: 'genre', modeLabel: label, track: t, shownAt: Date.now() };
    }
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
      debut: e.debut,
      source: 'billboard',
      modeLabel: label,
      track: loggedIn ? ((await resolveTrack(e)) ?? undefined) : undefined,
      shownAt: Date.now(),
    };
  }
  return null;
}
