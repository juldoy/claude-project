import { useEffect, useState } from 'react';
import * as sp from '../lib/spotify';
import { RecognizeError, findInCatalog, hitToTrack, listenAndIdentify, parseShareText, trackToSong } from '../lib/recognize';
import { findTabUrl, getRelay, searchSongs, type UgSong } from '../lib/ugtab';
import { addCustom, allSongs, openSong, useApp } from '../lib/store';
import { Icon, Modal, UgLink } from './ui';

const STAGES = [6000, 12000];
const bare = (name: string, artist: string): sp.Track => ({ id: '', uri: '', name, artist, album: '', image: '', imageSmall: '', durationMs: 0, year: 0 });

export function Recognize({ onClose, go }: { onClose: () => void; go: (t: string) => void }) {
  const s = useApp();
  const [track, setTrack] = useState<sp.Track | null>(null);
  const [msg, setMsg] = useState('');
  const [phase, setPhase] = useState<'idle' | 'listen' | 'search' | 'tab' | 'spotify'>('idle');
  const [sec, setSec] = useState(0);
  const [stage, setStage] = useState(0);
  const [limit, setLimit] = useState(false);
  const [q, setQ] = useState('');
  const [results, setResults] = useState<UgSong[] | null>(null);
  const [qMsg, setQMsg] = useState('');
  const hasRelay = !!getRelay();

  useEffect(() => {
    const term = q.trim();
    if (term.length < 2 || !hasRelay) { setResults(null); setQMsg(''); return; }
    let live = true;
    const t = setTimeout(async () => {
      setQMsg('Recherche…');
      try { const r = await searchSongs(term); if (live) { setResults(r); setQMsg(r.length ? '' : 'Aucune chanson trouvée.'); } }
      catch (e) { if (live) { setResults(null); setQMsg((e as Error).message); } }
    }, 450);
    return () => { live = false; clearTimeout(t); };
  }, [q, hasRelay]);

  const showHit = async (t: sp.Track) => {
    setPhase('tab');
    await Promise.race([findTabUrl(t.artist, t.name), new Promise(r => setTimeout(r, 15000))]);
    setTrack(t); setPhase('idle');
  };

  const onType = (v: string) => {
    // Si on colle quand même un partage Shazam dans le champ, on en tire le titre tout seul.
    if (/shazam/i.test(v)) { const hit = parseShareText(v); if (hit) { setQ(''); showHit(bare(hit.title, hit.artist)); return; } }
    setQ(v);
  };

  const listen = async () => {
    setMsg(''); setTrack(null); setLimit(false); setSec(0); setStage(0); setPhase('listen');
    try {
      const t = hitToTrack(await listenAndIdentify(STAGES, (s, st) => { setSec(s); setStage(st); }));
      await showHit(t);
      return;
    } catch (e) {
      setMsg((e as Error).message);
      if (e instanceof RecognizeError && e.code === 'limit') setLimit(true);
    }
    setPhase('idle');
  };

  const fromSpotify = async () => {
    if (!sp.isConnected()) { setMsg('Connecte Spotify dans Réglages pour utiliser cette option.'); return; }
    setPhase('spotify'); setMsg(''); setTrack(null);
    try {
      const t = await sp.nowPlaying();
      if (t) { setPhase('tab'); await Promise.race([findTabUrl(t.artist, t.name), new Promise(r => setTimeout(r, 15000))]); }
      setTrack(t);
      if (!t) setMsg('Rien ne joue sur Spotify en ce moment.');
    } catch (e) { setMsg((e as Error).message); }
    setPhase('idle');
  };

  const practice = (t: sp.Track) => {
    let song = findInCatalog(t, allSongs(s));
    if (!song) { song = trackToSong(t); addCustom(song); }
    if (t.id) sp.cacheTrack(song.id, t);
    openSong(song.id); go('practice'); onClose();
  };

  const busy = phase !== 'idle';
  return (
    <Modal title="Trouver une chanson" onClose={onClose}>
      <div className="recog">
        {track ? (
          <div className="recog-hit">
            {track.imageSmall ? <img src={track.imageSmall} alt="" width={64} height={64} /> : <div className="recog-noimg"><Icon n="piano" size={28} /></div>}
            <div className="recog-meta"><b>{track.name}</b><span>{track.artist}</span></div>
            <button className="btn lime recog-ug" onClick={() => practice(track)}><Icon n="piano" size={18} /> Voir les accords</button>
            <UgLink artist={track.artist} title={track.name} label="Ouvrir dans l'app UG" className="btn ghost sm recog-ug" />
            <button className="recog-help-btn" onClick={() => { setTrack(null); setMsg(''); }}>Chercher une autre chanson</button>
          </div>
        ) : (<>
          {hasRelay ? (
            <div className="recog-search">
              <input type="search" placeholder="Tape le titre ou l'artiste" value={q} onChange={e => onType(e.target.value)} enterKeyHint="search" autoComplete="off" />
              {qMsg && <p className="small mute">{qMsg}</p>}
              {results && results.length > 0 && (
                <ul className="recog-results">
                  {results.map(r => (
                    <li key={r.id}><button onClick={() => practice(bare(r.title, r.artist))}><b>{r.title}</b><span>{r.artist}</span></button></li>
                  ))}
                </ul>
              )}
              {!q && <p className="small mute recog-tip">Elle joue sur ton iPhone ? Touche <b>Shazam</b> dans le Centre de contrôle pour connaître le titre, puis tape 3-4 lettres ici.</p>}
            </div>
          ) : <p className="small mute">Configure ton relais dans Réglages pour chercher par titre.</p>}

          {!q && (<>
            <div className="recog-or"><span>ou fais-la écouter</span></div>
            <button className={'recog-mic sm' + (phase === 'listen' ? ' on' : '')} onClick={listen} disabled={busy} aria-label="Écouter la chanson">
              <Icon n="mic" size={36} />
            </button>
            <p className="recog-status">
              {phase === 'listen' ? (stage === 0 ? <>J'écoute… <b>{sec}</b> s</> : <>J'écoute encore… <b>{sec}</b> s</>) : phase === 'tab' ? 'Je trouve les accords…' : phase === 'spotify' ? 'Recherche…' : 'Musique autour de toi (radio, auto, autre appareil)'}
            </p>
            {msg && <p className="small hint-msg">{msg}</p>}
            {limit && <button className="btn ghost sm" onClick={() => { go('settings'); onClose(); setTimeout(() => document.getElementById('audd')?.scrollIntoView({ behavior: 'smooth' }), 50); }}>Ajouter mon jeton gratuit</button>}
            {sp.isConnected() && (
              <button className="btn ghost" onClick={fromSpotify} disabled={busy}><Icon n="spotify" size={20} /> Ce qui joue sur Spotify</button>
            )}
          </>)}
        </>)}
      </div>
    </Modal>
  );
}
