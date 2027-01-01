import * as THREE from 'three';
import { gc } from '../characters.js';
import { PI, scene } from '../core/engine.js';
import { M, blob, chrome, emit, glassMat, label } from '../core/textures.js';
import { makeBike } from './bikes.js';
import { addRvTypes } from './rv.js';
import { addF1Type } from './f1car.js';

/* ---------- autos (carrosserie extrudée et arrondie) ---------- */
export const CARS = {
  berline: {
    n: 'Berline',
    max: 22,
    acc: 11,
    L: 4.4,
    W: 1.9,
    wr: 0.37,
    wz: 1.4,
    top: [
      [2.2, 0.5],
      [2.27, 0.78],
      [2.05, 0.98],
      [0.95, 1.06],
      [-1.7, 1.08],
      [-2.17, 1.0],
      [-2.27, 0.75],
      [-2.2, 0.5],
    ],
    cab: [
      [0.98, 1.02],
      [0.2, 1.56],
      [-1.2, 1.59],
      [-1.78, 1.04],
    ],
  },
  sport: {
    n: 'Sport',
    max: 34,
    acc: 17,
    L: 4.5,
    W: 1.98,
    wr: 0.36,
    wz: 1.45,
    top: [
      [2.25, 0.42],
      [2.32, 0.62],
      [1.05, 0.84],
      [-1.6, 0.9],
      [-2.22, 0.96],
      [-2.32, 0.7],
      [-2.25, 0.42],
    ],
    cab: [
      [0.7, 0.84],
      [-0.25, 1.24],
      [-1.05, 1.24],
      [-1.75, 0.9],
    ],
  },
  pickup: {
    n: 'Pick-up',
    max: 18,
    acc: 9,
    L: 5.3,
    W: 2.06,
    wr: 0.47,
    wz: 1.78,
    top: [
      [2.65, 0.6],
      [2.7, 1.0],
      [2.45, 1.3],
      [-2.65, 1.32],
      [-2.68, 0.6],
    ],
    cab: [
      [1.25, 1.28],
      [0.7, 2.02],
      [-0.7, 2.04],
      [-0.75, 1.28],
    ],
    bed: true,
  },
  jeep: {
    n: 'Jeep',
    max: 22,
    acc: 12,
    L: 4.0,
    W: 1.96,
    wr: 0.46,
    wz: 1.3,
    top: [
      [2.0, 0.62],
      [2.06, 1.15],
      [1.0, 1.25],
      [-2.0, 1.26],
      [-2.03, 0.62],
    ],
    cab: [
      [0.95, 1.22],
      [0.62, 1.98],
      [-1.9, 1.98],
      [-1.96, 1.22],
    ],
    spare: true,
  },
  police: { n: 'Police', max: 28, acc: 14, L: 4.4, W: 1.9, wr: 0.37, wz: 1.4 },
};
export function profile(pts, spec, arches) {
  const s = new THREE.Shape(),
    y0 = spec.wr * 0.98,
    ar = spec.wr * 1.2 + 0.14,
    last = pts[pts.length - 1];
  s.moveTo(last[0], y0);
  if (arches) {
    s.lineTo(-spec.wz - ar, y0);
    s.absarc(-spec.wz, y0, ar, PI, 0, true);
    s.lineTo(spec.wz - ar, y0);
    s.absarc(spec.wz, y0, ar, PI, 0, true);
  }
  s.lineTo(pts[0][0], y0);
  for (const p of pts) s.lineTo(p[0], p[1]);
  s.closePath();
  return s;
}
export function extrude(shape, W, bev) {
  const g = new THREE.ExtrudeGeometry(shape, {
    depth: W - 2 * bev,
    bevelEnabled: true,
    bevelThickness: bev,
    bevelSize: bev,
    bevelSegments: 3,
    curveSegments: 12,
  });
  g.translate(0, 0, -(W - 2 * bev) / 2);
  g.rotateY(-PI / 2);
  return g;
}
export function makeCar(color, type = 'berline') {
  if (CARS[type].bike) return makeBike(color, type);
  if (CARS[type].make) return CARS[type].make(color, type, CARS[type]);
  const S = CARS[type],
    g = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({ color, roughness: 0.28, metalness: 0.55, envMapIntensity: 1.2 });
  const add = (geo, m, x = 0, y = 0, z = 0, cast = true) => {
    const o = new THREE.Mesh(geo, m);
    o.position.set(x, y, z);
    o.castShadow = cast;
    o.receiveShadow = true;
    g.add(o);
    return o;
  };
  const bx = (w, h, d, m, x, y, z) => add(new THREE.BoxGeometry(w, h, d), m, x, y, z);
  add(
    gc('car_b_' + type, () => extrude(profile(S.top, S, true), S.W, 0.12)),
    bodyMat,
  );
  const cabTop = Math.max(...S.cab.map(p => p[1]));
  add(
    gc('car_c_' + type, () =>
      extrude(
        profile(
          S.cab.map(p => [p[0], p[1]]),
          { wr: S.cab[0][1] / 0.98 },
          false,
        ),
        S.W - 0.28,
        0.06,
      ),
    ),
    glassMat,
  );
  const cx = S.cab.filter(p => p[1] === cabTop || p[1] > cabTop - 0.05).map(p => p[0]);
  bx(
    Math.max(...cx) - Math.min(...cx) + 0.16,
    0.07,
    S.W - 0.3,
    bodyMat,
    0,
    cabTop + 0.07,
    (Math.max(...cx) + Math.min(...cx)) / 2,
  ).rotation.y = PI / 2;
  const fz = Math.max(...S.top.map(p => p[0])) + 0.1,
    rz = Math.min(...S.top.map(p => p[0])) - 0.1,
    ly = S.top[1][1] - 0.06;
  for (const sx of [-1, 1]) {
    bx(0.42, 0.14, 0.06, emit(0xfff6d5), sx * 0.6, ly, fz);
    bx(0.42, 0.14, 0.06, emit(0xd8121a), sx * 0.64, ly, rz);
  }
  bx(0.8, 0.16, 0.05, M(0x111111, 0.5), 0, ly - 0.12, fz);
  for (const sx of [-1, 1]) bx(0.08, 0.12, 0.18, bodyMat, sx * (S.W / 2 + 0.06), S.cab[0][1] + 0.05, S.cab[0][0] - 0.2);
  if (S.bed) bx(S.W - 0.3, 0.04, 2.6, M(0x1c1c1c, 0.9), 0, 1.455, -1.3);
  if (S.spare) {
    const st = new THREE.Mesh(
      gc('spare', () => new THREE.TorusGeometry(0.34, 0.14, 8, 18)),
      M(0x161616, 0.9),
    );
    st.position.set(0, 1.05, -S.L / 2 - 0.32);
    g.add(st);
  }
  if (type === 'pompier') {
    g.userData.flash = [];
    for (let k = 0; k < 2; k++) {
      g.userData.flash.push(bx(0.5, 0.16, 0.3, emit(k ? 0xff2030 : 0xffffff), k ? -0.4 : 0.4, 2.68, 2.4));
    }
    for (const s2 of [-0.7, 0.7]) bx(0.08, 0.08, 5, chrome, s2, 2.85, -0.6);
    for (let k = 0; k < 10; k++) bx(1.4, 0.05, 0.06, chrome, 0, 2.85, -3 + k * 0.5);
    bx(2.3, 0.08, 0.1, M(0xffffff, 0.5), 0, 1.25, 0);
    for (let k = 0; k < 3; k++) bx(0.04, 0.6, 0.5, M(0xbdbdbd, 0.4, 0.7), 1.17, 1, -2.2 + k * 1.3);
  }
  if (type === 'police') {
    for (const sx of [-1, 1]) bx(0.02, 0.42, 1.9, M(0xf4f4f4, 0.35), sx * (S.W / 2 + 0.03), 0.72, -0.05);
    g.userData.flash = [
      bx(0.5, 0.16, 0.3, emit(0xff2030), -0.28, cabTop + 0.15, -0.5),
      bx(0.5, 0.16, 0.3, emit(0x2050ff), 0.28, cabTop + 0.15, -0.5),
    ];
  }
  if (type === 'sport') {
    bx(1.9, 0.06, 0.42, bodyMat, 0, 1.12, -2.05);
    for (const sx of [-0.7, 0.7]) bx(0.06, 0.22, 0.12, M(0x111111), sx, 0.98, -2.05);
  }
  if (S.deco) S.deco(g, S, bodyMat, bx);
  const tg = gc('tire' + S.wr, () => {
    const q = new THREE.CylinderGeometry(S.wr, S.wr, 0.3, 22);
    q.rotateZ(PI / 2);
    return q;
  });
  const rg = gc('rim' + S.wr, () => {
    const q = new THREE.CylinderGeometry(S.wr * 0.6, S.wr * 0.6, 0.32, 12);
    q.rotateZ(PI / 2);
    return q;
  });
  const wheels = [];
  for (const [x, z] of [
    [-1, 1],
    [1, 1],
    [-1, -1],
    [1, -1],
  ]) {
    const w = new THREE.Group();
    w.rotation.order = 'YXZ';
    w.position.set(x * (S.W / 2 - 0.12), S.wr, z * S.wz);
    const t = new THREE.Mesh(tg, M(0x141414, 0.95));
    t.castShadow = true;
    w.add(t);
    const r = new THREE.Mesh(rg, chrome);
    w.add(r);
    const sp = new THREE.Mesh(
      gc('spoke', () => new THREE.BoxGeometry(0.33, 0.06, 0.5)),
      M(0x9aa0a6, 0.4, 0.8),
    );
    w.add(sp);
    g.add(w);
    wheels.push(w);
  }
  const flash0 = g.userData.flash;
  g.userData = Object.assign(
    {
      bodyMat,
      wheels,
      type,
      h: 0,
      vx: 0,
      vz: 0,
      w: 0,
      vf: 0,
      len: S.L,
      rad: type === 'pompier' || type === 'camion' ? 1.2 : type === 'pickup' ? 1.12 : 1.02,
      mass: type === 'pickup' ? 1.5 : type === 'sport' ? 0.9 : 1,
    },
    S,
  );
  if (flash0) g.userData.flash = flash0;
  g.rotation.order = 'YXZ';
  scene.add(g);
  return g;
}

export function init() {
  CARS.moto = { n: 'Moto', max: 32, acc: 18, L: 2.1, W: 0.6, wr: 0.33, wz: 0.72, tw: 0.08, bike: true };
  CARS.velo = { n: 'Vélo', max: 10, acc: 6, L: 1.8, W: 0.5, wr: 0.34, wz: 0.55, tw: 0.025, bike: true };
  /* ferme : cheval sellé (monté comme une moto : pas de moteur, sabots, galop) */
  CARS.cheval = {
    n: 'Cheval',
    out: 'Descendre du cheval',
    max: 11,
    acc: 6,
    L: 2.2,
    W: 0.7,
    wr: 0.34,
    wz: 0.6,
    tw: 0.05,
    bike: true,
  };
  CARS.scooter = { n: 'Scooter', max: 16, acc: 9, L: 1.8, W: 0.6, wr: 0.2, wz: 0.62, tw: 0.07, bike: true };
  CARS.camion = {
    n: 'Camion',
    max: 17,
    acc: 7,
    L: 6.2,
    W: 2.2,
    wr: 0.5,
    wz: 2.1,
    top: [
      [3.1, 0.62],
      [3.15, 1.5],
      [2.85, 1.75],
      [2.3, 1.8],
      [2.25, 3.0],
      [-3.1, 3.05],
      [-3.12, 0.62],
    ],
    cab: [
      [2.85, 1.7],
      [2.55, 2.45],
      [1.7, 2.5],
      [1.65, 1.7],
    ],
  };
  CARS.tracteur = {
    n: 'Tracteur',
    max: 9,
    acc: 5,
    L: 3.6,
    W: 2,
    wr: 0.6,
    wz: 1.15,
    top: [
      [1.8, 0.62],
      [1.85, 1.25],
      [0.4, 1.35],
      [-1.6, 1.4],
      [-1.75, 0.62],
    ],
    cab: [
      [0.25, 1.32],
      [0.15, 2.45],
      [-1.35, 2.45],
      [-1.45, 1.32],
    ],
  };
  CARS.pompier = {
    n: 'Camion de pompiers',
    max: 20,
    acc: 8,
    L: 7,
    W: 2.3,
    wr: 0.55,
    wz: 2.4,
    top: [
      [3.5, 0.62],
      [3.55, 1.6],
      [3.2, 1.9],
      [2.2, 1.95],
      [2.15, 2.6],
      [-3.5, 2.6],
      [-3.52, 0.62],
    ],
    cab: [
      [3.2, 1.85],
      [2.9, 2.55],
      [2.25, 2.55],
      [2.2, 1.85],
    ],
  };
  /* aéroport : camion-citerne (cabine de camion + réservoir) et tracteur à bagages */
  CARS.citerne = {
    n: 'Camion-citerne',
    max: 16,
    acc: 6,
    L: 6.2,
    W: 2.2,
    wr: 0.5,
    wz: 2.1,
    top: [
      [3.1, 0.62],
      [3.15, 1.5],
      [2.85, 1.75],
      [2.3, 1.8],
      [2.25, 1.15],
      [-3.1, 1.15],
      [-3.12, 0.62],
    ],
    cab: CARS.camion.cab,
    deco: decoCiterne,
  };
  CARS.bagages = {
    n: 'Tracteur à bagages',
    max: 8,
    acc: 5,
    L: 2.6,
    W: 1.5,
    wr: 0.3,
    wz: 0.85,
    top: [
      [1.3, 0.45],
      [1.32, 0.9],
      [0.25, 0.95],
      [-1.25, 0.95],
      [-1.3, 0.45],
    ],
    cab: [
      [0.15, 0.93],
      [0.05, 1.75],
      [-1.0, 1.75],
      [-1.1, 0.93],
    ],
  };
  CARS.police.top = CARS.berline.top;
  CARS.police.cab = CARS.berline.cab;
  /* nouveaux styles : taxi, fourgonnette, camion de crème glacée, autobus */
  CARS.taxi = Object.assign({}, CARS.berline, { n: 'Taxi', max: 24, deco: decoTaxi });
  const van = {
    max: 19,
    acc: 9,
    L: 5.1,
    W: 2.0,
    wr: 0.4,
    wz: 1.7,
    rad: 1.06,
    mass: 1.3,
    top: [
      [2.5, 0.55],
      [2.55, 1.0],
      [2.3, 1.2],
      [1.75, 1.25],
      [1.7, 2.2],
      [-2.48, 2.25],
      [-2.55, 0.55],
    ],
    cab: [
      [2.3, 1.18],
      [1.86, 2.1],
      [1.62, 2.14],
      [1.62, 1.18],
    ],
  };
  CARS.fourgonnette = Object.assign({ n: 'Fourgonnette', deco: decoVan }, van);
  CARS.creme = Object.assign({}, van, { n: 'Camion de crème glacée', max: 15, deco: decoCreme });
  CARS.autobus = {
    n: 'Autobus',
    max: 16,
    acc: 6,
    L: 10,
    W: 2.5,
    wr: 0.5,
    wz: 3.4,
    rad: 1.3,
    mass: 3,
    top: [
      [5.0, 0.62],
      [5.05, 1.3],
      [-5.0, 1.32],
      [-5.05, 0.62],
    ],
    cab: [
      [5.02, 1.28],
      [4.98, 2.85],
      [-4.98, 2.85],
      [-5.02, 1.28],
    ],
    deco: decoBus,
  };
  /* carrière : chargeuse sur roues (godet à l'avant) et camion bétonnière (tambour qui tourne) */
  CARS.chargeuse = {
    n: 'Chargeuse',
    out: 'Descendre de la chargeuse',
    cam: { d: 10, h: 6.8, a: 5, ly: 1 },
    max: 8,
    acc: 4,
    L: 7,
    W: 2.4,
    wr: 0.75,
    wz: 1.4,
    rad: 1.3,
    mass: 2.5,
    top: [
      [2.05, 0.75],
      [2.1, 1.95],
      [0.5, 2.0],
      [-1.0, 2.1],
      [-2.55, 2.1],
      [-2.65, 0.75],
    ],
    cab: [
      [0.5, 2.0],
      [0.4, 3.4],
      [-0.9, 3.4],
      [-1.0, 2.0],
    ],
    deco: decoLoader,
  };
  CARS.betonniere = {
    n: 'Bétonnière',
    out: 'Sortir de la bétonnière',
    cam: { d: 12.5, h: 8.5, a: 6, ly: 1 },
    max: 15,
    acc: 5,
    L: 6.4,
    W: 2.3,
    wr: 0.5,
    wz: 2.1,
    rad: 1.2,
    mass: 2,
    top: [
      [3.2, 0.62],
      [3.25, 1.5],
      [2.95, 1.75],
      [2.4, 1.8],
      [2.35, 1.3],
      [-3.2, 1.3],
      [-3.22, 0.62],
    ],
    cab: [
      [2.95, 1.7],
      [2.65, 2.45],
      [1.8, 2.5],
      [1.75, 1.7],
    ],
    deco: decoMixer,
  };
  /* ferme : moissonneuse-batteuse (coupe et rabatteur à l'avant, réservoir à grain, vis de déchargement) */
  CARS.moissonneuse = {
    n: 'Moissonneuse-batteuse',
    out: 'Descendre de la moissonneuse',
    cam: { d: 13, h: 8, a: 6, ly: 1.5 },
    max: 7,
    acc: 3.5,
    L: 7,
    W: 3,
    wr: 0.85,
    wz: 1.9,
    rad: 1.6,
    mass: 2.6,
    top: [
      [2.4, 0.8],
      [2.45, 2.6],
      [1.0, 2.9],
      [-3.0, 2.9],
      [-3.4, 2.2],
      [-3.45, 0.8],
    ],
    cab: [
      [2.45, 2.85],
      [2.55, 4.2],
      [1.0, 4.25],
      [0.95, 2.85],
    ],
    deco: decoCombine,
  };
  /* hôpital : ambulance (cabine basse + caisson carré, gyrophares, sirène) */
  CARS.ambulance = {
    n: 'Ambulance',
    out: "Sortir de l'ambulance",
    cam: { d: 9.5, h: 4.6, a: 3.6, ly: 1 },
    max: 22,
    acc: 10,
    L: 5.6,
    W: 2.1,
    wr: 0.4,
    wz: 1.85,
    rad: 1.1,
    mass: 1.4,
    top: [
      [2.8, 0.55],
      [2.85, 1.0],
      [2.6, 1.2],
      [2.0, 1.25],
      [1.95, 2.15],
      [1.6, 2.15],
      [1.55, 2.7],
      [-2.75, 2.75],
      [-2.8, 0.55],
    ],
    cab: [
      [2.6, 1.18],
      [2.05, 2.08],
      [1.9, 2.1],
      [1.9, 1.18],
    ],
    deco: decoAmbulance,
  };
  /* camping : motorisé, VR classe C, golfette (vehicles/rv.js) */
  addRvTypes(CARS);
  addF1Type(CARS);
}
/* bandes rouges, croix, inscriptions, portes arrière vitrées et gyrophares de l'ambulance */
function decoAmbulance(g, S, bodyMat, bx) {
  const red = M(0xd32f2f, 0.45),
    dk = M(0x263238, 0.6);
  for (const sx of [-1, 1]) {
    bx(0.02, 0.26, 5.2, red, sx * (S.W / 2 + 0.01), 1.05, -0.05);
    bx(0.02, 0.08, 4.2, red, sx * (S.W / 2 + 0.01), 2.45, -0.6);
    const l = label('AMBULANCE', '#ffffff', '#c62828', 2.6, 0.5, g);
    l.position.set(sx * (S.W / 2 + 0.025), 1.75, -0.75);
    l.rotation.y = (sx * PI) / 2;
    /* croix rouge (deux bandes) */
    bx(0.02, 0.62, 0.2, red, sx * (S.W / 2 + 0.02), 1.6, 1.05);
    bx(0.02, 0.2, 0.62, red, sx * (S.W / 2 + 0.02), 1.81, 1.05);
    /* fenêtre de la porte latérale */
    bx(0.02, 0.45, 0.6, glassMat, sx * (S.W / 2 + 0.012), 2.05, -2.0);
  }
  /* arrière : deux portes vitrées, croix, marchepied */
  for (const sx of [-0.48, 0.48]) bx(0.62, 0.55, 0.02, glassMat, sx, 1.95, -S.L / 2 - 0.02);
  bx(0.03, 1.9, 0.03, dk, 0, 0.7, -S.L / 2 - 0.025);
  bx(0.5, 0.16, 0.02, red, 0, 1.35, -S.L / 2 - 0.025);
  bx(0.16, 0.5, 0.02, red, 0, 1.35, -S.L / 2 - 0.026);
  bx(S.W - 0.2, 0.08, 0.35, dk, 0, 0.5, -S.L / 2 - 0.12);
  /* calandre et mot inversé sur le capot (lisible dans un rétroviseur) */
  bx(1.3, 0.3, 0.03, dk, 0, 0.75, S.L / 2 + 0.06);
  /* gyrophares : rampe avant, coins arrière */
  g.userData.flash = [
    bx(0.42, 0.16, 0.26, emit(0xff2030), -0.45, 2.8, 1.35),
    bx(0.42, 0.16, 0.26, emit(0xffffff), 0.45, 2.8, 1.35),
    bx(0.2, 0.2, 0.12, emit(0xff2030), -0.85, 2.55, -S.L / 2 - 0.04),
    bx(0.2, 0.2, 0.12, emit(0xff2030), 0.85, 2.55, -S.L / 2 - 0.04),
  ];
}
/* réservoir de carburant d'avion sur le châssis du camion-citerne */
function decoCiterne(g, S, bodyMat, bx) {
  const tk = new THREE.Mesh(
    gc('citerne_tk', () => new THREE.CylinderGeometry(1, 1, 4.6, 16).rotateX(PI / 2)),
    M(0xf5f5f5, 0.4, 0.3),
  );
  tk.position.set(0, 2.15, -0.75);
  tk.castShadow = true;
  g.add(tk);
  for (const sx of [-1, 1]) {
    const l = label('AVGAS 100LL', '#c62828', '#ffffff', 3.2, 0.55, g);
    l.position.set(sx * 1.02, 2.15, -0.75);
    l.rotation.y = (sx * PI) / 2;
  }
}
/* enseigne lumineuse sur le toit + damier sur les flancs */
function decoTaxi(g, S, bodyMat, bx) {
  const top = Math.max(...S.cab.map(p => p[1]));
  bx(0.7, 0.24, 0.28, emit(0xfff3b0), 0, top + 0.24, -0.5);
  for (const r of [0, PI]) {
    const l = label('TAXI', '#111', '#ffd400', 0.62, 0.16, g);
    l.position.set(0, top + 0.24, -0.5 + (r ? -0.145 : 0.145));
    l.rotation.y = r;
  }
  const dk = M(0x111111, 0.5),
    wh = M(0xf5f5f5, 0.5);
  for (const sx of [-1, 1])
    for (let k = 0; k < 12; k++) bx(0.02, 0.1, 0.26, k % 2 ? wh : dk, sx * (S.W / 2 + 0.03), 0.8, -1.5 + k * 0.26);
}
/* vitres latérales et arrière de la fourgonnette */
function decoVan(g, S, bodyMat, bx) {
  for (const sx of [-1, 1]) bx(0.02, 0.55, 3.3, glassMat, sx * (S.W / 2 + 0.005), 1.72, -0.3);
  bx(1.5, 0.55, 0.02, glassMat, 0, 1.72, -S.L / 2 - 0.01);
  bx(S.W + 0.04, 0.12, 0.2, M(0x222222, 0.6), 0, 0.62, -S.L / 2);
}
function decoCreme(g, S, bodyMat, bx) {
  const pink = M(0xf48fb1, 0.5),
    choco = M(0x6d4c41, 0.7),
    cone = M(0xd7a35b, 0.8);
  for (const sx of [-1, 1]) {
    bx(0.02, 0.22, 4.2, pink, sx * (S.W / 2 + 0.01), 1.0, -0.3);
    const l = label('CRÈME GLACÉE', '#fce4ec', '#c2185b', 2.2, 0.45, g);
    l.position.set(sx * (S.W / 2 + 0.025), 1.55, -1.05);
    l.rotation.y = (sx * PI) / 2;
  }
  /* comptoir de service (côté droit) avec auvent */
  bx(0.02, 0.6, 1.1, glassMat, -(S.W / 2 + 0.015), 1.6, 0.85);
  bx(0.5, 0.05, 1.3, pink, -(S.W / 2 + 0.25), 2.05, 0.85);
  /* grand cornet sur le toit */
  const c = new THREE.Mesh(
    gc('icecone', () => new THREE.ConeGeometry(0.32, 1.0, 14).rotateX(PI)),
    cone,
  );
  c.position.set(0, 2.85, -0.8);
  const ball = new THREE.Mesh(
    gc('iceball', () => new THREE.SphereGeometry(0.38, 14, 10)),
    pink,
  );
  ball.position.set(0, 3.45, -0.8);
  const ball2 = new THREE.Mesh(gc('iceball'), choco);
  ball2.scale.setScalar(0.8);
  ball2.position.set(0, 3.85, -0.8);
  g.add(c, ball, ball2);
}
/* autobus de ville : montants de fenêtres, toit épais, girouette, portes */
function decoBus(g, S, bodyMat, bx) {
  const dk = M(0x263238, 0.6);
  for (let z = -4.6; z <= 4.7; z += 1.4)
    for (const sx of [-1, 1]) bx(0.08, 1.56, 0.12, bodyMat, sx * (S.W / 2 - 0.15), 2.07, z);
  bx(S.W, 0.24, S.L - 0.05, bodyMat, 0, 2.98, 0);
  bx(S.W + 0.02, 0.1, S.L + 0.02, M(0xf5f5f5, 0.5), 0, 1.2, 0);
  /* portes à droite : avant (devant la roue) et milieu (entre les roues) */
  bx(0.03, 1.95, 0.8, dk, -(S.W / 2 + 0.01), 1.62, 4.4);
  bx(0.03, 1.95, 1.2, dk, -(S.W / 2 + 0.01), 1.62, 0.4);
  const sign = label('PETITEVILLE · 12', '#111', '#ffb300', 1.9, 0.26, g);
  sign.position.set(0, 2.65, S.L / 2 + 0.06);
  bx(S.W + 0.04, 0.16, 0.24, M(0x222222, 0.6), 0, 0.66, S.L / 2);
  bx(S.W + 0.04, 0.16, 0.24, M(0x222222, 0.6), 0, 0.66, -S.L / 2);
}
/* moissonneuse : coupe large à l'avant avec rabatteur qui tourne (« reel »), réservoir et grain (« grain »), vis */
function decoCombine(g, S, bodyMat, bx) {
  const dk = M(0x263238, 0.6),
    steel = M(0x9e9e9e, 0.4, 0.7),
    yel = M(0xf9a825, 0.5);
  /* coupe */
  bx(4.4, 0.5, 1.3, bodyMat, 0, 0.55, 3.75);
  bx(4.4, 0.08, 1.0, steel, 0, 0.32, 4.3);
  for (let k = 0; k < 15; k++) bx(0.06, 0.06, 0.35, steel, -2.1 + k * 0.3, 0.3, 4.9);
  for (const sx of [-2.2, 2.2]) bx(0.08, 0.9, 1.4, bodyMat, sx, 0.75, 3.8);
  bx(1.2, 0.9, 1.2, dk, 0, 1.0, 2.9);
  for (const sx of [-1.9, 1.9]) bx(0.1, 0.1, 1.3, dk, sx, 1.55, 3.8).rotation.x = -0.5;
  const reel = new THREE.Group();
  reel.name = 'reel';
  reel.position.set(0, 1.45, 4.35);
  g.add(reel);
  for (let k = 0; k < 5; k++) {
    const a = (k / 5) * PI * 2,
      bar = new THREE.Mesh(
        gc('cb_bar', () => new THREE.BoxGeometry(4.1, 0.07, 0.07)),
        yel,
      );
    bar.position.set(0, Math.sin(a) * 0.5, Math.cos(a) * 0.5);
    reel.add(bar);
  }
  const ax = new THREE.Mesh(
    gc('cb_ax', () => new THREE.CylinderGeometry(0.06, 0.06, 4.2, 8).rotateZ(PI / 2)),
    dk,
  );
  reel.add(ax);
  /* réservoir à grain (ouvert sur le dessus) avec le grain qui monte */
  bx(2.4, 0.1, 2.6, bodyMat, 0, 2.95, -1.2);
  for (const sx of [-1.2, 1.2]) bx(0.08, 0.9, 2.6, bodyMat, sx, 3.4, -1.2);
  for (const sz of [-2.5, 0.1]) bx(2.4, 0.9, 0.08, bodyMat, 0, 3.4, sz);
  const grain = new THREE.Mesh(
    gc('cb_grain', () => new THREE.BoxGeometry(2.3, 0.8, 2.5).translate(0, 0.4, 0)),
    M(0xe0b84a, 0.95),
  );
  grain.name = 'grain';
  grain.position.set(0, 3.0, -1.2);
  grain.visible = false;
  g.add(grain);
  /* vis de déchargement repliée le long du côté gauche, échelle, échappement, toit de cabine */
  const au = bx(0.3, 0.3, 4.2, yel, S.W / 2 + 0.2, 3.1, -0.6);
  au.rotation.x = 0.08;
  for (let k = 0; k < 6; k++) bx(0.5, 0.04, 0.04, dk, -S.W / 2 - 0.1, 0.6 + k * 0.4, 1.4);
  bx(0.14, 1.1, 0.14, dk, -0.9, 3.4, -2.9);
  bx(1.8, 0.1, 1.8, M(0xf5f5f5, 0.5), 0, 4.32, 1.75);
  bx(0.9, 0.35, 0.05, M(0xf5f5f5, 0.5), 0, 2.2, -3.47);
}
/* chargeuse : bras articulés (groupe « arm », pivot devant la cabine) et godet (« bucket ») avec son chargement (« load ») */
function decoLoader(g, S, bodyMat, bx) {
  const dk = M(0x263238, 0.6),
    steel = M(0x5f6368, 0.5, 0.6);
  bx(2.0, 0.5, 1.4, dk, 0, 2.35, -1.9);
  for (const sx of [-0.5, 0.5]) bx(0.14, 0.9, 0.14, dk, sx, 2.9, -2.2);
  bx(S.W + 0.1, 0.12, 0.5, dk, 0, 0.95, -2.5);
  const arm = new THREE.Group();
  arm.name = 'arm';
  arm.position.set(0, 2.3, 0.6);
  g.add(arm);
  const len = Math.hypot(1.75, 2.4),
    ang = Math.atan2(1.75, 2.4);
  for (const sx of [-0.85, 0.85]) {
    const a = new THREE.Mesh(
      gc('ld_arm', () => new THREE.BoxGeometry(0.22, 0.42, len)),
      bodyMat,
    );
    a.position.set(sx, -0.875, 1.2);
    a.rotation.x = ang;
    a.castShadow = true;
    arm.add(a);
  }
  const cross = new THREE.Mesh(
    gc('ld_cross', () => new THREE.BoxGeometry(1.9, 0.3, 0.3)),
    bodyMat,
  );
  cross.position.set(0, -1.1, 1.5);
  arm.add(cross);
  const bucket = new THREE.Group();
  bucket.name = 'bucket';
  bucket.position.set(0, -1.75, 2.4);
  arm.add(bucket);
  const part = (w, h, d, x, y, z) => {
    const o = new THREE.Mesh(
      gc('ld_b' + w + h + d, () => new THREE.BoxGeometry(w, h, d)),
      steel,
    );
    o.position.set(x, y, z);
    o.castShadow = true;
    bucket.add(o);
  };
  part(2.7, 1.0, 0.08, 0, 0.05, 0.05);
  part(2.7, 0.08, 1.15, 0, -0.42, 0.6);
  part(2.7, 0.06, 0.14, 0, -0.44, 1.2);
  for (const sx of [-1.33, 1.33]) part(0.06, 0.85, 1.1, sx, -0.02, 0.58);
  for (let k = 0; k < 6; k++) part(0.1, 0.1, 0.22, -1.1 + k * 0.44, -0.44, 1.32);
  const load = new THREE.Mesh(
    gc('ld_load', () => blob(0.6, 1)),
    M(0x8d8577, 0.95),
  );
  load.name = 'load';
  load.scale.set(2.1, 0.75, 0.9);
  load.position.set(0, -0.1, 0.55);
  load.visible = false;
  bucket.add(load);
}
/* bétonnière : tambour incliné (groupe « drum ») avec bandes peintes pour voir la rotation, goulotte à l'arrière */
function decoMixer(g, S, bodyMat, bx) {
  const dk = M(0x263238, 0.6);
  const tilt = new THREE.Group();
  tilt.position.set(0, 2.55, -0.85);
  tilt.rotation.x = 0.16;
  g.add(tilt);
  const drum = new THREE.Group();
  drum.name = 'drum';
  tilt.add(drum);
  const body = new THREE.Mesh(
    gc('mix_drum', () =>
      new THREE.LatheGeometry(
        [
          [0.42, -2.35],
          [0.5, -2.2],
          [1.1, -1.3],
          [1.25, -0.4],
          [1.25, 0.6],
          [1.0, 1.6],
          [0.35, 2.15],
          [0.01, 2.2],
        ].map(([r, y]) => new THREE.Vector2(r, y)),
        18,
      ).rotateX(PI / 2),
    ),
    M(0xeceff1, 0.4, 0.3),
  );
  body.castShadow = true;
  drum.add(body);
  const red = M(0xc62828, 0.5);
  for (let k = 0; k < 3; k++) {
    const st = new THREE.Mesh(
      gc('mix_st', () => new THREE.BoxGeometry(0.3, 0.06, 2.0)),
      red,
    );
    const a = (k * 2 * PI) / 3;
    st.position.set(Math.cos(a) * 1.25, Math.sin(a) * 1.25, 0.1);
    st.rotation.z = a + PI / 2;
    drum.add(st);
  }
  /* supports, goulotte, échelle */
  bx(0.25, 1.4, 0.25, dk, 0, 1.9, 1.45);
  for (const sx of [-0.6, 0.6]) bx(0.2, 1.6, 0.2, dk, sx, 2.0, -2.7);
  const ch = bx(0.5, 0.12, 1.2, M(0x9e9e9e, 0.5, 0.4), 0, 1.75, -3.55);
  ch.rotation.x = -0.35;
  for (const sx of [-0.22, 0.22]) bx(0.05, 0.05, 1.2, M(0x9e9e9e, 0.5, 0.4), sx, 1.85, -3.55).rotation.x = -0.35;
  for (let k = 0; k < 5; k++) bx(0.5, 0.04, 0.04, dk, 0.95, 1.45 + k * 0.35, -2.95);
}
