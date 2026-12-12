import { useMemo, useState } from 'react';
import { DECADES, GENRES, decadeLabel, filterSongs, slug, songOfDay, EMPTY_FILTERS, type Filters, type Song } from '../data/catalog';
import { Chip, Cover, Icon, Stars } from '../components/ui';
import { addCustom, allSongs, openSong, setState, toggleFav, useApp } from '../lib/store';
import * as sp from '../lib/spotify';

const toggle = <T,>(arr: T[], v: T) => (arr.includes(v) ? arr.filter(x => x !== v) : [...arr, v]);

export function SongCard({ song, onOpen }: { song: Song; onOpen: () => void }) {
  const s = useApp();
  const fav = s.favorites.includes(song.id);
  const st = s.status[song.id];
  return (
    <div className="songcard" onClick={onOpen} role="button" tabIndex={0} onKeyDown={e => e.key === 'Enter' && onOpen()}>
      <Cover song={song} />
      <div className="sc-body">
        <b className="sc-title">{song.title}</b>
        <span className="sc-artist">{song.artist}</span>
        <span className="sc-meta">{song.year > 1900 ? song.year : ''} · {song.genre} <Stars n={song.level} />{song.top100 && <i className="badge">TOP 100</i>}{st && <i className={'badge ' + st}>{st === 'learned' ? 'Appris' : 'En cours'}</i>}</span>
      </div>
      <button className={'iconbtn fav' + (fav ? ' on' : '')} aria-label={fav ? 'Retirer des favoris' : 'Ajouter aux favoris'} onClick={e => { e.stopPropagation(); toggleFav(song.id); }}><Icon n="heart" /></button>
    </div>
  );
}

export function Discover({ go }: { go: (tab: string) => void }) {
  const s = useApp();
  const f = s.filters;
  const setF = (p: Partial<Filters>) => setState(st => ({ filters: { ...st.filters, ...p } }));
  const [more, setMore] = useState(false);
  const [remote, setRemote] = useState<sp.Track[] | null>(null);
  const [searching, setSearching] = useState(false);
  const songs = useMemo(() => allSongs(s), [s.custom]);
  const list = useMemo(() => filterSongs(songs, f), [songs, f]);
  const daily = useMemo(() => songOfDay(songs.filter(x => !s.status[x.id])), [songs, s.status]);
  const active = f.decades.length + f.genres.length + f.levels.length + (f.top100 ? 1 : 0) + (f.lang ? 1 : 0) + (f.yearFrom || f.yearTo ? 1 : 0);
  const open = (id: string) => { openSong(id); go('practice'); };
  const surprise = () => { const pool = list.length ? list : songs; open(pool[Math.floor(Math.random() * pool.length)].id); };

  const searchSpotify = async () => {
    if (!f.q.trim()) return;
    setSearching(true);
    try { setRemote(await sp.searchTracks(f.q, 8)); } catch (e) { alert((e as Error).message); }
    setSearching(false);
  };
  const addTrack = (t: sp.Track) => {
    const song: Song = { id: slug(t.artist + ' ' + t.name), title: t.name, artist: t.artist, year: t.year, genre: 'Pop', level: 2, top100: false, lang: 'en', custom: true };
    try { const all = JSON.parse(localStorage.getItem('pianoflow.tracks') || '{}'); all[song.id] = t; localStorage.setItem('pianoflow.tracks', JSON.stringify(all)); } catch { /* */ }
    addCustom(song); open(song.id);
  };

  return (
    <div className="screen">
      {daily && !active && !f.q && (
        <section className="hero card" onClick={() => open(daily.id)}>
          <Cover song={daily} big />
          <div>
            <div className="kicker">Suggestion du jour</div>
            <h2 className="hero-title">{daily.title}</h2>
            <p>{daily.artist} · {daily.year > 1900 ? daily.year : ''}</p>
            <button className="btn pink">Pratiquer</button>
          </div>
        </section>
      )}

      <div className="searchbar">
        <Icon n="search" />
        <input type="search" placeholder="Titre ou artiste…" value={f.q} onChange={e => { setF({ q: e.target.value }); setRemote(null); }} onKeyDown={e => e.key === 'Enter' && sp.isConnected() && searchSpotify()} />
      </div>

      <div className="filters card">
        <div className="frow"><span className="flabel">Décennie</span><div className="chips">{DECADES.map(d => <Chip key={d} on={f.decades.includes(d)} onClick={() => setF({ decades: toggle(f.decades, d) })}>{decadeLabel(d)}</Chip>)}</div></div>
        <div className="frow"><span className="flabel">Style</span><div className="chips">{GENRES.map(g => <Chip key={g} on={f.genres.includes(g)} onClick={() => setF({ genres: toggle(f.genres, g) })}>{g}</Chip>)}</div></div>
        <div className="frow"><span className="flabel">Niveau</span><div className="chips">{[1, 2, 3, 4, 5].map(l => <Chip key={l} on={f.levels.includes(l)} onClick={() => setF({ levels: toggle(f.levels, l) })}>{['Facile', 'Abordable', 'Moyen', 'Avancé', 'Expert'][l - 1]}</Chip>)}</div></div>
        <div className="chips">
          <Chip on={f.top100} onClick={() => setF({ top100: !f.top100 })}>Top 100 Billboard</Chip>
          <Chip on={f.lang === 'fr'} onClick={() => setF({ lang: f.lang === 'fr' ? '' : 'fr' })}>En français</Chip>
          <Chip on={f.lang === 'en'} onClick={() => setF({ lang: f.lang === 'en' ? '' : 'en' })}>En anglais</Chip>
          <Chip on={f.lang === 'inst'} onClick={() => setF({ lang: f.lang === 'inst' ? '' : 'inst' })}>Instrumental</Chip>
          <Chip on={more} onClick={() => setMore(!more)}>Année précise</Chip>
        </div>
        {more && (
          <div className="years">
            <label>De <input type="number" inputMode="numeric" placeholder="1970" value={f.yearFrom || ''} onChange={e => setF({ yearFrom: +e.target.value || 0 })} /></label>
            <label>À <input type="number" inputMode="numeric" placeholder="2025" value={f.yearTo || ''} onChange={e => setF({ yearTo: +e.target.value || 0 })} /></label>
          </div>
        )}
        <div className="row">
          <span className="small">{list.length} chanson{list.length > 1 ? 's' : ''}{active ? ` · ${active} filtre${active > 1 ? 's' : ''}` : ''}</span>
          <div className="btnrow">
            {(active > 0 || f.q) && <button className="btn ghost sm" onClick={() => setState(() => ({ filters: EMPTY_FILTERS }))}>Réinitialiser</button>}
            <button className="btn fire sm" onClick={surprise}><Icon n="dice" size={16} /> Surprends-moi</button>
          </div>
        </div>
      </div>

      <div className="list">{list.slice(0, 120).map(x => <SongCard key={x.id} song={x} onOpen={() => open(x.id)} />)}</div>
      {!list.length && <p className="empty">Aucune chanson du catalogue ne correspond. Essaie d'enlever un filtre{sp.isConnected() ? ' ou cherche sur Spotify.' : '.'}</p>}

      {f.q.trim() && (
        <section className="card" style={{ marginTop: 16 }}>
          <h2>Pas dans la liste ?</h2>
          {sp.isConnected() ? <>
            <p className="small">Cherche n'importe quelle chanson sur Spotify et ajoute-la à tes chansons.</p>
            <button className="btn cyan sm" onClick={searchSpotify} disabled={searching}><Icon n="spotify" size={16} /> {searching ? 'Recherche…' : `Chercher « ${f.q} » sur Spotify`}</button>
            {remote && <div className="list" style={{ marginTop: 12 }}>{remote.map(t => (
              <div key={t.id} className="songcard" onClick={() => addTrack(t)} role="button" tabIndex={0}>
                <div className="cover"><img src={t.imageSmall} alt="" /></div>
                <div className="sc-body"><b className="sc-title">{t.name}</b><span className="sc-artist">{t.artist}</span><span className="sc-meta">{t.year} · {t.album}</span></div>
                <span className="iconbtn"><Icon n="plus" /></span>
              </div>))}{!remote.length && <p className="empty">Aucun résultat.</p>}</div>}
          </> : <p className="small">Connecte Spotify dans Réglages pour chercher n'importe quelle chanson.</p>}
        </section>
      )}
    </div>
  );
}
