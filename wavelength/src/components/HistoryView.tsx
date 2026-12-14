import { motion } from 'framer-motion';
import { ArrowLeft, ExternalLink, Heart, Music2, Play, RotateCcw } from 'lucide-react';
import { useState } from 'react';
import { playSuggestion, spotifyLink, toggleLike } from '../lib/actions';
import { useStore } from '../store/useStore';
import { Cover } from './Cover';

export function HistoryView() {
  const { history, liked, seen, resetSeen, notify, go, current, resume } = useStore();
  const [tab, setTab] = useState<'all' | 'liked'>('all');
  const list = tab === 'all' ? history : history.filter((s) => liked.includes(s.key));
  const unique = list.filter((s, i) => list.findIndex((x) => x.key === s.key) === i);

  return (
    <div className="mx-auto max-w-3xl px-5 pt-8 pb-40 sm:px-8">
      <div className="mb-6 flex items-center justify-between gap-3">
        <button onClick={() => go('home')} className="glass flex items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold transition hover:bg-white/15">
          <ArrowLeft className="h-4 w-4" /> Accueil
        </button>
        {current && (
          <button onClick={resume} className="glass flex min-w-0 items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold transition hover:bg-white/15">
            <Music2 className="h-4 w-4 shrink-0" /> <span className="truncate">Retour à la chanson</span>
          </button>
        )}
      </div>
      <h1 className="font-display text-4xl font-extrabold">Ton voyage musical</h1>
      <p className="mt-2 text-white/60">{seen.length} chansons découvertes · {liked.length} coups de cœur</p>
      <div className="mt-6 flex flex-wrap items-center gap-2">
        {(['all', 'liked'] as const).map((t) => (
          <button key={t} onClick={() => setTab(t)} className={`rounded-full px-4 py-2 text-sm font-semibold transition ${tab === t ? 'bg-white text-black' : 'glass'}`}>
            {t === 'all' ? 'Tout' : '❤️ Coups de cœur'}
          </button>
        ))}
        <button
          onClick={() => {
            if (confirm('Permettre à nouveau toutes les suggestions déjà vues ?')) {
              resetSeen();
              notify('Mémoire des suggestions réinitialisée');
            }
          }}
          className="glass ml-auto flex items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold text-white/70"
        >
          <RotateCcw className="h-4 w-4" /> Réinitialiser
        </button>
      </div>
      <ul className="mt-6 space-y-2">
        {unique.length === 0 && <li className="glass rounded-2xl p-8 text-center text-white/60">Rien encore — lance une découverte !</li>}
        {unique.map((s, i) => (
          <motion.li
            key={s.key + s.shownAt}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: Math.min(i, 15) * 0.03 }}
            className="glass group flex items-center gap-3 rounded-2xl p-2.5 pr-3"
          >
            <Cover s={s} className="h-14 w-14 shrink-0 rounded-xl" />
            <div className="min-w-0 flex-1">
              <p className="truncate font-semibold">{s.track?.name ?? s.title}</p>
              <p className="truncate text-sm text-white/60">
                {s.track?.artists ?? s.artist} {s.year && `· ${s.year}`}
              </p>
              <p className="truncate text-[11px] uppercase tracking-wider text-white/35">{s.modeLabel}</p>
            </div>
            <button onClick={() => playSuggestion(s)} className="grid h-10 w-10 place-items-center rounded-full hover:bg-white/10" aria-label="Écouter">
              <Play className="h-4 w-4 fill-white" />
            </button>
            <button onClick={() => toggleLike(s)} className="grid h-10 w-10 place-items-center rounded-full hover:bg-white/10" aria-label="J’adore">
              <Heart className={`h-4 w-4 ${liked.includes(s.key) ? 'fill-emerald-300 text-emerald-300' : ''}`} />
            </button>
            <a href={spotifyLink(s)} target="_blank" rel="noreferrer" className="grid h-10 w-10 place-items-center rounded-full text-[#1DB954] hover:bg-white/10" aria-label="Ouvrir dans Spotify">
              <ExternalLink className="h-4 w-4" />
            </a>
          </motion.li>
        ))}
      </ul>
    </div>
  );
}
