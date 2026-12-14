import { useEffect, useMemo, useRef, useState } from 'react';
import { DECADES, GENRES, decadeLabel, filterSongs, rankLabel, slug, songOfDay, sortSongs, EMPTY_FILTERS, type Filters, type Genre, type Song, type Source } from '../data/catalog';
import { Chip, Cover, Icon, Stars } from '../components/ui';
import { addCustom, allSongs, openSong, setState, toggleFav, useApp } from '../lib/store';
import * as sp from '../lib/spotify';

const toggle = <T,>(arr: T[], v: T) => (arr.includes(v) ? arr.filter(x => x !== v) : [...arr, v]);
const PAGE = 60;
const SPOTIFY_GENRE: Record<Genre, string> = {
  Pop: 'pop', Rock: 'rock', Ballade: 'soft rock', 'Soul / R&B': 'soul', Jazz: 'jazz', Folk: 'folk', Country: 'country',
  'Film & musicals': 'soundtrack', Classique: 'classical', 'Chanson française': 'chanson', 'Québec': 'chanson quebecois'
};
const SOURCES: [Source, string][] = [['all', 'Tout'], ['piano', 'Piano'], ['hot100', 'Hot 100'], ['spotify', 'Spotify']];

export function SongCard({ song, onOpen }: { song: Song; onOpen: () => void }) {
  const s = useApp();
  const fav = s.favorites.includes(song.id);
  const st = s.status[song.id];
  const rank = rankLabel(song);
  return (
    <div className="songcard" onClick={onOpen} role="button" tabIndex={0} onKeyDown={e => e.key === 'Enter' && onOpen()}>
      <Cover song={song} />
      <div className="sc-body">
        <b className="sc-title">{song.title}</b>
        <span className="sc-artist">{song.artist}</span>
        <span className="sc-meta">{song.year > 1900 ? song.year : ''}{song.genre ? ` · ${song.genre}` : ''}{song.level && <Stars n={song.level} />}
          {rank && <i className={'badge' + (song.peak === 1 ? ' gold' : '')}>{rank}</i>}{song.curated && <i className="badge piano">PIANO</i>}
          {st && <i className={'badge ' + st}>{st === 'learned' ? 'Appris' : 'En cours'}</i>}</span>
      </div>
      <button className={'iconbtn fav' + (fav ? ' on' : '')} aria-label={fav ? 'Retirer des favoris' : 'Ajouter aux favoris'} onClick={e => { e.stopPropagation(); toggleFav(song.id); }}><Icon n="heart" /></button>
    </div>
  );
}

function trackToSong(t: sp.Track, genre?: Genre): Song {
  return { id: slug(t.artist + ' ' + t.name), title: t.name, artist: t.artist, year: t.year, genre, top100: false, lang: genre === 'Québec' || genre === 'Chanson française' ? 'fr' : 'en', custom: true };
}

function yearRange(f: Filters): string {
  let a = f.yearFrom, b = f.yearTo;
  if (!a && !b && f.decades.length) { a = Math.min(...f.decades); b = Math.max(...f.decades) + 9; if (a === 1950) a = 1900; }
  if (!a && !b) return '';
  return `year:${a || 1900}-${b || new Date().getFullYear()}`;
}

function SpotifyExplore({ f, open }: { f: Filters; open: (s: Song) => void }) {
  const [items, setItems] = useState<sp.Track[]>([]);
  const [total, setTotal] = useState(0);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const genre = f.genres[0];
  const q = [f.q.trim(), genre ? `genre:"${SPOTIFY_GENRE[genre]}"` : '', yearRange(f)].filter(Boolean).join(' ') || 'year:2020-2026';
  const load = async (offset: number) => {
    setBusy(true); setErr('');
    try {
      const r = await sp.searchPage(q, 10, offset);
      setItems(x => (offset ? [...x, ...r.items.filter(t => !x.some(y => y.id === t.id))] : r.items));
      setTotal(Math.min(r.total, 1000));
    } catch (e) { setErr((e as Error).message); }
    setBusy(false);
  };
  useEffect(() => { setItems([]); load(0); }, [q]);
  const sentinel = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = sentinel.current;
    if (!el) return;
    const io = new IntersectionObserver(es => { if (es[0].isIntersecting && !busy && items.length < total) load(items.length); }, { rootMargin: '400px' });
    io.observe(el);
    return () => io.disconnect();
  }, [items.length, total, busy]);
  if (!sp.isConnected()) return <p className="empty">Connecte Spotify dans Réglages pour explorer tout le catalogue Spotify, y compris la chanson française et québécoise.</p>;
  return <>
    <p className="small">Recherche Spotify : <code>{q}</code>{f.genres.length > 1 ? ' (seul le premier style est utilisé)' : ''}</p>
    <div className="list">{items.map(t => (
      <div key={t.id} className="songcard" onClick={() => { const song = trackToSong(t, genre); sp.cacheTrack(song.id, t); open(song); }} role="button" tabIndex={0}>
        <div className="cover"><img src={t.imageSmall} alt="" loading="lazy" /></div>
        <div className="sc-body"><b className="sc-title">{t.name}</b><span className="sc-artist">{t.artist}</span><span className="sc-meta">{t.year} · {t.album}</span></div>
        <span className="iconbtn"><Icon n="plus" /></span>
      </div>))}</div>
    {err && <p className="empty">{err}</p>}
    {!busy && !items.length && !err && <p className="empty">Aucun résultat sur Spotify pour ces filtres.</p>}
    <div ref={sentinel} className="sentinel">{busy ? 'Chargement…' : items.length && items.length < total ? '' : ''}</div>
  </>;
}

export function Discover({ go }: { go: (tab: string) => void }) {
  const s = useApp();
  const f = s.filters;
  const setF = (p: Partial<Filters>) => { setState(st => ({ filters: { ...st.filters, ...p } })); setShown(PAGE); };
  const [more, setMore] = useState(false);
  const [shown, setShown] = useState(PAGE);
  const songs = allSongs(s);
  const list = useMemo(() => sortSongs(filterSongs(songs, f), f.sort), [songs, f]);
  const daily = useMemo(() => songOfDay(songs.filter(x => (x.curated || (x.peak ?? 99) <= 10) && !s.status[x.id])), [songs, s.status]);
  const active = f.decades.length + f.genres.length + f.levels.length + (f.rank ? 1 : 0) + (f.lang ? 1 : 0) + (f.yearFrom || f.yearTo ? 1 : 0);
  const spotify = f.source === 'spotify';
  const open = (id: string) => { openSong(id); go('practice'); };
  const openNew = (song: Song) => { addCustom(song); open(song.id); };
  const surprise = () => { const pool = list.length ? list : songs; open(pool[Math.floor(Math.random() * pool.length)].id); };
  const sentinel = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = sentinel.current;
    if (!el) return;
    const io = new IntersectionObserver(es => { if (es[0].isIntersecting) setShown(n => n + PAGE); }, { rootMargin: '600px' });
    io.observe(el);
    return () => io.disconnect();
  }, [list, spotify]);

  return (
    <div className="screen">
      {daily && !active && !f.q && (
        <section className="hero card" onClick={() => open(daily.id)}>
          <Cover song={daily} big />
          <div>
            <div className="kicker">Suggestion du jour</div>
            <h2 className="hero-title">{daily.title}</h2>
            <p>{daily.artist} · {daily.year}</p>
            <button className="btn pink">Pratiquer</button>
          </div>
        </section>
      )}

      <div className="seg sources">{SOURCES.map(([v, l]) => <button key={v} className={'segb' + (f.source === v ? ' on' : '')} onClick={() => setF({ source: v })}>{l}</button>)}</div>

      <div className="searchbar">
        <Icon n="search" />
        <input type="search" placeholder={spotify ? 'Chercher sur Spotify…' : `Chercher parmi ${songs.length.toLocaleString('fr-CA')} chansons…`} value={f.q} onChange={e => setF({ q: e.target.value })} />
      </div>

      <div className="filters card">
        <div className="frow"><span className="flabel">Décennie</span><div className="chips">{DECADES.map(d => <Chip key={d} on={f.decades.includes(d)} onClick={() => setF({ decades: toggle(f.decades, d) })}>{decadeLabel(d)}</Chip>)}</div></div>
        {!spotify && <div className="frow"><span className="flabel">Classement Billboard</span><div className="chips">
          {([[1, 'N°1'], [10, 'Top 10'], [40, 'Top 40'], [100, 'Top 100']] as const).map(([r, l]) => <Chip key={r} on={f.rank === r} onClick={() => setF({ rank: f.rank === r ? 0 : r })}>{l}</Chip>)}
        </div></div>}
        <div className="frow"><span className="flabel">Style{!spotify && <small> · sélection piano seulement</small>}</span><div className="chips">{GENRES.map(g => <Chip key={g} on={f.genres.includes(g)} onClick={() => setF({ genres: spotify ? (f.genres[0] === g ? [] : [g]) : toggle(f.genres, g) })}>{g}</Chip>)}</div></div>
        {!spotify && <div className="frow"><span className="flabel">Niveau <small>· sélection piano seulement</small></span><div className="chips">{[1, 2, 3, 4, 5].map(l => <Chip key={l} on={f.levels.includes(l)} onClick={() => setF({ levels: toggle(f.levels, l) })}>{['Facile', 'Abordable', 'Moyen', 'Avancé', 'Expert'][l - 1]}</Chip>)}</div></div>}
        <div className="chips">
          {!spotify && <>
            <Chip on={f.lang === 'fr'} onClick={() => setF({ lang: f.lang === 'fr' ? '' : 'fr' })}>En français</Chip>
            <Chip on={f.lang === 'inst'} onClick={() => setF({ lang: f.lang === 'inst' ? '' : 'inst' })}>Instrumental</Chip>
          </>}
          <Chip on={more} onClick={() => setMore(!more)}>Année précise</Chip>
        </div>
        {more && (
          <div className="years">
            <label>De <input type="number" inputMode="numeric" placeholder="1970" value={f.yearFrom || ''} onChange={e => setF({ yearFrom: +e.target.value || 0 })} /></label>
            <label>À <input type="number" inputMode="numeric" placeholder="2026" value={f.yearTo || ''} onChange={e => setF({ yearTo: +e.target.value || 0 })} /></label>
          </div>
        )}
        {!spotify && <div className="frow"><span className="flabel">Trier</span><div className="chips">
          {([['hits', 'Plus gros succès'], ['recent', 'Plus récentes'], ['az', 'A à Z']] as const).map(([v, l]) => <Chip key={v} on={f.sort === v} onClick={() => setF({ sort: v })}>{l}</Chip>)}
        </div></div>}
        <div className="row">
          <span className="small">{spotify ? 'Catalogue Spotify' : `${list.length.toLocaleString('fr-CA')} chanson${list.length > 1 ? 's' : ''}`}{active ? ` · ${active} filtre${active > 1 ? 's' : ''}` : ''}</span>
          <div className="btnrow">
            {(active > 0 || f.q) && <button className="btn ghost sm" onClick={() => setF({ ...EMPTY_FILTERS, source: f.source, sort: f.sort })}>Réinitialiser</button>}
            {!spotify && <button className="btn fire sm" onClick={surprise}><Icon n="dice" size={16} /> Surprends-moi</button>}
          </div>
        </div>
      </div>

      {spotify ? <SpotifyExplore f={f} open={openNew} /> : <>
        <div className="list">{list.slice(0, shown).map(x => <SongCard key={x.id} song={x} onOpen={() => open(x.id)} />)}</div>
        {shown < list.length && <div ref={sentinel} className="sentinel"><button className="btn ghost sm" onClick={() => setShown(n => n + PAGE)}>Voir plus ({(list.length - shown).toLocaleString('fr-CA')} restantes)</button></div>}
        {!list.length && <p className="empty">Aucune chanson ne correspond. Enlève un filtre{sp.isConnected() ? ' ou essaie la source Spotify.' : '.'}</p>}
        {!f.q.trim() && (f.lang === 'fr' || f.genres.some(g => g === 'Québec' || g === 'Chanson française')) && (
          sp.isConnected()
            ? <button className="btn cyan sm" onClick={() => setF({ source: 'spotify', lang: '', genres: [f.genres.find(g => g === 'Québec' || g === 'Chanson française') || 'Québec'] })}><Icon n="spotify" size={16} /> Encore plus de chansons {f.genres.includes('Chanson française') && !f.genres.includes('Québec') ? 'françaises' : 'québécoises'} sur Spotify</button>
            : <p className="small center">Connecte Spotify pour explorer des milliers d'autres chansons francophones.</p>
        )}
        {f.q.trim() && sp.isConnected() && <button className="btn cyan sm" onClick={() => setF({ source: 'spotify' })}><Icon n="spotify" size={16} /> Chercher « {f.q} » sur Spotify</button>}
      </>}
    </div>
  );
}
