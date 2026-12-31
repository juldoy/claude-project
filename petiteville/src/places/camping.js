import * as THREE from 'three';
import { PV } from '../core/state.js';
import { noise, tone } from '../audio.js';
import { SKINS, gc, person } from '../characters.js';
import { PI, scene } from '../core/engine.js';
import { M, T, TM, blob, box, colliders, label, merged, once, rnd, tex } from '../core/textures.js';
import { cars, npcs, spots } from './city.js';
import { mapLabels } from './zoo.js';
import { makeCar } from '../vehicles/car.js';
import { setPose, standUp } from '../player/player.js';
import { hold } from '../player/eat.js';
import { toast } from '../ui/hud.js';
import { propSign } from '../world/props.js';
import {
  bbq,
  cabinTent,
  campChair,
  clothesline,
  cooler,
  domeTent,
  firePit,
  flamingo,
  grp,
  pc,
  picnicTable,
  powerPost,
  rug,
  sitePost,
  tentTrailer,
  trailer,
} from './campUnits.js';
import { buildCampBuildings } from './campBuildings.js';
import { buildPetanque, updatePetanque } from './campPetanque.js';
import { buildCampInteriors, updateCampInteriors } from './campInteriors.js';

/* ---------- Camping du Lac-Vert (à l'ouest du parc aquatique, x -492..-362, z -158..-8) ----------
   Entrée sur la route de campagne (x -400), allée principale nord-sud, 3 allées est-ouest (z -50, -95, -140).
   Terrains de 14 × 12 m de chaque côté des allées : roulottes, fifth wheels, motorisés et VR classe C conduisibles,
   tentes, tente-roulotte ; foyer, table à pique-nique, chaises (toutes assoyables), borne électrique, numéro.
   Bandes entre les rangées : bloc sanitaire, feu communautaire, jeu de poches. Accueil/dépanneur près de l'entrée. */
export const CAMP = {
  X0: -492,
  X1: -362,
  Z0: -158,
  Z1: -8,
  cx: -427,
  cz: -83,
  fires: [],
  my: null /* foyer de Ta roulotte (s'allume avec le bois acheté à l'accueil) */,
  wood: false,
  roast: null,
  poch: null,
  visits: [] /* unités visitables (campInteriors.js) */,
  gate: null,
  perfect: 0,
  v: null /* vecteurs/couleurs réutilisés (créés au build) */,
};
const LANE_X = -400,
  LANES = [-50, -95, -140],
  CSLOTS = [-476, -461, -446, -431, -416, -386, -371];
/* rangées : [z de l'allée, côté (+1 = au sud de l'allée), nombre de cases utilisées depuis l'ouest] */
const ROWS = [
  [-50, 1, 7],
  [-50, -1, 7],
  [-95, 1, 7],
  [-95, -1, 7],
  [-140, 1, 5],
];
/* unité par terrain (dans l'ordre des rangées puis des cases) ; '' = terrain libre */
const UNITS = [
  ['roul', 'dome', 'fifth', 'A', 'ta', 'tt', 'C'],
  ['fifth', '', 'roul', 'cabin', 'van', 'roul', ''],
  ['C', 'roul', 'dome', 'fifth', '', 'roul', 'tt'],
  ['roul', 'A', '', 'roul', 'fifth', 'dome', 'cabin'],
  ['fifth', 'roul', 'dome', '', 'roul'],
];
const ACC = [0x8d6e63, 0x1565c0, 0x2e7d32, 0xc62828, 0x6a1b9a, 0x00838f, 0xef6c00, 0x455a64];
const CHAIR_C = [0x1565c0, 0xc62828, 0x2e7d32, 0x6a1b9a, 0xf9a825, 0x00838f];

/* gravier (texture partagée) */
function gravel() {
  return TM(
    once('gravelT', () =>
      tex((c, S) => {
        c.fillStyle = '#a3978a';
        c.fillRect(0, 0, S, S);
        for (let k = 0; k < 2600; k++) {
          const v = 120 + Math.floor(Math.random() * 90);
          c.fillStyle = `rgb(${v},${v - 6},${v - 14})`;
          c.fillRect(Math.random() * S, Math.random() * S, 2 + Math.random() * 3, 2 + Math.random() * 3);
        }
      }),
    ),
    'campgravel',
    { roughness: 1 },
  );
}
/* s'asseoir sur la place libre la plus proche du joueur */
function sitNearest(seats, fire) {
  const p = PV.player.position;
  let best = null,
    bd = 1e9;
  for (const s of seats) {
    if (s.busy) continue;
    const d = Math.hypot(p.x - s.x, p.z - s.z);
    if (d < bd) {
      bd = d;
      best = s;
    }
  }
  if (!best) return toast('Toutes les places sont prises.');
  setPose('sit', best.x, best.z, best.a, best.extra, best.back, best.h);
  /* près d'un feu allumé : on peut griller une guimauve */
  if (fire) PV.pose.btn = () => roastBtn(fire);
}
function roastBtn(fire) {
  if (CAMP.roast) return { label: 'Retirer la guimauve', act: roastPull };
  if (!fire.lit) return { label: 'Se lever', act: standUp };
  return { label: 'Griller une guimauve', act: () => roastStart(fire) };
}
/* ---------- guimauve sur un bâton : blanche → dorée → brune → en feu ---------- */
function roastStart(fire) {
  const fo = PV.player.userData.arms[1].userData.fore;
  if (!fo) return;
  const g = new THREE.Group();
  g.userData.roast = 1;
  const st = new THREE.Mesh(
    gc('roaststick', () => new THREE.CylinderGeometry(0.012, 0.015, 1.1, 5)),
    M(0x8d6e63, 0.9),
  );
  st.position.y = -0.85;
  g.add(st);
  const mm = new THREE.MeshStandardMaterial({ color: 0xfafafa, roughness: 0.7 });
  const ms = new THREE.Mesh(
    gc('marsh', () => new THREE.CylinderGeometry(0.045, 0.045, 0.08, 8)),
    mm,
  );
  ms.position.y = -1.36;
  g.add(ms);
  const fl = new THREE.Mesh(
    gc('marshfl', () => new THREE.ConeGeometry(0.05, 0.16, 5).translate(0, 0.08, 0)),
    once('flameM16739840', () => new THREE.MeshBasicMaterial({ color: 0xff6d00 })),
  );
  fl.position.y = -1.32;
  fl.visible = false;
  g.add(fl);
  /* bâton tenu vers l'avant (vers le feu), un peu plongeant */
  g.position.set(0, -0.3, 0.05);
  g.rotation.x = -1.45;
  fo.add(g);
  CAMP.roast = { g, mm, fl, t0: PV.t, fire };
  noise(0.3, 900, 0.06);
}
const ROAST_C = [0xfafafa, 0xf3dfa8, 0xd9a35a, 0x8d5a2b, 0x2b1d12];
function roastDone() {
  const R = CAMP.roast;
  return R ? (PV.t - R.t0) / 9 : 0;
}
function roastEnd() {
  const R = CAMP.roast;
  if (!R) return;
  if (R.g.parent) R.g.parent.remove(R.g);
  R.mm.dispose();
  CAMP.roast = null;
}
function roastPull() {
  const d = roastDone();
  roastEnd();
  if (d < 0.35) toast('Encore toute blanche… recommence!');
  else if (d < 0.62) {
    CAMP.perfect++;
    toast(CAMP.perfect > 1 ? `Dorée parfaite! (${CAMP.perfect} de suite)` : 'Dorée parfaite!');
    hold('guimauve');
  } else if (d < 0.8) {
    CAMP.perfect = 0;
    toast('Bien grillée, un peu croquante.');
    hold('guimauve');
  } else {
    CAMP.perfect = 0;
    noise(0.4, 300, 0.12);
    toast('Carbonisée! Souffle dessus la prochaine fois.');
  }
}
function updateRoast() {
  const R = CAMP.roast;
  if (!R) return;
  if (!PV.pose || PV.pose.extra !== 'chair' || PV.inside >= 0) return roastEnd();
  const d = roastDone(),
    k = Math.min(ROAST_C.length - 1.001, Math.max(0, d * 4.2));
  CAMP.v.c1.setHex(ROAST_C[Math.floor(k)]).lerp(CAMP.v.c2.setHex(ROAST_C[Math.floor(k) + 1]), k % 1);
  R.mm.color.copy(CAMP.v.c1);
  R.fl.visible = d > 0.85;
  if (R.fl.visible) R.fl.scale.y = 0.8 + 0.4 * Math.sin(PV.t * 23);
  if (d > 1.25) {
    roastEnd();
    CAMP.perfect = 0;
    toast('Ta guimauve est tombée dans le feu!');
  }
}

/* ---------- terrains ---------- */
function buildSite(n, cx, laneZ, s, unit) {
  /* (u, v) → monde : u vers l'est, v = distance depuis le bord de l'allée vers le fond du terrain */
  const W = (u, v) => [cx + u, laneZ + s * (2.5 + v)];
  const rotU = s > 0 ? PI : 0; /* porte (local +z) tournée vers l'allée */
  const acc = ACC[n % ACC.length];
  {
    const [x, z] = W(0, 6);
    box(13.4, 0.02, 11.6, 0, x, 0.02, z, { mat: gravel(), ts: 4, shadow: false });
  }
  const fireUV = [2.8, 3.6],
    [fx, fz] = W(...fireUV),
    lit = unit !== '' && (n % 3 === 0 || unit === 'A' || unit === 'fifth');
  const fire = firePit(fx, fz, lit && unit !== 'ta');
  CAMP.fires.push(fire);
  if (unit === 'ta') {
    CAMP.my = fire;
    fire.lit = false;
    /* bûches cordées à côté du foyer : on allume ici quand on a acheté du bois */
    const [wx, wz] = W(5.4, 3.6);
    const wp = grp(wx, wz, 0);
    for (let k = 0; k < 6; k++) {
      const l = new THREE.Mesh(
        gc('woodlog', () => new THREE.CylinderGeometry(0.09, 0.09, 0.6, 6).rotateX(PI / 2)),
        M(0x6d4c41, 0.95),
      );
      l.position.set((k % 3) * 0.19 - 0.19, 0.09 + Math.floor(k / 3) * 0.17, 0);
      wp.add(l);
    }
    colliders.push({ x0: wx - 0.35, x1: wx + 0.35, z0: wz - 0.4, z1: wz + 0.4, h: 0.4 });
    spots.push({
      x: wx,
      z: wz - s * 0.9,
      r: 1.1,
      where: -1,
      label: () => (CAMP.wood ? 'Allumer le feu' : 'Allumer le feu (bois à l’accueil)'),
      cond: () => !fire.lit,
      act: () => {
        if (!CAMP.wood) return toast('Achète du bois de chauffage à l’accueil.');
        fire.lit = true;
        fire.fl.visible = true;
        noise(0.8, 500, 0.15);
        toast('Le feu crépite! Assieds-toi pour griller des guimauves.');
      },
    });
  }
  /* chaises autour du feu */
  const nCh = unit === '' ? 0 : 2 + (n % 3),
    fireSeats = [];
  for (let k = 0; k < nCh; k++) {
    const ang = (s > 0 ? PI : 0) + (k - (nCh - 1) / 2) * 0.9 + PI * 0.35;
    const x = fx + Math.sin(ang) * 1.65,
      z = fz + Math.cos(ang) * 1.65,
      a = Math.atan2(fx - x, fz - z);
    fireSeats.push(campChair(x, z, a, (n + k) % 3 === 0 ? 1 : 0, (n + k) % 3 === 0 ? 0x8d6e4a : CHAIR_C[(n + k) % 6]));
  }
  /* table à pique-nique */
  const [tx, tz] = W(-1.8, 4.6);
  const tableSeats = picnicTable(tx, tz, 0, n % 2 ? 0x8d6e4a : 0x6d8a4a);
  spots.push({
    x: tx,
    z: tz,
    r: 1.9,
    where: -1,
    label: "S'asseoir à la table",
    act: () => sitNearest(tableSeats, null),
  });
  if (fireSeats.length)
    spots.push({
      x: fx,
      z: fz,
      r: 2.4,
      where: -1,
      label: "S'asseoir près du feu",
      act: () => sitNearest(fireSeats, fire),
    });
  {
    const [x, z] = W(6.3, 8.5);
    powerPost(x, z, rotU);
    const [px, pz] = W(-6.4, 0.5);
    sitePost(px, pz, n, rotU);
  }
  const info = { n, W, s, rotU, fireSeats, tableSeats, fire, unit, acc };
  if (unit) buildUnit(info);
  return info;
}
/* stationne un véhicule conduisible */
function campCar(type, color, x, z, h) {
  const k = makeCar(color, type);
  k.position.set(x, 0, z);
  k.rotation.y = k.userData.h = h;
  k.userData.spawn = [x, z, h];
  cars.push(k);
  if (type === 'motorise' || type === 'vrc') k.userData.act = () => rvAct(k);
  return k;
}
/* station de vidange : un VR arrêté dessus peut vider ses réservoirs */
function rvAct(k) {
  const u = k.userData;
  if (Math.hypot(k.position.x - CAMP.dump.x, k.position.z - CAMP.dump.z) > 5 || Math.hypot(u.vx, u.vz) > 1.2)
    return null;
  return {
    label: 'Vider les réservoirs',
    act: () => {
      noise(1.6, 180, 0.2);
      tone(220, 0.15, 0.2, 'sine', 0.06);
      toast('Glouglou… réservoirs vidés! Bonne route.');
    },
  };
}
function buildUnit(I) {
  const { W, s, rotU, unit, acc, n } = I;
  const carH = s > 0 ? PI : 0; /* auto du terrain : nez vers l'allée */
  const [ux, uz] = W(0, 9.4);
  let awnFront = null;
  if (unit === 'roul' || unit === 'fifth') {
    const T = trailer(ux, uz, rotU, { kind: unit, acc, L: unit === 'fifth' ? 11 : 7.6 + (n % 3) * 0.6 });
    awnFront = T;
    CAMP.visits.push({ kind: unit, g: T.g, doorX: T.doorX, W: T.W });
    const [cx, cz] = W(-5.2, 3.3);
    campCar(
      unit === 'fifth' ? 'pickup' : n % 2 ? 'jeep' : 'pickup',
      [0x37474f, 0xb0bec5, 0x1a237e, 0x6d4c41][n % 4],
      cx,
      cz,
      carH,
    );
  } else if (unit === 'ta') {
    /* Ta roulotte : fifth wheel visitable (campBuildings.js) + ton pick-up */
    const [cx, cz] = W(-5.2, 3.3);
    campCar('pickup', 0x8e1b1b, cx, cz, carH);
  } else if (unit === 'A' || unit === 'C') {
    const car = campCar(
      unit === 'A' ? 'motorise' : 'vrc',
      unit === 'A' ? 0xf2efe6 : 0xf5f5f5,
      ux,
      uz,
      s > 0 ? -PI / 2 : PI / 2,
    );
    CAMP.visits.push({ kind: unit, car });
  } else if (unit === 'van') {
    campCar('fourgonnette', 0x2e7d32, ux, uz, s > 0 ? -PI / 2 : PI / 2);
  } else if (unit === 'tt') {
    tentTrailer(ux, uz, rotU, acc);
    const [cx, cz] = W(-5.2, 3.3);
    campCar('berline', 0x9e9e9e, cx, cz, carH);
  } else if (unit === 'dome' || unit === 'cabin') {
    const [tx, tz] = W(unit === 'dome' ? -1.2 : 0, 9.2);
    if (unit === 'dome') {
      domeTent(tx, tz, rotU, [0x1e88e5, 0xef6c00, 0x43a047][n % 3], 0x90a4ae);
      const [t2x, t2z] = W(2.6, 9.6);
      domeTent(t2x, t2z, rotU, 0xfdd835, 0x546e7a, 0.75);
    } else cabinTent(tx, tz, rotU, 0x558b2f);
    /* faire une sieste dans la tente */
    const [dx, dz] = W(unit === 'dome' ? -1.2 : 0.6, 7.3);
    const [lx, lz] = W(unit === 'dome' ? -1.2 : 0.6, 9.2);
    spots.push({
      x: dx,
      z: dz,
      r: 1.1,
      where: -1,
      label: 'Faire une sieste dans la tente',
      act: () => setPose('lie', lx, lz, rotU, 'tent', [dx, dz], 0.18),
    });
    const [cx, cz] = W(-5.2, 3.3);
    if (n % 2) campCar('berline', [0xc62828, 0x1565c0][n % 2], cx, cz, carH);
  }
  /* décor du terrain selon le numéro */
  if (awnFront) {
    const [xa, xb] = awnFront.awn,
      uc = (xa + xb) / 2;
    const [rx, rz] = W(s > 0 ? -uc : uc, 7.0);
    rug(rx, rz, Math.min(4.4, xb - xa), 2.2, [0x2e7d32, 0x5d4037, 0x1565c0, 0x6a1b9a][n % 4]);
  }
  if (n % 4 === 1) {
    const [x, z] = W(-6, 7);
    flamingo(x, z, 0.4);
    flamingo(x + 0.5, z + 0.3, -0.3);
  }
  if (n % 3 === 1) {
    const [x, z] = W(5.2, 5.8);
    bbq(x, z, rotU);
  }
  if (n % 3 === 2) {
    const [x, z] = W(1, 2.2);
    cooler(x, z, 0.2, [0xc62828, 0x1565c0][n % 2]);
  }
  if (n % 6 === 4) {
    const [x, z] = W(4.2, 11.4);
    clothesline(x, z, 0);
  }
}
/* campeurs assis autour des feux allumés et quelques-uns debout près du BBQ */
function buildCampers(sites) {
  let k = 0;
  for (const I of sites) {
    if (!I.fire.lit || !I.fireSeats.length || I.unit === 'ta') continue;
    const nb = 1 + (k % 2);
    for (let j = 0; j < nb && j < I.fireSeats.length; j++) {
      const S = I.fireSeats[j],
        fem = (k + j) % 2 === 1,
        g = person(
          [0xe53935, 0x43a047, 0x1e88e5, 0x8e24aa, 0xff7043, 0x546e7a][(k + j) % 6],
          [0x2c3e50, 0x5b7fa6, 0x5d4037, 0x1b1b1b][(k + j) % 4],
          SKINS[(k * 2 + j) % 5],
          [0x3b2a1a, 0x8a5a2b, 0x111111, 0xc9a55a][(k + j) % 4],
          fem,
          { top: ['long', 't', 'hoodie', 't'][(k + j) % 4], hat: (k + j) % 3 === 0 ? 'cap' : false },
        );
      const y = S.h - 0.8 * g.userData.hs;
      g.position.set(S.x, y, S.z);
      g.rotation.y = S.a;
      npcs.push({ g, mode: 'sit', home: [S.x, S.z, S.a, y], ph: k + j });
      S.busy = true;
    }
    k++;
  }
}
/* ---------- feu communautaire (bancs en rondins, guitariste) ---------- */
function buildCommunityFire(x, z) {
  const f = firePit(x, z, true);
  CAMP.fires.push(f);
  /* grand cercle de pierres plates autour */
  const pad = new THREE.Mesh(
    gc('campfirepad', () => new THREE.CircleGeometry(6, 18).rotateX(-PI / 2)),
    M(0x9e8f7c, 1),
  );
  pad.position.set(x, 0.03, z);
  pad.receiveShadow = true;
  scene.add(pad);
  const seats = [];
  for (let k = 0; k < 5; k++) {
    const a = (k / 5) * PI * 2 + 0.3,
      bx = x + Math.sin(a) * 2.4,
      bz = z + Math.cos(a) * 2.4;
    const g = grp(bx, bz, a);
    const lg = new THREE.Mesh(
      gc('benchlog', () => new THREE.CylinderGeometry(0.22, 0.24, 2, 8).rotateZ(PI / 2)),
      M(0x6d4c41, 0.95),
    );
    lg.position.y = 0.24;
    lg.castShadow = true;
    g.add(lg);
    pc(g, 2, 0.04, 0.3, 0x8d6e63, 0, 0.42, 0, false);
    /* bûche solide (on l'enjambe en sautant) */
    const c = Math.abs(Math.cos(a)),
      sn = Math.abs(Math.sin(a)),
      hx = c * 1 + sn * 0.25,
      hz = sn * 1 + c * 0.25;
    colliders.push({ x0: bx - hx, x1: bx + hx, z0: bz - hz, z1: bz + hz, h: 0.46 });
    const face = Math.atan2(x - bx, z - bz);
    for (const o of [-0.55, 0.55]) {
      const sx = bx + Math.cos(a) * o,
        sz = bz - Math.sin(a) * o;
      seats.push({
        x: sx,
        z: sz,
        a: face,
        h: 0.46,
        back: [sx - Math.sin(face) * 0.9, sz - Math.cos(face) * 0.9],
        extra: 'chair',
      });
    }
  }
  spots.push({
    x,
    z,
    r: 3.4,
    where: -1,
    label: "S'asseoir au feu de camp",
    act: () => sitNearest(seats, f),
  });
  /* guitariste et campeurs */
  const guit = [];
  [0, 3, 6, 8].forEach((si, k) => {
    const S = seats[si],
      g = person(
        [0x6d4c41, 0xc62828, 0x1e88e5, 0x2e7d32][k],
        [0x2c3e50, 0x1b1b1b, 0x5b7fa6, 0x5d4037][k],
        SKINS[(k * 3 + 1) % 5],
        [0x111111, 0x8a5a2b, 0x3b2a1a, 0xc9a55a][k],
        k % 2 === 1,
        { top: k === 0 ? 'jacket' : 'hoodie', beard: k === 0 ? 'full' : undefined },
      );
    const y = S.h - 0.8 * g.userData.hs;
    g.position.set(S.x, y, S.z);
    g.rotation.y = S.a;
    npcs.push({ g, mode: 'sit', home: [S.x, S.z, S.a, y], ph: k });
    S.busy = true;
    if (k === 0) guit.push(g);
  });
  /* guitare acoustique sur les genoux du guitariste */
  const G = guit[0],
    gt = new THREE.Group();
  gt.userData.guitar = 1;
  const bd = new THREE.Mesh(
    gc('guitbody', () => new THREE.CylinderGeometry(0.2, 0.2, 0.1, 10).rotateX(PI / 2)),
    M(0xb5651d, 0.5),
  );
  bd.scale.set(1, 1.25, 1);
  gt.add(bd);
  const nk = new THREE.Mesh(
    gc('guitneck', () => new THREE.BoxGeometry(0.06, 0.55, 0.03)),
    M(0x3e2723, 0.6),
  );
  nk.position.set(0, 0.45, 0);
  gt.add(nk);
  gt.position.set(0.05, 0.95, 0.28);
  gt.rotation.set(0, 0, 1.2);
  G.add(gt);
  CAMP.guitarist = G;
}
/* ---------- jeu de poches (planche inclinée à 1 trou) ---------- */
const POCH = { bx: -372, bz: -72.5, tx: -380.6 };
function buildPoches() {
  const { bx, bz, tx } = POCH;
  const g = grp(bx, bz, 0);
  const pl = pc(g, 1.22, 0.04, 0.62, M(0xd7b98a, 0.7), 0, 0.27, 0);
  pl.rotation.z = 0.25;
  /* trou (disque noir) posé sur la planche inclinée */
  const hole = new THREE.Mesh(
    gc('pochhole', () => new THREE.CircleGeometry(0.08, 12)),
    M(0x111111, 1),
  );
  hole.position.set(0.37, 0.021, 0);
  hole.rotation.x = -PI / 2;
  pl.add(hole);
  for (const s of [-1, 1]) {
    const e = pc(g, 1.22, 0.1, 0.04, M(0x1565c0, 0.6), 0, 0.22, s * 0.32);
    e.rotation.z = 0.25;
  }
  pc(g, 0.04, 0.42, 0.62, M(0x1565c0, 0.6), 0.6, 0, 0);
  g.updateMatrixWorld(true);
  colliders.push({ x0: bx - 0.62, x1: bx + 0.62, z0: bz - 0.34, z1: bz + 0.34, h: 0.42 });
  /* ligne de lancer + bac de poches */
  box(0.06, 0.01, 1.4, 0xffffff, tx, 0.04, bz, { shadow: false });
  box(bx - tx + 1.6, 0.02, 1.8, 0, (tx + bx) / 2, 0.025, bz, { mat: gravel(), ts: 3, shadow: false });
  const bags = [];
  for (let k = 0; k < 4; k++) {
    const m = new THREE.Mesh(
      gc('pochbag', () => new THREE.BoxGeometry(0.15, 0.05, 0.15)),
      M(k % 2 ? 0xc62828 : 0xfdd835, 0.9),
    );
    m.userData.bag = 1;
    m.position.set(tx - 0.6, 0.05, bz + 0.9 + k * 0.17);
    m.castShadow = true;
    scene.add(m);
    bags.push(m);
  }
  {
    const l = label('JEU DE POCHES', '#1565c0', '#ffffff', 2.2, 0.45);
    l.position.set(bx + 1.3, 1.8, bz - 1.4);
    l.rotation.y = -PI / 2;
    const p = box(0.1, 1.6, 0.1, 0x6d4c41, bx + 1.32, 0, bz - 1.4);
    propSign([l, p], [p]);
  }
  /* aperçu de la trajectoire (points) et cible au sol, affichés pendant qu'on vise */
  const prev = new THREE.Group();
  prev.userData.poch = 1;
  prev.position.set(0, 0, 0);
  const dots = [];
  for (let k = 0; k < 14; k++) {
    const d = new THREE.Mesh(
      gc('pochdot', () => new THREE.SphereGeometry(0.06, 6, 4)),
      once('pochdotM', () => new THREE.MeshBasicMaterial({ color: 0xffffff })),
    );
    d.position.set(bx, 0.5, bz);
    prev.add(d);
    dots.push(d);
  }
  const ring = new THREE.Mesh(
    gc('pochring', () => new THREE.RingGeometry(0.14, 0.24, 16).rotateX(-PI / 2)),
    once('pochringM', () => new THREE.MeshBasicMaterial({ color: 0xffeb3b })),
  );
  ring.position.set(bx, 0.06, bz);
  prev.add(ring);
  prev.visible = false;
  scene.add(prev);
  CAMP.poch = { bags, k: 0, score: 0, fly: null, prev, dots, ring, aim: null, pad: null, hint: null };
  spots.push({
    x: tx - 0.4,
    z: bz,
    r: 1.3,
    where: -1,
    label: 'Jouer au jeu de poches',
    act: pochStart,
  });
}
/* trajectoire d'une poche : départ à la main, arrivée (x1, y1, z1), t de 0 à 1 */
function pochAt(F, t, out) {
  return out.set(F.x0 + (F.x1 - F.x0) * t, 1.3 + (F.y1 - 1.3) * t + 2.2 * t * (1 - t), F.z0 + (F.z1 - F.z0) * t);
}
/* point d'arrivée selon la visée (f = force 0..1, a = côté -1..1) */
function pochLand(f, a) {
  const x1 = POCH.tx + 5.2 + f * 6.4,
    z1 = POCH.bz + a * 1.4,
    lat = z1 - POCH.bz,
    hx = POCH.bx + 0.37,
    onBoard = Math.abs(x1 - POCH.bx) < 0.62 && Math.abs(lat) < 0.31,
    inHole = Math.hypot(x1 - hx, lat) < 0.16;
  const y1 = inHole ? 0.2 : onBoard ? 0.31 + (x1 - POCH.bx) * Math.tan(0.25) : 0.03;
  return { x0: POCH.tx, z0: POCH.bz - 0.3, x1, z1, y1, inHole, onBoard };
}
function pochHint() {
  const P = CAMP.poch;
  /* en portrait, sous les boutons du haut ; en paysage, entre eux */
  if (P.hint) P.hint.style.top = innerHeight > innerWidth ? '104px' : '12px';
  if (P.hint)
    P.hint.innerHTML =
      `<b>Poche ${Math.min(4, P.k + 1)}/4 · ${P.score} pt${P.score > 1 ? 's' : ''}</b><br>` +
      'Glisse vers le bas pour viser, relâche pour lancer';
}
/* zone tactile plein écran (sous les boutons) : tirer vers l'arrière comme une fronde */
function pochPad() {
  const P = CAMP.poch;
  if (P.pad) return P.pad;
  const pad = document.createElement('div');
  pad.id = 'pochPad';
  pad.style.cssText = 'position:fixed;inset:0;z-index:3;touch-action:none;display:none';
  const h = document.createElement('div');
  h.style.cssText =
    'position:absolute;left:50%;top:104px;transform:translateX(-50%);background:rgba(20,40,60,.75);color:#fff;' +
    'padding:6px 12px;border-radius:12px;font:14px system-ui,sans-serif;text-align:center;pointer-events:none';
  pad.appendChild(h);
  document.body.appendChild(pad);
  const move = e => {
    const A = P.aim;
    if (!A || e.pointerId !== A.id) return;
    A.f = Math.max(0, Math.min(1, (e.clientY - A.y0) / (innerHeight * 0.45)));
    A.a = Math.max(-1, Math.min(1, -(e.clientX - A.x0) / (innerWidth * 0.3)));
  };
  pad.addEventListener('pointerdown', e => {
    if (P.fly || P.k >= 4 || P.aim) return;
    P.aim = { id: e.pointerId, x0: e.clientX, y0: e.clientY, f: 0, a: 0 };
    try {
      pad.setPointerCapture(e.pointerId);
    } catch (_) {}
  });
  pad.addEventListener('pointermove', move);
  const up = e => {
    const A = P.aim;
    if (!A || e.pointerId !== A.id) return;
    move(e);
    P.aim = null;
    P.prev.visible = false;
    if (A.f > 0.06) pochThrow(A.f, A.a);
  };
  pad.addEventListener('pointerup', up);
  pad.addEventListener('pointercancel', () => {
    P.aim = null;
    P.prev.visible = false;
  });
  P.pad = pad;
  P.hint = h;
  return pad;
}
/* joystick caché pendant le jeu : on lance avec toute la surface de l'écran */
function pochJoy(on) {
  const j = document.getElementById('joy');
  if (j) j.style.visibility = on ? '' : 'hidden';
}
function pochReset() {
  const P = CAMP.poch;
  P.k = 0;
  P.score = 0;
  P.fly = null;
  P.bags.forEach((m, k) => m.position.set(POCH.tx - 0.6, 0.05, POCH.bz + 0.9 + k * 0.17));
  pochHint();
}
function pochStart() {
  const P = CAMP.poch;
  pochPad().style.display = 'block';
  pochJoy(false);
  pochReset();
  setPose('stand', POCH.tx - 0.35, POCH.bz - 0.6, PI / 2, 'poches', [POCH.tx - 1.2, POCH.bz], 0);
  PV.pose.cam = true;
  PV.pose.joy = true; /* le joystick est sous la zone tactile : on quitte avec le bouton */
  PV.pose.btn = () => ({ label: 'Quitter le jeu', act: pochEnd });
  /* caméra derrière le joueur, dans l'axe de la planche (le joueur se tient un peu à gauche pour ne pas la cacher) */
  PV.CAMFN = () => ({ p: CAMP.v.w.set(POCH.tx - 2.2, 2.7, POCH.bz), l: CAMP.v.l.set(POCH.bx - 2, 0, POCH.bz) });
  PV.snap = true;
  void P;
}
function pochEnd() {
  const P = CAMP.poch;
  if (P.pad) P.pad.style.display = 'none';
  pochJoy(true);
  P.aim = null;
  P.prev.visible = false;
  if (PV.pose && PV.pose.extra === 'poches') standUp();
}
function pochThrow(f, a) {
  const P = CAMP.poch;
  if (P.fly || P.k >= 4) return;
  /* petit écart naturel du lancer */
  const F = pochLand(Math.max(0, Math.min(1, f + (Math.random() - 0.5) * 0.02)), a + (Math.random() - 0.5) * 0.04);
  F.m = P.bags[P.k];
  F.t = 0;
  P.fly = F;
  noise(0.12, 700, 0.1);
  PV.player.userData.arms[1].rotation.x = -2.4;
}
function updatePoch(dt) {
  const P = CAMP.poch;
  if (!P) return;
  const on = PV.pose && PV.pose.extra === 'poches';
  if (!on && P.pad && P.pad.style.display !== 'none') pochEnd();
  if (!on) return;
  /* aperçu pendant qu'on tire vers l'arrière */
  const A = P.aim;
  if (A && A.f > 0.06) {
    const L = pochLand(A.f, A.a);
    P.dots.forEach((d, k) => pochAt(L, (k + 1) / (P.dots.length + 1), d.position));
    P.ring.position.set(L.x1, L.onBoard ? L.y1 + 0.02 : 0.06, L.z1);
    P.ring.material.color.setHex(L.inHole ? 0x76ff03 : L.onBoard ? 0xffeb3b : 0xff5252);
    P.prev.visible = true;
    PV.player.userData.arms[1].rotation.x = 0.4 + A.f * 0.6;
  } else P.prev.visible = false;
  const F = P.fly;
  if (!F) return;
  F.t += dt / 0.9;
  const t = Math.min(1, F.t);
  pochAt(F, t, F.m.position);
  F.m.rotation.y += dt * 6;
  if (t < 1) return;
  P.fly = null;
  P.k++;
  PV.player.userData.arms[1].rotation.x = 0;
  if (F.inHole) {
    P.score += 3;
    F.m.position.y = -1;
    tone(880, 0.12, 0, 'triangle', 0.1);
    tone(1320, 0.18, 0.12, 'triangle', 0.1);
    toast('Dans le trou! +3');
  } else if (F.onBoard) {
    P.score += 1;
    noise(0.1, 400, 0.15);
    toast('Sur la planche +1');
  } else {
    noise(0.1, 250, 0.1);
    toast(F.x1 < POCH.bx ? 'Trop court!' : Math.abs(F.z1 - POCH.bz) > 0.31 ? 'À côté!' : 'Trop loin!');
  }
  pochHint();
  if (P.k >= 4)
    setTimeout(() => {
      toast(`Pointage : ${P.score} / 12` + (P.score >= 7 ? ' — champion du camping!' : ''));
      if (PV.pose && PV.pose.extra === 'poches') pochReset();
    }, 1400);
}
/* ---------- barrière d'entrée qui se lève à l'approche ---------- */
function buildGate() {
  const x = LANE_X + 3.6,
    z = -12;
  const booth = grp(x + 1.6, z, 0);
  pc(booth, 2, 2.4, 2, M(0xf3e5c8, 0.8), 0, 0, 0);
  pc(booth, 2.3, 0.15, 2.3, M(0x5d4037, 0.8), 0, 2.4, 0);
  pc(booth, 0.02, 0.9, 1.4, M(0x1d262e, 0.25, 0.3), -1.01, 1.1, 0, false);
  colliders.push({ x0: x + 0.6, x1: x + 2.6, z0: z - 1, z1: z + 1 });
  /* gardien dans la guérite */
  const gd = person(0x2e7d32, 0x5d4037, SKINS[2], 0x3b2a1a, false, { hat: 'cap', hatC: 0x2e7d32 });
  gd.position.set(x + 1.7, 0, z);
  gd.rotation.y = -PI / 2;
  npcs.push({ g: gd, mode: 'idle', home: [x + 1.7, z, -PI / 2, 0], ph: 1 });
  pc(grp(x, z, 0), 0.4, 1.0, 0.4, M(0xfdd835, 0.6), 0, 0, 0);
  colliders.push({ x0: x - 0.2, x1: x + 0.2, z0: z - 0.2, z1: z + 0.2 });
  const arm = new THREE.Group();
  arm.userData.gate = 1;
  arm.position.set(x, 0.95, z);
  for (let k = 0; k < 7; k++) {
    const seg = new THREE.Mesh(
      gc('gateseg', () => new THREE.BoxGeometry(1, 0.1, 0.08)),
      M(k % 2 ? 0xc62828 : 0xfafafa, 0.5),
    );
    seg.position.set(-0.5 - k, 0, 0);
    arm.add(seg);
  }
  scene.add(arm);
  CAMP.gate = { arm, x: LANE_X, z, a: 0 };
}
function updateGate(dt) {
  const G = CAMP.gate,
    p = PV.driving ? PV.car.position : PV.player.position,
    near = Math.abs(p.x - G.x) < 6 && Math.abs(p.z - G.z) < 11;
  const want = near ? 1.45 : 0;
  if (Math.abs(G.a - want) < 0.01) return;
  G.a += Math.sign(want - G.a) * Math.min(Math.abs(want - G.a), dt * 1.6);
  G.arm.rotation.z = -G.a;
}
/* ---------- arbres (épinettes, sapins, érables) fusionnés en un seul objet ---------- */
function buildTrees(blockers) {
  const list = [],
    m4 = new THREE.Matrix4(),
    q = new THREE.Quaternion(),
    sc = new THREE.Vector3(),
    v = new THREE.Vector3();
  const cone = gc('campcone', () => new THREE.ConeGeometry(1, 1, 7)),
    trunk = gc('camptrunk', () => new THREE.CylinderGeometry(0.16, 0.24, 1, 6)),
    leaf = gc('campleaf', () => blob(1, 1));
  const free = (x, z) => !blockers.some(b => x > b[0] - 1.2 && x < b[1] + 1.2 && z > b[2] - 1.2 && z < b[3] + 1.2);
  let n = 0;
  for (let x = CAMP.X0 + 2; x < CAMP.X1 - 1; x += 5.5)
    for (let z = CAMP.Z0 + 2; z < CAMP.Z1 - 3; z += 5.5) {
      const X = x + (rnd() - 0.5) * 3.2,
        Z = z + (rnd() - 0.5) * 3.2;
      if (!free(X, Z) || rnd() < 0.3) continue;
      const maple = rnd() < 0.22,
        h = maple ? 3 + rnd() * 2 : 5 + rnd() * 5,
        r = maple ? 1.8 + rnd() : 1.3 + rnd() * 0.9;
      list.push({
        g: trunk,
        m: m4.clone().compose(v.set(X, maple ? 1.4 : 1, Z), q.identity(), sc.set(1, maple ? 2.8 : 2, 1)),
        c: new THREE.Color(0x5a3e2b),
      });
      if (maple) {
        list.push({
          g: leaf,
          m: m4.clone().compose(v.set(X, h, Z), q.identity(), sc.set(r, r, r)),
          c: new THREE.Color([0x4f8a3a, 0x3f7a33, 0x5c9440][n % 3]),
        });
      } else {
        const gC = new THREE.Color([0x2f5d34, 0x24502b, 0x355f2e][n % 3]);
        for (let k = 0; k < 3; k++)
          list.push({
            g: cone,
            m: m4
              .clone()
              .compose(
                v.set(X, 1.6 + k * (h - 1.6) * 0.3 + (h * 0.42) / 2, Z),
                q.identity(),
                sc.set(r * (1 - k * 0.27), h * 0.42, r * (1 - k * 0.27)),
              ),
            c: gC,
          });
      }
      colliders.push({ x0: X - 0.3, x1: X + 0.3, z0: Z - 0.3, z1: Z + 0.3 });
      n++;
    }
  if (list.length) merged(list);
}
export function buildCamping() {
  CAMP.v = { w: new THREE.Vector3(), l: new THREE.Vector3(), c1: new THREE.Color(), c2: new THREE.Color() };
  const cw = PV.curWhere;
  PV.curWhere = -1;
  const gm = gravel();
  /* allée principale (de la route au fond) et allées est-ouest */
  box(6, 0.02, CAMP.Z1 - CAMP.Z0 + 4.2, 0, LANE_X, 0.012, (CAMP.Z0 + CAMP.Z1) / 2 + 2.1 - 0.3, {
    mat: gm,
    ts: 4,
    shadow: false,
  });
  for (const z of LANES) {
    const x0 = -484,
      x1 = z === -140 ? -403 : -364;
    box(x1 - x0, 0.02, 5, 0, (x0 + x1) / 2, 0.002, z, { mat: gm, ts: 4, shadow: false });
  }
  /* terrains */
  const sites = [],
    blockers = [[LANE_X - 3.5, LANE_X + 3.5, CAMP.Z0, CAMP.Z1 + 4], ...LANES.map(z => [-486, -362, z - 3, z + 3])];
  let n = 1;
  ROWS.forEach(([lz, s, cnt], r) => {
    for (let k = 0; k < cnt; k++) {
      const cx = CSLOTS[k],
        z0 = lz + s * 2.5,
        z1 = lz + s * 14.5;
      blockers.push([cx - 7, cx + 7, Math.min(z0, z1), Math.max(z0, z1)]);
      const I = buildSite(n, cx, lz, s, UNITS[r][k]);
      if (UNITS[r][k] === 'ta') CAMP.taSite = I;
      sites.push(I);
      n++;
    }
  });
  buildCampers(sites);
  buildCampInteriors(CAMP.visits);
  /* bande centrale (entre les rangées z -50 et -95) : bloc sanitaire, feu communautaire, jeu de poches */
  buildCommunityFire(-450, -72.5);
  buildPoches();
  blockers.push(buildPetanque());
  blockers.push([-457, -443, -79.5, -65.5], [-384, -368, -76, -69]);
  /* station de vidange */
  {
    const x = -407.5,
      z = -27;
    CAMP.dump = { x: LANE_X, z };
    box(4, 0.03, 6, 0, x + 1.5, 0.02, z, { mat: TM(T.concrete(), 'cc'), ts: 3, shadow: false });
    const p = new THREE.Mesh(
      gc('dumppipe', () => new THREE.CylinderGeometry(0.12, 0.12, 0.5, 8)),
      M(0x37474f, 0.5),
    );
    p.position.set(x + 0.4, 0.25, z);
    scene.add(p);
    colliders.push({ x0: x + 0.2, x1: x + 0.6, z0: z - 0.2, z1: z + 0.2, h: 0.5 });
    const l = label('STATION DE VIDANGE', '#37474f', '#ffffff', 2.6, 0.5);
    l.position.set(x - 0.8, 2.1, z - 2.4);
    l.rotation.y = PI / 2;
    const pp = box(0.1, 2.3, 0.1, 0x9e9e9e, x - 0.8, 0, z - 2.4);
    propSign([l, pp], [pp]);
    blockers.push([x - 1, x + 4, z - 3.5, z + 3.5]);
  }
  /* bâtiments : accueil/dépanneur, bloc sanitaire, Ta roulotte (intérieurs dans campBuildings.js) */
  const bl = buildCampBuildings(CAMP.taSite);
  blockers.push(...bl);
  buildGate();
  /* arche d'entrée en rondins sur la route */
  {
    const l = label('CAMPING DU LAC-VERT', '#2e5d34', '#f4ecd0', 7, 1.1);
    l.position.set(LANE_X, 5.4, -5.95);
    const lb = new THREE.Mesh(
      gc('archbeam', () => new THREE.CylinderGeometry(0.22, 0.22, 9.4, 8).rotateZ(PI / 2)),
      M(0x6d4c41, 0.9),
    );
    lb.position.set(LANE_X, 6.15, -6.2);
    scene.add(lb);
    const p1 = box(0.45, 6.3, 0.45, 0x6d4c41, LANE_X - 4.5, 0, -6.2),
      p2 = box(0.45, 6.3, 0.45, 0x6d4c41, LANE_X + 4.5, 0, -6.2);
    /* un collider par poteau : un seul collider pour les deux couvrait toute la largeur de l'entrée (on ne passait plus) */
    propSign([l, lb, p1], [p1], 0.5);
    propSign([p2], [p2], 0.5);
    blockers.push([LANE_X - 12, LANE_X + 22, -18, -4]);
  }
  /* golfettes au stationnement de l'accueil */
  campCar('golfette', 0xf5f5f5, -389.5, -31, 0);
  campCar('golfette', 0x2e7d32, -392, -31, 0);
  /* parking devant l'accueil */
  box(10, 0.02, 9, 0, -390.5, 0.022, -30, { mat: gm, ts: 4, shadow: false });
  blockers.push([-396, -385, -35, -25]);
  buildTrees(blockers);
  mapLabels.push({ n: 'Camping du Lac-Vert', door: { x: LANE_X, z: -6 }, box: [CAMP.X0, CAMP.X1, CAMP.Z0, CAMP.Z1] });
  PV.curWhere = cw;
}
export function updateCamping(dt) {
  const p = PV.player.position;
  updateRoast();
  updateCampInteriors();
  if (PV.inside >= 0) return;
  if (Math.abs(p.x - CAMP.cx) > 140 || Math.abs(p.z - CAMP.cz) > 140) return;
  updateGate(dt);
  updatePoch(dt);
  updatePetanque(dt);
  /* flammes qui dansent (seulement les foyers proches) */
  for (const f of CAMP.fires) {
    if (!f.lit || Math.abs(p.x - f.x) > 45 || Math.abs(p.z - f.z) > 45) continue;
    const ch = f.fl.children;
    for (let k = 0; k < ch.length; k++) {
      const s = 0.85 + 0.25 * Math.sin(PV.t * (9 + k * 3.1) + f.x) + 0.1 * Math.sin(PV.t * 23 + k);
      ch[k].scale.set(1, s, 1);
      ch[k].rotation.y = PV.t * (1 + k);
    }
  }
  /* guitariste : main qui gratte, petites notes douces quand on est tout près */
  const G = CAMP.guitarist;
  if (G && Math.abs(p.x - G.position.x) < 30 && Math.abs(p.z - G.position.z) < 30) {
    const A = G.userData.arms;
    A[1].rotation.x = -0.9 + Math.sin(PV.t * 9) * 0.25;
    A[0].rotation.x = -1.1;
    if (Math.hypot(p.x - G.position.x, p.z - G.position.z) < 8 && PV.t - (CAMP.gT || 0) > 0.42) {
      CAMP.gT = PV.t;
      const ch = [
        [196, 247, 294],
        [220, 262, 330],
        [175, 220, 262],
        [196, 247, 294],
      ][Math.floor(PV.t / 1.7) % 4];
      ch.forEach((f, k) => tone(f, 0.5, k * 0.02, 'triangle', 0.018));
    }
  }
}
