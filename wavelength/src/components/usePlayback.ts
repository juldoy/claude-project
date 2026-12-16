import { useEffect, useState } from 'react';
import { onEmbedState } from '../lib/embedPlayer';
import { getDeviceId, isRemote, onPlayerState, type PlayerState } from '../lib/player';

type Subscribe = (cb: (s: PlayerState) => void) => () => void;

/**
 * État du lecteur. `tickMs` > 0 : la position avance entre deux états reçus (barre, paroles).
 * Sans `tickMs`, le composant ne se redessine que lorsque l'état change vraiment (lecture/pause, chanson).
 */
export function usePlayback(tickMs = 0) {
  return { ...usePlaybackFrom(onPlayerState, tickMs), sdk: Boolean(getDeviceId()) || isRemote() };
}

/** Même chose pour le lecteur intégré (API iFrame). */
export const useEmbedPlayback = (tickMs = 0) => usePlaybackFrom(onEmbedState, tickMs);

function usePlaybackFrom(subscribe: Subscribe, tickMs: number) {
  const [state, setState] = useState<PlayerState & { at: number }>({ paused: true, position: 0, duration: 0, at: 0 });
  const [now, setNow] = useState(0);

  useEffect(() => {
    const off = subscribe((s) =>
      setState((prev) =>
        // Sans minuterie, on ignore les états qui ne changent que la position (évite des rendus inutiles).
        // `at` vient de l'état : un état rejoué à l'abonnement garde l'heure où sa position était exacte.
        !tickMs && prev.paused === s.paused && prev.uri === s.uri && prev.duration === s.duration ? prev : { ...s, at: s.at ?? Date.now() },
      ),
    );
    return () => {
      off();
    };
  }, [subscribe, tickMs]);

  useEffect(() => {
    if (state.paused || !tickMs) return;
    const id = setInterval(() => setNow(Date.now()), tickMs);
    return () => clearInterval(id);
  }, [state.paused, tickMs]);

  const position = state.paused || !tickMs ? state.position : Math.min(state.duration, state.position + Math.max(0, now - state.at));
  return { isPlaying: !state.paused, position, duration: state.duration, uri: state.uri };
}
