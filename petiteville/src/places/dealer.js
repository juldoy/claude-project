import * as THREE from 'three';
import { PV } from '../core/state.js';
import { kaching, tone } from '../audio.js';
import { gc, person, SKINS } from '../characters.js';
import { PI, scene } from '../core/engine.js';
import { M, T, TM, blob, box, checker, colliders, emit, glassMat, label } from '../core/textures.js';
import { placeBld, shell } from './buildings.js';
import { B, cars, spots } from './city.js';
import { exitTo } from './doors.js';
import { panel } from './casino.js';
import { crLookCam } from './cruise.js';
import { hpChair, hpSitNpc } from './hospital.js';
import { hold } from '../player/eat.js';
import { setPose } from '../player/player.js';
import { toggleCar } from '../physics.js';
import { hud, toast } from '../ui/hud.js';
import { closeMenu } from '../ui/menus.js';
import { makeCar } from '../vehicles/car.js';
import { HY_COLORS, HY_MODELS, hyundaiCars } from '../vehicles/hyundai.js';
import { propPole, propSign } from '../world/props.js';

/* ---------- CASSY AUTO : concessionnaire Hyundai, au nord de la Boulangerie St-Méthode ----------
   Bâtiment x -48..-28, z -199..-167 (porte à l'est, face à la route de l'aéroport). Lot extérieur : toute la gamme
   (15 modèles) en rangée x=-12.5, chacune conduisible ; monter dans une auto du lot lance un essai routier guidé
   (faisceaux bleus). Salle d'exposition : 3 plateaux tournants + 1 auto au sol (fiche, couleurs en direct, s'asseoir
   au volant), écran tactile de toute la gamme, Cassy à son bureau (négociation), service (entretien de ton auto),
   salon avec télé et café. Achat : l'auto est livrée sous l'auvent avec un gros nœud rouge. */
export const CASSY = {
  i: -1,
  lot: [],
  tts: [],
  center: null,
  col: 0,
  deal: null,
  tested: {},
  test: null,
  beam: null,
  tubes: [],
  scr: null,
  scrCv: null,
  sold: 0,
  seatTT: null,
};
const LOT_X = -12.5,
  LOT_Z0 = -159,
  LOT_DZ = 3.3,
  CX = -25,
  CZ = -183;
const SLOTS = [
  [-21.5, -205.3],
  [-21.5, -199.8],
  [-21.5, -166.5],
  [-21.5, -161],
];
const ROUTE = [
  [0, -262, "Monte vers le nord sur la route de l'aéroport"],
  [0, -116, 'Redescends vers la zone industrielle'],
  [-21.5, -183, 'Reviens chez Cassy Auto, devant la porte'],
];
function hex(c) {
  return '#' + c.toString(16).padStart(6, '0');
}
function specs(m) {
  return (
    m.cat +
    ' · ' +
    m.ch +
    ' ch' +
    (m.km ? ' · ' + m.km + ' km d’autonomie' : '') +
    (m.h2 ? ' (hydrogène)' : m.km ? ' (électrique)' : '') +
    ' · ' +
    m.max * 5 +
    ' km/h'
  );
}
function mIndex(k) {
  return HY_MODELS.findIndex(m => m.k === k);
}

/* ---------- extérieur ---------- */
function cassyFacade(g, w, d) {
  const P = { parent: g },
    H = 6.4,
    F = d / 2;
  box(w, H, d, 0, 0, 0, 0, { ...P, mat: TM(T.paint(0xc5cad0), 'pwcassy'), ts: 3 });
  box(w + 0.4, 0.45, d + 0.4, 0x2a3036, 0, H, 0, P);
  /* grand mur-rideau vitré de la salle d'exposition (de part et d'autre de la porte) */
  for (const [x0, x1] of [
    [-13, -1.6],
    [1.6, 9],
  ]) {
    const cw = x1 - x0;
    box(cw, 4.6, 0.06, 0, (x0 + x1) / 2, 0.3, F + 0.12, { ...P, mat: glassMat, shadow: false });
    for (let x = x0; x <= x1 + 0.01; x += cw / Math.round(cw / 1.9))
      box(0.08, 4.6, 0.1, 0x30363c, x, 0.3, F + 0.16, { ...P, shadow: false });
    box(cw, 0.1, 0.12, 0x30363c, (x0 + x1) / 2, 0.25, F + 0.16, { ...P, shadow: false });
  }
  /* entrée : portes vitrées et marquise bleue */
  box(3.2, 3, 0.16, 0x30363c, 0, 0, F + 0.1, P);
  for (const x of [-0.75, 0.75]) box(1.4, 2.75, 0.04, 0, x, 0.05, F + 0.2, { ...P, mat: glassMat });
  box(7, 0.3, 3, 0x002c5f, 0, 4.2, F + 1.5, P);
  box(7.1, 0.06, 3.1, 0xe8ecef, 0, 4.14, F + 1.5, { ...P, shadow: false });
  /* bandeau sombre en haut : CASSY AUTO + HYUNDAI */
  box(w + 0.1, 1.5, 0.12, 0x1d242b, 0, 4.9, F + 0.08, { ...P, shadow: false });
  {
    const l = label('CASSY AUTO', '#1d242b', '#ffffff', 9, 1.25, g);
    l.position.set(-4, 5.65, F + 0.16);
    const h = label('HYUNDAI', '#002c5f', '#ffffff', 5.2, 1.1, g);
    h.position.set(8.5, 5.65, F + 0.16);
  }
  /* section service (côté nord, local x > 9) : portes de garage */
  box(0.12, 4.5, d, 0x30363c, 9.4, 0, 0, { ...P, shadow: false });
  for (const z of [-6, 0.5]) {
    box(0.1, 3.6, 4.2, 0xdfe3e6, w / 2 + 0.06, 0, z, P);
    for (let k = 0; k < 9; k++)
      box(0.04, 0.05, 4.1, 0x9aa3ab, w / 2 + 0.12, 0.3 + k * 0.38, z, { ...P, shadow: false });
  }
  {
    const s = label('SERVICE · PIÈCES', '#002c5f', '#ffffff', 5, 0.8, g);
    s.position.set(w / 2 + 0.08, 4.4, -2.7);
    s.rotation.y = PI / 2;
    const f = label('SERVICE', '#002c5f', '#ffffff', 3, 0.7, g);
    f.position.set(12.6, 3.6, F + 0.16);
  }
  /* toit : unités de ventilation */
  box(3, 1.2, 2.4, 0xaab1b8, -8, H + 0.45, -3, P);
  box(2.4, 1, 2, 0x9aa3ab, 6, H + 0.45, 4, P);
}
function cassyGrounds() {
  const am = TM(T.asphalt(), 'asph', { roughness: 0.95 }),
    cm = TM(T.concrete(), 'cc');
  /* stationnement (plus haut que celui de la boulangerie : pas de surfaces superposées) */
  box(45.4, 0.022, 54, 0, -27.3, 0, -183, { mat: am, ts: 4, shadow: false });
  /* lignes des places du lot */
  for (let k = 0; k <= 15; k++)
    box(4.6, 0.01, 0.1, 0xffffff, LOT_X - 0.3, 0.025, LOT_Z0 + LOT_DZ / 2 - k * LOT_DZ, { shadow: false });
  /* trottoir devant la salle d'exposition */
  box(2.4, 0.12, 30, 0, -26.6, 0, -183, { mat: cm, ts: 3, step: true, shadow: false });
  /* aire de livraison : auvent bleu et marquage */
  box(7, 0.25, 7.5, 0x002c5f, -22, 4, -204.5, {});
  box(7.1, 0.05, 7.6, 0xe8ecef, -22, 3.96, -204.5, { shadow: false });
  for (const [x, z] of [
    [-25.3, -201],
    [-18.7, -201],
    [-25.3, -208],
    [-18.7, -208],
  ])
    box(0.25, 4, 0.25, 0xc5cad0, x, 0, z, { col: true });
  {
    const l = label('LIVRAISON · CASSY AUTO', '#002c5f', '#ffffff', 5, 0.7);
    l.position.set(-22, 4.55, -200.7);
    const f = label('TA NOUVELLE HYUNDAI', '#ffffff', '#002c5f', 3.4, 0.55);
    f.rotation.x = -PI / 2;
    f.position.set(-24.6, 0.03, -204.5);
    f.rotation.z = PI / 2;
  }
  /* entrée du service (devant les portes de garage) */
  box(13, 0.025, 5, 0, -39, 0, -201.7, { mat: cm, ts: 3, shadow: false });
  /* lampadaires du lot avec bannières (revolent si on les frappe en auto) */
  for (const [z, t] of [
    [-163, 'HYUNDAI'],
    [-183, 'CASSY'],
    [-203, 'IONIQ'],
  ]) {
    const head = new THREE.Group();
    const lamp = new THREE.Mesh(
      gc('cslamp', () => new THREE.BoxGeometry(0.9, 0.18, 0.4)),
      M(0x30363c, 0.5, 0.5),
    );
    lamp.position.y = 6.1;
    head.add(lamp);
    const bn = label(t, '#002c5f', '#ffffff', 2.2, 0.55, head);
    bn.position.set(0, 4.4, 0);
    bn.rotation.set(0, PI / 2, PI / 2);
    propPole(-17, z, 6.2, 0x30363c, head, 0.1);
  }
  /* grande enseigne près de la route */
  {
    const p1 = box(0.22, 3.2, 0.22, 0x30363c, -6.2, 0, -184.4);
    const p2 = box(0.22, 3.2, 0.22, 0x30363c, -6.2, 0, -181.6);
    const pan = box(0.3, 1.7, 3.4, 0x002c5f, -6.2, 3.1, -183);
    const l1 = label('HYUNDAI', '#002c5f', '#ffffff', 3.2, 0.8);
    l1.position.set(-6.03, 4.25, -183);
    l1.rotation.y = PI / 2;
    const l2 = label('CASSY AUTO', '#ffffff', '#002c5f', 3.2, 0.7);
    l2.position.set(-6.03, 3.4, -183);
    l2.rotation.y = PI / 2;
    const l3 = label('CASSY AUTO', '#ffffff', '#002c5f', 3.2, 0.7);
    l3.position.set(-6.37, 3.4, -183);
    l3.rotation.y = -PI / 2;
    propSign([p1, p2, pan, l1, l2, l3], [p1, p2], 0.2);
  }
  /* kiosque des essais routiers et vendeur */
  box(1.4, 1.1, 0.8, 0x002c5f, -19.5, 0, -188.5, { col: true });
  box(1.5, 0.06, 0.9, 0xe8ecef, -19.5, 1.1, -188.5, { shadow: false });
  {
    const l = label('ESSAI ROUTIER', '#ffffff', '#002c5f', 1.5, 0.35);
    l.position.set(-19.5, 0.65, -188.08);
    l.rotation.y = 0;
  }
  const v = person(0x1f3a5f, 0x2b2b2b, SKINS[1], 0x2a1a10, false, { top: 'jacket', hat: false, shades: false });
  v.position.set(-19.5, 0, -189.4);
  v.rotation.y = 0;
  colliders.push({ x0: -19.85, x1: -19.15, z0: -189.75, z1: -189.05 });
  spots.push({
    x: -19.5,
    z: -187.4,
    r: 1.3,
    where: -1,
    label: 'Essai routier Hyundai',
    act: () => modelList('Essai routier · choisis un modèle', mi => driveLot(mi)),
  });
  /* faisceau de l'essai routier (caché hors essai), déjà à sa place */
  const bc = new THREE.Mesh(
    new THREE.CylinderGeometry(0.9, 0.9, 26, 16, 1, true),
    new THREE.MeshBasicMaterial({ color: 0x29b6f6, transparent: true, opacity: 0.3, depthWrite: false }),
  );
  bc.position.set(ROUTE[0][0], 13, ROUTE[0][1]);
  bc.visible = false;
  bc.userData.noGrid = 1;
  scene.add(bc);
  CASSY.beam = bc;
  /* bonshommes gonflables qui se tortillent */
  for (const [x, z, c] of [
    [-8, -157, 0x1e88e5],
    [-8, -208.6, 0xe53935],
  ]) {
    const grp = new THREE.Group();
    grp.position.set(x, 0, z);
    scene.add(grp);
    box(0.7, 0.45, 0.7, 0x37474f, 0, 0, 0, { parent: grp });
    const mat = M(c, 0.6),
      segs = [];
    let par = grp,
      y = 0.45;
    for (let k = 0; k < 5; k++) {
      const s = new THREE.Group();
      s.position.y = y;
      par.add(s);
      const cy = new THREE.Mesh(
        gc('cstube', () => new THREE.CylinderGeometry(0.26, 0.3, 0.9, 10)),
        mat,
      );
      cy.position.y = 0.45;
      s.add(cy);
      segs.push(s);
      par = s;
      y = 0.9;
      if (k === 3)
        for (const sx of [-1, 1]) {
          const arm = new THREE.Mesh(
            gc('csarm', () => new THREE.CylinderGeometry(0.1, 0.12, 1.4, 8)),
            mat,
          );
          arm.position.set(sx * 0.6, 0.6, 0);
          arm.rotation.z = sx * 1.2;
          s.add(arm);
          segs.push(arm);
        }
    }
    const head = new THREE.Mesh(blob(0.3), M(0xffeb3b, 0.6));
    head.position.y = 1.15;
    par.add(head);
    colliders.push({ x0: x - 0.4, x1: x + 0.4, z0: z - 0.4, z1: z + 0.4 });
    CASSY.tubes.push({ segs, ph: x * 0.3 + z });
  }
}
/* la gamme complète dans le lot, chacune conduisible ; une pancarte de prix devant (revole sous une auto) */
function cassyLot() {
  HY_MODELS.forEach((m, k) => {
    const z = LOT_Z0 - k * LOT_DZ,
      col = HY_COLORS[(k * 3) % HY_COLORS.length][1],
      car = makeCar(col, m.k);
    car.position.set(LOT_X, 0, z);
    car.rotation.y = car.userData.h = PI / 2;
    car.userData.spawn = [LOT_X, z, PI / 2];
    car.userData.lot = k;
    cars.push(car);
    CASSY.lot.push(car);
    const post = box(0.08, 0.9, 0.08, 0x30363c, -8.7, 0, z);
    const l = label(m.n + ' · ' + m.price + ' $', '#ffffff', '#002c5f', 1.7, 0.42);
    l.position.set(-8.66, 1.1, z);
    l.rotation.y = PI / 2;
    propSign([post, l], [post], 0.05);
  });
}

/* ---------- salle d'exposition ---------- */
/* tableau de bord et volant visibles par les vitres (autos d'exposition) */
function addDash(car) {
  const u = car.userData,
    [cx, cy] = u.cab[0],
    dz = cx - 0.32;
  const d = new THREE.Mesh(
    gc('csdash', () => new THREE.BoxGeometry(1.5, 0.16, 0.4)),
    M(0x1b1f24, 0.6),
  );
  d.position.set(0, cy + 0.06, dz);
  car.add(d);
  const sc = new THREE.Mesh(
    gc('csdscr', () => new THREE.PlaneGeometry(0.9, 0.12)),
    emit(0x4fc3f7),
  );
  sc.position.set(0.1, cy + 0.2, dz - 0.15);
  sc.rotation.x = -0.4;
  car.add(sc);
  const wh = new THREE.Mesh(
    gc('cswheel', () => new THREE.TorusGeometry(0.17, 0.025, 6, 16)),
    M(0x111111, 0.5),
  );
  wh.position.set(0.4, cy + 0.16, dz - 0.4);
  wh.rotation.x = -0.5;
  car.add(wh);
}
let clearM = null;
function clearGlass() {
  return (clearM ||= new THREE.MeshStandardMaterial({
    color: 0xcfe8f5,
    roughness: 0.05,
    metalness: 0.1,
    transparent: true,
    opacity: 0.22,
    depthWrite: false,
  }));
}
function displayCar(grp, k, col, y) {
  const car = makeCar(HY_COLORS[col][1], k);
  car.userData.show = 1;
  grp.add(car);
  car.position.set(0, y, 0);
  car.rotation.set(0, 0, 0);
  addDash(car);
  /* vitres claires : on voit l'habitacle et le joueur assis au volant (les vitres teintées le cachaient) */
  car.traverse(o => {
    if (o.isMesh && o.material === glassMat) o.material = clearGlass();
  });
  return car;
}
function drawScreen() {
  const c = CASSY.scrCv;
  if (!c) return;
  const g = c.getContext('2d'),
    m = HY_MODELS[CASSY.center.mi];
  const gr = g.createLinearGradient(0, 0, 1024, 0);
  gr.addColorStop(0, '#001a3a');
  gr.addColorStop(1, '#00468c');
  g.fillStyle = gr;
  g.fillRect(0, 0, 1024, 256);
  g.fillStyle = '#ffffff';
  g.font = 'bold 30px sans-serif';
  g.fillText('EN VEDETTE CHEZ CASSY AUTO', 36, 52);
  g.font = 'bold 84px sans-serif';
  g.fillText('HYUNDAI ' + m.n.toUpperCase(), 36, 146);
  g.font = 'bold 30px sans-serif';
  g.fillStyle = '#9fd3ff';
  g.fillText(specs(m), 36, 206);
  g.fillStyle = '#ffd54f';
  g.font = 'bold 56px sans-serif';
  g.textAlign = 'right';
  g.fillText(m.price + ' $', 990, 60);
  g.textAlign = 'left';
  CASSY.scr.needsUpdate = true;
}
function cassyShowroom(i) {
  const W = 32,
    D = 20,
    h = 5;
  const S = shell(i, W, D, 0xeef1f4, checker('#f4f6f8', '#e4e8ec'), h);
  S.where = i;
  const { f, spot, npc, anim } = S,
    ox = S.ox,
    oz = S.oz;
  /* mur du fond bleu Hyundai, enseigne et écran géant */
  f(W, h, 0.06, 0x002c5f, 0, -D / 2 + 0.03, 0, false, { shadow: false });
  {
    const l = label('CASSY AUTO', '#002c5f', '#ffffff', 9, 1.2);
    l.position.set(ox, 4.0, oz - D / 2 + 0.08);
    for (const x of [-10.5, 10.5]) {
      const hl = label('HYUNDAI', '#002c5f', '#ffffff', 4.4, 0.9);
      hl.position.set(ox + x, 4.0, oz - D / 2 + 0.08);
    }
    const cv = document.createElement('canvas');
    cv.width = 1024;
    cv.height = 256;
    const tx = new THREE.CanvasTexture(cv);
    tx.encoding = THREE.sRGBEncoding;
    CASSY.scrCv = cv;
    CASSY.scr = tx;
    const sm = new THREE.Mesh(
      new THREE.PlaneGeometry(8, 2),
      new THREE.MeshBasicMaterial({ map: tx, toneMapped: false }),
    );
    sm.position.set(ox, 2.3, oz - D / 2 + 0.13);
    scene.add(sm);
    f(8.3, 2.3, 0.08, 0x111111, 0, -D / 2 + 0.06, 1.15, false, { shadow: false });
  }
  /* ----- 3 plateaux tournants + 1 auto au sol ----- */
  const disc = M(0x30363c, 0.35, 0.6),
    ring = emit(0x4fc3f7);
  const TTS = [
    { x: -8, z: -4, k: 'hy_ioniq5n', col: 6, spin: true },
    { x: 0, z: -4, k: 'hy_ioniq9', col: 0, spin: true },
    { x: 8, z: -4, k: 'hy_santafe', col: 5, spin: true },
    { x: -10, z: 5.2, k: 'hy_elantra', col: 4, spin: false, rot: 0.5 },
  ];
  for (const t of TTS) {
    const grp = new THREE.Group();
    grp.position.set(ox + t.x, 0, oz + t.z);
    grp.rotation.y = t.rot || 0.6;
    scene.add(grp);
    let y = 0;
    if (t.spin) {
      const d = new THREE.Mesh(
        gc('cstt', () => new THREE.CylinderGeometry(2.7, 2.75, 0.22, 40)),
        disc,
      );
      d.position.y = 0.11;
      d.userData.tt = 1;
      d.receiveShadow = true;
      grp.add(d);
      const rg = new THREE.Mesh(
        gc('csttr', () => new THREE.TorusGeometry(2.76, 0.03, 4, 48)),
        ring,
      );
      rg.rotation.x = PI / 2;
      rg.position.set(ox + t.x, 0.2, oz + t.z);
      scene.add(rg);
      y = 0.22;
    }
    const T0 = { ...t, grp, y, mi: mIndex(t.k) };
    T0.car = displayCar(grp, t.k, t.col, y);
    CASSY.tts.push(T0);
    /* collisions qui suivent la forme : plateau rond = 3 boîtes en croix ; auto au sol = 4 carrés le long de l'auto
       (avant : un grand carré de 5,2 m qui bloquait loin des coins, on circulait mal entre les autos) */
    const cx = ox + t.x,
      cz = oz + t.z;
    if (t.spin)
      for (const [a, b] of [
        [2.7, 1.2],
        [2.0, 2.0],
        [1.2, 2.7],
      ])
        colliders.push({ x0: cx - a, x1: cx + a, z0: cz - b, z1: cz + b });
    else {
      const u = T0.car.userData,
        a = grp.rotation.y,
        hw = u.W / 2 - 0.05;
      for (const k of [-0.375, -0.125, 0.125, 0.375]) {
        const x = cx + Math.sin(a) * u.L * k,
          z = cz + Math.cos(a) * u.L * k;
        colliders.push({ x0: x - hw, x1: x + hw, z0: z - hw, z1: z + hw });
      }
    }
    const m = HY_MODELS[T0.mi];
    spot(
      t.x + (t.spin ? 0 : 2.6),
      t.z + (t.spin ? 3.25 : 1.6),
      () => 'Voir la ' + HY_MODELS[T0.mi].n,
      () => modelPanel(T0.mi, T0),
    );
    if (!t.spin) {
      const l = label(m.n + ' · ' + m.price + ' $', '#ffffff', '#002c5f', 1.9, 0.45);
      l.position.set(ox + t.x + 2.6, 1.05, oz + t.z + 2.2);
      f(0.06, 0.8, 0.06, 0x30363c, t.x + 2.6, t.z + 2.2, 0, true);
    }
  }
  CASSY.center = CASSY.tts[1];
  drawScreen();
  anim(dt => {
    if (CASSY.seatTT && !PV.pose) CASSY.seatTT = null;
    for (const t of CASSY.tts) if (t.spin && CASSY.seatTT !== t) t.grp.rotation.y += dt * 0.25;
  });
  /* ----- bureau de Cassy et bureau de Marc-André (mur gauche) ----- */
  const wood = TM(T.wood(0xd7c4a5), 'wdcassy');
  for (const [z, who] of [
    [-6.5, 'cassy'],
    [-1, 'marc'],
  ]) {
    f(0.9, 0.74, 1.8, 0, -14.3, z, 0, true, { mat: wood });
    f(0.04, 0.3, 0.5, 0x111111, -14.55, z + 0.3, 0.74, false, { shadow: false });
    f(0.5, 0.02, 0.35, 0xf5f5f5, -14.1, z - 0.3, 0.75, false, { shadow: false });
    hpChair(S, -15.35, z, PI / 2, 0x30363c);
    const cx = [z - 0.45, z + 0.45];
    const fem = who === 'cassy';
    const po = { top: 'jacket', skirt: false, hat: false, shades: false, chain: false, beard: false };
    /* Cassy : châtain clair près du blond, cheveux longs détachés, peau légèrement bronzée (demandes de Jul) */
    const p = fem
      ? person(0x002c5f, 0x222222, 0xdcaa80, 0x9e7d55, true, { ...po, style: 'long' })
      : npc(-15.35, z, PI / 2, po, false, 0x37474f, 0x222222);
    if (fem) {
      p.position.set(ox - 15.35, 0, oz + z);
      p.rotation.y = PI / 2;
    }
    hpSitNpc(p, 0.49);
    anim(() => {
      const c = (PV.t * 0.6 + z) % 5;
      p.userData.arms[1].rotation.x = c < 1.2 ? -1.2 - Math.sin(PV.t * 6) * 0.15 : -0.35;
    });
    cx.forEach((zz, j) => {
      const bk = hpChair(S, -12.9, zz, -PI / 2, 0x1e88e5);
      if (who === 'marc' && j === 0) {
        const c = npc(-12.9, zz, -PI / 2, { skirt: false, shades: false, hat: false }, true, 0xe57373, 0x1f3a5f);
        hpSitNpc(c, 0.49);
        return;
      }
      spot(
        -12.6,
        zz,
        "S'asseoir",
        () => setPose('sit', ox - 12.9, oz + zz, -PI / 2, 'chair', [ox + bk[0], oz + bk[1]], 0.49),
        0.6,
      );
    });
    const nm = label(
      fem ? 'CASSY · Directrice des ventes' : 'MARC-ANDRÉ · Conseiller',
      '#ffffff',
      '#002c5f',
      2.2,
      0.32,
    );
    nm.position.set(ox - 15.84, 2.1, oz + z);
    nm.rotation.y = PI / 2;
  }
  spot(
    -12.2,
    -7.6,
    'Négocier avec Cassy',
    () => modelList('Cassy : « Laquelle te fait de l’œil? »', mi => nego(mi)),
    1.0,
  );
  spot(-12.2, -2.1, 'Jaser avec Marc-André', marcTalk, 1.0);
  /* ----- salon : télé, fauteuils, café, eau ----- */
  const TV = (() => {
    const m = new THREE.MeshStandardMaterial({ color: 0x050505, roughness: 0.3 });
    const sc = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 1.35), m);
    sc.position.set(ox + 13.5, 2.1, oz - D / 2 + 0.1);
    scene.add(sc);
    return { tv: m, mesh: sc };
  })();
  f(2.55, 1.5, 0.05, 0x111111, 13.5, -D / 2 + 0.07, 1.35, false, { shadow: false });
  for (const x of [12.4, 14.6]) {
    f(0.9, 0.42, 0.85, 0x5d4037, x, -6.6, 0, true);
    f(0.9, 0.7, 0.18, 0x5d4037, x, -6.1, 0.42, false);
    for (const s of [-1, 1]) f(0.14, 0.25, 0.85, 0x4e342e, x + s * 0.4, -6.6, 0.42, false, { shadow: false });
    spot(
      x,
      -7.4,
      "S'asseoir · télé",
      () => {
        setPose('sit', ox + x, oz - 6.65, PI, 'tv', [ox + x, oz - 7.6], 0.5);
        PV.tvOn = TV;
      },
      0.6,
    );
  }
  f(1.1, 0.4, 0.6, 0x30363c, 13.5, -8.2, 0, true);
  for (let k = 0; k < 3; k++)
    f(0.26, 0.02, 0.34, [0x1e88e5, 0xe53935, 0xffffff][k], 13.1 + k * 0.38, -8.2, 0.4, false, { shadow: false });
  f(0.55, 1.5, 0.5, 0x212121, 15.6, -3.5, 0, true);
  f(0.04, 0.3, 0.3, 0, 15.33, -3.5, 1.0, false, { mat: emit(0xff7043), shadow: false });
  spot(14.8, -3.5, 'Café gratuit', () => {
    hold('cafe');
    toast('Café offert par Cassy Auto, bonne dégustation!');
  });
  f(0.4, 1.0, 0.4, 0xeceff1, 15.65, -2.2, 0, true);
  const jug = new THREE.Mesh(
    gc('csjug', () => new THREE.CylinderGeometry(0.17, 0.17, 0.45, 10)),
    M(0x81d4fa, 0.1),
  );
  jug.position.set(ox + 15.65, 1.22, oz - 2.2);
  scene.add(jug);
  spot(14.9, -2.2, "Verre d'eau", () => hold('water'), 0.8);
  /* ----- service et pièces (avant droit) ----- */
  f(4.6, 1.05, 0.8, 0x002c5f, 13.3, 4.5, 0, true);
  f(4.8, 0.05, 0.95, 0xe8ecef, 13.3, 4.5, 1.05, false, { shadow: false });
  {
    const l = label('SERVICE · PIÈCES', '#002c5f', '#ffffff', 3.4, 0.55);
    l.position.set(ox + 15.84, 2.7, oz + 4);
    l.rotation.y = -PI / 2;
  }
  for (let k = 0; k < 4; k++) f(0.5, 1.8, 0.4, 0x546e7a, 11.6 + k * 1.1, 1.4, 0, true);
  for (let k = 0; k < 4; k++)
    for (let j = 0; j < 3; j++)
      f(0.35, 0.22, 0.3, [0xffb300, 0x90a4ae, 0xe53935][j], 11.6 + k * 1.1, 1.3, 0.3 + j * 0.55, false, {
        shadow: false,
      });
  npc(13.3, 3.7, 0, { top: 't', skirt: false, hat: true, shades: false, beard: false }, false, 0x37474f, 0x37474f);
  spot(13.3, 5.6, 'Service : entretien de ton auto', serviceMenu, 1.2);
  /* ----- accueil et écran tactile (avant centre) ----- */
  f(2.8, 1.05, 0.8, 0xffffff, -3.6, 6.2, 0, true);
  f(3, 0.05, 0.95, 0x002c5f, -3.6, 6.2, 1.05, false, { shadow: false });
  npc(-3.6, 5.3, 0, { top: 'jacket', skirt: false, hat: false, shades: false }, true, 0xffffff, 0x2b2b2b);
  spot(-3.6, 7.2, "Parler à l'accueil", () =>
    toast('« Bienvenue chez Cassy Auto! Cassy est à son bureau, à gauche. Le café est gratuit au salon! »'),
  );
  f(0.5, 1.0, 0.4, 0x30363c, 3.4, 6.2, 0, true);
  f(1.0, 0.7, 0.08, 0x111111, 3.4, 6.0, 1.0, false);
  f(0.9, 0.6, 0.02, 0, 3.4, 6.05, 1.05, false, { mat: emit(0x29b6f6), shadow: false });
  spot(
    3.4,
    7.0,
    'Écran tactile : toute la gamme',
    () => modelList('Gamme Hyundai 2026', mi => modelPanel(mi, null)),
    1.2,
  );
  /* ----- clients et vendeur dans la salle ----- */
  const c1 = npc(-11.3, -0.9, -2.6, { skirt: false, shades: false }, false, 0x43a047, 0x1f3a5f);
  const c2 = npc(-10.6, -0.6, -2.9, { shades: false }, true, 0xffb300, 0x5d4037);
  const sv = npc(
    3.3,
    -0.8,
    -2.4,
    { top: 'jacket', skirt: false, hat: false, shades: false },
    false,
    0x002c5f,
    0x222222,
  );
  anim(() => {
    sv.userData.arms[0].rotation.x = -0.9 + Math.sin(PV.t * 1.3) * 0.5;
    c1.userData.arms[1].rotation.x = Math.sin(PV.t * 0.7) > 0.6 ? -1.6 : 0;
    c2.rotation.y = -2.9 + Math.sin(PV.t * 0.4) * 0.3;
  });
  /* plantes */
  for (const [x, z] of [
    [-15.2, 9.2],
    [15.2, -9.2],
    [-15.2, -9.2],
    [6.5, 9.2],
  ]) {
    f(0.6, 0.5, 0.6, 0xeceff1, x, z, 0, true);
    const pl = new THREE.Mesh(blob(0.55), M(0x3f7a33, 0.9));
    pl.position.set(ox + x, 1.05, oz + z);
    scene.add(pl);
  }
}

/* ---------- panneaux ---------- */
function band() {
  document.getElementById('menu').classList.add('tvm');
}
function modelList(title, pick) {
  panel(
    title,
    '<div class="gbtns">' +
      HY_MODELS.map(
        (m, i) => `<button data-a="${i}"><b>${m.n}</b><span>${m.price} $</span><small>${m.cat}</small></button>`,
      ).join('') +
      '</div>',
    a => {
      const mi = +a;
      if (!HY_MODELS[mi]) return;
      pick(mi);
    },
  );
  band();
}
/* fiche d'un modèle : T = plateau/auto d'exposition (couleur appliquée en direct), sinon écran tactile */
function modelPanel(mi, tt) {
  const m = HY_MODELS[mi],
    car = tt ? tt.car : null,
    cur = car ? car.userData.bodyMat.color.getHex() : HY_COLORS[CASSY.col][1];
  const sw = HY_COLORS.map(
    ([n, c], j) =>
      `<button class="sw${c === cur ? ' on' : ''}" data-a="c${j}" title="${n}" style="background:${hex(c)}"></button>`,
  ).join('');
  const acts = [
    tt ? ['siege', "S'asseoir au volant"] : ['plateau', 'Mettre en vedette'],
    ['essai', 'Essai routier'],
    ['nego', 'Négocier avec Cassy'],
    ['buy', 'Acheter · ' + m.price + ' $'],
  ];
  panel(
    'Hyundai ' + m.n + ' · ' + m.price + ' $',
    `<p class="gres">${specs(m)}</p><div class="sws">${sw}</div><div class="gbtns">` +
      acts.map(([a, t]) => `<button data-a="${a}"><b>${t}</b></button>`).join('') +
      '</div>',
    a => {
      if (a[0] === 'c') {
        CASSY.col = +a.slice(1);
        if (car) car.userData.bodyMat.color.set(HY_COLORS[CASSY.col][1]);
        toast(HY_COLORS[CASSY.col][0]);
        return modelPanel(mi, tt);
      }
      if (car)
        CASSY.col = Math.max(
          0,
          HY_COLORS.findIndex(c => c[1] === car.userData.bodyMat.color.getHex()),
        );
      if (a === 'siege') return sitIn(tt);
      if (a === 'plateau') return feature(mi);
      if (a === 'essai') {
        closeMenu();
        return exitTo(CASSY.i, () => driveLot(mi));
      }
      if (a === 'nego') return nego(mi);
      if (a === 'buy') return buyHyundai(mi, m.price);
    },
  );
  band();
}
/* mettre un modèle en vedette sur le plateau du centre (et l'écran géant) */
function feature(mi) {
  const C = CASSY.center;
  C.grp.remove(C.car);
  C.mi = mi;
  C.car = displayCar(C.grp, HY_MODELS[mi].k, CASSY.col, C.y);
  drawScreen();
  tone(660, 0.12, 0, 'sine', 0.08);
  tone(880, 0.2, 0.14, 'sine', 0.08);
  closeMenu();
  toast('La ' + HY_MODELS[mi].n + ' tourne maintenant sur le plateau du centre!');
}
/* s'asseoir au volant d'une auto d'exposition (le plateau s'arrête) */
function sitIn(tt) {
  closeMenu();
  const car = tt.car,
    u = car.userData,
    a = tt.grp.rotation.y,
    fx = Math.sin(a),
    fz = Math.cos(a),
    lx = Math.cos(a),
    lz = -Math.sin(a),
    sz = u.cab[0][0] - 1.15,
    px = tt.grp.position.x + lx * 0.4 + fx * sz,
    pz = tt.grp.position.z + lz * 0.4 + fz * sz,
    bx = tt.grp.position.x + lx * 3.1,
    bz = tt.grp.position.z + lz * 3.1;
  CASSY.seatTT = tt;
  setPose('sit', px, pz, a, 'chair', [bx, bz], tt.y + 0.5);
  /* vue de trois quarts avant, côté conducteur, à travers le pare-brise clair : on voit son personnage au volant */
  const ey = tt.y + u.cab[0][1] + 0.35;
  crLookCam(
    new THREE.Vector3(px + fx * 3.4 + lx * 2.2, ey + 0.7, pz + fz * 3.4 + lz * 2.2),
    new THREE.Vector3(px, ey - 0.1, pz),
  );
  toast('Bien assis dans la ' + HY_MODELS[tt.mi].n + '! Tourne la tête pour regarder.');
}
/* ---------- négociation avec Cassy ---------- */
const SAY_NO = [
  'Voyons donc, je la donne pas!',
  'Tu veux ma chemise avec ça?',
  'Hmm… je vais voir mon directeur.',
  'Tu négocies fort, toi!',
  'Elle vaut plus que ça, regarde la finition!',
];
function nego(mi) {
  const m = HY_MODELS[mi];
  let D = CASSY.deal;
  if (!D || D.mi !== mi) {
    const fl = m.price * (0.84 + Math.random() * 0.06) * (CASSY.tested[mi] ? 0.95 : 1);
    D = CASSY.deal = { mi, ask: m.price, floor: Math.round(fl), pat: 3, price: 0, last: false };
    negoPanel(
      'Cassy : « La ' + m.n + "? Excellent choix! Le prix affiché, c'est " + m.price + ' $. Fais-moi une offre! »',
    );
  } else
    negoPanel(
      D.price ? 'Cassy : « Notre entente tient : ' + D.price + ' $. »' : 'Cassy : « Où on en était? ' + D.ask + ' $. »',
    );
}
function negoPanel(say) {
  const D = CASSY.deal,
    m = HY_MODELS[D.mi];
  const offers = [0.85, 0.92, 0.97].map(r => Math.round((D.ask * r) / 5) * 5);
  const btns = D.price
    ? [
        ['buy', 'Signer · ' + D.price + ' $'],
        ['bye', 'Plus tard'],
      ]
    : [
        ...(D.last ? [] : offers.map(o => ['o' + o, 'Offrir ' + o + ' $'])),
        ['ok', 'Accepter · ' + D.ask + ' $'],
        ['bye', 'Partir'],
      ];
  panel(
    'Cassy · ' + m.n,
    `<p class="gres">${say}</p><div class="gbtns">` +
      btns.map(([a, t]) => `<button data-a="${a}"><b>${t}</b></button>`).join('') +
      '</div>',
    a => {
      if (a === 'bye') {
        closeMenu();
        return toast('Cassy : « Pas de presse, la ' + m.n + ' va t’attendre! »');
      }
      if (a === 'buy') return buyHyundai(D.mi, D.price);
      if (a === 'ok') {
        D.price = D.ask;
        tone(784, 0.15, 0, 'sine', 0.08);
        return negoPanel('Cassy : « Marché conclu à ' + D.price + ' $! Tu fais une bonne affaire. »');
      }
      if (a[0] === 'o') {
        const o = +a.slice(1);
        if (o >= D.floor) {
          D.price = o;
          tone(660, 0.12, 0, 'sine', 0.08);
          tone(990, 0.25, 0.14, 'sine', 0.08);
          return negoPanel('Cassy : « Bon… OK, ' + o + ' $, mais dis-le pas à personne! » (poignée de main)');
        }
        D.pat -= o < D.floor * 0.9 ? 2 : 1;
        if (D.pat <= 0) {
          D.ask = D.floor;
          D.last = true;
          return negoPanel('Cassy : « Mon dernier prix : ' + D.ask + ' $. À prendre ou à laisser! »');
        }
        D.ask = Math.max(D.floor, Math.round((D.ask - (D.ask - o) * 0.45) / 5) * 5);
        negoPanel(
          'Cassy : « ' +
            SAY_NO[Math.floor(Math.random() * SAY_NO.length)] +
            ' Je peux te la laisser à ' +
            D.ask +
            ' $. »',
        );
      }
    },
  );
  band();
}
const MARC = [
  'La IONIQ 5 N a un mode qui imite les changements de vitesse. Essaie-la sur la route de l’aéroport!',
  'Le Palisade, c’est 8 places : parfait pour aller au parc Fantasia avec toute la gang.',
  'La NEXO roule à l’hydrogène : juste de la vapeur d’eau qui sort du tuyau!',
  'Fais un essai routier : Cassy donne 5 % de rabais à ceux qui l’essaient.',
  'La Santa Cruz, c’est une camionnette qui se conduit comme une auto.',
  'L’IONIQ 6 est la plus aérodynamique de la gamme : regarde sa forme de goutte d’eau!',
];
function marcTalk() {
  toast('Marc-André : « ' + MARC[Math.floor(PV.t) % MARC.length] + ' »');
}
/* ---------- achat et livraison ---------- */
function buyHyundai(mi, price) {
  const m = HY_MODELS[mi],
    tot = PV.money + Math.max(0, PV.bank || 0);
  if (tot < price) {
    closeMenu();
    return toast(
      'Il te manque ' + (price - tot) + ' $ pour la ' + m.n + ' (argent + banque). Négocie ou ramasse des liasses!',
    );
  }
  const cash = Math.min(PV.money, price);
  PV.money -= cash;
  PV.bank -= price - cash;
  hud();
  kaching();
  closeMenu();
  CASSY.deal = null;
  deliver(mi);
  toast(
    'Félicitations! Ta Hyundai ' +
      m.n +
      ' (' +
      HY_COLORS[CASSY.col][0] +
      ') t’attend dehors sous l’auvent de livraison, avec un gros nœud rouge!' +
      (price - cash > 0 ? ' (' + (price - cash) + ' $ payés par débit)' : ''),
  );
}
/* `at` = [x, z, h] : auto déjà achetée, remise où elle était (sauvegarde), sans nœud ni fanfare */
function deliver(mi, col = CASSY.col, at = null) {
  const m = HY_MODELS[mi];
  const free = at ||
    SLOTS.find(([x, z]) => !cars.some(k => Math.hypot(k.position.x - x, k.position.z - z) < 2.8)) || [
      ...SLOTS[0],
      PI / 2,
    ];
  const h = free[2] ?? PI / 2;
  const k = makeCar(HY_COLORS[col][1], m.k);
  k.position.set(free[0], 0, free[1]);
  k.rotation.y = k.userData.h = h;
  k.userData.spawn = [free[0], free[1], h];
  k.userData.mine = 1;
  k.userData.hy = [mi, col];
  if (at) {
    cars.push(k);
    return k;
  }
  /* gros nœud rouge sur le toit */
  const bow = new THREE.Group(),
    red = M(0xd50000, 0.35),
    top = Math.max(...k.userData.cab.map(p => p[1])) + 0.12;
  bow.position.y = top;
  for (const r of [0, PI / 2]) {
    const rb = new THREE.Mesh(
      gc('csrib', () => new THREE.BoxGeometry(0.16, 0.03, 4.6)),
      red,
    );
    rb.rotation.y = r;
    rb.scale.z = r ? k.userData.W / 4.6 : k.userData.L / 4.6;
    bow.add(rb);
  }
  for (const s of [-1, 1]) {
    const lp = new THREE.Mesh(
      gc('csloop', () => new THREE.TorusGeometry(0.22, 0.06, 6, 14)),
      red,
    );
    lp.position.set(s * 0.2, 0.2, 0);
    lp.rotation.set(0, PI / 2, s * 0.5);
    bow.add(lp);
  }
  k.add(bow);
  k.userData.bow = bow;
  cars.push(k);
  CASSY.sold++;
  tone(523, 0.18, 0, 'square', 0.04);
  tone(523, 0.3, 0.25, 'square', 0.04);
}
/* autos achetées, recréées au démarrage depuis la sauvegarde : [[modèle, couleur, x, z, h], …] */
export function restoreHyundais(list) {
  for (const [mi, col, x, z, h] of list || [])
    if (HY_MODELS[mi] && HY_COLORS[col] && isFinite(x) && isFinite(z)) deliver(mi, col, [x, z, +h || 0]);
}
/* ---------- essai routier ---------- */
function driveLot(mi) {
  closeMenu();
  const k = CASSY.lot[mi];
  if (!k || PV.driving) return;
  const [x, z, h] = k.userData.spawn,
    u = k.userData;
  k.position.set(x, 0, z);
  k.rotation.set(0, h, 0);
  u.h = h;
  u.vx = u.vz = u.w = u.vf = 0;
  u.testDone = false;
  PV.player.position.set(x, 0, z);
  toggleCar();
}
function startTest(k) {
  const mi = k.userData.lot;
  CASSY.test = { k, mi, step: 0, t0: PV.t, away: 0 };
  const [x, z, msg] = ROUTE[0];
  CASSY.beam.position.set(x, 13, z);
  CASSY.beam.visible = true;
  tone(880, 0.12, 0, 'sine', 0.07);
  toast('Essai routier de la ' + HY_MODELS[mi].n + '! ' + msg + ' : suis le faisceau bleu.');
}
function endTest(ok) {
  const R = CASSY.test;
  CASSY.test = null;
  CASSY.beam.visible = false;
  R.k.userData.testDone = true;
  if (!ok) return toast('Essai routier annulé. L’auto retourne dans le lot.');
  const dt = Math.round(PV.t - R.t0),
    m = HY_MODELS[R.mi];
  CASSY.tested[R.mi] = true;
  if (CASSY.deal && CASSY.deal.mi === R.mi && !CASSY.deal.price) CASSY.deal = null;
  kaching();
  toast(
    'Essai terminé en ' +
      dt +
      ' s! Cassy : « Pis, la ' +
      m.n +
      ', elle te plaît? Viens me voir, je t’offre 5 % de rabais. »',
    9000,
  );
}
function testTick(dt) {
  const R = CASSY.test,
    k = R.k,
    inIt = PV.driving && PV.car === k;
  if (!inIt) {
    R.away += dt;
    if (R.away > 15) endTest(false);
    return;
  }
  R.away = 0;
  const [x, z] = ROUTE[R.step];
  if (Math.hypot(k.position.x - x, k.position.z - z) < (R.step === ROUTE.length - 1 ? 6 : 10)) {
    R.step++;
    if (R.step >= ROUTE.length) return endTest(true);
    const [nx, nz, msg] = ROUTE[R.step];
    CASSY.beam.position.set(nx, 13, nz);
    tone(988, 0.12, 0, 'sine', 0.07);
    toast('Point ' + R.step + '/' + (ROUTE.length - 1) + ' ✓ ' + msg + '.');
  }
}
/* ---------- service ---------- */
function serviceMenu() {
  const k = PV.car;
  if (!k || k.userData.bike || Math.hypot(k.position.x - CX, k.position.z - CZ) > 70)
    return toast('Service : « Stationne ton auto devant le concessionnaire, puis reviens me voir! »');
  const u = k.userData,
    hy = String(u.type).startsWith('hy_');
  const items = [
    ['huile', 'Vidange d’huile', 10, u.oil ? 'déjà faite' : '+5 km/h'],
    ['pneus', 'Pneus d’hiver', 30, u.winter ? 'déjà posés' : 'meilleure accélération'],
    ['lavage', 'Lavage et cirage', 6, 'brillante comme neuve'],
    ...(hy ? [['logi', 'Mise à jour Hyundai', 40, u.soft ? 'déjà faite' : '+10 km/h']] : []),
  ];
  panel(
    'Service · ta ' + u.n + ' · ' + PV.money + ' $',
    '<div class="gbtns">' +
      items
        .map(([a, n, p, d]) => `<button data-a="${a}"><b>${n}</b><span>${p} $</span><small>${d}</small></button>`)
        .join('') +
      '</div>',
    a => {
      const it = items.find(x => x[0] === a);
      if (!it) return;
      if ((a === 'huile' && u.oil) || (a === 'pneus' && u.winter) || (a === 'logi' && u.soft))
        return toast('C’est déjà fait sur ta ' + u.n + '!');
      if (PV.money < it[2]) return toast("Pas assez d'argent. Ramasse des liasses d'argent!");
      PV.money -= it[2];
      hud();
      kaching();
      closeMenu();
      if (a === 'huile') {
        u.oil = 1;
        u.max += 1;
      } else if (a === 'pneus') {
        u.winter = 1;
        u.acc += 2;
      } else if (a === 'logi') {
        u.soft = 1;
        u.max += 2;
      } else if (u.bodyMat) {
        u.bodyMat.roughness = 0.06;
        u.bodyMat.envMapIntensity = 1.8;
      }
      toast(it[1] + ' : c’est fait! Ta ' + u.n + ' est prête (' + it[3] + ').');
    },
  );
  band();
}

/* ---------- construction ---------- */
export function buildCassy() {
  hyundaiCars();
  const i = B.length;
  CASSY.i = i;
  B.push({ n: 'Cassy Auto (Hyundai)', k: 'cassy' });
  placeBld(i, -38, -183, PI / 2, 32, 20, (g, w, d) => cassyFacade(g, w, d));
  cassyGrounds();
  cassyLot();
  cassyShowroom(i);
  /* bonshommes gonflables : pose de départ (jamais d'objet laissé à l'origine) */
  updateTubes();
}
function updateTubes() {
  for (const tb of CASSY.tubes)
    tb.segs.forEach((s, j) => {
      const w = Math.sin(PV.t * 3.2 + tb.ph + j * 0.9);
      if (s.isMesh) s.rotation.x = w * 0.6;
      else s.rotation.z = w * (0.2 + j * 0.05);
    });
}
export function updateCassy(dt) {
  if (CASSY.test) testTick(dt);
  const p = PV.player.position,
    c = PV.driving && PV.car ? PV.car.position : p;
  if (PV.inside >= 0 || Math.abs(c.x - CX) > 150 || Math.abs(c.z - CZ) > 150) return;
  updateTubes();
  if (PV.driving && PV.car) {
    const u = PV.car.userData;
    /* nœud enlevé au premier départ */
    if (u.bow) {
      PV.car.remove(u.bow);
      u.bow = null;
      tone(784, 0.15, 0, 'sine', 0.07);
      toast('Le nœud s’envole… Bonne route avec ta nouvelle ' + u.n + '!');
    }
    /* monter dans une auto du lot = essai routier */
    if (u.lot != null && !CASSY.test && !u.testDone) {
      const [x, z] = u.spawn;
      if (Math.hypot(PV.car.position.x - x, PV.car.position.z - z) < 4) startTest(PV.car);
    }
  }
  /* autos du lot laissées ailleurs : remises à leur place quand personne ne les regarde de près */
  for (const k of CASSY.lot) {
    if (PV.driving && PV.car === k) continue;
    if (CASSY.test && CASSY.test.k === k) continue;
    const u = k.userData,
      [x, z, h] = u.spawn;
    if (Math.hypot(k.position.x - x, k.position.z - z) < 1 && !u.testDone) continue;
    if (Math.hypot(p.x - k.position.x, p.z - k.position.z) < 14) continue;
    if (Math.hypot(p.x - x, p.z - z) < 6) continue;
    k.position.set(x, 0, z);
    k.rotation.set(0, h, 0);
    u.h = h;
    u.vx = u.vz = u.w = u.vf = 0;
    u.testDone = false;
  }
}
