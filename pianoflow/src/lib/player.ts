import { useEffect, useState, useSyncExternalStore } from 'react';
import * as sp from './spotify';

// Shared playback state, polled from Spotify Connect and interpolated between polls.
interface P { st: sp.PlayerState | null; track: sp.Track | null; loopA: number | null; loopB: number | null; error: string | null; busy: boolean }
let p: P = { st: null, track: null, loopA: null, loopB: null, error: null, busy: false };
const subs = new Set<() => void>();
const set = (x: Partial<P>) => { p = { ...p, ...x }; subs.forEach(f => f()); };
export const usePlayer = () => useSyncExternalStore(cb => { subs.add(cb); return () => subs.delete(cb); }, () => p);

export function positionNow(): number {
  const s = p.st;
  if (!s) return 0;
  return s.playing ? Math.min(s.durationMs || Infinity, s.progressMs + (Date.now() - s.at)) : s.progressMs;
}

async function guard(fn: () => Promise<unknown>) {
  set({ busy: true, error: null });
  try { await fn(); setTimeout(poll, 350); }
  catch (e) { set({ error: (e as Error).message }); }
  finally { set({ busy: false }); }
}

export const playTrack = (t: sp.Track, from = 0) => guard(async () => {
  set({ track: t, loopA: null, loopB: null });
  await sp.play(t.uri, from);
  set({ st: { playing: true, progressMs: from, trackId: t.id, durationMs: t.durationMs, at: Date.now() } });
});
export const togglePlay = () => guard(async () => {
  const mine = p.track && p.st?.trackId === p.track.id;
  if (p.st?.playing) { await sp.pause(); set({ st: { ...p.st, playing: false, progressMs: positionNow(), at: Date.now() } }); }
  else if (!mine && p.track) await sp.play(p.track.uri, 0);
  else await sp.resume();
});
export const seekTo = (ms: number) => guard(async () => { await sp.seek(ms); if (p.st) set({ st: { ...p.st, progressMs: ms, at: Date.now() } }); });
export const seekBy = (d: number) => seekTo(Math.max(0, positionNow() + d));
export const pauseIfPlaying = () => { if (p.st?.playing) guard(() => sp.pause()); };
export const setTrack = (t: sp.Track | null) => set({ track: t, loopA: null, loopB: null });
export function cycleLoop() {
  const pos = positionNow();
  if (p.loopA === null) set({ loopA: pos });
  else if (p.loopB === null && pos > p.loopA + 1000) set({ loopB: pos });
  else set({ loopA: null, loopB: null });
}
export const clearError = () => set({ error: null });

let pollTimer: number | undefined;
async function poll() {
  if (!sp.isConnected()) return;
  try {
    const st = await sp.state();
    set({ st });
  } catch { /* ignore transient errors */ }
}

/** Keeps the shared state fresh while mounted; also enforces the A-B loop. */
export function usePlayerSync() {
  useEffect(() => {
    poll();
    pollTimer = window.setInterval(() => { if (!document.hidden) poll(); }, 2500);
    const loopT = window.setInterval(() => {
      if (p.loopA !== null && p.loopB !== null && p.st?.playing && positionNow() >= p.loopB) seekTo(p.loopA);
    }, 200);
    return () => { clearInterval(pollTimer); clearInterval(loopT); };
  }, []);
}

/** Re-render at an interval (for progress bars and synced lyrics). */
export function useTicker(ms = 250) {
  const [, f] = useState(0);
  useEffect(() => { const t = setInterval(() => f(x => x + 1), ms); return () => clearInterval(t); }, [ms]);
}

export const fmt = (ms: number) => { const s = Math.max(0, Math.floor(ms / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
