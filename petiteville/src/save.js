/* ---------- sauvegarde de la partie (localStorage, Safari) ----------
   Le look du joueur est déjà gardé à part (`pv_look`, player.js). Ici : argent, banque, dernier endroit sûr à pied
   et autos achetées chez Cassy Auto. Écrit au plus toutes les 4 s, seulement si quelque chose a changé
   (quelques centaines d'octets : aucun effet sur la fluidité), et quand on quitte l'onglet. */
import { PV } from './core/state.js';
import { cars } from './places/city.js';
import { exitPos } from './places/doors.js';
import { RIDE } from './places/fantasia.js';
import { blocked } from './physics.js';
import { boating } from './vehicles/boats.js';

const KEY = 'pv_save';
let last = '',
  safe = null; /* dernier endroit sûr à pied : [x, z, face, camYaw] */

export function loadSave() {
  try {
    const d = JSON.parse(localStorage.getItem(KEY) || 'null');
    return d && d.v === 1 ? d : null;
  } catch (e) {
    return null;
  }
}
/* dehors, au sol, à pied et libre de ses mouvements (pas en manège, en bateau, assis, à la nage, en prison) */
function trackSafe() {
  const p = PV.player?.position;
  if (!p) return;
  if (PV.inside >= 0) {
    if (!PV.JAIL || PV.JAIL.until < PV.t) safe = exitPos(PV.inside);
    return;
  }
  if (PV.driving || boating || RIDE || PV.pose || PV.swimming || PV.CAMFN || PV.jumping || Math.abs(p.y) > 0.05) return;
  if (Math.abs(p.x) < 1 && Math.abs(p.z) < 1) return;
  if (blocked(p.x, p.z, 0.45)) return;
  safe = [p.x, p.z, PV.face, PV.camYaw];
}
export function saveGame() {
  if (!PV.player) return;
  trackSafe();
  const r = v => Math.round(v * 10) / 10;
  const d = {
    v: 1,
    m: PV.money | 0,
    bk: PV.bank | 0,
    p: safe && safe.map(r),
    own: cars
      .filter(k => k.userData.hy && !k.userData.sink && k.position.y > -0.3)
      .map(k => [...k.userData.hy, r(k.position.x), r(k.position.z), r(k.userData.h || 0)]),
  };
  const s = JSON.stringify(d);
  if (s === last) return;
  last = s;
  try {
    localStorage.setItem(KEY, s);
  } catch (e) {}
}

export function init() {
  setInterval(saveGame, 4000);
  addEventListener('pagehide', saveGame);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) saveGame();
  });
}
