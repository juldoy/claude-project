import { FRANCO } from './francophone';
// Built-in catalog of piano-friendly songs. Metadata only: no lyrics or chords.
// top100 = the song reached the Billboard Hot 100.
export type Genre = 'Pop' | 'Rock' | 'Ballade' | 'Soul / R&B' | 'Jazz' | 'Folk' | 'Country' | 'Film & musicals' | 'Classique' | 'Chanson française' | 'Québec';
export interface Song {
  id: string; title: string; artist: string; year: number; genre?: Genre; level?: 1 | 2 | 3 | 4 | 5; top100: boolean; lang: 'en' | 'fr' | 'inst';
  custom?: boolean; curated?: boolean; peak?: number; weeks?: number
}

type Row = [string, string, number, Genre, number, 0 | 1, ('en' | 'fr' | 'inst')?];
const R: Row[] = [
  // Pop
  ['Imagine', 'John Lennon', 1971, 'Pop', 1, 1],
  ['Yesterday', 'The Beatles', 1965, 'Pop', 2, 1],
  ['Dancing Queen', 'ABBA', 1976, 'Pop', 3, 1],
  ['Mamma Mia', 'ABBA', 1975, 'Pop', 3, 1],
  ['Billie Jean', 'Michael Jackson', 1982, 'Pop', 2, 1],
  ['Man in the Mirror', 'Michael Jackson', 1987, 'Pop', 2, 1],
  ['Careless Whisper', 'George Michael', 1984, 'Pop', 3, 1],
  ['Take On Me', 'a-ha', 1985, 'Pop', 3, 1],
  ['Time After Time', 'Cyndi Lauper', 1984, 'Pop', 2, 1],
  ['Running Up That Hill', 'Kate Bush', 1985, 'Pop', 2, 1],
  ['Your Song', 'Elton John', 1970, 'Pop', 3, 1],
  ['Perfect', 'Ed Sheeran', 2017, 'Pop', 2, 1],
  ['Thinking Out Loud', 'Ed Sheeran', 2014, 'Pop', 2, 1],
  ['Photograph', 'Ed Sheeran', 2014, 'Pop', 2, 1],
  ['Shape of You', 'Ed Sheeran', 2017, 'Pop', 2, 1],
  ['Apologize', 'OneRepublic', 2007, 'Pop', 2, 1],
  ['Counting Stars', 'OneRepublic', 2013, 'Pop', 2, 1],
  ['Lovely', 'Billie Eilish, Khalid', 2018, 'Pop', 2, 1],
  ["When the Party's Over", 'Billie Eilish', 2018, 'Pop', 2, 1],
  ['Ocean Eyes', 'Billie Eilish', 2016, 'Pop', 2, 1],
  ['Birds of a Feather', 'Billie Eilish', 2024, 'Pop', 2, 1],
  ['Drivers License', 'Olivia Rodrigo', 2021, 'Pop', 2, 1],
  ['Traitor', 'Olivia Rodrigo', 2021, 'Pop', 2, 1],
  ['Vampire', 'Olivia Rodrigo', 2023, 'Pop', 3, 1],
  ['Someone You Loved', 'Lewis Capaldi', 2019, 'Pop', 1, 1],
  ['Before You Go', 'Lewis Capaldi', 2019, 'Pop', 2, 1],
  ['Love Yourself', 'Justin Bieber', 2015, 'Pop', 2, 1],
  ['Grenade', 'Bruno Mars', 2010, 'Pop', 3, 1],
  ['Just the Way You Are', 'Bruno Mars', 2010, 'Pop', 2, 1],
  ['Die With a Smile', 'Lady Gaga, Bruno Mars', 2024, 'Pop', 3, 1],
  ['Abracadabra', 'Lady Gaga', 2025, 'Pop', 3, 1],
  ['Flowers', 'Miley Cyrus', 2023, 'Pop', 2, 1],
  ['Wrecking Ball', 'Miley Cyrus', 2013, 'Pop', 2, 1],
  ['Golden Hour', 'JVKE', 2022, 'Pop', 4, 1],
  ['Espresso', 'Sabrina Carpenter', 2024, 'Pop', 3, 1],
  ['As It Was', 'Harry Styles', 2022, 'Pop', 2, 1],
  ['Blinding Lights', 'The Weeknd', 2019, 'Pop', 2, 1],
  ['Die for You', 'The Weeknd', 2016, 'Pop', 2, 1],
  ['Levitating', 'Dua Lipa', 2020, 'Pop', 3, 1],
  ['Stay', 'The Kid LAROI, Justin Bieber', 2021, 'Pop', 2, 1],
  ['Anti-Hero', 'Taylor Swift', 2022, 'Pop', 2, 1],
  ['All Too Well', 'Taylor Swift', 2012, 'Pop', 2, 1],
  ['Cruel Summer', 'Taylor Swift', 2019, 'Pop', 3, 1],
  ['Lose You to Love Me', 'Selena Gomez', 2019, 'Pop', 2, 1],
  ['Bleeding Love', 'Leona Lewis', 2007, 'Pop', 2, 1],
  ['Umbrella', 'Rihanna', 2007, 'Pop', 2, 1],
  ['Diamonds', 'Rihanna', 2012, 'Pop', 2, 1],
  ['Stay', 'Rihanna, Mikky Ekko', 2012, 'Pop', 2, 1],
  ['Royals', 'Lorde', 2013, 'Pop', 1, 1],
  ['Liability', 'Lorde', 2017, 'Pop', 2, 0],
  ['Arcade', 'Duncan Laurence', 2019, 'Pop', 2, 1],
  ['Heat Waves', 'Glass Animals', 2020, 'Pop', 2, 1],
  ['Heather', 'Conan Gray', 2020, 'Pop', 2, 1],
  ['Beautiful Things', 'Benson Boone', 2024, 'Pop', 3, 1],
  ['Good Luck, Babe!', 'Chappell Roan', 2024, 'Pop', 2, 1],
  ['Pink Pony Club', 'Chappell Roan', 2020, 'Pop', 2, 1],
  ['Ordinary', 'Alex Warren', 2025, 'Pop', 2, 1],
  // Ballades
  ['Someone Like You', 'Adele', 2011, 'Ballade', 2, 1],
  ['Hello', 'Adele', 2015, 'Ballade', 2, 1],
  ['Easy on Me', 'Adele', 2021, 'Ballade', 2, 1],
  ['Rolling in the Deep', 'Adele', 2010, 'Ballade', 2, 1],
  ['A Thousand Years', 'Christina Perri', 2011, 'Ballade', 2, 1],
  ['Say Something', 'A Great Big World, Christina Aguilera', 2013, 'Ballade', 1, 1],
  ['When I Was Your Man', 'Bruno Mars', 2012, 'Ballade', 3, 1],
  ['Too Good at Goodbyes', 'Sam Smith', 2017, 'Ballade', 2, 1],
  ['Jealous', 'Labrinth', 2014, 'Ballade', 2, 0],
  ['Mad World', 'Gary Jules', 2001, 'Ballade', 1, 0],
  ['The Power of Love', 'Céline Dion', 1993, 'Ballade', 3, 1],
  ['Total Eclipse of the Heart', 'Bonnie Tyler', 1983, 'Ballade', 3, 1],
  ['Unchained Melody', 'The Righteous Brothers', 1965, 'Ballade', 2, 1],
  ['Lose Control', 'Teddy Swims', 2024, 'Ballade', 2, 1],
  // Rock
  ['Let It Be', 'The Beatles', 1970, 'Rock', 2, 1],
  ['Hey Jude', 'The Beatles', 1968, 'Rock', 2, 1],
  ['Piano Man', 'Billy Joel', 1973, 'Rock', 3, 1],
  ['Tiny Dancer', 'Elton John', 1971, 'Rock', 3, 1],
  ['Rocket Man', 'Elton John', 1972, 'Rock', 3, 1],
  ['Bennie and the Jets', 'Elton John', 1973, 'Rock', 3, 1],
  ['Bohemian Rhapsody', 'Queen', 1975, 'Rock', 5, 1],
  ["Don't Stop Me Now", 'Queen', 1978, 'Rock', 4, 1],
  ['Clocks', 'Coldplay', 2002, 'Rock', 3, 1],
  ['The Scientist', 'Coldplay', 2002, 'Rock', 2, 0],
  ['Viva la Vida', 'Coldplay', 2008, 'Rock', 2, 1],
  ['Fix You', 'Coldplay', 2005, 'Rock', 2, 0],
  ['Yellow', 'Coldplay', 2000, 'Rock', 2, 1],
  ['Chasing Cars', 'Snow Patrol', 2006, 'Rock', 1, 1],
  ["Don't Stop Believin'", 'Journey', 1981, 'Rock', 3, 1],
  ['Faithfully', 'Journey', 1983, 'Rock', 3, 1],
  ['Africa', 'Toto', 1982, 'Rock', 3, 1],
  ['Mr. Brightside', 'The Killers', 2004, 'Rock', 2, 1],
  ['Wonderwall', 'Oasis', 1995, 'Rock', 1, 1],
  ["Don't Look Back in Anger", 'Oasis', 1996, 'Rock', 2, 0],
  ['Everybody Hurts', 'R.E.M.', 1992, 'Rock', 1, 1],
  ['November Rain', "Guns N' Roses", 1991, 'Rock', 4, 1],
  ['Hotel California', 'Eagles', 1976, 'Rock', 3, 1],
  ['Dream On', 'Aerosmith', 1973, 'Rock', 3, 1],
  ['Every Breath You Take', 'The Police', 1983, 'Rock', 2, 1],
  ['Creep', 'Radiohead', 1992, 'Rock', 1, 1],
  ['Karma Police', 'Radiohead', 1997, 'Rock', 2, 0],
  ['In the End', 'Linkin Park', 2000, 'Rock', 2, 1],
  ['Numb', 'Linkin Park', 2003, 'Rock', 2, 1],
  ['Sweater Weather', 'The Neighbourhood', 2012, 'Rock', 2, 1],
  ['Take Me to Church', 'Hozier', 2013, 'Rock', 2, 1],
  ['Too Sweet', 'Hozier', 2024, 'Rock', 2, 1],
  // Soul / R&B
  ['All of Me', 'John Legend', 2013, 'Soul / R&B', 3, 1],
  ['Halo', 'Beyoncé', 2008, 'Soul / R&B', 2, 1],
  ['Stay With Me', 'Sam Smith', 2014, 'Soul / R&B', 2, 1],
  ['I Will Always Love You', 'Whitney Houston', 1992, 'Soul / R&B', 3, 1],
  ['Stand by Me', 'Ben E. King', 1961, 'Soul / R&B', 1, 1],
  ['Georgia on My Mind', 'Ray Charles', 1960, 'Soul / R&B', 3, 1],
  ['Hit the Road Jack', 'Ray Charles', 1961, 'Soul / R&B', 2, 1],
  ['Lean on Me', 'Bill Withers', 1972, 'Soul / R&B', 1, 1],
  ["Ain't No Sunshine", 'Bill Withers', 1971, 'Soul / R&B', 2, 1],
  ['Just the Two of Us', 'Grover Washington Jr., Bill Withers', 1980, 'Soul / R&B', 3, 1],
  ["Isn't She Lovely", 'Stevie Wonder', 1976, 'Soul / R&B', 3, 0],
  ['Superstition', 'Stevie Wonder', 1972, 'Soul / R&B', 4, 1],
  ['Sir Duke', 'Stevie Wonder', 1977, 'Soul / R&B', 4, 1],
  ["Let's Stay Together", 'Al Green', 1971, 'Soul / R&B', 3, 1],
  ['No One', 'Alicia Keys', 2007, 'Soul / R&B', 3, 1],
  ["If I Ain't Got You", 'Alicia Keys', 2003, 'Soul / R&B', 3, 1],
  ["Fallin'", 'Alicia Keys', 2001, 'Soul / R&B', 3, 1],
  // Jazz
  ['What a Wonderful World', 'Louis Armstrong', 1967, 'Jazz', 2, 1],
  ['Fly Me to the Moon', 'Frank Sinatra', 1964, 'Jazz', 3, 0],
  ['My Way', 'Frank Sinatra', 1969, 'Jazz', 3, 1],
  ['Autumn Leaves', 'Nat King Cole', 1955, 'Jazz', 3, 0],
  ['Take Five', 'The Dave Brubeck Quartet', 1959, 'Jazz', 5, 1],
  ['Feeling Good', 'Nina Simone', 1965, 'Jazz', 3, 0],
  // Folk
  ['Hallelujah', 'Leonard Cohen', 1984, 'Folk', 2, 0],
  ['Let Her Go', 'Passenger', 2012, 'Folk', 1, 1],
  ['Riptide', 'Vance Joy', 2013, 'Folk', 1, 1],
  ['Ho Hey', 'The Lumineers', 2012, 'Folk', 1, 1],
  ['Skinny Love', 'Bon Iver', 2008, 'Folk', 2, 0],
  ['The Night We Met', 'Lord Huron', 2015, 'Folk', 1, 1],
  ['Somewhere Over the Rainbow', "Israel Kamakawiwo'ole", 1993, 'Folk', 1, 0],
  // Country
  ['Jolene', 'Dolly Parton', 1973, 'Country', 1, 1],
  ['Take Me Home, Country Roads', 'John Denver', 1971, 'Country', 1, 1],
  ['Tennessee Whiskey', 'Chris Stapleton', 2015, 'Country', 2, 1],
  ['Need You Now', 'Lady A', 2009, 'Country', 2, 1],
  ['Love Story', 'Taylor Swift', 2008, 'Country', 2, 1],
  ['Die a Happy Man', 'Thomas Rhett', 2015, 'Country', 2, 1],
  // Film & musicals
  ['My Heart Will Go On', 'Céline Dion', 1997, 'Film & musicals', 3, 1],
  ['Skyfall', 'Adele', 2012, 'Film & musicals', 3, 1],
  ['Shallow', 'Lady Gaga, Bradley Cooper', 2018, 'Film & musicals', 2, 1],
  ['Let It Go', 'Idina Menzel', 2013, 'Film & musicals', 3, 1],
  ['This Is Me', 'Keala Settle', 2017, 'Film & musicals', 2, 1],
  ['City of Stars', 'Ryan Gosling, Emma Stone', 2016, 'Film & musicals', 3, 0],
  ['Can You Feel the Love Tonight', 'Elton John', 1994, 'Film & musicals', 3, 1],
  ['Beauty and the Beast', 'Céline Dion, Peabo Bryson', 1991, 'Film & musicals', 3, 1],
  ["Comptine d'un autre été, l'après-midi", 'Yann Tiersen', 2001, 'Film & musicals', 3, 0, 'inst'],
  ['Interstellar Main Theme', 'Hans Zimmer', 2014, 'Film & musicals', 2, 0, 'inst'],
  ['Time', 'Hans Zimmer', 2010, 'Film & musicals', 2, 0, 'inst'],
  ['Merry-Go-Round of Life', 'Joe Hisaishi', 2004, 'Film & musicals', 4, 0, 'inst'],
  // Classique / néo-classique
  ['Gymnopédie No. 1', 'Erik Satie', 1888, 'Classique', 2, 0, 'inst'],
  ['Für Elise', 'Ludwig van Beethoven', 1810, 'Classique', 3, 0, 'inst'],
  ['Moonlight Sonata (1er mouvement)', 'Ludwig van Beethoven', 1801, 'Classique', 3, 0, 'inst'],
  ['Clair de lune', 'Claude Debussy', 1905, 'Classique', 5, 0, 'inst'],
  ['Nocturne Op. 9 No. 2', 'Frédéric Chopin', 1832, 'Classique', 4, 0, 'inst'],
  ['River Flows in You', 'Yiruma', 2001, 'Classique', 3, 0, 'inst'],
  ['Kiss the Rain', 'Yiruma', 2003, 'Classique', 3, 0, 'inst'],
  ['Nuvole Bianche', 'Ludovico Einaudi', 2004, 'Classique', 3, 0, 'inst'],
  ['Una Mattina', 'Ludovico Einaudi', 2004, 'Classique', 2, 0, 'inst'],
  ['Experience', 'Ludovico Einaudi', 2013, 'Classique', 3, 0, 'inst'],
  // Chanson française
  ['La vie en rose', 'Édith Piaf', 1947, 'Chanson française', 2, 0, 'fr'],
  ['Non, je ne regrette rien', 'Édith Piaf', 1960, 'Chanson française', 2, 0, 'fr'],
  ['Ne me quitte pas', 'Jacques Brel', 1959, 'Chanson française', 3, 0, 'fr'],
  ['La Bohème', 'Charles Aznavour', 1965, 'Chanson française', 3, 0, 'fr'],
  ['Les Champs-Élysées', 'Joe Dassin', 1969, 'Chanson française', 1, 0, 'fr'],
  ["L'été indien", 'Joe Dassin', 1975, 'Chanson française', 2, 0, 'fr'],
  ['Le Sud', 'Nino Ferrer', 1975, 'Chanson française', 2, 0, 'fr'],
  ['Mistral gagnant', 'Renaud', 1985, 'Chanson française', 2, 0, 'fr'],
  ['Les Lacs du Connemara', 'Michel Sardou', 1981, 'Chanson française', 2, 0, 'fr'],
  ['Je te promets', 'Johnny Hallyday', 1986, 'Chanson française', 2, 0, 'fr'],
  ['Désenchantée', 'Mylène Farmer', 1991, 'Chanson française', 2, 0, 'fr'],
  ["Pour que tu m'aimes encore", 'Céline Dion', 1995, 'Chanson française', 2, 0, 'fr'],
  ["S'il suffisait d'aimer", 'Céline Dion', 1998, 'Chanson française', 2, 0, 'fr'],
  ['Encore un soir', 'Céline Dion', 2016, 'Chanson française', 2, 0, 'fr'],
  ['Alors on danse', 'Stromae', 2009, 'Chanson française', 1, 0, 'fr'],
  ['Formidable', 'Stromae', 2013, 'Chanson française', 3, 0, 'fr'],
  ['Papaoutai', 'Stromae', 2013, 'Chanson française', 2, 0, 'fr'],
  ['Je veux', 'Zaz', 2010, 'Chanson française', 3, 0, 'fr'],
  ['Dernière danse', 'Indila', 2013, 'Chanson française', 2, 0, 'fr'],
  ['Tout oublier', 'Angèle', 2018, 'Chanson française', 2, 0, 'fr'],
  ['Balance ton quoi', 'Angèle', 2018, 'Chanson française', 2, 0, 'fr'],
  // Québec
  ['Les étoiles filantes', 'Les Cowboys Fringants', 2004, 'Québec', 2, 0, 'fr'],
  ["L'Amérique pleure", 'Les Cowboys Fringants', 2019, 'Québec', 2, 0, 'fr'],
  ['Pour un instant', 'Harmonium', 1975, 'Québec', 2, 0, 'fr'],
  ['Un musicien parmi tant d\'autres', 'Harmonium', 1974, 'Québec', 2, 0, 'fr'],
  ['Le phoque en Alaska', 'Beau Dommage', 1974, 'Québec', 2, 0, 'fr'],
  ['Dégénérations', 'Mes Aïeux', 2006, 'Québec', 2, 0, 'fr'],
  ['1990', 'Jean Leloup', 1990, 'Québec', 2, 0, 'fr'],
  ['Les yeux de la mama', 'Kaïn', 2004, 'Québec', 2, 0, 'fr'],
  ['Hélène', 'Roch Voisine', 1989, 'Québec', 1, 0, 'fr'],
  ['Le blues du businessman', 'Claude Dubois', 1978, 'Québec', 3, 0, 'fr'],
  ["J'ai rencontré l'homme de ma vie", 'Diane Dufresne', 1975, 'Québec', 3, 0, 'fr'],
  ['Ordinaire', 'Robert Charlebois', 1970, 'Québec', 3, 0, 'fr'],
  ['Lindberg', 'Robert Charlebois, Louise Forestier', 1968, 'Québec', 2, 0, 'fr'],
  ['Gens du pays', 'Gilles Vigneault', 1975, 'Québec', 1, 0, 'fr'],
  ['Mon pays', 'Gilles Vigneault', 1964, 'Québec', 2, 0, 'fr']
];

export const slug = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

export const CATALOG: Song[] = [
  ...R.map(([title, artist, year, genre, level, top, lang]) => ({
    id: slug(artist + ' ' + title), title, artist, year, genre, level: level as Song['level'], top100: !!top, lang: lang || 'en', curated: true
  })),
  ...FRANCO.map(([title, artist, year, g, inst]): Song => ({
    id: slug(artist + ' ' + title), title, artist, year, genre: g === 'Q' ? 'Québec' : 'Chanson française', top100: false, lang: inst ? 'inst' : 'fr', curated: true
  }))
];

export const GENRES: Genre[] = ['Pop', 'Rock', 'Ballade', 'Soul / R&B', 'Jazz', 'Folk', 'Country', 'Film & musicals', 'Classique', 'Chanson française', 'Québec'];
export const DECADES = [1950, 1960, 1970, 1980, 1990, 2000, 2010, 2020];
export const decadeOf = (y: number) => (y < 1960 ? 1950 : Math.floor(y / 10) * 10);
export const decadeLabel = (d: number) => (d === 1950 ? 'Avant 1960' : `Années ${String(d).slice(2)}`);

export type Source = 'all' | 'piano' | 'hot100' | 'spotify';
export type Sort = 'hits' | 'recent' | 'az';
export interface Filters {
  q: string; decades: number[]; genres: Genre[]; levels: number[]; rank: 0 | 1 | 10 | 40 | 100;
  lang: '' | 'en' | 'fr' | 'inst'; yearFrom: number; yearTo: number; source: Source; sort: Sort
}
export const EMPTY_FILTERS: Filters = { q: '', decades: [], genres: [], levels: [], rank: 0, lang: '', yearFrom: 0, yearTo: 0, source: 'all', sort: 'hits' };

const norm = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
/** Best chart position known for a song (curated top-100 songs without data count as 100). */
export const peakOf = (s: Song) => s.peak ?? (s.top100 ? 100 : 999);
export function filterSongs(songs: Song[], f: Filters): Song[] {
  const q = norm(f.q.trim());
  return songs.filter(s =>
    (f.source === 'all' || f.source === 'spotify' || (f.source === 'piano' ? s.curated || s.custom : s.peak !== undefined)) &&
    (!q || norm(s.title + ' ' + s.artist).includes(q)) &&
    (!f.decades.length || f.decades.includes(decadeOf(s.year))) &&
    (!f.genres.length || (!!s.genre && f.genres.includes(s.genre))) &&
    (!f.levels.length || (!!s.level && f.levels.includes(s.level))) &&
    (!f.rank || peakOf(s) <= f.rank) &&
    (!f.lang || s.lang === f.lang) &&
    (!f.yearFrom || s.year >= f.yearFrom) &&
    (!f.yearTo || s.year <= f.yearTo)
  );
}

/** Hit score: higher peak and longer chart run first; curated piano picks get a small boost. */
export const hitScore = (s: Song) => (s.peak ? 101 - s.peak : s.top100 ? 30 : 10) + (s.weeks || 0) * 1.5 + (s.curated ? 25 : 0);
export function sortSongs(list: Song[], sort: Sort): Song[] {
  const a = [...list];
  if (sort === 'hits') a.sort((x, y) => hitScore(y) - hitScore(x));
  else if (sort === 'recent') a.sort((x, y) => y.year - x.year || hitScore(y) - hitScore(x));
  else a.sort((x, y) => x.title.localeCompare(y.title, 'fr'));
  return a;
}

export function rankLabel(s: Song): string | null {
  const p = s.peak;
  if (p === 1) return 'N°1';
  if (p && p <= 10) return 'TOP 10';
  if (p && p <= 40) return 'TOP 40';
  return s.top100 ? 'TOP 100' : null;
}

/** Key used to match the same song across sources. */
export const matchKey = (title: string, artist: string) =>
  norm(title).replace(/\(.*?\)/g, '').replace(/[^a-z0-9]/g, '') + '|' +
  norm(artist.split(/,| & | feat\.?| featuring | x | and | et /i)[0]).replace(/[^a-z0-9]/g, '');

/** Curated songs first (enriched with chart data), then every other Hot 100 song. */
export function mergeCatalog(curated: Song[], hot: Song[]): Song[] {
  const byKey = new Map(hot.map(h => [matchKey(h.title, h.artist), h]));
  const used = new Set<string>();
  const merged = curated.map(c => {
    const k = matchKey(c.title, c.artist), h = byKey.get(k);
    if (!h) return c;
    used.add(k);
    return { ...c, peak: h.peak, weeks: h.weeks, top100: true };
  });
  return [...merged, ...hot.filter(h => !used.has(matchKey(h.title, h.artist)))];
}

/** Deterministic "song of the day" from a list. */
export function songOfDay(songs: Song[], date = new Date()): Song | undefined {
  if (!songs.length) return undefined;
  const k = date.getFullYear() * 400 + date.getMonth() * 32 + date.getDate();
  return songs[(k * 2654435761 >>> 0) % songs.length];
}
