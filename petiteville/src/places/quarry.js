import * as THREE from 'three';
import { PV } from '../core/state.js';
import { noise } from '../audio.js';
import { SKINS, gc, person } from '../characters.js';
import { PI, scene } from '../core/engine.js';
import { M, blob, box, colliders, label } from '../core/textures.js';
import { cars, npcs } from './city.js';
import { mapLabels } from './zoo.js';
import { makeCar } from '../vehicles/car.js';
import { hud, toast } from '../ui/hud.js';
import { addProp, propSign } from '../world/props.js';

/* ---------- Carrière Sable et Pierre (au nord de la ferme, x -652..-500, z -165..-52) ----------
   Boucle de jeu : la chargeuse prend de la roche au pied de la falaise → concasseur → convoyeurs → tas de sable et de
   pierre concassée → la chargeuse alimente la centrale à béton (sable + pierre) → la bétonnière charge le béton sous la
   goulotte et va le couler ailleurs. */
const RAW = { x: -604, z: -133 },
  CRUSH = { x: -580, z: -112 },
  SCREEN = { x: -550, z: -112 },
  SAND = { x: -530, z: -131 },
  STONE = { x: -530, z: -92 },
  PLANT = { x: -622, z: -80 },
  BIN = { x: -634, z: -80 },
  CENTER = { x: -580, z: -108 };
export const QUARRY = {
  loader: null,
  mixer: null,
  load: null /* contenu du godet : null | 'roche' | 'sable' | 'pierre' */,
  anim: 0,
  animK: '',
  armA: -0.1,
  bktA: 0,
  crush: 0 /* secondes de concassage restantes */,
  sand: 4,
  stone: 4,
  aggS: 0,
  aggP: 0,
  mixT: 0 /* malaxage en cours à la centrale */,
  beton: 1,
  mixLoad: 0,
  pourT: 0,
  rumble: 0,
  belts: [],
  piles: {},
  rocks: [],
  slabs: [],
  board: null,
  spin: [],
  shake: [],
};
const LOAD_C = { roche: 0x8d8577, sable: 0xd9b77c, pierre: 0x9e9e9e };

/* convoyeur incliné de A à B (points 3D) : bande qui défile (texture), cadre, pattes, pierres qui avancent */
function conveyor(a, b, w, rockC, rockR) {
  const dx = b[0] - a[0],
    dy = b[1] - a[1],
    dz = b[2] - a[2],
    hz = Math.hypot(dx, dz),
    L = Math.hypot(hz, dy);
  const g = new THREE.Group();
  g.rotation.order = 'YXZ';
  g.position.set(a[0], a[1], a[2]);
  g.rotation.y = Math.atan2(dx, dz);
  g.rotation.x = -Math.atan2(dy, hz);
  g.userData.belt = 1;
  scene.add(g);
  const cv = document.createElement('canvas');
  cv.width = 32;
  cv.height = 64;
  const c2 = cv.getContext('2d');
  c2.fillStyle = '#1f1f1f';
  c2.fillRect(0, 0, 32, 64);
  c2.fillStyle = '#3a3a3a';
  for (let k = 0; k < 4; k++) c2.fillRect(0, k * 16, 32, 5);
  const tx = new THREE.CanvasTexture(cv);
  tx.wrapS = tx.wrapT = THREE.RepeatWrapping;
  tx.repeat.set(1, L);
  const belt = new THREE.Mesh(
    new THREE.BoxGeometry(w, 0.08, L),
    new THREE.MeshStandardMaterial({ map: tx, roughness: 0.9 }),
  );
  belt.position.set(0, 0, L / 2);
  belt.receiveShadow = true;
  g.add(belt);
  const fr = M(0x455a64, 0.6, 0.4);
  for (const sx of [-1, 1]) {
    const r = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.28, L), fr);
    r.position.set((sx * (w + 0.1)) / 2, 0.02, L / 2);
    r.castShadow = true;
    g.add(r);
  }
  /* pattes (dans le monde, regroupables) */
  const n = Math.max(2, Math.ceil(L / 6));
  for (let k = 0; k <= n; k++) {
    const f = 0.06 + (0.88 * k) / n,
      x = a[0] + dx * f,
      y = a[1] + dy * f,
      z = a[2] + dz * f;
    if (y < 0.5) continue;
    const px = Math.cos(g.rotation.y) * (w / 2 + 0.05),
      pz = -Math.sin(g.rotation.y) * (w / 2 + 0.05);
    for (const s of [-1, 1]) box(0.14, y - 0.1, 0.14, 0x37474f, x + px * s, 0, z + pz * s, { shadow: false });
    box(0.14, 0.12, 0.14, 0x37474f, x, y - 0.22, z, { shadow: false });
  }
  /* pierres sur la bande */
  const cnt = Math.floor(L / 0.9),
    im = new THREE.InstancedMesh(
      gc('qrock' + rockR, () => blob(rockR, 0)),
      M(rockC, 0.95),
      cnt,
    );
  im.visible = false;
  scene.add(im);
  const bl = { g, tx, a, b, d: [dx, dy, dz], cnt, im, on: false, ph: 0 };
  QUARRY.belts.push(bl);
  return bl;
}
function updateBelt(bl, on, dt) {
  bl.on = on;
  bl.im.visible = on;
  if (!on) return;
  bl.ph = (bl.ph + dt * 0.9) % 1;
  bl.tx.offset.y -= dt * 0.9;
  const o = scene.userData.qDummy;
  for (let k = 0; k < bl.cnt; k++) {
    const f = (k + bl.ph) / bl.cnt;
    o.position.set(bl.a[0] + bl.d[0] * f, bl.a[1] + bl.d[1] * f + 0.18, bl.a[2] + bl.d[2] * f);
    o.rotation.set(k * 1.7, k * 2.3, 0);
    o.updateMatrix();
    bl.im.setMatrixAt(k, o.matrix);
  }
  bl.im.instanceMatrix.needsUpdate = true;
}

/* tas conique (sable ou pierre) qui grossit avec le stock ; son collider suit la taille */
function pile(p, c, rMax, hMax) {
  const geo = new THREE.ConeGeometry(rMax, hMax, 18, 4),
    pp = geo.attributes.position;
  for (let i = 0; i < pp.count; i++) {
    const x = pp.getX(i),
      z = pp.getZ(i),
      y = pp.getY(i);
    if (y > -hMax / 2 + 0.01 && y < hMax / 2 - 0.01) {
      const k = 1 + 0.06 * Math.sin(x * 2.3 + z * 1.7) + 0.04 * Math.sin(z * 4.1);
      pp.setXYZ(i, x * k, y, z * k);
    }
  }
  geo.translate(0, hMax / 2, 0);
  geo.computeVertexNormals();
  const m = new THREE.Mesh(geo, M(c, 1));
  m.position.set(p.x, 0, p.z);
  m.castShadow = m.receiveShadow = true;
  m.userData.pile = 1;
  scene.add(m);
  const col = { x0: 0, x1: 0, z0: 0, z1: 0 };
  colliders.push(col);
  return { m, col, p, rMax };
}
function setPile(pl, stock) {
  const s = 0.35 + 0.65 * Math.min(1, stock / 10);
  pl.m.scale.set(s, s, s);
  const h = pl.rMax * s * 0.62;
  Object.assign(pl.col, { x0: pl.p.x - h, x1: pl.p.x + h, z0: pl.p.z - h, z1: pl.p.z + h });
}
function pileR(pl) {
  return pl.rMax * pl.m.scale.x;
}

/* tableau de la centrale (canevas redessiné seulement quand le stock change) */
function drawQBoard() {
  const bd = QUARRY.board;
  if (!bd) return;
  const g = bd.c2;
  g.fillStyle = '#1b2a33';
  g.fillRect(0, 0, 256, 128);
  g.fillStyle = '#ffca28';
  g.font = 'bold 26px sans-serif';
  g.textAlign = 'center';
  g.fillText('BÉTON PRÊT : ' + QUARRY.beton, 128, 40);
  g.fillStyle = '#e0e0e0';
  g.font = '20px sans-serif';
  g.fillText('Sable ' + QUARRY.aggS + ' · Pierre ' + QUARRY.aggP, 128, 78);
  g.fillText(QUARRY.mixT > 0 ? 'Malaxage…' : 'Sable + pierre = béton', 128, 108);
  bd.tx.needsUpdate = true;
}

function machineCrusher() {
  const { x, z } = CRUSH,
    yl = M(0xf9a825, 0.55, 0.2),
    dk = M(0x37474f, 0.6, 0.4);
  box(3.4, 0.3, 5, 0x37474f, x, 0, z);
  box(3.0, 1.7, 3.2, 0, x, 0.3, z, { mat: yl });
  box(1.6, 1.0, 1.4, 0x455a64, x, 0.3, z + 2.2);
  /* trémie ouverte (double face pour voir l'intérieur) */
  const hm = new THREE.Mesh(
    new THREE.CylinderGeometry(2.6, 1.1, 1.3, 4, 1, true),
    new THREE.MeshStandardMaterial({ color: 0xf9a825, roughness: 0.6, metalness: 0.2, side: THREE.DoubleSide }),
  );
  hm.rotation.y = PI / 4;
  hm.position.set(x, 2.55, z);
  hm.castShadow = true;
  scene.add(hm);
  box(2.2, 0.05, 2.2, 0x5d5348, x, 1.95, z, { shadow: false });
  /* volants qui tournent pendant le concassage */
  for (const sx of [-1, 1]) {
    const fw = new THREE.Mesh(
      gc('q_fly', () => new THREE.CylinderGeometry(0.85, 0.85, 0.18, 14).rotateZ(PI / 2)),
      dk,
    );
    fw.position.set(x + sx * 1.62, 1.2, z - 0.6);
    fw.userData.spin = 1;
    const sp = new THREE.Mesh(
      gc('q_flysp', () => new THREE.BoxGeometry(0.2, 1.5, 0.18)),
      yl,
    );
    fw.add(sp);
    scene.add(fw);
    QUARRY.spin.push(fw);
  }
  /* passerelle et garde-corps */
  box(0.9, 0.08, 4.4, 0x546e7a, x - 2.2, 2.2, z);
  for (const dz of [-2, 0, 2]) box(0.06, 1.0, 0.06, 0xffc107, x - 2.6, 2.28, z + dz, { shadow: false });
  box(0.06, 0.06, 4.4, 0xffc107, x - 2.6, 3.2, z, { shadow: false });
  for (const dz of [-2, 2]) box(0.12, 2.2, 0.12, 0x37474f, x - 2.55, 0, z + dz, { shadow: false });
  colliders.push({ x0: x - 2.7, x1: x + 1.8, z0: z - 2.5, z1: z + 2.9 });
  const l = label('CONCASSEUR', '#f9a825', '#212121', 2.6, 0.55);
  l.position.set(x + 1.52, 1.4, z + 0.6);
  l.rotation.y = PI / 2;
}
function machineScreen() {
  const { x, z } = SCREEN,
    g = new THREE.Group();
  g.position.set(x, 4.6, z);
  g.rotation.z = 0.18;
  g.userData.shake = 1;
  scene.add(g);
  const yl = M(0xf9a825, 0.55, 0.2);
  const add = (w, h, d, m, px, py, pz) => {
    const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
    o.position.set(px, py, pz);
    o.castShadow = true;
    g.add(o);
  };
  add(4.2, 0.12, 3.0, M(0x616161, 0.5, 0.6), 0, 0, 0);
  add(4.2, 0.12, 3.0, M(0x757575, 0.5, 0.6), 0, -0.5, 0);
  for (const sz of [-1.55, 1.55]) add(4.4, 0.9, 0.1, yl, 0, -0.2, sz);
  QUARRY.shake.push(g);
  for (const sx of [-1.6, 1.6])
    for (const sz of [-1.3, 1.3]) box(0.2, 4.4 + sx * 0.18, 0.2, 0x37474f, x + sx, 0, z + sz);
  colliders.push({ x0: x - 1.8, x1: x + 1.8, z0: z - 1.5, z1: z + 1.5 });
  const l = label('CRIBLE', '#f9a825', '#212121', 1.8, 0.45);
  l.position.set(x, 3.2, z + 1.42);
}
function concretePlant() {
  const { x, z } = PLANT,
    wt = M(0xeceff1, 0.5, 0.3),
    bl = M(0x1565c0, 0.5, 0.3),
    dk = M(0x37474f, 0.6, 0.4);
  /* baie du camion : poteaux aux 4 coins (la bétonnière recule dessous) */
  for (const sx of [-1, 1])
    for (const sz of [-1, 1]) box(0.3, 6.2, 0.3, 0x37474f, x + sx * 2.2, 0, z + sz * 1.8, { col: true });
  box(4.8, 2.4, 4.0, 0, x, 6.2, z, { mat: bl });
  box(5.0, 0.2, 4.2, 0, x, 8.6, z, { mat: wt });
  const ch = new THREE.Mesh(
    gc('q_chute', () => new THREE.CylinderGeometry(0.7, 0.25, 1.4, 10)),
    dk,
  );
  ch.position.set(x, 5.5, z);
  scene.add(ch);
  /* silo à ciment */
  const sx0 = x + 5,
    sz0 = z - 2;
  const silo = new THREE.Mesh(
    gc('q_silo', () => new THREE.CylinderGeometry(1.7, 1.7, 8, 16)),
    wt,
  );
  silo.position.set(sx0, 9, sz0);
  silo.castShadow = true;
  scene.add(silo);
  const cone = new THREE.Mesh(
    gc('q_silo_c', () => new THREE.CylinderGeometry(1.7, 0.3, 2.2, 16)),
    wt,
  );
  cone.position.set(sx0, 3.9, sz0);
  scene.add(cone);
  for (const a of [0.8, 2.4, 3.9, 5.5]) {
    box(0.22, 5, 0.22, 0x37474f, sx0 + Math.cos(a) * 1.5, 0, sz0 + Math.sin(a) * 1.5, { shadow: false });
  }
  colliders.push({ x0: sx0 - 1.7, x1: sx0 + 1.7, z0: sz0 - 1.7, z1: sz0 + 1.7 });
  {
    const l = label('CENTRALE À BÉTON', '#1565c0', '#ffffff', 4.2, 0.9);
    l.position.set(x, 7.4, z + 2.03);
  }
  /* trémie à agrégats (la chargeuse y vide sable et pierre) + convoyeur vers le malaxeur */
  const b = BIN;
  box(3.6, 1.6, 3.2, 0x546e7a, b.x, 0, b.z, { col: true });
  const hm = new THREE.Mesh(
    new THREE.CylinderGeometry(2.4, 1.3, 1.2, 4, 1, true),
    new THREE.MeshStandardMaterial({ color: 0x1565c0, roughness: 0.6, metalness: 0.2, side: THREE.DoubleSide }),
  );
  hm.rotation.y = PI / 4;
  hm.position.set(b.x, 2.2, b.z);
  hm.castShadow = true;
  scene.add(hm);
  box(2.4, 0.05, 2.2, 0xb59f7a, b.x, 1.62, b.z, { shadow: false });
  conveyor([b.x + 1.8, 1.0, b.z], [x - 2.4, 6.6, z], 0.8, 0xc2a878, 0.13);
  /* tableau du stock */
  const cv = document.createElement('canvas');
  cv.width = 256;
  cv.height = 128;
  const tx = new THREE.CanvasTexture(cv);
  const bd = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 1.3), new THREE.MeshBasicMaterial({ map: tx }));
  bd.position.set(b.x, 3.6, b.z + 2.2);
  scene.add(bd);
  const p1 = box(0.12, 3.0, 0.12, 0x37474f, b.x - 1.0, 0, b.z + 2.18, { shadow: false }),
    p2 = box(0.12, 3.0, 0.12, 0x37474f, b.x + 1.0, 0, b.z + 2.18, { shadow: false });
  /* tableau sur poteaux : revole si un véhicule le frappe */
  propSign([bd, p1, p2], [p1, p2]);
  QUARRY.board = { c2: cv.getContext('2d'), tx };
  drawQBoard();
}

/* talus de terre (prisme trapézoïdal) le long de x0..x1 à z, avec collider */
function berm(x0, x1, z) {
  const sh = new THREE.Shape();
  sh.moveTo(-2.6, 0);
  sh.lineTo(-0.9, 1.7);
  sh.lineTo(0.9, 1.7);
  sh.lineTo(2.6, 0);
  sh.closePath();
  const L = x1 - x0,
    geo = new THREE.ExtrudeGeometry(sh, { depth: L, bevelEnabled: false });
  geo.rotateY(PI / 2);
  const m = new THREE.Mesh(geo, M(0x8a7a5f, 1));
  m.position.set(x0, 0, z);
  m.castShadow = m.receiveShadow = true;
  scene.add(m);
  /* touffes d'herbe sur le dessus */
  for (let x = x0 + 2; x < x1 - 1; x += 3.3) {
    const t = new THREE.Mesh(
      gc('q_tuft', () => blob(0.45, 0)),
      M(0x6b8e3a, 0.95),
    );
    t.position.set(x + Math.sin(x) * 0.8, 1.75, z + Math.cos(x * 1.3) * 0.5);
    t.scale.y = 0.6;
    scene.add(t);
  }
  colliders.push({ x0, x1, z0: z - 1.8, z1: z + 1.8 });
}
/* cône orange qui revole quand on le frappe */
function cone(x, z) {
  const g = new THREE.Group(),
    c = new THREE.Mesh(
      gc('q_cone', () => new THREE.ConeGeometry(0.22, 0.7, 10)),
      M(0xff6d00, 0.6),
    );
  c.position.y = 0.38;
  const st = new THREE.Mesh(
    gc('q_cone_s', () => new THREE.CylinderGeometry(0.14, 0.17, 0.12, 10)),
    M(0xffffff, 0.5),
  );
  st.position.y = 0.42;
  const base = new THREE.Mesh(
    gc('q_cone_b', () => new THREE.BoxGeometry(0.5, 0.05, 0.5)),
    M(0xe65100, 0.7),
  );
  base.position.y = 0.025;
  g.add(c, st, base);
  g.position.set(x, 0, z);
  scene.add(g);
  addProp(g, 0.05, { snd: 300, bounce: 0.4 });
}
/* entrée : chemin de gravier bordé, portique d'acier avec l'enseigne, barrière levée, guérite (guichet), talus */
function quarryEntrance() {
  const X = -565,
    Z = -52;
  box(7, 0.035, 48, 0x8f8068, X, 0, -28, { shadow: false });
  /* bordures de pierres le long du chemin */
  for (let z = -8; z > -50; z -= 3.1)
    for (const sx of [-1, 1]) {
      const b = new THREE.Mesh(
        gc('q_edge', () => blob(0.35, 0)),
        M(0x9e958a, 0.95),
      );
      b.position.set(X + sx * (4 + Math.sin(z) * 0.2), 0.16, z);
      b.rotation.y = z;
      scene.add(b);
    }
  /* portique */
  const st = M(0x37474f, 0.5, 0.6),
    yl = 0xf9a825;
  for (const sx of [-1, 1]) {
    box(0.5, 6.2, 0.5, 0, X + sx * 4.6, 0, Z, { mat: st, col: true });
    box(1.1, 0.4, 1.1, 0x757575, X + sx * 4.6, 0, Z, { shadow: false });
  }
  box(10, 0.45, 0.45, 0, X, 5.8, Z, { mat: st });
  box(9.2, 0.12, 0.12, yl, X, 5.55, Z + 0.25, { shadow: false });
  const l = label('CARRIÈRE SABLE ET PIERRE', '#5d4037', '#ffe082', 7.2, 1.4);
  l.position.set(X, 4.75, Z + 0.26);
  const l2 = label('CARRIÈRE SABLE ET PIERRE', '#5d4037', '#ffe082', 7.2, 1.4);
  l2.position.set(X, 4.75, Z - 0.26);
  l2.rotation.y = PI;
  for (const sx of [-2.8, 2.8]) box(0.06, 0.6, 0.06, 0x212121, X + sx, 5.25, Z, { shadow: false });
  /* barrière levée (rayures jaunes et noires) */
  box(0.5, 1.1, 0.5, yl, X + 3.9, 0, Z + 1.2, { col: true });
  const arm = new THREE.Group();
  arm.position.set(X + 3.9, 1.0, Z + 1.2);
  arm.rotation.z = -1.35;
  scene.add(arm);
  for (let k = 0; k < 6; k++) {
    const sg = new THREE.Mesh(
      gc('q_boom', () => new THREE.BoxGeometry(0.62, 0.12, 0.12)),
      M(k % 2 ? 0x212121 : yl, 0.5),
    );
    sg.position.set(-0.35 - k * 0.62, 0, 0);
    arm.add(sg);
  }
  /* guérite (guichet vitré) */
  const gx = X + 7.4,
    gz = Z + 2;
  box(2.4, 0.15, 2.4, 0x9e9e9e, gx, 0, gz, { shadow: false });
  box(2.2, 1.0, 2.2, 0xeceff1, gx, 0.15, gz, { col: true });
  box(2.2, 1.0, 0.06, 0, gx, 1.15, gz + 1.07, { mat: M(0x80cbc4, 0.1, 0.6) });
  box(0.06, 1.0, 2.2, 0, gx - 1.07, 1.15, gz, { mat: M(0x80cbc4, 0.1, 0.6) });
  for (const [dx, dz] of [
    [1.05, 1.05],
    [-1.05, -1.05],
    [1.05, -1.05],
  ])
    box(0.1, 1.0, 0.1, 0xeceff1, gx + dx, 1.15, gz + dz, { shadow: false });
  box(2.6, 0.18, 2.6, yl, gx, 2.15, gz);
  {
    const g = label('PESÉE · ACCUEIL', '#263238', '#ffffff', 2.2, 0.4);
    g.position.set(gx, 1.85, gz + 1.32);
  }
  /* talus de part et d'autre de l'entrée (ferment le sud de la carrière) */
  berm(-650, X - 6, Z + 0.5);
  berm(X + 10, -501, Z + 0.5);
  /* blocs de béton et cônes */
  for (const sx of [-1, 1])
    for (let k = 0; k < 3; k++) box(0.6, 0.8, 1.8, 0xbdbdbd, X + sx * 4.6, 0, Z + 3 + k * 2.1, { col: true });
  for (const [dx, dz] of [
    [-3.2, 1.5],
    [3.0, 9],
    [-3.2, 12],
    [-3.2, -6],
    [3.2, -9],
  ])
    cone(X + dx, Z + dz);
  /* panneau de sécurité */
  const ps = label('CASQUE OBLIGATOIRE', '#fdd835', '#212121', 2.4, 0.6);
  ps.position.set(X - 6.5, 1.8, Z + 3.5);
  const pp = box(0.1, 1.5, 0.1, 0x546e7a, X - 6.5, 0, Z + 3.45, { shadow: false });
  propSign([ps, pp], [pp]);
}

export function buildQuarry() {
  scene.userData.qDummy = new THREE.Object3D();
  box(152, 0.025, 113, 0x9c8d74, -576, 0, -108.5, { shadow: false });
  quarryEntrance();
  /* traces de roues plus foncées */
  for (const [x, z, w, d] of [
    [-565, -78, 6, 50],
    [-585, -95, 40, 4],
    [-600, -122, 4, 30],
    [-545, -110, 4, 38],
  ])
    box(w, 0.03, d, 0x8e8069, x, 0, z, { shadow: false });
  /* falaise en gradins au nord (fronts de taille) */
  box(110, 4, 25, 0, -595, 0, -152.5, { mat: M(0x9c917f, 1), col: true });
  box(110, 4, 15, 0, -595, 4, -157.5, { mat: M(0x9c917f, 1) });
  box(110, 4, 7, 0, -595, 8, -161.5, { mat: M(0x9c917f, 1) });
  box(28, 4, 12, 0, -526, 0, -159, { mat: M(0x9c917f, 1), col: true });
  /* blocs le long des gradins (falaise moins lisse) */
  for (let k = 0; k < 40; k++) {
    const lv = k % 3,
      b = new THREE.Mesh(
        gc('q_bould' + (k % 4), () => blob(0.7 + (k % 4) * 0.35, 1)),
        M(0x958a79, 0.95),
      );
    b.position.set(-648 + ((k * 37) % 108) + Math.sin(k * 3.1) * 1.5, lv * 4 + 0.4, [-139.6, -149.6, -157.6][lv]);
    b.rotation.y = k;
    b.castShadow = lv === 0;
    scene.add(b);
  }
  /* tas de roche dynamitée au pied de la falaise */
  for (let k = 0; k < 16; k++) {
    const r = 0.7 + (k % 3) * 0.3,
      a = k * 2.4,
      d = (k % 5) * 0.75,
      b = new THREE.Mesh(
        gc('q_raw' + (k % 3), () => blob(0.7 + (k % 3) * 0.3, 1)),
        M(0x8d8577, 0.95),
      );
    b.position.set(RAW.x + Math.cos(a) * d * 1.3, r * 0.5 + (k < 4 ? 1.1 : 0), RAW.z + Math.sin(a) * d);
    b.rotation.y = k;
    b.castShadow = true;
    scene.add(b);
  }
  colliders.push({ x0: RAW.x - 3.6, x1: RAW.x + 3.6, z0: RAW.z - 3, z1: RAW.z + 2.6 });
  machineCrusher();
  machineScreen();
  conveyor([CRUSH.x + 1.8, 0.9, CRUSH.z], [SCREEN.x - 1.9, 5.2, SCREEN.z], 1.0, 0x8d8577, 0.22);
  conveyor([SCREEN.x + 1.2, 4.0, SCREEN.z - 1.0], [SAND.x - 1.2, 7.2, SAND.z + 1.5], 0.8, 0xd9b77c, 0.12);
  conveyor([SCREEN.x + 1.2, 4.0, SCREEN.z + 1.0], [STONE.x - 1.2, 7.2, STONE.z - 1.5], 0.8, 0x9e9e9e, 0.16);
  QUARRY.piles.sable = pile(SAND, 0xd9b77c, 7, 4.6);
  QUARRY.piles.pierre = pile(STONE, 0x9e9e9e, 7, 4.6);
  setPile(QUARRY.piles.sable, QUARRY.sand);
  setPile(QUARRY.piles.pierre, QUARRY.stone);
  concretePlant();
  /* pierres qui tombent du godet */
  const fr = new THREE.InstancedMesh(
    gc('qrock0.25', () => blob(0.25, 0)),
    M(0x8d8577, 0.95),
    12,
  );
  fr.visible = false;
  scene.add(fr);
  QUARRY.fall = { im: fr, t: -1, x: 0, y: 0, z: 0, y1: 0 };
  /* béton coulé : petites dalles réutilisées */
  for (let k = 0; k < 6; k++) {
    const s = new THREE.Mesh(
      gc('q_slab', () => new THREE.CircleGeometry(1.7, 18).rotateX(-PI / 2)),
      M(0x9e9e9e, 0.7),
    );
    s.visible = false;
    s.receiveShadow = true;
    s.userData.slab = 1;
    scene.add(s);
    QUARRY.slabs.push({ m: s, t: -1 });
  }
  /* travailleurs (casque jaune, chemise orange) */
  for (const [x, z, r, k] of [
    [-574, -118, -PI / 2, 0],
    [-556, -104, PI, 1],
    [-614, -88, PI / 2, 2],
    [-541, -120, 0.4, 3],
  ]) {
    const g = person(0xff6f00, [0x37474f, 0x263238, 0x3e2723][k % 3], SKINS[(k * 2 + 1) % 5], 0x3b2a1a, k === 2, {
      top: 't',
      hat: 'cap',
      hatC: 0xfdd835,
    });
    g.position.set(x, 0, z);
    g.rotation.y = r;
    npcs.push({ g, mode: 'idle', home: [x, z, r, 0], ph: k * 1.3 });
  }
  /* véhicules conduisibles */
  const park = (k, x, z, h) => {
    k.position.set(x, 0, z);
    k.rotation.y = k.userData.h = h;
    k.userData.spawn = [x, z, h];
    cars.push(k);
    return k;
  };
  const ld = park(makeCar(0xf2a900, 'chargeuse'), -592, -118, PI / 2);
  ld.userData.arm = ld.getObjectByName('arm');
  ld.userData.bucket = ld.getObjectByName('bucket');
  const lm = ld.getObjectByName('load');
  lm.material = new THREE.MeshStandardMaterial({ color: LOAD_C.roche, roughness: 0.95 });
  ld.userData.loadM = lm;
  ld.userData.act = loaderAct;
  QUARRY.loader = ld;
  const mx = park(makeCar(0xe65100, 'betonniere'), -608, -74, PI);
  mx.userData.drum = mx.getObjectByName('drum');
  mx.userData.act = mixerAct;
  QUARRY.mixer = mx;
  placeLoader(0);
  mapLabels.push({ n: 'Carrière Sable et Pierre', door: { x: -565, z: -56 } });
}

/* ---------- actions au volant ---------- */
function fwd(k, d) {
  const h = k.userData.h;
  return { x: k.position.x + Math.sin(h) * d, z: k.position.z + Math.cos(h) * d };
}
const near = (p, q, r) => Math.hypot(p.x - q.x, p.z - q.z) < r;
function loaderAct() {
  const Q = QUARRY,
    k = Q.loader;
  if (Q.anim > 0) return { label: Q.animK === 'fill' ? 'Remplissage…' : 'Vidage…', act: () => {} };
  const tip = fwd(k, 3.6);
  if (!Q.load) {
    if (near(tip, RAW, 6.5)) return { label: 'Remplir le godet (roche)', act: () => scoop('roche') };
    for (const m of ['sable', 'pierre']) {
      const pl = Q.piles[m];
      if (near(tip, pl.p, pileR(pl) + 2.5))
        return (m === 'sable' ? Q.sand : Q.stone) >= 1
          ? { label: m === 'sable' ? 'Prendre du sable' : 'Prendre de la pierre', act: () => scoop(m) }
          : { label: 'Tas presque vide', act: () => toast('Concassez de la roche pour refaire le tas.') };
    }
    return null;
  }
  if (Q.load === 'roche' && near(tip, CRUSH, 5)) return { label: 'Vider dans le concasseur', act: dump };
  if (Q.load !== 'roche' && near(tip, BIN, 5)) return { label: 'Alimenter la centrale', act: dump };
  if (Q.load === 'roche' && near(tip, BIN, 5))
    return { label: 'Roche : au concasseur!', act: () => toast('La centrale prend du sable et de la pierre.') };
  if (Q.load !== 'roche' && near(tip, CRUSH, 5))
    return { label: 'Déjà concassé!', act: () => toast('Le sable et la pierre vont à la centrale à béton.') };
  return null;
}
function scoop(m) {
  const Q = QUARRY;
  if (Q.load || Q.anim > 0) return;
  Q.anim = 1.4;
  Q.animK = 'fill';
  Q.pend = m;
  if (m === 'sable') Q.sand = Math.max(0, Q.sand - 1);
  if (m === 'pierre') Q.stone = Math.max(0, Q.stone - 1);
  if (Q.piles[m]) setPile(Q.piles[m], m === 'sable' ? Q.sand : Q.stone);
  noise(0.7, 300, 0.25);
}
function dump() {
  const Q = QUARRY;
  if (!Q.load || Q.anim > 0) return;
  Q.anim = 1.8;
  Q.animK = 'dump';
}
/* le godet se vide pour vrai (au milieu de l'animation) */
function dumpNow() {
  const Q = QUARRY,
    m = Q.load,
    b = Q.loader.userData.bucket,
    p = new THREE.Vector3();
  b.getWorldPosition(p);
  Q.fall.t = 0;
  Q.fall.x = p.x;
  Q.fall.y = p.y;
  Q.fall.z = p.z;
  Q.fall.y1 = m === 'roche' ? 2.0 : 1.7;
  Q.fall.im.material.color.setHex(LOAD_C[m]);
  Q.load = null;
  noise(1.0, 220, 0.35);
  if (m === 'roche') {
    Q.crush = Math.min(120, Q.crush + 30);
    toast('Roche dans le concasseur : les convoyeurs remplissent les tas de sable et de pierre.');
  } else {
    if (m === 'sable') Q.aggS++;
    else Q.aggP++;
    if (Q.aggS >= 1 && Q.aggP >= 1 && Q.mixT <= 0 && Q.beton < 3) {
      Q.aggS--;
      Q.aggP--;
      Q.mixT = 8;
      toast('La centrale malaxe une gâchée de béton…');
    } else
      toast(
        Q.beton >= 3
          ? 'La centrale est pleine : venez charger la bétonnière.'
          : (m === 'sable' ? 'Sable ajouté' : 'Pierre ajoutée') +
              '. Il faut aussi ' +
              (Q.aggS < 1 ? 'du sable' : 'de la pierre') +
              ' pour faire du béton.',
      );
    drawQBoard();
  }
}
function mixerAct() {
  const Q = QUARRY,
    k = Q.mixer,
    u = k.userData;
  if (Q.pourT > 0) return { label: 'Coulée en cours…', act: () => {} };
  const rear = fwd(k, -3.3);
  if (!Q.mixLoad && near(rear, PLANT, 3.2)) {
    if (Q.beton > 0) return { label: 'Charger du béton', act: loadMixer };
    return {
      label: 'Centrale vide',
      act: () => toast('Avec la chargeuse, versez du sable et de la pierre dans la trémie bleue.'),
    };
  }
  if (Q.mixLoad && !near(k.position, PLANT, 25) && Math.hypot(u.vx || 0, u.vz || 0) < 1.5)
    return { label: 'Couler le béton', act: pour };
  return null;
}
function loadMixer() {
  const Q = QUARRY;
  if (Q.beton <= 0 || Q.mixLoad) return;
  Q.beton--;
  Q.mixLoad = 1;
  drawQBoard();
  noise(1.6, 180, 0.3);
  toast('Béton chargé! Le tambour tourne : allez le couler où vous voulez (+40 $).');
}
function pour() {
  const Q = QUARRY;
  if (!Q.mixLoad || Q.pourT > 0) return;
  Q.pourT = 3;
  const s = Q.slabs.reduce((a, b) => (a.t < 0 ? a : b.t < 0 ? b : a.t > b.t ? a : b));
  const p = fwd(Q.mixer, -4.6);
  s.m.position.set(p.x, 0.045, p.z);
  s.m.scale.setScalar(0.1);
  s.m.visible = true;
  s.t = 0;
  Q.curSlab = s;
  noise(2.5, 160, 0.25);
}

/* position des bras/godet selon l'état (angles absolus) */
function placeLoader(dt) {
  const Q = QUARRY,
    u = Q.loader.userData;
  let arm = Q.load ? -0.3 : -0.1,
    bkt = Q.load ? -0.5 : 0;
  if (Q.anim > 0) {
    const f = Q.animK === 'fill' ? 1 - Q.anim / 1.4 : 1 - Q.anim / 1.8;
    if (Q.animK === 'fill') [arm, bkt] = f < 0.5 ? [0.1, 0.12] : [-0.3, -0.55];
    else [arm, bkt] = f < 0.55 ? [-1.05, -0.4] : [-1.05, 1.0];
  }
  const k = dt ? Math.min(1, dt * 4) : 1;
  Q.armA += (arm - Q.armA) * k;
  Q.bktA += (bkt - Q.bktA) * k;
  u.arm.rotation.x = Q.armA;
  u.bucket.rotation.x = Q.bktA - Q.armA;
}

export function updateQuarry(dt) {
  const Q = QUARRY;
  if (!Q.loader) return;
  const pp = PV.player.position,
    dc = Math.hypot(pp.x - CENTER.x, pp.z - CENTER.z),
    mx = Q.mixer,
    mu = mx.userData;
  /* bétonnière (peut être conduite loin de la carrière) */
  if (Math.hypot(pp.x - mx.position.x, pp.z - mx.position.z) < 140) {
    const sp = Q.pourT > 0 ? -3 : Q.mixLoad ? 1.8 : 0.5;
    mu.drum.rotation.z += sp * dt;
  }
  if (Q.pourT > 0) {
    Q.pourT -= dt;
    const s = Q.curSlab;
    if (s) s.m.scale.setScalar(Math.min(1, 0.1 + (1 - Q.pourT / 3) * 0.9));
    if (Q.pourT <= 0) {
      Q.mixLoad = 0;
      PV.money += 40;
      hud();
      toast('Béton coulé! +40 $. Retournez à la carrière pour une autre gâchée.');
    }
  }
  for (const s of Q.slabs)
    if (s.t >= 0) {
      s.t += dt;
      if (s.t > 120) {
        s.t = -1;
        s.m.visible = false;
      }
    }
  /* production (continue même si le joueur s'éloigne un peu) */
  if (Q.crush > 0) {
    Q.crush = Math.max(0, Q.crush - dt);
    Q.sand = Math.min(10, Q.sand + dt * 0.03);
    Q.stone = Math.min(10, Q.stone + dt * 0.03);
    Q.pileT = (Q.pileT || 0) + dt;
    if (Q.pileT > 0.5) {
      Q.pileT = 0;
      setPile(Q.piles.sable, Q.sand);
      setPile(Q.piles.pierre, Q.stone);
    }
  }
  if (Q.mixT > 0) {
    Q.mixT -= dt;
    if (Q.mixT <= 0) {
      Q.beton = Math.min(3, Q.beton + 1);
      if (dc < 120) toast('Béton prêt à la centrale : ' + Q.beton + ' gâchée(s).');
      drawQBoard();
    }
  }
  if (dc > 180) return;
  if (Q.anim > 0) {
    const was = Q.anim;
    Q.anim = Math.max(0, Q.anim - dt);
    if (Q.animK === 'fill' && was > 0.7 && Q.anim <= 0.7) {
      Q.load = Q.pend;
      Q.loader.userData.loadM.material.color.setHex(LOAD_C[Q.load]);
    }
    if (Q.animK === 'dump' && was > 0.8 && Q.anim <= 0.8) dumpNow();
  }
  placeLoader(dt);
  Q.loader.userData.loadM.visible = !!Q.load;
  /* pierres qui tombent */
  const F = Q.fall;
  if (F.t >= 0) {
    F.t += dt;
    const o = scene.userData.qDummy;
    for (let i = 0; i < 12; i++) {
      const t = Math.max(0, F.t - i * 0.04),
        y = Math.max(F.y1, F.y - 4.9 * t * t);
      o.position.set(F.x + Math.sin(i * 2.1) * 0.8, y, F.z + Math.cos(i * 1.3) * 0.5);
      o.rotation.set(i, t * 5, 0);
      o.updateMatrix();
      F.im.setMatrixAt(i, o.matrix);
    }
    F.im.instanceMatrix.needsUpdate = true;
    F.im.visible = F.t < 1.2;
    if (F.t >= 1.2) F.t = -1;
  }
  /* machines */
  const on = Q.crush > 0;
  /* 3 convoyeurs de la carrière (concassage), le 4e = celui de la centrale (malaxage) */
  Q.belts.forEach((bl, i) => updateBelt(bl, i === 3 ? Q.mixT > 0 : on, dt));
  if (on) {
    for (const w of Q.spin) w.rotation.x += dt * 6;
    for (const g of Q.shake) g.position.y = 4.6 + Math.sin(PV.t * 60) * 0.025;
    Q.rumble -= dt;
    if (Q.rumble <= 0 && dc < 70) {
      Q.rumble = 1.0;
      noise(1.3, 90, 0.07 * (1 - dc / 70));
    }
  }
}
