import { motion } from 'framer-motion';
import { ChevronRight, Crown, Shuffle, Sparkles, Trophy, ListOrdered } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { DECADES, GENRES } from '../data/genres';
import { ALL, LAST_YEAR, YEARS, yearsLabel, type Mode } from '../lib/suggest';
import { useStore } from '../store/useStore';
import { Cover } from './Cover';
import { Equalizer } from './MiniPlayer';
import { MixCard } from './MixBuilder';
import { usePlayback } from './usePlayback';

const fadeUp = {
  hidden: { opacity: 0, y: 30 },
  show: (i = 0) => ({ opacity: 1, y: 0, transition: { delay: i * 0.05, duration: 0.6, ease: [0.22, 1, 0.36, 1] as const } }),
};

function SectionTitle({ kicker, title }: { kicker: string; title: string }) {
  return (
    <div className="mb-5 flex items-end justify-between gap-4">
      <div>
        <p className="mb-1 text-xs font-semibold uppercase tracking-[0.3em] text-white/50">{kicker}</p>
        <h2 className="font-display text-2xl font-semibold sm:text-3xl">{title}</h2>
      </div>
    </div>
  );
}

export function Home() {
  const start = useStore((s) => s.start);
  const me = useStore((s) => s.me);
  const [year, setYear] = useState(2003);
  // Intervalle d'années (mode « Intervalle »)
  const [range, setRange] = useState(false);
  const [from, setFrom] = useState(1998);
  const [to, setTo] = useState(2003);
  const focusYear = range ? Math.round((from + to) / 2) : year;
  const pickYear = (y: number) => {
    if (!range) return setYear(y);
    // Toucher une année déplace la borne la plus proche.
    if (Math.abs(y - from) <= Math.abs(y - to)) setFrom(Math.min(y, to));
    else setTo(Math.max(y, from));
  };
  const wheel = useRef<HTMLDivElement>(null);

  useEffect(() => {
    // Défilement horizontal de la roue uniquement (scrollIntoView ferait aussi défiler la page).
    const center = (behavior: ScrollBehavior) => {
      const w = wheel.current;
      const el = w?.querySelector<HTMLElement>(`[data-year="${focusYear}"]`);
      if (w && el) w.scrollTo({ left: el.offsetLeft - w.offsetLeft - (w.clientWidth - el.offsetWidth) / 2, behavior });
    };
    center('smooth');
    // Les polices et animations changent la largeur des années : on recentre une fois tout chargé.
    let alive = true;
    const t = setTimeout(() => alive && center('smooth'), 700);
    void document.fonts?.ready.then(() => alive && center('auto'));
    return () => {
      alive = false;
      clearTimeout(t);
    };
  }, [focusYear]);

  return (
    <div className="mx-auto max-w-6xl px-5 pb-72 sm:px-8">
      {/* HERO */}
      <section className="flex flex-col items-center pt-10 pb-16 text-center sm:pt-16">
        <motion.p variants={fadeUp} initial="hidden" animate="show" className="glass mb-6 inline-flex items-center gap-2 rounded-full px-4 py-1.5 text-xs font-medium text-white/80">
          <Sparkles className="h-3.5 w-3.5 text-pink-300" />
          {ALL.length.toLocaleString('fr-CA')} hits Billboard · {YEARS.length} ans · {GENRES.length} styles
        </motion.p>
        <motion.h1 variants={fadeUp} initial="hidden" animate="show" custom={1} className="font-display text-[clamp(2.3rem,7vw,5.5rem)] leading-[0.95] font-extrabold tracking-tight">
          <span className="text-gradient">Ta prochaine</span>
          <br />
          chanson préférée
          <br />
          <span className="text-gradient">t’attend.</span>
        </motion.h1>
        <motion.p variants={fadeUp} initial="hidden" animate="show" custom={2} className="mt-6 max-w-xl text-base text-white/65 sm:text-lg">
          Des décennies de tubes, les classements Billboard et tous les styles. Jamais deux fois la même suggestion.
        </motion.p>
        <motion.button
          variants={fadeUp}
          initial="hidden"
          animate="show"
          custom={3}
          whileHover={{ scale: 1.05 }}
          whileTap={{ scale: 0.96 }}
          onClick={() => start({ kind: 'surprise' })}
          className="group relative mt-10 rounded-full p-[3px] shadow-[0_0_80px_-10px_rgba(255,60,172,0.7)]"
        >
          <span className="rainbow-ring absolute inset-0 rounded-full" />
          <span className="relative flex items-center gap-3 rounded-full bg-[#0d0b16] px-9 py-5 font-display text-lg font-semibold sm:text-xl">
            <Shuffle className="h-6 w-6 transition-transform duration-500 group-hover:rotate-180" />
            Surprends-moi
          </span>
        </motion.button>
        <ResumeCard />
      </section>

      {/* DÉCENNIES */}
      <section className="mb-16">
        <SectionTitle kicker="Voyage dans le temps" title="Par décennie" />
        <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
          {DECADES.map((d, i) => (
            <motion.button
              key={d.decade}
              variants={fadeUp}
              initial="hidden"
              whileInView="show"
              viewport={{ once: true }}
              custom={i}
              whileHover={{ y: -6, rotate: i % 2 ? 1 : -1 }}
              whileTap={{ scale: 0.97 }}
              onClick={() => start({ kind: 'decade', decade: d.decade })}
              className="group relative aspect-[5/4] overflow-hidden rounded-3xl p-5 text-left"
              style={{ background: `linear-gradient(140deg, ${d.colors[0]}, ${d.colors[1]})`, boxShadow: `0 20px 50px -20px ${d.colors[0]}` }}
            >
              <span className="absolute -right-6 -bottom-8 font-display text-[7rem] leading-none font-extrabold text-black/15 transition-transform duration-500 group-hover:scale-110 sm:text-[8rem]">
                {d.label}
              </span>
              <span className="absolute inset-0 bg-[radial-gradient(circle_at_20%_0%,rgb(255_255_255/0.35),transparent_60%)]" />
              <span className="relative flex h-full flex-col justify-between text-black/85">
                <span className="font-display text-4xl font-extrabold sm:text-5xl">{d.label}</span>
                <span className="text-sm font-semibold">{d.title}</span>
              </span>
            </motion.button>
          ))}
        </div>
      </section>

      {/* BILLBOARD */}
      <section className="mb-16">
        <SectionTitle kicker="Les classements" title="Billboard Hot 100" />
        <div className="grid gap-4 md:grid-cols-3">
          {[
            { icon: Crown, label: 'Les N°1', sub: 'Tous les numéros 1 depuis 1958', mode: { kind: 'number1' } as const, g: 'from-amber-300 via-orange-500 to-rose-600' },
            { icon: Trophy, label: 'Top 10', sub: 'Les chansons qui ont atteint le top 10', mode: { kind: 'top10' } as const, g: 'from-fuchsia-500 via-purple-600 to-indigo-700' },
            { icon: ListOrdered, label: 'Top 100', sub: 'Toutes les chansons classées au Hot 100', mode: { kind: 'top100' } as const, g: 'from-cyan-400 via-sky-600 to-blue-800' },
          ].map((c, i) => (
            <motion.button
              key={c.label}
              variants={fadeUp}
              initial="hidden"
              whileInView="show"
              viewport={{ once: true }}
              custom={i}
              whileHover={{ scale: 1.03 }}
              whileTap={{ scale: 0.97 }}
              onClick={() => start(c.mode)}
              className={`group relative overflow-hidden rounded-3xl bg-gradient-to-br ${c.g} p-6 text-left shadow-2xl`}
            >
              <span className="absolute inset-0 bg-[linear-gradient(115deg,transparent_30%,rgb(255_255_255/0.35)_50%,transparent_70%)] translate-x-[-120%] transition-transform duration-1000 group-hover:translate-x-[120%]" />
              <c.icon className="mb-8 h-10 w-10 drop-shadow-lg" />
              <p className="font-display text-2xl font-extrabold">{c.label}</p>
              <p className="mt-1 text-sm text-white/80">{c.sub}</p>
            </motion.button>
          ))}
        </div>
      </section>

      {/* ANNÉES */}
      <section className="mb-16">
        <SectionTitle kicker="Choisis ton millésime" title="Par année" />
        <div className="mb-4 flex gap-2">
          {[
            [false, 'Une année'],
            [true, 'Intervalle'],
          ].map(([v, l]) => (
            <button
              key={String(v)}
              onClick={() => setRange(v as boolean)}
              className={`rounded-full px-4 py-2 text-sm font-semibold transition ${range === v ? 'bg-white text-black' : 'glass'}`}
            >
              {l}
            </button>
          ))}
        </div>
        <div className="glass rounded-3xl p-4 sm:p-6">
          <div className="relative">
            <div ref={wheel} className="no-scrollbar flex snap-x gap-2 overflow-x-auto px-[45%] py-3 [mask-image:linear-gradient(90deg,transparent,#000_12%,#000_88%,transparent)]">
              {YEARS.map((y) => (
                <button
                  key={y}
                  data-year={y}
                  onClick={() => pickYear(y)}
                  className={`shrink-0 snap-center rounded-2xl px-4 py-3 font-display font-semibold transition-all duration-300 ${
                    (range ? y === from || y === to : y === year)
                      ? 'scale-125 bg-white text-black shadow-[0_0_40px_rgba(255,255,255,0.5)]'
                      : range && y > from && y < to
                        ? 'bg-white/15 text-white'
                        : 'text-white/45 hover:text-white'
                  }`}
                >
                  {y}
                </button>
              ))}
            </div>
          </div>
          {range ? (
            <div className="mt-5 space-y-3">
              <p className="text-center font-display text-4xl font-extrabold tabular-nums sm:text-5xl">
                <span className="text-gradient">{from}</span> <span className="text-white/40">–</span> <span className="text-gradient">{to}</span>
              </p>
              <div className="mx-auto grid max-w-md gap-2 text-xs font-semibold text-white/60">
                <label className="flex items-center gap-3">
                  <span className="w-6">De</span>
                  <input type="range" min={YEARS[0]} max={LAST_YEAR} value={from} onChange={(e) => setFrom(Math.min(Number(e.target.value), to))} className="w-full accent-pink-400" aria-label="Première année" />
                </label>
                <label className="flex items-center gap-3">
                  <span className="w-6">À</span>
                  <input type="range" min={YEARS[0]} max={LAST_YEAR} value={to} onChange={(e) => setTo(Math.max(Number(e.target.value), from))} className="w-full accent-cyan-300" aria-label="Dernière année" />
                </label>
              </div>
            </div>
          ) : (
            <div className="mt-5 flex justify-center">
              <input
                type="range"
                min={YEARS[0]}
                max={LAST_YEAR}
                value={year}
                onChange={(e) => setYear(Number(e.target.value))}
                className="w-full accent-pink-400 sm:w-64"
                aria-label="Année"
              />
            </div>
          )}
          <YearButtons start={start} from={range ? from : year} to={range ? to : undefined} />
        </div>
      </section>

      {/* MIX SUR MESURE */}
      <MixCard />

      {/* STYLES */}
      <section>
        <SectionTitle kicker={me ? 'Explore tous les genres' : 'Connecte Spotify pour débloquer'} title="Par style" />
        <div className="flex flex-wrap gap-2.5 sm:gap-3">
          {GENRES.map((g, i) => (
            <motion.button
              key={g.id}
              variants={fadeUp}
              initial="hidden"
              whileInView="show"
              viewport={{ once: true }}
              custom={i * 0.3}
              whileHover={{ scale: 1.08, y: -3 }}
              whileTap={{ scale: 0.95 }}
              onClick={() => start({ kind: 'genre', genreId: g.id })}
              className={`relative overflow-hidden rounded-full px-5 py-3 text-sm font-semibold shadow-lg ${me ? '' : 'opacity-60'}`}
              style={{ background: `linear-gradient(120deg, ${g.colors[0]}, ${g.colors[1]})`, boxShadow: `0 10px 30px -12px ${g.colors[0]}` }}
            >
              <span className="mr-1.5">{g.emoji}</span>
              <span className="drop-shadow">{g.label}</span>
            </motion.button>
          ))}
        </div>
      </section>
    </div>
  );
}

/** Raccourci vers l'écran de la chanson en cours. */
function ResumeCard() {
  const current = useStore((s) => s.current);
  const nowPlaying = useStore((s) => s.nowPlaying);
  const resume = useStore((s) => s.resume);
  const { isPlaying, uri } = usePlayback();
  if (!current) return null;
  const playing = isPlaying && nowPlaying?.key === current.key && (!current.track || uri === current.track.uri);
  return (
    <motion.button
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: 0.3 }}
      whileHover={{ scale: 1.03 }}
      whileTap={{ scale: 0.97 }}
      onClick={resume}
      className="glass mt-6 flex w-full max-w-sm items-center gap-3 rounded-2xl p-2.5 pr-4 text-left"
    >
      <Cover s={current} className="h-14 w-14 shrink-0 rounded-xl" />
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.2em] text-white/55">
          {playing ? (
            <>
              <Equalizer active /> En écoute
            </>
          ) : (
            'Reprendre'
          )}
        </span>
        <span className="block truncate font-semibold">{current.track?.name ?? current.title}</span>
        <span className="block truncate text-sm text-white/60">{current.track?.artists ?? current.artist}</span>
      </span>
      <ChevronRight className="h-5 w-5 shrink-0 text-white/60" />
    </motion.button>
  );
}

/** Boutons de lancement pour une année ou un intervalle. */
function YearButtons({ start, from, to }: { start: (m: Mode) => void; from: number; to?: number }) {
  const label = yearsLabel(from, to);
  const span = to !== undefined && to !== from ? { year: from, to } : { year: from };
  return (
    <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
      <button onClick={() => start({ kind: 'top100', ...span })} className="rounded-full bg-white px-5 py-2.5 text-sm font-bold text-black transition hover:scale-105">
        Top 100 · {label}
      </button>
      <button onClick={() => start({ kind: 'top10', ...span })} className="glass rounded-full px-5 py-2.5 text-sm font-semibold transition hover:scale-105">
        Top 10 · {label}
      </button>
      <button onClick={() => start({ kind: 'number1', ...span })} className="glass rounded-full px-5 py-2.5 text-sm font-semibold transition hover:scale-105">
        N°1 · {label}
      </button>
    </div>
  );
}
