import * as THREE from 'three';
import { PV } from '../core/state.js';
import { kaching, noise, tone } from '../audio.js';
import { gc, person, walkAnim } from '../characters.js';
import { PI, scene } from '../core/engine.js';
import { M, box, colliders, label } from '../core/textures.js';
import { buildAquaBuildings } from './aquaBuildings.js';
import { buildAquaRides } from './aquaRides.js';
import {
  addSlide,
  buildSupports,
  drawSlide,
  riderLimbs,
  slideSpot,
  tubeMesh,
  updateGhosts,
  updateSlideRide,
} from './aquaSlides.js';
import { panel } from './casino.js';
import { npcs, spots } from './city.js';
import { mergeGeos } from './farm.js';
import { loungerCollider, loungerGeos, reclineOn, reclinePerson } from './lounger.js';
import { mapLabels } from './zoo.js';
import { hold } from '../player/eat.js';
import { startEmote } from '../player/emotes.js';
import { angDiff, setPose, standUp } from '../player/player.js';
import { splash, waterZones } from '../player/swim.js';
import { hud, toast } from '../ui/hud.js';
import { closeMenu } from '../ui/menus.js';

/* ---------- PARC AQUATIQUE SPLASH (à l'ouest de Fantasia, là où était la ferme) ----------
   Enceinte x -354..-218, z -162..-10, entrée au sud (x≈-287) face à la route de la ferme.
   Rivière lente autour de l'île des jeux d'eau (ouest), piscine à vagues (centre), glissades (est et nord,
   voir aquaRides.js), restos/toilettes/vestiaires le long de la clôture sud (aquaBuildings.js). */
export const AQ = {
  X0: -354,
  X1: -218,
  Z0: -162,
  Z1: -10,
  pools: [],
  river: null,
  wave: null,
  waveA: 0,
  waveOn: false,
  big: null,
  bigFoam: null,
  floaters: [],
  decks: [],
  swimmers: [],
  kids: [],
  riverMe: null,
  bucket: null,
  tipAt: 0,
  jm: null,
  mini: null,
  jetIM: null,
  pad: null,
  rr: null,
  fall: null,
  arc: null,
  waterM: null,
};
const RIVER = { x0: -347, x1: -321, z0: -145, z1: -45, rc: 8, hw: 2.5 };
const WAVE = { x0: -306, x1: -266, z0: -78, z1: -40 };
/* chaises longues occupées par des PNJ (index dans la liste de buildLoungers) */
const AQ_TANNED = [1, 6, 10, 16, 20];

export function aqWaterMat() {
  if (!AQ.waterM)
    AQ.waterM = new THREE.MeshStandardMaterial({
      color: 0x29c5e6,
      roughness: 0.12,
      metalness: 0.1,
      transparent: true,
      opacity: 0.82,
    });
  return AQ.waterM;
}
/* ---------- piscine rectangulaire : margelle + eau + zone de baignade ---------- */
export function rectPool(x0, x1, z0, z1, depth, o = {}) {
  const w = x1 - x0,
    d = z1 - z0,
    cx = (x0 + x1) / 2,
    cz = (z0 + z1) / 2;
  box(w, 0.02, d, 0x4dd0e1, cx, 0.005, cz, { shadow: false });
  if (!o.noWater) {
    const wm = new THREE.Mesh(new THREE.PlaneGeometry(w, d), aqWaterMat());
    wm.rotation.x = -PI / 2;
    wm.position.set(cx, 0.12, cz);
    scene.add(wm);
  }
  const c = o.rim || 0xf5f5f5;
  box(w + 1, 0.22, 0.5, c, cx, 0, z0 - 0.25, { shadow: false });
  box(w + 1, 0.22, 0.5, c, cx, 0, z1 + 0.25, { shadow: false });
  box(0.5, 0.22, d, c, x0 - 0.25, 0, cz, { shadow: false });
  box(0.5, 0.22, d, c, x1 + 0.25, 0, cz, { shadow: false });
  const P = { x0, x1, z0, z1, depth: typeof depth === 'function' ? depth : () => depth, surf: o.surf || (() => 0.12) };
  AQ.pools.push(P);
  return P;
}
/* hauteur de l'eau de la piscine à vagues (les vagues avancent vers la plage, au sud) */
export function waveH(x, z) {
  const env = Math.max(0.2, Math.min(1, (WAVE.z1 - z) / 12)),
    c = 0.5 + 0.5 * Math.sin(z * 0.7 - PV.t * 2.8 + x * 0.03);
  return 0.12 + AQ.waveA * env * (c * c - 0.3) + bigH(x, z);
}
/* ---------- vague géante (une fois aux ~2 min 30, pendant le calme) ----------
   Une seule grosse houle part de la machine (nord), avance à ~4,5 m/s, grossit en eau profonde (~1,5 m),
   puis se creuse et déferle en arrivant sur la plage (sud). Profil asymétrique : front raide, dos allongé. */
export function bigCrest() {
  const B = AQ.big;
  if (!B) return null;
  const k = PV.t - B.t0;
  if (k < 0) return null;
  const zc = WAVE.z0 + 1 + 4.5 * k,
    toBeach = WAVE.z1 - zc,
    /* hauteur : monte en 2 s, max ~1,5 m au milieu, s'écrase dans les 9 derniers mètres */
    h = 1.45 * Math.min(1, k / 2) * (toBeach < 9 ? Math.max(0.12, toBeach / 9) ** 0.7 : 1 + 0.08 * Math.sin(k)),
    brk = toBeach < 11 ? Math.min(1, (11 - toBeach) / 6) : 0;
  return { zc, h, brk, k };
}
export function bigH(x, z) {
  const C = AQ.big && AQ.big.c;
  if (!C) return 0;
  const zc = C.zc + 0.5 * Math.sin(x * 0.16 + 1.3),
    d = z - zc,
    side = Math.max(0, Math.min(1, Math.min(x - WAVE.x0, WAVE.x1 - x) / 2.5)),
    prof =
      d > 0
        ? Math.exp(-((d / (1.5 - C.brk * 0.7)) ** 2))
        : Math.exp(-((d / 4) ** 2)) - 0.12 * Math.exp(-(((d + 5) / 2.5) ** 2));
  return C.h * prof * (0.35 + 0.65 * side);
}
export function bigFoamMesh() {
  if (AQ.bigFoam) return AQ.bigFoam;
  const m = new THREE.Mesh(
    new THREE.PlaneGeometry(WAVE.x1 - WAVE.x0 - 1, 1.6, 20, 1),
    new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthWrite: false }),
  );
  m.rotation.x = -PI / 2;
  m.position.set((WAVE.x0 + WAVE.x1) / 2, 0.2, WAVE.z0);
  m.visible = false;
  scene.add(m);
  AQ.bigFoam = m;
  return m;
}
/* déclenche, anime et fait réagir le joueur à la vague géante */
export function updateBigWave(dt, P, near) {
  const t = PV.t,
    cyc = t % 50,
    n = Math.floor(t / 50);
  /* tous les 3 cycles (2 min 30), au début du calme : sirène à 31 s, vague à 36 s */
  if (n % 3 === 1 && cyc > 31 && cyc < 32 && (!AQ.big || AQ.big.n !== n)) {
    AQ.big = { n, t0: t + 5, c: null, hit: false, boom: false };
    if (near) {
      tone(160, 0.9, 0, 'sawtooth', 0.05);
      tone(160, 0.9, 1.3, 'sawtooth', 0.05);
      tone(120, 1.4, 2.6, 'sawtooth', 0.05);
      toast('⚠️ VAGUE GÉANTE dans 5 secondes! Accroche-toi!');
    }
  }
  const B = AQ.big,
    F = bigFoamMesh();
  if (!B) return;
  B.c = bigCrest();
  if (!B.c) return;
  const C = B.c;
  if (C.zc > WAVE.z1 + 3) {
    AQ.big = null;
    F.visible = false;
    return;
  }
  if (C.k < 0.1 && near) noise(2.5, 180, 0.25);
  /* écume sur la crête quand elle déferle */
  F.visible = C.brk > 0.02;
  F.material.opacity = 0.75 * C.brk * Math.min(1, (WAVE.z1 + 3 - C.zc) / 3);
  F.position.set((WAVE.x0 + WAVE.x1) / 2, 0.12 + C.h * 0.92, Math.min(WAVE.z1 + 0.5, C.zc + 0.4));
  if (C.brk > 0.5 && !B.boom && near) {
    B.boom = true;
    noise(2.2, 500, 0.45);
  }
  /* le joueur dans la piscine : soulevé (waveH) et poussé vers la plage ; renversé s'il a pied */
  const inPool = !PV.pose && PV.inside < 0 && P.x > WAVE.x0 && P.x < WAVE.x1 && P.z > WAVE.z0 && P.z < WAVE.z1 + 0.5;
  if (inPool && Math.abs(P.z - C.zc) < 2.2) {
    P.z = Math.min(WAVE.z1 - 0.5, P.z + (2.4 + C.brk * 2) * dt);
    if (!B.hit) {
      B.hit = true;
      const deep = (2.2 * (WAVE.z1 - P.z)) / (WAVE.z1 - WAVE.z0) >= 1;
      splash(new THREE.Vector3(P.x, 0.12 + C.h * 0.8, P.z), true, 0.12 + C.h * 0.8);
      toast(
        deep && C.brk < 0.5
          ? 'Wouaaah! La vague géante te soulève!'
          : 'SPLOUCH! La vague géante t’a roulé jusqu’à la plage!',
      );
    }
  }
}
/* ---------- rivière lente : axe en rectangle arrondi (fermé) ---------- */
export function riverPath() {
  const R = RIVER,
    pts = [],
    corner = (cx, cz, a0) => {
      for (let k = 0; k <= 6; k++) {
        const a = a0 + (k / 6) * (PI / 2);
        pts.push(new THREE.Vector3(cx + Math.cos(a) * R.rc, 0, cz + Math.sin(a) * R.rc));
      }
    };
  /* sens antihoraire vu du ciel (x vers la droite, z vers le bas) */
  corner(R.x1 - R.rc, R.z1 - R.rc, 0);
  corner(R.x0 + R.rc, R.z1 - R.rc, PI / 2);
  corner(R.x0 + R.rc, R.z0 + R.rc, PI);
  corner(R.x1 - R.rc, R.z0 + R.rc, (3 * PI) / 2);
  const c = new THREE.CatmullRomCurve3(pts, true, 'centripetal'),
    L = c.getLength(),
    n = Math.round(L),
    px = [],
    pz = [],
    tx = [],
    tz = [];
  for (let i = 0; i < n; i++) {
    const p = c.getPointAt(i / n),
      t = c.getTangentAt(i / n);
    px.push(p.x);
    pz.push(p.z);
    const l = Math.hypot(t.x, t.z) || 1;
    tx.push(t.x / l);
    tz.push(t.z / l);
  }
  return { px, pz, tx, tz, n, L: n };
}
export function riverNear(x, z) {
  const r = AQ.river;
  let best = 1e9,
    bi = 0;
  for (let i = 0; i < r.n; i++) {
    const d = (r.px[i] - x) ** 2 + (r.pz[i] - z) ** 2;
    if (d < best) {
      best = d;
      bi = i;
    }
  }
  return { i: bi, d: Math.sqrt(best) };
}
/* zone d'eau du parc pour la baignade (appelée par waterState) */
export function aqWater(p) {
  if (p.x < AQ.X0 || p.x > AQ.X1 || p.z < AQ.Z0 || p.z > AQ.Z1) return null;
  if (PV.pose && (PV.pose.extra === 'aqslide' || PV.pose.extra === 'aqriver')) return null;
  const dk = aqDeckTop(p.x, p.z, p.y);
  if (dk !== null) return { dock: true, depth: 0, top: dk };
  for (const P of AQ.pools)
    if (p.x > P.x0 && p.x < P.x1 && p.z > P.z0 && p.z < P.z1)
      return { depth: P.depth(p.x, p.z), surf: P.surf(p.x, p.z) };
  const R = RIVER;
  if (AQ.river && p.x > R.x0 - 3 && p.x < R.x1 + 3 && p.z > R.z0 - 3 && p.z < R.z1 + 3) {
    const n = riverNear(p.x, p.z);
    if (n.d < R.hw) return { depth: 1.25, surf: 0.12 + 0.02 * Math.sin(PV.t * 2 + n.i) };
  }
  return null;
}
/* gens dans l'eau du parc (baigneurs, bouées de la rivière, enfants) : on ne les traverse pas (appelé par loop.js) */
export function aqPeopleAt(x, z) {
  if (!PV.player || x < AQ.X0 || x > AQ.X1 || z < AQ.Z0 || z > AQ.Z1) return null;
  /* à la nage, le corps est allongé vers l'avant (tête à ~1,7 m des pieds) : on teste aussi le haut du corps */
  const py = PV.player.position.y,
    sw = PV.swimming,
    hx = x + Math.sin(PV.face) * 0.95,
    hz = z + Math.cos(PV.face) * 0.95,
    hit = (q, r) =>
      Math.abs(q.y - py) < 1.4 &&
      ((q.x - x) ** 2 + (q.z - z) ** 2 < r * r || (sw && (q.x - hx) ** 2 + (q.z - hz) ** 2 < (r + 0.1) ** 2));
  for (const S of AQ.swimmers)
    if (hit(S.g.position, 0.75)) return { crowd: true, x: S.g.position.x, z: S.g.position.z };
  for (const F of AQ.floaters)
    if (hit(F.g.position, 0.95)) return { crowd: true, x: F.g.position.x, z: F.g.position.z };
  for (const K of AQ.kids)
    if (K.g.visible && hit(K.g.position, 0.5)) return { crowd: true, x: K.g.position.x, z: K.g.position.z };
  return null;
}
/* bouée devant soi sur la rivière : distance libre (m) devant la position (s, l), en ignorant `me` */
function riverAhead(s, l, me) {
  const r = AQ.river;
  let free = 99,
    side = 0;
  const test = (os, ol) => {
    const ds = (os - s + r.n) % r.n,
      dl = l - ol;
    if (ds > 0.01 && ds < 3 && Math.abs(dl) < 1.15 && ds < free) {
      free = ds;
      side = dl > 0.05 ? 1 : dl < -0.05 ? -1 : l > 0 ? -1 : 1;
    }
  };
  for (const F of AQ.floaters) if (F !== me) test(F.s, F.l);
  if (me && AQ.riverMe) test(AQ.riverMe.s, AQ.riverMe.l);
  return { free, side };
}
/* ---------- construction ---------- */
export function buildAquapark() {
  const cw = PV.curWhere;
  PV.curWhere = -1;
  const { X0, X1, Z0, Z1 } = AQ;
  /* sol : dallage beige */
  {
    const g = new THREE.Mesh(new THREE.PlaneGeometry(X1 - X0, Z1 - Z0), M(0xe9dcc0, 0.95));
    g.rotation.x = -PI / 2;
    g.position.set((X0 + X1) / 2, 0.004, (Z0 + Z1) / 2);
    g.receiveShadow = true;
    scene.add(g);
  }
  /* clôture (porte au sud, x -292..-282) */
  {
    const side = (ax, az, bx, bz) => {
      const L = Math.hypot(bx - ax, bz - az),
        r = box(L, 1.6, 0.12, 0x0288d1, (ax + bx) / 2, 0, (az + bz) / 2, { shadow: false });
      r.rotation.y = -Math.atan2(bz - az, bx - ax);
      r.material = new THREE.MeshStandardMaterial({ color: 0x4fc3f7, transparent: true, opacity: 0.55 });
      const t = box(L, 0.12, 0.2, 0xffffff, (ax + bx) / 2, 1.6, (az + bz) / 2, { shadow: false });
      t.rotation.y = r.rotation.y;
      colliders.push({
        x0: Math.min(ax, bx) - 0.2,
        x1: Math.max(ax, bx) + 0.2,
        z0: Math.min(az, bz) - 0.2,
        z1: Math.max(az, bz) + 0.2,
        h: 99,
      });
    };
    side(X0, Z0, X1, Z0);
    side(X0, Z0, X0, Z1);
    side(X1, Z0, X1, Z1);
    side(X0, Z1, -292, Z1);
    side(-282, Z1, X1, Z1);
  }
  /* arche d'entrée */
  {
    for (const x of [-292.6, -281.4]) {
      const p = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.65, 7, 14), M(0x0288d1, 0.4));
      p.position.set(x, 3.5, Z1);
      p.castShadow = true;
      scene.add(p);
      colliders.push({ x0: x - 0.7, x1: x + 0.7, z0: Z1 - 0.7, z1: Z1 + 0.7, h: 99 });
      const b = new THREE.Mesh(new THREE.SphereGeometry(0.8, 16, 10), M(0xffeb3b, 0.4));
      b.position.set(x, 7.4, Z1);
      scene.add(b);
    }
    const arc = new THREE.Mesh(new THREE.TorusGeometry(5.6, 0.35, 10, 30, PI), M(0x29b6f6, 0.35));
    arc.position.set(-287, 6.2, Z1);
    scene.add(arc);
    const l = label('PARC AQUATIQUE SPLASH', '#0277bd', '#ffffff', 9, 1.2);
    l.position.set(-287, 8.6, Z1 + 0.05);
    const l2 = label('PARC AQUATIQUE SPLASH', '#0277bd', '#ffffff', 9, 1.2);
    l2.position.set(-287, 8.6, Z1 - 0.05);
    l2.rotation.y = PI;
    /* guichet */
    box(2.6, 1.1, 1.4, 0xffffff, -296.5, 0, Z1 - 2.2, { col: true });
    box(3.2, 0.15, 2, 0xff7043, -296.5, 2.6, Z1 - 2.2);
    for (const x of [-297.9, -295.1]) box(0.1, 2.6, 0.1, 0xffffff, x, 0, Z1 - 1.4, { shadow: false });
    const tk = person(0x0288d1, 0x263238, 0xe0ac69, 0x3b2a1a, true, { top: 't', plain: true });
    tk.position.set(-296.5, 0, Z1 - 3.1);
    const l3 = label('BILLETS', '#ff7043', '#ffffff', 2, 0.45);
    l3.position.set(-296.5, 2.2, Z1 - 1.25);
    spots.push({
      x: -296.5,
      z: Z1 - 0.8,
      r: 1.3,
      where: -1,
      label: 'Guichet du parc aquatique',
      act: () => toast('Entrée gratuite aujourd’hui! Glissades, rivière lente et vagues : amuse-toi bien!'),
    });
  }
  /* allée centrale */
  box(6, 0.02, 30, 0xd7ccc8, -287, 0.006, -25, { shadow: false });
  /* ---- piscine à vagues ---- */
  {
    const W = WAVE;
    rectPool(W.x0, W.x1, W.z0, W.z1, (x, z) => Math.max(0.05, (2.2 * (W.z1 - z)) / (W.z1 - W.z0)), {
      noWater: true,
      surf: (x, z) => waveH(x, z),
    });
    const g = new THREE.PlaneGeometry(W.x1 - W.x0, W.z1 - W.z0, 20, 76);
    g.rotateX(-PI / 2);
    /* couleurs par sommet : face de la vague plus foncée, crête blanche quand elle déferle */
    g.setAttribute(
      'color',
      new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 3).fill(1), 3),
    );
    const wm = aqWaterMat().clone();
    wm.color.set(0xffffff);
    wm.vertexColors = true;
    const m = new THREE.Mesh(g, wm);
    m.position.set((W.x0 + W.x1) / 2, 0, (W.z0 + W.z1) / 2);
    scene.add(m);
    AQ.wave = m;
    /* plage de sable à l'entrée de la piscine */
    box(W.x1 - W.x0, 0.03, 4, 0xf2d8a7, (W.x0 + W.x1) / 2, 0, W.z1 + 2.5, { shadow: false });
    /* machine à vagues (mur au fond) */
    box(W.x1 - W.x0 + 2, 4, 2.4, 0x0277bd, (W.x0 + W.x1) / 2, 0, W.z0 - 1.4, { col: true });
    for (let k = 0; k < 5; k++) box(3, 1.2, 0.1, 0x263238, W.x0 + 4 + k * 8, 0.3, W.z0 - 0.18, { shadow: false });
    const l = label('PISCINE À VAGUES', '#0277bd', '#ffeb3b', 8, 1.1);
    l.position.set((W.x0 + W.x1) / 2, 4.9, W.z0 - 0.15);
    mapLabels.push({ n: 'Piscine à vagues', door: { x: -286, z: W.z1 + 3 } });
    spots.push({
      x: -286,
      z: W.z1 + 1.2,
      r: 1.6,
      where: -1,
      label: 'Plonger dans les vagues',
      act: () => {
        standUp();
        PV.player.position.set(-286, 0, -58);
        splash(PV.player.position, true, 0.12);
        toast(
          AQ.waveOn
            ? 'Plouf! Attention aux vagues!'
            : 'Plouf! Les vagues reviennent bientôt… et parfois une vague géante!',
        );
      },
    });
  }
  /* ---- bassins de réception des glissades ---- */
  rectPool(-262, -222, -84, -72, 1.3);
  rectPool(-306, -276, -96, -84, 1.3);
  rectPool(-266, -258, -110, -102, 1.5);
  /* ---- rivière lente ---- */
  buildRiver();
  /* ---- île : fort des jeux d'eau, jets, pataugeoire ---- */
  buildWaterPlay();
  /* ---- glissades + bâtiments ---- */
  buildAquaRides();
  buildAquaBuildings();
  /* ---- bar à smoothies (comptoir) ---- */
  {
    const x = -258,
      z = -50;
    box(4, 1.1, 1.6, 0xffb74d, x, 0, z, { col: true });
    box(4.2, 0.08, 1.8, 0xfff3e0, x, 1.1, z);
    box(5, 0.2, 3.4, 0x8bc34a, x, 2.9, z - 0.4);
    for (const dx of [-2.3, 2.3]) box(0.12, 2.9, 0.12, 0x6d4c41, x + dx, 0, z + 1.1, { shadow: false });
    const v = person(0xff7043, 0x263238, 0x8d5524, 0x111111, false, { top: 'tank', plain: true });
    v.position.set(x, 0, z - 1.3);
    const l = label('SMOOTHIES TROPICAL', '#558b2f', '#ffffff', 4.6, 0.6);
    l.position.set(x, 3.3, z + 1.3);
    const menu = [
      ['slush', 'Slush aux fruits', 3],
      ['lemonade', 'Limonade', 2],
      ['popsicle', 'Sucette glacée', 2],
      ['icecream', 'Crème glacée', 3],
      ['water', "Bouteille d'eau", 1],
    ];
    spots.push({
      x,
      z: z + 1.6,
      r: 1.4,
      where: -1,
      label: 'Bar à smoothies',
      act: () =>
        panel(
          'Smoothies Tropical',
          '<div class="gbtns">' +
            menu.map(([k, n, p]) => `<button data-a="${k}"><b>${n}</b> · ${p} $</button>`).join('') +
            '</div>',
          a => {
            const it = menu.find(m => m[0] === a);
            closeMenu();
            if (!it) return;
            if (PV.money < it[2]) return toast('Il te faut ' + it[2] + ' $.');
            PV.money -= it[2];
            hud();
            kaching();
            hold(a);
            toast('Rafraîchissant!');
          },
        ),
    });
  }
  /* ---- chaises longues, parasols, palmiers ---- */
  buildLoungers();
  /* ---- baigneurs ---- */
  buildSwimmers();
  waterZones.push(aqWater);
  mapLabels.push({ n: 'Parc aquatique Splash', door: { x: -287, z: AQ.Z1 + 1 } });
  updateAquapark(0, true);
  PV.curWhere = cw;
}
/* ---------- rivière lente ---------- */
/* planchers surélevés (ponts, fort des jeux d'eau) : {x0,x1,z0,z1,y} plat, ou {…, y0, y1, ax:'x'|'z'} en pente
   (y0 du côté x0/z0). On est dessus seulement si on arrive à leur hauteur : à la nage ou à pied, on passe dessous. */
export function aqDeckTop(x, z, py) {
  let best = null;
  for (const d of AQ.decks) {
    if (x <= d.x0 || x >= d.x1 || z <= d.z0 || z >= d.z1) continue;
    const top = d.ax
      ? d.y0 + (d.y1 - d.y0) * (d.ax === 'x' ? (x - d.x0) / (d.x1 - d.x0) : (z - d.z0) / (d.z1 - d.z0))
      : d.y;
    if (py > top - 0.6 && (best === null || top > best)) best = top;
  }
  return best;
}
/* dalle droite de (x0,y0) à (x1,y1) le long de x (ou de z si ax === 'z'), largeur w, centrée sur c */
function aqSlab(ax, a0, a1, y0, y1, c, w, col, th = 0.22) {
  const L = Math.hypot(a1 - a0, y1 - y0),
    m = new THREE.Mesh(new THREE.BoxGeometry(ax === 'x' ? L : w, th, ax === 'x' ? w : L), M(col, 0.85));
  const am = (a0 + a1) / 2,
    ym = (y0 + y1) / 2 - th / 2,
    ang = Math.atan2(y1 - y0, a1 - a0);
  if (ax === 'x') {
    m.position.set(am, ym, c);
    m.rotation.z = ang;
  } else {
    m.position.set(c, ym, am);
    m.rotation.x = -ang;
  }
  m.castShadow = true;
  m.receiveShadow = true;
  scene.add(m);
  return m;
}
/* pont en dos d'âne au-dessus de la rivière (axe est-ouest), centré sur (cx, cz) : tablier à 2,2 m sur 6,4 m,
   rampes de 6 m de chaque côté. Garde-fous solides sur la terre ferme, et seulement en hauteur au-dessus de l'eau. */
export function aqBridge(cx, cz) {
  const H = 2.2,
    F = 3.2,
    E = 9.2,
    hw = 1.2;
  const prof = [
    [cx - E, 0],
    [cx - F, H],
    [cx + F, H],
    [cx + E, 0],
  ];
  for (let k = 0; k < 3; k++) {
    const [a0, y0] = prof[k],
      [a1, y1] = prof[k + 1];
    aqSlab('x', a0, a1, y0, y1, cz, hw * 2 + 0.2, 0xa1887f);
    AQ.decks.push(
      y0 === y1
        ? { x0: a0, x1: a1, z0: cz - hw, z1: cz + hw, y: y0 }
        : { x0: a0, x1: a1, z0: cz - hw, z1: cz + hw, y0, y1, ax: 'x' },
    );
    /* main courante (suit la pente) et poteaux */
    for (const s of [-1, 1]) {
      aqSlab('x', a0, a1, y0 + 1, y1 + 1, cz + s * (hw + 0.1), 0.1, 0xffffff, 0.1);
      const n = Math.round(Math.abs(a1 - a0) / 1.6);
      for (let i = 0; i < n; i++) {
        const a = a0 + ((i + 0.5) / n) * (a1 - a0),
          y = y0 + ((a - a0) / (a1 - a0)) * (y1 - y0);
        box(0.08, 0.92, 0.08, 0xffffff, a, y, cz + s * (hw + 0.1), { shadow: false });
      }
    }
  }
  for (const s of [-1, 1]) {
    const z0 = cz + s * (hw + 0.1) - 0.08,
      z1 = cz + s * (hw + 0.1) + 0.08;
    /* sur la terre ferme : on ne passe pas sous les rampes, et on ne tombe pas du pont */
    colliders.push({ x0: cx - E, x1: cx - 3, z0, z1, h: 99 }, { x0: cx + 3, x1: cx + E, z0, z1, h: 99 });
    /* au-dessus de l'eau : garde-fou pour qui marche sur le pont seulement */
    colliders.push({ x0: cx - 3, x1: cx + 3, z0, z1, h: 99, yMin: 1.2 });
    /* culées de pierre sous les rampes (on ne sort pas de l'eau pour se cogner la tête sous le pont) */
    const xa = cx + s * 3,
      xb = cx + s * 4.6;
    colliders.push({ x0: Math.min(xa, xb), x1: Math.max(xa, xb), z0: cz - hw, z1: cz + hw, h: 99, yMax: 1 });
    box(1.6, H - 0.65, hw * 2 + 0.3, 0x9e9e9e, cx + s * 3.8, 0, cz);
    /* arches de chaque côté du tablier */
    const ar = new THREE.Mesh(
      gc('aqarch', () => new THREE.TorusGeometry(3.35, 0.16, 6, 20, PI)),
      M(0xffffff, 0.6),
    );
    ar.position.set(cx, -1.25, cz + s * (hw + 0.12));
    scene.add(ar);
  }
}
export function buildRiver() {
  const r = riverPath(),
    R = RIVER;
  AQ.river = r;
  const ribbon = (a, b, y, mat) => {
    const pos = [],
      idx = [];
    for (let i = 0; i < r.n; i++) {
      const nx = -r.tz[i],
        nz = r.tx[i];
      pos.push(r.px[i] + nx * a, y, r.pz[i] + nz * a, r.px[i] + nx * b, y, r.pz[i] + nz * b);
    }
    for (let i = 0; i < r.n; i++) {
      const j = (i + 1) % r.n,
        A = i * 2,
        B = j * 2;
      idx.push(A, B, A + 1, B, B + 1, A + 1);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    const m = new THREE.Mesh(g, mat);
    m.material.side = THREE.DoubleSide;
    m.receiveShadow = true;
    scene.add(m);
    return m;
  };
  ribbon(-R.hw, R.hw, 0.02, M(0x4dd0e1, 0.6));
  ribbon(-R.hw, R.hw, 0.12, aqWaterMat());
  ribbon(R.hw, R.hw + 0.5, 0.2, new THREE.MeshStandardMaterial({ color: 0xd7ccc8, roughness: 0.9 }));
  ribbon(-R.hw - 0.5, -R.hw, 0.2, new THREE.MeshStandardMaterial({ color: 0xd7ccc8, roughness: 0.9 }));
  /* sol de l'île */
  {
    const g = new THREE.Mesh(
      new THREE.PlaneGeometry(R.x1 - R.x0 - 2 * R.hw - 1, R.z1 - R.z0 - 2 * R.hw - 1),
      M(0x9ccc65, 1),
    );
    g.rotation.x = -PI / 2;
    g.position.set((R.x0 + R.x1) / 2, 0.009, (R.z0 + R.z1) / 2);
    g.receiveShadow = true;
    scene.add(g);
  }
  /* ponts vers l'île (côté est) : surélevés en dos d'âne, la rivière (et les bouées) passe dessous */
  for (const z of [-70, -122]) aqBridge(R.x1, z);
  /* grotte + cascade (côté ouest) */
  {
    const x = R.x0,
      rm = M(0x8d8d8d, 1);
    for (let k = 0; k < 9; k++)
      for (const s of [-1, 1]) {
        const b = new THREE.Mesh(
          gc('aqrock', () => new THREE.DodecahedronGeometry(1.4, 0)),
          rm,
        );
        b.position.set(x + s * (R.hw + 1.2), 1.2 + (k % 2) * 0.4, -105 + k * 2.5);
        b.scale.set(1, 1.6, 1.3);
        b.rotation.y = k;
        b.castShadow = true;
        scene.add(b);
      }
    const top = box(R.hw * 2 + 4.4, 1.2, 22, 0x7d7d7d, x, 3.2, -95, { shadow: true });
    top.material = rm;
    const cv = document.createElement('canvas');
    cv.width = 64;
    cv.height = 128;
    const g = cv.getContext('2d');
    g.fillStyle = 'rgba(200,240,255,0.55)';
    g.fillRect(0, 0, 64, 128);
    for (let k = 0; k < 40; k++) {
      g.fillStyle = 'rgba(255,255,255,' + (0.3 + Math.random() * 0.5) + ')';
      g.fillRect(Math.random() * 64, Math.random() * 128, 2, 10 + Math.random() * 30);
    }
    const tx = new THREE.CanvasTexture(cv);
    tx.wrapS = tx.wrapT = THREE.RepeatWrapping;
    tx.repeat.set(3, 1);
    const wf = new THREE.Mesh(
      new THREE.PlaneGeometry(R.hw * 2 + 0.5, 3.1),
      new THREE.MeshBasicMaterial({ map: tx, transparent: true, side: THREE.DoubleSide, depthWrite: false }),
    );
    wf.position.set(x, 1.65, -84.3);
    scene.add(wf);
    AQ.fall = tx;
  }
  /* entrées de la rivière (bouées) */
  for (const [x, z, l] of [
    [R.x1 + R.hw + 1.4, -96, 'Prendre une bouée (rivière lente)'],
    [-334, R.z1 + R.hw + 1.4, 'Prendre une bouée (rivière lente)'],
  ]) {
    for (let k = 0; k < 4; k++) {
      const t = tubeMesh([0xff7043, 0x29b6f6, 0xffca28, 0x66bb6a][k]);
      t.position.set(x + (x > -330 ? 1.2 : 0), 0.2 + k * 0.32, z + (x > -330 ? 0 : 1.2));
      scene.add(t);
    }
    spots.push({ x, z, r: 1.6, where: -1, label: l, act: () => riverBoard() });
  }
  mapLabels.push({ n: 'Rivière lente', door: { x: R.x1 + R.hw + 1.4, z: -96 } });
  /* gens qui flottent */
  for (let k = 0; k < 12; k++) {
    const fem = k % 2 === 1,
      c = [0xe91e63, 0x1e88e5, 0xfdd835, 0x43a047, 0xff7043, 0x8e24aa][k % 6];
    const g = person(c, c, [0xf1c27d, 0xe0ac69, 0x8d5524, 0xffdbac, 0xc68642][k % 5], 0x3b2a1a, fem, {
      swim: true,
      bikini: fem,
    });
    riderLimbs(g, true);
    g.add(tubeMesh([0x29b6f6, 0xffca28, 0xef5350, 0x66bb6a][k % 4]));
    AQ.floaters.push({ g, s: (k / 12) * r.L, l: ((k * 7) % 5) * 0.6 - 1.2, sp: 1.2 + (k % 3) * 0.15 });
  }
}
export function riverBoard() {
  if (PV.driving || PV.inside >= 0 || !AQ.river) return;
  const p = PV.player.position,
    n = riverNear(p.x, p.z),
    r = AQ.river;
  standUp();
  setPose('sit', r.px[n.i], r.pz[n.i], Math.atan2(r.tx[n.i], r.tz[n.i]), 'aqriver', [p.x, p.z], 0.25);
  Object.assign(PV.pose, {
    joy: true,
    btn: () => ({ label: 'Sortir de la rivière', act: riverExit }),
  });
  AQ.rr = { s: n.i, l: 0, tube: tubeMesh(0xff7043), wf: false };
  PV.player.add(AQ.rr.tube);
  noise(0.4, 900, 0.15);
  toast('Tu flottes sur la rivière lente. Joystick : avancer plus vite et te déplacer sur les côtés.');
}
export function riverExit() {
  const R = AQ.rr;
  if (R && PV.pose && PV.pose.extra === 'aqriver') {
    const r = AQ.river,
      i = Math.floor(R.s) % r.n,
      nx = -r.tz[i],
      nz = r.tx[i],
      cx = (RIVER.x0 + RIVER.x1) / 2,
      cz = (RIVER.z0 + RIVER.z1) / 2,
      out = (r.px[i] - cx) * nx + (r.pz[i] - cz) * nz > 0 ? 1 : -1,
      d = RIVER.hw + 1.2;
    PV.pose.back = [r.px[i] + nx * d * out, r.pz[i] + nz * d * out];
    standUp();
    toast('Tu sors de la rivière.');
  }
  riverClear();
}
export function riverClear() {
  const R = AQ.rr;
  AQ.rr = null;
  if (R && R.tube.parent) R.tube.parent.remove(R.tube);
}
export function updateRiverRide(dt) {
  const R = AQ.rr;
  if (!R) return;
  if (!PV.pose || PV.pose.extra !== 'aqriver') return riverClear();
  const r = AQ.river;
  let v = 1.5 + Math.max(-1, -(PV.JOYY || 0)) * 1.4;
  const A = riverAhead(R.s, R.l, null);
  if (A.free < 3) {
    v = Math.min(v, Math.max(0, (A.free - 1.2) * 1.2));
    R.l += A.side * 0.6 * dt;
  }
  R.s = (R.s + v * dt) % r.n;
  R.l = Math.max(-1.7, Math.min(1.7, R.l + (PV.JOYX || 0) * 1.6 * dt));
  const i = Math.floor(R.s),
    j = (i + 1) % r.n,
    f = R.s - i,
    x = r.px[i] + (r.px[j] - r.px[i]) * f,
    z = r.pz[i] + (r.pz[j] - r.pz[i]) * f,
    tx = r.tx[i],
    tz = r.tz[i];
  const p = PV.player.position;
  p.set(x - tz * R.l, -0.6 + Math.sin(PV.t * 1.8) * 0.04, z + tx * R.l);
  PV.face += angDiff(PV.face, Math.atan2(tx, tz) + Math.sin(PV.t * 0.4) * 0.3) * Math.min(1, dt * 2);
  PV.player.rotation.set(0, PV.face, 0);
  if (PV.t - PV.lastDrag > 1.2) PV.camYaw += angDiff(PV.camYaw, PV.face) * Math.min(1, dt * 1.5);
  /* cascade */
  const inFall = Math.abs(z + 84.3) < 1 && x < RIVER.x0 + RIVER.hw + 0.5;
  if (inFall && !R.wf) {
    R.wf = true;
    noise(1.2, 1400, 0.25);
    toast('SPLOUCH! Sous la cascade!');
  } else if (!inFall) R.wf = false;
}
/* ---------- île : fort des jeux d'eau ---------- */
export function buildWaterPlay() {
  /* ---------- FORT SPLASH : grande structure de jeux d'eau sur l'île de la rivière lente ----------
     Plancher 1 à 2,4 m (x -341..-331, z -113..-88), tour nord à 4,8 m, grand seau géant sur sa tour (est),
     petits seaux qui basculent, pluie sous les planchers, rideaux d'eau, 4 glissades, canons à eau.
     Au sud : aire de jets d'eau (anneaux qui se poursuivent, geysers, champignon, fleurs, arches de brume).
     Léger pour l'iPhone : objets fixes regroupés (M), eau en InstancedMesh (1 appel de dessin par type). */
  const X0 = -341,
    X1 = -331,
    Z0 = -113,
    Z1 = -88,
    Y1 = 2.4,
    Y2 = 4.8,
    D2 = { x0: -340, x1: -334.2, z0: -112, z1: -105 };
  const cols = [0xe53935, 0xfdd835, 0x1e88e5, 0x43a047, 0xab47bc, 0xff7043];
  const jm = new THREE.MeshStandardMaterial({ color: 0xe1f8ff, transparent: true, opacity: 0.6, depthWrite: false });
  AQ.jm = jm;
  const mt = new THREE.Matrix4(),
    q = new THREE.Quaternion(),
    v = new THREE.Vector3(),
    sc = new THREE.Vector3(1, 1, 1);
  /* poteaux pleine hauteur (sol → toit), solides */
  const post = (x, z, h, c) => {
    const p = new THREE.Mesh(
      gc('aqpost' + h, () => new THREE.CylinderGeometry(0.2, 0.2, h, 10)),
      M(c, 0.4),
    );
    p.position.set(x, h / 2, z);
    p.castShadow = true;
    scene.add(p);
    colliders.push({ x0: x - 0.25, x1: x + 0.25, z0: z - 0.25, z1: z + 0.25, h: 99 });
  };
  /* garde-fou droit (main courante + barreaux), solide seulement pour qui est à cette hauteur */
  const rail = (ax, a0, a1, c, y, col = 0xffffff) => {
    const L = a1 - a0,
      am = (a0 + a1) / 2;
    if (ax === 'x') box(L, 0.1, 0.1, col, am, y + 0.95, c, { shadow: false });
    else box(0.1, 0.1, L, col, c, y + 0.95, am, { shadow: false });
    const n = Math.max(1, Math.round(L / 0.9));
    for (let i = 0; i <= n; i++) {
      const a = a0 + (i / n) * L;
      if (ax === 'x') box(0.07, 0.95, 0.07, col, a, y, c, { shadow: false });
      else box(0.07, 0.95, 0.07, col, c, y, a, { shadow: false });
    }
    colliders.push(
      ax === 'x'
        ? { x0: a0, x1: a1, z0: c - 0.08, z1: c + 0.08, h: 99, yMin: y - 0.8 }
        : { x0: c - 0.08, x1: c + 0.08, z0: a0, z1: a1, h: 99, yMin: y - 0.8 },
    );
  };
  /* plancher 1 */
  box(X1 - X0, 0.25, Z1 - Z0, 0x29b6f6, (X0 + X1) / 2, Y1 - 0.25, (Z0 + Z1) / 2);
  AQ.decks.push({ x0: X0, x1: X1, z0: Z0, z1: Z1, y: Y1 });
  for (const [x, z] of [
    [X0, Z0],
    [X1, Z0],
    [X0, Z1],
    [X1, Z1],
    [X0, -100.5],
    [X1, -100.5],
    [-336, Z1],
  ])
    post(x, z, Y1 + 1.2, cols[Math.abs(Math.round(x + z)) % 6]);
  /* tour nord : plancher 2 + toit */
  box(D2.x1 - D2.x0, 0.25, D2.z1 - D2.z0, 0xffca28, (D2.x0 + D2.x1) / 2, Y2 - 0.25, (D2.z0 + D2.z1) / 2);
  AQ.decks.push({ x0: D2.x0, x1: D2.x1, z0: D2.z0, z1: D2.z1, y: Y2 });
  for (const [x, z] of [
    [D2.x0, D2.z0],
    [D2.x1, D2.z0],
    [D2.x0, D2.z1],
    [D2.x1, D2.z1],
  ])
    post(x, z, 8.2, 0xe53935);
  {
    const rf = new THREE.Mesh(new THREE.ConeGeometry(4.6, 2.6, 4), M(0xe53935, 0.5));
    rf.position.set((D2.x0 + D2.x1) / 2, 9.5, (D2.z0 + D2.z1) / 2);
    rf.rotation.y = PI / 4;
    rf.castShadow = true;
    scene.add(rf);
    box(0.08, 1.6, 0.08, 0xffffff, (D2.x0 + D2.x1) / 2, 10.6, (D2.z0 + D2.z1) / 2, { shadow: false });
    const fl = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 0.7), M(0xfdd835, 0.6));
    fl.material.side = THREE.DoubleSide;
    fl.position.set((D2.x0 + D2.x1) / 2 + 0.62, 11.8, (D2.z0 + D2.z1) / 2);
    scene.add(fl);
  }
  /* petits toits colorés sur le plancher 1 */
  for (const [x, z, c] of [
    [-336, -95, 0x43a047],
    [-336, -89.8, 0xab47bc],
  ]) {
    const rf = new THREE.Mesh(
      gc('aqroof', () => new THREE.ConeGeometry(3.2, 1.6, 4)),
      M(c, 0.5),
    );
    rf.position.set(x, 6.2, z);
    rf.rotation.y = PI / 4;
    scene.add(rf);
  }
  for (const [x, z] of [
    [-338.2, -97.2],
    [-333.8, -97.2],
    [-338.2, -92.8],
    [-333.8, -92.8],
  ])
    post(x, z, 5.4, 0xfdd835);
  /* rampe sol → plancher 1 (au sud, débouche sur l'aire de jets) */
  aqSlab('z', Z1 + 6.5, Z1, 0, Y1, -332, 2, 0xffca28);
  AQ.decks.push({ x0: -333, x1: -331, z0: Z1, z1: Z1 + 6.5, y0: Y1, y1: 0, ax: 'z' });
  for (const s of [-333.05, -330.95]) {
    colliders.push({ x0: s - 0.06, x1: s + 0.06, z0: Z1, z1: Z1 + 6.5, h: 99 });
    aqSlab('z', Z1 + 6.5, Z1, 0.95, Y1 + 0.95, s, 0.1, 0xffffff, 0.1);
  }
  /* rampe plancher 1 → plancher 2 (sur le plancher 1, côté est de la tour) */
  aqSlab('z', -103.5, -110, Y1, Y2, -332.8, 2, 0xff7043);
  AQ.decks.push(
    { x0: -333.8, x1: -331.8, z0: -110, z1: -103.5, y0: Y2, y1: Y1, ax: 'z' },
    { x0: -334.3, x1: -331.8, z0: -111.6, z1: -110, y: Y2 },
  );
  box(2.4, 0.25, 1.6, 0xff7043, -333, Y2 - 0.25, -110.8);
  colliders.push(
    { x0: -333.91, x1: -333.79, z0: -109.4, z1: -103.5, h: 99, yMin: 1.6 },
    { x0: -331.81, x1: -331.69, z0: -111.6, z1: -103.5, h: 99, yMin: 1.6 },
    { x0: -334.2, x1: -331.7, z0: -111.7, z1: -111.55, h: 99, yMin: 1.6 },
  );
  for (const s of [-333.85, -331.75]) aqSlab('z', -103.5, -110, Y1 + 0.95, Y2 + 0.95, s, 0.1, 0xffffff, 0.1);
  /* garde-fous (ouvertures : départs des glissades, rampes) */
  rail('z', Z0, Z1, X0, Y1);
  rail('z', Z0, -97.1, X1, Y1);
  rail('z', -95.9, Z1, X1, Y1);
  rail('x', X0, X1, Z0, Y1);
  rail('x', X0, -339.9, Z1, Y1);
  rail('x', -336.5, -333.1, Z1, Y1);
  rail('x', D2.x0, -337.7, D2.z0, Y2);
  rail('x', -336.3, D2.x1, D2.z0, Y2);
  rail('z', D2.z0, D2.z1, D2.x0, Y2);
  rail('x', D2.x0, D2.x1, D2.z1, Y2);
  rail('z', -109.4, D2.z1, D2.x1, Y2);
  /* filets d'escalade colorés sur les côtés (décor) */
  for (const z of [-106, -94]) {
    const n = new THREE.Mesh(new THREE.PlaneGeometry(3, 2.2, 6, 4), M(0xfdd835, 0.7));
    n.material.wireframe = true;
    n.position.set(X0 - 0.05, 1.1, z);
    n.rotation.y = PI / 2;
    scene.add(n);
    colliders.push({ x0: X0 - 0.15, x1: X0 + 0.05, z0: z - 1.5, z1: z + 1.5, h: 99, yMax: 1.6 });
  }
  /* ---- grand seau géant sur sa tour (côté est) ---- */
  {
    const bx = -328.5,
      bz = -101;
    for (const [dx, dz] of [
      [-2, -2],
      [2, -2],
      [-2, 2],
      [2, 2],
    ])
      post(bx + dx, bz + dz, 10.6, 0x1e88e5);
    box(4.6, 0.35, 0.35, 0x1e88e5, bx, 10.6, bz - 2);
    box(4.6, 0.35, 0.35, 0x1e88e5, bx, 10.6, bz + 2);
    box(0.35, 0.35, 4.6, 0x1e88e5, bx - 2, 10.6, bz);
    box(0.35, 0.35, 4.6, 0x1e88e5, bx + 2, 10.6, bz);
    const piv = new THREE.Group();
    piv.position.set(bx, 10.4, bz - 0.9);
    const bm = new THREE.MeshStandardMaterial({ color: 0xffeb3b, roughness: 0.4, side: THREE.DoubleSide });
    const bk = new THREE.Mesh(new THREE.CylinderGeometry(1.9, 1.35, 2.2, 20, 1, true), bm);
    bk.position.set(0, -0.3, 0.9);
    piv.add(bk);
    const bot = new THREE.Mesh(new THREE.CircleGeometry(1.35, 20), bm);
    bot.rotation.x = -PI / 2;
    bot.position.set(0, -1.4, 0.9);
    piv.add(bot);
    const wt = new THREE.Mesh(new THREE.CircleGeometry(1.8, 20), aqWaterMat());
    wt.rotation.x = -PI / 2;
    wt.position.set(0, 0.55, 0.9);
    piv.add(wt);
    scene.add(piv);
    /* tuyau qui remplit le seau */
    box(0.25, 0.25, 2.6, 0xeceff1, bx, 12.1, bz - 0.2, { shadow: false });
    const col = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 2.6, 10.5, 18, 1, true), jm);
    col.position.set(bx, 5.25, bz + 1.1);
    col.visible = false;
    scene.add(col);
    /* flaque d'éclaboussure au sol */
    const sp = new THREE.Mesh(new THREE.CircleGeometry(3.4, 24), jm);
    sp.rotation.x = -PI / 2;
    sp.position.set(bx, 0.03, bz + 1.1);
    sp.visible = false;
    scene.add(sp);
    AQ.bucket = { piv, col, sp, x: bx, z: bz + 1.1 };
    AQ.tipAt = 12;
    const l = label('FORT SPLASH', '#1565c0', '#ffeb3b', 4.4, 0.75);
    l.position.set(-336, Y1 + 1.6, Z1 - 0.15);
    l.rotation.y = 0;
    spots.push({
      x: bx,
      z: bz + 1.1,
      r: 1.6,
      where: -1,
      label: 'Attendre sous le seau géant',
      act: () => {
        standUp();
        PV.player.position.set(bx, 0, bz + 1.1);
        PV.face = PI;
        AQ.tipAt = Math.min(AQ.tipAt, PV.t + 3);
        toast('Le seau géant se remplit… prépare-toi!');
      },
    });
    mapLabels.push({ n: 'Fort Splash (jeux d’eau)', door: { x: -332, z: Z1 + 7 } });
  }
  /* ---- petits seaux qui basculent au bord du plancher 1 (InstancedMesh) ---- */
  {
    const L = [
      [X0 - 0.9, -109, -1],
      [X0 - 0.9, -102, -1],
      [X0 - 0.9, -95, -1],
      [X1 + 0.9, -110, 1],
      [X1 + 0.9, -91.5, 1],
      [-336, Z0 - 0.9, 0],
    ];
    const bkG = gc('aqminib', () => new THREE.CylinderGeometry(0.45, 0.32, 0.6, 12, 1, true).translate(0, -0.15, 0)),
      bkM = new THREE.MeshStandardMaterial({ color: 0xff7043, roughness: 0.45, side: THREE.DoubleSide }),
      bim = new THREE.InstancedMesh(bkG, bkM, L.length),
      cim = new THREE.InstancedMesh(
        gc('aqminic', () => new THREE.CylinderGeometry(0.3, 0.55, 1, 10, 1, true).translate(0, -0.5, 0)),
        jm,
        L.length,
      );
    L.forEach(([x, z, s], k) => {
      const ax = s === 0 ? 'z' : 'x';
      if (ax === 'x') box(1.2, 0.12, 0.12, 0xeceff1, x - s * 0.5, Y1 + 1.5, z, { shadow: false });
      else box(0.12, 0.12, 1.2, 0xeceff1, x, Y1 + 1.5, z + 0.5, { shadow: false });
      bim.setColorAt(k, new THREE.Color(cols[k % 6]));
      bim.setMatrixAt(k, mt.compose(v.set(x, Y1 + 1.3, z), q.identity(), sc.set(1, 1, 1)));
      cim.setMatrixAt(k, mt.compose(v.set(x, Y1 + 1, z), q.identity(), sc.set(1, 0.001, 1)));
    });
    bim.castShadow = true;
    scene.add(bim, cim);
    AQ.mini = { L, bim, cim };
  }
  /* ---- pluie sous le plancher 1 et rideaux d'eau ---- */
  {
    const R = [];
    for (const x of [-339.5, -336.5, -333.5]) for (let z = -111; z <= -90; z += 3.5) R.push([x, z]);
    const im = new THREE.InstancedMesh(
      gc('aqrain', () => new THREE.CylinderGeometry(0.05, 0.12, 1, 6, 1, true).translate(0, -0.5, 0)),
      jm,
      R.length,
    );
    R.forEach(([x, z], k) =>
      im.setMatrixAt(k, mt.compose(v.set(x, Y1 - 0.26, z), q.identity(), sc.set(1, Y1 - 0.26, 1))),
    );
    scene.add(im);
    /* buses sous le plancher */
    const nz = new THREE.InstancedMesh(
      gc('aqnoz', () => new THREE.CylinderGeometry(0.12, 0.06, 0.2, 8)),
      M(0xeceff1, 0.4, 0.4),
      R.length,
    );
    R.forEach(([x, z], k) => nz.setMatrixAt(k, mt.compose(v.set(x, Y1 - 0.36, z), q.identity(), sc.set(1, 1, 1))));
    scene.add(nz);
    if (AQ.fall) {
      const cm = new THREE.MeshBasicMaterial({
        map: AQ.fall,
        transparent: true,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      for (const [x, z, w, ry] of [
        [X0 + 0.02, -98, 3.2, PI / 2],
        [-336, Z0 + 0.02, 3, 0],
      ]) {
        const c = new THREE.Mesh(new THREE.PlaneGeometry(w, Y1 - 0.25), cm);
        c.position.set(x, (Y1 - 0.25) / 2, z);
        c.rotation.y = ry;
        scene.add(c);
      }
    }
  }
  /* ---- canons à eau (2 sur le plancher 1 vers les jets, 2 au sol vers le fort) ---- */
  for (const [x, y, z, dz] of [
    [-341.6 + 2, Y1, Z1 - 0.7, 1],
    [-334.8, Y1, Z1 - 0.7, 1],
    [-342, 0, -81.5, -1],
    [-328.5, 0, -84.5, -1],
  ]) {
    box(0.5, 0.9, 0.5, 0x1e88e5, x, y, z, { col: y === 0 });
    if (y) colliders.push({ x0: x - 0.3, x1: x + 0.3, z0: z - 0.3, z1: z + 0.3, h: 99, yMin: y - 0.8 });
    const cn = new THREE.Mesh(
      gc('aqcannon', () => new THREE.CylinderGeometry(0.12, 0.18, 0.9, 10)),
      M(0xff7043, 0.4),
    );
    cn.rotation.x = dz * (PI / 2 - (y ? 0.25 : 0.7));
    cn.position.set(x, y + 1.1, z + dz * 0.3);
    scene.add(cn);
    spots.push({
      x,
      z: z - dz * 0.8,
      r: 1.1,
      where: -1,
      label: 'Arroser avec le canon à eau',
      act: () => {
        const pts = [],
          len = y ? 9 : 7,
          up = y ? 1.8 : 3.4;
        for (let k = 0; k <= 12; k++) {
          const f = k / 12;
          pts.push(new THREE.Vector3(x, y + 1.2 + Math.sin(f * PI) * up - f * (y + 1.1), z + dz * (0.6 + f * len)));
        }
        if (AQ.arc) scene.remove(AQ.arc.m);
        const m = new THREE.Mesh(
          new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 24, 0.07, 6),
          new THREE.MeshBasicMaterial({ color: 0xd6f5ff, transparent: true, opacity: 0.7 }),
        );
        scene.add(m);
        AQ.arc = { m, t0: PV.t };
        splash(new THREE.Vector3(x, 0, z + dz * (len + 0.6)), false, 0.05);
        noise(1, 2200, 0.08);
        toast('Pschhhht! Tu arroses tout le monde!');
      },
    });
  }
  /* ---- glissades du fort ---- */
  {
    const sup = [];
    const V = (x, y, z) => new THREE.Vector3(x, y, z);
    /* la Spirale : de la tour nord (4,8 m), un tour et demi */
    const sp = [V(-337, Y2 + 0.25, D2.z0 + 0.2), V(-337, Y2 + 0.05, D2.z0 - 2.5), V(-337, Y2 - 0.25, -117)];
    for (let k = 1; k <= 20; k++) {
      const f = k / 20,
        a = PI + f * 2.5 * PI;
      sp.push(V(-334 + Math.cos(a) * 2.7, Y2 - 0.3 - f * (Y2 - 0.9), -117 + Math.sin(a) * 2.7));
    }
    sp.push(V(-331.6, 0.3, -119.7), V(-330, 0.08, -119.7), V(-328.6, 0.05, -119.7));
    const s1 = addSlide({
      name: 'La Spirale',
      color: 0x8e24aa,
      r: 0.55,
      mu: 0.05,
      pts: sp,
      endMsg: 'Wiii! Quelle spirale!',
    });
    drawSlide(s1, sup);
    slideSpot(s1, -337, D2.z0 + 1, null);
    /* les Jumelles : deux glissades à bosses côte à côte, du plancher 1 vers l'aire de jets */
    [
      [-339, 0x1e88e5, 'Jumelle bleue'],
      [-337.4, 0xfdd835, 'Jumelle jaune'],
    ].forEach(([x, c, n]) => {
      const sl = addSlide({
        name: n,
        color: c,
        r: 0.5,
        mu: 0.05,
        cf: false,
        pts: [
          V(x, Y1 + 0.25, Z1 - 0.2),
          V(x, Y1 - 0.1, Z1 + 1),
          V(x, 1.5, Z1 + 2.6),
          V(x, 1.35, Z1 + 3.5),
          V(x, 0.75, Z1 + 5),
          V(x, 0.6, Z1 + 5.8),
          V(x, 0.15, Z1 + 7),
          V(x, 0.05, Z1 + 8),
        ],
        endMsg: 'Splash! On fait la course?',
      });
      drawSlide(sl, sup);
      slideSpot(sl, x, Z1 - 0.9, null);
    });
    /* glissade du fort : côté est, tourne vers le sud */
    const s3 = addSlide({
      name: 'Glissade du fort',
      color: 0xff7043,
      r: 0.5,
      mu: 0.06,
      pts: [
        V(X1 - 0.2, Y1 + 0.25, -96.5),
        V(X1 + 1.6, Y1 - 0.4, -96.5),
        V(X1 + 3.6, 1.2, -95.8),
        V(X1 + 5, 0.4, -94.2),
        V(X1 + 5.4, 0.1, -92.4),
        V(X1 + 5.4, 0.05, -91),
      ],
      endMsg: 'Wiii! Encore!',
    });
    drawSlide(s3, sup);
    slideSpot(s3, X1 - 0.9, -96.5, null);
    buildSupports(sup, 0xfdd835);
  }
  /* ---- aire de jets d'eau (au sud du fort) ---- */
  {
    const jx = -336,
      jz = -73;
    AQ.pad = { x: jx, z: jz };
    [
      [0, 2.2, 0xfdd835],
      [2.2, 4.2, 0x29b6f6],
      [4.2, 6.2, 0x4fc3f7],
      [6.2, 7.5, 0x0288d1],
    ].forEach(([a, b, c]) => {
      const r = new THREE.Mesh(new THREE.RingGeometry(a, b, 40), M(c, 0.6));
      r.rotation.x = -PI / 2;
      r.position.set(jx, 0.015, jz);
      r.receiveShadow = true;
      scene.add(r);
    });
    /* jets : anneau extérieur qui « court », anneau intérieur qui pulse, geysers surprises */
    const J = [];
    for (let k = 0; k < 14; k++) J.push({ a: (k / 14) * 2 * PI, r: 5.2, kind: 0, ph: k, h: 2.2 });
    for (let k = 0; k < 9; k++) J.push({ a: (k / 9) * 2 * PI + 0.3, r: 3.2, kind: 1, ph: k, h: 1.6 });
    for (let k = 0; k < 6; k++) J.push({ a: k * 2.4, r: 6.8, kind: 2, ph: k * 1.7, h: 4.5 });
    const im = new THREE.InstancedMesh(
      gc('aqjet', () => new THREE.CylinderGeometry(0.06, 0.11, 1, 6).translate(0, 0.5, 0)),
      jm,
      J.length,
    );
    J.forEach((j, k) => {
      j.x = jx + Math.cos(j.a) * j.r;
      j.z = jz + Math.sin(j.a) * j.r;
      im.setMatrixAt(k, mt.compose(v.set(j.x, 0, j.z), q.identity(), sc.set(1, 0.01, 1)));
    });
    im.frustumCulled = false;
    scene.add(im);
    AQ.jetIM = { im, J };
    /* champignon géant */
    const st = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.3, 3.2, 10), M(0xffffff, 0.5));
    st.position.set(jx, 1.6, jz);
    scene.add(st);
    const cap = new THREE.Mesh(new THREE.SphereGeometry(2.2, 20, 8, 0, PI * 2, 0, PI / 2), M(0xe53935, 0.5));
    cap.position.set(jx, 3.1, jz);
    cap.castShadow = true;
    scene.add(cap);
    const dots = new THREE.InstancedMesh(
      gc('aqdot', () => new THREE.SphereGeometry(0.28, 8, 6)),
      M(0xffffff, 0.5),
      7,
    );
    for (let k = 0; k < 7; k++) {
      const a = k * 0.9,
        e = k ? 0.75 : 1.45;
      dots.setMatrixAt(
        k,
        mt.compose(
          v.set(jx + Math.cos(a) * 2.2 * Math.cos(e), 3.1 + 2.2 * Math.sin(e), jz + Math.sin(a) * 2.2 * Math.cos(e)),
          q.identity(),
          sc.set(1, 0.5, 1),
        ),
      );
    }
    scene.add(dots);
    const sk = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 3.2, 3.1, 24, 1, true), jm);
    sk.position.set(jx, 1.55, jz);
    scene.add(sk);
    colliders.push({ x0: jx - 0.3, x1: jx + 0.3, z0: jz - 0.3, z1: jz + 0.3, h: 99 });
    /* deux fleurs fontaines */
    for (const [x, z, c] of [
      [jx - 4.6, jz + 4.2, 0xec407a],
      [jx + 4.4, jz + 4.6, 0xffca28],
    ]) {
      const s = new THREE.Mesh(
        gc('aqfst', () => new THREE.CylinderGeometry(0.12, 0.15, 2.2, 8)),
        M(0x43a047, 0.6),
      );
      s.position.set(x, 1.1, z);
      scene.add(s);
      const cup = new THREE.Mesh(
        gc('aqfcup', () => new THREE.ConeGeometry(0.9, 0.9, 8, 1, true).rotateX(PI)),
        M(c, 0.5),
      );
      cup.material = cup.material.clone();
      cup.material.side = THREE.DoubleSide;
      cup.position.set(x, 2.5, z);
      scene.add(cup);
      const w = new THREE.Mesh(
        gc('aqfw', () => new THREE.CylinderGeometry(0.9, 1.6, 2.9, 14, 1, true)),
        jm,
      );
      w.position.set(x, 1.45, z);
      scene.add(w);
      colliders.push({ x0: x - 0.2, x1: x + 0.2, z0: z - 0.2, z1: z + 0.2, h: 99 });
    }
    /* arches de brume */
    const ms = [];
    for (const [a, c] of [
      [0.5, 0xff7043],
      [PI - 0.5, 0x43a047],
      [PI + 1.3, 0xab47bc],
    ]) {
      const x = jx + Math.cos(a) * 7,
        z = jz + Math.sin(a) * 7;
      const ar = new THREE.Mesh(
        gc('aqhoop', () => new THREE.TorusGeometry(1.6, 0.13, 6, 18, PI)),
        M(c, 0.5),
      );
      ar.position.set(x, 0, z);
      ar.rotation.y = -a + PI / 2;
      scene.add(ar);
      /* pieds de l'arche solides (on passe dessous, pas au travers des montants) */
      for (const e of [-1, 1]) {
        const lx = x + e * 1.6 * Math.cos(-a + PI / 2),
          lz = z - e * 1.6 * Math.sin(-a + PI / 2);
        colliders.push({ x0: lx - 0.2, x1: lx + 0.2, z0: lz - 0.2, z1: lz + 0.2, h: 99 });
      }
      for (let k = 1; k < 6; k++) {
        const b = (k / 6) * PI;
        ms.push([
          x + Math.cos(b) * 1.6 * Math.cos(-a + PI / 2),
          Math.sin(b) * 1.6 - 0.12,
          z - Math.cos(b) * 1.6 * Math.sin(-a + PI / 2),
        ]);
      }
    }
    const mim = new THREE.InstancedMesh(
      gc('aqrain', () => new THREE.CylinderGeometry(0.05, 0.12, 1, 6, 1, true).translate(0, -0.5, 0)),
      jm,
      ms.length,
    );
    ms.forEach(([x, y, z], k) => mim.setMatrixAt(k, mt.compose(v.set(x, y, z), q.identity(), sc.set(1.4, y, 1.4))));
    scene.add(mim);
    spots.push({
      x: jx + 2.6,
      z: jz - 2.4,
      r: 1.6,
      where: -1,
      label: "Courir dans les jets d'eau",
      act: () => {
        standUp();
        startEmote('dance');
        noise(0.8, 2000, 0.08);
        toast('Hihi! Les jets t’arrosent de partout!');
      },
    });
  }
  /* ---- enfants qui jouent (positionnés dès la construction) ---- */
  {
    const SK = [0xf1c27d, 0xe0ac69, 0x8d5524, 0xffdbac, 0xc68642];
    const L = [
      { kind: 'run', cx: -336, cz: -73, r: 4.3, a: 0, sp: 2.6 },
      { kind: 'run', cx: -336, cz: -73, r: 4.3, a: 1.2, sp: 2.6 },
      { kind: 'run', cx: -336, cz: -73, r: 6, a: 3, sp: -2.3 },
      { kind: 'run', cx: -337, cz: -100, r: 2.6, a: 0.5, sp: 2 },
      { kind: 'run', cx: -337, cz: -100, r: 2.6, a: 3.6, sp: 2 },
      { kind: 'jump', x: -334.5, y: 0, z: -79, ry: PI },
      { kind: 'jump', x: -338.5, y: Y1, z: -101, ry: PI / 2 },
      { kind: 'jump', x: -335, y: Y1, z: -90, ry: 0 },
      { kind: 'jump', x: -337.5, y: Y2, z: -107, ry: PI },
      { kind: 'jump', x: -328.5, y: 0, z: -98.6, ry: 0 },
    ];
    L.forEach((K, k) => {
      const fem = k % 2 === 1,
        c = cols[k % 6];
      K.g = person(c, c, SK[k % 5], [0x3b2a1a, 0x111111, 0xd4a24c][k % 3], fem, {
        build: 'thin',
        h: 0.55 + (k % 3) * 0.04,
        swim: true,
      });
      K.ph = k * 1.3;
      if (K.kind === 'run') K.g.position.set(K.cx + Math.cos(K.a) * K.r, 0, K.cz + Math.sin(K.a) * K.r);
      else {
        K.g.position.set(K.x, K.y, K.z);
        K.g.rotation.y = K.ry;
      }
      AQ.kids.push(K);
    });
  }
  /* pataugeoire + petit champignon */
  rectPool(-339, -329, -138, -128, 0.4);
  {
    const st = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.15, 1.4, 8), M(0xffffff, 0.5));
    st.position.set(-334, 0.7, -133);
    scene.add(st);
    const cap = new THREE.Mesh(new THREE.SphereGeometry(1, 14, 6, 0, PI * 2, 0, PI / 2), M(0x43a047, 0.5));
    cap.position.set(-334, 1.35, -133);
    scene.add(cap);
    const sk = new THREE.Mesh(new THREE.CylinderGeometry(1, 1.5, 1.4, 16, 1, true), jm);
    sk.position.set(-334, 0.7, -133);
    scene.add(sk);
    colliders.push({ x0: -334.2, x1: -333.8, z0: -133.2, z1: -132.8, h: 99 });
  }
  mapLabels.push({ n: 'Pataugeoire', door: { x: -334, z: -126 } });
}
/* ---------- chaises longues, parasols, palmiers ---------- */
export function buildLoungers() {
  /* [x, z, rot] : rot = PI → on regarde vers -z (piscine à vagues, bassins des glissades au nord) ;
     rot = 0 → vers +z (rivière lente au sud de l'île) */
  const L = [];
  for (let k = 0; k < 12; k++) L.push([-304 + k * 3.3, -34.5, PI]);
  for (let k = 0; k < 10; k++) L.push([-259 + k * 3.6, -67.5, PI]);
  for (let k = 0; k < 5; k++) L.push([-341 + k * 3.2, -57, 0]);
  for (let k = 0; k < 6; k++) L.push([-252 + k * 3.4, -60, PI]);
  const G = loungerGeos(),
    fr = new THREE.InstancedMesh(G.frame, M(0xffffff, 0.5), L.length),
    pd = new THREE.InstancedMesh(G.pad, M(0xffffff, 0.8), L.length),
    mt = new THREE.Matrix4(),
    q = new THREE.Quaternion(),
    v = new THREE.Vector3(),
    up = new THREE.Vector3(0, 1, 0),
    one = new THREE.Vector3(1, 1, 1),
    col = new THREE.Color(),
    cc = [0x29b6f6, 0xff7043, 0xffca28, 0x66bb6a, 0xec407a];
  L.forEach(([x, z, rot], k) => {
    mt.compose(v.set(x, 0, z), q.setFromAxisAngle(up, rot), one);
    fr.setMatrixAt(k, mt);
    pd.setMatrixAt(k, mt);
    pd.setColorAt(k, col.setHex(cc[k % 5]));
    loungerCollider(x, 0, z, rot);
    /* chaque chaise longue libre (pas celles des PNJ au soleil) */
    if (AQ_TANNED.includes(k)) return;
    spots.push({
      x: x + 0.9,
      z,
      r: 0.9,
      where: -1,
      label: 'Chaise longue : s’allonger au soleil',
      act: () => reclineOn(x, 0, z, rot, 'tan', [x + 0.9, z]),
    });
  });
  for (const m of [fr, pd]) {
    m.castShadow = true;
    scene.add(m);
  }
  /* parasols */
  const U = L.filter((_, k) => k % 2 === 1),
    pole = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.04, 0.04, 2.4, 6), M(0xeeeeee, 0.5), U.length),
    top = new THREE.InstancedMesh(new THREE.ConeGeometry(1.5, 0.6, 10), M(0xffffff, 0.7), U.length);
  U.forEach(([x, z], k) => {
    pole.setMatrixAt(k, mt.compose(v.set(x + 1.6, 1.2, z), q.identity(), one));
    top.setMatrixAt(k, mt.compose(v.set(x + 1.6, 2.5, z), q.identity(), one));
    top.setColorAt(k, col.setHex([0xff7043, 0xffffff, 0x29b6f6, 0xffeb3b][k % 4]));
  });
  scene.add(pole, top);
  /* palmiers */
  const lg = gc('aqpalm', () => {
    const parts = [];
    for (let k = 0; k < 7; k++) {
      const b = new THREE.BoxGeometry(0.5, 0.05, 2.6);
      b.translate(0, 0, 1.3);
      b.rotateX(0.35);
      b.rotateY((k / 7) * PI * 2);
      parts.push(b);
    }
    const g = mergeGeos(parts);
    g.computeVertexNormals();
    return g;
  });
  for (const [x, z] of [
    [-310, -30],
    [-262, -30],
    [-308, -82],
    [-264, -82],
    [-342, -48],
    [-326, -48],
    [-342, -142],
    [-326, -142],
    [-226, -66],
    [-226, -90],
    [-300, -16],
    [-274, -16],
    [-314, -150],
    [-232, -150],
    [-352, -28],
    [-222, -40],
  ]) {
    const tr = new THREE.Mesh(
      gc('aqtrunk', () => new THREE.CylinderGeometry(0.18, 0.3, 6, 8)),
      M(0x8d6e63, 0.9),
    );
    tr.position.set(x, 3, z);
    tr.rotation.z = 0.08;
    tr.castShadow = true;
    scene.add(tr);
    const lv = new THREE.Mesh(lg, M(0x43a047, 0.8));
    lv.position.set(x + 0.25, 6, z);
    lv.castShadow = true;
    scene.add(lv);
    colliders.push({ x0: x - 0.3, x1: x + 0.3, z0: z - 0.3, z1: z + 0.3, h: 99 });
  }
}
/* ---------- baigneurs, sauveteurs, gens au soleil ---------- */
export function buildSwimmers() {
  const SK = [0xf1c27d, 0xe0ac69, 0x8d5524, 0xffdbac, 0xc68642],
    CC = [0xe91e63, 0x1e88e5, 0xfdd835, 0x43a047, 0xff7043, 0x8e24aa, 0x00acc1];
  const mk = (k, o = {}) => {
    const fem = k % 2 === 0,
      c = CC[k % 7];
    return person(c, c, SK[k % 5], [0x3b2a1a, 0x111111, 0xc9a55a][k % 3], fem, { swim: true, bikini: fem, ...o });
  };
  /* piscine à vagues et bassins */
  const spotsW = [
    [-296, -66],
    [-288, -71],
    [-279, -63],
    [-300, -55],
    [-272, -70],
    [-284, -52],
    [-292, -47],
    [-276, -46],
    [-252, -78],
    [-238, -76],
    [-300, -90],
  ];
  spotsW.forEach(([x, z], k) => {
    const g = mk(k + 3);
    if (k % 3 === 0) {
      g.add(tubeMesh([0xff7043, 0x29b6f6, 0xffca28][k % 3]));
      riderLimbs(g, true);
    } else g.userData.arms.forEach((a, j) => a.rotation.set(-0.4, 0, j ? 0.9 : -0.9));
    g.position.set(x, -1, z);
    g.rotation.y = k * 1.3;
    AQ.swimmers.push({ g, x, z, ph: k * 0.9, tube: k % 3 === 0 });
  });
  /* gens au soleil sur les chaises longues */
  AQ_TANNED.forEach((n, k) => {
    const [x, z] = n < 12 ? [-304 + n * 3.3, -34.5] : [-259 + (n - 12) * 3.6, -67.5];
    reclinePerson(mk(k + 11, { shades: true }), x, 0, z, PI);
  });
  /* sauveteurs sur leurs chaises hautes */
  for (const [x, z, ry] of [
    [-308.5, -60, PI / 2],
    [-263.5, -60, -PI / 2],
    [-242, -86.5, 0],
    [-291, -98.5, 0],
  ]) {
    box(1, 0.1, 1, 0xffffff, x, 1.8, z);
    for (const [a, b] of [
      [-0.45, -0.45],
      [0.45, -0.45],
      [-0.45, 0.45],
      [0.45, 0.45],
    ])
      box(0.08, 1.8, 0.08, 0xffffff, x + a, 0, z + b, { shadow: false });
    colliders.push({ x0: x - 0.55, x1: x + 0.55, z0: z - 0.55, z1: z + 0.55, h: 99 });
    const g = person(0xd32f2f, 0xd32f2f, SK[1], 0x3b2a1a, false, { top: 'tank', hat: 'cap', hatC: 0xd32f2f });
    g.position.set(x, 1.9 - 0.8 * g.userData.hs + 0.45, z);
    g.rotation.y = ry;
    g.userData.legs.forEach(l => (l.rotation.x = -PI / 2));
    const um = new THREE.Mesh(new THREE.ConeGeometry(0.9, 0.4, 8), M(0xd32f2f, 0.6));
    um.position.set(x, 3.9, z);
    scene.add(um);
    box(0.05, 1.8, 0.05, 0xffffff, x, 1.9, z - 0.4, { shadow: false });
  }
  /* promeneurs (adultes) */
  for (const [x, z, ry, k] of [
    [-287, -30, PI, 1],
    [-284.5, -30.5, 0.4, 2],
    [-246, -62, -1, 3],
    [-312, -60, 1.2, 4],
    [-250, -40, 2.4, 5],
    [-320, -32, 0.2, 6],
  ]) {
    const g = mk(k + 20);
    g.position.set(x, 0, z);
    g.rotation.y = ry;
    npcs.push({ g, mode: 'idle', home: [x, z, ry, 0], ph: k });
  }
}
/* ---------- animation du Fort Splash (jets, seaux, enfants) ---------- */
function updateWaterPlay(dt, t, P, force) {
  const mt = AQ.m4 || (AQ.m4 = new THREE.Matrix4()),
    q = AQ.q4 || (AQ.q4 = new THREE.Quaternion()),
    v = AQ.v4 || (AQ.v4 = new THREE.Vector3()),
    sc = AQ.s4 || (AQ.s4 = new THREE.Vector3()),
    ax = AQ.a4 || (AQ.a4 = new THREE.Vector3());
  /* jets au sol : l'anneau extérieur « court » en rond, l'intérieur pulse, les geysers jaillissent par surprise */
  if (AQ.jetIM) {
    const { im, J } = AQ.jetIM;
    J.forEach((j, k) => {
      let f;
      if (j.kind === 0) f = Math.max(0, Math.sin(t * 2.6 - j.ph * 0.9)) ** 2;
      else if (j.kind === 1) f = 0.35 + 0.65 * Math.max(0, Math.sin(t * 1.3 + (j.ph % 2) * PI));
      else {
        const c = (t + j.ph * 3.1) % 11;
        f = c < 1.6 ? Math.sin((c / 1.6) * PI) : 0;
      }
      im.setMatrixAt(
        k,
        mt.compose(
          v.set(j.x, 0, j.z),
          q.identity(),
          sc.set(1 + (j.kind === 2) * 1.5, Math.max(0.01, j.h * f), 1 + (j.kind === 2) * 1.5),
        ),
      );
    });
    im.instanceMatrix.needsUpdate = true;
  }
  /* petits seaux : se remplissent, basculent vers l'extérieur, déversent, reviennent (chacun à son rythme) */
  if (AQ.mini) {
    const { L, bim, cim } = AQ.mini;
    L.forEach(([x, z, s], k) => {
      const c = (t + k * 2.7) % 9;
      let a = 0;
      if (c < 6) a = 0.06 * Math.sin(t * 7 + k) * (c / 6);
      else if (c < 6.5) a = ((c - 6) / 0.5) * 2;
      else if (c < 7.8) a = 2;
      else a = 2 * (1 - (c - 7.8) / 1.2);
      if (s === 0) ax.set(-1, 0, 0);
      else ax.set(0, 0, s);
      q.setFromAxisAngle(ax, a);
      bim.setMatrixAt(k, mt.compose(v.set(x, 3.7, z), q, sc.set(1, 1, 1)));
      const pour = c > 6.3 && c < 7.9;
      q.identity();
      cim.setMatrixAt(
        k,
        mt.compose(v.set(x + (s ? s * 0.35 : 0), 3.5, z - (s ? 0 : 0.35)), q, sc.set(1, pour ? 3.5 : 0.001, 1)),
      );
    });
    bim.instanceMatrix.needsUpdate = true;
    cim.instanceMatrix.needsUpdate = true;
  }
  /* seau géant */
  const B = AQ.bucket;
  if (B) {
    if (t > AQ.tipAt + 4.5) AQ.tipAt = t + 18;
    const k = t - AQ.tipAt;
    let a = 0;
    if (k > 0 && k < 1.2) a = (k / 1.2) * 2.2;
    else if (k >= 1.2 && k < 2.6) a = 2.2;
    else if (k >= 2.6 && k < 4.5) a = 2.2 * (1 - (k - 2.6) / 1.9);
    else if (k < 0) a = Math.max(0, 0.12 * (1 + k / 4)) * Math.sin(t * 8);
    B.piv.rotation.x = a;
    const pouring = k > 0.7 && k < 2.7;
    B.col.visible = pouring;
    B.sp.visible = k > 0.9 && k < 3.6;
    if (B.sp.visible) B.sp.scale.setScalar(0.6 + Math.min(1, (k - 0.9) / 0.6) * 0.6);
    if (pouring && !B.splashed) {
      B.splashed = true;
      if (!force && Math.hypot(P.x - B.x, P.z - B.z) < 40) {
        noise(1.8, 600, 0.4);
        if (Math.hypot(P.x - B.x, P.z - B.z) < 15) PV.shake = Math.max(PV.shake || 0, 0.12);
      }
      if (!force && Math.hypot(P.x - B.x, P.z - B.z) < 3 && PV.inside < 0 && P.y < 1) {
        splash(new THREE.Vector3(P.x, 0.1, P.z), true, 0.05);
        toast('SPLASH GÉANT! Tu es trempé de la tête aux pieds!');
      }
    }
    if (!pouring) B.splashed = false;
  }
  /* enfants : courent en rond dans les jets ou sautillent */
  for (const K of AQ.kids) {
    const g = K.g;
    if (K.kind === 'run') {
      K.a += (K.sp / K.r) * dt;
      let x = K.cx + Math.cos(K.a) * K.r,
        z = K.cz + Math.sin(K.a) * K.r;
      /* s'arrête si le joueur est dans le chemin (on ne se traverse pas) */
      if (Math.hypot(x - P.x, z - P.z) < 0.75 && P.y < 1) {
        K.a -= (K.sp / K.r) * dt;
        x = g.position.x;
        z = g.position.z;
      } else walkAnim(g, t * 12 + K.ph, 1);
      g.position.set(x, 0, z);
      g.rotation.y = Math.atan2(-Math.sin(K.a) * Math.sign(K.sp), Math.cos(K.a) * Math.sign(K.sp));
    } else {
      const j = Math.abs(Math.sin(t * 4 + K.ph));
      g.position.y = K.y + j * 0.35;
      g.userData.arms.forEach((a, i) => a.rotation.set(0, 0, (i ? 1 : -1) * (2.4 - j * 0.6)));
    }
  }
}
/* ---------- animation ---------- */
export function updateAquapark(dt, force) {
  updateSlideRide(dt);
  updateRiverRide(dt);
  if (!PV.player && !force) return;
  const P = PV.player ? PV.player.position : new THREE.Vector3(1e4, 0, 1e4);
  if (!force && (PV.inside >= 0 || Math.hypot(P.x + 286, P.z + 86) > 190)) return;
  const t = PV.t;
  /* cycle des vagues : 30 s de vagues, 20 s de calme */
  const cyc = t % 50,
    on = cyc < 30;
  if (on !== AQ.waveOn) {
    AQ.waveOn = on;
    if (on && !force && Math.hypot(P.x + 286, P.z + 60) < 60) {
      tone(196, 1.1, 0, 'sawtooth', 0.04);
      tone(147, 1.1, 0, 'square', 0.025);
      toast('🌊 Les vagues commencent!');
    }
  }
  AQ.waveA += ((on ? 0.42 : 0.03) - AQ.waveA) * Math.min(1, dt * 0.5);
  updateBigWave(dt, P, !force && Math.hypot(P.x + 286, P.z + 60) < 70);
  if (AQ.wave) {
    const g = AQ.wave.geometry,
      pa = g.attributes.position,
      ox = AQ.wave.position.x,
      oz = AQ.wave.position.z;
    const ca = g.attributes.color,
      C = AQ.big && AQ.big.c;
    for (let i = 0; i < pa.count; i++) {
      const x = pa.getX(i) + ox,
        z = pa.getZ(i) + oz,
        y = waveH(x, z);
      pa.setY(i, y);
      /* teinte : turquoise → bleu profond selon la hauteur de la houle ; écume blanche sur la crête qui déferle */
      const hb = C ? bigH(x, z) : 0,
        k = Math.min(1, Math.max(0, (y - 0.12) * 0.9 + hb * 0.25)),
        f = C && C.brk > 0 && hb > C.h * 0.72 ? C.brk * Math.min(1, (hb - C.h * 0.72) / (C.h * 0.2)) : 0;
      let r = 0.16 - 0.12 * k,
        gg = 0.77 - 0.3 * k,
        b = 0.9 - 0.2 * k;
      r += (1 - r) * f;
      gg += (1 - gg) * f;
      b += (1 - b) * f;
      ca.setXYZ(i, r ** 2.2, gg ** 2.2, b ** 2.2); /* sRGB → linéaire, comme la couleur du matériau */
    }
    pa.needsUpdate = true;
    ca.needsUpdate = true;
    AQ.wf = (AQ.wf || 0) + 1;
    if (AQ.wf % 3 === 0 || force) g.computeVertexNormals();
  }
  if (AQ.fall) AQ.fall.offset.y += dt * 1.6;
  /* gens dans l'eau */
  for (const S of AQ.swimmers) {
    const inWave = S.x > WAVE.x0 && S.x < WAVE.x1 && S.z > WAVE.z0 && S.z < WAVE.z1,
      y = inWave ? waveH(S.x, S.z) : 0.12;
    /* le baigneur dérive en rond, mais s'arrête quand le joueur est tout près (il ne passe plus au travers) */
    {
      const q = S.g.position,
        bx = P.x + (PV.swimming ? Math.sin(PV.face) * 0.95 : 0),
        bz = P.z + (PV.swimming ? Math.cos(PV.face) * 0.95 : 0),
        near = P.y < 0.3 && Math.min(Math.hypot(q.x - P.x, q.z - P.z), Math.hypot(q.x - bx, q.z - bz)) < 1.6;
      if (!near) S.tt = (S.tt ?? t) + dt;
    }
    const st = S.tt ?? t;
    S.g.position.set(
      S.x + Math.sin(st * 0.3 + S.ph) * 0.6,
      y - (S.tube ? 0.62 : 1.2),
      S.z + Math.cos(st * 0.25 + S.ph) * 0.6,
    );
    if (!S.tube)
      S.g.userData.arms.forEach((a, j) => (a.rotation.z = (j ? 1 : -1) * (0.9 + Math.sin(t * 2 + S.ph) * 0.3)));
  }
  /* rivière lente : les bouées ralentissent et se tassent sur le côté derrière une autre bouée ou le joueur */
  const r = AQ.river;
  if (r) {
    AQ.riverMe = null;
    if (AQ.rr) AQ.riverMe = { s: AQ.rr.s, l: AQ.rr.l };
    else if (P.y < 0.3 && P.x > RIVER.x0 - 3 && P.x < RIVER.x1 + 3 && P.z > RIVER.z0 - 3 && P.z < RIVER.z1 + 3) {
      const nn = riverNear(P.x, P.z),
        i = nn.i;
      if (nn.d < RIVER.hw + 0.4) AQ.riverMe = { s: i, l: (P.x - r.px[i]) * -r.tz[i] + (P.z - r.pz[i]) * r.tx[i] };
    }
    for (const F of AQ.floaters) {
      const A = riverAhead(F.s, F.l, F);
      let v = F.sp;
      if (A.free < 3) {
        v = Math.min(v, Math.max(0, (A.free - 1.2) * 0.9));
        F.l = Math.max(-1.7, Math.min(1.7, F.l + A.side * 0.8 * dt));
      }
      F.s = (F.s + v * dt) % r.n;
      const i = Math.floor(F.s),
        j = (i + 1) % r.n,
        f = F.s - i,
        x = r.px[i] + (r.px[j] - r.px[i]) * f,
        z = r.pz[i] + (r.pz[j] - r.pz[i]) * f;
      F.g.position.set(x - r.tz[i] * F.l, -0.6 + Math.sin(t * 1.8 + F.s) * 0.04, z + r.tx[i] * F.l);
      F.g.rotation.y = Math.atan2(r.tx[i], r.tz[i]) + Math.sin(t * 0.3 + F.l) * 0.5;
    }
  }
  /* Fort Splash et aire de jets : seulement quand on est assez près de l'île */
  if (force || Math.hypot(P.x + 336, P.z + 95) < 85) updateWaterPlay(dt, t, P, force);
  if (AQ.arc && t - AQ.arc.t0 > 1.4) {
    scene.remove(AQ.arc.m);
    AQ.arc.m.geometry.dispose();
    AQ.arc = null;
  }
  updateGhosts(force ? 0 : dt);
}
