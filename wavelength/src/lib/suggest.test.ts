import { describe, expect, it } from 'vitest';
import { ALL, chartPool, entryKey, hasStyle, inGenres, mixYears, modeLabel, pickFromPool, songKey, surpriseMode } from './suggest';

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

  it('intervalles d’années et Top 100 toutes années', () => {
    expect(chartPool({ kind: 'top100' })).toHaveLength(ALL.length);
    const range = chartPool({ kind: 'year', year: 1998, to: 2003 })!;
    expect(range).toHaveLength(600);
    expect(range.every((e) => e.year >= 1998 && e.year <= 2003)).toBe(true);
    expect(chartPool({ kind: 'top10', year: 1998, to: 2003 })!.every((e) => e.peak <= 10 && e.year >= 1998 && e.year <= 2003)).toBe(true);
    expect(modeLabel({ kind: 'top100' })).toBe('Top 100 Billboard');
    expect(modeLabel({ kind: 'year', year: 1998, to: 2003 })).toBe('1998 – 2003');
    expect(modeLabel({ kind: 'year', year: 2003 })).toBe('Année 2003');
    expect(modeLabel({ kind: 'top10', year: 1998, to: 2003 })).toBe('Top 10 · 1998 – 2003');
    const n1 = chartPool({ kind: 'number1', year: 2003 })!;
    expect(n1.length).toBeGreaterThan(0);
    expect(n1.every((e) => e.peak === 1 && e.year === 2003)).toBe(true);
    expect(modeLabel({ kind: 'number1', year: 2003 })).toBe('N°1 · 2003');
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

  it('mix : combine décennies, Top 10 et styles', () => {
    const pool = chartPool({ kind: 'mix', decades: [1990, 2000], chart: 'top10' })!;
    expect(pool.length).toBeGreaterThan(300);
    expect(pool.every((e) => e.peak <= 10 && e.year >= 1990 && e.year < 2010)).toBe(true);
    const rnb = chartPool({ kind: 'mix', from: 1998, to: 2005, genres: ['rnb'] })!;
    expect(rnb.length).toBeGreaterThan(10);
    expect(rnb.every((e) => e.year >= 1998 && e.year <= 2005 && hasStyle(e, ['rnb']))).toBe(true);
    expect(chartPool({ kind: 'mix' })!.length).toBe(ALL.length);
  });

  it('mix : reconnaît les artistes du style, même en featuring', () => {
    expect(inGenres('Beyonce Featuring Sean Paul', ['rnb'])).toBe(true);
    expect(inGenres('Earth, Wind & Fire', ['funk'])).toBe(true);
    expect(inGenres('Nickelback', ['jazz'])).toBe(false);
  });

  it('mix : libellé et années pour Spotify', () => {
    expect(modeLabel({ kind: 'mix', genres: ['rock', 'rnb'], decades: [1990, 2000], chart: 'top10' })).toBe('Mix · Rock + R&B · 90s + 2000s · Top 10');
    expect(modeLabel({ kind: 'mix', from: 1998, to: 2003 })).toBe('Mix · 1998 – 2003');
    expect(modeLabel({ kind: 'mix' })).toBe('Mix · Tout le Hot 100');
    expect(mixYears({ kind: 'mix', from: 1998, to: 2003 })).toEqual([1998, 2003]);
    expect(mixYears({ kind: 'mix', decades: [1980] })).toEqual([1980, 1989]);
    expect(mixYears({ kind: 'mix' })).toBeUndefined();
  });

  it('style : tout le palmarès du style, artistes d’un seul hit compris', () => {
    const rock = chartPool({ kind: 'genre', genreId: 'rock' });
    expect(rock.length).toBeGreaterThan(1000);
    expect(new Set(rock.map((e) => e.artist)).size).toBeGreaterThan(300);
    expect(rock.some((e) => e.title === 'Come On Eileen')).toBe(true);
    expect(chartPool({ kind: 'genre', genreId: 'edm' }).some((e) => e.artist === 'Eiffel 65')).toBe(true);
    expect(ALL.filter((e) => e.styles?.length).length / ALL.length).toBeGreaterThan(0.85);
  });
});
