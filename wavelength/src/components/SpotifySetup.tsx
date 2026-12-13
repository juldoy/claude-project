import { motion } from 'framer-motion';
import { Check, Copy, X } from 'lucide-react';
import { useState } from 'react';
import { createPortal } from 'react-dom';
import { getClientId, login, REDIRECT_URI, setClientId } from '../lib/spotifyAuth';

/** Fenêtre de configuration : coller le Client ID de son app Spotify. */
export function SpotifySetup({ onClose }: { onClose: () => void }) {
  const [id, setId] = useState(getClientId());
  const [copied, setCopied] = useState(false);
  const [err, setErr] = useState('');

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(REDIRECT_URI);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      /* copie refusée : l'adresse reste visible */
    }
  };

  return createPortal(
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/70 p-4 backdrop-blur-sm" onClick={onClose}>
      <motion.div
        initial={{ opacity: 0, scale: 0.92, y: 20 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        onClick={(e) => e.stopPropagation()}
        className="glass relative w-full max-w-md rounded-3xl bg-[#120f1d]/90 p-6"
      >
        <button onClick={onClose} className="absolute top-4 right-4 grid h-9 w-9 place-items-center rounded-full hover:bg-white/10" aria-label="Fermer">
          <X className="h-4 w-4" />
        </button>
        <h2 className="font-display text-xl font-bold">Connecter Spotify</h2>
        <ol className="mt-4 list-decimal space-y-2 pl-5 text-sm text-white/75">
          <li>
            Ouvre ton app sur{' '}
            <a className="text-[#1DB954] underline" href="https://developer.spotify.com/dashboard" target="_blank" rel="noreferrer">
              developer.spotify.com/dashboard
            </a>{' '}
            (celle de PianoFlow fonctionne).
          </li>
          <li>Dans <b>Edit settings → Redirect URIs</b>, ajoute cette adresse :</li>
        </ol>
        <button onClick={copy} className="mt-2 flex w-full items-center gap-2 rounded-xl bg-black/40 px-3 py-2.5 text-left font-mono text-xs break-all">
          <span className="flex-1">{REDIRECT_URI}</span>
          {copied ? <Check className="h-4 w-4 shrink-0 text-emerald-300" /> : <Copy className="h-4 w-4 shrink-0" />}
        </button>
        <ol start={3} className="mt-3 list-decimal space-y-2 pl-5 text-sm text-white/75">
          <li>Coche <b>Web API</b> et <b>Web Playback SDK</b>, puis colle le <b>Client ID</b> ici :</li>
        </ol>
        <input
          value={id}
          onChange={(e) => setId(e.target.value)}
          placeholder="Client ID (32 caractères)"
          className="mt-2 w-full rounded-xl border border-white/15 bg-black/40 px-3 py-3 text-base outline-none focus:border-pink-400"
        />
        {err && <p className="mt-2 text-sm text-rose-300">{err}</p>}
        <button
          disabled={id.trim().length < 20}
          onClick={async () => {
            setClientId(id);
            try {
              await login();
            } catch (e) {
              setErr((e as Error).message);
            }
          }}
          className="mt-5 w-full rounded-full bg-[#1DB954] py-3 font-bold text-black transition enabled:hover:scale-[1.02] disabled:opacity-40"
        >
          Enregistrer et me connecter
        </button>
      </motion.div>
    </div>,
    document.body,
  );
}
