import { useSyncExternalStore } from 'react';
import { EMPTY_FILTERS, type Filters, type Song } from '../data/catalog';
import { catalogNow, loadCatalog } from '../data/hot100';

export type Status = 'learning' | 'learned';
export interface AppState {
  favorites: string[];
  sheets: Record<string, string>;      // ChordPro per song id
  transpose: Record<string, number>;
  status: Record<string, Status>;
  custom: Song[];                      // songs added from Spotify search
  recent: string[];
  filters: Filters;
  currentId: string | null;
}

const KEY = 'pianoflow.v1';
const initial: AppState = { favorites: [], sheets: {}, transpose: {}, status: {}, custom: [], recent: [], filters: EMPTY_FILTERS, currentId: null };

let state: AppState = (() => {
  try { const s = JSON.parse(localStorage.getItem(KEY) || '{}'); return { ...initial, ...s, filters: { ...EMPTY_FILTERS, ...(s.filters || {}) } }; }
  catch { return initial; }
})();
const subs = new Set<() => void>();

export function setState(fn: (s: AppState) => Partial<AppState>) {
  state = { ...state, ...fn(state) };
  try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* quota */ }
  subs.forEach(f => f());
}
export const getState = () => state;
export function useApp(): AppState {
  return useSyncExternalStore(cb => { subs.add(cb); return () => subs.delete(cb); }, () => state);
}

let allCache: { custom: Song[]; base: Song[]; all: Song[] } | null = null;
export const allSongs = (s: AppState) => {
  const base = catalogNow();
  if (!allCache || allCache.custom !== s.custom || allCache.base !== base) allCache = { custom: s.custom, base, all: [...s.custom, ...base] };
  return allCache.all;
};
/** Loads the full catalog (Hot 100) once and re-renders subscribers. */
export const initCatalog = () => loadCatalog().then(() => { state = { ...state }; subs.forEach(f => f()); });
export const songById = (s: AppState, id: string | null) => (id ? allSongs(s).find(x => x.id === id) : undefined);

export const toggleFav = (id: string) => setState(s => ({ favorites: s.favorites.includes(id) ? s.favorites.filter(x => x !== id) : [id, ...s.favorites] }));
export const openSong = (id: string) => setState(s => ({ currentId: id, recent: [id, ...s.recent.filter(x => x !== id)].slice(0, 20) }));
export const saveSheet = (id: string, text: string) => setState(s => ({ sheets: { ...s.sheets, [id]: text } }));
export const setTranspose = (id: string, n: number) => setState(s => ({ transpose: { ...s.transpose, [id]: ((n + 18) % 12 + 12) % 12 - 6 } }));
export const setStatus = (id: string, st: Status | null) => setState(s => {
  const status = { ...s.status };
  if (st) status[id] = st; else delete status[id];
  return { status };
});
export const addCustom = (song: Song) => setState(s => ({ custom: s.custom.some(x => x.id === song.id) ? s.custom : [song, ...s.custom] }));
export const removeCustom = (id: string) => setState(s => ({ custom: s.custom.filter(x => x.id !== id), favorites: s.favorites.filter(x => x !== id) }));
