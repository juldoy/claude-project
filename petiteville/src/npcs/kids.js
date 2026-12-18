import * as THREE from 'three';
import { PV } from '../core/state.js';
import { walkAnim } from '../characters.js';
import { KIDS, PI } from '../core/engine.js';
import { toast } from '../ui/hud.js';

export function updateKids(dt, force) {
  if (!KIDS.length) return;
  const P =
      force || typeof PV.player === 'undefined' || !PV.player ? new THREE.Vector3(1e4, 0, 1e4) : PV.player.position,
    k0 = KIDS[0];
  if (!force && Math.hypot(P.x - k0.cx, P.z - k0.cz) > 70) return;
  for (const K of KIDS) {
    const g = K.g,
      u = g.userData,
      A = u.arms,
      L = u.legs;
    let x = K.x,
      z = K.z,
      ry = K.ry || 0,
      y = 0;
    if (K.kind === 'tag') {
      K.a += ((dt * K.sp * (1 + 0.25 * Math.sin(PV.t * 0.7 + K.ph))) / K.r) * 2.2;
      x = K.cx + Math.cos(K.a) * K.r;
      z = K.cz + Math.sin(K.a) * K.r * 0.8;
      ry = Math.atan2(-Math.sin(K.a), Math.cos(K.a) * 0.8);
      walkAnim(g, PV.t * 11 + K.ph, 0.9);
      A[0].rotation.x = -0.6 + Math.sin(PV.t * 11 + K.ph) * 0.6;
    } else if (K.kind === 'kick') {
      if (K.pair) {
        const c = K.pair,
          T = 1.6,
          ph = (PV.t % (2 * T)) / T,
          dir = ph < 1 ? 1 : -1,
          f = ph < 1 ? ph : ph - 1;
        const bx = dir > 0 ? K.x0 + 0.5 + (K.x1 - K.x0 - 1) * f : K.x1 - 0.5 - (K.x1 - K.x0 - 1) * f;
        K.ball.position.set(bx, 0.11 + Math.sin(f * PI) * 0.25, K.z + Math.sin(f * PI * 2) * 0.2);
        for (const [Q, me] of [
          [K, 0],
          [c, 1],
        ]) {
          const kicking = (me === 0 && dir < 0 && f > 0.8) || (me === 1 && dir > 0 && f > 0.8);
          Q.x = me ? K.x1 : K.x0;
          Q.z = K.zb + Math.sin(PV.t * 0.9 + me) * 0.4;
          Q.ry = me ? -PI / 2 : PI / 2;
          const kl = Q.g.userData.legs;
          const kk = (me === 0 && dir > 0 && f < 0.12) || (me === 1 && dir < 0 && f < 0.12);
          kl[1].rotation.x = kk ? -1.1 : kicking ? 0.4 : 0;
          kl[0].rotation.x = 0;
          Q.g.userData.arms.forEach((a, j) => a.rotation.set(0, 0, (j ? 1 : -1) * -0.35));
        }
      }
      x = K.x;
      z = K.z;
      ry = K.ry;
    } else if (K.kind === 'rope') {
      const a = PV.t * 5;
      A[1].rotation.set(-0.6 + Math.cos(a) * 0.4, 0, 0.3 + Math.sin(a) * 0.3);
      A[0].rotation.x = 0;
      if (K.rope) {
        K.rope.position.set(K.x + 1.35, 0.8, K.z);
        K.rope.scale.set(1, 0.62, 1);
        K.rope.rotation.set(a, 0, 0);
      }
    } else if (K.kind === 'jump') {
      const a = PV.t * 5 - PI / 2 - (K.wait ? 0.15 : 0),
        j = Math.max(0, Math.sin(a));
      y = j * 0.32;
      L.forEach(l => (l.rotation.x = -j * 0.5));
      A.forEach((ar, i) => ar.rotation.set(-0.3, 0, (i ? 1 : -1) * 0.5));
    } else if (K.kind === 'sit') {
      y = K.seatY - 0.8 * u.hs * 0 + 0.0;
      L.forEach(l => (l.rotation.x = -PI / 2));
      A[0].rotation.x = -0.4;
      A[1].rotation.x = -0.4 + Math.max(0, Math.sin(PV.t * 1.5 + K.ph)) * -0.8;
      ry = K.ry + Math.sin(PV.t * 0.6 + K.ph) * 0.25;
      y = K.seatY - 0.8 * u.hs + 0.04;
    } else if (K.kind === 'hop') {
      if (PV.hopT > 0 && PV.t - PV.hopT < 12) {
        x = K.x + 2;
        z = K.z - 1.5;
        ry = 0;
        walkAnim(g, 0, 0);
      } else {
        const c = K.cells,
          i = Math.floor(PV.t * 1.6) % (c.length + 3),
          f = (PV.t * 1.6) % 1;
        if (i < c.length) {
          x = K.x + c[i][0];
          z = K.z + c[i][1];
          y = Math.sin(f * PI) * 0.22;
          ry = 0;
          L[0].rotation.x = -0.7;
          L[1].rotation.x = c[i][0] === 0 ? -0.1 : 0;
        } else {
          x = K.x;
          z = K.z - 1;
          ry = 0;
          walkAnim(g, 0, 0);
        }
      }
    } else if (K.kind === 'cheer') {
      const j = Math.max(0, Math.sin(PV.t * 4 + K.ph));
      y = j * 0.12;
      A.forEach((a, i) => a.rotation.set(-2.6 + j * 0.4, 0, (i ? 1 : -1) * 0.3));
    }
    // esquive : les enfants s'écartent du joueur et des véhicules
    const cx = x + K.off.x,
      cz = z + K.off.z;
    if (force) {
    } else if (PV.driving) {
      const dx = cx - PV.car.position.x,
        dz = cz - PV.car.position.z,
        d = Math.hypot(dx, dz),
        r = (PV.car.userData.rad || 1.6) + 1.2;
      if (d < r) {
        K.off.x += (dx / (d || 1)) * (r - d) * 0.9;
        K.off.z += (dz / (d || 1)) * (r - d) * 0.9;
        if (PV.t - (K.dT || 0) > 2) {
          K.dT = PV.t;
          toast('Attention aux enfants! 🚸');
        }
      }
    } else {
      const dx = P.x - cx,
        dz = P.z - cz,
        d = Math.hypot(dx, dz),
        r = 0.5;
      if (d < r && d > 0.001) {
        P.x = cx + (dx / d) * r;
        P.z = cz + (dz / d) * r;
      }
    }
    K.off.multiplyScalar(Math.exp(-dt * 0.8));
    g.position.set(x + K.off.x, y, z + K.off.z);
    g.rotation.y = ry;
  }
}
