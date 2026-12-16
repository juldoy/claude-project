import { AnimatePresence, motion } from 'framer-motion';
import { Loader2, Mic2, Pause, Play, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { activeLine, fetchLyrics, type Lyrics as LyricsData } from '../lib/lyrics';
import { refreshState, seek, togglePlay } from '../lib/player';
import { useStore, type Suggestion } from '../store/useStore';
import { usePlayback } from './usePlayback';

/** Panneau plein écran des paroles (synchronisées quand le lecteur web joue la chanson). */
export function LyricsPanel() {
  const s = useStore((st) => st.lyrics);
  const close = () => useStore.getState().showLyrics(null);

  useEffect(() => {
    if (!s) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && close();
    window.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
    };
  }, [s]);

  return createPortal(<AnimatePresence>{s && <Panel key={s.key} s={s} onClose={close} />}</AnimatePresence>, document.body);
}

type Load = { status: 'loading' } | { status: 'done'; data: LyricsData | null } | { status: 'error'; msg: string };

function Panel({ s, onClose }: { s: Suggestion; onClose: () => void }) {
  const accent = useStore((st) => st.accent);
  const [load, setLoad] = useState<Load>({ status: 'loading' });
  const { position, isPlaying, uri, sdk } = usePlayback(250);
  const sdkActive = Boolean(sdk && s.track && uri === s.track.uri);

  useEffect(() => {
    let alive = true;
    fetchLyrics({ title: s.track?.name ?? s.title, artist: s.track?.artists ?? s.artist, album: s.track?.album, durationMs: s.track?.durationMs })
      .then((data) => alive && setLoad({ status: 'done', data }))
      .catch((e: Error) => alive && setLoad({ status: 'error', msg: e.message }));
    return () => {
      alive = false;
    };
  }, [s]);

  // À l'ouverture, on relit la position exacte du lecteur web pour démarrer sur la bonne ligne.
  useEffect(() => {
    if (sdkActive) void refreshState();
  }, [sdkActive]);

  const data = load.status === 'done' ? load.data : null;
  const synced = sdkActive ? data?.synced : undefined;

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 flex h-[100dvh] touch-pan-y flex-col overflow-clip bg-[#07060d]"
      role="dialog"
      aria-label="Paroles"
    >
      {/* Fond : pochette floutée + couleurs de la chanson */}
      {s.track?.image && <img src={s.track.image} alt="" className="absolute inset-0 h-full w-full scale-125 object-cover opacity-40 blur-3xl" />}
      <div className="absolute inset-0" style={{ background: `radial-gradient(circle at 20% 10%, ${accent[0]}55, transparent 55%), radial-gradient(circle at 80% 90%, ${accent[1]}55, transparent 55%)` }} />
      <div className="absolute inset-0 bg-black/45" />

      <motion.div initial={{ y: 30 }} animate={{ y: 0 }} exit={{ y: 30 }} className="relative z-10 flex items-center gap-3 px-5 pt-[max(1rem,env(safe-area-inset-top))] pb-3 sm:px-8">
        {s.track?.image && <img src={s.track.image} alt="" className="h-12 w-12 rounded-xl object-cover shadow-lg" />}
        <div className="min-w-0 flex-1">
          <p className="truncate font-display text-lg font-bold">{s.track?.name ?? s.title}</p>
          <p className="truncate text-sm text-white/65">{s.track?.artists ?? s.artist}</p>
        </div>
        {sdkActive && (
          <button onClick={() => togglePlay()} className="grid h-11 w-11 place-items-center rounded-full bg-white text-black transition active:scale-90" aria-label={isPlaying ? 'Pause' : 'Lecture'}>
            {isPlaying ? <Pause className="h-5 w-5 fill-black" /> : <Play className="ml-0.5 h-5 w-5 fill-black" />}
          </button>
        )}
        <button onClick={onClose} className="glass grid h-11 w-11 place-items-center rounded-full" aria-label="Fermer">
          <X className="h-5 w-5" />
        </button>
      </motion.div>

      <div data-lyrics-scroll className="relative z-10 min-h-0 flex-1 overflow-x-hidden overflow-y-auto overscroll-contain px-6 sm:px-10 [mask-image:linear-gradient(transparent,black_8%,black_88%,transparent)]">
        <div className="mx-auto max-w-2xl py-[30vh]">
          {load.status === 'loading' && (
            <p className="flex items-center justify-center gap-3 text-white/70">
              <Loader2 className="h-6 w-6 animate-spin" /> Recherche des paroles…
            </p>
          )}
          {load.status === 'error' && <Empty text={load.msg} />}
          {load.status === 'done' && !data && <Empty text="Paroles introuvables pour cette chanson." />}
          {data?.instrumental && <Empty text="🎷 Morceau instrumental — aucune parole." />}
          {synced ? <Synced lines={synced} position={position} /> : data && !data.instrumental && <Plain text={data.plain ?? data.synced!.map((l) => l.line).join('\n')} />}
        </div>
      </div>

      <p className="relative z-10 pb-[max(0.75rem,env(safe-area-inset-bottom))] text-center text-[11px] text-white/40">
        Paroles : LRCLIB{data?.synced && !sdkActive ? ' · synchronisées pendant la lecture sur ordi' : ''}
      </p>
    </motion.div>
  );
}

function Empty({ text }: { text: string }) {
  return (
    <p className="flex flex-col items-center gap-3 text-center text-lg text-white/70">
      <Mic2 className="h-10 w-10 text-white/40" />
      {text}
    </p>
  );
}

function Plain({ text }: { text: string }) {
  return (
    <div className="space-y-1 font-display text-2xl break-words [overflow-wrap:anywhere] leading-snug font-bold text-white/85 sm:text-3xl">
      {text.split('\n').map((l, i) => (l.trim() ? <p key={i}>{l}</p> : <div key={i} className="h-6" />))}
    </div>
  );
}

function Synced({ lines, position }: { lines: { t: number; line: string }[]; position: number }) {
  const idx = activeLine(lines, position + 250);
  const refs = useRef<(HTMLButtonElement | null)[]>([]);

  useEffect(() => {
    // On ne fait défiler QUE la zone des paroles : scrollIntoView ferait aussi glisser tout le panneau (en-tête coupé sur iPhone).
    const el = refs.current[Math.max(0, idx)];
    const box = el?.closest<HTMLElement>('[data-lyrics-scroll]');
    if (!el || !box) return;
    const top = el.getBoundingClientRect().top - box.getBoundingClientRect().top + box.scrollTop - (box.clientHeight - el.offsetHeight) / 2;
    box.scrollTo({ top, behavior: 'smooth' });
  }, [idx]);

  return (
    <div className="space-y-3">
      {lines.map((l, i) => (
        <button
          key={i}
          ref={(el) => {
            refs.current[i] = el;
          }}
          onClick={() => seek(l.t)}
          className={`block w-full text-left font-display break-words [overflow-wrap:anywhere] text-2xl leading-snug font-extrabold transition-all duration-500 sm:text-4xl ${
            i === idx ? 'text-white [text-shadow:0_0_30px_rgba(255,255,255,0.45)]' : i < idx ? 'text-white/30' : 'text-white/45 hover:text-white/75'
          }`}
        >
          {l.line || '♪'}
        </button>
      ))}
    </div>
  );
}
