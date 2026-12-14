import { AnimatePresence, motion } from 'framer-motion';
import { Check, SlidersHorizontal, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import { DECADES, GENRES } from '../data/genres';
import { chartPool, LAST_YEAR, mixLabel, YEARS, type MixMode } from '../lib/suggest';
import { useStore } from '../store/useStore';

const KEY = 'wl.mix';
const load = (): MixMode => {
  try {
    const m = JSON.parse(localStorage.getItem(KEY) ?? '');
    if (m?.kind === 'mix') return m;
  } catch {
    /* premier usage */
  }
  return { kind: 'mix', decades: [1990, 2000], genres: [] };
};

const chip = (on: boolean) =>
  `rounded-full px-4 py-2 text-sm font-semibold transition active:scale-95 ${on ? 'bg-white text-black shadow-[0_0_24px_rgba(255,255,255,0.35)]' : 'bg-white/10 text-white/80 hover:bg-white/15'}`;

/** Carte d'accueil « Mix sur mesure » + panneau pour combiner époque, classement et styles. */
export function MixCard() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <motion.button
        whileHover={{ scale: 1.02 }}
        whileTap={{ scale: 0.98 }}
        onClick={() => setOpen(true)}
        className="glass group relative mb-16 flex w-full items-center gap-4 overflow-hidden rounded-3xl p-5 text-left sm:p-6"
      >
        <span className="absolute inset-0 bg-[linear-gradient(115deg,transparent_30%,rgb(255_255_255/0.12)_50%,transparent_70%)] translate-x-[-120%] transition-transform duration-1000 group-hover:translate-x-[120%]" />
        <span className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-pink-500 via-fuchsia-600 to-cyan-500 shadow-[0_10px_30px_-8px_rgba(236,72,153,0.7)]">
          <SlidersHorizontal className="h-7 w-7" />
        </span>
        <span className="min-w-0">
          <span className="block font-display text-xl font-extrabold sm:text-2xl">Mix sur mesure</span>
          <span className="block text-sm text-white/65">Combine époques, classement et styles</span>
        </span>
      </motion.button>
      <AnimatePresence>{open && <MixSheet onClose={() => setOpen(false)} />}</AnimatePresence>
    </>
  );
}

function MixSheet({ onClose }: { onClose: () => void }) {
  const start = useStore((s) => s.start);
  const me = useStore((s) => s.me);
  const [mix, setMix] = useState<MixMode>(load);
  const range = mix.from !== undefined;
  const set = (p: Partial<MixMode>) => setMix((m) => ({ ...m, ...p }));
  const toggle = <T,>(list: T[] | undefined, v: T) => (list?.includes(v) ? list.filter((x) => x !== v) : [...(list ?? []), v]);
  const count = useMemo(() => chartPool(mix)!.length, [mix]);
  const spotifyOk = Boolean(me && mix.genres?.length && !mix.chart);

  const launch = () => {
    localStorage.setItem(KEY, JSON.stringify(mix));
    onClose();
    start(mix);
  };

  return (
    <motion.div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
      <div className="absolute inset-0 bg-black/60" onClick={onClose} />
      <motion.div
        role="dialog"
        aria-label="Mix sur mesure"
        initial={{ y: 60, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        exit={{ y: 60, opacity: 0 }}
        transition={{ type: 'spring', damping: 28, stiffness: 300 }}
        className="glass glass-solid relative flex max-h-[88dvh] w-full max-w-2xl flex-col rounded-t-[2rem] shadow-[0_20px_60px_-10px_rgba(0,0,0,0.9)] sm:rounded-[2rem]"
      >
        <div className="flex items-center justify-between px-6 pt-6 pb-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.3em] text-white/50">Combine tes critères</p>
            <h2 className="font-display text-2xl font-bold">Mix sur mesure</h2>
          </div>
          <button onClick={onClose} className="grid h-10 w-10 place-items-center rounded-full bg-white/10 hover:bg-white/20" aria-label="Fermer">
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="min-h-0 flex-1 space-y-6 overflow-y-auto px-6 pb-4">
          {/* ÉPOQUE */}
          <section>
            <div className="mb-3 flex items-center justify-between">
              <h3 className="font-semibold">Époque</h3>
              <div className="flex gap-1 rounded-full bg-white/5 p-1 text-xs">
                <button className={`rounded-full px-3 py-1 font-semibold ${!range ? 'bg-white text-black' : 'text-white/70'}`} onClick={() => set({ from: undefined, to: undefined })}>
                  Décennies
                </button>
                <button className={`rounded-full px-3 py-1 font-semibold ${range ? 'bg-white text-black' : 'text-white/70'}`} onClick={() => set({ from: 1998, to: 2003 })}>
                  Intervalle
                </button>
              </div>
            </div>
            {range ? (
              <div className="space-y-2">
                <p className="text-center font-display text-3xl font-extrabold tabular-nums">
                  <span className="text-gradient">{mix.from}</span> <span className="text-white/40">–</span> <span className="text-gradient">{mix.to}</span>
                </p>
                <label className="flex items-center gap-3 text-xs font-semibold text-white/60">
                  <span className="w-6">De</span>
                  <input type="range" min={YEARS[0]} max={LAST_YEAR} value={mix.from} onChange={(e) => set({ from: Math.min(Number(e.target.value), mix.to!) })} className="w-full accent-pink-400" aria-label="Première année" />
                </label>
                <label className="flex items-center gap-3 text-xs font-semibold text-white/60">
                  <span className="w-6">À</span>
                  <input type="range" min={YEARS[0]} max={LAST_YEAR} value={mix.to} onChange={(e) => set({ to: Math.max(Number(e.target.value), mix.from!) })} className="w-full accent-cyan-300" aria-label="Dernière année" />
                </label>
              </div>
            ) : (
              <div className="flex flex-wrap gap-2">
                {DECADES.map((d) => (
                  <button key={d.decade} className={chip(!!mix.decades?.includes(d.decade))} onClick={() => set({ decades: toggle(mix.decades, d.decade) })}>
                    {d.label}
                  </button>
                ))}
              </div>
            )}
            {!range && !mix.decades?.length && <p className="mt-2 text-xs text-white/50">Aucune décennie choisie : toutes les époques.</p>}
          </section>

          {/* CLASSEMENT */}
          <section>
            <h3 className="mb-3 font-semibold">Classement Billboard</h3>
            <div className="flex flex-wrap gap-2">
              {(
                [
                  [undefined, 'Tout le Hot 100'],
                  ['top10', 'Top 10'],
                  ['number1', 'N°1'],
                ] as const
              ).map(([v, l]) => (
                <button key={l} className={chip(mix.chart === v)} onClick={() => set({ chart: v })}>
                  {l}
                </button>
              ))}
            </div>
          </section>

          {/* STYLES */}
          <section>
            <div className="mb-3 flex items-center justify-between">
              <h3 className="font-semibold">Styles</h3>
              {!!mix.genres?.length && (
                <button className="text-xs font-semibold text-white/60 hover:text-white" onClick={() => set({ genres: [] })}>
                  Effacer
                </button>
              )}
            </div>
            <div className="flex flex-wrap gap-2">
              {GENRES.map((g) => {
                const on = !!mix.genres?.includes(g.id);
                return (
                  <button
                    key={g.id}
                    onClick={() => set({ genres: toggle(mix.genres, g.id) })}
                    className={`relative rounded-full px-3.5 py-2 text-sm font-semibold transition active:scale-95 ${on ? 'ring-2 ring-white' : 'opacity-55 hover:opacity-90'}`}
                    style={{ background: `linear-gradient(120deg, ${g.colors[0]}, ${g.colors[1]})` }}
                  >
                    {on && <Check className="mr-1 -ml-0.5 inline h-3.5 w-3.5" />}
                    <span className="mr-1">{g.emoji}</span>
                    <span className="drop-shadow">{g.label}</span>
                  </button>
                );
              })}
            </div>
            {!mix.genres?.length && <p className="mt-2 text-xs text-white/50">Aucun style choisi : tous les styles.</p>}
          </section>
        </div>

        <div className="flex items-center gap-4 border-t border-white/10 px-6 pt-4 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold">{mixLabel(mix)}</p>
            <p className="text-xs text-white/55">
              {count.toLocaleString('fr-CA')} hit{count > 1 ? 's' : ''} Billboard
              {spotifyOk ? ' + catalogue Spotify des artistes' : ''}
            </p>
          </div>
          <button
            onClick={launch}
            disabled={!count && !spotifyOk}
            className="shrink-0 rounded-full bg-white px-6 py-3 text-sm font-bold text-black shadow-[0_10px_30px_-8px_rgba(255,255,255,0.6)] transition hover:scale-105 disabled:opacity-40 disabled:hover:scale-100"
          >
            Lancer le mix
          </button>
        </div>
      </motion.div>
    </motion.div>
  );
}
