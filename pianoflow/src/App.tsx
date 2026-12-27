import { useEffect, useRef, useState } from 'react';
import { Discover } from './screens/Discover';
import { Practice } from './screens/Practice';
import { Library } from './screens/Library';
import { Settings } from './screens/Settings';
import { Icon } from './components/ui';
import { Recognize } from './components/Recognize';
import { mountChordRush, type ChordRushApi } from './chordrush/engine';
import { pauseIfPlaying, usePlayerSync } from './lib/player';
import * as sp from './lib/spotify';
import { initCatalog } from './lib/store';

const TABS = [
  { id: 'discover', label: 'Découvrir', icon: 'compass' },
  { id: 'practice', label: 'Pratique', icon: 'piano' },
  { id: 'chords', label: 'Accords', icon: 'bolt' },
  { id: 'library', label: 'Mes chansons', icon: 'heart' },
  { id: 'settings', label: 'Réglages', icon: 'gear' }
];

export default function App() {
  const [tab, setTab] = useState(() => sessionStorage.getItem('pf.tab') || 'discover');
  const [toast, setToast] = useState('');
  const [, bump] = useState(0);
  const [recog, setRecog] = useState(false);
  const crRoot = useRef<HTMLDivElement>(null);
  const cr = useRef<ChordRushApi | null>(null);
  usePlayerSync();

  const go = (t: string) => { setTab(t); sessionStorage.setItem('pf.tab', t); window.scrollTo({ top: 0 }); };

  useEffect(() => { initCatalog(); }, []);
  useEffect(() => {
    sp.handleRedirect().then(r => {
      if (!r) return;
      if (r === 'ok') { setToast('Spotify connecté !'); go('discover'); } else setToast(r);
      bump(x => x + 1);
    });
  }, []);
  useEffect(() => { if (toast) { const t = setTimeout(() => setToast(''), 3500); return () => clearTimeout(t); } }, [toast]);
  useEffect(() => {
    if (!crRoot.current) return;
    cr.current = mountChordRush(crRoot.current, { onMicGame: pauseIfPlaying });
    return () => cr.current?.destroy();
  }, []);

  const train = (chords: string[], title: string) => {
    if (!chords.length) { setToast('Aucun accord reconnu dans cette feuille.'); return; }
    go('chords');
    setTimeout(() => cr.current?.loadSong(chords, title), 0);
  };

  return (
    <>
      <div className="bg" /><div className="grid" />
      <header className="apphead">
        <h1 className="logo sm">PIANO<span>FLOW</span></h1>
        <div className="headr">
          {sp.isConnected() ? <span className="sp-on"><Icon n="spotify" size={16} /> Spotify</span> : <button className="btn ghost sm" onClick={() => go('settings')}>Connecter Spotify</button>}
          <button className="iconbtn recog-btn" onClick={() => setRecog(true)} aria-label="Reconnaître une chanson" title="Reconnaître une chanson"><Icon n="mic" size={22} /></button>
        </div>
      </header>
      <main className="wrap app">
        {tab === 'discover' && <Discover go={go} />}
        {tab === 'practice' && <Practice go={go} train={train} />}
        {tab === 'library' && <Library go={go} />}
        {tab === 'settings' && <Settings onChange={() => bump(x => x + 1)} />}
        <div ref={crRoot} className="cr-root" hidden={tab !== 'chords'} />
      </main>
      <nav className="tabbar">
        {TABS.map(t => (
          <button key={t.id} className={'tabbtn' + (tab === t.id ? ' on' : '')} onClick={() => go(t.id)} aria-current={tab === t.id ? 'page' : undefined}>
            <Icon n={t.icon} size={24} /><span>{t.label}</span>
          </button>
        ))}
      </nav>
      {recog && <Recognize onClose={() => setRecog(false)} go={go} />}
      {toast && <div className="toast app-toast">{toast}</div>}
    </>
  );
}
