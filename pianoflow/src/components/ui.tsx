import { useEffect, useRef, useState, type ReactNode } from 'react';
import type { Song } from '../data/catalog';
import * as sp from '../lib/spotify';
import { ugSearchUrl } from '../lib/recognize';
import { useUgLink } from '../lib/ugtab';

const P: Record<string, ReactNode> = {
  compass: <><circle cx="12" cy="12" r="9" /><path d="M15.5 8.5l-2 5-5 2 2-5z" /></>,
  piano: <><rect x="3" y="4" width="18" height="16" rx="2" /><path d="M8 4v10M12 4v16M16 4v10M8 14v6M16 14v6" /></>,
  bolt: <path d="M13 2L4 14h7l-1 8 9-12h-7z" />,
  heart: <path d="M12 21s-7.5-4.6-9.5-9.2C1 8 3.5 4.5 7 4.5c2 0 3.6 1.1 5 3 1.4-1.9 3-3 5-3 3.5 0 6 3.5 4.5 7.3C19.5 16.4 12 21 12 21z" />,
  gear: <><circle cx="12" cy="12" r="3.2" /><path d="M12 2.5v3M12 18.5v3M21.5 12h-3M5.5 12h-3M18.7 5.3l-2.1 2.1M7.4 16.6l-2.1 2.1M18.7 18.7l-2.1-2.1M7.4 7.4L5.3 5.3" /></>,
  play: <path d="M7 4.5v15l13-7.5z" fill="currentColor" stroke="none" />,
  pause: <><rect x="6" y="4.5" width="4" height="15" rx="1" fill="currentColor" stroke="none" /><rect x="14" y="4.5" width="4" height="15" rx="1" fill="currentColor" stroke="none" /></>,
  back10: <><path d="M4 12a8 8 0 1 0 2.3-5.6L4 8.7" /><path d="M4 3.5v5.2h5.2" /><text x="12" y="15.5" fontSize="7" textAnchor="middle" fill="currentColor" stroke="none" fontWeight="700">10</text></>,
  fwd10: <><path d="M20 12a8 8 0 1 1-2.3-5.6L20 8.7" /><path d="M20 3.5v5.2h-5.2" /><text x="12" y="15.5" fontSize="7" textAnchor="middle" fill="currentColor" stroke="none" fontWeight="700">10</text></>,
  loop: <><path d="M17 2l3 3-3 3" /><path d="M4 11V9a4 4 0 0 1 4-4h12" /><path d="M7 22l-3-3 3-3" /><path d="M20 13v2a4 4 0 0 1-4 4H4" /></>,
  dice: <><rect x="3.5" y="3.5" width="17" height="17" rx="4" /><circle cx="8.5" cy="8.5" r="1.3" fill="currentColor" /><circle cx="15.5" cy="15.5" r="1.3" fill="currentColor" /><circle cx="12" cy="12" r="1.3" fill="currentColor" /></>,
  search: <><circle cx="11" cy="11" r="7" /><path d="M20.5 20.5L16 16" /></>,
  edit: <><path d="M4 20h4L19 9l-4-4L4 16z" /><path d="M14 6l4 4" /></>,
  expand: <path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" />,
  close: <path d="M5 5l14 14M19 5L5 19" />,
  star: <path d="M12 2.8l2.8 6 6.5.6-4.9 4.4 1.5 6.4L12 16.9l-5.9 3.3 1.5-6.4-4.9-4.4 6.5-.6z" fill="currentColor" stroke="none" />,
  guitar: <><path d="M14 10l6-6M18 2l4 4" /><path d="M10.5 8.5a4 4 0 0 0-5.7 1.3 3 3 0 0 1-2 2.6 3.6 3.6 0 0 0 0 5.8l3 3a3.6 3.6 0 0 0 5.8 0 3 3 0 0 1 2.6-2 4 4 0 0 0 1.3-5.7z" /><circle cx="9.5" cy="14.5" r="1.4" /></>,
  plus: <path d="M12 5v14M5 12h14" />,
  check: <path d="M4.5 12.5l5 5 10-11" />,
  spotify: <><circle cx="12" cy="12" r="10" fill="currentColor" stroke="none" /><path d="M6.8 9.3c3.6-1.1 7.6-.8 10.6 1M7.4 12.4c3-.8 6.2-.5 8.7.9M8 15.3c2.4-.6 4.7-.4 6.7.7" stroke="#09061a" strokeWidth="1.7" /></>,
  mic: <><rect x="9" y="3" width="6" height="11" rx="3" /><path d="M5 11a7 7 0 0 0 14 0M12 18v3" /></>,
  minus: <path d="M5 12h14" />
};

export function Icon({ n, size = 22 }: { n: keyof typeof P | string; size?: number }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{P[n]}</svg>;
}

export function Chip({ on, onClick, children }: { on?: boolean; onClick: () => void; children: ReactNode }) {
  return <button className={'chip' + (on ? ' on' : '')} onClick={onClick} aria-pressed={!!on}>{children}</button>;
}

export function Stars({ n }: { n: number }) {
  return <span className="stars-sm" aria-label={`Difficulté ${n} sur 5`}>{[1, 2, 3, 4, 5].map(i => <span key={i} className={i <= n ? 'on' : ''}><Icon n="star" size={12} /></span>)}</span>;
}

const hue = (s: string) => { let h = 0; for (const c of s) h = (h * 31 + c.charCodeAt(0)) % 360; return h; };

// Serialized queue so a long list of covers doesn't flood the Spotify API.
let queue: Promise<unknown> = Promise.resolve();
const enqueue = <T,>(fn: () => Promise<T>) => { const r = queue.then(fn, fn); queue = r.catch(() => {}).then(() => new Promise(res => setTimeout(res, 120))); return r; };

export { ugSearchUrl };
export function Cover({ song, big }: { song: Song; big?: boolean }) {
  const cached = sp.cachedTrack(song.id);
  const [img, setImg] = useState<string>(cached ? (big ? cached.image : cached.imageSmall) : '');
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (img || !sp.isConnected() || !ref.current) return;
    let dead = false;
    const io = new IntersectionObserver(es => {
      if (!es[0].isIntersecting) return;
      io.disconnect();
      enqueue(() => sp.findTrack(song.id, song.title, song.artist)).then(t => { if (!dead && t) setImg(big ? t.image : t.imageSmall); }).catch(() => {});
    }, { rootMargin: '200px' });
    io.observe(ref.current);
    return () => { dead = true; io.disconnect(); };
  }, [song.id, img, big]);
  const h = hue(song.artist);
  return (
    <div ref={ref} className={'cover' + (big ? ' big' : '')} style={{ background: `linear-gradient(135deg, hsl(${h} 90% 55%), hsl(${(h + 70) % 360} 80% 35%))` }}>
      {img ? <img src={img} alt="" loading="lazy" /> : <span>{song.title.slice(0, 1)}</span>}
    </div>
  );
}

export function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  useEffect(() => { const k = (e: KeyboardEvent) => e.key === 'Escape' && onClose(); addEventListener('keydown', k); return () => removeEventListener('keydown', k); }, [onClose]);
  return (
    <div className="modal-bg" onClick={onClose}>
      <div className="card modal" role="dialog" aria-label={title} onClick={e => e.stopPropagation()}>
        <div className="row"><h2>{title}</h2><button className="iconbtn" onClick={onClose} aria-label="Fermer"><Icon n="close" /></button></div>
        {children}
      </div>
    </div>
  );
}


/** Ultimate Guitar button: opens the UG app directly on the chord sheet when found. */
export function UgLink({ artist, title, label = 'Ultimate Guitar', className = 'btn ghost sm', size = 16 }: { artist: string; title: string; label?: string; className?: string; size?: number }) {
  const { href, direct, loading } = useUgLink(artist, title);
  return (
    <a className={className} href={href} target="_blank" rel="noreferrer" title={direct ? 'Ouvre la partition dans l\'app Ultimate Guitar' : 'Recherche sur Ultimate Guitar'}>
      <Icon n="guitar" size={size} /> {label}{loading ? ' …' : ''}
    </a>
  );
}
