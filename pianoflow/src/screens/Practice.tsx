import { useEffect, useMemo, useRef, useState } from 'react';
import { Cover, Icon, Stars, UgLink } from '../components/ui';
import { ChordSheet, LyricsView } from '../components/sheet';
import { ChordPlacer } from '../components/ChordPlacer';
import { PROGRESSIONS } from '../data/progressions';
import { rankLabel } from '../data/catalog';
import { saveSheet, setStatus, setTranspose, songById, toggleFav, useApp } from '../lib/store';
import { fetchLyrics, type Lyrics } from '../lib/lyrics';
import { parseChordPro, timeSheet, uniqueChords, sheetChords } from '../lib/chordpro';
import { fetchUgSheet, getRelay } from '../lib/ugtab';
import * as sp from '../lib/spotify';
import { getSxmChannel, sxmNow } from '../lib/nowplaying';
import { openTrack } from '../components/Recognize';
import { cycleLoop, fmt, playTrack, positionNow, seekBy, seekTo, setTrack, togglePlay, usePlayer, useTicker, clearError } from '../lib/player';

function PlayerCard({ track, go }: { track: sp.Track | null; go: (t: string) => void }) {
  useTicker(500);
  const p = usePlayer();
  const connected = sp.isConnected();
  const mine = !!track && p.st?.trackId === track.id;
  const playing = mine && !!p.st?.playing;
  const pos = mine ? positionNow() : 0;
  const dur = track?.durationMs || 1;
  if (!connected) return (
    <div className="card player-card">
      <p className="small">Connecte Spotify pour lancer la chanson pendant que tu restes ici.</p>
      <button className="btn cyan" onClick={() => go('settings')}><Icon n="spotify" size={18} /> Connecter Spotify</button>
    </div>
  );
  return (
    <div className="card player-card">
      <div className="prog" onClick={e => { if (!mine) return; const r = e.currentTarget.getBoundingClientRect(); seekTo(((e.clientX - r.left) / r.width) * dur); }}>
        <i style={{ width: `${(pos / dur) * 100}%` }} />
        {mine && p.loopA !== null && <u style={{ left: `${(p.loopA / dur) * 100}%`, width: p.loopB !== null ? `${((p.loopB - p.loopA) / dur) * 100}%` : '3px' }} />}
      </div>
      <div className="row small"><span>{fmt(pos)}</span><span>{track ? fmt(dur) : '--:--'}</span></div>
      <div className="transport">
        <button className="iconbtn lg" onClick={() => seekBy(-10000)} disabled={!mine} aria-label="Reculer de 10 secondes"><Icon n="back10" size={28} /></button>
        <button className="btn pink playbtn" disabled={!track || p.busy} onClick={() => (mine ? togglePlay() : track && playTrack(track))} aria-label={playing ? 'Pause' : 'Lecture'}>
          <Icon n={playing ? 'pause' : 'play'} size={34} />
        </button>
        <button className="iconbtn lg" onClick={() => seekBy(10000)} disabled={!mine} aria-label="Avancer de 10 secondes"><Icon n="fwd10" size={28} /></button>
        <button className={'iconbtn lg loopbtn' + (p.loopA !== null ? ' on' : '')} onClick={cycleLoop} disabled={!mine} aria-label="Boucle A-B">
          <Icon n="loop" size={24} /><small>{p.loopA === null ? 'A-B' : p.loopB === null ? 'B ?' : 'ON'}</small>
        </button>
      </div>
      {mine && p.loopA !== null && <p className="small center">{p.loopB === null ? 'Point A posé. Touche encore la boucle pour poser B.' : `Boucle ${fmt(p.loopA)} → ${fmt(p.loopB)}. Touche encore pour l'enlever.`}</p>}
      {!track && <p className="small center">Chanson introuvable sur Spotify.</p>}
      {p.error && (
        <div className="err">
          <span>{p.error}</span>
          <div className="btnrow">
            {/Ouvre l'app Spotify/.test(p.error) && <button className="btn lime sm" onClick={() => { clearError(); sp.openSpotifyApp(); }}>Ouvrir Spotify</button>}
            <button className="btn ghost sm" onClick={clearError}>OK</button>
          </div>
        </div>
      )}
    </div>
  );
}

export function Practice({ go, train }: { go: (t: string) => void; train: (chords: string[], title: string) => void }) {
  const s = useApp();
  const song = songById(s, s.currentId);
  const [track, setTrk] = useState<sp.Track | null>(null);
  const [lyrics, setLyrics] = useState<Lyrics | null | 'loading'>(null);
  const [view, setView] = useState<'chords' | 'lyrics'>('chords');
  const [edit, setEdit] = useState(false);
  const [stand, setStand] = useState(false);
  const [size, setSize] = useState(1);
  const p = usePlayer();
  const sheetSrc = song ? s.sheets[song.id] || '' : '';
  const syncedLrc = lyrics && lyrics !== 'loading' ? lyrics.synced : null;
  const times = useMemo(() => sheetSrc ? timeSheet(parseChordPro(sheetSrc), syncedLrc, track?.durationMs || 0) : undefined, [sheetSrc, syncedLrc, track?.durationMs]);
  const [follow, setFollow] = useState(() => localStorage.getItem('pianoflow.follow') !== '0');
  const [ug, setUg] = useState<'' | 'loading' | 'done' | 'none' | 'error'>('');
  const cur = useRef(song?.id);
  cur.current = song?.id;

  const loadUg = (id: string, artist: string, title: string) => {
    setUg('loading');
    fetchUgSheet(artist, title)
      .then(r => { if (cur.current !== id) return; if (r) { saveSheet(id, r.sheet); setUg('done'); } else setUg('none'); })
      .catch(() => { if (cur.current === id) setUg('error'); });
  };
  useEffect(() => {
    setUg('');
    if (song && !s.sheets[song.id] && getRelay()) loadUg(song.id, song.artist, song.title);
  }, [song?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    setTrk(null); setLyrics(null);
    if (!song) return;
    let dead = false;
    const cached = sp.cachedTrack(song.id);
    if (cached) { setTrk(cached); setTrack(cached); }
    else if (sp.isConnected()) sp.findTrack(song.id, song.title, song.artist).then(t => { if (!dead) { setTrk(t); setTrack(t); } }).catch(() => {});
    if (song.lang !== 'inst') {
      setLyrics('loading');
      fetchLyrics(song.artist.split(',')[0], song.title, cached ? cached.durationMs / 1000 : undefined).then(l => { if (!dead) setLyrics(l); });
    }
    return () => { dead = true; };
  }, [song?.id]);

  useEffect(() => {
    if (!stand) return;
    document.documentElement.requestFullscreen?.().catch(() => {});
    return () => { if (document.fullscreenElement) document.exitFullscreen().catch(() => {}); };
  }, [stand]);

  if (!song) return (
    <div className="screen center-screen">
      <div className="card empty-card">
        <Icon n="piano" size={56} />
        <h2>Aucune chanson choisie</h2>
        <p>Choisis une chanson dans Découvrir pour commencer à pratiquer.</p>
        <button className="btn pink big" onClick={() => go('discover')}>Découvrir</button>
      </div>
    </div>
  );

  const sheet = s.sheets[song.id] || '';
  const tr = s.transpose[song.id] || 0;
  const fav = s.favorites.includes(song.id);
  const st = s.status[song.id];
  const chords = sheet ? uniqueChords(sheet, tr) : [];
  const grid = PROGRESSIONS[song.id];
  const trackActive = !!track && p.st?.trackId === track.id;
  const playing = trackActive && !!p.st?.playing;

  return (
    <div className="screen">
      <section className="song-hero">
        <Cover song={song} big />
        <div className="sh-info">
          <h1 className="sh-title">{song.title}</h1>
          <p className="sh-artist">{song.artist}</p>
          <div className="sh-meta">{song.year > 1900 && <span>{song.year}</span>}{song.genre && <span>{song.genre}</span>}{song.level && <Stars n={song.level} />}{rankLabel(song) && <i className="badge">{rankLabel(song)}</i>}{song.weeks ? <span>{song.weeks} sem. au Hot 100</span> : null}</div>
          <div className="btnrow">
            <button className={'iconbtn fav' + (fav ? ' on' : '')} onClick={() => toggleFav(song.id)} aria-label="Favori"><Icon n="heart" /></button>
            <button className={'segb' + (st === 'learning' ? ' on' : '')} onClick={() => setStatus(song.id, st === 'learning' ? null : 'learning')}>En cours</button>
            <button className={'segb' + (st === 'learned' ? ' on' : '')} onClick={() => setStatus(song.id, st === 'learned' ? null : 'learned')}><Icon n="check" size={14} /> Appris</button>
          </div>
        </div>
      </section>

      <PlayerCard track={track} go={go} />
      <SxmNext currentTitle={song.title} />

      <div className="seg viewseg">
        <button className={'segb' + (view === 'chords' ? ' on' : '')} onClick={() => setView('chords')}>Accords</button>
        <button className={'segb' + (view === 'lyrics' ? ' on' : '')} onClick={() => setView('lyrics')}>Paroles</button>
      </div>

      {view === 'chords' && (
        <section className={'card sheet-card' + (stand ? ' stand' : '')}>
          {sheet ? <>
            <div className="sheet-tools">
              <div className="tool"><span className="small">Ton</span>
                <button className="iconbtn sm" onClick={() => setTranspose(song.id, tr - 1)} aria-label="Descendre d'un demi-ton"><Icon n="minus" size={16} /></button>
                <b className="tval">{tr > 0 ? '+' + tr : tr}</b>
                <button className="iconbtn sm" onClick={() => setTranspose(song.id, tr + 1)} aria-label="Monter d'un demi-ton"><Icon n="plus" size={16} /></button>
              </div>
              <div className="tool"><span className="small">Taille</span>
                <button className="iconbtn sm" onClick={() => setSize(x => Math.max(0.7, x - 0.1))} aria-label="Plus petit">A-</button>
                <button className="iconbtn sm" onClick={() => setSize(x => Math.min(2, x + 0.1))} aria-label="Plus grand">A+</button>
              </div>
              <button className={'segb follow' + (follow ? ' on' : '')} onClick={() => { localStorage.setItem('pianoflow.follow', follow ? '0' : '1'); setFollow(!follow); }} aria-pressed={follow}>Défilement auto</button>
              <button className="iconbtn" onClick={() => setEdit(true)} aria-label="Modifier les accords"><Icon n="edit" /></button>
              <button className="iconbtn" onClick={() => setStand(!stand)} aria-label={stand ? 'Quitter le mode pupitre' : 'Mode pupitre'}><Icon n={stand ? 'close' : 'expand'} /></button>
            </div>
            {ug === 'done' && <p className="small hint-msg ug-note"><Icon n="guitar" size={14} /> Accords chargés depuis Ultimate Guitar</p>}
            <div className="pills">{chords.map(c => <span key={c} className="pill">{c}</span>)}</div>
            <ChordSheet src={sheet} transpose={tr} size={size * (stand ? 1.3 : 1)} times={times} active={playing} follow={follow} />
            {stand && <div className="stand-bar"><button className="btn pink sm" onClick={() => togglePlay()}><Icon n={p.st?.playing ? 'pause' : 'play'} size={16} /></button><button className="btn ghost sm" onClick={() => seekBy(-10000)}>-10 s</button><button className="btn ghost sm" onClick={cycleLoop}>A-B</button></div>}
            {!stand && <div className="btnrow" style={{ marginTop: 16 }}>
              <button className="btn fire" onClick={() => train(sheetChords(sheet, tr), song.title)}><Icon n="bolt" size={18} /> Entraîner ces accords</button>
              {getRelay() && <button className="btn ghost sm" disabled={ug === 'loading'} onClick={() => loadUg(song.id, song.artist, song.title)}><Icon n="guitar" size={16} /> {ug === 'loading' ? 'Chargement…' : 'Recharger depuis UG'}</button>}
              <UgLink artist={song.artist} title={song.title} />
            </div>}
          </> : (
            <div className="nosheet">
              {ug === 'loading' ? <p className="ug-loading"><Icon n="guitar" size={22} /> Chargement des accords Ultimate Guitar…</p>
                : getRelay() && <>
                  {(ug === 'none' || ug === 'error') && <p className="small hint-msg">{ug === 'none' ? "Pas d'accords trouvés sur Ultimate Guitar pour cette chanson." : 'Ultimate Guitar ne répond pas pour le moment.'}</p>}
                  {ug !== '' && <button className="btn cyan" onClick={() => loadUg(song.id, song.artist, song.title)}><Icon n="guitar" size={18} /> Réessayer Ultimate Guitar</button>}
                </>}
              {grid ? <>
                <div className="kicker">Grille suggérée · tonalité {grid.key}</div>
                {grid.sections.map(([name, seq]) => (
                  <div key={name} className="gsec"><span className="small">{name}</span><div className="pills">{seq.split(/\s+/).map((c, i) => <span key={i} className="pill">{c}</span>)}</div></div>
                ))}
                <p className="small">Grille principale simplifiée, à vérifier à l'oreille.</p>
                <div className="btnrow">
                  <button className="btn fire" onClick={() => train(grid.sections.flatMap(x => x[1].split(/\s+/)), song.title)}><Icon n="bolt" size={18} /> Entraîner dans Chord Rush</button>
                  <button className="btn pink" onClick={() => setEdit(true)}><Icon n="edit" size={18} /> Placer sur les paroles</button>
                </div>
              </> : <>
                <h2>Ajoute les accords</h2>
                <p className="small">Choisis la tonalité, puis touche les accords et les mots des paroles. Si la chanson joue, tu peux aussi les taper au rythme de la musique.</p>
                <button className="btn pink big" onClick={() => setEdit(true)}><Icon n="edit" size={20} /> Ajouter les accords</button>
              </>}
              <UgLink artist={song.artist} title={song.title} label="Voir sur Ultimate Guitar" />
            </div>
          )}
        </section>
      )}

      {view === 'lyrics' && (
        <section className="card">
          {song.lang === 'inst' ? <p className="empty">Morceau instrumental : pas de paroles.</p>
            : lyrics === 'loading' ? <p className="empty">Chargement des paroles…</p>
              : lyrics ? <LyricsView lyrics={lyrics} trackActive={trackActive} />
                : <p className="empty">Paroles introuvables pour cette chanson. Tu peux les coller avec les accords.</p>}
        </section>
      )}

      {edit && <ChordPlacer title={song.title} initial={sheet} lyrics={lyrics === 'loading' ? null : lyrics} grid={grid} trackActive={trackActive} onSave={t => saveSheet(song.id, t)} onClose={() => setEdit(false)} />}
    </div>
  );
}

/** Raccourci : ouvre la chanson qui joue en ce moment sur la chaîne SiriusXM choisie. */
function SxmNext({ currentTitle }: { currentTitle: string }) {
  const chan = getSxmChannel();
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  if (!chan || !getRelay()) return null;
  const go = async () => {
    setBusy(true); setMsg('');
    try {
      const t = await sxmNow(chan);
      if (t.name.toLowerCase() === currentTitle.toLowerCase()) setMsg('Toujours la même chanson sur ' + chan.name + '.');
      else { openTrack(t); window.scrollTo({ top: 0, behavior: 'smooth' }); }
    } catch (e) { setMsg((e as Error).message); }
    setBusy(false);
  };
  return (
    <div className="sxm-next">
      <button className="btn ghost sm" onClick={go} disabled={busy}>{busy ? 'Je regarde…' : `Ce qui joue sur SiriusXM (${chan.number})`}</button>
      {msg && <span className="small mute">{msg}</span>}
    </div>
  );
}
