import * as THREE from 'three';
import { PV } from '../core/state.js';
import { kaching, noise, tone } from '../audio.js';
import { SKINS, person } from '../characters.js';
import { PI, scene } from '../core/engine.js';
import { M, box, checker, colliders, emit, label } from '../core/textures.js';
import { roomLight } from '../core/perf.js';
import { propPole, propSign } from '../world/props.js';
import { placeBld, shell } from './buildings.js';
import { B, spots } from './city.js';
import { RIDE, rideBoard, rideEnd, rider, scream } from './fantasia.js';
import { stripeTex } from './industrie.js';
import { queueLine } from './fantasia2.js';
import { mapLabels } from './zoo.js';
import { hold } from '../player/eat.js';
import { setPose, standUp } from '../player/player.js';
import { hud, toast } from '../ui/hud.js';

/* ---------- PARC FANTASIA : nouvelles attractions dans les espaces vides ----------
   La Pieuvre (bras qui montent et descendent, nacelles qui tournent), les Montgolfières (manège doux qui s'élève),
   la glissade géante La Vague (4 couloirs, sacs de jute), le Manoir hanté (parcours intérieur à pied),
   le testeur de force (maillet, toutou si la cloche sonne), bancs et lampadaires. */
export const FUN = { pieuvre: null, balloons: null, slide: null, force: null, manor: -1 };
let _v = null,
  _w = null,
  _l = null,
  _yUp = null,
  _blk = null;

/* clôture ronde (poteaux + 2 lisses), solide, avec un portillon fermé du côté `gate` (angle, 0 = +x) */
function ringFence(cx, cz, r, gate) {
  const n = 22,
    pm = M(0xeceff1, 0.4, 0.5),
    rm = M(0xffc107, 0.4);
  for (let k = 0; k < n; k++) {
    const a0 = (k / n) * PI * 2,
      a1 = ((k + 1) / n) * PI * 2,
      x0 = cx + Math.cos(a0) * r,
      z0 = cz + Math.sin(a0) * r,
      x1 = cx + Math.cos(a1) * r,
      z1 = cz + Math.sin(a1) * r,
      L = Math.hypot(x1 - x0, z1 - z0),
      mid = (a0 + a1) / 2,
      isGate = Math.abs(Math.atan2(Math.sin(mid - gate), Math.cos(mid - gate))) < PI / n;
    const p = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 1.1, 6), pm);
    p.position.set(x0, 0.55, z0);
    scene.add(p);
    for (const y of [0.5, 1.0]) {
      const rl = new THREE.Mesh(new THREE.BoxGeometry(L, 0.07, 0.07), isGate ? M(0xe53935, 0.4) : rm);
      rl.position.set((x0 + x1) / 2, y, (z0 + z1) / 2);
      rl.rotation.y = -Math.atan2(z1 - z0, x1 - x0);
      scene.add(rl);
    }
    /* AABB de la corde, amincie vers l'intérieur pour ne pas gruger le passage */
    const t = 0.15;
    colliders.push({
      x0: Math.min(x0, x1) - t,
      x1: Math.max(x0, x1) + t,
      z0: Math.min(z0, z1) - t,
      z1: Math.max(z0, z1) + t,
      h: 99,
    });
  }
}
/* allée (même dalle que les chemins du parc) */
function path(ax, az, bx, bz, w) {
  const L = Math.hypot(bx - ax, bz - az),
    hor = Math.abs(bx - ax) > Math.abs(bz - az);
  box(hor ? L : w, 0.05, hor ? w : L, 0, (ax + bx) / 2, -0.004, (az + bz) / 2, {
    mat: M(0xffe0b2, 0.95),
    shadow: false,
  });
}
/* banc de parc assoyable (rot = direction du regard) */
function parkBench(x, z, rot) {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  g.rotation.y = rot;
  scene.add(g);
  const wd = M(0x8d6e4a, 0.8),
    fe = M(0x263238, 0.5, 0.6);
  const seat = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.08, 0.5), wd);
  seat.position.set(0, 0.45, 0);
  g.add(seat);
  const back = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.45, 0.06), wd);
  back.position.set(0, 0.78, -0.26);
  back.rotation.x = -0.12;
  g.add(back);
  for (const s of [-0.85, 0.85]) {
    const lg = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.45, 0.5), fe);
    lg.position.set(s, 0.22, 0);
    g.add(lg);
  }
  const c = Math.abs(Math.cos(rot)),
    s = Math.abs(Math.sin(rot));
  colliders.push({
    x0: x - c * 0.95 - s * 0.3,
    x1: x + c * 0.95 + s * 0.3,
    z0: z - s * 0.95 - c * 0.3,
    z1: z + s * 0.95 + c * 0.3,
    h: 0.5,
  });
  const fx = Math.sin(rot),
    fz = Math.cos(rot);
  for (const o of [-0.45, 0.45]) {
    const sx = x + Math.cos(rot) * o,
      sz = z - Math.sin(rot) * o;
    spots.push({
      x: sx + fx * 0.6,
      z: sz + fz * 0.6,
      r: 0.8,
      where: -1,
      label: "S'asseoir sur le banc",
      act: () => setPose('sit', sx, sz, rot, 'chair', [sx + fx * 0.9, sz + fz * 0.9], 0.49),
    });
  }
}
function lamp(x, z) {
  const head = new THREE.Group();
  const b = new THREE.Mesh(new THREE.SphereGeometry(0.28, 10, 8), emit(0xfff3c4));
  b.position.y = 3.6;
  head.add(b);
  const cap = new THREE.Mesh(new THREE.ConeGeometry(0.35, 0.25, 8), M(0x263238, 0.5, 0.6));
  cap.position.y = 3.95;
  head.add(cap);
  propPole(x, z, 3.5, 0x263238, head);
}
function sign(text, bg, fg, x, z, rot, w = 4.6) {
  const l = label(text, bg, fg, w, 0.75);
  l.position.set(x, 2.7, z);
  l.rotation.y = rot;
  const l2 = label(text, bg, fg, w, 0.75);
  l2.position.set(x - Math.sin(rot) * 0.02, 2.7, z - Math.cos(rot) * 0.02);
  l2.rotation.y = rot + PI;
  const p = box(0.12, 2.35, 0.12, 0x5d4037, x, 0, z);
  propSign([l, l2, p], [p]);
}
function riderCam(seat, C, out, back, up) {
  /* caméra liée à la nacelle : `out` = recul vers l'extérieur (négatif = vers le centre), regard de l'autre côté */
  return () => {
    seat.getWorldPosition(_v);
    let ux = _v.x - C.x,
      uz = _v.z - C.z;
    const d = Math.hypot(ux, uz) || 1;
    ux /= d;
    uz /= d;
    return {
      p: _w.set(_v.x + ux * out, _v.y + up, _v.z + uz * out),
      l: _l.set(_v.x - ux * back, _v.y + (out > 0 ? 0.4 : -0.8), _v.z - uz * back),
    };
  };
}

/* ===== LA PIEUVRE ===== */
function buildPieuvre() {
  const C = { x: -193, z: -78 },
    HUB_Y = 4.4,
    ARM = 6.6,
    REST = -0.38;
  const base = new THREE.Mesh(
    new THREE.CylinderGeometry(8.4, 8.6, 0.3, 36),
    new THREE.MeshStandardMaterial({ map: stripeTex('#5c6bc0', '#7986cb'), roughness: 0.6 }),
  );
  base.position.set(C.x, 0.15, C.z);
  base.receiveShadow = true;
  scene.add(base);
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 1.1, HUB_Y, 14), M(0x7b1fa2, 0.4));
  hub.position.set(C.x, HUB_Y / 2, C.z);
  hub.castShadow = true;
  scene.add(hub);
  colliders.push({ x0: C.x - 1.1, x1: C.x + 1.1, z0: C.z - 1.1, z1: C.z + 1.1, h: 99 });
  ringFence(C.x, C.z, 9.6, 0);
  const rot = new THREE.Group();
  rot.position.set(C.x, HUB_Y, C.z);
  rot.userData.ride = 1;
  scene.add(rot);
  /* tête de la pieuvre : dôme violet avec yeux */
  const head = new THREE.Mesh(new THREE.SphereGeometry(1.5, 18, 12), M(0x8e24aa, 0.35));
  head.scale.set(1, 1.15, 1);
  head.position.y = 1.3;
  rot.add(head);
  for (const s of [-1, 1]) {
    const e = new THREE.Mesh(new THREE.SphereGeometry(0.36, 12, 8), M(0xffffff, 0.3));
    e.position.set(1.25, 1.55, s * 0.55);
    rot.add(e);
    const pu = new THREE.Mesh(new THREE.SphereGeometry(0.18, 10, 8), M(0x111111, 0.3));
    pu.position.set(1.55, 1.55, s * 0.55);
    rot.add(pu);
  }
  const armM = M(0x9c27b0, 0.4),
    cols = [0xe53935, 0xfdd835, 0x1e88e5, 0x43a047, 0xff7043, 0x00acc1];
  const arms = [];
  for (let k = 0; k < 6; k++) {
    const yaw = new THREE.Group();
    yaw.rotation.y = (k / 6) * PI * 2;
    rot.add(yaw);
    const hinge = new THREE.Group();
    hinge.position.x = 0.9;
    hinge.rotation.z = REST;
    yaw.add(hinge);
    /* tentacule : bras effilé avec ventouses */
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.32, ARM, 8), armM);
    arm.rotation.z = -PI / 2;
    arm.position.x = ARM / 2;
    arm.castShadow = true;
    hinge.add(arm);
    for (let s = 1; s < 5; s++) {
      const su = new THREE.Mesh(new THREE.SphereGeometry(0.13, 6, 5), M(0xf8bbd0, 0.5));
      su.position.set(s * 1.3, -0.24, 0);
      hinge.add(su);
    }
    const hang = new THREE.Group();
    hang.position.x = ARM;
    hinge.add(hang);
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 1.3, 6), M(0x90a4ae, 0.3, 0.8));
    rod.position.y = -0.65;
    hang.add(rod);
    const car = new THREE.Group();
    car.position.y = -1.6;
    hang.add(car);
    const cm = M(cols[k], 0.35);
    const tub = new THREE.Mesh(
      new THREE.CylinderGeometry(1.05, 0.95, 0.7, 18, 1, true),
      new THREE.MeshStandardMaterial({ color: cm.color, roughness: 0.35, side: THREE.DoubleSide }),
    );
    tub.position.y = 0.35;
    car.add(tub);
    const fl = new THREE.Mesh(new THREE.CircleGeometry(0.95, 18), M(0x37474f, 0.6));
    fl.rotation.x = -PI / 2;
    fl.position.y = 0.04;
    car.add(fl);
    const bench = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.4, 0.5), M(0xfafafa, 0.5));
    bench.position.set(0, 0.25, -0.35);
    car.add(bench);
    const bk = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.7, 0.12), cm);
    bk.position.set(0, 0.75, -0.62);
    car.add(bk);
    const bar = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.04, 6, 14, PI), M(0xffd54f, 0.3, 0.6));
    bar.position.set(0, 0.75, 0.05);
    bar.rotation.x = -PI / 2 + 0.4;
    car.add(bar);
    const seats = [];
    for (const sx of [-0.38, 0.38]) {
      const seat = new THREE.Object3D();
      seat.position.set(sx, 0.57, -0.3);
      car.add(seat);
      seats.push(seat);
    }
    if (k % 2 === 0) rider(seats[k % 4 === 0 ? 0 : 1], k + 3);
    arms.push({ hinge, hang, car, seats, spin: (k % 2 ? 1 : -1) * (1.2 + k * 0.12) });
  }
  sign('LA PIEUVRE', '#7b1fa2', '#ffeb3b', C.x + 10.6, C.z - 2.4, PI / 2);
  const PU = { C, rot, arms, ph: 0, HUB_Y, REST };
  FUN.pieuvre = PU;
  mapLabels.push({ n: 'La Pieuvre', door: { x: C.x + 10.5, z: C.z } });
  /* file d'attente le long de la clôture, entrée à l'est sur la petite allée */
  path(-177, C.z + 2.7, -164, C.z + 2.7, 2.6);
  const s0 = {
    x: C.x + 10.4,
    z: C.z + 0.4,
    r: 1.6,
    where: -1,
    label: 'Embarquer : LA PIEUVRE',
    act: () => {
      if (PU.ph > 5) return toast('La Pieuvre tourne! Attends le prochain départ.');
      let best = null,
        bd = 1e9;
      for (const a of arms)
        for (const s of a.seats) {
          if (s.children.length) continue;
          s.getWorldPosition(_v);
          const d = Math.hypot(_v.x - PV.player.position.x, _v.z - PV.player.position.z);
          if (d < bd) {
            bd = d;
            best = s;
          }
        }
      if (!best) return toast('Toutes les nacelles sont pleines!');
      PU.ph = Math.min(PU.ph, 3);
      rideBoard('pieuvre', best, [C.x + 11.5, C.z - 1.3], null);
      RIDE.camFn = riderCam(best, C, 5.2, 2, 2.3);
      PV.snap = true;
      toast('Accroche-toi aux tentacules!');
    },
  };
  spots.push(s0);
  /* embarquement aussi à l'entrée de la file (sur l'allée) : les gens dans la file bloquent les couloirs */
  queueLine(C.x + 9.2, C.z + 0.4, PI / 2, '', s0, -1);
}
function updatePieuvre(dt, near) {
  const PU = FUN.pieuvre,
    on = RIDE && RIDE.kind === 'pieuvre';
  if (!PU || !(near || on)) return;
  PU.ph += dt;
  if (PU.ph > 34) PU.ph = 0;
  const p = PU.ph,
    f = p < 5 ? 0 : p < 9 ? (p - 5) / 4 : p < 27 ? 1 : p < 31 ? (31 - p) / 4 : 0,
    e = f * f * (3 - 2 * f);
  PU.rot.rotation.y += dt * 1.05 * e;
  PU.arms.forEach((a, k) => {
    const want = 0.06 + 0.33 * Math.sin(p * 1.15 + (k * PI * 2) / 3);
    a.hinge.rotation.z = PU.REST + (want - PU.REST) * e;
    a.hang.rotation.z = -a.hinge.rotation.z;
    a.car.rotation.y += dt * a.spin * e;
  });
  if (on) {
    RIDE.seat.getWorldPosition(_v);
    if (e > 0.9 && _v.y > 4.6 && !PU.sc) {
      PU.sc = 1;
      scream();
    }
    if (_v.y < 3) PU.sc = 0;
    if (p > 31.5) rideEnd('Wow! Les tentacules de la Pieuvre!');
  }
}

/* ===== LES MONTGOLFIÈRES ===== */
function buildBalloons() {
  const C = { x: -149.5, z: -78 },
    R = 5;
  const base = new THREE.Mesh(new THREE.CylinderGeometry(7, 7.2, 0.2, 32), M(0x81d4fa, 0.6));
  base.position.set(C.x, 0.1, C.z);
  base.receiveShadow = true;
  scene.add(base);
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.6, 10, 12), M(0xfafafa, 0.4, 0.3));
  mast.position.set(C.x, 5, C.z);
  mast.castShadow = true;
  scene.add(mast);
  colliders.push({ x0: C.x - 0.7, x1: C.x + 0.7, z0: C.z - 0.7, z1: C.z + 0.7, h: 99 });
  const GA = -PI / 2 + 0.5,
    gx = C.x + Math.cos(GA) * 8,
    gz = C.z + Math.sin(GA) * 8;
  ringFence(C.x, C.z, 8, GA);
  const rot = new THREE.Group();
  rot.position.set(C.x, 0, C.z);
  rot.userData.ride = 1;
  scene.add(rot);
  /* couronne : soleil souriant au sommet */
  const sun = new THREE.Mesh(new THREE.SphereGeometry(1.1, 16, 12), M(0xffca28, 0.35));
  sun.position.y = 10.6;
  rot.add(sun);
  for (let k = 0; k < 10; k++) {
    const ray = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.8, 6), M(0xffa000, 0.4));
    const a = (k / 10) * PI * 2;
    ray.position.set(Math.cos(a) * 1.45, 10.6, Math.sin(a) * 1.45);
    ray.rotation.z = -PI / 2;
    ray.rotation.y = -a;
    rot.add(ray);
  }
  const pairs = [
    ['#e53935', '#ffeb3b'],
    ['#1e88e5', '#ffffff'],
    ['#43a047', '#ffeb3b'],
    ['#8e24aa', '#ff80ab'],
    ['#ff7043', '#ffffff'],
    ['#00acc1', '#fff59d'],
  ];
  const cars = [];
  const cable = M(0x455a64, 0.4, 0.6);
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * PI * 2,
      g = new THREE.Group();
    g.position.set(Math.cos(a) * R, 0.3, Math.sin(a) * R);
    g.rotation.y = PI / 2 - a; /* +z local vers l'extérieur */
    rot.add(g);
    const wick = M(0xa1887f, 0.9);
    const bsk = new THREE.Mesh(
      new THREE.CylinderGeometry(0.85, 0.75, 0.9, 14, 1, true),
      new THREE.MeshStandardMaterial({ color: wick.color, roughness: 0.9, side: THREE.DoubleSide }),
    );
    bsk.position.y = 0.45;
    g.add(bsk);
    const fl = new THREE.Mesh(new THREE.CircleGeometry(0.75, 14), M(0x6d4c41, 0.9));
    fl.rotation.x = -PI / 2;
    fl.position.y = 0.04;
    g.add(fl);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.85, 0.06, 6, 18), M(0x5d4037, 0.8));
    rim.rotation.x = -PI / 2;
    rim.position.y = 0.9;
    g.add(rim);
    const bench = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.4, 0.35), M(0x795548, 0.8));
    bench.position.set(0, 0.2, -0.4);
    g.add(bench);
    for (let r = 0; r < 4; r++) {
      const ra = (r / 4) * PI * 2 + PI / 4,
        rp = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 2.2, 4), cable);
      rp.position.set(Math.cos(ra) * 0.75, 2, Math.sin(ra) * 0.75);
      g.add(rp);
    }
    const tx = stripeTex(...pairs[k]);
    tx.center.set(0.5, 0.5);
    tx.rotation = PI / 2;
    tx.repeat.set(1, 2);
    const bal = new THREE.Mesh(
      new THREE.SphereGeometry(1.4, 16, 12),
      new THREE.MeshStandardMaterial({ map: tx, roughness: 0.55 }),
    );
    bal.scale.set(1, 1.2, 1);
    bal.position.y = 4.4;
    bal.castShadow = true;
    g.add(bal);
    const nk = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.4, 0.6, 12), bal.material);
    nk.position.y = 2.95;
    g.add(nk);
    /* bras qui relie la nacelle au mât (orienté à chaque image) */
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 1, 6), M(0xb0bec5, 0.3, 0.7));
    rot.add(arm);
    const seats = [];
    for (const sx of [-0.3, 0.3]) {
      const seat = new THREE.Object3D();
      seat.position.set(sx, 0.52, -0.38);
      g.add(seat);
      seats.push(seat);
    }
    if (k % 3 === 1) rider(seats[0], k + 7);
    cars.push({ g, arm, a, seats });
  }
  sign('LES MONTGOLFIÈRES', '#0288d1', '#ffffff', gx + 2.6, gz - 3.4, PI);
  /* file d'attente du portillon jusqu'à l'allée nord */
  queueLine(gx, gz - 0.9, PI, '', null);
  const BL = { C, R, rot, cars, ph: 0 };
  FUN.balloons = BL;
  placeBalloonArms(BL, 0);
  mapLabels.push({ n: 'Les Montgolfières', door: { x: gx, z: gz - 4 } });
  const s0 = {
    x: gx,
    z: gz - 1.1,
    r: 1.6,
    where: -1,
    label: 'Embarquer : LES MONTGOLFIÈRES',
    act: () => {
      if (BL.ph > 5) return toast('Les montgolfières sont dans les airs! Attends le prochain départ.');
      let best = null,
        bd = 1e9;
      for (const c of cars)
        for (const s of c.seats) {
          if (s.children.length) continue;
          s.getWorldPosition(_v);
          const d = Math.hypot(_v.x - PV.player.position.x, _v.z - PV.player.position.z);
          if (d < bd) {
            bd = d;
            best = s;
          }
        }
      if (!best) return toast('Toutes les nacelles sont pleines!');
      BL.ph = Math.min(BL.ph, 3);
      rideBoard('balloons', best, [gx + 1.5, gz - 1.6], null);
      /* caméra derrière soi, vers le centre : on regarde le parc par-dessus la nacelle */
      RIDE.camFn = riderCam(best, C, -3, -7, 1.9);
      PV.snap = true;
      toast('Envole-toi en montgolfière!');
    },
  };
  spots.push(s0);
}
function placeBalloonArms(BL, lift) {
  for (const c of BL.cars) {
    c.g.position.y = 0.3 + lift * 3.6;
    /* bras du mât (y 8.5) jusqu'au col du ballon, dans le repère du rotor */
    const bx = c.g.position.x * 0.78,
      bz = c.g.position.z * 0.78,
      by = c.g.position.y + 3.2,
      ty = 8.5;
    _v.set(bx, by - ty, bz);
    const L = _v.length();
    c.arm.position.set(bx / 2, (by + ty) / 2, bz / 2);
    c.arm.scale.set(1, L, 1);
    c.arm.quaternion.setFromUnitVectors(_yUp, _v.multiplyScalar(1 / L));
  }
}
function updateBalloons(dt, near) {
  const BL = FUN.balloons,
    on = RIDE && RIDE.kind === 'balloons';
  if (!BL || !(near || on)) return;
  BL.ph += dt;
  if (BL.ph > 32) BL.ph = 0;
  const p = BL.ph,
    f = p < 5 ? 0 : p < 11 ? (p - 5) / 6 : p < 24 ? 1 : p < 30 ? (30 - p) / 6 : 0,
    e = f * f * (3 - 2 * f);
  BL.rot.rotation.y += dt * 0.55 * Math.min(1, e * 1.6);
  placeBalloonArms(BL, e);
  BL.cars.forEach((c, k) => (c.g.position.y += e * 0.25 * Math.sin(p * 1.3 + k)));
  if (on && p > 30.5) rideEnd('Quelle belle vue sur le parc!');
}

/* ===== GLISSADE GÉANTE « LA VAGUE » ===== */
const SL_X = -117,
  SL_ZT = -73.5,
  SL_ZB = -56,
  SL_ZE = -51,
  SL_H = 7;
/* hauteur de la glissade : 3 chutes raides séparées de bosses */
function slideY(z) {
  if (z <= SL_ZT) return SL_H + 0.45;
  if (z >= SL_ZB) return 0.45;
  const u = (z - SL_ZT) / (SL_ZB - SL_ZT),
    s = u - (1.1 * Math.sin(6 * PI * u)) / (6 * PI);
  return 0.45 + SL_H * (1 - s);
}
function buildSlide() {
  const lanes = 4,
    LW = 1.5,
    x0 = SL_X - (lanes * LW) / 2,
    N = 90;
  const lc = [0xe53935, 0xfdd835, 0x1e88e5, 0x43a047];
  for (let l = 0; l < lanes; l++) {
    const pos = [],
      idx = [];
    for (let k = 0; k <= N; k++) {
      const z = SL_ZT + ((SL_ZE - SL_ZT) * k) / N,
        y = slideY(z);
      pos.push(x0 + l * LW + 0.05, y, z, x0 + (l + 1) * LW - 0.05, y, z);
      if (k) idx.push(2 * k - 2, 2 * k - 1, 2 * k, 2 * k - 1, 2 * k + 1, 2 * k);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    const m = new THREE.Mesh(
      g,
      new THREE.MeshStandardMaterial({ color: lc[l], roughness: 0.25, side: THREE.DoubleSide }),
    );
    m.receiveShadow = true;
    m.castShadow = true;
    scene.add(m);
  }
  /* séparateurs et rebords des couloirs */
  for (let l = 0; l <= lanes; l++) {
    const pos = [],
      idx = [],
      x = x0 + l * LW,
      h = l === 0 || l === lanes ? 0.45 : 0.18;
    for (let k = 0; k <= N; k++) {
      const z = SL_ZT + ((SL_ZE - SL_ZT) * k) / N,
        y = slideY(z);
      pos.push(x, y - 0.02, z, x, y + h, z);
      if (k) idx.push(2 * k - 2, 2 * k - 1, 2 * k, 2 * k - 1, 2 * k + 1, 2 * k);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    scene.add(
      new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: 0xfafafa, roughness: 0.3, side: THREE.DoubleSide })),
    );
  }
  /* piliers sous la glissade */
  const pm = M(0x90a4ae, 0.4, 0.6);
  for (let z = SL_ZT + 3; z < SL_ZB - 1; z += 3.5) {
    const y = slideY(z);
    for (const x of [x0 + 0.4, x0 + lanes * LW - 0.4]) box(0.22, y, 0.22, 0, x, 0, z, { mat: pm, shadow: false });
    box(lanes * LW, 0.18, 0.25, 0, SL_X, y - 0.35, z, { mat: pm, shadow: false });
  }
  /* fin de course basse : on ne marche pas au travers (on peut l'enjamber) */
  colliders.push({ x0: x0, x1: x0 + lanes * LW, z0: SL_ZB - 6, z1: SL_ZE, h: 0.65 });
  /* tour de départ */
  const T0 = SL_ZT - 4.2;
  for (const x of [x0, x0 + lanes * LW])
    for (const z of [T0, SL_ZT]) box(0.35, SL_H + 3.2, 0.35, 0xff7043, x, 0, z, { col: true });
  box(lanes * LW + 0.6, 0.3, 4.4, 0xfafafa, SL_X, SL_H + 0.2, T0 + 2.1);
  for (const [w, d, x, z] of [
    [lanes * LW + 0.6, 0.08, SL_X, T0],
    [0.08, 4.4, x0 - 0.3, T0 + 2.1],
    [0.08, 4.4, x0 + lanes * LW + 0.3, T0 + 2.1],
  ])
    box(w, 1, d, 0xffeb3b, x, SL_H + 0.5, z, { shadow: false });
  const roof = new THREE.Mesh(
    new THREE.ConeGeometry(4.6, 2.2, 4),
    new THREE.MeshStandardMaterial({ map: stripeTex('#ff7043', '#ffffff'), roughness: 0.5 }),
  );
  roof.rotation.y = PI / 4;
  roof.scale.set(1.05, 1, 0.75);
  roof.position.set(SL_X, SL_H + 4.4, T0 + 2.1);
  roof.castShadow = true;
  scene.add(roof);
  const ttl = label('LA VAGUE', '#0277bd', '#ffffff', 5.6, 1.1);
  ttl.position.set(SL_X, SL_H + 2.6, SL_ZT + 0.2);
  /* escalier (décor) le long du côté ouest */
  const sx = x0 + lanes * LW + 1,
    nSt = 36;
  for (let k = 0; k < nSt; k++) {
    const y = ((k + 1) / nSt) * SL_H,
      z = SL_ZB - 2 - ((SL_ZB - 2 - (T0 + 2)) * (k + 0.5)) / nSt;
    box(1.4, 0.12, 0.7, 0xbdbdbd, sx, y - 0.12, z, { shadow: false });
  }
  for (let k = 0; k <= 6; k++) {
    const z = SL_ZB - 2 - ((SL_ZB - 2 - (T0 + 2)) * k) / 6,
      y = (k / 6) * SL_H;
    box(0.12, y + 1, 0.12, 0x78909c, sx + 0.7, 0, z, { shadow: false });
  }
  colliders.push({ x0: sx - 0.8, x1: sx + 0.8, z0: T0 + 2, z1: SL_ZB - 2, h: 99 });
  /* sacs de jute pour les PNJ et le joueur */
  const sackGeo = new THREE.BoxGeometry(0.75, 0.12, 1.1),
    sackM = M(0xc8a165, 1);
  const mkSack = () => {
    const g = new THREE.Group();
    g.userData.ride = 1;
    const s = new THREE.Mesh(sackGeo, sackM);
    s.position.y = 0.06;
    g.add(s);
    const seat = new THREE.Object3D();
    seat.position.set(0, 0.2, -0.15);
    g.add(seat);
    scene.add(g);
    return { g, seat };
  };
  const SL = { x0, LW, me: mkSack(), npc: [], st: 0 };
  SL.me.g.visible = false;
  for (const [l, k, t] of [
    [0, 3, 0],
    [3, 8, 4.5],
  ]) {
    const s = mkSack();
    rider(s.seat, k);
    s.lane = l;
    s.t = t;
    s.z = SL_ZT - 1;
    s.v = 0;
    SL.npc.push(s);
    placeSack(s, l, s.z);
  }
  FUN.slide = SL;
  sign('GLISSADE GÉANTE', '#0277bd', '#ffffff', sx + 2.6, SL_ZB + 2.2, PI / 2);
  queueLine(sx, SL_ZB - 0.6, PI / 2, '', null);
  mapLabels.push({ n: 'Glissade La Vague', door: { x: sx, z: SL_ZB } });
  spots.push({
    x: sx,
    z: SL_ZB - 0.6,
    r: 1.6,
    where: -1,
    label: 'Monter et glisser : LA VAGUE',
    act: () => {
      if (SL.st) return;
      SL.lane = 1 + Math.floor(Math.random() * 2);
      SL.z = SL_ZT - 1.2;
      SL.v = 0;
      SL.t = 0;
      SL.st = 1;
      SL.me.g.visible = true;
      placeSack(SL.me, SL.lane, SL.z);
      rideBoard('slide', SL.me.seat, [sx + 1.6, SL_ZE + 1], () => 0);
      RIDE.camFn = () => {
        SL.me.seat.getWorldPosition(_v);
        return {
          p: _w.set(_v.x, Math.max(_v.y + 2, slideY(_v.z - 4) + 1.6), _v.z - 4.2),
          l: _l.set(_v.x, _v.y - 0.6, _v.z + 4),
        };
      };
      PV.snap = true;
      toast('Prêt? Ça glisse!');
    },
  });
}
function placeSack(s, lane, z) {
  const SL = FUN.slide || { x0: SL_X - 3, LW: 1.5 },
    y = slideY(z),
    dy = slideY(z + 0.3) - slideY(z - 0.3);
  s.g.position.set(SL.x0 + (lane + 0.5) * SL.LW, y + 0.02, z);
  s.g.rotation.set(Math.atan2(-dy, 0.6), 0, 0);
}
/* une descente : vitesse par la gravité, freinage dans la fin de course ; retourne true quand c'est fini */
function vagueStep(s, dt) {
  if (s.z < SL_ZT) {
    s.z += dt * 0.6;
    s.v = 0.8;
  } else if (s.z < SL_ZB) {
    const top = SL_H + 0.45,
      y = slideY(s.z);
    s.v = Math.max(s.v, Math.sqrt(Math.max(0.64, 2 * 9.8 * 0.78 * (top - y))));
    s.v = Math.min(s.v, Math.sqrt(Math.max(0.64, 2 * 9.8 * 0.78 * (top - y))) + 0.5);
    const dy = slideY(s.z + 0.2) - slideY(s.z - 0.2),
      c = 0.4 / Math.hypot(0.4, dy);
    s.z += s.v * c * dt;
  } else {
    s.v = Math.max(0, s.v - 6 * dt);
    s.z = Math.min(SL_ZE - 0.6, s.z + s.v * dt);
    if (s.v <= 0.05 || s.z >= SL_ZE - 0.6) return true;
  }
  return false;
}
function updateSlide(dt, near) {
  const SL = FUN.slide;
  if (!SL || !(near || SL.st)) return;
  for (const s of SL.npc) {
    if (s.t > 0) {
      s.t -= dt;
      if (s.t <= 0) {
        s.z = SL_ZT - 1;
        s.v = 0;
        s.g.visible = true;
      }
      continue;
    }
    if (vagueStep(s, dt)) {
      s.t = 5 + Math.random() * 4;
      s.g.visible = false;
    }
    placeSack(s, s.lane, s.z);
  }
  if (SL.st) {
    if (!RIDE || RIDE.kind !== 'slide') {
      SL.st = 0;
      SL.me.g.visible = false;
      return;
    }
    const z0 = SL.z;
    if (vagueStep(SL, dt)) {
      SL.st = 0;
      SL.me.g.visible = false;
      rideEnd('Wouhou! Encore!');
      return;
    }
    if (z0 < SL_ZT && SL.z >= SL_ZT) noise(1.6, 900, 0.12);
    if (SL.z > SL_ZT + 3 && !SL.sc) {
      SL.sc = 1;
      scream();
    }
    if (SL.z < SL_ZT) SL.sc = 0;
    placeSack(SL.me, SL.lane, SL.z);
  }
}

/* ===== TESTEUR DE FORCE ===== */
function buildForce() {
  const X = -171,
    Z = -52,
    TOP = 7.2;
  const pole = new THREE.Mesh(
    new THREE.BoxGeometry(0.5, TOP, 0.35),
    new THREE.MeshStandardMaterial({ map: stripeTex('#c62828', '#ffffff'), roughness: 0.5 }),
  );
  pole.position.set(X, TOP / 2, Z);
  pole.castShadow = true;
  scene.add(pole);
  colliders.push({ x0: X - 0.5, x1: X + 0.5, z0: Z - 0.5, z1: Z + 0.5, h: 99 });
  const bell = new THREE.Mesh(new THREE.SphereGeometry(0.45, 16, 10, 0, PI * 2, 0, PI / 2), M(0xffd54f, 0.25, 0.8));
  bell.position.set(X, TOP + 0.05, Z);
  scene.add(bell);
  const st = new THREE.Mesh(new THREE.ConeGeometry(0.5, 0.6, 5), M(0xffeb3b, 0.4));
  st.position.set(X, TOP + 0.9, Z);
  scene.add(st);
  /* 12 paliers lumineux (matériaux propres : ils s'allument selon la jauge) */
  const lights = [];
  const words = ['MAUVIETTE', 'PAS PIRE', 'COSTAUD', 'HERCULE'];
  for (let k = 0; k < 12; k++) {
    const m = new THREE.MeshStandardMaterial({ color: 0x424242, emissive: 0x000000, roughness: 0.4 });
    const l = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.32, 0.28), m);
    l.position.set(X + 0.28, 0.9 + k * 0.5, Z);
    l.userData.c = new THREE.Color().setHSL(0.33 - (k / 11) * 0.33, 1, 0.5);
    scene.add(l);
    lights.push(l);
  }
  for (let k = 0; k < 4; k++) {
    const l = label(words[k], '#1b1b1b', '#ffeb3b', 1.5, 0.32);
    l.position.set(X + 0.32, 1.65 + k * 1.5, Z - 0.62);
    l.rotation.y = PI / 2;
  }
  const puck = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.25, 0.3), M(0x1e88e5, 0.3));
  puck.position.set(X + 0.38, 0.5, Z);
  puck.userData.ride = 1;
  scene.add(puck);
  /* socle et levier qu'on frappe */
  box(1.4, 0.18, 1.2, 0x5d4037, X + 0.8, 0, Z, { col: true });
  const pad = box(0.5, 0.14, 0.5, 0xe53935, X + 1.1, 0.18, Z);
  pad.userData.ride = 1;
  const sg = label('TESTEUR DE FORCE', '#c62828', '#ffffff', 3.4, 0.6);
  sg.position.set(X + 0.3, TOP + 1.6, Z);
  sg.rotation.y = PI / 2;
  /* forain */
  const v = person(0xc62828, 0x263238, SKINS[2], 0x111111, false, {});
  v.position.set(X + 0.6, 0, Z - 1.7);
  v.rotation.y = PI / 2 + 0.5;
  colliders.push({ x0: X + 0.3, x1: X + 0.9, z0: Z - 2, z1: Z - 1.4, h: 99 });
  /* maillet (affiché seulement pendant la frappe) */
  const mallet = new THREE.Group();
  const hd = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.36, 10), M(0x8d6e63, 0.7));
  hd.rotation.x = PI / 2;
  hd.position.y = -0.8;
  mallet.add(hd);
  const hn = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.85, 6), M(0xd7ccc8, 0.7));
  hn.position.y = -0.42;
  mallet.add(hn);
  const FT = { X, Z, TOP, lights, puck, pad, mallet, st: 0, t: 0, g: 0, pw: 0 };
  FUN.force = FT;
  mapLabels.push({ n: 'Testeur de force', door: { x: X + 2.4, z: Z } });
  const sp = {
    x: X + 2.4,
    z: Z,
    r: 1.4,
    where: -1,
    label: 'Testeur de force (1 $)',
    act: () => {
      if (FT.st === 0) {
        if (PV.money < 1) return toast('Il te faut 1 $.');
        PV.money -= 1;
        hud();
        FT.st = 1;
        FT.t = 0;
        /* debout devant le socle ; caméra de côté qui voit toute la tour jusqu'à la cloche */
        setPose('stand', X + 2, Z, -PI / 2, 'force', [X + 2.6, Z], 0);
        PV.pose.cam = true;
        PV.pose.btn = () => ({ label: FT.st === 1 ? 'FRAPPER!' : '…', act: sp.act });
        PV.CAMFN = () => ({
          p: _w.set(X + 8.6, 3.2, Z + 7.4),
          l: _l.set(X + 0.6, 3.7, Z),
        });
        PV.snap = true;
        sp.label = 'FRAPPER!';
        toast('Frappe quand la jauge est au plus haut!');
      } else if (FT.st === 1) {
        FT.pw = FT.g;
        FT.st = 2;
        FT.t = 0;
        PV.player.userData.arms[1].add(FT.mallet);
        sp.label = '...';
      }
    },
  };
  FT.sp = sp;
  spots.push(sp);
  path(-164, Z, X + 2.6, Z, 2.4);
}
function forceReset(FT) {
  FT.st = 0;
  if (PV.pose && PV.pose.extra === 'force') {
    /* garder le toutou gagné dans la main (standUp lâche les objets non comestibles) */
    const held = PV.eat;
    PV.eat = null;
    standUp();
    PV.eat = held;
  }
  if (PV.CAMFN) {
    PV.CAMFN = null;
    PV.camYaw = PV.face;
  }
  FT.sp.label = 'Testeur de force (1 $)';
  if (FT.mallet.parent) FT.mallet.parent.remove(FT.mallet);
  const { arms } = PV.player.userData;
  arms[0].rotation.set(0, 0, -0.08);
  arms[1].rotation.set(0, 0, 0.08);
}
function lightUp(FT, lv) {
  FT.lights.forEach((l, k) => {
    const on = k < lv;
    l.material.emissive.copy(on ? l.userData.c : _blk);
    l.material.color.setHex(on ? 0xffffff : 0x424242);
  });
}
function updateForce(dt, near) {
  const FT = FUN.force;
  if (!FT || (!near && FT.st === 0)) return;
  if (FT.st === 0) return;
  FT.t += dt;
  const P = PV.player.position;
  if (Math.hypot(P.x - FT.X - 2, P.z - FT.Z) > 2.5 || PV.driving || !PV.pose || PV.pose.extra !== 'force') {
    forceReset(FT);
    lightUp(FT, 0);
    FT.puck.position.y = 0.5;
    return;
  }
  const { arms } = PV.player.userData;
  if (FT.st === 1) {
    /* jauge en dents de scie lissées : monte et descend ~1 fois par seconde */
    const u = (FT.t * 0.95) % 2;
    FT.g = u < 1 ? u : 2 - u;
    lightUp(FT, Math.round(FT.g * 12));
    if (FT.t > 12) {
      forceReset(FT);
      lightUp(FT, 0);
    }
  } else if (FT.st === 2) {
    /* élan au-dessus de la tête puis frappe */
    const k = FT.t;
    const r = k < 0.3 ? -3 * Math.sin((k / 0.3) * (PI / 2)) : k < 0.45 ? -3 + ((k - 0.3) / 0.15) * 2.2 : -0.8;
    arms[0].rotation.set(r, 0, -0.2);
    arms[1].rotation.set(r, 0, 0.2);
    if (k >= 0.45) {
      FT.st = 3;
      FT.t = 0;
      noise(0.18, 300, 0.5);
      tone(140, 0.2, 0, 'square', 0.06);
      PV.shake = 0.15;
      FT.pad.position.y = 0.12;
    }
  } else if (FT.st === 3) {
    arms[0].rotation.set(-0.8, 0, -0.2);
    arms[1].rotation.set(-0.8, 0, 0.2);
    const hit = FT.pw >= 0.93,
      peak = hit ? FT.TOP - 0.2 : 0.5 + FT.pw * (FT.TOP - 1.3),
      k = FT.t;
    FT.puck.position.y =
      k < 0.7 ? 0.5 + (peak - 0.5) * Math.sin((k / 0.7) * (PI / 2)) : Math.max(0.5, peak - (k - 0.9) * (k - 0.9) * 9);
    lightUp(FT, Math.round(((FT.puck.position.y - 0.5) / (FT.TOP - 0.7)) * 12));
    if (k >= 0.7 && !FT.rang) {
      FT.rang = 1;
      if (hit) {
        for (let q = 0; q < 4; q++) tone(1320, 0.6, q * 0.18, 'sine', 0.09);
        const kinds = ['panda', 'ours', 'lapin', 'licorne', 'chat'];
        hold('toutou_' + kinds[Math.floor(Math.random() * kinds.length)]);
        kaching();
        toast('DING! Force d’Hercule! Tu gagnes un toutou!');
      } else
        toast(
          FT.pw < 0.35
            ? 'Mauviette! Essaie encore.'
            : FT.pw < 0.65
              ? 'Pas pire!'
              : FT.pw < 0.85
                ? 'Costaud!'
                : 'Presque! La cloche y était presque!',
        );
    }
    if (k > 0.5) FT.pad.position.y = 0.18;
    if (k > 2.2) {
      FT.rang = 0;
      FT.puck.position.y = 0.5;
      lightUp(FT, 0);
      forceReset(FT);
    }
  }
}

/* ===== MANOIR HANTÉ (parcours intérieur à pied) ===== */
function buildManor() {
  const i = B.length;
  B.push({ n: 'Manoir hanté', k: 'manoir', big: true });
  FUN.manor = i;
  /* porte au nord, sur l'allée principale (z -95) */
  placeBld(i, -173, -86.3, PI, 14, 12, (g, w, d) => {
    const TZ = d / 2 - 1.7;
    const P = { parent: g },
      wallC = 0x4a3b5c;
    box(w, 6.2, d, wallC, 0, 0, 0, P);
    box(w + 0.3, 0.3, d + 0.3, 0x2b2133, 0, 6.2, 0, P);
    box(w + 0.3, 0.5, d + 0.3, 0x2b2133, 0, 0, 0, P);
    const roof = new THREE.Mesh(new THREE.ConeGeometry(1, 1, 4), M(0x263238, 0.8));
    roof.rotation.y = PI / 4;
    roof.scale.set((w / 2) * 1.5, 3.6, (d / 2) * 1.5);
    roof.position.y = 6.5 + 1.8;
    roof.castShadow = true;
    g.add(roof);
    /* tourelle au coin avant gauche */
    const tw = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.6, 9, 12), M(0x3e2f4d, 0.8));
    tw.position.set(-w / 2 + 0.6, 4.5, TZ);
    tw.castShadow = true;
    g.add(tw);
    const tr = new THREE.Mesh(new THREE.ConeGeometry(1.9, 3.6, 12), M(0x263238, 0.8));
    tr.position.set(-w / 2 + 0.6, 10.8, TZ);
    g.add(tr);
    /* fenêtres (certaines éclairées en vert, d'autres placardées) */
    for (const [x, y, lit] of [
      [-3.2, 3.8, 1],
      [3.2, 3.8, 0],
      [3.2, 1.4, 1],
      [-3.2, 1.4, 0],
      [-w / 2 + 0.6, 6.8, 1],
    ]) {
      const wn = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.4, 0.1), lit ? emit(0xb2ff59) : M(0x111111, 0.6));
      wn.position.set(x, y + 0.7, x === -w / 2 + 0.6 ? TZ + 1.58 : d / 2 + 0.06);
      g.add(wn);
      if (!lit)
        for (const a of [0.5, -0.4]) {
          const pl = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.18, 0.06), M(0x6d4c41, 0.9));
          pl.position.set(x, y + 0.7 + a * 0.5, d / 2 + 0.13);
          pl.rotation.z = a;
          g.add(pl);
        }
    }
    box(2.2, 3, 0.12, 0x1b0f24, 0, 0, d / 2 + 0.07, P);
    const l = label('MANOIR HANTÉ', '#1b0f24', '#b2ff59', 6.5, 1.1, g);
    l.position.set(0, 5.1, d / 2 + 0.09);
    /* toiles d'araignée aux coins */
    for (const s of [-1, 1]) {
      const wb = new THREE.Mesh(
        new THREE.CircleGeometry(0.9, 8, 0, PI / 2),
        new THREE.MeshBasicMaterial({ color: 0xdddddd, wireframe: true }),
      );
      wb.position.set(s * 1.1, 3, d / 2 + 0.1);
      wb.rotation.z = s > 0 ? 0 : PI / 2;
      g.add(wb);
    }
  });
  /* cour : pierres tombales et arbre mort */
  const tm = M(0x9e9e9e, 0.9);
  for (const [x, z, r] of [
    [-165.3, -89.6, 0.15],
    [-165.3, -86.2, -0.2],
    [-165.3, -83, 0.1],
    [-181.1, -88.5, -0.12],
    [-181.1, -85, 0.18],
  ]) {
    const t = box(0.15, 0.8, 0.6, 0, x, 0, z, { mat: tm, col: true });
    t.rotation.z = r;
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.15, 10, 1, false, 0, PI), tm);
    cap.rotation.set(PI / 2, 0, PI / 2);
    cap.position.set(x, 0.8, z);
    scene.add(cap);
  }
  {
    const tg = new THREE.Group(),
      bm = M(0x3e2723, 0.9);
    const tr = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.3, 4, 7), bm);
    tr.position.y = 2;
    tg.add(tr);
    for (const [a, h, l] of [
      [0.7, 3, 1.6],
      [-0.9, 3.4, 1.3],
      [2.3, 2.6, 1.2],
    ]) {
      const br = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.1, l, 5), bm);
      br.position.set(Math.cos(a) * l * 0.4, h, Math.sin(a) * l * 0.4);
      br.rotation.set(Math.sin(a) * 0.9, 0, -Math.cos(a) * 0.9);
      tg.add(br);
    }
    tg.position.set(-165.2, 0, -81);
    scene.add(tg);
    colliders.push({ x0: -165.55, x1: -164.85, z0: -81.35, z1: -80.65, h: 99 });
  }
  mapLabels.push({ n: 'Manoir hanté', door: { x: -173, z: -93 } });

  /* intérieur : 24 × 28, entrée au centre du mur sud (+z) */
  const S = shell(i, 24, 28, 0x3a2d48, checker('#3d2f4c', '#2a2036'), 4);
  /* caméra plus proche et plus haute : on voit par-dessus les cloisons du parcours */
  B[i].camWant = (want, tx, tz) => want.set(tx - Math.sin(PV.camYaw) * 2, 8.6, tz - Math.cos(PV.camYaw) * 2);
  const { f, spot, seat, anim } = S,
    ox = S.ox,
    oz = S.oz;
  const WC = 0x4a3a5a,
    H = 2.2,
    T = 0.3;
  const wx = (x0, x1, z) => f(x1 - x0, H, T, WC, (x0 + x1) / 2, z); /* mur est-ouest */
  const wz = (z0, z1, x) => f(T, H - 0.02, z1 - z0, WC, x, (z0 + z1) / 2); /* mur nord-sud */
  const c0 = colliders.length;
  wz(8, 10.2, -4);
  wz(11.8, 14, -4);
  wz(8, 10.2, 4);
  wz(11.8, 14, 4);
  wx(-4, 4, 8);
  wx(-12, -10, 4);
  wx(-8, -2, 4);
  f(4, H + 0.03, 14, 0x34283f, 0, 1); /* bloc central */
  wx(-12, -6, -6);
  wx(-4, -2, -6);
  wx(2, 6, -6);
  wx(8, 12, -6);
  wx(5, 12, -1.5);
  wx(2, 9, 3.5);
  for (let k = c0; k < colliders.length; k++) colliders[k].h = 99;
  const X = x => ox + x,
    Zp = z => oz + z;
  const cand = (x, z, y = 1.1) => {
    const c = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.25, 6), M(0xf5f5dc, 0.6));
    c.position.set(X(x), y, Zp(z));
    scene.add(c);
    const fl = new THREE.Mesh(new THREE.SphereGeometry(0.05, 6, 5), emit(0xffa726));
    fl.position.set(X(x), y + 0.17, Zp(z));
    scene.add(fl);
    return fl;
  };
  /* -- hall d'entrée : portraits, horloge grand-père, lustre -- */
  for (const [x, c] of [
    [-2.4, 0x6d4c41],
    [0, 0x4e342e],
    [2.4, 0x5d4037],
  ]) {
    f(1.2, 1.5, 0.08, 0xc9a227, x, 7.8, 0.85, false, { shadow: false });
    f(1, 1.3, 0.06, c, x, 7.74, 0.95, false, { shadow: false });
    const hd = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 8), M(0xbcaaa4, 0.7));
    hd.position.set(X(x), 1.75, Zp(7.7));
    scene.add(hd);
    for (const s of [-0.08, 0.08]) {
      const e = new THREE.Mesh(new THREE.SphereGeometry(0.035, 6, 5), emit(0xff1744));
      e.position.set(X(x + s), 1.8, Zp(7.5));
      scene.add(e);
    }
  }
  f(0.7, 2.3, 0.45, 0x3e2723, 3.3, 9, 0, true);
  const pend = new THREE.Group();
  pend.position.set(X(3.3), 1.6, Zp(9.25));
  scene.add(pend);
  const pr = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.8, 4), M(0xc9a227, 0.3, 0.8));
  pr.position.y = -0.4;
  pend.add(pr);
  const pb = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.03, 12), M(0xc9a227, 0.3, 0.8));
  pb.rotation.x = PI / 2;
  pb.position.y = -0.8;
  pend.add(pb);
  const chand = new THREE.Group();
  chand.position.set(X(0), 3.4, Zp(9.5));
  scene.add(chand);
  {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.45, 0.03, 6, 16), M(0x424242, 0.4, 0.8));
    ring.rotation.x = PI / 2;
    ring.position.y = -0.5;
    chand.add(ring);
    const ch = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.5, 4), M(0x424242, 0.4, 0.8));
    ch.position.y = -0.25;
    chand.add(ch);
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * PI * 2,
        fl = new THREE.Mesh(new THREE.SphereGeometry(0.06, 6, 5), emit(0xffb74d));
      fl.position.set(Math.cos(a) * 0.45, -0.38, Math.sin(a) * 0.45);
      chand.add(fl);
    }
  }
  /* -- bibliothèque : rayons, livres volants, chaise berçante -- */
  for (let k = 0; k < 4; k++) {
    f(0.5, 2.4, 2.2, 0x3e2723, -11.7, 5.5 + k * 2.3, 0, true);
    for (let r = 0; r < 4; r++)
      f(
        0.3,
        0.45,
        2,
        [0x7b1fa2, 0x2e7d32, 0xc62828, 0x1565c0][(k + r) % 4],
        -11.5,
        5.5 + k * 2.3,
        0.3 + r * 0.7,
        false,
        {
          shadow: false,
        },
      );
  }
  const books = [];
  for (let k = 0; k < 6; k++) {
    const b = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.06, 0.42), M([0x8e24aa, 0x2e7d32, 0xc62828][k % 3], 0.7));
    /* placé dès la création : sinon il reste à l'origine (rue principale) tant qu'on n'entre pas */
    b.position.set(X(-7.5) + Math.cos((k / 6) * PI * 2) * 1.6, 1.6, Zp(7) + Math.sin((k / 6) * PI * 2) * 1.2);
    scene.add(b);
    books.push(b);
  }
  const rock = new THREE.Group();
  rock.position.set(X(-7), 0, Zp(10));
  rock.rotation.y = PI / 2;
  scene.add(rock);
  {
    const wd = M(0x4e342e, 0.8);
    const s = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.08, 0.6), wd);
    s.position.y = 0.48;
    rock.add(s);
    const bk = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.9, 0.06), wd);
    bk.position.set(0, 0.95, -0.3);
    rock.add(bk);
    for (const x of [-0.28, 0.28]) {
      const rk = new THREE.Mesh(new THREE.TorusGeometry(0.6, 0.03, 4, 12, 1.4), wd);
      rk.rotation.set(0, PI / 2, PI / 2 + 0.85);
      rk.position.set(x, 0.62, 0);
      rock.add(rk);
      const lg = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.45, 0.05), wd);
      lg.position.set(x, 0.24, 0);
      rock.add(lg);
    }
  }
  colliders.push({ x0: X(-7.45), x1: X(-6.55), z0: Zp(9.6), z1: Zp(10.4), h: 0.5 });
  seat(-7, 10, PI / 2, 0.52, [-6, 10], "S'asseoir dans la chaise berçante");
  cand(-4.6, 5.2, 0.9);
  f(0.6, 0.9, 0.6, 0x3e2723, -4.6, 5.2, 0, true);
  /* -- salle à manger : squelettes attablés, une chaise libre -- */
  f(5, 0.8, 1.6, 0x4e342e, -7, -1, 0, true);
  const skulls = [];
  const bone = M(0xeeeeee, 0.6);
  const chairs = [
    [-8.8, -2.3, 0],
    [-5.2, -2.3, 0],
    [-8.8, 0.3, PI],
    [-5.2, 0.3, PI],
    [-7, 0.3, PI],
  ];
  chairs.forEach(([x, z, r], k) => {
    const cg = new THREE.Group();
    cg.position.set(X(x), 0, Zp(z));
    cg.rotation.y = r;
    scene.add(cg);
    const wd = M(0x3e2723, 0.8);
    const s = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.08, 0.55), wd);
    s.position.y = 0.48;
    cg.add(s);
    const bk = new THREE.Mesh(new THREE.BoxGeometry(0.55, 1.1, 0.06), wd);
    bk.position.set(0, 1.0, -0.27);
    cg.add(bk);
    for (const lx of [-0.24, 0.24])
      for (const lz of [-0.24, 0.24]) {
        const lg = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.48, 0.05), wd);
        lg.position.set(lx, 0.24, lz);
        cg.add(lg);
      }
    colliders.push({ x0: X(x - 0.3), x1: X(x + 0.3), z0: Zp(z - 0.3), z1: Zp(z + 0.3), h: 0.52 });
    if (k === 4) {
      seat(x, z, r, 0.52, [x, z + 0.9], "S'asseoir avec les squelettes");
      return;
    }
    /* squelette assis */
    const sk = new THREE.Group();
    cg.add(sk);
    const sp = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.6, 5), bone);
    sp.position.set(0, 0.85, -0.1);
    sk.add(sp);
    for (let r2 = 0; r2 < 4; r2++) {
      const rb = new THREE.Mesh(new THREE.TorusGeometry(0.15 - r2 * 0.015, 0.018, 4, 10), bone);
      rb.rotation.x = PI / 2;
      rb.position.set(0, 1.05 - r2 * 0.09, -0.05);
      sk.add(rb);
    }
    const pel = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.1, 0.2), bone);
    pel.position.set(0, 0.56, -0.05);
    sk.add(pel);
    for (const s2 of [-0.1, 0.1]) {
      const th = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.42, 4), bone);
      th.rotation.x = PI / 2;
      th.position.set(s2, 0.56, 0.16);
      sk.add(th);
      const sh = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.45, 4), bone);
      sh.position.set(s2, 0.32, 0.37);
      sk.add(sh);
      const ar = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.55, 4), bone);
      ar.rotation.x = 1.1;
      ar.position.set(s2 * 2, 0.95, 0.15);
      sk.add(ar);
    }
    const head = new THREE.Group();
    head.position.set(0, 1.3, -0.08);
    sk.add(head);
    const sku = new THREE.Mesh(new THREE.SphereGeometry(0.15, 10, 8), bone);
    head.add(sku);
    for (const s2 of [-0.05, 0.05]) {
      const e = new THREE.Mesh(new THREE.SphereGeometry(0.035, 6, 5), M(0x111111, 0.9));
      e.position.set(s2, 0.02, 0.12);
      head.add(e);
    }
    skulls.push({ head, cg });
  });
  for (const x of [-8, -6]) cand(x, -1, 0.8);
  /* -- crypte : cercueils, vampire qui se lève -- */
  const coffin = (x, z) => {
    const g = new THREE.Group();
    g.position.set(X(x), 0, Zp(z));
    scene.add(g);
    const bx = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.6, 2.1), M(0x3e2723, 0.7));
    bx.position.y = 0.3;
    g.add(bx);
    const lid = new THREE.Group();
    lid.position.set(0.45, 0.62, 0);
    g.add(lid);
    const lm = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.08, 2.15), M(0x4e342e, 0.7));
    lm.position.x = -0.45;
    lid.add(lm);
    const cr1 = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.02, 0.9), M(0xc9a227, 0.3, 0.8));
    cr1.position.set(-0.45, 0.05, -0.2);
    lid.add(cr1);
    const cr2 = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.02, 0.1), M(0xc9a227, 0.3, 0.8));
    cr2.position.set(-0.45, 0.05, -0.4);
    lid.add(cr2);
    colliders.push({ x0: X(x - 0.5), x1: X(x + 0.5), z0: Zp(z - 1.1), z1: Zp(z + 1.1), h: 0.7 });
    return lid;
  };
  const sideLids = [coffin(-9, -10), coffin(9, -10)];
  const vLid = coffin(0, -11);
  const vamp = person(0x111111, 0x111111, 0xe0e0e0, 0x111111, false, {});
  vamp.position.set(X(0), -1.2, Zp(-11));
  {
    const cape = new THREE.Mesh(
      new THREE.ConeGeometry(0.55, 1.4, 10, 1, true),
      new THREE.MeshStandardMaterial({ color: 0x8b0000, roughness: 0.6, side: THREE.DoubleSide }),
    );
    cape.position.set(0, 0.85, -0.08);
    vamp.add(cape);
  }
  vamp.visible = false;
  for (const [x, z] of [
    [-11.4, -13.4],
    [11.4, -13.4],
    [-11.4, -6.6],
    [11.4, -6.6],
  ])
    cand(x, z, 0.05);
  f(4, 0.3, 1.2, 0x616161, 0, -13.2, 0, true);
  for (const x of [-1.3, 1.3]) f(0.5, 2.2, 0.5, 0x757575, x, -13.4, 0, true);
  /* -- couloir des fantômes -- */
  const ghostM = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0xc8e6ff,
    emissiveIntensity: 0.5,
    transparent: true,
    opacity: 0.78,
    roughness: 0.5,
  });
  const ghost = () => {
    const g = new THREE.Group();
    const bd = new THREE.Mesh(new THREE.ConeGeometry(0.5, 1.4, 12, 1, true), ghostM);
    bd.position.y = 0;
    g.add(bd);
    const hd = new THREE.Mesh(new THREE.SphereGeometry(0.42, 12, 10), ghostM);
    hd.position.y = 0.65;
    g.add(hd);
    for (const s of [-0.14, 0.14]) {
      const e = new THREE.Mesh(new THREE.SphereGeometry(0.07, 6, 5), M(0x111111, 0.9));
      e.position.set(s, 0.72, 0.36);
      g.add(e);
    }
    const mo = new THREE.Mesh(new THREE.SphereGeometry(0.09, 6, 5), M(0x111111, 0.9));
    mo.scale.set(1, 1.5, 0.6);
    mo.position.set(0, 0.5, 0.39);
    g.add(mo);
    scene.add(g);
    return g;
  };
  const ghosts = [
    { g: ghost(), a: [3.5, -4], b: [11, -4], s: 0.5 },
    { g: ghost(), a: [3.5, 1], b: [11, 1], s: 0.7 },
    { g: ghost(), a: [4, 6], b: [11, 6], s: 0.4 },
  ];
  /* placés dès la création : sinon une tête de fantôme flotte à l'origine (rue principale) */
  for (const g of ghosts) g.g.position.set(X(g.a[0]), 1.5, Zp(g.a[1]));
  const bats = [];
  for (let k = 0; k < 5; k++) {
    const bt = new THREE.Group();
    const bb = new THREE.Mesh(new THREE.SphereGeometry(0.1, 6, 5), M(0x111111, 0.8));
    bt.add(bb);
    for (const s of [-1, 1]) {
      const wgm = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.02, 0.18), M(0x212121, 0.8));
      wgm.position.x = s * 0.2;
      bt.add(wgm);
    }
    bt.position.set(X(7), 3.1, Zp(-10));
    scene.add(bt);
    bats.push(bt);
  }
  for (const [x, z] of [
    [11.7, -5.7],
    [2.3, 7.7],
    [-11.7, 13.7],
    [11.7, 13.7],
  ]) {
    const wb = new THREE.Mesh(
      new THREE.CircleGeometry(1.1, 8, 0, PI / 2),
      new THREE.MeshBasicMaterial({ color: 0xbdbdbd, wireframe: true }),
    );
    wb.position.set(X(x), H - 0.1, Zp(z));
    wb.rotation.x = -PI / 2;
    scene.add(wb);
  }
  /* -- sortie : miroir maudit et pancarte -- */
  f(1.6, 2.2, 0.1, 0x90a4ae, 8, 13.8, 0.5, false);
  {
    const mr = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 2), M(0xcfd8dc, 0.05, 1));
    mr.position.set(X(8), 1.6, Zp(13.7));
    mr.rotation.y = PI;
    scene.add(mr);
  }
  const ex = label('SORTIE →', '#1b0f24', '#b2ff59', 2, 0.45);
  ex.position.set(X(4.2), 2.2, Zp(11));
  ex.rotation.y = -PI / 2;
  const en = label('← ENTRÉE', '#1b0f24', '#ff5252', 2, 0.45);
  en.position.set(X(-3.8), 2.2, Zp(11));
  en.rotation.y = PI / 2;
  spot(0, 12, 'Suivre le parcours hanté', () => toast('Va à gauche, par la bibliothèque… si tu oses!'), 1.4);
  /* animations (appelées à chaque image quand on est dedans) */
  /* lumière blafarde (allumée seulement quand on est proche) et éclairs par la fenêtre de la crypte */
  const glow = new THREE.PointLight(0xc8ffd8, 0.9, 34);
  glow.position.set(ox, 6, oz);
  scene.add(glow);
  roomLight(glow, 22);
  const winM = new THREE.MeshStandardMaterial({ color: 0x101820, emissive: 0xffffff, emissiveIntensity: 0 });
  const win = new THREE.Mesh(new THREE.PlaneGeometry(3, 1.6), winM);
  win.position.set(X(0), 2.6, Zp(-13.83));
  scene.add(win);
  for (const dx of [-0.75, 0, 0.75]) f(0.06, 1.6, 0.04, 0x111111, dx, -13.8, 1.8, false, { shadow: false });
  /* brume au sol dans la crypte */
  const fogM = new THREE.MeshBasicMaterial({ color: 0xd0e0ff, transparent: true, opacity: 0.16, depthWrite: false });
  const fogs = [];
  for (let k = 0; k < 3; k++) {
    const fg = new THREE.Mesh(new THREE.CircleGeometry(3.2, 14), fogM);
    fg.rotation.x = -PI / 2;
    scene.add(fg);
    fogs.push(fg);
  }
  /* orgue hanté (hall) : joue tout seul, ou on peut en jouer */
  f(0.7, 1.3, 1.8, 0x3e2723, -3.45, 9.8, 0, true);
  for (let k = 0; k < 7; k++) {
    const pp = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.9 + k * 0.15, 8), M(0xc9a227, 0.3, 0.8));
    pp.position.set(X(-3.65), 1.3 + (0.9 + k * 0.15) / 2, Zp(9.1 + k * 0.23));
    scene.add(pp);
  }
  const organ = notes => {
    const base = [220, 261.6, 311.1, 329.6, 293.7, 207.7, 196, 220];
    notes.forEach((n, k) => {
      tone(base[n % base.length], 0.55, k * 0.32, 'sawtooth', 0.025);
      tone(base[n % base.length] / 2, 0.55, k * 0.32, 'triangle', 0.03);
    });
  };
  seat(-2.6, 9.8, -PI / 2, 0.5, [-1.8, 9.8], "S'asseoir à l'orgue");
  f(0.5, 0.5, 0.9, 0x3e2723, -2.6, 9.8, 0, false);
  spot(-2.4, 11.2, "Jouer de l'orgue hanté", () => {
    organ([0, 1, 2, 3, 2, 1, 0, 5, 6, 7]);
    HM.organT = 3.5;
    toast("L'orgue continue de jouer… tout seul!");
  });
  /* grimoire sur un lutrin (bibliothèque) */
  f(0.5, 1.1, 0.5, 0x4e342e, -9.5, 8.6, 0, true);
  const grim = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.08, 0.4), M(0x4a148c, 0.6));
  grim.position.set(X(-9.5), 1.16, Zp(8.6));
  grim.rotation.x = -0.3;
  scene.add(grim);
  const grimGlow = new THREE.Mesh(
    new THREE.SphereGeometry(0.5, 12, 8),
    new THREE.MeshBasicMaterial({ color: 0x76ff03, transparent: true, opacity: 0 }),
  );
  grimGlow.position.set(X(-9.5), 1.5, Zp(8.6));
  scene.add(grimGlow);
  const SPELLS = [
    'Le grimoire murmure : « Celui qui lit ces lignes ne dormira pas ce soir… »',
    'Les lettres brillent en vert : « Le vampire a faim. »',
    'Une voix glaciale : « Ne te retourne pas… »',
    'Le livre se referme tout seul. Un rire résonne dans le manoir!',
  ];
  spot(-9.5, 9.6, 'Lire le grimoire', () => {
    HM.grimT = 2.5;
    noise(1.2, 400, 0.12);
    tone(90, 1.4, 0, 'sine', 0.05);
    toast(SPELLS[Math.floor(Math.random() * SPELLS.length)]);
  });
  /* cercueils de côté : on peut les ouvrir… */
  const pops = sideLids.map(lid => {
    const sk = new THREE.Group();
    const sku = new THREE.Mesh(new THREE.SphereGeometry(0.2, 10, 8), bone);
    sku.position.y = 0.5;
    sk.add(sku);
    for (const s2 of [-0.07, 0.07]) {
      const e = new THREE.Mesh(new THREE.SphereGeometry(0.045, 6, 5), emit(0xff1744));
      e.position.set(s2, 0.53, 0.16);
      sk.add(e);
    }
    const rb = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.12, 0.5, 8), bone);
    rb.position.y = 0.05;
    sk.add(rb);
    lid.getWorldPosition(_v);
    sk.position.set(_v.x - 0.45, 0, _v.z);
    sk.scale.setScalar(0.01);
    scene.add(sk);
    return { lid, sk, t: -1 };
  });
  pops.forEach((P2, k) =>
    spot(k ? 9 : -9, -8.4, 'Ouvrir le cercueil', () => {
      if (P2.t >= 0) return;
      P2.t = 0;
      noise(0.4, 180, 0.3);
      tone(700, 0.3, 0.25, 'sawtooth', 0.04);
      tone(520, 0.4, 0.4, 'sawtooth', 0.04);
      PV.shake = 0.3;
    }),
  );
  /* araignée qui tombe du plafond dans le couloir des fantômes */
  const spider = new THREE.Group();
  {
    const sb = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 8), M(0x111111, 0.5));
    spider.add(sb);
    for (let k = 0; k < 8; k++) {
      const lg = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.03, 0.03), M(0x111111, 0.5));
      const side = k < 4 ? 1 : -1;
      lg.position.set(side * 0.25, 0, -0.15 + (k % 4) * 0.1);
      lg.rotation.z = side * -0.5;
      spider.add(lg);
    }
    const th = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 3, 4), M(0xeeeeee, 0.5));
    th.position.y = 1.6;
    spider.add(th);
  }
  spider.position.set(X(10.5), 3.4, Zp(-3.5));
  scene.add(spider);
  /* miroir maudit (sortie) : un visage de fantôme apparaît */
  const mGhost = new THREE.Group();
  {
    const hd = new THREE.Mesh(new THREE.SphereGeometry(0.42, 12, 10), ghostM);
    mGhost.add(hd);
    for (const s2 of [-0.14, 0.14]) {
      const e = new THREE.Mesh(new THREE.SphereGeometry(0.08, 6, 5), M(0x111111, 0.9));
      e.position.set(s2, 0.06, -0.36);
      mGhost.add(e);
    }
    const mo = new THREE.Mesh(new THREE.SphereGeometry(0.12, 6, 5), M(0x111111, 0.9));
    mo.scale.set(1, 1.6, 0.5);
    mo.position.set(0, -0.16, -0.38);
    mGhost.add(mo);
  }
  mGhost.position.set(X(8), 1.8, Zp(13.62));
  mGhost.visible = false;
  scene.add(mGhost);
  spot(8, 12.6, 'Se regarder dans le miroir', () => {
    HM.mirT = 1.6;
    mGhost.visible = true;
    noise(0.6, 260, 0.3);
    tone(1250, 0.5, 0.05, 'sawtooth', 0.05);
    tone(1500, 0.4, 0.2, 'sawtooth', 0.04);
    PV.shake = 0.45;
  });
  /* voyante : boule de cristal (sortie) */
  f(1, 0.75, 0.8, 0x4a148c, 10.6, 10, 0, true);
  const ball = new THREE.Mesh(new THREE.SphereGeometry(0.22, 14, 10), emit(0xb388ff));
  ball.position.set(X(10.6), 0.98, Zp(10));
  scene.add(ball);
  {
    const zel = person(0x6a1b9a, 0x311b92, SKINS[3], 0x111111, true, {});
    zel.position.set(X(11.4), 0, Zp(10));
    zel.rotation.y = -PI / 2;
    colliders.push({ x0: X(11.1), x1: X(11.7), z0: Zp(9.7), z1: Zp(10.3), h: 99 });
  }
  const chr = new THREE.Group();
  chr.position.set(X(9.6), 0, Zp(10));
  chr.rotation.y = PI / 2;
  scene.add(chr);
  {
    const wd = M(0x3e2723, 0.8);
    const s1 = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.08, 0.5), wd);
    s1.position.y = 0.48;
    chr.add(s1);
    const b1 = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.8, 0.06), wd);
    b1.position.set(0, 0.9, -0.25);
    chr.add(b1);
  }
  colliders.push({ x0: X(9.35), x1: X(9.85), z0: Zp(9.75), z1: Zp(10.25), h: 0.52 });
  const FORTUNES = [
    'Madame Zelda : « Je vois… un toutou dans ton avenir! »',
    'Madame Zelda : « Un grand voyage en montgolfière t’attend. »',
    'Madame Zelda : « Méfie-toi du vampire de la crypte… »',
    'Madame Zelda : « Tu feras sonner la cloche du testeur de force! »',
    'Madame Zelda : « Les fantômes t’aiment bien. Trop bien… »',
  ];
  seat(9.6, 10, PI / 2, 0.52, [9, 11], "S'asseoir devant la voyante");
  spot(9.4, 11.3, 'Consulter la voyante', () => {
    HM.ballT = 2;
    tone(880, 0.8, 0, 'sine', 0.04);
    tone(1320, 0.8, 0.2, 'sine', 0.03);
    toast(FORTUNES[Math.floor(Math.random() * FORTUNES.length)]);
  });
  const HM = { scare: 0, scT: 0, moan: 3, organT: 0, auto: 9, grimT: 0, mirT: 0, ballT: 0, bolt: 5, flash: 0, spi: 0 };
  anim(dt => {
    const t = PV.t,
      P = PV.player.position;
    pend.rotation.z = Math.sin(t * 2.4) * 0.35;
    chand.rotation.z = Math.sin(t * 0.9) * 0.06;
    chand.rotation.x = Math.cos(t * 0.7) * 0.05;
    books.forEach((b, k) => {
      const a = t * 0.8 + (k / books.length) * PI * 2;
      b.position.set(X(-7.5) + Math.cos(a) * 1.6, 1.6 + Math.sin(t * 2 + k) * 0.35, Zp(7) + Math.sin(a) * 1.2);
      b.rotation.set(Math.sin(t * 3 + k) * 0.6, a, 0);
    });
    const seated = PV.pose && Math.hypot(P.x - X(-7), P.z - Zp(10)) < 0.8;
    rock.rotation.x = seated ? 0 : Math.sin(t * 2.2) * 0.12;
    skulls.forEach(({ head, cg }) => {
      head.getWorldPosition(_v);
      const want = Math.atan2(P.x - _v.x, P.z - _v.z) - cg.rotation.y;
      head.rotation.y = Math.max(-1.2, Math.min(1.2, Math.atan2(Math.sin(want), Math.cos(want))));
    });
    ghosts.forEach((g, k) => {
      const u = (Math.sin(t * g.s + k * 2) + 1) / 2;
      let x = g.a[0] + (g.b[0] - g.a[0]) * u,
        z = g.a[1] + (g.b[1] - g.a[1]) * u;
      const dx = P.x - X(x),
        dz = P.z - Zp(z),
        d = Math.hypot(dx, dz);
      /* un fantôme fonce vers le joueur quand il passe tout près */
      if (d < 2.6 && d > 0.6) {
        x += (dx / d) * (2.6 - d) * 0.4;
        z += (dz / d) * (2.6 - d) * 0.4;
        if (!g.boo && d < 1.6) {
          g.boo = 1;
          tone(220, 0.9, 0, 'sine', 0.06);
          tone(180, 0.9, 0.1, 'sine', 0.05);
        }
      } else if (d > 3.5) g.boo = 0;
      g.g.position.set(X(x), 1.5 + Math.sin(t * 2.1 + k) * 0.2, Zp(z));
      g.g.rotation.y = Math.atan2(dx, dz);
    });
    bats.forEach((b, k) => {
      const a = t * (1.6 + k * 0.2) + k * 1.3;
      b.position.set(X(7 + Math.cos(a) * 3.5), 3.1 + Math.sin(t * 3 + k) * 0.3, Zp(-10 + Math.sin(a) * 2.5));
      b.rotation.y = -a;
      b.children[1].rotation.z = Math.sin(t * 20 + k) * 0.6;
      b.children[2].rotation.z = -Math.sin(t * 20 + k) * 0.6;
    });
    /* vampire : le couvercle s'ouvre et il se dresse quand on approche */
    const dv = Math.hypot(P.x - X(0), P.z - Zp(-11));
    if (dv < 3.4 && !HM.scare) {
      HM.scare = 1;
      HM.scT = 0;
      vamp.visible = true;
      noise(0.5, 220, 0.25);
      tone(160, 0.5, 0, 'sawtooth', 0.04);
      tone(980, 0.35, 0.35, 'sawtooth', 0.04);
      tone(1180, 0.35, 0.45, 'sawtooth', 0.035);
      PV.shake = 0.35;
    }
    if (HM.scare) {
      HM.scT += dt;
      const k = Math.min(1, HM.scT / 0.6);
      vLid.rotation.z = k * 1.9;
      vamp.position.y = -1.2 + k * 1.25;
      vamp.rotation.y = Math.atan2(P.x - vamp.position.x, P.z - vamp.position.z);
      const { arms } = vamp.userData;
      arms[0].rotation.x = arms[1].rotation.x = -1.4 * k;
      if (dv > 6 && HM.scT > 3) {
        HM.scare = 0;
        vLid.rotation.z = 0;
        vamp.visible = false;
        vamp.position.y = -1.2;
      }
    }
    /* orgue qui joue tout seul de temps en temps quand on est dans le hall */
    HM.auto -= dt;
    if (HM.auto < 0) {
      HM.auto = 14 + Math.random() * 8;
      if (Math.hypot(P.x - X(-3), P.z - Zp(10)) < 6) organ([7, 6, 5, 0, 2, 1]);
    }
    /* grimoire : lueur verte et livres qui s'affolent */
    if (HM.grimT > 0) HM.grimT -= dt;
    grimGlow.material.opacity = Math.max(0, Math.min(0.6, HM.grimT * 0.4)) * (0.7 + 0.3 * Math.sin(t * 20));
    /* éclairs */
    HM.bolt -= dt;
    if (HM.bolt < 0) {
      HM.bolt = 7 + Math.random() * 6;
      HM.flash = 0.35;
      noise(1.6, 90, 0.35, 0.25);
    }
    HM.flash = Math.max(0, HM.flash - dt);
    winM.emissiveIntensity = HM.flash > 0 ? (Math.sin(HM.flash * 60) > 0 ? 2 : 0.4) : 0.05;
    glow.intensity = 0.9 + (HM.flash > 0 ? 1.4 : 0);
    fogs.forEach((fg, k) =>
      fg.position.set(
        X(-6 + k * 6 + Math.sin(t * 0.3 + k) * 1.5),
        0.12 + k * 0.02,
        Zp(-10 + Math.cos(t * 0.25 + k * 2) * 1.2),
      ),
    );
    /* cercueils qui s'ouvrent */
    pops.forEach(P2 => {
      if (P2.t < 0) return;
      P2.t += dt;
      const k = P2.t < 0.4 ? P2.t / 0.4 : P2.t < 3 ? 1 : Math.max(0, 1 - (P2.t - 3) / 0.6);
      P2.lid.rotation.z = k * 1.8;
      P2.sk.scale.setScalar(Math.max(0.01, k));
      P2.sk.position.y = 0.2 + k * 0.6;
      P2.sk.rotation.y = Math.sin(t * 10) * 0.3 * k;
      if (P2.t > 3.6) P2.t = -1;
    });
    /* araignée : tombe quand on passe dessous, remonte ensuite */
    const ds = Math.hypot(P.x - X(10.5), P.z - Zp(-3.5));
    if (ds < 1.8 && HM.spi <= 0) {
      HM.spi = 3;
      noise(0.5, 2500, 0.15);
    }
    if (HM.spi > 0) HM.spi -= dt;
    const sy =
      HM.spi > 2.4
        ? 3.4 - (3 - HM.spi) * 3.2
        : HM.spi > 0.8
          ? 1.5 + Math.sin(t * 6) * 0.08
          : HM.spi > 0
            ? 3.4 - HM.spi * 2.4
            : 3.4;
    spider.position.y += (sy - spider.position.y) * Math.min(1, dt * 12);
    spider.rotation.y += dt * 2;
    /* miroir maudit */
    if (HM.mirT > 0) {
      HM.mirT -= dt;
      mGhost.position.y = 1.8 + Math.sin(t * 15) * 0.05;
      if (HM.mirT <= 0) mGhost.visible = false;
    }
    /* boule de cristal */
    if (HM.ballT > 0) HM.ballT -= dt;
    ball.scale.setScalar(1 + (HM.ballT > 0 ? 0.15 * Math.sin(t * 12) : 0.04 * Math.sin(t * 2)));
    /* gémissements lointains */
    HM.moan -= dt;
    if (HM.moan < 0) {
      HM.moan = 6 + Math.random() * 5;
      tone(110 + Math.random() * 40, 1.6, 0, 'sine', 0.03);
      tone(95 + Math.random() * 30, 1.8, 0.3, 'triangle', 0.02);
    }
  });
}

export function buildFantasia3() {
  const cw = PV.curWhere;
  PV.curWhere = -1;
  _v = new THREE.Vector3();
  _w = new THREE.Vector3();
  _blk = new THREE.Color(0x000000);
  _l = new THREE.Vector3();
  _yUp = new THREE.Vector3(0, 1, 0);
  buildPieuvre();
  buildBalloons();
  buildSlide();
  buildForce();
  buildManor();
  PV.curWhere = -1;
  /* bancs et lampadaires près des nouvelles attractions */
  for (const [x, z, r] of [
    [-182.5, -70, PI / 2],
    [-166.5, -46, -PI / 2],
    [-166.5, -55.6, -PI / 2],
    [-140, -90, PI],
    [-109.5, -66, -PI / 2],
    [-109.5, -76, -PI / 2],
  ])
    parkBench(x, z, r);
  for (const [x, z] of [
    [-182.5, -92],
    [-166.8, -66],
    [-140.5, -70],
    [-109.5, -84],
  ])
    lamp(x, z);
  PV.curWhere = cw;
}
export function updateFantasia3(dt) {
  if (!FUN.pieuvre) return;
  const P = PV.player.position,
    near = PV.inside < 0 && P.x < -60 && P.x > -230 && P.z < 10 && P.z > -170;
  updatePieuvre(dt, near);
  updateBalloons(dt, near);
  updateSlide(dt, near);
  updateForce(dt, near);
}
