import { useEffect, useState } from 'react';
import { getDeviceId, onPlayerState, type PlayerState } from '../lib/player';

/** État du lecteur Web Playback, avec position interpolée pour une barre fluide. */
export function usePlayback() {
  const [state, setState] = useState<PlayerState & { at: number }>({ paused: true, position: 0, duration: 0, at: 0 });
  const [now, setNow] = useState(0);

  useEffect(() => {
    const off = onPlayerState((s) => setState({ ...s, at: Date.now() }));
    return () => {
      off();
    };
  }, []);

  useEffect(() => {
    if (state.paused) return;
    const id = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(id);
  }, [state.paused]);

  const position = state.paused ? state.position : Math.min(state.duration, state.position + Math.max(0, now - state.at));
  return { isPlaying: !state.paused, position, duration: state.duration, uri: state.uri, sdk: Boolean(getDeviceId()) };
}
