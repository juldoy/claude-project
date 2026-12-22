import * as THREE from 'three';
import { PV } from '../core/state.js';
import { noise } from '../audio.js';
import { scene } from '../core/engine.js';
import { M } from '../core/textures.js';

/* ---------- EXPLOSION D'UN AVION QUI S'ÉCRASE ----------
   Boule de feu (sphères additives orange → rouge), colonne de fumée noire, débris de l'avion projetés,
   trace brûlée au sol, éclair (teinte de la lumière d'ambiance, aucune lampe ajoutée) et grondement.
   Créée une seule fois, réutilisée à chaque écrasement. Rien de blanc (règle n° 2). */
export const BOOM = { g: null, fire: [], smoke: [], deb: [], scorch: null, t: -1, gy: 0, hemi: null, hc: null, hi: 0 };

export function boomBuild() {
  const g = new THREE.Group();
  g.visible = false;
  g.userData.noGrid = true;
  scene.add(g);
  const sph = new THREE.SphereGeometry(1, 12, 8);
  for (let k = 0; k < 7; k++) {
    const m = new THREE.Mesh(
      sph,
      new THREE.MeshBasicMaterial({
        color: 0xffa000,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        fog: false,
        toneMapped: false,
        blending: THREE.NormalBlending,
      }),
    );
    g.add(m);
    BOOM.fire.push({ m, o: new THREE.Vector3(), s: 1 });
  }
  for (let k = 0; k < 12; k++) {
    const m = new THREE.Mesh(
      sph,
      new THREE.MeshLambertMaterial({
        color: k % 3 ? 0x262626 : 0x3a3330,
        transparent: true,
        opacity: 0,
        depthWrite: false,
      }),
    );
    g.add(m);
    BOOM.smoke.push({ m, o: new THREE.Vector3(), d: 0, s: 1 });
  }
  /* débris : morceaux d'aile, de fuselage, roue, hélice (couleurs remplacées selon l'avion) */
  const sizes = [
    [3.2, 0.14, 1.3],
    [2.6, 0.14, 1.2],
    [1.2, 1, 1.6],
    [0.9, 0.8, 1.1],
    [1.6, 0.07, 0.7],
    [0.1, 1, 0.8],
    [0.5, 0.5, 0.2],
    [0.6, 0.15, 0.6],
    [0.8, 0.4, 0.5],
    [0.4, 0.3, 0.9],
    [1.1, 0.1, 0.4],
    [0.3, 0.3, 0.3],
  ];
  sizes.forEach(([w, h, d], k) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), M(0xffffff, 0.6));
    m.castShadow = true;
    m.userData.fx = 1; /* animé : jamais regroupé (batch.js) */
    g.add(m);
    BOOM.deb.push({ m, v: new THREE.Vector3(), w: new THREE.Vector3(), k, rest: false });
  });
  BOOM.scorch = new THREE.Mesh(
    new THREE.CircleGeometry(7, 20),
    new THREE.MeshBasicMaterial({ color: 0x120c08, transparent: true, opacity: 0, depthWrite: false }),
  );
  BOOM.scorch.rotation.x = -Math.PI / 2;
  g.add(BOOM.scorch);
  BOOM.g = g;
}

/* déclenche l'explosion à la position de l'avion P (gy = hauteur du sol ou de l'eau, water = dans l'eau) */
export function boomStart(P, gy, water) {
  if (!BOOM.g) boomBuild();
  const F = P.F,
    g = BOOM.g,
    r = Math.random;
  g.position.copy(F.pos);
  g.visible = true;
  BOOM.t = 0;
  BOOM.gy = gy - F.pos.y;
  BOOM.water = water;
  P.g.visible = false;
  BOOM.P = P;
  BOOM.fire.forEach((f, k) => {
    f.o.set((r() - 0.5) * 3, (r() - 0.3) * 2, (r() - 0.5) * 3);
    f.s = 2.2 + k * 0.55 + r();
    f.m.position.copy(f.o);
    f.m.scale.setScalar(0.1);
  });
  BOOM.smoke.forEach((s, k) => {
    s.o.set((r() - 0.5) * 4, 0, (r() - 0.5) * 4);
    s.d = 0.15 + k * 0.12;
    s.s = 2 + r() * 2;
    s.m.position.copy(s.o);
    s.m.material.opacity = 0;
  });
  /* débris : vitesse de l'avion (amortie) + projection dans toutes les directions */
  const cols = P.col || [0xffffff, 0xc62828];
  BOOM.deb.forEach(d => {
    d.m.material = M(d.k === 6 || d.k === 11 ? 0x212121 : d.k % 3 === 2 ? 0x3e2723 : cols[d.k % 2], 0.6);
    d.m.position.set((r() - 0.5) * 2, (r() - 0.2) * 1.5, (r() - 0.5) * 2);
    const a = r() * Math.PI * 2,
      sp = 6 + r() * 12;
    d.v.set(Math.cos(a) * sp + F.vel.x * 0.25, 7 + r() * 12, Math.sin(a) * sp + F.vel.z * 0.25);
    d.w.set((r() - 0.5) * 12, (r() - 0.5) * 12, (r() - 0.5) * 12);
    d.rest = false;
    d.m.visible = true;
  });
  BOOM.scorch.position.set(0, BOOM.gy + 0.06, 0);
  BOOM.scorch.material.opacity = 0;
  BOOM.scorch.visible = !water;
  /* éclair : lumière d'ambiance teintée orange quelques instants */
  if (!BOOM.hemi) BOOM.hemi = scene.children.find(o => o.isHemisphereLight);
  if (BOOM.hemi) {
    BOOM.hc = BOOM.hemi.color.clone();
    BOOM.hi = BOOM.hemi.intensity;
  }
  /* grondement + détonations secondaires + crépitement */
  noise(2.2, 90, 0.9);
  noise(0.8, 300, 0.5);
  noise(1.2, 160, 0.5, 0.35);
  noise(0.6, 700, 0.25, 0.7);
  for (let k = 0; k < 10; k++) noise(0.08, 1500 + r() * 2000, 0.06, 0.4 + k * 0.18 + r() * 0.1);
}

export function updateBoom(dt) {
  if (BOOM.t < 0) return;
  const t = (BOOM.t += dt),
    gy = BOOM.gy;
  /* boule de feu : grossit vite, monte, passe du jaune au rouge sombre et s'éteint */
  BOOM.fire.forEach((f, k) => {
    const grow = 1 - Math.exp(-t * 7),
      life = Math.max(0, 1 - t / (1.3 + k * 0.12));
    f.m.scale.setScalar(Math.max(0.05, f.s * grow * (1 + t * 0.5)));
    f.m.position.set(f.o.x, f.o.y + t * (2 + k * 0.4), f.o.z);
    f.m.material.opacity = life * 0.88;
    f.m.material.color.setHSL(0.1 - Math.min(0.09, t * 0.07), 1, 0.52 - Math.min(0.27, t * 0.2));
  });
  /* fumée noire qui monte et s'étale */
  BOOM.smoke.forEach((s, k) => {
    const u = t - s.d;
    if (u <= 0) return;
    s.m.scale.setScalar(s.s + u * 1.6);
    s.m.position.set(s.o.x + u * 0.8, s.o.y + 1 + u * (3 + k * 0.25), s.o.z);
    s.m.material.opacity = 0.8 * Math.min(1, u * 3) * Math.max(0, 1 - u / 4.2);
  });
  /* débris : gravité, rebond amorti, s'arrêtent au sol (coulent dans l'eau) */
  BOOM.deb.forEach(d => {
    if (d.rest) return;
    const p = d.m.position;
    d.v.y -= 9.8 * dt;
    p.addScaledVector(d.v, dt);
    d.m.rotation.x += d.w.x * dt;
    d.m.rotation.y += d.w.y * dt;
    d.m.rotation.z += d.w.z * dt;
    if (p.y < gy + 0.12) {
      if (BOOM.water) {
        d.m.visible = false;
        d.rest = true;
      } else if (d.v.y < -3) {
        p.y = gy + 0.12;
        d.v.set(d.v.x * 0.35, -d.v.y * 0.25, d.v.z * 0.35);
        d.w.multiplyScalar(0.4);
      } else {
        p.y = gy + 0.12;
        d.rest = true;
      }
    }
  });
  BOOM.scorch.material.opacity = Math.min(0.7, t * 3);
  if (BOOM.hemi) {
    const fl = Math.max(0, 1 - t / 0.7);
    BOOM.hemi.color.copy(BOOM.hc).lerp(BOOM.fc || (BOOM.fc = new THREE.Color(0xff8a30)), fl * 0.8);
    BOOM.hemi.intensity = BOOM.hi + fl * 1.6;
  }
  PV.shake = Math.max(PV.shake, t < 0.5 ? 1.2 : 0);
}

/* fin : tout est caché, l'avion redevient visible, la lumière revient comme avant */
export function boomEnd() {
  if (BOOM.t < 0) return;
  BOOM.t = -1;
  if (BOOM.g) BOOM.g.visible = false;
  if (BOOM.P) BOOM.P.g.visible = true;
  if (BOOM.hemi && BOOM.hc) {
    BOOM.hemi.color.copy(BOOM.hc);
    BOOM.hemi.intensity = BOOM.hi;
  }
}
