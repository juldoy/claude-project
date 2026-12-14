import { useEffect, useRef, useState } from 'react';
import { fmtTime, ratioToMs } from '../lib/seekMath';

/** Barre de progression : clic ou glisser (souris et doigt) pour avancer dans la chanson. */
export function ProgressBar({ position, duration, onSeek }: { position: number; duration: number; onSeek: (ms: number) => void }) {
  const track = useRef<HTMLDivElement>(null);
  const [drag, setDrag] = useState<number | null>(null);
  // Position visée affichée tout de suite, en attendant que le lecteur confirme.
  const [pending, setPending] = useState<number | null>(null);

  useEffect(() => {
    if (pending === null) return;
    const t = setTimeout(() => setPending(null), 1500);
    return () => clearTimeout(t);
  }, [pending]);

  const shown = drag ?? (pending !== null && Math.abs(position - pending) > 1500 ? pending : position);
  const pct = duration ? Math.min(100, (shown / duration) * 100) : 0;

  const at = (x: number) => ratioToMs(x, track.current!.getBoundingClientRect(), duration);
  const commit = (ms: number) => {
    setPending(ms);
    onSeek(ms);
  };

  return (
    <div className="flex items-center gap-2 text-[11px] text-white/50 tabular-nums">
      <span className="w-8">{fmtTime(shown)}</span>
      <div
        ref={track}
        role="slider"
        tabIndex={0}
        aria-label="Position dans la chanson"
        aria-valuemin={0}
        aria-valuemax={Math.round(duration / 1000)}
        aria-valuenow={Math.round(shown / 1000)}
        aria-valuetext={fmtTime(shown)}
        className="group relative flex h-7 flex-1 cursor-pointer touch-none items-center outline-none"
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          setDrag(at(e.clientX));
        }}
        onPointerMove={(e) => drag !== null && setDrag(at(e.clientX))}
        onPointerUp={(e) => {
          if (drag === null) return;
          commit(at(e.clientX));
          setDrag(null);
        }}
        onPointerCancel={() => setDrag(null)}
        onKeyDown={(e) => {
          if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
          e.preventDefault();
          e.stopPropagation();
          commit(Math.min(duration, Math.max(0, shown + (e.key === 'ArrowRight' ? 5000 : -5000))));
        }}
      >
        <div className={`relative w-full overflow-hidden rounded-full bg-white/15 transition-[height] ${drag !== null ? 'h-2' : 'h-1.5 group-hover:h-2'}`}>
          <div className="absolute inset-y-0 left-0 rounded-full bg-gradient-to-r from-pink-500 to-cyan-300" style={{ width: `${pct}%` }} />
        </div>
        <div
          className={`pointer-events-none absolute top-1/2 h-4 w-4 -translate-x-1/2 -translate-y-1/2 rounded-full bg-white shadow-[0_0_12px_rgba(255,255,255,0.6)] transition-transform ${drag !== null ? 'scale-125' : 'scale-100'}`}
          style={{ left: `${pct}%` }}
        />
      </div>
      <span className="w-8 text-right">{fmtTime(duration)}</span>
    </div>
  );
}
