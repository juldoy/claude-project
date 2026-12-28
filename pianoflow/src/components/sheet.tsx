import { useEffect, useMemo, useRef } from 'react';
import { parseChordPro } from '../lib/chordpro';
import { lineAt, type Lyrics } from '../lib/lyrics';
import { positionNow, useTicker } from '../lib/player';

export function ChordSheet({ src, transpose, size = 1 }: { src: string; transpose: number; size?: number }) {
  const lines = useMemo(() => parseChordPro(src, transpose), [src, transpose]);
  return (
    <div className="sheet" style={{ fontSize: `${size}em` }}>
      {lines.map((l, i) =>
        l.kind === 'section' ? <div key={i} className="sheet-sec">{l.label}</div>
          : l.kind === 'empty' ? <div key={i} className="sheet-gap" />
            : <div key={i} className="sheet-line">{l.segs.map((s, j) => (
              <span key={j} className={'cseg' + (s.chord ? ' has' : '')}>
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
    const b = box.current;
    if (!el || !b) return;
    // position de la ligne DANS la boîte des paroles (offsetTop dépend d'un autre parent)
    const y = el.getBoundingClientRect().top - b.getBoundingClientRect().top + b.scrollTop;
    b.scrollTo({ top: Math.max(0, y - b.clientHeight / 3), behavior: 'smooth' });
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
