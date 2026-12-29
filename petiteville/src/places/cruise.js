import * as THREE from 'three';
import { PV } from '../core/state.js';
import { noise, tone } from '../audio.js';
import { SKINS, person } from '../characters.js';
import { PI, scene } from '../core/engine.js';
import { M, T, TM, box, colliders, emit, label, speck, tex } from '../core/textures.js';
import { insideAnims } from './buildings.js';
import { panel } from './casino.js';
import { B, npcs, poles, spots } from './city.js';
import { buildCruiseDecks } from './cruiseDecks.js';
import { crShowerAnim, crSinkAnim } from './bathroom.js';
import { DUEL, stopDuel, updateDuel } from './cruisePiano.js';
import { buildCruiseTop } from './cruiseTop.js';
import { exitTo, fade, setIndoor } from './doors.js';
import { mapLabels } from './zoo.js';
import { endEmote } from '../player/emotes.js';
import { setPose, standUp } from '../player/player.js';
import { docks, startDive } from '../player/swim.js';
import { hud, toast } from '../ui/hud.js';
import { closeMenu } from '../ui/menus.js';
import { seaBlocks } from '../vehicles/boats.js';
import { propPole } from '../world/props.js';

/* ---------- QUAI DES CROISIÈRES et navire « Étoile Boréale » (sud-ouest de la plage) ----------
   Les 4 ponts sont de vrais étages DANS le navire (on voit la ville et la mer) : chaque pont est un intérieur
   (PV.inside) placé au-dessus de la coque, plancher à `fy` (PV.deckY). Ses collisions ne valent que pour lui (c.fl),
   la caméra reste à hauteur d'épaule et ne traverse pas les murs (crCam). Proue vers le large (+z). */
export const CRUISE = {
  decks: [],
  det: [],
  cams: {},
  /* hauteur du plancher par pont (index = contenu) : promenade en bas (pont 1), divertissement (pont 2), cabines (pont 3) */
  fys: [13.8, 7, 10.4, 17.2],
  sx: -236,
  cz: 106,
  z0: 66,
  z1: 170,
  px0: -218,
  px1: -198,
  pz0: 57,
  pz1: 172,
  gz: 124,
  scr: null,
  scrT: 0,
  vid: 0,
  vid0: 0,
  py: 0,
  glass: null,
  shellG: null,
  amb: null,
};
/* ordre d'affichage (du bas vers le haut) : index de CR_DECKS */
export const CR_ORDER = [1, 2, 0, 3];
export const CR_DECKS = [
  ['Pont 3 · Cabines', 'cabines avec balcon, suite royale'],
  ['Pont 1 · Promenade', 'réception, boutiques, salle à manger'],
  ['Pont 2 · Divertissement', 'spectacle, piano duel, bar, restos'],
  ['Pont 4 · Pont soleil', 'piscines, glissade, écran géant, surf, mini-putt, passerelle'],
];
export const CR_VIDS = [
  'Dauphins au coucher du soleil',
  'Surf à Hawaï',
  'Capitaine Moustache (dessin animé)',
  "Feux d'artifice",
  'Clip : Stella Nova',
  'Hockey : le but gagnant',
  'Aurores boréales',
];
export function shipHorn() {
  tone(73.4, 2.4, 0, 'sawtooth', 0.2);
  tone(110, 2.4, 0, 'sawtooth', 0.14);
  tone(146.8, 2.4, 0, 'square', 0.04);
}
/* ---------- un pont : plancher, groupe de détails, outils de construction en coordonnées locales ---------- */
export function crDeck(n, W, D, floorMat, open = false) {
  const C = CRUISE,
    i = B.length,
    fy = C.fys[n],
    X = C.sx,
    Z = C.cz;
  B.push({
    n: 'Étoile Boréale · ' + CR_DECKS[n][0],
    k: 'cruise',
    ox: X,
    oz: Z,
    W,
    D,
    fy,
    open,
    exitZ: 1e9,
    camWant: (want, tx, tz) => crCam(i, want, tx, tz),
  });
  C.decks[n] = i;
  PV.curWhere = i;
  const det = new THREE.Group();
  scene.add(det);
  C.det[n] = det;
  const c0 = colliders.length;
  const f = (w, hh, d, c, dx, dz, y = 0, col = true, o = {}) =>
    box(w, hh, d, c, X + dx, fy + y, Z + dz, Object.assign({ col, parent: det, shadow: false }, o));
  const spot = (dx, dz, lb, act, r = 1) => spots.push({ x: X + dx, z: Z + dz, r, where: i, label: lb, act });
  const seat = (dx, dz, rot, hh, back, lb = "S'asseoir", extra = 'chair') =>
    spot(dx, dz, lb, () => setPose('sit', X + dx, Z + dz, rot, extra, [X + back[0], Z + back[1]], fy + hh), 0.8);
  const npc = (dx, dz, rot, o = {}, fem = false, shirt = 0x3b6ea5, pants = 0x2c3e50) => {
    const k = Math.abs(Math.round(dx * 3 + dz * 7));
    const p = person(shirt, pants, SKINS[k % 5], [0x2a1a10, 0x8a5a2b, 0x111111, 0xc9a55a][k % 4], fem, o);
    p.position.set(X + dx, fy, Z + dz);
    p.rotation.y = rot;
    scene.remove(p);
    det.add(p);
    return p;
  };
  const sit = (dx, dz, rot, o, fem, shirt, pants, sh = 0.47) => {
    const p = npc(dx, dz, rot, o, fem, shirt, pants);
    p.userData.legs.forEach(l => (l.rotation.x = -PI / 2));
    p.position.y = fy + sh - 0.8 * p.userData.hs;
    return p;
  };
  const mesh = (geo, mat, dx, y, dz) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(X + dx, fy + y, Z + dz);
    det.add(m);
    return m;
  };
  const lab = (txt, bg, fg, w, h, dx, y, dz, ry = 0) => {
    const l = label(txt, bg, fg, w, h, det);
    l.position.set(X + dx, fy + y, Z + dz);
    l.rotation.y = ry;
    return l;
  };
  insideAnims[i] = [];
  box(W, 0.2, D, 0, X, fy - 0.2, Z, { mat: floorMat, parent: C.shellG, shadow: false, ts: 2 });
  /* ascenseurs (mur arrière, z = -D/2) */
  if (!open) {
    for (const x of [-1.6, 1.6]) {
      f(2.4, 2.8, 0.3, 0xb0bec5, x, -D / 2 + 0.15, 0, true);
      f(0.95, 2.2, 0.04, 0xd4af37, x - 0.5, -D / 2 + 0.32, 0, false);
      f(0.95, 2.2, 0.04, 0xd4af37, x + 0.5, -D / 2 + 0.32, 0, false);
    }
    lab('ASCENSEURS · ' + CR_DECKS[n][0].toUpperCase(), '#0d1b3d', '#f2c27b', 4.2, 0.42, 0, 2.6, -D / 2 + 0.33);
    for (const x of [-1.6, 1.6]) spot(x, -D / 2 + 1.1, "Prendre l'ascenseur", cruiseLift, 0.9);
  }
  return {
    i,
    n,
    X,
    Z,
    fy,
    W,
    D,
    det,
    f,
    spot,
    seat,
    npc,
    sit,
    mesh,
    lab,
    c0,
    anim: fn => insideAnims[i].push(fn),
    spotsFrom: k => spots.slice(k),
  };
}
/* fin d'un pont : ses collisions ne valent que pour lui, hauteurs relatives au plancher ; murs pour la caméra */
export function crDeckDone(S) {
  for (let k = S.c0; k < colliders.length; k++) {
    const c = colliders[k];
    c.fl = S.i;
    if (c.h !== undefined && c.h < 50) c.h -= S.fy;
  }
  CRUISE.cams[S.i] = colliders.slice(S.c0).filter(c => c.h === undefined || c.h > 1.9);
  PV.curWhere = -1;
}
/* entrée d'un segment (x0,z0)+t(dx,dz) dans une boîte ; 1 si aucune */
export function segBox(x0, z0, dx, dz, bx0, bx1, bz0, bz1) {
  if (x0 > bx0 && x0 < bx1 && z0 > bz0 && z0 < bz1) return 1;
  let t0 = 0,
    t1 = 1;
  for (const [p, d, lo, hi] of [
    [x0, dx, bx0, bx1],
    [z0, dz, bz0, bz1],
  ]) {
    if (Math.abs(d) < 1e-9) {
      if (p < lo || p > hi) return 1;
    } else {
      let a = (lo - p) / d,
        b = (hi - p) / d;
      if (a > b) [a, b] = [b, a];
      t0 = Math.max(t0, a);
      t1 = Math.min(t1, b);
      if (t0 > t1) return 1;
    }
  }
  return t0;
}
/* caméra des ponts : derrière l'épaule, sous le plafond, raccourcie devant un mur */
export function crCam(i, want, tx, tz) {
  const b = B[i],
    d = b.open ? 6.2 : 3.4,
    dx = -Math.sin(PV.camYaw) * d,
    dz = -Math.cos(PV.camYaw) * d;
  /* segment testé 0,6 m plus long : la caméra s'arrête toujours à bonne distance d'un mur (sinon elle le traverse) */
  const ex = (d + 0.6) / d;
  let t = 1;
  for (const c of CRUISE.cams[i] || [])
    t = Math.min(t, segBox(tx, tz, dx * ex, dz * ex, c.x0 - 0.2, c.x1 + 0.2, c.z0 - 0.2, c.z1 + 0.2));
  const k = Math.max(0.12, Math.min(1, t * ex) - (t < 1 ? 0.6 / d : 0));
  want.set(tx + dx * k, 0, tz + dz * k);
  if (!b.open) {
    want.x = Math.max(b.ox - b.W / 2 + 0.3, Math.min(b.ox + b.W / 2 - 0.3, want.x));
    want.z = Math.max(b.oz - b.D / 2 + 0.3, Math.min(b.oz + b.D / 2 - 0.3, want.z));
  }
  /* dans une cabine du pont 1 : caméra au plafond, gardée dans la pièce (vue de haut, pas de murs devant) */
  const R = i === CRUISE.decks[0] ? crRoom(tx - b.ox, tz - b.oz) : null;
  if (R) {
    want.set(
      b.ox + Math.max(R[0], Math.min(R[1], tx - b.ox + dx * 0.8)),
      b.fy + 2.95,
      b.oz + Math.max(R[2], Math.min(R[3], tz - b.oz + dz * 0.8)),
    );
    return;
  }
  /* passerelle de commandement (pont 4, sous le toit z > 24) : caméra gardée sous le plafond */
  if (b.open && tz - b.oz > 24.1) {
    want.x = Math.max(b.ox - 10.4, Math.min(b.ox + 10.4, want.x));
    want.z = Math.max(b.oz + 24.5, Math.min(b.oz + 35.4, want.z));
    want.y = b.fy + 2.4;
    return;
  }
  const kk = Math.min(1, Math.hypot(want.x - tx, want.z - tz) / d);
  /* pont ouvert : à hauteur d'épaule ; ponts fermés : plus on est à l'étroit (cabine), plus la caméra monte
     sous le plafond et regarde de haut, au lieu de coller à la nuque */
  want.y = b.open ? b.fy + 1.45 + 1.85 * Math.min(1, kk * 1.2) : b.fy + Math.min(2.95, 2.05 + (1 - kk) * 1.1);
}
/* pièce d'une cabine (coordonnées locales) : [x0, x1, z0, z1] ou null (corridor, suite) */
export function crRoom(lx, lz) {
  const u = Math.abs(lx),
    s = Math.sign(lx) || 1;
  if (u < 0.95 || lz < -31 || lz > 19) return null;
  const zc = -28.5 + Math.round((lz + 28.5) / 5) * 5,
    box = (a, b, z0, z1) => (s > 0 ? [a, b, zc + z0, zc + z1] : [-b, -a, zc + z0, zc + z1]);
  if (u < 3.4 && lz < zc + 0.5) return box(1.05, 3.25, -2.35, 0.35); /* salle de bain */
  if (u > 8.9) return box(9.1, 10.8, -2.3, 2.3); /* balcon */
  return box(1.05, 8.7, -2.3, 2.3);
}
/* aller à un pont (n = 0..3), position locale (dx, dz) */
export function cruiseGo(n, dx = 0, dz, yaw = 0) {
  const i = CRUISE.decks[n],
    b = B[i];
  fade(() => {
    standUp();
    endEmote();
    PV.roof = false;
    PV.inside = i;
    PV.deckY = b.fy;
    PV.CYS = b.fy; /* caméra directement à la hauteur du pont (pas de montée depuis le sol) */
    PV.snap = true;
    setIndoor(false);
    PV.player.position.set(b.ox + dx, b.fy, b.oz + (dz ?? -b.D / 2 + 2.6));
    PV.face = yaw;
    PV.camYaw = yaw;
    hud();
  });
}
export function cruiseLift() {
  panel(
    'Ascenseur · Étoile Boréale',
    '<div class="gbtns">' +
      CR_ORDER.map(k => `<button data-a="${k}"><b>${CR_DECKS[k][0]}</b><br>${CR_DECKS[k][1]}</button>`).join('') +
      '<button data-a="q"><b>Descendre sur le quai</b></button></div>',
    a => {
      closeMenu();
      tone(988, 0.15, 0, 'sine', 0.1);
      tone(784, 0.3, 0.18, 'sine', 0.1);
      if (a === 'q') return leaveShip();
      if (CR_DECKS[+a]) {
        cruiseGo(+a);
        toast(CR_DECKS[+a][0]);
      }
    },
  );
}
export function leaveShip() {
  exitTo(CRUISE.decks.includes(PV.inside) ? PV.inside : CRUISE.decks[1]);
  setTimeout(() => {
    PV.CYS = 0;
    PV.snap = true;
  }, 450);
  toast('Bon retour sur le quai!');
}
export function boardShip() {
  shipHorn();
  cruiseGo(1, 5, 26.5, 0); /* pont 1 (promenade), face à la réception (choix de Jul), à côté des ascenseurs du hall */
  toast("Bienvenue à bord de l'Étoile Boréale!");
}
/* ---------- écran géant : une suite de vidéos dessinées dans un canvas ---------- */
export function drawCruiseVideo(g, W, H, k, t) {
  g.save();
  if (k === 0) {
    const sg = g.createLinearGradient(0, 0, 0, H * 0.6);
    sg.addColorStop(0, '#ff7e5f');
    sg.addColorStop(1, '#feb47b');
    g.fillStyle = sg;
    g.fillRect(0, 0, W, H);
    g.fillStyle = '#ffe9a8';
    g.beginPath();
    g.arc(W * 0.7, H * 0.58, 42, 0, PI * 2);
    g.fill();
    g.fillStyle = '#1d4e89';
    g.fillRect(0, H * 0.6, W, H * 0.4);
    for (let i = 0; i < 6; i++) {
      g.fillStyle = 'rgba(255,220,150,.5)';
      g.fillRect(W * 0.7 - 40 + Math.sin(t * 2 + i) * 10, H * 0.63 + i * 12, 80 - i * 8, 3);
    }
    for (let d = 0; d < 3; d++) {
      const ph = (t * 0.5 + d * 0.33) % 1,
        x = W * (0.1 + 0.3 * d) + ph * 120,
        y = H * 0.62 - Math.sin(ph * PI) * 70;
      g.fillStyle = '#5b6f85';
      g.beginPath();
      g.ellipse(x, y, 22, 8, -Math.cos(ph * PI) * 0.9, 0, PI * 2);
      g.fill();
    }
  } else if (k === 1) {
    g.fillStyle = '#7fd3ff';
    g.fillRect(0, 0, W, H);
    g.fillStyle = '#0b6fa4';
    g.beginPath();
    g.moveTo(0, H);
    for (let x = 0; x <= W; x += 8) g.lineTo(x, H * 0.45 + Math.sin(x * 0.02 + t * 3) * 25 - (x / W) * 60);
    g.lineTo(W, H);
    g.fill();
    g.fillStyle = '#e6f7ff';
    for (let x = 0; x < W; x += 16) g.fillRect(x, H * 0.45 + Math.sin(x * 0.02 + t * 3) * 25 - (x / W) * 60, 12, 4);
    const sx = W * 0.5 + Math.sin(t * 1.3) * 120,
      sy = H * 0.45 + Math.sin(sx * 0.02 + t * 3) * 25 - (sx / W) * 60 - 10;
    g.fillStyle = '#ffeb3b';
    g.fillRect(sx - 26, sy, 52, 7);
    g.fillStyle = '#d84315';
    g.fillRect(sx - 6, sy - 34, 12, 34);
    g.beginPath();
    g.arc(sx, sy - 42, 9, 0, PI * 2);
    g.fill();
  } else if (k === 2) {
    g.fillStyle = '#ffe082';
    g.fillRect(0, 0, W, H);
    g.fillStyle = '#81c784';
    g.fillRect(0, H * 0.78, W, H * 0.22);
    const bx = ((t * 90) % (W + 120)) - 60,
      by = H * 0.78 - 50 - Math.abs(Math.sin(t * 4)) * 60;
    g.fillStyle = '#1565c0';
    g.beginPath();
    g.arc(bx, by, 40, 0, PI * 2);
    g.fill();
    g.fillStyle = '#fff';
    g.beginPath();
    g.arc(bx - 13, by - 10, 10, 0, PI * 2);
    g.arc(bx + 13, by - 10, 10, 0, PI * 2);
    g.fill();
    g.fillStyle = '#000';
    g.beginPath();
    g.arc(bx - 11, by - 9, 4, 0, PI * 2);
    g.arc(bx + 15, by - 9, 4, 0, PI * 2);
    g.fill();
    g.fillStyle = '#3e2723';
    g.fillRect(bx - 24, by + 8, 48, 8);
    g.fillStyle = '#fff';
    g.fillRect(bx - 22, by - 50, 44, 14);
    g.fillStyle = '#263238';
    g.fillRect(bx - 16, by - 62, 32, 14);
  } else if (k === 3) {
    g.fillStyle = '#0a0f2c';
    g.fillRect(0, 0, W, H);
    for (let f = 0; f < 4; f++) {
      const ph = (t * 0.45 + f * 0.27) % 1,
        cx = W * (0.2 + 0.2 * f),
        cy = H * (0.25 + 0.1 * (f % 2));
      g.fillStyle = ['#ff5252', '#ffd740', '#69f0ae', '#40c4ff'][f];
      g.globalAlpha = 1 - ph;
      for (let a = 0; a < 16; a++) {
        const r = ph * 80;
        g.fillRect(cx + Math.cos((a / 16) * PI * 2) * r, cy + Math.sin((a / 16) * PI * 2) * r + ph * ph * 20, 4, 4);
      }
    }
    g.globalAlpha = 1;
    g.fillStyle = '#111';
    g.fillRect(0, H * 0.85, W, H * 0.15);
  } else if (k === 4) {
    g.fillStyle = '#2a0845';
    g.fillRect(0, 0, W, H);
    for (let i = 0; i < 24; i++) {
      const h = (0.3 + 0.7 * Math.abs(Math.sin(t * 5 + i * 0.7))) * H * 0.5;
      g.fillStyle = `hsl(${(i * 15 + t * 60) % 360},90%,60%)`;
      g.fillRect(i * (W / 24) + 2, H - h, W / 24 - 4, h);
    }
    g.fillStyle = '#000';
    g.beginPath();
    g.arc(W / 2, H * 0.32, 26, 0, PI * 2);
    g.fill();
    g.fillRect(W / 2 - 22, H * 0.4, 44, 90);
    g.fillRect(W / 2 + 18, H * 0.42 - Math.abs(Math.sin(t * 3)) * 30, 10, 50);
  } else if (k === 5) {
    g.fillStyle = '#eef6fb';
    g.fillRect(0, 0, W, H);
    g.strokeStyle = '#c62828';
    g.lineWidth = 4;
    g.beginPath();
    g.moveTo(W / 2, 0);
    g.lineTo(W / 2, H);
    g.stroke();
    g.strokeStyle = '#1565c0';
    g.strokeRect(W * 0.25, 0, 1, H);
    g.strokeRect(W * 0.75, 0, 1, H);
    g.strokeStyle = '#c62828';
    g.strokeRect(W - 40, H / 2 - 22, 30, 44);
    const ph = (t * 0.4) % 1,
      px = 60 + ph * (W - 110),
      py = H / 2 + Math.sin(ph * 9) * 60 * (1 - ph);
    g.fillStyle = '#000';
    g.beginPath();
    g.ellipse(px, py, 8, 5, 0, 0, PI * 2);
    g.fill();
    if (ph > 0.92) {
      g.fillStyle = '#c62828';
      g.font = 'bold 56px sans-serif';
      g.textAlign = 'center';
      g.fillText('BUT!', W / 2, H / 2);
    }
  } else {
    g.fillStyle = '#04122b';
    g.fillRect(0, 0, W, H);
    for (let b = 0; b < 3; b++) {
      g.fillStyle = ['rgba(80,255,160,.35)', 'rgba(120,200,255,.3)', 'rgba(200,120,255,.25)'][b];
      g.beginPath();
      g.moveTo(0, H * 0.2);
      for (let x = 0; x <= W; x += 8) g.lineTo(x, H * (0.18 + b * 0.08) + Math.sin(x * 0.015 + t * (1 + b * 0.4)) * 30);
      for (let x = W; x >= 0; x -= 8) g.lineTo(x, H * (0.45 + b * 0.08) + Math.sin(x * 0.02 + t) * 20);
      g.fill();
    }
    g.fillStyle = '#0b1a10';
    g.beginPath();
    g.moveTo(0, H);
    for (let x = 0; x <= W; x += 20) g.lineTo(x, H * 0.82 - ((x * 37) % 23));
    g.lineTo(W, H);
    g.fill();
  }
  g.restore();
  g.fillStyle = 'rgba(0,0,0,.55)';
  g.fillRect(0, H - 30, W, 30);
  g.fillStyle = '#fff';
  g.font = 'bold 18px sans-serif';
  g.textAlign = 'left';
  g.fillText('▶ ' + CR_VIDS[k], 12, H - 9);
}
export function nextCruiseVideo() {
  CRUISE.vid = (CRUISE.vid + 1) % CR_VIDS.length;
  CRUISE.vid0 = PV.t;
  noise(0.1, 4000, 0.06);
  toast('Écran géant : ' + CR_VIDS[CRUISE.vid]);
}
export function cruiseScreenMat() {
  if (!CRUISE.scr) {
    const cv = document.createElement('canvas');
    cv.width = 512;
    cv.height = 288;
    const t = new THREE.CanvasTexture(cv);
    t.encoding = THREE.sRGBEncoding;
    CRUISE.scr = {
      cv,
      t,
      mat: new THREE.MeshStandardMaterial({ map: t, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: 0.9 }),
    };
    drawCruiseVideo(cv.getContext('2d'), 512, 288, 0, 0);
  }
  return CRUISE.scr.mat;
}
/* ---------- extérieur : plage prolongée, quai, tour d'embarquement, coque ---------- */
export function buildCruise() {
  const cw = PV.curWhere;
  PV.curWhere = -1;
  const C = CRUISE;
  C.glass = new THREE.MeshStandardMaterial({ color: 0xb3e5fc, transparent: true, opacity: 0.3, roughness: 0.05 });
  C.shellG = new THREE.Group();
  scene.add(C.shellG);
  /* éclairage d'appoint des ponts fermés (allumé seulement quand on y est) */
  C.amb = new THREE.AmbientLight(0xfff4e0, 0.55);
  C.amb.visible = false;
  scene.add(C.amb);
  /* plage prolongée vers l'ouest */
  const sandT = tex((g, S) => {
    g.fillStyle = '#e6d3a3';
    g.fillRect(0, 0, S, S);
    speck(g, S, 6000, 0.12);
    speck(g, S, 3000, 0.25, true);
  });
  sandT.repeat.set(48, 5);
  const sand = new THREE.Mesh(new THREE.PlaneGeometry(190, 22), new THREE.MeshStandardMaterial({ map: sandT }));
  sand.rotation.x = -PI / 2;
  sand.position.set(-175, 0.014, 50);
  sand.receiveShadow = true;
  scene.add(sand);
  for (const [x, z, c] of [
    [-120, 48, 0xff7043],
    [-150, 51, 0x26c6da],
    [-176, 47, 0xffca28],
    [-238, 50, 0xab47bc],
    [-256, 47, 0x66bb6a],
  ]) {
    /* parasol renversable (comme ceux de la plage) */
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 2.5, 8), M(0xeeeeee, 0.4));
    pole.position.y = 1.25;
    g.add(pole);
    const top = new THREE.Mesh(new THREE.ConeGeometry(1.5, 0.6, 10), M(c, 0.7));
    top.position.y = 2.5;
    g.add(top);
    scene.add(g);
    const cc = { x0: x - 0.12, x1: x + 0.12, z0: z - 0.12, z1: z + 0.12 },
      Pp = { g, c: cc, down: 0, ang: 0, va: 0, soft: true };
    cc.pole = Pp;
    colliders.push(cc);
    poles.push(Pp);
    box(1.1, 0.02, 2, c, x + 1.3, 0.03, z + 0.4, { shadow: false });
  }
  crBeachPeople();
  /* le quai (dessus à y = 0,55) */
  const qx = (C.px0 + C.px1) / 2,
    qw = C.px1 - C.px0,
    ql = C.pz1 - C.pz0 + 1,
    qz = (C.pz0 + C.pz1) / 2;
  box(qw, 3.2, ql, 0, qx, -2.65, qz, { mat: TM(T.concrete(), 'cc'), ts: 3 });
  box(qw + 0.6, 0.12, ql, 0x6d7378, qx, -0.4, qz, { shadow: false });
  for (const x of [C.px0 + 0.25, C.px1 - 0.25]) box(0.18, 0.02, ql, 0xffc107, x, 0.56, qz, { shadow: false });
  for (let z = C.pz0 + 6; z < C.pz1; z += 10) {
    for (const x of [C.px0 - 0.4, C.px1 + 0.4]) {
      const pl = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 3.4, 10), M(0x4e5a63, 0.8));
      pl.position.set(x, -1.4, z);
      scene.add(pl);
    }
    const bo = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.28, 0.5, 10), M(0x263238, 0.5, 0.4));
    bo.position.set(C.px0 + 0.8, 0.8, z);
    scene.add(bo);
    colliders.push({ x0: C.px0 + 0.55, x1: C.px0 + 1.05, z0: z - 0.25, z1: z + 0.25, h: 1.05 });
  }
  for (let z = C.pz0 + 12; z < C.pz1; z += 22)
    for (const x of [C.px0 + 2.2, C.px1 - 1]) {
      if (Math.abs(z - C.gz) < 5) continue;
      const lm = new THREE.Mesh(new THREE.SphereGeometry(0.3, 12, 8), emit(0xfff3c4));
      lm.position.y = 5;
      propPole(x, z, 5, 0x263238, lm);
    }
  {
    const g = new THREE.Group();
    g.position.set(qx, 0, C.pz0 + 1.5);
    scene.add(g);
    for (const s of [-1, 1]) {
      box(0.6, 5.4, 0.6, 0x0d47a1, s * (qw / 2 - 0.6), 0, 0, { parent: g });
      colliders.push({
        x0: qx + s * (qw / 2 - 0.6) - 0.3,
        x1: qx + s * (qw / 2 - 0.6) + 0.3,
        z0: C.pz0 + 1.2,
        z1: C.pz0 + 1.8,
      });
    }
    box(qw - 0.6, 1.3, 0.3, 0x0d47a1, 0, 5.4, 0, { parent: g });
    for (const r of [0, PI]) {
      const l = label('QUAI DES CROISIÈRES', '#0d47a1', '#ffffff', qw - 2, 1.1, g);
      l.position.set(0, 6.05, r ? -0.17 : 0.17);
      l.rotation.y = r;
    }
  }
  /* billetterie (comptoir), bancs, passagers avec valises */
  box(3.4, 2.6, 2.4, 0xfafafa, C.px1 - 3, 0.55, 72, { col: true });
  box(3.8, 0.2, 2.8, 0x0d47a1, C.px1 - 3, 3.15, 72);
  {
    const l = label('BILLETTERIE', '#0d47a1', '#fff', 3, 0.6);
    l.position.set(C.px1 - 3, 2.6, 70.78);
    l.rotation.y = PI;
    const s = person(0x0d47a1, 0x263238, SKINS[2], 0x3b2a1a, true, { top: 'long' });
    s.position.set(C.px1 - 3, 0.55, 69.9);
    s.rotation.y = PI;
    npcs.push({ g: s, mode: 'idle', home: [C.px1 - 3, 69.9, PI, 0.55], ph: 1, gy: 0.55 });
  }
  spots.push({ x: C.px1 - 3, z: 68.8, r: 1.4, where: -1, label: 'Billetterie · infos croisière', act: cruiseInfo });
  /* bancs au bord de la jetée, face à la mer (dossier côté navire) */
  for (const z of [84, 100, 146, 160]) {
    const bx = C.px1 - 1.4;
    box(0.7, 0.12, 2.6, 0x8d6e63, bx, 1.0, z, { col: true });
    box(0.1, 0.55, 2.6, 0x8d6e63, bx - 0.32, 1.12, z);
    for (const dz of [-1.1, 1.1]) box(0.6, 0.45, 0.08, 0x37474f, bx, 0.55, z + dz);
    spots.push({
      x: bx + 0.9,
      z,
      r: 0.9,
      where: -1,
      label: 'Banc : regarder la mer',
      act: () => setPose('sit', bx, z, PI / 2, 'chair', [bx + 0.9, z], 1.12),
    });
  }
  const shirts = [0xe53935, 0x1e88e5, 0xfdd835, 0x43a047, 0x8e24aa, 0xff7043, 0x00897b];
  [
    [-212, 96, 0, 'chat'],
    [-211, 97.2, PI, 'chat'],
    [-205, 110, -PI / 2, 'idle'],
    [-209, 132, PI / 2, 'idle'],
    [-203, 140, 0, 'chat'],
    [-203, 141.2, PI, 'chat'],
    [-214, 152, PI / 2, 'idle'],
  ].forEach(([x, z, r, mode], k) => {
    const g = person(
      shirts[k],
      [0x2c3e50, 0x5d4a3a, 0x1b1b1b][k % 3],
      SKINS[k % 5],
      [0x111111, 0x8a5a2b][k % 2],
      k % 2 === 0,
    );
    g.position.set(x, 0.55, z);
    g.rotation.y = r;
    npcs.push({ g, mode, home: [x, z, r, 0.55], ph: k * 0.9, gy: 0.55 });
    box(0.45, 0.6, 0.25, [0x6a1b9a, 0x37474f, 0xc62828, 0x1565c0][k % 4], x + 0.6, 0.55, z + 0.3, { shadow: false });
  });
  /* tour d'embarquement (comptoir/guichet) + passerelle couverte jusqu'au pont 2 */
  {
    const tx = C.px0 + 2.1,
      y2 = C.fys[1];
    box(4, y2 + 2.9, 5, 0xfafafa, tx, 0.55, C.gz, { col: true });
    box(4.06, y2 + 1.2, 0.1, 0, tx, 1.2, C.gz + 2.52, { mat: C.glass, shadow: false });
    box(4.4, 0.3, 5.4, 0x0d47a1, tx, y2 + 3.45, C.gz);
    const l = label('EMBARQUEMENT', '#0d47a1', '#ffffff', 3.6, 0.7);
    l.position.set(tx + 2.03, 3.6, C.gz);
    l.rotation.y = PI / 2;
    box(0.1, 2.3, 1.4, 0x37474f, tx + 2.02, 0.55, C.gz);
    const bx0 = C.sx + 11,
      bx1 = tx - 2;
    box(bx1 - bx0, 0.2, 2.2, 0xb0bec5, (bx0 + bx1) / 2, y2 - 0.2, C.gz);
    box(bx1 - bx0, 2.6, 2.2, 0, (bx0 + bx1) / 2, y2, C.gz, { mat: C.glass, shadow: false });
    box(bx1 - bx0 + 0.2, 0.15, 2.5, 0x0d47a1, (bx0 + bx1) / 2, y2 + 2.6, C.gz);
    spots.push({ x: tx + 2.8, z: C.gz, r: 1.6, where: -1, label: "Monter à bord de l'Étoile Boréale", act: boardShip });
  }
  spots.push({ x: qx, z: C.pz1 - 0.8, r: 1.3, where: -1, label: 'Plonger du quai', act: startDive });
  docks.push({ x0: C.px0, x1: C.px1, z0: C.pz0, z1: C.pz1 + 0.4, y: 0.55 });
  seaBlocks.push(
    { x0: C.px0 - 0.6, x1: C.px1 + 0.6, z0: 0, z1: C.pz1 + 0.8 },
    { x0: C.sx - 14.5, x1: C.sx + 14.5, z0: C.z0 - 0.5, z1: C.z1 + 0.5 },
  );
  colliders.push({ x0: C.sx - 14, x1: C.sx + 14, z0: C.z0, z1: C.z1 - 14, h: 99, fl: -1 });
  colliders.push({ x0: C.sx - 7, x1: C.sx + 7, z0: C.z1 - 14, z1: C.z1 - 2, h: 99, fl: -1 });
  mapLabels.push({ n: 'Quai des croisières', door: { x: qx, z: C.pz0 + 2 } });
  mapLabels.push({ n: 'Bateau de croisière', door: { x: C.px0 + 4.5, z: C.gz } });
  buildShipHull();
  buildCruiseDecks();
  buildCruiseTop();
  for (const i of C.decks) {
    B[i].door = { x: C.px0 + 4.5, z: C.gz, nx: 1, nz: 0 };
    /* la porte de la tour mène toujours au pont 1 (sinon enter() ouvrait le 1er pont, en intérieur : ciel noir) */
    B[i].enterFn = boardShip;
    B[i].noMap = true;
    B[i].exit = [
      C.px0 + 6.5,
      C.gz + 3.5,
      0,
      0,
    ]; /* face au large le long du quai : la caméra ne rentre pas dans la tour */
  }
  PV.curWhere = cw;
}
/* plagistes sur la plage prolongée : bronzeurs, promeneurs, groupes qui jasent, baigneurs */
export function crBeachPeople() {
  const cols = [0xe53935, 0x1e88e5, 0xfdd835, 0x43a047, 0x8e24aa, 0xff7043, 0x00897b],
    hairs = [0x2a1a10, 0x111111, 0x8a5a2b, 0xc9a55a, 0x5a3a1a];
  let ci = 0;
  const P = (fem, o = { swim: true }) =>
    person(
      cols[ci % 7],
      cols[(ci + 3) % 7],
      SKINS[ci++ % 5],
      hairs[ci % 5],
      fem,
      Object.assign({ bikini: ci % 2 === 0 }, o),
    );
  const put = (g, mode, x, z, rot, extra = {}) => {
    g.position.set(x, 0, z);
    g.rotation.y = rot;
    npcs.push(Object.assign({ g, mode, home: [x, z, rot, 0], ph: ci * 0.7 }, extra));
  };
  for (const [x, z] of [
    [-120, 48],
    [-150, 51],
    [-176, 47],
    [-238, 50],
  ])
    put(P(ci % 3 !== 0), 'lie', x + 1.3, z + 1.3, 0);
  for (const [x, z, n] of [
    [-100, 49, 2],
    [-135, 52, 3],
    [-163, 50, 2],
    [-190, 48, 2],
    [-226, 51, 2],
  ]) {
    const g = [];
    for (let k = 0; k < n; k++) {
      const a = (k / n) * PI * 2;
      g.push([x + Math.cos(a) * 0.7, z + Math.sin(a) * 0.7, a + PI / 2 + PI]);
    }
    g.forEach(([px, pz]) =>
      put(P(ci % 2 === 0, ci % 3 ? { swim: true } : { top: 'tank' }), 'chat', px, pz, Math.atan2(x - px, z - pz)),
    );
  }
  for (const [x, dir, fz] of [
    [-110, 1, 54],
    [-150, -1, 55.5],
    [-185, 1, 53],
    [-215, -1, 55],
  ]) {
    const g = P(dir > 0);
    g.position.set(x, 0, fz);
    g.rotation.y = dir > 0 ? PI / 2 : -PI / 2;
    npcs.push({
      g,
      mode: 'walk',
      beach: true,
      alongX: true,
      fix: fz,
      p: x,
      c: x,
      lim: 18,
      dir,
      sp: 1.1 + (ci % 3) * 0.2,
    });
  }
  for (const [x, z] of [
    [-105, 63],
    [-128, 64.5],
    [-158, 62.5],
    [-172, 65],
    [-245, 63],
  ])
    put(P(ci % 2 === 1), 'swim', x, z, (x * 3) % 6);
  /* volleyeurs au repos et vendeur de crème glacée ambulant */
  put(P(false, { top: 'tank' }), 'idle', -142, 46.5, PI / 3);
  put(P(true, { top: 't' }), 'idle', -141, 47.6, -PI / 1.5);
}
/* ---------- plan du navire : une vraie carte de chaque pont (poupe à gauche, proue à droite) ---------- */
export const CR_PLAN = [
  [
    ['Ascenseurs', -11, 11, -36, -31, '#90a4ae'],
    ['Cabines 101 à 119', -11, -0.9, -31, 19, '#ffe0b2'],
    ['Cabines 102 à 120', 0.9, 11, -31, 19, '#ffe0b2'],
    ['Corridor', -0.9, 0.9, -31, 19, '#3f51b5'],
    ['Suite royale', -11, 11, 19, 36, '#ffd54f'],
  ],
  [
    ['Ascenseurs', -11, 11, -36, -31, '#90a4ae'],
    ['Salle à manger', -11, 11, -31, -8, '#ef9a9a'],
    ['Mode Marine', -11, -1.6, -8, 2, '#81d4fa'],
    ['Perle', -11, -1.6, 2, 12, '#f48fb1'],
    ['Souvenirs', 1.6, 11, -8, 2, '#80cbc4'],
    ['Bonbons', 1.6, 11, 2, 12, '#f8bbd0'],
    ['Atrium · réception', -11, 11, 14, 36, '#fff59d'],
    ['Sortie quai', 9, 11, 16, 20, '#66bb6a'],
    ['Asc.', 9.5, 11, 22.4, 28.2, '#90a4ae'],
  ],
  [
    ['Ascenseurs', -11, 11, -36, -31, '#90a4ae'],
    ['Grill', -11, -1.1, -31, -20.5, '#ffab91'],
    ['Pizzeria', -11, -1.1, -20.5, -10, '#a5d6a7'],
    ['Crèmerie', 1.1, 11, -31, -20.5, '#f8bbd0'],
    ['Café', 1.1, 11, -20.5, -10, '#bcaaa4'],
    ['Piano duel', -11, -1.1, -10, 8, '#b39ddb'],
    ['Bar Le Corail', 1.1, 11, -10, 8, '#80cbc4'],
    ['Salle Aurora (spectacle)', -11, 11, 8, 36, '#9575cd'],
  ],
  [
    ['Ascenseurs', -3, 3, -36, -31.4, '#90a4ae'],
    ['Mini-putt', -11, -1, -30, -10, '#81c784'],
    ['Surf', 1.5, 10.5, -28.6, -19.5, '#4fc3f7'],
    ['Bar', 3, 10, -16, -12, '#4db6ac'],
    ['Piscine', -8.5, -2.5, -6, 6, '#29b6f6'],
    ['Piscine', 2.5, 8.5, -6, 6, '#29b6f6'],
    ['Glissade', 5.8, 9.8, 9.5, 13.5, '#ffca28'],
    ['Écran géant', -4.4, 4.4, 17, 18.6, '#424242'],
    ['Terrasse', -11, 11, 19, 24, '#d7ccc8'],
    ['Passerelle', -11, 11, 24, 36, '#0d1b3d'],
  ],
];
export function crPlan(n) {
  const C = CRUISE,
    here = C.decks.indexOf(PV.inside);
  if (n === undefined) n = Math.max(0, here);
  const sc = 4.1,
    W = 72 * sc,
    H = 22 * sc,
    p = PV.player.position;
  let h =
    '<div class="tabs">' +
    CR_ORDER.map(
      k => `<button data-a="d${k}" class="${k === n ? 'on' : ''}">${CR_DECKS[k][0].split(' · ')[0]}</button>`,
    ).join('') +
    '</div><p style="margin:4px 0"><b>' +
    CR_DECKS[n][0] +
    '</b> · poupe ◀ · ▶ proue</p>' +
    `<div style="position:relative;width:${W}px;height:${H}px;margin:0 auto;background:#eceff1;border:2px solid #0d1b3d;border-radius:4px 40px 40px 4px">`;
  for (const [lb, x0, x1, z0, z1, c] of CR_PLAN[n]) {
    const dark = c === '#0d1b3d' || c === '#424242' || c === '#3f51b5';
    h += `<div style="position:absolute;left:${(z0 + 36) * sc}px;top:${(x0 + 11) * sc}px;width:${(z1 - z0) * sc}px;height:${(x1 - x0) * sc}px;background:${c};border:1px solid #fff;box-sizing:border-box;font-size:9px;line-height:1;color:${dark ? '#fff' : '#222'};display:flex;align-items:center;justify-content:center;text-align:center;overflow:hidden">${lb === 'Corridor' ? '' : lb}</div>`;
  }
  if (here === n)
    h += `<div style="position:absolute;left:${(p.z - C.cz + 36) * sc - 5}px;top:${(p.x - C.sx + 11) * sc - 5}px;width:10px;height:10px;border-radius:5px;background:#e53935;border:2px solid #fff"></div>`;
  h += '</div>' + (here === n ? '<p style="margin:4px 0;font-size:12px">● Tu es ici</p>' : '');
  panel('Plan du navire', h, a => {
    if (a[0] === 'd') return crPlan(+a.slice(1));
  });
}
export function cruiseInfo() {
  panel(
    'Étoile Boréale · croisière',
    '<p>Embarquement par la tour bleue, au milieu du quai. 4 ponts reliés par les ascenseurs :</p><div class="gbtns">' +
      CR_ORDER.map(k => `<button data-a="x"><b>${CR_DECKS[k][0]}</b><br>${CR_DECKS[k][1]}</button>`).join('') +
      '<button data-a="p"><b>Photo souvenir devant le navire</b></button></div>',
    a => {
      closeMenu();
      if (a === 'p') {
        noise(0.12, 5000, 0.12);
        toast('Clic! Belle photo devant l’Étoile Boréale.');
      } else toast('Bonne croisière!');
    },
  );
}
/* coque (sous les ponts), pont avant, hublots, canots, nom */
export function buildShipHull() {
  const C = CRUISE,
    zc = (C.z0 + C.z1) / 2,
    hl = (C.z1 - C.z0) / 2,
    g = new THREE.Group();
  g.position.set(C.sx, 0, zc);
  scene.add(g);
  const plan = (b, L, bow) => {
    const s = new THREE.Shape();
    s.moveTo(-b, -L);
    s.lineTo(b, -L);
    s.lineTo(b, L - bow);
    s.bezierCurveTo(b, L - bow * 0.35, b * 0.4, L - 2, 0, L);
    s.bezierCurveTo(-b * 0.4, L - 2, -b, L - bow * 0.35, -b, L - bow);
    s.closePath();
    return s;
  };
  const hull = (b, y0, y1, c, sc = 1) => {
    const ge = new THREE.ExtrudeGeometry(plan(b * sc, hl * sc, 28), { depth: y1 - y0, bevelEnabled: false });
    ge.rotateX(PI / 2);
    ge.translate(0, y1, 0);
    const m = new THREE.Mesh(ge, M(c, 0.6));
    m.castShadow = true;
    m.receiveShadow = true;
    g.add(m);
    return m;
  };
  hull(14, -3, 5.2, 0x0d1b3d);
  hull(14, -0.2, 0.6, 0xb71c1c, 1.004);
  hull(14, 5.2, 7, 0xf5f5f5);
  hull(14, 5.2, 5.45, 0xffc107, 1.003);
  {
    const dk = new THREE.Mesh(new THREE.ShapeGeometry(plan(13.7, hl - 0.3, 27.5)), TM(T.wood(0x9c7a55), 'crdeck'));
    dk.rotation.x = -PI / 2;
    dk.position.y = 6.97; /* sous le plancher du pont le plus bas (évite le scintillement) */
    dk.scale.set(1, -1, 1);
    dk.receiveShadow = true;
    g.add(dk);
  }
  const port = tex((gg, S) => {
    gg.fillStyle = '#0d1b3d';
    gg.fillRect(0, 0, S, S);
    gg.fillStyle = '#9fb8d4';
    gg.beginPath();
    gg.arc(S / 2, S / 2, S * 0.22, 0, PI * 2);
    gg.fill();
  }, 32);
  port.repeat.set(36, 1);
  for (const s of [-1, 1]) {
    const p = new THREE.Mesh(new THREE.PlaneGeometry(72, 1.4), new THREE.MeshStandardMaterial({ map: port }));
    p.position.set(s * 14.03, 3.4, -10);
    p.rotation.y = (s * PI) / 2;
    g.add(p);
    const l = label('ÉTOILE BORÉALE', '#0d1b3d', '#ffffff', 20, 2.6, g);
    l.position.set(s * 14.05, 1.4, 30);
    l.rotation.y = (s * PI) / 2;
    for (let k = 0; k < 4; k++) {
      const c = new THREE.Mesh(new THREE.CapsuleGeometry(0.8, 3.6, 4, 10), M(0xff6d00, 0.6));
      c.rotation.x = PI / 2;
      c.position.set(s * 14.6, 6, -30 + k * 14);
      g.add(c);
    }
  }
  /* pont avant : treuils, ancre, mât */
  for (const x of [-4, 4]) {
    const w = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.7, 1.4, 14), M(0x37474f, 0.5, 0.4));
    w.rotation.z = PI / 2;
    w.position.set(x, 7.8, hl - 18);
    g.add(w);
  }
  box(0.4, 9, 0.4, 0xeeeeee, 0, 7, hl - 10, { parent: g });
  const lt = new THREE.Mesh(new THREE.SphereGeometry(0.3, 10, 8), emit(0xff5252));
  lt.position.set(0, 16.2, hl - 10);
  g.add(lt);
}
export function updateCruise(dt) {
  const C = CRUISE;
  updateDuel();
  crShowerAnim(dt); /* douches de toutes les salles de bain (navire, hôtel, maisons…) */
  crSinkAnim(); /* ici (et pas par pont) : la brosse et l'eau disparaissent même si on change de pont */
  if (!C.scr || !PV.player) return;
  const onShip = C.decks.includes(PV.inside);
  PV.deckY = onShip ? B[PV.inside].fy : 0;
  C.amb.visible = onShip && !B[PV.inside].open;
  const p = PV.player.position,
    near = onShip || (PV.inside < 0 && Math.hypot(p.x - C.sx, p.z - C.cz) < 150);
  /* la musique du piano duel s'arrête dès qu'on sort de la salle */
  if (DUEL.on) {
    const lx = p.x - C.sx,
      lz = p.z - C.cz;
    if (PV.inside !== C.decks[2] || lx > -1.1 || lz < -10 || lz > 8) stopDuel();
  }
  /* détails : seulement le pont où on est (les planchers cachent les autres) ; dehors, tout près du navire */
  const outNear = PV.inside < 0 && Math.abs(p.x - C.sx) < 40 && p.z > C.z0 - 30 && p.z < C.z1 + 30;
  C.det.forEach((g, n) => {
    const v = onShip ? C.decks[n] === PV.inside : outNear;
    if (g.visible !== v) g.visible = v;
  });
  if (near && PV.t - C.scrT > 1 / 15) {
    C.scrT = PV.t;
    if (PV.t - C.vid0 > 15) {
      C.vid = (C.vid + 1) % CR_VIDS.length;
      C.vid0 = PV.t;
    }
    drawCruiseVideo(C.scr.cv.getContext('2d'), 512, 288, C.vid, PV.t - C.vid0);
    C.scr.t.needsUpdate = true;
  }
  void dt;
}
/* caméra fixe à l'œil `eye`, qu'on peut tourner : joystick (ou glisser sur l'écran) pour regarder autour.
   À appeler juste après setPose ; le joystick ne fait plus lever (bouton d'action pour se lever). */
export function crLookCam(eye, look) {
  const P = PV.pose;
  if (!P) return;
  const yaw0 = Math.atan2(look.x - eye.x, look.z - eye.z),
    pit0 = Math.atan2(look.y - eye.y, Math.hypot(look.x - eye.x, look.z - eye.z)),
    L = { y: 0, p: 0, cy: PV.camYaw },
    tgt = new THREE.Vector3();
  P.cam = true;
  P.joy = true;
  PV.CAMFN = () => {
    L.y += PV.camYaw - L.cy - (PV.JOYX || 0) * 0.035;
    L.cy = PV.camYaw;
    L.p -= (PV.JOYY || 0) * 0.02;
    L.y = Math.max(-1.6, Math.min(1.6, L.y));
    L.p = Math.max(-0.5, Math.min(0.6, L.p));
    const a = yaw0 + L.y,
      t = pit0 + L.p;
    tgt.set(eye.x + Math.sin(a) * Math.cos(t) * 20, eye.y + Math.sin(t) * 20, eye.z + Math.cos(a) * Math.cos(t) * 20);
    return { p: eye, l: tgt };
  };
}
