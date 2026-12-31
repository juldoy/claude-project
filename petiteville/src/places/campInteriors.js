import { PV } from '../core/state.js';
import { T, TM } from '../core/textures.js';
import { shell } from './buildings.js';
import { B, spots } from './city.js';
import { enter } from './doors.js';
import { hold } from '../player/eat.js';
import { setPose } from '../player/player.js';
import { toast } from '../ui/hud.js';
import { PI } from '../core/engine.js';

/* ---------- Intérieurs des roulottes, fifth wheels et VR du camping ----------
   Un intérieur partagé par genre (roulotte, fifth wheel, VR classe C, motorisé) : la porte de chaque unité y mène,
   et on ressort devant la porte par laquelle on est entré (`B[i].exit` et `B[i].door` fixés à l'entrée).
   Repère de la coque : x le long de l'unité, z -D/2 = mur du fond, +D/2 = mur de la porte. */
export const CINT = { b: {}, cars: [] };
const CI_NAMES = { roul: 'Roulotte', fifth: 'Fifth wheel', C: 'VR classe C', A: 'Motorisé' };

export function buildCampInteriors(visits) {
  for (const k of ['roul', 'fifth', 'C', 'A']) {
    const i = B.length;
    B.push({ n: CI_NAMES[k] + ' (camping)', k: 'campint', noMap: true });
    CINT.b[k] = i;
    ciFurnish(i, k);
  }
  for (const v of visits) {
    const s = {
      x: 0,
      z: 0,
      r: 1.1,
      where: -1,
      label: {
        A: 'Entrer dans le motorisé',
        C: 'Entrer dans le VR',
        fifth: 'Entrer dans le fifth wheel',
        roul: 'Entrer dans la roulotte',
      }[v.kind],
      act: () => ciEnter(v),
    };
    if (v.car) {
      /* VR : la porte suit le véhicule ; cachée quand quelqu'un le conduit */
      s.cond = () => !(PV.driving && PV.car === v.car);
      v.spot = s;
      CINT.cars.push(v);
      ciCarDoor(v);
    } else {
      const g = v.g,
        c = Math.cos(g.rotation.y),
        sn = Math.sin(g.rotation.y),
        lz = v.W / 2 + 0.75;
      v.nx = sn;
      v.nz = c;
      s.x = g.position.x + v.doorX * c + lz * sn;
      s.z = g.position.z - v.doorX * sn + lz * c;
    }
    spots.push(s);
  }
}
/* porte d'un VR (côté droit, repère de makeCar : x latéral, z vers l'avant) */
function ciCarDoor(v) {
  const k = v.car,
    h = k.rotation.y,
    lat = -(k.userData.W || 2.5) / 2 - 0.75,
    fw = v.kind === 'A' ? 2.9 : -0.4,
    c = Math.cos(h),
    s = Math.sin(h);
  v.spot.x = k.position.x + lat * c + fw * s;
  v.spot.z = k.position.z - lat * s + fw * c;
  v.nx = -c;
  v.nz = s;
}
function ciEnter(v) {
  const i = CINT.b[v.kind],
    b = B[i];
  if (v.car) ciCarDoor(v);
  const [x, z] = ciDoorXZ(v);
  b.door = { x: x - v.nx * 0.75, z: z - v.nz * 0.75, nx: v.nx, nz: v.nz };
  b.exit = [x + v.nx * 0.5, z + v.nz * 0.5, Math.atan2(v.nx, v.nz), Math.atan2(-v.nx, -v.nz)];
  enter(i);
}
function ciDoorXZ(v) {
  if (v.car) return [v.spot.x, v.spot.z];
  const g = v.g,
    c = Math.cos(g.rotation.y),
    sn = Math.sin(g.rotation.y),
    lz = v.W / 2 + 0.75;
  return [g.position.x + v.doorX * c + lz * sn, g.position.z - v.doorX * sn + lz * c];
}
/* la porte « active » n'existe que pendant la visite (sinon on rentrerait en marchant là où un VR était garé) */
export function updateCampInteriors() {
  for (const k in CINT.b) {
    const b = B[CINT.b[k]];
    if (b.door && PV.inside !== CINT.b[k]) b.door = null;
  }
  if (PV.inside >= 0) return;
  const p = PV.player.position;
  for (const v of CINT.cars)
    if (Math.abs(p.x - v.car.position.x) < 30 && Math.abs(p.z - v.car.position.z) < 30) ciCarDoor(v);
}

/* ---------- aménagements ---------- */
function ciFurnish(i, k) {
  const L = { roul: [8, 3.8], fifth: [11, 4.4], C: [7.4, 3.6], A: [11, 4.4] }[k],
    W = L[0],
    D = L[1],
    wall = { roul: 0xf1e7d6, fifth: 0xe8e2d8, C: 0xeef0ee, A: 0xf0e9dc }[k],
    floor = TM(T.wood({ roul: 0xa07a55, fifth: 0x8d6e63, C: 0xb39b7d, A: 0x7b5e45 }[k]), 'cifloor' + k),
    S = shell(i, W, D, wall, floor, 2.5),
    { f, spot, seat, ox, oz } = S,
    acc = { roul: 0x1565c0, fifth: 0x2e7d32, C: 0x00838f, A: 0x6d4c41 }[k],
    bz = -D / 2; /* mur du fond */
  /* fenêtres (cadre + vitre sombre) sur le mur du fond */
  for (const x of k === 'C' || k === 'roul' ? [-W / 4, W / 4] : [-W / 3, 0, W / 3]) {
    f(1.1, 0.7, 0.04, 0x1d262e, x, bz + 0.02, 1.25, false);
    f(1.2, 0.05, 0.06, 0xfafafa, x, bz + 0.03, 1.6, false);
  }
  /* lit (tête au mur du fond) : le corps couché s'étend vers -z depuis les pieds */
  const bed = (x, w, label = 'Faire une sieste', y = 0, len = 1.9) => {
    const z = bz + len / 2 + 0.05;
    if (y === 0) f(w, 0.5, len, 0xf5f5f5, x, z);
    else f(w, 0.22, len, 0xf5f5f5, x, z, y, false);
    f(w - 0.1, 0.08, len - 0.5, acc, x, z + 0.25, y + (y ? 0.22 : 0.5), false);
    f(w, y ? 0.35 : 1.0, 0.1, 0x6d4c41, x, bz + 0.06, y, false);
    for (const px of w > 1.2 ? [x - w / 4, x + w / 4] : [x])
      f(Math.min(0.55, w - 0.2), 0.11, 0.35, 0xffffff, px, bz + 0.35, y + (y ? 0.22 : 0.5), false);
    const top = (y ? y + 0.22 : 0.5) + 0.13;
    spot(x, bz + len + 0.55, label, () =>
      setPose('lie', ox + x, oz + bz + len - 0.05, PI, 'bed', [ox + x, oz + bz + len + 0.7], top),
    );
  };
  /* cuisine le long du mur du fond, frigo au bout */
  const kitchen = (x0, x1, fridgeRight = true) => {
    const cx = (x0 + x1) / 2,
      w = x1 - x0,
      z = bz + 0.32;
    f(w, 0.9, 0.6, 0x8d6e63, cx, z);
    f(w + 0.05, 0.05, 0.65, 0xd7ccc8, cx, z, 0.9, false);
    f(w, 0.5, 0.35, 0x8d6e63, cx, bz + 0.2, 1.65, false);
    f(0.45, 0.04, 0.4, 0x212121, cx + w / 4, z, 0.95, false);
    f(0.42, 0.06, 0.32, 0x9e9e9e, cx - w / 4, z, 0.92, false);
    const fx = fridgeRight ? x1 + 0.32 : x0 - 0.32;
    f(0.6, 1.85, 0.62, 0xeceff1, fx, bz + 0.33);
    spot(cx, z + 0.85, 'Faire du café', () => {
      hold('cafe');
      toast('Un bon café de camping.');
    });
    spot(fx, bz + 1.15, 'Prendre une boisson', () => hold('soda'), 0.9);
  };
  /* dînette : table entre 2 banquettes, contre le mur du fond */
  const dinette = x => {
    f(0.7, 0.06, 0.85, 0xd7ccc8, x, bz + 0.5, 0.72, true);
    for (const [bx, a] of [
      [x - 0.75, PI / 2],
      [x + 0.75, -PI / 2],
    ]) {
      f(0.45, 0.45, 0.9, acc, bx, bz + 0.5);
      f(0.1, 0.55, 0.9, acc, bx + (a > 0 ? -0.22 : 0.22), bz + 0.5, 0.45, false);
      seat(bx, bz + 0.5, a, 0.47, [bx, bz + 1.4], "S'asseoir à la dînette");
    }
  };
  /* sofa contre le mur de la porte, tourné vers le fond */
  const sofa = (x, w = 1.7) => {
    const z = D / 2 - 0.45;
    f(w, 0.45, 0.65, 0x795548, x, z);
    f(w, 0.5, 0.15, 0x795548, x, z + 0.25, 0.45, false);
    for (const sx of w > 1.2 ? [x - w / 4, x + w / 4] : [x])
      seat(sx, z - 0.05, PI, 0.47, [sx, z - 0.95], "S'asseoir sur le sofa");
  };
  /* cabine de conduite (VR) : tableau de bord, pare-brise, 2 sièges tournés vers l'avant (-x) */
  const cab = () => {
    const x = -W / 2;
    f(0.5, 0.95, D - 0.4, 0x37474f, x + 0.25, 0);
    f(0.05, 0.85, D - 0.6, 0x1d262e, x + 0.03, 0, 1.15, false);
    for (const z of [-0.85, 0.85]) {
      f(0.55, 0.45, 0.55, 0x455a64, x + 1.25, z);
      f(0.12, 0.7, 0.55, 0x455a64, x + 1.55, z, 0.45, false);
      seat(x + 1.25, z, -PI / 2, 0.47, [x + 1.25 + 0.95, z], z < 0 ? "S'asseoir au volant" : "S'asseoir côté passager");
    }
    f(0.06, 0.4, 0.4, 0x212121, x + 0.62, -0.85, 1.0, false);
  };
  if (k === 'roul') {
    bed(-3.1, 1.5);
    kitchen(-1.4, 0.6);
    dinette(2.9);
    sofa(2.4, 1.6);
  } else if (k === 'fifth') {
    /* chambre à l'avant (+x), cloison avec grand passage côté porte */
    f(0.1, 2.3, 2.2, 0xd7ccc8, 2.9, bz + 1.1);
    bed(4.2, 1.6);
    kitchen(-0.6, 1.6);
    dinette(-3.9);
    /* 2 fauteuils inclinables face au fond, télé murale */
    for (const x of [-2.6, -1.8]) {
      f(0.7, 0.45, 0.7, 0x5d4037, x, D / 2 - 0.5);
      f(0.7, 0.6, 0.15, 0x5d4037, x, D / 2 - 0.2, 0.45, false);
      seat(x, D / 2 - 0.55, PI, 0.47, [x, D / 2 - 1.4], "S'asseoir dans le fauteuil");
    }
    f(1.1, 0.62, 0.05, 0x111111, -2.2, bz + 0.03, 1.2, false);
  } else if (k === 'C') {
    cab();
    /* lit au-dessus de la cabine */
    bed(-2.9, 1.3, 'Monter dans le lit de la cabine', 1.55, 1.7);
    dinette(-0.9);
    kitchen(0.4, 1.5);
    bed(2.95, 1.3);
  } else {
    cab();
    sofa(-2.4, 1.8);
    dinette(-2.2);
    kitchen(0.1, 2.1);
    /* chambre à l'arrière (+x) */
    f(0.1, 2.3, 2.4, 0xd7ccc8, 3.1, bz + 1.2);
    bed(4.3, 1.7);
  }
  /* tapis devant la porte */
  f(1.6, 0.02, 1.0, acc, 0, D / 2 - 1.3, 0.01, false, { shadow: false });
}
