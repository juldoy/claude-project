import { History, LogOut, Settings } from 'lucide-react';
import { useState } from 'react';
import { SpotifySetup } from './SpotifySetup';
import { login, logout, isConfigured } from '../lib/spotifyAuth';
import { useStore } from '../store/useStore';

const SpotifyIcon = () => (
  <svg viewBox="0 0 24 24" className="h-5 w-5" fill="currentColor" aria-hidden>
    <path d="M12 0a12 12 0 1 0 0 24 12 12 0 0 0 0-24zm5.5 17.3a.75.75 0 0 1-1 .25c-2.9-1.77-6.5-2.17-10.8-1.2a.75.75 0 1 1-.33-1.46c4.7-1.07 8.7-.6 11.9 1.37.36.22.47.68.25 1.04zm1.47-3.27a.94.94 0 0 1-1.29.31c-3.3-2.03-8.35-2.62-12.26-1.43a.94.94 0 1 1-.55-1.8c4.47-1.35 10.02-.7 13.8 1.63.44.27.58.85.3 1.29zm.13-3.4C15.15 8.3 8.6 8.08 4.8 9.23a1.13 1.13 0 1 1-.65-2.16c4.36-1.32 11.6-1.07 16.15 1.63a1.13 1.13 0 0 1-1.15 1.94z" />
  </svg>
);

export function Header() {
  const { me, go, setMe, history } = useStore();
  const [setup, setSetup] = useState(false);

  const onLogin = () => (isConfigured() ? login() : setSetup(true));

  return (
    <header className="sticky top-0 z-30 border-b border-white/5 bg-[#07060d]/40 backdrop-blur-xl">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-5 sm:px-8">
        <button onClick={() => go('home')} className="flex items-center gap-2.5">
          <img src={`${import.meta.env.BASE_URL}favicon.svg`} alt="" className="h-9 w-9 rounded-xl shadow-[0_0_25px_rgba(255,60,172,0.6)]" />
          <span className="hidden font-display text-lg font-extrabold tracking-tight min-[400px]:inline">Wavelength</span>
        </button>
        <div className="flex items-center gap-2">
          <button onClick={() => go('history')} className="glass flex items-center gap-2 rounded-full px-3.5 py-2 text-sm font-semibold transition hover:bg-white/15" title="Historique">
            <History className="h-4 w-4" />
            <span className="hidden sm:inline">Historique</span>
            {history.length > 0 && <span className="rounded-full bg-white/15 px-1.5 text-xs tabular-nums">{history.length}</span>}
          </button>
          {me ? (
            <div className="glass flex items-center gap-2 rounded-full py-1 pr-1 pl-1">
              {me.images?.[0] ? (
                <img src={me.images[0].url} alt="" className="h-8 w-8 rounded-full object-cover" />
              ) : (
                <span className="grid h-8 w-8 place-items-center rounded-full bg-[#1DB954] font-bold text-black">{me.display_name?.[0]}</span>
              )}
              <span className="hidden max-w-32 truncate text-sm font-semibold sm:inline">{me.display_name}</span>
              <button onClick={() => (logout(), setMe(null))} className="grid h-8 w-8 place-items-center rounded-full text-white/60 hover:bg-white/10 hover:text-white" title="Déconnexion" aria-label="Déconnexion">
                <LogOut className="h-4 w-4" />
              </button>
            </div>
          ) : (
            <>
            <button onClick={() => setSetup(true)} className="glass grid h-10 w-10 place-items-center rounded-full text-white/70 hover:text-white" title="Réglages Spotify" aria-label="Réglages Spotify">
              <Settings className="h-4 w-4" />
            </button>
            <button onClick={onLogin} className="flex items-center gap-2 rounded-full bg-[#1DB954] px-4 py-2 text-sm font-bold text-black shadow-[0_0_30px_-5px_#1DB954] transition hover:scale-105">
              <SpotifyIcon /> <span className="hidden sm:inline">Connecter Spotify</span>
              <span className="sm:hidden">Connexion</span>
            </button>
            </>
          )}
        </div>
      </div>
      {setup && <SpotifySetup onClose={() => setSetup(false)} />}
    </header>
  );
}
