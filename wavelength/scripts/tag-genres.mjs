// Étiquette chaque chanson de charts.json avec nos styles, à partir des genres Spotify
// du jeu de données TidyTuesday (2021-09-14, audio_features.csv).
// Usage : node scripts/tag-genres.mjs chemin/vers/audio_features.csv
import { readFileSync, writeFileSync } from 'node:fs';

const csvPath = process.argv[2];
const charts = JSON.parse(readFileSync(new URL('../src/data/charts.json', import.meta.url)));
const genresSrc = readFileSync(new URL('../src/data/genres.ts', import.meta.url), 'utf8');
const IDS = [...genresSrc.matchAll(/\{ id: '([^']+)'/g)].map((m) => m[1]);

// Analyse CSV minimale (champs entre guillemets, "" échappés).
function parseCsv(text) {
  const rows = [];
  let row = [], field = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) {
      if (c === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i++;
        } else q = false;
      } else field += c;
    } else if (c === '"') q = true;
    else if (c === ',') {
      row.push(field);
      field = '';
    } else if (c === '\n') {
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
    } else if (c !== '\r') field += c;
  }
  if (field || row.length) {
    row.push(field);
    rows.push(row);
  }
  return rows;
}

const norm = (s) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\(.*?\)|\[.*?\]| - .*$/g, '').replace(/[^a-z0-9]/g, '');
const mainArtist = (a) => a.split(/,| & | featuring | feat\.? | with | x | and /i)[0];
const songKey = (t, a) => `${norm(t)}|${norm(mainArtist(a))}`;

// Micro-genres Spotify → nos styles.
const RULES = [
  ['classic-rock', /album rock|classic rock|hard rock|heartland rock|soft rock|art rock|blues rock|southern rock|yacht rock|psychedelic rock|glam rock|arena rock|british invasion|merseybeat|rock-and-roll|rockabilly/],
  ['rock', /\brock\b/],
  ['pop', /\bpop\b/],
  ['hip-hop', /hip hop|hip-hop/],
  ['rap', /\brap\b|\btrap\b|drill|crunk|g funk|gangster/],
  ['rnb', /r&b|\brnb\b|new jack swing|quiet storm|urban contemporary/],
  ['soul', /soul|motown/],
  ['funk', /funk/],
  ['disco', /disco/],
  ['jazz', /jazz|big band|bebop|\bswing\b/],
  ['blues', /blues/],
  ['country', /country|bluegrass|nashville|honky/],
  ['folk', /folk|singer-songwriter/],
  ['indie', /indie/],
  ['alternative', /alternative|modern rock|post-grunge|permanent wave|new wave/],
  ['grunge', /grunge/],
  ['punk', /punk|\bemo\b/],
  ['metal', /metal/],
  ['electro', /electro|synthpop|synth-pop|new romantic/],
  ['house', /house/],
  ['techno', /techno|trance/],
  ['edm', /\bedm\b|big room|dubstep|brostep|electro house|tropical house|progressive house|eurodance|future bass|dance-pop edm/],
  ['reggae', /reggae|dancehall|\bska\b|rocksteady/],
  ['latin', /latin|salsa|bachata|merengue|cumbia|mariachi|ranchera|bossa|tejano|mexican/],
  ['reggaeton', /reggaeton|urbano latino|trap latino|latin hip hop/],
  ['kpop', /k-pop|korean/],
  ['french', /french|chanson|francoton|variete francaise/],
  ['quebec', /quebec|queb/],
  ['synthwave', /synthwave|retrowave|outrun/],
  ['lofi', /lo-fi|lofi|chillhop/],
  ['gospel', /gospel|christian|worship|\bccm\b/],
  ['classical', /classical|orchestra|opera|baroque|string quartet/],
];
for (const [id] of RULES) if (!IDS.includes(id)) throw new Error(`style inconnu : ${id}`);

const toStyles = (genres) => {
  const out = new Set();
  for (const g of genres) for (const [id, re] of RULES) if (re.test(g)) out.add(IDS.indexOf(id));
  return [...out].sort((a, b) => a - b);
};

const rows = parseCsv(readFileSync(csvPath, 'utf8'));
const head = rows.shift();
const iP = head.indexOf('performer'), iS = head.indexOf('song'), iG = head.indexOf('spotify_genre');
const bySong = new Map(), byArtist = new Map();
for (const r of rows) {
  if (r.length < head.length) continue;
  const genres = [...r[iG].matchAll(/'([^']+)'|"([^"]+)"/g)].map((m) => m[1] ?? m[2]);
  if (!genres.length) continue;
  bySong.set(songKey(r[iS], r[iP]), genres);
  for (const a of [norm(r[iP]), norm(mainArtist(r[iP]))]) {
    const set = byArtist.get(a) ?? new Set();
    genres.forEach((g) => set.add(g));
    byArtist.set(a, set);
  }
}

let total = 0, viaSong = 0, viaArtist = 0;
const counts = Object.fromEntries(IDS.map((id) => [id, 0]));
const out = {};
for (const [year, list] of Object.entries(charts)) {
  out[year] = list.map(([title, artist]) => {
    total++;
    let g = bySong.get(songKey(title, artist));
    if (g) viaSong++;
    else {
      const s = byArtist.get(norm(artist)) ?? byArtist.get(norm(mainArtist(artist)));
      if (s) {
        g = [...s];
        viaArtist++;
      }
    }
    const styles = g ? toStyles(g) : [];
    styles.forEach((i) => counts[IDS[i]]++);
    return styles;
  });
}
writeFileSync(new URL('../src/data/songGenres.json', import.meta.url), JSON.stringify(out));
console.log({ total, viaSong, viaArtist, untagged: total - viaSong - viaArtist });
console.log(counts);
