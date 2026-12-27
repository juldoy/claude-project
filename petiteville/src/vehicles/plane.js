import * as THREE from 'three';
import { PV } from '../core/state.js';
import { AC, MASTER, ac, noise, tone } from '../audio.js';
import { keys } from '../controls.js';
import { $, FOG, PI, camera, scene, sky } from '../core/engine.js';
import { M } from '../core/textures.js';
import { spots } from '../places/city.js';
import { ISLES } from '../places/beach.js';
import { angDiff, setPose, standUp } from '../player/player.js';
import { docks, landH } from '../player/swim.js';
import { toast } from '../ui/hud.js';
import { closeMenu } from '../ui/menus.js';
import { ACFT, flightStep, newFlight } from './flightModel.js';
import { boomEnd, boomStart, updateBoom } from './planeCrash.js';

/* ---------- AVIONS PILOTABLES (aéroport de Petiteville) ----------
   Chaque avion = { g (maillage), F (état de vol, flightModel.js), home, spot, n }.
   Le joueur s'assoit dans l'avion (pose 'avion', joystick = manche, bouton d'action = vue/descendre),
   gaz/volets/freins dans le panneau #fly. Caméra : poursuite, cockpit ou large (PV.CAMFN).
   Obstacles : grille de hauteurs calculée une fois (boîtes englobantes des objets de la scène). */
export const PLANES = [];
export const FLY = {
  on: false,
  P: null,
  view: 0,
  dt: 0.016,
  cf: null,
  brake: 0,
  crashT: -9,
  crashMsg: '',
  snd: null,
  hornT: 0,
  grid: null,
  kv: 0,
  kc: 0,
};
/* grille des hauteurs d'obstacles : x -850..450, z -950..450, cases de 3 m */
const GX0 = -850,
  GZ0 = -950,
  GCELL = 3,
  GW = 434,
  GH = 467;
const FLY_VIEWS = ['Poursuite', 'Cockpit', 'Vue large'];

/* maillage d'un avion léger à aile haute (repère : +Z = nez, origine = centre de gravité, roues à y = -1.25) */
export function makePlane(color, stripe) {
  const g = new THREE.Group(),
    body = M(color, 0.45, 0.1),
    st = M(stripe, 0.5),
    dark = M(0x263238, 0.6),
    glass = new THREE.MeshStandardMaterial({
      color: 0x1c3550,
      roughness: 0.05,
      metalness: 0.6,
      transparent: true,
      opacity: 0.55,
    });
  const add = (geo, m, x, y, z, rx = 0, ry = 0, rz = 0) => {
    const o = new THREE.Mesh(geo, m);
    o.position.set(x, y, z);
    o.rotation.set(rx, ry, rz);
    o.castShadow = true;
    g.add(o);
    return o;
  };
  const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);
  /* cabine : plancher, côtés avec fenêtres, toit, pare-brise */
  add(B(1.25, 0.1, 2.5), body, 0, -0.5, 0.25);
  for (const s of [-1, 1]) {
    add(B(0.06, 0.55, 2.5), body, s * 0.62, -0.2, 0.25);
    add(B(0.05, 0.55, 2.1), glass, s * 0.62, 0.35, 0.15);
    add(B(0.07, 0.12, 2.5), st, s * 0.63, -0.05, 0.25);
    /* portes : poignée */
    add(B(0.04, 0.04, 0.18), dark, s * 0.66, 0.05, 0.7);
  }
  add(B(1.25, 0.08, 2.3), body, 0, 0.66, 0.05);
  add(
    B(1.2, 0.7, 0.04),
    new THREE.MeshStandardMaterial({
      color: 0x9fc5e8,
      roughness: 0.05,
      transparent: true,
      opacity: 0.15,
      depthWrite: false,
    }),
    0,
    0.35,
    1.33,
    -0.55,
  );
  add(B(1.25, 1.1, 0.08), body, 0, 0.1, -1.0);
  add(B(1.1, 0.6, 0.06), glass, 0, 0.4, -0.95, 0.5);
  /* capot moteur + hélice */
  add(B(1.0, 0.7, 1.2), body, 0, -0.17, 1.95);
  add(B(1.01, 0.12, 1.21), st, 0, -0.05, 1.95);
  add(B(0.5, 0.18, 0.4), dark, 0, -0.5, 2.3);
  const spin = add(new THREE.ConeGeometry(0.2, 0.4, 14), M(0xeceff1, 0.3, 0.6), 0, -0.15, 2.75, PI / 2);
  const prop = new THREE.Group();
  prop.position.set(0, -0.15, 2.62);
  g.add(prop);
  for (const a of [0, PI]) {
    const bl = new THREE.Mesh(B(0.14, 0.9, 0.04), dark);
    bl.position.y = Math.cos(a) * 0.45;
    bl.rotation.y = 0.25;
    prop.add(bl);
  }
  const disc = new THREE.Mesh(
    new THREE.CircleGeometry(0.95, 24),
    new THREE.MeshBasicMaterial({ color: 0x333333, transparent: true, opacity: 0, depthWrite: false }),
  );
  prop.add(disc);
  /* queue : fuselage arrière effilé */
  const tail = new THREE.CylinderGeometry(0.18, 0.55, 3.8, 10);
  tail.rotateX(PI / 2);
  add(tail, body, 0, 0.05, -2.9).scale.set(1, 1.15, 1);
  add(B(0.08, 0.1, 3.8), st, 0.0, 0.05, -2.9).scale.set(9, 1, 1);
  /* dérive + gouverne de direction */
  add(B(0.08, 1.3, 1.0), body, 0, 0.75, -4.35, -0.35);
  const rud = new THREE.Group();
  rud.position.set(0, 0.2, -4.85);
  g.add(rud);
  const rm = new THREE.Mesh(B(0.07, 1.1, 0.4), st);
  rm.position.set(0, 0.55, -0.2);
  rud.add(rm);
  /* stabilisateur + gouverne de profondeur */
  add(B(3.4, 0.07, 0.75), body, 0, 0.1, -4.4);
  const elev = new THREE.Group();
  elev.position.set(0, 0.1, -4.78);
  g.add(elev);
  const em = new THREE.Mesh(B(3.4, 0.06, 0.4), st);
  em.position.z = -0.2;
  elev.add(em);
  /* aile haute (11 m) + ailerons + mâts */
  add(B(11, 0.16, 1.5), body, 0, 0.78, 0.15);
  for (const s of [-1, 1]) add(B(0.4, 0.17, 1.51), st, s * 5.3, 0.78, 0.15);
  const ails = [];
  for (const s of [-1, 1]) {
    const a = new THREE.Group();
    a.position.set(s * 3.9, 0.78, -0.6);
    g.add(a);
    const am = new THREE.Mesh(B(2.4, 0.06, 0.35), body);
    am.position.z = -0.17;
    a.add(am);
    ails.push(a);
    const strut = add(B(0.06, 1.75, 0.12), M(0xb0bec5, 0.4, 0.5), s * 1.6, 0.05, 0.3, 0, 0, s * -0.95);
    strut.scale.y = 1;
    /* feux de navigation : rouge à gauche (bâbord = +X), vert à droite */
    add(B(0.08, 0.1, 0.12), new THREE.MeshBasicMaterial({ color: s > 0 ? 0xff1744 : 0x00e676 }), s * 5.52, 0.78, 0.4);
  }
  /* train d'atterrissage fixe */
  const wheel = new THREE.CylinderGeometry(0.28, 0.28, 0.18, 14);
  wheel.rotateZ(PI / 2);
  for (const s of [-1, 1]) {
    add(B(0.08, 0.7, 0.1), M(0xb0bec5, 0.4, 0.5), s * 0.95, -0.75, -0.2, 0, 0, s * 0.6);
    add(wheel, dark, s * 1.2, -0.97, -0.2);
    add(B(0.25, 0.22, 0.6), body, s * 1.2, -0.85, -0.2);
  }
  add(B(0.07, 0.7, 0.07), M(0xb0bec5, 0.4, 0.5), 0, -0.85, 1.95);
  add(wheel, dark, 0, -1.03, 1.95).scale.setScalar(0.8);
  /* tableau de bord et sièges (visibles en vue cockpit) */
  add(B(1.15, 0.3, 0.25), M(0x37474f, 0.8), 0, 0.02, 1.15, 0.3);
  for (const x of [-0.3, 0.3]) {
    for (const k of [0, 1]) add(B(0.12, 0.12, 0.02), M(0x101418, 0.3), x + (k - 0.5) * 0.16, 0.05, 1.29, 0.3);
    add(B(0.05, 0.25, 0.05), dark, x, 0.0, 0.85, 0.5);
    add(B(0.3, 0.05, 0.05), dark, x, 0.1, 0.8);
    add(B(0.45, 0.12, 0.5), M(0x5d4037, 0.9), x, -0.38, 0.15);
    add(B(0.45, 0.6, 0.1), M(0x5d4037, 0.9), x, -0.05, -0.12, -0.15);
  }
  add(B(1.0, 0.12, 0.5), M(0x5d4037, 0.9), 0, -0.38, -0.65);
  spin.userData.k = 1;
  g.userData = { prop, disc, ails, elev, rud, noGrid: true };
  scene.add(g);
  return g;
}
export function addPlane(x, z, h, color, stripe, n) {
  const g = makePlane(color, stripe),
    P = { g, F: newFlight(x, 0, z, h), home: [x, z, h], n, col: [color, stripe] };
  P.spot = { x, z, r: 4.5, where: -1, label: 'Piloter : ' + n, act: () => boardPlane(P) };
  spots.push(P.spot);
  PLANES.push(P);
  syncPlane(P);
  return P;
}
export function syncPlane(P) {
  P.g.position.copy(P.F.pos);
  P.g.quaternion.copy(P.F.q);
  P.spot.x = P.F.pos.x;
  P.spot.z = P.F.pos.z;
}

/* ---------- sol / eau sous l'avion ---------- */
export function planeSurf(x, z) {
  for (const I of ISLES) if (Math.hypot(x - I.x, z - I.z) < I.R * 0.85) return { y: landH(I, x, z), water: false };
  for (const d of docks) if (x > d.x0 && x < d.x1 && z > d.z0 && z < d.z1) return { y: 0.55, water: false };
  if (x < -850 || x > 450 || z < -950 || z > 450) return { y: 0.1, water: true };
  if (z > 59.3) return { y: 0.17, water: true };
  return { y: 0, water: false };
}
/* grille des obstacles (bâtiments, arbres, poteaux…) : hauteur max de chaque case */
export function buildFlightGrid() {
  const G = new Float32Array(GW * GH),
    bb = new THREE.Box3();
  scene.updateMatrixWorld(true);
  const walk = o => {
    if (o === sky || o.userData.arms || o.userData.noGrid) return;
    if (o.isMesh && !o.isInstancedMesh && o.geometry) {
      const geo = o.geometry;
      if (!geo.boundingBox) geo.computeBoundingBox();
      bb.copy(geo.boundingBox).applyMatrix4(o.matrixWorld);
      const w = bb.max.x - bb.min.x,
        d = bb.max.z - bb.min.z;
      if (w < 150 && d < 150 && bb.min.x < 900 && bb.max.y > 1 && bb.min.y < 150) {
        const i0 = Math.max(0, Math.floor((bb.min.x - GX0) / GCELL)),
          i1 = Math.min(GW - 1, Math.floor((bb.max.x - GX0) / GCELL)),
          j0 = Math.max(0, Math.floor((bb.min.z - GZ0) / GCELL)),
          j1 = Math.min(GH - 1, Math.floor((bb.max.z - GZ0) / GCELL));
        for (let j = j0; j <= j1; j++)
          for (let i = i0; i <= i1; i++) if (G[j * GW + i] < bb.max.y) G[j * GW + i] = bb.max.y;
      }
    }
    for (const c of o.children) walk(c);
  };
  walk(scene);
  FLY.grid = G;
}
export function gridH(x, z) {
  if (!FLY.grid) return 0;
  const i = Math.floor((x - GX0) / GCELL),
    j = Math.floor((z - GZ0) / GCELL);
  if (i < 0 || j < 0 || i >= GW || j >= GH) return 0;
  return FLY.grid[j * GW + i];
}

/* ---------- monter / descendre ---------- */
export function boardPlane(P) {
  if (FLY.on || PV.driving) return;
  closeMenu();
  if (!FLY.grid) buildFlightGrid();
  FLY.on = true;
  FLY.P = P;
  FLY.brake = 0;
  FLY.crashT = -9;
  const F = P.F,
    e = new THREE.Euler().setFromQuaternion(F.q, 'YXZ');
  setPose('sit', F.pos.x, F.pos.z, e.y, 'avion', null, 1);
  Object.assign(PV.pose, { joy: true, cam: true, btn: planeBtn });
  PV.camYaw = e.y;
  FLY.cf = new THREE.Vector3(0, 0, 1).applyQuaternion(F.q);
  PV.CAMFN = planeCam;
  PV.snap = true;
  camera.far = 1500;
  camera.updateProjectionMatrix();
  $('fly').hidden = false;
  $('ewave').style.display = $('edance').style.display = 'none';
  flyHud();
  toast('Monte les GAZ, puis tire le joystick vers toi à 55 kt.');
}
export function planeBtn() {
  const F = FLY.P && FLY.P.F;
  if (F && F.onGround && F.ias < 1.5 && FLY.crashT < 0) return { label: "Descendre de l'avion", act: leavePlane };
  return { label: '🎥 ' + FLY_VIEWS[(FLY.view + 1) % 3], act: nextView };
}
export function nextView() {
  FLY.view = (FLY.view + 1) % 3;
  toast('Vue : ' + FLY_VIEWS[FLY.view]);
}
export function leavePlane() {
  const P = FLY.P;
  if (!P) return;
  const F = P.F,
    side = new THREE.Vector3(2.4, 0, 0.3).applyQuaternion(F.q);
  endFlight();
  F.thr = 0;
  PV.face = new THREE.Euler().setFromQuaternion(F.q, 'YXZ').y;
  const x = F.pos.x + side.x,
    z = F.pos.z + side.z;
  standUp();
  PV.player.position.set(x, 0, z);
  PV.player.visible = true;
  toast('Tu descends de l’avion. Reviens quand tu veux!');
}
/* remet la caméra, le brouillard et le panneau comme au sol */
export function endFlight() {
  FLY.on = false;
  if (FLY.crashT > 0 && FLY.P) {
    /* sortie forcée pendant l'explosion : on range tout et l'avion retourne à sa place */
    boomEnd();
    FLY.view = FLY.view0 || 0;
    resetPlane(FLY.P);
    $('fade').style.opacity = '';
  }
  FLY.crashT = -9;
  if (FLY.P) FLY.P.g.userData.disc.material.opacity = 0;
  FLY.P = null;
  $('fly').hidden = true;
  $('ewave').style.display = $('edance').style.display = '';
  camera.up.set(0, 1, 0);
  camera.far = 700;
  camera.updateProjectionMatrix();
  [scene.fog.near, scene.fog.far] = FOG;
  PV.player.visible = true;
  planeSound(null);
  if (PV.CAMFN === planeCam) PV.CAMFN = null;
}
/* écrasement : l'avion est remis à sa place de stationnement */
export function planeCrash(msg) {
  FLY.crashT = PV.t;
  FLY.crashMsg = msg;
  PV.shake = 1.4;
  /* explosion à l'endroit de l'écrasement, caméra de poursuite qui tourne autour */
  const P = FLY.P,
    s = planeSurf(P.F.pos.x, P.F.pos.z);
  FLY.view0 = FLY.view;
  FLY.view = 0;
  boomStart(P, s.y, s.water);
  toast('💥 ' + msg);
  $('fade').style.opacity = '';
}
export function resetPlane(P) {
  const [x, z, h] = P.home;
  P.F = newFlight(x, 0, z, h);
  syncPlane(P);
}

/* ---------- caméra ---------- */
export function planeCam() {
  const P = FLY.P,
    { v: _v, l: _l, p: _p } = FLY;
  if (!P) return { p: camera.position.clone(), l: _l };
  const F = P.F;
  PV.snap = true;
  if (FLY.view === 1) {
    /* cockpit : yeux du pilote (siège gauche), l'horizon penche avec l'avion */
    _p.set(0.3, 0.55, 0.5).applyQuaternion(F.q).add(F.pos);
    _l.set(0, 0.06, 1).applyQuaternion(F.q).multiplyScalar(30).add(_p);
    camera.up.set(0, 1, 0).applyQuaternion(F.q);
    return { p: _p, l: _l };
  }
  camera.up.set(0, 1, 0);
  const far = FLY.view === 2,
    dist = far ? 45 : 23,
    hgt = far ? 12 : 5,
    pc = Math.max(-0.5, Math.min(0.5, Math.asin(Math.max(-1, Math.min(1, FLY.cf.y))))) * 0.7,
    yaw = PV.camYaw;
  _v.set(Math.sin(yaw) * Math.cos(pc), Math.sin(pc), Math.cos(yaw) * Math.cos(pc));
  _p.copy(F.pos).addScaledVector(_v, -dist);
  _p.y += hgt;
  /* jamais sous le sol, l'eau ou le toit d'un bâtiment */
  const floor = Math.max(planeSurf(_p.x, _p.z).y, gridH(_p.x, _p.z)) + 1.2;
  if (_p.y < floor) _p.y = floor;
  _l.copy(F.pos).addScaledVector(_v, 8);
  _l.y += 1.4;
  return { p: _p, l: _l };
}

/* ---------- panneau de bord (#fly) ---------- */
export function flyHud() {
  const P = FLY.P;
  if (!P) return;
  const F = P.F,
    kt = Math.round(F.ias * 1.944),
    ft = Math.round((F.pos.y - ACFT.hg) * 3.281),
    agl = Math.max(0, Math.round(F.agl * 3.281)),
    vs = Math.round((F.vs * 196.85) / 50) * 50,
    fl = F.flaps === 0 ? '0°' : F.flaps < 1 ? '10°' : '30°';
  const t =
    `<b>${kt}</b> kt · <b>${ft}</b> ft` +
    (agl < 1500 ? ` <small>(sol ${agl})</small>` : '') +
    `<br>${vs > 0 ? '▲' : vs < 0 ? '▼' : '■'} ${Math.abs(vs)} ft/min · Gaz ${Math.round(F.thr * 100)} % · Volets ${fl}`;
  const fi = $('finst');
  if (fi.innerHTML !== t) fi.innerHTML = t;
  const w =
    FLY.crashT > 0
      ? '💥 ' + FLY.crashMsg
      : F.stall
        ? '⚠ DÉCROCHAGE — pousse le manche, plein gaz'
        : !F.onGround && F.agl < 60 && F.vs < -4
          ? '⚠ TROP RAPIDE VERS LE SOL'
          : F.onGround && F.ias > 3 && F.ias < 26 && F.thr > 0.5
            ? 'Accélère… rotation à 55 kt'
            : F.onGround && F.ias >= 26
              ? 'Tire le joystick vers toi pour décoller!'
              : '';
  const fw = $('fwarn');
  if (fw.textContent !== w) fw.textContent = w;
  fw.style.display = w ? 'block' : 'none';
  $('fthrf').style.height = Math.round(F.thr * 100) + '%';
  const fb = $('fflap');
  if (fb.textContent !== 'Volets ' + fl) fb.textContent = 'Volets ' + fl;
  /* horizon artificiel + cap */
  const cv = $('fhor'),
    g = cv.getContext('2d'),
    e = new THREE.Euler().setFromQuaternion(F.q, 'YXZ'),
    S = cv.width,
    c = S / 2;
  g.save();
  g.clearRect(0, 0, S, S);
  g.beginPath();
  g.arc(c, c, c - 2, 0, 7);
  g.clip();
  g.translate(c, c);
  g.rotate(-e.z);
  const py = -e.x * S * 1.2;
  g.fillStyle = '#4a90d9';
  g.fillRect(-S, -S * 2 + py, S * 2, S * 2);
  g.fillStyle = '#8d6e3f';
  g.fillRect(-S, py, S * 2, S * 2);
  g.strokeStyle = '#fff';
  g.lineWidth = 2;
  g.beginPath();
  g.moveTo(-S, py);
  g.lineTo(S, py);
  for (const k of [-2, -1, 1, 2]) {
    const yy = py - k * 0.1745 * S * 1.2;
    g.moveTo(-10, yy);
    g.lineTo(10, yy);
  }
  g.stroke();
  g.restore();
  g.strokeStyle = '#ffd23f';
  g.lineWidth = 3;
  g.beginPath();
  g.moveTo(c - 26, c);
  g.lineTo(c - 8, c);
  g.lineTo(c, c + 6);
  g.lineTo(c + 8, c);
  g.lineTo(c + 26, c);
  g.stroke();
  /* cap : 0 = nord (-z) */
  const hdg = (((PI - e.y) * 180) / PI + 360) % 360;
  g.fillStyle = 'rgba(16,34,58,.8)';
  g.fillRect(c - 20, 2, 40, 16);
  g.fillStyle = '#fff';
  g.font = 'bold 12px sans-serif';
  g.textAlign = 'center';
  g.fillText(String(Math.round(hdg) % 360).padStart(3, '0') + '°', c, 14);
}

/* ---------- son du moteur et du vent ---------- */
export function planeSound(F) {
  const a = F ? ac() : null;
  if (FLY.snd && FLY.snd.a !== AC && F) FLY.snd = null; // contexte audio recréé (pas seulement suspendu)
  if (F && a && !FLY.snd) {
    try {
      const o = a.createOscillator(),
        o2 = a.createOscillator(),
        f = a.createBiquadFilter(),
        g = a.createGain(),
        n = a.createBufferSource(),
        nf = a.createBiquadFilter(),
        ng = a.createGain(),
        len = a.sampleRate * 2,
        buf = a.createBuffer(1, len, a.sampleRate),
        ch = buf.getChannelData(0);
      for (let i = 0; i < len; i++) ch[i] = Math.random() * 2 - 1;
      o.type = 'sawtooth';
      o2.type = 'square';
      f.type = 'lowpass';
      f.frequency.value = 300;
      g.gain.value = 0;
      o.connect(f);
      o2.connect(f);
      f.connect(g).connect(MASTER || a.destination);
      n.buffer = buf;
      n.loop = true;
      nf.type = 'bandpass';
      nf.frequency.value = 900;
      nf.Q.value = 0.5;
      ng.gain.value = 0;
      n.connect(nf)
        .connect(ng)
        .connect(MASTER || a.destination);
      o.start();
      o2.start();
      n.start();
      FLY.snd = { o, o2, f, g, n, ng, nf, a };
    } catch (e) {}
  } else if (!F && FLY.snd) {
    const s = FLY.snd;
    FLY.snd = null;
    try {
      const t = s.a.currentTime;
      s.g.gain.setTargetAtTime(0, t, 0.1);
      s.ng.gain.setTargetAtTime(0, t, 0.1);
      s.o.stop(t + 0.5);
      s.o2.stop(t + 0.5);
      s.n.stop(t + 0.5);
    } catch (e) {}
  }
  /* paramètres mis à jour 8 fois par seconde (moins d'événements d'automatisation audio, plus léger pour Safari) */
  if (F && FLY.snd && PV.t - (FLY.sndT || -9) > 0.125) {
    FLY.sndT = PV.t;
    const s = FLY.snd,
      t = s.a.currentTime,
      rpm = FLY.crashT > 0 ? 0 : 0.3 + F.thr * 0.7 + Math.min(0.15, F.ias / 400);
    s.o.frequency.setTargetAtTime(18 + rpm * 62, t, 0.2);
    s.o2.frequency.setTargetAtTime(9 + rpm * 31, t, 0.2);
    s.f.frequency.setTargetAtTime(180 + rpm * 700, t, 0.2);
    s.g.gain.setTargetAtTime(rpm ? 0.02 + rpm * 0.03 : 0, t, 0.2);
    s.ng.gain.setTargetAtTime(Math.min(0.06, (F.ias / 60) ** 2 * 0.05), t, 0.3);
    s.nf.frequency.setTargetAtTime(500 + F.ias * 20, t, 0.3);
  }
}

/* ---------- mise à jour (appelée par update de loop.js) ---------- */
export function updatePlanes(dt) {
  if (!FLY.on) return;
  const P = FLY.P,
    F = P.F,
    { pt: _pt, q: _q } = FLY;
  FLY.dt = dt;
  /* la pose a été interrompue (téléport, menu…) : on sort proprement */
  if (!PV.pose || PV.pose.extra !== 'avion') {
    const air = !F.onGround;
    endFlight();
    if (air) resetPlane(P);
    return;
  }
  if (FLY.crashT > 0) {
    planeSound(F);
    flyHud();
    updateBoom(dt);
    if (PV.t - PV.lastDrag > 1.2) PV.camYaw += dt * 0.35;
    if (PV.t - FLY.crashT > 3.6) $('fade').style.opacity = '1';
    if (PV.t - FLY.crashT > 4.6) {
      boomEnd();
      FLY.view = FLY.view0 || 0;
      resetPlane(P);
      FLY.crashT = -9;
      FLY.P = P;
      FLY.cf.set(0, 0, 1).applyQuaternion(P.F.q);
      PV.camYaw = new THREE.Euler().setFromQuaternion(P.F.q, 'YXZ').y;
      $('fade').style.opacity = '';
      toast("L'avion a été remis sur l'aire de stationnement.");
    }
    seatPlayer(P);
    return;
  }
  /* commandes : joystick = manche (courbe douce), clavier R/F = gaz, B = freins, V = volets, C = vue */
  const jx = PV.JOYX || 0,
    jy = PV.JOYY || 0,
    cur = v => Math.sign(v) * Math.abs(v) ** 1.6;
  if (keys.KeyR) F.thr = Math.min(1, F.thr + dt * 0.6);
  if (keys.KeyF) F.thr = Math.max(0, F.thr - dt * 0.6);
  if (keys.KeyV && !FLY.kv) cycleFlaps();
  FLY.kv = keys.KeyV;
  if (keys.KeyC && !FLY.kc) nextView();
  FLY.kc = keys.KeyC;
  const inp = {
    pitch: cur(jy),
    roll: cur(jx),
    yaw: (keys.KeyX ? 1 : 0) - (keys.KeyZ ? 1 : 0),
    brake: Math.max(FLY.brake, keys.KeyB ? 1 : 0),
  };
  FLY.inp = inp;
  /* zone de vol : au-delà, l'avion est ramené vers la ville */
  const out = Math.hypot(F.pos.x + 200, F.pos.z + 250) > 1700;
  if (out && !F.onGround) {
    const e = new THREE.Euler().setFromQuaternion(F.q, 'YXZ'),
      want = Math.atan2(-200 - F.pos.x, -250 - F.pos.z);
    inp.roll = Math.max(-0.6, Math.min(0.6, -angDiff(e.y, want) * 1.5 - e.z * 1.2));
    if (PV.t - (FLY.outT || -9) > 4) {
      FLY.outT = PV.t;
      toast('Limite de la zone de vol : demi-tour vers Petiteville.');
    }
  }
  /* pas de simulation fins (stabilité) */
  const n = Math.ceil(dt / 0.008),
    h = dt / n,
    prevX = F.pos.x,
    prevZ = F.pos.z;
  let ev = null;
  FLY.airT0 = FLY.airT || 0;
  for (let k = 0; k < n && !ev; k++) ev = flightStep(F, h, inp, planeSurf);
  /* garde-fou : un état de vol invalide (NaN) remet l'avion à sa place au lieu de tout briser */
  if (!Number.isFinite(F.pos.x + F.pos.y + F.pos.z + F.vel.x + F.vel.y + F.vel.z + F.q.w)) {
    resetPlane(P);
    return;
  }
  FLY.airT = F.onGround ? 0 : (FLY.airT || 0) + dt;
  if (ev && ev.crash) planeCrash(ev.crash);
  else if (ev && ev.touch != null && FLY.airT0 > 2) {
    const fpm = Math.round(ev.touch * 196.85);
    noise(0.25, 2400, 0.25);
    toast(
      fpm < 200
        ? 'Atterrissage en douceur! (' + fpm + ' ft/min) 👏'
        : fpm < 500
          ? 'Bon atterrissage (' + fpm + ' ft/min)'
          : 'Atterrissage dur… (' + fpm + ' ft/min)',
    );
  }
  /* obstacles : centre, nez, queue, bouts d'aile */
  if (FLY.crashT < 0) {
    for (const [lx, ly, lz] of [
      [0, -1.2, 0],
      [0, -0.5, 2.6],
      [0, 0.8, -4.6],
      [5.5, 0.8, 0.15],
      [-5.5, 0.8, 0.15],
    ]) {
      _pt.set(lx, ly, lz).applyQuaternion(F.q).add(F.pos);
      const gh = gridH(_pt.x, _pt.z);
      if (gh > 1 && _pt.y < gh) {
        if (F.onGround && F.ias < 7) {
          /* au roulage lent : on s'arrête contre l'obstacle */
          F.pos.x = prevX;
          F.pos.z = prevZ;
          F.vel.set(0, 0, 0);
          if (PV.t - (FLY.bumpT || -9) > 2) {
            FLY.bumpT = PV.t;
            toast('Obstacle! Recule en tournant (joystick sur le côté) ou coupe les gaz.');
          }
        } else planeCrash(F.onGround ? "L'avion a percuté un obstacle!" : "Collision! L'avion a percuté un bâtiment.");
        break;
      }
    }
  }
  /* avertisseur de décrochage (bips espacés, pas de « toc toc ») */
  if (FLY.crashT < 0 && !F.onGround && F.alpha > ACFT.astall - 0.04 - F.flaps * 0.02 && PV.t > FLY.hornT) {
    FLY.hornT = PV.t + 0.45;
    tone(1250, 0.3, 0, 'square', 0.035);
  }
  /* caméra : suit le cap (après 1,2 s sans glisser le doigt à droite) */
  _q.copy(F.q);
  _pt.set(0, 0, 1).applyQuaternion(_q);
  FLY.cf.lerp(_pt, 1 - Math.exp(-dt * 3)).normalize();
  if (PV.t - PV.lastDrag > 1.2) {
    const yaw = Math.atan2(FLY.cf.x, FLY.cf.z);
    PV.camYaw += angDiff(PV.camYaw, yaw) * Math.min(1, dt * 3);
  }
  /* animation : hélice, gouvernes */
  const u = P.g.userData,
    rpm = 0.3 + F.thr * 0.7;
  u.prop.rotation.z += dt * rpm * 60;
  u.disc.material.opacity = 0.1 + rpm * 0.15;
  u.elev.rotation.x = -inp.pitch * 0.35;
  u.ails[0].rotation.x = inp.roll * 0.3;
  u.ails[1].rotation.x = -inp.roll * 0.3;
  u.rud.rotation.y = -(inp.yaw + (F.onGround ? jx : 0)) * 0.3;
  syncPlane(P);
  seatPlayer(P);
  /* brouillard et distance de vue selon l'altitude */
  const alt = Math.max(0, F.pos.y);
  /* (plafonné : tout redessiner jusqu'à l'horizon fait planter Safari sur iPhone) */
  scene.fog.near = 90 + Math.min(300, alt);
  scene.fog.far = 450 + Math.min(450, alt * 2.5);
  planeSound(F);
  flyHud();
}
/* le joueur assis au siège du pilote (caché en vue cockpit) */
export function seatPlayer(P) {
  const F = P.F,
    p = PV.player,
    _pt = FLY.pt;
  _pt.set(0.3, -1.0, 0.15).applyQuaternion(F.q).add(F.pos);
  p.position.copy(_pt);
  p.quaternion.copy(F.q);
  p.visible = FLY.view !== 1 && FLY.crashT < 0;
}
export function cycleFlaps() {
  const F = FLY.P && FLY.P.F;
  if (!F) return;
  F.flaps = F.flaps === 0 ? 0.5 : F.flaps < 1 ? 1 : 0;
  noise(0.5, 300, 0.08);
}

export function init() {
  Object.assign(FLY, {
    v: new THREE.Vector3(),
    l: new THREE.Vector3(),
    p: new THREE.Vector3(),
    pt: new THREE.Vector3(),
    q: new THREE.Quaternion(),
  });
  /* barre des gaz : glisser verticalement */
  const bar = $('fthr');
  const setThr = e => {
    const r = bar.getBoundingClientRect(),
      v = 1 - (e.clientY - r.top) / r.height;
    if (FLY.P) FLY.P.F.thr = Math.max(0, Math.min(1, v));
  };
  let tid = null;
  bar.addEventListener('pointerdown', e => {
    e.preventDefault();
    tid = e.pointerId;
    try {
      bar.setPointerCapture(e.pointerId);
    } catch (_) {}
    setThr(e);
  });
  bar.addEventListener('pointermove', e => e.pointerId === tid && setThr(e));
  for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture'])
    bar.addEventListener(ev, e => {
      if (e.pointerId === tid) tid = null;
    });
  for (const ev of ['touchstart', 'touchmove']) bar.addEventListener(ev, e => e.preventDefault(), { passive: false });
  $('fflap').addEventListener('pointerdown', e => {
    e.preventDefault();
    cycleFlaps();
  });
  const brk = $('fbrk');
  brk.addEventListener('pointerdown', e => {
    e.preventDefault();
    FLY.brake = 1;
    brk.classList.add('on');
  });
  for (const ev of ['pointerup', 'pointercancel', 'pointerleave'])
    brk.addEventListener(ev, () => {
      FLY.brake = 0;
      brk.classList.remove('on');
    });
  $('fview').addEventListener('pointerdown', e => {
    e.preventDefault();
    nextView();
  });
}
