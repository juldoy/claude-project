import * as THREE from 'three';
import { PV } from '../core/state.js';
import { kaching, noise, tone } from '../audio.js';
import { PI, scene } from '../core/engine.js';
import { M, colliders, emit, once } from '../core/textures.js';
import { person } from '../characters.js';
import { spots } from './city.js';
import { enter, exitTo } from './doors.js';
import { hold } from '../player/eat.js';
import { setPose, standUp } from '../player/player.js';
import { toast } from '../ui/hud.js';
import { HQ, startAlert } from './heroHQ.js';
import { boltFx, boltPath, capeGeo, capeMat, emblemMat, startPower } from './heroTeam.js';

/* ---------- Activités du QG des Gardiens Boréals (heroHQ.js) ----------
   Entraînement contre les drones, haltère géant, tube de transformation (cape qu'on garde en ville), téléporteurs,
   expériences du labo, carte holographique, bouton d'alerte, briefing, Dr Vortex en cellule, smoothies.
   Tout est créé au build à sa vraie place ; animé seulement dans le QG (sauf la cape du joueur). */
const HG = { drones: null, lift: null, tube: null, cape: null, tp: null, lab: null, vortex: null, brief: null };
const GV = { a: null, b: null, w: null, l: null }; /* vecteurs de travail (créés au build) */
const DRONE_T = 30; /* durée d'une séance (s) */
/* bras du joueur remis au repos (standUp ne remet que la rotation x) */
function resetArms() {
  const A = PV.player.userData.arms;
  A[0].rotation.set(0, 0, -0.08);
  A[1].rotation.set(0, 0, 0.08);
}
/* caméra spéciale d'une activité : la retirer seulement si c'est encore la sienne */
function dropCam(fn) {
  if (PV.CAMFN && PV.CAMFN === fn) {
    PV.CAMFN = null;
    PV.camYaw = PV.face;
  }
}

export function buildHQGames(S) {
  const { f, spot, ox, oz } = S;
  Object.assign(GV, { a: new THREE.Vector3(), b: new THREE.Vector3(), w: new THREE.Vector3(), l: new THREE.Vector3() });
  buildVortex(S);
  /* ---- carte holographique ---- */
  spot(0, 7.9, 'Carte holographique de la ville', holoView, 1);
  /* ---- bouton d'alerte ---- */
  f(0.7, 1, 0.7, 0x37474f, 2.6, 11.2);
  const btn = new THREE.Mesh(
    once('hqBtn', () => new THREE.SphereGeometry(0.22, 14, 8, 0, PI * 2, 0, PI / 2)),
    emit(0xff1744),
  );
  btn.position.set(ox + 2.6, 1, oz + 11.2);
  btn.userData.btn = 1;
  scene.add(btn);
  HG.btn = btn;
  spots.push({
    x: ox + 2.6,
    z: oz + 10.2,
    r: 1,
    where: HQ.i,
    label: 'Déclencher l’alerte générale',
    cond: () => !HQ.alert,
    act: () => {
      btn.scale.y = 0.4;
      startAlert();
    },
  });
  buildDrones(S);
  buildLift(S);
  buildTube(S);
  buildTeleport(S);
  buildLabGame(S);
  /* ---- smoothies ---- */
  spot(
    -12.2,
    11.5,
    'Prendre un smoothie (gratuit)',
    () => {
      hold('slush');
      toast('Smoothie « Super Boréal » : bleuets, mangue et une pincée d’aurore.');
    },
    0.9,
  );
  /* ---- briefing : s'asseoir lance la présentation ---- */
  for (const s of spots)
    if (s.where === HQ.i && s.label === "S'asseoir au briefing") {
      const sit = s.act;
      s.act = () => {
        sit();
        if (!PV.pose) return;
        PV.pose.cam = true;
        PV.pose.brief = true;
        PV.CAMFN = () => ({ p: GV.w.set(ox + 16.5, 2.9, oz + 5.2), l: GV.l.set(ox + 16.5, 2.1, oz + 13.8) });
        PV.CAMFN.look = true;
        PV.snap = true;
        HQ.brief.on = true;
        HQ.brief.t0 = PV.t;
        HQ.brief.k = -1;
      };
    }
}

/* ===== Dr Vortex, dans sa cellule ===== */
const VORTEX_LINES = [
  'Ce champ de force ne me retiendra pas éternellement…',
  'Les Gardiens? Pfff. Mes robots reviendront!',
  'Un conseil : ne touche jamais au bouton rouge. Hé hé.',
  'Un jour, Petiteville s’appellera Vortexville!',
  'Tu as l’air brave. Tu voudrais pas ouvrir la cellule? Non?',
];
function buildVortex(S) {
  const { ox, oz } = S,
    x = ox + HQ.cell.x,
    z = oz + HQ.cell.z;
  const v = person(0x1b1b1b, 0xb71c1c, 0xcfd8dc, 0xeeeeee, false, {
    top: 'long',
    skirt: false,
    plain: true,
    shoe: 0xb71c1c,
    style: 'slick',
    beard: 'goatee',
    hat: false,
    shades: false,
    build: 'fit',
  });
  v.position.set(x, 0.25, z);
  v.rotation.y = -PI / 2;
  v.userData.noShove = true;
  const cape = new THREE.Mesh(capeGeo(0.5, 1.2), capeMat(0x7f0000));
  cape.position.set(0, 1.46, -0.16);
  cape.rotation.x = 0.1;
  v.add(cape);
  /* tourbillon rouge dans son dos */
  const sw = new THREE.Group();
  for (let k = 0; k < 3; k++) {
    const a = new THREE.Mesh(
      once('hqVtx', () => new THREE.TorusGeometry(0.5, 0.04, 6, 24, PI * 1.3)),
      new THREE.MeshBasicMaterial({
        color: 0xff1744,
        transparent: true,
        opacity: 0.8,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    a.scale.setScalar(0.6 + k * 0.35);
    a.rotation.z = k * 2;
    sw.add(a);
  }
  sw.position.set(0, 1.2, -0.45);
  v.add(sw);
  HG.vortex = { v, sw, x, z, t: 0, talk: 0 };
  spots.push({
    x: x - 2.9,
    z,
    r: 1.2,
    where: HQ.i,
    label: 'Parler au Dr Vortex',
    act: () => {
      const V = HG.vortex;
      V.talk = 2.5;
      HQ.cell.flash = 1;
      noise(0.3, 3000, 0.08);
      tone(110, 0.5, 0, 'sawtooth', 0.06);
      toast('Dr Vortex : « ' + VORTEX_LINES[Math.floor(Math.random() * VORTEX_LINES.length)] + ' »', 4000);
    },
  });
}
function updateVortex(dt, t) {
  const V = HG.vortex,
    g = V.v,
    A = g.userData.arms;
  V.talk = Math.max(0, V.talk - dt);
  V.sw.rotation.z = t * (V.talk > 0 ? 9 : 2.5);
  if (V.talk > 0) {
    /* il frappe le champ de force, tourné vers le joueur */
    g.rotation.y = -PI / 2;
    g.position.x = V.x - 0.9;
    const s = Math.abs(Math.sin(V.talk * 6));
    A[0].rotation.set(-1.5 - s * 0.3, 0, -0.1);
    A[1].rotation.set(-1.5 - s * 0.3, 0, 0.1);
    return;
  }
  /* fait les cent pas */
  V.t += dt;
  const u = Math.sin(V.t * 0.5);
  g.position.x = V.x + u * 0.8;
  g.rotation.y = Math.cos(V.t * 0.5) > 0 ? PI / 2 : -PI / 2;
  const s = Math.sin(V.t * 4) * 0.35;
  g.userData.legs[0].rotation.x = s;
  g.userData.legs[1].rotation.x = -s;
  A[0].rotation.set(0.25, 0, -0.35);
  A[1].rotation.set(0.25, 0, 0.35);
}

/* ===== carte holographique ===== */
function holoView() {
  const ox = HQ.ox;
  setPose('stand', ox, 7.75, PI, 'hqholo', [ox, 8.4], 0);
  PV.pose.cam = true;
  PV.pose.btn = () => ({ label: 'Quitter la carte', act: standUp });
  PV.CAMFN = () => ({ p: GV.w.set(ox + 1.4, 4.4, 10.2), l: GV.l.set(ox, 2, 5) });
  PV.CAMFN.look = true;
  PV.snap = true;
  toast(
    HQ.alert
      ? 'Carte : ALERTE au port, robots du Dr Vortex repérés.'
      : 'Carte : port calme, centre-ville calme, une mascotte perdue à Fantasia (rien de grave).',
    4500,
  );
}

/* ===== ENTRAÎNEMENT CONTRE LES DRONES ===== */
function buildDrones(S) {
  const { ox, oz } = S,
    cx = ox - 17.5,
    cz = oz - 15.5,
    px = ox - 11.6,
    pz = oz - 15.5; /* le joueur se tient à l'est de la salle et vise vers l'ouest */
  const body = M(0x37474f, 0.3, 0.8),
    eye = emit(0xff1744);
  const list = [];
  for (let k = 0; k < 6; k++) {
    const d = new THREE.Group();
    const b = new THREE.Mesh(
      once('hqDrB', () => new THREE.SphereGeometry(0.24, 12, 8)),
      body,
    );
    d.add(b);
    const e = new THREE.Mesh(
      once('hqDrE', () => new THREE.SphereGeometry(0.08, 8, 6)),
      eye,
    );
    e.position.z = 0.21;
    d.add(e);
    const r = new THREE.Mesh(
      once('hqDrR', () => new THREE.TorusGeometry(0.36, 0.035, 6, 20)),
      M(0x90a4ae, 0.3, 0.7),
    );
    r.rotation.x = PI / 2;
    d.add(r);
    d.position.set(cx, 1.5, cz + k);
    d.visible = false;
    d.userData.drone = 1;
    scene.add(d);
    list.push({
      m: d,
      a: k * 1.05,
      r: 0.6 + (k % 3) * 0.2,
      y: 1.4 + (k % 3) * 0.7,
      sp: (k % 2 ? 1 : -1) * (0.5 + k * 0.08),
      fall: 0,
      back: 0,
    });
  }
  const H = { g: { position: new THREE.Vector3(cx, 0, cz) } };
  const beam = boltFx(H, 0x18ffff, 6);
  const ret = new THREE.Mesh(
    new THREE.RingGeometry(0.22, 0.3, 24),
    new THREE.MeshBasicMaterial({
      color: 0x69f0ae,
      transparent: true,
      opacity: 0.8,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
  );
  ret.position.set(cx, 1.6, cz);
  ret.visible = false;
  scene.add(ret);
  HG.drones = { list, cx, cz, beam, ret, on: false, t: 0, score: 0, cool: 0, shotT: 0 };
  const best = () => +(localStorage.getItem('pv_hq_best') || 0);
  const sp = {
    x: px,
    z: pz,
    r: 1.2,
    where: HQ.i,
    label: 'Entraînement : drones (30 s)',
    act: () => {
      const D = HG.drones;
      if (D.on) return shoot();
      D.on = true;
      D.t = 0;
      D.score = 0;
      D.list.forEach((q, k) => {
        q.fall = 0;
        q.back = 0;
        q.m.visible = true;
        q.a = k * 1.05;
      });
      setPose('stand', px, pz, -PI / 2, 'hqdrone', [px + 1, pz], 0);
      PV.pose.cam = true;
      PV.pose.joy = true;
      PV.pose.btn = () => ({
        label: 'TIRER! · ' + D.score + ' · ' + Math.max(0, Math.ceil(DRONE_T - D.t)) + ' s',
        act: shoot,
      });
      PV.CAMFN = D.cam = () => {
        const P = PV.player.position,
          fx = Math.sin(PV.face),
          fz = Math.cos(PV.face);
        return { p: GV.w.set(P.x - fx * 2.2, 2.5, P.z - fz * 2.2), l: GV.l.set(P.x + fx * 6, 1.7, P.z + fz * 6) };
      };
      PV.snap = true;
      toast('Tourne avec le joystick, tire quand le viseur devient vert! Record : ' + best(), 4000);
    },
  };
  spots.push(sp);
}
function aimed() {
  const D = HG.drones,
    P = PV.player.position;
  let best = null,
    bd = 0.32;
  for (const q of D.list) {
    if (q.fall || q.back) continue;
    const dx = q.m.position.x - P.x,
      dz = q.m.position.z - P.z;
    let da = Math.atan2(dx, dz) - PV.face;
    da = Math.atan2(Math.sin(da), Math.cos(da));
    if (Math.abs(da) < bd) {
      bd = Math.abs(da);
      best = q;
    }
  }
  return best;
}
function shoot() {
  const D = HG.drones;
  if (!D.on || D.cool > 0) return;
  D.cool = 0.28;
  D.shotT = 0.18;
  const P = PV.player.position,
    q = aimed();
  GV.a.set(P.x + Math.sin(PV.face) * 0.5, 1.35, P.z + Math.cos(PV.face) * 0.5);
  if (q) {
    GV.b.copy(q.m.position);
    q.fall = 0.001;
    D.score++;
    tone(1200, 0.08, 0, 'square', 0.05);
    tone(300, 0.25, 0.05, 'sawtooth', 0.05);
  } else {
    GV.b.set(P.x + Math.sin(PV.face) * 9, 1.8, P.z + Math.cos(PV.face) * 9);
    tone(700, 0.1, 0, 'triangle', 0.04);
  }
  D.beam.a.copy(GV.a);
  D.beam.c.copy(GV.b);
  PV.player.userData.arms[1].rotation.set(-1.55, 0, 0.05);
}
function endDrones() {
  const D = HG.drones;
  D.on = false;
  D.list.forEach(q => (q.m.visible = false));
  D.ret.visible = false;
  D.beam.seg.forEach(s => (s.visible = false));
  if (PV.pose && PV.pose.extra === 'hqdrone') standUp();
  dropCam(D.cam);
  resetArms();
  const best = +(localStorage.getItem('pv_hq_best') || 0);
  if (D.score > best) localStorage.setItem('pv_hq_best', D.score);
  return best;
}
function updateDrones(dt, t) {
  const D = HG.drones;
  if (!D.on) return;
  D.t += dt;
  if (!PV.pose || PV.pose.extra !== 'hqdrone' || PV.inside !== HQ.i) {
    endDrones();
    return;
  }
  if (D.t >= DRONE_T) {
    const best = endDrones();
    kaching();
    toast(
      'Fin! ' +
        D.score +
        ' drones détruits.' +
        (D.score > best ? ' Nouveau record!' : ' Record : ' + best) +
        (D.score >= 15 ? ' Digne d’un Gardien!' : ''),
      4500,
    );
    return;
  }
  /* le joystick tourne le joueur */
  PV.face -= PV.JOYX * dt * 2.2;
  PV.player.rotation.y = PV.face;
  D.cool -= dt;
  const A = PV.player.userData.arms[1];
  A.rotation.x = Math.min(0, A.rotation.x + dt * 3);
  for (const q of D.list) {
    const m = q.m;
    if (q.back) {
      q.back -= dt;
      if (q.back <= 0) {
        q.back = 0;
        q.fall = 0;
        q.a += 2.5;
        m.visible = true;
        m.rotation.set(0, 0, 0);
      }
      continue;
    }
    if (q.fall) {
      /* abattu : tombe en tournoyant, disparaît puis revient ailleurs */
      q.fall += dt;
      m.position.y -= dt * (2 + q.fall * 8);
      m.rotation.x += dt * 9;
      m.rotation.z += dt * 6;
      if (m.position.y < 0.25) {
        m.visible = false;
        q.back = 1.2;
      }
      continue;
    }
    q.a += dt * q.sp * (1 + D.t / 30);
    const r = q.r;
    m.position.set(D.cx + Math.cos(q.a) * 3.6 * r, q.y + Math.sin(t * 2 + q.a) * 0.4, D.cz + Math.sin(q.a) * 8 * r);
    m.rotation.y = Math.atan2(PV.player.position.x - m.position.x, PV.player.position.z - m.position.z);
  }
  /* viseur */
  const P = PV.player.position,
    ok = !!aimed();
  D.ret.visible = true;
  D.ret.position.set(P.x + Math.sin(PV.face) * 5, 1.8, P.z + Math.cos(PV.face) * 5);
  D.ret.rotation.y = PV.face;
  D.ret.material.color.setHex(ok ? 0x69f0ae : 0xffffff);
  D.ret.scale.setScalar(ok ? 1.3 : 1);
  /* rayon */
  D.shotT -= dt;
  const show = D.shotT > 0;
  if (show) boltPath(D.beam, 0, 6, D.beam.a, D.beam.c, 0.05);
  D.beam.seg.forEach(s => (s.visible = show));
}

/* ===== HALTÈRE GÉANT ===== */
function buildLift(S) {
  const { ox, oz } = S,
    x = ox,
    z = oz - 14.6;
  const g = new THREE.Group();
  const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.8, 10), M(0xb0bec5, 0.25, 0.9));
  bar.rotation.z = PI / 2;
  g.add(bar);
  for (const s of [-1, 1])
    for (const k of [0, 1]) {
      const p = new THREE.Mesh(
        once('hqBigP', () => new THREE.CylinderGeometry(0.45, 0.45, 0.16, 20)),
        M(k ? 0xff6d00 : 0x212121, 0.5),
      );
      p.rotation.z = PI / 2;
      p.position.x = s * (1.05 + k * 0.18);
      g.add(p);
    }
  g.position.set(x, 0.45, z);
  g.userData.lift = 1;
  scene.add(g);
  colliders.push({ x0: x - 1.5, x1: x + 1.5, z0: z - 0.45, z1: z + 0.45, h: 0.9 });
  {
    const l = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 0.35), emit(0xff6d00));
    l.position.set(x, 0.02, z + 1.3);
    l.rotation.x = -PI / 2;
    scene.add(l);
  }
  HG.lift = { g, x, z, on: false, v: 0, t: 0, ok: 0 };
  spots.push({
    x,
    z: z + 1.3,
    r: 1.1,
    where: HQ.i,
    label: 'Soulever l’haltère géant (500 kg)',
    act: () => {
      const L = HG.lift;
      if (L.on) return liftPush();
      L.on = true;
      L.v = 0;
      L.t = 0;
      L.ok = 0;
      setPose('stand', x, z + 0.58, PI, 'hqlift', [x, z + 1.4], 0);
      PV.pose.cam = true;
      PV.pose.btn = () => ({ label: L.ok ? 'BRAVO!' : 'POUSSER! (tape vite)', act: liftPush });
      PV.CAMFN = L.cam = () => ({ p: GV.w.set(x + 3.4, 2.1, z + 3.3), l: GV.l.set(x, 1.3, z) });
      PV.snap = true;
      toast('Tape le bouton très vite pour soulever l’haltère!', 3000);
    },
  });
}
function liftPush() {
  const L = HG.lift;
  if (!L.on || L.ok) return;
  L.v = Math.min(1, L.v + 0.085);
  noise(0.05, 200, 0.05);
}
function endLift() {
  const L = HG.lift;
  L.on = false;
  L.g.position.y = 0.45;
  if (PV.pose && PV.pose.extra === 'hqlift') standUp();
  dropCam(L.cam);
  resetArms();
}
function updateLift(dt) {
  const L = HG.lift;
  if (!L.on) return;
  if (!PV.pose || PV.pose.extra !== 'hqlift' || PV.inside !== HQ.i) return endLift();
  L.t += dt;
  if (L.ok) {
    L.ok += dt;
    L.v = 1;
    if (L.ok > 2.2) endLift();
  } else {
    L.v = Math.max(0, L.v - dt * 0.2);
    if (L.v >= 1) {
      L.ok = 0.001;
      kaching();
      toast('Incroyable! 500 kg au-dessus de ta tête. Basalte est impressionné!', 4000);
      startPower(HQ.by.basalte, true);
    } else if (L.t > 9) {
      toast('Presque! Il faut taper encore plus vite.', 3000);
      return endLift();
    }
  }
  /* la barre monte avec les bras (de la taille au-dessus de la tête) */
  L.g.position.y = 0.45 + L.v * 1.75 + (L.ok ? Math.sin(L.ok * 8) * 0.02 : Math.sin(L.t * 30) * 0.01);
  const A = PV.player.userData.arms,
    ax = -0.4 - L.v * 2.6;
  A[0].rotation.set(ax, 0, -0.25);
  A[1].rotation.set(ax, 0, 0.25);
}

/* ===== TUBE DE TRANSFORMATION : cape, emblème et aura qu'on garde partout ===== */
const CAPE_C = [0x7e57c2, 0xc62828, 0x1565c0, 0x2e7d32, 0xffb300, 0x00897b];
function buildTube(S) {
  const { f, ox, oz } = S,
    x = ox + 5.5,
    z = oz - 11.5;
  f(2, 0.15, 2, 0x37474f, 5.5, -11.5, 0, false);
  const glass = new THREE.Mesh(
    new THREE.CylinderGeometry(0.85, 0.85, 2.7, 28, 1, true),
    new THREE.MeshStandardMaterial({
      color: 0xb2ebf2,
      transparent: true,
      opacity: 0.25,
      roughness: 0.05,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  glass.position.set(x, 1.5, z);
  scene.add(glass);
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 0.3, 28), M(0x37474f, 0.4, 0.6));
  cap.position.set(x, 3, z);
  scene.add(cap);
  const rings = [];
  for (let k = 0; k < 3; k++) {
    const r = new THREE.Mesh(
      once('hqTubeR', () => new THREE.TorusGeometry(0.8, 0.04, 6, 32)),
      new THREE.MeshBasicMaterial({
        color: 0x18ffff,
        transparent: true,
        opacity: 0.85,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    r.rotation.x = PI / 2;
    r.position.set(x, 0.3 + k * 0.9, z);
    scene.add(r);
    rings.push(r);
  }
  colliders.push({ x0: x - 0.95, x1: x + 0.95, z0: z - 0.95, z1: z + 0.95, h: 99 });
  HG.tube = { x, z, rings, on: false, t: 0, n: 0 };
  /* la cape du joueur (créée une fois, accrochée au joueur quand on la porte) */
  const cape = new THREE.Group();
  const cm = new THREE.Mesh(capeGeo(0.44, 1.05), capeMat(CAPE_C[0]).clone());
  cm.rotation.x = 0.15;
  cape.add(cm);
  const em = new THREE.Mesh(
    once('hqEmbG', () => new THREE.CircleGeometry(0.075, 20)),
    emblemMat(),
  );
  em.position.set(0, -0.2, 0.37);
  cape.add(em);
  const aura = new THREE.Mesh(
    new THREE.RingGeometry(0.45, 0.6, 28),
    new THREE.MeshBasicMaterial({
      color: 0x69f0ae,
      transparent: true,
      opacity: 0.5,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  aura.rotation.x = -PI / 2;
  aura.position.set(0, -1.41, 0.16);
  cape.add(aura);
  cape.position.set(x, 1.44, z - 0.16);
  cape.visible = false;
  cape.userData.cape = 1;
  scene.add(cape);
  HG.cape = { g: cape, m: cm, em, aura, on: false };
  const sp = {
    x,
    z: z + 1.35,
    r: 1.1,
    where: HQ.i,
    label: 'Tube de transformation : devenir un héros',
    act: () => {
      const T = HG.tube;
      if (T.on) return;
      if (HG.cape.on) {
        capeOff();
        toast('Costume rangé. Reviens quand tu veux!');
        return;
      }
      T.on = true;
      T.t = 0;
      setPose('stand', x, z, 0, 'hqtube', [x, z + 1.45], 0);
      PV.pose.cam = true;
      PV.pose.btn = () => ({ label: 'Transformation…', act: () => {} });
      PV.CAMFN = () => ({ p: GV.w.set(x + 1, 2, z + 3.4), l: GV.l.set(x, 1.3, z) });
      PV.snap = true;
      [262, 330, 392, 523, 659].forEach((n, k) => tone(n, 0.4, k * 0.35, 'sine', 0.07));
    },
  };
  sp.cond = () => {
    sp.label = HG.cape.on ? 'Tube : retirer le costume de héros' : 'Tube de transformation : devenir un héros';
    return true;
  };
  spots.push(sp);
}
function capeOn() {
  const Cp = HG.cape,
    T = HG.tube;
  Cp.m.material.color.setHex(CAPE_C[T.n++ % CAPE_C.length]);
  Cp.on = true;
  Cp.g.position.set(0, 1.44, -0.16);
  Cp.g.visible = true;
  PV.player.add(Cp.g);
}
function capeOff() {
  const Cp = HG.cape;
  Cp.on = false;
  Cp.g.visible = false;
}
function updateTube(dt) {
  const T = HG.tube;
  if (!T.on) return;
  T.t += dt;
  if (!PV.pose || PV.pose.extra !== 'hqtube') {
    T.on = false;
    if (T.t > 2.4 && !HG.cape.on) capeOn();
    resetArms();
    return;
  }
  T.rings.forEach((r, k) => {
    r.position.y = 0.2 + ((T.t * 1.4 + k / 3) % 1) * 2.6;
    r.scale.setScalar(1 + Math.sin(T.t * 10 + k) * 0.05);
  });
  const A = PV.player.userData.arms,
    k = Math.min(1, T.t / 1.5);
  A[0].rotation.set(-0.3 * k, 0, -1.2 * k - 0.08);
  A[1].rotation.set(-0.3 * k, 0, 1.2 * k + 0.08);
  if (T.t > 2.4 && !HG.cape.on) {
    capeOn();
    noise(0.4, 2500, 0.06);
  }
  if (T.t > 3.6) {
    T.on = false;
    standUp();
    resetArms();
    toast('Te voilà Gardien Boréal! Ta cape te suit partout en ville.', 4000);
  }
}
function updateCape(t) {
  const Cp = HG.cape;
  if (!Cp.on) return;
  if (Cp.g.parent !== PV.player) {
    Cp.g.position.set(0, 1.44, -0.16);
    PV.player.add(Cp.g); /* joueur recréé (nouveau look) */
  }
  const sit = PV.pose && (PV.pose.kind === 'sit' || PV.pose.kind === 'recline' || PV.pose.kind === 'lie');
  Cp.g.visible = !PV.driving && !sit;
  if (!Cp.g.visible) return;
  const sp = Math.min(1, Math.hypot(PV.mvx || 0, PV.mvz || 0) / 5);
  Cp.m.rotation.x = 0.15 + sp * 0.75 + Math.sin(t * (3 + sp * 6)) * (0.04 + sp * 0.06);
  Cp.aura.material.opacity = 0.35 + Math.sin(t * 3) * 0.15;
  Cp.aura.rotation.z = t;
}

/* ===== TÉLÉPORTEURS (QG ↔ place) ===== */
function buildTeleport(S) {
  const { ox, oz } = S,
    x = ox - 5.5,
    z = oz - 11.5;
  const pad = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.2, 0.12, 28), M(0x37474f, 0.4, 0.6));
  pad.position.set(x, 0.06, z);
  scene.add(pad);
  const rings = [];
  for (let k = 0; k < 2; k++) {
    const r = new THREE.Mesh(
      once('hqTpR', () => new THREE.TorusGeometry(0.95, 0.05, 6, 32)),
      new THREE.MeshBasicMaterial({
        color: 0x7c4dff,
        transparent: true,
        opacity: 0.8,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    r.rotation.x = PI / 2;
    r.position.set(x, 0.4 + k * 1.2, z);
    scene.add(r);
    rings.push(r);
  }
  for (let k = 0; k < 3; k++) {
    const a = (k / 3) * PI * 2;
    S.f(0.15, 2.6, 0.15, 0x546e7a, -5.5 + Math.cos(a) * 1.25, -11.5 + Math.sin(a) * 1.25, 0, true);
  }
  HG.tp = { x, z, rings, fx: 0 };
  const zap = () => {
    HG.tp.fx = 1;
    [300, 600, 1200].forEach((n, k) => tone(n, 0.2, k * 0.08, 'sine', 0.07));
  };
  spots.push({
    x,
    z,
    r: 1.1,
    where: HQ.i,
    label: 'Téléporteur : sortir sur la place',
    act: () => {
      standUp();
      zap();
      exitTo(HQ.i, () => {
        const [tx, tz] = HQ.tpOut;
        PV.player.position.set(tx, 0, tz - 1.4);
        PV.face = PI;
        PV.camYaw = PI;
        PV.snap = true;
      });
    },
  });
  spots.push({
    x: HQ.tpOut[0],
    z: HQ.tpOut[1],
    r: 1.1,
    where: -1,
    label: 'Téléporteur : entrer au QG',
    act: () => {
      zap();
      HQ.tp = true;
      enter(HQ.i);
    },
  });
}

/* ===== EXPÉRIENCES DU LABO ===== */
const EXPS = [
  ['mousse', 'Oups! Mousse verte partout. Le Dr Prisme note : « trop de levure cosmique ».'],
  ['fumee', 'Fumée arc-en-ciel! Le labo sent la barbe à papa.'],
  ['eclair', 'Un mini-éclair entre les électrodes! Volta serait fière.'],
  ['flotte', 'Le flacon flotte tout seul… antigravité réussie!'],
];
function buildLabGame(S) {
  const { f, ox, oz } = S,
    x = ox + 13.8,
    z = oz - 10;
  const fl = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.2, 0.45, 14), M(0x69f0ae, 0.1, 0.1));
  fl.position.set(x, 1.2, z);
  fl.userData.flask = 1;
  scene.add(fl);
  for (const s of [-1, 1]) f(0.08, 0.5, 0.08, 0xb0bec5, 13.8 + s * 0.6, -10.3, 0.95, false);
  const puffs = [];
  for (let k = 0; k < 9; k++) {
    const p = new THREE.Mesh(
      once('hqPuff', () => new THREE.SphereGeometry(0.16, 10, 8)),
      new THREE.MeshBasicMaterial({
        color: [0x69f0ae, 0xff4081, 0x40c4ff, 0xffd740, 0xb388ff][k % 5],
        transparent: true,
        opacity: 0.7,
        depthWrite: false,
      }),
    );
    p.position.set(x, 1.2, z);
    p.visible = false;
    scene.add(p);
    puffs.push(p);
  }
  const H = { g: { position: new THREE.Vector3(x, 0, z) } };
  const bolt = boltFx(H, 0xfff176, 6);
  HG.lab = { fl, puffs, bolt, x, z, on: false, t: 0, k: 0, last: -1 };
  spots.push({
    x,
    z: z + 1.2,
    r: 1,
    where: HQ.i,
    label: 'Lancer une expérience',
    act: () => {
      const L = HG.lab;
      if (L.on) return;
      let k;
      do k = Math.floor(Math.random() * EXPS.length);
      while (k === L.last);
      L.last = L.k = k;
      L.on = true;
      L.t = 0;
      tone(440, 0.15, 0, 'sine', 0.05);
      tone(660, 0.15, 0.15, 'sine', 0.05);
      startPower(HQ.by.prisme);
      setTimeout(() => toast(EXPS[k][1], 4000), 900);
    },
  });
}
function updateLab(dt, t) {
  const L = HG.lab;
  if (!L.on) return;
  L.t += dt;
  const u = L.t / 4,
    kind = EXPS[L.k][0];
  L.fl.material.emissive.setHex(u < 1 ? 0x1b5e20 : 0);
  if (kind === 'mousse')
    L.puffs.forEach((p, i) => {
      p.visible = u < 1;
      p.material.color.setHex(0x76ff03);
      const a = i * 0.7,
        e = Math.min(1, u * 3);
      p.position.set(
        L.x + Math.cos(a) * 0.2 * e,
        1.45 + e * 0.15 - Math.max(0, u - 0.3) * (i % 3) * 0.4,
        L.z + Math.sin(a) * 0.2 * e,
      );
      p.scale.setScalar(0.6 + e * (0.6 + (i % 3) * 0.3));
    });
  else if (kind === 'fumee')
    L.puffs.forEach((p, i) => {
      const w = (u * 1.6 + i / 9) % 1;
      p.visible = u < 1;
      p.material.color.setHex([0x69f0ae, 0xff4081, 0x40c4ff, 0xffd740, 0xb388ff][i % 5]);
      p.position.set(L.x + Math.sin(w * 8 + i) * 0.3 * w, 1.4 + w * 2.4, L.z + Math.cos(w * 8 + i) * 0.3 * w);
      p.scale.setScalar(0.5 + w * 2);
      p.material.opacity = 0.7 * (1 - w);
    });
  else if (kind === 'eclair') {
    const on = u < 1 && Math.floor(t * 14) % 3 !== 0;
    if (on) {
      GV.a.set(L.x - 0.6, 1.45, L.z - 0.3);
      GV.b.set(L.x + 0.6, 1.45, L.z - 0.3);
      boltPath(L.bolt, 0, 6, GV.a, GV.b, 0.12);
      if (Math.random() < 0.2) noise(0.04, 6000, 0.04);
    }
    L.bolt.seg.forEach(s => (s.visible = on));
  } else if (kind === 'flotte') {
    const e = Math.sin(Math.min(1, u) * PI);
    L.fl.position.y = 1.2 + e * 0.9;
    L.fl.rotation.y = t * 3;
    L.fl.rotation.z = Math.sin(t * 2) * 0.3 * e;
  }
  if (u >= 1) {
    L.on = false;
    L.puffs.forEach(p => (p.visible = false));
    L.bolt.seg.forEach(s => (s.visible = false));
    L.fl.position.y = 1.2;
    L.fl.rotation.set(0, 0, 0);
    L.puffs.forEach(p => (p.material.opacity = 0.7));
  }
}

/* ===== briefing (diapositives sur l'écran, une toutes les 4,5 s tant qu'on est assis) ===== */
const BRIEF_SLIDES = [
  ['MISSION DU JOUR', 'Robots repérés près du port.', 'Patrouille : Volta et Brasier.'],
  ['ÉQUIPE EN ALERTE', 'Marée surveille la baie.', 'Aurore survole la ville.'],
  ['RÈGLE N° 1', 'On protège les gens d’abord.', 'Toujours.'],
];
function drawBriefSlide(k) {
  const Bf = HQ.brief,
    g = Bf.g,
    [ti, a, b] = BRIEF_SLIDES[k];
  g.fillStyle = '#0d1b3d';
  g.fillRect(0, 0, 384, 224);
  g.fillStyle = '#ffd54f';
  g.fillRect(0, 0, 384, 46);
  g.fillStyle = '#0d1b3d';
  g.font = 'bold 28px sans-serif';
  g.fillText(ti, 16, 33);
  g.fillStyle = '#e0f7fa';
  g.font = '22px sans-serif';
  g.fillText(a, 16, 100);
  g.fillText(b, 16, 140);
  g.fillStyle = '#26c6da';
  g.fillText(k + 1 + ' / ' + BRIEF_SLIDES.length, 300, 205);
  Bf.t.needsUpdate = true;
}
function updateBrief() {
  const Bf = HQ.brief;
  if (!Bf.on) return;
  if (!PV.pose || !PV.pose.brief) {
    Bf.on = false;
    return;
  }
  const k = Math.floor((PV.t - Bf.t0) / 4.5) % BRIEF_SLIDES.length;
  if (k !== Bf.k) {
    Bf.k = k;
    drawBriefSlide(k);
    toast('Briefing · ' + BRIEF_SLIDES[k][0] + ' : ' + BRIEF_SLIDES[k][1] + ' ' + BRIEF_SLIDES[k][2], 4200);
  }
}

/* ---------- boucle ---------- */
export function updateHQGames(dt, inside) {
  const t = HQ.t;
  updateCape(t);
  if (!inside) {
    if (HG.drones.on) endDrones();
    if (HG.lift.on) endLift();
    return;
  }
  if (HG.btn.scale.y < 1) HG.btn.scale.y = Math.min(1, HG.btn.scale.y + dt * 2);
  updateVortex(dt, t);
  updateDrones(dt, t);
  updateLift(dt);
  updateTube(dt);
  updateLab(dt, t);
  updateBrief();
  /* téléporteur : anneaux qui montent et descendent, éclat au départ */
  const T = HG.tp;
  T.fx = Math.max(0, T.fx - dt * 1.5);
  T.rings.forEach((r, k) => {
    r.position.y = 0.3 + (0.5 + 0.5 * Math.sin(t * 1.5 + k * PI)) * 2.2;
    r.scale.setScalar(1 + T.fx * 0.6);
  });
  if (!HG.tube.on) HG.tube.rings.forEach((r, k) => (r.position.y = 0.3 + k * 0.9 + Math.sin(t * 2 + k) * 0.05));
  if (HQ.holo) HQ.holo.zoom += ((PV.pose && PV.pose.extra === 'hqholo' ? 1 : 0) - HQ.holo.zoom) * Math.min(1, dt * 3);
}
