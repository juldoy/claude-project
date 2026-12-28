import { useEffect, useMemo, useRef } from 'react';
import { lineAtTime, parseChordPro } from '../lib/chordpro';
import { lineAt, type Lyrics } from '../lib/lyrics';
import { positionNow, useTicker } from '../lib/player';

let pausedUntil = 0;
const pauseFollow = () => { pausedUntil = Date.now() + 5000; };

/** Chord sheet. With `times` + `active`, highlights the line being played and keeps it in view. */
export function ChordSheet({ src, transpose, size = 1, times, active = false, follow = true }: { src: string; transpose: number; size?: number; times?: (number | undefined)[]; active?: boolean; follow?: boolean }) {
  const lines = useMemo(() => parseChordPro(src, transpose), [src, transpose]);
  useTicker(active ? 300 : 60000);
  const box = useRef<HTMLDivElement>(null);
  const cur = times && active ? lineAtTime(times, positionNow() + 300) : -1;
  useEffect(() => {
    addEventListener('touchmove', pauseFollow, { passive: true }); addEventListener('wheel', pauseFollow, { passive: true });
    return () => { removeEventListener('touchmove', pauseFollow); removeEventListener('wheel', pauseFollow); };
  }, []);
  useEffect(() => {
    if (cur < 0 || !follow || Date.now() < pausedUntil) return;
    const el = box.current?.querySelector<HTMLElement>('.sheet-line.on');
    if (!el) return;
    const stand = el.closest<HTMLElement>('.sheet-card.stand');
    const r = el.getBoundingClientRect();
    if (stand) {
      const sr = stand.getBoundingClientRect();
      stand.scrollTo({ top: Math.max(0, stand.scrollTop + r.top - sr.top - stand.clientHeight / 3), behavior: 'smooth' });
    } else {
      scrollTo({ top: Math.max(0, scrollY + r.top - innerHeight / 3), behavior: 'smooth' });
    }
  }, [cur, follow]);
  return (
    <div className="sheet" ref={box} style={{ fontSize: `${size}em` }}>
      {lines.map((l, i) =>
        l.kind === 'section' ? <div key={i} className="sheet-sec">{l.label}</div>
          : l.kind === 'empty' ? <div key={i} className="sheet-gap" />
            : <div key={i} className={'sheet-line' + (cur < 0 ? '' : i === cur ? ' on' : i < cur ? ' past' : '')}>{l.segs.map((s, j) => (
              <span key={j} className={'cseg' + (s.chord ? ' has' : '')}>
                <b>{s.chord || ' '}</b><span>{s.text || (s.chord ? ' ' : '')}</span>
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
