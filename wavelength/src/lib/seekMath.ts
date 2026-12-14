/** Position (ms) visée sur une barre, bornée entre 0 et la durée. */
export function ratioToMs(clientX: number, rect: { left: number; width: number }, duration: number) {
  if (!rect.width || !duration) return 0;
  const r = Math.min(1, Math.max(0, (clientX - rect.left) / rect.width));
  return Math.round(r * duration);
}

export const fmtTime = (ms: number) => `${Math.floor(ms / 60000)}:${String(Math.floor((ms % 60000) / 1000)).padStart(2, '0')}`;
