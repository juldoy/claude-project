import charts from '../data/charts.json';
import { GENRES } from '../data/genres';

export type ChartEntry = { title: string; artist: string; year: number; rank: number; peak: number; weeks: number; peakDate: string; peakWeeks: number; debut: string };

export type Mode =
  | { kind: 'surprise' }
  | { kind: 'decade'; decade: number }
  | { kind: 'year'; year: number; to?: number }
  | { kind: 'genre'; genreId: string }
  | { kind: 'top10'; year?: number; to?: number }
  | { kind: 'top100'; year?: number; to?: number }
  | { kind: 'number1'; decade?: number; year?: number; to?: number };

const raw = charts as unknown as Record<string, [string, string, number, number, number, string, number, string][]>;

export const ALL: ChartEntry[] = Object.entries(raw).flatMap(([y, list]) =>
  list.map(([title, artist, rank, peak, weeks, peakDate, peakWeeks, debut]) => ({ title, artist, year: Number(y), rank, peak, weeks, peakDate, peakWeeks, debut })),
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

/** Pool Billboard d'un mode ; null si le mode ne vient pas des classements (genre). */
export function chartPool(mode: Mode): ChartEntry[] | null {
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
    case 'surprise':
      return ALL;
    case 'genre':
      return null;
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
  }
}
