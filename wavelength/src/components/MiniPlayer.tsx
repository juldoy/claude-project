import { AnimatePresence, motion } from 'framer-motion';
import { ExternalLink, Pause, Play, SkipForward, X } from 'lucide-react';
import { spotifyLink } from '../lib/actions';
import { pause, seek, togglePlay } from '../lib/player';
import { useStore } from '../store/useStore';
import { Cover } from './Cover';
import { usePlayback } from './usePlayback';

const fmt = (ms: number) => `${Math.floor(ms / 60000)}:${String(Math.floor((ms % 60000) / 1000)).padStart(2, '0')}`;

function Equalizer({ active }: { active: boolean }) {
  return (
    <div className="flex h-5 items-end gap-[3px]">
      {[0.9, 0.5, 1, 0.7].map((h, i) => (
        <motion.span
          key={i}
          className="w-[3px] rounded-full bg-gradient-to-t from-pink-500 to-cyan-300"
          animate={active ? { height: ['20%', `${h * 100}%`, '35%', `${h * 80}%`, '20%'] } : { height: '20%' }}
          transition={{ duration: 1 + i * 0.15, repeat: Infinity, ease: 'easeInOut' }}
        />
      ))}
    </div>
  );
}

export function MiniPlayer() {
  const { nowPlaying: s, play, me, view, skip } = useStore();
  const { isPlaying, position, duration, sdk, uri } = usePlayback();
  const sdkActive = sdk && s?.track && uri === s.track.uri;

  return (
    <AnimatePresence>
      {s && (
        <motion.div
          initial={{ y: 140, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: 140, opacity: 0 }}
          transition={{ type: 'spring', stiffness: 220, damping: 26 }}
          className="fixed inset-x-3 bottom-3 z-40 mx-auto max-w-3xl pb-[env(safe-area-inset-bottom)]"
        >
          <div className="glass overflow-hidden rounded-3xl bg-black/50 shadow-[0_20px_60px_-10px_rgba(0,0,0,0.9)]">
            {sdkActive || !s.track ? (
              <div className="flex items-center gap-3 p-3">
                <Cover s={s} className="h-12 w-12 shrink-0 rounded-xl" />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <Equalizer active={Boolean(sdkActive && isPlaying)} />
                    <p className="truncate text-sm font-semibold">{s.track?.name ?? s.title}</p>
                  </div>
                  <p className="truncate text-xs text-white/60">
                    {s.track
                      ? s.track.artists
                      : me
                        ? 'Introuvable sur Spotify — essaie « Ouvrir dans Spotify »'
                        : 'Connecte Spotify pour écouter ici'}
                  </p>
                </div>
                {sdkActive ? (
                  <button onClick={() => togglePlay()} className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-white text-black transition hover:scale-110" aria-label={isPlaying ? 'Pause' : 'Lecture'}>
                    {isPlaying ? <Pause className="h-5 w-5 fill-black" /> : <Play className="ml-0.5 h-5 w-5 fill-black" />}
                  </button>
                ) : (
                  <a href={spotifyLink(s)} target="_blank" rel="noreferrer" className="flex shrink-0 items-center gap-1.5 rounded-full bg-[#1DB954] px-3 py-2 text-xs font-bold text-black">
                    <ExternalLink className="h-3.5 w-3.5" /> Spotify
                  </a>
                )}
{view === 'discover' && (
                  <button onClick={skip} className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-white/10 transition hover:scale-110 hover:bg-white/20" aria-label="Chanson suivante" title="Chanson suivante">
                    <SkipForward className="h-5 w-5 fill-white" />
                  </button>
                )}
                <button onClick={() => (pause(), play(null))} className="grid h-9 w-9 shrink-0 place-items-center rounded-full text-white/60 hover:bg-white/10 hover:text-white" aria-label="Fermer">
                  <X className="h-4 w-4" />
                </button>
              </div>
            ) : (
              // Pas de Web Playback (compte gratuit, navigateur non compatible…) : lecteur intégré Spotify.
              <div className="flex items-center gap-2 pr-2">
                <iframe
                  key={s.track.id}
                  title={`Lecteur Spotify : ${s.track.name}`}
                  src={`https://open.spotify.com/embed/track/${s.track.id}?utm_source=wavelength&theme=0`}
                  className="block h-[80px] min-w-0 flex-1"
                  allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"
                  loading="lazy"
                />
                {view === 'discover' && (
                  <button onClick={skip} className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-white text-black transition hover:scale-110" aria-label="Chanson suivante" title="Chanson suivante">
                    <SkipForward className="h-5 w-5 fill-black" />
                  </button>
                )}
                <button onClick={() => play(null)} className="grid h-9 w-9 shrink-0 place-items-center rounded-full text-white/60 hover:bg-white/10 hover:text-white" aria-label="Fermer">
                  <X className="h-4 w-4" />
                </button>
              </div>
            )}
            {sdkActive && duration > 0 && (
              <div className="flex items-center gap-2 px-4 pb-3 text-[10px] text-white/50 tabular-nums">
                <span>{fmt(position)}</span>
                <div
                  className="group relative h-1.5 flex-1 cursor-pointer rounded-full bg-white/15"
                  onClick={(e) => {
                    const r = e.currentTarget.getBoundingClientRect();
                    seek(((e.clientX - r.left) / r.width) * duration);
                  }}
                >
                  <div className="absolute inset-y-0 left-0 rounded-full bg-gradient-to-r from-pink-500 to-cyan-300" style={{ width: `${(position / duration) * 100}%` }} />
                </div>
                <span>{fmt(duration)}</span>
              </div>
            )}
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
