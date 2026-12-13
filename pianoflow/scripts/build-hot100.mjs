// Builds public/hot100.json from the public Billboard Hot 100 dataset (mhollingshead/billboard-hot-100).
// Output rows: [title, artist, firstYear, peak, weeks]. Run: node scripts/build-hot100.mjs
import { writeFileSync } from 'node:fs';

const SRC = 'https://raw.githubusercontent.com/mhollingshead/billboard-hot-100/main/all.json';
const norm = s => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/&/g, 'and').replace(/[^a-z0-9]+/g, '');

const res = await fetch(SRC);
if (!res.ok) throw new Error('Download failed: ' + res.status);
const charts = await res.json();
const songs = new Map();
for (const week of charts) {
  const year = +week.date.slice(0, 4);
  for (const e of week.data) {
    const k = norm(e.song) + '|' + norm(e.artist);
    const s = songs.get(k);
    if (!s) songs.set(k, [e.song, e.artist, year, e.this_week, 1]);
    else { s[2] = Math.min(s[2], year); s[3] = Math.min(s[3], e.this_week); s[4]++; }
  }
}
const rows = [...songs.values()].sort((a, b) => a[2] - b[2] || a[3] - b[3]);
writeFileSync(new URL('../public/hot100.json', import.meta.url), JSON.stringify({ updated: charts[charts.length - 1].date, rows }));
console.log(`${rows.length} songs, last chart ${charts[charts.length - 1].date}`);
