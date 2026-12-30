import { useState } from 'react';
import * as sp from '../lib/spotify';
import { RecognizeError, findInCatalog, hitToTrack, listenAndIdentify, trackToSong } from '../lib/recognize';
import { findTabUrl } from '../lib/ugtab';
import { addCustom, allSongs, getState, openSong } from '../lib/store';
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
  const showHit = async (t: sp.Track) => {
    setPhase('tab');
    await Promise.race([findTabUrl(t.artist, t.name), new Promise(r => setTimeout(r, 15000))]);
    setTrack(t); setPhase('idle');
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
            <button className="recog-help-btn" onClick={() => { setTrack(null); setMsg(''); }}>Trouver une autre chanson</button>
          </div>
        ) : (<>
          {msg && <p className="small hint-msg">{msg}</p>}
            <div className="np-box">
              <a className="btn lime np-btn" href={RUN_URL}>Quelle chanson joue ?</a>
              {shortcutReady()
                ? <p className="small mute">Fonctionne avec tes apps de musique · <a className="linkbtn" href={INSTALL_URL}>réinstaller</a></p>
                : <p className="small">Première fois : <a className="linkbtn" href={INSTALL_URL}>ajoute le raccourci</a> (il s'appelle « input », ne change pas son nom), puis reviens toucher le bouton.</p>}
            </div>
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
      </div>
    </Modal>
  );
}
