import * as THREE from 'three';
import { PV } from '../core/state.js';
import { noise } from '../audio.js';
import { scene } from '../core/engine.js';
import { M, colliders } from '../core/textures.js';
import { _bx, props } from '../places/farm.js';

export function propPole(x, z, h, c = 0x546e7a, head = null, r = 0.09) {
  const g = new THREE.Group();
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r * 1.2, h, 8), M(c, 0.5, 0.4));
  m.position.y = h / 2;
  m.castShadow = true;
  g.add(m);
  if (head) {
    g.add(head);
  }
  g.position.set(x, 0, z);
  scene.add(g);
  return addProp(g, 0.12, { snd: 520, bounce: 0.35 });
}
export function addProp(obj, mass, opt = {}) {
  obj.updateMatrixWorld(true);
  _bx.setFromObject(obj);
  const c = { x0: _bx.min.x, x1: _bx.max.x, z0: _bx.min.z, z1: _bx.max.z, prop: null, h: _bx.max.y };
  const P = {
    o: obj,
    mass,
    v: new THREE.Vector3(),
    w: new THREE.Vector3(),
    moving: false,
    c,
    home: { p: obj.position.clone(), q: obj.quaternion.clone(), c: { ...c } },
    hitT: 0,
    bounce: opt.bounce ?? 0.3,
    snd: opt.snd ?? 220,
  };
  c.prop = P;
  colliders.push(c);
  props.push(P);
  return P;
}
export function propHit(P, k, nx, nz) {
  const u = k.userData,
    sp = Math.hypot(u.vx, u.vz);
  if (sp < 0.6) return;
  const mc = u.mass || 1,
    mr = P.mass / (P.mass + mc);
  const push = (1 - mr) * 1.35;
  P.v.set(
    u.vx * push - nx * sp * 0.25,
    0.6 + sp * 0.22 * (1 - mr) * (P.mass < 0.05 ? 1.4 : 1),
    u.vz * push - nz * sp * 0.25,
  );
  P.w
    .set(Math.random() - 0.5, (Math.random() - 0.5) * 0.5, Math.random() - 0.5)
    .normalize()
    .multiplyScalar(sp * (1 - mr) * (P.mass < 0.1 ? 1.2 : 0.6));
  u.vx *= 1 - mr * 0.9;
  u.vz *= 1 - mr * 0.9;
  P.moving = true;
  P.hitT = PV.t;
  P.c.dead = true;
  const d = Math.hypot(PV.player.position.x - P.o.position.x, PV.player.position.z - P.o.position.z);
  noise(0.12, P.snd, Math.min(0.8, sp * 0.05));
  if (k === PV.car && PV.driving && sp > 6) PV.shake = Math.max(PV.shake, 0.15 + mr * 0.6);
}
export function updateProps(dt) {
  for (const P of props) {
    if (
      !P.moving &&
      P.hitT &&
      PV.t - P.hitT > 75 &&
      (PV.inside >= 0 || Math.hypot(PV.player.position.x - P.home.p.x, PV.player.position.z - P.home.p.z) > 30)
    ) {
      P.o.position.copy(P.home.p);
      P.o.quaternion.copy(P.home.q);
      Object.assign(P.c, P.home.c, { prop: P, dead: false });
      P.hitT = 0;
    }
  }
  if (PV.inside >= 0) return;
  for (const P of props) {
    if (!P.moving) continue;
    const o = P.o,
      v = P.v;
    v.y -= 9.8 * dt;
    o.position.addScaledVector(v, dt);
    const wl = P.w.length();
    if (wl > 1e-3) {
      o.rotateOnWorldAxis(P.w.clone().divideScalar(wl), wl * dt);
    }
    o.updateMatrixWorld(true);
    _bx.setFromObject(o);
    {
      const r = Math.min(1.2, Math.max(0.2, Math.min(_bx.max.x - _bx.min.x, _bx.max.z - _bx.min.z) / 2)),
        px = o.position.x,
        pz = o.position.z;
      for (const c of colliders) {
        if (c.dead || c.prop) continue;
        if (px < c.x0 - r - 1 || px > c.x1 + r + 1 || pz < c.z0 - r - 1 || pz > c.z1 + r + 1) continue;
        const qx = Math.max(c.x0, Math.min(px, c.x1)),
          qz = Math.max(c.z0, Math.min(pz, c.z1));
        let dx = px - qx,
          dz = pz - qz,
          d = Math.hypot(dx, dz);
        if (d >= r) continue;
        if (d < 1e-4) {
          const ex = [px - c.x0, c.x1 - px, pz - c.z0, c.z1 - pz],
            m = Math.min(...ex),
            k2 = ex.indexOf(m);
          dx = [-1, 1, 0, 0][k2];
          dz = [0, 0, -1, 1][k2];
          d = 0;
        } else {
          dx /= d;
          dz /= d;
        }
        o.position.x += dx * (r - d + (d === 0 ? Math.min(...[px - c.x0, c.x1 - px, pz - c.z0, c.z1 - pz]) : 0));
        o.position.z += dz * (r - d + (d === 0 ? Math.min(...[px - c.x0, c.x1 - px, pz - c.z0, c.z1 - pz]) : 0));
        const vn = v.x * dx + v.z * dz;
        if (vn < 0) {
          v.x -= 1.4 * vn * dx;
          v.z -= 1.4 * vn * dz;
          P.w.multiplyScalar(0.7);
          if (vn < -2) noise(0.08, P.snd, 0.3);
        }
      }
      o.updateMatrixWorld(true);
      _bx.setFromObject(o);
    }
    if (_bx.min.y < 0) {
      o.position.y -= _bx.min.y;
      if (v.y < -1.5) {
        v.y = -v.y * P.bounce;
        noise(0.08, P.snd * 0.8, Math.min(0.5, -v.y * 0.06));
      } else v.y = 0;
      v.x *= 0.82;
      v.z *= 0.82;
      P.w.multiplyScalar(0.8);
    }
    let aligned = true;
    if (_bx.min.y < 0.06 && Math.hypot(v.x, v.z) < 1.5) {
      const up = new THREE.Vector3(0, 1, 0);
      let best = null,
        bd = -2;
      for (const ax of [
        [1, 0, 0],
        [-1, 0, 0],
        [0, 1, 0],
        [0, -1, 0],
        [0, 0, 1],
        [0, 0, -1],
      ]) {
        const wv = new THREE.Vector3(...ax).applyQuaternion(o.quaternion);
        const d = wv.dot(up);
        if (d > bd) {
          bd = d;
          best = wv;
        }
      }
      if (bd < 0.999) {
        aligned = false;
        const qa = new THREE.Quaternion().setFromUnitVectors(best, up),
          qi = new THREE.Quaternion();
        qi.slerp(qa, Math.min(1, dt * 5));
        o.quaternion.premultiply(qi);
        P.w.multiplyScalar(0.9);
        o.updateMatrixWorld(true);
        _bx.setFromObject(o);
        if (_bx.min.y < 0) o.position.y -= _bx.min.y;
        else if (_bx.min.y > 0.001) o.position.y -= Math.min(_bx.min.y, dt * 2);
      }
    }
    if (aligned && _bx.min.y < 0.03 && Math.hypot(v.x, v.z) < 0.25 && Math.abs(v.y) < 0.3 && P.w.length() < 0.3) {
      P.moving = false;
      v.set(0, 0, 0);
      P.w.set(0, 0, 0);
      o.updateMatrixWorld(true);
      _bx.setFromObject(o);
      const c = P.c;
      c.x0 = _bx.min.x;
      c.x1 = _bx.max.x;
      c.z0 = _bx.min.z;
      c.z1 = _bx.max.z;
      c.dead = false;
      if (!colliders.includes(c)) colliders.push(c);
    }
  }
}
/* banc qui éclate quand une auto le frappe : siège, dossier et pattes sont des pièces séparées (chacune revole) ;
   dossier du côté -z local, on s'assoit face à +z (rot = orientation) */
export function addBench(x, z, rot = 0, wood = 0x7a5236, leg = 0x2a2a2a) {
  const c = Math.cos(rot),
    s = Math.sin(rot);
  const piece = (w, h, d, col, lx, ly, lz) => {
    const g = new THREE.Group(),
      m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), M(col, 0.8));
    m.castShadow = true;
    g.add(m);
    g.position.set(x + lx * c + lz * s, ly, z - lx * s + lz * c);
    g.rotation.y = rot;
    scene.add(g);
    addProp(g, 0.05, { snd: 300, bounce: 0.3 });
  };
  piece(1.8, 0.12, 0.55, wood, 0, 0.51, 0);
  piece(1.8, 0.45, 0.08, wood, 0, 0.85, -0.28);
  piece(0.1, 0.45, 0.5, leg, -0.8, 0.225, 0);
  piece(0.1, 0.45, 0.5, leg, 0.8, 0.225, 0);
}
/* pancarte qui revole quand un véhicule la frappe : `parts` = meshes déjà posés dans la scène (affiche, poteaux…),
   regroupés autour de leur centre ; `posts` (optionnel) = poteaux : l'obstacle au sol se limite à leur emprise
   (on ne bute pas sur l'affiche qui dépasse en hauteur) */
export function propSign(parts, posts = null, mass = 0.08) {
  const g = new THREE.Group();
  let sx = 0,
    sz = 0;
  for (const p of parts) {
    sx += p.position.x;
    sz += p.position.z;
  }
  g.position.set(sx / parts.length, 0, sz / parts.length);
  scene.add(g);
  for (const p of parts) {
    if (p.parent) p.parent.remove(p);
    p.position.x -= g.position.x;
    p.position.z -= g.position.z;
    g.add(p);
  }
  const P = addProp(g, mass, { snd: 420, bounce: 0.3 });
  if (posts && posts.length) {
    const b = new THREE.Box3(),
      c = P.c;
    for (const m of posts) b.expandByObject(m);
    c.x0 = b.min.x;
    c.x1 = b.max.x;
    c.z0 = b.min.z;
    c.z1 = b.max.z;
    Object.assign(P.home.c, { x0: c.x0, x1: c.x1, z0: c.z0, z1: c.z1 });
  }
  return P;
}
