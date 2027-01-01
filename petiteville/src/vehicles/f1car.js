import * as THREE from 'three';
import { gc } from '../characters.js';
import { PI, scene } from '../core/engine.js';
import { profile, extrude } from './car.js';

/* ---------- monoplace de F1 (Circuit des Aurores) ----------
   Écuries, couleurs et pilotes inventés (aucune vraie marque). Pour la performance : carrosserie de la couleur de
   l'écurie (bodyMat, propre à chaque auto : le garage et la sauvegarde la repeignent), tout le reste fusionné en un
   seul mesh à couleurs par sommet (matériau partagé), 4 roues = 1 mesh chacune. Repère : +z vers l'avant. */
export const F1_TEAMS = [
  { n: 'Petiteville Racing', c1: 0x1e5bd8, c2: 0xffd23f, drv: 'Toi' },
  { n: 'Castor Rouge', c1: 0xc8102e, c2: 0xf2f2f2, drv: 'S. Gagnon' },
  { n: 'Harfang GP', c1: 0xf4f4f4, c2: 0x151515, drv: 'L. Roy' },
  { n: 'Orignal Motorsport', c1: 0xe8731c, c2: 0x2b2b2b, drv: 'É. Côté' },
  { n: 'Nordik F1', c1: 0x12b5cb, c2: 0x0b2f5b, drv: 'J. Bouchard' },
  { n: 'Boréal Sprint', c1: 0x1f9d55, c2: 0xe9f542, drv: 'A. Lavoie' },
  { n: 'Tempête', c1: 0x7b3fc4, c2: 0xff7bd5, drv: 'C. Fortin' },
  { n: 'Éclair Noir', c1: 0x1b1b1f, c2: 0xffc400, drv: 'M. Tremblay' },
];
const f1Team = c => F1_TEAMS.find(t => t.c1 === c) || { c2: 0xffffff };

export function addF1Type(CARS) {
  CARS.f1 = {
    n: 'Formule 1',
    out: 'Sortir de la F1',
    cam: { d: 6.4, h: 2.3, a: 7, ly: 0.7 },
    max: 66,
    acc: 24,
    steerK: 2.6,
    L: 5.5,
    W: 2.0,
    wr: 0.36,
    wz: 1.75,
    rad: 0.95,
    mass: 0.75,
    make: makeF1,
  };
}

/* tôle de carrosserie (profil de côté extrudé) */
const NOSE = [
  [2.78, 0.2],
  [2.78, 0.3],
  [1.3, 0.5],
  [0.62, 0.6],
  [0.3, 0.6],
  [-0.38, 0.62],
  [-0.5, 1.0],
  [-0.95, 1.0],
  [-1.4, 0.78],
  [-2.3, 0.5],
  [-2.42, 0.3],
  [-2.42, 0.16],
];
const POD = [
  [0.62, 0.2],
  [0.62, 0.52],
  [0.2, 0.62],
  [-1.3, 0.58],
  [-1.9, 0.36],
  [-1.9, 0.2],
];
function bodyGeos() {
  return gc('f1_body', () => {
    const g = extrude(profile(NOSE, { wr: 0.16 / 0.98 }, false), 0.82, 0.08),
      p = g.attributes.position;
    /* nez effilé, arrière pincé */
    for (let i = 0; i < p.count; i++) {
      const z = p.getZ(i),
        k = z > 0.5 ? 1 - 0.6 * Math.min(1, (z - 0.5) / 2.2) : z < -1.4 ? 1 - 0.3 * Math.min(1, (-1.4 - z) / 1) : 1;
      p.setX(i, p.getX(i) * k);
    }
    g.computeVertexNormals();
    return g;
  });
}
function podGeo() {
  return gc('f1_pod', () => extrude(profile(POD, { wr: 0.2 / 0.98 }, false), 0.5, 0.08));
}
/* pièces fusionnées : [géométrie, couleur, x, y, z, rx, ry, rz] */
function detailGeo(c2) {
  return gc('f1_det' + c2, () => {
    const C1 = new THREE.Color();
    const parts = [];
    const B = (w, h, d, c, x, y, z, rx = 0, ry = 0, rz = 0) =>
      parts.push([new THREE.BoxGeometry(w, h, d), c, x, y, z, rx, ry, rz]);
    const carbon = 0x1a1a1c;
    /* fond plat et diffuseur */
    B(1.7, 0.05, 3.6, carbon, 0, 0.1, -0.35);
    B(1.3, 0.2, 0.4, carbon, 0, 0.2, -2.35, -0.35);
    /* aileron avant : 2 plans + dérives */
    B(2.0, 0.04, 0.42, c2, 0, 0.1, 2.62);
    B(1.9, 0.04, 0.24, carbon, 0, 0.19, 2.5, -0.25);
    for (const s of [-1, 1]) B(0.04, 0.24, 0.55, c2, s * 1.0, 0.18, 2.58);
    /* aileron arrière : 2 plans + dérives + support */
    B(1.2, 0.05, 0.38, c2, 0, 1.0, -2.36, 0.18);
    B(1.2, 0.04, 0.24, carbon, 0, 0.86, -2.48, 0.35);
    for (const s of [-1, 1]) B(0.04, 0.62, 0.66, c2, s * 0.62, 0.78, -2.4);
    B(0.08, 0.5, 0.12, carbon, 0, 0.62, -2.3);
    /* prise d'air et rétroviseurs */
    B(0.26, 0.2, 0.08, carbon, 0, 0.92, -0.5);
    for (const s of [-1, 1]) {
      B(0.18, 0.08, 0.06, carbon, s * 0.5, 0.72, 0.52);
      B(0.03, 0.14, 0.03, carbon, s * 0.44, 0.64, 0.52);
    }
    /* bandes de la 2e couleur sur le capot et le nez */
    B(0.2, 0.02, 1.2, c2, 0, 0.49, 1.6, -0.14);
    B(0.2, 0.02, 0.9, c2, 0, 0.95, -0.9, 0.35);
    /* suspensions (triangles vers les roues) */
    for (const s of [-1, 1]) {
      for (const [z, y] of [
        [1.85, 0.34],
        [1.85, 0.44],
        [-1.6, 0.36],
        [-1.6, 0.46],
      ])
        B(0.5, 0.03, 0.05, carbon, s * 0.63, y, z);
    }
    /* halo (arceau de protection) */
    {
      const t = new THREE.TorusGeometry(0.34, 0.035, 5, 10, PI);
      parts.push([t, carbon, 0, 0.72, -0.05, -PI / 2, 0, 0]);
      B(0.05, 0.16, 0.05, carbon, 0, 0.66, 0.3, -0.35);
    }
    /* pilote : casque de la 2e couleur, visière noire */
    parts.push([new THREE.SphereGeometry(0.16, 8, 6), c2, 0, 0.74, -0.12]);
    B(0.22, 0.06, 0.1, 0x0a0a0a, 0, 0.76, -0.0);
    B(0.56, 0.08, 0.5, carbon, 0, 0.6, -0.18);
    /* fusion */
    let n = 0;
    const geos = parts.map(([g, c, x, y, z, rx = 0, ry = 0, rz = 0]) => {
      const q = g.index ? g.toNonIndexed() : g;
      q.applyMatrix4(
        new THREE.Matrix4().compose(
          new THREE.Vector3(x, y, z),
          new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)),
          new THREE.Vector3(1, 1, 1),
        ),
      );
      n += q.attributes.position.count;
      return [q, c];
    });
    const pos = new Float32Array(n * 3),
      nor = new Float32Array(n * 3),
      cl = new Float32Array(n * 3);
    let o = 0;
    for (const [q, c] of geos) {
      C1.set(c);
      pos.set(q.attributes.position.array, o * 3);
      nor.set(q.attributes.normal.array, o * 3);
      for (let i = 0; i < q.attributes.position.count; i++) cl.set([C1.r, C1.g, C1.b], (o + i) * 3);
      o += q.attributes.position.count;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
    g.setAttribute('color', new THREE.BufferAttribute(cl, 3));
    return g;
  });
}
/* roue : pneu + jante fusionnés (couleurs par sommet) */
function f1WheelGeo(w) {
  return gc('f1_wheel' + w, () => {
    const C1 = new THREE.Color();
    const t = new THREE.CylinderGeometry(0.36, 0.36, w, 16, 1).toNonIndexed(),
      r = new THREE.CylinderGeometry(0.22, 0.22, w + 0.02, 10, 1).toNonIndexed();
    const n = t.attributes.position.count + r.attributes.position.count,
      pos = new Float32Array(n * 3),
      nor = new Float32Array(n * 3),
      cl = new Float32Array(n * 3);
    let o = 0;
    for (const [q, c] of [
      [t, 0x141414],
      [r, 0x9ea3a8],
    ]) {
      C1.set(c);
      pos.set(q.attributes.position.array, o * 3);
      nor.set(q.attributes.normal.array, o * 3);
      for (let i = 0; i < q.attributes.position.count; i++) cl.set([C1.r, C1.g, C1.b], (o + i) * 3);
      o += q.attributes.position.count;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
    g.setAttribute('color', new THREE.BufferAttribute(cl, 3));
    g.rotateZ(PI / 2);
    return g;
  });
}
let detM = null,
  wheelM = null,
  flameM = null;
export function makeF1(color, type, S) {
  const g = new THREE.Group(),
    t = f1Team(color);
  detM ||= new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.4, metalness: 0.35 });
  wheelM ||= new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75, metalness: 0.2 });
  const bodyMat = new THREE.MeshStandardMaterial({ color, roughness: 0.25, metalness: 0.5, envMapIntensity: 1.2 });
  const add = (geo, m, x = 0, y = 0, z = 0) => {
    const o = new THREE.Mesh(geo, m);
    o.position.set(x, y, z);
    o.castShadow = o.receiveShadow = true;
    g.add(o);
    return o;
  };
  /* carrosserie (monocoque + 2 pontons) : une seule géométrie fusionnée, couleur de l'écurie */
  add(
    gc('f1_shell', () => {
      const a = bodyGeos().toNonIndexed(),
        p = podGeo().toNonIndexed(),
        L = p.clone(),
        R = p.clone();
      L.translate(-0.55, 0, 0);
      R.translate(0.55, 0, 0);
      const parts = [a, L, R],
        n = parts.reduce((s, q) => s + q.attributes.position.count, 0),
        pos = new Float32Array(n * 3),
        nor = new Float32Array(n * 3);
      let o = 0;
      for (const q of parts) {
        pos.set(q.attributes.position.array, o * 3);
        nor.set(q.attributes.normal.array, o * 3);
        o += q.attributes.position.count;
      }
      const m = new THREE.BufferGeometry();
      m.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      m.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
      return m;
    }),
    bodyMat,
  );
  add(detailGeo(t.c2), detM);
  const wheels = [];
  for (const [x, z, w] of [
    [-0.86, 1.85, 0.34],
    [0.86, 1.85, 0.34],
    [-0.84, -1.6, 0.44],
    [0.84, -1.6, 0.44],
  ]) {
    const wg = new THREE.Group();
    wg.rotation.order = 'YXZ';
    wg.position.set(x, 0.36, z);
    const m = new THREE.Mesh(f1WheelGeo(w), wheelM);
    m.castShadow = true;
    wg.add(m);
    g.add(wg);
    wheels.push(wg);
  }
  /* flamme bleue du turbo (cachée hors turbo : aucun dessin) */
  flameM ||= new THREE.MeshBasicMaterial({ color: 0x66ccff });
  const flame = new THREE.Mesh(
    gc('f1_flame', () => new THREE.ConeGeometry(0.16, 1.1, 8).rotateX(-PI / 2)),
    flameM,
  );
  flame.position.set(0, 0.5, -3.0);
  flame.visible = false;
  g.add(flame);
  g.userData = Object.assign(
    { bodyMat, wheels, type, h: 0, vx: 0, vz: 0, w: 0, vf: 0, len: S.L, rad: S.rad, mass: S.mass, f1: true, flame },
    S,
  );
  g.rotation.order = 'YXZ';
  scene.add(g);
  return g;
}
