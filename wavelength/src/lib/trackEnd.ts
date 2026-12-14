import type { PlayerState } from './player';

/** Fin de morceau détectée par le SDK : il repasse en pause à la position 0 juste après avoir joué. */
export const isTrackEnd = (prev: PlayerState | null, st: PlayerState) =>
  Boolean(prev && !prev.paused && prev.position > 0 && st.paused && st.position === 0 && (!prev.uri || prev.uri === st.uri));

/** Fin de chanson : le lecteur web repasse à 0, ou l'app Spotify enchaîne sur autre chose (sa lecture auto). */
export function isEnded(prev: PlayerState | null, st: PlayerState, remote: boolean, started: string | null) {
  if (isTrackEnd(prev, st)) return true;
  return Boolean(remote && started && prev?.uri === started && st.uri && st.uri !== started);
}
