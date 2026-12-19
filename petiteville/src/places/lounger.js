import * as THREE from 'three';
import { gc } from '../characters.js';
import { colliders } from '../core/textures.js';
import { mergeGeos } from './farm.js';
import { setPose } from '../player/player.js';

/* ---------- chaise longue partagée (navire, parc aquatique) ----------
   Repère local : longueur 2 m le long de z, dossier incliné côté -z, origine au sol au centre.
   Cadre sur 4 pieds, coussin plat pour les jambes, dossier relevé à LG_A radians. */
export const LG_A = 0.75;
export function loungerGeos() {
  return gc('lounger', () => {
    const fr = [],
      pad = [];
    const bx = (list, w, h, d, x, y, z, rx = 0) => {
      const g = new THREE.BoxGeometry(w, h, d);
      if (rx) g.rotateX(rx);
      g.translate(x, y, z);
      list.push(g);
    };
    for (const s of [-1, 1]) {
      bx(fr, 0.05, 0.05, 2.0, s * 0.32, 0.3, 0);
      for (const z of [-0.92, 0.92]) bx(fr, 0.05, 0.3, 0.05, s * 0.32, 0.15, z);
    }
    for (const z of [-0.97, 0.97]) bx(fr, 0.69, 0.05, 0.05, 0, 0.3, z);
    /* béquille du dossier */
    bx(fr, 0.6, 0.04, 0.04, 0, 0.42, -0.72);
    for (const s of [-1, 1]) bx(fr, 0.04, 0.16, 0.04, s * 0.3, 0.36, -0.72);
    /* coussin du siège (z -0.3 … 0.95) et dossier articulé en z = -0.3 */
    bx(pad, 0.64, 0.08, 1.25, 0, 0.36, 0.325);
    const L = 0.78;
    bx(pad, 0.64, 0.08, L, 0, 0.36 + (L / 2) * Math.sin(LG_A), -0.3 - (L / 2) * Math.cos(LG_A), LG_A);
    bx(pad, 0.5, 0.1, 0.22, 0, 0.36 + (L - 0.12) * Math.sin(LG_A) + 0.06, -0.3 - (L - 0.12) * Math.cos(LG_A), LG_A);
    const a = mergeGeos(fr),
      b = mergeGeos(pad);
    a.computeBoundingSphere();
    b.computeBoundingSphere();
    return { frame: a, pad: b };
  });
}
/* une chaise longue (meshes) dans parent ; rot = 0 : dossier vers -z. Ajoute une collision basse. */
export function lounger(parent, x, y, z, rot, padMat, frameMat) {
  const G = loungerGeos(),
    g = new THREE.Group();
  g.add(new THREE.Mesh(G.frame, frameMat), new THREE.Mesh(G.pad, padMat));
  g.position.set(x, y, z);
  g.rotation.y = rot;
  parent.add(g);
  loungerCollider(x, y, z, rot);
  return g;
}
export function loungerCollider(x, y, z, rot) {
  const side = Math.abs(Math.sin(rot)) > 0.5,
    hw = side ? 1.0 : 0.36,
    hd = side ? 0.36 : 1.0;
  colliders.push({ x0: x - hw, x1: x + hw, z0: z - hd, z1: z + hd, h: y + 0.45 });
}
/* s'étendre sur la chaise longue (x, y, z, rot) : dos sur le dossier, jambes sur le coussin */
export function reclineOn(x, y, z, rot, extra, back) {
  const hz = -0.18;
  setPose('recline', x + Math.sin(rot) * hz, z + Math.cos(rot) * hz, rot, extra, back, y + 0.44);
}
/* même posture pour un PNJ (groupe person) sur une chaise longue */
export function reclinePerson(g, x, y, z, rot) {
  const th = 0.82,
    hh = 0.8 * (g.userData.hs || 1),
    hz = -0.18,
    hx = x + Math.sin(rot) * hz,
    hzz = z + Math.cos(rot) * hz;
  g.quaternion.setFromEuler(new THREE.Euler(-th, rot, 0, 'YXZ'));
  g.position.set(
    hx + Math.sin(rot) * hh * Math.sin(th),
    y + 0.44 - hh * Math.cos(th),
    hzz + Math.cos(rot) * hh * Math.sin(th),
  );
  g.userData.legs.forEach(l => (l.rotation.x = -Math.PI / 2 + th));
  g.userData.arms.forEach(l => (l.rotation.x = -2.7));
}
