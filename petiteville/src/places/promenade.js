/* Promenade de la plage : derrière les Galeries de la Plage (côté mer, z 43..50, x 89..161).
   Trottoir de bois continu, garde-fou avec 3 ouvertures (escaliers vers le sable et quai), lampadaires,
   bancs face à la mer, bar laitier et casse-croûte (kiosques de parkFood.js) avec terrasses, musicien de rue
   (pourboire = chanson), passants. Quai de pêche au centre (x 123.6..126.4 jusqu'à z 86, plateforme x 120..130,
   z 86..94, planches à y 0.6) : pêche (ferrer quand ça mord), longue-vue (zoom PV.fov), plongeon, échelle. */
import * as THREE from 'three';
import { PV } from '../core/state.js';
import { kaching, tone } from '../audio.js';
import { SKINS, person } from '../characters.js';
import { PI, scene } from '../core/engine.js';
import { M, TM, blob, box, colliders, emit, tex } from '../core/textures.js';
import { propPole } from '../world/props.js';
import { npcs, spots } from './city.js';
import { mapLabels } from './zoo.js';
import { patio, stand, topHotdog } from './parkFood.js';
import { crLookCam } from './cruise.js';
import { seaBlocks } from '../vehicles/boats.js';
import { docks, ripple, startDive, waveY } from '../player/swim.js';
import { setPose, standUp } from '../player/player.js';
import { hud, toast } from '../ui/hud.js';

const PROM = { rod: null, line: null, bob: null, fish: null, busker: null, F: null, songT: -9, near: false, tmp: null };
const PIER_Y = 0.6;
const FISH = [
  /* nom, kg min, kg max, $ par kg, couleur, longueur, chance */
  ['un maquereau', 0.3, 1.1, 4, 0x4f7f9c, 0.4, 5],
  ['un bar rayé', 1, 6, 2, 0x9aa7ad, 0.7, 3],
  ['une plie', 0.4, 1.6, 3, 0x8d7a5c, 0.45, 3],
  ['une morue', 1, 5, 2, 0x8b8a63, 0.65, 2],
  ['un hareng', 0.1, 0.4, 6, 0xb7c9d6, 0.3, 4],
  ['un crabe', 0.2, 0.7, 6, 0xc0502b, 0.25, 2],
  ['un homard', 0.5, 2, 10, 0x8b2318, 0.4, 1],
  ['une vieille botte', 0, 0, 0, 0x4e342e, 0.35, 1],
];

/* planches (lignes perpendiculaires à l'axe u de la face du dessus) */
function plankTex() {
  return tex((g, S) => {
    const n = 8,
      w = S / n;
    for (let k = 0; k < n; k++) {
      const v = 150 + ((k * 37) % 5) * 9;
      g.fillStyle = `rgb(${v},${Math.round(v * 0.72)},${Math.round(v * 0.48)})`;
      g.fillRect(k * w, 0, w, S);
      g.fillStyle = 'rgba(60,35,20,.18)';
      for (let j = 0; j < 6; j++) g.fillRect(k * w + 3 + ((j * 13 + k * 7) % (w - 6)), 0, 1, S);
      g.fillStyle = '#4a3222';
      g.fillRect(k * w, 0, 2, S);
      g.fillRect(k * w, ((k * 53) % S) | 0, w, 2);
      g.fillStyle = '#2b2b2b';
      g.fillRect(k * w + w / 2 - 1, 30 + ((k * 41) % 60), 2, 2);
      g.fillRect(k * w + w / 2 - 1, 160 + ((k * 23) % 60), 2, 2);
    }
  });
}

/* garde-fou blanc : poteaux tous les ~2 m, main courante et lisse ; solide (h 1.5, saut max ≈ 1.24 m) */
function railX(x0, x1, z, y = 0) {
  const L = x1 - x0,
    n = Math.max(1, Math.round(L / 2));
  for (let k = 0; k <= n; k++) box(0.12, 1.05, 0.12, 0xf5f5f5, x0 + (k * L) / n, y, z, { shadow: false });
  box(L + 0.12, 0.08, 0.16, 0xffffff, (x0 + x1) / 2, y + 1.02, z, { shadow: false });
  box(L, 0.06, 0.06, 0xf5f5f5, (x0 + x1) / 2, y + 0.5, z, { shadow: false });
  colliders.push({ x0, x1, z0: z - 0.16, z1: z + 0.16, h: 1.5 });
}
function railZ(z0, z1, x, y = 0) {
  const L = z1 - z0,
    n = Math.max(1, Math.round(L / 2));
  for (let k = 0; k <= n; k++) box(0.12, 1.05, 0.12, 0xf5f5f5, x, y, z0 + (k * L) / n, { shadow: false });
  box(0.16, 0.08, L + 0.12, 0xffffff, x, y + 1.02, (z0 + z1) / 2, { shadow: false });
  box(0.06, 0.06, L, 0xf5f5f5, x, y + 0.5, (z0 + z1) / 2, { shadow: false });
  colliders.push({ x0: x - 0.16, x1: x + 0.16, z0, z1, h: 1.5 });
}
function promLamp(x, z, y = 0) {
  const head = new THREE.Group();
  const arm = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 0.7), M(0x263238, 0.5, 0.6));
  arm.position.set(0, y + 4.05, 0);
  head.add(arm);
  for (const s of [-1, 1]) {
    const gl = new THREE.Mesh(new THREE.SphereGeometry(0.2, 10, 8), emit(0xfff3c4));
    gl.position.set(0, y + 3.85, s * 0.35);
    head.add(gl);
  }
  propPole(x, z, y + 4.1, 0x263238, head, 0.07);
}
/* banc de promenade assoyable ; `back` : on s'assoit par l'arrière (banc collé au garde-fou) */
function bench(x, z, rot, y = 0, back = false) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.y = rot;
  scene.add(g);
  const wd = M(0x8d6e4a, 0.8),
    fe = M(0x263238, 0.5, 0.6);
  for (let k = 0; k < 3; k++) {
    const sl = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.05, 0.15), wd);
    sl.position.set(0, 0.45, -0.17 + k * 0.17);
    g.add(sl);
  }
  for (let k = 0; k < 2; k++) {
    const bk = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.12, 0.04), wd);
    bk.position.set(0, 0.66 + k * 0.18, -0.27);
    bk.rotation.x = -0.12;
    g.add(bk);
  }
  for (const s of [-0.85, 0.85]) {
    const lg = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.45, 0.5), fe);
    lg.position.set(s, 0.22, 0);
    g.add(lg);
    const ar = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.05, 0.45), fe);
    ar.position.set(s, 0.68, 0);
    g.add(ar);
  }
  const c = Math.abs(Math.cos(rot)),
    s = Math.abs(Math.sin(rot));
  colliders.push({
    x0: x - c * 0.95 - s * 0.3,
    x1: x + c * 0.95 + s * 0.3,
    z0: z - s * 0.95 - c * 0.3,
    z1: z + s * 0.95 + c * 0.3,
    h: 0.75,
  });
  const fx = Math.sin(rot),
    fz = Math.cos(rot),
    d = back ? -0.75 : 0.65;
  for (const o of [-0.45, 0.45]) {
    const sx = x + Math.cos(rot) * o,
      sz = z - Math.sin(rot) * o,
      ex = sx + fx * (back ? -0.85 : 0.9),
      ez = sz + fz * (back ? -0.85 : 0.9);
    spots.push({
      x: sx + fx * d,
      z: sz + fz * d,
      r: 0.8,
      where: -1,
      label: "S'asseoir sur le banc",
      act: () => setPose('sit', sx, sz, rot, 'chair', [ex, ez], y + 0.49),
    });
  }
}
/* bac à fleurs en bois (solide) */
function planter(x, z, w = 1.2) {
  box(w, 0.6, 0.8, 0x6d4c41, x, 0, z, { col: true });
  box(w - 0.1, 0.05, 0.7, 0x3e2723, x, 0.6, z, { shadow: false });
  const cs = [0xe91e63, 0xffeb3b, 0xff7043, 0xab47bc, 0xffffff];
  for (let k = 0; k < 2; k++) {
    const b = new THREE.Mesh(blob(0.32, 1), M(0x388e3c, 0.9));
    b.position.set(x - w / 4 + k * (w / 2), 0.78, z);
    scene.add(b);
    for (let j = 0; j < 4; j++) {
      const f = new THREE.Mesh(new THREE.SphereGeometry(0.07, 6, 4), M(cs[(k * 4 + j) % 5], 0.7));
      f.position.set(x - w / 4 + k * (w / 2) + Math.cos(j * 1.7) * 0.22, 0.98, z + Math.sin(j * 1.7) * 0.2);
      scene.add(f);
    }
  }
}
/* enseigne géante du bar laitier : cornet à 3 boules */
function topCone(x, y, z) {
  const cone = new THREE.Mesh(new THREE.ConeGeometry(0.45, 1.3, 14), M(0xd9a35b, 0.8));
  cone.rotation.x = PI;
  cone.position.set(x, y + 0.7, z);
  cone.castShadow = true;
  scene.add(cone);
  [0xfff3e0, 0xf48fb1, 0x6d4c41].forEach((c, k) => {
    const b = new THREE.Mesh(new THREE.SphereGeometry(0.48 - k * 0.06, 14, 10), M(c, 0.7));
    b.position.set(x + (k === 1 ? 0.12 : 0), y + 1.45 + k * 0.5, z);
    b.castShadow = true;
    scene.add(b);
  });
  const ch = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 6), M(0xd50000, 0.4));
  ch.position.set(x, y + 2.75, z);
  scene.add(ch);
}

/* ---------- musicien de rue ---------- */
const TUNE = [
  [62, 0.25],
  [66, 0.25],
  [69, 0.5],
  [69, 0.25],
  [71, 0.25],
  [69, 0.25],
  [66, 0.25],
  [64, 0.5],
  [62, 0.25],
  [64, 0.25],
  [66, 0.5],
  [64, 0.25],
  [62, 0.25],
  [57, 0.5],
  [62, 0.25],
  [66, 0.25],
  [69, 0.5],
  [71, 0.25],
  [74, 0.25],
  [71, 0.25],
  [69, 0.25],
  [66, 0.5],
  [64, 0.25],
  [66, 0.25],
  [64, 0.25],
  [61, 0.25],
  [62, 1],
];
function playTune() {
  const f = m => 440 * 2 ** ((m - 69) / 12);
  let t = 0;
  for (const [m, d] of TUNE) {
    const dd = d * 0.55;
    tone(f(m), dd * 0.9, t, 'triangle', 0.09);
    tone(f(m - 12), dd * 0.6, t, 'sine', 0.05);
    t += dd;
  }
  return t;
}
function buildBusker(x, z) {
  const g = person(0x6d8b3a, 0x3e3e3e, SKINS[1], 0x5d4037, false, { beard: 1 });
  g.position.set(x, 0.04, z);
  g.rotation.y = 0;
  /* guitare tenue en travers du ventre */
  const gt = new THREE.Group();
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.09, 16), M(0xa0522d, 0.5));
  body.rotation.x = PI / 2;
  gt.add(body);
  const body2 = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.09, 14), M(0xa0522d, 0.5));
  body2.rotation.x = PI / 2;
  body2.position.x = 0.2;
  gt.add(body2);
  const hole = new THREE.Mesh(new THREE.CircleGeometry(0.06, 12), M(0x1b1b1b, 0.8));
  hole.position.set(0.08, 0, 0.047);
  gt.add(hole);
  const neck = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.05, 0.03), M(0x3e2723, 0.6));
  neck.position.set(0.55, 0, 0.03);
  gt.add(neck);
  gt.position.set(-0.05, 1.0 * g.userData.hs, 0.2);
  gt.rotation.z = 0.35;
  g.add(gt);
  colliders.push({ x0: x - 0.35, x1: x + 0.35, z0: z - 0.3, z1: z + 0.4, h: 1.8 });
  /* étui ouvert avec quelques pièces */
  box(0.9, 0.08, 0.35, 0x212121, x + 0.2, 0.04, z + 1.0, { col: true, shadow: false });
  box(0.8, 0.02, 0.28, 0x7b1fa2, x + 0.2, 0.12, z + 1.0, { shadow: false });
  for (let k = 0; k < 5; k++)
    box(0.05, 0.01, 0.05, 0xffd54f, x + k * 0.12, 0.14, z + 0.95 + (k % 2) * 0.08, { shadow: false });
  PROM.busker = g;
  spots.push({
    x,
    z: z + 1.8,
    r: 1.3,
    where: -1,
    label: 'Musicien : donner 2 $',
    act: () => {
      if (PV.money < 2) return toast('Il te faut 2 $.');
      if (PV.t < PROM.songT) return toast('Il joue déjà ta chanson!');
      PV.money -= 2;
      hud();
      PROM.songT = PV.t + playTune();
      toast('Merci! Une chanson pour toi.');
    },
  });
}

/* ---------- quai de pêche ---------- */
function buildPier(plank) {
  const X0 = 123.6,
    X1 = 126.4,
    Z0 = 51.8,
    ZP = 86,
    ZE = 94,
    PX0 = 120,
    PX1 = 130,
    y = PIER_Y;
  /* marches depuis la promenade */
  box(X1 - X0, 0.2, 0.8, 0, 125, 0, 50.6, { mat: plank, ts: 1.2, step: true });
  box(X1 - X0, 0.4, 0.8, 0, 125, 0, 51.4, { mat: plank, ts: 1.2, step: true });
  /* tablier : planches dans le sens de la largeur (texture tournée) */
  const dk = box(ZP - Z0, 0.22, X1 - X0, 0, 125, y - 0.22, (Z0 + ZP) / 2, { mat: plank, ts: 1.2 });
  dk.rotation.y = PI / 2;
  box(PX1 - PX0, 0.22, ZE - ZP, 0, 125, y - 0.22, (ZP + ZE) / 2, { mat: plank, ts: 1.2 });
  docks.push({ x0: X0, x1: X1, z0: Z0, z1: ZP + 0.1, top: y });
  docks.push({ x0: PX0, x1: PX1, z0: ZP, z1: ZE, top: y });
  seaBlocks.push({ x0: PX0 - 0.6, x1: PX1 + 0.6, z0: 0, z1: ZE + 0.8 });
  /* pilotis */
  for (let z = Z0 + 1.5; z < ZP; z += 4)
    for (const x of [X0 + 0.15, X1 - 0.15]) {
      const p = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.15, 3, 8), M(0x5d4037, 0.9));
      p.position.set(x, y - 1.7, z);
      scene.add(p);
    }
  for (const x of [PX0 + 0.2, 125, PX1 - 0.2])
    for (const z of [ZP + 0.3, (ZP + ZE) / 2, ZE - 0.2]) {
      const p = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 3, 8), M(0x5d4037, 0.9));
      p.position.set(x, y - 1.7, z);
      scene.add(p);
    }
  /* garde-fous */
  railZ(Z0, ZP, X0 + 0.06, y);
  railZ(Z0, ZP, X1 - 0.06, y);
  railZ(ZP, ZE, PX0 + 0.06, y);
  railZ(ZP, ZE, PX1 - 0.06, y);
  railX(PX0, X0, ZP + 0.06, y);
  railX(X1, PX1, ZP + 0.06, y);
  railX(PX0, 124.4, ZE - 0.06, y);
  railX(125.6, PX1, ZE - 0.06, y);
  /* échelle vers l'eau (ouverture du garde-fou) : on remonte sur le quai en nageant jusqu'ici */
  for (const x of [124.5, 125.5]) box(0.06, 2.4, 0.06, 0xb0bec5, x, y - 2.2, ZE + 0.05, { shadow: false });
  for (let k = 0; k < 5; k++) box(1.0, 0.04, 0.04, 0xb0bec5, 125, y - 1.9 + k * 0.4, ZE + 0.05, { shadow: false });
  /* bouées de sauvetage */
  for (const [x, z, r] of [
    [X0 + 0.12, 70, PI / 2],
    [PX1 - 0.12, 90, PI / 2],
  ]) {
    const b = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.08, 8, 16), M(0xff5722, 0.6));
    b.position.set(x, y + 0.75, z);
    b.rotation.y = r;
    scene.add(b);
  }
  /* lampadaires, bancs */
  promLamp(X0 + 0.25, 62, y);
  promLamp(X1 - 0.25, 74, y);
  promLamp(PX0 + 0.3, ZP + 0.3, y);
  promLamp(PX1 - 0.3, ZE - 0.3, y);
  bench(122, ZP + 0.95, 0, y);
  bench(128.2, ZP + 0.95, 0, y);
  /* plongeon par l'ouverture */
  spots.push({ x: 125, z: ZE - 0.6, r: 0.9, where: -1, label: 'Plonger du quai', act: startDive });
  /* pêche */
  for (const x of [122.6, 127.4])
    spots.push({ x, z: ZE - 0.7, r: 0.9, where: -1, label: 'Pêcher', act: () => startFishing(x, ZE - 0.55) });
  /* longue-vue */
  {
    const tx = PX0 + 0.8,
      tz = ZE - 0.6;
    box(0.12, 1.15, 0.12, 0x455a64, tx, y, tz);
    const tb = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.13, 0.6, 12), M(0x37474f, 0.3, 0.7));
    tb.rotation.x = PI / 2 - 0.12;
    tb.position.set(tx, y + 1.3, tz + 0.05);
    scene.add(tb);
    colliders.push({ x0: tx - 0.15, x1: tx + 0.15, z0: tz - 0.15, z1: tz + 0.15, h: 1.5 });
    spots.push({
      x: tx + 0.2,
      z: tz - 0.8,
      r: 0.9,
      where: -1,
      label: 'Longue-vue (1 $)',
      act: () => {
        if (PV.money < 1) return toast('Il te faut 1 $.');
        PV.money -= 1;
        hud();
        setPose('stand', tx, tz - 0.65, 0, 'scope', [tx + 0.3, tz - 1.2], y);
        crLookCam(new THREE.Vector3(tx, y + 1.38, tz + 0.3), new THREE.Vector3(tx, y + 1.2, tz + 60));
        PV.fov = 20;
        PV.pose.onEnd = () => (PV.fov = 0);
        toast('Glisse le doigt pour regarder autour.');
      },
    });
  }
  /* pêcheur assis sur le bord */
  {
    const g = person(0x1565c0, 0x5d4037, SKINS[3], 0x9e9e9e, false, { hat: 1 });
    const x = PX1 - 0.7,
      z = 89.5;
    g.position.set(x, y - 0.78 * g.userData.hs + 0.42, z);
    g.rotation.y = PI / 2;
    g.userData.legs.forEach(l => (l.rotation.x = -PI / 2));
    g.userData.arms.forEach(a => (a.rotation.x = -0.9));
    box(0.5, 0.42, 0.4, 0x1e88e5, x, y, z, { shadow: false }); /* glacière = siège */
    colliders.push({ x0: x - 0.35, x1: x + 0.35, z0: z - 0.35, z1: z + 0.35, h: 1.5 });
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.025, 2.4, 5), M(0x212121, 0.4));
    rod.position.set(x + 1.1, y + 1.6, z);
    rod.rotation.z = -1.0;
    scene.add(rod);
  }
}

/* ---------- pêche du joueur ---------- */
function startFishing(x, z) {
  if (PV.driving) return;
  setPose('stand', x, z, 0, 'fish', [x, z - 0.8], PIER_Y);
  const F = (PROM.F = { x, z, st: 'wait', t: 0, next: 3 + Math.random() * 6, n: 0 });
  PV.pose.btn = () =>
    F.st === 'bite'
      ? { label: 'FERRER!', act: hook }
      : F.st === 'show'
        ? { label: '…', act: () => {} }
        : { label: 'Ramener la ligne', act: standUp };
  PV.pose.onEnd = () => {
    PROM.F = null;
    PROM.rod.visible = PROM.line.visible = PROM.bob.visible = PROM.fish.visible = false;
  };
  PROM.rod.visible = PROM.line.visible = PROM.bob.visible = true;
  toast('Attends que ça morde…');
}
function hook() {
  const F = PROM.F;
  if (!F || F.st !== 'bite') return;
  let tot = 0;
  for (const f of FISH) tot += f[6];
  let r = Math.random() * tot,
    f = FISH[0];
  for (const q of FISH)
    if ((r -= q[6]) < 0) {
      f = q;
      break;
    }
  const kg = Math.round((f[1] + Math.random() * (f[2] - f[1])) * 10) / 10,
    gain = Math.max(f[3] ? 1 : 0, Math.round(kg * f[3]));
  F.st = 'show';
  F.t = 0;
  F.f = f;
  PROM.fish.material.color.setHex(f[4]);
  PROM.fish.scale.set(f[5], f[5] * 0.45, f[5] * 0.3);
  PROM.fish.visible = true;
  if (gain) {
    PV.money += gain;
    hud();
    kaching();
    toast(`Tu as pêché ${f[0]} de ${String(kg).replace('.', ',')} kg! +${gain} $`);
  } else toast(`Oups… ${f[0]}!`);
}
function updateFishing(dt) {
  const F = PROM.F;
  if (!F || !PV.pose || PV.pose.extra !== 'fish') return;
  const { arms } = PV.player.userData,
    { v: _v, d: _d, up: _up } = PROM.tmp;
  arms[1].rotation.x = -0.75;
  arms[0].rotation.x = -0.55;
  F.t += dt;
  /* canne : de la main vers l'avant et le haut */
  arms[1].userData.fore.getWorldPosition(_v);
  _v.y -= 0.3;
  _d.set(0, 0.62, 0.78).normalize();
  if (F.st === 'show') _d.set(0, 0.9, 0.43).normalize();
  PROM.rod.position.copy(_v);
  PROM.rod.quaternion.setFromUnitVectors(_up, _d);
  const tip = _v.addScaledVector(_d, 2.1);
  /* flotteur */
  const bx = F.x,
    bz = F.z + 5.5,
    wy = waveY(bx, bz);
  let by = wy + 0.02;
  if (F.st === 'wait' && F.t > F.next) {
    F.st = 'bite';
    F.t = 0;
    tone(880, 0.08, 0, 'square', 0.06);
    tone(1100, 0.08, 0.1, 'square', 0.06);
    ripple(bx, bz, 0.8);
    toast('Ça mord! Ferre!');
  }
  if (F.st === 'bite') {
    by -= 0.12 + Math.abs(Math.sin(F.t * 14)) * 0.08;
    if (F.t > 1.6) {
      F.st = 'wait';
      F.t = 0;
      F.next = 3 + Math.random() * 6;
      toast('Il s’est sauvé…');
    }
  }
  PROM.bob.position.set(bx, by, bz);
  PROM.bob.visible = F.st !== 'show';
  /* ligne : du bout de la canne au flotteur, ou au poisson pendu */
  let ex = bx,
    ey = by + 0.05,
    ez = bz;
  if (F.st === 'show') {
    ex = tip.x;
    ey = tip.y - 0.7;
    ez = tip.z;
    PROM.fish.position.set(ex, ey - 0.1, ez);
    PROM.fish.rotation.set(0, 0, PI / 2 + Math.sin(PV.t * 9) * 0.4);
    if (F.t > 2.2) {
      F.st = 'wait';
      F.t = 0;
      F.next = 3 + Math.random() * 6;
      PROM.fish.visible = false;
    }
  }
  PROM.line.position.set(ex, ey, ez);
  const a = PROM.line.geometry.attributes.position;
  a.setXYZ(0, 0, 0, 0);
  a.setXYZ(1, tip.x - ex, tip.y - ey, tip.z - ez);
  a.needsUpdate = true;
  PROM.line.geometry.computeBoundingSphere();
}

export function buildPromenade() {
  const cw = PV.curWhere;
  PV.curWhere = -1;
  PROM.tmp = { v: new THREE.Vector3(), d: new THREE.Vector3(), up: new THREE.Vector3(0, 1, 0) };
  const plank = TM(plankTex(), 'prPlank', { roughness: 0.85 });
  /* trottoir de bois continu le long de la façade côté mer (dessus à 0,04 ; sable à 0,015) */
  box(72, 0.04, 7.15, 0, 125, 0, 46.63, { mat: plank, ts: 1.2, step: true, shadow: false });
  /* bordure côté sable */
  box(72, 0.12, 0.2, 0x6d4c41, 125, 0, 50.3, { shadow: false });
  /* garde-fou : ouvertures à x 99..101 et 149..151 (escaliers vers le sable) et au quai */
  railX(89, 99, 50.2);
  railX(101, 123.6, 50.2);
  railX(126.4, 149, 50.2);
  railX(151, 161, 50.2);
  for (const x of [100, 150]) {
    box(2, 0.02, 0.8, 0x8d6e4a, x, 0, 50.7, { shadow: false });
  }
  for (const x of [92, 104, 118, 132, 146, 158]) promLamp(x, 49.85);
  /* bancs face à la mer, collés au garde-fou (on s'assoit par l'arrière) */
  for (const x of [95, 107.5, 112.5, 137.5, 142.5, 155]) bench(x, 49.5, 0, 0, true);
  for (const x of [90.5, 118.8, 121.4, 128.6, 131.2, 159.5]) planter(x, 43.5);
  /* kiosques et terrasses */
  stand({
    x: 108,
    z: 45,
    name: 'BAR LAITIER LA VAGUE',
    col: '#ec407a',
    c2: '#ffffff',
    menu: [
      ['icecream', 'Cornet', 3],
      ['popsicle', 'Popsicle', 2],
      ['slush', 'Slush', 2],
    ],
    top: topCone,
    machines: ['slush', 'cotton'],
    skin: SKINS[0],
    fem: true,
  });
  stand({
    x: 142,
    z: 45,
    name: 'CASSE-CROÛTE DU QUAI',
    col: '#1e88e5',
    c2: '#ffffff',
    menu: [
      ['poutine', 'Poutine', 5],
      ['hotdog', 'Hot-dog', 3],
      ['chips', 'Frites', 3],
      ['lemonade', 'Limonade', 2],
    ],
    top: topHotdog,
    machines: ['grill', 'fryer'],
    skin: SKINS[2],
    fem: false,
  });
  const N4 = [0, PI / 2, PI, -PI / 2];
  patio(95.5, 45.2, '#26c6da', N4, [null, [0xef5350, 0x37474f, SKINS[4], 0x111111, true]]);
  patio(101.5, 45.2, '#ffca28', N4);
  patio(114.2, 45.2, '#ec407a', N4, [
    [0x5c6bc0, 0x2c3e50, SKINS[2], 0x3b2a1a, false],
    null,
    null,
    [0xffeb3b, 0x5b7fa6, SKINS[0], 0x8a5a2b, true],
  ]);
  patio(135.8, 45.2, '#1e88e5', N4);
  patio(148.5, 45.2, '#43a047', N4, [null, null, [0x8e24aa, 0xd2b48c, SKINS[1], 0xc9a55a, false]]);
  patio(154.5, 45.2, '#ff7043', N4);
  buildBusker(125, 44.4);
  /* passants sur la promenade */
  for (let k = 0; k < 5; k++) {
    const g = person(
      [0x26a69a, 0xf06292, 0x7e57c2, 0xffa726, 0x42a5f5][k],
      [0x2c3e50, 0xd2b48c, 0x5b7fa6][k % 3],
      SKINS[(k * 3) % 5],
      [0x3b2a1a, 0x111111, 0xc9a55a][k % 3],
      k % 2 === 0,
    );
    npcs.push({
      g,
      mode: 'walk',
      beach: true,
      alongX: true,
      fix: k % 2 ? 48.6 : 47.5,
      lat: 0,
      c: 125,
      lim: 33,
      p: 95 + k * 14,
      dir: k % 2 ? 1 : -1,
      sp: 0.8 + Math.random() * 0.35,
    });
  }
  buildPier(plank);
  /* objets de la pêche (cachés, placés au quai) */
  {
    const rg = new THREE.CylinderGeometry(0.012, 0.028, 2.1, 5).translate(0, 1.05, 0);
    PROM.rod = new THREE.Mesh(rg, M(0x212121, 0.4));
    PROM.bob = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 6), M(0xff1744, 0.4));
    /* matériau propre : sa couleur change selon la prise */
    PROM.fish = new THREE.Mesh(
      new THREE.SphereGeometry(1, 10, 6),
      new THREE.MeshStandardMaterial({ color: 0x4f7f9c, roughness: 0.35, metalness: 0.3 }),
    );
    const lg = new THREE.BufferGeometry();
    lg.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 0, 1, 0], 3));
    PROM.line = new THREE.Line(lg, new THREE.LineBasicMaterial({ color: 0xeeeeee }));
    for (const o of [PROM.rod, PROM.bob, PROM.fish, PROM.line]) {
      o.position.set(125, PIER_Y + 0.5, 92);
      o.visible = false;
      o.userData.pr = 1;
      scene.add(o);
    }
  }
  mapLabels.push({ n: 'Promenade de la plage', door: { x: 125, z: 47.5 } });
  mapLabels.push({ n: 'Quai de pêche', door: { x: 125, z: 88 } });
  PV.curWhere = cw;
}

export function updatePromenade(dt) {
  if (!PROM.busker) return;
  updateFishing(dt);
  const P = PV.player.position;
  if (PV.inside >= 0 || Math.abs(P.x - 125) > 45 || P.z < 30 || P.z > 100) return;
  /* musicien : gratte doucement, plus vite pendant la chanson payée */
  const A = PROM.busker.userData.arms,
    play = PV.t < PROM.songT,
    sp = play ? 16 : 5;
  A[1].rotation.set(-0.7 + Math.sin(PV.t * sp) * (play ? 0.25 : 0.12), 0, 0.5);
  A[0].rotation.set(-0.9, 0, -0.55);
  if (A[0].userData.fore) A[0].userData.fore.rotation.x = -0.9;
  if (A[1].userData.fore) A[1].userData.fore.rotation.x = -0.6;
  PROM.busker.rotation.z = play ? Math.sin(PV.t * 4) * 0.03 : 0;
}
