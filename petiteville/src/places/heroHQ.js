import * as THREE from 'three';
import { PV } from '../core/state.js';
import { tone } from '../audio.js';
import { openArcade } from './arcade.js';
import { PI, scene } from '../core/engine.js';
import { M, box, checker, colliders, emit, label, once, tex } from '../core/textures.js';
import { person } from '../characters.js';
import { placeBld, shell } from './buildings.js';
import { B, spots } from './city.js';
import { propPole } from '../world/props.js';
import { setPose } from '../player/player.js';
import { toast } from '../ui/hud.js';
import {
  HERO_DEFS,
  capeGeo,
  capeMat,
  emblemMat,
  frontPos,
  heroWalk,
  makeHero,
  relaxFore,
  speedTrail,
  startPower,
  stopPower,
  updateHero,
} from './heroTeam.js';
import { buildHQGames, updateHQGames } from './heroGames.js';

/* ---------- QUARTIER GÉNÉRAL DES GARDIENS BORÉALS (demande de Jul, 31 déc. 2026) ----------
   Au nord de la Chocolaterie Fantastique, le long de la route de l'aéroport (x=0). Équipe et emblème originaux
   (heroTeam.js). Bâtiment x 27..53, z -208..-174 (porte à l'ouest, face à la route), place x 10..27 (statues,
   bancs, mâts, téléporteur), tour de 30 m avec l'emblème qui tourne, Rafale qui vole autour.
   Intérieur 44 × 52 m (repère local : x ±22, z ±26, entrée au sud +z) :
   hall + vitrines de reliques (z 16..26), centre de commandement (table holographique, consoles, alerte, z -3..14),
   salon (ouest), salle de briefing (est), salle d'entraînement (nord-ouest), labo + cellule du Dr Vortex (nord-est),
   gym, tube de transformation et téléporteur (nord). Activités dans heroGames.js. */
export const HQ = {
  i: -1,
  ox: 0,
  heroes: [],
  by: {},
  alert: null,
  scr: null,
  holo: null,
  spin: null,
  flyer: null,
  t: 0,
  hemi: null,
  hc: null,
  hi: 0,
  tp: false,
};
export const HQ_X = 40,
  HQ_Z = -191;
const TABLE = [0, 5]; /* table holographique (local) */
/* points de rassemblement autour de la table (alerte) et chemins pour sortir des salles */
const GATHER = {
  echo: [0, 8.4],
  zephyr: [-1.7, 7.94],
  sylve: [-2.94, 6.7],
  maree: [1.7, 7.94],
  ombre: [2.94, 6.7],
  basalte: [-1.16, 1.8],
  gravitas: [1.16, 1.8],
  volta: [-2.4, 2.6],
  brasier: [-3.19, 3.84],
  givre: [2.4, 2.6],
  prisme: [3.19, 3.84],
};
const VIA = {
  volta: [
    [-11.5, -8],
    [-5, -1],
  ],
  brasier: [
    [-11.5, -8],
    [-5, -1],
  ],
  givre: [
    [11.5, -8],
    [5, -1],
  ],
  prisme: [
    [11.5, -8],
    [5, -1],
  ],
  basalte: [
    [-7.5, -9],
    [-7.5, -2],
  ],
  gravitas: [
    [7.5, -9],
    [7.5, -2],
  ],
  sylve: [[-9, 8]],
  maree: [[-9, 10]],
};
/* place du héros (local x, z, rotation ; 1.5708 = π/2) */
const HOME = {
  aurore: [0, 1.5, 0],
  echo: [0, 15.5, 0],
  basalte: [-5, -19, 0],
  gravitas: [5, -19.5, 0],
  volta: [-13, -22.5, -1.5708],
  brasier: [-14.5, -8.3, -1.5708],
  givre: [11.5, -17.5, 1.5708],
  prisme: [17.5, -6.6, 3.1416],
  sylve: [-20.5, 12.6, 1.5708],
  maree: [-13.5, 13.9, 3.1416],
  ombre: [14.5, 12.6, 3.1416],
  zephyr: [0, -3, 1.5708],
};

export function buildHeroHQ() {
  HV.f = new THREE.Vector3();
  HV.red = new THREE.Color(0xff1a1a);
  const i = B.length;
  B.push({ n: 'QG des Gardiens Boréals', k: 'hq', big: true });
  HQ.i = i;
  placeBld(i, HQ_X, HQ_Z, -PI / 2, 34, 26, buildHQFacade);
  const cw = PV.curWhere;
  PV.curWhere = -1;
  buildPlaza();
  PV.curWhere = cw;
  buildHQInterior(i);
  PV.curWhere = -1;
}

/* ---------- façade (repère local du bâtiment : x = largeur 34 m (monde z), +z = avant (monde -x)) ---------- */
function buildHQFacade(g, W, D) {
  const P = { parent: g };
  box(W, 0.5, D, 0x455a64, 0, 0, 0, P);
  box(W, 11, D, 0x2f4058, 0, 0.5, 0, P);
  /* bandes vitrées et filets lumineux sur les 3 faces visibles */
  for (const y of [2.6, 6.1, 9.6]) {
    box(W + 0.1, 1.2, 0.1, 0, 0, y, D / 2 + 0.05, { parent: g, mat: M(0x4fc3f7, 0.08, 0.7), shadow: false });
    box(W + 0.2, 0.12, 0.14, 0, 0, y - 0.25, D / 2 + 0.08, { parent: g, mat: emit(0x26c6da), shadow: false });
    for (const s of [-1, 1]) {
      box(0.1, 1.2, D - 1, 0, s * (W / 2 + 0.05), y, 0, { parent: g, mat: M(0x4fc3f7, 0.08, 0.7), shadow: false });
      box(0.14, 0.12, D, 0, s * (W / 2 + 0.08), y - 0.25, 0, { parent: g, mat: emit(0x26c6da), shadow: false });
    }
  }
  for (let x = -15; x <= 15; x += 3) if (Math.abs(x) > 4) box(0.35, 10.6, 0.5, 0xb0bec5, x, 0.5, D / 2 + 0.25, P);
  /* entrée : portique doré, portes vitrées */
  for (const s of [-1, 1]) box(0.8, 6.4, 0.9, 0xffb300, s * 3.4, 0.5, D / 2 + 0.45, P);
  box(7.6, 0.9, 1.1, 0xffb300, 0, 6.9, D / 2 + 0.5, P);
  box(6, 6.4, 0.12, 0, 0, 0.5, D / 2 + 0.07, { parent: g, mat: M(0x80deea, 0.05, 0.6), shadow: false });
  box(0.12, 6.4, 0.16, 0xffd54f, 0, 0.5, D / 2 + 0.1, P);
  /* emblème géant */
  const em = new THREE.Mesh(new THREE.CircleGeometry(1.9, 40), emblemMat());
  em.position.set(0, 9, D / 2 + 0.16);
  g.add(em);
  const rg = new THREE.Mesh(new THREE.TorusGeometry(1.95, 0.12, 8, 40), M(0xffd54f, 0.25, 0.8));
  rg.position.copy(em.position);
  g.add(rg);
  /* enseigne sur le parapet */
  box(16, 1.8, 0.4, 0x0d1b3d, 0, 11.4, D / 2 - 0.3, P);
  const sg = label('GARDIENS BORÉALS', '#0d1b3d', '#ffd54f', 15, 1.6, g);
  sg.position.set(0, 12.3, D / 2 - 0.08);
  /* tour ronde vitrée à l'arrière, anneaux lumineux, plateforme et emblème qui tourne */
  const tw = new THREE.Mesh(new THREE.CylinderGeometry(4.2, 4.6, 16, 28), M(0x3d6a8a, 0.2, 0.45));
  tw.position.set(0, 11.5 + 8, -5);
  tw.castShadow = true;
  g.add(tw);
  for (const y of [14, 17.5, 21, 24.5]) {
    const r = new THREE.Mesh(
      once('hqTwR', () => new THREE.TorusGeometry(4.45, 0.13, 6, 40)),
      emit(0x26c6da),
    );
    r.rotation.x = PI / 2;
    r.position.set(0, y, -5);
    g.add(r);
  }
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(5.2, 4.4, 0.8, 28), M(0xb0bec5, 0.35, 0.6));
  cap.position.set(0, 27.9, -5);
  g.add(cap);
  const sp = new THREE.Mesh(new THREE.ConeGeometry(0.5, 5, 10), M(0xffd54f, 0.25, 0.8));
  sp.position.set(0, 33.2, -5);
  g.add(sp);
  const spin = new THREE.Group();
  spin.position.set(0, 31, -5);
  for (const s of [1, -1]) {
    const d = new THREE.Mesh(
      once('hqSpinD', () => new THREE.CircleGeometry(1.8, 32)),
      emblemMat(),
    );
    d.position.z = s * 0.06;
    if (s < 0) d.rotation.y = PI;
    spin.add(d);
  }
  const sr = new THREE.Mesh(new THREE.TorusGeometry(1.85, 0.1, 6, 32), M(0xffd54f, 0.25, 0.8));
  spin.add(sr);
  spin.userData.spin = 1;
  g.add(spin);
  HQ.spin = spin;
  /* aire d'atterrissage sur le toit */
  const pad = new THREE.Mesh(new THREE.CircleGeometry(3.6, 32), M(0x37474f, 0.8));
  pad.rotation.x = -PI / 2;
  pad.position.set(10, 11.52, 4);
  g.add(pad);
  const pr = new THREE.Mesh(new THREE.RingGeometry(3, 3.4, 32), emit(0xffd54f));
  pr.rotation.x = -PI / 2;
  pr.position.set(10, 11.54, 4);
  g.add(pr);
}

/* ---------- place devant le QG (coordonnées du monde) ---------- */
function statue(d, x, z, rot, pose) {
  const p = person(d.suit, d.pants, d.skin, d.hair, !!d.fem, {
    top: 'long',
    skirt: false,
    plain: true,
    h: 1.5,
    style: d.style,
    hat: false,
    shades: false,
    beard: false,
  });
  /* bronze : toutes les pièces de la même couleur, jamais habillé en corps réaliste (pas de `look`) */
  const roles = new Set();
  p.traverse(o => o.geometry?.userData.ranges?.forEach(r => roles.add(r.role)));
  for (const r of roles) p.userData.recolor(r, 0x9c7a45);
  delete p.userData.look;
  p.position.set(x, 1.3, z);
  p.rotation.y = rot;
  const A = p.userData.arms;
  if (pose === 0) {
    A[1].rotation.set(-2.9, 0, 0.2);
    A[0].rotation.set(0, 0, -0.7);
    A[0].userData.fore.rotation.x = -1.6;
  } else if (pose === 1) {
    A[0].rotation.set(-1.5, 0, -0.1);
    A[1].rotation.set(-1.5, 0, 0.1);
  } else if (pose === 2) {
    A[0].rotation.set(-0.4, 0, -1.3);
    A[1].rotation.set(-0.4, 0, 1.3);
  } else {
    A[0].rotation.set(-0.15, 0, -0.75);
    A[1].rotation.set(-0.15, 0, 0.75);
    A[0].userData.fore.rotation.x = A[1].userData.fore.rotation.x = -1.6;
  }
  if (d.cape) {
    const c = new THREE.Mesh(capeGeo(), capeMat(0x8a6a3a));
    c.position.set(0, 1.44, -0.16);
    c.rotation.x = 0.2;
    p.add(c);
  }
  box(2.2, 1.3, 2.2, 0x90a4ae, x, 0, z, { col: true });
  box(2.5, 0.2, 2.5, 0x78909c, x, 0, z);
  colliders[colliders.length - 1].h = 0.2;
  const pl = label(d.n.toUpperCase(), '#5d4037', '#ffe082', 1.8, 0.4);
  pl.position.set(x - 1.12, 0.8, z);
  pl.rotation.y = -PI / 2;
  spots.push({
    x: x - 1.9,
    z,
    r: 1,
    where: -1,
    label: 'Lire la plaque : ' + d.n,
    act: () => toast(d.n + ' : ' + d.plaque),
  });
}
function bench(x, z) {
  /* banc face au QG (vers +x) */
  box(0.6, 0.45, 2.4, 0x5d4037, x, 0, z, { col: true });
  colliders[colliders.length - 1].h = 0.5;
  box(0.12, 0.6, 2.4, 0x5d4037, x - 0.3, 0.45, z);
  for (const o of [-0.6, 0.6])
    spots.push({
      x: x + 0.8,
      z: z + o,
      r: 0.7,
      where: -1,
      label: "S'asseoir sur le banc",
      act: () => setPose('sit', x, z + o, PI / 2, 'chair', [x + 0.9, z + o], 0.49),
    });
}
function buildPlaza() {
  const X0 = 9.75,
    X1 = 27.25;
  box(X1 - X0, 0.04, 34, 0xcfd8dc, (X0 + X1) / 2, 0, HQ_Z, { shadow: false });
  box(5, 0.04, 3, 0xb0bec5, 7.4, 0, HQ_Z, { shadow: false });
  for (let k = 0; k < 6; k++) box(0.25, 0.01, 34, 0x90a4ae, X0 + 1.6 + k * 2.9, 0.04, HQ_Z, { shadow: false });
  const mo = new THREE.Mesh(new THREE.CircleGeometry(3, 40), emblemMat());
  mo.rotation.x = -PI / 2;
  mo.rotation.z = -PI / 2;
  mo.position.set(17.5, 0.055, HQ_Z);
  scene.add(mo);
  const D = Object.fromEntries(HERO_DEFS.map(d => [d.id, d]));
  const plaque = {
    aurore: 'fondatrice des Gardiens Boréals. Elle a vu une aurore tomber du ciel… et elle s’est relevée en volant.',
    basalte: 'ancien mineur. Un volcan sous la ville l’a choisi. Plus solide qu’une montagne.',
    volta: 'ingénieure. La foudre l’a frappée trois fois, la troisième fois elle l’a attrapée.',
    givre: 'gardien de l’hiver. Il a arrêté la grande canicule à lui seul.',
  };
  [
    ['aurore', 13, -180, 0],
    ['basalte', 21.5, -180, 1],
    ['volta', 13, -202, 2],
    ['givre', 21.5, -202, 3],
  ].forEach(([id, x, z, pose]) => statue({ ...D[id], plaque: plaque[id] }, x, z, -PI / 2, pose));
  bench(11.2, -186);
  bench(11.2, -196);
  /* mâts aux couleurs de l'équipe (revolent quand une auto les frappe) */
  for (const z of [-176, -206]) {
    const fl = new THREE.Group();
    const f = new THREE.Mesh(
      once('hqFlagG', () => new THREE.PlaneGeometry(1.6, 1)),
      capeMat(0x0d1b3d),
    );
    f.position.set(0.82, 6.3, 0);
    fl.add(f);
    const e = new THREE.Mesh(
      once('hqFlagE', () => new THREE.CircleGeometry(0.36, 20)),
      emblemMat(),
    );
    e.position.set(0.82, 6.3, 0.01);
    fl.add(e);
    const e2 = e.clone();
    e2.position.z = -0.01;
    e2.rotation.y = PI;
    fl.add(e2);
    propPole(25.5, z, 7, 0xcfd8dc, fl, 0.07);
  }
  /* téléporteur de la place */
  const tp = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.2, 0.12, 28), M(0x37474f, 0.4, 0.6));
  tp.position.set(13.5, 0.06, HQ_Z + 9);
  scene.add(tp);
  const tr = new THREE.Mesh(new THREE.RingGeometry(0.75, 0.95, 28), emit(0x26c6da));
  tr.rotation.x = -PI / 2;
  tr.position.set(13.5, 0.13, HQ_Z + 9);
  scene.add(tr);
  HQ.tpOut = [13.5, HQ_Z + 9];
  /* Rafale vole autour de la tour (placé dès maintenant : jamais à l'origine) */
  const rd = {
    suit: 0xef6c00,
    pants: 0x424242,
    boot: 0x424242,
    skin: 0xe8bf9c,
    hair: 0x3b2a1a,
    style: 'short',
    visor: true,
  };
  const fly = person(rd.suit, rd.pants, rd.skin, rd.hair, false, {
    top: 'long',
    skirt: false,
    plain: true,
    shoe: rd.boot,
    style: 'short',
    hat: false,
    shades: true,
    beard: false,
    build: 'fit',
  });
  for (const s of [-1, 1]) {
    const w = new THREE.Mesh(
      once('hqWing', () => new THREE.BoxGeometry(1.3, 0.04, 0.42)),
      M(0xb0bec5, 0.3, 0.8),
    );
    w.position.set(s * 0.7, 1.28, -0.2);
    w.rotation.z = s * 0.25;
    fly.add(w);
  }
  fly.rotation.order = 'YXZ';
  fly.userData.npcFarOk = true;
  HQ.flyer = fly;
  updateFlyer(0);
}
function updateFlyer(t) {
  const f = HQ.flyer,
    a = t * 0.45,
    cx = HQ_X + 5,
    cz = HQ_Z,
    r = 10;
  f.position.set(cx + Math.cos(a) * r, 21 + Math.sin(t * 0.9) * 2.5, cz + Math.sin(a) * r);
  f.rotation.set(PI / 2 - 0.15, Math.atan2(-Math.sin(a), Math.cos(a)), -0.35);
  const A = f.userData.arms;
  A[0].rotation.set(-PI + 0.15, 0, -0.1);
  A[1].rotation.set(-0.2, 0, 0.15);
}

/* ---------- intérieur ---------- */
function buildHQInterior(i) {
  const S = shell(i, 44, 52, 0x1f2a36, checker('#222c38', '#29364a'), 10);
  const { f, ox, oz } = S;
  HQ.ox = ox;
  HQ.S = S;
  const C = { wall: 0x2c3a4d, steel: 0x546e7a, white: 0xeceff1, gold: 0xffc107, teal: 0x26c6da };
  /* filets lumineux au pied des murs + emblème au sol de l'entrée */
  for (const [w, d, x, z] of [
    [44, 0.1, 0, -25.9],
    [0.1, 52, -21.9, 0],
    [0.1, 52, 21.9, 0],
  ])
    f(w, 0.08, d, 0, x, z, 0.25, false, { mat: emit(C.teal), shadow: false });
  {
    const e = new THREE.Mesh(new THREE.CircleGeometry(2.2, 36), emblemMat());
    e.rotation.x = -PI / 2;
    e.position.set(ox, 0.012, oz + 21.5);
    scene.add(e);
  }
  /* cloisons (h 3 : la caméra voit par-dessus) */
  const wall = (w, d, x, z, h = 3) => f(w, h, d, C.wall, x, z);
  wall(11, 0.25, -16.5, 15);
  wall(11, 0.25, 16.5, 15);
  wall(0.25, 8, 11, 4);
  wall(0.25, 14, -9, -19);
  wall(8, 0.25, -18, -4);
  wall(0.25, 14, 9, -19);
  wall(8, 0.25, 18, -4);
  /* noms des salles au sol */
  for (const [t, x, z, c] of [
    ['ENTRAÎNEMENT', -15.5, -6, '#ef5350'],
    ['LABORATOIRE', 15.5, -6, '#26c6da'],
    ['SALON', -16.5, 1, '#ffca28'],
    ['BRIEFING', 16.5, 1, '#ab47bc'],
    ['GYM', 0, -9, '#ff7043'],
  ]) {
    const l = label(t, '#0d1b3d', c, 4, 0.7);
    l.position.set(ox + x, 0.03, oz + z);
    l.rotation.x = -PI / 2;
  }
  buildHall(S, C);
  buildCommand(S, C);
  buildSalon(S, C);
  buildBriefing(S, C);
  buildTraining(S, C);
  buildHQLab(S, C);
  buildGym(S, C);
  buildHeroes(S);
  buildHQGames(S);
  B[i].onEnter = () => {
    if (HQ.tp) {
      HQ.tp = false;
      PV.player.position.set(ox - 5.5, 0, oz - 10.2);
      PV.face = PV.camYaw = 0;
      PV.snap = true;
    }
  };
}
/* hall : accueil, portiques de sécurité, vitrines de reliques */
const RELICS = [
  ['Premier casque de Basalte', 'Fondu par sa propre lave à sa toute première mission.', 0xff6d00, 'helm'],
  ['Gant de Volta, modèle 1', 'Il a fait sauter le courant de toute la ville. Oups.', 0xfdd835, 'glove'],
  ['Cristal d’aurore', 'La pierre tombée du ciel qui a donné ses pouvoirs à Aurore.', 0x69f0ae, 'crystal'],
  ['Flocon éternel de Givre', 'Fabriqué en 2020. Il n’a jamais fondu.', 0x81d4fa, 'flake'],
  ['Montre du Dr Prisme', 'Elle a voyagé 3 secondes dans le futur. Elle avance encore.', 0x00bcd4, 'watch'],
  ['Médaille de Petiteville', 'Remise à Marée après qu’il a sauvé le port de la grande crue.', 0xffd54f, 'medal'],
  ['Graine de Sylve', 'Sa première graine : un chêne de 20 m poussé en une minute.', 0x8bc34a, 'seed'],
  ['Casque brisé du Dr Vortex', 'Souvenir du jour de sa capture par toute l’équipe.', 0xd50000, 'broken'],
];
function relicMesh(kind, c) {
  const g = new THREE.Group(),
    m = M(c, 0.35, 0.4);
  const add = (geo, x = 0, y = 0, z = 0, mm = m) => {
    const o = new THREE.Mesh(geo, mm);
    o.position.set(x, y, z);
    g.add(o);
    return o;
  };
  if (kind === 'helm' || kind === 'broken') {
    add(new THREE.SphereGeometry(0.2, 14, 8, 0, kind === 'broken' ? PI * 1.6 : PI * 2, 0, PI / 2));
    add(new THREE.BoxGeometry(0.3, 0.05, 0.05), 0, 0.03, 0.17, M(0x212121, 0.3));
  } else if (kind === 'glove') {
    add(new THREE.BoxGeometry(0.16, 0.2, 0.08), 0, 0.1);
    add(new THREE.CylinderGeometry(0.07, 0.08, 0.16, 10), 0, -0.07);
  } else if (kind === 'crystal') add(new THREE.OctahedronGeometry(0.17), 0, 0.05, 0, emit(c)).scale.y = 1.6;
  else if (kind === 'flake')
    for (let k = 0; k < 3; k++)
      add(new THREE.BoxGeometry(0.38, 0.03, 0.03), 0, 0.05, 0, emit(c)).rotation.z = (k * PI) / 3;
  else if (kind === 'watch') {
    add(new THREE.TorusGeometry(0.1, 0.025, 8, 20), 0, 0.05);
    add(new THREE.CircleGeometry(0.09, 20), 0, 0.05, 0.005, emit(c));
  } else if (kind === 'medal') {
    add(new THREE.CylinderGeometry(0.11, 0.11, 0.025, 20), 0, 0, 0).rotation.x = PI / 2;
    add(new THREE.BoxGeometry(0.08, 0.2, 0.01), 0, 0.17, 0, M(0x1565c0, 0.6));
  } else add(new THREE.SphereGeometry(0.09, 10, 8), 0, 0.03, 0, emit(c)).scale.set(1, 1.4, 1);
  return g;
}
function buildHall(S, C) {
  const { f, spot, ox, oz } = S;
  /* comptoir d'accueil */
  f(5.6, 1.1, 0.8, C.white, 0, 16.7);
  for (const s of [-1, 1]) f(0.8, 1.1, 1.6, C.white, s * 3.2, 16.3);
  f(7.2, 0.06, 0.1, 0, 0, 17.12, 0.85, false, { mat: emit(C.gold), shadow: false });
  {
    const l = label('ACCUEIL', '#0d1b3d', '#ffd54f', 2.4, 0.5);
    l.position.set(ox, 0.6, oz + 17.12);
  }
  /* portiques de sécurité (barre qui balaie) */
  HQ.scan = [];
  for (const x of [-1.6, 1.6]) {
    for (const s of [-1, 1]) f(0.3, 2.6, 0.5, C.steel, x + s * 1.1, 21.5);
    f(2.5, 0.3, 0.5, C.steel, x, 21.5, 2.6, false);
    const bar = new THREE.Mesh(
      once('hqScanB', () => new THREE.BoxGeometry(1.9, 0.05, 0.08)),
      emit(0xff1744),
    );
    bar.position.set(ox + x, 1.3, oz + 21.5);
    bar.userData.fx = 1;
    scene.add(bar);
    HQ.scan.push(bar);
  }
  /* vitrines */
  const glass = new THREE.MeshStandardMaterial({ color: 0xb3e5fc, transparent: true, opacity: 0.22, roughness: 0.05 });
  HQ.relics = [];
  [
    [-8, 19.5],
    [-8, 23.2],
    [-14, 19.5],
    [-14, 23.2],
    [8, 19.5],
    [8, 23.2],
    [14, 19.5],
    [14, 23.2],
  ].forEach(([x, z], k) => {
    const [n, txt, c, kind] = RELICS[k];
    f(1, 1, 1, 0x37474f, x, z);
    colliders[colliders.length - 1].h = 2;
    f(1.04, 0.05, 1.04, 0, x, z, 1, false, { mat: emit(c), shadow: false });
    const gl = new THREE.Mesh(
      once('hqVitG', () => new THREE.BoxGeometry(0.9, 0.9, 0.9)),
      glass,
    );
    gl.position.set(ox + x, 1.48, oz + z);
    scene.add(gl);
    const r = relicMesh(kind, c);
    r.position.set(ox + x, 1.4, oz + z);
    r.userData.relic = 1;
    scene.add(r);
    HQ.relics.push({ r, boost: 0 });
    const R = HQ.relics[k],
      sx = x + (x < 0 ? 1.1 : -1.1);
    spot(
      sx,
      z,
      'Examiner : ' + n,
      () => {
        R.boost = 3;
        tone(880, 0.25, 0, 'sine', 0.06);
        tone(1320, 0.3, 0.12, 'sine', 0.05);
        toast(n + ' : ' + txt);
      },
      0.9,
    );
  });
  /* grandes bannières aux couleurs des héros le long du hall */
  HERO_DEFS.slice(0, 8).forEach((d, k) => {
    const s = k < 4 ? -1 : 1,
      z = 17 + (k % 4) * 2.4;
    f(0.06, 3.2, 1.2, d.suit, s * 21.8, z, 2.4, false, { shadow: false });
  });
}
/* centre de commandement : table holographique, consoles, mur d'écrans */
function buildCommand(S, C) {
  const { f, ox, oz } = S;
  const [tx, tz] = TABLE;
  const tb = new THREE.Mesh(new THREE.CylinderGeometry(2.4, 2.1, 1, 32), M(0x37474f, 0.3, 0.6));
  tb.position.set(ox + tx, 0.5, oz + tz);
  tb.castShadow = true;
  scene.add(tb);
  colliders.push({ x0: ox + tx - 2.1, x1: ox + tx + 2.1, z0: oz + tz - 2.1, z1: oz + tz + 2.1, h: 1.3 });
  const ring = new THREE.Mesh(new THREE.RingGeometry(6.6, 6.85, 64), new THREE.MeshBasicMaterial({ color: C.teal }));
  ring.rotation.x = -PI / 2;
  ring.position.set(ox + tx, 0.015, oz + tz);
  scene.add(ring);
  /* hologramme : plan de ville lumineux, globe en fil de fer, satellites, alertes */
  const hg = new THREE.Group();
  hg.position.set(ox + tx, 1.02, oz + tz);
  scene.add(hg);
  const cityT = once('hqCityT', () =>
    tex((g, Sz) => {
      g.fillStyle = '#001a24';
      g.fillRect(0, 0, Sz, Sz);
      g.strokeStyle = '#4dd0e1';
      g.lineWidth = 3;
      for (let k = 1; k < 8; k++) {
        g.beginPath();
        g.moveTo((k * Sz) / 8, 0);
        g.lineTo((k * Sz) / 8, Sz);
        g.moveTo(0, (k * Sz) / 8);
        g.lineTo(Sz, (k * Sz) / 8);
        g.stroke();
      }
      g.strokeStyle = '#80deea';
      g.lineWidth = 6;
      g.beginPath();
      g.arc(Sz / 2, Sz / 2, Sz * 0.46, 0, PI * 2);
      g.stroke();
    }, 256),
  );
  const holoM = c =>
    new THREE.MeshBasicMaterial({
      color: c,
      transparent: true,
      opacity: 0.55,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
  const plate = new THREE.Mesh(new THREE.CircleGeometry(2, 40), holoM(0xffffff));
  plate.material.map = cityT;
  plate.rotation.x = -PI / 2;
  plate.position.y = 0.02;
  hg.add(plate);
  const bm = holoM(0x4dd0e1);
  for (let k = 0; k < 22; k++) {
    const a = k * 2.4,
      r = 0.3 + ((k * 37) % 13) / 9,
      h = 0.15 + ((k * 53) % 7) / 10;
    const b = new THREE.Mesh(
      once('hqHB', () => new THREE.BoxGeometry(0.16, 1, 0.16)),
      bm,
    );
    b.scale.y = h;
    b.position.set(Math.cos(a) * r, h / 2 + 0.02, Math.sin(a) * r);
    hg.add(b);
  }
  const globe = new THREE.Mesh(
    new THREE.SphereGeometry(0.75, 18, 12),
    Object.assign(holoM(0x80deea), { wireframe: true, opacity: 0.4 }),
  );
  globe.position.y = 1.9;
  hg.add(globe);
  const sats = [];
  for (let k = 0; k < 3; k++) {
    const s = new THREE.Mesh(
      once('hqSat', () => new THREE.BoxGeometry(0.12, 0.06, 0.24)),
      holoM(0xffd54f),
    );
    hg.add(s);
    sats.push(s);
  }
  const alerts = [];
  for (let k = 0; k < 3; k++) {
    const a = new THREE.Mesh(
      once('hqAlrt', () => new THREE.ConeGeometry(0.1, 0.3, 8)),
      holoM(0xff1744),
    );
    a.rotation.x = PI;
    a.position.set([0.9, -1.1, 0.2][k], 0.45, [0.5, 0.3, -1.3][k]);
    hg.add(a);
    alerts.push(a);
  }
  HQ.holo = { hg, globe, sats, alerts, zoom: 0 };
  /* consoles (est et ouest), avec chaises ; 2 techniciens assis */
  HQ.consoleSeats = [];
  for (const s of [-1, 1])
    for (const z of [3.6, 6.4]) {
      const x = s * 4.3;
      f(0.6, 0.9, 1.4, 0x37474f, x, z);
      const scr = new THREE.Mesh(
        once('hqConS', () => new THREE.PlaneGeometry(1.2, 0.6)),
        emit(z < 5 ? 0x00838f : 0x283593),
      );
      scr.position.set(ox + x - s * 0.05, 1.25, oz + z);
      scr.rotation.set(0, -s * (PI / 2), 0);
      scr.rotation.x = 0;
      scene.add(scr);
      f(0.08, 0.7, 1.3, 0x263238, x + s * 0.05, z, 0.9, false, { shadow: false });
      HQ.consoleSeats.push(chair(S, x + s * 1.05, z, -s * (PI / 2), 0x00897b));
    }
  /* mur d'écrans du commandement (texture dessinée en direct, rafraîchie au plus 3 fois/s) */
  f(12.4, 5.6, 0.4, 0x151d27, 0, -6);
  const cv = document.createElement('canvas');
  cv.width = 512;
  cv.height = 224;
  const st = new THREE.CanvasTexture(cv);
  st.encoding = THREE.sRGBEncoding;
  const sm = new THREE.Mesh(new THREE.PlaneGeometry(11.6, 5.07), new THREE.MeshBasicMaterial({ map: st }));
  sm.position.set(ox, 3.1, oz - 5.78);
  scene.add(sm);
  HQ.scr = { cv, g: cv.getContext('2d'), t: st, last: -1 };
  drawHQScreen(0);
  /* gyrophares de l'alerte (au sommet des cloisons) */
  HQ.beacons = [];
  for (const [x, z] of [
    [-11, 15],
    [11, 15],
    [-9, -4],
    [9, -4],
  ]) {
    const b = new THREE.Mesh(
      once('hqBeac', () => new THREE.CylinderGeometry(0.22, 0.26, 0.4, 12)),
      M(0x5d0000, 0.4),
    );
    b.position.set(ox + x, 3.2, oz + z);
    b.userData.fx = 1;
    scene.add(b);
    HQ.beacons.push(b);
  }
}
/* chaise de bureau + action pour s'asseoir ; retourne la position d'assise [x, z, rot] (local) */
export function chair(S, x, z, rot, c = 0x37474f, label = "S'asseoir", act = null) {
  const { f, seat, spot } = S,
    bx = -Math.sin(rot),
    bz = -Math.cos(rot);
  f(0.5, 0.42, 0.5, 0x263238, x, z, 0, true);
  f(0.52, 0.08, 0.52, c, x, z, 0.42, false, { shadow: false });
  f(
    Math.abs(bz) > 0.5 ? 0.52 : 0.07,
    0.6,
    Math.abs(bz) > 0.5 ? 0.07 : 0.52,
    c,
    x + bx * 0.25,
    z + bz * 0.25,
    0.5,
    false,
  );
  const back = [x - bx * 0.85, z - bz * 0.85];
  if (act) spot(back[0], back[1], label, act, 0.75);
  else if (label) seat(x, z, rot, 0.49, back, label);
  return [x, z, rot, back];
}
export function drawHQScreen(t) {
  const Sc = HQ.scr,
    g = Sc.g,
    W = 512,
    H = 224,
    al = !!HQ.alert;
  g.fillStyle = al ? (Math.floor(t * 3) % 2 ? '#4a0000' : '#1a0000') : '#04121c';
  g.fillRect(0, 0, W, H);
  /* radar */
  const cx = 100,
    cy = 112,
    R = 86;
  g.strokeStyle = al ? '#ff5252' : '#26c6da';
  g.lineWidth = 2;
  for (const r of [R, R * 0.66, R * 0.33]) {
    g.beginPath();
    g.arc(cx, cy, r, 0, PI * 2);
    g.stroke();
  }
  const a = t * 1.6;
  g.beginPath();
  g.moveTo(cx, cy);
  g.lineTo(cx + Math.cos(a) * R, cy + Math.sin(a) * R);
  g.stroke();
  g.fillStyle = al ? '#ff1744' : '#69f0ae';
  for (let k = 0; k < (al ? 6 : 3); k++) {
    const b = k * 2.1 + (al ? t * 0.3 : 0),
      rr = 25 + ((k * 31) % 55);
    g.beginPath();
    g.arc(cx + Math.cos(b) * rr, cy + Math.sin(b) * rr, 4, 0, PI * 2);
    g.fill();
  }
  g.fillStyle = al ? '#ffcdd2' : '#e0f7fa';
  g.font = 'bold 34px sans-serif';
  g.fillText(al ? '⚠ ALERTE' : 'GARDIENS BORÉALS', 210, 52);
  g.font = '20px sans-serif';
  const lines = al
    ? ['Robots du Dr Vortex au port', 'Équipe : en route', 'Menace : élevée']
    : ['Ville : tout est calme', 'Dr Vortex : en cellule', 'Héros présents : 12'];
  lines.forEach((l, k) => g.fillText(l, 212, 96 + k * 34));
  g.fillStyle = al ? '#ff5252' : '#26c6da';
  g.fillRect(212, 196, 280 * (0.5 + 0.5 * Math.sin(t * 0.7)), 8);
  Sc.t.needsUpdate = true;
}
/* salon : télé (mêmes postes que partout), sofas, arcade, bar à smoothies */
function buildSalon(S, C) {
  const { f, spot, seat, ox, oz } = S;
  f(4.4, 0.02, 4.8, 0x3949ab, -18.6, 6.6, 0, false, { shadow: false });
  f(0.6, 0.6, 3.2, 0x3e2723, -21.4, 6);
  f(0.14, 2, 3.6, 0x111111, -21.75, 6, 0.9, false);
  HQ.tvB = { tv: new THREE.MeshStandardMaterial({ color: 0x050505, roughness: 0.15, metalness: 0.3 }) };
  {
    const sc = new THREE.Mesh(new THREE.PlaneGeometry(3.3, 1.8), HQ.tvB.tv);
    sc.position.set(ox - 21.66, 1.9, oz + 6);
    sc.rotation.y = PI / 2;
    scene.add(sc);
  }
  const sofa = 0x00695c;
  f(1, 0.45, 3.6, sofa, -16.6, 6);
  f(0.3, 0.95, 3.6, sofa, -16.0, 6);
  for (const z of [4.4, 7.6]) f(1, 0.7, 0.25, sofa, -16.5, z === 4.4 ? 4.1 : 7.9);
  for (const z of [4.9, 7.1]) seat(-16.7, z, -PI / 2, 0.49, [-17.7, z], "S'asseoir au salon");
  spot(-17.6, 6, 'Regarder la télé', () => {
    setPose('sit', ox - 16.7, oz + 6, -PI / 2, 'tv', [ox - 17.7, oz + 6], 0.49);
    PV.tvOn = HQ.tvB;
  });
  f(1.1, 0.42, 2, 0x4e342e, -19.1, 6);
  f(3.2, 0.45, 1, sofa, -18.5, 10.6);
  f(3.2, 0.95, 0.3, sofa, -18.5, 11.25);
  for (const x of [-19.4, -17.6]) seat(x, 10.5, PI, 0.49, [x, 9.5], "S'asseoir au salon");
  /* borne d'arcade (vrai jeu de l'arcade du centre commercial) */
  f(0.9, 1.9, 0.9, 0x6a1b9a, -21.2, 0.6);
  {
    const sc = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.5), emit(0x7c4dff));
    sc.position.set(ox - 20.74, 1.45, oz + 0.6);
    sc.rotation.y = PI / 2;
    scene.add(sc);
  }
  spot(-20, 0.6, 'Arcade : Robots (1 $)', () => openArcade('robots'), 0.9);
  /* bar à smoothies */
  f(3.2, 1.05, 0.7, C.white, -13.5, 12.6);
  f(3.3, 0.06, 0.8, 0, -13.5, 12.6, 1.05, false, { mat: M(0x26c6da, 0.2, 0.3) });
  for (let k = 0; k < 4; k++) {
    const b = new THREE.Mesh(
      once('hqBlend', () => new THREE.CylinderGeometry(0.1, 0.08, 0.32, 10)),
      M([0xff4081, 0x69f0ae, 0xffd54f, 0x7c4dff][k], 0.3),
    );
    b.position.set(ox - 14.7 + k * 0.8, 1.27, oz + 12.4);
    scene.add(b);
  }
  /* bacs de plantes de Sylve */
  for (const z of [11.4, 13.8]) {
    f(0.9, 0.6, 0.9, 0xa1887f, -21.2, z);
    const p = new THREE.Mesh(
      once('hqBush', () => new THREE.SphereGeometry(0.55, 10, 8)),
      M(0x43a047, 0.8),
    );
    p.position.set(ox - 21.2, 1.05, oz + z);
    scene.add(p);
  }
}
/* salle de briefing : longue table, 8 chaises (s'asseoir = assister au briefing), écran */
function buildBriefing(S, C) {
  const { f, ox, oz } = S;
  f(2, 0.75, 7, C.white, 16.5, 6.5);
  f(2.06, 0.04, 7.06, 0, 16.5, 6.5, 0.75, false, { mat: M(0x0d1b3d, 0.25, 0.4), shadow: false });
  f(4.4, 2.6, 0.2, 0x111111, 16.5, 13.9, 0.9, false);
  const cv = document.createElement('canvas');
  cv.width = 384;
  cv.height = 224;
  const st = new THREE.CanvasTexture(cv);
  st.encoding = THREE.sRGBEncoding;
  const sm = new THREE.Mesh(new THREE.PlaneGeometry(4.1, 2.35), new THREE.MeshBasicMaterial({ map: st }));
  sm.position.set(ox + 16.5, 2.2, oz + 13.78);
  sm.rotation.y = PI;
  scene.add(sm);
  HQ.brief = { cv, g: cv.getContext('2d'), t: st, k: -1, t0: 0, on: false };
  HQ.briefSeats = [];
  for (const z of [4, 5.6, 7.4, 9]) {
    HQ.briefSeats.push(chair(S, 14.95, z, PI / 2, 0x6a1b9a, "S'asseoir au briefing", null));
    HQ.briefSeats.push(chair(S, 18.05, z, -PI / 2, 0x6a1b9a, "S'asseoir au briefing", null));
  }
}
/* salle d'entraînement : cibles au mur ouest (les héros tirent dessus), tapis */
function buildTraining(S, C) {
  const { f, ox, oz } = S;
  f(12.6, 0.02, 21.6, 0x263238, -15.5, -15, 0, false, { shadow: false });
  for (let k = 0; k < 5; k++)
    f(12.6, 0.012, 0.08, 0, -15.5, -24 + k * 4.5, 0.02, false, { mat: emit(0xef5350), shadow: false });
  HQ.targets = [];
  for (const z of [-8, -13, -18, -22.5]) {
    const t = new THREE.Group();
    t.position.set(ox - 21.6, 1.5, oz + z);
    for (const [r, c] of [
      [0.7, 0xffffff],
      [0.5, 0xe53935],
      [0.3, 0xffffff],
      [0.12, 0xe53935],
    ]) {
      const d = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 0.06, 24), M(c, 0.5));
      d.rotation.z = PI / 2;
      d.position.x = 0.04 + (0.7 - r) * 0.06;
      t.add(d);
    }
    t.userData.tgt = 1;
    scene.add(t);
    f(0.2, 2.4, 0.2, C.steel, -21.75, z, 0, true);
    HQ.targets.push({ g: t, z, wob: 0 });
  }
}
/* labo du Dr Prisme et cellule de confinement du Dr Vortex */
function buildHQLab(S, C) {
  const { f, ox, oz } = S;
  f(12.6, 0.02, 21.6, 0xe0f2f1, 15.5, -15, 0, false, { shadow: false });
  for (const z of [-10, -15]) {
    f(5, 0.95, 1.1, C.white, 15.5, z);
    f(5.1, 0.05, 1.2, 0, 15.5, z, 0.95, false, { mat: M(0x263238, 0.3), shadow: false });
    for (let k = 0; k < 5; k++) {
      const fl = new THREE.Mesh(
        once('hqFlask', () => new THREE.CylinderGeometry(0.06, 0.13, 0.3, 10)),
        M([0x69f0ae, 0x40c4ff, 0xff4081, 0xffd740, 0xb388ff][(k + (z < -12 ? 2 : 0)) % 5], 0.15),
      );
      fl.position.set(ox + 13.6 + k * 0.9, 1.13, oz + z + (k % 2 ? 0.2 : -0.2));
      scene.add(fl);
    }
  }
  /* grand écran ADN */
  f(0.2, 2.6, 4, 0x111111, 21.75, -10, 0.8, false);
  {
    const sc = new THREE.Mesh(new THREE.PlaneGeometry(3.7, 2.3), emit(0x004d40));
    sc.position.set(ox + 21.62, 2.1, oz - 10);
    sc.rotation.y = -PI / 2;
    scene.add(sc);
    const dna = new THREE.Group();
    for (let k = 0; k < 14; k++) {
      for (const s of [-1, 1]) {
        const b = new THREE.Mesh(
          once('hqDna', () => new THREE.SphereGeometry(0.07, 8, 6)),
          emit(s < 0 ? 0x69f0ae : 0x40c4ff),
        );
        b.position.set(0, -1 + k * 0.15, 0);
        b.userData.k = k;
        b.userData.s = s;
        dna.add(b);
      }
    }
    dna.position.set(ox + 21.4, 2.1, oz - 10);
    dna.userData.dna = 1;
    scene.add(dna);
    HQ.dna = dna;
  }
  /* cellule : socle, champ de force (cylindre lumineux), émetteur en haut */
  const cx = 18.5,
    cz = -21.5;
  const base = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 2.3, 0.25, 32), M(0x37474f, 0.4, 0.6));
  base.position.set(ox + cx, 0.12, oz + cz);
  scene.add(base);
  const top = new THREE.Mesh(new THREE.TorusGeometry(2.05, 0.16, 8, 32), M(0x546e7a, 0.3, 0.7));
  top.rotation.x = PI / 2;
  top.position.set(ox + cx, 3.3, oz + cz);
  scene.add(top);
  for (let k = 0; k < 4; k++) {
    const a = (k / 4) * PI * 2 + PI / 4;
    f(0.2, 3.3, 0.2, C.steel, cx + Math.cos(a) * 2.05, cz + Math.sin(a) * 2.05, 0, false);
  }
  const field = new THREE.Mesh(
    new THREE.CylinderGeometry(2, 2, 3.1, 32, 1, true),
    new THREE.MeshBasicMaterial({
      color: 0x18ffff,
      transparent: true,
      opacity: 0.18,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
  );
  field.position.set(ox + cx, 1.8, oz + cz);
  scene.add(field);
  colliders.push({ x0: ox + cx - 2.2, x1: ox + cx + 2.2, z0: oz + cz - 2.2, z1: oz + cz + 2.2, h: 99 });
  HQ.cell = { field, x: cx, z: cz, flash: 0 };
}
/* gym : tapis, supports à poids, sacs de frappe */
function buildGym(S, C) {
  const { f, ox, oz } = S;
  f(16, 0.02, 16, 0x37474f, 0, -17.5, 0, false, { shadow: false });
  f(4, 0.04, 4, 0x4e342e, -5, -19, 0.02, false, { shadow: false });
  for (const x of [-6.5, -3.5, 3.5, 6.5]) {
    f(1.6, 1.4, 0.6, 0x263238, x, -25.2);
    for (const y of [0.5, 1.1]) {
      const p = new THREE.Mesh(
        once('hqPlate', () => new THREE.CylinderGeometry(0.22, 0.22, 0.08, 14)),
        M(0x212121, 0.6),
      );
      p.rotation.x = PI / 2;
      p.position.set(ox + x, y, oz - 24.85);
      scene.add(p);
    }
  }
  HQ.bags = [];
  for (const x of [-1.2, 1.2]) {
    f(0.08, 0.1, 0.08, 0x9e9e9e, x, -23.6, 3.4, false);
    const g = new THREE.Group();
    g.position.set(ox + x, 3.4, oz - 23.6);
    const b = new THREE.Mesh(
      once('hqBag', () => new THREE.CylinderGeometry(0.28, 0.28, 1.2, 12)),
      M(0xc62828, 0.6),
    );
    b.position.y = -1.9;
    b.castShadow = true;
    g.add(b);
    const ch = new THREE.Mesh(
      once('hqChain', () => new THREE.CylinderGeometry(0.015, 0.015, 1.3, 4)),
      M(0x9e9e9e, 0.4, 0.8),
    );
    ch.position.y = -0.65;
    g.add(ch);
    g.userData.bag = 1;
    scene.add(g);
    colliders.push({ x0: ox + x - 0.3, x1: ox + x + 0.3, z0: oz - 23.9, z1: oz - 23.3, h: 2.2 });
    HQ.bags.push(g);
  }
}

/* ---------- les héros ---------- */
function buildHeroes(S) {
  const { ox, oz } = S;
  for (const d of HERO_DEFS) {
    const [x, z, r] = HOME[d.id];
    if (d.id === 'ombre')
      d.blinkTo = [
        [ox + 14.5, oz + 12.6, PI],
        [ox - 9.6, oz - 2.6, PI / 4],
        [ox + 9.6, oz + 12.6, PI],
      ];
    const H = makeHero(d, ox + x, oz + z, r);
    H.home = { x: ox + x, z: oz + z, rot: r };
    HQ.heroes.push(H);
    HQ.by[d.id] = H;
    if (d.id === 'zephyr') {
      H.lap = 0;
      continue;
    }
    /* cibles des pouvoirs qui visent : Volta et Brasier tirent sur les cibles du mur */
    if (d.id === 'volta') H.target = new THREE.Vector3(ox - 21.5, 1.5, oz - 22.5);
    if (d.id === 'brasier') H.target = new THREE.Vector3(ox - 21.5, 1.5, oz - 8);
    H.aim = H.target || null; /* visée des tirs (aucune pendant l'alerte : ils tirent droit devant) */
    /* caisses et rochers de Gravitas : solides quand ils sont posés */
    if (d.id === 'gravitas')
      for (const it of H.fx.items) {
        const [bx, , bz] = it.userData.base;
        colliders.push({ x0: bx - 0.3, x1: bx + 0.3, z0: bz - 0.3, z1: bz + 0.3, h: 0.6 });
      }
  }
  /* techniciens assis aux consoles est */
  HQ.techs = [];
  for (const k of [2, 1]) {
    const [x, z, r] = HQ.consoleSeats[k];
    const p = S.npc(
      x,
      z,
      r,
      { top: 'long', skirt: false, hat: false, shades: false, beard: false },
      k === 2,
      0x37474f,
      0x263238,
    );
    p.position.y = 0.49 - 0.8;
    p.userData.legs.forEach(l => (l.rotation.x = -PI / 2));
    p.userData.arms.forEach(a => (a.rotation.x = -1));
    HQ.techs.push(p);
    /* siège occupé : on retire son action « s'asseoir » */
    const ix = spots.findIndex(
      s => s.where === HQ.i && Math.abs(s.x - (ox + x)) < 0.01 && Math.abs(s.z - (oz + z)) < 0.01,
    );
    if (ix >= 0) spots.splice(ix, 1);
  }
  /* actions « pouvoir » devant chaque héros (suivent Zéphyr et Ombre-Lune) */
  HQ.heroSpots = [];
  for (const H of HQ.heroes) {
    const sp = {
      x: 0,
      z: 0,
      r: 1.1,
      where: HQ.i,
      label: H.d.n + ' : montre ton pouvoir!',
      cond: () => !HQ.alert && !H.moving,
      act: () => heroShow(H),
    };
    placeHeroSpot(H, sp);
    H.spot = sp;
    spots.push(sp);
  }
  /* zéphyr : placé tout de suite sur son ovale */
  zephyrLap(HQ.by.zephyr, 0);
}
const HV = { f: null, red: null }; /* objets de travail (créés au build) */
/* action placée ailleurs que devant le héros (comptoir devant lui) : coordonnées locales */
const SPOT_AT = { echo: [0, 18], maree: [-14.9, 11.6] };
function placeHeroSpot(H, sp) {
  const at = SPOT_AT[H.d.id];
  if (at) {
    sp.x = HQ.ox + at[0];
    sp.z = at[1];
    return;
  }
  const d = H.d.id === 'basalte' ? 1.8 : H.d.id === 'gravitas' ? 1.0 : 1.25;
  frontPos(H, d, 0, HV.f);
  sp.x = HV.f.x;
  sp.z = HV.f.z;
}
function heroShow(H) {
  if (H.d.id === 'zephyr') H.burst = 4;
  if (!startPower(H, true) && H.d.id !== 'zephyr') return;
  /* le héros se tourne vers le joueur (sauf ceux qui visent une cible) */
  if (!H.target && H.d.id !== 'zephyr' && H.d.id !== 'ombre') {
    const P = PV.player.position;
    H.g.rotation.y = Math.atan2(P.x - H.g.position.x, P.z - H.g.position.z);
  }
  toast(H.d.n + ' (' + H.d.pw + ') : « ' + H.d.line + ' »', 4500);
}
/* Zéphyr : ovale autour de la table (rx 8,5, rz 8) ; il s'arrête si le joueur est devant lui */
function zephyrLap(H, dt) {
  const [tx, tz] = TABLE,
    ox = HQ.ox;
  const fast = H.burst > 0;
  const P = PV.player ? PV.player.position : null;
  const ahead = a2 => [ox + tx + Math.sin(a2) * 8.5, tz + Math.cos(a2) * 8];
  const [nx, nz] = ahead(H.lap + 0.18);
  const blockedBy = !fast && P && Math.hypot(P.x - nx, P.z - nz) < 1.6 && PV.inside === HQ.i;
  if (blockedBy) {
    H.g.rotation.y = Math.atan2(P.x - H.g.position.x, P.z - H.g.position.z);
    H.moving = false;
    relaxFore(H);
    H.g.userData.legs.forEach(l => (l.rotation.x = 0));
    speedTrail(H, false);
    return;
  }
  H.lap += dt * (fast ? 2.6 : 0.8);
  const [x, z] = ahead(H.lap);
  H.g.position.set(x, 0, z);
  H.g.rotation.y = H.lap + PI / 2 + 0.06;
  H.wph = (H.wph || 0) + dt * (fast ? 40 : 14);
  const s = Math.sin(H.wph) * 0.75,
    { legs, arms } = H.g.userData;
  legs[0].rotation.x = s;
  legs[1].rotation.x = -s;
  arms[0].rotation.set(-s * 0.9, 0, -0.1);
  arms[1].rotation.set(s * 0.9, 0, 0.1);
  arms[0].userData.fore.rotation.x = arms[1].userData.fore.rotation.x = -1.2;
  H.moving = true;
  speedTrail(H, dt > 0);
  if (fast && dt > 0) H.fx.tr.forEach(m => m.material.color.setHex(0xffee58));
  else H.fx.tr.forEach(m => m.material.color.setHex(0x76ff03));
}

/* ---------- alerte générale ---------- */
export function startAlert() {
  if (HQ.alert) return;
  HQ.alert = { t: 0, ph: 0, sir: 0 };
  speedTrail(HQ.by.zephyr, false);
  for (const H of HQ.heroes) {
    stopPower(H);
    const id = H.d.id;
    if (id === 'aurore') continue;
    const gp = GATHER[id];
    const pts = (VIA[id] || []).map(([x, z]) => [HQ.ox + x, z]);
    pts.push([HQ.ox + gp[0], gp[1]]);
    const rot = Math.atan2(HQ.ox + TABLE[0] - (HQ.ox + gp[0]), TABLE[1] - gp[1]);
    if (id === 'ombre') {
      /* Ombre-Lune se téléporte directement à sa place */
      H.fx.spots = [[HQ.ox + gp[0], gp[1], rot]];
      H.fx.idx = -1;
      startPower(H);
      continue;
    }
    H.path = { pts, rot };
  }
  toast('ALERTE! Les Gardiens Boréals se rassemblent autour de la table.', 3500);
}
function alertTint(k) {
  if (!HQ.hemi) {
    HQ.hemi = scene.children.find(o => o.isHemisphereLight);
    if (!HQ.hemi) return;
    HQ.hc = HQ.hemi.color.clone();
    HQ.hi = HQ.hemi.intensity;
  }
  if (k <= 0) {
    HQ.hemi.color.copy(HQ.hc);
    HQ.hemi.intensity = HQ.hi;
    return;
  }
  HQ.hemi.color.copy(HQ.hc).lerp(HV.red, k * 0.75);
  HQ.hemi.intensity = HQ.hi * (1 + k * 0.3);
}
function endAlertLights() {
  alertTint(0);
  HQ.beacons.forEach(b => b.material !== M(0x5d0000, 0.4) && (b.material = M(0x5d0000, 0.4)));
}
function updateAlert(dt) {
  const A = HQ.alert;
  A.t += dt;
  const inside = PV.inside === HQ.i;
  /* sirène et gyrophares pendant le rassemblement et l'action */
  if (A.ph < 3) {
    const k = 0.5 + 0.5 * Math.sin(A.t * 6);
    if (inside) alertTint(k);
    HQ.beacons.forEach((b, i) => (b.material = (Math.floor(A.t * 4) + i) % 2 ? emit(0xff1744) : M(0x5d0000, 0.4)));
    if (inside && A.t - A.sir > 0.6) {
      A.sir = A.t;
      tone(Math.floor(A.t / 0.6) % 2 ? 880 : 660, 0.5, 0, 'square', 0.035);
    }
  }
  if (A.ph === 0) {
    let all = true;
    for (const H of HQ.heroes) {
      if (H.d.id === 'aurore' || H.d.id === 'ombre') continue;
      if (!heroWalk(H, dt, 4.6)) all = false;
    }
    if (all || A.t > 12) {
      for (const H of HQ.heroes)
        if (H.path) {
          const p = H.path.pts[H.path.pts.length - 1];
          H.g.position.set(p[0], 0, p[1]);
          H.g.rotation.y = H.path.rot;
          H.path = null;
          H.moving = false;
        }
      A.ph = 1;
      A.t1 = A.t;
      toast('Aurore : « Des robots du Dr Vortex attaquent le port! Gardiens, montrez-leur! »', 4000);
      for (const H of HQ.heroes) {
        if (H.d.id === 'ombre') continue;
        H.aim = null;
        startPower(H, true);
      }
    }
  } else if (A.ph === 1 && A.t - A.t1 > 4.6) {
    A.ph = 3;
    A.t3 = A.t;
    endAlertLights();
    toast('Aurore : « Robots neutralisés. Beau travail, l’équipe! »', 3500);
    if (inside) [523, 659, 784, 1047].forEach((n, k) => tone(n, 0.3, k * 0.14, 'triangle', 0.08));
  } else if (A.ph === 3 && A.t - A.t3 > 2.5) {
    A.ph = 4;
    for (const H of HQ.heroes) {
      const id = H.d.id;
      stopPower(H);
      if (id === 'aurore') continue;
      if (id === 'zephyr') {
        /* Zéphyr retourne sur son ovale au point le plus proche, puis reprend ses tours */
        const x = H.g.position.x - HQ.ox - TABLE[0],
          z = H.g.position.z - TABLE[1];
        H.lap = Math.atan2(x / 8.5, z / 8);
        H.path = {
          pts: [[HQ.ox + TABLE[0] + Math.sin(H.lap) * 8.5, TABLE[1] + Math.cos(H.lap) * 8]],
          rot: H.lap + PI / 2,
        };
        continue;
      }
      if (id === 'ombre') {
        H.fx.spots = H.d.blinkTo;
        H.fx.idx = -1;
        startPower(H);
        continue;
      }
      const pts = (VIA[id] || [])
        .slice()
        .reverse()
        .map(([x, z]) => [HQ.ox + x, z]);
      pts.push([H.home.x, H.home.z]);
      H.path = { pts, rot: H.home.rot };
    }
  } else if (A.ph === 4) {
    let all = true;
    for (const H of HQ.heroes) if (H.path && !heroWalk(H, dt, 3.6)) all = false;
    if (all || A.t - A.t3 > 20) {
      for (const H of HQ.heroes) {
        if (H.d.id === 'zephyr' || H.d.id === 'ombre') continue;
        H.g.position.set(H.home.x, 0, H.home.z);
        H.g.rotation.y = H.home.rot;
        H.path = null;
        H.moving = false;
        H.aim = H.target || null;
      }
      HQ.alert = null;
    }
  }
}

/* ---------- boucle ---------- */
export function updateHeroHQ(dt) {
  if (HQ.i < 0) return;
  HQ.t += dt;
  const t = HQ.t,
    P = PV.player.position,
    inside = PV.inside === HQ.i;
  /* dehors : emblème de la tour et Rafale, seulement à moins de ~170 m */
  if (!inside && PV.inside < 0 && Math.abs(P.x - HQ_X) < 170 && Math.abs(P.z - HQ_Z) < 170) {
    HQ.spin.rotation.y = t * 0.6;
    updateFlyer(t);
  }
  if (HQ.alert) updateAlert(dt);
  updateHQGames(dt, inside);
  if (!inside) {
    if (HQ.wasIn) {
      HQ.wasIn = false;
      alertTint(0);
    }
    return;
  }
  HQ.wasIn = true;
  /* héros */
  const auto = !HQ.alert;
  for (const H of HQ.heroes) {
    if (H.d.id === 'zephyr') {
      if (!HQ.alert || (HQ.alert.ph >= 4 && !H.path)) {
        if (H.burst > 0) H.burst -= dt;
        zephyrLap(H, dt);
      }
      if (H.st === 1) updateHero(H, dt, t, false);
      if (H.spot) placeHeroSpot(H, H.spot);
      continue;
    }
    if (H.moving) {
      if (H.cape) H.cape.rotation.x = 0.6;
      continue;
    }
    updateHero(H, dt, t, auto);
    if (H.d.id === 'ombre' && H.spot) placeHeroSpot(H, H.spot);
  }
  /* cibles qui tremblent quand un tir arrive (vers la fin du pouvoir) */
  for (const T of HQ.targets) {
    T.wob = Math.max(0, T.wob - dt * 2);
    T.g.rotation.x = Math.sin(t * 30) * 0.12 * T.wob;
  }
  for (const id of ['volta', 'brasier']) {
    const H = HQ.by[id];
    if (H.st === 1 && H.pt / H.dur > (id === 'volta' ? 0.35 : 0.75) && H.target) {
      const T = HQ.targets.find(q => Math.abs(q.g.position.z - H.target.z) < 0.5);
      if (T) T.wob = 1;
    }
  }
  /* hologramme, portiques, reliques, écran, ADN, champ de force, sacs */
  const Ho = HQ.holo,
    zs = 1 + Ho.zoom * 0.6;
  Ho.hg.rotation.y = t * 0.25;
  Ho.hg.scale.setScalar(zs);
  Ho.globe.rotation.y = -t * 0.5;
  Ho.sats.forEach((s, k) => {
    const a = t * (0.8 + k * 0.3) + k * 2;
    s.position.set(Math.cos(a) * 1.25, 1.9 + Math.sin(a * 1.3) * 0.5, Math.sin(a) * 1.25);
  });
  Ho.alerts.forEach((a, k) => {
    a.visible = !!HQ.alert || k === 0;
    a.position.y = 0.45 + Math.abs(Math.sin(t * 3 + k)) * 0.15;
  });
  HQ.scan.forEach((b, k) => (b.position.y = 1.3 + Math.sin(t * 2 + k) * 1.1));
  for (const R of HQ.relics) {
    R.boost = Math.max(0, R.boost - dt);
    R.r.rotation.y += dt * (0.6 + R.boost * 3);
    R.r.position.y = 1.4 + Math.sin(t * 1.5 + R.r.position.x) * 0.04 + (R.boost > 0 ? 0.1 : 0);
  }
  if (t - HQ.scr.last > 0.33) {
    HQ.scr.last = t;
    drawHQScreen(t);
  }
  HQ.dna.children.forEach(b => {
    const a = t * 2 + b.userData.k * 0.55;
    b.position.z = Math.sin(a) * 0.45 * b.userData.s;
    b.position.x = Math.cos(a) * 0.1 * b.userData.s;
  });
  const C = HQ.cell;
  C.flash = Math.max(0, C.flash - dt);
  C.field.material.opacity = 0.14 + Math.sin(t * 9) * 0.03 + C.flash * 0.4;
  C.field.rotation.y = t * 0.3;
  HQ.bags.forEach((b, k) => (b.rotation.z = Math.sin(t * 1.3 + k) * 0.05));
}
