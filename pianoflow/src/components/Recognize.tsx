import { useState } from 'react';
import * as sp from '../lib/spotify';
import { RecognizeError, findInCatalog, hitToTrack, identify, recordClip, trackToSong, ugSearchUrl } from '../lib/recognize';
import { addCustom, allSongs, openSong, useApp } from '../lib/store';
import { Icon, Modal } from './ui';

const LISTEN_MS = 8000;

export function Recognize({ onClose, go }: { onClose: () => void; go: (t: string) => void }) {
  const s = useApp();
  const [track, setTrack] = useState<sp.Track | null>(null);
  const [msg, setMsg] = useState('');
  const [phase, setPhase] = useState<'idle' | 'listen' | 'search' | 'spotify'>('idle');
  const [left, setLeft] = useState(LISTEN_MS / 1000);
  const [limit, setLimit] = useState(false);

  const listen = async () => {
    setMsg(''); setTrack(null); setLimit(false); setLeft(LISTEN_MS / 1000); setPhase('listen');
    try {
      const clip = await recordClip(LISTEN_MS, setLeft);
      setPhase('search');
      const t = hitToTrack(await identify(clip));
      setTrack(t);
      window.open(ugSearchUrl(t.artist, t.name), '_blank', 'noopener');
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
          {phase === 'listen' ? <>J'écoute… <b>{left}</b></> : phase === 'search' ? 'Je cherche la chanson…' : 'Touche le micro pendant que la chanson joue'}
        </p>
        {msg && <p className="small hint-msg">{msg}</p>}
        {limit && <button className="btn ghost sm" onClick={() => { go('settings'); onClose(); setTimeout(() => document.getElementById('audd')?.scrollIntoView({ behavior: 'smooth' }), 50); }}>Ajouter mon jeton gratuit</button>}

        {track && (
          <div className="recog-hit">
            {track.imageSmall ? <img src={track.imageSmall} alt="" width={64} height={64} /> : <div className="recog-noimg"><Icon n="piano" size={28} /></div>}
            <div className="recog-meta"><b>{track.name}</b><span>{track.artist}</span></div>
            <a className="btn cyan recog-ug" href={ugSearchUrl(track.artist, track.name)} target="_blank" rel="noreferrer"><Icon n="guitar" size={18} /> Ultimate Guitar</a>
            <button className="btn lime sm recog-ug" onClick={() => practice(track)}><Icon n="piano" size={16} /> Pratiquer dans PianoFlow</button>
          </div>
        )}

        <div className="recog-or"><span>ou</span></div>
        <button className="btn ghost" onClick={fromSpotify} disabled={busy}>
          <Icon n="spotify" size={20} /> {phase === 'spotify' ? 'Recherche…' : 'Ce qui joue sur Spotify'}
        </button>
      </div>
    </Modal>
  );
}
