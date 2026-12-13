import { describe, expect, it } from 'vitest';
import { ALL, chartPool, entryKey, pickFromPool, songKey, surpriseMode } from './suggest';

describe('moteur de suggestions', () => {
  it('contient des données Billboard de 1958 à aujourd’hui', () => {
    expect(ALL.length).toBeGreaterThan(6000);
    expect(ALL.some((e) => e.year === 1960)).toBe(true);
  });

  it('ne répète jamais une chanson sur 500 tirages', () => {
    const seen = new Set<string>();
    for (let i = 0; i < 500; i++) {
      const e = pickFromPool(ALL, seen)!;
      expect(seen.has(entryKey(e))).toBe(false);
      seen.add(entryKey(e));
    }
    expect(seen.size).toBe(500);
  });

  it('respecte les filtres', () => {
    expect(chartPool({ kind: 'decade', decade: 1980 })!.every((e) => e.year >= 1980 && e.year < 1990)).toBe(true);
    expect(chartPool({ kind: 'top10' })!.every((e) => e.peak <= 10)).toBe(true);
    expect(chartPool({ kind: 'number1', decade: 1970 })!.every((e) => e.peak === 1 && e.year < 1980)).toBe(true);
    expect(chartPool({ kind: 'top100', year: 1999 })).toHaveLength(100);
  });

  it('retourne null quand le pool est épuisé', () => {
    const pool = chartPool({ kind: 'top100', year: 1999 })!;
    expect(pickFromPool(pool, new Set(pool.map(entryKey)))).toBeNull();
  });

  it('normalise les clés entre sources', () => {
    expect(songKey('Hello (Live)', 'Adele')).toBe(songKey('Hello', 'Adele Featuring Someone'));
    expect(songKey('Café', 'Beyoncé')).toBe(songKey('Cafe', 'Beyonce'));
  });

  it('surprise sans genre si non connecté', () => {
    for (let i = 0; i < 100; i++) expect(surpriseMode(false).kind).not.toBe('genre');
  });
});
