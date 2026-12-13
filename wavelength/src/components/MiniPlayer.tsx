import { AnimatePresence, motion } from 'framer-motion';
import { ExternalLink, Heart, Mic2, Pause, Play, SkipForward, X } from 'lucide-react';
import { playSuggestion, spotifyLink, toggleLike } from '../lib/actions';
import { pause, seek, togglePlay } from '../lib/player';
import { useStore } from '../store/useStore';
import { Cover } from './Cover';
import { usePlayback } from './usePlayback';

const fmt = (ms: number) => `${Math.floor(ms / 60000)}:${String(Math.floor((ms % 60000) / 1000)).padStart(2, '0')}`;

export function Equalizer({ active }: { active: boolean }) {
  return (
    <div className="flex h-4 shrink-0 items-end gap-[3px]">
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

const side = 'grid h-14 w-14 shrink-0 place-items-center rounded-full transition hover:scale-110 active:scale-90';

/** Lecteur unique, collé en bas : toutes les commandes de lecture sont ici. */
export function MiniPlayer() {
  const { nowPlaying, current, play, me, view, skip, liked, showLyrics } = useStore();
  const { isPlaying, position, duration, sdk, uri } = usePlayback();
  const onDiscover = view === 'discover';
  const s = (onDiscover ? current : null) ?? nowPlaying;
  if (!s) return <AnimatePresence />;

  const isLoaded = nowPlaying?.key === s.key;
  const sdkActive = Boolean(sdk && s.track && uri === s.track.uri);
  const playing = sdkActive && isPlaying;
  const embed = isLoaded && me && s.track && !sdk; // compte sans Web Playback : lecteur Spotify intégré
  const isLiked = liked.includes(s.key);

  const onPlay = () => {
    if (sdkActive) togglePlay();
    else playSuggestion(s);
  };

  return (
    <AnimatePresence>
      <motion.div
        key="player"
        initial={{ y: 160, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        exit={{ y: 160, opacity: 0 }}
        transition={{ type: 'spring', stiffness: 220, damping: 26 }}
        className="fixed inset-x-3 bottom-3 z-40 mx-auto max-w-xl pb-[env(safe-area-inset-bottom)]"
      >
        <div className="glass overflow-hidden rounded-[1.75rem] bg-black/55 shadow-[0_20px_60px_-10px_rgba(0,0,0,0.9)]">
          {embed ? (
            <iframe
              key={s.track!.id}
              title={`Lecteur Spotify : ${s.track!.name}`}
              src={`https://open.spotify.com/embed/track/${s.track!.id}?utm_source=wavelength&theme=0`}
              className="block h-[80px] w-full"
              allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"
              loading="lazy"
            />
          ) : (
            <div className="flex items-center gap-3 px-4 pt-3.5">
              <Cover s={s} className="h-12 w-12 shrink-0 rounded-xl" />
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <Equalizer active={playing} />
                  <p className="truncate font-semibold">{s.track?.name ?? s.title}</p>
                </div>
                <p className="truncate text-sm text-white/60">{s.track?.artists ?? s.artist}</p>
              </div>
              {!onDiscover && (
                <button onClick={() => (pause(), play(null))} className="grid h-10 w-10 shrink-0 place-items-center rounded-full text-white/60 hover:bg-white/10 hover:text-white" aria-label="Fermer">
                  <X className="h-5 w-5" />
                </button>
              )}
            </div>
          )}

          {sdkActive && duration > 0 && (
            <div className="flex items-center gap-2 px-4 pt-3 text-[11px] text-white/50 tabular-nums">
              <span className="w-8">{fmt(position)}</span>
              <div
                className="relative h-2 flex-1 cursor-pointer rounded-full bg-white/15"
                onClick={(e) => {
                  const r = e.currentTarget.getBoundingClientRect();
                  seek(((e.clientX - r.left) / r.width) * duration);
                }}
              >
                <div className="absolute inset-y-0 left-0 rounded-full bg-gradient-to-r from-pink-500 to-cyan-300" style={{ width: `${(position / duration) * 100}%` }} />
              </div>
              <span className="w-8 text-right">{fmt(duration)}</span>
            </div>
          )}

          <div className="flex items-center justify-center gap-4 px-4 pt-2.5 pb-3.5 sm:gap-7">
            <button onClick={() => showLyrics(s)} className={`${side} bg-white/10`} aria-label="Paroles" title="Paroles (P)">
              <Mic2 className="h-6 w-6" />
            </button>
            <button onClick={() => toggleLike(s)} className={`${side} ${isLiked ? 'bg-emerald-500/25 text-emerald-300' : 'bg-white/10 text-white'}`} aria-label="J’adore" title="J’adore (L)">
              <motion.span key={String(isLiked)} initial={{ scale: 0.4 }} animate={{ scale: 1 }} transition={{ type: 'spring', stiffness: 500, damping: 12 }}>
                <Heart className={`h-6 w-6 ${isLiked ? 'fill-emerald-300' : ''}`} strokeWidth={2.4} />
              </motion.span>
            </button>

            {me && s.track && !embed ? (
              <button onClick={onPlay} className="grid h-[72px] w-[72px] shrink-0 place-items-center rounded-full bg-white text-black shadow-[0_10px_30px_-8px_rgba(255,255,255,0.6)] transition hover:scale-105 active:scale-90" aria-label={playing ? 'Pause' : 'Écouter'}>
                {playing ? <Pause className="h-8 w-8 fill-black" /> : <Play className="ml-1 h-8 w-8 fill-black" />}
              </button>
            ) : !embed ? (
              <a href={spotifyLink(s)} target="_blank" rel="noreferrer" className="grid h-[72px] w-[72px] shrink-0 place-items-center rounded-full bg-white text-black transition hover:scale-105" aria-label="Écouter sur Spotify" title={me ? 'Écouter sur Spotify' : 'Connecte Spotify pour écouter ici'}>
                <Play className="ml-1 h-8 w-8 fill-black" />
              </a>
            ) : null}

            {onDiscover ? (
              <button onClick={skip} className={`${side} bg-white/10`} aria-label="Chanson suivante" title="Chanson suivante (→)">
                <SkipForward className="h-6 w-6 fill-white" />
              </button>
            ) : (
              <a href={spotifyLink(s)} target="_blank" rel="noreferrer" className={`${side} bg-[#1DB954] text-black`} aria-label="Ouvrir dans Spotify">
                <ExternalLink className="h-6 w-6" />
              </a>
            )}
          </div>
        </div>
      </motion.div>
    </AnimatePresence>
  );
}
