import * as THREE from 'three';
import { PV } from '../core/state.js';
import { kaching, tone } from '../audio.js';
import { SKINS, person } from '../characters.js';
import { PI, scene } from '../core/engine.js';
import { M, T, TM, box, checker, chrome, colliders, emit, label } from '../core/textures.js';
import { propSign } from '../world/props.js';
import { buildPoliceInterior } from './policeStation.js';
import { placeBld, plook, shell } from './buildings.js';
import { B, cars, makeWindow } from './city.js';
import { exitTo, fade } from './doors.js';
import { polLights } from '../player/eat.js';
import { rebuildPlayer } from '../player/player.js';
import { toggleCar } from '../physics.js';
import { toast } from '../ui/hud.js';
import { makeCar } from '../vehicles/car.js';

/* ---------- trottoirs ouest, poste de police, caserne ---------- */
export function buildServices() {
  const cw = PV.curWhere;
  PV.curWhere = -1;
  const cm = TM(T.concrete(), 'cc');
  box(70, 0.15, 2.6, 0, -107, 0, 5.3, { mat: cm, step: true, ts: 3, shadow: false });
  box(3, 0.15, 8.2, 0, -100, 0, 10.2, { mat: cm, step: true, ts: 3, shadow: false });
  box(2.6, 0.15, 6, 0, -122, 0, 8.5, { mat: cm, step: true, ts: 3, shadow: false });
  const i0 = B.length;
  B.push({ n: 'Poste de police', k: 'police' }, { n: 'Caserne de pompiers', k: 'caserne' });
  const [IP, IC] = [i0, i0 + 1];
  placeBld(IP, -15, -84, PI / 2, 8, 10, (g, w, d) => {
    const P = { parent: g };
    box(w, 5, d, 0, 0, 0, 0, { ...P, mat: TM(T.brick(0x8d8d8d), 'bkpol'), ts: 2 });
    box(w + 0.4, 0.4, d + 0.4, 0x1d2b4a, 0, 5, 0, P);
    box(2, 2.7, 0.1, 0x1d2b4a, 0, 0, d / 2 + 0.06, P);
    for (const x of [-2.6, 2.6]) {
      const wn = makeWindow(1.4, 1.3, null);
      wn.position.set(x, 2.2, d / 2 + 0.01);
      g.add(wn);
    }
    const l = label('POLICE', '#1d2b4a', '#ffffff', 4, 0.9, g);
    l.position.set(0, 3.8, d / 2 + 0.06);
    for (const [x, c] of [
      [-1.3, 0xff1744],
      [1.3, 0x2979ff],
    ]) {
      const lb = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.3, 0.15), emit(c));
      lb.position.set(x, 3.1, d / 2 + 0.08);
      g.add(lb);
      polLights.push(lb);
    }
  });
  placeBld(IC, 15, -84, -PI / 2, 9, 12, (g, w, d) => {
    const P = { parent: g };
    box(w, 6, d, 0, 0, 0, 0, { ...P, mat: TM(T.brick(0xb71c1c), 'bkfire'), ts: 2 });
    box(w + 0.4, 0.4, d + 0.4, 0xeeeeee, 0, 6, 0, P);
    box(4.4, 4, 0.1, 0, -1.6, 0, d / 2 + 0.05, {
      ...P,
      mat: TM(T.rolldoor(), 'rd', { roughness: 0.5, metalness: 0.4 }),
      ts: 4,
    });
    box(1.2, 2.5, 0.1, 0xeeeeee, 3.2, 0, d / 2 + 0.06, P);
    const l = label('CASERNE 7', '#b71c1c', '#ffffff', 5, 0.9, g);
    l.position.set(0, 5, d / 2 + 0.06);
    const bell = new THREE.Mesh(new THREE.SphereGeometry(0.3, 12, 8, 0, PI * 2, 0, PI / 2), M(0xd4af37, 0.3, 0.8));
    bell.rotation.x = PI;
    bell.position.set(3.2, 3.6, d / 2 + 0.3);
    g.add(bell);
  });
  {
    const am = TM(T.asphalt(), 'asph3', { roughness: 0.95 });
    am.map = am.map.clone();
    am.map.repeat.set(2, 8);
    am.map.needsUpdate = true;
    const rd = new THREE.Mesh(new THREE.PlaneGeometry(8, 20), am);
    rd.rotation.x = -PI / 2;
    rd.position.set(0, 0.021, -85);
    rd.receiveShadow = true;
    scene.add(rd);
    for (let z = -78; z > -94; z -= 6) box(0.2, 0.01, 2.4, 0xf2cc3a, 0, 0.03, z, { shadow: false });
    for (const x of [-5.5, 5.5]) box(3, 0.15, 20, 0, x, 0, -85, { mat: cm, step: true, ts: 3, shadow: false });
  }
  box(22, 0.15, 2.4, 0, -18, 0, -41.2, { mat: cm, step: true, ts: 3, shadow: false });
  {
    const l = label('MINI-PUTT →', '#2e7d32', '#ffffff', 2.4, 0.6);
    l.position.set(-7.6, 2.2, -39.6);
    l.rotation.y = PI / 2;
    const p1 = box(0.1, 2, 0.1, 0x5d4037, -7.6, 0, -38.6);
    const p2 = box(0.1, 2, 0.1, 0x5d4037, -7.6, 0, -40.6);
    propSign([l, p1, p2], [p1, p2]);
  }
  buildPoliceInterior(IP);
  /* intérieur caserne */
  {
    const S = shell(IC, 20, 16, 0xf5f5f5, checker('#c62828', '#b71c1c'), 4);
    const { f, spot, seat, npc, anim } = S,
      ox = S.ox,
      oz = S.oz;
    const tr = makeCar(0xc62828, 'pompier');
    tr.position.set(ox - 4, 0, oz - 1);
    tr.rotation.y = 0;
    colliders.push({ x0: ox - 5.3, x1: ox - 2.7, z0: oz - 4.6, z1: oz + 2.6 });
    /* le camion du garage sort par la grande porte : on prend le volant du camion stationné devant la caserne */
    spot(-2, -1, 'Conduire le camion de pompiers', () => exitTo(IC, driveFireTruck), 1.5);
    for (let k = 0; k < 5; k++) {
      f(0.9, 2, 0.5, 0x9e9e9e, 4 + k * 1, -7.5);
      const coat = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.9, 0.15), M(0xd4a017, 0.8));
      coat.position.set(ox + 4 + k, 1.3, oz - 7.2);
      scene.add(coat);
      const hm = new THREE.Mesh(new THREE.SphereGeometry(0.18, 12, 8, 0, PI * 2, 0, PI / 2), M(0xc62828, 0.4));
      hm.position.set(ox + 4 + k, 2.05, oz - 7.2);
      scene.add(hm);
    }
    spot(
      6,
      -6.2,
      "Enfiler l'habit de pompier",
      () => {
        Object.assign(plook, {
          uniform: null,
          top: 'jacket',
          shirt: 0xd4a017,
          pants: 0x263238,
          hat: 'cap',
          hatC: 0xc62828,
          skirt: false,
          shoe: 0x1b1b1b,
        });
        rebuildPlayer(true);
        kaching();
        toast("Pompier prêt à l'action!");
      },
      1.3,
    );
    {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 4, 10), chrome);
      pole.position.set(ox + 7, 2, oz + 2);
      scene.add(pole);
      f(1.6, 0.05, 1.6, 0x424242, 7, 2, 3.95, false);
    }
    spot(
      7,
      3.2,
      'Glisser sur le poteau',
      () => {
        fade(() => {
          PV.player.position.set(ox + 7.4, 3.2, oz + 2);
          PV.face = PI;
          PV.polSlide = PV.t;
        });
      },
      1.1,
    );
    f(3, 0.8, 1.4, 0x8d6e63, 4, 3.5);
    for (const [x, z, r] of [
      [2.7, 3.5, PI / 2],
      [5.3, 3.5, -PI / 2],
    ])
      seat(x, z, r, 0.48, [x + Math.sin(r) * -1, z]);
    for (const [x, z, r] of [
      [2.7, 2.4, PI / 2],
      [5.3, 2.4, -PI / 2],
    ]) {
      const ff = person(0xd4a017, 0x263238, SKINS[x > 4 ? 1 : 3], 0x3b2a1a, x > 4, {
        top: 't',
        plain: true,
        hat: 'cap',
        hatC: 0xc62828,
      });
      ff.position.set(ox + x, 0.48 - 0.8 * ff.userData.hs, oz + z + 1.1);
      ff.rotation.y = r;
      ff.userData.legs.forEach(l => (l.rotation.x = -PI / 2));
      const ph = x;
      anim(() => {
        ff.userData.arms[1].rotation.x = -0.6 - Math.max(0, Math.sin(PV.t * 1.4 + ph)) * 1;
      });
    }
    {
      const al = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.25, 0.1, 16).rotateX(PI / 2), M(0xc62828, 0.3));
      al.position.set(ox + 8, 2, oz - 7.85);
      scene.add(al);
    }
    spot(
      8,
      -6.6,
      "Sonner l'alarme",
      () => {
        for (let k = 0; k < 6; k++) tone(k % 2 ? 700 : 950, 0.28, k * 0.3, 'square', 0.06);
        toast('ALERTE! Tout le monde au camion!');
      },
      1.2,
    );
    {
      const cp = npc(-1, 4, PI * 0.8, { top: 't', hat: 'cap', hatC: 0xc62828 }, false, 0xd4a017, 0x263238);
      anim(() => {
        cp.userData.arms[0].rotation.x = -0.4 + Math.sin(PV.t * 1.5) * 0.3;
      });
    }
  }
  PV.curWhere = cw;
}

/* ramène le camion de pompiers devant la caserne (s'il a été laissé ailleurs) et y fait monter le joueur */
function driveFireTruck() {
  const k = cars.find(c => c.userData.type === 'pompier' && c.userData.spawn);
  if (!k || PV.driving) return;
  const [x, z, h] = k.userData.spawn,
    u = k.userData;
  if (Math.hypot(k.position.x - x, k.position.z - z) > 8) {
    k.position.set(x, 0, z);
    k.rotation.set(0, h, 0);
    u.h = h;
    u.vx = u.vz = u.w = u.vf = 0;
  }
  PV.player.position.set(k.position.x, 0, k.position.z);
  toggleCar();
}
