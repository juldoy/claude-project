import { AnimatePresence, motion, useMotionValue, useTransform, type PanInfo } from 'framer-motion';
import { ArrowLeft, ExternalLink, ListPlus, Loader2, Mic2, Radio, RotateCcw, Shuffle } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { RADIO_SIZE, addToWavelengthPlaylist, playSuggestion, spotifyLink, startRadio, toggleLike } from '../lib/actions';
import { extractColors, hashColors } from '../lib/color';
import { ensureTrack, nextSuggestion } from '../lib/discovery';
import { isTrackEnd, onPlayerState, togglePlay, type PlayerState } from '../lib/player';
import { modeLabel } from '../lib/suggest';
import { useStore, type Suggestion } from '../store/useStore';
import { Cover } from './Cover';
import { SongInfo, YearCard } from './SongInfo';
import { usePlayback } from './usePlayback';

function SwipeCard({ s, onSwipe, playing }: { s: Suggestion; onSwipe: (dir: 'left' | 'right') => void; playing: boolean }) {
  const x = useMotionValue(0);
  const rotate = useTransform(x, [-250, 250], [-14, 14]);
  const likeOpacity = useTransform(x, [30, 140], [0, 1]);
  const skipOpacity = useTransform(x, [-140, -30], [1, 0]);
  // Le disque s'efface pendant le glissement pour ne jamais recouvrir l'info.
  const vinylOpacity = useTransform(x, [-80, 0, 80], [0, 1, 0]);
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
      variants={{
        exit: (dir: 'left' | 'right') => ({
          x: dir === 'right' ? 600 : -600,
          rotate: dir === 'right' ? 25 : -25,
          opacity: 0,
          transition: { duration: 0.3, ease: 'easeIn' },
        }),
      }}
      exit="exit"
      transition={{ type: 'spring', stiffness: 260, damping: 24 }}
      className="relative w-full max-w-[17rem] cursor-grab sm:max-w-sm touch-pan-y active:cursor-grabbing"
    >
      {/* Vinyle qui sort de la pochette */}
      <motion.div
        className="vinyl absolute top-[4%] left-[4%] aspect-square w-[92%] rounded-full"
        style={{ ['--c1' as string]: accent[0], opacity: vinylOpacity }}
        animate={{ x: playing ? '30%' : '18%', rotate: playing ? 360 : 0 }}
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
  // Retour depuis l'accueil : on retrouve la chanson en cours.
  const [current, setCurrent] = useState<Suggestion | null>(() => useStore.getState().current);
  const [loading, setLoading] = useState(() => !useStore.getState().current);
  const [exhausted, setExhausted] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Direction de sortie de la carte : celle du swipe, sinon vers la gauche (bouton ⏭, flèche).
  const [exitDir, setExitDir] = useState<'left' | 'right'>('left');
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
    const resumed = useStore.getState().current;
    if (resumed) return prefetch([resumed.key]);
    void Promise.resolve().then(advance);
  }, [advance, prefetch]);

  // Sur ordi (lecteur web), on enchaîne automatiquement à la fin d'une chanson.
  useEffect(() => {
    let prev: PlayerState | null = null;
    return onPlayerState((st) => {
      if (isTrackEnd(prev, st)) useStore.getState().skip();
      prev = st;
    });
  }, []);

  // Bouton « suivante » du mini-lecteur.
  const lastSkip = useRef(skipTick);
  useEffect(() => {
    if (skipTick === lastSkip.current) return;
    lastSkip.current = skipTick;
    setExitDir('left');
    void advance();
  }, [skipTick, advance]);

  // Piste trouvée après coup (connexion terminée, ou ▶ sur une chanson sans piste) : on met l'écran à jour.
  useEffect(
    () =>
      useStore.subscribe((st) => {
        const c = st.current;
        if (c?.track) setCurrent((cur) => (cur && cur.key === c.key && !cur.track ? c : cur));
      }),
    [],
  );
  useEffect(() => {
    if (!me || !current || current.track) return;
    queue.current = null; // préchargée sans compte : à refaire
    let alive = true;
    void ensureTrack(current).then((full) => {
      if (!alive || !full.track) return;
      setCurrent((cur) => (cur?.key === full.key ? full : cur));
      prefetch([full.key]);
    });
    return () => {
      alive = false;
    };
  }, [me, current, prefetch]);

  // Paroles ouvertes : elles suivent la chanson suivante.
  useEffect(() => {
    const st = useStore.getState();
    if (current && st.lyrics && st.lyrics.key !== current.key) st.showLyrics(current);
  }, [current]);

  // Le lecteur du bas affiche la chanson courante.
  useEffect(() => {
    useStore.setState({ current });
  }, [current]);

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
    setExitDir(dir);
    if (loading) return;
    if (current && dir === 'right' && !liked.includes(current.key)) toggleLike(current);
    advance();
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!current || e.target instanceof HTMLInputElement) return;
      if (e.key === 'ArrowRight' || e.key === 'n') {
        setExitDir('left');
        advance();
      }
      if (e.key === ' ') {
        e.preventDefault();
        onPlay();
      }
      if (e.key === 'l') toggleLike(current);
      if (e.key === 'p') {
        const st = useStore.getState();
        st.showLyrics(st.lyrics ? null : current);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [current, advance, onPlay]);


  return (
    <div className="mx-auto flex min-h-[calc(100dvh-80px)] max-w-5xl flex-col overflow-x-clip px-5 pb-56 sm:px-8">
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
        <div className="flex w-full max-w-sm flex-col items-center md:w-1/2">
          <div className="relative isolate z-0 flex w-full items-center justify-center">
            <AnimatePresence mode="popLayout" custom={exitDir}>
              {current && <SwipeCard key={current.key} s={current} onSwipe={onSwipe} playing={isCurrentPlaying} />}
            </AnimatePresence>
            {!current && loading && <Loader2 className="h-12 w-12 animate-spin text-white/60" />}
          </div>
          <div className="relative z-10 mt-8 hidden w-full md:block">
            <AnimatePresence mode="wait">
              {current && (
                <motion.div key={current.key} initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 16 }} transition={{ duration: 0.35 }}>
                  <YearCard s={current} />
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>

        <div className="relative z-10 w-full max-w-md md:w-1/2">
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
                <SongInfo s={current} />
                <div className="mt-6 flex flex-wrap justify-center gap-3 md:justify-start">
                  {me && current.track && (
                    <button onClick={() => addToWavelengthPlaylist(current)} className="glass flex items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold transition hover:bg-white/15">
                      <ListPlus className="h-4 w-4" /> Ajouter à ma playlist
                    </button>
                  )}
                  <button onClick={() => useStore.getState().showLyrics(current)} className="glass flex items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold transition hover:bg-white/15">
                    <Mic2 className="h-4 w-4" /> Paroles
                  </button>
                  {me && <RadioButton current={current} />}
                  <a href={spotifyLink(current)} target="_blank" rel="noreferrer" className="flex items-center gap-2 rounded-full bg-[#1DB954] px-4 py-2 text-sm font-bold text-black transition hover:scale-105">
                    <ExternalLink className="h-4 w-4" /> Ouvrir dans Spotify
                  </a>
                </div>
                <p className="mt-6 hidden text-xs text-white/40 md:block">Glisse la pochette → pour aimer, ← pour passer · Espace = lecture · → = suivante · L = j’adore · P = paroles</p>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
}

/** Envoie une file de suggestions à l'app Spotify : la musique continue même Wavelength fermée. */
function RadioButton({ current }: { current: Suggestion }) {
  const mode = useStore((st) => st.mode);
  const [progress, setProgress] = useState<number | null>(null);
  const run = async () => {
    setProgress(0);
    await startRadio(mode, current, setProgress);
    setProgress(null);
  };
  return (
    <button
      onClick={run}
      disabled={progress !== null}
      title="Envoie 25 suggestions à l’app Spotify : elles continuent de jouer même si tu fermes Wavelength"
      className="glass flex items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold transition hover:bg-white/15 disabled:opacity-70"
    >
      {progress !== null ? (
        <>
          <Loader2 className="h-4 w-4 animate-spin" /> Préparation {progress}/{RADIO_SIZE}…
        </>
      ) : (
        <>
          <Radio className="h-4 w-4" /> Continuer dans Spotify
        </>
      )}
    </button>
  );
}
