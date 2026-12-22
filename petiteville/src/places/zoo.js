import * as THREE from 'three';
import { PV } from '../core/state.js';
import { MASTER, ac, kaching, noise, tone } from '../audio.js';
import { SKINS, person, walkAnim } from '../characters.js';
import { PI, scene } from '../core/engine.js';
import { M, T, TM, blob, box, checker, colliders, label, once, tex } from '../core/textures.js';
import { insideAnims, placeBld, shell } from './buildings.js';
import { panel } from './casino.js';
import { B, npcs, spots } from './city.js';
import { hold } from '../player/eat.js';
import { setPose } from '../player/player.js';
import { hud, toast } from '../ui/hud.js';
import { closeMenu } from '../ui/menus.js';
import { addProp, propSign } from '../world/props.js';

/* ---------- ZOO ---------- */
export const zoo = {
  an: [],
  dol: [],
  seal: null,
  show: { t: -1, next: 20, seated: false },
  spl: [],
  roarT: 0,
  fish: [],
  trainer: null,
  fans: [],
  ball: null,
  hoop: null,
};
export const mapLabels = [];
export function zTexSpots() {
  return once('zgir', () =>
    tex((g, S) => {
      g.fillStyle = '#f3cf7a';
      g.fillRect(0, 0, S, S);
      g.fillStyle = '#9c5a26';
      for (let i = 0; i < 70; i++) {
        const x = Math.random() * S,
          y = Math.random() * S,
          r = 10 + Math.random() * 16;
        g.beginPath();
        for (let k = 0; k < 6; k++) {
          const a = (k / 6) * 6.283,
            rr = r * (0.75 + Math.random() * 0.4);
          g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
        }
        g.fill();
      }
    }),
  );
}
export function zTexStripes() {
  return once('zzeb', () =>
    tex((g, S) => {
      g.fillStyle = '#f5f5f5';
      g.fillRect(0, 0, S, S);
      g.fillStyle = '#161616';
      for (let x = 0; x < S; x += 22) {
        g.beginPath();
        g.moveTo(x, 0);
        for (let y = 0; y <= S; y += 16) g.lineTo(x + Math.sin(y * 0.05 + x) * 5, y);
        for (let y = S; y >= 0; y -= 16) g.lineTo(x + 9 + Math.sin(y * 0.05 + x) * 5, y);
        g.fill();
      }
    }),
  );
}
export function zTexTiger() {
  return once('ztig', () =>
    tex((g, S) => {
      g.fillStyle = '#e8892a';
      g.fillRect(0, 0, S, S);
      g.fillStyle = '#1a1a1a';
      for (let x = 0; x < S; x += 26) {
        g.beginPath();
        g.moveTo(x, 0);
        for (let y = 0; y <= S; y += 16) g.lineTo(x + Math.sin(y * 0.06 + x) * 6, y);
        for (let y = S; y >= 0; y -= 16) g.lineTo(x + 6 + Math.sin(y * 0.06 + x) * 4, y);
        g.fill();
      }
    }),
  );
}
export function zEll(m, sx, sy, sz, p, x = 0, y = 0, z = 0) {
  const e = new THREE.Mesh(new THREE.SphereGeometry(0.5, 16, 12), m);
  e.scale.set(sx, sy, sz);
  e.position.set(x, y, z);
  e.castShadow = true;
  p.add(e);
  return e;
}
export function zCyl(m, r0, r1, h, p, x = 0, y = 0, z = 0) {
  const c = new THREE.Mesh(new THREE.CylinderGeometry(r0, r1, h, 10), m);
  c.position.set(x, y, z);
  c.castShadow = true;
  p.add(c);
  return c;
}
export function zQuad(o) {
  const g = new THREE.Group(),
    m = o.m,
    by = o.legH + o.H * 0.42,
    legs = [];
  zEll(m, o.W, o.H, o.L, g, 0, by, 0);
  for (const [sx, sz] of [
    [-1, 1],
    [1, 1],
    [-1, -1],
    [1, -1],
  ]) {
    const pv = new THREE.Group();
    pv.position.set(sx * o.W * 0.28, o.legH + 0.1, sz * o.L * 0.3);
    g.add(pv);
    const lm = o.legM || m;
    zCyl(lm, o.legR, o.legR * 0.8, o.legH + 0.1, pv, 0, -(o.legH + 0.1) / 2, 0);
    zCyl(M(0x2a2a2a, 0.8), o.legR * 0.85, o.legR * 0.9, 0.08, pv, 0, -(o.legH + 0.06), 0);
    legs.push(pv);
  }
  const nk = new THREE.Group();
  nk.position.set(0, by + o.H * 0.15, o.L * 0.38);
  nk.rotation.x = o.neckA;
  g.add(nk);
  if (o.neckL > 0.25) zCyl(o.neckM || m, o.neckR * 0.8, o.neckR, o.neckL, nk, 0, o.neckL / 2, 0);
  const hd = new THREE.Group();
  hd.position.y = o.neckL;
  hd.rotation.x = -o.neckA + (o.headTilt || 0.25);
  nk.add(hd);
  const [hl, hh, hw] = o.head;
  zEll(o.headM || m, hw, hh, hl, hd, 0, 0, hl * 0.25);
  for (const s of [-1, 1]) zEll(M(0x111111, 0.3), 0.07, 0.07, 0.07, hd, s * hw * 0.38, hh * 0.15, hl * 0.45);
  let tail = null;
  if (o.tailL) {
    tail = new THREE.Group();
    tail.position.set(0, by + o.H * 0.2, -o.L * 0.48);
    tail.rotation.x = -2.6;
    g.add(tail);
    zCyl(m, 0.03, 0.04, o.tailL, tail, 0, o.tailL / 2, 0);
  }
  g.userData = { legs, neck: nk, head: hd, tail };
  return g;
}
export function zMake(kind) {
  let g,
    o = {};
  const P = (c, r = 0.85) => M(c, r);
  if (kind === 'giraffe') {
    const gm = new THREE.MeshStandardMaterial({ map: zTexSpots(), roughness: 0.85 });
    g = zQuad({
      m: gm,
      L: 1.9,
      H: 1.15,
      W: 0.85,
      legH: 1.9,
      legR: 0.08,
      neckL: 2.3,
      neckR: 0.15,
      neckA: 0.32,
      head: [0.7, 0.34, 0.32],
      tailL: 0.9,
    });
    for (const s of [-1, 1]) {
      zCyl(P(0x7a4a22), 0.03, 0.03, 0.25, g.userData.head, s * 0.08, 0.25, 0);
      zEll(P(0x3e2412), 0.07, 0.07, 0.07, g.userData.head, s * 0.08, 0.38, 0);
    }
    o.sp = 0.9;
  } else if (kind === 'zebra') {
    const zm = new THREE.MeshStandardMaterial({ map: zTexStripes(), roughness: 0.85 });
    g = zQuad({
      m: zm,
      L: 1.8,
      H: 1,
      W: 0.72,
      legH: 0.95,
      legR: 0.08,
      neckL: 0.85,
      neckR: 0.18,
      neckA: 0.75,
      head: [0.75, 0.34, 0.3],
      tailL: 0.7,
    });
    const mn = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.9, 0.2), P(0x111111));
    mn.position.set(0, 0.45, -0.12);
    g.userData.neck.add(mn);
    o.sp = 1.4;
  } else if (kind === 'elephant') {
    const em = P(0x8f8a86, 0.95);
    g = zQuad({
      m: em,
      L: 3,
      H: 2.1,
      W: 1.9,
      legH: 1.3,
      legR: 0.33,
      neckL: 0.3,
      neckR: 0.5,
      neckA: 1.0,
      head: [1.1, 1.2, 1.15],
      headTilt: 0.1,
      tailL: 0.9,
    });
    const hd = g.userData.head;
    for (const s of [-1, 1]) {
      const ear = new THREE.Mesh(
        new THREE.CircleGeometry(0.75, 16),
        new THREE.MeshStandardMaterial({ color: 0x7f7a76, side: THREE.DoubleSide, roughness: 0.95 }),
      );
      ear.position.set(s * 0.6, 0.1, 0);
      ear.rotation.y = s * 1.2;
      hd.add(ear);
      const tk = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.7, 8), P(0xfff8e1, 0.4));
      tk.position.set(s * 0.3, -0.45, 0.6);
      tk.rotation.x = 2.1;
      hd.add(tk);
    }
    const tr = [];
    let par = hd,
      len = 0.45;
    for (let k = 0; k < 6; k++) {
      const j = new THREE.Group();
      j.position.set(0, k ? -len : -0.25, k ? 0 : 0.65);
      j.rotation.x = k ? 0.12 : 0.25;
      par.add(j);
      zCyl(em, 0.17 - k * 0.022, 0.19 - k * 0.022, len, j, 0, -len / 2, 0);
      tr.push(j);
      par = j;
    }
    g.userData.trunk = tr;
    o.sp = 0.7;
  } else if (kind === 'lion' || kind === 'lioness') {
    const lm = P(0xc89b5a);
    g = zQuad({
      m: lm,
      L: 1.8,
      H: 0.9,
      W: 0.75,
      legH: 0.72,
      legR: 0.1,
      neckL: 0.35,
      neckR: 0.25,
      neckA: 0.9,
      head: [0.55, 0.5, 0.5],
      headTilt: 0.6,
      tailL: 1,
    });
    if (kind === 'lion') {
      const mn = new THREE.Mesh(blob(0.48), P(0x7a4a1c));
      mn.position.set(0, 0.02, -0.05);
      mn.scale.set(1.2, 1.25, 0.8);
      g.userData.head.add(mn);
    }
    zEll(P(0x4e2a10), 0.14, 0.14, 0.18, g.userData.tail, 0, 1, 0);
    zEll(P(0x2b1a10), 0.12, 0.08, 0.08, g.userData.head, 0, 0, 0.38);
    o.sp = 1.1;
  } else if (kind === 'bear') {
    const bm = P(0x5d4037, 0.95);
    g = zQuad({
      m: bm,
      L: 1.8,
      H: 1.25,
      W: 1.1,
      legH: 0.62,
      legR: 0.17,
      neckL: 0.3,
      neckR: 0.35,
      neckA: 1.1,
      head: [0.65, 0.55, 0.6],
      headTilt: 0.85,
    });
    for (const s of [-1, 1]) zEll(bm, 0.18, 0.18, 0.1, g.userData.head, s * 0.22, 0.28, 0);
    zEll(P(0x3e2723), 0.18, 0.14, 0.2, g.userData.head, 0, -0.05, 0.38);
    o.sp = 0.9;
  } else if (kind === 'hippo') {
    const hm = P(0x8d7b86, 0.7);
    g = zQuad({
      m: hm,
      L: 2.6,
      H: 1.35,
      W: 1.5,
      legH: 0.45,
      legR: 0.24,
      neckL: 0.2,
      neckR: 0.5,
      neckA: 1.3,
      head: [1.1, 0.8, 0.95],
      headTilt: 1.2,
    });
    for (const s of [-1, 1]) zEll(hm, 0.14, 0.12, 0.1, g.userData.head, s * 0.3, 0.38, -0.1);
    o.sp = 0.6;
    o.water = true;
  } else if (kind === 'penguin') {
    g = new THREE.Group();
    const b = new THREE.Group();
    g.add(b);
    zEll(P(0x1b1b1b, 0.5), 0.42, 0.7, 0.38, b, 0, 0.42, 0);
    zEll(P(0xffffff, 0.5), 0.32, 0.56, 0.12, b, 0, 0.4, 0.15);
    zEll(P(0x1b1b1b, 0.5), 0.3, 0.28, 0.3, b, 0, 0.86, 0.02);
    const bk = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.18, 8), P(0xff9800, 0.5));
    bk.rotation.x = PI / 2;
    bk.position.set(0, 0.84, 0.2);
    b.add(bk);
    for (const s of [-1, 1]) {
      zEll(P(0xffffff, 0.3), 0.05, 0.05, 0.04, b, s * 0.08, 0.9, 0.14);
      const fl = zEll(P(0x1b1b1b, 0.5), 0.06, 0.4, 0.16, b, s * 0.22, 0.45, 0);
      fl.rotation.z = s * 0.25;
      zEll(P(0xff9800, 0.6), 0.1, 0.04, 0.16, b, s * 0.1, 0.02, 0.06);
    }
    g.userData = { body: b };
    o.sp = 0.6;
    o.water = true;
  } else if (kind === 'flamingo') {
    g = new THREE.Group();
    const pm = P(0xf48fb1, 0.6),
      lm = P(0xec7aa3, 0.6);
    zEll(pm, 0.36, 0.3, 0.6, g, 0, 1.15, 0);
    for (const s of [-1, 1]) zCyl(lm, 0.025, 0.025, 1.05, g, s * 0.07, 0.52, 0);
    const n1 = zCyl(pm, 0.04, 0.05, 0.5, g, 0, 1.4, 0.2);
    n1.rotation.x = -0.5;
    const n2 = zCyl(pm, 0.04, 0.04, 0.45, g, 0, 1.75, 0.24);
    n2.rotation.x = 0.5;
    zEll(pm, 0.14, 0.13, 0.18, g, 0, 1.98, 0.18);
    const bk = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.16, 6), P(0x222222));
    bk.rotation.x = 2.4;
    bk.position.set(0, 1.93, 0.3);
    g.add(bk);
    g.userData = {};
    o.sp = 0.4;
    o.water = true;
  } else if (kind === 'monkey') {
    g = new THREE.Group();
    const mm = P(0x6d4c41),
      fm = P(0xe0c19a);
    zEll(mm, 0.34, 0.44, 0.3, g, 0, 0.55, 0);
    zEll(mm, 0.28, 0.28, 0.28, g, 0, 0.92, 0.03);
    zEll(fm, 0.18, 0.15, 0.08, g, 0, 0.9, 0.15);
    for (const s of [-1, 1]) {
      zEll(fm, 0.1, 0.12, 0.05, g, s * 0.16, 0.95, 0);
      zEll(P(0x111111, 0.3), 0.04, 0.04, 0.04, g, s * 0.05, 0.95, 0.17);
    }
    const arms = [];
    for (const s of [-1, 1]) {
      const pv = new THREE.Group();
      pv.position.set(s * 0.17, 0.72, 0);
      g.add(pv);
      zCyl(mm, 0.045, 0.04, 0.55, pv, 0, -0.27, 0);
      arms.push(pv);
      zCyl(mm, 0.05, 0.045, 0.35, g, s * 0.1, 0.2, 0);
    }
    const tl = zCyl(mm, 0.025, 0.03, 0.7, g, 0, 0.55, -0.3);
    tl.rotation.x = -0.9;
    g.userData = { arms };
    o.sp = 1.6;
  } else if (kind === 'tiger') {
    const tm = new THREE.MeshStandardMaterial({ map: zTexTiger(), roughness: 0.85 });
    g = zQuad({
      m: tm,
      L: 2,
      H: 0.95,
      W: 0.8,
      legH: 0.72,
      legR: 0.11,
      neckL: 0.35,
      neckR: 0.26,
      neckA: 0.9,
      head: [0.55, 0.5, 0.52],
      headTilt: 0.6,
      tailL: 1.1,
    });
    zEll(P(0xffffff), 0.3, 0.18, 0.2, g.userData.head, 0, -0.1, 0.3);
    zEll(P(0x2b1a10), 0.12, 0.08, 0.08, g.userData.head, 0, 0, 0.4);
    for (const s of [-1, 1]) zEll(tm, 0.12, 0.12, 0.06, g.userData.head, s * 0.2, 0.26, 0);
    o.sp = 1.2;
  } else if (kind === 'panda') {
    const wm = P(0xf5f5f5, 0.95),
      bk = P(0x1b1b1b, 0.95);
    g = zQuad({
      m: wm,
      legM: bk,
      L: 1.6,
      H: 1.15,
      W: 1.05,
      legH: 0.55,
      legR: 0.18,
      neckL: 0.3,
      neckR: 0.35,
      neckA: 1.1,
      head: [0.62, 0.58, 0.62],
      headTilt: 0.85,
    });
    const hd = g.userData.head;
    for (const s of [-1, 1]) {
      zEll(bk, 0.2, 0.2, 0.1, hd, s * 0.24, 0.3, 0);
      const ep = zEll(bk, 0.16, 0.12, 0.06, hd, s * 0.13, 0.08, 0.4);
      ep.rotation.z = s * 0.5;
    }
    zEll(bk, 0.12, 0.08, 0.08, hd, 0, -0.06, 0.45);
    zEll(bk, 1.06, 0.45, 0.5, g, 0, 1.05, 0.45);
    const bb = zCyl(P(0x7cb342), 0.04, 0.04, 0.9, hd, 0.15, -0.2, 0.45);
    bb.rotation.z = 1.2;
    o.sp = 0.5;
  } else if (kind === 'rhino') {
    const rm2 = P(0x8e8a84, 0.95);
    g = zQuad({
      m: rm2,
      L: 2.7,
      H: 1.5,
      W: 1.3,
      legH: 0.62,
      legR: 0.22,
      neckL: 0.3,
      neckR: 0.45,
      neckA: 1.2,
      head: [1, 0.6, 0.6],
      headTilt: 1.3,
      tailL: 0.5,
    });
    const hd = g.userData.head;
    const h1 = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.6, 8), P(0xd7ccc8, 0.5));
    h1.position.set(0, 0.35, 0.62);
    h1.rotation.x = -0.3;
    hd.add(h1);
    const h2 = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.3, 8), P(0xd7ccc8, 0.5));
    h2.position.set(0, 0.32, 0.28);
    hd.add(h2);
    for (const s of [-1, 1]) zEll(rm2, 0.1, 0.18, 0.08, hd, s * 0.2, 0.35, -0.1);
    o.sp = 0.7;
  } else if (kind === 'kangaroo') {
    g = new THREE.Group();
    const km = P(0xb07a50, 0.9),
      lm = P(0xd7a77a, 0.9);
    const b = new THREE.Group();
    g.add(b);
    const bd = zEll(km, 0.6, 1, 0.7, b, 0, 1.1, 0);
    bd.rotation.x = 0.35;
    zEll(lm, 0.4, 0.6, 0.2, b, 0, 1.05, 0.28);
    zEll(km, 0.3, 0.32, 0.45, b, 0, 1.75, 0.35);
    for (const s of [-1, 1]) {
      const e = zEll(km, 0.08, 0.28, 0.12, b, s * 0.1, 2.0, 0.25);
      e.rotation.z = s * 0.2;
      zEll(P(0x111111, 0.3), 0.06, 0.06, 0.06, b, s * 0.1, 1.8, 0.55);
      const th = zEll(km, 0.22, 0.5, 0.45, b, s * 0.24, 0.55, 0);
      const ft = zEll(km, 0.14, 0.08, 0.55, b, s * 0.24, 0.05, 0.15);
      const ar = zCyl(km, 0.04, 0.035, 0.4, b, s * 0.18, 1.25, 0.4);
      ar.rotation.x = -0.8;
    }
    const tl = zCyl(km, 0.06, 0.16, 1.2, b, 0, 0.45, -0.6);
    tl.rotation.x = -1.1;
    g.userData = { body: b };
    o.sp = 1.8;
  } else if (kind === 'ostrich') {
    g = new THREE.Group();
    const bm2 = P(0x212121, 0.9),
      lm = P(0xe0a899, 0.8);
    zEll(bm2, 0.8, 0.6, 1, g, 0, 1.35, 0);
    zEll(P(0xf5f5f5, 0.9), 0.5, 0.35, 0.35, g, 0, 1.45, -0.45);
    const nk = zCyl(lm, 0.06, 0.08, 1, g, 0, 2.05, 0.35);
    nk.rotation.x = 0.2;
    zEll(lm, 0.16, 0.14, 0.24, g, 0, 2.6, 0.48);
    const bk = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.18, 6), P(0xffcc80));
    bk.rotation.x = PI / 2;
    bk.position.set(0, 2.58, 0.66);
    g.add(bk);
    const legs = [];
    for (const s of [-1, 1]) {
      const pv = new THREE.Group();
      pv.position.set(s * 0.18, 1.1, 0);
      g.add(pv);
      zCyl(lm, 0.06, 0.045, 1.1, pv, 0, -0.55, 0);
      zEll(lm, 0.12, 0.06, 0.25, pv, 0, -1.08, 0.08);
      legs.push(pv);
    }
    g.userData = { legs };
    o.sp = 1.6;
  }
  g.traverse(c => {
    if (c.isMesh) c.castShadow = true;
  });
  return { g, o };
}
export function zAnimal(kind, area, x, z) {
  const { g, o } = zMake(kind);
  g.position.set(x ?? (area.x0 + area.x1) / 2, 0, z ?? (area.z0 + area.z1) / 2);
  g.rotation.y = Math.random() * 6.28;
  scene.add(g);
  const a = {
    g,
    kind,
    area,
    sp: o.sp,
    water: o.water,
    tx: g.position.x,
    tz: g.position.z,
    wait: Math.random() * 3,
    ph: Math.random() * 6,
  };
  zoo.an.push(a);
  return a;
}
export function zPen(x0, x1, z0, z1, c = 0x33402f, gate) {
  const pm = M(c, 0.7);
  const side = (ax, az, bx, bz) => {
    const L = Math.hypot(bx - ax, bz - az),
      n = Math.max(1, Math.round(L / 2.5));
    for (let k = 0; k <= n; k++) {
      const x = ax + ((bx - ax) * k) / n,
        z = az + ((bz - az) * k) / n;
      box(0.14, 1.6, 0.14, c, x, 0, z, { shadow: false });
    }
    for (const y of [0.55, 1.15, 1.55]) {
      const r = box(L, 0.07, 0.07, 0, (ax + bx) / 2, y, (az + bz) / 2, { mat: pm, shadow: false });
      r.rotation.y = -Math.atan2(bz - az, bx - ax);
    }
    colliders.push({
      x0: Math.min(ax, bx) - 0.15,
      x1: Math.max(ax, bx) + 0.15,
      z0: Math.min(az, bz) - 0.15,
      z1: Math.max(az, bz) + 0.15,
      h: 4,
    });
  };
  side(x0, z0, x1, z0);
  side(x0, z1, x1, z1);
  side(x0, z0, x0, z1);
  side(x1, z0, x1, z1);
}
export function zGround(x0, x1, z0, z1, c, y = 0.015) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, z1 - z0), M(c, 1));
  m.rotation.x = -PI / 2;
  m.position.set((x0 + x1) / 2, y, (z0 + z1) / 2);
  m.receiveShadow = true;
  scene.add(m);
  return m;
}
export function zWater(x0, x1, z0, z1, y = 0.04) {
  const m = new THREE.Mesh(
    new THREE.PlaneGeometry(x1 - x0, z1 - z0),
    new THREE.MeshStandardMaterial({
      color: 0x4fb3e8,
      roughness: 0.08,
      metalness: 0.2,
      transparent: true,
      opacity: 0.82,
      emissive: 0x01579b,
      emissiveIntensity: 0.18,
    }),
  );
  m.rotation.x = -PI / 2;
  m.position.set((x0 + x1) / 2, y, (z0 + z1) / 2);
  scene.add(m);
  return m;
}
export function zRock(x, z, s, c = 0x9e9e9e) {
  const r = new THREE.Mesh(blob(s), M(c, 0.95));
  r.position.set(x, s * 0.45, z);
  r.castShadow = true;
  r.receiveShadow = true;
  scene.add(r);
}
export function zTree(x, z, acacia) {
  box(0.3, acacia ? 3.2 : 2.4, 0.3, 0x5a3e2b, x, 0, z, { col: true, shadow: false });
  const l = new THREE.Mesh(blob(acacia ? 2.2 : 1.5), M(acacia ? 0x6b8e23 : 0x3f7a33, 0.9));
  l.position.set(x, acacia ? 3.6 : 3.2, z);
  if (acacia) l.scale.set(1.3, 0.35, 1.3);
  l.castShadow = true;
  scene.add(l);
}
export function zSign(t, x, z, ry, bg = '#33402f') {
  const l = label(t, bg, '#fff', 3.2, 0.6);
  l.position.set(x, 1.9, z);
  l.rotation.y = ry;
  const p = box(0.1, 1.6, 0.1, 0x5d4037, x, 0, z, { shadow: false });
  propSign([l, p], [p], 0.06);
}
export function zSplash(x, y, z, n = 26) {
  for (let k = 0; k < n; k++) {
    const m = new THREE.Mesh(new THREE.SphereGeometry(0.07 + Math.random() * 0.06, 6, 5), M(0x4fc3f7, 0.2));
    m.position.set(x, y, z);
    scene.add(m);
    const a = Math.random() * 6.28,
      s = 1.5 + Math.random() * 3;
    zoo.spl.push({ m, v: new THREE.Vector3(Math.cos(a) * s, 4 + Math.random() * 4, Math.sin(a) * s), t: 0 });
  }
}
export function zooSnd(k, d) {
  const v = Math.max(0, 1 - d / 30);
  if (v <= 0) return;
  if (k === 'elephant') {
    const a = ac();
    if (!a) return;
    const o = a.createOscillator(),
      g = a.createGain(),
      t0 = a.currentTime;
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(300, t0);
    o.frequency.linearRampToValueAtTime(720, t0 + 0.25);
    o.frequency.linearRampToValueAtTime(520, t0 + 0.9);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(0.07 * v, t0 + 0.05);
    g.gain.linearRampToValueAtTime(0.0001, t0 + 1);
    o.connect(g).connect(MASTER || a.destination);
    o.start(t0);
    o.stop(t0 + 1.05);
  } else if (k === 'lion') {
    noise(1.4, 140, 0.5 * v);
    noise(1.1, 90, 0.4 * v);
    tone(85, 1.2, 0, 'sawtooth', 0.05 * v);
  } else if (k === 'monkey') {
    for (let i = 0; i < 4; i++) tone(900 + Math.random() * 500, 0.12, i * 0.13, 'square', 0.03 * v);
  } else if (k === 'bear') {
    noise(0.9, 180, 0.35 * v);
  } else if (k === 'penguin') {
    for (let i = 0; i < 3; i++) tone(500 + i * 80, 0.15, i * 0.17, 'sawtooth', 0.03 * v);
  }
}
export function buildZoo() {
  const cw = PV.curWhere;
  PV.curWhere = -1;
  const cm = TM(T.concrete(), 'cc');
  /* rue d'accès en face de la discothèque */
  {
    const am = TM(T.asphalt(), 'asph5', { roughness: 0.95 });
    am.map = am.map.clone();
    am.map.repeat.set(2, 12);
    am.map.needsUpdate = true;
    const rd = new THREE.Mesh(new THREE.PlaneGeometry(7, 50), am);
    rd.rotation.x = -PI / 2;
    rd.position.set(63, 0.022, -29);
    rd.receiveShadow = true;
    scene.add(rd);
    const am2 = am.clone();
    am2.map = am.map.clone();
    am2.map.repeat.set(2, 1);
    am2.map.needsUpdate = true;
    const r2 = new THREE.Mesh(new THREE.PlaneGeometry(7, 3.4), am2);
    r2.rotation.x = -PI / 2;
    r2.position.set(63, 0.18, -5.6);
    scene.add(r2);
    for (let z = -12; z > -52; z -= 6) box(0.2, 0.01, 2.4, 0xf2cc3a, 63, 0.03, z, { shadow: false });
    const pk = new THREE.Mesh(new THREE.PlaneGeometry(14, 12), am2);
    pk.rotation.x = -PI / 2;
    pk.position.set(63, 0.023, -58);
    scene.add(pk);
    for (let k = 0; k < 4; k++) box(0.15, 0.01, 4, 0xf0f0f0, 57.5 + k * 3.6, 0.03, -61.5, { shadow: false });
    box(3.6, 0.04, 10, 0, 68.2, 0, -46, { mat: cm, ts: 3, shadow: false });
    const sg = new THREE.Group();
    const l = label('ZOO →', '#2e7d32', '#fff', 2, 0.6, sg);
    l.position.set(0, 2.2, 0);
    l.rotation.y = PI / 2;
    sg.add(l);
    for (const dz of [0.6, -0.6]) {
      const p2 = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 2, 6), M(0x5d4037, 0.8));
      p2.position.set(0, 1, dz);
      sg.add(p2);
    }
    sg.position.set(58.6, 0, -8.2);
    scene.add(sg);
    addProp(sg, 0.1, { snd: 400 });
  }
  /* mur d'enceinte */
  const WX0 = 70,
    WX1 = 176,
    WZ0 = -160,
    WZ1 = -6,
    wm = M(0x8d6e4a, 0.9);
  const wall = (x0, z0, x1, z1) => {
    const w = Math.abs(x1 - x0) + 0.4,
      d = Math.abs(z1 - z0) + 0.4;
    box(w, 2.4, d, 0, (x0 + x1) / 2, 0, (z0 + z1) / 2, { mat: wm, col: true, shadow: false });
  };
  wall(WX0, WZ0, WX1, WZ0);
  wall(WX0, WZ1, WX1, WZ1);
  wall(WX1, WZ0, WX1, WZ1);
  wall(WX0, WZ0, WX0, -49.5);
  wall(WX0, -42.5, WX0, WZ1);
  zGround(WX0, WX1, WZ0, WZ1, 0x7cb35a, 0.008);
  /* portail */
  for (const z of [-50, -42]) {
    box(1.2, 6, 1.2, 0, WX0, 0, z, { mat: TM(T.stone(), 'st'), col: true });
    const top = new THREE.Mesh(new THREE.ConeGeometry(0.9, 1.2, 4), M(0x2e7d32, 0.8));
    top.position.set(WX0, 6.6, z);
    top.rotation.y = PI / 4;
    scene.add(top);
  }
  box(0.8, 1.2, 9.2, 0x2e7d32, WX0, 5, -46);
  {
    const l = label('ZOO DE PETITEVILLE', '#2e7d32', '#ffeb3b', 7.6, 1);
    l.position.set(WX0 - 0.42, 5.6, -46);
    l.rotation.y = -PI / 2;
    const l2 = label('ZOO DE PETITEVILLE', '#2e7d32', '#ffeb3b', 7.6, 1);
    l2.position.set(WX0 + 0.42, 5.6, -46);
    l2.rotation.y = PI / 2;
  }
  for (const z of [-48.6, -47.2, -45.8, -44.4, -43.4]) box(0.26, 0.9, 0.26, 0xffc107, WX0 + 0.2, 0, z, { col: true });
  mapLabels.push({ n: 'Zoo de Petiteville', door: { x: WX0 - 1, z: -46 } });
  /* allées */
  box(WX1 - WX0 - 2, 0.04, 4, 0, (WX0 + WX1) / 2, 0, -46, { mat: cm, ts: 3, shadow: false });
  box(4, 0.04, WZ1 - WZ0 - 2, 0, 122, 0, (WZ0 + WZ1) / 2, { mat: cm, ts: 3, shadow: false });
  box(94, 0.04, 4, 0, 122, 0, -128, { mat: cm, ts: 3, shadow: false });
  box(12, 0.04, 12, 0, 77, 0, -46, { mat: cm, ts: 3, shadow: false });
  /* billetterie */
  box(3, 1.1, 1.6, 0x2e7d32, 76, 0, -52, { col: true });
  box(3.6, 0.15, 2.2, 0xffeb3b, 76, 2.6, -52);
  for (const x of [74.5, 77.5]) box(0.12, 1.5, 0.12, 0xeeeeee, x, 1.1, -52);
  {
    const tk = person(0x2e7d32, 0x5d4037, SKINS[2], 0x3b2a1a, true, {});
    tk.position.set(76, 0, -53.3);
  }
  spots.push({
    x: 76,
    z: -50.6,
    r: 1.4,
    where: -1,
    label: 'Billetterie',
    act: () =>
      toast(
        [
          "Entrée gratuite aujourd'hui! Bonne visite au zoo!",
          'Le spectacle des dauphins est au sud-est!',
          "N'oublie pas de nourrir les girafes!",
          "L'aquarium et le vivarium sont au fond du zoo.",
        ][Math.floor(Math.random() * 4)],
      ),
  });
  zSign('← Savane · Lions → ', 82, -43.6, PI, '#5d4037');
  /* SAVANE */
  {
    const A = { x0: 76, x1: 118, z0: -122, z1: -86 };
    zGround(A.x0, A.x1, A.z0, A.z1, 0xd9b77a);
    zPen(A.x0, A.x1, A.z0, A.z1);
    zWater(84, 94, -118, -108);
    for (const [x, z] of [
      [100, -94],
      [110, -112],
    ])
      zTree(x, z, true);
    zRock(112, -92, 1, 0xb0a080);
    const ar = { x0: 78, x1: 116, z0: -120, z1: -88 };
    for (let k = 0; k < 3; k++) zAnimal('giraffe', ar, 95 + k * 5, -92 - k * 8);
    for (let k = 0; k < 4; k++) zAnimal('zebra', ar, 85 + k * 6, -100 + k * 2);
    for (let k = 0; k < 2; k++) zAnimal('elephant', { x0: 80, x1: 114, z0: -118, z1: -90 }, 90 + k * 12, -112 + k * 10);
    zSign('SAVANE', 120, -89, PI / 2);
    mapLabels.push({ n: 'Savane', door: { x: 97, z: -104 } });
    box(2, 0.5, 4, 0x8d6e4a, 119.3, 0, -104, { col: true });
    spots.push({
      x: 121,
      z: -104,
      r: 1.5,
      where: -1,
      label: 'Nourrir les girafes (2 $)',
      act: () => {
        if (PV.money < 2) return toast('Il te faut 2 $.');
        PV.money -= 2;
        hud();
        const gs = zoo.an.filter(a => a.kind === 'giraffe');
        const g0 = gs.reduce((b, a) =>
          Math.hypot(a.g.position.x - 118, a.g.position.z + 104) <
          Math.hypot(b.g.position.x - 118, b.g.position.z + 104)
            ? a
            : b,
        );
        g0.tx = 116.6;
        g0.tz = -104;
        g0.wait = 0;
        g0.feed = PV.t + 12;
        toast("Une girafe s'approche pour manger ta laitue!");
        tone(660, 0.15, 0, 'triangle', 0.1);
        tone(880, 0.2, 0.15, 'triangle', 0.1);
      },
    });
  }
  /* RHINOCÉROS */
  {
    const A = { x0: 76, x1: 96, z0: -82, z1: -50 };
    zGround(A.x0, A.x1, A.z0, A.z1, 0xa1887f);
    zPen(A.x0, A.x1, A.z0, A.z1);
    zRock(80, -72, 1.3, 0xb0a080);
    zWater(84, 92, -62, -54);
    const ar = { x0: 78, x1: 94, z0: -80, z1: -52 };
    zAnimal('rhino', ar, 84, -74);
    zAnimal('rhino', ar, 90, -66);
    zSign('RHINOCÉROS', 86, -48.4, PI);
    mapLabels.push({ n: 'Rhinocéros', door: { x: 86, z: -66 } });
  }
  /* AUTRUCHES */
  {
    const A = { x0: 100, x1: 118, z0: -82, z1: -50 };
    zGround(A.x0, A.x1, A.z0, A.z1, 0xd7c08a);
    zPen(A.x0, A.x1, A.z0, A.z1);
    zTree(112, -74, true);
    const ar = { x0: 102, x1: 116, z0: -80, z1: -52 };
    for (let k = 0; k < 4; k++) zAnimal('ostrich', ar, 104 + k * 3, -60 - k * 4);
    zSign('AUTRUCHES', 109, -48.4, PI);
    mapLabels.push({ n: 'Autruches', door: { x: 109, z: -66 } });
  }
  box(42, 0.04, 4, 0, 97, 0, -84, { mat: cm, ts: 3, shadow: false });
  box(4, 0.04, 32, 0, 98, 0, -66, { mat: cm, ts: 3, shadow: false });
  /* allées est */
  box(4, 0.04, 72, 0, 148, 0, -86, { mat: cm, ts: 3, shadow: false });
  box(48, 0.04, 4, 0, 148, 0, -98, { mat: cm, ts: 3, shadow: false });
  box(48, 0.04, 4, 0, 148, 0, -72, { mat: cm, ts: 3, shadow: false });
  /* LIONS */
  {
    const A = { x0: 126, x1: 146, z0: -122, z1: -100 };
    zGround(A.x0, A.x1, A.z0, A.z1, 0xc9a86a);
    zPen(A.x0, A.x1, A.z0, A.z1, 0x263238);
    zRock(138, -112, 2, 0xa1887f);
    zTree(131, -117, true);
    const ar = { x0: 128, x1: 144, z0: -120, z1: -102 };
    zAnimal('lion', ar, 134, -108);
    zAnimal('lioness', ar, 140, -104);
    zAnimal('lioness', ar, 142, -116);
    zSign('LIONS', 124, -104, -PI / 2);
    mapLabels.push({ n: 'Lions', door: { x: 136, z: -111 } });
  }
  /* TIGRES */
  {
    const A = { x0: 150, x1: 170, z0: -122, z1: -100 };
    zGround(A.x0, A.x1, A.z0, A.z1, 0x7a8f4a);
    zPen(A.x0, A.x1, A.z0, A.z1, 0x263238);
    zWater(160, 168, -119, -111);
    zRock(154, -104, 1.5, 0x8a8a8a);
    zTree(156, -116, false);
    const ar = { x0: 152, x1: 168, z0: -120, z1: -102 };
    zAnimal('tiger', ar, 158, -108);
    zAnimal('tiger', ar, 164, -104);
    zSign('TIGRES', 149.6, -104, -PI / 2);
    mapLabels.push({ n: 'Tigres', door: { x: 160, z: -111 } });
  }
  /* OURS */
  {
    const A = { x0: 126, x1: 146, z0: -96, z1: -74 };
    zGround(A.x0, A.x1, A.z0, A.z1, 0x8d7b5a);
    zPen(A.x0, A.x1, A.z0, A.z1, 0x263238);
    zWater(136, 144, -92, -84);
    zRock(130, -90, 1.6, 0x8a8a8a);
    zTree(130, -78, false);
    const ar = { x0: 128, x1: 144, z0: -94, z1: -76 };
    zAnimal('bear', ar, 134, -82);
    zAnimal('bear', ar, 140, -80);
    zSign('OURS NOIRS', 124, -78, -PI / 2);
    mapLabels.push({ n: 'Ours', door: { x: 136, z: -85 } });
  }
  /* PANDAS */
  {
    const A = { x0: 150, x1: 170, z0: -96, z1: -74 };
    zGround(A.x0, A.x1, A.z0, A.z1, 0x7cb342);
    zPen(A.x0, A.x1, A.z0, A.z1, 0x263238);
    for (const [x, z] of [
      [153, -93],
      [167, -93],
      [167, -77],
      [160, -94],
    ])
      for (let k = 0; k < 6; k++) {
        const h = 3 + Math.random() * 2;
        box(0.12, h, 0.12, 0x689f38, x + (Math.random() - 0.5) * 1.4, 0, z + (Math.random() - 0.5) * 1.4, {
          shadow: false,
        });
      }
    const ar = { x0: 152, x1: 168, z0: -92, z1: -76 };
    zAnimal('panda', ar, 157, -84);
    zAnimal('panda', ar, 163, -80);
    zSign('PANDAS', 149.6, -78, -PI / 2);
    mapLabels.push({ n: 'Pandas', door: { x: 160, z: -85 } });
  }
  /* SINGES */
  {
    const A = { x0: 126, x1: 146, z0: -70, z1: -52 };
    zGround(A.x0, A.x1, A.z0, A.z1, 0x6b8f3a);
    zPen(A.x0, A.x1, A.z0, A.z1, 0x263238);
    const wd = 0x8d6e4a;
    zoo.perch = [];
    for (const [x, z, h] of [
      [130, -63, 2.5],
      [136, -57, 3.5],
      [142, -63, 2.8],
      [138, -67, 1.6],
      [130, -56, 1.4],
    ]) {
      for (const [dx, dz] of [
        [-0.9, -0.9],
        [0.9, -0.9],
        [-0.9, 0.9],
        [0.9, 0.9],
      ])
        box(0.18, h, 0.18, wd, x + dx, 0, z + dz, { shadow: false });
      box(2.2, 0.15, 2.2, 0xa1887f, x, h, z, { shadow: false });
      zoo.perch.push([x, h + 0.15, z]);
    }
    for (let k = 0; k < 4; k++) {
      const r = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 1, 6), M(0xc8a165, 0.9));
      scene.add(r);
      zoo.perch[k].rope = r;
      const A = zoo.perch[k],
        Bp = zoo.perch[(k + 1) % 5],
        a = new THREE.Vector3(A[0], A[1] + 1, A[2]),
        b = new THREE.Vector3(Bp[0], Bp[1] + 1, Bp[2]);
      r.position.copy(a).add(b).multiplyScalar(0.5);
      r.scale.y = a.distanceTo(b);
      r.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize());
      r.done = 1;
    }
    for (let k = 0; k < 6; k++) {
      const p = zoo.perch[k % 5];
      const a = zAnimal('monkey', { x0: 128, x1: 144, z0: -68, z1: -54 }, p[0], p[2]);
      a.g.position.y = p[1];
      a.mk = { from: k % 5, to: k % 5, t0: -9, y: p[1] };
    }
    zSign('SINGES', 124, -56, -PI / 2);
    mapLabels.push({ n: 'Singes', door: { x: 136, z: -61 } });
  }
  /* KANGOUROUS */
  {
    const A = { x0: 150, x1: 170, z0: -70, z1: -52 };
    zGround(A.x0, A.x1, A.z0, A.z1, 0xc8a26a);
    zPen(A.x0, A.x1, A.z0, A.z1, 0x263238);
    zTree(166, -56, true);
    zRock(154, -66, 0.9, 0xb07a50);
    const ar = { x0: 152, x1: 168, z0: -68, z1: -54 };
    for (let k = 0; k < 4; k++) zAnimal('kangaroo', ar, 154 + k * 4, -62 + (k % 2) * 4);
    zSign('KANGOUROUS', 149.6, -56, -PI / 2);
    mapLabels.push({ n: 'Kangourous', door: { x: 160, z: -61 } });
  }
  /* PINGOUINS */
  {
    const A = { x0: 76, x1: 96, z0: -40, z1: -12 };
    zGround(A.x0, A.x1, A.z0, A.z1, 0xe3f2fd);
    zPen(A.x0, A.x1, A.z0, A.z1, 0x546e7a);
    zWater(80, 92, -34, -22, 0.05);
    zoo.pp = { x0: 80, x1: 92, z0: -34, z1: -22 };
    zRock(78.5, -16, 1, 0xffffff);
    zRock(93, -37, 1.2, 0xeceff1);
    for (let k = 0; k < 8; k++)
      zAnimal('penguin', { x0: 77.5, x1: 94.5, z0: -38.5, z1: -13.5 }, 79 + (k % 4) * 4, -15 - Math.floor(k / 4) * 20);
    zSign('PINGOUINS', 86, -42.4, PI);
    mapLabels.push({ n: 'Pingouins', door: { x: 86, z: -26 } });
  }
  /* HIPPOS & FLAMANTS */
  {
    const A = { x0: 100, x1: 118, z0: -40, z1: -12 };
    zGround(A.x0, A.x1, A.z0, A.z1, 0x7a9a4a);
    zPen(A.x0, A.x1, A.z0, A.z1);
    zWater(102, 116, -36, -20, 0.05);
    zoo.hp = { x0: 102, x1: 116, z0: -36, z1: -20 };
    zAnimal('hippo', { x0: 103, x1: 115, z0: -35, z1: -21 }, 108, -30);
    zAnimal('hippo', { x0: 103, x1: 115, z0: -35, z1: -21 }, 112, -24);
    for (let k = 0; k < 6; k++) zAnimal('flamingo', { x0: 101.5, x1: 116.5, z0: -18, z1: -13.5 }, 103 + k * 2.2, -15.5);
    zSign('HIPPOS · FLAMANTS', 109, -42.4, PI);
    mapLabels.push({ n: 'Hippos', door: { x: 109, z: -28 } });
  }
  /* SPECTACLE */
  {
    const pm = M(0xeceff1, 0.6);
    box(37, 0.6, 0.5, 0, 148, 0, -22.25, { mat: pm, shadow: false });
    box(37, 0.6, 0.5, 0, 148, 0, -37.75, { mat: pm, shadow: false });
    box(0.5, 0.6, 16, 0, 129.75, 0, -30, { mat: pm, shadow: false });
    box(0.5, 0.6, 16, 0, 166.25, 0, -30, { mat: pm, shadow: false });
    colliders.push({ x0: 129.5, x1: 166.5, z0: -38, z1: -22, h: 4 });
    zoo.water = zWater(130, 166, -37.5, -22.5, 0.45);
    zGround(130, 166, -37.5, -22.5, 0x0d47a1, 0.02);
    box(16, 0.9, 3.2, 0x0288d1, 148, 0, -39.6, { col: true });
    {
      const l = label('SPECTACLE MARIN', '#0277bd', '#fff', 8, 1.1);
      l.position.set(148, 4.4, -41.3);
      for (const x of [140.6, 155.4]) box(0.25, 4.6, 0.25, 0x01579b, x, 0, -41.3);
    }
    const hp = new THREE.Mesh(new THREE.TorusGeometry(1.1, 0.08, 8, 28), M(0xff5722, 0.5));
    hp.position.set(148, 3.8, -30);
    hp.rotation.y = PI / 2;
    scene.add(hp);
    zoo.hoop = hp;
    box(0.12, 3.6, 0.12, 0x9e9e9e, 148, 0, -37.4);
    box(0.12, 0.12, 7.4, 0x9e9e9e, 148, 4.9, -33.8);
    box(0.05, 1.1, 0.05, 0x9e9e9e, 148, 3.8 + 1.1, -30);
    for (let k = 0; k < 4; k++)
      box(36, 0.45 * (k + 1), 1.2, 0x90a4ae, 148, 0, -19.4 + k * 1.2, { col: true, shadow: false });
    for (let k = 0; k < 2; k++) {
      const d = new THREE.Group();
      zEll(M(0x78909c, 0.35), 0.5, 0.5, 1.9, d, 0, 0, 0);
      zEll(M(0xcfd8dc, 0.35), 0.36, 0.3, 1.4, d, 0, -0.16, 0.1);
      const fn = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.5, 6), M(0x607d8b, 0.4));
      fn.position.set(0, 0.35, -0.1);
      fn.rotation.x = -0.4;
      d.add(fn);
      const tl = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.06, 0.3), M(0x607d8b, 0.4));
      tl.position.z = -1;
      d.add(tl);
      const nz = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.4, 8), M(0x78909c, 0.35));
      nz.rotation.x = PI / 2;
      nz.position.z = 1.1;
      d.add(nz);
      for (const s of [-1, 1]) zEll(M(0x111111, 0.3), 0.06, 0.06, 0.06, d, s * 0.2, 0.1, 0.65);
      d.traverse(c => {
        if (c.isMesh) c.castShadow = true;
      });
      d.position.set(148 + Math.cos(k * PI) * 14, 0.2, -30);
      scene.add(d);
      zoo.dol.push({ g: d, a: k * PI, j: null });
    }
    {
      const s = new THREE.Group();
      const sm = M(0x4e342e, 0.4);
      zEll(sm, 0.7, 1.3, 0.7, s, 0, 0.65, 0);
      zEll(sm, 0.42, 0.4, 0.5, s, 0, 1.4, 0.12);
      zEll(M(0x111111, 0.3), 0.1, 0.08, 0.08, s, 0, 1.38, 0.38);
      for (const sx of [-1, 1]) {
        const f = zEll(sm, 0.12, 0.45, 0.25, s, sx * 0.38, 0.55, 0.15);
        f.rotation.z = sx * 0.6;
      }
      s.position.set(152, 0.9, -39.2);
      scene.add(s);
      zoo.seal = s;
      const bl = new THREE.Mesh(
        new THREE.SphereGeometry(0.28, 14, 10),
        new THREE.MeshStandardMaterial({ map: T.stripes('#e53935', '#ffeb3b'), roughness: 0.4 }),
      );
      bl.visible = false;
      scene.add(bl);
      zoo.ball = bl;
    }
    zoo.trainer = person(0x0288d1, 0x263238, SKINS[1], 0x3b2a1a, true, {});
    zoo.trainer.position.set(144, 0.9, -39.2);
    for (let k = 0; k < 10; k++) {
      const fe = k % 2 === 0,
        row = k % 3,
        x = 134 + k * 2.9 + (row ? 0.6 : 0);
      const p = person(
        [0xe53935, 0x43a047, 0xfdd835, 0x1e88e5, 0x8e24aa][k % 5],
        [0x2c3e50, 0x5b7fa6, 0x1b1b1b][k % 3],
        SKINS[k % 5],
        [0x3b2a1a, 0x111111, 0x8a5a2b][k % 3],
        fe,
      );
      const sh = 0.45 * (row + 1);
      p.position.set(x, sh - 0.8 * p.userData.hs, -19.4 + row * 1.2);
      p.rotation.y = PI;
      p.userData.legs.forEach(l => (l.rotation.x = -PI / 2));
      zoo.fans.push(p);
    }
    for (let k = 0; k < 6; k++) {
      const x = 133 + k * 5.4;
      spots.push({
        x,
        z: -20.6,
        r: 1.2,
        where: -1,
        label: 'Regarder le spectacle',
        act: () => {
          setPose('sit', x, -19.4, PI, 'bench', [x, -20.8], 0.45);
          zoo.show.seated = true;
          if (zoo.show.t < 0) {
            zoo.show.next = 0;
          } else toast('Le spectacle est déjà commencé!');
        },
      });
    }
    zSign('SPECTACLE →', 124, -28, -PI / 2, '#0277bd');
    mapLabels.push({ n: 'Spectacle marin', door: { x: 148, z: -28 } });
  }
  /* kiosque & pique-nique */
  {
    box(4, 1.1, 2, 0xff7043, 122, 0, -152, { col: true });
    box(4.6, 0.15, 2.6, 0xffffff, 122, 2.7, -152);
    for (const x of [120.2, 123.8]) box(0.12, 1.6, 0.12, 0xeeeeee, x, 1.1, -152);
    const v = person(0xff7043, 0x263238, SKINS[3], 0x111111, false, {});
    v.position.set(122, 0, -153.3);
    spots.push({
      x: 122,
      z: -150.3,
      r: 1.5,
      where: -1,
      label: 'Collations (3 $)',
      act: () =>
        panel(
          'Kiosque du zoo',
          '<div class="gbtns">' +
            [
              ['hotdog', 'Hot-dog'],
              ['icecream', 'Crème glacée'],
              ['popsicle', 'Popsicle'],
              ['slush', 'Slush'],
              ['chips', 'Chips'],
              ['lemonade', 'Limonade'],
            ]
              .map(([k, n]) => `<button data-a="${k}"><b>${n}</b> · 3 $</button>`)
              .join('') +
            '</div>',
          a => {
            closeMenu();
            if (PV.money < 3) return toast('Il te faut 3 $.');
            PV.money -= 3;
            hud();
            hold(a);
            toast('Miam!');
          },
        ),
    });
    for (const [x, z] of [
      [110, -136],
      [134, -136],
      [110, -142],
      [134, -142],
    ]) {
      box(2.2, 0.08, 1, 0x8d6e4a, x, 0.75, z, { col: true });
      for (const dz of [-0.85, 0.85]) box(2.2, 0.06, 0.35, 0x8d6e4a, x, 0.45, z + dz, { shadow: false });
    }
  }
  /* visiteurs */
  for (let k = 0; k < 10; k++) {
    const fe = k % 2 === 1,
      g = person(
        [0xe53935, 0x43a047, 0xfdd835, 0x1e88e5, 0x8e24aa, 0xff7043][k % 6],
        [0x2c3e50, 0x5b7fa6, 0x1b1b1b, 0xd2b48c][k % 4],
        SKINS[(k * 3) % 5],
        [0x3b2a1a, 0x111111, 0x8a5a2b, 0xc9a55a][k % 4],
        fe,
      );
    if (k < 5)
      npcs.push({
        g,
        mode: 'walk',
        beach: true,
        alongX: true,
        fix: -46 + (k % 2 ? 1.2 : -1.2),
        c: 122,
        lim: 44,
        p: 80 + k * 16,
        dir: k % 2 ? 1 : -1,
        sp: 1 + Math.random() * 0.5,
      });
    else
      npcs.push({
        g,
        mode: 'walk',
        beach: true,
        alongX: false,
        fix: 122 + (k % 2 ? 1.2 : -1.2),
        c: -80,
        lim: 55,
        p: -20 - (k - 5) * 24,
        dir: k % 2 ? 1 : -1,
        sp: 1 + Math.random() * 0.5,
      });
  }
  for (const [x, z] of [
    [100, -46],
    [140, -46],
    [122, -70],
    [122, -110],
  ])
    zTree(x + 3, z + 3.5, false);
  PV.curWhere = cw;
}
export function buildZooInteriors() {
  PV.curWhere = -1;
  const i0 = B.length;
  B.push({ n: 'Aquarium', k: 'aquarium' }, { n: 'Vivarium', k: 'vivarium' });
  const [IA, IV] = [i0, i0 + 1];
  placeBld(IA, 98, -142, 0, 16, 12, (g, w, d) => {
    const P = { parent: g };
    box(w, 5, d, 0x0277bd, 0, 0, 0, P);
    box(w + 0.4, 0.4, d + 0.4, 0x01579b, 0, 5, 0, P);
    box(1.8, 2.5, 0.1, 0x263238, 0, 0, d / 2 + 0.05, P);
    const l = label('AQUARIUM', '#01579b', '#ffffff', 6, 1, g);
    l.position.set(0, 3.6, d / 2 + 0.06);
    for (const [x, c] of [
      [-5, 0xff9800],
      [5, 0xffeb3b],
    ]) {
      const f = zEll(M(c, 0.5), 0.3, 0.9, 1.6, g, x, 2.4, d / 2 + 0.2);
      f.rotation.y = PI / 2;
    }
  });
  box(2.4, 0.04, 9, 0, 98, 0, -132, { mat: TM(T.concrete(), 'cc'), ts: 3, shadow: false });
  placeBld(IV, 150, -142, 0, 16, 12, (g, w, d) => {
    const P = { parent: g };
    box(w, 5, d, 0x558b2f, 0, 0, 0, P);
    box(w + 0.4, 0.4, d + 0.4, 0x33691e, 0, 5, 0, P);
    box(1.8, 2.5, 0.1, 0x263238, 0, 0, d / 2 + 0.05, P);
    const l = label('VIVARIUM', '#33691e', '#ffffff', 6, 1, g);
    l.position.set(0, 3.6, d / 2 + 0.06);
    const sn = new THREE.Mesh(new THREE.TorusGeometry(0.9, 0.14, 8, 24, PI * 1.6), M(0xfdd835, 0.5));
    sn.position.set(-5, 2.6, d / 2 + 0.2);
    g.add(sn);
  });
  box(2.4, 0.04, 9, 0, 150, 0, -132, { mat: TM(T.concrete(), 'cc'), ts: 3, shadow: false });
  /* intérieur aquarium */
  {
    const S = shell(IA, 22, 18, 0x0d2a45, checker('#16324f', '#0f2740'), 3.6);
    const { f, spot, seat, anim } = S,
      ox = S.ox,
      oz = S.oz;
    const gm = new THREE.MeshStandardMaterial({
      color: 0x4fc3f7,
      transparent: true,
      opacity: 0.38,
      emissive: 0x0288d1,
      emissiveIntensity: 0.45,
      roughness: 0.05,
    });
    const tanks = [
      [0, -8.2, 18, 1.6],
      [-10.2, -1, 1.6, 10],
      [10.2, -1, 1.6, 10],
    ];
    const fishes = [];
    for (const [x, z, w, d] of tanks) {
      f(w, 0.5, d, 0x263238, x, z, 0);
      f(w, 2.6, d, 0, x, z, 0.5, true, { mat: gm, shadow: false });
      f(w, 0.2, d, 0x263238, x, z, 3.1, false);
      for (let k = 0; k < Math.round((w + d) * 1.4); k++) {
        const c = [0xff9800, 0xffeb3b, 0xe91e63, 0x00e5ff, 0x76ff03, 0xffffff][k % 6],
          fm = new THREE.Group();
        zEll(M(c, 0.4), 0.12, 0.22, 0.36, fm, 0, 0, 0);
        const tl = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.2, 4), M(c, 0.4));
        tl.rotation.x = -PI / 2;
        tl.position.z = -0.25;
        fm.add(tl);
        scene.add(fm);
        fishes.push({
          m: fm,
          cx: ox + x,
          cz: oz + z,
          w: w / 2 - 0.25,
          d: d / 2 - 0.25,
          y: 1 + Math.random() * 1.8,
          ph: Math.random() * 6,
          sp: 0.3 + Math.random() * 0.5,
        });
      }
    }
    /* grand bassin requin */
    const cyl = new THREE.Mesh(
      new THREE.CylinderGeometry(3.2, 3.2, 3.2, 32, 1, true),
      new THREE.MeshStandardMaterial({
        color: 0x4fc3f7,
        transparent: true,
        opacity: 0.3,
        emissive: 0x0277bd,
        emissiveIntensity: 0.4,
        side: THREE.DoubleSide,
      }),
    );
    cyl.position.set(ox, 1.9, oz);
    scene.add(cyl);
    f(6.6, 0.3, 6.6, 0x263238, 0, 0, 0, true);
    colliders.push({ x0: ox - 3.3, x1: ox + 3.3, z0: oz - 3.3, z1: oz + 3.3, h: 4 });
    const sh = new THREE.Group();
    zEll(M(0x78909c, 0.4), 0.6, 0.6, 2.4, sh, 0, 0, 0);
    zEll(M(0xeceff1, 0.4), 0.45, 0.3, 1.8, sh, 0, -0.2, 0.1);
    const fn = new THREE.Mesh(new THREE.ConeGeometry(0.25, 0.7, 4), M(0x607d8b, 0.4));
    fn.position.set(0, 0.5, 0);
    sh.add(fn);
    const tl = new THREE.Mesh(new THREE.ConeGeometry(0.3, 0.8, 4), M(0x607d8b, 0.4));
    tl.rotation.z = PI / 2;
    tl.position.z = -1.3;
    sh.add(tl);
    for (const s of [-1, 1]) zEll(M(0x111111, 0.3), 0.08, 0.08, 0.08, sh, s * 0.25, 0.1, 0.95);
    scene.add(sh);
    const jel = [];
    for (let k = 0; k < 5; k++) {
      const j = new THREE.Mesh(
        new THREE.SphereGeometry(0.3, 12, 8, 0, PI * 2, 0, PI / 2),
        new THREE.MeshStandardMaterial({
          color: 0xf48fb1,
          transparent: true,
          opacity: 0.6,
          emissive: 0xf06292,
          emissiveIntensity: 0.6,
        }),
      );
      scene.add(j);
      jel.push(j);
    }
    anim(dt => {
      for (const F of fishes) {
        F.ph += dt * F.sp;
        const x = F.cx + Math.sin(F.ph) * F.w,
          z = F.cz + Math.sin(F.ph * 0.7 + 1) * F.d;
        const dx = Math.cos(F.ph) * F.w,
          dz = Math.cos(F.ph * 0.7 + 1) * 0.7 * F.d;
        F.m.position.set(x, F.y + Math.sin(F.ph * 2) * 0.15, z);
        F.m.rotation.y = Math.atan2(dx, dz);
      }
      const a = PV.t * 0.5;
      sh.position.set(ox + Math.cos(a) * 2, 1.9 + Math.sin(PV.t * 0.8) * 0.4, oz + Math.sin(a) * 2);
      sh.rotation.y = -a;
      jel.forEach((j, k) => {
        j.position.set(ox - 2 + k, 1.2 + ((PV.t * 0.3 + k * 0.37) % 1) * 2, oz - 1 + Math.sin(k * 2) * 1.5);
        j.scale.y = 0.8 + Math.sin(PV.t * 3 + k) * 0.25;
      });
    });
    for (const x of [-6, 6]) seat(x, 4, PI, 0.45, [x, 5], "S'asseoir et admirer", 'bench');
    for (const x of [-6, 6]) f(3, 0.45, 0.6, 0x455a64, x, 4, 0, false);
    spot(0, -6.6, 'Toucher la vitre', () =>
      toast(
        ['Un poisson-clown te regarde!', 'Les poissons se rassemblent devant toi.', 'Shhh! Ne cogne pas la vitre.'][
          Math.floor(Math.random() * 3)
        ],
      ),
    );
    spot(5, 6.5, 'Lire le panneau', () =>
      toast(
        [
          'Le requin-nourrice peut vivre plus de 25 ans.',
          "Les méduses n'ont ni cerveau ni cœur!",
          'Le poisson-clown vit dans les anémones.',
        ][Math.floor(Math.random() * 3)],
      ),
    );
    const gd = S.npc(-4, 6, PI, {}, true, 0x0277bd);
    insideAnims[IA].forEach(fn => fn(0));
  }
  /* intérieur vivarium */
  {
    const S = shell(IV, 22, 18, 0x33402f, checker('#5d6b3a', '#4e5a30'), 3.6);
    const { f, spot, seat, anim } = S,
      ox = S.ox,
      oz = S.oz;
    const gm = new THREE.MeshStandardMaterial({
      color: 0xc5e1a5,
      transparent: true,
      opacity: 0.25,
      emissive: 0x33691e,
      emissiveIntensity: 0.3,
      roughness: 0.05,
    });
    const ter = (x, z, w, d) => {
      f(w, 0.9, d, 0x4e342e, x, z, 0);
      f(w, 1.6, d, 0, x, z, 0.9, true, { mat: gm, shadow: false });
      f(w, 0.12, d, 0x8d6e63, x, z, 0.92, false);
    };
    const snakes = [];
    const mkSnake = (cx, cz, c) => {
      const seg = [];
      for (let k = 0; k < 14; k++) {
        const m = new THREE.Mesh(new THREE.SphereGeometry(0.09 - k * 0.004, 8, 6), M(c, 0.5));
        scene.add(m);
        seg.push(m);
      }
      snakes.push({ seg, cx, cz, ph: Math.random() * 6 });
    };
    ter(-7, -8.2, 5, 1.6);
    mkSnake(ox - 7, oz - 8.2, 0xfdd835);
    ter(0, -8.2, 5, 1.6);
    mkSnake(ox, oz - 8.2, 0x43a047);
    ter(7, -8.2, 5, 1.6);
    const liz = new THREE.Group();
    zEll(M(0x8bc34a, 0.5), 0.18, 0.12, 0.5, liz, 0, 0, 0);
    zEll(M(0x8bc34a, 0.5), 0.12, 0.1, 0.16, liz, 0, 0.02, 0.32);
    const lt = zCyl(M(0x8bc34a, 0.5), 0.01, 0.06, 0.5, liz, 0, 0, -0.45);
    lt.rotation.x = PI / 2;
    liz.position.set(ox + 7, 1.16, oz - 8.2);
    scene.add(liz);
    ter(-10.2, -1, 1.6, 6);
    const tur = [];
    for (let k = 0; k < 2; k++) {
      const tu = new THREE.Group();
      const sh = new THREE.Mesh(new THREE.SphereGeometry(0.3, 12, 8, 0, PI * 2, 0, PI / 2), M(0x6d4c41, 0.6));
      tu.add(sh);
      zEll(M(0x9e9d24, 0.6), 0.12, 0.12, 0.16, tu, 0, 0.05, 0.32);
      tu.position.set(ox - 10.2, 1.05, oz - 2 + k * 2);
      scene.add(tu);
      tur.push(tu);
    }
    /* bassin des crocodiles */
    f(8, 0.6, 6, 0x455a64, 6, 0, 0);
    colliders.push({ x0: ox + 2, x1: ox + 10, z0: oz - 3, z1: oz + 3, h: 4 });
    const wt = new THREE.Mesh(
      new THREE.PlaneGeometry(7.4, 5.4),
      new THREE.MeshStandardMaterial({ color: 0x558b2f, transparent: true, opacity: 0.8, roughness: 0.1 }),
    );
    wt.rotation.x = -PI / 2;
    wt.position.set(ox + 6, 0.62, oz);
    scene.add(wt);
    const cr = new THREE.Group();
    const cm = M(0x33691e, 0.7);
    zEll(cm, 0.8, 0.4, 2.4, cr, 0, 0, 0);
    const jaw = new THREE.Group();
    jaw.position.z = 1.1;
    cr.add(jaw);
    zEll(cm, 0.5, 0.18, 1.1, jaw, 0, 0.05, 0.5);
    const lj = new THREE.Group();
    jaw.add(lj);
    zEll(cm, 0.46, 0.12, 1, lj, 0, -0.1, 0.45);
    for (const s of [-1, 1]) zEll(M(0xffeb3b, 0.3), 0.1, 0.1, 0.1, jaw, s * 0.18, 0.18, 0.15);
    const ct = zCyl(cm, 0.05, 0.3, 1.6, cr, 0, 0, -1.8);
    ct.rotation.x = PI / 2;
    cr.position.set(ox + 6, 0.64, oz);
    scene.add(cr);
    spot(1.4, 0, 'Regarder le crocodile', () => {
      snap = PV.t;
      toast('CLAC! Le crocodile ouvre grand la gueule!');
      noise(0.25, 300, 0.4);
    });
    let snap = -9;
    anim(dt => {
      for (const S2 of snakes) {
        S2.ph += dt * 0.8;
        S2.seg.forEach((m, k) => {
          const u = S2.ph - k * 0.25;
          m.position.set(S2.cx + Math.sin(u) * 2, 1.13 + (k === 0 ? 0.04 : 0), S2.cz + Math.sin(u * 2.3) * 0.5);
        });
      }
      liz.position.x = ox + 7 + Math.sin(PV.t * 0.4) * 1.8;
      liz.rotation.y = Math.cos(PV.t * 0.4) > 0 ? PI / 2 : -PI / 2;
      tur.forEach((tu, k) => {
        tu.position.z = oz - 2 + k * 2 + Math.sin(PV.t * 0.15 + k) * 0.8;
      });
      cr.rotation.y = Math.sin(PV.t * 0.12) * 0.5;
      cr.position.x = ox + 6 + Math.sin(PV.t * 0.12) * 1;
      const op =
        PV.t - snap < 1.2
          ? Math.sin(((PV.t - snap) / 1.2) * PI) * 0.8
          : 0.05 + Math.max(0, Math.sin(PV.t * 0.5)) * 0.05;
      lj.rotation.x = op;
      jaw.rotation.x = -op * 0.3;
    });
    spot(-6, 6.5, 'Lire le panneau', () =>
      toast(
        [
          "Le crocodile peut retenir son souffle plus d'une heure.",
          "Les tortues existent depuis plus de 200 millions d'années.",
          'Le serpent sent avec sa langue!',
        ][Math.floor(Math.random() * 3)],
      ),
    );
    S.npc(4, 6, PI, {}, false, 0x558b2f);
    insideAnims[IV].forEach(fn => fn(0));
  }
  buildZooRestos();
}
export function buildZooRestos() {
  PV.curWhere = -1;
  const cm = TM(T.concrete(), 'cc');
  const defs = [
    {
      n: 'Safari Grill',
      x: 79,
      wall: 0x8d6e4a,
      roof: 0x2e7d32,
      sign: ['SAFARI GRILL', '#2e7d32', '#ffeb3b'],
      floor: ['#d7b98e', '#c8a97e'],
      iw: 0xf3e5ab,
      menu: [
        ['hotdog', 'Hot-dog du ranger', 4],
        ['poutine', 'Poutine de la savane', 6],
        ['chips', 'Chips', 2],
        ['soda', 'Boisson gazeuse', 2],
        ['icecream', 'Crème glacée', 3],
      ],
    },
    {
      n: 'Resto de la Jungle',
      x: 166,
      wall: 0x388e3c,
      roof: 0x795548,
      sign: ['RESTO DE LA JUNGLE', '#795548', '#c5e1a5'],
      floor: ['#a5d6a7', '#81c784'],
      iw: 0xe8f5e9,
      menu: [
        ['pizza', 'Pointe de pizza', 4],
        ['muffin', 'Muffin aux bananes', 3],
        ['apple', 'Pomme', 1],
        ['lemonade', 'Limonade tropicale', 2],
        ['popsicle', 'Sucette glacée aux fruits', 2],
      ],
    },
  ];
  for (const D of defs) {
    const i = B.length;
    B.push({ n: D.n, k: 'zresto' });
    placeBld(i, D.x, -142, 0, 12, 10, (g, w, d) => {
      const P = { parent: g };
      box(w, 4.2, d, D.wall, 0, 0, 0, { ...P, mat: TM(T.wood(D.wall), 'wdz' + D.wall), ts: 2 });
      const rf = new THREE.Mesh(new THREE.ConeGeometry(Math.hypot(w, d) / 2 + 0.6, 2.4, 4), M(D.roof, 0.9));
      rf.position.y = 5.4;
      rf.rotation.y = PI / 4;
      rf.scale.z = d / w;
      g.add(rf);
      box(1.8, 2.5, 0.1, 0x3e2723, 0, 0, d / 2 + 0.05, P);
      for (const x of [-3.6, 3.6]) box(2, 1.3, 0.08, 0x81d4fa, x, 1.1, d / 2 + 0.05, P);
      const l = label(D.sign[0], D.sign[1], D.sign[2], 7, 0.9, g);
      l.position.set(0, 3.4, d / 2 + 0.08);
      box(w + 1, 0.12, 2.2, D.roof, 0, 2.75, d / 2 + 1.1, P);
      for (const x of [-w / 2, w / 2]) box(0.15, 2.75, 0.15, 0x5d4037, x, 0, d / 2 + 2.1, P);
    });
    box(2.4, 0.04, 9, 0, D.x, 0, -132, { mat: cm, ts: 3, shadow: false });
    for (const dx of [-4.5, 4.5]) {
      box(1.6, 0.08, 1.6, 0xffffff, D.x + dx, 0.75, -134.2, { col: true });
      const um = new THREE.Mesh(new THREE.ConeGeometry(1.4, 0.6, 10), M(D.roof, 0.7));
      um.position.set(D.x + dx, 2.5, -134.2);
      scene.add(um);
      box(0.06, 2.2, 0.06, 0xeeeeee, D.x + dx, 0, -134.2);
    }
    const S = shell(i, 18, 14, D.iw, checker(D.floor[0], D.floor[1]), 3.4);
    const { f, spot, seat, npc, anim } = S,
      ox = S.ox,
      oz = S.oz;
    f(8, 1.1, 1, 0x5d4037, 0, -5.2);
    f(8.2, 0.08, 1.2, 0xd7ccc8, 0, -5.2, 1.1, false);
    f(8, 2, 0.4, 0x8d6e63, 0, -6.8);
    f(2.4, 0.9, 0.6, 0x9e9e9e, -2.5, -6.6, 0.9, false);
    const cook = npc(-2.5, -6.1, 0, { top: 'long', hat: 'beanie', hatC: 0xffffff }, false, 0xffffff, 0x37474f);
    anim(() => (cook.userData.arms[1].rotation.x = -1 + Math.sin(PV.t * 4) * 0.4));
    const cash = npc(2, -6, 0, { top: 't' }, true, parseInt(D.sign[1].slice(1), 16), 0x263238);
    spot(
      1,
      -3.8,
      'Commander',
      () =>
        panel(
          D.n + ' · menu',
          '<div class="gbtns">' +
            D.menu.map(([k, n, p]) => `<button data-a="${k}"><b>${n}</b> · ${p} $</button>`).join('') +
            '</div>',
          a => {
            const it = D.menu.find(m => m[0] === a);
            closeMenu();
            if (!it) return;
            if (PV.money < it[2]) return toast('Il te faut ' + it[2] + ' $.');
            PV.money -= it[2];
            hud();
            kaching();
            hold(a);
            toast('Bon appétit!');
          },
        ),
      1.4,
    );
    const custs = [];
    for (const [tx, tz] of [
      [-5.5, -1],
      [0, 0.5],
      [5.5, -1],
      [-5.5, 3.6],
      [5.5, 3.6],
    ]) {
      f(1.6, 0.08, 1.1, 0xfafafa, tx, tz, 0.75, true);
      f(0.12, 0.75, 0.12, 0x5d4037, tx, tz, 0, false);
      for (const s of [-1, 1]) {
        f(0.5, 0.45, 0.5, 0x8d6e4a, tx + s * 1.15, tz, 0, false);
        seat(tx + s * 1.15, tz, (-s * PI) / 2, 0.45, [tx + s * 1.9, tz]);
      }
    }
    for (const [x, z, r, fe] of [
      [-6.65, -1, PI / 2, true],
      [1.15, 0.5, -PI / 2, false],
      [4.35, 3.6, PI / 2, true],
    ]) {
      const p = person(
        [0xe53935, 0x1e88e5, 0xfdd835][custs.length],
        0x2c3e50,
        SKINS[(custs.length * 2) % 5],
        0x3b2a1a,
        fe,
      );
      p.position.set(ox + x, 0.45 - 0.8 * p.userData.hs, oz + z);
      p.rotation.y = r;
      p.userData.legs.forEach(l => (l.rotation.x = -PI / 2));
      custs.push(p);
      const ph = x;
      anim(() => {
        p.userData.arms[1].rotation.x = -1.1 + Math.max(0, Math.sin(PV.t * 1.5 + ph)) * 0.6;
      });
    }
    const wt = npc(0, 2, 0, { uniform: 'waiter' }, true);
    anim(() => {
      const q = PV.t * 0.25;
      wt.position.x = ox + Math.sin(q) * 6;
      wt.position.z = oz + 1.9;
      wt.rotation.y = Math.cos(q) > 0 ? PI / 2 : -PI / 2;
      walkAnim(wt, PV.t * 6, 0.4);
    });
    if (D.x < 100) {
      for (const x of [-8.6, 8.6])
        for (const z of [-3, 2]) {
          f(0.15, 3.4, 0.15, 0xc5e1a5, x, z, 0, false);
          const pl = new THREE.Mesh(blob(0.6), M(0x558b2f, 0.9));
          pl.position.set(ox + x, 0.6, oz + z + 1);
          scene.add(pl);
        }
      for (const [x, tx2] of [
        [-4, 'LIONS'],
        [4, 'GIRAFES'],
      ]) {
        const l = label(tx2, '#5d4037', '#ffeb3b', 2.4, 0.6);
        l.position.set(ox + x, 2.3, oz - 6.98);
      }
    } else {
      for (let k = 0; k < 10; k++) {
        const v = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 1.6 + Math.random(), 6), M(0x33691e, 0.9));
        v.position.set(ox - 8 + k * 1.8, 2.6, oz + (k % 2 ? -6.8 : 6.8));
        scene.add(v);
        const lf = new THREE.Mesh(blob(0.3), M(0x689f38, 0.9));
        lf.position.set(v.position.x, 1.9, v.position.z);
        scene.add(lf);
      }
      const l = label('BANANES FRAÎCHES', '#33691e', '#fff59d', 3.4, 0.6);
      l.position.set(ox + 4, 2.3, oz - 6.98);
    }
  }
}
export function updateZoo(dt) {
  if (PV.inside >= 0) return;
  const P = PV.player.position;
  if (Math.abs(P.x - 122) > 90 || P.z > 40 || P.z < -200) return;
  for (const a of zoo.an) {
    const g = a.g;
    if (a.mk) {
      const m = a.mk,
        pc = zoo.perch;
      if (PV.t - m.t0 > 2.6 + Math.random() * 0.02 && Math.random() < dt * 0.7) {
        m.from = m.to;
        m.to = Math.floor(Math.random() * pc.length);
        m.t0 = PV.t;
        if (Math.random() < 0.2) zooSnd('monkey', Math.hypot(P.x - g.position.x, P.z - g.position.z));
      }
      const u = Math.min(1, (PV.t - m.t0) / 0.9),
        A = pc[m.from],
        Bp = pc[m.to];
      g.position.set(
        A[0] + (Bp[0] - A[0]) * u + Math.sin(a.ph) * 0.3,
        A[1] + (Bp[1] - A[1]) * u + Math.sin(u * PI) * 2.2,
        A[2] + (Bp[2] - A[2]) * u,
      );
      if (u < 1 && m.from !== m.to) g.rotation.y = Math.atan2(Bp[0] - A[0], Bp[2] - A[2]);
      g.userData.arms.forEach((ar, k) => (ar.rotation.x = u < 1 ? -2.6 : -0.3 + Math.sin(PV.t * 3 + k + a.ph) * 0.3));
      continue;
    }
    const dx = a.tx - g.position.x,
      dz = a.tz - g.position.z,
      d = Math.hypot(dx, dz);
    let mv = false;
    if (a.feed && PV.t < a.feed && d < 0.3) {
      g.rotation.y += (Math.atan2(119 - g.position.x, -104 - g.position.z) - g.rotation.y) * Math.min(1, dt * 3);
      const nk = g.userData.neck;
      nk.rotation.x = 0.32 + Math.sin(PV.t * 2) * 0.08;
    } else if (a.wait > 0) {
      a.wait -= dt;
      if (a.wait <= 0) {
        const A = a.area;
        a.tx = A.x0 + Math.random() * (A.x1 - A.x0);
        a.tz = A.z0 + Math.random() * (A.z1 - A.z0);
      }
    } else if (d < 0.3) {
      a.wait = 2 + Math.random() * 6;
      if (Math.random() < 0.25)
        zooSnd(a.kind === 'lioness' ? 'lion' : a.kind, Math.hypot(P.x - g.position.x, P.z - g.position.z));
    } else {
      const ty = Math.atan2(dx, dz);
      let df = ty - g.rotation.y;
      while (df > PI) df -= PI * 2;
      while (df < -PI) df += PI * 2;
      g.rotation.y += df * Math.min(1, dt * 2.5);
      const s = a.sp * (a.feed && PV.t < a.feed ? 1.6 : 1);
      g.position.x += Math.sin(g.rotation.y) * s * dt;
      g.position.z += Math.cos(g.rotation.y) * s * dt;
      mv = true;
    }
    a.ph += dt * (mv ? a.sp * 5 : 1);
    const L = g.userData.legs;
    if (L) {
      const s = mv ? Math.sin(a.ph) * 0.45 : 0;
      if (L.length === 2) {
        L[0].rotation.x = s * 1.3;
        L[1].rotation.x = -s * 1.3;
      } else {
        L[0].rotation.x = s;
        L[3].rotation.x = s;
        L[1].rotation.x = -s;
        L[2].rotation.x = -s;
      }
    }
    if (a.kind === 'kangaroo') {
      g.position.y = mv ? Math.abs(Math.sin(a.ph * 0.5)) * 0.7 : 0;
      g.userData.body.rotation.x = mv ? 0.25 : 0;
    }
    if (g.userData.tail) g.userData.tail.rotation.z = Math.sin(PV.t * 2 + a.ph) * 0.3;
    if (g.userData.trunk)
      g.userData.trunk.forEach(
        (j, k) => (j.rotation.x = (k ? 0.12 : 0.25) + Math.sin(PV.t * 1.3 + a.ph) * 0.12 * (k + 1) * 0.4),
      );
    if (a.kind === 'giraffe' && !(a.feed && PV.t < a.feed))
      g.userData.neck.rotation.x = 0.32 + Math.sin(PV.t * 0.7 + a.ph) * 0.06;
    if (a.kind === 'penguin') {
      const b = g.userData.body;
      b.rotation.z = mv ? Math.sin(a.ph * 1.5) * 0.18 : 0;
      const pp = zoo.pp,
        inw = g.position.x > pp.x0 && g.position.x < pp.x1 && g.position.z > pp.z0 && g.position.z < pp.z1;
      g.position.y += ((inw ? -0.45 : 0) - g.position.y) * Math.min(1, dt * 4);
      b.rotation.x += ((inw ? 1.2 : 0) - b.rotation.x) * Math.min(1, dt * 4);
    }
    if (a.kind === 'hippo') {
      const hp = zoo.hp,
        inw = g.position.x > hp.x0 && g.position.x < hp.x1 && g.position.z > hp.z0 && g.position.z < hp.z1;
      g.position.y += ((inw ? -0.8 + Math.sin(PV.t * 0.6 + a.ph) * 0.15 : 0) - g.position.y) * Math.min(1, dt * 2);
    }
    if (a.kind === 'flamingo' && !mv) g.rotation.z = Math.sin(PV.t * 0.5 + a.ph) * 0.03;
  }
  /* spectacle */
  const S = zoo.show,
    dP = Math.hypot(P.x - 148, P.z + 30);
  S.next -= dt;
  if (S.t < 0 && S.next <= 0 && dP < 45) {
    S.t = 0;
    if (dP < 35) toast('Mesdames et messieurs, bienvenue au Spectacle marin!');
    [523, 659, 784, 1047].forEach((n, k) => tone(n, 0.3, k * 0.18, 'triangle', 0.1));
  }
  const tr = zoo.trainer,
    sl = zoo.seal;
  zoo.dol.forEach((D, k) => {
    const g = D.g;
    if (D.j) {
      const u = (PV.t - D.j.t0) / D.j.dur;
      if (u >= 1) {
        g.position.set(D.j.x1, 0.2, D.j.z1);
        if (dP < 45) {
          zSplash(D.j.x1, 0.5, D.j.z1);
          noise(0.5, 600, 0.35);
        }
        D.j = null;
      } else {
        const x = D.j.x0 + (D.j.x1 - D.j.x0) * u,
          z = D.j.z0 + (D.j.z1 - D.j.z0) * u,
          y = 0.2 + Math.sin(u * PI) * D.j.h;
        g.position.set(x, y, z);
        g.rotation.y = Math.atan2(D.j.x1 - D.j.x0, D.j.z1 - D.j.z0);
        g.rotation.x = -Math.cos(u * PI) * 1.1;
        if (u < 0.05 && !D.j.sp) {
          D.j.sp = 1;
          if (dP < 45) zSplash(D.j.x0, 0.5, D.j.z0, 12);
        }
      }
    } else {
      D.a += dt * (0.55 + k * 0.1);
      const x = 148 + Math.cos(D.a) * 14 * (k ? 0.8 : 1),
        z = -30 + Math.sin(D.a) * 5.5 * (k ? 0.7 : 1);
      g.rotation.y = Math.atan2(-Math.sin(D.a) * 14, Math.cos(D.a) * 5.5);
      g.rotation.x = 0;
      g.position.set(x, 0.2 + Math.sin(PV.t * 2 + k) * 0.08, z);
    }
  });
  const jump = (k, x0, x1, h = 3.8, dur = 1.7) => {
    const D = zoo.dol[k];
    if (D.j) return;
    D.j = { t0: PV.t, dur, x0, x1, z0: -30, z1: -30, h };
  };
  if (S.t >= 0) {
    const p = S.t;
    S.t += dt;
    const at = v => p < v && S.t >= v;
    if (at(3)) jump(0, 139, 157);
    if (at(6.5)) jump(1, 157, 139);
    if (at(10)) jump(0, 157, 139, 4.2);
    if (at(13)) jump(1, 139, 157, 4.2);
    if (at(15)) {
      if (dP < 35) toast("Et voici Gaston l'otarie!");
      zoo.ball.visible = true;
    }
    if (S.t > 15 && S.t < 26) {
      sl.position.x = 148 + Math.sin((S.t - 15) * 0.6) * 2;
      sl.rotation.z = Math.sin(S.t * 4) * 0.08;
      zoo.ball.position.set(
        sl.position.x,
        sl.position.y + 2.05 + Math.abs(Math.sin(S.t * 3)) * 0.9,
        sl.position.z + 0.3,
      );
      if (at(20) && dP < 35) {
        toast('Bravo Gaston!');
        for (let k = 0; k < 6; k++) noise(0.08, 1500, 0.08);
      }
    }
    if (at(26)) {
      zoo.ball.visible = false;
      sl.rotation.z = 0;
      if (dP < 35) toast('Le grand final!');
    }
    if (at(28)) {
      jump(0, 139, 157, 5, 2);
      jump(1, 157, 139, 5, 2);
    }
    if (at(30.2) && dP < 35 && P.z > -22 && P.z < -17) {
      toast('SPLASH! La première rangée est toute mouillée!');
    }
    if (at(31.5)) {
      if (dP < 40) {
        toast("Merci d'être venus! Prochain spectacle dans une minute.");
        for (let k = 0; k < 14; k++) noise(0.12, 1200 + Math.random() * 1500, 0.06 + Math.random() * 0.05);
      }
    }
    if (S.t > 34) {
      S.t = -1;
      S.next = 60;
      S.seated = false;
    }
    tr.userData.arms[0].rotation.x = -2.2 + Math.sin(PV.t * 3) * 0.4;
    tr.userData.arms[1].rotation.x = S.t > 15 && S.t < 26 ? -1.2 : -0.2 + Math.sin(PV.t * 2) * 0.2;
    const ch = (S.t > 31 && S.t < 34) || (S.t > 20 && S.t < 21.5);
    zoo.fans.forEach((f, k) => {
      f.userData.arms.forEach(a => (a.rotation.x = ch ? -2.8 + Math.sin(PV.t * 12 + k) * 0.3 : -0.4));
    });
  } else {
    tr.userData.arms.forEach(a => (a.rotation.x = 0));
    sl.position.x = 152;
    zoo.fans.forEach(f => f.userData.arms.forEach(a => (a.rotation.x = -0.4)));
  }
  if (zoo.hoop) zoo.hoop.rotation.x = Math.sin(PV.t) * 0.05;
  for (let k = zoo.spl.length - 1; k >= 0; k--) {
    const s = zoo.spl[k];
    s.t += dt;
    s.v.y -= 14 * dt;
    s.m.position.addScaledVector(s.v, dt);
    if (s.m.position.y < 0.4 || s.t > 2) {
      scene.remove(s.m);
      zoo.spl.splice(k, 1);
    }
  }
  if (zoo.water) zoo.water.position.y = 0.45 + Math.sin(PV.t * 1.5) * 0.02;
  for (let k = 0; k < 4; k++) {
    const r = zoo.perch[k].rope,
      A = zoo.perch[k],
      Bp = zoo.perch[(k + 1) % 5];
    const a = new THREE.Vector3(A[0], A[1] + 1, A[2]),
      b = new THREE.Vector3(Bp[0], Bp[1] + 1, Bp[2]);
    if (!r.done) {
      r.position.copy(a).add(b).multiplyScalar(0.5);
      r.scale.y = a.distanceTo(b);
      r.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize());
      r.done = 1;
    }
  }
}
