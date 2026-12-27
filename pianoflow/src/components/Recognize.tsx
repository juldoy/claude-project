import { useState } from 'react';
import * as sp from '../lib/spotify';
import { findInCatalog, shortcutUrl, trackToSong, ugSearchUrl } from '../lib/recognize';
import { addCustom, allSongs, openSong, useApp } from '../lib/store';
import { Icon, Modal } from './ui';

export function Recognize({ onClose, go }: { onClose: () => void; go: (t: string) => void }) {
  const s = useApp();
  const [track, setTrack] = useState<sp.Track | null>(null);
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);

  const fromSpotify = async () => {
    if (!sp.isConnected()) { setMsg('Connecte Spotify dans Réglages pour utiliser cette option.'); return; }
    setBusy(true); setMsg('');
    try {
      const t = await sp.nowPlaying();
      setTrack(t);
      if (!t) setMsg('Rien ne joue sur Spotify en ce moment.');
    } catch (e) { setMsg((e as Error).message); }
    setBusy(false);
  };

  const practice = (t: sp.Track) => {
    let song = findInCatalog(t, allSongs(s));
    if (!song) { song = trackToSong(t); addCustom(song); }
    sp.cacheTrack(song.id, t);
    openSong(song.id); go('practice'); onClose();
  };

  return (
    <Modal title="Reconnaître" onClose={onClose}>
      <div className="recog">
        <a className="btn pink big recog-main" href={shortcutUrl()}>
          <Icon n="mic" size={22} /> Écouter avec Shazam
        </a>
        <p className="small muted">Lance ton raccourci iPhone : il écoute la musique autour de toi et ouvre directement les accords dans Ultimate Guitar.{' '}
          <button className="linkbtn" onClick={() => { go('settings'); onClose(); setTimeout(() => document.getElementById('shazam')?.scrollIntoView({ behavior: 'smooth' }), 50); }}>Créer le raccourci</button>
        </p>

        <div className="recog-or"><span>ou</span></div>

        <button className="btn ghost" onClick={fromSpotify} disabled={busy}>
          <Icon n="spotify" size={20} /> {busy ? 'Recherche…' : 'Ce qui joue sur Spotify'}
        </button>
        {msg && <p className="small hint-msg">{msg}</p>}
        {track && (
          <div className="recog-hit">
            {track.imageSmall && <img src={track.imageSmall} alt="" width={64} height={64} />}
            <div className="recog-meta"><b>{track.name}</b><span>{track.artist}</span></div>
            <div className="btnrow">
              <a className="btn cyan sm" href={ugSearchUrl(track.artist, track.name)} target="_blank" rel="noreferrer"><Icon n="guitar" size={16} /> Ultimate Guitar</a>
              <button className="btn lime sm" onClick={() => practice(track)}><Icon n="piano" size={16} /> Pratiquer</button>
            </div>
          </div>
        )}
      </div>
    </Modal>
  );
}
