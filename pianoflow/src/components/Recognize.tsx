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
  const [help, setHelp] = useState(false);
  const [pasteBox, setPasteBox] = useState(false);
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

  const fromText = async (txt: string) => {
    const hit = parseShareText(txt);
    if (!hit) { setMsg("Je n'ai pas trouvé de titre dans ce texte. Dans Shazam : Partager → Copier, puis réessaie."); setPasteBox(true); return; }
    setMsg(''); setPasteBox(false); setHelp(false);
    await showHit(bare(hit.title, hit.artist));
  };

  const pasteShazam = async () => {
    setMsg(''); setTrack(null);
    try { await fromText(await navigator.clipboard.readText()); }
    catch { setPasteBox(true); setMsg('Touche le champ ci-dessous, puis « Coller ».'); }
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
    <Modal title="Reconnaître" onClose={onClose}>
      <div className="recog">
        <button className={'recog-mic' + (phase === 'listen' ? ' on' : '')} onClick={listen} disabled={busy} aria-label="Écouter la chanson">
          <Icon n="mic" size={54} />
        </button>
        <p className="recog-status">
          {phase === 'listen' ? (stage === 0 ? <>J'écoute… <b>{sec}</b> s</> : <>J'écoute encore… <b>{sec}</b> s</>) : phase === 'search' ? 'Je cherche la chanson…' : phase === 'tab' ? 'Je trouve les accords…' : 'Touche le micro pendant que la chanson joue'}
        </p>
        {msg && <p className="small hint-msg">{msg}</p>}
        {limit && <button className="btn ghost sm" onClick={() => { go('settings'); onClose(); setTimeout(() => document.getElementById('audd')?.scrollIntoView({ behavior: 'smooth' }), 50); }}>Ajouter mon jeton gratuit</button>}

        {track && (
          <div className="recog-hit">
            {track.imageSmall ? <img src={track.imageSmall} alt="" width={64} height={64} /> : <div className="recog-noimg"><Icon n="piano" size={28} /></div>}
            <div className="recog-meta"><b>{track.name}</b><span>{track.artist}</span></div>
            <button className="btn lime recog-ug" onClick={() => practice(track)}><Icon n="piano" size={18} /> Voir les accords</button>
            <UgLink artist={track.artist} title={track.name} label="Ouvrir dans l'app UG" className="btn ghost sm recog-ug" />
          </div>
        )}

        <button className="recog-help-btn" onClick={() => setHelp(h => !h)}>La musique joue sur cet iPhone ?</button>
        {help && (
          <div className="recog-help">
            <p className="small">Le micro ne peut pas entendre le son de ton propre iPhone (iOS coupe la musique). Utilise le Shazam intégré, il entend tout et la musique continue :</p>
            <ol>
              <li>Glisse du coin en haut à droite → <b>Centre de contrôle</b> → touche <b>Shazam</b> <span className="mute">(logo S)</span>.</li>
              <li>Touche le résultat → <b>Partager</b> → <b>Copier</b>.</li>
              <li>Reviens ici et touche :</li>
            </ol>
            <button className="btn lime" onClick={pasteShazam} disabled={busy}>Coller le résultat Shazam</button>
            <p className="small mute">Pas de bouton Shazam ? Réglages → Centre de contrôle → ajoute « Reconnaissance de musique ».</p>
          </div>
        )}
        {pasteBox && <textarea className="recog-paste" rows={2} placeholder="Colle ici le texte copié de Shazam" onPaste={e => { const t = e.clipboardData.getData('text'); if (t) { e.preventDefault(); fromText(t); } }} onChange={e => e.target.value.length > 8 && fromText(e.target.value)} />}

        <div className="recog-or"><span>ou tape le titre</span></div>
        {hasRelay ? (
          <div className="recog-search">
            <input type="search" placeholder="Titre ou artiste" value={q} onChange={e => setQ(e.target.value)} enterKeyHint="search" />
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

        <div className="recog-or"><span>ou</span></div>
        <button className="btn ghost" onClick={fromSpotify} disabled={busy}>
          <Icon n="spotify" size={20} /> {phase === 'spotify' ? 'Recherche…' : 'Ce qui joue sur Spotify'}
        </button>
      </div>
    </Modal>
  );
}
