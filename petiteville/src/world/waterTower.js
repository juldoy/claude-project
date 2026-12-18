import * as THREE from 'three';
import { PV } from '../core/state.js';
import { MASTER, ac, noise } from '../audio.js';
import { PI, scene } from '../core/engine.js';
import { M, colliders, label } from '../core/textures.js';
import { cars } from '../places/city.js';
import { _bx } from '../places/farm.js';
import { toast } from '../ui/hud.js';

/* ---------- château d'eau destructible ---------- */
export const WT = {
  g: null,
  piv: null,
  legs: [],
  tank: null,
  c: null,
  st: 0,
  ang: 0,
  va: 0,
  ax: null,
  dir: null,
  t0: 0,
  debris: [],
  flood: null,
  spray: null,
  home: null,
};
export function buildWaterTower() {
  const g = new THREE.Group();
  g.position.set(45, 0, -140);
  const lm = M(0x90a4ae, 0.5, 0.6);
  for (const [a, c] of [
    [-1, -1],
    [1, -1],
    [-1, 1],
    [1, 1],
  ]) {
    const lg = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 12, 8), lm);
    lg.position.set(a * 2, 6, c * 2);
    lg.castShadow = true;
    g.add(lg);
    WT.legs.push(lg);
  }
  for (const y of [4, 8])
    for (const [a, c, r] of [
      [0, -2, 0],
      [0, 2, 0],
      [-2, 0, PI / 2],
      [2, 0, PI / 2],
    ]) {
      const br = new THREE.Mesh(new THREE.BoxGeometry(4, 0.1, 0.1), lm);
      br.position.set(a, y, c);
      br.rotation.y = r;
      g.add(br);
      WT.legs.push(br);
    }
  const tk = new THREE.Group();
  tk.position.y = 14;
  const body = new THREE.Mesh(new THREE.CylinderGeometry(3.5, 3.5, 4, 20), M(0x90caf9, 0.4, 0.5));
  body.castShadow = true;
  tk.add(body);
  const cp = new THREE.Mesh(new THREE.ConeGeometry(3.6, 1.5, 20), M(0x607d8b, 0.5));
  cp.position.y = 2.7;
  tk.add(cp);
  const tl = label('PETITEVILLE', '#90caf9', '#0d47a1', 6, 1, tk);
  tl.position.set(0, 0, 3.56);
  g.add(tk);
  WT.tank = tk;
  scene.add(g);
  WT.g = g;
  WT.c = { x0: 42.5, x1: 47.5, z0: -142.5, z1: -137.5, wt: true };
  colliders.push(WT.c);
  WT.home = true;
}
export function wtCollapse(vx, vz) {
  if (WT.st) return;
  const d = Math.hypot(vx, vz) || 1;
  WT.dir = new THREE.Vector3(vx / d, 0, vz / d);
  WT.st = 1;
  WT.t0 = PV.t;
  WT.c.dead = true;
  WT.ang = 0;
  WT.va = 0.15;
  const pv = new THREE.Group();
  pv.position.set(45 + WT.dir.x * 2, 0, -140 + WT.dir.z * 2);
  scene.add(pv);
  pv.attach(WT.g);
  WT.piv = pv;
  WT.ax = new THREE.Vector3(WT.dir.z, 0, -WT.dir.x);
  PV.shake = Math.max(PV.shake, 0.6);
  noise(0.5, 200, 1);
  toast("CRAC! Le château d'eau va tomber!");
  const a = ac();
  if (a) {
    const o = a.createOscillator(),
      g2 = a.createGain(),
      t0 = a.currentTime;
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(90, t0);
    o.frequency.linearRampToValueAtTime(45, t0 + 2.2);
    g2.gain.setValueAtTime(0.0001, t0);
    g2.gain.linearRampToValueAtTime(0.12, t0 + 0.3);
    g2.gain.linearRampToValueAtTime(0.0001, t0 + 2.4);
    const f = a.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = 400;
    o.connect(f)
      .connect(g2)
      .connect(MASTER || a.destination);
    o.start(t0);
    o.stop(t0 + 2.5);
  }
  WT.legs.slice(0, 4).forEach((lg, i) => {
    const front = lg.position.x * WT.dir.x + lg.position.z * WT.dir.z < 0;
    lg.userData.bend = front ? 0.35 : 0.1;
  });
}
export function wtImpact() {
  WT.st = 2;
  WT.t0 = PV.t;
  const tk = WT.tank,
    wp = new THREE.Vector3();
  tk.getWorldPosition(wp);
  PV.shake = 1;
  noise(0.8, 120, 1);
  noise(2.5, 700, 0.6);
  noise(3, 2500, 0.25);
  toast("SPLASH! Le château d'eau s'écroule!");
  tk.visible = false;
  for (let k = 0; k < 14; k++) {
    const sh = new THREE.Mesh(
      new THREE.CylinderGeometry(
        3.5,
        3.5,
        1.2 + Math.random(),
        5,
        1,
        true,
        Math.random() * 6,
        0.6 + Math.random() * 0.5,
      ),
      new THREE.MeshStandardMaterial({
        color: k % 4 ? 0x90caf9 : 0x607d8b,
        roughness: 0.5,
        metalness: 0.4,
        side: THREE.DoubleSide,
      }),
    );
    sh.position
      .copy(wp)
      .add(new THREE.Vector3((Math.random() - 0.5) * 3, 1 + Math.random() * 2, (Math.random() - 0.5) * 3));
    sh.scale.setScalar(0.5);
    scene.add(sh);
    WT.debris.push({
      m: sh,
      v: new THREE.Vector3(
        (Math.random() - 0.5) * 14 + WT.dir.x * 6,
        4 + Math.random() * 7,
        (Math.random() - 0.5) * 14 + WT.dir.z * 6,
      ),
      w: new THREE.Vector3(Math.random() * 6, Math.random() * 6, Math.random() * 6),
    });
  }
  WT.legs.forEach(lg => {
    const wpos = new THREE.Vector3(),
      q = new THREE.Quaternion();
    lg.getWorldPosition(wpos);
    lg.getWorldQuaternion(q);
    scene.attach(lg);
    WT.debris.push({
      m: lg,
      v: new THREE.Vector3((Math.random() - 0.5) * 4, Math.random() * 3, (Math.random() - 0.5) * 4),
      w: new THREE.Vector3((Math.random() - 0.5) * 3, (Math.random() - 0.5) * 2, (Math.random() - 0.5) * 3),
      leg: true,
    });
  });
  const fm = new THREE.Mesh(
    new THREE.CircleGeometry(1, 48),
    new THREE.MeshStandardMaterial({
      color: 0x4fc3f7,
      transparent: true,
      opacity: 0.7,
      roughness: 0.05,
      metalness: 0.2,
      depthWrite: false,
    }),
  );
  fm.rotation.x = -PI / 2;
  fm.position.set(wp.x, 0.06, wp.z);
  scene.add(fm);
  WT.flood = { m: fm, x: wp.x, z: wp.z };
  const N = 900,
    geo = new THREE.BufferGeometry(),
    pos = new Float32Array(N * 3),
    vel = new Float32Array(N * 3);
  for (let i = 0; i < N; i++) {
    pos[i * 3] = wp.x + (Math.random() - 0.5) * 4;
    pos[i * 3 + 1] = wp.y + (Math.random() - 0.5) * 2;
    pos[i * 3 + 2] = wp.z + (Math.random() - 0.5) * 4;
    const a2 = Math.random() * PI * 2,
      sp = 3 + Math.random() * 12;
    vel[i * 3] = Math.cos(a2) * sp + WT.dir.x * 4;
    vel[i * 3 + 1] = 2 + Math.random() * 9;
    vel[i * 3 + 2] = Math.sin(a2) * sp + WT.dir.z * 4;
  }
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const pts = new THREE.Points(
    geo,
    new THREE.PointsMaterial({ color: 0xd6f2ff, size: 0.35, transparent: true, opacity: 0.9, depthWrite: false }),
  );
  pts.frustumCulled = false;
  scene.add(pts);
  WT.spray = { pts, vel };
}
export function updateWaterTower(dt) {
  if (!WT.g) return;
  if (WT.st === 1) {
    const k = PV.t - WT.t0;
    WT.legs.slice(0, 4).forEach(lg => {
      if (lg.userData.bend) lg.rotation.z = Math.min(lg.userData.bend, k * 0.5) * (lg.position.x > 0 ? 1 : -1);
    });
    if (k > 0.4) {
      WT.va += dt * (1.2 + Math.sin(WT.ang) * 6);
      WT.ang += WT.va * dt;
      WT.piv.quaternion.setFromAxisAngle(WT.ax, WT.ang);
      if (WT.ang >= 1.42) wtImpact();
    }
  }
  if (WT.st >= 2) {
    const k = PV.t - WT.t0;
    for (const d of WT.debris) {
      if (d.rest) continue;
      d.v.y -= 9.8 * dt;
      d.m.position.addScaledVector(d.v, dt);
      d.m.rotation.x += d.w.x * dt;
      d.m.rotation.y += d.w.y * dt;
      d.m.rotation.z += d.w.z * dt;
      _bx.setFromObject(d.m);
      if (_bx.min.y < 0) {
        d.m.position.y -= _bx.min.y;
        if (d.v.y < -2) {
          d.v.y *= -0.25;
          d.v.x *= 0.5;
          d.v.z *= 0.5;
          d.w.multiplyScalar(0.5);
          noise(0.1, d.leg ? 400 : 900, 0.25);
        } else {
          d.v.set(0, 0, 0);
          d.w.multiplyScalar(0.6);
          if (d.w.length() < 0.2) d.rest = true;
        }
      }
    }
    if (WT.spray) {
      const pa = WT.spray.pts.geometry.attributes.position.array,
        v = WT.spray.vel;
      for (let i = 0; i < v.length; i += 3) {
        v[i + 1] -= 9.8 * dt;
        pa[i] += v[i] * dt;
        pa[i + 1] += v[i + 1] * dt;
        pa[i + 2] += v[i + 2] * dt;
        if (pa[i + 1] < 0.05) {
          pa[i + 1] = 0.05;
          v[i] *= 0.9;
          v[i + 2] *= 0.9;
          v[i + 1] = 0;
        }
      }
      WT.spray.pts.geometry.attributes.position.needsUpdate = true;
      WT.spray.pts.material.opacity = Math.max(0, 0.9 - k * 0.2);
      if (k > 5) {
        scene.remove(WT.spray.pts);
        WT.spray = null;
      }
    }
    if (WT.flood) {
      const F = WT.flood,
        r = Math.min(18, 1 + k * 6 * Math.exp(-k * 0.15));
      F.m.scale.setScalar(r);
      F.m.material.opacity = k < 15 ? 0.7 : Math.max(0, 0.7 - (k - 15) * 0.05);
      const front = r;
      for (const c2 of cars) {
        const dx = c2.position.x - F.x,
          dz = c2.position.z - F.z,
          dd = Math.hypot(dx, dz);
        if (dd < front && dd > front - 3 && k < 4) {
          c2.userData.vx += (dx / dd) * dt * 12;
          c2.userData.vz += (dz / dd) * dt * 12;
        }
      }
      const pdx = PV.player.position.x - F.x,
        pdz = PV.player.position.z - F.z,
        pd = Math.hypot(pdx, pdz);
      if (PV.inside < 0 && pd < r && k < 12 && PV.t - (WT.wet || 0) > 3) {
        WT.wet = PV.t;
        toast(PV.driving ? "Ton auto patauge dans l'eau!" : "Tout trempé! L'eau t'arrive aux chevilles.");
        if (!PV.driving && k < 4) {
          PV.player.position.x += (pdx / pd) * 0.6;
          PV.player.position.z += (pdz / pd) * 0.6;
        }
      }
      if (k > 30) {
        scene.remove(F.m);
        WT.flood = null;
      }
    }
    if (k > 90 && Math.hypot(PV.player.position.x - 45, PV.player.position.z + 140) > 45) {
      wtReset();
    }
  }
}
export function wtReset() {
  WT.debris.forEach(d => scene.remove(d.m));
  WT.debris = [];
  if (WT.piv) {
    scene.remove(WT.piv);
  }
  if (WT.g) scene.remove(WT.g);
  WT.legs = [];
  WT.st = 0;
  WT.piv = null;
  const i = colliders.indexOf(WT.c);
  if (i >= 0) colliders.splice(i, 1);
  buildWaterTower();
}
