import * as THREE from 'three';
import { PV } from '../core/state.js';
import { kaching, noise, tone } from '../audio.js';
import { SKINS, person, walkAnim } from '../characters.js';
import { PI, scene } from '../core/engine.js';
import { M, T, TM, blob, box, colliders, emit, label } from '../core/textures.js';
import { panel } from './casino.js';
import { npcs, spots } from './city.js';
import { stripeTex } from './industrie.js';
import { mapLabels } from './zoo.js';
import { ease, hold } from '../player/eat.js';
import { baseY, endEmote } from '../player/emotes.js';
import { setPose, standUp } from '../player/player.js';
import { hud, toast } from '../ui/hud.js';
import { closeMenu } from '../ui/menus.js';
import { propPole, propSign } from '../world/props.js';

export let _rv, _rq, _ro;

export const PARK = {
  coaster: null,
  wheel: null,
  caro: null,
  towers: [],
  swing: null,
  parade: [],
  paradeS: 0,
  toutous: 0,
  musT: 0,
  mascSpots: [],
};
export let RIDE = null;
export function rideBoard(kind, seat, back, yawFn) {
  standUp();
  endEmote();
  seat.updateWorldMatrix(true, false);
  seat.getWorldPosition(_rv);
  setPose('sit', _rv.x, _rv.z, PV.face, 'ride', back, 0.5);
  RIDE = { kind, seat, yawFn, yaw: null, t0: PV.t };
}
export function rideEnd(msg) {
  if (!RIDE) return;
  RIDE = null;
  standUp();
  if (msg) toast(msg);
}
export function updateRide() {
  if (!RIDE) return;
  if (!PV.pose || PV.pose.extra !== 'ride') {
    RIDE = null;
    return;
  }
  RIDE.seat.updateWorldMatrix(true, false);
  RIDE.seat.getWorldPosition(_rv);
  RIDE.seat.getWorldQuaternion(_rq);
  _ro.set(0, -0.75, 0).applyQuaternion(_rq);
  PV.player.position.copy(_rv).add(_ro);
  PV.player.quaternion.copy(_rq);
  RIDE.yaw = RIDE.yawFn ? RIDE.yawFn() : null;
}
export function rider(seat, k) {
  const p = person(
    [0xe53935, 0x1e88e5, 0xfdd835, 0x43a047, 0x8e24aa, 0xff7043][k % 6],
    [0x2c3e50, 0x5b7fa6, 0x1b1b1b][k % 3],
    SKINS[k % 5],
    [0x3b2a1a, 0x111111, 0x8a5a2b][k % 3],
    k % 2 === 0,
  );
  seat.add(p);
  p.position.set(0, -0.75, 0);
  p.rotation.set(0, 0, 0);
  p.userData.legs.forEach(l => (l.rotation.x = -PI / 2));
  return p;
}
export function scream() {
  for (let k = 0; k < 3; k++) {
    tone(900 + Math.random() * 300, 0.5, k * 0.15, 'sawtooth', 0.025);
  }
}
export function toutouItem(k) {
  const g = new THREE.Group(),
    c = {
      panda: [0xffffff, 0x111111],
      ours: [0x8d6e63, 0x5d4037],
      lapin: [0xf8bbd0, 0xffffff],
      licorne: [0xe1bee7, 0xffeb3b],
      chat: [0xffb74d, 0xffffff],
    }[k] || [0x8d6e63, 0x5d4037];
  const a = (geo, col, x, y, z) => {
    const m = new THREE.Mesh(geo, M(col, 0.9));
    m.position.set(x, y, z);
    g.add(m);
    return m;
  };
  const sp = r => new THREE.SphereGeometry(r, 10, 8);
  a(sp(0.07), c[0], 0, 0, 0);
  a(sp(0.055), c[0], 0, 0.1, 0);
  for (const s of [-1, 1]) {
    a(sp(0.025), c[1], s * 0.045, 0.15, 0);
    a(sp(0.025), c[1], s * 0.06, -0.01, 0.03);
    a(sp(0.012), 0x111111, s * 0.02, 0.11, 0.05);
  }
  if (k === 'lapin')
    for (const s of [-1, 1]) {
      const e = a(sp(0.02), c[0], s * 0.025, 0.18, 0);
      e.scale.y = 2.5;
    }
  if (k === 'licorne') {
    const h = new THREE.Mesh(new THREE.ConeGeometry(0.012, 0.06, 6), M(c[1], 0.5));
    h.position.set(0, 0.17, 0.02);
    g.add(h);
  }
  if (k === 'panda') for (const s of [-1, 1]) a(sp(0.016), 0x111111, s * 0.022, 0.115, 0.04);
  return g;
}
export function horse(c) {
  const g = new THREE.Group(),
    m = M(c, 0.4),
    d = M(0x5d4037, 0.6);
  const b = new THREE.Mesh(new THREE.SphereGeometry(0.5, 12, 10), m);
  b.scale.set(0.5, 0.55, 1.2);
  g.add(b);
  const n = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.16, 0.6, 8), m);
  n.position.set(0, 0.35, 0.5);
  n.rotation.x = 0.6;
  g.add(n);
  const h = new THREE.Mesh(new THREE.SphereGeometry(0.2, 10, 8), m);
  h.scale.set(0.8, 0.8, 1.4);
  h.position.set(0, 0.6, 0.72);
  g.add(h);
  for (const [x, z] of [
    [-0.15, 0.35],
    [0.15, 0.35],
    [-0.15, -0.4],
    [0.15, -0.4],
  ]) {
    const l = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.04, 0.55, 6), m);
    l.position.set(x, -0.4, z);
    l.rotation.x = z > 0 ? -0.5 : 0.5;
    g.add(l);
  }
  const mn = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.35, 0.5), M(0xffd54f, 0.5));
  mn.position.set(0, 0.55, 0.45);
  mn.rotation.x = 0.6;
  g.add(mn);
  const sd = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.08, 0.45), M(0xc62828, 0.5));
  sd.position.set(0, 0.28, -0.05);
  g.add(sd);
  const tl = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.5, 6), M(0xffd54f, 0.5));
  tl.position.set(0, 0.05, -0.65);
  tl.rotation.x = -2.2;
  g.add(tl);
  return g;
}
export function mascBump(g, x, z) {
  const P = PV.player.position;
  if (PV.driving) {
    const u = PV.car.userData,
      dx = PV.car.position.x - x,
      dz = PV.car.position.z - z,
      d = Math.hypot(dx, dz),
      r = (u.rad || 1.6) + 0.6;
    if (d < r && d > 0.01) {
      PV.car.position.x = x + (dx / d) * r;
      PV.car.position.z = z + (dz / d) * r;
      u.vx *= -0.2;
      u.vz *= -0.2;
      if (u.vf) u.vf *= -0.2;
      if (PV.t - (g.userData.bT || 0) > 1) {
        g.userData.bT = PV.t;
        noise(0.15, 180, 0.5);
      }
    }
    return;
  }
  const dx = P.x - x,
    dz = P.z - z,
    d = Math.hypot(dx, dz),
    r = 0.95;
  if (d < r && d > 0.001) {
    P.x = x + (dx / d) * r;
    P.z = z + (dz / d) * r;
    if (PV.t - (g.userData.bT || 0) > 1.2) {
      g.userData.bT = PV.t;
      noise(0.08, 260, 0.3);
      g.position.x -= (dx / d) * 0.05;
      g.position.z -= (dz / d) * 0.05;
    }
  }
}
/* char allégorique (boîte orientée 2,6 × 5 m, cap h) : repousse le joueur ou l'auto hors de la boîte */
export function floatBump(g, x, z, h) {
  if (RIDE) return;
  const car = PV.driving ? PV.car : null,
    P = car ? car.position : PV.player.position,
    r = car ? (car.userData.rad || 1.6) * 0.8 : 0.45,
    c = Math.cos(h),
    s = Math.sin(h),
    dx = P.x - x,
    dz = P.z - z,
    lx = dx * c - dz * s,
    lz = dx * s + dz * c,
    hx = 1.3 + r,
    hz = 2.6 + r;
  if (Math.abs(lx) >= hx || Math.abs(lz) >= hz) return;
  let nx = lx,
    nz = lz;
  if (hx - Math.abs(lx) < hz - Math.abs(lz)) nx = Math.sign(lx || 1) * hx;
  else nz = Math.sign(lz || 1) * hz;
  P.x = x + nx * c + nz * s;
  P.z = z - nx * s + nz * c;
  if (car) {
    const u = car.userData;
    u.vx *= -0.2;
    u.vz *= -0.2;
    if (u.vf) u.vf *= -0.2;
  }
  if (PV.t - (g.userData.bT || 0) > 1) {
    g.userData.bT = PV.t;
    noise(0.12, 200, 0.4);
  }
}
export function mascHug(g, x, z, dt) {
  const H = PV.HUG,
    P = PV.player.position,
    e = PV.t - H.t0,
    u = g.userData,
    A = PV.player.userData.arms;
  if (e > H.dur) {
    PV.HUG = null;
    u.arms.forEach(a => (a.scale.y = 1));
    PV.CAMFN = null;
    PV.camYaw = PV.face;
    A[0].rotation.set(0, 0, -0.08);
    A[1].rotation.set(0, 0, 0.08);
    A.forEach(a => a.userData.fore && (a.userData.fore.rotation.x = 0));
    PV.player.rotation.set(0, PV.face, 0);
    const dx = P.x - x,
      dz = P.z - z,
      d = Math.hypot(dx, dz) || 1;
    P.x = x + (dx / d) * 1.15;
    P.z = z + (dz / d) * 1.15;
    return;
  }
  const k = e < 0.6 ? ease(e / 0.6) : e > H.dur - 0.6 ? ease((H.dur - e) / 0.6) : 1;
  const dx0 = H.p0.x - x,
    dz0 = H.p0.z - z,
    d0 = Math.hypot(dx0, dz0) || 1,
    ux = dx0 / d0,
    uz = dz0 / d0,
    dist = 1.4 - 0.67 * k;
  P.x = x + ux * dist;
  P.z = z + uz * dist;
  P.y = baseY();
  PV.face = Math.atan2(-ux, -uz);
  const sway = Math.sin(e * 3.2) * 0.07 * k;
  g.rotation.y = Math.atan2(ux, uz);
  g.rotation.z = sway;
  g.rotation.x = 0.12 * k;
  g.position.y = 0;
  PV.player.rotation.set(0.05 * k, PV.face, -sway);
  u.legs[0].rotation.x = u.legs[1].rotation.x = 0;
  u.arms[0].rotation.set(-1.2 * k, 0, 0.58 * k);
  u.arms[1].rotation.set(-1.2 * k, 0, -0.58 * k);
  u.arms.forEach(a => (a.scale.y = 1 + 0.2 * k));
  u.head.rotation.set(0.25 * k, 0, 0.18 * k);
  for (let j = 0; j < 2; j++) {
    const sx = j ? 1 : -1;
    A[j].rotation.set(-1.45 * k, 0, -sx * 0.55 * k);
    if (A[j].userData.fore) A[j].userData.fore.rotation.x = -0.7 * k;
  }
  const mx = (x + P.x) / 2,
    mz = (z + P.z) / 2;
  PV.CAMFN = () => ({
    p: new THREE.Vector3(mx - uz * 4.2 + ux * 1.2, 2.2, mz + ux * 4.2 + uz * 1.2),
    l: new THREE.Vector3(mx, 1.5, mz),
  });
}
export function mascot(kind) {
  const g = new THREE.Group();
  const C = {
    panda: [0xffffff, 0x111111, 'Panou le panda'],
    licorne: [0xf8bbd0, 0xba68c8, 'Lili la licorne'],
    raton: [0x9e9e9e, 0x424242, 'Rocco le raton'],
    grenouille: [0x7cb342, 0xc5e1a5, 'Fifi la grenouille'],
  }[kind];
  const b = new THREE.Mesh(new THREE.SphereGeometry(0.75, 16, 12), M(C[0], 0.9));
  b.scale.set(1, 1.15, 0.9);
  b.position.y = 1.1;
  g.add(b);
  const bl = new THREE.Mesh(new THREE.SphereGeometry(0.5, 14, 10), M(C[1], 0.9));
  bl.scale.set(1, 1.2, 0.5);
  bl.position.set(0, 1, 0.45);
  g.add(bl);
  const hd = new THREE.Group();
  hd.position.y = 2.35;
  g.add(hd);
  const hm = new THREE.Mesh(new THREE.SphereGeometry(0.62, 16, 12), M(C[0], 0.9));
  hd.add(hm);
  for (const s of [-1, 1]) {
    const ey = new THREE.Mesh(new THREE.SphereGeometry(0.13, 10, 8), M(0xffffff, 0.3));
    ey.position.set(s * 0.22, 0.1, 0.52);
    hd.add(ey);
    const pu = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 6), M(0x111111, 0.3));
    pu.position.set(s * 0.22, 0.1, 0.63);
    hd.add(pu);
  }
  const mo = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.035, 6, 12, PI), M(0x8b0000, 0.5));
  mo.position.set(0, -0.18, 0.56);
  mo.rotation.z = PI;
  hd.add(mo);
  if (kind === 'panda')
    for (const s of [-1, 1]) {
      const e = new THREE.Mesh(new THREE.SphereGeometry(0.2, 10, 8), M(0x111111, 0.9));
      e.position.set(s * 0.42, 0.48, 0);
      hd.add(e);
      const p = new THREE.Mesh(new THREE.SphereGeometry(0.17, 10, 8), M(0x111111, 0.9));
      p.scale.z = 0.4;
      p.position.set(s * 0.22, 0.1, 0.47);
      hd.add(p);
    }
  if (kind === 'licorne') {
    const h = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.6, 10), M(0xffd54f, 0.4));
    h.position.set(0, 0.7, 0.25);
    h.rotation.x = 0.3;
    hd.add(h);
    for (let k = 0; k < 5; k++) {
      const m = new THREE.Mesh(
        new THREE.SphereGeometry(0.14, 8, 6),
        M([0xff4081, 0x40c4ff, 0xffeb3b, 0x69f0ae, 0xb388ff][k], 0.6),
      );
      m.position.set(0, 0.45 - k * 0.2, -0.45 - k * 0.05);
      hd.add(m);
    }
  }
  if (kind === 'raton') {
    const mk = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.22, 0.1), M(0x212121, 0.8));
    mk.position.set(0, 0.1, 0.55);
    hd.add(mk);
    for (const s of [-1, 1]) {
      const e = new THREE.Mesh(new THREE.ConeGeometry(0.15, 0.3, 8), M(C[0], 0.9));
      e.position.set(s * 0.38, 0.55, 0);
      hd.add(e);
    }
    for (let k = 0; k < 5; k++) {
      const tl = new THREE.Mesh(new THREE.SphereGeometry(0.22 - k * 0.02, 10, 8), M(k % 2 ? 0x212121 : 0x9e9e9e, 0.9));
      tl.position.set(0, 0.8 + k * 0.22, -0.75 - k * 0.12);
      g.add(tl);
    }
  }
  if (kind === 'grenouille') {
    for (const s of [-1, 1]) {
      const e = new THREE.Mesh(new THREE.SphereGeometry(0.22, 12, 10), M(C[0], 0.9));
      e.position.set(s * 0.28, 0.5, 0.2);
      hd.add(e);
    }
    hm.scale.set(1.15, 0.85, 1);
  }
  const arms = [];
  for (const s of [-1, 1]) {
    const pv = new THREE.Group();
    pv.position.set(s * 0.75, 1.5, 0);
    g.add(pv);
    const a = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.13, 0.8, 8), M(C[0], 0.9));
    a.position.y = -0.4;
    pv.add(a);
    const hnd = new THREE.Mesh(new THREE.SphereGeometry(0.17, 8, 6), M(0xffffff, 0.8));
    hnd.position.y = -0.85;
    pv.add(hnd);
    arms.push(pv);
  }
  const legs = [];
  for (const s of [-1, 1]) {
    const pv = new THREE.Group();
    pv.position.set(s * 0.3, 0.5, 0);
    g.add(pv);
    const l = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.2, 0.5, 8), M(C[1], 0.9));
    l.position.y = -0.25;
    pv.add(l);
    const ft = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 6), M(C[1], 0.9));
    ft.scale.set(1, 0.5, 1.4);
    ft.position.set(0, -0.48, 0.08);
    pv.add(ft);
    legs.push(pv);
  }
  g.traverse(o => {
    if (o.isMesh) o.castShadow = true;
  });
  g.userData = { arms, legs, head: hd, name: C[2] };
  scene.add(g);
  return g;
}
export function buildFantasia() {
  const cw = PV.curWhere;
  PV.curWhere = -1;
  const X0 = -212,
    X1 = -80,
    Z0 = -152,
    Z1 = -12,
    cm = TM(T.concrete(), 'cc');
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(X1 - X0, Z1 - Z0), M(0x81c784, 1));
  ground.rotation.x = -PI / 2;
  /* 2 cm au-dessus du sol de la ville : à 6 mm, il scintillait vu de haut (Chute libre, grande roue) */
  ground.position.set((X0 + X1) / 2, 0.02, (Z0 + Z1) / 2);
  ground.receiveShadow = true;
  scene.add(ground);
  /* clôture colorée */
  {
    const posts = [];
    const side = (ax, az, bx, bz) => {
      const L = Math.hypot(bx - ax, bz - az),
        n = Math.round(L / 3);
      for (let k = 0; k <= n; k++) posts.push([ax + ((bx - ax) * k) / n, az + ((bz - az) * k) / n]);
      const r = box(L, 0.12, 0.12, 0xffffff, (ax + bx) / 2, 1.9, (az + bz) / 2, { shadow: false });
      r.rotation.y = -Math.atan2(bz - az, bx - ax);
      const r2 = box(L, 0.12, 0.12, 0xffffff, (ax + bx) / 2, 0.9, (az + bz) / 2, { shadow: false });
      r2.rotation.y = r.rotation.y;
      colliders.push({
        x0: Math.min(ax, bx) - 0.2,
        x1: Math.max(ax, bx) + 0.2,
        z0: Math.min(az, bz) - 0.2,
        z1: Math.max(az, bz) + 0.2,
        h: 99,
      });
    };
    side(X0, Z0, X1, Z0);
    side(X0, Z0, X0, Z1);
    side(X1, Z0, X1, Z1);
    side(X0, Z1, -104, Z1);
    side(-96, Z1, X1, Z1);
    const im = new THREE.InstancedMesh(
        new THREE.CylinderGeometry(0.15, 0.15, 2.4, 8),
        new THREE.MeshStandardMaterial({ roughness: 0.5 }),
        posts.length,
      ),
      mt = new THREE.Matrix4(),
      cl = new THREE.Color();
    posts.forEach(([x, z], k) => {
      mt.makeTranslation(x, 1.2, z);
      im.setMatrixAt(k, mt);
      im.setColorAt(k, cl.setHex([0xe53935, 0xfdd835, 0x1e88e5, 0x43a047][k % 4]));
    });
    scene.add(im);
  }
  /* portail d'entrée */
  for (const x of [-104.5, -95.5]) {
    const p = new THREE.Mesh(
      new THREE.CylinderGeometry(0.6, 0.7, 7, 16),
      new THREE.MeshStandardMaterial({ map: stripeTex('#e53935', '#ffffff'), roughness: 0.4 }),
    );
    p.position.set(x, 3.5, Z1);
    p.castShadow = true;
    scene.add(p);
    colliders.push({ x0: x - 0.7, x1: x + 0.7, z0: Z1 - 0.7, z1: Z1 + 0.7, h: 99 });
    const bl = new THREE.Mesh(new THREE.SphereGeometry(0.9, 16, 12), M(0xfdd835, 0.3));
    bl.position.set(x, 7.6, Z1);
    scene.add(bl);
  }
  {
    const arc = new THREE.Mesh(new THREE.TorusGeometry(4.5, 0.35, 10, 30, PI), M(0x8e24aa, 0.4));
    arc.position.set(-100, 6.4, Z1);
    scene.add(arc);
    const l = label('PARC FANTASIA', '#8e24aa', '#ffeb3b', 8, 1.3);
    l.position.set(-100, 8.4, Z1 + 0.4);
    const l2 = label('PARC FANTASIA', '#8e24aa', '#ffeb3b', 8, 1.3);
    l2.position.set(-100, 8.4, Z1 - 0.4);
    l2.rotation.y = PI;
    for (let k = 0; k < 14; k++) {
      const b = new THREE.Mesh(
        new THREE.SphereGeometry(0.25, 10, 8),
        emit([0xff4081, 0x40c4ff, 0xffeb3b, 0x69f0ae][k % 4]),
      );
      const a = (k / 13) * PI;
      b.position.set(-100 + Math.cos(a) * 4.5, 6.4 + Math.sin(a) * 4.5, Z1 + 0.4);
      scene.add(b);
    }
  }
  box(8, 0.04, 10, 0, -100, 0, -7, { mat: cm, ts: 3, shadow: false });
  mapLabels.push({ n: 'Parc Fantasia', door: { x: -100, z: -14 } });
  /* allées (parcours de la parade) */
  const R = [
    [-100, -14],
    [-100, -22],
    [-104, -22],
    [-104, -95],
    [-162, -95],
    [-162, -22],
    [-104, -22],
  ];
  PARK.route = [
    [-104, -22],
    [-104, -95],
    [-162, -95],
    [-162, -22],
  ];
  const pm = M(0xffe0b2, 0.95);
  const seg = (ax, az, bx, bz, w = 5) => {
    const L = Math.hypot(bx - ax, bz - az) + w;
    const s = new THREE.Mesh(
      new THREE.BoxGeometry(Math.abs(bx - ax) > 0.1 ? L : w, 0.05, Math.abs(bx - ax) > 0.1 ? w : L),
      pm,
    );
    s.position.set((ax + bx) / 2, 0.02, (az + bz) / 2);
    s.receiveShadow = true;
    scene.add(s);
  };
  for (let k = 1; k < R.length; k++) seg(R[k - 1][0], R[k - 1][1], R[k][0], R[k][1]);
  seg(-104, -95, -104, -128);
  seg(-104, -128, -118, -128);
  seg(-162, -95, -185, -95);
  seg(-185, -95, -185, -102);
  seg(-162, -60, -180, -60);
  seg(-104, -85, -97, -85, 4);
  for (const [x, z] of [
    [-104, -40],
    [-104, -70],
    [-162, -40],
    [-162, -75],
    [-130, -95],
    [-130, -22],
  ]) {
    const lp = new THREE.Mesh(new THREE.SphereGeometry(0.3, 10, 8), emit(0xfff3c4));
    lp.position.set(0, 4.6, 0);
    propPole(x + 2.8, z, 4.5, 0x37474f, lp);
  }
  for (const [x, z] of [
    [-90, -30],
    [-88, -60],
    [-200, -30],
    [-205, -80],
    [-120, -145],
    [-150, -90],
    [-95, -120],
  ]) {
    box(0.35, 2.6, 0.35, 0x5a3e2b, x, 0, z, { col: true, shadow: false });
    const tr = new THREE.Mesh(blob(1.6), M(0x3f7a33, 0.9));
    tr.position.set(x, 3.4, z);
    tr.castShadow = true;
    scene.add(tr);
  }
  /* ===== MONTAGNE RUSSE « LE DRAGON ROUGE » ===== */
  {
    const O = new THREE.Vector3(-168, 0, -124),
      LC = { x: 34, cy: 8.6, cz: -1, R: 6.8 };
    const raw = [
      [-26, 1.2, 18],
      [-10, 1.2, 18],
      [2, 3, 18],
      [10, 11, 18],
      [16, 19, 18],
      [21, 19.5, 18],
      [27, 8, 16],
      [31, 2.2, 12],
      [34, 1.6, 6],
    ];
    for (let k = 0; k <= 8; k++) {
      const ph = (k * PI) / 4;
      raw.push([LC.x + (2.5 * ph) / (2 * PI), LC.cy - LC.R * Math.cos(ph), LC.cz - LC.R * Math.sin(ph)]);
    }
    raw.push(
      [36.5, 1.8, -9],
      [34, 2.5, -17],
      [24, 5, -21],
      [12, 7, -21],
      [0, 3, -19],
      [-12, 1.5, -15],
      [-24, 1.2, -8],
      [-31, 1.2, 2],
      [-31, 1.2, 12],
    );
    const curve = new THREE.CatmullRomCurve3(
        raw.map(([x, y, z]) => new THREE.Vector3(O.x + x, y, O.z + z)),
        true,
        'centripetal',
      ),
      L = curve.getLength(),
      N = 1000;
    const P = [],
      Tn = [],
      U = [],
      S = [];
    const lc = new THREE.Vector3();
    for (let i = 0; i < N; i++) {
      const u = i / N,
        p = curve.getPointAt(u),
        tg = curve.getTangentAt(u);
      P.push(p);
      Tn.push(tg);
      let up;
      const lx = p.x - O.x,
        ly = p.y,
        lz = p.z - O.z;
      if (lx > 33 && lx < 37.5 && ly > 2.4 && Math.hypot(ly - LC.cy, lz - LC.cz) < LC.R + 1.5) {
        up = new THREE.Vector3(0, LC.cy - ly, LC.cz - lz).normalize();
      } else up = new THREE.Vector3(0, 1, 0);
      U.push(up);
    }
    for (let pass = 0; pass < 6; pass++) {
      const nu = U.map((u, i) =>
        u
          .clone()
          .add(U[(i + 1) % N])
          .add(U[(i - 1 + N) % N])
          .normalize(),
      );
      nu.forEach((u, i) => (U[i] = u));
    }
    for (let i = 0; i < N; i++) {
      const u = U[i];
      u.sub(Tn[i].clone().multiplyScalar(u.dot(Tn[i]))).normalize();
      S.push(new THREE.Vector3().crossVectors(u, Tn[i]).normalize());
    }
    const off = (a, b) =>
      new THREE.CatmullRomCurve3(
        P.map((p, i) => p.clone().addScaledVector(S[i], a).addScaledVector(U[i], b)),
        true,
      );
    const rm = M(0xc62828, 0.35, 0.4);
    for (const [a, b, r] of [
      [0.55, 0, 0.08],
      [-0.55, 0, 0.08],
    ])
      scene.add(new THREE.Mesh(new THREE.TubeGeometry(off(a, b), 1400, r, 6, true), rm));
    {
      const sp = new THREE.Mesh(new THREE.TubeGeometry(off(0, -0.35), 1000, 0.16, 6, true), M(0xfdd835, 0.4, 0.3));
      sp.castShadow = true;
      scene.add(sp);
    }
    const tieN = Math.floor(N / 4),
      ties = new THREE.InstancedMesh(new THREE.BoxGeometry(1.3, 0.08, 0.18), M(0x424242, 0.6), tieN),
      mt = new THREE.Matrix4(),
      q = new THREE.Quaternion(),
      one = new THREE.Vector3(1, 1, 1),
      bm = new THREE.Matrix4();
    for (let k = 0; k < tieN; k++) {
      const i = k * 4;
      bm.makeBasis(S[i], U[i], Tn[i]);
      q.setFromRotationMatrix(bm);
      mt.compose(P[i].clone().addScaledVector(U[i], -0.12), q, one);
      ties.setMatrixAt(k, mt);
    }
    scene.add(ties);
    const sup = [];
    for (let i = 0; i < N; i += 14) {
      if (U[i].y > 0.8 && P[i].y > 1.6) sup.push(i);
    }
    const supM = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.16, 0.2, 1, 8), M(0x1565c0, 0.5), sup.length);
    sup.forEach((i, k) => {
      const h = P[i].y - 0.4;
      mt.compose(new THREE.Vector3(P[i].x, h / 2, P[i].z), new THREE.Quaternion(), new THREE.Vector3(1, h, 1));
      supM.setMatrixAt(k, mt);
    });
    supM.castShadow = true;
    scene.add(supM);
    for (const [x, z] of [
      [-5.6, 0],
      [5.6, 0],
    ]) {
      const lg = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.28, LC.cy, 8), M(0x1565c0, 0.5));
      lg.position.set(O.x + LC.x + 1.2 + x * 0.25, LC.cy / 2 - 2, O.z + LC.cz + x);
      lg.rotation.x = x > 0 ? 0.55 : -0.55;
      scene.add(lg);
    }
    /* station */
    const sx = O.x - 18,
      sz = O.z + 18;
    box(18, 0.35, 3.2, 0x8d6e63, sx, 0, sz + 2.6, { shadow: false });
    box(18, 0.2, 6, 0xc62828, sx, 4.2, sz + 1);
    for (const x of [-8.5, 8.5])
      for (const z of [-1.5, 3.6]) box(0.2, 4.2, 0.2, 0x5d4037, sx + x, 0, sz + z, { shadow: false });
    {
      const l = label('LE DRAGON ROUGE', '#c62828', '#ffeb3b', 7, 1.1);
      l.position.set(sx, 5.3, sz + 4.1);
    }
    mapLabels.push({ n: 'Montagne russe', door: { x: sx, z: sz + 3 } });
    /* train */
    const cars = [];
    for (let k = 0; k < 3; k++) {
      const g = new THREE.Group();
      const body = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.6, 1.9), M([0xc62828, 0xfdd835, 0x1565c0][k], 0.35));
      body.position.y = 0.35;
      g.add(body);
      const bk = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.6, 0.15), M(0x212121, 0.6));
      bk.position.set(0, 0.85, -0.7);
      g.add(bk);
      if (k === 0) {
        const nose = new THREE.Mesh(new THREE.ConeGeometry(0.6, 1, 4), M(0xc62828, 0.35));
        nose.rotation.x = PI / 2;
        nose.rotation.y = PI / 4;
        nose.position.set(0, 0.35, 1.35);
        g.add(nose);
        for (const s of [-1, 1]) {
          const e = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 6), emit(0xffeb3b));
          e.position.set(s * 0.3, 0.6, 1.1);
          g.add(e);
        }
      }
      const lb = new THREE.Mesh(new THREE.TorusGeometry(0.35, 0.04, 6, 12, PI), M(0x9e9e9e, 0.3, 0.8));
      lb.position.set(0, 0.9, 0.1);
      lb.rotation.y = PI / 2;
      g.add(lb);
      const seat = new THREE.Object3D();
      seat.position.set(0, 0.55, -0.15);
      g.add(seat);
      g.traverse(o => {
        if (o.isMesh) o.castShadow = true;
      });
      scene.add(g);
      cars.push({ g, seat });
      if (k > 0) {
        const p = rider(seat, k + 3);
        p.userData.arms.forEach(a => (a.rotation.x = -2.8));
      }
    }
    const C = { cars, P, Tn, U, S, L, N, s: 10, v: 0, state: 'dwell', dw: 3, O };
    PARK.coaster = C;
    const sm = new THREE.Matrix4();
    C.place = () => {
      cars.forEach((c, k) => {
        let s = C.s - k * 2.3;
        s = ((s % L) + L) % L;
        const i = Math.floor((s / L) * N) % N;
        sm.makeBasis(S[i], U[i], Tn[i]);
        c.g.quaternion.setFromRotationMatrix(sm);
        c.g.position.copy(P[i]);
      });
    };
    C.place();
    spots.push({
      x: sx + 8,
      z: sz + 2.8,
      r: 2.4,
      where: -1,
      label: 'Monter dans le Dragon Rouge',
      act: () => {
        if (C.state !== 'dwell') return toast('Attends que le train revienne à la station!');
        rideBoard('coaster', cars[0].seat, [sx + 8, sz + 3], () => {
          const i = Math.floor(((((C.s % L) + L) % L) / L) * N) % N;
          return Math.atan2(Tn[i].x, Tn[i].z);
        });
        C.dw = Math.min(C.dw, 1.5);
        toast("Attache ta ceinture… c'est parti!");
      },
    });
  }
  /* ===== GRANDE ROUE ===== */
  {
    const C = { x: -115, y: 14.4, z: -131 },
      Rr = 12,
      n = 16,
      wheel = new THREE.Group();
    wheel.position.set(C.x, C.y, C.z);
    scene.add(wheel);
    const wm = M(0xeceff1, 0.3, 0.6),
      rm = M(0x1565c0, 0.4, 0.5);
    /* deux jantes (extérieure + intérieure) de chaque côté, reliées en treillis */
    for (const z of [-1.1, 1.1]) {
      const rim = new THREE.Mesh(new THREE.TorusGeometry(Rr, 0.2, 8, 72), rm);
      rim.position.z = z;
      wheel.add(rim);
      const rim2 = new THREE.Mesh(new THREE.TorusGeometry(Rr - 1.3, 0.12, 6, 64), wm);
      rim2.position.z = z;
      wheel.add(rim2);
    }
    /* rayons, treillis et traverses : une seule InstancedMesh (fixes dans la roue) */
    {
      const bars = [],
        v0 = new THREE.Vector3(),
        v1 = new THREE.Vector3();
      for (let k = 0; k < n * 2; k++) {
        const a = (k / (n * 2)) * PI * 2,
          ca = Math.cos(a),
          sa = Math.sin(a);
        for (const s of [-1, 1]) {
          /* rayons tendus : du moyeu (flasque à z ±1,7) vers la jante opposée en alternance, comme une vraie roue */
          const zr = s * 1.1,
            zh = (k % 2 ? -s : s) * 1.7;
          bars.push([0.5 * ca, 0.5 * sa, zh, Rr * ca, Rr * sa, zr, 0.05]);
          const b = ((k + 1) / (n * 2)) * PI * 2;
          /* treillis en zigzag entre les deux jantes */
          bars.push([Rr * ca, Rr * sa, zr, (Rr - 1.3) * Math.cos(b), (Rr - 1.3) * Math.sin(b), zr, 0.06]);
        }
        /* traverse entre les deux côtés (essieu des nacelles aux angles pairs) */
        bars.push([Rr * ca, Rr * sa, -1.1, Rr * ca, Rr * sa, 1.1, k % 2 ? 0.06 : 0.1]);
      }
      const im = new THREE.InstancedMesh(new THREE.CylinderGeometry(1, 1, 1, 6), wm, bars.length),
        m4 = new THREE.Matrix4(),
        q = new THREE.Quaternion(),
        up = new THREE.Vector3(0, 1, 0),
        sc = new THREE.Vector3();
      bars.forEach((b, i) => {
        v0.set(b[0], b[1], b[2]);
        v1.set(b[3], b[4], b[5]);
        const L = v0.distanceTo(v1);
        q.setFromUnitVectors(up, v1.clone().sub(v0).normalize());
        m4.compose(v0.add(v1).multiplyScalar(0.5), q, sc.set(b[6], L, b[6]));
        im.setMatrixAt(i, m4);
      });
      wheel.add(im);
    }
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 0.9, 3.6, 20), M(0xd32f2f, 0.4, 0.3));
    hub.rotation.x = PI / 2;
    wheel.add(hub);
    for (const z of [-1.85, 1.85]) {
      const st = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 1.6, 0.12, 12), M(0xffd54f, 0.3, 0.6));
      st.rotation.x = PI / 2;
      st.position.z = z;
      wheel.add(st);
    }
    /* ampoules DEL : jantes + rayons, couleurs animées (une InstancedMesh, couleurs par instance) */
    const lp = [];
    for (let k = 0; k < 96; k++) {
      const a = (k / 96) * PI * 2;
      for (const z of [-1.35, 1.35]) lp.push([Math.cos(a) * Rr, Math.sin(a) * Rr, z, k / 96, 1]);
    }
    for (let k = 0; k < n; k++) {
      const a = ((k + 0.5) / n) * PI * 2;
      for (let j = 1; j <= 7; j++) {
        const r = (j / 8) * (Rr - 1.4);
        for (const z of [-1.3, 1.3]) lp.push([Math.cos(a) * r, Math.sin(a) * r, z, j / 8, 0]);
      }
    }
    const lights = new THREE.InstancedMesh(
      new THREE.SphereGeometry(0.13, 6, 4),
      new THREE.MeshBasicMaterial({ color: 0xffffff }),
      lp.length,
    );
    {
      const m4 = new THREE.Matrix4(),
        col = new THREE.Color(1, 1, 1);
      lp.forEach((p, i) => {
        lights.setMatrixAt(i, m4.makeTranslation(p[0], p[1], p[2]));
        lights.setColorAt(i, col);
      });
    }
    wheel.add(lights);
    /* structure : 2 chevalets en A + croisillons et essieu */
    const ax = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, 5.6, 12), M(0x37474f, 0.4, 0.6));
    ax.rotation.x = PI / 2;
    ax.position.set(C.x, C.y, C.z);
    scene.add(ax);
    for (const z of [-2.6, 2.6]) {
      for (const s of [-1, 1]) {
        const lg = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.35, C.y / Math.cos(0.32), 8), rm);
        lg.position.set(C.x + (s * Math.tan(0.32) * C.y) / 2, C.y / 2, C.z + z);
        lg.rotation.z = s * 0.32;
        lg.castShadow = true;
        scene.add(lg);
        colliders.push({
          x0: C.x + s * Math.tan(0.32) * C.y - 0.5,
          x1: C.x + s * Math.tan(0.32) * C.y + 0.5,
          z0: C.z + z - 0.5,
          z1: C.z + z + 0.5,
          h: 99,
        });
      }
      for (const y of [4, 8.5]) {
        const w = 2 * Math.tan(0.32) * (C.y - y);
        const cr = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, w, 6), rm);
        cr.rotation.z = PI / 2;
        cr.position.set(C.x, y, C.z + z);
        scene.add(cr);
      }
    }
    /* nacelles : cabines rondes vitrées, suspendues à la jante, qui se balancent un peu */
    const cols = [0xe53935, 0xfdd835, 0x1e88e5, 0x43a047, 0x8e24aa, 0xff7043, 0x00acc1, 0xec407a];
    const gBody = new THREE.CylinderGeometry(0.95, 0.85, 0.75, 10),
      gGlass = new THREE.CylinderGeometry(0.93, 0.95, 0.85, 10, 1, true),
      gRoof = new THREE.SphereGeometry(0.98, 10, 5, 0, PI * 2, 0, PI / 2),
      gHang = new THREE.CylinderGeometry(0.06, 0.06, 0.3, 6),
      glass = new THREE.MeshStandardMaterial({
        color: 0xb3e5fc,
        roughness: 0.1,
        metalness: 0.3,
        transparent: true,
        opacity: 0.35,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
    const gons = [];
    for (let k = 0; k < n; k++) {
      const g = new THREE.Group();
      const sw = new THREE.Group();
      g.add(sw);
      const cab = new THREE.Mesh(gBody, M(cols[k % cols.length], 0.35, 0.2));
      cab.position.y = -0.55;
      sw.add(cab);
      const gl = new THREE.Mesh(gGlass, glass);
      gl.position.y = 0.25;
      sw.add(gl);
      const rf = new THREE.Mesh(gRoof, M(0xffffff, 0.35));
      rf.position.y = 0.67;
      rf.scale.y = 0.4;
      sw.add(rf);
      const bar = new THREE.Mesh(gHang, wm);
      bar.position.y = 1.05;
      sw.add(bar);
      const seat = new THREE.Object3D();
      seat.position.set(0, -0.15, 0.25);
      sw.add(seat);
      cab.castShadow = rf.castShadow = true;
      scene.add(g);
      gons.push({ g, sw, seat, a0: (k / n) * PI * 2, ph: k * 1.7 });
      if (k % 3 === 1) rider(seat, k);
    }
    /* quai d'embarquement jusque sous la nacelle du bas : on marche dessus (step), garde-corps sur les côtés */
    box(5, 0.35, 5.6, 0x8d6e63, C.x, 0, C.z + 1.5, { shadow: false, step: true });
    box(2.4, 0.18, 1.2, 0xa1887f, C.x, 0, C.z + 4.9, { shadow: false, step: true });
    for (const s of [-1, 1]) {
      const x = C.x + s * 2.42;
      for (const z of [-1, 0.9, 2.8, 4.1]) box(0.07, 1, 0.07, 0xffd54f, x, 0.35, C.z + z, { shadow: false });
      for (const y of [0.85, 1.3]) box(0.06, 0.06, 5.2, 0xffd54f, x, y, C.z + 1.55, { shadow: false });
      colliders.push({ x0: x - 0.1, x1: x + 0.1, z0: C.z - 1.1, z1: C.z + 4.2, h: 99 });
    }
    {
      const l = label('GRANDE ROUE', '#1565c0', '#ffffff', 4.4, 0.8);
      l.position.set(C.x + 7.5, 3, C.z + 2);
      const p = box(0.12, 2.6, 0.12, 0x5d4037, C.x + 7.5, 0, C.z + 1.9);
      propSign([l, p], [p]);
    }
    const W = { wheel, gons, a: 0, R: Rr, C, lights, lp, col: new THREE.Color() };
    PARK.wheel = W;
    mapLabels.push({ n: 'Grande roue', door: { x: C.x, z: C.z + 3 } });
    W.place = () => {
      wheel.rotation.z = W.a;
      gons.forEach(G => {
        const a = G.a0 + W.a;
        G.g.position.set(C.x + Math.cos(a) * Rr, C.y + Math.sin(a) * Rr - 1.125, C.z);
        G.sw.rotation.z = Math.sin(PV.t * 1.3 + G.ph) * 0.035;
      });
    };
    W.place();
    spots.push({
      x: C.x,
      z: C.z + 3.3,
      r: 2.2,
      where: -1,
      label: 'Monter dans la grande roue',
      act: () => {
        let best = null,
          bd = 9;
        gons.forEach(G => {
          const a = (((G.a0 + W.a) % (PI * 2)) + PI * 2) % (PI * 2),
            d = Math.abs(a - 1.5 * PI) + (G.seat.children.length ? 5 : 0);
          if (d < bd) {
            bd = d;
            best = G;
          }
        });
        W.rideA = W.a;
        rideBoard('wheel', best.seat, [C.x, C.z + 3.6], () => PI);
        toast('Quelle vue sur Petiteville!');
      },
    });
  }
  /* ===== CARROUSEL ===== */
  {
    const C = { x: -118, z: -42 },
      top = new THREE.Group();
    top.position.set(C.x, 0, C.z);
    scene.add(top);
    const pl = new THREE.Mesh(new THREE.CylinderGeometry(6, 6, 0.45, 40), M(0xfff8e1, 0.5));
    pl.position.y = 0.22;
    top.add(pl);
    const pole = new THREE.Mesh(
      new THREE.CylinderGeometry(0.7, 0.7, 5, 16),
      new THREE.MeshStandardMaterial({ map: stripeTex('#ffd54f', '#e53935'), roughness: 0.4 }),
    );
    pole.position.y = 2.6;
    top.add(pole);
    const roof = new THREE.Mesh(
      new THREE.ConeGeometry(6.6, 2.4, 24),
      new THREE.MeshStandardMaterial({ map: stripeTex('#e53935', '#ffffff'), roughness: 0.5 }),
    );
    roof.position.y = 6.3;
    top.add(roof);
    const tp = new THREE.Mesh(new THREE.SphereGeometry(0.4, 12, 10), M(0xffd54f, 0.3, 0.6));
    tp.position.y = 7.7;
    top.add(tp);
    const disc = new THREE.Mesh(new THREE.CylinderGeometry(6.6, 6.6, 0.4, 40), M(0xffd54f, 0.4));
    disc.position.y = 5;
    top.add(disc);
    for (let k = 0; k < 24; k++) {
      const b = new THREE.Mesh(new THREE.SphereGeometry(0.12, 6, 5), emit(0xfff59d));
      const a = (k / 24) * PI * 2;
      b.position.set(Math.cos(a) * 6.62, 5, Math.sin(a) * 6.62);
      top.add(b);
    }
    const horses = [];
    for (let k = 0; k < 12; k++) {
      const a = (k / 12) * PI * 2,
        r = k % 2 ? 3.2 : 4.8,
        h = horse([0xffffff, 0x8d6e63, 0xf8bbd0, 0x90caf9][k % 4]);
      const piv = new THREE.Group();
      piv.position.set(Math.cos(a) * r, 1.4, Math.sin(a) * r);
      piv.rotation.y = -a;
      top.add(piv);
      /* tête du cheval vers l'avant du mouvement (le plateau tourne en sens antihoraire, vu de haut) */
      h.rotation.y = PI;
      piv.add(h);
      const pl2 = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 4.6, 6), M(0xffd54f, 0.3, 0.8));
      pl2.position.set(Math.cos(a) * r, 2.7, Math.sin(a) * r);
      top.add(pl2);
      const seat = new THREE.Object3D();
      seat.position.set(0, 0.4, -0.05);
      h.add(seat);
      horses.push({ h, piv, seat, ph: k * 0.9 });
      if (k % 4 === 2) rider(seat, k);
    }
    colliders.push({ x0: C.x - 5.2, x1: C.x + 5.2, z0: C.z - 5.2, z1: C.z + 5.2, h: 0.45 });
    const Cr = { top, horses, C, a: 0 };
    PARK.caro = Cr;
    mapLabels.push({ n: 'Carrousel', door: C });
    spots.push({
      x: C.x,
      z: C.z + 6.9,
      r: 2.6,
      where: -1,
      label: 'Monter sur un cheval du carrousel',
      act: () => {
        let best = null,
          bd = 1e9;
        horses.forEach(H => {
          H.seat.getWorldPosition(_rv);
          const d = _rv.distanceTo(PV.player.position);
          if (d < bd && !H.seat.children.length) {
            bd = d;
            best = H;
          }
        });
        Cr.rideT = PV.t;
        rideBoard('caro', best.seat, [PV.player.position.x, PV.player.position.z], () => {
          best.seat.getWorldPosition(_rv);
          return Math.atan2(_rv.x - C.x, _rv.z - C.z) + PI;
        });
        toast('Hue, petit cheval!');
      },
    });
  }
  /* ===== TOURS QUI MONTENT ET DESCENDENT ===== */
  const tower = (x, z, H, nSeats, name, cyc, prof, col) => {
    const tw = box(1.8, H, 1.8, 0, x, 0, z, {
      mat: new THREE.MeshStandardMaterial({
        map: stripeTex('#eceff1', '#' + col.toString(16).padStart(6, '0')),
        roughness: 0.4,
      }),
      col: true,
    });
    tw.material.map.repeat.set(1, H / 2);
    const cap = new THREE.Mesh(new THREE.ConeGeometry(1.8, 2.4, 8), M(col, 0.4));
    cap.position.set(x, H + 1.2, z);
    scene.add(cap);
    const lt = new THREE.Mesh(new THREE.SphereGeometry(0.4, 10, 8), emit(0xff1744));
    lt.position.set(x, H + 2.6, z);
    scene.add(lt);
    const car = new THREE.Group();
    car.position.set(x, 1, z);
    scene.add(car);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(1.9, 0.35, 8, 24), M(col, 0.4));
    ring.rotation.x = PI / 2;
    car.add(ring);
    const seats = [];
    for (let k = 0; k < nSeats; k++) {
      const a = (k / nSeats) * PI * 2,
        sg = new THREE.Group();
      sg.position.set(Math.cos(a) * 2.3, 0, Math.sin(a) * 2.3);
      sg.rotation.y = PI / 2 - a;
      car.add(sg);
      const sb = new THREE.Mesh(new THREE.BoxGeometry(0.8, 1.3, 0.25), M(0x212121, 0.5));
      sb.position.set(0, 0.4, -0.25);
      sg.add(sb);
      const seat = new THREE.Object3D();
      seat.position.set(0, 0.3, 0.05);
      sg.add(seat);
      seats.push(seat);
      if (k % 3 === 1) rider(seat, k + 2);
    }
    box(7, 0.3, 7, 0x8d6e63, x, 0, z, { shadow: false, step: true });
    {
      const l = label(name, '#' + col.toString(16).padStart(6, '0'), '#ffffff', 5, 0.8);
      l.position.set(x, 2.6, z + 4.2);
      const p = box(0.12, 2.2, 0.12, 0x5d4037, x, 0, z + 4.1);
      propSign([l, p], [p]);
    }
    const Tw = { car, seats, ph: 0, cyc, prof, x, z, H, name, last: 0 };
    PARK.towers.push(Tw);
    mapLabels.push({ n: name, door: { x, z } });
    spots.push({
      x,
      z: z + 3.4,
      r: 2.2,
      where: -1,
      label: 'Embarquer : ' + name,
      act: () => {
        if (Tw.ph > cyc.board) return toast('Le manège est en marche, attends le prochain tour!');
        const free = seats.find(s => !s.children.length);
        Tw.ph = Math.min(Tw.ph, cyc.board - 1.5);
        rideBoard('tower', free, [x, z + 3.6], () => {
          free.getWorldPosition(_rv);
          return Math.atan2(_rv.x - x, _rv.z - z) + PI;
        });
        RIDE.tw = Tw;
        toast('Tiens-toi bien!');
      },
    });
  };
  tower(
    -186,
    -62,
    36,
    8,
    'LA CHUTE LIBRE',
    { board: 6, len: 27 },
    (p, H) =>
      p < 6
        ? 1
        : p < 16
          ? 1 + ((p - 6) / 10) * (H - 4)
          : p < 19
            ? H - 3
            : p < 20.4
              ? Math.max(5, H - 3 - 0.5 * 19.6 * (p - 19) * (p - 19))
              : p < 22.5
                ? 5 - ((p - 20.4) / 2.1) * 4 + Math.sin((p - 20.4) * 7) * 0.6 * (22.5 - p)
                : 1,
    0xd32f2f,
  );
  tower(
    -150,
    -52,
    9,
    6,
    'SAUTE-GRENOUILLE',
    { board: 5, len: 22 },
    (p, H) => (p < 5 ? 1 : p < 19 ? 1 + Math.abs(Math.sin((p - 5) * 1.6)) * (H - 4) * Math.min(1, (p - 5) / 2) : 1),
    0x43a047,
  );
  /* ===== CHAISES VOLANTES ===== */
  {
    const C = { x: -134, z: -74 },
      pole = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.7, 9, 16), M(0x1565c0, 0.4));
    pole.position.set(C.x, 4.5, C.z);
    pole.castShadow = true;
    scene.add(pole);
    colliders.push({ x0: C.x - 0.7, x1: C.x + 0.7, z0: C.z - 0.7, z1: C.z + 0.7, h: 99 });
    const crown = new THREE.Group();
    crown.position.set(C.x, 8, C.z);
    scene.add(crown);
    const cr = new THREE.Mesh(
      new THREE.ConeGeometry(4.2, 1.6, 24),
      new THREE.MeshStandardMaterial({ map: stripeTex('#1565c0', '#ffeb3b'), roughness: 0.5 }),
    );
    cr.position.y = 0.8;
    crown.add(cr);
    const sw = [];
    for (let k = 0; k < 16; k++) {
      const a = (k / 16) * PI * 2,
        p1 = new THREE.Group();
      p1.position.set(Math.cos(a) * 3.6, 0, Math.sin(a) * 3.6);
      p1.rotation.y = -a;
      crown.add(p1);
      const p2 = new THREE.Group();
      p1.add(p2);
      for (const dz of [-0.25, 0.25]) {
        const ch = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 4.4, 4), M(0x9e9e9e, 0.3, 0.8));
        ch.position.set(0, -2.2, dz);
        p2.add(ch);
      }
      const st = new THREE.Mesh(
        new THREE.BoxGeometry(0.6, 0.1, 0.6),
        M([0xe53935, 0xfdd835, 0x43a047, 0x8e24aa][k % 4], 0.4),
      );
      st.position.y = -4.45;
      p2.add(st);
      const seat = new THREE.Object3D();
      seat.position.set(0, -4.2, 0);
      seat.rotation.y = PI / 2;
      p2.add(seat);
      sw.push({ p2, seat });
      if (k % 4 === 1) rider(seat, k);
    }
    box(11, 0.2, 11, 0x8d6e63, C.x, 0, C.z, { shadow: false, step: true });
    const SW = { crown, sw, ph: 0, C, om: 0 };
    PARK.swing = SW;
    mapLabels.push({ n: 'Chaises volantes', door: C });
    {
      const l = label('CHAISES VOLANTES', '#1565c0', '#ffeb3b', 5, 0.8);
      l.position.set(C.x, 2.6, C.z + 6.6);
      const p = box(0.12, 2.2, 0.12, 0x5d4037, C.x, 0, C.z + 6.5);
      propSign([l, p], [p]);
    }
    spots.push({
      x: C.x,
      z: C.z + 5.8,
      r: 2.4,
      where: -1,
      label: 'Monter dans les chaises volantes',
      act: () => {
        if (SW.ph > 5) return toast('Le manège tourne! Attends le prochain tour.');
        const free = sw.find(s => !s.seat.children.length);
        SW.ph = Math.min(SW.ph, 3.5);
        rideBoard('swing', free.seat, [C.x, C.z + 6], () => {
          free.seat.getWorldPosition(_rv);
          return Math.atan2(_rv.x - C.x, _rv.z - C.z) + PI;
        });
        toast("On s'envole!");
      },
    });
  }
  /* ===== JEUX : GAGNER DES TOUTOUS ===== */
  const kinds = ['panda', 'ours', 'lapin', 'licorne', 'chat'],
    kN = { panda: 'panda', ours: 'ourson', lapin: 'lapin', licorne: 'licorne', chat: 'chat' };
  const win = () => {
    const k = kinds[Math.floor(Math.random() * kinds.length)];
    PARK.toutous++;
    hold('toutou_' + k);
    kaching();
    toast(
      'BRAVO! Tu gagnes un toutou ' +
        kN[k] +
        '! (' +
        PARK.toutous +
        ' toutou' +
        (PARK.toutous > 1 ? 's' : '') +
        ' gagnés)',
    );
  };
  const booth = (x, z, name, col, fn) => {
    box(5, 1.1, 1.2, col, x, 0, z, { col: true });
    box(5.4, 0.2, 3.2, 0xffffff, x, 3.2, z - 1);
    for (const dx of [-2.6, 2.6]) box(0.15, 3.2, 0.15, 0xffffff, x + dx, 0, z + 0.5, { shadow: false });
    box(5, 3, 0.15, col, x, 0, z - 2.4, { col: true });
    const l = label(name, '#' + col.toString(16).padStart(6, '0'), '#ffffff', 4.8, 0.6);
    l.position.set(x, 3.6, z + 0.62);
    for (let k = 0; k < 6; k++) {
      const tt = toutouItem(kinds[k % 5]);
      tt.scale.setScalar(3.2);
      tt.position.set(x - 2.1 + k * 0.84, 2.75, z + 0.45);
      scene.add(tt);
    }
    spots.push({
      x,
      z: z + 1.6,
      r: 1.8,
      where: -1,
      label: name + ' (1 $)',
      act: () => {
        if (PV.money < 1) return toast('Il te faut 1 $.');
        PV.money -= 1;
        hud();
        fn();
      },
    });
  };
  {
    const bt = [];
    for (let k = 0; k < 5; k++)
      bt.push(
        box(0.25, 0.5, 0.25, [0x43a047, 0x1e88e5, 0xe53935][k % 3], -158.8 + k * 0.7, 1.1, -30, { shadow: false }),
      );
    booth(-158, -28, "LANCER D'ANNEAUX", 0xe53935, () => {
      const r = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.04, 6, 14), M(0xffeb3b, 0.4));
      r.rotation.x = PI / 2;
      scene.add(r);
      const p0 = PV.player.position.clone(),
        tgt = bt[Math.floor(Math.random() * 5)].position,
        ok = Math.random() < 0.45,
        t0 = PV.t;
      const step = () => {
        const u = Math.min(1, (PV.t - t0) / 0.9);
        r.position.lerpVectors(
          p0.clone().setY(1.5),
          tgt.clone().add(new THREE.Vector3(ok ? 0 : 0.5, ok ? 0.3 : 0.6, 0)),
          u,
        );
        r.position.y += Math.sin(u * PI) * 1.2;
        if (u < 1) requestAnimationFrame(step);
        else {
          setTimeout(() => scene.remove(r), 1500);
          ok ? win() : toast("L'anneau a rebondi… presque!");
        }
      };
      step();
    });
  }
  {
    const cans = [];
    [
      [0, 0],
      [0.5, 0],
      [1, 0],
      [0.25, 0.5],
      [0.75, 0.5],
      [0.5, 1],
    ].forEach(([dx, dy]) => cans.push(box(0.4, 0.48, 0.4, 0xb0bec5, -150.5 + dx, 1.1 + dy, -29.8, { shadow: false })));
    const home = cans.map(c => c.position.clone());
    booth(-150, -28, 'FAIS TOMBER LES CANNES', 0x1e88e5, () => {
      const ok = Math.random() < 0.4;
      tone(300, 0.1, 0, 'square', 0.06);
      setTimeout(() => {
        if (ok) {
          cans.forEach((c, k) => {
            c.position.y = 1.3;
            c.position.x += Math.random() * 1.6 - 0.8;
            c.position.z -= 0.5;
            c.rotation.z = Math.random() * 2;
          });
          noise(0.5, 600, 0.4);
          win();
          setTimeout(
            () =>
              cans.forEach((c, k) => {
                c.position.copy(home[k]);
                c.rotation.set(0, 0, 0);
              }),
            3000,
          );
        } else {
          cans[5].rotation.z = 0.4;
          toast('Il en reste debout… essaie encore!');
          setTimeout(() => (cans[5].rotation.z = 0), 1500);
        }
      }, 500);
    });
  }
  {
    const cx = -142,
      cz = -29;
    box(2.4, 0.9, 2.4, 0x8e24aa, cx, 0, cz, { col: true });
    const gl = new THREE.Mesh(
      new THREE.BoxGeometry(2.3, 2, 2.3),
      new THREE.MeshStandardMaterial({ color: 0xe1f5fe, transparent: true, opacity: 0.25, depthWrite: false }),
    );
    gl.position.set(cx, 1.9, cz);
    scene.add(gl);
    box(2.5, 0.4, 2.5, 0x8e24aa, cx, 2.9, cz);
    for (let k = 0; k < 14; k++) {
      const tt = toutouItem(kinds[k % 5]);
      tt.scale.setScalar(3);
      tt.position.set(cx - 0.8 + (k % 4) * 0.5, 1.05 + Math.floor(k / 4) * 0.15, cz - 0.7 + ((k * 7) % 5) * 0.35);
      tt.rotation.y = k;
      scene.add(tt);
    }
    const claw = new THREE.Group();
    const cb = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 1, 4), M(0x9e9e9e, 0.3, 0.8));
    cb.position.y = 0.5;
    claw.add(cb);
    for (let k = 0; k < 3; k++) {
      const f2 = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.25, 0.04), M(0xb0bec5, 0.3, 0.8));
      const a = (k / 3) * PI * 2;
      f2.position.set(Math.cos(a) * 0.08, -0.1, Math.sin(a) * 0.08);
      f2.rotation.z = 0.4 * Math.cos(a);
      f2.rotation.x = -0.4 * Math.sin(a);
      claw.add(f2);
    }
    claw.position.set(cx, 2.6, cz);
    scene.add(claw);
    {
      const l = label('PINCE À TOUTOUS (1 $)', '#8e24aa', '#ffffff', 2.6, 0.45);
      l.position.set(cx, 3.4, cz + 1.27);
    }
    spots.push({
      x: cx,
      z: cz + 1.9,
      r: 1.5,
      where: -1,
      label: 'Pince à toutous (1 $)',
      act: () => {
        if (PV.money < 1) return toast('Il te faut 1 $.');
        PV.money -= 1;
        hud();
        const ok = Math.random() < 0.35,
          t0 = PV.t,
          tx = cx - 0.6 + Math.random() * 1.2,
          tz = cz - 0.5 + Math.random() * 1;
        tone(500, 0.4, 0, 'square', 0.04);
        const step = () => {
          const u = (PV.t - t0) / 3;
          if (u < 0.33) {
            claw.position.x = cx + (tx - cx) * u * 3;
            claw.position.z = cz + (tz - cz) * u * 3;
          } else if (u < 0.6) claw.position.y = 2.6 - ((u - 0.33) / 0.27) * 1.3;
          else if (u < 1) claw.position.y = 1.3 + ((u - 0.6) / 0.4) * 1.3;
          if (u < 1) requestAnimationFrame(step);
          else {
            claw.position.set(cx, 2.6, cz);
            ok ? win() : toast('La pince a lâché le toutou… zut!');
          }
        };
        step();
      },
    });
  }
  {
    const l = label("JEUX D'ADRESSE · GAGNE DES TOUTOUS!", '#ff6f00', '#ffffff', 8, 0.8);
    l.position.set(-150, 4.6, -24.4);
  }
  mapLabels.push({ n: 'Jeux de toutous', door: { x: -150, z: -26 } });
  /* ===== KIOSQUES À BOUFFE ===== */
  for (const [x, z, n, col, menu] of [
    [
      -112,
      -17,
      'BARBE À PAPA',
      '#ec407a',
      [
        ['icecream', 'Barbe à papa (crème glacée)', 2],
        ['popsicle', 'Sucette géante', 2],
      ],
    ],
    [
      -88,
      -17,
      'POPCORN & SLUSH',
      '#ffa000',
      [
        ['chips', 'Popcorn', 2],
        ['slush', 'Slush', 2],
        ['soda', 'Boisson', 2],
      ],
    ],
    [
      -120,
      -90,
      'HOT-DOGS DU PARC',
      '#c62828',
      [
        ['hotdog', 'Hot-dog', 4],
        ['poutine', 'Poutine', 5],
        ['lemonade', 'Limonade', 2],
      ],
    ],
  ]) {
    const cc = parseInt(col.slice(1), 16);
    box(3, 1.1, 1.6, cc, x, 0, z, { col: true });
    box(3.6, 0.15, 2.4, 0xffffff, x, 2.6, z);
    for (const dx of [-1.5, 1.5]) box(0.12, 1.5, 0.12, 0xeeeeee, x + dx, 1.1, z);
    const l = label(n, col, '#ffffff', 3.4, 0.5);
    l.position.set(x, 3.05, z + 1.21);
    const v = person(cc, 0x263238, SKINS[Math.abs(x) % 5], 0x3b2a1a, x < -100, {});
    v.position.set(x, 0, z - 1.3);
    spots.push({
      x,
      z: z + 1.8,
      r: 1.5,
      where: -1,
      label: n.charAt(0) + n.slice(1).toLowerCase(),
      act: () =>
        panel(
          n,
          '<div class="gbtns">' +
            menu.map(([k, nm, p]) => `<button data-a="${k}"><b>${nm}</b> · ${p} $</button>`).join('') +
            '</div>',
          a => {
            const it = menu.find(m => m[0] === a);
            closeMenu();
            if (!it) return;
            if (PV.money < it[2]) return toast('Il te faut ' + it[2] + ' $.');
            PV.money -= it[2];
            hud();
            hold(a);
            toast('Miam!');
          },
        ),
    });
  }
  for (let k = 0; k < 4; k++) {
    const x = -130 + k * 7;
    box(2.2, 0.45, 0.6, 0x8d6e4a, x, 0, -19, { col: true });
    spots.push({
      x,
      z: -18,
      r: 1,
      where: -1,
      label: "S'asseoir sur le banc",
      act: () => setPose('sit', x, -19, 0, 'chair', [x, -17.8], 0.45),
    });
  }
  /* ===== PARADE DES MASCOTTES ===== */
  {
    const ms = ['panda', 'licorne', 'raton', 'grenouille'].map(k => mascot(k));
    ms.forEach((m, k) => {
      PARK.parade.push({ g: m, d: k * 4.5 });
      const sp = {
        x: 0,
        z: 0,
        r: 2.2,
        where: -1,
        label: 'Câlin à ' + m.userData.name,
        act: () => {
          if (PV.HUG || PV.driving) return;
          try {
            endEmote();
            standUp();
          } catch (e) {}
          PV.HUG = { m, t0: PV.t, dur: 3.6, p0: PV.player.position.clone() };
          toast(m.userData.name + ' te fait un gros câlin! 🤗');
          tone(660, 0.15, 0, 'triangle', 0.1);
          tone(880, 0.2, 0.15, 'triangle', 0.1);
          tone(523, 0.5, 0.6, 'sine', 0.06);
          tone(659, 0.6, 1.1, 'sine', 0.05);
        },
      };
      spots.push(sp);
      PARK.mascSpots.push(sp);
    });
    const fl = new THREE.Group();
    const base = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1, 5), M(0x8e24aa, 0.4));
    base.position.y = 0.8;
    fl.add(base);
    for (const z of [-1.7, 1.7])
      for (const x of [-1.3, 1.3]) {
        const w = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.4, 0.25, 12), M(0x212121, 0.6));
        w.rotation.z = PI / 2;
        w.position.set(x, 0.4, z);
        fl.add(w);
      }
    const cake = new THREE.Mesh(new THREE.CylinderGeometry(1, 1.1, 1, 20), M(0xf8bbd0, 0.5));
    cake.position.set(0, 1.8, -0.8);
    fl.add(cake);
    const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.7), emit(0xffeb3b));
    star.position.set(0, 3.4, -0.8);
    fl.add(star);
    for (let k = 0; k < 8; k++) {
      const b = new THREE.Mesh(
        new THREE.SphereGeometry(0.3, 10, 8),
        M([0xff4081, 0x40c4ff, 0xffeb3b, 0x69f0ae][k % 4], 0.3),
      );
      b.position.set((k % 2 ? 1 : -1) * 1.1, 2.6 + Math.floor(k / 2) * 0.3, 1.6 - Math.floor(k / 2) * 0.9);
      fl.add(b);
      const st = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.005, 1.2, 3), M(0xffffff, 0.5));
      st.position.set(b.position.x, 1.9 + Math.floor(k / 2) * 0.3, b.position.z);
      fl.add(st);
    }
    {
      const l = label('PARADE FANTASIA', '#8e24aa', '#ffffff', 2.4, 0.45, fl);
      l.position.set(1.32, 0.8, 0);
      l.rotation.y = PI / 2;
      const l2 = label('PARADE FANTASIA', '#8e24aa', '#ffffff', 2.4, 0.45, fl);
      l2.position.set(-1.32, 0.8, 0);
      l2.rotation.y = -PI / 2;
    }
    fl.traverse(o => {
      if (o.isMesh) o.castShadow = true;
    });
    scene.add(fl);
    PARK.parade.push({ g: fl, d: -7, float: true, star });
    for (let k = 0; k < 3; k++) {
      const p = person([0xff4081, 0x40c4ff, 0xffeb3b][k], 0xffffff, SKINS[k + 1], 0x3b2a1a, k !== 1);
      PARK.parade.push({ g: p, d: 20 + k * 1.6, dancer: true, lat: (k - 1) * 1.4 });
    }
    mapLabels.push({ n: 'Parade', door: { x: -104, z: -60 } });
    PARK.parade.forEach(m => {
      m.g.position.set(-104, 0, -40 - m.d * 0.5);
    });
    /* « Câlin à … » suit sa mascotte : sans ça, le spot restait à (0,0), au centre-ville, tant qu'on n'avait pas vu le parc */
    PARK.mascSpots.forEach((sp, k) => {
      const g = PARK.parade[k].g;
      sp.x = g.position.x;
      sp.z = g.position.z;
    });
  }
  /* visiteurs */
  for (let k = 0; k < 10; k++) {
    const g = person(
      [0xe53935, 0x43a047, 0xfdd835, 0x1e88e5, 0x8e24aa, 0xff7043][k % 6],
      [0x2c3e50, 0x5b7fa6, 0x1b1b1b, 0xd2b48c][k % 4],
      SKINS[(k * 3) % 5],
      [0x3b2a1a, 0x111111, 0x8a5a2b, 0xc9a55a][k % 4],
      k % 2 === 1,
    );
    const L = [
      [false, -104 + (k % 2 ? 1.5 : -1.5), -58, 34],
      [true, -95 + (k % 2 ? 1.2 : -1.2), -133, 28],
      [false, -162 + (k % 2 ? 1.5 : -1.5), -58, 34],
      [true, -22 + (k % 2 ? 1.2 : -1.2), -133, 28],
    ][k % 4];
    npcs.push({
      g,
      mode: 'walk',
      beach: true,
      alongX: L[0],
      fix: L[1],
      c: L[2],
      lim: L[3],
      p: L[2] + (Math.random() - 0.5) * L[3],
      dir: k % 2 ? 1 : -1,
      sp: 0.9 + Math.random() * 0.5,
    });
  }
  PV.curWhere = cw;
}
export function updatePark(dt) {
  const P = PV.player.position;
  const near = PV.inside < 0 && P.x < -60 && P.x > -230 && P.z < 10 && P.z > -170;
  /* montagne russe */
  const C = PARK.coaster;
  if (C && (near || (RIDE && RIDE.kind === 'coaster'))) {
    if (C.state === 'dwell') {
      C.dw -= dt;
      if (C.dw <= 0) {
        C.state = 'run';
        C.v = 2;
        C.lap = C.s;
      }
    } else {
      const s = ((C.s % C.L) + C.L) % C.L,
        i = Math.floor((s / C.L) * C.N) % C.N,
        p = C.P[i],
        lx = p.x - C.O.x,
        lz = p.z - C.O.z,
        lift = lx > -4 && lx < 21.5 && lz > 14;
      const stn = (lz > 14 && lx < -4) || (lx < -28 && lz > 8);
      const fr = Math.max(0.4, 1 - ((C.s - C.lap) / C.L) * 0.6);
      let v = lift ? 4 : stn ? 4 : Math.max(5, (Math.sqrt(2 * 9.81 * Math.max(0, 20.6 - p.y)) * 0.92 + 2) * fr);
      const rem = C.lap + C.L - C.s;
      if (rem < 10) v = Math.min(v, 1 + rem * 0.7);
      C.v += (v - C.v) * Math.min(1, dt * 3);
      C.s += C.v * dt;
      if (lift && Math.random() < dt * 6 && RIDE && RIDE.kind === 'coaster') noise(0.04, 900, 0.12);
      if (!lift && p.y > 17.5 && !C.scr && RIDE && RIDE.kind === 'coaster') {
        C.scr = 1;
        scream();
      }
      if (rem <= 0.05) {
        C.s = C.lap + C.L;
        C.s = ((C.s % C.L) + C.L) % C.L;
        C.state = 'dwell';
        C.dw = 7;
        C.scr = 0;
        if (RIDE && RIDE.kind === 'coaster') rideEnd('Quelle descente! On recommence?');
      }
    }
    C.place();
    if (RIDE && RIDE.kind === 'coaster') {
      const A = PV.player.userData.arms;
      A[0].rotation.x = -2.8;
      A[1].rotation.x = -2.8;
    }
  }
  /* grande roue */
  const W = PARK.wheel;
  if (W && (near || RIDE)) {
    W.a += dt * ((PI * 2) / 50);
    W.place();
    /* DEL : vagues de couleur sur la jante, pulsation qui monte le long des rayons */
    W.lp.forEach((q, k) => {
      if (q[4]) W.col.setHSL((q[3] * 2 + PV.t * 0.15) % 1, 1, 0.55 + 0.25 * Math.sin(q[3] * 60 - PV.t * 4));
      else W.col.setHSL((PV.t * 0.1 + 0.5) % 1, 1, Math.max(0.15, Math.sin(q[3] * 6 - PV.t * 3) * 0.6));
      W.lights.setColorAt(k, W.col);
    });
    W.lights.instanceColor.needsUpdate = true;
    if (RIDE && RIDE.kind === 'wheel' && W.a - W.rideA > PI * 2 - 0.02) rideEnd('Quelle belle vue! Bravo.');
  }
  /* carrousel */
  const Cr = PARK.caro;
  if (Cr && near) {
    Cr.a += dt * 0.55;
    Cr.top.rotation.y = Cr.a;
    Cr.horses.forEach(H => {
      H.piv.position.y = 1.4 + Math.sin(PV.t * 2 + H.ph) * 0.35;
    });
    if (RIDE && RIDE.kind === 'caro' && PV.t - Cr.rideT > 30) rideEnd("Merci d'avoir fait un tour de carrousel!");
    const dc = Math.hypot(P.x - Cr.C.x, P.z - Cr.C.z);
    if (dc < 22 && PV.t > PARK.musT) {
      PARK.musT = PV.t + 3.4;
      const v = 0.05 * (1 - dc / 22);
      [523, 659, 784, 659, 587, 698, 880, 698].forEach((n, k) => tone(n, 0.32, k * 0.42, 'triangle', v));
    }
  }
  /* tours */
  for (const Tw of PARK.towers) {
    if (!near && !(RIDE && RIDE.tw === Tw)) continue;
    Tw.ph += dt;
    if (Tw.ph > Tw.cyc.len) {
      Tw.ph = 0;
      Tw.sc = 0;
    }
    Tw.car.position.y = Tw.prof(Tw.ph, Tw.H);
    if (RIDE && RIDE.tw === Tw) {
      if (Tw.name === 'LA CHUTE LIBRE' && Tw.ph > 19 && !Tw.sc) {
        Tw.sc = 1;
        scream();
        noise(1.2, 300, 0.4);
      }
      if (Tw.ph > Tw.cyc.len - 2.5)
        rideEnd(Tw.name === 'LA CHUTE LIBRE' ? 'AAAAH! Ton cœur bat encore?' : 'Hop hop hop! Trop drôle!');
    }
  }
  /* chaises volantes */
  const SW = PARK.swing;
  if (SW && (near || (RIDE && RIDE.kind === 'swing'))) {
    SW.ph += dt;
    if (SW.ph > 32) SW.ph = 0;
    const p = SW.ph,
      om = p < 6 ? 0 : p < 12 ? ((p - 6) / 6) * 1.5 : p < 24 ? 1.5 : p < 30 ? ((30 - p) / 6) * 1.5 : 0;
    SW.om = om;
    SW.crown.rotation.y += om * dt;
    SW.crown.position.y = 8 + Math.min(1, om / 1.5) * 2;
    SW.crown.rotation.x = (Math.sin(PV.t * 0.7) * 0.08 * om) / 1.5;
    const th = Math.min(1.05, Math.atan((om * om * 5.5) / 9.81));
    SW.sw.forEach(s => (s.p2.rotation.z = th));
    if (RIDE && RIDE.kind === 'swing' && p > 30.5) rideEnd('Quel vol! Wiii!');
  }
  /* parade */
  if (near && PARK.route) {
    if (!PV.HUG) PARK.paradeS += dt * 1.2;
    const Rt = PARK.route,
      segs = [];
    let tot = 0;
    for (let k = 0; k < Rt.length; k++) {
      const a = Rt[k],
        b = Rt[(k + 1) % Rt.length],
        l = Math.hypot(b[0] - a[0], b[1] - a[1]);
      segs.push([a, b, l, tot]);
      tot += l;
    }
    const at = d => {
      d = ((d % tot) + tot) % tot;
      for (const [a, b, l, s0] of segs)
        if (d <= s0 + l) {
          const u = (d - s0) / l;
          return [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, Math.atan2(b[0] - a[0], b[1] - a[1])];
        }
      return [Rt[0][0], Rt[0][1], 0];
    };
    PARK.parade.forEach((m, k) => {
      const [x, z, h] = at(PARK.paradeS - m.d);
      const lx = Math.cos(h) * (m.lat || 0),
        lz = -Math.sin(h) * (m.lat || 0);
      m.g.position.set(x + lx, 0, z + lz);
      m.g.rotation.y = h;
      if (m.float) {
        m.star.rotation.y += dt * 2;
        floatBump(m.g, x, z, h);
      } else if (m.dancer) {
        walkAnim(m.g, PV.t * 7 + k, 0.5);
        mascBump(m.g, x + lx, z + lz);
        m.g.userData.arms.forEach((a, j) => (a.rotation.x = -2.6 + Math.sin(PV.t * 6 + j * PI) * 0.5));
      } else {
        const u = m.g.userData;
        u.legs[0].rotation.x = Math.sin(PV.t * 5 + k) * 0.5;
        u.legs[1].rotation.x = -Math.sin(PV.t * 5 + k) * 0.5;
        u.arms[0].rotation.z = -2.4 + Math.sin(PV.t * 4 + k) * 0.4;
        u.arms[1].rotation.z = 0.3 + Math.sin(PV.t * 2 + k) * 0.2;
        u.head.rotation.z = Math.sin(PV.t * 2 + k) * 0.12;
        m.g.position.y = Math.abs(Math.sin(PV.t * 5 + k)) * 0.08;
        const sp = PARK.mascSpots[k];
        if (sp) {
          sp.x = x;
          sp.z = z;
        }
        if (PV.HUG && PV.HUG.m === m.g) mascHug(m.g, x, z, dt);
        else mascBump(m.g, x, z);
      }
    });
    const [px, pz] = at(PARK.paradeS);
    const dp = Math.hypot(P.x - px, P.z - pz);
    if (dp < 25 && PV.t > (PARK.parT || 0)) {
      PARK.parT = PV.t + 2.6;
      const v = 0.06 * (1 - dp / 25);
      [392, 392, 523, 659, 523, 659, 784, 659].forEach((n, k) => tone(n, 0.25, k * 0.3, 'square', v * 0.6));
      for (let k = 0; k < 4; k++) noise(0.05, 90, 0.25 * v * 10 * 0.3);
    }
  }
}

export function init() {
  _rv = new THREE.Vector3();
  _rq = new THREE.Quaternion();
  _ro = new THREE.Vector3();
  addEventListener('DOMContentLoaded', () => {});
  setTimeout(() => {
    const b = document.getElementById('rideExit');
    if (b)
      b.onclick = e => {
        e.stopPropagation();
        if (RIDE) {
          const k = RIDE.kind;
          rideEnd('Tu as quitté le manège.');
          if (k === 'dark' && PARK.dark) {
            const D = PARK.dark;
            if (D.state === 'run') {
              D.state = 'dwell';
              D.s = 0;
              D.dw = 5;
            }
          }
        }
      };
  }, 0);
}
