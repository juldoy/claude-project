import charts from '../data/charts.json';
import songGenres from '../data/songGenres.json';
import { GENRES } from '../data/genres';

export type ChartEntry = { title: string; artist: string; year: number; rank: number; peak: number; weeks: number; peakDate: string; peakWeeks: number; debut: string; styles?: number[] };

export type Mode =
  | { kind: 'surprise' }
  | { kind: 'decade'; decade: number }
  | { kind: 'year'; year: number; to?: number }
  | { kind: 'genre'; genreId: string }
  | { kind: 'top10'; year?: number; to?: number }
  | { kind: 'top100'; year?: number; to?: number }
  | { kind: 'number1'; decade?: number; year?: number; to?: number }
  | MixMode;

/** Mix sur mesure : combine époque, niveau de classement et styles. */
export type MixMode = { kind: 'mix'; from?: number; to?: number; decades?: number[]; chart?: 'top10' | 'number1'; genres?: string[] };

const raw = charts as unknown as Record<string, [string, string, number, number, number, string, number, string][]>;

// Styles de chaque chanson (indices dans GENRES), alignés sur charts.json — générés par scripts/tag-genres.mjs.
const tags = songGenres as unknown as Record<string, number[][]>;

export const ALL: ChartEntry[] = Object.entries(raw).flatMap(([y, list]) =>
  list.map(([title, artist, rank, peak, weeks, peakDate, peakWeeks, debut], i) => ({
    title,
    artist,
    year: Number(y),
    rank,
    peak,
    weeks,
    peakDate,
    peakWeeks,
    debut,
    styles: tags[y]?.[i],
  })),
);
export const YEARS = Object.keys(raw).map(Number).sort((a, b) => a - b);
export const FIRST_YEAR = YEARS[0];
export const LAST_YEAR = YEARS[YEARS.length - 1];

/** Identité d'une chanson, indépendante de la source (Billboard ou Spotify). */
export function songKey(title: string, artist: string) {
  const norm = (s: string) =>
    s
      .toLowerCase()
      .normalize('NFD')
      .replace(/[̀-ͯ]/g, '')
      .replace(/\(.*?\)|\[.*?\]| - .*$/g, '')
      .replace(/[^a-z0-9]/g, '');
  const mainArtist = artist.split(/,| & | featuring | feat\.? | with | x | and /i)[0];
  return `${norm(title)}|${norm(mainArtist)}`;
}

export const entryKey = (e: ChartEntry) => songKey(e.title, e.artist);

/** L'entrée est dans l'année `from` (ou l'intervalle `from`–`to`) ; sans `from`, toutes les années. */
export const inYears = (e: ChartEntry, from?: number, to?: number) => from === undefined || (e.year >= from && e.year <= (to ?? from));

/** « 1998 – 2003 » ou « 2003 ». */
export const yearsLabel = (from: number, to?: number) => (to !== undefined && to !== from ? `${from} – ${to}` : String(from));

// Noms d'artistes normalisés (sans accents ni ponctuation).
export const normArtist = (s: string) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]/g, '');
const genreArtists = new Map(GENRES.map((g) => [g.id, new Set(g.artists.map(normArtist))]));

/** L'artiste Billboard (ex. « Beyoncé Featuring Sean Paul ») fait partie d'un des styles. */
export function inGenres(artist: string, genres: string[]) {
  const names = [artist, ...artist.split(/,| & | featuring | feat\.? | with | x | and /i)].map(normArtist).filter(Boolean);
  return genres.some((id) => {
    const set = genreArtists.get(id);
    return set ? names.some((n) => set.has(n)) : false;
  });
}

const GENRE_INDEX = new Map(GENRES.map((g, i) => [g.id, i]));

/** La chanson appartient à un des styles : étiquette Spotify de la chanson, ou artiste de référence du style. */
export function hasStyle(e: ChartEntry, genres: string[]) {
  return genres.some((id) => e.styles?.includes(GENRE_INDEX.get(id)!)) || inGenres(e.artist, genres);
}

/** Années couvertes par un mix (pour la recherche Spotify), ou undefined si toutes. */
export function mixYears(m: MixMode, rng = Math.random): [number, number] | undefined {
  if (m.from !== undefined) return [m.from, m.to ?? m.from];
  if (m.decades?.length) {
    const d = m.decades[Math.floor(rng() * m.decades.length)];
    return [d, d + 9];
  }
  return undefined;
}

const inMix = (e: ChartEntry, m: MixMode) =>
  (m.from !== undefined ? inYears(e, m.from, m.to) : !m.decades?.length || m.decades.some((d) => e.year >= d && e.year < d + 10)) &&
  (m.chart === 'number1' ? e.peak === 1 : m.chart === 'top10' ? e.peak <= 10 : true) &&
  (!m.genres?.length || hasStyle(e, m.genres));

/** Pool Billboard d'un mode. */
export function chartPool(mode: Mode): ChartEntry[] {
  switch (mode.kind) {
    case 'decade':
      return ALL.filter((e) => e.year >= mode.decade && e.year < mode.decade + 10);
    case 'year':
    case 'top100':
      return ALL.filter((e) => inYears(e, mode.year, mode.to));
    case 'top10':
      return ALL.filter((e) => e.peak <= 10 && inYears(e, mode.year, mode.to));
    case 'number1':
      return ALL.filter(
        (e) => e.peak === 1 && (mode.decade === undefined || (e.year >= mode.decade && e.year < mode.decade + 10)) && inYears(e, mode.year, mode.to),
      );
    case 'mix':
      return ALL.filter((e) => inMix(e, mode));
    case 'surprise':
      return ALL;
    case 'genre':
      return ALL.filter((e) => hasStyle(e, [mode.genreId]));
  }
}

/** Tirage pondéré (les gros succès sortent un peu plus souvent), sans jamais répéter. */
export function pickFromPool(pool: ChartEntry[], seen: Set<string>, rng = Math.random): ChartEntry | null {
  const fresh = pool.filter((e) => !seen.has(entryKey(e)));
  if (!fresh.length) return null;
  const weights = fresh.map((e) => 1 + (101 - e.rank) / 100);
  let r = rng() * weights.reduce((a, b) => a + b, 0);
  for (let i = 0; i < fresh.length; i++) {
    r -= weights[i];
    if (r <= 0) return fresh[i];
  }
  return fresh[fresh.length - 1];
}

const pick = <T,>(arr: readonly T[], rng: () => number) => arr[Math.floor(rng() * arr.length)];

/** « Surprends-moi » : choisit un mode concret au hasard. */
export function surpriseMode(allowGenres: boolean, rng = Math.random): Exclude<Mode, { kind: 'surprise' }> {
  const r = rng();
  if (allowGenres && r < 0.35) return { kind: 'genre', genreId: pick(GENRES, rng).id };
  if (r < 0.55) return { kind: 'number1' };
  if (r < 0.75) return { kind: 'top10' };
  return { kind: 'year', year: pick(YEARS, rng) };
}

export function modeLabel(mode: Mode): string {
  switch (mode.kind) {
    case 'surprise':
      return 'Surprends-moi';
    case 'decade':
      return `Années ${String(mode.decade).slice(2)}`;
    case 'year':
      return mode.to !== undefined && mode.to !== mode.year ? yearsLabel(mode.year, mode.to) : `Année ${mode.year}`;
    case 'genre':
      return GENRES.find((g) => g.id === mode.genreId)?.label ?? 'Style';
    case 'top10':
      return mode.year ? `Top 10 · ${yearsLabel(mode.year, mode.to)}` : 'Top 10 Billboard';
    case 'top100':
      return mode.year ? `Top 100 · ${yearsLabel(mode.year, mode.to)}` : 'Top 100 Billboard';
    case 'number1':
      if (mode.year) return `N°1 · ${yearsLabel(mode.year, mode.to)}`;
      return mode.decade ? `N°1 des ${String(mode.decade).slice(2)}s` : 'Les N°1 Billboard';
    case 'mix':
      return mixLabel(mode);
  }
}

/** « Mix · Rock + R&B · 90s + 2000s · Top 10 » */
export function mixLabel(m: MixMode): string {
  const parts = ['Mix'];
  const g = (m.genres ?? []).map((id) => GENRES.find((x) => x.id === id)?.label ?? id);
  if (g.length) parts.push(g.length > 2 ? `${g[0]} + ${g.length - 1} styles` : g.join(' + '));
  if (m.from !== undefined) parts.push(yearsLabel(m.from, m.to));
  else if (m.decades?.length) {
    const d = [...m.decades].sort((a, b) => a - b).map((x) => (x >= 2000 ? `${x}s` : `${String(x).slice(2)}s`));
    parts.push(d.length > 3 ? `${d[0]} → ${d[d.length - 1]}` : d.join(' + '));
  }
  if (m.chart) parts.push(m.chart === 'number1' ? 'N°1' : 'Top 10');
  return parts.length > 1 ? parts.join(' · ') : 'Mix · Tout le Hot 100';
}
