import * as THREE from 'three';
import { PV } from '../core/state.js';
import { sizzle } from '../audio.js';
import { SKINS, person } from '../characters.js';
import { PI, scene } from '../core/engine.js';
import { M, T, TM, blob, box, checker, chrome, colliders, mat } from '../core/textures.js';
import { songMenu } from '../music.js';
import { insideAnims } from './buildings.js';
import { spots } from './city.js';
import { fade } from './doors.js';
import { buildHouse } from './houses.js';
import { buildBankHeist } from './bankHeist.js';
import { addCoin } from './islands.js';
import { fridgeMenu, hold } from '../player/eat.js';
import { outfit, setPose } from '../player/player.js';
import { toast } from '../ui/hud.js';
import { openMenu } from '../ui/menus.js';

export function buildInterior(i, b) {
  PV.curWhere = i;
  const ox = 1000 + i * 50,
    oz = 0;
  b.ox = ox;
  if (b.k === 'maison') return buildHouse(i, b, ox, oz);
  const f = (w, h, d, c, dx, dz, y = 0, col = true, o = {}) =>
    box(w, h, d, c, ox + dx, y, oz + dz, Object.assign({ col }, o));
  const floors = {
    maison: TM(T.wood(0xb88a5a), 'wf1', { roughness: 0.55 }),
    depanneur: checker('#f4f4f4', '#c9d1d6'),
    pizzeria: checker('#ffffff', '#b0302a'),
    cafe: TM(T.wood(0x7a5638), 'wf2', { roughness: 0.55 }),
    banque: checker('#eceff1', '#b9c3c9'),
    garage: TM(T.concrete(), 'cc'),
  };
  const wmat = TM(T.paint(b.wall), 'pw' + b.wall);
  f(14, 0.1, 12, 0, 0, 0, -0.1, false, { mat: floors[b.k], shadow: false });
  if (b.k === 'banque') {
    /* ouverture de la porte sécurisée (x 3.3 … 5.7) vers le corridor et le coffre (bankHeist.js) */
    f(10.6, 2.6, 0.3, 0, -2, -6.15, 0, true, { mat: wmat });
    f(1.6, 2.6, 0.3, 0, 6.5, -6.15, 0, true, { mat: wmat });
    f(2.4, 0.1, 0.3, 0, 4.5, -6.15, 2.5, false, { mat: wmat });
  } else f(14.6, 2.6, 0.3, 0, 0, -6.15, 0, true, { mat: wmat });
  f(0.3, 2.6, 12, 0, -7.15, 0, 0, true, { mat: wmat });
  f(0.3, 2.6, 12, 0, 7.15, 0, 0, true, { mat: wmat });
  f(6, 0.6, 0.3, 0, -4, 6.15, 0, true, { mat: wmat });
  f(6, 0.6, 0.3, 0, 4, 6.15, 0, true, { mat: wmat });
  f(14.6, 0.12, 0.34, 0x6b4f3a, 0, -6.15, 0, false);
  f(0.34, 0.12, 12, 0x6b4f3a, -7.15, 0, 0, false);
  f(0.34, 0.12, 12, 0x6b4f3a, 7.15, 0, 0, false);
  f(2, 0.03, 1.2, 0x795548, 0, 5.2, 0, false, { shadow: false });
  const plant = (dx, dz, y) => {
    const m = new THREE.Mesh(blob(0.55), M(0x3f7a33, 0.9));
    m.position.set(ox + dx, y + 0.45, oz + dz);
    m.castShadow = true;
    scene.add(m);
  };
  const spot = (dx, dz, label, act) => spots.push({ x: ox + dx, z: oz + dz, r: 1.8, where: i, label, act });
  const seat = (dx, dz, rot, h, c, front) => {
    const fx = Math.sin(rot),
      fz = Math.cos(rot),
      d = front ? 0.95 : -0.72;
    if (c != null) {
      const bk = box(0.6, 0.6, 0.08, c, ox + dx - fx * 0.27, h, oz + dz - fz * 0.27);
      bk.rotation.y = rot;
    }
    spots.push({
      x: ox + dx,
      z: oz + dz,
      r: 1.25,
      where: i,
      label: "S'asseoir",
      act: () => setPose('sit', ox + dx, oz + dz, rot, 'chair', [ox + dx + fx * d, oz + dz + fz * d], h),
    });
  };
  const npc = (dx, dz, rot, shirt, fem, o = {}) => {
    const p = person(shirt, 0x263238, SKINS[(i + 2) % 5], 0x3b2a1a, fem, o);
    p.position.set(ox + dx, 0, oz + dz);
    p.rotation.y = rot;
  };
  insideAnims[i] = insideAnims[i] || [];
  let ci = 0;
  const cust = (dx, dz, rot, o = {}) => {
    ci++;
    const fem = (ci + i) % 2 === 0,
      p = person(
        [0xe53935, 0x43a047, 0x1e88e5, 0x8e24aa, 0xff7043, 0x00897b, 0xfdd835, 0xf06292, 0x5d4037][(ci * 3 + i) % 9],
        [0x2c3e50, 0x5b7fa6, 0x1b1b1b, 0xd2b48c, 0x5d4037][(ci + i) % 5],
        SKINS[(ci * 2 + i) % 5],
        [0x3b2a1a, 0x111111, 0x8a5a2b, 0xc9a55a, 0x6b4423][(ci + i * 2) % 5],
        fem,
        o,
      );
    p.position.set(ox + dx, 0, oz + dz);
    p.rotation.y = rot;
    const ph = ci * 1.7;
    if (o.sit != null) {
      p.position.y = o.sit - 0.8 * p.userData.hs;
      p.userData.legs.forEach(l => (l.rotation.x = -PI / 2));
      if (o.eat)
        insideAnims[i].push(() => {
          p.userData.arms[1].rotation.x = -0.6 - Math.max(0, Math.sin(PV.t * 1.6 + ph)) * 1.1;
          p.userData.arms[0].rotation.x = -0.5;
        });
      else p.userData.arms.forEach(a => (a.rotation.x = -0.5));
    } else if (o.browse)
      insideAnims[i].push(() => {
        p.rotation.y = rot + Math.sin(PV.t * 0.5 + ph) * 0.6;
        p.userData.arms[1].rotation.x = -0.3 - Math.max(0, Math.sin(PV.t * 0.9 + ph)) * 0.9;
      });
    else
      insideAnims[i].push(() => {
        p.userData.arms[0].rotation.x = Math.sin(PV.t * 0.8 + ph) * 0.15;
        p.userData.arms[1].rotation.x = -Math.sin(PV.t * 0.8 + ph) * 0.15;
      });
    return p;
  };
  if (b.k === 'maison') {
    f(5, 0.02, 4, b.rug, -3, -2, 0, false, { shadow: false });
    f(3, 0.7, 0.8, 0x6d4c41, -3, -5.4);
    f(2.8, 1.6, 0.15, 0x111111, -3, -5.5, 0.7, false);
    b.tv = new THREE.MeshStandardMaterial({ color: 0x050505, roughness: 0.15, metalness: 0.3 });
    {
      const sc = new THREE.Mesh(new THREE.PlaneGeometry(2.55, 1.38), b.tv);
      sc.position.set(ox - 3, 1.5, oz - 5.42);
      scene.add(sc);
    }
    f(4, 0.6, 1.4, 0x607d8b, -3, -0.5);
    f(4, 1.3, 0.4, 0x546e7a, -3, 0.4);
    f(3, 0.6, 4.4, 0xffffff, 5, -3.6);
    f(3.05, 0.15, 2.8, b.c, 5, -2.8, 0.6, false);
    f(2.2, 0.25, 0.8, 0xf5f5f5, 5, -5.2, 0.6, false);
    f(1.2, 2.2, 1.2, 0xdfe6e9, -6.2, 1.6);
    f(1, 1, 3, 0xecf0f1, -6.3, 3.8);
    f(0.9, 0.05, 0.9, 0x222222, -6.3, 4.4, 1, false);
    f(2, 0.85, 1.4, 0xa0522d, 2.5, 2.5);
    f(0.6, 0.5, 0.6, 0x6d4c41, 1, 2.5);
    f(0.6, 0.5, 0.6, 0x6d4c41, 4, 2.5);
    seat(1, 2.5, PI / 2, 0.5, 0x6d4c41);
    seat(4, 2.5, -PI / 2, 0.5, 0x6d4c41);
    f(0.6, 0.6, 0.6, 0x8d6e63, 6.3, 0.5);
    plant(6.3, 0.5, 0.6);
    f(1, 2.3, 1.7, 0x7a5236, 6.5, 3.4);
    f(0.03, 2.1, 0.04, 0x3e2a1a, 5.99, 3.4, 0.1, false);
    for (const z of [3.25, 3.55]) {
      const k = new THREE.Mesh(new THREE.SphereGeometry(0.04, 8, 6), chrome);
      k.position.set(ox + 5.97, 1.2, oz + z);
      scene.add(k);
    }
    if (i === 0) {
      f(2.3, 1.15, 0.7, 0x141414, 2.6, -5.65);
      f(2.1, 0.06, 0.4, 0xf4f4f4, 2.6, -5.15, 0.78, false, { shadow: false });
      for (let k = 0; k < 7; k++)
        if (k !== 2 && k !== 6) f(0.09, 0.05, 0.22, 0x111111, 1.79 + k * 0.27, -5.22, 0.82, false, { shadow: false });
      f(1.2, 0.48, 0.45, 0x141414, 2.6, -4.35, 0, false);
      spot(2.6, -3.4, 'Jouer du piano', () => {
        setPose('sit', ox + 2.6, oz - 4.35, PI, 'piano', [ox + 2.6, oz - 3.3]);
        PV.pose.inst = 'piano';
        songMenu('piano');
      });
    }
    spot(5, -0.8, 'Dormir', () =>
      fade(() => {
        setPose('lie', ox + 5, oz - 3.0, 0, 'sleep', [ox + 5, oz - 0.8]);
        toast('Zzz...');
      }),
    );
    spot(-3, -2.3, 'Regarder la télé', () => {
      setPose('sit', ox - 3, oz - 0.6, PI, 'tv', [ox - 3, oz - 2.2]);
      PV.tvOn = b;
    });
    spot(-5, 1.6, 'Ouvrir le frigo', fridgeMenu);
    spot(-5.2, 4.0, 'Faire des crêpes', () => {
      toast('Ça grésille dans le poêlon...');
      sizzle();
      setTimeout(() => {
        hold('crepes');
        toast("Crêpes au sirop d'érable!");
      }, 1800);
    });
    spot(5.3, 3.4, 'Changer de vêtements', () => fade(outfit));
  } else if (b.k === 'depanneur') {
    f(12, 2.4, 0.8, 0xdfe6e9, 0, -5.5);
    f(11.6, 1.8, 0.05, 0x7fc8f8, 0, -5.08, 0.4, false);
    const cols = [0xe74c3c, 0xf1c40f, 0x3498db, 0x2ecc71, 0x9b59b6, 0xe67e22];
    for (const dz of [-2.6, 0.6]) {
      f(6, 1.6, 0.9, 0xb0bec5, -2, dz);
      for (let k = 0; k < 6; k++) {
        f(0.8, 0.35, 0.96, cols[k], -4.5 + k, dz, 1.6, false);
        f(0.8, 0.35, 0.96, cols[(k + 3) % 6], -4.5 + k, dz, 0.7, false);
      }
    }
    f(1.2, 1.1, 4, 0xd7261e, 4.8, 1.5);
    f(0.6, 0.4, 0.5, 0x333333, 4.8, 0.5, 1.1, false);
    npc(6.2, 1.5, -PI / 2, 0xd7261e);
    cust(-3.2, -1.45, PI, { browse: 1 });
    cust(-0.6, 1.75, 0, { browse: 1 });
    cust(-4.6, 1.75, 0, { browse: 1 });
    cust(3.4, 3.2, PI / 2);
    cust(3.4, 4.3, PI * 0.6);
    spot(3.4, 1.5, 'Commander', () => openMenu('depanneur'));
  } else if (b.k === 'pizzeria') {
    f(3, 2.6, 1.6, 0xb5651d, 0, -5.1);
    f(1.4, 0.8, 0.05, 0x1a0a00, 0, -4.28, 0.9, false);
    f(1, 0.3, 0.06, 0xff7a1a, 0, -4.26, 0.95, false);
    f(7, 1.1, 1, 0x1e7b3a, 0, -2.6);
    f(0.9, 0.05, 0.9, 0xf4c542, -2, -2.6, 1.1, false);
    npc(1.6, -3.8, 0, 0xffffff, false, { uniform: 'waiter' });
    for (const [x, z] of [
      [-4.5, 1],
      [-4.5, 3.8],
      [4.5, 1],
      [4.5, 3.8],
    ]) {
      f(1.6, 0.85, 1.6, 0xffffff, x, z);
      f(0.6, 0.5, 0.6, 0x6d4c41, x - 1.3, z);
      f(0.6, 0.5, 0.6, 0x6d4c41, x + 1.3, z);
      seat(x - 1.3, z, PI / 2, 0.5, 0x6d4c41);
      seat(x + 1.3, z, -PI / 2, 0.5, 0x6d4c41);
    }
    cust(-5.8, 1, PI / 2, { sit: 0.5, eat: 1 });
    cust(-3.2, 1, -PI / 2, { sit: 0.5, eat: 1 });
    cust(5.8, 3.8, -PI / 2, { sit: 0.5, eat: 1 });
    cust(3.2, 3.8, PI / 2, { sit: 0.5, eat: 1 });
    cust(-5.8, 3.8, PI / 2, { sit: 0.5, eat: 1 });
    cust(-1.6, -1.3, PI);
    cust(-1.6, -0.2, PI);
    spot(0, -1.4, 'Commander', () => openMenu('pizzeria'));
  } else if (b.k === 'cafe') {
    f(6, 1.1, 1, 0x3e2723, 2, -3);
    f(1, 0.8, 0.6, 0xb0bec5, 3.4, -3, 1.1, false);
    npc(2, -4.6, 0, 0x2e7d32, true, { uniform: 'waiter' });
    for (const [x, z] of [
      [-4, -1],
      [-4, 2.5],
      [-0.5, 2],
    ]) {
      f(1.2, 0.85, 1.2, 0x5d4037, x, z);
      f(0.6, 0.5, 0.6, 0xff8a65, x - 1.1, z);
      f(0.6, 0.5, 0.6, 0xff8a65, x + 1.1, z);
      seat(x - 1.1, z, PI / 2, 0.5, 0xff8a65);
      seat(x + 1.1, z, -PI / 2, 0.5, 0xff8a65);
    }
    f(1.2, 0.6, 4, 0x6d4c41, -6.3, -3.5);
    f(0.4, 1.2, 4, 0x5d4037, -6.8, -3.5);
    seat(-6.1, -4.6, PI / 2, 0.6, null, true);
    seat(-6.1, -2.4, PI / 2, 0.6, null, true);
    cust(-5.1, -1, PI / 2, { sit: 0.5, eat: 1 });
    cust(-2.9, -1, -PI / 2, { sit: 0.5, eat: 1 });
    cust(0.6, 2, -PI / 2, { sit: 0.5, eat: 1 });
    cust(-6.1, -4.6, PI / 2, { sit: 0.6, eat: 1 });
    cust(0.6, -1.7, PI);
    cust(4.5, -1.6, PI * 1.1);
    spot(2, -1.8, 'Commander', () => openMenu('cafe'));
  } else if (b.k === 'banque') {
    f(10, 1.2, 1, 0x5d4037, 0, -2);
    f(10, 1, 0.06, 0xaed6f1, 0, -2, 1.2, false);
    npc(-2, -3.2, 0, 0x1d3c6e, true, { top: 'jacket' });
    for (const dx of [-6.2, 6.2]) {
      f(0.6, 0.6, 0.6, 0x8d6e63, dx, 4.8);
      plant(dx, 4.8, 0.6);
    }
    npc(2.5, -3.2, 0, 0x1d3c6e, false, { top: 'jacket' });
    cust(2.5, -0.9, PI);
    cust(2.5, 0.3, PI);
    cust(2.6, 1.5, PI * 0.95);
    cust(-3.2, 2.2, PI * 0.7, { browse: 1 });
    {
      const g = cust(5.8, 3.6, (-PI / 2) * 1.3, { uniform: 'police' });
    }
    spot(-2, -0.8, 'Guichet', () => openMenu('banque'));
    buildBankHeist(i);
  } else {
    f(5, 0.02, 3.2, 0xf39c12, 0, 0, 0, false, { shadow: false });
    f(4.8, 0.025, 3, 0x444444, 0, 0, 0, false, { shadow: false });
    f(6, 2, 0.2, 0xc0392b, -3.5, -5.85, 0.4, false);
    for (let k = 0; k < 5; k++) f(0.2, 0.8, 0.1, 0xcfd8dc, -5.5 + k, -5.7, 1.1, false);
    for (const [x, z] of [
      [5.8, -5],
      [5.8, -3.8],
    ]) {
      const d = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 1.2, 12), mat(0x2471a3));
      d.position.set(ox + x, 0.6, oz + z);
      scene.add(d);
      colliders.push({ x0: ox + x - 0.5, x1: ox + x + 0.5, z0: oz + z - 0.5, z1: oz + z + 0.5 });
    }
    npc(3.5, -1, -PI / 2, 0xf39c12);
    npc(-4.5, -4.9, PI, 0xf39c12, false, { top: 'long' });
    cust(5.6, 2.6, -PI / 2);
    cust(-5.6, 3.6, PI / 2, { browse: 1 });
    spot(2, 0, 'Services', () => openMenu('garage'));
  }
  addCoin(ox + 5.5, oz + 4.5, i);
}
