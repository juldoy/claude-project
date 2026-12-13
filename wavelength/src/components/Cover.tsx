import { Music2 } from 'lucide-react';
import { hashColors } from '../lib/color';
import type { Suggestion } from '../store/useStore';

/** Pochette Spotify, ou pochette générée si la piste n'est pas résolue. */
export function Cover({ s, className = '' }: { s: Suggestion; className?: string }) {
  if (s.track?.image)
    return <img src={s.track.image} alt={`Pochette de ${s.title}`} className={`object-cover ${className}`} draggable={false} />;
  const [a, b] = hashColors(s.key);
  return (
    <div className={`relative grid place-items-center overflow-hidden ${className}`} style={{ background: `linear-gradient(135deg, ${a}, ${b})` }}>
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_30%_20%,rgb(255_255_255/0.35),transparent_55%)]" />
      <div className="relative flex flex-col items-center gap-2 p-4 text-center">
        <Music2 className="h-1/4 w-1/4 min-h-5 min-w-5 opacity-80" />
        {s.year && <span className="font-display text-[clamp(0.7rem,4cqw,2.5rem)] font-extrabold opacity-90">{s.year}</span>}
      </div>
    </div>
  );
}
