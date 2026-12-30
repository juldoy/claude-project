import * as THREE from 'three';
import { PV } from '../core/state.js';
import { kaching, noise, tone } from '../audio.js';
import { SKINS, gc, person, walkAnim } from '../characters.js';
import { PI, scene } from '../core/engine.js';
import { M, T, TM, blob, box, checker, chrome, colliders, emit, glassMat, label } from '../core/textures.js';
import { placeBld, plook, shell } from './buildings.js';
import { B, cars, makeWindow, spots } from './city.js';
import { exitTo } from './doors.js';
import { hotelGo } from './hotel.js';
import { buildHospFloors } from './hospitalFloors.js';
import { panel } from './casino.js';
import { setFx } from '../player/eat.js';
import { rebuildPlayer, setPose } from '../player/player.js';
import { blocked, toggleCar } from '../physics.js';
import { buy, hud, toast } from '../ui/hud.js';
import { closeMenu } from '../ui/menus.js';
import { makeCar } from '../vehicles/car.js';
import { propSign } from '../world/props.js';

/* ---------- HÔPITAL DE PETITEVILLE : entre la pizzeria et l'école ----------
   Bâtiment de 3 étages (x -82..-52, z 13..29, porte au nord). Chaque étage est un intérieur (comme l'hôtel) relié
   par l'ascenseur : rez-de-chaussée = urgences/accueil/pharmacie, 2e = imagerie/bloc/labo, 3e = maternité/chambres/cafétéria.
   Ambulance conduisible garée sous la marquise des urgences (côté est), avec missions d'appel d'urgence. */
export const HOSP = {
  floors: [],
  blips: [],
  bay: { x: -47.5, z: 19.5 },
  amb: null,
  mission: null,
  saved: 0,
  beepT: 0,
  newBed: null,
  callT: null,
};
export const HP_C = { nurse: 0x4fc3f7, scrubs: 0x2e8b74, coat: 0xffffff, steel: 0x90a4ae };

/* ---------- petits modèles réutilisés aux 3 étages ---------- */
/* vitre intérieure claire (glassMat paraît noire vue de haut, à l'intérieur) */
let hpGlassM = null;
export function hpGlass() {
  return (hpGlassM ||= new THREE.MeshStandardMaterial({
    color: 0xd6eef7,
    roughness: 0.1,
    metalness: 0,
    transparent: true,
    opacity: 0.28,
    depthWrite: false,
  }));
}
/* lit d'hôpital (tête vers -z), dessus du matelas à 0,73 m ; renvoie la position « couché » (pieds) :
   y = matelas + 0,13 pour que le dos repose SUR le matelas (avant : le corps s'enfonçait à moitié) */
export function hpBed(S, x, z, blanket = 0x81d4fa) {
  const { f } = S;
  f(0.95, 0.5, 2.1, 0xcfd8dc, x, z, 0.05, true);
  for (const sx of [-0.4, 0.4]) for (const sz of [-0.9, 0.9]) f(0.08, 0.06, 0.08, 0x37474f, x + sx, z + sz, 0, false);
  f(0.9, 0.18, 2.0, 0xffffff, x, z, 0.55, false, { shadow: false });
  f(0.6, 0.1, 0.36, 0xffffff, x, z - 0.76, 0.73, false, { shadow: false });
  f(0.92, 0.03, 0.75, blanket, x, z + 0.62, 0.735, false, { shadow: false });
  f(0.95, 0.62, 0.06, 0xb0bec5, x, z - 1.05, 0.45, false);
  f(0.95, 0.35, 0.06, 0xb0bec5, x, z + 1.05, 0.45, false);
  for (const sx of [-0.49, 0.49]) f(0.03, 0.05, 0.9, 0x9e9e9e, x + sx, z - 0.2, 0.95, false, { shadow: false });
  return { x, z: z + 0.95, y: 0.86 };
}
/* moniteur cardiaque sur pied : la trace verte défile, avec un pic à chaque battement */
export function hpMonitor(S, x, z, ry = 0, y = 1.25) {
  const { f, ox, oz } = S;
  f(0.08, y, 0.08, 0x78909c, x, z, 0, false);
  const g = new THREE.Group();
  g.position.set(ox + x, y, oz + z);
  g.rotation.y = ry;
  scene.add(g);
  const sc = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.42, 0.08), M(0x263238, 0.5));
  sc.position.y = 0.2;
  g.add(sc);
  const scr = new THREE.Mesh(new THREE.PlaneGeometry(0.48, 0.32), M(0x06140d, 0.4));
  scr.position.set(0, 0.2, 0.041);
  g.add(scr);
  const line = new THREE.Mesh(new THREE.PlaneGeometry(0.46, 0.008), emit(0x1b5e20));
  line.position.set(0, 0.16, 0.043);
  g.add(line);
  const bl = new THREE.Mesh(
    gc('hpblip', () => new THREE.PlaneGeometry(0.03, 0.03)),
    emit(0x69f0ae),
  );
  bl.position.set(0, 0.16, 0.045);
  bl.userData.blip = 1;
  g.add(bl);
  const num = new THREE.Mesh(
    gc('hpnum', () => new THREE.PlaneGeometry(0.1, 0.06)),
    emit(0xffeb3b),
  );
  num.position.set(0.17, 0.3, 0.044);
  g.add(num);
  HOSP.blips.push({ m: bl, ph: Math.random() * 3, w: S.where, x: ox + x, z: oz + z });
  return g;
}
/* support à soluté */
export function hpIV(S, x, z) {
  const { f, ox, oz } = S;
  f(0.05, 1.9, 0.05, 0xb0bec5, x, z, 0, false);
  f(0.4, 0.03, 0.4, 0x78909c, x, z, 0.02, false, { shadow: false });
  const bag = new THREE.Mesh(
    gc('hpbag', () => new THREE.BoxGeometry(0.16, 0.24, 0.05)),
    M(0xe1f5fe, 0.2),
  );
  bag.position.set(ox + x + 0.1, 1.75, oz + z);
  scene.add(bag);
}
/* PNJ assis (siège à la hauteur sh) ou couché sur un lit (L = retour de hpBed) */
export function hpSitNpc(p, sh) {
  p.position.y = sh - 0.8 * p.userData.hs;
  p.userData.legs.forEach(l => (l.rotation.x = -PI / 2));
  p.userData.arms.forEach(a => (a.rotation.x = -0.35));
  return p;
}
export function hpLieNpc(S, L, shirt, fem, o = {}) {
  const k = Math.round(Math.abs(L.x * 7 + L.z * 3));
  const p = person(shirt, 0x90a4ae, SKINS[k % 5], [0x2a1a10, 0x8a5a2b, 0x111111, 0xc9a55a][k % 4], fem, {
    top: 't',
    skirt: false,
    hat: false,
    shades: false,
    ...o,
  });
  p.position.set(S.ox + L.x, L.y, S.oz + L.z);
  p.rotation.set(-PI / 2, 0, 0);
  p.userData.arms[0].rotation.set(0, 0, -0.25);
  p.userData.arms[1].rotation.set(0, 0, 0.25);
  return p;
}
/* chaise de salle d'attente (dossier derrière, face à rot) ; renvoie la position de relève */
export function hpChair(S, x, z, rot, c = 0x1e88e5) {
  const { f } = S,
    bx = -Math.sin(rot),
    bz = -Math.cos(rot);
  f(0.5, 0.42, 0.5, 0x455a64, x, z, 0, true);
  f(0.5, 0.07, 0.5, c, x, z, 0.42, false, { shadow: false });
  f(
    Math.abs(bz) > 0.5 ? 0.5 : 0.06,
    0.52,
    Math.abs(bz) > 0.5 ? 0.06 : 0.5,
    c,
    x + bx * 0.24,
    z + bz * 0.24,
    0.47,
    false,
  );
  return [x - bx * 0.85, z - bz * 0.85];
}
/* personnel soignant */
export function hpStaff(S, x, z, rot, kind = 'nurse', fem = true) {
  const o = { skirt: false, hat: false, shades: false, chain: false, beard: false };
  if (kind === 'doctor') return S.npc(x, z, rot, { ...o, top: 'jacket' }, fem, HP_C.coat, 0x37474f);
  if (kind === 'surgeon') return S.npc(x, z, rot, { ...o, top: 't', hat: true }, fem, HP_C.scrubs, HP_C.scrubs);
  return S.npc(x, z, rot, { ...o, top: 't' }, fem, HP_C.nurse, HP_C.nurse);
}
/* petit comptoir de vente générique : items = [nom, prix, détail, objet tenu?, après?] */
export function hpShop(title, items) {
  panel(
    title + ' · ' + PV.money + ' $',
    '<div class="gbtns">' +
      items
        .map((it, i) => `<button data-a="${i}"><b>${it[0]}</b><span>${it[1]} $</span><small>${it[2]}</small></button>`)
        .join('') +
      '</div>',
    a => {
      const it = items[+a];
      if (!it) return;
      if (PV.money < it[1]) return toast("Pas assez d'argent. Ramasse des liasses d'argent!");
      closeMenu();
      buy(it[1], it[0] + '!', it[3] || null);
      if (it[4]) it[4]();
    },
  );
}
/* ascenseur commun aux 3 étages */
export function hpLift() {
  panel(
    "Ascenseur de l'hôpital",
    '<div class="gbtns">' +
      [
        ['0', 'Rez-de-chaussée · urgences, accueil, pharmacie'],
        ['1', '2e étage · imagerie, IRM, bloc opératoire, labo'],
        ['2', '3e étage · maternité, chambres, cafétéria'],
      ]
        .map(([k, n]) => `<button data-a="${k}"><b>${n}</b></button>`)
        .join('') +
      '</div>',
    a => {
      closeMenu();
      tone(988, 0.15, 0, 'sine', 0.1);
      tone(784, 0.3, 0.18, 'sine', 0.1);
      const fi = HOSP.floors[+a];
      if (fi == null) return;
      if (+a === 0) hotelGo(fi, 0, -8.1, 0);
      else hotelGo(fi, 0, B[fi].D / 2 - 2, PI);
      toast(['Rez-de-chaussée', '2e étage', '3e étage'][+a]);
    },
  );
}
/* ---------- extérieur ---------- */
function buildFacade(g, w, d) {
  const P = { parent: g },
    H = 11.4,
    wall = TM(T.paint(0xf2f4f5), 'pwhosp');
  box(w, H, d, 0, 0, 0, 0, { ...P, mat: wall, ts: 3 });
  box(w + 0.5, 0.5, d + 0.5, 0x546e7a, 0, H, 0, P);
  box(w + 0.3, 0.6, d + 0.3, 0xcfd8dc, 0, 0, 0, { ...P, shadow: false });
  /* bandes d'étage bleues */
  for (const y of [3.75, 7.55]) box(w + 0.12, 0.28, d + 0.12, 0x1565c0, 0, y, 0, { ...P, shadow: false });
  /* fenêtres : façade (nord), arrière (sud, vue sur la plage) et côtés */
  for (const [fy, row] of [
    [1.6, 0],
    [5.4, 1],
    [9.2, 2],
  ])
    for (let x = -12.6; x <= 12.7; x += 3.15) {
      if (row === 0 && Math.abs(x) < 4) continue;
      for (const s of [1, -1]) {
        const wn = makeWindow(1.7, 1.5, null);
        wn.position.set(x, fy, s * (d / 2 + 0.01));
        if (s < 0) wn.rotation.y = PI;
        g.add(wn);
      }
    }
  for (const fy of [5.4, 9.2])
    for (const z of [-4, 0, 4])
      for (const s of [1, -1]) {
        const wn = makeWindow(1.5, 1.4, null);
        wn.position.set(s * (w / 2 + 0.01), fy, z);
        wn.rotation.y = (s * PI) / 2;
        g.add(wn);
      }
  /* entrée principale : portes coulissantes vitrées et marquise */
  const F = d / 2;
  /* cadre et vitres bien devant le socle (face à F + 0,15) : avant, la vitre était à 1 cm du socle et scintillait */
  box(4.4, 3, 0.2, 0x37474f, 0, 0, F + 0.08, P);
  for (const x of [-1.05, 1.05]) box(2, 2.75, 0.04, 0, x, 0.05, F + 0.21, { ...P, mat: glassMat });
  box(0.08, 2.8, 0.06, 0x90a4ae, 0, 0, F + 0.255, P);
  box(8, 0.32, 3.6, 0xeceff1, 0, 3.15, F + 1.8, P);
  box(8.1, 0.1, 3.7, 0x1565c0, 0, 3.08, F + 1.8, { ...P, shadow: false });
  for (const x of [-3.7, 3.7]) box(0.22, 3.15, 0.22, 0xeceff1, x, 0, F + 3.4, P);
  {
    const l = label('ENTRÉE PRINCIPALE', '#1565c0', '#ffffff', 3.4, 0.5, g);
    l.position.set(0, 3.3, F + 3.72);
  }
  /* grande enseigne et croix rouges en haut */
  {
    const l = label('HÔPITAL DE PETITEVILLE', '#ffffff', '#1565c0', 11, 1.3, g);
    l.position.set(0, 10.3, F + 0.08);
  }
  for (const x of [-8.6, 8.6]) {
    box(1.6, 1.6, 0.1, 0xffffff, x, 9.55, F + 0.04, P);
    box(1.2, 0.36, 0.12, 0, x, 10.17, F + 0.12, { ...P, mat: emit(0xe53935), shadow: false });
    box(0.36, 1.2, 0.12, 0, x, 9.75, F + 0.12, { ...P, mat: emit(0xe53935), shadow: false });
  }
  /* côté est (local x = -w/2) : entrée des ambulances, enseigne URGENCE */
  /* entrée des ambulances : la vitre était exactement dans la face du socle (scintillement) */
  box(0.2, 2.9, 3.4, 0x37474f, -w / 2 - 0.08, 0, -1.5, P);
  for (const z of [-2.35, -0.65]) box(0.04, 2.7, 1.6, 0, -w / 2 - 0.21, 0.05, z, { ...P, mat: glassMat });
  box(0.06, 2.8, 0.08, 0x90a4ae, -w / 2 - 0.255, 0, -1.5, P);
  {
    const l = label('URGENCE', '#c62828', '#ffffff', 4.2, 0.9, g);
    l.position.set(-w / 2 - 0.3, 3.4, -1.5);
    l.rotation.y = -PI / 2;
  }
  /* toit : appareils de ventilation et cabanon d'ascenseur */
  box(3.2, 1.6, 2.6, 0xb0bec5, 6, H + 0.5, -2, P);
  box(2.2, 1.2, 2.2, 0x90a4ae, -7, H + 0.5, 3, P);
  box(3.6, 2.4, 3, 0xe0e0e0, 0, H + 0.49, -3.5, P);
  for (const x of [-11, -9.6]) {
    const fan = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 0.5, 14), M(0x78909c, 0.4, 0.5));
    fan.position.set(x, H + 0.75, -5);
    g.add(fan);
  }
}
function buildGrounds() {
  const cm = TM(T.concrete(), 'cc'),
    { x: bx, z: bz } = HOSP.bay;
  /* parvis devant l'entrée et allée */
  /* parvis en 3 morceaux autour de la dalle de la porte (pas de surfaces superposées) */
  for (const [x, w, z, d] of [
    [-71.1, 5.8, 10, 6],
    [-62.9, 5.8, 10, 6],
    [-67, 2.4, 8.45, 2.9],
  ])
    box(w, 0.03, d, 0, x, 0, z, { mat: cm, ts: 3, shadow: false });
  /* aire des ambulances : asphalte, lignes jaunes, marquise */
  const am = TM(T.asphalt(), 'asph', { roughness: 0.95 });
  box(9.2, 0.025, 21, 0, bx, 0, 17.5, { mat: am, ts: 4, shadow: false });
  for (const sx of [-2.1, 2.1]) box(0.14, 0.01, 7.5, 0xf2cc3a, bx + sx, 0.07, bz, { shadow: false });
  box(4.3, 0.01, 0.14, 0xf2cc3a, bx, 0.07, bz + 3.75, { shadow: false });
  {
    const l = label('AMBULANCES SEULEMENT', '#f2cc3a', '#1b1b1b', 3.6, 0.6);
    l.rotation.x = -PI / 2;
    l.position.set(bx, 0.1, bz - 4.8);
  }
  box(8.6, 0.3, 10.5, 0xeceff1, -47.6, 4.6, 19, {});
  box(8.7, 0.12, 10.6, 0xc62828, -47.6, 4.53, 19, { shadow: false });
  for (const z of [14.2, 23.8]) box(0.26, 4.6, 0.26, 0xeceff1, -43.6, 0, z, { col: true });
  {
    const l = label('URGENCE · EMERGENCY', '#c62828', '#ffffff', 5, 0.7);
    l.position.set(-43.12, 4.4, 19);
    l.rotation.y = PI / 2;
  }
  /* pancarte de rue (revole si une auto la frappe) */
  {
    const l = label('HÔPITAL · URGENCE', '#1565c0', '#ffffff', 3.4, 0.7);
    l.position.set(-55, 2.4, 8.1);
    const p1 = box(0.1, 2.2, 0.1, 0x9e9e9e, -56.4, 0, 8.05);
    const p2 = box(0.1, 2.2, 0.1, 0x9e9e9e, -53.6, 0, 8.05);
    propSign([l, p1, p2], [p1, p2]);
  }
  /* bancs du parvis (assoyables) et jardinières */
  for (const x of [-74.5, -59.5]) {
    box(2.2, 0.08, 0.55, 0, x, 0.45, 9.0, { mat: TM(T.wood(0x9c7a55), 'wdp'), ts: 2 });
    box(2.2, 0.5, 0.08, 0x8d6e4a, x, 0.5, 9.25, {});
    for (const s of [-0.95, 0.95]) box(0.1, 0.45, 0.5, 0x424242, x + s, 0, 9.0, {});
    colliders.push({ x0: x - 1.1, x1: x + 1.1, z0: 8.7, z1: 9.3, h: 0.53 });
    for (const s of [-0.5, 0.5])
      spots.push({
        x: x + s,
        z: 8.2,
        r: 0.8,
        where: -1,
        label: "S'asseoir sur le banc",
        act: () => setPose('sit', x + s, 9.0, PI, 'chair', [x + s, 8.1], 0.53),
      });
  }
  for (const x of [-79.5, -54.5]) {
    box(1.4, 0.6, 1.4, 0x8d8d8d, x, 0, 10.5, { col: true });
    const bu = new THREE.Mesh(blob(0.8), M(0x3f7a33, 0.9));
    bu.position.set(x, 1.15, 10.5);
    bu.castShadow = true;
    scene.add(bu);
  }
}

/* ---------- ambulance et missions ---------- */
const CALLS = [
  [-20, 7.6],
  [22, -7.6],
  [-6.6, -30],
  [6.6, -60],
  [40, 7.6],
  [-50, -7.6],
  [0, 42],
  [-110, 7.2],
  [90, 7.2],
  [125, 2],
  [-140, -6.8],
  [6.6, -110],
  [-6.6, -75],
  [60, -7.6],
];
function buildAmbulance() {
  const k = makeCar(0xffffff, 'ambulance');
  const { x, z } = HOSP.bay;
  k.position.set(x, 0, z);
  k.rotation.y = k.userData.h = PI;
  k.userData.spawn = [x, z, PI];
  cars.push(k);
  HOSP.amb = k;
  /* patient et témoin d'un appel (cachés hors mission) */
  const pt = person(0xff7043, 0x1f3a5f, SKINS[2], 0x3b2a1a, false, { top: 't', hat: false, shades: false });
  pt.position.set(x - 2, 0.12, z + 6);
  pt.rotation.set(-PI / 2, 0, 0);
  pt.visible = false;
  const wt = person(0x8e24aa, 0x2c3e50, SKINS[0], 0x8a5a2b, true, { top: 'jacket', skirt: false });
  wt.position.set(x - 3, 0, z + 6);
  wt.visible = false;
  const bc = new THREE.Mesh(
    new THREE.CylinderGeometry(0.7, 0.7, 26, 16, 1, true),
    new THREE.MeshBasicMaterial({ color: 0xff1744, transparent: true, opacity: 0.28, depthWrite: false }),
  );
  bc.position.set(x, 13, z + 6);
  bc.visible = false;
  bc.userData.noGrid = 1;
  scene.add(bc);
  HOSP.call = { pt, wt, bc };
}
function nearXZ(o, x, z, r) {
  return Math.hypot(o.position.x - x, o.position.z - z) < r;
}
/* ambulance conduite par le joueur */
function inAmb() {
  return PV.driving && PV.car === HOSP.amb;
}
/* embarquer/déposer se font tout seuls (plus de bouton qui remplaçait « Sortir de l'ambulance » et
   plus besoin de viser 8 m pile) : il suffit de ralentir près du patient, puis devant les urgences */
function ambTick() {
  const k = HOSP.amb,
    m = HOSP.mission,
    slow = Math.abs(k.userData.vf || 0) < 4,
    { x: bx, z: bz } = HOSP.bay;
  if (!m) {
    /* appel automatique quelques secondes après être monté dans l'ambulance (ou après un dépôt) */
    if (!inAmb()) HOSP.callT = null;
    else if (HOSP.callT == null) HOSP.callT = PV.t + 3;
    else if (PV.t > HOSP.callT) {
      HOSP.callT = null;
      startCall();
    }
    return;
  }
  const pp = PV.player.position,
    onFootNear =
      !m.aboard && !PV.driving && PV.inside < 0 && Math.hypot(pp.x - m.x, pp.z - m.z) < 30 && nearXZ(k, m.x, m.z, 25);
  if (!m.aboard) {
    if (inAmb() && slow && nearXZ(k, m.x, m.z, 12)) loadPatient();
    else if (onFootNear && Math.hypot(pp.x - m.x, pp.z - m.z) < 4) {
      m.foot = true;
      loadPatient();
    }
  } else if (slow && nearXZ(k, bx, bz, 12) && (inAmb() || !PV.driving)) return dropPatient();
  /* quitter l'ambulance arrête la mission (demande de Jul), sauf pour aller chercher le patient à pied tout près
     (et revenir à l'ambulance garée à côté) */
  if (inAmb()) m.foot = false;
  const backToAmb = m.aboard && m.foot && !PV.driving && PV.inside < 0 && nearXZ(k, pp.x, pp.z, 30);
  if (!inAmb() && !onFootNear && !backToAmb) cancelCall();
}
function cancelCall() {
  const C = HOSP.call;
  HOSP.mission = null;
  HOSP.callT = null;
  C.pt.visible = C.wt.visible = C.bc.visible = false;
  C.wt.userData.arms[1].rotation.set(0, 0, 0.08);
  toast("Mission d'ambulance terminée : tu as quitté l'ambulance.");
}
function startCall() {
  const pool = CALLS.filter(([x, z]) => !blocked(x, z, 0.8, null) && Math.hypot(x - HOSP.bay.x, z - HOSP.bay.z) > 30);
  const [x, z] = pool[Math.floor(Math.random() * pool.length)] || CALLS[0];
  HOSP.mission = { x, z, t0: PV.t, aboard: false, nextT: PV.t + 3 };
  const C = HOSP.call;
  C.pt.position.set(x, 0.12, z);
  C.pt.rotation.set(-PI / 2, 0, Math.random() * 6);
  C.wt.position.set(x + 1.1, 0, z + 0.4);
  C.wt.rotation.y = Math.random() * 6;
  C.bc.position.set(x, 13, z);
  C.pt.visible = C.wt.visible = C.bc.visible = true;
  tone(880, 0.2, 0, 'square', 0.05);
  tone(660, 0.2, 0.25, 'square', 0.05);
  toast("Appel 911 : quelqu'un est blessé " + where(x, z) + '! Suis le faisceau rouge et ralentis près du patient.');
}
function where(x, z) {
  const p = PV.driving ? PV.car.position : PV.player.position,
    dx = x - p.x,
    dz = z - p.z,
    d = Math.round(Math.hypot(dx, dz)),
    a = Math.atan2(dx, -dz),
    dirs = ['au nord', 'au nord-est', "à l'est", 'au sud-est', 'au sud', 'au sud-ouest', "à l'ouest", 'au nord-ouest'];
  return 'à ' + d + ' m ' + dirs[(Math.round(a / (PI / 4)) + 8) % 8];
}
function loadPatient() {
  const m = HOSP.mission,
    C = HOSP.call;
  m.aboard = true;
  C.pt.visible = C.bc.visible = false;
  C.wt.userData.arms[1].rotation.set(-2.6, 0, 0.2);
  noise(0.3, 900, 0.12);
  toast("Patient à bord, sur la civière! Vite à l'urgence de l'hôpital (ralentis devant l'entrée).");
}
function dropPatient() {
  const m = HOSP.mission,
    dt = PV.t - m.t0,
    pay = 20 + (dt < 70 ? 15 : dt < 120 ? 5 : 0);
  HOSP.mission = null;
  HOSP.callT = PV.t + 10;
  HOSP.call.wt.visible = false;
  HOSP.call.wt.userData.arms[1].rotation.set(0, 0, 0.08);
  HOSP.saved++;
  PV.money += pay;
  hud();
  kaching();
  if (HOSP.newBed) HOSP.newBed.visible = true;
  toast(
    'Patient confié aux urgences en ' +
      Math.round(dt) +
      ' s : +' +
      pay +
      ' $ · ' +
      HOSP.saved +
      (HOSP.saved > 1 ? ' vies sauvées' : ' vie sauvée'),
  );
}
function hpDriveAmb() {
  const k = HOSP.amb;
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

/* ---------- rez-de-chaussée : accueil, attente, urgences, examen, pharmacie ---------- */
function buildGround(i) {
  const W = 32,
    D = 20,
    h = 3.6;
  const S = shell(i, W, D, 0xf4f8fa, checker('#eceff1', '#dfe6ea'), h);
  S.where = i;
  const { f, spot, npc, anim } = S,
    ox = S.ox,
    oz = S.oz;
  /* bande murale bleue */
  f(W, 0.12, 0.02, 0x1565c0, 0, -D / 2 + 0.01, 1.0, false, { shadow: false });
  /* ascenseur (mur du fond) */
  f(2.6, 3, 0.3, 0xb0bec5, 0, -D / 2 + 0.15, 0, true);
  for (const x of [-0.52, 0.52]) f(1, 2.3, 0.05, 0x90a4ae, x, -D / 2 + 0.32, 0, false);
  {
    const l = label('ASCENSEUR · ÉTAGES 2-3', '#263238', '#ffffff', 3.2, 0.42);
    l.position.set(ox, 2.65, oz - D / 2 + 0.33);
  }
  spot(0, -8.5, "Prendre l'ascenseur", hpLift, 1.3);
  /* ----- accueil ----- */
  f(5, 1.1, 0.9, 0x1565c0, 0, 4.2, 0, true);
  f(5.3, 0.06, 1.1, 0xeceff1, 0, 4.2, 1.1, false);
  for (const x of [-1.2, 1.2]) {
    f(0.5, 0.34, 0.04, 0x111111, x, 3.95, 1.16, false);
    f(0.08, 0.06, 0.08, 0x424242, x, 3.97, 1.1, false);
  }
  {
    const l = label('ACCUEIL · TRIAGE', '#1565c0', '#ffffff', 3, 0.5);
    l.position.set(ox, 2.9, oz + 4.2);
  }
  hpStaff(S, -0.9, 3.2, 0, 'nurse', true);
  hpStaff(S, 1.1, 3.25, 0.3, 'nurse', false);
  let ticket = 40;
  spot(
    0,
    5.4,
    "S'inscrire à l'accueil",
    () => {
      ticket++;
      const n = ticket;
      tone(660, 0.12, 0, 'sine', 0.08);
      toast('Ton numéro : ' + n + '. Assieds-toi dans la salle d\u2019attente, on va t\u2019appeler.');
      setTimeout(() => {
        tone(784, 0.25, 0, 'sine', 0.09);
        tone(523, 0.4, 0.28, 'sine', 0.09);
        toast('« Numéro ' + n + ", salle d'examen, s'il vous plaît! »");
      }, 7000);
    },
    1.4,
  );
  /* ----- salle d'attente : chaises face à la télé, plantes, magazines ----- */
  const TV = (() => {
    const m = new THREE.MeshStandardMaterial({ color: 0x050505, roughness: 0.3 });
    const sc = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 0.9), m);
    sc.position.set(ox - 15.78, 1.95, oz + 4.2);
    sc.rotation.y = PI / 2;
    scene.add(sc);
    return { tv: m, mesh: sc };
  })();
  f(0.08, 1.05, 1.75, 0x111111, -15.84, 4.2, 1.42, false);
  const occupied = { '0,1': 1, '0,4': 1, '1,0': 1, '1,3': 1, '1,5': 1 };
  for (let r = 0; r < 2; r++)
    for (let k = 0; k < 6; k++) {
      const x = -10.4 - r * 2.3,
        z = 2.3 + k * 0.75,
        bk = hpChair(S, x, z, -PI / 2);
      if (occupied[r + ',' + k]) {
        const fem = (r + k) % 2 === 0;
        const p = npc(
          x,
          z,
          -PI / 2,
          { skirt: false, shades: false },
          fem,
          [0xe53935, 0x43a047, 0x8e24aa, 0xfdd835, 0x00897b][(r * 3 + k) % 5],
          [0x1f3a5f, 0x5d4037, 0x2c3e50][k % 3],
        );
        hpSitNpc(p, 0.49);
        if (r === 1 && k === 3) {
          /* il tousse de temps en temps */
          anim(() => {
            const c = (PV.t * 0.5) % 4;
            p.userData.arms[1].rotation.x = c < 0.8 ? -2.1 : -0.35;
          });
        }
        continue;
      }
      spot(
        x - 0.3,
        z,
        "S'asseoir · télé",
        () => {
          setPose('sit', ox + x, oz + z, -PI / 2, 'tv', [ox + bk[0], oz + bk[1]], 0.49);
          PV.tvOn = TV;
        },
        0.55,
      );
    }
  f(0.6, 0.45, 1.4, 0x8d6e63, -14.6, 8.6, 0, true);
  for (let k = 0; k < 3; k++)
    f(0.28, 0.02, 0.38, [0xe53935, 0x1e88e5, 0xfdd835][k], -14.6, 8.1 + k * 0.45, 0.47, false, { shadow: false });
  for (const [x, z] of [
    [-15.3, 9.3],
    [-7.2, 9.3],
  ]) {
    f(0.6, 0.5, 0.6, 0xd7ccc8, x, z, 0, true);
    const pl = new THREE.Mesh(blob(0.55), M(0x3f7a33, 0.9));
    pl.position.set(ox + x, 1.05, oz + z);
    scene.add(pl);
  }
  /* ----- distributrices ----- */
  f(0.9, 1.9, 0.85, 0xc62828, -15.45, -0.9, 0, true);
  f(0.05, 1.2, 0.6, 0, -15.0, -0.95, 0.55, false, { mat: hpGlass() });
  for (let y = 0; y < 4; y++)
    for (let z = 0; z < 3; z++)
      f(
        0.1,
        0.16,
        0.12,
        [0xfdd835, 0x43a047, 0x1e88e5, 0xff7043][(y + z) % 4],
        -15.15,
        -1.15 + z * 0.22,
        0.65 + y * 0.28,
        false,
        {
          shadow: false,
        },
      );
  spot(
    -14.3,
    -0.9,
    'Distributrice',
    () =>
      hpShop('Distributrice', [
        ['Chips', 2, 'Saveur ketchup', 'chips'],
        ['Liqueur', 2, 'Bien froide', 'soda'],
        ["Bouteille d'eau", 1, "L'hydratation avant tout", 'water'],
        ['Barre de chocolat', 2, 'Petite douceur', 'choco'],
      ]),
    1,
  );
  f(0.7, 1.7, 0.6, 0x3e2723, -15.5, 0.6, 0, true);
  f(0.05, 0.35, 0.4, 0, -15.14, 0.6, 1.1, false, { mat: emit(0xffb74d), shadow: false });
  spot(
    -14.4,
    0.6,
    'Machine à café',
    () =>
      hpShop('Machine à café', [
        ['Café filtre', 2, 'Turbo café 15 s', 'cafe'],
        ['Chocolat chaud', 2, 'Doux et réconfortant', 'choco'],
      ]),
    0.9,
  );
  /* ----- pharmacie (coin nord-ouest) ----- */
  f(6.4, 2.3, 0.3, 0xeceff1, -12.4, -9.82, 0, true);
  for (let y = 0; y < 4; y++) {
    f(6.2, 0.04, 0.4, 0xb0bec5, -12.4, -9.62, 0.35 + y * 0.5, false, { shadow: false });
    for (let x = 0; x < 14; x++)
      f(
        0.22,
        0.24,
        0.18,
        [0xffffff, 0xef5350, 0x42a5f5, 0x66bb6a, 0xffca28][(x * 3 + y) % 5],
        -15.3 + x * 0.44,
        -9.55,
        0.39 + y * 0.5,
        false,
        { shadow: false },
      );
  }
  f(5, 1.05, 0.7, 0x26a69a, -12.4, -6.6, 0, true);
  f(5.2, 0.05, 0.85, 0xf5f5f5, -12.4, -6.6, 1.05, false);
  {
    const l = label('PHARMACIE', '#00897b', '#ffffff', 3, 0.55);
    l.position.set(ox - 12.4, 2.75, oz - 6.6);
    f(0.5, 0.16, 0.06, 0, -10.3, -6.6, 2.9, false, { mat: emit(0x00e676), shadow: false });
    f(0.16, 0.5, 0.06, 0, -10.3, -6.6, 2.73, false, { mat: emit(0x00e676), shadow: false });
  }
  hpStaff(S, -12.4, -7.6, 0, 'doctor', false);
  spot(
    -12.4,
    -5.6,
    'Pharmacie',
    () =>
      hpShop('Pharmacie', [
        ['Sirop contre la toux', 4, 'Goût cerise'],
        ['Vitamines', 6, 'Super forme 40 s', null, () => setFx(1.35, 40, 'Vitamines')],
        ['Pansements', 2, 'Avec des dinosaures'],
        ['Pastilles à la menthe', 1, 'Haleine fraîche'],
        ['Crème solaire', 5, 'Pour la plage juste à côté'],
      ]),
    1.3,
  );
  /* ----- boxes d'urgence (côté est) : lits, rideaux, moniteurs ----- */
  for (const X of [4, 8, 12]) f(0.1, 2.4, 5.78, 0xcfd8dc, X, -7.1, 0, true);
  for (let b = 0; b < 3; b++) {
    const cx = 6 + b * 4;
    f(4, 0.04, 0.04, 0, cx, -4.25, 2.4, false, { mat: chrome, shadow: false });
    f(1.5, 2.1, 0.04, [0x80cbc4, 0x90caf9, 0xce93d8][b], cx - 1.2, -4.25, 0.3, false, { shadow: false });
    {
      const l = label('BOX ' + (b + 1), '#37474f', '#ffffff', 1.2, 0.36);
      l.position.set(ox + cx, 2.7, oz - 4.22);
    }
    const L = hpBed(S, cx, -7.6, [0x81d4fa, 0xa5d6a7, 0xffcc80][b]);
    hpMonitor(S, cx + 0.95, -9.3, 0);
    hpIV(S, cx - 0.85, -9.1);
    f(0.5, 0.6, 0.4, 0xeceff1, cx + 1.4, -6.2, 0, true);
    if (b === 0) {
      /* patient amené par l'ambulance (apparaît après la 1re mission) */
      HOSP.newBed = hpLieNpc(S, L, 0xff7043, false);
      HOSP.newBed.visible = false;
      spot(cx, -5.0, 'Parler au patient', () => {
        if (!HOSP.saved) return toast('Box libre : les ambulanciers y amènent les patients.');
        toast(
          ['Merci de m’avoir amené si vite!', 'Tu conduis bien l’ambulance!', 'Ça va mieux, merci!'][HOSP.saved % 3],
        );
      });
    } else if (b === 1) {
      hpLieNpc(S, L, 0xfff59d, true);
      const nr = hpStaff(S, cx + 0.9, -7.4, -PI / 2, 'nurse', true);
      anim(() => {
        const c = Math.sin(PV.t * 1.1);
        nr.userData.arms[1].rotation.set(-0.9 - 0.25 * c, 0, 0.1);
        nr.userData.arms[0].rotation.set(-0.5, 0, -0.1);
      });
      spot(cx, -5.0, 'Rassurer la patiente', () => toast('« Merci, ça fait du bien de jaser un peu. »'), 1);
    } else {
      spot(
        cx,
        -5.0,
        'Se coucher sur la civière',
        () => setPose('lie', ox + L.x, oz + L.z, 0, 'hpbed', [ox + cx - 1.2, oz - 5.0], L.y),
        1,
      );
      let told = -1;
      anim(() => {
        const P = PV.pose;
        if (!P || P.extra !== 'hpbed') return (told = -1);
        if (P.t > 2.5 && told < 0) {
          told = 1;
          tone(1000, 0.08, 0, 'sine', 0.05);
          toast("L'infirmière prend ta pression : 120 sur 80, parfait!");
        }
        if (P.t > 7 && told === 1) {
          told = 2;
          setFx(1.25, 30, 'Requinqué');
          toast('Tu es en pleine forme! Tu peux te lever.');
        }
      });
    }
  }
  /* ----- salle d'examen (consultation avec le médecin) ----- */
  f(8, 3.0, 0.15, 0xe3f2fd, 12, -2, 0, true);
  /* murs de côté un peu plus bas : deux dessus au même niveau qui se chevauchent scintillent */
  f(0.15, 2.98, 2.2, 0xe3f2fd, 8, -0.9, 0, true);
  f(0.15, 2.98, 3.2, 0xe3f2fd, 8, 3.4, 0, true);
  f(0.15, 0.78, 1.6, 0xe3f2fd, 8, 1.0, 2.2, false);
  f(8, 3.0, 0.15, 0xe3f2fd, 12, 5, 0, true);
  {
    const l = label("SALLE D'EXAMEN", '#1565c0', '#ffffff', 2.4, 0.4);
    l.position.set(ox + 7.9, 2.6, oz + 1.0);
    l.rotation.y = -PI / 2;
  }
  f(1.9, 0.8, 0.75, 0xeceff1, 13.6, 1.5, 0, true);
  f(1.85, 0.03, 0.6, 0xffffff, 13.6, 1.5, 0.8, false, { shadow: false });
  f(0.7, 0.18, 0.75, 0xcfd8dc, 14.4, 1.5, 0.8, false);
  f(1.4, 0.75, 0.7, 0x8d6e63, 10.2, -1.3, 0, true);
  f(0.5, 0.34, 0.04, 0x111111, 10.2, -1.45, 0.78, false);
  f(0.7, 0.9, 0.04, 0xffffff, 15.85, -0.6, 1.0, false);
  {
    /* tableau de vision (lettres de plus en plus petites) */
    const cv = document.createElement('canvas');
    cv.width = 256;
    cv.height = 384;
    const g = cv.getContext('2d');
    g.fillStyle = '#fff';
    g.fillRect(0, 0, 256, 384);
    g.fillStyle = '#111';
    g.textAlign = 'center';
    ['E', 'F P', 'T O Z', 'L P E D', 'P E C F D', 'E D F C Z P'].forEach((t, k) => {
      g.font = 'bold ' + (90 - k * 14) + 'px Arial';
      g.fillText(t, 128, 82 + k * 54);
    });
    const ec = new THREE.Mesh(
      new THREE.PlaneGeometry(0.6, 0.9),
      new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(cv) }),
    );
    ec.position.set(ox + 12, 1.55, oz + 4.91);
    ec.rotation.y = PI;
    scene.add(ec);
  }
  spot(
    12,
    3.7,
    'Passer le test de la vue',
    () =>
      toast(
        ['Ligne 6 : E D F C Z P… Vision parfaite, 20/20!', 'Hmm, la dernière ligne est floue : 20/25, pas mal!'][
          Math.floor(Math.random() * 2)
        ],
      ),
    1,
  );
  f(0.5, 0.08, 0.5, 0x9e9e9e, 9.1, 4.2, 0, false);
  f(0.08, 1.2, 0.08, 0x9e9e9e, 9.1, 4.5, 0, false);
  f(0.3, 0.2, 0.06, 0x263238, 9.1, 4.48, 1.2, false);
  spot(
    9.1,
    3.4,
    'Monter sur la balance',
    () => {
      const hs = PV.player.userData.hs || 1,
        kg = Math.round(48 + hs * 22 + (plook.build === 'muscle' ? 12 : plook.build === 'thin' ? -6 : 0));
      tone(1200, 0.1, 0, 'sine', 0.06);
      toast('Tu pèses ' + kg + ' kg et tu mesures ' + (1.6 + hs * 0.14).toFixed(2) + ' m.');
    },
    0.9,
  );
  const doc = hpStaff(S, 10.8, -0.6, PI / 2, 'doctor', true);
  const docHome = [ox + 10.8, oz - 0.6];
  spot(
    12.2,
    1.5,
    'Consulter le médecin',
    () => setPose('sit', ox + 13.3, oz + 1.5, -PI / 2, 'consult', [ox + 12.0, oz + 2.4], 0.83),
    1.1,
  );
  let stage = -1;
  const DIAG = [
    'Diagnostic : en parfaite santé! Mange des légumes.',
    'Diagnostic : un petit rhume. Repose-toi et bois beaucoup d’eau.',
    'Diagnostic : trop de poutine! Mais tout va bien.',
    'Diagnostic : cœur de champion. Continue le sport!',
  ];
  anim(dt => {
    const P = PV.pose,
      A = doc.userData.arms;
    if (P && P.extra === 'consult') {
      const tx = ox + 12.45,
        tz = oz + 1.5,
        d = Math.hypot(tx - doc.position.x, tz - doc.position.z);
      if (d > 0.05) {
        doc.position.x += ((tx - doc.position.x) / d) * Math.min(d, dt * 1.2);
        doc.position.z += ((tz - doc.position.z) / d) * Math.min(d, dt * 1.2);
        doc.rotation.y = Math.atan2(tx - doc.position.x, tz - doc.position.z);
        walkAnim(doc, PV.t * 6, 0.4);
      } else {
        doc.rotation.y = PI / 2;
        walkAnim(doc, 0, 0);
        /* stéthoscope sur la poitrine, puis lampe dans la bouche */
        A[1].rotation.set(P.t < 5 ? -1.35 : -1.6, 0, P.t < 5 ? 0.25 + 0.05 * Math.sin(PV.t * 3) : 0.1);
      }
      const st = P.t < 0.3 ? 0 : P.t < 2.5 ? 1 : P.t < 5 ? 2 : P.t < 7.5 ? 3 : 4;
      if (st !== stage) {
        stage = st;
        if (st === 1) toast("« Bonjour! Je vais t'examiner. »");
        if (st === 2) toast('« Respire profondément… encore… »');
        if (st === 3) toast('« Ouvre la bouche et dis Ahhh! »');
        if (st === 4) {
          setFx(1.3, 30, 'En santé');
          toast(DIAG[Math.floor(Math.random() * DIAG.length)]);
        }
      }
    } else {
      stage = -1;
      const d = Math.hypot(docHome[0] - doc.position.x, docHome[1] - doc.position.z);
      if (d > 0.05) {
        doc.position.x += ((docHome[0] - doc.position.x) / d) * Math.min(d, dt * 1.2);
        doc.position.z += ((docHome[1] - doc.position.z) / d) * Math.min(d, dt * 1.2);
        doc.rotation.y = Math.atan2(docHome[0] - doc.position.x, docHome[1] - doc.position.z);
        walkAnim(doc, PV.t * 6, 0.4);
      } else {
        doc.rotation.y = PI / 2;
        walkAnim(doc, 0, 0);
        A[1].rotation.set(-0.6, 0, 0.1);
      }
    }
  });
  /* ----- sortie des ambulances, civière, vestiaire du personnel, boutique de cadeaux ----- */
  for (const z of [7.0, 8.0]) f(0.06, 2.4, 0.95, 0, 15.92, z, 0, false, { mat: hpGlass() });
  {
    const l = label('AMBULANCES', '#c62828', '#ffffff', 2, 0.4);
    l.position.set(ox + 15.88, 2.7, oz + 7.5);
    l.rotation.y = -PI / 2;
  }
  spot(14.8, 7.5, "Conduire l'ambulance", () => exitTo(i, hpDriveAmb), 1.2);
  {
    const L = hpBed(S, 13.2, 7.6, 0xffffff);
    spot(12.2, 6.2, "S'allonger sur la civière", () =>
      setPose('lie', ox + L.x, oz + L.z, 0, 'sleep', [ox + 12.0, oz + 6.1], L.y),
    );
  }
  f(1.2, 1.9, 0.5, 0x90a4ae, 10.2, 9.5, 0, true);
  for (let k = 0; k < 3; k++) {
    const c = new THREE.Mesh(
      gc('hpcoat', () => new THREE.BoxGeometry(0.32, 0.9, 0.1)),
      M(k ? HP_C.coat : HP_C.nurse, 0.8),
    );
    c.position.set(ox + 9.85 + k * 0.35, 1.3, oz + 9.2);
    scene.add(c);
  }
  spot(
    10.2,
    8.5,
    'Vestiaire du personnel',
    () =>
      panel(
        'Vestiaire du personnel',
        '<div class="gbtns"><button data-a="doc"><b>Sarrau de médecin</b><small>Blanc, avec stéthoscope</small></button>' +
          '<button data-a="nurse"><b>Uniforme d’infirmier(ère)</b><small>Bleu ciel</small></button>' +
          '<button data-a="surg"><b>Habit de chirurgien(ne)</b><small>Vert bloc opératoire</small></button></div>',
        a => {
          closeMenu();
          const base = { uniform: null, skirt: false, hat: null, shoe: 0xf5f5f5 };
          if (a === 'doc') Object.assign(plook, base, { top: 'jacket', shirt: HP_C.coat, pants: 0x37474f });
          else if (a === 'nurse') Object.assign(plook, base, { top: 't', shirt: HP_C.nurse, pants: HP_C.nurse });
          else Object.assign(plook, base, { top: 't', shirt: HP_C.scrubs, pants: HP_C.scrubs });
          rebuildPlayer(true);
          kaching();
          toast(
            a === 'doc'
              ? 'Docteur, on a besoin de vous!'
              : a === 'nurse'
                ? 'Prêt(e) pour ton quart de travail!'
                : 'Direction le bloc opératoire (2e étage)!',
          );
        },
      ),
    1.1,
  );
  f(2.8, 1.0, 0.6, 0xf8bbd0, 5.6, 8.4, 0, true);
  f(3, 0.05, 0.75, 0xffffff, 5.6, 8.4, 1.0, false);
  for (let k = 0; k < 4; k++) {
    const bl = new THREE.Mesh(
      gc('hpball', () => new THREE.SphereGeometry(0.2, 12, 9)),
      M([0xef5350, 0x42a5f5, 0xffee58, 0xab47bc][k], 0.3),
    );
    bl.position.set(ox + 4.6 + k * 0.6, 2.3 + (k % 2) * 0.25, oz + 8.6);
    bl.userData.ball = 1;
    scene.add(bl);
    f(0.01, 1.1, 0.01, 0xeeeeee, 4.6 + k * 0.6, 8.6, 1.05 + (k % 2) * 0.25, false, { shadow: false });
    anim(() => (bl.position.y = 2.3 + (k % 2) * 0.25 + 0.05 * Math.sin(PV.t * 1.3 + k)));
  }
  for (let k = 0; k < 5; k++) {
    const fl = new THREE.Mesh(
      gc('hpflw', () => new THREE.SphereGeometry(0.08, 8, 6)),
      M([0xe91e63, 0xffeb3b, 0xff9800, 0xffffff, 0x9c27b0][k], 0.6),
    );
    fl.position.set(ox + 6.2 + (k % 3) * 0.14, 1.32 + Math.floor(k / 3) * 0.1, oz + 8.35);
    scene.add(fl);
  }
  npc(5.6, 9.1, PI, { skirt: false, top: 'long' }, true, 0xf06292, 0x37474f);
  spot(
    5.6,
    7.4,
    'Boutique de cadeaux',
    () =>
      hpShop('Boutique de cadeaux', [
        ['Bouquet de fleurs', 6, 'Pour un patient'],
        ['Ballon « Prompt rétablissement »', 3, "Rempli d'hélium"],
        ['Toutou ourson', 8, 'Tout doux', 'toutou_ours'],
        ['Carte de souhaits', 2, 'Avec un mot gentil'],
      ]),
    1.2,
  );
  /* médecin qui fait sa ronde dans le corridor */
  const rd = hpStaff(S, 2, -3.2, PI / 2, 'doctor', false);
  anim(() => {
    const u = Math.sin(PV.t * 0.16),
      x = 4.5 + u * 6.5;
    rd.position.set(ox + x, 0, oz - 3.25);
    rd.rotation.y = Math.cos(PV.t * 0.16) > 0 ? PI / 2 : -PI / 2;
    walkAnim(rd, PV.t * 6, 0.4);
  });
  /* panneaux suspendus */
  {
    const l = label('URGENCE · BOX 1-3 →', '#c62828', '#ffffff', 3, 0.42);
    l.position.set(ox + 1.8, 2.85, oz - 1.0);
  }
  return S;
}

/* bips des moniteurs : seulement à l'étage où l'on est, près d'un moniteur */
export function hpBlips(dt) {
  let near = false;
  const p = PV.player.position;
  for (const b of HOSP.blips) {
    if (b.w !== PV.inside) continue;
    const c = (PV.t * 1.1 + b.ph) % 1;
    b.m.position.x = -0.22 + c * 0.44;
    const sp = c > 0.45 && c < 0.53;
    b.m.position.y = 0.16 + (sp ? (c < 0.49 ? (c - 0.45) * 2.5 : (0.53 - c) * 2.5) : 0);
    if (Math.abs(b.x - p.x) < 3 && Math.abs(b.z - p.z) < 3) near = true;
  }
  HOSP.beepT -= dt;
  if (near && HOSP.beepT <= 0) {
    HOSP.beepT = 0.9;
    tone(1046, 0.07, 0, 'sine', 0.025);
  }
}

/* ---------- construction et animation ---------- */
export function buildHospital() {
  const cw = PV.curWhere;
  PV.curWhere = -1;
  const i0 = B.length;
  B.push(
    { n: 'Hôpital de Petiteville', k: 'hopital' },
    { n: 'Hôpital · 2e étage', k: 'hopitalfl', base: i0 },
    { n: 'Hôpital · 3e étage', k: 'hopitalfl', base: i0 },
  );
  HOSP.floors = [i0, i0 + 1, i0 + 2];
  placeBld(i0, -67, 21, PI, 30, 16, buildFacade);
  buildGrounds();
  buildAmbulance();
  buildGround(i0);
  for (const i of [i0 + 1, i0 + 2]) B[i].exitZ = 99;
  buildHospFloors(i0 + 1, i0 + 2);
  PV.curWhere = cw;
  if (window.__PV_TEST) window.__hosp = HOSP;
}
export function updateHospital(dt) {
  if (HOSP.floors.includes(PV.inside)) hpBlips(dt);
  if (!HOSP.amb) return;
  ambTick();
  const m = HOSP.mission;
  if (!m) return;
  if (!m.aboard) {
    /* le témoin fait de grands signes */
    const C = HOSP.call;
    C.wt.userData.arms[1].rotation.set(-2.6 + 0.5 * Math.sin(PV.t * 6), 0, 0.3);
    C.bc.material.opacity = 0.22 + 0.1 * Math.sin(PV.t * 4);
  }
  if (PV.t <= m.nextT || PV.inside >= 0) return;
  if (!inAmb()) return;
  if (!m.aboard) {
    m.nextT = PV.t + 6;
    toast('Patient ' + where(m.x, m.z));
  } else {
    m.nextT = PV.t + 7;
    toast('Urgences : ' + where(HOSP.bay.x, HOSP.bay.z));
  }
}
