import { useEffect, useState } from 'react';
import { onEmbedState } from '../lib/embedPlayer';
import { getDeviceId, isRemote, onPlayerState, type PlayerState } from '../lib/player';

type Subscribe = (cb: (s: PlayerState) => void) => () => void;

/** État du lecteur Web Playback, avec position interpolée pour une barre fluide. */
export function usePlayback() {
  return { ...usePlaybackFrom(onPlayerState), sdk: Boolean(getDeviceId()) || isRemote() };
}

/** Même chose pour le lecteur intégré (API iFrame). */
export const useEmbedPlayback = () => usePlaybackFrom(onEmbedState);

function usePlaybackFrom(subscribe: Subscribe) {
  const [state, setState] = useState<PlayerState & { at: number }>({ paused: true, position: 0, duration: 0, at: 0 });
  const [now, setNow] = useState(0);

  useEffect(() => {
    const off = subscribe((s) => setState({ ...s, at: Date.now() }));
    return () => {
      off();
    };
  }, [subscribe]);

  useEffect(() => {
    if (state.paused) return;
    const id = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(id);
  }, [state.paused]);

  const position = state.paused ? state.position : Math.min(state.duration, state.position + Math.max(0, now - state.at));
  return { isPlaying: !state.paused, position, duration: state.duration, uri: state.uri };
}
