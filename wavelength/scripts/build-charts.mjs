// Génère src/data/charts.json à partir du dataset public mhollingshead/billboard-hot-100.
// Usage : node scripts/build-charts.mjs [chemin/vers/all.json]
import { readFile, writeFile } from 'node:fs/promises';

const SRC = 'https://raw.githubusercontent.com/mhollingshead/billboard-hot-100/main/all.json';
const input = process.argv[2];
const weeks = input
  ? JSON.parse(await readFile(input, 'utf8'))
  : await (await fetch(SRC)).json();

// points[clé][année] = somme de (101 - position) ; peak[clé] = meilleure position
const songs = new Map();
for (const week of weeks) {
  const year = Number(week.date.slice(0, 4));
  for (const e of week.data) {
    const key = `${e.song}\u0000${e.artist}`;
    let s = songs.get(key);
    if (!s) songs.set(key, (s = { song: e.song, artist: e.artist, peak: 101, peakDate: '', peakWeeks: 0, weeks: 0, pts: {} }));
    if (e.this_week < s.peak) {
      s.peak = e.this_week;
      s.peakDate = week.date; // 1re semaine au sommet (les semaines sont en ordre chronologique)
      s.peakWeeks = 1;
    } else if (e.this_week === s.peak) s.peakWeeks++;
    s.weeks = Math.max(s.weeks, e.weeks_on_chart ?? 0);
    s.pts[year] = (s.pts[year] ?? 0) + (101 - e.this_week);
  }
}

// Chaque chanson est rattachée à l'année où elle a cumulé le plus de points.
const byYear = {};
for (const s of songs.values()) {
  const [year, pts] = Object.entries(s.pts).sort((a, b) => b[1] - a[1])[0];
  (byYear[year] ??= []).push({ ...s, score: pts });
}

const out = {};
for (const [year, list] of Object.entries(byYear)) {
  list.sort((a, b) => b.score - a.score);
  // [titre, artiste, rang annuel, meilleure position, semaines au palmarès, date du sommet, semaines au sommet]
  out[year] = list.slice(0, 100).map((s, i) => [s.song, s.artist, i + 1, s.peak, s.weeks, s.peakDate, s.peakWeeks]);
}
await writeFile(new URL('../src/data/charts.json', import.meta.url), JSON.stringify(out));
console.log(`Années : ${Object.keys(out).length}, chansons : ${Object.values(out).flat().length}`);
