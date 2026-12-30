import { useEffect, useRef, useState } from 'react';
import { Discover } from './screens/Discover';
import { Practice } from './screens/Practice';
import { Library } from './screens/Library';
import { Settings } from './screens/Settings';
import { Icon } from './components/ui';
import { Recognize, bare, openTrack } from './components/Recognize';
import { takeShazamHit } from './lib/nowsong';
import { ChordsHub, type CrPanel } from './components/ChordsHub';
import { sheetChords } from './lib/chordpro';
import { mountChordRush, type ChordRushApi } from './chordrush/engine';
import { pauseIfPlaying, usePlayerSync } from './lib/player';
import * as sp from './lib/spotify';
import { initCatalog, songById, useApp } from './lib/store';

const TABS = [
  { id: 'discover', label: 'Découvrir', icon: 'compass' },
  { id: 'practice', label: 'Pratique', icon: 'piano' },
  { id: 'chords', label: 'Accords', icon: 'bolt' },
  { id: 'library', label: 'Mes chansons', icon: 'heart' },
  { id: 'settings', label: 'Réglages', icon: 'gear' }
];

const shazamHit = takeShazamHit();
localStorage.removeItem('pianoflow.sxm'); // ancienne chaîne SiriusXM mémorisée

export default function App() {
  const [tab, setTab] = useState(() => sessionStorage.getItem('pf.tab') || 'discover');
  const [toast, setToast] = useState('');
  const [, bump] = useState(0);
  const [recog, setRecog] = useState(false);
  const [crPanel, setCrPanel] = useState<CrPanel | null>(null);
  const [showInput, setShowInput] = useState(false);
  const crRoot = useRef<HTMLDivElement>(null);
  const cr = useRef<ChordRushApi | null>(null);
  usePlayerSync();

  const go = (t: string) => { setTab(t); sessionStorage.setItem('pf.tab', t); window.scrollTo({ top: 0 }); };

  useEffect(() => {
    const open = () => { if (shazamHit) { openTrack(bare(shazamHit.title, shazamHit.artist)); go('practice'); } };
    initCatalog().then(open, open);
    if (shazamHit === null) { setToast('Chanson non reconnue. Monte un peu le son et réessaie.'); setRecog(true); }
  }, []);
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
    go('chords'); setCrPanel('song');
    setTimeout(() => cr.current?.loadSong(chords, title), 0);
  };

  const app = useApp();
  const cur = songById(app, app.currentId);
  const curChords = cur && app.sheets[cur.id] ? sheetChords(app.sheets[cur.id], app.transpose[cur.id] || 0) : [];
  const inputLabel = (tab === 'chords' && crRoot.current?.querySelector('#inSeg .segb.on')?.textContent) || 'Micro';
  const pick = (p: CrPanel | 'mine') => {
    const root = crRoot.current;
    if (!root) return;
    if (p === 'mine') { if (cur && curChords.length) train(curChords, cur.title); return; }
    setCrPanel(p);
    const t = p === 'weak' ? 'ex' : p;
    (root.querySelector(`[data-tab="${t}"]`) as HTMLButtonElement | null)?.click();
    if (p === 'weak') (root.querySelector('#goWeak') as HTMLButtonElement | null)?.click();
    window.scrollTo({ top: 0 });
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
        <div className={'chords-wrap ' + (crPanel ? 'panel' : 'hub-on') + (showInput ? ' inp' : '')} hidden={tab !== 'chords'}>
          {!crPanel && <ChordsHub song={cur && curChords.length ? { title: cur.title, chords: curChords } : null} input={inputLabel} onPick={pick} onChangeInput={() => setShowInput(v => !v)} />}
          {crPanel && <div className="hub-bar"><button className="btn ghost sm hub-back" onClick={() => { setCrPanel(null); window.scrollTo({ top: 0 }); }}>← Exercices</button><button className="linkbtn" onClick={() => setShowInput(v => !v)}>Je joue avec : {inputLabel}</button></div>}
          <div ref={crRoot} className="cr-root" />
        </div>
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
