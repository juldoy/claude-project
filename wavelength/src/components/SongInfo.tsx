import { motion } from 'framer-motion';
import { Calendar, Clock, Crown, Disc3, Flame, TrendingUp, Trophy } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { getRun } from '../lib/runs';
import type { Suggestion } from '../store/useStore';

const THIS_YEAR = new Date().getFullYear();
const DAY = 86_400_000;

const fmtDuration = (ms: number) => `${Math.floor(ms / 60000)}:${String(Math.floor((ms % 60000) / 1000)).padStart(2, '0')}`;
const toDate = (iso: string) => new Date(`${iso.slice(0, 10)}T12:00:00`);
const fmtDate = (d: Date, short = false) =>
  d.toLocaleDateString('fr-CA', { day: 'numeric', month: short ? 'short' : 'long', year: 'numeric' });

/** Année de sortie : pour un hit Billboard, l'album Spotify peut être une compilation plus récente. */
function releaseYear(s: Suggestion) {
  const spotify = s.track?.year;
  const debut = s.debut ? Number(s.debut.slice(0, 4)) : s.year;
  if (debut && spotify) return Math.min(debut, spotify);
  return debut ?? spotify;
}

const fade = (i: number) => ({
  initial: { opacity: 0, y: 14 },
  animate: { opacity: 1, y: 0 },
  transition: { delay: 0.08 * i, duration: 0.45, ease: [0.22, 1, 0.36, 1] as const },
});

export function YearCard({ s }: { s: Suggestion }) {
  const year = releaseYear(s);
  const age = year ? THIS_YEAR - year : null;
  const decade = year ? `Années ${String(Math.floor(year / 10) * 10).slice(2)}` : null;
  const exactRelease = s.track?.releaseDate && s.track.releaseDate.length >= 10 && Number(s.track.releaseDate.slice(0, 4)) === year ? fmtDate(toDate(s.track.releaseDate)) : null;
  if (!year) return null;
  return (
    <motion.div {...fade(0)} className="glass relative overflow-hidden rounded-3xl p-5">
          {/* Grande année en filigrane */}
          <span className="pointer-events-none absolute -right-3 -bottom-8 font-display text-[7.5rem] leading-none font-extrabold text-white/[0.06]">{year}</span>
          <p className="flex items-center gap-1.5 text-xs font-semibold text-white/55">
            <Calendar className="h-3.5 w-3.5" /> Année de sortie
          </p>
          <p className="mt-1 bg-gradient-to-r from-white via-pink-200 to-cyan-200 bg-clip-text font-display text-6xl leading-none font-extrabold text-transparent sm:text-7xl">{year}</p>
          <div className="mt-3 flex flex-wrap items-center gap-2 text-sm">
            {age !== null && age > 0 && <span className="rounded-full bg-white/10 px-3 py-1 font-semibold">Il y a {age} an{age > 1 ? 's' : ''}</span>}
            {decade && <span className="rounded-full bg-white/10 px-3 py-1 font-semibold">{decade}</span>}
            {exactRelease && <span className="text-white/60">Sortie le {exactRelease}</span>}
          </div>
          {s.debut && <p className="mt-2 text-xs text-white/50">Entrée au Hot 100 le {fmtDate(toDate(s.debut))}</p>}
        </motion.div>
  );
}

export function SongInfo({ s }: { s: Suggestion }) {

  const stats: { icon: typeof Crown; value: string; label: string; sub?: string; gold?: boolean }[] = [];
  if (s.peak) {
    stats.push({
      icon: s.peak === 1 ? Crown : TrendingUp,
      value: s.peak === 1 ? 'N°1' : `#${s.peak}`,
      label: 'Sommet Billboard',
      sub: [s.peakDate && `le ${fmtDate(toDate(s.peakDate), true)}`, s.peakWeeks && `${s.peakWeeks} sem. au sommet`].filter(Boolean).join('\n'),
      gold: s.peak === 1,
    });
  }
  if (s.weeks) stats.push({ icon: Flame, value: String(s.weeks), label: 'Semaines au Hot 100' });
  if (s.rank) stats.push({ icon: Trophy, value: `#${s.rank}`, label: `Palmarès de ${s.year}` });
  if (s.track?.durationMs) stats.push({ icon: Clock, value: fmtDuration(s.track.durationMs), label: 'Durée' });

  return (
    <div className="mt-6 space-y-3 text-left">
      <div className="md:hidden">
        <YearCard s={s} />
      </div>

      {stats.length > 0 && (
        <div className="grid grid-cols-2 gap-3">
          {stats.map((st, i) => (
            <motion.div
              key={st.label}
              {...fade(i + 1)}
              className={`relative overflow-hidden rounded-2xl p-4 ${st.gold ? 'bg-gradient-to-br from-amber-300 via-amber-400 to-orange-500 text-black shadow-[0_15px_40px_-15px_rgba(251,191,36,0.8)]' : 'glass'}`}
            >
              <st.icon className={`absolute top-3.5 right-3.5 h-5 w-5 ${st.gold ? 'text-black/40' : 'text-white/25'}`} />
              <p className="font-display text-3xl leading-none font-extrabold">{st.value}</p>
              <p className={`mt-2 text-xs font-semibold ${st.gold ? 'text-black/70' : 'text-white/55'}`}>{st.label}</p>
              {st.sub && <p className={`mt-1 whitespace-pre-line text-[11px] leading-snug font-medium ${st.gold ? 'text-black/75' : 'text-white/70'}`}>{st.sub}</p>}
            </motion.div>
          ))}
        </div>
      )}

      {s.rank && s.year && s.debut && <ChartRun year={s.year} rank={s.rank} debut={s.debut} delay={stats.length + 1} />}

      {s.track?.popularity !== undefined && s.track.popularity > 0 && (
        <motion.div {...fade(stats.length + 2)} className="glass rounded-2xl p-4">
          <div className="flex items-baseline justify-between text-xs font-semibold text-white/55">
            <span>Popularité sur Spotify aujourd’hui</span>
            <span className="font-display text-lg text-white">{s.track.popularity}<span className="text-xs text-white/50">/100</span></span>
          </div>
          <div className="mt-2 h-2 overflow-hidden rounded-full bg-white/10">
            <motion.div className="h-full rounded-full bg-gradient-to-r from-pink-500 to-cyan-300" initial={{ width: 0 }} animate={{ width: `${s.track.popularity}%` }} transition={{ duration: 1, delay: 0.3 }} />
          </div>
        </motion.div>
      )}

      {s.track?.album && (
        <motion.div {...fade(stats.length + 3)} className="glass flex items-center gap-3 rounded-2xl p-3">
          {s.track.image ? <img src={s.track.image} alt="" className="h-14 w-14 shrink-0 rounded-xl object-cover shadow-lg" /> : <Disc3 className="h-10 w-10 shrink-0 text-white/40" />}
          <div className="min-w-0">
            <p className="text-xs font-semibold text-white/50">Album</p>
            <p className="truncate font-semibold">{s.track.album}</p>
          </div>
        </motion.div>
      )}
    </div>
  );
}

/** Parcours semaine par semaine au Hot 100 : #1 en haut, #100 en bas. */
function ChartRun({ year, rank, debut, delay }: { year: number; rank: number; debut: string; delay: number }) {
  const [run, setRun] = useState<{ id: string; data: number[] | null } | null>(null);
  const [hover, setHover] = useState<number | null>(null);
  const id = `${year}:${rank}`;

  useEffect(() => {
    let alive = true;
    getRun(year, rank).then((data) => alive && setRun({ id, data }));
    return () => {
      alive = false;
    };
  }, [year, rank, id]);

  const data = run?.id === id ? run.data : null;
  // Une chanson qui revient chaque année (Noël…) : on garde la série de semaines autour de son sommet.
  const { pts, offset } = useMemo(() => {
    if (!data?.length) return { pts: [] as number[], offset: 0 };
    const charted = data.filter(Boolean);
    const peakI = data.indexOf(Math.min(...charted));
    const gapAt = (i: number, dir: 1 | -1) => [...Array(8).keys()].every((k) => !data[i + dir * k]);
    let lo = peakI;
    while (lo > 0 && !gapAt(lo - 1, -1)) lo--;
    let hi = peakI;
    while (hi < data.length - 1 && !gapAt(hi + 1, 1)) hi++;
    while (!data[lo]) lo++;
    while (!data[hi]) hi--;
    return { pts: data.slice(lo, hi + 1), offset: lo };
  }, [data]);
  if (pts.length < 2) return null;

  const W = 100;
  const H = 100;
  const x = (i: number) => (i / (pts.length - 1)) * W;
  const y = (p: number) => ((p - 1) / 99) * H;
  // Lignes interrompues pendant les semaines hors palmarès.
  const segs: string[] = [];
  let cur = '';
  pts.forEach((p, i) => {
    if (!p) {
      if (cur) segs.push(cur);
      cur = '';
      return;
    }
    cur += `${cur ? 'L' : 'M'}${x(i).toFixed(2)},${y(p).toFixed(2)}`;
  });
  if (cur) segs.push(cur);
  const area = segs.map((d) => {
    const nums = d.slice(1).split(/L/).map((c) => c.split(',')[0]);
    return `${d}L${nums[nums.length - 1]},${H}L${nums[0]},${H}Z`;
  });
  const best = Math.min(...pts.filter(Boolean));
  const bestI = pts.indexOf(best);
  const start = toDate(debut).getTime();
  const weekDate = (i: number) => fmtDate(new Date(start + (i + offset) * 7 * DAY), true);
  const h = hover !== null && pts[hover] ? hover : null;

  return (
    <motion.div {...fade(delay)} className="glass rounded-2xl p-4">
      <div className="flex items-baseline justify-between">
        <p className="text-xs font-semibold text-white/55">Parcours au Billboard Hot 100</p>
        <p className="text-[11px] text-white/40">{pts.filter(Boolean).length} semaines</p>
      </div>
      <div
        className="relative mt-3 h-28 touch-none"
        onPointerMove={(e) => {
          const r = e.currentTarget.getBoundingClientRect();
          setHover(Math.round(((e.clientX - r.left) / r.width) * (pts.length - 1)));
        }}
        onPointerLeave={() => setHover(null)}
        role="img"
        aria-label={`Entrée #${pts[0]}, sommet #${best} à la semaine ${bestI + 1}, ${pts.filter(Boolean).length} semaines au palmarès`}
      >
        {/* Repères #1, #50, #100 */}
        {[1, 50, 100].map((p) => (
          <div key={p} className="absolute inset-x-0 border-t border-dashed border-white/10" style={{ top: `${y(p)}%` }}>
            <span className="absolute -top-2 -left-0.5 bg-transparent text-[9px] text-white/30">#{p}</span>
          </div>
        ))}
        <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className="absolute inset-0 h-full w-full overflow-visible">
          <defs>
            <linearGradient id="runFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#f472b6" stopOpacity="0.35" />
              <stop offset="1" stopColor="#f472b6" stopOpacity="0" />
            </linearGradient>
          </defs>
          {area.map((d, i) => (
            <path key={`a${i}`} d={d} fill="url(#runFill)" />
          ))}
          {segs.map((d, i) => (
            <motion.path
              key={`l${i}`}
              d={d}
              fill="none"
              stroke="#f472b6"
              strokeWidth="2"
              strokeLinejoin="round"
              strokeLinecap="round"
              vectorEffect="non-scaling-stroke"
              initial={{ pathLength: 0 }}
              animate={{ pathLength: 1 }}
              transition={{ duration: 1.1, ease: 'easeOut', delay: 0.2 }}
            />
          ))}
        </svg>
        {/* Sommet */}
        <div className="pointer-events-none absolute" style={{ left: `${x(bestI)}%`, top: `${y(best)}%` }}>
          <span className="absolute h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full bg-amber-300 ring-2 ring-[#120f1d]" />
          {h === null && (
            <span className={`absolute -translate-y-[130%] rounded-md bg-amber-300 px-1.5 py-0.5 text-[10px] font-bold whitespace-nowrap text-black ${x(bestI) > 70 ? '-translate-x-full' : x(bestI) < 30 ? '' : '-translate-x-1/2'}`}>
              Sommet #{best}
            </span>
          )}
        </div>
        {/* Survol */}
        {h !== null && (
          <>
            <div className="pointer-events-none absolute inset-y-0 w-px bg-white/40" style={{ left: `${x(h)}%` }} />
            <div className="pointer-events-none absolute" style={{ left: `${x(h)}%`, top: `${y(pts[h])}%` }}>
              <span className="absolute h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-white ring-2 ring-[#120f1d]" />
              <span className={`absolute rounded-lg bg-black/85 px-2 py-1 text-[11px] whitespace-nowrap ${x(h) > 60 ? '-translate-x-[110%]' : 'translate-x-2'} ${y(pts[h]) > 60 ? '-translate-y-[120%]' : 'translate-y-1'}`}>
                <b className="font-display">#{pts[h]}</b> <span className="text-white/60">· sem. du {weekDate(h)}</span>
              </span>
            </div>
          </>
        )}
      </div>
      <div className="mt-2 flex justify-between text-[10px] text-white/40">
        <span>{weekDate(0)}</span>
        <span>{weekDate(pts.length - 1)}</span>
      </div>
    </motion.div>
  );
}
