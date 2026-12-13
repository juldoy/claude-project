import { AnimatePresence, motion } from 'framer-motion';
import { useEffect } from 'react';
import { AuroraBackground } from './components/AuroraBackground';
import { Discover } from './components/Discover';
import { Header } from './components/Header';
import { HistoryView } from './components/HistoryView';
import { Home } from './components/Home';
import { LyricsPanel } from './components/Lyrics';
import { MiniPlayer } from './components/MiniPlayer';
import { Toast } from './components/Toast';
import { getMe } from './lib/spotifyApi';
import { handleCallback, hasSession } from './lib/spotifyAuth';
import { useStore } from './store/useStore';

export default function App() {
  const { view, mode, setMe, notify, setAccent } = useStore();

  useEffect(() => {
    (async () => {
      const err = await handleCallback();
      if (err) notify(err);
      if (hasSession()) {
        try {
          const me = await getMe();
          setMe(me);
          notify(`Connecté en tant que ${me.display_name} 🎧`);
        } catch {
          setMe(null);
        }
      }
    })();
  }, [setMe, notify]);

  useEffect(() => {
    window.scrollTo({ top: 0 });
    if (view === 'home') setAccent(['#ff3cac', '#2b86c5']);
  }, [view, setAccent]);

  return (
    <>
      <AuroraBackground />
      <Header />
      <AnimatePresence mode="wait">
        <motion.main className="overflow-x-clip" key={view === 'discover' ? `d${JSON.stringify(mode)}` : view} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -12 }} transition={{ duration: 0.3 }}>
          {view === 'home' && <Home />}
          {view === 'discover' && <Discover key={JSON.stringify(mode)} />}
          {view === 'history' && <HistoryView />}
        </motion.main>
      </AnimatePresence>
      <MiniPlayer />
      <LyricsPanel />
      <Toast />
    </>
  );
}
