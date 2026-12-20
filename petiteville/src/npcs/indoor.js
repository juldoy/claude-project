import { PV } from '../core/state.js';
import { noise } from '../audio.js';
import { blocked } from '../physics.js';
import { toast } from '../ui/hud.js';

/* ---------- personnes à l'intérieur : solides et bousculables ---------- */
export const indoorPeople = [];
export function indoorAt(x, z) {
  for (const o of indoorPeople) {
    if (o.where !== PV.inside || !o.g.visible) continue;
    const g = o.g;
    if (Math.abs(g.position.y - PV.player.position.y) > 1.3) continue;
    if (Math.hypot(g.position.x - x, g.position.z - z) < 0.7) return o;
  }
  return null;
}
export function indoorShove(o, dx, dz, mag) {
  if (PV.t - (o.shT || 0) < 0.45) return;
  o.shT = PV.t;
  const fixed = Math.abs(o.g.userData.legs[0].rotation.x) > 0.5 || o.g.position.y > 0.15 || o.g.rotation.x !== 0;
  /* une personne assise/couchée ne bouge pas : pas de « toc » (avant : un bruit sec toutes les 0,45 s en la frôlant) */
  if (!fixed) noise(0.08, 260, 0.25);
  if (PV.t - PV.lastShoveMsg > 1.6) {
    PV.lastShoveMsg = PV.t;
    toast(['Hé!', 'Attention!', 'Pardon?', 'Tasse-toi!', 'Oups...'][Math.floor(Math.random() * 5)]);
  }
  if (!fixed) {
    const f = 1.4 + 3.2 * mag;
    o.sh = { vx: dx * f, vz: dz * f, age: 0 };
  }
}
export function updateIndoorPeople(dt) {
  for (const o of indoorPeople) {
    if (!o.sh || o.where !== PV.inside) continue;
    const g = o.g,
      s = o.sh;
    s.age += dt;
    const mx2 = s.vx * dt,
      mz2 = s.vz * dt;
    if (
      !blocked(g.position.x + mx2, g.position.z + mz2, 0.3, null) &&
      Math.hypot(g.position.x + mx2 - PV.player.position.x, g.position.z + mz2 - PV.player.position.z) > 0.65
    ) {
      g.position.x += mx2;
      g.position.z += mz2;
    }
    const fr = Math.exp(-dt * 4.5);
    s.vx *= fr;
    s.vz *= fr;
    const k = Math.max(0, 1 - s.age / 0.75),
      A = g.userData.arms;
    g.rotation.y = Math.atan2(PV.player.position.x - g.position.x, PV.player.position.z - g.position.z);
    A[0].rotation.set(-0.6 * k, 0, -0.9 * k - 0.08);
    A[1].rotation.set(-0.6 * k, 0, 0.9 * k + 0.08);
    if (s.age > 0.75) {
      o.sh = null;
      A[0].rotation.set(0, 0, -0.08);
      A[1].rotation.set(0, 0, 0.08);
    }
  }
}
