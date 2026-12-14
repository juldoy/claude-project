import { AnimatePresence, motion } from 'framer-motion';
import { useEffect, useRef, useState } from 'react';
import { Heart, Mic2, Pause, Play, SkipForward, X } from 'lucide-react';
import { playNext, playSuggestion, toggleLike } from '../lib/actions';
import { embedSeek, embedTogglePlay, loadEmbedUri, mountEmbed, unmountEmbed } from '../lib/embedPlayer';
import { pause, seek, togglePlay } from '../lib/player';
import type { TrackLite } from '../lib/spotifyApi';
import { useStore, type Suggestion } from '../store/useStore';
import { Cover } from './Cover';
import { ProgressBar } from './ProgressBar';
import { useEmbedPlayback, usePlayback } from './usePlayback';


export function Equalizer({ active }: { active: boolean }) {
  // Animation CSS (scaleY) : aucun calcul JavaScript ni de mise en page à chaque image.
  return (
    <span className="flex h-4 shrink-0 items-end gap-[3px]">
      {[0, 1, 2, 3].map((i) => (
        <span
          key={i}
          className={`wl-eq h-full w-[3px] rounded-full bg-gradient-to-t from-pink-500 to-cyan-300 ${active ? '' : 'wl-paused'}`}
          style={{ animationDuration: `${0.9 + i * 0.17}s`, animationDelay: `${-i * 0.3}s` }}
        />
      ))}
    </span>
  );
}

const side = 'grid h-14 w-14 shrink-0 place-items-center rounded-full transition hover:scale-110 active:scale-90';

/** Lecteur unique, collé en bas : toutes les commandes de lecture sont ici. */
export function MiniPlayer() {
  const { nowPlaying, current, play, me, view, liked, showLyrics, wake, openSong } = useStore();
  const { isPlaying, duration, sdk, uri } = usePlayback();
  const ep = useEmbedPlayback();
  const onDiscover = view === 'discover';
  const s = (onDiscover ? current : null) ?? nowPlaying;
  if (!s) return <AnimatePresence />;

  const isLoaded = nowPlaying?.key === s.key;
  const sdkActive = Boolean(sdk && s.track && uri === s.track.uri);
  const sleeping = Boolean(wake && wake.key === s.key && s.track && !sdk);
  const embed = isLoaded && me && s.track && !sdk && !sleeping; // compte sans Web Playback : lecteur Spotify intégré
  // Lecteur intégré piloté par l'API iFrame : on peut afficher nos propres commandes.
  const embedLive = Boolean(embed && ep.duration > 0 && ep.uri === s.track?.uri);
  const playing = (sdkActive && isPlaying) || (embedLive && ep.isPlaying);
  const isLiked = liked.includes(s.key);


  const onPlay = () => {
    if (embedLive) embedTogglePlay();
    else if (sdkActive) togglePlay();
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
        <div className="glass glass-solid overflow-hidden rounded-[1.75rem] shadow-[0_20px_60px_-10px_rgba(0,0,0,0.9)]">
          {sleeping ? (
            <WakeSpotify s={s} />
          ) : embed ? (
            <EmbedPlayer track={s.track!} />
          ) : (
            <div className="flex items-center gap-3 px-4 pt-3.5">
              <button
                onClick={() => !(onDiscover && current?.key === s.key) && openSong(s)}
                className="flex min-w-0 flex-1 items-center gap-3 text-left transition hover:opacity-80 active:scale-[0.98]"
                aria-label="Voir la chanson"
                title="Voir la chanson"
              >
                <Cover s={s} className="h-12 w-12 shrink-0 rounded-xl" />
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-2">
                    <Equalizer active={playing} />
                    <span className="truncate font-semibold">{s.track?.name ?? s.title}</span>
                  </span>
                  <span className="block truncate text-sm text-white/60">{s.track?.artists ?? s.artist}</span>
                </span>
              </button>
              {!onDiscover && (
                <button onClick={() => (pause(), play(null))} className="grid h-10 w-10 shrink-0 place-items-center rounded-full text-white/60 hover:bg-white/10 hover:text-white" aria-label="Fermer">
                  <X className="h-5 w-5" />
                </button>
              )}
            </div>
          )}

          {sdkActive && duration > 0 && (
            <div className="px-4 pt-2">
              <LiveProgress />
            </div>
          )}
          {embedLive && (
            <div className="px-4 pt-1">
              <LiveProgress embed />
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

            {(!embed || embedLive) && (
              <button onClick={onPlay} className="grid h-[72px] w-[72px] shrink-0 place-items-center rounded-full bg-white text-black shadow-[0_10px_30px_-8px_rgba(255,255,255,0.6)] transition hover:scale-105 active:scale-90" aria-label={playing ? 'Pause' : 'Écouter'}>
                {playing ? <Pause className="h-8 w-8 fill-black" /> : <Play className="ml-1 h-8 w-8 fill-black" />}
              </button>
            )}

            <button onClick={() => void playNext()} className={`${side} bg-white/10`} aria-label="Chanson suivante" title="Chanson suivante (→)">
              <SkipForward className="h-6 w-6 fill-white" />
            </button>
          </div>
        </div>
      </motion.div>
    </AnimatePresence>
  );
}

/** Lecteur Spotify intégré, piloté par l'API iFrame (repli : iframe simple). */
function EmbedPlayer({ track }: { track: TrackLite }) {
  const host = useRef<HTMLDivElement>(null);
  const latest = useRef(track.uri);
  const ready = useRef(false);
  const [fallback, setFallback] = useState(false);

  useEffect(() => {
    let alive = true;
    void mountEmbed(host.current!, latest.current).then((ok) => {
      if (!alive) return;
      if (!ok) return setFallback(true);
      ready.current = true;
      loadEmbedUri(latest.current);
    });
    return () => {
      alive = false;
      ready.current = false;
      unmountEmbed();
    };
  }, []);

  useEffect(() => {
    latest.current = track.uri;
    if (ready.current) loadEmbedUri(track.uri);
  }, [track.uri]);

  if (fallback)
    return (
      <iframe
        key={track.id}
        title={`Lecteur Spotify : ${track.name}`}
        src={`https://open.spotify.com/embed/track/${track.id}?utm_source=wavelength&theme=0`}
        className="block h-[80px] w-full"
        allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"
        loading="lazy"
      />
    );
  return <div ref={host} className="block h-[80px] w-full [&_iframe]:block [&_iframe]:h-[80px] [&_iframe]:w-full" />;
}

/** iPhone : l'app Spotify dort. On l'ouvre ; au retour dans Safari, la chanson se lance toute seule. */
function WakeSpotify({ s }: { s: Suggestion }) {
  return (
    <div className="flex items-center gap-3 px-4 pt-3.5">
      <Cover s={s} className="h-12 w-12 shrink-0 rounded-xl" />
      <div className="min-w-0 flex-1">
        <p className="truncate font-semibold">{s.track?.name ?? s.title}</p>
        <p className="text-xs leading-snug text-white/65">L’app Spotify est en veille : ouvre-la, puis reviens ici, la chanson partira toute seule.</p>
        <div className="mt-2 flex flex-wrap gap-2">
          <a href={`spotify:track:${s.track!.id}`} className="rounded-full bg-[#1DB954] px-3 py-1.5 text-xs font-bold text-black">
            Ouvrir Spotify
          </a>
          <button onClick={() => useStore.setState({ wake: null })} className="rounded-full bg-white/10 px-3 py-1.5 text-xs font-semibold">
            Extrait de 30 s ici
          </button>
        </div>
      </div>
    </div>
  );
}

/** Seule partie qui se redessine chaque seconde : la barre de progression. */
function LiveProgress({ embed = false }: { embed?: boolean }) {
  const web = usePlayback(embed ? 0 : 1000);
  const emb = useEmbedPlayback(embed ? 1000 : 0);
  const p = embed ? emb : web;
  return <ProgressBar position={p.position} duration={p.duration} onSeek={embed ? embedSeek : (ms) => void seek(ms)} />;
}
