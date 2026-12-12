import { useEffect, useMemo, useRef, useState } from 'react';
import { normalizeSheet, parseChordPro } from '../lib/chordpro';
import { lineAt, type Lyrics } from '../lib/lyrics';
import { positionNow, useTicker } from '../lib/player';
import { Modal } from './ui';

export function ChordSheet({ src, transpose, size = 1 }: { src: string; transpose: number; size?: number }) {
  const lines = useMemo(() => parseChordPro(src, transpose), [src, transpose]);
  return (
    <div className="sheet" style={{ fontSize: `${size}em` }}>
      {lines.map((l, i) =>
        l.kind === 'section' ? <div key={i} className="sheet-sec">{l.label}</div>
          : l.kind === 'empty' ? <div key={i} className="sheet-gap" />
            : <div key={i} className="sheet-line">{l.segs.map((s, j) => (
              <span key={j} className={'seg' + (s.chord ? ' has' : '')}>
                <b>{s.chord || ' '}</b><span>{s.text || (s.chord ? ' ' : '')}</span>
              </span>))}</div>
      )}
    </div>
  );
}

export function LyricsView({ lyrics, trackActive }: { lyrics: Lyrics; trackActive: boolean }) {
  useTicker(300);
  const box = useRef<HTMLDivElement>(null);
  const synced = lyrics.synced;
  const idx = synced && trackActive ? lineAt(synced, positionNow() + 250) : -1;
  useEffect(() => {
    const el = box.current?.querySelector<HTMLElement>('.ly.on');
    if (el && box.current) box.current.scrollTo({ top: el.offsetTop - box.current.clientHeight / 2.6, behavior: 'smooth' });
  }, [idx]);
  if (lyrics.instrumental) return <p className="empty">Morceau instrumental : pas de paroles.</p>;
  return (
    <div className="lyrics" ref={box}>
      {synced ? synced.map((l, i) => <p key={i} className={'ly' + (i === idx ? ' on' : i < idx ? ' past' : '')}>{l.text || '♪'}</p>)
        : (lyrics.plain || '').split('\n').map((l, i) => <p key={i} className="ly plain">{l || ' '}</p>)}
      <small className="credit">Paroles : LRCLIB{synced ? ', synchronisées avec Spotify' : ''}</small>
    </div>
  );
}

export function SheetEditor({ initial, title, lyricsSeed, onSave, onClose }: { initial: string; title: string; lyricsSeed: string; onSave: (t: string) => void; onClose: () => void }) {
  const [txt, setTxt] = useState(initial);
  const [msg, setMsg] = useState('');
  const preview = useMemo(() => normalizeSheet(txt), [txt]);
  const paste = async () => {
    try { const t = await navigator.clipboard.readText(); if (t) { setTxt(t); setMsg('Collé. Le format Ultimate Guitar est converti automatiquement.'); } }
    catch { setMsg('Ton navigateur bloque le collage direct : appuie longuement dans la zone de texte, puis Coller.'); }
  };
  return (
    <Modal title={`Accords : ${title}`} onClose={onClose}>
      <p className="small">Colle la tab copiée depuis Ultimate Guitar (accords au-dessus des paroles) ou écris en ChordPro : <code>[C]Hello [G]world</code>. Sections : <code>{'{c: Refrain}'}</code>.</p>
      <div className="btnrow">
        <button className="btn cyan sm" onClick={paste}>Coller</button>
        {lyricsSeed && !txt.trim() && <button className="btn ghost sm" onClick={() => setTxt(lyricsSeed)}>Partir des paroles</button>}
        {txt && <button className="btn ghost sm" onClick={() => setTxt('')}>Effacer</button>}
      </div>
      {msg && <p className="small hint-msg">{msg}</p>}
      <textarea className="editor" value={txt} onChange={e => setTxt(e.target.value)} spellCheck={false} placeholder={'[Verse]\nC          G\nPremière ligne de paroles\nAm         F\nDeuxième ligne'} />
      {txt.trim() && <><div className="kicker" style={{ marginTop: 12 }}>Aperçu</div><div className="preview"><ChordSheet src={preview} transpose={0} size={0.85} /></div></>}
      <div className="btnrow end">
        <button className="btn ghost" onClick={onClose}>Annuler</button>
        <button className="btn lime" onClick={() => { onSave(preview); onClose(); }}>Sauvegarder</button>
      </div>
    </Modal>
  );
}
