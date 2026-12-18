import * as THREE from 'three';
import { PV } from '../core/state.js';
import { PI, scene } from '../core/engine.js';
import { colliders } from '../core/textures.js';
import { cars, poles } from '../places/city.js';
import { toast } from '../ui/hud.js';

/* ---------- bornes-fontaines arrachées ---------- */
export const geysers = [];
export function hydrantHit(P, vx, vz) {
  const sp = Math.hypot(vx, vz);
  P.fly = {
    v: new THREE.Vector3(vx * 0.7, 7 + sp * 0.35, vz * 0.7),
    spin: new THREE.Vector3((Math.random() - 0.5) * 14, (Math.random() - 0.5) * 8, (Math.random() - 0.5) * 14),
  };
  toast('Borne-fontaine arrachée!');
  const N = 360,
    geo = new THREE.BufferGeometry(),
    pos = new Float32Array(N * 3),
    vel = new Float32Array(N * 3),
    life = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    life[i] = -Math.random() * 1.6;
    pos[i * 3 + 1] = -50;
  }
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const pts = new THREE.Points(
    geo,
    new THREE.PointsMaterial({ color: 0xcfeeff, size: 0.24, transparent: true, opacity: 0.85, depthWrite: false }),
  );
  pts.frustumCulled = false;
  scene.add(pts);
  const col = new THREE.Mesh(
    new THREE.CylinderGeometry(0.22, 0.32, 1, 12, 1, true),
    new THREE.MeshStandardMaterial({
      color: 0xdff4ff,
      transparent: true,
      opacity: 0.6,
      roughness: 0.1,
      depthWrite: false,
    }),
  );
  col.position.set(P.home[0], 0, P.home[1]);
  scene.add(col);
  geysers.push({ x: P.home[0], z: P.home[1], t0: PV.t, pts, vel, life, col, P, snd: 0 });
}
export function updateGeysers(dt) {
  for (let gi = geysers.length - 1; gi >= 0; gi--) {
    const G = geysers[gi],
      a = PV.t - G.t0,
      on = a < 22,
      str = on ? Math.min(1, a * 3) * (a > 18 ? (22 - a) / 4 : 1) : 0;
    const pa = G.pts.geometry.attributes.position.array;
    let alive = 0;
    for (let i = 0; i < G.life.length; i++) {
      G.life[i] += dt;
      const j = i * 3;
      if (G.life[i] >= 0 && (pa[j + 1] <= 0.02 || pa[j + 1] < -40)) {
        if (str > 0) {
          pa[j] = G.x + (Math.random() - 0.5) * 0.15;
          pa[j + 1] = 0.5;
          pa[j + 2] = G.z + (Math.random() - 0.5) * 0.15;
          const s = (9 + Math.random() * 3) * str,
            an = Math.random() * PI * 2,
            r = Math.random() * 2.2;
          G.vel[j] = Math.cos(an) * r;
          G.vel[j + 1] = s;
          G.vel[j + 2] = Math.sin(an) * r;
        } else {
          pa[j + 1] = -50;
          continue;
        }
      }
      if (G.life[i] < 0) continue;
      G.vel[j + 1] -= 9.8 * dt;
      pa[j] += G.vel[j] * dt;
      pa[j + 1] += G.vel[j + 1] * dt;
      pa[j + 2] += G.vel[j + 2] * dt;
      if (pa[j + 1] > -1) alive++;
    }
    G.pts.geometry.attributes.position.needsUpdate = true;
    const h = Math.max(0.01, 5.5 * str);
    G.col.scale.set(1, h, 1);
    G.col.position.y = h / 2 + 0.3;
    G.col.visible = str > 0.05;

    if (
      PV.inside < 0 &&
      !PV.driving &&
      str > 0.2 &&
      Math.hypot(PV.player.position.x - G.x, PV.player.position.z - G.z) < 0.9 &&
      !PV.roof &&
      !PV.lh
    ) {
      if (PV.t - (G.wet || 0) > 2) {
        G.wet = PV.t;
        toast('Tout trempé!');
      }
    }
    for (const k of cars) {
      if (str > 0.3 && Math.hypot(k.position.x - G.x, k.position.z - G.z) < 1.2 && k.position.y < 0.6) {
        k.userData.vx *= 0.98;
        k.userData.vz *= 0.98;
      }
    }
    if (a > 24 && !alive) {
      scene.remove(G.pts);
      scene.remove(G.col);
      G.pts.geometry.dispose();
      geysers.splice(gi, 1);
    }
  }
}
export function updateHydrants(dt) {
  for (const P of poles) {
    if (!P.hyd) continue;
    if (P.fly) {
      const f = P.fly,
        g = P.g;
      f.v.y -= 18 * dt;
      g.position.addScaledVector(f.v, dt);
      g.rotation.x += f.spin.x * dt;
      g.rotation.y += f.spin.y * dt;
      g.rotation.z += f.spin.z * dt;
      if (g.position.y < 0.15 && f.v.y < 0) {
        g.position.y = 0.15;
        if (f.v.y < -3) {
          f.v.y *= -0.35;
          f.v.x *= 0.6;
          f.v.z *= 0.6;
          f.spin.multiplyScalar(0.5);
        } else {
          f.v.set(0, 0, 0);
          P.fly = null;
          g.rotation.set(PI / 2, g.rotation.y, 0);
        }
      }
    } else if (
      P.down &&
      PV.t - P.down > 45 &&
      !cars.some(k => Math.hypot(k.position.x - P.home[0], k.position.z - P.home[1]) < 3)
    ) {
      P.down = 0;
      P.c.dead = false;
      colliders.push(P.c);
      P.g.position.set(P.home[0], 0, P.home[1]);
      P.g.rotation.set(0, 0, 0);
    }
  }
}
