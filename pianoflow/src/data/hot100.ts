import { CATALOG, mergeCatalog, slug, type Song } from './catalog';

type Row = [string, string, number, number, number];
let merged: Song[] | null = null;
let pending: Promise<Song[]> | null = null;

export function rowsToSongs(rows: Row[]): Song[] {
  const seen = new Set<string>();
  return rows.map(([title, artist, year, peak, weeks]) => {
    let id = slug(artist + ' ' + title);
    if (seen.has(id)) id += '-' + year;
    while (seen.has(id)) id += 'x';
    seen.add(id);
    return { id, title, artist, year, peak, weeks, top100: true, lang: 'en' as const };
  });
}

/** Every song that charted in the Billboard Hot 100, merged with the curated piano catalog. */
export function loadCatalog(): Promise<Song[]> {
  if (merged) return Promise.resolve(merged);
  pending ??= fetch(import.meta.env.BASE_URL + 'hot100.json')
    .then(r => r.json())
    .then((d: { rows: Row[] }) => (merged = mergeCatalog(CATALOG, rowsToSongs(d.rows))))
    .catch(() => { pending = null; return CATALOG; });
  return pending;
}
export const catalogNow = () => merged || CATALOG;
