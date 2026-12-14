import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { Me, TrackLite } from '../lib/spotifyApi';
import type { Mode } from '../lib/suggest';
import { hasSession } from '../lib/spotifyAuth';
import { initPlayer, unlockAudio } from '../lib/player';

export type Suggestion = {
  key: string;
  title: string;
  artist: string;
  year?: number;
  rank?: number;
  peak?: number;
  weeks?: number;
  peakDate?: string;
  peakWeeks?: number;
  debut?: string;
  source: 'billboard' | 'genre';
  modeLabel: string;
  track?: TrackLite;
  shownAt: number;
};

type State = {
  me: Me | null;
  view: 'home' | 'discover' | 'history';
  mode: Mode;
  seen: string[];
  history: Suggestion[];
  liked: string[]; // clés de chansons
  trackCache: Record<string, TrackLite | null>;
  playlistId: string | null;
  nowPlaying: Suggestion | null;
  /** Chanson affichée sur l'écran Découverte. */
  current: Suggestion | null;
  accent: [string, string];
  toast: string | null;
  skipTick: number;
  autoplay: boolean;
  /** Chanson dont les paroles sont affichées. */
  lyrics: Suggestion | null;
  /** iPhone : l'app Spotify est en veille, la chanson attend qu'on la réveille. */
  wake: Suggestion | null;
  /** Chanson que l'app Spotify vient d'enchaîner depuis notre file (l'écran Découverte la suit). */
  synced: Suggestion | null;
  showLyrics: (s: Suggestion | null) => void;
  skip: () => void;

  setMe: (me: Me | null) => void;
  go: (view: State['view']) => void;
  start: (mode: Mode) => void;
  /** Retour à l'écran de la chanson en cours, sans en tirer une nouvelle. */
  resume: () => void;
  openSong: (s: Suggestion) => void;
  markSeen: (s: Suggestion) => void;
  toggleLike: (key: string) => void;
  cacheTrack: (key: string, t: TrackLite | null) => void;
  setPlaylistId: (id: string) => void;
  play: (s: Suggestion | null) => void;
  setAccent: (c: [string, string]) => void;
  notify: (msg: string | null) => void;
  resetSeen: () => void;
};

export const useStore = create<State>()(
  persist(
    (set) => ({
      me: null,
      view: 'home',
      mode: { kind: 'surprise' },
      seen: [],
      history: [],
      liked: [],
      trackCache: {},
      playlistId: null,
      nowPlaying: null,
      current: null,
      accent: ['#ff3cac', '#2b86c5'],
      toast: null,
      skipTick: 0,
      autoplay: false,
      lyrics: null,
      wake: null,
      synced: null,
      showLyrics: (lyrics) => set({ lyrics }),
      skip: () => set((st) => ({ skipTick: st.skipTick + 1 })),

      setMe: (me) => set({ me }),
      go: (view) => set({ view }),
      start: (mode) => {
        // Clic sur Surprends-moi / une catégorie : on prépare le lecteur et la 1re chanson démarre seule.
        if (hasSession()) {
          unlockAudio();
          void initPlayer();
        }
        set({ mode, view: 'discover', autoplay: true, current: null });
      },
      resume: () => {
        set({ view: 'discover' });
      },
      openSong: (s) => {
        set({ current: s, view: 'discover' });
        window.scrollTo({ top: 0 });
      },
      markSeen: (s) =>
        set((st) => ({
          seen: st.seen.includes(s.key) ? st.seen : [...st.seen, s.key],
          history: [s, ...st.history].slice(0, 500),
        })),
      toggleLike: (key) =>
        set((st) => ({ liked: st.liked.includes(key) ? st.liked.filter((k) => k !== key) : [...st.liked, key] })),
      cacheTrack: (key, t) => set((st) => ({ trackCache: { ...st.trackCache, [key]: t } })),
      setPlaylistId: (playlistId) => set({ playlistId }),
      play: (nowPlaying) => set({ nowPlaying }),
      setAccent: (accent) => set({ accent }),
      notify: (toast) => set({ toast }),
      resetSeen: () => set({ seen: [] }),
    }),
    {
      name: 'wl.store',
      partialize: (s) => ({
        // Mode et chanson courante : après un rafraîchissement, « Reprendre » ramène à la même chanson.
        mode: s.mode,
        current: s.current,
        seen: s.seen,
        history: s.history,
        liked: s.liked,
        trackCache: s.trackCache,
        playlistId: s.playlistId,
      }),
    },
  ),
);
