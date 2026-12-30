/* Raccourci iOS : Shazam écoute l'iPhone, puis rouvre l'app avec ?shazam=1&title=…&artist=… */
export const INSTALL_URL = 'https://www.icloud.com/shortcuts/c7f7a1b7984b412787fed299bf3cc3ce';
// Le service de signature l'enregistre chez Apple sous le nom « input » : le bouton doit lancer ce nom exact.
export const RUN_URL = 'shortcuts://run-shortcut?name=input';
const KEY = 'pianoflow.shortcut';

/** Le raccourci a déjà rouvert l'app au moins une fois : il est donc installé. */
export const shortcutReady = () => localStorage.getItem(KEY) === '1';

/** undefined = ouverture normale, null = chanson non reconnue. */
export function parseShazamUrl(search: string): { title: string; artist: string } | null | undefined {
  const q = new URLSearchParams(search);
  if (!q.has('shazam')) return undefined;
  const title = (q.get('title') || '').trim().slice(0, 200), artist = (q.get('artist') || '').trim().slice(0, 200);
  return title ? { title, artist } : null;
}

/** Lit l'adresse une seule fois, puis la nettoie (recharger la page ne rouvre pas la chanson). */
export function takeShazamHit() {
  const hit = parseShazamUrl(location.search);
  if (hit !== undefined) { localStorage.setItem(KEY, '1'); history.replaceState(null, '', location.pathname); }
  return hit;
}
