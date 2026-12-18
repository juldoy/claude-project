import * as THREE from 'three';
import { PV } from '../core/state.js';
import { noise } from '../audio.js';
import { SKINS, gc, person } from '../characters.js';
import { PI, scene } from '../core/engine.js';
import { M, T, TM, blob, box, checker, chrome, colliders, emit, glassMat } from '../core/textures.js';
import { songMenu } from '../music.js';
import { insideAnims } from './buildings.js';
import { spots } from './city.js';
import { fade } from './doors.js';
import { addCoin } from './islands.js';
import { crumbs, fridgeMenu, ovenMenu, setFx } from '../player/eat.js';
import { outfit, setPose } from '../player/player.js';
import { toast } from '../ui/hud.js';

/* ---------- maisons à plusieurs pièces ---------- */
export const fires = [],
  fishes = [],
  slotScreens = [];
export function buildHouse(i, b, ox, oz) {
  const V = i === 0 ? 0 : i === 1 ? 1 : b.k === 'ferme' ? 0 : 2;
  b.spawnZ = 6.6;
  b.exitZ = 7.65;
  const f = (w, h, d, c, dx, dz, y = 0, col = true, o = {}) =>
    box(w, h, d, c, ox + dx, y, oz + dz, Object.assign({ col }, o));
  const spot = (dx, dz, label, act, r = 1.4) => spots.push({ x: ox + dx, z: oz + dz, r, where: i, label, act });
  const seat = (dx, dz, rot, h, back) =>
    spots.push({
      x: ox + dx,
      z: oz + dz,
      r: 1.1,
      where: i,
      label: "S'asseoir",
      act: () => setPose('sit', ox + dx, oz + dz, rot, 'chair', [ox + back[0], oz + back[1]], h),
    });
  const plant = (dx, dz, s = 1) => {
    f(0.5 * s, 0.5 * s, 0.5 * s, 0x8d6e63, dx, dz);
    const m = new THREE.Mesh(blob(0.5 * s), M(0x3f7a33, 0.9));
    m.position.set(ox + dx, 0.5 * s + 0.4 * s, oz + dz);
    m.castShadow = true;
    scene.add(m);
  };
  const T3 = [
    {
      wall: 0xfdf2d0,
      live: TM(T.wood(0xb88a5a), 'hw0', { roughness: 0.55 }),
      kit: checker('#f4efe4', '#c9b99a'),
      bath: checker('#ffffff', '#9ad0e0'),
      bed: TM(T.paint(0xd9c7a7), 'hc0'),
      bed2: TM(T.paint(0xa7c7e7), 'hc0b'),
      sofa: 0x7b8d6b,
      accent: 0xc0392b,
    },
    {
      wall: 0xeef2f5,
      live: TM(T.wood(0xd9d4cc), 'hw1', { roughness: 0.4 }),
      kit: checker('#2b2f33', '#3a3f44'),
      bath: checker('#e9eef2', '#cfd8dc'),
      bed: TM(T.paint(0xb0bec5), 'hc1'),
      bed2: TM(T.wood(0xc8b89a), 'hc1b'),
      sofa: 0xf2f2f2,
      accent: 0x1e88e5,
    },
    {
      wall: 0xf3e1d6,
      live: TM(T.wood(0x7a5638), 'hw2', { roughness: 0.6 }),
      kit: checker('#b5542f', '#e9d7c3'),
      bath: checker('#f6f0e6', '#2e4a3a'),
      bed: TM(T.paint(0x8e5b4a), 'hc2'),
      bed2: TM(T.paint(0x37474f), 'hc2b'),
      sofa: 0x5d3a1a,
      accent: 0x2e7d32,
    },
  ][V];
  const wm = TM(T.paint(T3.wall), 'hwall' + V);
  const floor = (x0, x1, z0, z1, m) =>
    f(x1 - x0, 0.1, z1 - z0, 0, (x0 + x1) / 2, (z0 + z1) / 2, -0.1, false, { mat: m, shadow: false });
  floor(-10, -3.5, -8, -1, T3.bed);
  floor(-3.5, 2, -8, -1, T3.bath);
  floor(2, 10, -8, -1, T3.bed2);
  floor(-10, -2, -1, 8, T3.kit);
  floor(-2, 10, -1, 8, T3.live);
  const wall = (x0, z0, x1, z1, h = 2.5) => {
    const w = Math.max(0.2, Math.abs(x1 - x0)),
      d = Math.max(0.2, Math.abs(z1 - z0));
    f(w, h, d, 0, (x0 + x1) / 2, (z0 + z1) / 2, 0, true, { mat: wm });
  };
  wall(-10.3, -8.2, 10.3, -8.2);
  wall(-10.2, -8.2, -10.2, 8.2);
  wall(10.2, -8.2, 10.2, 8.2);
  wall(-10.3, 8.2, -1, 8.2, 0.6);
  wall(1, 8.2, 10.3, 8.2, 0.6);
  for (const [a, c] of [
    [-10, -7.45],
    [-6.05, -1.45],
    [-0.05, 5.3],
    [6.7, 10],
  ])
    wall(a, -1, c, -1);
  wall(-3.5, -8, -3.5, -1);
  wall(2, -8, 2, -1);
  wall(-2, -1, -2, 2);
  wall(-2, 4, -2, 8);
  f(2, 0.03, 1.2, 0x795548, 0, 7.4, 0, false, { shadow: false });
  /* ---- salon ---- */
  f(5, 0.02, 3.6, b.rug, 4, 3.4, 0, false, { shadow: false });
  b.tv = new THREE.MeshStandardMaterial({ color: 0x050505, roughness: 0.15, metalness: 0.3 });
  f(3, 0.6, 0.6, 0x3e2723, 4, -0.55);
  f(2.8, 1.6, 0.12, 0x111111, 4, -0.6, 0.6, false);
  {
    const sc = new THREE.Mesh(new THREE.PlaneGeometry(2.55, 1.38), b.tv);
    sc.position.set(ox + 4, 1.4, oz - 0.53);
    scene.add(sc);
  }
  if (V === 1) {
    f(4.2, 0.55, 1.2, T3.sofa, 4, 5.6);
    f(4.2, 0.9, 0.3, T3.sofa, 4, 6.3);
    f(1.2, 0.55, 2.2, T3.sofa, 1.4, 4.4);
    f(1.6, 0.4, 0.9, 0, 4, 3.6, 0, true, { mat: glassMat });
  } else {
    f(4, 0.55, 1.3, T3.sofa, 4, 5.4);
    f(4, 1, 0.35, T3.sofa, 4, 6.1);
    for (const x of [1.85, 6.15]) f(0.3, 0.8, 1.3, T3.sofa, x, 5.4);
    f(1.4, 0.45, 0.8, 0x6d4c41, 4, 3.6);
  }
  spot(4, 3.9, 'Regarder la télé', () => {
    setPose('sit', ox + 4, oz + 5.3, PI, 'tv', [ox + 4, oz + 3.6]);
    PV.tvOn = b;
  });
  if (V === 0 || V === 2) {
    f(0.8, 1.6, 2.2, 0x8a3b2b, 9.7, 3, 0, true, { mat: TM(T.brick(0x8a3b2b), 'bkc'), ts: 1.5 });
    f(0.1, 0.7, 0.9, 0x111111, 9.28, 3, 0.2, false);
    const fire = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.6, 8), new THREE.MeshBasicMaterial({ color: 0xff8a1a }));
    fire.position.set(ox + 9.15, 0.5, oz + 3);
    fire.rotation.y = PI / 2;
    scene.add(fire);
    fires.push(fire);
    spot(8, 3, 'Se réchauffer au foyer', () => {
      toast('Ça fait du bien, une bonne chaleur...');
      setFx(1.1, 15, 'Au chaud');
    });
  }
  if (V === 1) {
    f(0.4, 2.2, 2.4, 0x5d4037, 9.75, 2.5);
    for (let k = 0; k < 12; k++)
      f(
        0.25,
        0.4,
        0.15,
        [0xc0392b, 0x2980b9, 0xf1c40f, 0x27ae60][k % 4],
        9.5,
        1.6 + (k % 6) * 0.32,
        0.25 + Math.floor(k / 6) * 0.8,
        false,
        { shadow: false },
      );
    plant(9.4, 6.8, 1.3);
    plant(-1.4, 7, 1);
  }
  if (V === 2) {
    f(2.4, 1.3, 0.7, 0x222222, 7.5, 7.3);
    const aq = new THREE.Mesh(
      new THREE.BoxGeometry(2.2, 1, 0.6),
      new THREE.MeshStandardMaterial({
        color: 0x4fc3f7,
        transparent: true,
        opacity: 0.55,
        emissive: 0x0277bd,
        emissiveIntensity: 0.4,
      }),
    );
    aq.position.set(ox + 7.5, 1.8, oz + 7.3);
    scene.add(aq);
    for (let k = 0; k < 5; k++) {
      const fi = new THREE.Mesh(
        gc('fish', () => new THREE.ConeGeometry(0.06, 0.18, 6).rotateZ(PI / 2)),
        M([0xff7043, 0xffeb3b, 0xe91e63][k % 3], 0.4),
      );
      scene.add(fi);
      fishes.push({ m: fi, cx: ox + 7.5, cz: oz + 7.3, ph: k * 1.3, sp: 1 });
    }
    spot(7.5, 6.3, 'Nourrir les poissons', () => {
      fishes.forEach(o => (o.sp = 3));
      setTimeout(() => fishes.forEach(o => (o.sp = 1)), 4000);
      toast('Les poissons se régalent!');
    });
  }
  if (i === 0) f(2.3, 1.15, 0.7, 0x141414, 8.6, -0.4);
  if (i === 0) {
    spot(8.6, 1.4, 'Jouer du piano', () => {
      setPose('sit', ox + 8.6, oz + 0.7, PI, 'piano', [ox + 8.6, oz + 1.7]);
      PV.pose.inst = 'piano';
      songMenu('piano');
    });
    f(2.1, 0.06, 0.4, 0xf4f4f4, 8.6, 0, 0.78, false, { shadow: false });
    f(1.1, 0.45, 0.4, 0x141414, 8.6, 0.75, 0, false);
  }
  if (V !== 1) plant(-1.4, 7, 0.9);
  addCoin(ox + 2.2, oz + 7.2, i);
  /* ---- cuisine : frigo, four, comptoir, évier, table ---- */
  const cab = [0xf5f0e1, 0x263238, 0x6d4c41][V],
    top = [0x9e9e9e, 0xeceff1, 0x3e2723][V];
  f(0.7, 0.95, 4.4, cab, -9.55, 3.8);
  f(0.75, 0.06, 4.5, top, -9.55, 3.8, 0.95, false);
  f(0.45, 0.04, 0.6, 0xb0bec5, -9.5, 4.4, 0.97, false);
  {
    const tap = new THREE.Mesh(
      gc('tap', () => new THREE.CylinderGeometry(0.02, 0.02, 0.3, 6)),
      chrome,
    );
    tap.position.set(ox - 9.75, 1.15, oz + 4.4);
    scene.add(tap);
  }
  f(0.85, 0.95, 0.9, 0x2b2b2b, -9.5, 1.0);
  f(0.03, 0.45, 0.6, 0, -9.06, 1.0, 0.25, false, { mat: glassMat });
  f(0.04, 0.04, 0.5, 0xcfd8dc, -9.05, 1.0, 0.78, false);
  for (const [a, c] of [
    [-0.2, -0.2],
    [0.2, -0.2],
    [-0.2, 0.2],
    [0.2, 0.2],
  ]) {
    const bu = new THREE.Mesh(
      gc('burner', () => new THREE.CylinderGeometry(0.11, 0.11, 0.02, 14)),
      M(0x111111, 0.5),
    );
    bu.position.set(ox - 9.5 + a, 0.96, oz + 1 + c);
    scene.add(bu);
  }
  f(0.6, 0.5, 0.9, 0x3a3a3a, -9.7, 1.0, 1.75, false);
  const frC = [0xf2f2f2, 0xb0bec5, 0xe8dcc8][V];
  f(0.9, 2.1, 1, frC, -9.5, 7.0);
  f(0.03, 0.02, 0.95, 0x9e9e9e, -9.04, 7.0, 1.3, false);
  for (const y of [0.9, 1.7]) f(0.05, 0.35, 0.05, 0x9e9e9e, -9.02, 7.38, y, false);
  spot(-8.3, 7.0, 'Ouvrir le frigo', fridgeMenu, 1.2);
  spot(-8.3, 1.0, 'Cuisiner au four', ovenMenu, 1.2);
  if (V === 1) {
    f(2.8, 0.95, 1, 0x263238, -5.4, 3.8);
    f(2.9, 0.06, 1.1, 0xeceff1, -5.4, 3.8, 0.95, false);
    for (const x of [-6.3, -4.5]) {
      f(0.4, 0.75, 0.4, 0x111111, x, 4.8, 0, false);
      seat(x, 4.8, PI, 0.75, [x, 5.8]);
    }
  } else {
    const tx = -5.4,
      tz = 4.4;
    f(2.4, 0.8, 1.3, V === 0 ? 0xa0522d : 0x5d4037, tx, tz);
    if (V === 2) {
      f(2.4, 0.45, 0.4, 0x5d4037, tx, tz + 1.05);
      seat(tx, tz + 1.05, PI, 0.45, [tx, tz + 2.1]);
      f(2.4, 0.45, 0.4, 0x5d4037, tx, tz - 1.05);
      seat(tx, tz - 1.05, 0, 0.45, [tx, tz - 2.1]);
    } else
      for (const [x, z, r] of [
        [tx - 0.6, tz + 1.05, PI],
        [tx + 0.6, tz + 1.05, PI],
        [tx - 0.6, tz - 1.05, 0],
        [tx + 0.6, tz - 1.05, 0],
      ]) {
        f(0.5, 0.48, 0.5, 0x6d4c41, x, z);
        seat(x, z, r, 0.48, [x, z + (r ? 1 : -1)]);
      }
  }
  /* ---- chambre 1 (lit double, armoire) ---- */
  const bed = (dx, dz, w, l, frame, sheet, canopy) => {
    f(w, 0.5, l, frame, dx, dz);
    f(w + 0.02, 0.14, l * 0.62, sheet, dx, dz + l * 0.19, 0.5, false);
    for (const s of w > 1.3 ? [-1, 1] : [0])
      f(w > 1.3 ? w * 0.4 : w * 0.7, 0.18, 0.45, 0xfafafa, dx + s * w * 0.24, dz - l / 2 + 0.4, 0.5, false);
    f(w, 1.1, 0.12, frame, dx, dz - l / 2 - 0.06);
    if (canopy) {
      for (const [a, c] of [
        [-1, -1],
        [1, -1],
        [-1, 1],
        [1, 1],
      ])
        f(0.08, 2.2, 0.08, frame, dx + (a * w) / 2, dz + (c * l) / 2, 0, false);
      f(w + 0.1, 0.05, l + 0.1, 0xf8f1e5, dx, dz, 2.2, false);
    }
  };
  bed(
    -6.8,
    -6.6,
    2,
    2.6,
    V === 1 ? 0xeceff1 : V === 2 ? 0x4e342e : 0x8d6e63,
    [0x5c6bc0, 0xeeeeee, 0xa1887f][V],
    V === 2,
  );
  for (const x of [-8.3, -5.3]) {
    f(0.5, 0.55, 0.5, 0x6d4c41, x, -7.6);
    const lp = new THREE.Mesh(
      gc('lampb', () => new THREE.SphereGeometry(0.12, 8, 6)),
      emit(0xfff1c4),
    );
    lp.position.set(ox + x, 0.75, oz - 7.6);
    scene.add(lp);
  }
  spot(
    -6.8,
    -4.4,
    'Dormir',
    () =>
      fade(() => {
        setPose('lie', ox - 6.8, oz - 5.6, 0, 'sleep', [ox - 6.8, oz - 4.2]);
        toast('Zzz...');
      }),
    1.2,
  );
  f(0.7, 2.2, 1.6, 0x7a5236, -9.6, -2.6);
  spot(-8.6, -2.6, 'Changer de vêtements', () => fade(outfit), 1.1);
  if (V !== 1) {
    f(1.2, 0.75, 0.6, 0x8d6e63, -4.3, -7.4);
  }
  /* ---- salle de bain ---- */
  if (V === 1) {
    const sh = new THREE.Mesh(
      new THREE.BoxGeometry(1.6, 2.2, 1.6),
      new THREE.MeshStandardMaterial({ color: 0xcfefff, transparent: true, opacity: 0.25, roughness: 0.05 }),
    );
    sh.position.set(ox + 0.9, 1.1, oz - 7);
    scene.add(sh);
    f(1.6, 0.08, 1.6, 0xffffff, 0.9, -7, 0, false);
    colliders.push({ x0: ox + 0.1, x1: ox + 1.7, z0: oz - 7.8, z1: oz - 6.2 });
    spot(0.9, -5.6, 'Prendre une douche', () => wash2('douche', ox + 0.9, oz - 7), 1.1);
  } else {
    f(1.1, 0.6, 2.2, 0xffffff, -2.85, -6.7);
    f(0.85, 0.03, 1.9, V === 2 ? 0xb3e5fc : 0x81d4fa, -2.85, -6.7, 0.58, false);
    if (V === 2)
      for (const [a, c] of [
        [-0.45, -0.9],
        [0.45, -0.9],
        [-0.45, 0.9],
        [0.45, 0.9],
      ])
        f(0.1, 0.12, 0.1, 0xd4af37, -2.85 + a, -6.7 + c, 0, false);
    spot(-1.8, -6.5, 'Prendre un bain', () => wash2('bain', ox - 2.85, oz - 6.7), 1.1);
  }
  f(0.5, 0.45, 0.65, 0xffffff, 1.4, -3.2);
  f(0.5, 0.6, 0.22, 0xffffff, 1.6, -3.2, 0.45, false);
  f(1.2, 0.85, 0.55, V === 2 ? 0x5d4037 : 0xffffff, -0.6, -7.6);
  f(0.9, 0.9, 0.03, 0, -0.6, -7.88, 1.2, false, { mat: glassMat });
  spot(
    -0.6,
    -6.6,
    'Se laver les mains',
    () => {
      noise(1, 3000, 0.12);
      toast('Mains propres!');
    },
    1,
  );
  /* ---- chambre 2 (différente selon la maison) ---- */
  if (V === 0) {
    for (const y of [0, 1.3]) {
      f(1.1, 0.35, 2.2, 0x1976d2, 8.9, -5.5, y + 0.2, y === 0);
      f(1.12, 0.12, 1.4, [0xffca28, 0x66bb6a][y ? 1 : 0], 8.9, -5.2, y + 0.55, false);
    }
    for (const [a, c] of [
      [-0.55, -1.1],
      [0.55, -1.1],
      [-0.55, 1.1],
      [0.55, 1.1],
    ])
      f(0.08, 2.3, 0.08, 0x0d47a1, 8.9 + a, -5.5 + c, 0, false);
    f(3, 0.02, 2, 0xf48fb1, 4.6, -5, 0, false, { shadow: false });
    for (let k = 0; k < 4; k++)
      f(0.35, 0.35, 0.35, [0xe53935, 0xfdd835, 0x43a047, 0x1e88e5][k], 2.8 + k * 0.7, -7.5, 0, false);
    spot(
      8.9,
      -3.6,
      'Faire une sieste (lits superposés)',
      () =>
        fade(() => {
          setPose('lie', ox + 8.9, oz - 4.5, 0, 'sleep', [ox + 8.9, oz - 3.2], 0.72);
          toast('Zzz...');
        }),
      1.1,
    );
  } else if (V === 1) {
    bed(8.9, -5.4, 1.2, 2.2, 0xeceff1, 0x90a4ae);
    f(2.2, 0.75, 0.8, 0xfafafa, 4.6, -7.4);
    const scr = new THREE.MeshStandardMaterial({ color: 0x050505, emissive: 0x000000 });
    f(0.9, 0.55, 0.05, 0x111111, 4.6, -7.6, 0.95, false);
    {
      const s2 = new THREE.Mesh(new THREE.PlaneGeometry(0.82, 0.48), scr);
      s2.position.set(ox + 4.6, 1.22, oz - 7.57);
      scene.add(s2);
    }
    f(0.55, 0.5, 0.55, 0x212121, 4.6, -6.6, 0, false);
    spot(
      4.6,
      -5.6,
      "Jouer à l'ordinateur",
      () => {
        setPose('sit', ox + 4.6, oz - 6.6, PI, 'pc', [ox + 4.6, oz - 5.4], 0.5);
        PV.pose.scr = scr;
        toast('Partie en ligne...');
      },
      1.1,
    );
  } else {
    bed(8.9, -5.4, 1.3, 2.2, 0x263238, 0xd32f2f);
    for (const [x, c] of [
      [3.2, 0xe53935],
      [4.6, 0xfdd835],
      [6, 0x29b6f6],
    ]) {
      const pz = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 1.2), M(c, 0.7));
      pz.position.set(ox + x, 1.6, oz - 7.88);
      scene.add(pz);
    }
    const scr = new THREE.MeshStandardMaterial({ color: 0x050505, emissive: 0x000000 });
    f(2, 0.5, 0.5, 0x111111, 4.6, -7.5);
    f(1.8, 1, 0.08, 0x111111, 4.6, -7.6, 0.5, false);
    {
      const s2 = new THREE.Mesh(new THREE.PlaneGeometry(1.65, 0.88), scr);
      s2.position.set(ox + 4.6, 1, oz - 7.55);
      scene.add(s2);
    }
    f(0.7, 0.5, 0.7, 0xd32f2f, 4.6, -5.6, 0, false);
    f(0.7, 0.9, 0.15, 0x111111, 4.6, -5.25, 0.5, false);
    0;
    spot(
      4.6,
      -4.6,
      'Jouer aux jeux vidéo',
      () => {
        setPose('sit', ox + 4.6, oz - 5.6, PI, 'game', [ox + 4.6, oz - 4.4], 0.5);
        PV.pose.scr = scr;
        toast('Manette en main!');
      },
      1.1,
    );
  }
  housePeople(i, b, ox, oz);
}
export function wash2(k, x, z) {
  fade(() => {
    noise(2.2, 3500, 0.18);
    for (let i = 0; i < 18; i++) {
      const m = new THREE.Mesh(
        gc('steam', () => new THREE.SphereGeometry(0.12, 6, 4)),
        M(0xf5f5f5, 1),
      );
      m.position.set(x + (Math.random() - 0.5), 1 + Math.random(), z + (Math.random() - 0.5));
      scene.add(m);
      crumbs.push({ m, v: new THREE.Vector3(0, 0.6, 0), life: 1.6, bubble: true, grow: true });
    }
    setFx(1.15, 20, 'Tout propre');
    toast(k === 'bain' ? 'Un bon bain chaud!' : 'Une douche rafraîchissante!');
  });
}
/* ---------- plus de monde dans les maisons ---------- */
export function housePeople(i, b, ox, oz) {
  const V = i === 0 ? 0 : i === 1 ? 1 : b.k === 'ferme' ? 0 : 2;
  insideAnims[i] = insideAnims[i] || [];
  const pp = (x, z, rot, sh, pa, fem, o = {}) => {
    const p = person(
      sh,
      pa,
      SKINS[((i * 2 + Math.round(x)) % 5) & 4 ? 1 : (i + Math.abs(Math.round(z))) % 5],
      [0x3b2a1a, 0x111111, 0x8a5a2b, 0xc9a55a][(i + Math.abs(Math.round(x))) % 4],
      fem,
      o,
    );
    p.position.set(ox + x, 0, oz + z);
    p.rotation.y = rot;
    return p;
  };
  const cook = pp(-8.55, 1.0, -PI / 2, [0xffffff, 0xef6c00, 0x5e35b1][V], 0x37474f, V !== 1, { top: 't' });
  insideAnims[i].push(() => {
    cook.userData.arms[1].rotation.x = -1.1 + Math.sin(PV.t * 5) * 0.25;
    cook.userData.arms[0].rotation.x = -0.9;
  });
  const st = pp(7.6, 1.9, -PI * 0.75, [0x2e7d32, 0xc62828, 0x1565c0][V], 0x2c3e50, V === 1, {
    top: V === 2 ? 'hoodie' : 'long',
  });
  insideAnims[i].push(() => {
    st.userData.arms[0].rotation.x = -0.3 + Math.sin(PV.t * 1.7) * 0.3;
  });
  if (V === 1) {
    const s = pp(-6.3, 4.8, PI, 0x8e24aa, 0x263238, true);
    s.position.y = 0.75 - 0.8 * s.userData.hs;
    s.userData.legs.forEach(l => (l.rotation.x = -PI / 2));
  } else {
    const s = pp(-5.4 - 0.6, 4.4 - 1.05, 0, 0xf9a825, 0x3e2723, V === 0);
    s.position.y = 0.48 - 0.8 * s.userData.hs;
    s.userData.legs.forEach(l => (l.rotation.x = -PI / 2));
    s.userData.arms.forEach(a => (a.rotation.x = -0.7));
  }
  const kid = pp(
    V === 0 ? 4.6 : 3,
    V === 0 ? -5 : -3.2,
    V === 0 ? 0.4 : PI * 0.3,
    [0xff7043, 0x26c6da, 0xfdd835][V],
    0x1565c0,
    V === 2,
    { top: 't', h: 0.98 },
  );
  insideAnims[i].push(() => {
    const q = Math.sin(PV.t * 2.2 + i);
    kid.userData.arms[0].rotation.x = -0.4 * q;
    kid.userData.arms[1].rotation.x = 0.4 * q;
  });
}
