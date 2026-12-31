import * as THREE from 'three';
import { PV } from '../core/state.js';
import { SKINS, person } from '../characters.js';
import { PI, scene } from '../core/engine.js';
import { M, T, TM, box, colliders, glassMat, label } from '../core/textures.js';
import { propSign } from '../world/props.js';
import { placeBld } from './buildings.js';
import { B, cars, npcs, spots } from './city.js';
import { mapLabels, zTree } from './zoo.js';
import { buildAirportInteriors } from './airportInteriors.js';
import { addPlane } from '../vehicles/plane.js';
import { makeCar } from '../vehicles/car.js';
import { hud, toast } from '../ui/hud.js';

/* ---------- AÉROPORT DE PETITEVILLE (loin au nord de la ville) ----------
   Route depuis la zone industrielle (x=0, z -150 → -338), stationnement, aérogare (porte au sud),
   tour de contrôle, hangar ouvert, aire de trafic avec 4 avions pilotables, piste 09-27 (x -400..400, z = -440).
   Nord = -z. Sol et murs de limite prolongés jusqu'à z = -560. */
export const AIR = { rz: -440, rw: 30, rx0: -400, rx1: 400, tz: -360, apron: [-125, 125, -372, -425] };

/* texture de chiffres peints sur la piste */
export function rwNumber(txt, x, z, rot) {
  const cv = document.createElement('canvas');
  cv.width = 256;
  cv.height = 256;
  const g = cv.getContext('2d');
  g.fillStyle = '#fff';
  g.font = 'bold 170px sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(txt, 128, 135);
  const t = new THREE.CanvasTexture(cv);
  const m = new THREE.Mesh(
    new THREE.PlaneGeometry(14, 14),
    new THREE.MeshStandardMaterial({ map: t, transparent: true, roughness: 0.9, depthWrite: false }),
  );
  m.rotation.set(-PI / 2, 0, rot);
  m.position.set(x, 0.045, z);
  scene.add(m);
}
/* sol, mer autour du monde (vue d'avion) et murs de limite de la zone nord */
export function airportGround() {
  const gm0 = TM(T.grass(), 'grass', { roughness: 1 }),
    gm = gm0.clone();
  gm.map = gm0.map.clone();
  gm.map.needsUpdate = true;
  gm.map.repeat.set(520, 200);
  const gr = new THREE.Mesh(new THREE.PlaneGeometry(1300, 500), gm);
  gr.rotation.x = -PI / 2;
  gr.position.set(-200, 0, -700);
  gr.receiveShadow = true;
  scene.add(gr);
  /* mer à perte de vue autour de la carte (x -850..450, z -950..450) */
  const sm = new THREE.MeshStandardMaterial({ color: 0x1f7fa8, roughness: 0.2, metalness: 0.3 });
  /* (cachée quand on est à l'intérieur : les intérieurs sont construits à x ≥ 1000) */
  AIR.sea = new THREE.Group();
  scene.add(AIR.sea);
  for (const [x0, x1, z0, z1] of [
    [-6000, 6000, -6000, -950],
    [-6000, 6000, 450, 6000],
    [-6000, -850, -950, 450],
    [450, 6000, -950, 450],
  ]) {
    const s = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, z1 - z0), sm);
    s.rotation.x = -PI / 2;
    s.position.set((x0 + x1) / 2, 0.1, (z0 + z1) / 2);
    AIR.sea.add(s);
  }
  colliders.push(
    { x0: -490, x1: -470, z0: -580, z1: -165 }, // limite ouest de la zone de l'aéroport
    { x0: 440, x1: 460, z0: -580, z1: -165 }, // limite est
    { x0: -490, x1: 460, z0: -580, z1: -560 }, // limite nord
  );
}
/* route, stationnement, arbres */
export function airportRoad() {
  const am = TM(T.asphalt(), 'asph', { roughness: 0.95 }),
    rm = am.clone();
  rm.map = am.map.clone();
  rm.map.needsUpdate = true;
  rm.map.repeat.set(2, 50);
  const r = new THREE.Mesh(new THREE.PlaneGeometry(9, 190), rm);
  r.rotation.x = -PI / 2;
  r.position.set(0, 0.023, -244);
  r.receiveShadow = true;
  scene.add(r);
  for (let z = -152; z > -336; z -= 6) box(0.25, 0.01, 2.6, 0xffd54f, 0, 0.024, z, { shadow: false });
  const pm = am.clone();
  pm.map = am.map.clone();
  pm.map.needsUpdate = true;
  pm.map.repeat.set(10, 3);
  const pk = new THREE.Mesh(new THREE.PlaneGeometry(96, 13), pm);
  pk.rotation.x = -PI / 2;
  pk.position.set(0, 0.025, -341.5);
  pk.receiveShadow = true;
  scene.add(pk);
  for (let x = -46; x <= 46; x += 4)
    if (Math.abs(x) > 6) box(0.15, 0.01, 4.5, 0xffffff, x, 0.027, -337, { shadow: false });
  /* autos stationnées */
  const cc = [0xc62828, 0x1565c0, 0xeeeeee, 0x212121, 0x2e7d32, 0xf9a825],
    ty = ['berline', 'sport', 'pickup', 'jeep'];
  for (let k = 0; k < 10; k++) {
    const x = (k < 5 ? -42 : 10) + (k % 5) * 8;
    const c = makeCar(cc[k % 6], ty[k % 4]),
      h = k % 2 ? PI : 0;
    parkCar(c, x, -337, h);
  }
  /* arbres le long de la route */
  /* côté ouest : pas d'arbres devant le concessionnaire Cassy Auto (z > -215) ; côté est : pas devant le QG des
     Gardiens Boréals (place x 10..27, z -208..-174, heroHQ.js) */
  for (let z = -175; z > -320; z -= 16)
    for (const s of [-1, 1])
      if ((s > 0 && (z + 8 < -228 || z + 8 > -158)) || (s < 0 && z < -215)) zTree(s * 9, z + (s > 0 ? 8 : 0), false);
  /* panneau d'entrée (revole quand un véhicule le frappe) */
  const p1 = box(0.25, 2.2, 0.25, 0x546e7a, 9 - 2.2, 0, -238);
  const p2 = box(0.25, 2.2, 0.25, 0x546e7a, 9 + 2.2, 0, -238);
  const l = label('✈ AÉROPORT 2 km', '#1565c0', '#ffffff', 5, 1.2);
  l.position.set(9, 2.6, -238 + 0.15);
  propSign([p1, p2, l], [p1, p2], 0.12);
}
/* véhicule stationné que le joueur peut conduire (ramené ici s'il est abandonné loin) */
function parkCar(k, x, z, h) {
  k.position.set(x, 0, z);
  k.rotation.y = k.userData.h = h;
  k.userData.spawn = [x, z, h];
  cars.push(k);
}
/* piste, aire de trafic, balisage */
export function airportRunway() {
  const am = TM(T.asphalt(), 'asph', { roughness: 0.95 }),
    rm = am.clone();
  rm.map = am.map.clone();
  rm.map.needsUpdate = true;
  rm.map.repeat.set(110, 4);
  rm.color = new THREE.Color(0x8a8a8a);
  const L = AIR.rx1 - AIR.rx0,
    z = AIR.rz;
  const rw = new THREE.Mesh(new THREE.PlaneGeometry(L + 40, AIR.rw), rm);
  rw.rotation.x = -PI / 2;
  rw.position.set(0, 0.03, z);
  rw.receiveShadow = true;
  scene.add(rw);
  const W = 0xf5f5f5,
    o = { shadow: false };
  /* axe, bords, seuils (« piano »), chiffres */
  for (let x = AIR.rx0 + 60; x < AIR.rx1 - 60; x += 30) box(15, 0.01, 0.9, W, x, 0.035, z, o);
  for (const s of [-1, 1]) box(L + 40, 0.01, 0.5, W, 0, 0.035, z + s * (AIR.rw / 2 - 1), o);
  for (const end of [-1, 1]) {
    const xe = end * (L / 2 - 8);
    for (let k = -5; k <= 5; k++) if (k) box(24, 0.01, 1.4, W, xe, 0.035, z + k * 2.4, o);
    box(1.2, 0.01, AIR.rw - 2, W, end * (L / 2 + 2), 0.035, z, o);
    /* zones de toucher des roues */
    for (const d of [150, 300]) for (const s of [-1, 1]) box(22, 0.01, 2.2, W, end * (L / 2 - d), 0.035, z + s * 6, o);
  }
  rwNumber('09', AIR.rx0 + 42, z, PI / 2);
  rwNumber('27', AIR.rx1 - 42, z, -PI / 2);
  /* feux de bord de piste (instanciés : pas des obstacles) */
  const lg = new THREE.BoxGeometry(0.35, 0.35, 0.35),
    lm = new THREE.MeshStandardMaterial({ color: 0xfff8e1, emissive: 0xfff3c4, emissiveIntensity: 1.4 }),
    pos = [];
  for (let x = AIR.rx0 - 20; x <= AIR.rx1 + 20; x += 30)
    for (const s of [-1, 1]) pos.push([x, z + s * (AIR.rw / 2 + 1)]);
  const im = new THREE.InstancedMesh(lg, lm, pos.length),
    mx = new THREE.Matrix4();
  pos.forEach(([x, zz], k) => im.setMatrixAt(k, mx.makeTranslation(x, 0.2, zz)));
  scene.add(im);
  const gl = new THREE.MeshStandardMaterial({ color: 0x00e676, emissive: 0x00e676, emissiveIntensity: 1.5 }),
    rl = new THREE.MeshStandardMaterial({ color: 0xff1744, emissive: 0xff1744, emissiveIntensity: 1.5 });
  for (const end of [-1, 1]) {
    const thr = new THREE.InstancedMesh(lg, end < 0 ? gl : rl, 9);
    for (let k = 0; k < 9; k++) thr.setMatrixAt(k, mx.makeTranslation(end * (L / 2 + 20), 0.2, z - 12 + k * 3));
    scene.add(thr);
  }
  /* aire de trafic en béton + bretelle jusqu'à la piste */
  const [ax0, ax1, az0, az1] = AIR.apron,
    cm = TM(T.concrete(), 'apron', { roughness: 0.95 });
  cm.map = cm.map.clone();
  cm.map.needsUpdate = true;
  cm.map.repeat.set(24, 5);
  const ap = new THREE.Mesh(new THREE.PlaneGeometry(ax1 - ax0, az0 - az1), cm);
  ap.rotation.x = -PI / 2;
  ap.position.set((ax0 + ax1) / 2, 0.028, (az0 + az1) / 2);
  ap.receiveShadow = true;
  scene.add(ap);
  /* bretelle vers le hangar */
  const hp = new THREE.Mesh(new THREE.PlaneGeometry(40, 30), cm);
  hp.rotation.x = -PI / 2;
  hp.position.set(-145, 0.027, -392);
  scene.add(hp);
  /* lignes jaunes de roulage */
  const Y = 0xffca28;
  for (const x of [-60, -20, 20, 60]) box(0.35, 0.01, 50, Y, x, 0.033, -400, o);
  box(250, 0.01, 0.35, Y, 0, 0.033, -418, o);
  box(40, 0.01, 0.35, Y, -145, 0.033, -392, o);
  for (const x of [-60, -20, 20, 60]) box(5, 0.01, 0.35, Y, x, 0.033, -385, o);
  /* manche à air */
  {
    const g = new THREE.Group();
    g.position.set(160, 0, -470);
    scene.add(g);
    box(0.2, 7, 0.2, 0xeceff1, 0, 0, 0, { parent: g });
    const sock = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.55, 3, 12, 1, true), M(0xff6d00, 0.8));
    sock.material.side = THREE.DoubleSide;
    sock.rotation.z = PI / 2 - 0.15;
    sock.position.set(1.6, 6.8, 0);
    g.add(sock);
    AIR.sock = sock;
    colliders.push({ x0: 159.8, x1: 160.2, z0: -470.2, z1: -469.8 });
  }
}
/* aérogare (extérieur) : façade vitrée, auvent, enseigne ; intérieur dans airportInteriors.js */
export function airportTerminal(IT, ITW) {
  placeBld(IT, 0, AIR.tz, 0, 64, 22, (g, w, d) => {
    const P = { parent: g };
    box(w, 10, d, 0xeceff1, 0, 0, 0, { ...P, mat: TM(T.concrete(), 'termc'), ts: 4 });
    for (const s of [-1, 1]) {
      const gl = box(w - 6, 7.5, 0.1, 0, 0, 1, s * (d / 2 + 0.05), { ...P, mat: glassMat });
      gl.castShadow = false;
      for (let x = -w / 2 + 3; x <= w / 2 - 3; x += 4) box(0.25, 7.5, 0.2, 0xb0bec5, x, 1, s * (d / 2 + 0.1), P);
      box(w - 6, 0.3, 0.25, 0xb0bec5, 0, 4.6, s * (d / 2 + 0.1), P);
    }
    /* toit débordant légèrement courbé */
    box(w + 6, 0.6, d + 6, 0xffffff, 0, 10, 0, P);
    box(w + 6.4, 0.25, d + 6.4, 0x1565c0, 0, 10.6, 0, P);
    /* auvent du débarcadère (côté route) */
    box(36, 0.35, 8, 0xffffff, 0, 5.6, d / 2 + 4.2, P);
    for (const x of [-16, -6, 6, 16]) box(0.35, 5.6, 0.35, 0xb0bec5, x, 0, d / 2 + 7.8, P);
    box(3.2, 3.2, 0.12, 0x263238, 0, 0, d / 2 + 0.12, P);
    box(2.2, 3, 0.14, 0, 0, 0, d / 2 + 0.16, { ...P, mat: glassMat });
    const l = label('AÉROPORT DE PETITEVILLE', '#1565c0', '#ffffff', 26, 2.6, g);
    l.position.set(0, 12.3, d / 2 + 3.25);
    const l2 = label('PORTES 1 · 2 · 3', '#263238', '#ffd23f', 10, 1.1, g);
    l2.position.set(0, 8.2, -d / 2 - 0.2);
    l2.rotation.y = PI;
  });
  /* tour de contrôle : base visitable, fût, vigie vitrée */
  placeBld(ITW, 56, -356, 0, 9, 8, (g, w, d) => {
    const P = { parent: g };
    box(w, 4, d, 0xcfd8dc, 0, 0, 0, { ...P, mat: TM(T.concrete(), 'termc'), ts: 3 });
    box(2.2, 2.8, 0.12, 0x263238, 0, 0, d / 2 + 0.06, P);
    const sh = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 2.6, 22, 16), M(0xeceff1, 0.7));
    sh.position.set(0, 13, -0.5);
    sh.castShadow = true;
    g.add(sh);
    const cab = new THREE.Mesh(new THREE.CylinderGeometry(4.6, 3.8, 4, 8), glassMat);
    cab.position.set(0, 26, -0.5);
    g.add(cab);
    const bot = new THREE.Mesh(new THREE.CylinderGeometry(3.8, 3, 1.2, 8), M(0xeceff1, 0.6));
    bot.position.set(0, 23.4, -0.5);
    g.add(bot);
    const rf = new THREE.Mesh(new THREE.CylinderGeometry(5, 5, 0.5, 8), M(0x37474f, 0.6));
    rf.position.set(0, 28.2, -0.5);
    g.add(rf);
    box(0.15, 4, 0.15, 0xb0bec5, 0, 28.4, -0.5, P);
    AIR.beacon = new THREE.Mesh(
      new THREE.SphereGeometry(0.35, 10, 8),
      new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0x00e676, emissiveIntensity: 1 }),
    );
    AIR.beacon.position.set(0, 32.6, -0.5);
    g.add(AIR.beacon);
    const l = label('TOUR', '#263238', '#ffffff', 3, 0.7, g);
    l.position.set(0, 3.4, d / 2 + 0.08);
  });
}
/* hangar ouvert vers l'aire de trafic (on y entre à pied ou en avion) */
export function airportHangar() {
  const x0 = -167,
    x1 = -133,
    z0 = -407,
    z1 = -377,
    H = 10,
    wm = TM(T.siding(0x90a4ae), 'hangw');
  const o = { col: true, mat: wm, ts: 3 };
  box(0.5, H, z1 - z0, 0, x0, 0, (z0 + z1) / 2, o);
  box(x1 - x0, H, 0.5, 0, (x0 + x1) / 2, 0, z0, o);
  box(x1 - x0, H, 0.5, 0, (x0 + x1) / 2, 0, z1, o);
  for (const c of colliders.slice(-3)) c.h = 99;
  /* toit voûté (exclu de la grille d'obstacles : on peut rouler dessous) */
  const rf = new THREE.Mesh(
    new THREE.CylinderGeometry(17.5, 17.5, x1 - x0 + 1, 24, 1, true, 0, PI),
    new THREE.MeshStandardMaterial({ color: 0x78909c, roughness: 0.6, side: THREE.DoubleSide }),
  );
  rf.rotation.z = PI / 2;
  rf.scale.set(0.28, 1, 1);
  rf.position.set((x0 + x1) / 2, H, (z0 + z1) / 2);
  rf.userData.noGrid = true;
  scene.add(rf);
  {
    const g = new THREE.Group();
    g.position.set(x1 + 0.5, 0, z1 + 0.3);
    scene.add(g);
    const l = label('HANGAR 1 · AÉRO-CLUB', '#37474f', '#ffd23f', 10, 1.2, g);
    l.position.set(-17, 11.2, 0.1);
  }
  /* établis, coffre à outils, pneus, réservoir */
  box(6, 1, 1.2, 0x6d4c41, x0 + 1.2, 0, z0 + 6, { col: true });
  box(1, 1.4, 0.7, 0xc62828, x0 + 1.2, 0, z0 + 10, { col: true });
  for (let k = 0; k < 3; k++) {
    const t = new THREE.Mesh(new THREE.TorusGeometry(0.35, 0.15, 8, 16), M(0x212121, 0.9));
    t.rotation.x = PI / 2;
    t.position.set(x0 + 1.2, 0.15 + k * 0.3, z1 - 3);
    scene.add(t);
  }
  const tk = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 1.2, 4, 16), M(0xeceff1, 0.4, 0.4));
  tk.rotation.x = PI / 2;
  tk.position.set(x0 + 2, 1.3, z1 - 8);
  scene.add(tk);
  colliders.push({ x0: x0 + 0.8, x1: x0 + 3.2, z0: z1 - 10, z1: z1 - 6, h: 2.5 });
  spots.push({
    x: x0 + 3,
    z: z0 + 6,
    r: 2.2,
    where: -1,
    label: "Faire le plein d'essence (avion)",
    act: () => {
      if (PV.money < 5) return toast('Il te faut 5 $ pour le plein.');
      PV.money -= 5;
      hud();
      toast('Plein de 100LL fait : 5 $. Les avions sont prêts à voler!');
    },
  });
}
/* décor de l'aire de trafic : camion-citerne, chariots à bagages, cônes */
export function airportApronProps() {
  const tz = AIR.tz - 11 - 4;
  /* camion-citerne (conductible) */
  parkCar(makeCar(0x212121, 'citerne'), 80, tz, 0);
  /* chariots à bagages + valises */
  const vc = [0x1e88e5, 0xe53935, 0x43a047, 0x8e24aa, 0xfdd835];
  for (let k = 0; k < 3; k++) {
    const x = -95 + k * 4.5;
    box(3.6, 0.3, 1.8, 0x455a64, x, 0.4, tz, { col: true });
    for (let j = 0; j < 4; j++) box(0.7, 0.9, 0.45, vc[(k + j) % 5], x - 1.2 + j * 0.8, 0.7, tz, {});
  }
  /* tracteur à bagages (conductible), devant les chariots */
  parkCar(makeCar(0xfdd835, 'bagages'), -100, tz, -PI / 2);
  for (const x of [-120, 120])
    for (const zz of [-380, -410]) {
      const c = new THREE.Mesh(new THREE.ConeGeometry(0.25, 0.7, 10), M(0xff6d00, 0.6));
      c.position.set(x, 0.38, zz);
      scene.add(c);
    }
}
/* voyageurs et personnel devant l'aérogare */
export function airportPeople() {
  const P = [
    [-8, -345, 0, 0xe53935, true],
    [-6.8, -345.4, PI, 0x1e88e5, false],
    [12, -346, PI / 2, 0x43a047, true],
    [24, -347, 0, 0x6d4c41, false],
    [-22, -347.5, -PI / 2, 0xffb300, true],
  ];
  P.forEach(([x, z, r, c, fem], k) => {
    const g = person(
      c,
      [0x263238, 0x5b7fa6, 0x1b1b1b][k % 3],
      SKINS[k % 5],
      [0x3b2a1a, 0x111111, 0xc9a55a][k % 3],
      fem,
    );
    g.position.set(x, 0, z);
    g.rotation.y = r;
    npcs.push({ g, mode: 'idle', home: [x, z, r, 0], ph: k });
    /* valise à roulettes */
    box(0.45, 0.65, 0.28, [0x37474f, 0x8e24aa, 0x1565c0][k % 3], x + 0.5, 0, z + 0.2, {});
  });
  /* agent de piste avec bâtons lumineux */
  const a = person(0xff9800, 0x263238, SKINS[2], 0x111111, false, {});
  a.position.set(-40, 0, -405);
  a.rotation.y = PI;
  a.userData.arms[0].rotation.set(-1.2, 0, -0.4);
  a.userData.arms[1].rotation.set(-1.2, 0, 0.4);
  npcs.push({ g: a, mode: 'idle', home: [-40, -405, PI, 0], ph: 3 });
}
export function buildAirport() {
  const i0 = B.length;
  B.push({ n: 'Aérogare de Petiteville', k: 'aerogare' }, { n: 'Tour de contrôle', k: 'tour' });
  const [IT, ITW] = [i0, i0 + 1];
  airportGround();
  airportRoad();
  airportRunway();
  airportTerminal(IT, ITW);
  airportHangar();
  airportApronProps();
  airportPeople();
  buildAirportInteriors(IT, ITW);
  /* avions pilotables : 3 sur l'aire de trafic (nez vers la piste), 1 dans le hangar */
  addPlane(-60, -397, PI, 0xffffff, 0xc62828, 'Cessna rouge');
  addPlane(-20, -397, PI, 0xffffff, 0x1565c0, 'Cessna bleu');
  addPlane(20, -397, PI, 0xfdd835, 0x212121, 'Cessna jaune');
  addPlane(-150, -392, PI / 2, 0xeceff1, 0x2e7d32, 'Cessna vert (hangar)');
  mapLabels.push(
    { n: 'Aéroport de Petiteville', door: { x: 0, z: -347 } },
    { n: 'Piste 09-27', door: { x: 250, z: AIR.rz } },
    { n: 'Hangar', door: { x: -150, z: -392 } },
  );
}
/* animation : manche à air, gyrophare de la tour */
export function updateAirport() {
  if (AIR.sea) AIR.sea.visible = PV.inside < 0;
  if (AIR.sock) AIR.sock.rotation.y = Math.sin(PV.t * 0.3) * 0.25;
  if (AIR.beacon) AIR.beacon.material.emissive.setHex(Math.floor(PV.t * 1.5) % 2 ? 0x00e676 : 0xffffff);
}
