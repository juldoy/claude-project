import * as THREE from 'three';
import { PV } from '../core/state.js';
import { noise, tone } from '../audio.js';
import { keys } from '../controls.js';
import { $, FOG, PI, camera, scene } from '../core/engine.js';
import { M, emit, label } from '../core/textures.js';
import { cars } from '../places/city.js';
import { mapLabels } from '../places/zoo.js';
import { blocked } from '../physics.js';
import { hud, toast } from '../ui/hud.js';
import { CARS, makeCar } from './car.js';
import { FLY, buildFlightGrid, gridH, planeSurf } from './plane.js';
import { wk } from './garage.js';

/* ---------- DeLorean volante (style Retour vers le futur 2) ----------
   Une auto normale au sol (type 'delorean' dans CARS, physique de physics.js). Bouton « 🚀 Voler » : les roues se
   replient à plat (disques bleus dessous), l'auto monte et se pilote : joystick = avancer/tourner comme au sol,
   ▲/▼ (ou R/F, Espace/Maj) = monter/descendre. « Atterrir » (bouton d'action) la pose sur un terrain dégagé.
   En vol, physics.js délègue à `userData.air` (flyStep) ; obstacles = grille des hauteurs des avions (`gridH`),
   on ne traverse aucun bâtiment. Au-dessus de 2,2 m, `carCircles` ne retourne rien (pas de collision au sol). */
export const DL = { car: null, f: null, up: 0, dn: 0, ui: '' };
const FMAX = 50, // m/s en vol (180 km/h)
  HOVER = 0.45, // garde au sol en vol stationnaire
  CEIL = 160;

/* profil de la DMC-12 : capot bas en coin, toit plat à 1,14 m, arrière fuyant à persiennes */
function deloreanSpec() {
  CARS.delorean = {
    n: 'DeLorean',
    max: 30,
    acc: 14,
    L: 4.25,
    W: 1.99,
    wr: 0.3,
    wz: 1.22,
    top: [
      [2.1, 0.36],
      [2.16, 0.6],
      [2.02, 0.72],
      [1.0, 0.86],
      [-1.95, 0.92],
      [-2.12, 0.88],
      [-2.15, 0.48],
    ],
    cab: [
      [0.98, 0.86],
      [0.15, 1.14],
      [-0.5, 1.14],
      [-1.85, 0.9],
    ],
    deco: decoDelorean,
  };
}

/* détails : inox brossé, pare-chocs noirs, persiennes, Mr. Fusion, évents et serpentins de la machine à voyager */
function decoDelorean(g, S, bodyMat, bx) {
  bodyMat.color.set(0xd4d7da);
  bodyMat.roughness = 0.36;
  bodyMat.metalness = 0.6;
  const blk = M(0x1c1d20, 0.7),
    dk = M(0x6b7076, 0.45, 0.6),
    W = S.W,
    rot = (o, x = 0, y = 0, z = 0) => (o.rotation.set(x, y, z), o);
  /* pare-chocs avant/arrière et bande de protection noire sur les côtés */
  /* la carrosserie extrudée (biseau de 12 cm) va de z -2,27 à +2,29 : pare-chocs et feux posés au moins 2 cm
     devant ses faces et devant les feux de base de makeCar, sinon les faces se chevauchent et scintillent en roulant */
  bx(W + 0.02, 0.18, 0.1, blk, 0, 0.41, 2.3);
  bx(W + 0.02, 0.18, 0.1, blk, 0, 0.39, -2.26);
  for (const s of [-1, 1]) {
    bx(0.03, 0.05, 3.2, blk, s * (W / 2 + 0.01), 0.56, 0);
    /* joints des portes papillon + poignée */
    bx(0.02, 0.5, 0.02, blk, s * (W / 2 + 0.005), 0.66, 0.98);
    bx(0.02, 0.5, 0.02, blk, s * (W / 2 + 0.005), 0.7, -0.62);
    bx(0.03, 0.04, 0.2, dk, s * (W / 2 + 0.02), 0.82, -0.45);
    /* rétroviseur */
    bx(0.14, 0.08, 0.1, blk, s * (W / 2 - 0.02), 0.98, 0.82);
  }
  /* calandre noire et phares carrés doubles, logo DMC */
  bx(1.3, 0.16, 0.03, blk, 0, 0.58, 2.305);
  for (const s of [-1, 1])
    for (const k of [0, 1]) bx(0.17, 0.12, 0.03, emit(0xfff6d5), s * (0.5 + k * 0.2), 0.58, 2.32);
  bx(0.18, 0.05, 0.02, M(0xe0e0e0, 0.3, 0.8), 0, 0.58, 2.325);
  /* persiennes de la lunette arrière (pente toit → coffre), 3 cm au-dessus de la vitre (son biseau la grossit de 6 cm) :
     avant, elles étaient dedans et scintillaient */
  const sl = Math.atan2(1.14 - 0.9, -0.5 + 1.85);
  for (let k = 0; k < 8; k++) {
    const t = (k + 0.5) / 8,
      x = -0.55 - t * 1.25,
      y = 1.14 - (-0.5 - x) * Math.tan(sl) + 0.06 / Math.cos(sl) + 0.045;
    rot(bx(W - 0.4, 0.03, 0.12, blk, 0, y, x), sl);
  }
  /* arrière : feux noirs nervurés, plaque OUTATIME */
  for (const s of [-1, 1]) bx(0.62, 0.19, 0.03, emit(0xd8121a), s * 0.6, 0.575, -2.29);
  const pl = label('OUTATIME', '#f2f2f2', '#1a3a8a', 0.5, 0.12, g);
  pl.position.set(0, 0.42, -2.32);
  pl.rotation.y = PI;
  /* Mr. Fusion sur le capot moteur */
  const mf = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.15, 0.24, 14), M(0xf2f2f2, 0.35));
  mf.position.set(0, 1.12, -1.98);
  g.add(mf);
  const mt = new THREE.Mesh(new THREE.SphereGeometry(0.13, 12, 6, 0, PI * 2, 0, PI / 2), M(0xe8e8e8, 0.3, 0.3));
  mt.position.set(0, 1.24, -1.98);
  g.add(mt);
  /* évents du réacteur (gros cylindres) et serpentins à l'arrière */
  const vg = new THREE.CylinderGeometry(0.09, 0.09, 0.3, 12);
  vg.rotateX(PI / 2);
  for (const s of [-1, 1]) {
    bx(0.5, 0.22, 0.12, dk, s * 0.55, 1.12, -2.0);
    for (const k of [-1, 1]) {
      const v = new THREE.Mesh(vg, M(0x2b2b2b, 0.4, 0.7));
      v.position.set(s * 0.55 + k * 0.13, 1.12, -2.12);
      g.add(v);
    }
    /* serpentins (bobines) le long des ailes arrière */
    for (let k = 0; k < 3; k++) {
      const c = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.7, 8), M(0x6d4c41, 0.5, 0.6));
      c.rotation.x = PI / 2;
      c.position.set(s * (W / 2 - 0.18 - k * 0.07), 1.07, -1.55);
      g.add(c);
    }
  }
  /* condensateur de flux derrière les sièges (sans lueur : elle brillait à travers la lunette arrière) */
  const fc = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.3, 0.06), M(0x8d8f93, 0.4, 0.6));
  fc.position.set(0, 0.95, -0.52);
  fc.rotation.x = -0.25;
  g.add(fc);
}

/* ---------- création, au bord de la rue en face de l'hôpital (demande de Jul) ---------- */
export function buildDelorean() {
  if (!CARS.delorean) deloreanSpec();
  const x = -67,
    z = 2.2,
    h = PI / 2,
    k = makeCar(0xd4d7da, 'delorean'),
    u = k.userData;
  k.position.set(x, 0, z);
  k.rotation.y = u.h = h;
  u.spawn = [x, z, h];
  u.noGrid = true;
  u.out = 'Sortir de la DeLorean';
  /* disques bleus sous les roues repliées (vol) */
  const dg = new THREE.CircleGeometry(S0(u).wr * 1.05, 18),
    dm = new THREE.MeshBasicMaterial({
      color: 0x7fe0ff,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
    });
  dg.rotateY(PI / 2);
  u.wheels.forEach(w => {
    const s = Math.sign(w.position.x),
      d = new THREE.Mesh(dg, dm);
    d.position.x = s * 0.17;
    d.visible = false;
    w.add(d);
    w.userData.disc = d;
    w.userData.side = s;
  });
  u.discM = dm;
  u.air = (dt, ix, iy) => airStep(k, dt, ix, iy);
  cars.push(k);
  DL.car = k;
  mapLabels.push({ n: 'DeLorean', door: { x, z } });
}
const S0 = u => CARS[u.type];

/* ---------- boutons (panneau #dlr) ---------- */
function holdBtn(id, key) {
  const b = $(id),
    on = e => {
      e.preventDefault();
      e.stopPropagation();
      DL[key] = 1;
    },
    off = () => (DL[key] = 0);
  b.addEventListener('pointerdown', on);
  for (const ev of ['pointerup', 'pointercancel', 'pointerleave']) b.addEventListener(ev, off);
}
function setUi(mode) {
  if (DL.ui === mode) return;
  DL.ui = mode;
  $('dlr').hidden = !mode;
  $('dlrfly').style.display = mode === 'sol' ? 'block' : 'none';
  $('dlrup').style.display = $('dlrdn').style.display = $('dlrinfo').style.display = mode === 'vol' ? 'block' : 'none';
  if (!mode) DL.up = DL.dn = 0;
}

/* ---------- décoller / atterrir ---------- */
export function takeoff() {
  const k = DL.car;
  if (!k || DL.f || !PV.driving || PV.car !== k || PV.inside >= 0 || wk) return;
  if (!FLY.grid) buildFlightGrid();
  const u = k.userData,
    y0 = k.position.y;
  DL.f = { phase: 'up', k: 0, y: y0, vy: 0, y0, pitch: 0, roll: 0, max0: u.max, ev0: !!u.ev };
  u.max = FMAX;
  u.ev = true; /* le moteur devient un sifflement de turbine */
  u.wheels.forEach(w => (w.userData.disc.visible = true));
  PV.CAMFN = dlCam;
  camera.far = 900;
  camera.updateProjectionMatrix();
  noise(1.4, 260, 0.22);
  tone(180, 1.2, 0, 'sawtooth', 0.05);
  tone(520, 0.9, 0.35, 'sine', 0.06);
  toast('Mode vol! ▲ monter · ▼ descendre · joystick pour avancer et tourner.');
}
export function land() {
  const F = DL.f,
    k = DL.car;
  if (!F || F.phase !== 'fly') return;
  if (planeSurf(k.position.x, k.position.z).water)
    return toast('Pas d’atterrissage sur l’eau : trouve la terre ferme!');
  F.phase = 'land';
}
/* touché : les roues sont dépliées, l'auto redevient une auto */
function touchdown(k, gy) {
  const F = DL.f,
    u = k.userData;
  DL.f = null;
  u.max = F.max0;
  u.ev = F.ev0;
  k.position.y = gy;
  k.rotation.x = k.rotation.z = 0;
  u.wheels.forEach(w => {
    w.rotation.z = 0;
    w.position.y = u.wr;
    w.userData.disc.visible = false;
  });
  u.discM.opacity = 0;
  if (PV.CAMFN === dlCam) PV.CAMFN = null;
  camera.far = 700;
  camera.updateProjectionMatrix();
  [scene.fog.near, scene.fog.far] = FOG;
  noise(0.5, 180, 0.2);
}

/* ---------- caméra de poursuite (jamais sous le sol ni dans un bâtiment) ---------- */
function dlCam() {
  const { cp: _p, cl: _l } = DL,
    k = DL.car,
    p = k.position,
    u = k.userData,
    yaw = PV.camYaw,
    sp = Math.min(1, Math.hypot(u.vx, u.vz) / FMAX),
    dist = 10.5 + sp * 4,
    hgt = 3.4 + sp * 1.2;
  _p.set(p.x - Math.sin(yaw) * dist, p.y + hgt, p.z - Math.cos(yaw) * dist);
  const floor = Math.max(planeSurf(_p.x, _p.z).y, gridH(_p.x, _p.z)) + 1.2;
  if (_p.y < floor) _p.y = floor;
  _l.set(p.x + Math.sin(u.h) * 5, p.y + 1.1, p.z + Math.cos(u.h) * 5);
  return { p: _p, l: _l };
}

/* hauteur minimale sous l'auto : dessus de l'obstacle survolé (grille de 3 m) ; à l'atterrissage, si l'empreinte
   de l'auto est libre (aucun collider : lampadaire, feu de circulation à côté), on descend jusqu'au sol */
function floorAt(k, x, z, F, surf, under) {
  if (under > F.y + 0.3) return surf.y + HOVER;
  if (F.phase === 'land' && !surf.water && !blocked(x, z, 1.1, k)) return surf.y + HOVER;
  return Math.max(surf.y, under) + HOVER;
}

/* ---------- une image : appelé par physics.js pour la DeLorean ; true = vol géré ici ---------- */
function airStep(k, dt, ix, iy) {
  const me = PV.driving && PV.car === k;
  setUi(me && PV.inside < 0 && !wk ? (DL.f ? 'vol' : 'sol') : '');
  const F = DL.f;
  if (!F) return false;
  const u = k.userData,
    p = k.position;
  /* conducteur sorti autrement (téléport, menu) : l'auto se pose tout de suite, ou retourne à sa place */
  if (!me) {
    const s = planeSurf(p.x, p.z);
    if (s.water || blocked(p.x, p.z, 1.1, k)) {
      const [x, z, h] = u.spawn;
      p.set(x, 0, z);
      k.rotation.y = u.h = h;
    }
    u.vx = u.vz = u.w = 0;
    touchdown(k, 0);
    return true;
  }
  const fx = Math.sin(u.h),
    fz = Math.cos(u.h);
  let vf = u.vx * fx + u.vz * fz,
    vl = u.vx * fz - u.vz * fx;
  /* avancer / reculer (plus doux à l'atterrissage) */
  const thr = -iy * (F.phase === 'land' ? 0.4 : 1);
  if (Math.abs(thr) > 0.1) vf += thr * (thr * vf < 0 ? 22 : 12) * dt;
  else vf *= Math.pow(0.55, dt);
  vf = Math.max(-10, Math.min(FMAX, vf));
  vl *= Math.exp(-dt * 3);
  /* tourner : même en vol stationnaire */
  {
    const dz = 0.15,
      ax = Math.abs(ix),
      si = ax < dz ? 0 : Math.sign(ix) * Math.pow((ax - dz) / (1 - dz), 1.5);
    PV.steer += (si - PV.steer) * Math.min(1, dt * 6);
  }
  u.w += (-PV.steer * (1.7 - Math.min(0.8, Math.abs(vf) / FMAX)) - u.w) * Math.min(1, dt * 4);
  /* vertical */
  const surf = planeSurf(p.x, p.z),
    under = gridH(p.x, p.z),
    floor = floorAt(k, p.x, p.z, F, surf, under);
  let want;
  if (F.phase === 'up') {
    want = Math.max(0, Math.min(5, (F.y0 + 4.5 - F.y) * 2));
    if (F.k >= 1 && F.y > F.y0 + 4) F.phase = 'fly';
  } else if (F.phase === 'land') want = -Math.max(1.5, Math.min(9, (F.y - floor) * 1.4));
  else {
    const kv = (DL.up || keys.KeyR || keys.Space ? 1 : 0) - (DL.dn || keys.KeyF || keys.ShiftLeft ? 1 : 0);
    want = kv * 9;
  }
  F.vy += (want - F.vy) * Math.min(1, dt * 3);
  /* roues : repliées en vol, dépliées pour toucher le sol */
  const kw = F.phase === 'land' && F.y - floor < 2.5 ? 0 : 1;
  F.k += Math.sign(kw - F.k) * Math.min(Math.abs(kw - F.k), dt * 1.4);
  /* déplacement horizontal : jamais dans un bâtiment (case plus haute que le dessous de l'auto) */
  u.vx = vf * fx + vl * fz;
  u.vz = vf * fz - vl * fx;
  const nx = p.x + u.vx * dt,
    nz = p.z + u.vz * dt,
    hn = gridH(nx, nz);
  if (hn > F.y + 0.25 && hn > under + 0.01) {
    if (Math.abs(vf) > 6) PV.shake = Math.max(PV.shake, Math.min(1, Math.abs(vf) / 30));
    u.vx *= -0.25;
    u.vz *= -0.25;
    vf *= -0.25;
  } else {
    p.x = nx;
    p.z = nz;
  }
  u.vf = vf;
  u.h += u.w * dt;
  F.y = Math.min(CEIL, F.y + F.vy * dt);
  const fl2 = floorAt(k, p.x, p.z, F, planeSurf(p.x, p.z), gridH(p.x, p.z));
  if (F.y < fl2) {
    F.y = fl2;
    if (F.vy < 0) F.vy = 0;
  }
  if (F.phase === 'land' && F.y <= fl2 + 0.03 && F.k <= 0.02) {
    const s = planeSurf(p.x, p.z);
    if (fl2 - HOVER > s.y + 0.3 || s.water || s.y > 0.6 || blocked(p.x, p.z, 1.1, k)) {
      F.phase = 'fly';
      F.k = Math.max(F.k, 0.05);
      toast('Pas de place pour atterrir ici : trouve une rue ou un terrain dégagé.');
    } else {
      touchdown(k, s.y);
      k.rotation.y = u.h;
      hud();
      return true;
    }
  }
  /* pose : tangage selon la montée, roulis dans les virages, léger flottement */
  F.pitch += (-Math.max(-0.22, Math.min(0.22, F.vy * 0.025 + thr * 0.05)) - F.pitch) * Math.min(1, dt * 3);
  F.roll +=
    (Math.max(-0.35, Math.min(0.35, -u.w * 0.3 * Math.min(1, Math.abs(vf) / 8 + 0.3))) - F.roll) * Math.min(1, dt * 3);
  p.y = F.y + Math.sin(PV.t * 2.3) * 0.05 * F.k;
  k.rotation.set(F.pitch, u.h, F.roll);
  for (const w of u.wheels) {
    w.rotation.x = 0;
    w.rotation.z = -w.userData.side * F.k * (PI / 2);
    w.position.y = u.wr + F.k * 0.06;
  }
  u.discM.opacity = 0.85 * F.k * (0.85 + 0.15 * Math.sin(PV.t * 20));
  /* brouillard repoussé avec l'altitude (on voit la ville d'en haut) */
  const alt = Math.max(0, F.y - surf.y);
  scene.fog.near = FOG[0] + Math.min(100, alt * 1.5);
  scene.fog.far = FOG[1] + Math.min(200, alt * 3);
  /* panneau */
  const t = `<b>${Math.round(Math.abs(vf) * 3.6)}</b> km/h · <b>${Math.round(alt)}</b> m`;
  const di = $('dlrinfo');
  if (di.innerHTML !== t) di.innerHTML = t;
  return true;
}

/* action du bouton principal pendant le vol */
export function deloreanAct() {
  const F = DL.f;
  if (!F) return null;
  if (F.phase === 'up') return { label: 'Décollage…', act: () => {} };
  if (F.phase === 'land') return { label: 'Atterrissage…', act: () => {} };
  return { label: '🛬 Atterrir', act: land };
}

export function init() {
  DL.cp = new THREE.Vector3();
  DL.cl = new THREE.Vector3();
  dlCam.keep = true;
  deloreanSpec();
  holdBtn('dlrup', 'up');
  holdBtn('dlrdn', 'dn');
  $('dlrfly').addEventListener('click', takeoff);
}
