import * as THREE from 'three';
import { PV } from '../core/state.js';
import { noise, tone } from '../audio.js';
import { $, PI } from '../core/engine.js';
import { M, T, TM, emit, tex } from '../core/textures.js';
import {
  CRUISE,
  crDeck,
  crDeckDone,
  crPlan,
  cruiseLift,
  cruiseScreenMat,
  nextCruiseVideo,
  shipHorn,
} from './cruise.js';
import { crChair, crMenu, crPick, crPlant, crTable } from './cruiseDecks.js';
import { buildPuttHoles, rectP, startGolf } from './minigolf.js';
import { startEmote } from '../player/emotes.js';
import { setPose, standUp } from '../player/player.js';
import { splash } from '../player/swim.js';
import { toast } from '../ui/hud.js';

/* ---------- ÉTOILE BORÉALE : pont 4, le pont soleil (à ciel ouvert, y = 17,2) ----------
   Poupe (-z) : ascenseurs, cheminée, mini-putt 6 trous (vrai moteur de minigolf.js), simulateur de surf au joystick,
   bar ; milieu : 2 piscines + jacuzzi, glissade, écran géant ; proue (+z) : terrasse et passerelle de commandement. */
export const CR_TOP = {
  pools: [],
  curve: null,
  board: null,
  wheel: null,
  radar: null,
  mill: null,
  wave: null,
  surfTex: null,
  py: 0,
};
export const CR_SURF = { on: false, b: 0, tq: 0, x: 0, z: 0, score: 0, best: 0, tr: -9, out: 0 };
/* trous du mini-putt (centres locaux, convertis en monde au build) ; départ côté proue (+z) */
export function crHoles() {
  return [
    { c: [-9.2, -15.5], par: 2, poly: rectP(-1.2, -3.8, 1.2, 3.8), tee: [0, 3], cup: [0, -3] },
    {
      c: [-6, -15.5],
      par: 2,
      poly: rectP(-1.2, -3.8, 1.2, 3.8),
      tee: [0, 3],
      cup: [0.3, -3],
      bump: [
        [-0.5, 0.8, 0.22],
        [0.5, 0.8, 0.22],
        [0, -0.6, 0.22],
      ],
    },
    {
      c: [-2.8, -15.5],
      par: 3,
      poly: rectP(-1.2, -3.8, 1.2, 3.8),
      tee: [-0.6, 3],
      cup: [0.6, -3],
      segs: [
        [-1.2, 1, 0.4, 1, 0.08],
        [1.2, -1, -0.4, -1, 0.08],
      ],
    },
    {
      c: [-2.8, -24.6],
      par: 3,
      poly: rectP(-1.2, -3.8, 1.2, 3.8),
      tee: [0, 3],
      cup: [0, -3],
      segs: [
        [-1.2, 0, -0.35, 0, 0.3],
        [0.35, 0, 1.2, 0, 0.3],
      ],
      mill: true,
    },
    {
      c: [-6, -24.6],
      par: 2,
      poly: [
        [-1.2, 3.8],
        [1.2, 3.8],
        [1.2, 0],
        [0.4, -3.8],
        [-0.4, -3.8],
        [-1.2, 0],
      ],
      tee: [0, 3],
      cup: [0, -3.2],
      bump: [[0, 0.4, 0.3]],
    },
    {
      c: [-9.2, -24.6],
      par: 3,
      poly: rectP(-1.2, -3.8, 1.2, 3.8),
      tee: [0.5, 3],
      cup: [-0.5, -3],
      bump: [
        [-0.6, 1.6, 0.2],
        [0.5, 0.6, 0.2],
        [-0.4, -0.4, 0.2],
        [0.6, -1.5, 0.2],
      ],
    },
  ];
}

export function crInPool(x, z) {
  return CR_TOP.pools.find(p => x > p.x0 && x < p.x1 && z > p.z0 && z < p.z1);
}
/* glissade : on descend le tube ; caméra juste derrière, dans l'axe de la pente */
export function crSlide(S) {
  const c = CR_TOP.curve,
    p0 = c.getPointAt(0);
  setPose('stand', p0.x, p0.z, 0, 'cslide', [S.X + 5.5, S.Z + 3], p0.y);
  Object.assign(PV.pose, { cam: true, joy: true });
  PV.CAMFN = () => {
    const P = PV.pose,
      k = P && P.extra === 'cslide' ? crSlideK(P.t) : 1,
      p = c.getPointAt(k),
      tg = c.getTangentAt(Math.min(0.999, k));
    return {
      p: new THREE.Vector3(p.x - tg.x * 2.6, p.y + 1.25, p.z - tg.z * 2.6),
      l: new THREE.Vector3(p.x + tg.x * 3, p.y + 0.3 + tg.y * 3, p.z + tg.z * 3),
    };
  };
  noise(0.4, 1200, 0.1);
  toast('Wiiiiii!');
}
export function crSlideK(t) {
  return Math.min(1, Math.pow(t / 6, 1.25));
}
/* simulateur de surf : joystick gauche/droite = équilibre, bouton = figure, tirer vers soi = sortir */
export function crSurf(S) {
  const F = CR_SURF;
  Object.assign(F, { on: true, b: 0, tq: 0, x: 0, z: 0, score: 0, tr: -9, out: 0, S });
  setPose('stand', S.X + 6, S.Z - 24, PI, 'csurf', [S.X + 6, S.Z - 18.6], S.fy + 0.6);
  Object.assign(PV.pose, {
    joy: true,
    btn: () => ({ label: 'Figure! · ' + Math.floor(F.score), act: crSurfTrick }),
  });
  $('gbar').hidden = false;
  toast("Garde l'équilibre avec le joystick! Bouton = figure. Tire vers toi pour sortir.");
}
export function crSurfTrick() {
  const F = CR_SURF;
  if (PV.t - F.tr < 0.8) return;
  F.tr = PV.t;
  if (Math.abs(F.b) < 0.4) {
    F.score += 50;
    tone(880, 0.1, 0, 'triangle', 0.08);
    tone(1320, 0.15, 0.1, 'triangle', 0.08);
    toast('Figure réussie! +50');
  } else {
    F.b += Math.sign(F.b) * 0.35;
    toast('Oups, trop penché pour une figure!');
  }
}
export function crSurfEnd(fell) {
  const F = CR_SURF,
    S = F.S;
  F.on = false;
  $('gbar').hidden = true;
  if (PV.pose && PV.pose.extra === 'csurf') standUp();
  /* bras et corps remis droits (standUp ne remet que la rotation x des bras) */
  const A = PV.player.userData.arms;
  A[0].rotation.set(0, 0, -0.08);
  A[1].rotation.set(0, 0, 0.08);
  CR_TOP.board.position.set(S.X + 10.2, S.fy, S.Z - 18.8);
  CR_TOP.board.rotation.set(0, 0, 0);
  const sc = Math.floor(F.score);
  F.best = Math.max(F.best, sc);
  if (fell) {
    splash(new THREE.Vector3(S.X + 6 + F.x, S.fy, S.Z - 24 + F.z), true, S.fy + 0.3);
    noise(0.6, 900, 0.2);
  }
  toast((fell ? 'Wipeout! ' : 'Belle session! ') + sc + ' points · record ' + F.best);
}
export function crSurfAnim(dt) {
  const F = CR_SURF,
    P = PV.pose;
  if (!F.on) return;
  if (!P || P.extra !== 'csurf') return crSurfEnd(false);
  const S = F.S,
    jx = PV.JOYX || 0,
    jy = PV.JOYY || 0,
    k = 1 + P.t / 30;
  F.tq = Math.max(-1.2, Math.min(1.2, F.tq + (Math.random() - 0.5) * dt * 4));
  F.b += ((F.tq * 0.7 + Math.sin(PV.t * 1.7) * 0.35) * k - jx * 1.5) * dt;
  F.x = Math.max(-3.2, Math.min(3.2, F.x - jx * dt * 2.5));
  F.z = Math.max(-2.8, Math.min(2.8, F.z + Math.sin(PV.t * 0.9) * dt * 0.8));
  F.score += dt * 10 * (1 - Math.abs(F.b));
  F.out = jy > 0.85 ? F.out + dt : 0;
  const st = Math.max(0, 1 - Math.abs(F.b));
  $('gfill').style.width = (st * 100).toFixed(0) + '%';
  $('gfill').style.background = st < 0.3 ? '#e53935' : st < 0.6 ? '#ffb300' : '#43a047';
  const x = S.X + 6 + F.x,
    z = S.Z - 24 + F.z,
    y = S.fy + 0.62 - F.z * 0.1,
    spin = PV.t - F.tr < 0.6 ? ((PV.t - F.tr) / 0.6) * PI * 2 : 0,
    p = PV.player;
  p.position.set(x, y + (spin ? Math.sin((spin / 2) * 1) * 0.4 : 0), z);
  p.rotation.set(0, PI + spin, F.b * 0.45);
  const A = p.userData.arms;
  A[0].rotation.set(0, 0, -1.3 - F.b * 0.4);
  A[1].rotation.set(0, 0, 1.3 - F.b * 0.4);
  CR_TOP.board.position.set(x, y - 0.06, z);
  CR_TOP.board.rotation.set(-0.12, spin, F.b * 0.3);
  if (Math.abs(F.b) > 1) crSurfEnd(true);
  else if (F.out > 0.4) crSurfEnd(false);
}
export function crBridgeMenu(k) {
  if (k === 'radar')
    return crPick(
      'Radar de navigation',
      [['Fermer', () => {}]],
      '<p>3 bateaux · 3 îles · Party Island à 2 milles · une baleine à tribord!</p>',
    );
  const A = [
    'Mesdames et messieurs, la piscine est ouverte!',
    'Spectacle du Cirque des Mers, salle Aurora, pont 3!',
    'Le souper est servi au Grand Saint-Laurent, pont 2!',
    'Ici votre capitaine : la mer est calme, bonne croisière!',
  ];
  crPick(
    'Annonce au micro',
    A.map(a => [
      a,
      () => {
        tone(784, 0.3, 0, 'sine', 0.1);
        tone(659, 0.3, 0.3, 'sine', 0.1);
        tone(523, 0.5, 0.6, 'sine', 0.1);
        toast('📢 ' + a);
      },
    ]),
  );
}
export function buildCruiseTop() {
  const S = crDeck(3, 22, 72, TM(T.wood(0xb08350), 'crteak'), true);
  const { f, spot, seat, sit, npc, lab, mesh, anim, X, Z, fy } = S;
  const sh = { parent: CRUISE.shellG },
    F = (w, hh, d, c, x, z, y = 0, col = true, o = {}) => f(w, hh, d, c, x, z, y, col, Object.assign({}, sh, o));
  /* bastingage vitré tout autour, liseré blanc */
  for (const s of [-1, 1]) {
    F(0.12, 0.45, 72.4, 0xf5f5f5, s * 11.05, 0, -0.4, false);
    F(0.06, 1.2, 72, 0, s * 11, 0, 0, true, { mat: CRUISE.glass });
    F(0.12, 0.06, 72, 0xeceff1, s * 11, 0, 1.2, false);
  }
  F(22, 1.2, 0.06, 0, 0, -36, 0, true, { mat: CRUISE.glass });
  F(22.4, 0.45, 0.12, 0xf5f5f5, 0, -36.05, -0.4, false);
  /* kiosque des ascenseurs (poupe) */
  F(6.2, 3, 0.2, 0xeceff1, 0, -35.8, 0);
  for (const s of [-1, 1]) {
    F(0.2, 3, 4.6, 0xeceff1, s * 3, -33.6, 0);
    F(2, 3, 0.2, 0xeceff1, s * 2, -31.4, 0);
  }
  F(6.6, 0.25, 5, 0x0d47a1, 0, -33.6, 3, false);
  f(2.2, 2.2, 0.06, 0xd4af37, 0, -35.65, 0, false);
  lab('ASCENSEURS', '#0d47a1', '#ffffff', 2, 0.35, 0, 2.6, -31.28, 0);
  spot(0, -33.2, "Prendre l'ascenseur", cruiseLift, 1.3);
  /* cheminée */
  {
    const fu = new THREE.Mesh(new THREE.CylinderGeometry(1.8, 2.2, 6.5, 20), M(0xf5f5f5, 0.5));
    fu.position.set(X + 7.5, fy + 3.25, Z - 32.5);
    CRUISE.shellG.add(fu);
    const b = new THREE.Mesh(new THREE.CylinderGeometry(1.86, 1.95, 1.4, 20), M(0x0d47a1, 0.5));
    b.position.set(X + 7.5, fy + 4.8, Z - 32.5);
    CRUISE.shellG.add(b);
    const tp = new THREE.Mesh(new THREE.CylinderGeometry(1.82, 1.82, 0.8, 20), M(0x111111, 0.6));
    tp.position.set(X + 7.5, fy + 6.9, Z - 32.5);
    CRUISE.shellG.add(tp);
    f(4, 6.5, 4, 0, 7.5, -32.5, 0, true).visible = false;
  }
  /* ---- mini-putt du moussaillon (6 trous, vrai jeu) ---- */
  f(10.4, 0.02, 19.4, 0x66bb6a, -6, -20, 0, false);
  spot(-5, -31, 'Plan du navire', () => crPlan(), 1);
  const holes = crHoles().map(H => Object.assign({}, H, { c: [X + H.c[0], Z + H.c[1]] }));
  buildPuttHoles(holes, fy);
  CR_TOP.mill = (holes.find(H => H.millG) || {}).millG;
  f(1.6, 1.0, 0.6, 0x2e7d32, -6, -10.2, 0, true);
  lab('MINI-PUTT DU MOUSSAILLON · 6 TROUS', '#2e7d32', '#ffffff', 3.4, 0.45, -6, 1.6, -9.88, 0);
  npc(-4.8, -10.6, 0, { top: 't', hat: 'cap' }, true, 0x2e7d32, 0x263238);
  spot(-6, -9.2, 'Jouer au mini-putt (6 trous, gratuit)', () =>
    startGolf({ holes, y: fy, fee: 0, end: [X - 6, Z - 9.2, PI] }),
  );
  /* ---- simulateur de surf ---- */
  {
    const wt = tex((g, Sz) => {
      g.fillStyle = '#29b6f6';
      g.fillRect(0, 0, Sz, Sz);
      g.fillStyle = 'rgba(255,255,255,.55)';
      for (let k = 0; k < 8; k++) g.fillRect(0, k * (Sz / 8) + ((k * 13) % 7), Sz, 4 + (k % 3) * 2);
    }, 128);
    wt.repeat.set(2, 3);
    CR_TOP.surfTex = wt;
    const m = new THREE.MeshStandardMaterial({ map: wt, roughness: 0.15, emissive: 0x0277bd, emissiveIntensity: 0.25 });
    const sl = mesh(new THREE.PlaneGeometry(8.6, 8.6), m, 6, 0.55, -24);
    sl.rotation.x = -PI / 2 - 0.12;
    for (const s of [-1, 1]) f(0.3, 1.3, 9.2, 0xeceff1, 6 + s * 4.5, -24, 0, true);
    f(9.3, 1.6, 0.3, 0xeceff1, 6, -28.6, 0, true);
    f(9.3, 0.3, 0.3, 0x0277bd, 6, -19.5, 0, false);
    f(8.6, 0.55, 8.6, 0, 6, -24, 0, true).visible = false;
    lab('SIMULATEUR DE SURF', '#0277bd', '#ffffff', 3.2, 0.5, 6, 2.0, -28.42, 0);
    CR_TOP.board = f(0.55, 0.07, 1.7, 0xffeb3b, 10.2, -18.8, 0, false);
    spot(6, -18.6, 'Simulateur de surf (joystick)', () => crSurf(S), 1.3);
    f(2.4, 0.45, 0.6, 0xeceff1, 2.2, -18.2, 0, true);
    sit(2.2, -18.2, PI, { swim: true }, false, 0x00897b, 0x00897b, 0.45);
    seat(3.2, -18.2, PI, 0.45, [3.2, -17.2], 'Banc : regarder les surfeurs');
  }
  /* ---- bar de la piscine ---- */
  f(7, 1.1, 0.8, 0x00897b, 6.5, -13.6, 0, true);
  f(7.1, 0.06, 0.9, 0xfff8e1, 6.5, -13.6, 1.1, false);
  f(7, 2.2, 0.4, 0x5d4037, 6.5, -15.4, 0, true);
  for (let k = 0; k < 12; k++)
    mesh(
      new THREE.CylinderGeometry(0.06, 0.06, 0.3, 8),
      emit([0x4fc3f7, 0xffb300, 0x66bb6a, 0xef5350][k % 4]),
      3.6 + k * 0.5,
      1.6,
      -15.15,
    );
  f(7.8, 0.15, 3, 0xffca28, 6.5, -14.4, 2.9, false);
  for (const x of [3.2, 9.8]) f(0.15, 2.9, 0.15, 0x8d6e63, x, -13.1, 0, false);
  npc(6.5, -14.6, 0, { uniform: 'waiter' }, false);
  lab('BAR DE LA PISCINE', '#00897b', '#ffffff', 2.8, 0.45, 6.5, 2.5, -13.08, 0);
  spot(6.5, -12.4, 'Bar de la piscine', () => crMenu('Bar de la piscine', 'bar'), 1.1);
  for (const x of [4, 5.5, 7.5, 9]) f(0.4, 0.75, 0.4, 0x9e9e9e, x, -12.7, 0, false);
  seat(4, -12.7, PI, 0.75, [4, -11.8], 'Tabouret du bar');
  sit(7.5, -12.7, PI, { swim: true, bikini: true }, true, 0xff7043, 0xff7043, 0.75);
  /* ---- piscines et jacuzzi (z -7 … 7) ---- */
  const wm = new THREE.MeshStandardMaterial({ color: 0x29b6f6, roughness: 0.1, transparent: true, opacity: 0.85 });
  CR_TOP.wave = wm;
  for (const cx of [-5.5, 5.5]) {
    const P = { x0: cx - 3, x1: cx + 3, z0: -6, z1: 6 };
    CR_TOP.pools.push(P);
    mesh(new THREE.PlaneGeometry(6, 12), wm, cx, 0.06, 0).rotation.x = -PI / 2;
    f(6, 0.02, 12, 0x0277bd, cx, 0, 0.015, false);
    for (const s of [-1, 1]) {
      f(6.6, 0.22, 0.3, 0xffffff, cx, s * 6.15, 0, false);
      f(0.3, 0.22, 12, 0xffffff, cx + s * 3.15, 0, 0, false);
    }
    for (const s of [-1, 1]) f(0.05, 0.9, 0.05, 0xcfd8dc, cx + s * 0.3, -6.1, 0.2, false); /* échelle */
    spot(cx, -6.9, 'Plonger dans la piscine', () => {
      standUp();
      PV.player.position.set(X + cx, fy - 0.8, Z - 3);
      CR_TOP.py = -0.8;
      splash(new THREE.Vector3(X + cx, fy, Z - 3), true, fy + 0.07);
      toast('Plouf! Elle est bonne!');
    });
  }
  {
    mesh(new THREE.CylinderGeometry(1.4, 1.4, 0.55, 24), M(0xeceff1, 0.4), 0, 0.27, 0);
    mesh(new THREE.CircleGeometry(1.25, 24), M(0x80deea, 0.1), 0, 0.56, 0).rotation.x = -PI / 2;
    f(2.6, 0.55, 2.6, 0, 0, 0, 0, true).visible = false;
    spot(0, -1.9, 'Jacuzzi du pont soleil', () => {
      setPose('sit', X, Z, 0, 'jacuzzi', [X, Z - 1.9], fy + 0.28);
      noise(1.2, 2500, 0.08);
      toast('Les bulles, le soleil, la mer… la belle vie!');
    });
  }
  for (const [x, z, fe, c] of [
    [-6.5, -2, true, 0xff4081],
    [-4.2, 3, false, 0x1565c0],
    [4.6, -3.5, true, 0xffeb3b],
    [0.6, 0.4, false, 0x43a047],
  ]) {
    const p = npc(x, z, (x * 7) % 6, { swim: true, bikini: fe }, fe, c, c);
    p.position.y = fy - (x === 0.6 ? 0.25 : 0.75);
  }
  /* transats le long des piscines (bronzage) */
  for (const s of [-1, 1])
    for (const z of [-4.5, -1.5, 1.5, 4.5]) {
      f(0.7, 0.32, 1.8, 0xffffff, s * 9.9, z, 0, true);
      f(0.66, 0.05, 0.6, s > 0 ? 0x1e88e5 : 0xff7043, s * 9.9, z - 0.7, 0.55, false).rotation.x = 0.6;
      f(0.6, 0.03, 1.1, s > 0 ? 0x1e88e5 : 0xff7043, s * 9.9, z + 0.25, 0.33, false);
    }
  for (const s of [-1, 1])
    spot(
      s * 9.0,
      -1.5,
      'Transat : se faire bronzer',
      () => setPose('lie', X + s * 9.9, Z - 0.65, 0, 'tan', [X + s * 9.0, Z - 1.5], fy + 0.36),
      0.8,
    );
  {
    const p = npc(9.9, 4.5 + 0.85, 0, { swim: true, bikini: true }, true, 0xffeb3b, 0xffeb3b);
    p.rotation.set(-PI / 2, 0, 0);
    p.position.y = fy + 0.36;
  }
  for (const x of [-9.9, 9.9]) {
    const pa = new THREE.Mesh(new THREE.ConeGeometry(1.3, 0.5, 10), M(0xffffff, 0.7));
    pa.position.set(X + x, fy + 2.4, Z + 3);
    S.det.add(pa);
    f(0.06, 2.3, 0.06, 0xeeeeee, x, 3, 0, false);
  }
  /* ---- glissade : tour + tube en spirale qui finit dans la piscine tribord ---- */
  {
    const tx = 7.8,
      tz = 11.5,
      pts = [];
    for (let k = 0; k <= 36; k++) {
      const a = k * 0.42 + PI;
      pts.push(new THREE.Vector3(X + tx + Math.cos(a) * 2.1, fy + 7.2 - k * 0.17, Z + tz + Math.sin(a) * 2.1));
    }
    pts.push(new THREE.Vector3(X + 6.2, fy + 0.9, Z + 6.6), new THREE.Vector3(X + 5.5, fy + 0.1, Z + 3));
    const curve = new THREE.CatmullRomCurve3(pts);
    CR_TOP.curve = curve;
    const tube = new THREE.Mesh(
      new THREE.TubeGeometry(curve, 160, 0.6, 12, false),
      new THREE.MeshStandardMaterial({
        color: 0xffca28,
        roughness: 0.4,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.45,
        depthWrite: false,
      }),
    );
    tube.position.y = -0.35;
    CRUISE.shellG.add(tube);
    F(1.6, 7.6, 1.6, 0x1e88e5, tx, tz, 0, true);
    F(2.6, 0.15, 2.6, 0x1e88e5, tx, tz, 7.6, false);
    for (let k = 0; k < 10; k++) f(1, 0.12, 0.45, 0xeceff1, tx - 1.3, tz - 1.6 + k * 0.32, k * 0.74, false);
    lab('GLISSADE', '#1e88e5', '#ffeb3b', 1.6, 0.4, tx, 6.6, tz - 0.82, PI);
    spot(tx - 1.4, tz - 2.4, 'Descendre la glissade', () => crSlide(S), 1.1);
  }
  /* ---- écran géant (face aux piscines) ---- */
  {
    for (const s of [-1, 1]) F(0.35, 8.6, 0.35, 0x212121, s * 4.4, 18, 0);
    F(9.2, 5.4, 0.25, 0x111111, 0, 18.15, 3.2, false);
    const sc = new THREE.Mesh(new THREE.PlaneGeometry(8.6, 4.84), cruiseScreenMat());
    sc.position.set(X, fy + 5.9, Z + 18.0);
    sc.rotation.y = PI;
    CRUISE.shellG.add(sc);
    spot(0, 16.4, "Changer de vidéo sur l'écran géant", nextCruiseVideo, 1.1);
    for (const x of [-7.5, -3, 3]) {
      f(0.75, 0.35, 1.8, 0xffffff, x, 11, 0, true);
      f(0.7, 0.06, 0.7, 0x0d47a1, x, 11.8, 0.45, false).rotation.x = -0.7;
    }
    spot(
      -3,
      9.8,
      "Transat : regarder l'écran géant",
      () => {
        setPose('sit', X - 3, Z + 11.3, 0, 'transat', [X - 3, Z + 9.8], fy + 0.45);
        PV.pose.cam = true;
        PV.CAMFN = () => ({
          p: new THREE.Vector3(X - 2.6, fy + 2.2, Z + 8.6),
          l: new THREE.Vector3(X, fy + 5.6, Z + 18),
        });
      },
      0.8,
    );
    sit(-7.5, 11, 0, { swim: true }, true, 0x8e24aa, 0x8e24aa, 0.45);
  }
  /* ---- terrasse panoramique (z 19 … 24) ---- */
  for (const [x, z] of [
    [-8, 21],
    [8, 21],
  ]) {
    crTable(S, x, z, 0xffffff, 0.5);
    crChair(S, x - 0.8, z, PI / 2, 0xeceff1);
    crChair(S, x + 0.8, z, -PI / 2, 0xeceff1);
  }
  seat(-8.8, 21, PI / 2, 0.45, [-8.8, 20], 'Table de la terrasse');
  sit(8.8, 21, -PI / 2, {}, true, 0xffca28, 0x263238);
  crPlant(S, -10.2, 23.4, true);
  crPlant(S, 10.2, 23.4, true);
  f(0.1, 1.2, 0.1, 0x37474f, 6, 19.4, 0, false);
  mesh(new THREE.CylinderGeometry(0.07, 0.1, 0.5, 10), M(0x263238, 0.4, 0.5), 6, 1.3, 19.4).rotation.x = PI / 2 - 0.3;
  spot(6, 18.6, 'Longue-vue', () =>
    toast(
      [
        'Une baleine à bosse à tribord!',
        "L'île du phare à l'horizon.",
        'On voit le stade et l’aréna!',
        'Des dauphins suivent le navire!',
      ][Math.floor(Math.random() * 4)],
    ),
  );
  spot(-3, 21.6, 'Danser sur le pont', () => startEmote('dance'), 1);
  /* ---- passerelle de commandement (z 24 … 36) ---- */
  F(10, 3, 0.2, 0xfafafa, -6, 24, 0);
  F(10, 3, 0.2, 0xfafafa, 6, 24, 0);
  F(2, 0.8, 0.2, 0xfafafa, 0, 24, 2.2, false);
  for (const s of [-1, 1]) {
    F(0.2, 0.9, 12, 0xfafafa, s * 10.9, 30, 0);
    F(0.06, 1.8, 12, 0, s * 10.9, 30, 0.9, true, { mat: CRUISE.glass });
  }
  F(22, 0.9, 0.2, 0xfafafa, 0, 35.9, 0);
  F(22, 1.8, 0.06, 0, 0, 35.9, 0.9, true, { mat: CRUISE.glass });
  F(23, 0.3, 12.6, 0xfafafa, 0, 30, 2.7, false);
  F(25, 0.25, 3, 0xfafafa, 0, 34.6, 2.7, false); /* ailerons de passerelle */
  lab('PASSERELLE DE COMMANDEMENT', '#0d1b3d', '#ffffff', 3.6, 0.4, 0, 2.5, 23.88, PI);
  f(21.6, 0.02, 11.6, 0x263238, 0, 30, 0.012, false);
  f(18, 1, 0.9, 0x37474f, 0, 35, 0, true);
  for (let k = 0; k < 9; k++) {
    const sc = mesh(
      new THREE.PlaneGeometry(1.2, 0.7),
      emit([0x00e676, 0x40c4ff, 0xffab00][k % 3]),
      -8 + k * 2,
      1.3,
      34.5,
    );
    sc.rotation.set(-0.5, PI, 0);
  }
  {
    const w = mesh(new THREE.TorusGeometry(0.5, 0.05, 8, 24), M(0x8d6e63, 0.5), 0, 1.3, 33.3);
    for (let k = 0; k < 4; k++) {
      const sp = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.05, 0.05), M(0x8d6e63, 0.5));
      sp.rotation.z = (k * PI) / 4;
      w.add(sp);
    }
    CR_TOP.wheel = w;
    f(0.2, 1.25, 0.2, 0x5d4037, 0, 33.5, 0, true);
  }
  {
    mesh(new THREE.CircleGeometry(0.5, 24), emit(0x0a3d1f), 5, 1.02, 35).rotation.x = -PI / 2;
    const ln = mesh(new THREE.BoxGeometry(0.5, 0.01, 0.04), emit(0x00e676), 5, 1.04, 35);
    ln.geometry.translate(0.25, 0, 0);
    CR_TOP.radar = ln;
  }
  f(1.6, 0.85, 1, 0x5d4037, -6.5, 27.5, 0, true);
  f(1.4, 0.02, 0.8, 0xfff3c4, -6.5, 27.5, 0.86, false); /* carte marine */
  for (const x of [-3, 3]) {
    f(0.5, 0.6, 0.5, 0x263238, x, 33, 0, false);
    f(0.5, 0.5, 0.1, 0x263238, x, 32.75, 0.6, false);
  }
  npc(3, 32.4, PI, { top: 'long', hat: 'cap', beard: true }, false, 0xffffff, 0xffffff);
  npc(-7.5, 33.8, 0, { top: 'long' }, true, 0x0d1b3d, 0x0d1b3d);
  spot(0, 32.3, 'Prendre la barre du navire', () => {
    setPose('stand', X, Z + 32.7, 0, 'barre', [X, Z + 31.6], fy);
    PV.snap = true;
    toast('Tu tiens la barre! Cap sur Party Island.');
  });
  spot(
    -2.5,
    34,
    'Klaxon du navire',
    () => {
      shipHorn();
      toast('POUUUUUUT!');
    },
    0.9,
  );
  spot(5, 34, 'Regarder le radar', () => crBridgeMenu('radar'), 0.9);
  spot(-5, 33.8, 'Annonce au micro', () => crBridgeMenu('micro'), 0.9);
  spot(
    -6.5,
    26.5,
    'Carte marine et journal de bord',
    () =>
      toast(
        [
          'Journal : jour 3, mer calme, 2 baleines.',
          'Cap : 270°, vitesse 18 nœuds.',
          'Prochaine escale : Party Island.',
        ][Math.floor(Math.random() * 3)],
      ),
    0.9,
  );
  spot(
    -9.5,
    34.6,
    'Jumelles',
    () =>
      toast(
        ['Une baleine à bosse à tribord!', "L'île du phare à l'horizon.", 'On voit Party Island… ça danse là-bas!'][
          Math.floor(Math.random() * 3)
        ],
      ),
    0.9,
  );
  spot(
    3,
    31.4,
    'Parler au capitaine',
    () =>
      toast(
        [
          'Capitaine : « 4 ponts, 2 piscines, et le meilleur équipage du Saint-Laurent! »',
          'Capitaine : « Ne cours pas sur le pont, matelot! »',
          'Capitaine : « Essaie le simulateur de surf : tiens bien ton équilibre! »',
        ][Math.floor(Math.random() * 3)],
      ),
    0.9,
  );
  /* ---- animations du pont soleil ---- */
  anim(dt => {
    if (CR_TOP.mill) CR_TOP.mill.rotation.z += dt * 1.3;
    if (CR_TOP.radar) CR_TOP.radar.rotation.y -= dt * 2;
    if (CR_TOP.surfTex) CR_TOP.surfTex.offset.y -= dt * 1.4;
    CR_TOP.wave.color.setHSL(0.55, 0.85, 0.55 + Math.sin(PV.t * 1.5) * 0.04);
    if (!PV.player) return;
    crSurfAnim(dt);
    const p = PV.player.position,
      P = PV.pose,
      ex = P && P.extra;
    /* baignade : on s'enfonce dans l'eau des piscines */
    if (!P && !PV.emote) {
      const inP = crInPool(p.x - X, p.z - Z);
      CR_TOP.py += ((inP ? -0.8 : 0) - CR_TOP.py) * Math.min(1, dt * 8);
      if (inP || Math.abs(CR_TOP.py) > 0.01) p.y = fy + CR_TOP.py;
      if (inP && (PV.mvx || PV.mvz) && PV.t - PV.lastSpl > 0.6) {
        PV.lastSpl = PV.t;
        noise(0.15, 1200, 0.08);
      }
    }
    if (ex === 'cslide') {
      const k = crSlideK(P.t),
        q = CR_TOP.curve.getPointAt(k),
        tg = CR_TOP.curve.getTangentAt(Math.min(0.999, k));
      p.set(q.x, q.y - 0.3, q.z);
      PV.face = Math.atan2(tg.x, tg.z);
      PV.player.rotation.set(-0.5, PV.face, 0);
      PV.player.userData.arms.forEach(a => (a.rotation.x = -2.8));
      if (k >= 1) {
        standUp();
        PV.player.userData.arms.forEach((a, j) => a.rotation.set(0, 0, j ? 0.08 : -0.08));
        PV.player.position.set(X + 5.5, fy - 0.8, Z + 3);
        CR_TOP.py = -0.8;
        splash(new THREE.Vector3(X + 5.5, fy, Z + 3), true, fy + 0.07);
        toast('SPLASH! On recommence?');
      }
    }
    if (ex === 'barre') {
      CR_TOP.wheel.rotation.z = Math.sin(P.t * 0.9) * 1.2;
      const A = PV.player.userData.arms;
      A[0].rotation.x = A[1].rotation.x = -1.3;
    }
  });
  crDeckDone(S);
}
