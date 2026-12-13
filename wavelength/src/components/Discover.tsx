import { AnimatePresence, motion, useMotionValue, useTransform, type PanInfo } from 'framer-motion';
import { ArrowLeft, ExternalLink, Heart, ListPlus, Loader2, Pause, Play, RotateCcw, Shuffle, SkipForward } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { addToWavelengthPlaylist, playSuggestion, spotifyLink, toggleLike } from '../lib/actions';
import { extractColors, hashColors } from '../lib/color';
import { nextSuggestion } from '../lib/discovery';
import { togglePlay } from '../lib/player';
import { modeLabel } from '../lib/suggest';
import { useStore, type Suggestion } from '../store/useStore';
import { Cover } from './Cover';
import { usePlayback } from './usePlayback';

function RoundButton({ onClick, label, caption, size = 'md', className = '', children }: { onClick: () => void; label: string; caption?: string; size?: 'sm' | 'md' | 'lg'; className?: string; children: React.ReactNode }) {
  const dims = { sm: 'h-12 w-12', md: 'h-16 w-16', lg: 'h-20 w-20' }[size];
  return (
    <div className="flex flex-col items-center gap-1.5">
      <motion.button whileHover={{ scale: 1.1 }} whileTap={{ scale: 0.88 }} onClick={onClick} aria-label={label} title={label} className={`grid place-items-center rounded-full ${dims} ${className}`}>
        {children}
      </motion.button>
      {caption && <span className="text-xs font-semibold text-white/60">{caption}</span>}
    </div>
  );
}

function SwipeCard({ s, onSwipe, playing }: { s: Suggestion; onSwipe: (dir: 'left' | 'right') => void; playing: boolean }) {
  const x = useMotionValue(0);
  const rotate = useTransform(x, [-250, 250], [-14, 14]);
  const likeOpacity = useTransform(x, [30, 140], [0, 1]);
  const skipOpacity = useTransform(x, [-140, -30], [1, 0]);
  const accent = useStore((st) => st.accent);

  const onDragEnd = (_: unknown, info: PanInfo) => {
    if (info.offset.x > 130 || info.velocity.x > 700) onSwipe('right');
    else if (info.offset.x < -130 || info.velocity.x < -700) onSwipe('left');
  };

  return (
    <motion.div
      style={{ x, rotate }}
      drag="x"
      dragSnapToOrigin
      onDragEnd={onDragEnd}
      initial={{ opacity: 0, scale: 0.85, y: 40 }}
      animate={{ opacity: 1, scale: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.8, transition: { duration: 0.25 } }}
      transition={{ type: 'spring', stiffness: 260, damping: 24 }}
      className="relative w-full max-w-[17rem] cursor-grab sm:max-w-sm touch-pan-y active:cursor-grabbing"
    >
      {/* Vinyle qui sort de la pochette */}
      <motion.div
        className="vinyl absolute top-[4%] left-[4%] aspect-square w-[92%] rounded-full"
        style={{ ['--c1' as string]: accent[0] }}
        animate={{ x: playing ? '38%' : '18%', rotate: playing ? 360 : 0 }}
        transition={{ x: { type: 'spring', stiffness: 120, damping: 18 }, rotate: playing ? { duration: 3, repeat: Infinity, ease: 'linear' } : { duration: 0.6 } }}
      />
      <div className="relative aspect-square overflow-hidden rounded-[2rem] shadow-[0_40px_80px_-20px_rgba(0,0,0,0.9)] ring-1 ring-white/15 [container-type:inline-size]">
        <Cover s={s} className="h-full w-full" />
        <div className="absolute inset-0 bg-[linear-gradient(135deg,rgb(255_255_255/0.18),transparent_40%)]" />
        <motion.div style={{ opacity: likeOpacity }} className="absolute top-6 left-6 -rotate-12 rounded-xl border-4 border-emerald-400 px-3 py-1 font-display text-2xl font-extrabold text-emerald-400">
          J’ADORE
        </motion.div>
        <motion.div style={{ opacity: skipOpacity }} className="absolute top-6 right-6 rotate-12 rounded-xl border-4 border-rose-400 px-3 py-1 font-display text-2xl font-extrabold text-rose-400">
          SUIVANTE
        </motion.div>
      </div>
    </motion.div>
  );
}

export function Discover() {
  const { mode, go, markSeen, liked, me, setAccent, start, resetSeen, nowPlaying, skipTick } = useStore();
  const [current, setCurrent] = useState<Suggestion | null>(null);
  const [loading, setLoading] = useState(true);
  const [exhausted, setExhausted] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const queue = useRef<Promise<Suggestion | null> | null>(null);
  const { isPlaying } = usePlayback();

  const prefetch = useCallback(
    (exclude: string[]) => {
      queue.current = nextSuggestion(mode, exclude).catch(() => null);
    },
    [mode],
  );

  const advance = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const s = (queue.current ? await queue.current : null) ?? (await nextSuggestion(mode));
      queue.current = null;
      if (!s) {
        setExhausted(true);
        setCurrent(null);
        return;
      }
      setExhausted(false);
      markSeen(s);
      setCurrent(s);
      // Si la musique jouait, on enchaîne directement sur la nouvelle chanson.
      const st = useStore.getState();
      if (st.nowPlaying || (st.autoplay && st.me)) playSuggestion(s);
      if (st.autoplay) useStore.setState({ autoplay: false });
      prefetch([s.key]);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoading(false);
    }
  }, [mode, markSeen, prefetch]);

  // Le composant est remonté à chaque changement de mode (clé dans App).
  const started = useRef(false);
  useEffect(() => {
    if (started.current) return;
    started.current = true;
    void advance();
  }, [advance]);

  // Bouton « suivante » du mini-lecteur.
  const lastSkip = useRef(skipTick);
  useEffect(() => {
    if (skipTick === lastSkip.current) return;
    lastSkip.current = skipTick;
    void advance();
  }, [skipTick, advance]);

  // Couleurs d'ambiance tirées de la pochette.
  useEffect(() => {
    if (!current) return;
    if (current.track?.image) extractColors(current.track.image).then((c) => c && setAccent(c));
    else setAccent(hashColors(current.key));
  }, [current, setAccent]);

  const isCurrentPlaying = isPlaying && nowPlaying?.key === current?.key;
  const onPlay = useCallback(() => {
    if (!current) return;
    if (nowPlaying?.key === current.key) togglePlay();
    else playSuggestion(current);
  }, [current, nowPlaying]);

  const onSwipe = (dir: 'left' | 'right') => {
    if (loading) return;
    if (current && dir === 'right' && !liked.includes(current.key)) toggleLike(current);
    advance();
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!current || e.target instanceof HTMLInputElement) return;
      if (e.key === 'ArrowRight' || e.key === 'n') advance();
      if (e.key === ' ') {
        e.preventDefault();
        onPlay();
      }
      if (e.key === 'l') toggleLike(current);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [current, advance, onPlay]);

  const isLiked = current ? liked.includes(current.key) : false;

  return (
    <div className="mx-auto flex min-h-[calc(100dvh-80px)] max-w-5xl flex-col overflow-x-clip px-5 pb-40 sm:px-8">
      <div className="flex items-center justify-between gap-3 py-4">
        <button onClick={() => go('home')} className="glass flex items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold transition hover:bg-white/15">
          <ArrowLeft className="h-4 w-4" /> Accueil
        </button>
        <span className="glass truncate rounded-full px-4 py-2 font-display text-xs font-semibold tracking-wide sm:text-sm">{modeLabel(mode)}</span>
        <button onClick={() => start({ kind: 'surprise' })} className="glass flex items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold transition hover:bg-white/15" title="Mode surprise">
          <Shuffle className="h-4 w-4" /> <span className="hidden sm:inline">Surprise</span>
        </button>
      </div>

      <div className="flex flex-1 flex-col items-center justify-center gap-8 md:flex-row md:gap-14">
        <div className="flex w-full max-w-sm items-center justify-center md:w-1/2">
          <AnimatePresence mode="popLayout">
            {current && <SwipeCard key={current.key} s={current} onSwipe={onSwipe} playing={isCurrentPlaying} />}
          </AnimatePresence>
          {!current && loading && <Loader2 className="h-12 w-12 animate-spin text-white/60" />}
        </div>

        <div className="w-full max-w-md md:w-1/2">
          {error && (
            <div className="glass rounded-3xl p-6 text-center">
              <p className="mb-4">{error}</p>
              <button onClick={() => go('home')} className="rounded-full bg-white px-5 py-2 font-semibold text-black">Choisir un autre mode</button>
            </div>
          )}
          {exhausted && (
            <div className="glass rounded-3xl p-6 text-center">
              <p className="font-display text-xl font-semibold">Tu as tout écouté ici ! 🎉</p>
              <p className="mt-2 text-white/65">Toutes les chansons de « {modeLabel(mode)} » ont déjà été suggérées.</p>
              <div className="mt-5 flex flex-wrap justify-center gap-3">
                <button onClick={() => start({ kind: 'surprise' })} className="rounded-full bg-white px-5 py-2.5 font-semibold text-black">Surprends-moi</button>
                <button onClick={() => {
                  resetSeen();
                  void advance();
                }} className="glass flex items-center gap-2 rounded-full px-5 py-2.5 font-semibold">
                  <RotateCcw className="h-4 w-4" /> Réinitialiser
                </button>
              </div>
            </div>
          )}
          <AnimatePresence mode="wait">
            {current && (
              <motion.div key={current.key} initial={{ opacity: 0, x: 30 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -30 }} transition={{ duration: 0.35 }} className="text-center md:text-left">
                <p className="mb-3 text-xs font-semibold uppercase tracking-[0.3em] text-white/50">{current.modeLabel}</p>
                <h2 className="font-display text-3xl leading-tight font-extrabold sm:text-4xl">{current.track?.name ?? current.title}</h2>
                <p className="mt-2 text-lg text-white/75">{current.track?.artists ?? current.artist}</p>
                <div className="mt-4 flex flex-wrap justify-center gap-2 md:justify-start">
                  {current.year && <span className="glass rounded-full px-3 py-1 text-xs font-semibold">📅 {current.year}</span>}
                  {current.rank && <span className="glass rounded-full px-3 py-1 text-xs font-semibold">🏆 #{current.rank} de l’année</span>}
                  {current.peak && <span className="rounded-full bg-gradient-to-r from-amber-300 to-orange-500 px-3 py-1 text-xs font-bold text-black">{current.peak === 1 ? '👑 N°1 Billboard' : `Sommet : #${current.peak}`}</span>}
                  {current.track?.album && <span className="glass max-w-full truncate rounded-full px-3 py-1 text-xs">💿 {current.track.album}</span>}
                </div>

                <div className="mt-8 flex items-end justify-center gap-5 md:justify-start">
                  <RoundButton onClick={advance} label="Chanson suivante (→)" caption="Suivante" className="glass text-sky-300 hover:bg-sky-500/20">
                    <SkipForward className="h-7 w-7 fill-sky-300/30" strokeWidth={2.5} />
                  </RoundButton>
                  <RoundButton onClick={onPlay} label="Écouter (espace)" caption={isCurrentPlaying ? 'Pause' : 'Écouter'} size="lg" className="bg-gradient-to-br from-pink-500 via-fuchsia-500 to-indigo-500 shadow-[0_15px_40px_-10px_rgba(236,72,153,0.8)]">
                    {isCurrentPlaying ? <Pause className="h-9 w-9 fill-white" /> : <Play className="ml-1 h-9 w-9 fill-white" />}
                  </RoundButton>
                  <RoundButton onClick={() => toggleLike(current)} label="J’adore (L)" caption="J’adore" className={`glass ${isLiked ? 'bg-emerald-500/25 text-emerald-300' : 'text-emerald-300'} hover:bg-emerald-500/20`}>
                    <motion.span key={String(isLiked)} initial={{ scale: 0.4 }} animate={{ scale: 1 }} transition={{ type: 'spring', stiffness: 500, damping: 12 }}>
                      <Heart className={`h-7 w-7 ${isLiked ? 'fill-emerald-300' : ''}`} strokeWidth={2.5} />
                    </motion.span>
                  </RoundButton>
                </div>
                <motion.button
                  whileHover={{ scale: 1.03 }}
                  whileTap={{ scale: 0.96 }}
                  onClick={advance}
                  disabled={loading}
                  className="mt-6 flex w-full items-center justify-center gap-2 rounded-full bg-white py-3.5 font-display text-sm font-semibold text-black shadow-[0_10px_40px_-10px_rgba(255,255,255,0.6)] disabled:opacity-60 md:w-auto md:px-8"
                >
                  {loading ? <Loader2 className="h-5 w-5 animate-spin" /> : <SkipForward className="h-5 w-5 fill-black" />} Chanson suivante
                </motion.button>
                <div className="mt-4 flex flex-wrap justify-center gap-3 md:justify-start">
                  {me && current.track && (
                    <button onClick={() => addToWavelengthPlaylist(current)} className="glass flex items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold transition hover:bg-white/15">
                      <ListPlus className="h-4 w-4" /> Ajouter à ma playlist
                    </button>
                  )}
                  <a href={spotifyLink(current)} target="_blank" rel="noreferrer" className="flex items-center gap-2 rounded-full bg-[#1DB954] px-4 py-2 text-sm font-bold text-black transition hover:scale-105">
                    <ExternalLink className="h-4 w-4" /> Ouvrir dans Spotify
                  </a>
                </div>
                <p className="mt-6 hidden text-xs text-white/40 md:block">Glisse la pochette → pour aimer, ← pour passer · Espace = lecture · L = j’adore</p>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
}
