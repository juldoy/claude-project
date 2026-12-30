import { useEffect, useState } from 'react';
import * as sp from '../lib/spotify';
import { RecognizeError, findInCatalog, hitToTrack, listenAndIdentify, parseShareText, trackToSong } from '../lib/recognize';
import { findTabUrl, getRelay, searchSongs, type UgSong } from '../lib/ugtab';
import { addCustom, allSongs, getState, openSong } from '../lib/store';
import { appleAvailable, appleNow, getSxmChannel, setSxmChannel, sxmChannels, sxmNow, type SxmChannel } from '../lib/nowplaying';
import { INSTALL_URL, RUN_URL, shortcutReady } from '../lib/nowsong';
import { Icon, Modal, UgLink } from './ui';

const STAGES = [6000, 12000];
export const bare = (name: string, artist: string): sp.Track => ({ id: '', uri: '', name, artist, album: '', image: '', imageSmall: '', durationMs: 0, year: 0 });

/** Ouvre (ou crée) la chanson correspondant à une piste reconnue. */
export function openTrack(t: sp.Track) {
  let song = findInCatalog(t, allSongs(getState()));
  if (!song) { song = trackToSong(t); addCustom(song); }
  if (t.id) sp.cacheTrack(song.id, t);
  openSong(song.id);
}

export function Recognize({ onClose, go }: { onClose: () => void; go: (t: string) => void }) {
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
  const [chan, setChan] = useState<SxmChannel | null>(getSxmChannel);
  const [picking, setPicking] = useState(false);
  const [chList, setChList] = useState<SxmChannel[] | null>(null);
  const [chQ, setChQ] = useState('');
  const [apple, setApple] = useState(false);
  useEffect(() => { appleAvailable().then(setApple); }, []);

  const nowOn = async (c: SxmChannel) => {
    setMsg(''); setTrack(null); setPhase('spotify');
    try { await showHit(await sxmNow(c)); return; } catch (e) { setMsg((e as Error).message); }
    setPhase('idle');
  };
  const openPicker = async () => {
    setPicking(true); setChQ(''); setMsg('');
    try { setChList(await sxmChannels()); } catch (e) { setMsg((e as Error).message); setPicking(false); }
  };
  const pickChannel = (c: SxmChannel) => { setSxmChannel(c); setChan(c); setPicking(false); nowOn(c); };
  const fromSxm = () => (chan ? nowOn(chan) : openPicker());
  const fromApple = async () => {
    setMsg(''); setTrack(null); setPhase('spotify');
    try { await showHit(await appleNow()); return; } catch (e) { setMsg((e as Error).message); }
    setPhase('idle');
  };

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
    openTrack(t); go('practice'); onClose();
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
        ) : picking ? (
          <div className="recog-search">
            <p className="small">Choisis ta chaîne SiriusXM (une seule fois) :</p>
            <input type="search" placeholder="Nom ou numéro de chaîne" value={chQ} onChange={e => setChQ(e.target.value)} autoComplete="off" />
            {!chList && <p className="small mute">Chargement…</p>}
            <ul className="recog-results ch-list">
              {(chList || []).filter(c => { const k = chQ.trim().toLowerCase(); return !k || c.name.toLowerCase().includes(k) || c.number === k; }).slice(0, 60).map(c => (
                <li key={c.deeplink}><button onClick={() => pickChannel(c)}><b>{c.number} · {c.name}</b>{c.genres[0] && <span>{c.genres[0]}</span>}</button></li>
              ))}
            </ul>
            <button className="recog-help-btn" onClick={() => setPicking(false)}>Annuler</button>
          </div>
        ) : (<>
          {msg && <p className="small hint-msg">{msg}</p>}
          {!q && (
            <div className="np-box">
              <a className="btn lime np-btn" href={RUN_URL}>Quelle chanson joue ?</a>
              {shortcutReady()
                ? <p className="small mute">Apple Music, SiriusXM, YouTube… · <a className="linkbtn" href={INSTALL_URL}>réinstaller</a></p>
                : <p className="small">Première fois : <a className="linkbtn" href={INSTALL_URL}>ajoute le raccourci</a> (il s'appelle « input », ne change pas son nom), puis reviens toucher le bouton.</p>}
            </div>
          )}
          {hasRelay && !q && (
            <div className="np-box">
              <button className="btn ghost" onClick={fromSxm} disabled={busy}>{phase === 'spotify' ? 'Je regarde…' : 'Ce qui joue sur SiriusXM'}</button>
              <p className="small mute">{chan ? <>Chaîne <b>{chan.number} · {chan.name}</b> · <button className="linkbtn" onClick={openPicker}>changer</button></> : 'Tu choisis ta chaîne une seule fois.'}</p>
              {apple && <button className="btn ghost" onClick={fromApple} disabled={busy}>Ce qui joue sur Apple Music</button>}
            </div>
          )}
          {hasRelay && !q && <div className="recog-or"><span>ou cherche</span></div>}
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
