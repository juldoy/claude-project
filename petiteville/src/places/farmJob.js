import * as THREE from 'three';
import { PV } from '../core/state.js';
import { kaching, noise, tone } from '../audio.js';
import { gc } from '../characters.js';
import { PI, scene } from '../core/engine.js';
import { M, box, label } from '../core/textures.js';
import { cars, spots } from './city.js';
import { mergeGeos } from './farm.js';
import { mapLabels } from './zoo.js';
import { makeCar } from '../vehicles/car.js';
import { hud, toast } from '../ui/hud.js';
import { addProp, propSign } from '../world/props.js';

/* ---------- Travail aux champs (ferme Les Champs d'Or, demande de Jul 2026-12-31) ----------
   Champ de blé à l'ouest du pâturage (x -657..-639, z -44..-8), grille de cases de 1,5 m.
   Cycle : labourer (tracteur + charrue) → semer (tracteur + semoir) → le blé pousse (accéléré) →
   récolter (moissonneuse-batteuse : coupe, balles de paille, réservoir) → vider le grain au silo → recommencer.
   Les outils du tracteur se baissent tout seuls dans le champ (pas de bouton : « Descendre » reste au bouton d'action).
   Le sol du champ = une texture canevas (une couleur par case), le blé = un InstancedMesh (3 touffes par case). */
export const FJ = {
  x0: -657,
  x1: -639,
  z0: -44,
  z1: -8,
  C: 1.5,
  nx: 12,
  nz: 24,
  cells: null, // 0 chaume, 1 labouré, 2 semé, 3 mûr, 4 récolté
  stage: 'plow', // plow | seed | grow | harvest
  growT: 0,
  tank: 0,
  cut: 0,
  bales: [],
  baleK: 0,
  tractor: null,
  combine: null,
  dirty: false,
  drawT: 0,
  hudT: 0,
  txt: '',
};
const TANK_MAX = 144; // cases de blé par réservoir (2 voyages au silo pour tout le champ)
const SILO = { x: -603, z: 24 };
const STAGE_TXT = {
  plow: 'Labour',
  seed: 'Semis',
  grow: 'Le blé pousse',
  harvest: 'Récolte',
};
/* couleurs des cases du sol selon l'état */
const SOIL = ['#8f8a4a', '#5a3d24', '#5f4328', '#6e5530', '#a99b56'];

export function buildFarmJob() {
  const F = FJ,
    W = F.x1 - F.x0,
    D = F.z1 - F.z0;
  F.cells = new Uint8Array(F.nx * F.nz);
  /* sol du champ : canevas 16 px par case */
  const cv = document.createElement('canvas');
  cv.width = F.nx * 16;
  cv.height = F.nz * 16;
  F.cv = cv;
  F.ctx = cv.getContext('2d');
  F.tex = new THREE.CanvasTexture(cv);
  F.tex.encoding = THREE.sRGBEncoding;
  const gm = new THREE.MeshStandardMaterial({
    map: F.tex,
    roughness: 1,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(W, D).rotateX(-PI / 2), gm);
  ground.position.set((F.x0 + F.x1) / 2, 0.045, (F.z0 + F.z1) / 2);
  ground.receiveShadow = true;
  ground.userData.farmField = true;
  scene.add(ground);
  for (let i = 0; i < F.cells.length; i++) drawCell(i);
  F.tex.needsUpdate = true;
  /* bordure de terre battue autour du champ */
  box(W + 2, 0.03, 1, 0x7a6a48, (F.x0 + F.x1) / 2, 0, F.z0 - 0.6, { shadow: false });
  box(1, 0.03, D + 2, 0x7a6a48, F.x0 - 0.6, 0, (F.z0 + F.z1) / 2, { shadow: false });
  /* chemin de terre de la cour jusqu'au champ (entre le pâturage et le maïs) */
  box(30, 0.028, 6, 0x9c8a62, -628, 0, -4.2, { shadow: false });
  /* blé : 3 touffes par case */
  const st = [];
  for (let k = 0; k < 5; k++) {
    const a = (k / 5) * PI * 2,
      r = k ? 0.12 : 0;
    const s = new THREE.BoxGeometry(0.035, 1, 0.035);
    s.translate(0, 0.5, 0);
    s.rotateZ(Math.cos(a) * 0.12);
    s.rotateX(Math.sin(a) * 0.12);
    s.translate(Math.cos(a) * r, 0, Math.sin(a) * r);
    const h = new THREE.BoxGeometry(0.07, 0.18, 0.07);
    h.translate(Math.cos(a) * (r + 0.12), 1.02, Math.sin(a) * (r + 0.12));
    st.push(s, h);
  }
  const tuft = mergeGeos(st);
  const n = F.cells.length * 3;
  const im = new THREE.InstancedMesh(tuft, M(0xffffff, 0.85), n);
  im.receiveShadow = true;
  im.userData.farmWheat = true;
  F.im = im;
  F.tuft = [];
  const col = new THREE.Color();
  for (let i = 0; i < F.cells.length; i++) {
    const cx = i % F.nx,
      cz = (i / F.nx) | 0;
    for (let k = 0; k < 3; k++) {
      F.tuft.push({
        x: F.x0 + (cx + 0.25 + Math.random() * 0.5) * F.C,
        z: F.z0 + (cz + 0.2 + k * 0.3 + (Math.random() - 0.5) * 0.15) * F.C,
        ry: Math.random() * 6,
        s: 0.85 + Math.random() * 0.3,
      });
      im.setColorAt(i * 3 + k, col.setHex(0x7cb342));
    }
  }
  F.col = col;
  F.dummy = new THREE.Object3D();
  for (let i = 0; i < F.cells.length; i++) setWheat(i, 0, 0);
  im.instanceMatrix.needsUpdate = true;
  scene.add(im);
  /* pancarte du champ */
  {
    const l = label('CHAMP DE BLÉ', '#f9a825', '#3e2723', 2.6, 0.65);
    l.position.set(-638.2, 1.7, -6.5);
    l.rotation.y = PI / 2;
    const p = box(0.1, 1.5, 0.1, 0x5d4037, -638.2, 0, -6.5);
    propSign([l, p], [p], 0.05);
  }
  /* tableau de travail : où on en est et quoi faire (à l'entrée du chemin, côté cour) */
  spots.push({
    x: -612,
    z: -4.2,
    r: 2,
    where: -1,
    label: 'Travail aux champs',
    act: () => toast(jobHint(), 6500),
  });
  {
    const l = label('TRAVAIL AUX CHAMPS', '#33691e', '#fff', 2.4, 0.6);
    l.position.set(-612, 1.75, -7.3);
    const p = box(0.1, 1.5, 0.1, 0x5d4037, -612, 0, -7.3);
    propSign([l, p], [p], 0.05);
  }
  spots.push({
    x: SILO.x + 3.6,
    z: SILO.z - 2.6,
    r: 2.2,
    where: -1,
    label: 'Vider le grain',
    cond: () => !PV.driving && FJ.tank > 0,
    act: () => toast('Approche la moissonneuse du silo et vide le grain depuis la cabine.'),
  });
  mapLabels.push({ n: 'Champ de blé', door: { x: -648, z: -26 } });
  /* véhicules : le tracteur vient de city.js ; moissonneuse-batteuse et chevaux sellés ici */
  const park = (k, x, z, h) => {
    k.position.set(x, 0, z);
    k.rotation.y = k.userData.h = h;
    k.userData.spawn = [x, z, h];
    cars.push(k);
    return k;
  };
  const cb = park(makeCar(0x2e7d32, 'moissonneuse'), -606, 8, -PI / 2);
  cb.userData.reel = cb.getObjectByName('reel');
  cb.userData.grain = cb.getObjectByName('grain');
  cb.userData.act = combineAct;
  F.combine = cb;
  park(makeCar(0x7b4a2a, 'cheval'), -606.5, -16, PI / 2);
  park(makeCar(0xe8e0d0, 'cheval'), -606.5, -19.5, PI / 2);
}

/* charrue et semoir attelés à l'arrière du tracteur (un seul visible selon l'étape) */
function addTools(k) {
  const dk = M(0x37474f, 0.6),
    steel = M(0x9e9e9e, 0.4, 0.7),
    red = M(0xc62828, 0.5),
    yel = M(0xf9a825, 0.5);
  const mk = (geo, m, x, y, z, par) => {
    const o = new THREE.Mesh(geo, m);
    o.position.set(x, y, z);
    o.castShadow = true;
    par.add(o);
    return o;
  };
  const plow = new THREE.Group();
  plow.position.set(0, 0, -2.55);
  mk(new THREE.BoxGeometry(0.2, 0.2, 1.1), dk, 0, 0.75, 0.35, plow);
  mk(new THREE.BoxGeometry(2.8, 0.16, 0.16), red, 0, 0.75, -0.2, plow);
  for (let s = 0; s < 4; s++) {
    const x = -1.2 + s * 0.8;
    mk(new THREE.BoxGeometry(0.1, 0.65, 0.1), red, x, 0.45, -0.2 - s * 0.12, plow);
    const sh = mk(new THREE.BoxGeometry(0.05, 0.3, 0.5), steel, x + 0.1, 0.12, -0.25 - s * 0.12, plow);
    sh.rotation.y = 0.5;
  }
  k.add(plow);
  const seed = new THREE.Group();
  seed.position.set(0, 0, -2.6);
  mk(new THREE.BoxGeometry(0.2, 0.2, 1.1), dk, 0, 0.75, 0.4, seed);
  mk(new THREE.BoxGeometry(3, 0.7, 0.9), yel, 0, 1.15, -0.25, seed);
  mk(new THREE.BoxGeometry(3.05, 0.08, 0.95), dk, 0, 1.52, -0.25, seed);
  mk(new THREE.BoxGeometry(3.2, 0.12, 0.12), dk, 0, 0.55, -0.25, seed);
  for (let s = 0; s < 8; s++) mk(new THREE.BoxGeometry(0.05, 0.5, 0.05), dk, -1.4 + s * 0.4, 0.3, -0.45, seed);
  for (const sx of [-1.45, 1.45]) {
    const w = mk(
      new THREE.CylinderGeometry(0.3, 0.3, 0.12, 12).rotateZ(PI / 2),
      M(0x141414, 0.9),
      sx,
      0.3,
      -0.25,
      seed,
    );
    w.castShadow = false;
  }
  k.add(seed);
  seed.visible = false;
  k.userData.plow = plow;
  k.userData.seed = seed;
}

/* ---------- grille du champ ---------- */
function cellAt(x, z) {
  const F = FJ,
    cx = Math.floor((x - F.x0) / F.C),
    cz = Math.floor((z - F.z0) / F.C);
  return cx < 0 || cz < 0 || cx >= F.nx || cz >= F.nz ? -1 : cz * F.nx + cx;
}
function drawCell(i) {
  const F = FJ,
    c = F.ctx,
    s = F.cells[i],
    cx = (i % F.nx) * 16,
    cz = ((i / F.nx) | 0) * 16;
  c.fillStyle = SOIL[s];
  c.fillRect(cx, cz, 16, 16);
  if (s === 1 || s === 2 || s === 3) {
    /* sillons (dans le sens nord-sud) */
    c.fillStyle = 'rgba(30,18,8,0.55)';
    for (let k = 2; k < 16; k += 5) c.fillRect(cx + k, cz, 2, 16);
  }
  if (s === 2) {
    c.fillStyle = '#9ccc65';
    for (let k = 0; k < 6; k++) c.fillRect(cx + 4 + (k % 3) * 5, cz + 3 + ((k / 3) | 0) * 7, 1, 2);
  }
  if (s === 0 || s === 4) {
    c.fillStyle = s ? 'rgba(220,200,120,0.6)' : 'rgba(80,110,40,0.5)';
    for (let k = 0; k < 7; k++) c.fillRect(cx + ((k * 7) % 15), cz + ((k * 5) % 15), 1, 2);
  }
}
/* hauteur (0 = caché) et couleur (0 vert → 1 doré) des 3 touffes d'une case */
function setWheat(i, h, ripe) {
  const F = FJ,
    d = F.dummy;
  for (let k = 0; k < 3; k++) {
    const t = F.tuft[i * 3 + k];
    d.position.set(t.x, h ? 0 : -5, t.z);
    d.rotation.set(0, t.ry, 0);
    const sy = Math.max(0.001, h * t.s);
    d.scale.set(h ? 0.6 + h * 0.4 : 0.001, sy, h ? 0.6 + h * 0.4 : 0.001);
    d.updateMatrix();
    F.im.setMatrixAt(i * 3 + k, d.matrix);
    F.col.setRGB(0.48 + ripe * 0.4, 0.7 - ripe * 0.05, 0.26 - ripe * 0.1);
    F.im.setColorAt(i * 3 + k, F.col);
  }
}
function setCell(i, s) {
  const F = FJ;
  if (F.cells[i] === s) return false;
  F.cells[i] = s;
  drawCell(i);
  F.dirty = true;
  if (s === 2) setWheat(i, 0.12, 0);
  else if (s === 4 || s === 0 || s === 1) setWheat(i, 0, 0);
  F.wheatDirty = true;
  return true;
}
const count = s => FJ.cells.reduce((a, c) => a + (c === s ? 1 : 0), 0);

/* passe un outil de largeur `w` centré en (x,z), perpendiculaire au cap h : change les cases `from` → `to` */
function sweep(x, z, h, w, from, to) {
  let n = 0;
  const px = Math.cos(h),
    pz = -Math.sin(h);
  for (let k = -1; k <= 1; k += 0.5) {
    const i = cellAt(x + px * k * w * 0.5, z + pz * k * w * 0.5);
    if (i >= 0 && FJ.cells[i] === from && setCell(i, to)) n++;
  }
  return n;
}

function jobHint() {
  const F = FJ;
  if (F.stage === 'plow')
    return 'Prends le tracteur vert dans la cour et laboure tout le champ de blé (derrière le pâturage).';
  if (F.stage === 'seed') return 'Le champ est labouré! Repasse avec le tracteur : le semoir sème le blé.';
  if (F.stage === 'grow') return 'Le blé pousse… Va chercher la moissonneuse-batteuse verte près de la grange.';
  return F.tank >= TANK_MAX
    ? 'Le réservoir est plein : va vider le grain au silo, à côté de la grange.'
    : 'Le blé est mûr! Récolte-le avec la moissonneuse, puis vide le grain au silo.';
}

/* action de la moissonneuse : vider le grain près du silo */
function combineAct() {
  const k = FJ.combine;
  if (FJ.tank > 0 && Math.hypot(k.position.x - SILO.x, k.position.z - SILO.z) < 9) {
    const pay = Math.max(1, Math.round((FJ.tank / TANK_MAX) * 30));
    return { label: 'Vider le grain (+' + pay + ' $)', act: () => unload(pay) };
  }
  return null;
}
function unload(pay) {
  const F = FJ;
  if (F.tank <= 0) return;
  F.tank = 0;
  noise(1.8, 260, 0.25);
  PV.money += pay;
  kaching();
  let msg = 'Grain livré au silo! +' + pay + ' $';
  if (F.stage === 'harvest' && count(3) === 0) {
    PV.money += 20;
    msg += ' · Récolte terminée! Bonus +20 $. Le champ est prêt à être labouré de nouveau.';
    F.stage = 'plow';
    for (let i = 0; i < F.cells.length; i++) setCell(i, 0);
  }
  hud();
  toast(msg, 6000);
}

/* fin d'étape : les dernières cases se font toutes seules (pas besoin de chasser la toute dernière case) */
function finishStage(from, to, next, pay, msg) {
  const F = FJ;
  for (let i = 0; i < F.cells.length; i++) if (F.cells[i] === from) setCell(i, to);
  F.stage = next;
  if (next === 'grow') F.growT = 0;
  PV.money += pay;
  kaching();
  hud();
  toast(msg + ' +' + pay + ' $', 6000);
}

export function updateFarmJob(dt) {
  const F = FJ;
  if (!F.cells) return;
  /* le tracteur est créé par city.js après les lieux : on l'équipe au premier passage */
  if (!F.tractor) {
    F.tractor = cars.find(c => c.userData.type === 'tracteur' && c.position.x < -500) || null;
    if (F.tractor) addTools(F.tractor);
  }
  const p = PV.player.position,
    near = PV.inside < 0 && p.x < -560 && p.x > -700 && p.z > -80 && p.z < 60;
  /* le blé pousse même si on s'éloigne un peu (30 s) */
  if (F.stage === 'grow') {
    F.growT += dt;
    const g = Math.min(1, F.growT / 30);
    if (near && (F.wheatDirty || PV.t - (F.growDrawT || 0) > 0.25)) {
      F.growDrawT = PV.t;
      for (let i = 0; i < F.cells.length; i++) setWheat(i, 0.12 + g * 0.88, Math.max(0, (g - 0.55) / 0.45));
      F.wheatDirty = true;
    }
    if (g >= 1) {
      for (let i = 0; i < F.cells.length; i++) {
        F.cells[i] = 3;
        drawCell(i);
        setWheat(i, 1, 1);
      }
      F.dirty = F.wheatDirty = true;
      F.stage = 'harvest';
      if (near) toast('Le blé est mûr et doré! Récolte-le avec la moissonneuse-batteuse.', 6000);
    }
  }
  if (!near) {
    if (F.txt) {
      F.txt = '';
      PV.farmTxt = '';
      hud();
    }
    return;
  }
  const k = PV.driving ? PV.car : null;
  /* outils du tracteur : charrue / semoir, baissés dans le champ */
  const T = F.tractor;
  if (T) {
    const tu = T.userData,
      tool = F.stage === 'seed' ? tu.seed : tu.plow;
    tu.plow.visible = F.stage !== 'seed';
    tu.seed.visible = F.stage === 'seed';
    const rx = T.position.x - Math.sin(tu.h) * 2.8,
      rz = T.position.z - Math.cos(tu.h) * 2.8,
      inF = cellAt(rx, rz) >= 0 || cellAt(T.position.x, T.position.z) >= 0,
      down = inF && (F.stage === 'plow' || F.stage === 'seed');
    tool.position.y += ((down ? 0 : 0.35) - tool.position.y) * Math.min(1, dt * 5);
    tu.max = down ? 5.5 : 9;
    if (k === T && down && Math.abs(tu.vf || 0) > 0.4) {
      const n =
        F.stage === 'plow' ? sweep(rx, rz, tu.h, 3, 0, 1) + sweep(rx, rz, tu.h, 3, 4, 1) : sweep(rx, rz, tu.h, 3, 1, 2);
      if (n && PV.t - (F.sndT || 0) > 0.35) {
        F.sndT = PV.t;
        noise(0.25, F.stage === 'plow' ? 140 : 500, 0.12);
      }
      const done = F.stage === 'plow' ? count(1) : count(2);
      if (done >= F.cells.length * 0.9) {
        if (F.stage === 'plow')
          finishStage(0, 1, 'seed', 10, 'Champ labouré! Maintenant, sème le blé avec le tracteur.');
        else finishStage(1, 2, 'grow', 10, 'Blé semé! Il pousse : va chercher la moissonneuse-batteuse.');
      }
    }
  }
  /* moissonneuse : coupe le blé devant elle, remplit le réservoir, laisse des balles de paille */
  const Cb = F.combine;
  if (Cb) {
    const cu = Cb.userData,
      moving = k === Cb && Math.abs(cu.vf || 0) > 0.3;
    if (cu.reel) cu.reel.rotation.x -= dt * (k === Cb ? 3 : 0);
    if (cu.grain) {
      const f = F.tank / TANK_MAX;
      cu.grain.visible = f > 0.02;
      cu.grain.scale.y = Math.max(0.05, f);
    }
    if (moving && F.stage === 'harvest' && F.tank < TANK_MAX) {
      const fx = Cb.position.x + Math.sin(cu.h) * 4.4,
        fz = Cb.position.z + Math.cos(cu.h) * 4.4;
      const n = sweep(fx, fz, cu.h, 4.2, 3, 4);
      if (n) {
        F.tank = Math.min(TANK_MAX, F.tank + n);
        F.cut += n;
        if (PV.t - (F.sndT || 0) > 0.3) {
          F.sndT = PV.t;
          noise(0.3, 900, 0.1);
        }
        if (F.cut - F.baleK >= 16) {
          F.baleK = F.cut;
          dropBale(Cb.position.x - Math.sin(cu.h) * 4.6, Cb.position.z - Math.cos(cu.h) * 4.6, cu.h);
        }
        if (F.tank >= TANK_MAX) {
          tone(660, 0.15, 0, 'square', 0.05);
          tone(660, 0.15, 0.25, 'square', 0.05);
          toast('Réservoir plein! Va vider le grain au silo, à côté de la grange.', 5000);
        }
      }
    }
  }
  F.im.visible = F.stage !== 'plow';
  /* rafraîchir la texture du sol et les touffes au plus 5 fois par seconde */
  if ((F.dirty || F.wheatDirty) && PV.t - F.drawT > 0.2) {
    F.drawT = PV.t;
    if (F.dirty) F.tex.needsUpdate = true;
    if (F.wheatDirty) {
      F.im.instanceMatrix.needsUpdate = true;
      if (F.im.instanceColor) F.im.instanceColor.needsUpdate = true;
    }
    F.dirty = F.wheatDirty = false;
  }
  /* bandeau du haut : progression de l'étape quand on conduit un engin de la ferme */
  let txt = '';
  if (k === T || k === Cb || F.stage === 'grow') {
    const N = F.cells.length,
      pc =
        F.stage === 'plow'
          ? count(1) / N
          : F.stage === 'seed'
            ? count(2) / N
            : F.stage === 'grow'
              ? Math.min(1, F.growT / 30)
              : 1 - count(3) / N;
    txt = STAGE_TXT[F.stage] + ' ' + Math.round(pc * 100) + ' %';
    if (k === Cb) txt += ' · Réservoir ' + Math.round((F.tank / TANK_MAX) * 100) + ' %';
  }
  if (txt !== F.txt && PV.t - F.hudT > 0.3) {
    F.hudT = PV.t;
    F.txt = txt;
    PV.farmTxt = txt;
    hud();
  }
}

/* balles rondes de paille laissées derrière la moissonneuse (12 au plus : la plus vieille est recyclée) */
function dropBale(x, z, h) {
  const F = FJ;
  if (cellAt(x, z) < 0 && Math.abs(x - (F.x0 + F.x1) / 2) > 14) return;
  let b;
  if (F.bales.length < 12) {
    const m = new THREE.Mesh(
      gc('fj_bale', () => new THREE.CylinderGeometry(0.65, 0.65, 1.2, 14).rotateZ(PI / 2)),
      M(0xd9b64a, 0.95),
    );
    m.castShadow = true;
    m.position.set(x, 0.65, z);
    m.rotation.y = h;
    scene.add(m);
    b = addProp(m, 0.25, { bounce: 0.35, snd: 160 });
    F.bales.push(b);
  } else {
    b = F.bales.shift();
    F.bales.push(b);
    b.o.position.set(x, 0.65, z);
    b.o.rotation.set(0, h, 0);
    b.v.set(0, 0, 0);
    b.w.set(0, 0, 0);
    b.moving = false;
    b.home.p.copy(b.o.position);
    b.home.q.copy(b.o.quaternion);
    const c = b.c;
    c.x0 = x - 0.75;
    c.x1 = x + 0.75;
    c.z0 = z - 0.75;
    c.z1 = z + 0.75;
    b.home.c = { ...c };
  }
  noise(0.2, 300, 0.12);
}
