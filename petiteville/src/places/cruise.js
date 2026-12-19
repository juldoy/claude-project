import * as THREE from 'three';
import { PV } from '../core/state.js';
import { noise, tone } from '../audio.js';
import { SKINS, person } from '../characters.js';
import { PI, SKY, scene, sky } from '../core/engine.js';
import { M, T, TM, box, colliders, emit, label, speck, tex } from '../core/textures.js';
import { panel } from './casino.js';
import { B, npcs, spots } from './city.js';
import { buildCruiseDecks } from './cruiseDecks.js';
import { buildCruiseTop } from './cruiseTop.js';
import { exitTo, fade, setIndoor } from './doors.js';
import { mapLabels } from './zoo.js';
import { endEmote } from '../player/emotes.js';
import { standUp } from '../player/player.js';
import { docks, startDive } from '../player/swim.js';
import { hud, toast } from '../ui/hud.js';
import { closeMenu } from '../ui/menus.js';
import { seaBlocks } from '../vehicles/boats.js';
import { propPole } from '../world/props.js';

/* ---------- QUAI DES CROISIÈRES et bateau de croisière « Étoile Boréale » (sud-ouest de la plage) ----------
   Le navire est amarré à l'ouest du quai, proue vers le large (sud). Ses 4 ponts sont des intérieurs (shell)
   reliés par l'ascenseur : 1 Cabines, 2 Promenade (entrée), 3 Divertissement, 4 Pont soleil (à ciel ouvert). */
export const CRUISE = {
  decks: [],
  top: -1,
  sx: -236,
  z0: 68,
  z1: 196,
  px0: -218,
  px1: -198,
  pz0: 57,
  pz1: 172,
  gx: -216.4,
  gz: 118,
  scr: null,
  scrT: 0,
  vid: 0,
  vid0: 0,
  sea: null,
  sky: false,
  glass: null,
  seaMat: null,
  py: 0,
};
export const CR_DECKS = [
  ['Pont 1 · Cabines', 'corridors, cabines et suite royale'],
  ['Pont 2 · Promenade', 'réception, boutiques, salle à manger'],
  ['Pont 3 · Divertissement', 'spectacle, piano duel, bars, restos'],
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
/* aller à un pont (n = 0..3), position locale (x, z) dans l'intérieur */
export function cruiseGo(n, x = 0, z = 44, yaw = PI) {
  const i = CRUISE.decks[n];
  fade(() => {
    standUp();
    endEmote();
    PV.roof = false;
    PV.inside = i;
    setIndoor(true);
    PV.player.position.set(B[i].ox + x, 0, z);
    PV.face = yaw;
    PV.camYaw = yaw;
    hud();
  });
}
export function cruiseLift() {
  panel(
    'Ascenseur · Étoile Boréale',
    '<div class="gbtns">' +
      CR_DECKS.map(([n, d], k) => `<button data-a="${k}"><b>${n}</b><br>${d}</button>`).join('') +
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
  toast('Bon retour sur le quai!');
}
export function boardShip() {
  shipHorn();
  cruiseGo(1, 13, 30, -PI / 2);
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
/* ---------- extérieur : plage prolongée, quai, navire ---------- */
export function buildCruise() {
  const cw = PV.curWhere;
  PV.curWhere = -1;
  const C = CRUISE;
  /* plage prolongée vers l'ouest (jusqu'au quai et au-delà) */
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
    const pole = box(0.08, 2.4, 0.08, 0xeeeeee, x, 0, z, { shadow: false });
    pole.castShadow = false;
    const top = new THREE.Mesh(new THREE.ConeGeometry(1.5, 0.6, 10), M(c, 0.7));
    top.position.set(x, 2.5, z);
    scene.add(top);
    box(1.1, 0.02, 2, c, x + 1.3, 0.03, z + 0.4, { shadow: false });
  }
  /* le quai : grande jetée de béton, dessus à y=0.55 (même hauteur que le quai du centre) */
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
      const lm = new THREE.Mesh(new THREE.SphereGeometry(0.3, 12, 8), emit(0xfff3c4));
      lm.position.y = 5;
      propPole(x, z, 5, 0x263238, lm);
    }
  /* arche d'entrée */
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
  /* billetterie (comptoir) et bancs */
  box(3.4, 2.6, 2.4, 0xfafafa, C.px1 - 3, 0.55, 72, { col: true });
  box(3.8, 0.2, 2.8, 0x0d47a1, C.px1 - 3, 3.15, 72);
  {
    const l = label('BILLETTERIE', '#0d47a1', '#fff', 3, 0.6);
    l.position.set(C.px1 - 3, 2.6, 70.78);
    l.rotation.y = PI;
  }
  {
    const s = person(0x0d47a1, 0x263238, SKINS[2], 0x3b2a1a, true, { top: 'long' });
    s.position.set(C.px1 - 3, 0.55, 69.9);
    s.rotation.y = PI;
    npcs.push({ g: s, mode: 'idle', home: [C.px1 - 3, 69.9, PI, 0.55], ph: 1, gy: 0.55 });
  }
  spots.push({ x: C.px1 - 3, z: 68.8, r: 1.4, where: -1, label: 'Billetterie · infos croisière', act: cruiseInfo });
  for (const z of [84, 100, 136, 152]) {
    box(2.6, 0.12, 0.7, 0x8d6e63, C.px1 - 1.6, 1.0, z, { col: true });
    box(2.6, 0.5, 0.1, 0x8d6e63, C.px1 - 1.6, 1.12, z + 0.32);
  }
  /* passagers qui attendent sur le quai, avec leurs valises */
  const shirts = [0xe53935, 0x1e88e5, 0xfdd835, 0x43a047, 0x8e24aa, 0xff7043, 0x00897b];
  [
    [-212, 96, 0, 'chat'],
    [-211, 97.2, PI, 'chat'],
    [-205, 110, -PI / 2, 'idle'],
    [-210, 126, PI / 2, 'idle'],
    [-203, 140, 0, 'chat'],
    [-203, 141.2, PI, 'chat'],
    [-214, 150, PI / 2, 'idle'],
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
  /* passerelle d'embarquement couverte */
  {
    const len = C.px0 - (C.sx + 14) + 0.6,
      gx = (C.px0 + C.sx + 14) / 2;
    const deck = box(len, 0.14, 1.8, 0xb0bec5, gx, 1.6, C.gz);
    deck.rotation.z = -0.32;
    const roof = box(len, 0.08, 2.1, 0x0d47a1, gx, 3.9, C.gz);
    roof.rotation.z = -0.32;
    for (const s of [-1, 1]) {
      const w = box(len, 1.2, 0.05, 0, gx, 2.2, C.gz + s * 0.95, {
        mat: new THREE.MeshStandardMaterial({ color: 0x90caf9, transparent: true, opacity: 0.45 }),
        shadow: false,
      });
      w.rotation.z = -0.32;
    }
  }
  spots.push({ x: C.gx, z: C.gz, r: 1.6, where: -1, label: "Monter à bord de l'Étoile Boréale", act: boardShip });
  spots.push({ x: qx, z: C.pz1 - 0.8, r: 1.3, where: -1, label: 'Plonger du quai', act: startDive });
  docks.push({ x0: C.px0, x1: C.px1, z0: C.pz0, z1: C.pz1 + 0.4 });
  seaBlocks.push(
    { x0: C.px0 - 0.6, x1: C.px1 + 0.6, z0: 0, z1: C.pz1 + 0.8 },
    { x0: C.sx - 14.5, x1: C.sx + 14.5, z0: C.z0 - 0.5, z1: C.z1 + 0.5 },
  );
  colliders.push({ x0: C.sx - 14, x1: C.sx + 14, z0: C.z0, z1: C.z1 - 12, h: 99 });
  colliders.push({ x0: C.sx - 7, x1: C.sx + 7, z0: C.z1 - 12, z1: C.z1 - 2, h: 99 });
  mapLabels.push({ n: 'Quai des croisières', door: { x: qx, z: C.pz0 + 2 } });
  mapLabels.push({ n: 'Bateau de croisière', door: { x: C.gx, z: C.gz } });
  buildShipHull();
  buildCruiseDecks();
  buildCruiseTop();
  for (const i of C.decks) {
    B[i].exitZ = 99;
    B[i].door = { x: C.gx, z: C.gz, nx: 1, nz: 0 };
    B[i].exit = [C.gx + 1.4, C.gz, PI / 2, PI / 2];
  }
  PV.curWhere = cw;
}
export function cruiseInfo() {
  panel(
    'Étoile Boréale · croisière',
    '<p>Embarquement par la passerelle couverte. 4 ponts reliés par les ascenseurs :</p><div class="gbtns">' +
      CR_DECKS.map(([n, d]) => `<button data-a="x"><b>${n}</b><br>${d}</button>`).join('') +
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
/* coque, superstructure, piscines, glissade, cheminée : vus du quai et de la mer */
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
    const ge = new THREE.ExtrudeGeometry(plan(b * sc, hl * sc, 34), { depth: y1 - y0, bevelEnabled: false });
    ge.rotateX(PI / 2);
    ge.translate(0, y1, 0);
    const m = new THREE.Mesh(ge, M(c, 0.6));
    m.castShadow = true;
    m.receiveShadow = true;
    g.add(m);
    return m;
  };
  hull(14, -3, 7, 0x0d1b3d);
  hull(14, -0.2, 0.6, 0xb71c1c, 1.004);
  hull(14, 7, 13, 0xf5f5f5);
  hull(14, 7, 7.5, 0xffc107, 1.003);
  /* hublots */
  const port = tex((gg, S) => {
    gg.fillStyle = '#f5f5f5';
    gg.fillRect(0, 0, S, S);
    gg.fillStyle = '#1a2f4a';
    for (const y of [0.3, 0.72]) {
      gg.beginPath();
      gg.arc(S / 2, S * y, S * 0.12, 0, PI * 2);
      gg.fill();
    }
  }, 64);
  port.repeat.set(40, 1);
  for (const s of [-1, 1]) {
    const p = new THREE.Mesh(new THREE.PlaneGeometry(100, 4.2), new THREE.MeshStandardMaterial({ map: port }));
    p.position.set(s * 14.03, 10.2, -10);
    p.rotation.y = (s * PI) / 2;
    g.add(p);
    const l = label('ÉTOILE BORÉALE', '#0d1b3d', '#ffffff', 18, 2.4, g);
    l.position.set(s * 14.05, 4.2, 26);
    l.rotation.y = (s * PI) / 2;
  }
  /* superstructure : 4 ponts de balcons */
  const balc = tex((gg, S) => {
    gg.fillStyle = '#fafafa';
    gg.fillRect(0, 0, S, S);
    gg.fillStyle = '#5c8fb8';
    gg.fillRect(S * 0.08, S * 0.12, S * 0.84, S * 0.62);
    gg.fillStyle = 'rgba(255,255,255,.35)';
    gg.fillRect(S * 0.08, S * 0.12, S * 0.2, S * 0.62);
    gg.fillStyle = '#cfd8dc';
    gg.fillRect(0, S * 0.74, S, S * 0.05);
    gg.fillRect(0, S * 0.9, S, S * 0.04);
  }, 64);
  const bm = new THREE.MeshStandardMaterial({ map: balc, roughness: 0.5 });
  for (let k = 0; k < 4; k++) {
    const w = 27 - k * 1.2,
      zb = -hl + 3 + k * 1.5,
      zf = hl - 30 - k * 4;
    const m = box(w, 3.2, zf - zb, 0, 0, 13 + k * 3.2, (zb + zf) / 2, { parent: g, mat: bm, ts: 3.2 });
    m.castShadow = k === 3;
    box(w + 0.4, 0.15, zf - zb + 0.4, 0xe0e0e0, 0, 13 + k * 3.2 + 3.1, (zb + zf) / 2, { parent: g, shadow: false });
  }
  /* passerelle de commandement (proue) */
  const yT = 13 + 4 * 3.2;
  box(26, 2.6, 6, 0xfafafa, 0, yT, hl - 46, { parent: g });
  box(25.6, 1.2, 0.1, 0x1a2f4a, 0, yT + 1, hl - 42.95, { parent: g, shadow: false });
  box(34, 0.3, 3, 0xfafafa, 0, yT + 1.1, hl - 44.5, { parent: g });
  /* pont soleil : plancher, piscines, écran, glissade, cheminée */
  box(24, 0.1, 60, 0xb08350, 0, yT, -12, { parent: g, shadow: false });
  for (const x of [-6.5, 6.5]) {
    const p = new THREE.Mesh(new THREE.PlaneGeometry(9, 14), M(0x29b6f6, 0.1));
    p.rotation.x = -PI / 2;
    p.position.set(x, yT + 0.13, 4);
    g.add(p);
    box(9.6, 0.3, 0.3, 0xffffff, x, yT, 11, { parent: g, shadow: false });
    box(9.6, 0.3, 0.3, 0xffffff, x, yT, -3, { parent: g, shadow: false });
  }
  {
    const sc = new THREE.Mesh(new THREE.PlaneGeometry(10, 5.6), cruiseScreenMat());
    sc.position.set(0, yT + 5.6, 14.5);
    sc.rotation.y = PI;
    g.add(sc);
    box(10.6, 6.2, 0.3, 0x212121, 0, yT + 2.5, 14.75, { parent: g });
    const b2 = new THREE.Mesh(new THREE.PlaneGeometry(10, 5.6), cruiseScreenMat());
    b2.position.set(0, yT + 5.6, 14.92);
    g.add(b2);
  }
  {
    const pts = [];
    for (let k = 0; k <= 60; k++) {
      const a = k * 0.32,
        r = 2.4;
      pts.push(new THREE.Vector3(-9 + Math.cos(a) * r, yT + 9 - k * 0.15, -22 + Math.sin(a) * r));
    }
    const tube = new THREE.Mesh(
      new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 120, 0.55, 10, false),
      new THREE.MeshStandardMaterial({ color: 0xffca28, roughness: 0.4, side: THREE.DoubleSide }),
    );
    g.add(tube);
    box(2.4, 9, 2.4, 0x1e88e5, -9, yT, -22, { parent: g });
  }
  const fun = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 3.2, 9, 20), M(0xc62828, 0.5));
  fun.scale.set(1, 1, 1.6);
  fun.position.set(0, yT + 4.5, -34);
  g.add(fun);
  const ft = new THREE.Mesh(new THREE.CylinderGeometry(2.65, 2.65, 1.4, 20), M(0x111111, 0.6));
  ft.scale.set(1, 1, 1.6);
  ft.position.set(0, yT + 9.4, -34);
  g.add(ft);
  /* canots de sauvetage */
  for (const s of [-1, 1])
    for (let k = 0; k < 6; k++) {
      const c = new THREE.Mesh(new THREE.CapsuleGeometry(0.9, 4, 4, 10), M(0xff6d00, 0.6));
      c.rotation.x = PI / 2;
      c.position.set(s * 14.4, 14.6, -40 + k * 11);
      g.add(c);
    }
  /* mât et feux */
  box(0.3, 6, 0.3, 0xeeeeee, 0, yT + 2.6, hl - 46, { parent: g });
  const lt = new THREE.Mesh(new THREE.SphereGeometry(0.3, 10, 8), emit(0xff5252));
  lt.position.set(0, yT + 8.8, hl - 46);
  g.add(lt);
}
export function updateCruise(dt) {
  const C = CRUISE;
  if (!C.scr || !PV.player) return;
  const onTop = PV.inside === C.top;
  if (onTop && !C.sky) {
    C.sky = true;
    scene.background.set(SKY);
    scene.fog.color.set(SKY);
    sky.visible = true;
  } else if (!onTop && C.sky) C.sky = false;
  if (C.sea) C.sea.visible = onTop;
  const p = PV.player.position,
    near = PV.inside < 0 && Math.hypot(p.x - C.sx, p.z - (C.z0 + C.z1) / 2) < 170;
  if ((onTop || near) && PV.t - C.scrT > 1 / 15) {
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
