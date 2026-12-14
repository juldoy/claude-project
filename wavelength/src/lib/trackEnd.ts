import type { PlayerState } from './player';

type Seen = PlayerState & { at: number };

/** Position estimée de l'état précédent au moment `now` (les états du lecteur arrivent par à-coups). */
const reached = (prev: Seen, now: number) => prev.position + (prev.paused ? 0 : now - prev.at);
/** La chanson précédente était vraiment arrivée à sa fin (à 8 s près). */
const nearEnd = (prev: Seen, now: number) => prev.duration > 0 && reached(prev, now) >= prev.duration - 8000;

/** Fin de morceau détectée par le SDK : il repasse en pause à la position 0 juste après avoir joué. */
export const isTrackEnd = (prev: Seen | null, st: PlayerState, now: number) =>
  Boolean(prev && !prev.paused && st.paused && st.position === 0 && (!prev.uri || prev.uri === st.uri) && nearEnd(prev, now));

/**
 * Fin de chanson : le lecteur web repasse à 0, ou l'app Spotify enchaîne sur autre chose (sa lecture auto).
 * Dans les deux cas, la chanson qu'on jouait doit avoir atteint sa fin : un état en retard ou le
 * changement de chanson qu'on vient de demander ne compte pas.
 */
export function isEnded(prev: Seen | null, st: PlayerState, now: number, remote: boolean, started: string | null) {
  if (isTrackEnd(prev, st, now)) return true;
  return Boolean(remote && started && prev?.uri === started && st.uri && st.uri !== started && nearEnd(prev, now));
}
