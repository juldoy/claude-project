import * as THREE from 'three';
import { addSway, breakable } from '../world/sway.js';
import { PV } from '../core/state.js';
import { FARM_DX } from './farm.js';
import { SKINS, gc, person } from '../characters.js';
import { PI, scene } from '../core/engine.js';
import {
  M,
  T,
  TM,
  blob,
  box,
  chrome,
  colliders,
  emit,
  glassMat,
  label,
  merged,
  rnd,
  solidMesh,
  steps,
  uvScale,
} from '../core/textures.js';
import { buildBeach } from './beach.js';
import { buildPlaces } from './buildings.js';
import { buildCasinoInside, buildCasinoOutside } from './casino.js';
import { buildInterior } from './interiors.js';
import { addCoin } from './islands.js';
import { setPose } from '../player/player.js';
import { makeCar } from '../vehicles/car.js';
import { buildScatter } from '../world/scatter.js';
import { addBench, addProp } from '../world/props.js';

/* ---------- La ville ---------- */
export const B = [
  {
    n: 'Ta maison',
    k: 'maison',
    x: -36,
    s: -1,
    c: 0xf0d58a,
    roof: 0x6b3a2e,
    door: 0x8e2b23,
    wall: 0xfdf2d0,
    rug: 0x3d7ea6,
  },
  {
    n: 'Maison bleue',
    k: 'maison',
    x: -18,
    s: -1,
    c: 0x86a9c9,
    roof: 0x3a3d46,
    door: 0xf4f1e8,
    wall: 0xe3eef8,
    rug: 0xc0392b,
  },
  { n: 'Dépanneur', k: 'depanneur', x: 18, s: -1, c: 0xa8553a, sign: ['DÉPANNEUR', '#c81e1e', '#fff'], wall: 0xf4f4f4 },
  { n: 'Banque', k: 'banque', x: 36, s: -1, c: 0xd8d4cb, sign: ['BANQUE', '#1d3c6e', '#f3e7c3'], wall: 0xdfe4ea },
  {
    n: 'Pizzeria',
    k: 'pizzeria',
    x: -36,
    s: 1,
    c: 0x9b4a32,
    sign: ['PIZZERIA', '#1e6b34', '#fff'],
    wall: 0xf6e7c8,
    awn: ['#1e6b34', '#f4f1e8'],
  },
  {
    n: 'Café',
    k: 'cafe',
    x: -18,
    s: 1,
    c: 0x6e5a4c,
    sign: ['CAFÉ', '#2b1d16', '#f2c27b'],
    wall: 0xefe0cf,
    awn: ['#2b1d16', '#d9b48a'],
  },
  {
    n: 'Maison rouge',
    k: 'maison',
    x: 18,
    s: 1,
    c: 0xb5503f,
    roof: 0x2f2f33,
    door: 0x2f4f3a,
    wall: 0xfbe9e7,
    rug: 0x2e7d32,
  },
  { n: 'Garage', k: 'garage', x: 36, s: 1, c: 0x8b8f93, sign: ['GARAGE', '#e98b0c', '#1b1b1b'], wall: 0xb0bec5 },
];
export const spots = [],
  coins = [],
  npcs = [];
export let cars = [],
  poles = [];
export function makeWindow(w, h, shutter) {
  const g = new THREE.Group(),
    fr = M(0xf5f3ee, 0.6);
  const b = (ww, hh, dd, m, x, y, z) => {
    const o = new THREE.Mesh(new THREE.BoxGeometry(ww, hh, dd), m);
    o.position.set(x, y, z);
    o.receiveShadow = true;
    g.add(o);
    return o;
  };
  b(w, h, 0.04, glassMat, 0, 0, 0.02);
  b(w + 0.2, 0.12, 0.16, fr, 0, h / 2, 0.06);
  b(w + 0.3, 0.1, 0.3, fr, 0, -h / 2 - 0.04, 0.12);
  b(0.12, h, 0.16, fr, -w / 2, 0, 0.06);
  b(0.12, h, 0.16, fr, w / 2, 0, 0.06);
  b(0.06, h, 0.1, fr, 0, 0, 0.06);
  b(w, 0.06, 0.1, fr, 0, 0, 0.06);
  if (shutter) for (const sx of [-1, 1]) b(w * 0.42, h + 0.1, 0.05, M(shutter, 0.7), sx * (w / 2 + w * 0.25), 0, 0.05);
  return g;
}
export function gableRoof(W, D, rh, wallMat, roofMat) {
  const g = new THREE.Group();
  const sh = new THREE.Shape();
  sh.moveTo(-D / 2, 0);
  sh.lineTo(D / 2, 0);
  sh.lineTo(0, rh);
  sh.closePath();
  const pg = new THREE.ExtrudeGeometry(sh, { depth: W, bevelEnabled: false });
  pg.rotateY(PI / 2);
  pg.translate(-W / 2, 0, 0);
  const pm = new THREE.Mesh(pg, [wallMat, wallMat]);
  pm.castShadow = pm.receiveShadow = true;
  g.add(pm);
  const a = Math.atan2(rh, D / 2),
    len = Math.hypot(D / 2, rh) + 0.7;
  for (const s of [-1, 1]) {
    const geo = new THREE.BoxGeometry(W + 0.9, 0.16, len);
    uvScale(geo, W + 0.9, 0.16, len, 2.2);
    const m = new THREE.Mesh(geo, roofMat);
    m.rotation.x = s * a;
    m.position.set(0, rh / 2 + 0.08 * Math.cos(a), s * (D / 4 + 0.08 * Math.sin(a)));
    m.castShadow = m.receiveShadow = true;
    g.add(m);
  }
  const ridge = new THREE.Mesh(new THREE.BoxGeometry(W + 0.95, 0.14, 0.3), M(0x2a2a2a, 0.8));
  ridge.position.y = rh + 0.05;
  g.add(ridge);
  return g;
}
export function buildBuilding(b, i) {
  PV.curWhere = -1;
  const s = b.s,
    g = new THREE.Group();
  g.position.set(b.x, 0, s * 15);
  g.rotation.y = s < 0 ? 0 : PI;
  scene.add(g);
  const P = { parent: g };
  const W = 12,
    D = 10,
    F = D / 2;
  colliders.push({ x0: b.x - W / 2, x1: b.x + W / 2, z0: s * 15 - D / 2, z1: s * 15 + D / 2 });
  const put = (o, x, y, z, ry = 0) => {
    o.position.set(x, y, z);
    o.rotation.y = ry;
    g.add(o);
    return o;
  };
  if (b.k === 'maison') {
    const h = 4.2,
      wm = TM(T.siding(b.c), 'ws' + b.c);
    box(W, h, D, 0, 0, 0, 0, { ...P, mat: wm, ts: 1.8 });
    box(W + 0.3, 0.5, D + 0.3, 0, 0, 0, 0, { ...P, mat: TM(T.concrete(), 'cc'), ts: 3 });
    for (const [x, z] of [
      [-W / 2, -F],
      [W / 2, -F],
      [-W / 2, F],
      [W / 2, F],
    ])
      box(0.28, h, 0.28, 0xf5f3ee, x, 0, z, P);
    put(gableRoof(W, D, 3, wm, TM(T.shingle(b.roof), 'sh' + b.roof)), 0, h, 0);
    box(1, 3.2, 1, 0, 3.4, h + 0.4, -1.4, { ...P, mat: TM(T.brick(0x8a3b2b), 'bkc'), ts: 1.5 });
    for (const x of [-3.7, 3.7]) put(makeWindow(1.8, 1.5, b.roof), x, 2.1, F + 0.01);
    for (const sx of [-1, 1])
      for (const z of [-2.4, 2.4]) put(makeWindow(1.4, 1.3, null), sx * (W / 2 + 0.01), 2.2, z, (sx * PI) / 2);
    box(1.4, 2.5, 0.12, b.door, 0, 0.35, F + 0.06, P);
    box(1.7, 2.75, 0.1, 0xf5f3ee, 0, 0.35, F + 0.03, P);
    const kn = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 6), chrome);
    kn.position.set(0.5, 1.55, F + 0.16);
    g.add(kn);
    box(4.2, 0.3, 2.2, 0, 0, 0, F + 1.1, { ...P, mat: TM(T.wood(0x9c7a55), 'wdp'), ts: 2, shadow: false });
    /* poteaux du porche : solides */
    for (const x of [-1.9, 1.9]) solidMesh(box(0.16, 2.7, 0.16, 0xf5f3ee, x, 0.3, F + 2, P), 0.12);
    const pr = box(4.6, 0.14, 2.5, 0, 0, 3.05, F + 1.15, { ...P, mat: TM(T.shingle(b.roof), 'sh' + b.roof) });
    pr.rotation.x = 0.18;
    box(1.6, 0.15, 0.6, 0, 0, 0, F + 2.5, { ...P, mat: TM(T.concrete(), 'cc'), ts: 3, shadow: false });
    for (const x of [-4.9, 4.9]) {
      const bush = new THREE.Mesh(blob(0.9), M(0x3f7a33, 0.9));
      bush.position.set(x, 0.6, F + 0.9);
      bush.castShadow = true;
      g.add(bush);
    }
    /* boîte aux lettres : objet physique (solide, revole quand une auto la frappe) */
    {
      const mg = new THREE.Group(),
        MP = { parent: mg };
      box(0.35, 0.35, 0.5, 0x26323a, 0, 1.0, 0, MP);
      box(0.08, 1.0, 0.08, 0x5d4037, 0, 0, 0, MP);
      box(0.03, 0.22, 0.08, 0xd32f2f, 0.19, 1.1, -0.1, MP);
      g.updateMatrixWorld(true);
      mg.position.copy(g.localToWorld(new THREE.Vector3(3.2, 0, F + 4.6)));
      mg.rotation.y = g.rotation.y;
      scene.add(mg);
      addProp(mg, 0.05, { bounce: 0.35, snd: 650 });
    }
  } else {
    const shop = b.k,
      h = shop === 'banque' ? 7 : 5.6;
    const wm = shop === 'banque' ? TM(T.stone(), 'stone') : TM(T.brick(b.c), 'bk' + b.c);
    box(W, h, D, 0, 0, 0, 0, { ...P, mat: wm, ts: shop === 'banque' ? 3 : 2 });
    box(W + 0.4, 0.45, D + 0.4, 0x3a3d42, 0, h, 0, P);
    box(W + 0.2, 0.25, D + 0.2, 0xece8df, 0, h - 0.4, 0, P);
    if (shop === 'banque') {
      box(W + 1, 0.4, 3, 0, 0, 0, F + 1.3, { ...P, mat: TM(T.stone(), 'stone'), ts: 3, shadow: false });
      /* perron : marche où l'on monte (sinon on passe au travers), en coordonnées du monde (le groupe est tourné si s > 0) */
      {
        const zc = s * 15 + (s < 0 ? 1 : -1) * (F + 1.3);
        steps.push({ x0: b.x - (W + 1) / 2, x1: b.x + (W + 1) / 2, z0: zc - 1.5, z1: zc + 1.5, h: 0.4 });
      }
      for (const x of [-4.2, -2.3, 2.3, 4.2]) {
        const c = new THREE.Mesh(
          gc('col', () => new THREE.CylinderGeometry(0.32, 0.38, 4.6, 16)),
          M(0xf0ece3, 0.5),
        );
        c.position.set(x, 2.7, F + 2.2);
        c.castShadow = true;
        g.add(c);
        solidMesh(c, 0.4);
      }
      box(W, 0.6, 3.2, 0xece8df, 0, 5, F + 1.4, P);
      const sh = new THREE.Shape();
      sh.moveTo(-6, 0);
      sh.lineTo(6, 0);
      sh.lineTo(0, 1.6);
      sh.closePath();
      const pd = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: 0.5, bevelEnabled: false }), M(0xf0ece3, 0.5));
      pd.position.set(0, 5.6, F + 2.6);
      pd.castShadow = true;
      g.add(pd);
      box(2.2, 3.2, 0.12, 0x5b4636, 0, 0.4, F + 0.06, P);
      box(2.6, 3.5, 0.1, 0xcfc8b8, 0, 0.4, F + 0.03, P);
      for (const x of [-3.8, 3.8]) put(makeWindow(1.6, 2.4, null), x, 2.4, F + 0.01);
      const l = label(b.sign[0], b.sign[1], b.sign[2], 5, 0.9, g);
      l.position.set(0, 4.4, F + 0.06);
    } else if (shop === 'garage') {
      box(5.6, 3.6, 0.1, 0, -2.6, 0, F + 0.05, {
        ...P,
        mat: TM(T.rolldoor(), 'rd', { roughness: 0.5, metalness: 0.4 }),
        ts: 4,
      });
      box(6, 3.9, 0.08, 0x2a2d31, -2.6, 0, F + 0.02, P);
      box(1.3, 2.5, 0.1, 0x2a2d31, 3.2, 0, F + 0.05, P);
      put(makeWindow(1.6, 1.4, null), 3.2, 3.6, F + 0.01);
      put(makeWindow(1.2, 1.6, null), 5, 1.6, F + 0.01);
      const l = label(b.sign[0], b.sign[1], b.sign[2], 6, 1.2, g);
      l.position.set(0, 4.55, F + 0.06);
      /* pile de pneus : solide à pied, chaque pneu revole quand une auto la frappe */
      g.updateMatrixWorld(true);
      const tp = g.localToWorld(new THREE.Vector3(5.2, 0, F + 1.2));
      for (let k = 0; k < 3; k++) {
        const tg = new THREE.Group(),
          tr = new THREE.Mesh(
            gc('tireS', () => new THREE.TorusGeometry(0.36, 0.16, 8, 16)),
            M(0x161616, 0.95),
          );
        tr.rotation.x = PI / 2;
        tr.castShadow = true;
        tg.add(tr);
        tg.position.set(tp.x, 0.17 + k * 0.32, tp.z);
        scene.add(tg);
        addProp(tg, 0.04, { bounce: 0.45, snd: 180 });
      }
    } else {
      box(2, 2.9, 0.08, 0x22272b, 0, 0, F + 0.05, P);
      const dg = box(1.6, 2.5, 0.04, 0, 0, 0.1, F + 0.1, { ...P, mat: glassMat });
      for (const x of [-3.6, 3.6]) {
        box(3.7, 2.6, 0.08, 0x22272b, x, 0.4, F + 0.03, P);
        box(3.4, 2.3, 0.04, 0, x, 0.55, F + 0.08, { ...P, mat: glassMat });
      }
      box(W, 0.5, 0.12, 0x22272b, 0, 0, F + 0.07, P);
      const aw = box(W + 0.2, 0.08, 2, 0, 0, 3.6, F + 0.95, {
        ...P,
        mat: TM(T.stripes(...b.awn), 'aw' + b.awn, { roughness: 0.8, side: THREE.DoubleSide }),
        ts: 2,
      });
      aw.rotation.x = 0.32;
      const l = label(b.sign[0], b.sign[1], b.sign[2], 7.5, 1.4, g);
      l.position.set(0, 4.75, F + 0.06);
      {
        /* banc solide (on s'y assoit par le point « S'asseoir ») ; éclate quand une auto le frappe (addBench) */
        g.updateMatrixWorld(true);
        const c = g.localToWorld(new THREE.Vector3(-4.6, 0, F + 1.6));
        addBench(c.x, c.z, g.rotation.y);
      }
    }
  }
}
/* au départ : les passants trop proches du joueur sont repoussés plus loin sur leur trajet (au hasard sur le reste du trajet),
   pour ne pas apparaître entouré de monde (et habiller moins de PNJ à la première image) */
export function spreadWalkers(px, pz, R = 32) {
  for (const n of npcs) {
    if (n.mode !== 'walk' || n.p == null) continue;
    const c0 = n.c || 0,
      lm = n.lim || 64,
      a = n.alongX ? px : pz,
      dq = n.fix - (n.alongX ? pz : px);
    if (Math.abs(dq) >= R) continue;
    const need = Math.sqrt(R * R - dq * dq);
    if (Math.abs(n.p - a) >= need) continue;
    /* point au hasard sur la partie du trajet hors du cercle (pas tous au même endroit) */
    const lo = c0 - lm,
      hi = c0 + lm,
      L1 = Math.max(0, a - need - 2 - lo),
      L2 = Math.max(0, hi - (a + need + 2));
    let p;
    if (L1 + L2 > 0) {
      const u = rnd() * (L1 + L2);
      p = u < L1 ? lo + u : a + need + 2 + (u - L1);
    } else p = Math.abs(lo - a) > Math.abs(hi - a) ? lo : hi;
    n.p = p;
    n.dir = rnd() < 0.5 ? 1 : -1;
    const wy = n.beach ? 0 : 0.15;
    if (n.alongX) n.g.position.set(p, wy, n.fix);
    else n.g.position.set(n.fix, wy, p);
  }
}

export function buildCity() {
  const gm = TM(T.grass(), 'grass', { roughness: 1 });
  gm.map.repeat.set(520, 360);
  /* sol prolongé vers l'ouest (route de la ferme, x jusqu'à -850) */
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(1300, 900), gm);
  ground.rotation.x = -PI / 2;
  ground.position.x = -200;
  ground.receiveShadow = true;
  scene.add(ground);
  const am = TM(T.asphalt(), 'asph', { roughness: 0.95 });
  const rx = new THREE.Mesh(new THREE.PlaneGeometry(150, 8), am);
  rx.rotation.x = -PI / 2;
  rx.position.y = 0.02;
  rx.receiveShadow = true;
  scene.add(rx);
  const amz = am.clone();
  amz.map = am.map.clone();
  amz.map.needsUpdate = true;
  amz.map.repeat.set(2, 40);
  const rz = new THREE.Mesh(new THREE.PlaneGeometry(8, 112), amz);
  rz.rotation.x = -PI / 2;
  rz.position.set(0, 0.021, -19);
  amz.map.repeat.set(2, 30);
  {
    const cm2 = am.clone();
    cm2.map = am.map.clone();
    cm2.map.repeat.set(4, 4);
    cm2.map.needsUpdate = true;
    const cds = new THREE.Mesh(new THREE.CircleGeometry(7, 40), cm2);
    cds.rotation.x = -PI / 2;
    cds.position.set(0, 0.024, 37);
    cds.receiveShadow = true;
    scene.add(cds);
    const rg = new THREE.Mesh(new THREE.RingGeometry(7, 8.6, 48), TM(T.concrete(), 'cc'));
    rg.rotation.x = -PI / 2;
    rg.position.set(0, 0.1, 37);
    rg.receiveShadow = true;
    scene.add(rg);
    const ci = new THREE.Mesh(new THREE.CircleGeometry(2.2, 32), M(0x4f8f3a, 1));
    ci.rotation.x = -PI / 2;
    ci.position.set(0, 0.12, 37);
    scene.add(ci);
    const trG = new THREE.Group(),
      tr = new THREE.Mesh(blob(1.1), M(0x3f7a33, 0.9));
    trG.position.set(0, 0, 37);
    scene.add(trG);
    tr.position.set(0, 1.2, 0);
    tr.castShadow = true;
    trG.add(tr);
    /* arbuste du rond-point : solide à pied, ses branches plient quand on le pousse ; arraché par une auto rapide */
    const trC = { x0: -1.2, x1: 1.2, z0: 35.8, z1: 38.2 };
    colliders.push(trC);
    addSway(tr, trC, { soft: true, amp: 0.18, k: 26 });
    breakable(trG, trC, 'Arbuste du rond-point arraché!');
  }
  rz.receiveShadow = true;
  scene.add(rz);
  am.map.repeat.set(40, 2);
  const line = M(0xf2cc3a, 0.6),
    white = M(0xf0f0f0, 0.6);
  for (let x = -72; x < 72; x += 6)
    if (Math.abs(x) > 6) box(2.4, 0.01, 0.2, 0, x, 0.03, 0, { mat: line, shadow: false });
  for (let z = -72; z < 28; z += 6)
    if (Math.abs(z) > 6) box(0.2, 0.01, 2.4, 0, 0, 0.03, z, { mat: line, shadow: false });
  for (let i = -3; i <= 3; i++)
    for (const z of [-5.5, 5.5]) box(0.6, 0.01, 2.6, 0, i * 1.1, 0.03, z, { mat: white, shadow: false });
  for (let i = -3; i <= 3; i++)
    for (const x of [-5.5, 5.5]) box(2.6, 0.01, 0.6, 0, x, 0.03, i * 1.1, { mat: white, shadow: false });
  const cm = TM(T.concrete(), 'cc');
  const curb = M(0x9d9a94, 0.9);
  for (const s of [-1, 1]) {
    /* trottoirs est-ouest prolongés jusqu'au bord de la rue nord-sud (x = ±4) : plus de carré de gazon aux coins du carrefour */
    box(68, 0.15, 3, 0, s * 38, 0, -5.5, { mat: cm, step: true, ts: 3, shadow: false });
    box(68, 0.15, 3, 0, s * 38, 0, 5.5, { mat: cm, step: true, ts: 3, shadow: false });
    const sl = s < 0 ? 66 : 24.5,
      sc = s < 0 ? -39 : 18.25;
    box(3, 0.15, sl, 0, -5.5, 0, sc, { mat: cm, step: true, ts: 3, shadow: false });
    box(3, 0.15, sl, 0, 5.5, 0, sc, { mat: cm, step: true, ts: 3, shadow: false });
    for (const z of [-4.05, 4.05]) box(67.9, 0.17, 0.12, 0, s * 38.05, 0, z, { mat: curb, step: true, shadow: false });
    for (const x of [-4.05, 4.05]) box(0.12, 0.17, sl, 0, x, 0, sc, { mat: curb, step: true, shadow: false });
  }
  /* raccords de trottoir (Jul : « carrés de gazon ») : vers la promenade de l'est (x 72..75) et vers la zone industrielle (z -75..-72) */
  box(3, 0.15, 3, 0, 73.5, 0, 5.5, { mat: cm, step: true, ts: 3, shadow: false });
  box(3, 0.17, 0.12, 0, 73.5, 0, 4.05, { mat: curb, step: true, shadow: false });
  for (const x of [-5.5, 5.5]) {
    box(3, 0.15, 3, 0, x, 0, -73.5, { mat: cm, step: true, ts: 3, shadow: false });
    box(0.12, 0.17, 3, 0, Math.sign(x) * 4.05, 0, -73.5, { mat: curb, step: true, shadow: false });
  }
  for (const x of [-60, -27, -9, 9, 27, 60])
    for (const z of [-6.6, 6.6]) {
      const g = new THREE.Group();
      g.position.set(x, 0, z);
      const pm = M(0x2f3a44, 0.5, 0.6);
      const post = new THREE.Mesh(
        gc('post', () => new THREE.CylinderGeometry(0.07, 0.12, 4.4, 10)),
        pm,
      );
      post.position.y = 2.2;
      post.castShadow = true;
      g.add(post);
      const arm = new THREE.Mesh(
        gc('arm', () => new THREE.BoxGeometry(0.06, 0.06, 1.1)),
        pm,
      );
      arm.position.set(0, 4.35, -Math.sign(z) * 0.5);
      g.add(arm);
      const head = new THREE.Mesh(
        gc('lamp', () => new THREE.CylinderGeometry(0.12, 0.3, 0.22, 12)),
        pm,
      );
      head.position.set(0, 4.25, -Math.sign(z) * 1.0);
      g.add(head);
      const bulb = new THREE.Mesh(
        gc('bulb', () => new THREE.SphereGeometry(0.13, 10, 6)),
        emit(0xfff1c4),
      );
      bulb.position.set(0, 4.12, -Math.sign(z) * 1.0);
      g.add(bulb);
      scene.add(g);
      const c = { x0: x - 0.15, x1: x + 0.15, z0: z - 0.15, z1: z + 0.15 };
      const Pl = { g, c, down: 0, ang: 0, va: 0 };
      c.pole = Pl;
      colliders.push(c);
      poles.push(Pl);
    }
  for (const [x, z] of [
    [-12, -6.4],
    [12, 6.4],
    [-45, 6.4],
    [45, -6.4],
    [-24, -6.4],
    [30, 6.4],
    [-6.4, -20],
    [6.4, -48],
    [-6.4, 16],
  ]) {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    const hm = M(0xc4161c, 0.5);
    const h = new THREE.Mesh(
      gc('hyd', () => new THREE.CylinderGeometry(0.16, 0.2, 0.7, 12)),
      hm,
    );
    h.position.y = 0.5;
    h.castShadow = true;
    g.add(h);
    const tp = new THREE.Mesh(
      gc('hydt', () => new THREE.SphereGeometry(0.17, 10, 6, 0, PI * 2, 0, PI / 2)),
      hm,
    );
    tp.position.y = 0.85;
    g.add(tp);
    for (const s2 of [-1, 1]) {
      const nz = new THREE.Mesh(
        gc('hydn', () => new THREE.CylinderGeometry(0.06, 0.06, 0.14, 8).rotateZ(PI / 2)),
        M(0xd4af37, 0.4, 0.6),
      );
      nz.position.set(s2 * 0.2, 0.6, 0);
      g.add(nz);
    }
    const base = new THREE.Mesh(
      gc('hydb', () => new THREE.CylinderGeometry(0.24, 0.24, 0.12, 12)),
      hm,
    );
    base.position.y = 0.2;
    g.add(base);
    scene.add(g);
    const c = { x0: x - 0.22, x1: x + 0.22, z0: z - 0.22, z1: z + 0.22 };
    const P = { g, c, down: 0, ang: 0, va: 0, hyd: true, home: [x, z] };
    c.pole = P;
    colliders.push(c);
    poles.push(P);
  }
  B.forEach((b, i) => {
    buildBuilding(b, i);
    buildInterior(i, b);
  });
  buildCasinoOutside();
  PV.CASI = B.length;
  B.push({ n: 'Casino Royal', k: 'casino', x: 34, s: 0 });
  buildCasinoInside(PV.CASI);
  buildPlaces();
  PV.curWhere = -1;
  const trunks = [],
    leaves = [],
    tc = new THREE.Color(),
    m4 = new THREE.Matrix4(),
    q = new THREE.Quaternion(),
    v = new THREE.Vector3(),
    sc = new THREE.Vector3();
  const tg = new THREE.CylinderGeometry(0.16, 0.28, 1, 7),
    cones = [new THREE.ConeGeometry(1, 1, 9)],
    bl = [blob(1, 1), blob(1, 1)];
  let n = 0;
  while (n < 80) {
    const x = (rnd() - 0.5) * 136,
      z = (rnd() - 0.5) * 136;
    if (
      Math.abs(x) < 8 ||
      Math.abs(z) < 8 ||
      (Math.abs(z) < 23 && Math.abs(x) < 45) ||
      (x > 43 && x < 61 && z > 6 && z < 22) ||
      z > 33 ||
      (x > 22 && x < 70 && z > 16) ||
      (x > -66 && x < 60 && z < -23 && z > -66) ||
      (z < -58 && Math.abs(x) < 62) ||
      (x > 56 && z < -3)
    )
      continue;
    n++;
    /* hôpital (entre la pizzeria et l'école) et devant lui, de l'autre côté de la rue : pas d'arbre (vue dégagée) */
    if (x > -92 && x < -40 && z > -24 && z < 34) continue;
    const sz = 0.8 + rnd() * 0.6,
      pine = rnd() < 0.5;
    const th = pine ? 1.6 * sz : 2.2 * sz;
    trunks.push({
      g: tg,
      m: m4.clone().compose(v.set(x, th / 2, z), q.identity(), sc.set(sz, th, sz)),
      c: new THREE.Color(0x5a3e2b),
    });
    colliders.push({ x0: x - 0.3, x1: x + 0.3, z0: z - 0.3, z1: z + 0.3 });
    if (pine) {
      for (let k = 0; k < 4; k++) {
        const r = (1.9 - k * 0.4) * sz,
          hh = 2 * sz;
        tc.setHSL(0.33 + rnd() * 0.04, 0.45, 0.18 + rnd() * 0.06);
        leaves.push({
          g: cones[0],
          m: m4
            .clone()
            .compose(
              v.set(x, th + k * 1.05 * sz + hh / 2 - 0.3, z),
              q.setFromAxisAngle(sc.set(0, 1, 0), rnd() * 3),
              sc.set(r, hh, r),
            ),
          c: tc.clone(),
        });
      }
    } else {
      for (let k = 0; k < 5; k++) {
        const r = (1.1 + rnd() * 0.6) * sz,
          a = rnd() * PI * 2,
          d = k ? 0.9 * sz : 0;
        tc.setHSL(0.24 + rnd() * 0.07, 0.5, 0.27 + rnd() * 0.1);
        leaves.push({
          g: bl[k % 2],
          m: m4
            .clone()
            .compose(
              v.set(x + Math.cos(a) * d, th + 1.1 * sz + (k ? rnd() * 0.8 : 0.6) * sz, z + Math.sin(a) * d),
              q.setFromAxisAngle(sc.set(0, 1, 0), rnd() * 6),
              sc.set(r, r, r),
            ),
          c: tc.clone(),
        });
      }
    }
  }
  merged(trunks);
  merged(leaves);
  const cl = [];
  for (let k = 0; k < 14; k++) {
    const x = (rnd() - 0.5) * 400,
      z = (rnd() - 0.5) * 400,
      y = 70 + rnd() * 30;
    for (let j = 0; j < 5; j++) {
      const r = 6 + rnd() * 6;
      cl.push({
        g: bl[0],
        m: m4
          .clone()
          .compose(
            v.set(x + (rnd() - 0.5) * 20, y + rnd() * 3, z + (rnd() - 0.5) * 10),
            q.identity(),
            sc.set(r * 1.6, r * 0.6, r),
          ),
        c: new THREE.Color(0xffffff),
      });
    }
  }
  const clouds = merged(cl);
  clouds.material = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 1,
    emissive: 0xffffff,
    emissiveIntensity: 0.55,
    fog: false,
  });
  clouds.castShadow = false;
  colliders.push(
    { x0: -700, x1: -470, z0: -178, z1: -165 }, // (nord ouvert de x=-470 à 440 : route de l'aéroport, voir airport.js)
    { x0: -720, x1: -660, z0: -178, z1: 62 }, // limite ouest (après la ferme, x≈-570..-650)
    // côte ouverte sur toute la longueur : la mer couvre tout le sud (x -850..450, voir buildBeach)
    { x0: -870, x1: -660, z0: 40, z1: 57 }, // rivage au-delà de la limite ouest (pas d'accès à la zone hors carte)
    { x0: 440, x1: 500, z0: -178, z1: 59.5 }, // limite est (après le Stade Boréal, x≈322-422)
    // (zone au nord du stade ouverte : Aréna Petiteville, x≈216-288, z≈-160..-88)
    { x0: 69, x1: 176.5, z0: -178, z1: -160.5 },
    { x0: -870, x1: 470, z0: 405, z1: 420 }, // limites de la mer
    { x0: -870, x1: -850, z0: 40, z1: 420 },
    { x0: 450, x1: 470, z0: -80, z1: 420 },
  );
  const cpos = [
    [-28, 5.5],
    [-8, -5.5],
    [8, 5.5],
    [28, -5.5],
    [52, 0],
    [-52, 0],
    [0, 30],
    [0, -30],
    [0, 58],
    [-55, -35],
    [45, 40],
    [-42, 48],
    [60, -50],
    [25, -60],
    [-10, 40],
  ];
  cpos.forEach(([x, z]) => addCoin(x, z, -1));
  const shirts = [0x3b6ea5, 0x8e5aa8, 0x2f8f7a, 0xd2793a, 0xd9b43c, 0xb83b4a];
  /* centre-ville un peu moins peuplé (Jul, 25 déc. 2026 : mémoire et fluidité) : 7 + 11 passants au lieu de 10 + 14 */
  for (let i = 0; i < 10; i++) {
    if (i && i % 3 === 0) continue;
    const g = person(
      shirts[i % 6],
      [0x2c3e50, 0x5d4a3a, 0x8a2a4a, 0x2a4d7a][i % 4],
      SKINS[(i * 3) % 5],
      [0x3b2a1a, 0x111111, 0x8a5a2b, 0x222222, 0xc9a55a][(i * 2) % 5],
      i % 2 === 0,
    );
    const alongX = i % 3 !== 2,
      side = i % 2 ? 1 : -1;
    /* trajets nord-sud : seulement sur les trottoirs (z -70..29), jamais jusque dans la mer (z > 59) */
    const pr = (rnd() - 0.5) * 120;
    npcs.push({
      g,
      mode: 'walk',
      alongX,
      fix: side * 5.5,
      ...(alongX ? { p: pr } : { c: -20.5, lim: 49, p: -20.5 + pr * 0.8 }),
      dir: rnd() < 0.5 ? 1 : -1,
      sp: 1.4 + rnd() * 0.8,
    });
  }
  for (let i = 0; i < 14; i++) {
    if (i % 4 === 3) continue;
    const fem = i % 2 === 1,
      g = person(
        [0xe53935, 0x43a047, 0xfdd835, 0x1e88e5, 0x8e24aa, 0xff7043, 0x00897b, 0xf06292][i % 8],
        [0x2c3e50, 0x5b7fa6, 0x1b1b1b, 0xd2b48c, 0x5d4037][i % 5],
        SKINS[(i * 2 + 1) % 5],
        [0x3b2a1a, 0x111111, 0x8a5a2b, 0xc9a55a, 0x6b4423][i % 5],
        fem,
      );
    if (i < 6) {
      npcs.push({
        g,
        mode: 'walk',
        alongX: true,
        fix: (i % 2 ? 1 : -1) * 5.5,
        p: (rnd() - 0.5) * 110,
        dir: rnd() < 0.5 ? 1 : -1,
        sp: 1.2 + rnd() * 0.9,
      });
    } else if (i < 11) {
      npcs.push({
        g,
        mode: 'walk',
        alongX: false,
        fix: ((i >> 1) % 2 ? 1 : -1) * 5.5 /* répartis des deux côtés de la rue (avant : 3 sur 4 du même côté) */,
        c: -39,
        lim: 31,
        p: -39 + (rnd() - 0.5) * 60,
        dir: rnd() < 0.5 ? 1 : -1,
        sp: 1.2 + rnd() * 0.8,
      });
    } else {
      /* (avant : 3 passants sur 22 m de trottoir au nord du carrefour, toujours en grappe) */
      npcs.push({
        g,
        mode: 'walk',
        alongX: true,
        fix: (i % 2 ? 1 : -1) * 5.5,
        p: (rnd() - 0.5) * 120,
        dir: rnd() < 0.5 ? 1 : -1,
        sp: 1.1 + rnd() * 0.6,
      });
    }
  }
  const still = (g, mode, x, z, rot, extra = {}) => {
    const by = extra.baseY || 0;
    g.position.set(x, by, z);
    g.rotation.y = rot;
    npcs.push(Object.assign({ g, mode, home: [x, z, rot, by], ph: rnd() * 6, gy: extra.baseY }, extra));
  };
  [
    [12.95, -8.4, 0],
    [-30.95, 8.4, PI],
    [-12.95, 8.4, PI],
  ].forEach(([x, z, r], k) => {
    const g = person(
      shirts[(k + 2) % 6],
      [0x2a4d7a, 0x5d4a3a, 0x222222][k],
      SKINS[(k * 2 + 1) % 5],
      [0x111111, 0x8a5a2b, 0x3b2a1a][k],
      k === 1,
    );
    still(g, 'sit', x, z, r);
    npcs[npcs.length - 1].home[3] = 0.6 - 0.82 * g.userData.hs;
  });
  for (const [x, z, r] of [
    [13.95, -8.4, 0],
    [-31.95, 8.4, PI],
    [-13.95, 8.4, PI],
    [14.85, -8.4, 0],
    [-31.05 + 0.0, 8.4, PI],
  ].slice(0, 3)) {
    const fz = Math.cos(r);
    spots.push({
      x,
      z,
      r: 1.4,
      where: -1,
      label: "S'asseoir",
      act: () => setPose('sit', x, z, r, 'bench', [x, z + fz * 0.95], 0.57),
    });
  }
  [
    [-9.6, -10.6, PI * 0.8],
    [-8.2, -12.2, PI * 1.2],
    [-10.4, -12.6, PI * 0.3],
  ].forEach(([x, z, r], k) => {
    const g = person(
      [0xd2793a, 0x8e5aa8, 0x2f8f7a][k],
      [0x2a4d7a, 0x8a2a4a, 0x222222][k],
      SKINS[(k * 3 + 2) % 5],
      [0x222222, 0xc9a55a, 0x5a3a1a][k],
      k === 1,
    );
    still(g, 'dance', x, z, r);
  });
  box(0.7, 0.4, 0.28, 0x1b1b1b, -9.2, 0, -11.6, { col: true });
  for (const dx of [-0.2, 0.2]) {
    const sp = new THREE.Mesh(
      gc('spk', () => new THREE.CylinderGeometry(0.1, 0.1, 0.03, 16)),
      M(0x444444, 0.4),
    );
    sp.rotation.x = PI / 2;
    sp.position.set(-9.2 + dx, 0.2, -11.45);
    scene.add(sp);
  }
  still(person(0, 0, SKINS[1], 0x3b2a1a, false, { uniform: 'police', build: 'fit' }), 'idle', 40, -5.8, 0);
  npcs[npcs.length - 1].uniform = true;
  buildBeach(still);
  for (const [x, z, h, c, ty] of [
    [-28, 2, PI / 2, 0xb3121b, 'berline'],
    [10, -2, -PI / 2, 0xf2b705, 'sport'],
    [59.3, -60.5, 0, 0x1d4f8c, 'pickup'],
    [62.9, -60.5, 0, 0x4b5a35, 'jeep'],
    [42, -2, -PI / 2, 0x15171a, 'police'],
    [-46, 2.2, PI / 2, 0xd32f2f, 'moto'],
    [20, 5.2, PI / 2, 0x00897b, 'velo'],
    [-14, -5.3, -PI / 2, 0x7cb342, 'scooter'],
    [66.5, -60.5, 0, 0xf5f5f5, 'camion'],
    [-6.2, -40, PI, 0x111111, 'moto'],
    [32, -38, 0, 0xfdd835, 'velo'],
    [-282 + FARM_DX, 6, -PI / 2, 0x2e7d32, 'tracteur'],
    [6.6, -86, PI, 0xc62828, 'pompier'],
    [-6.6, -82, 0, 0x15171a, 'police'],
    [-286 + FARM_DX, -6, PI / 2, 0x6d4c41, 'pickup'],
  ]) {
    const k = makeCar(c, ty);
    k.position.set(x, 0, z);
    k.rotation.y = k.userData.h = h;
    k.userData.spawn = [x, z, h];
    cars.push(k);
  }
  PV.car = cars[0];
  buildScatter();
}

export function init() {
  B[2].awn = ['#c81e1e', '#f4f1e8'];
}
