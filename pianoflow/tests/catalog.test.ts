import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { CATALOG, mergeCatalog, filterSongs, sortSongs, EMPTY_FILTERS, matchKey, decadeOf } from '../src/data/catalog';
import { rowsToSongs } from '../src/data/hot100';

const data = JSON.parse(readFileSync(new URL('../public/hot100.json', import.meta.url), 'utf8'));
const hot = rowsToSongs(data.rows);
const all = mergeCatalog(CATALOG, hot);

describe('Hot 100 dataset', () => {
  it('is large and sane', () => {
    expect(hot.length).toBeGreaterThan(25000);
    expect(hot.every(s => s.year >= 1958 && s.year <= 2026 && s.peak! >= 1 && s.peak! <= 100)).toBe(true);
    expect(new Set(hot.map(s => s.id)).size).toBe(hot.length);
  });
  it('merges curated songs without duplicates and enriches them', () => {
    const letItBe = all.filter(s => matchKey(s.title, s.artist) === matchKey('Let It Be', 'The Beatles'));
    expect(letItBe).toHaveLength(1);
    expect(letItBe[0].curated).toBe(true);
    expect(letItBe[0].peak).toBe(1);
    expect(all.length).toBeLessThan(hot.length + CATALOG.length);
  });
  it('filters by rank and decade, sorts by hits', () => {
    const r = filterSongs(all, { ...EMPTY_FILTERS, rank: 1, decades: [1980] });
    expect(r.length).toBeGreaterThan(100);
    expect(r.every(s => s.peak === 1 && decadeOf(s.year) === 1980)).toBe(true);
    const sorted = sortSongs(filterSongs(all, { ...EMPTY_FILTERS, source: 'hot100' }), 'hits');
    expect(sorted[0].peak).toBeLessThanOrEqual(5);
    expect(filterSongs(all, { ...EMPTY_FILTERS, source: 'piano' }).length).toBe(CATALOG.length);
  });
});
