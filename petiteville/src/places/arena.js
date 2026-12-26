import * as THREE from 'three';
import { PV } from '../core/state.js';
import { AC, noise, tone } from '../audio.js';
import { SKINS, person, walkAnim } from '../characters.js';
import { PI, renderer, scene, sun } from '../core/engine.js';
import { M, box, colliders, emit, label } from '../core/textures.js';
import { renderNear } from '../core/perf.js';
import { panel } from './casino.js';
import { spots } from './city.js';
import { STADE } from './stadium.js';
import { mapLabels } from './zoo.js';
import { setPose, standUp } from '../player/player.js';
import { buy, toast } from '../ui/hud.js';
import { closeMenu } from '../ui/menus.js';
import { propPole } from '../world/props.js';

/* ---------- ARÉNA PETITEVILLE (concert pop) ----------
   Immense amphithéâtre rond au nord du Stade de la Baie, inspiré du Madison Square Garden.
   Porte principale au sud (face à la place du stade), scène au nord. On y entre à pied (vrai passage) :
   promenade intérieure (casse-croûte, ascenseur des loges), tunnel vers le parterre, estrades tout autour,
   loges vitrées en haut. Plusieurs artistes se succèdent (ARTISTS : chanteuses, chanteurs ou groupes, 3 chansons
   chacun, ordre tiré au hasard à chaque session) ; deux écrans de chaque côté de la scène et le tableau indicateur
   central (4 faces, suspendu) montrent le chanteur en direct.
   Repère : angle a mesuré depuis +z monde (a=0 : porte sud, a=π : scène), ap(a,r) → monde. */
export const ARENA = {
  cx: 252,
  cz: -124,
  R: 36, // mur extérieur
  r0: 16, // devant des estrades
  rows: 14,
  ly: 10.2, // plancher des loges
  secs: [
    [6, 140],
    [220, 354],
  ], // sections d'estrades (degrés) : tunnel au sud, scène au nord
  seat: null, // place du joueur {mode:'stands'|'floor'|'loge', a, h}
  view: 0,
  lookYaw: 0,
  lookPitch: 0,
  lastYaw: 0,
  arms: false, // bras levés (joueur)
  call: null, // vendeur appelé
  shoutT: 0,
  fans: null,
  heads: null,
  fanData: null,
  floor: null, // foule du parterre (instanciée)
  floorHeads: null,
  floorArms: null,
  sticks: null,
  floorData: null,
  vendors: [],
  singer: null,
  mic: null,
  front: [], // musiciens à l'avant-scène (groupes seulement)
  order: [], // ordre des artistes de la session
  artI: -1, // artiste sur scène (index dans ARTISTS)
  dancers: [],
  band: [],
  cones: [],
  live: [], // écrans qui montrent la télé en direct
  rt: null,
  cam: null,
  led: null, // mur DEL derrière la scène
  ring: null, // bandeau du tableau central
  board: null,
  hemi: null,
  dim: false,
  inA: false,
  aud: false, // musique programmée (horloge audio)
  t0: 0,
  nextBar: 0,
  tvT: 0,
  ledT: 0,
  fanT: 0,
  lastSong: -1,
  lastSb: -1,
};
const ARAD = Math.PI / 180;
export const arRowY = k => 0.5 + k * 0.62;
const ap = (a, r) => [ARENA.cx + Math.sin(a) * r, ARENA.cz + Math.cos(a) * r];
const STG = -16; // point regardé par le public (z local)
const faceStg = (x, z) => Math.atan2(ARENA.cx - x, ARENA.cz + STG - z);
const hsh = i => {
  const s = Math.sin(i * 12.9898 + 4.1) * 43758.5453;
  return s - Math.floor(s);
};
const COUNTERS = [-24, 24, -100, 100];
/* artistes : solo (chanteuse/chanteur avec danseurs) ou groupe (chanteur + bassiste + guitariste à l'avant).
   key : tonalité, oct : octave de la voix, lead : timbre de la mélodie, mel/prog : variante de mélodie et d'accords,
   rock : batterie plus lourde */
export const ARTISTS = [
  {
    n: 'Stella Nova',
    kind: 'chanteuse pop',
    solo: true,
    fem: true,
    c: 0xff2fa8,
    e: 0x7a0f55,
    hair: 0xffe27a,
    skin: 1,
    top: 'dress',
    css: '#ff4fd8',
    tour: 'TOURNÉE ÉTOILE 2026',
    key: 0,
    oct: 0,
    lead: 'square',
    mel: 0,
    prog: 0,
    songs: ['Étoile filante', 'Danse sous la pluie', 'Petiteville la nuit'],
  },
  {
    n: 'Max Rivard',
    kind: 'chanteur',
    solo: true,
    fem: false,
    c: 0x1e88e5,
    e: 0x0d2f6b,
    hair: 0x2b1b10,
    skin: 0,
    top: 'jacket',
    css: '#40a8ff',
    tour: 'TOURNÉE HORIZON',
    key: 3,
    oct: -12,
    lead: 'triangle',
    mel: 1,
    prog: 1,
    songs: ['Route 117', 'Mon cœur en hiver', 'Toute la nuit'],
  },
  {
    n: 'Les Ratons Laveurs',
    kind: 'groupe rock',
    solo: false,
    fem: false,
    c: 0x212121,
    e: 0x220000,
    hair: 0x111111,
    skin: 2,
    top: 't',
    css: '#ff3d00',
    tour: 'TOURNÉE BRUIT DE POUBELLE',
    key: 4,
    oct: -12,
    lead: 'sawtooth',
    mel: 2,
    prog: 2,
    rock: true,
    songs: ['Ruelle à minuit', 'Poubelle royale', 'On lâche pas'],
  },
  {
    n: 'Luna Belle',
    kind: 'chanteuse',
    solo: true,
    fem: true,
    c: 0xffc107,
    e: 0x6b4a00,
    hair: 0x3b2a1a,
    skin: 3,
    top: 'dress',
    css: '#ffd740',
    tour: 'TOURNÉE LUNE DORÉE',
    key: 7,
    oct: 0,
    lead: 'sine',
    mel: 3,
    prog: 3,
    songs: ['Lune de miel', 'Danse avec moi', 'Ciel de juillet'],
  },
  {
    n: 'Nordik',
    kind: 'groupe électro',
    solo: false,
    fem: true,
    c: 0x00e5ff,
    e: 0x004d57,
    hair: 0xeeeeee,
    skin: 0,
    top: 'jacket',
    css: '#18ffff',
    tour: 'TOURNÉE AURORE',
    key: 2,
    oct: 0,
    lead: 'sawtooth',
    mel: 1,
    prog: 3,
    rock: true,
    songs: ['Aurore boréale', 'Néon', 'Froid polaire'],
  },
  {
    n: 'Jo Tremblay',
    kind: 'chanteur country',
    solo: true,
    fem: false,
    c: 0x8d6e63,
    e: 0x3e2723,
    hair: 0x8a5a2b,
    skin: 0,
    top: 'long',
    css: '#ffab40',
    tour: 'TOURNÉE GRAND CHEMIN',
    key: 5,
    oct: -12,
    lead: 'triangle',
    mel: 2,
    prog: 0,
    songs: ['Mon vieux pick-up', 'La belle de Beauce', 'Feu de camp'],
  },
  {
    n: 'Les Sœurs Lamarre',
    kind: 'groupe pop',
    solo: false,
    fem: true,
    c: 0xab47bc,
    e: 0x4a148c,
    hair: 0x6d4c41,
    skin: 4,
    top: 'dress',
    css: '#e040fb',
    tour: 'TOURNÉE EN FAMILLE',
    key: 9,
    oct: 0,
    lead: 'square',
    mel: 3,
    prog: 1,
    songs: ['Trois sœurs', 'Bonbon acidulé', 'Été indien'],
  },
  {
    n: 'Capitaine Tonnerre',
    kind: 'groupe rock',
    solo: false,
    fem: false,
    c: 0xb71c1c,
    e: 0x4a0000,
    hair: 0x3b2a1a,
    skin: 1,
    top: 'jacket',
    css: '#ff5252',
    tour: 'TOURNÉE ORAGE',
    key: 0,
    oct: -12,
    lead: 'sawtooth',
    mel: 0,
    prog: 2,
    rock: true,
    songs: ['Éclair', 'Plein gaz', 'Tonnerre sur la baie'],
  },
];
const KEYS = [0, 2, 5];
const SET_BARS = 54; // 3 chansons de 18 mesures par artiste
function artAt(bar) {
  const n = ARENA.order.length;
  return ARTISTS[ARENA.order[((Math.floor(bar / SET_BARS) % n) + n) % n] || 0];
}
/* mélodies originales (temps dans la mesure, demi-tons au-dessus de la tonique, durée en temps) */
const VERSE = [
  [
    [0, 4, 1],
    [1, 4, 0.5],
    [1.5, 5, 0.5],
    [2, 7, 1],
    [3, 4, 1],
  ],
  [
    [0, 2, 1],
    [1, 2, 0.5],
    [1.5, 4, 0.5],
    [2, 7, 1.5],
    [3.5, 5, 0.5],
  ],
  [
    [0, 4, 1],
    [1, 0, 0.5],
    [1.5, 2, 0.5],
    [2, 4, 1],
    [3, 9, 1],
  ],
  [
    [0, 5, 1.5],
    [1.5, 4, 0.5],
    [2, 2, 2],
  ],
];
const CHORUS = [
  [
    [0, 12, 0.5],
    [0.5, 12, 0.5],
    [1, 11, 0.5],
    [1.5, 12, 1],
    [2.5, 7, 1.5],
  ],
  [
    [0, 11, 0.5],
    [0.5, 11, 0.5],
    [1, 9, 0.5],
    [1.5, 11, 1],
    [2.5, 7, 1.5],
  ],
  [
    [0, 9, 0.5],
    [0.5, 9, 0.5],
    [1, 7, 0.5],
    [1.5, 9, 1],
    [2.5, 12, 1],
    [3.5, 11, 0.5],
  ],
  [
    [0, 9, 1],
    [1, 7, 1],
    [2, 5, 0.5],
    [2.5, 4, 0.5],
    [3, 7, 1],
  ],
];
const PROGS = [
  [
    [0, 4, 7],
    [7, 11, 14],
    [9, 12, 16],
    [5, 9, 12],
  ], // do sol lam fa
  [
    [9, 12, 16],
    [5, 9, 12],
    [0, 4, 7],
    [7, 11, 14],
  ], // lam fa do sol
  [
    [0, 4, 7],
    [5, 9, 12],
    [7, 11, 14],
    [5, 9, 12],
  ], // do fa sol fa (rock)
  [
    [0, 4, 7],
    [9, 12, 16],
    [2, 5, 9],
    [7, 11, 14],
  ], // do lam rém sol
];
const nf = s => 261.63 * Math.pow(2, s / 12);
/* secteur d'anneau (angles a0..a1 du repère de l'aréna) extrudé vers le haut sur h, posé à y */
function ringSec(ra, rb, a0, a1, h, y, mat, parent) {
  const s = new THREE.Shape(),
    n = Math.max(4, Math.ceil(Math.abs(a1 - a0) / (4 * ARAD)));
  for (let i = 0; i <= n; i++) {
    const al = a0 + ((a1 - a0) * i) / n - PI / 2;
    if (i === 0) s.moveTo(Math.cos(al) * rb, Math.sin(al) * rb);
    else s.lineTo(Math.cos(al) * rb, Math.sin(al) * rb);
  }
  for (let i = n; i >= 0; i--) {
    const al = a0 + ((a1 - a0) * i) / n - PI / 2;
    s.lineTo(Math.cos(al) * ra, Math.sin(al) * ra);
  }
  const m = new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: h, bevelEnabled: false }), mat);
  m.rotation.x = -PI / 2;
  m.position.y = y;
  m.receiveShadow = true;
  parent.add(m);
  return m;
}
const canvasTex = (w, h) => {
  const cv = document.createElement('canvas');
  cv.width = w;
  cv.height = h;
  const t = new THREE.CanvasTexture(cv);
  t.encoding = THREE.sRGBEncoding;
  return { cv, t };
};
export function buildArena() {
  const cw = PV.curWhere;
  PV.curWhere = -1;
  const { cx, cz, R, r0, rows, ly } = ARENA,
    r1 = r0 + rows;
  const G = new THREE.Group();
  G.position.set(cx, 0, cz);
  scene.add(G);
  const P = { parent: G, shadow: false };
  ARENA.hemi = scene.children.find(o => o.isHemisphereLight) || null;
  /* ----- sols : promenade, parterre, esplanade vers la place du stade ----- */
  const flat = (geo, c, y) => {
    const m = new THREE.Mesh(geo, M(c, 0.8));
    m.rotation.x = -PI / 2;
    m.position.y = y;
    m.receiveShadow = true;
    G.add(m);
    return m;
  };
  flat(new THREE.CircleGeometry(R + 0.4, 72), 0x8a8580, 0.03);
  flat(new THREE.CircleGeometry(r0, 64), 0x2b2b33, 0.035);
  const esp = new THREE.Mesh(new THREE.PlaneGeometry(26, 17), M(0xc9c2b4, 0.85));
  esp.rotation.x = -PI / 2;
  esp.position.set(cx, 0.024, cz + R + 7.5);
  esp.receiveShadow = true;
  scene.add(esp);
  for (const x of [cx - 11, cx + 11])
    for (const z of [cz + R + 4, cz + R + 13]) {
      const lm = new THREE.Mesh(new THREE.SphereGeometry(0.3, 12, 8), emit(0xfff3c4));
      propPole(x, z, 4.2, 0x263238, lm);
    }
  /* ----- estrades : une marche par rangée, sièges et spectateurs instanciés ----- */
  {
    const cm = new THREE.MeshStandardMaterial({
      color: 0x6a6c76,
      emissive: 0x2a2b33,
      roughness: 0.9,
      side: THREE.DoubleSide,
    });
    for (const [a0, a1] of ARENA.secs)
      for (let k = 0; k < rows; k++) ringSec(r0 + k, r0 + k + 1, a0 * ARAD, a1 * ARAD, arRowY(k), 0, cm, G);
    /* garde-corps du premier rang (lumineux) */
    for (const [a0, a1] of ARENA.secs) ringSec(r0 - 0.08, r0, a0 * ARAD, a1 * ARAD, 1.1, 0, emit(0xec407a), G);
    const seats = [];
    for (const [a0, a1] of ARENA.secs)
      for (let k = 0; k < rows; k++) {
        const r = r0 + k + 0.6,
          step = 0.62 / r;
        for (let a = a0 * ARAD + step; a < a1 * ARAD - step * 0.5; a += step) seats.push([a, k, r]);
      }
    const dm = new THREE.Object3D();
    const si = new THREE.InstancedMesh(new THREE.BoxGeometry(0.5, 0.4, 0.46), M(0x8e1b2e, 0.6), seats.length);
    seats.forEach(([a, k, r], i) => {
      const [x, z] = ap(a, r);
      dm.position.set(x, arRowY(k) + 0.2, z);
      dm.rotation.set(0, faceStg(x, z), 0);
      dm.updateMatrix();
      si.setMatrixAt(i, dm.matrix);
    });
    si.receiveShadow = true;
    scene.add(si);
    /* spectateurs : on laisse libre le siège du joueur (40°, rangée 5) */
    const fans = seats.filter(
      ([a, k], i) => (i * 7919) % 100 < 72 && !(k === 5 && Math.abs(a - 40 * ARAD) * (r0 + k) < 1.3),
    );
    const n = fans.length;
    const body = new THREE.InstancedMesh(new THREE.BoxGeometry(0.44, 0.6, 0.3), M(0xffffff, 0.8), n);
    const head = new THREE.InstancedMesh(
      new THREE.SphereGeometry(0.15, 6, 5),
      M(0xffffff, 0.7),
      n,
    ); /* 48 triangles (80 avant) : des milliers de têtes */
    const shirts = [0xec407a, 0xffffff, 0x7e57c2, 0x212121, 0x26c6da, 0xfdd835, 0xf48fb1, 0x1e88e5, 0xff7043, 0x43a047];
    const col = new THREE.Color(),
      data = new Float32Array(n * 5);
    fans.forEach(([a, k, r], i) => {
      const [x, z] = ap(a, r - 0.05);
      data.set([x, z, arRowY(k), faceStg(x, z), hsh(i)], i * 5);
      body.setColorAt(i, col.setHex(shirts[(i * 37) % shirts.length]));
      head.setColorAt(i, col.setHex(SKINS[(i * 13) % 5]));
    });
    ARENA.fans = body;
    ARENA.heads = head;
    ARENA.fanData = data;
    scene.add(body, head);
  }
  /* ----- foule du parterre (debout, instanciée) ----- */
  {
    const pts = [];
    let i = 0;
    for (let x = -r0 + 1; x <= r0 - 1; x += 0.85)
      for (let z = -12; z <= r0 - 1; z += 0.85) {
        i++;
        const px = x + (hsh(i) - 0.5) * 0.4,
          pz = z + (hsh(i + 99) - 0.5) * 0.4;
        if (Math.hypot(px, pz) > r0 - 0.9 || pz < -11.6) continue;
        if (Math.abs(px) < 2.4 && pz < -3.2) continue; // avancée de scène
        if (Math.abs(px) < 1.5 && pz > -4) continue; // allée du tunnel jusqu'à l'avancée
        if (Math.hypot(px + 3.5, pz + 9.6) < 1.7) continue; // place du joueur
        pts.push([px, pz, hsh(i + 7)]);
      }
    const n = pts.length,
      nr = pts.filter(p => p[2] < 0.4).length;
    const body = new THREE.InstancedMesh(new THREE.BoxGeometry(0.44, 0.75, 0.28), M(0xffffff, 0.8), n);
    const head = new THREE.InstancedMesh(
      new THREE.SphereGeometry(0.15, 6, 5),
      M(0xffffff, 0.7),
      n,
    ); /* 48 triangles (80 avant) : des milliers de têtes */
    const arms = new THREE.InstancedMesh(new THREE.BoxGeometry(0.09, 0.62, 0.09), M(0xffffff, 0.7), nr * 2);
    const sticks = new THREE.InstancedMesh(
      new THREE.BoxGeometry(0.05, 0.3, 0.05),
      new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false }),
      nr,
    );
    const shirts = [0xec407a, 0x212121, 0xffffff, 0x7e57c2, 0x26c6da, 0xf48fb1, 0xfdd835, 0x1e88e5];
    const glow = [0xff4fd8, 0x40f0ff, 0xb2ff59, 0xffe040];
    const col = new THREE.Color(),
      data = new Float32Array(n * 5);
    let ri = 0;
    pts.forEach(([x, z, h], k) => {
      const [wx, wz] = [cx + x, cz + z];
      const raise = h < 0.4 ? ri++ : -1;
      data.set([wx, wz, faceStg(wx, wz), hsh(k + 3) * 0.18, raise], k * 5);
      const sc = shirts[(k * 29) % shirts.length];
      body.setColorAt(k, col.setHex(sc));
      head.setColorAt(k, col.setHex(SKINS[(k * 7) % 5]));
      if (raise >= 0) {
        arms.setColorAt(raise * 2, col.setHex(SKINS[(k * 7) % 5]));
        arms.setColorAt(raise * 2 + 1, col.setHex(SKINS[(k * 7) % 5]));
        sticks.setColorAt(raise, col.setHex(glow[raise % 4]));
      }
    });
    ARENA.floor = body;
    ARENA.floorHeads = head;
    ARENA.floorArms = arms;
    ARENA.sticks = sticks;
    ARENA.floorData = data;
    scene.add(body, head, arms, sticks);
  }
  /* ----- scène, avancée, mur DEL, écrans latéraux, éclairage ----- */
  {
    const dark = M(0x161619, 0.6);
    box(18, 1.5, 10, 0, 0, 0, STG - 2, { ...P, mat: dark });
    box(3, 1.5, 8, 0, 0, 0, -9, { ...P, mat: dark });
    const end = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 2.2, 1.5, 28), dark);
    end.position.set(0, 0.75, -5);
    G.add(end);
    box(18, 0.12, 0.08, 0, 0, 1.2, STG + 3.05, { ...P, mat: emit(0xff4fd8) });
    for (const x of [-1.55, 1.55]) box(0.08, 0.12, 8, 0, x, 1.2, -9, { ...P, mat: emit(0x40f0ff) });
    colliders.push(
      { x0: cx - 9, x1: cx + 9, z0: cz + STG - 7, z1: cz + STG + 3, h: 99 },
      { x0: cx - 1.5, x1: cx + 1.5, z0: cz - 13, z1: cz - 5, h: 99 },
      { x0: cx - 1.6, x1: cx + 1.6, z0: cz - 6.6, z1: cz - 3.4, h: 99 },
    );
    box(24, 10, 1, 0x101014, 0, 0, STG - 7.6, P);
    ARENA.led = canvasTex(512, 210);
    const led = new THREE.Mesh(
      new THREE.PlaneGeometry(22, 9),
      new THREE.MeshBasicMaterial({ map: ARENA.led.t, toneMapped: false }),
    );
    led.position.set(0, 6.2, STG - 7.05);
    G.add(led);
    /* deux écrans géants de chaque côté de la scène : la chanteuse en direct */
    ARENA.rt = new THREE.WebGLRenderTarget(384, 216);
    ARENA.rt.texture.encoding = THREE.sRGBEncoding;
    ARENA.cam = new THREE.PerspectiveCamera(30, 16 / 9, 0.3, 140);
    const liveM = new THREE.MeshBasicMaterial({ map: ARENA.rt.texture, toneMapped: false });
    for (const s of [-1, 1]) {
      const g = new THREE.Group();
      g.position.set(s * 14.2, 7.4, STG - 3);
      g.rotation.y = -s * 0.5;
      G.add(g);
      box(8.6, 5, 0.4, 0x111111, 0, -2.5, -0.25, { parent: g, shadow: false });
      const scr = new THREE.Mesh(new THREE.PlaneGeometry(8, 4.5), liveM);
      g.add(scr);
      ARENA.live.push(scr);
      for (const px of [-3.6, 3.6]) {
        const c = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 12, 4), M(0x37474f));
        c.position.set(px, 8.4, -0.2);
        g.add(c);
      }
    }
    /* poutres d'éclairage et projecteurs (cônes de lumière) */
    for (const z of [STG + 2, STG - 6]) box(24, 0.5, 0.5, 0x37474f, 0, 13, z, P);
    for (const x of [-12, 12]) box(0.5, 0.5, 8.5, 0x37474f, x, 13, STG - 2, P);
    for (const x of [-12, 12]) box(0.5, 0.5, 18, 0x37474f, x, 14, 2, P);
    for (const x of [-10.5, 10.5]) box(1.5, 4, 1.5, 0x111111, x, 7.5, STG + 3.5, P);
    const coneC = [0xff4fd8, 0x40f0ff, 0xffffff, 0xb388ff, 0xffe040, 0xff4fd8, 0x40f0ff, 0xb388ff, 0xffffff];
    const cone = (x, y, z, h, c, k, over) => {
      const pv = new THREE.Group();
      pv.position.set(x, y, z);
      G.add(pv);
      const m = new THREE.Mesh(
        new THREE.ConeGeometry(h * 0.17, h, 18, 1, true),
        new THREE.MeshBasicMaterial({
          color: c,
          transparent: true,
          opacity: 0.12,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          side: THREE.DoubleSide,
          fog: false,
        }),
      );
      m.position.y = -h / 2;
      pv.add(m);
      const lamp = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.3, 0.5, 10), emit(c));
      pv.add(lamp);
      ARENA.cones.push({ pv, k, over });
    };
    for (let i = 0; i < 5; i++) cone(-8 + i * 4, 12.7, STG + 2, 11.5, coneC[i], i, false);
    for (let i = 0; i < 4; i++) cone(i < 2 ? -12 : 12, 13.7, -4 + (i % 2) * 12, 15, coneC[i + 5], i + 5, true);
  }
  /* ----- chanteuse, danseurs et groupe ----- */
  {
    /* ordre des artistes : au hasard, sans recommencer par le dernier vu à la session précédente */
    const n = ARTISTS.length,
      ord = [];
    for (let i = 0; i < n; i++) ord.splice(Math.floor(Math.random() * (ord.length + 1)), 0, i);
    let last = -1;
    try {
      last = +(localStorage.getItem('pv_arena_last') ?? -1);
    } catch (e) {
      last = -1;
    }
    if (ord[0] === last) ord.push(ord.shift());
    ARENA.order = ord;
    const dc = [0x212121, 0xffffff, 0x212121, 0xffffff];
    for (let k = 0; k < 4; k++) {
      const d = person(dc[k], 0x111111, SKINS[(k + 2) % 5], 0x1b1b1b, k % 2 === 0, {
        plain: true,
        top: 'tank',
        build: 'fit',
      });
      ARENA.dancers.push({ g: d, x: [-6.5, -3.2, 3.2, 6.5][k], k });
    }
    /* groupe : batterie sur une estrade, claviers, guitare */
    box(4.4, 0.6, 3.2, 0x222222, 0, 1.5, STG - 4.8, P);
    const kit = new THREE.Group();
    kit.position.set(cx, 2.1, cz + STG - 4.5);
    box(0.5, 0.5, 0.5, 0x333333, 0, 2.1, STG - 5, P);
    scene.add(kit);
    const drm = (r, h, x, y, z, c = 0xeeeeee) => {
      const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, 16), M(c, 0.4, 0.3));
      m.position.set(x, y, z);
      kit.add(m);
      return m;
    };
    drm(0.4, 0.4, 0, 0.42, 0.55, 0xc2185b).rotation.x = PI / 2;
    drm(0.2, 0.18, -0.45, 0.75, 0.4);
    drm(0.2, 0.18, 0.45, 0.75, 0.4);
    drm(0.32, 0.02, -0.75, 1.15, 0.3, 0xffd54f);
    drm(0.32, 0.02, 0.75, 1.15, 0.3, 0xffd54f);
    const drummer = person(0x111111, 0x111111, SKINS[3], 0x111111, false, { plain: true, top: 't' });
    const keys = person(0x5e35b1, 0x111111, SKINS[0], 0x6d4c41, true, { plain: true, top: 'jacket' });
    const guit = person(0xd32f2f, 0x263238, SKINS[2], 0x3b2a1a, false, { plain: true, top: 't' });
    box(1.6, 0.9, 0.5, 0x212121, -5.5, 1.5, STG - 3.6, P);
    box(1.5, 0.04, 0.45, 0xfafafa, -5.5, 2.4, STG - 3.6, P);
    const gtr = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.12, 0.9), M(0xffb300, 0.35, 0.2));
    gtr.position.set(0, 0.95, 0.2);
    gtr.rotation.set(0.2, 0, 1.1);
    guit.add(gtr);
    ARENA.band = [
      { g: drummer, x: 0, z: STG - 5, y: 1.85, kind: 'drum' },
      { g: keys, x: -5.5, z: STG - 4.2, y: 1.5, kind: 'keys' },
      { g: guit, x: 5.5, z: STG - 3.6, y: 1.5, kind: 'guit' },
    ];
  }
  /* ----- tableau indicateur central (4 faces suspendues) ----- */
  {
    const g = new THREE.Group();
    g.position.set(0, 15.5, 0);
    G.add(g);
    ARENA.board = g;
    box(7.2, 4.4, 7.2, 0x111111, 0, -2.2, 0, { parent: g, shadow: false });
    box(5, 1, 5, 0x263238, 0, 2.2, 0, { parent: g, shadow: false });
    const liveM = new THREE.MeshBasicMaterial({ map: ARENA.rt.texture, toneMapped: false });
    ARENA.ring = canvasTex(1024, 96);
    const ringM = new THREE.MeshBasicMaterial({ map: ARENA.ring.t, toneMapped: false });
    for (let k = 0; k < 4; k++) {
      const f = new THREE.Group();
      f.rotation.y = (k * PI) / 2;
      g.add(f);
      const s = new THREE.Mesh(new THREE.PlaneGeometry(6.6, 3.7), liveM);
      s.position.set(0, 0.35, 3.62);
      f.add(s);
      ARENA.live.push(s);
      const b = new THREE.Mesh(new THREE.PlaneGeometry(6.6, 0.62), ringM);
      b.position.set(0, -1.85, 3.62);
      f.add(b);
      const top = new THREE.Mesh(new THREE.PlaneGeometry(4.8, 0.9), ringM);
      top.position.set(0, 2.7, 2.52);
      f.add(top);
    }
    for (const [x, z] of [
      [-3, -3],
      [3, -3],
      [-3, 3],
      [3, 3],
    ]) {
      const c = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 6, 4), M(0x455a64));
      c.position.set(x, 5.2, z);
      g.add(c);
    }
  }
  /* ----- murs, toit en dôme, façade et porte ----- */
  {
    const H = 20,
      dg = 6 * ARAD;
    const outer = new THREE.Mesh(
      new THREE.CylinderGeometry(R + 0.6, R + 0.6, H, 96, 1, true, dg, 2 * PI - 2 * dg),
      M(0xd7ccc8, 0.85),
    );
    outer.position.y = H / 2;
    G.add(outer);
    const inner = new THREE.Mesh(
      new THREE.CylinderGeometry(R, R, H, 96, 1, true, dg, 2 * PI - 2 * dg),
      new THREE.MeshStandardMaterial({ color: 0x4a4a5a, emissive: 0x1c1c24, roughness: 0.9, side: THREE.BackSide }),
    );
    inner.position.y = H / 2;
    G.add(inner);
    const over = new THREE.Mesh(
      new THREE.CylinderGeometry(R + 0.6, R + 0.6, H - 6, 12, 1, true, -dg, 2 * dg),
      M(0xd7ccc8, 0.85),
    );
    over.position.y = 6 + (H - 6) / 2;
    G.add(over);
    const overIn = new THREE.Mesh(
      new THREE.CylinderGeometry(R, R, H - 6, 12, 1, true, -dg, 2 * dg),
      new THREE.MeshStandardMaterial({ color: 0x4a4a5a, emissive: 0x1c1c24, side: THREE.BackSide }),
    );
    overIn.position.y = 6 + (H - 6) / 2;
    G.add(overIn);
    const glass = new THREE.Mesh(
      new THREE.CylinderGeometry(R + 0.66, R + 0.66, 3.2, 96, 1, true, dg + 2 * ARAD, 2 * PI - 2 * dg - 4 * ARAD),
      new THREE.MeshStandardMaterial({ color: 0x4f8fb8, roughness: 0.15, metalness: 0.6 }),
    );
    glass.position.y = 9;
    G.add(glass);
    const cap = new THREE.Mesh(new THREE.RingGeometry(R, R + 0.62, 96), M(0xbcaaa4, 0.8));
    cap.rotation.x = -PI / 2;
    cap.position.y = H;
    G.add(cap);
    const dome = new THREE.Mesh(new THREE.SphereGeometry(R + 0.6, 48, 10, 0, 2 * PI, 0, PI / 2), M(0xb0bec5, 0.7, 0.2));
    dome.scale.y = 0.22;
    dome.position.y = H;
    G.add(dome);
    const domeIn = new THREE.Mesh(
      new THREE.SphereGeometry(R, 48, 10, 0, 2 * PI, 0, PI / 2),
      new THREE.MeshStandardMaterial({ color: 0x15151c, roughness: 1, side: THREE.BackSide }),
    );
    domeIn.scale.y = 0.22;
    domeIn.position.y = H;
    G.add(domeIn);
    /* pilastres de la façade */
    for (let a = 12; a <= 348; a += 12) {
      const [x, z] = [Math.sin(a * ARAD) * (R + 0.85), Math.cos(a * ARAD) * (R + 0.85)];
      box(1, H, 0.5, 0xefebe9, x, 0, z, P).rotation.y = a * ARAD;
    }
    /* enseigne, marquise lumineuse et cadre de la porte */
    const sg = new THREE.Group();
    sg.position.set(0, 15.5, R + 1.3);
    G.add(sg);
    label('ARÉNA PETITEVILLE', '#1a237e', '#ffffff', 14, 2.8, sg);
    const mq = new THREE.Group();
    mq.position.set(0, 7.6, R + 1.3);
    G.add(mq);
    label('CE SOIR : EN SPECTACLE', '#111111', '#ff4fd8', 9, 1.6, mq);
    box(8.6, 0.4, 3, 0x263238, 0, 6, R + 1.2, P);
    for (const s of [-1, 1]) box(0.5, 6, 0.8, 0x263238, s * 3.9, 0, R + 0.5, P);
    for (const s of [-1, 1])
      colliders.push({ x0: cx + s * 3.9 - 0.3, x1: cx + s * 3.9 + 0.3, z0: cz + R, z1: cz + R + 1 });
  }
  /* ----- loges vitrées (en haut, derrière les estrades) ----- */
  {
    const slab = M(0x3e3e48, 0.8),
      wall = M(0x5d4037, 0.8),
      gl = new THREE.MeshStandardMaterial({ color: 0x9fd8ff, transparent: true, opacity: 0.28, roughness: 0.1 }),
      sofa = M(0x263238, 0.7);
    const A = [
      [20, 130],
      [230, 340],
    ];
    for (const [a0, a1] of A) {
      ringSec(r1 + 0.4, r1 + 4.6, a0 * ARAD, a1 * ARAD, 0.35, ly - 0.35, slab, G);
      ringSec(r1 + 0.4, r1 + 4.6, a0 * ARAD, a1 * ARAD, 0.3, ly + 2.8, slab, G);
      ringSec(r1 + 4.4, r1 + 4.6, a0 * ARAD, a1 * ARAD, 2.8, ly, wall, G);
      ringSec(r1 + 0.4, r1 + 0.48, a0 * ARAD, a1 * ARAD, 1.1, ly, gl, G);
      ringSec(r1 + 0.4, r1 + 0.5, a0 * ARAD, a1 * ARAD, 0.12, ly + 2.62, emit(0xffe0b2), G);
      for (let a = a0; a <= a1; a += 10) {
        const [x, z] = [Math.sin(a * ARAD) * (r1 + 3.4), Math.cos(a * ARAD) * (r1 + 3.4)];
        box(0.12, 2.8, 2.4, 0x4e342e, x, ly, z, P).rotation.y = a * ARAD;
        const [px, pz] = [Math.sin(a * ARAD) * (r1 + 4.3), Math.cos(a * ARAD) * (r1 + 4.3)];
        box(0.5, ly - 0.35, 0.5, 0x9e9e9e, px, 0, pz, P);
        const [wx, wz] = ap(a * ARAD, r1 + 4.3);
        colliders.push({ x0: wx - 0.3, x1: wx + 0.3, z0: wz - 0.3, z1: wz + 0.3 });
      }
      /* fauteuils (2 par loge) et quelques invités */
      for (let a = a0 + 5, k = 0; a < a1; a += 10, k++)
        for (const o of [-2.2, 2.2]) {
          const aa = a + o;
          const [x, z] = [Math.sin(aa * ARAD) * (r1 + 1.9), Math.cos(aa * ARAD) * (r1 + 1.9)];
          const f = box(0.8, 0.45, 0.75, 0, x, ly, z, { ...P, mat: sofa });
          f.rotation.y = faceStg(cx + x, cz + z);
          if (a === 85 || (k + (o > 0 ? 1 : 0)) % 3) continue;
          const g = person([0x212121, 0xffffff, 0x283593, 0x6a1b9a][k % 4], 0x263238, SKINS[k % 5], 0x3b2a1a, o > 0, {
            plain: true,
            top: 'jacket',
          });
          const [wx, wz] = ap(aa * ARAD, r1 + 1.95);
          g.position.set(wx, ly - 0.32, wz);
          g.rotation.y = faceStg(wx, wz);
          g.userData.legs.forEach(l => (l.rotation.x = -PI / 2));
          g.userData.arms.forEach(l => (l.rotation.x = -0.3));
        }
    }
    const lg = new THREE.Group();
    lg.position.set(Math.sin(55 * ARAD) * (R - 0.3), 3.2, Math.cos(55 * ARAD) * (R - 0.3));
    lg.rotation.y = 55 * ARAD + PI;
    G.add(lg);
    label('LOGES ▲', '#4e342e', '#ffe0b2', 3, 0.8, lg);
    box(2.4, 2.6, 0.2, 0xb0bec5, 0, -3.2, 0.12, { parent: lg, shadow: false });
  }
  /* ----- promenade : casse-croûte (comptoirs) ----- */
  for (const a of COUNTERS) {
    const g = new THREE.Group();
    const [lx, lz] = [Math.sin(a * ARAD) * (R - 1.2), Math.cos(a * ARAD) * (R - 1.2)];
    g.position.set(lx, 0, lz);
    g.rotation.y = a * ARAD + PI;
    G.add(g);
    const Q = { parent: g };
    box(4.2, 1.1, 1, 0xfafafa, 0, 0, 0.4, Q);
    box(4.4, 0.08, 1.2, 0x6d4c41, 0, 1.1, 0.4, Q);
    box(4.4, 3.2, 0.2, 0x1a237e, 0, 0, -0.9, Q);
    const l = label(Math.abs(a) < 50 ? 'BIÈRE · LIQUEURS' : 'HOT-DOGS · POP-CORN', '#1a237e', '#ffe040', 4, 0.8, g);
    l.position.set(0, 2.5, -0.78);
    const s = person(0xfdd835, 0x263238, SKINS[(a + 200) % 5], 0x111111, a > 0, { plain: true, top: 't' });
    s.position.set(0.5, 0, -0.35);
    g.add(s);
    for (let i = 0; i < 4; i++) box(0.12, 0.25, 0.12, 0xffb300, -1.5 + i * 0.3, 1.18, 0.4, Q);
    const [sx, sz] = ap(a * ARAD, R - 3.6);
    spots.push({
      x: sx,
      z: sz,
      r: 1.7,
      where: -1,
      label: 'Commander au casse-croûte',
      act: () => arenaFood('Casse-croûte'),
    });
  }
  /* ----- vendeurs de bière dans les estrades ----- */
  [
    [0, 4],
    [0, 9],
    [1, 4],
    [1, 9],
  ].forEach(([s, row], k) => {
    const g = person(0xfdd835, 0x263238, SKINS[(k * 2 + 1) % 5], 0x3b2a1a, k % 2 === 1, {
      hat: 'cap',
      hatC: 0x1a237e,
      plain: true,
      top: 't',
    });
    const tray = new THREE.Group();
    box(0.6, 0.12, 0.4, 0xeeeeee, 0, 0, 0, { parent: tray, shadow: false });
    for (let i = 0; i < 6; i++) {
      const c = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.04, 0.16, 8), M(0xffb300, 0.3));
      c.position.set(-0.2 + (i % 3) * 0.2, 0.2, i < 3 ? -0.1 : 0.1);
      const f = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.052, 0.03, 8), M(0xffffff));
      f.position.y = 0.09;
      c.add(f);
      tray.add(c);
    }
    const sg = new THREE.Group();
    sg.position.set(0, 0.75, -0.18);
    tray.add(sg);
    label('BIÈRE!', '#fdd835', '#1a237e', 0.8, 0.26, sg);
    tray.position.set(0, 0.95, 0.36);
    g.add(tray);
    const [a, b] = ARENA.secs[s];
    ARENA.vendors.push({ g, s, row, a: (a + (b - a) * (k % 2 ? 0.7 : 0.3)) * ARAD, dir: k % 2 ? 1 : -1, sp: 0.9 });
  });
  /* ----- actions : choisir sa place, monter aux loges ----- */
  {
    const [ex, ez] = ap(0, R - 3);
    spots.push({ x: ex, z: ez, r: 2.4, where: -1, label: 'Choisir ma place au concert', act: arenaMenu });
    const [tx, tz] = ap(0, r0 - 1);
    spots.push({ x: tx, z: tz, r: 2.2, where: -1, label: 'Choisir ma place au concert', act: arenaMenu });
    const [lx, lz] = ap(55 * ARAD, R - 1.8);
    spots.push({ x: lx, z: lz, r: 1.8, where: -1, label: 'Monter à ma loge', act: () => sitArena('loge') });
    const [fx, fz] = [cx, cz - 1.4];
    spots.push({ x: fx, z: fz, r: 1.6, where: -1, label: 'Danser au parterre', act: () => sitArena('floor') });
  }
  updateArenaPeople(0);
  placeArenaFans(0, 0, 0);
  drawArenaLed(0, 0);
  mapLabels.push({ n: 'Aréna Petiteville', door: { x: cx, z: cz + R + 3 } });
  PV.curWhere = cw;
}
/* met l'artiste k sur scène : chanteur (tenue brillante, micro), musiciens d'avant-scène pour un groupe,
   danseurs pour un solo */
function setArtist(k) {
  const A = ARTISTS[k];
  ARENA.artI = k;
  try {
    localStorage.setItem('pv_arena_last', String(k));
  } catch (e) {
    /* stockage indisponible */
  }
  const cw = PV.curWhere;
  PV.curWhere = -1;
  if (ARENA.singer) scene.remove(ARENA.singer);
  for (const f of ARENA.front) scene.remove(f.g);
  ARENA.front = [];
  const glow = new THREE.MeshStandardMaterial({ color: A.c, emissive: A.e, roughness: 0.25, metalness: 0.5 });
  const shine = g =>
    g.traverse(o => {
      if (o.isMesh && o.material && o.material.color && o.material.color.getHex() === A.c) o.material = glow;
    });
  const sg = person(A.c, A.top === 'dress' ? A.c : 0x111111, SKINS[A.skin], A.hair, A.fem, {
    top: A.top,
    style: A.fem ? 'long' : 'short',
    build: A.fem ? 'thin' : 'fit',
    plain: true,
  });
  shine(sg);
  const mic = new THREE.Group();
  const mb = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.018, 0.22, 8), M(0x222222, 0.4, 0.6));
  const mh = new THREE.Mesh(new THREE.SphereGeometry(0.045, 10, 8), M(0x9e9e9e, 0.3, 0.8));
  mh.position.y = 0.13;
  mic.add(mb, mh);
  mic.position.set(0, -0.32, 0.06);
  mic.rotation.x = -0.6;
  (sg.userData.arms[1].userData.fore || sg.userData.arms[1]).add(mic);
  ARENA.singer = sg;
  ARENA.mic = mic;
  if (!A.solo)
    for (const [x, gc] of [
      [-3.4, 0x263238],
      [3.4, 0xffb300],
    ]) {
      const fem = A.fem && x > 0;
      const g = person(A.c, 0x111111, SKINS[(A.skin + (x > 0 ? 2 : 3)) % 5], x > 0 ? 0x111111 : A.hair, fem, {
        plain: true,
        top: A.top === 'dress' ? 'tank' : A.top,
        style: fem ? 'long' : 'short',
      });
      shine(g);
      const gtr = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.12, x < 0 ? 1.1 : 0.9), M(gc, 0.35, 0.2));
      gtr.position.set(0, 0.95, 0.2);
      gtr.rotation.set(0.2, 0, 1.1);
      g.add(gtr);
      ARENA.front.push({ g, x, k: ARENA.front.length });
    }
  for (const d of ARENA.dancers) d.g.visible = A.solo;
  PV.curWhere = cw;
}
/* horloge du spectacle (s) : l'horloge audio quand la musique joue, pour danser en rythme */
function showClock() {
  return ARENA.aud && AC ? Math.max(0, AC.currentTime - ARENA.t0) : PV.t;
}
/* 18 mesures par chanson : couplet (0-7), refrain (8-15), applaudissements (16-17) */
function showState() {
  const sc = showClock(),
    bar = Math.floor(sc / 2),
    sb = ((bar % 18) + 18) % 18;
  return {
    sc,
    song: ((Math.floor(bar / 18) % 3) + 3) % 3,
    art: ARTISTS.indexOf(artAt(bar)),
    sb,
    chorus: sb >= 8 && sb < 16,
    pause: sb >= 16,
    ph: (((sc * 2) % 1) + 1) % 1,
  };
}
export function arenaMenu() {
  panel(
    'Aréna Petiteville · ' + ARTISTS[Math.max(0, ARENA.artI)].n,
    '<div class="gbtns"><button data-a="stands"><b>Estrades</b><br>assis, vendeurs de bière</button>' +
      '<button data-a="floor"><b>Parterre</b><br>debout près de la scène</button>' +
      '<button data-a="loge"><b>Loge</b><br>vitrée, service privé</button></div>',
    a => {
      closeMenu();
      if (a === 'stands' || a === 'floor' || a === 'loge') sitArena(a);
    },
  );
}
export function arenaFood(title) {
  const F = [
    ['beer', 'Bière', 7, 'Une bière froide!'],
    ['soda', 'Liqueur', 3, 'Une liqueur bien pétillante!'],
    ['popcorn', 'Pop-corn', 4, 'Pop-corn au beurre!'],
    ['hotdog', 'Hot-dog', 5, 'Un hot-dog!'],
  ];
  panel(
    title,
    '<div class="gbtns">' +
      F.map(([k, n, c]) => `<button data-a="${k}"><b>${n}</b> · ${c} $</button>`).join('') +
      '</div>',
    k => {
      const f = F.find(f => f[0] === k);
      if (!f) return;
      closeMenu();
      buy(f[2], f[3], f[0]);
    },
  );
}
/* prendre place : estrades (assis), parterre (debout dans la foule) ou loge (assis, vitrée) */
export function sitArena(mode) {
  const { cx, cz, r0, ly } = ARENA,
    back = ap(0, ARENA.R - 3);
  let x, z, h;
  if (mode === 'stands') {
    [x, z] = ap(40 * ARAD, r0 + 5 + 0.6);
    h = arRowY(5) + 0.45;
    setPose('sit', x, z, faceStg(x, z), 'arena', back, h);
  } else if (mode === 'loge') {
    [x, z] = ap(82.8 * ARAD, r0 + ARENA.rows + 1.9);
    h = ly + 0.45;
    setPose('sit', x, z, faceStg(x, z), 'arena', back, h);
  } else {
    [x, z] = [cx - 3.5, cz - 9.3];
    h = 0;
    setPose('stand', x, z, faceStg(x, z), 'arena', [cx - 3.5, cz - 7.2], 0);
  }
  ARENA.seat = { mode, h };
  ARENA.view = 0;
  ARENA.lookYaw = ARENA.lookPitch = 0;
  ARENA.lastYaw = PV.camYaw;
  ARENA.arms = mode === 'floor';
  PV.CAMFN = arenaCam;
  PV.snap = true;
  toast(
    mode === 'stands'
      ? 'Dans les estrades! Joystick ou glisser : regarder autour.'
      : mode === 'loge'
        ? 'Bienvenue dans ta loge! Joystick ou glisser : regarder autour.'
        : 'Au parterre, collé sur la scène! Joystick ou glisser : regarder autour.',
  );
}
const AVIEWS = ['Mes yeux', 'Caméra de scène', 'Tableau central'];
function arenaCam() {
  const { cx, cz } = ARENA,
    p = PV.player.position,
    S = ARENA.seat || { mode: 'floor', h: 0 };
  if (ARENA.view === 1) {
    const sp = ARENA.singer.position;
    return {
      p: new THREE.Vector3(cx + Math.sin(PV.t * 0.15) * 7, 3.2, cz - 2),
      l: new THREE.Vector3(sp.x, sp.y + 1.3, sp.z),
    };
  }
  if (ARENA.view === 2) return { p: new THREE.Vector3(cx, 10.5, cz + 15), l: new THREE.Vector3(cx, 14.2, cz) };
  const y = S.mode === 'floor' ? p.y + 1.62 : S.h + 1.3,
    a = Math.atan2(cx - p.x, cz + STG - p.z) + ARENA.lookYaw,
    ux = Math.sin(a),
    uz = Math.cos(a),
    ch = Math.cos(ARENA.lookPitch) * 40,
    dip = S.mode === 'floor' ? 0 : -0.06 * Math.hypot(cx - p.x, cz + STG - p.z);
  return {
    p: new THREE.Vector3(p.x + ux * 0.5, y, p.z + uz * 0.5),
    l: new THREE.Vector3(p.x + ux * ch, y + 1 + dip + Math.sin(ARENA.lookPitch) * 40, p.z + uz * ch),
  };
}
export function leaveArenaSeat() {
  ARENA.seat = null;
  ARENA.call = null;
  ARENA.arms = false;
  PV.CAMFN = null;
  PV.camYaw = PV.face;
  PV.player.visible = true;
}
export function arenaSeatMenu() {
  const S = ARENA.seat || { mode: 'floor' };
  panel(
    S.mode === 'stands' ? 'Dans les estrades' : S.mode === 'loge' ? 'Dans ma loge' : 'Au parterre',
    '<div class="gbtns"><button data-a="c"><b>Changer de vue</b><br>' +
      AVIEWS[(ARENA.view + 1) % AVIEWS.length] +
      '</button>' +
      (S.mode === 'stands'
        ? '<button data-a="v"><b>Appeler le vendeur de bière</b></button>'
        : S.mode === 'loge'
          ? '<button data-a="o"><b>Commander (service aux loges)</b></button>'
          : '') +
      '<button data-a="b"><b>' +
      (ARENA.arms ? 'Baisser les bras' : 'Lever les bras') +
      '</b></button><button data-a="p"><b>Changer de place</b></button><button data-a="s"><b>Partir</b></button></div>',
    a => {
      closeMenu();
      if (a === 'c') {
        ARENA.view = (ARENA.view + 1) % AVIEWS.length;
        PV.snap = true;
        toast('Vue : ' + AVIEWS[ARENA.view]);
      } else if (a === 'v') {
        const v = ARENA.vendors
          .filter(v => v.s === 0)
          .sort((p, q) => Math.abs(p.a - 40 * ARAD) - Math.abs(q.a - 40 * ARAD))[0];
        ARENA.call = v || ARENA.vendors[0];
        toast('« Hé! Bière ici! »');
      } else if (a === 'o') {
        toast('Serveur : « Bonsoir! Qu’est-ce que je vous apporte? »');
        arenaFood('Service aux loges');
      } else if (a === 'b') ARENA.arms = !ARENA.arms;
      else if (a === 'p') arenaMenu();
      else standUp();
    },
  );
}
/* garde la caméra dans l'espace où marche le joueur : promenade (sous les loges), parterre ou tunnel */
export function arenaCamClamp(want) {
  if (PV.inside >= 0 || ARENA.seat) return;
  const p = PV.player.position,
    { cx, cz, R, r0, rows, ly } = ARENA,
    r1 = r0 + rows,
    pd = Math.hypot(p.x - cx, p.z - cz);
  if (pd > R - 0.3) return;
  const dx = want.x - cx,
    dz = want.z - cz,
    d = Math.hypot(dx, dz) || 1;
  let lo = 0,
    hi = R - 1.2,
    top = 17;
  if (pd > r1 + 0.2) {
    lo = r1 + 0.7;
    top = ly - 0.8;
  } else if (pd < r0 - 0.2) hi = r0 - 0.6;
  else top = 6;
  const m = Math.max(lo, Math.min(hi, d));
  want.x = cx + (dx / d) * m;
  want.z = cz + (dz / d) * m;
  want.y = Math.min(want.y, top);
}
/* murs, estrades et comptoirs en collision exacte (forme ronde : des boîtes alignées laissaient des bosses) */
export function arenaBlocked(x, z, r) {
  const { cx, cz, R, r0, rows } = ARENA,
    dx = x - cx,
    dz = z - cz,
    d = Math.hypot(dx, dz);
  if (d > R + 1 + r || d < r0 - 0.2 - r) return false;
  const a = Math.atan2(dx, dz) / ARAD,
    aa = Math.abs(a),
    pass = aa < 6 && d * Math.sin((6 - aa) * ARAD) >= r; // tunnel / porte (±6°)
  if (d < r0 + rows + 0.2 + r || d > R - 0.1 - r) return !pass;
  for (const c of COUNTERS) {
    const da = (a - c) * ARAD;
    if (Math.abs(d * Math.sin(da)) < 2.2 + r && d * Math.cos(da) > R - 2.3 - r) return true;
  }
  return false;
}
/* gens qu'on ne peut pas traverser : foule du parterre, gens sur la place du stade */
export function crowdAt(x, z) {
  if (PV.inside >= 0) return null;
  const { cx, cz, r0, floorData: F } = ARENA;
  if (F && Math.hypot(x - cx, z - cz) < r0) {
    for (let i = 0; i < F.length; i += 5)
      if (Math.abs(F[i] - x) < 0.55 && Math.abs(F[i + 1] - z) < 0.55) return { crowd: true, x: F[i], z: F[i + 1] };
  }
  for (const c of STADE.crowd)
    if (Math.abs(c.x - x) < 0.6 && Math.abs(c.z - z) < 0.6) return { crowd: true, x: c.x, z: c.z };
  return null;
}
/* spectateurs des estrades (k = refrain 0..1, ph = phase du temps, pause = applaudissements) */
function placeArenaFans(k, ph, pause) {
  const { fans, heads, fanData: D } = ARENA;
  if (!fans) return;
  const m = new THREE.Matrix4(),
    q = new THREE.Quaternion(),
    up = new THREE.Vector3(0, 1, 0),
    v = new THREE.Vector3(),
    one = new THREE.Vector3(1, 1, 1);
  for (let i = 0; i < fans.count; i++) {
    const x = D[i * 5],
      z = D[i * 5 + 1],
      y = D[i * 5 + 2],
      ry = D[i * 5 + 3],
      h = D[i * 5 + 4];
    let lift = 0;
    if (pause) lift = 0.5;
    else if (k && h < 0.6) lift = 0.45 + Math.max(0, Math.sin((ph + h) * 2 * PI)) * 0.12;
    else if (k) lift = Math.max(0, Math.sin((ph + h * 0.3) * 2 * PI)) * 0.08;
    q.setFromAxisAngle(up, ry + (k ? Math.sin((ph + h) * PI) * 0.15 : 0));
    m.compose(v.set(x, y + 0.72 + lift, z), q, one);
    fans.setMatrixAt(i, m);
    m.compose(v.set(x, y + 1.18 + lift, z), q, one);
    heads.setMatrixAt(i, m);
  }
  fans.instanceMatrix.needsUpdate = true;
  heads.instanceMatrix.needsUpdate = true;
  /* parterre : tout le monde saute sur le temps au refrain, se balance au couplet */
  const { floor, floorHeads: FH, floorArms: FA, sticks: ST, floorData: F } = ARENA;
  const e = new THREE.Euler(),
    q2 = new THREE.Quaternion(),
    off = new THREE.Vector3();
  for (let i = 0; i < floor.count; i++) {
    const x = F[i * 5],
      z = F[i * 5 + 1],
      ry = F[i * 5 + 2],
      po = F[i * 5 + 3],
      ri = F[i * 5 + 4];
    const b = (ph + po) % 1,
      lift = pause ? 0.15 + Math.abs(Math.sin((ph + po) * PI * 2)) * 0.25 : k ? (1 - b) * (1 - b) * 0.32 : 0,
      sway = k ? 0 : Math.sin((ph * 0.5 + po) * 2 * PI) * 0.12;
    q.setFromAxisAngle(up, ry);
    e.set(0, ry, sway);
    q2.setFromEuler(e);
    m.compose(v.set(x, 0.75 + lift, z), q2, one);
    floor.setMatrixAt(i, m);
    m.compose(v.set(x - Math.cos(ry) * sway * 0.45, 1.3 + lift, z + Math.sin(ry) * sway * 0.45), q, one);
    FH.setMatrixAt(i, m);
    if (ri >= 0) {
      const wv = k || pause ? Math.sin((ph + po) * PI * 2) * 0.25 : Math.sin((ph * 0.5 + po) * PI * 2) * 0.4;
      for (const s of [-1, 1]) {
        const tilt = s * 0.3 + wv;
        e.set(0, ry, -tilt);
        q2.setFromEuler(e);
        off.set(s * 0.2 + Math.sin(tilt) * 0.3, 1.36 + lift, 0).applyAxisAngle(up, ry);
        m.compose(v.set(x + off.x, off.y, z + off.z), q2, one);
        FA.setMatrixAt(ri * 2 + (s > 0 ? 1 : 0), m);
        if (s > 0) {
          off.set(0.2 + Math.sin(tilt) * 0.62, 1.68 + lift, 0).applyAxisAngle(up, ry);
          m.compose(v.set(x + off.x, off.y, z + off.z), q2, one);
          ST.setMatrixAt(ri, m);
        }
      }
    }
  }
  floor.instanceMatrix.needsUpdate = FH.instanceMatrix.needsUpdate = true;
  FA.instanceMatrix.needsUpdate = ST.instanceMatrix.needsUpdate = true;
}
/* mur DEL derrière la scène et bandeau du tableau central */
function drawArenaLed(song, chorus) {
  const L = ARENA.led,
    A = ARTISTS[Math.max(0, ARENA.artI)];
  if (!L) return;
  const g = L.cv.getContext('2d'),
    t = PV.t,
    hue = (t * 40 + song * 120) % 360;
  const gr = g.createLinearGradient(0, 0, 512, 210);
  gr.addColorStop(0, `hsl(${hue},90%,${chorus ? 45 : 25}%)`);
  gr.addColorStop(1, `hsl(${(hue + 80) % 360},90%,${chorus ? 35 : 15}%)`);
  g.fillStyle = gr;
  g.fillRect(0, 0, 512, 210);
  g.fillStyle = 'rgba(255,255,255,.85)';
  for (let i = 0; i < (chorus ? 40 : 16); i++) {
    const x = (hsh(i) * 512 + t * 30 * (hsh(i + 5) - 0.5)) % 512,
      y = hsh(i + 9) * 210,
      r = 1 + hsh(i + 2) * 2.5 * (chorus ? 1 + Math.sin(t * 8 + i) * 0.5 : 1);
    g.beginPath();
    g.arc((x + 512) % 512, y, r, 0, 2 * PI);
    g.fill();
  }
  g.textAlign = 'center';
  g.font = 'bold 64px "Lilita One", sans-serif';
  g.fillStyle = '#ffffff';
  g.shadowColor = A.css;
  g.shadowBlur = 18;
  {
    const T = A.n.toUpperCase();
    g.font = 'bold ' + Math.min(64, Math.floor(900 / T.length)) + 'px "Lilita One", sans-serif';
    g.fillText(T, 256, 105);
  }
  g.shadowBlur = 0;
  g.font = '28px sans-serif';
  g.fillText('« ' + A.songs[song] + ' »', 256, 150);
  L.t.needsUpdate = true;
  const B = ARENA.ring;
  if (!B) return;
  const b = B.cv.getContext('2d');
  b.fillStyle = '#05060a';
  b.fillRect(0, 0, 1024, 96);
  b.font = 'bold 56px sans-serif';
  b.fillStyle = chorus ? A.css : '#ffffff';
  b.textBaseline = 'middle';
  const msg = `♪ ${A.songs[song].toUpperCase()} · ${A.n.toUpperCase()} · ${A.tour} · ARÉNA PETITEVILLE · `,
    w = b.measureText(msg).width,
    x0 = -((t * 120) % w);
  b.textAlign = 'left';
  b.fillText(msg, x0, 50);
  b.fillText(msg, x0 + w, 50);
  B.t.needsUpdate = true;
}
/* chanteuse, danseurs, groupe, vendeurs (aussi appelé au build : sinon ils restent à l'origine) */
function updateArenaPeople(dt) {
  const { cx, cz } = ARENA,
    S = showState(),
    beat = S.ph,
    t = PV.t;
  if (S.art !== ARENA.artI) setArtist(S.art);
  /* musiciens d'avant-scène (groupes) : bougent la tête et grattent au rythme */
  for (const f of ARENA.front) {
    const g = f.g,
      { arms, legs } = g.userData,
      s = Math.sin(beat * 2 * PI + f.k * PI);
    g.position.set(
      cx + f.x + Math.sin(S.sc * 0.4 + f.k * 2) * 0.8,
      1.5 + (S.chorus ? Math.abs(s) * 0.12 : 0),
      cz + STG,
    );
    g.rotation.y = f.x < 0 ? 0.35 : -0.35;
    arms[1].rotation.x = -0.8 + Math.sin(beat * 4 * PI) * 0.25;
    arms[0].rotation.x = -1.2;
    legs[0].rotation.x = s * 0.2;
    legs[1].rotation.x = -s * 0.2;
  }
  /* la chanteuse parcourt l'avant-scène et descend l'avancée au refrain */
  {
    const g = ARENA.singer,
      { arms, legs } = g.userData;
    const cyc = (S.sc % 36) / 36;
    let x, z;
    x = Math.sin(cyc * 2 * PI * 2) * 6;
    z = STG + 1.8;
    if (S.chorus) {
      const u = Math.sin(((S.sb - 8 + beat) / 8) * PI);
      x *= 1 - Math.min(1, u * 4);
      z += u * 9.5;
    }
    g.position.set(cx + x, 1.5 + Math.abs(Math.sin(beat * PI)) * 0.05, cz + z);
    g.rotation.y = Math.sin(S.sc * 0.7) * 0.5 + (S.pause ? Math.sin(t * 2) * 0.8 : 0);
    arms[1].rotation.set(-2.5, 0, 0.25);
    if (arms[1].userData.fore) arms[1].userData.fore.rotation.x = -1.2;
    arms[0].rotation.set(S.chorus || S.pause ? -2.6 + Math.sin(beat * 2 * PI) * 0.3 : -0.4, 0, -0.3);
    legs[0].rotation.x = Math.sin(beat * 2 * PI) * 0.25;
    legs[1].rotation.x = -Math.sin(beat * 2 * PI) * 0.25;
  }
  for (const d of ARENA.dancers) {
    const g = d.g,
      { arms, legs } = g.userData,
      s = Math.sin(beat * 2 * PI + (d.k % 2) * PI);
    g.position.set(cx + d.x + s * 0.3, 1.5 + (S.chorus ? Math.abs(s) * 0.15 : 0), cz + STG - 1.2);
    g.rotation.y = S.chorus ? Math.sin(S.sc * 0.9) * 0.6 : s * 0.3;
    arms[0].rotation.set(S.chorus ? -2.8 : -1.2 + s * 0.8, 0, -0.3);
    arms[1].rotation.set(S.chorus ? -2.8 : -1.2 - s * 0.8, 0, 0.3);
    legs[0].rotation.x = s * 0.4;
    legs[1].rotation.x = -s * 0.4;
  }
  for (const b of ARENA.band) {
    const g = b.g,
      { arms, legs } = g.userData;
    g.position.set(cx + b.x, b.y, cz + b.z);
    if (b.kind === 'drum') {
      legs.forEach(l => (l.rotation.x = -PI / 2));
      arms[0].rotation.x = -1 + Math.max(0, Math.sin(beat * 4 * PI)) * 0.6;
      arms[1].rotation.x = -1 + Math.max(0, Math.sin(beat * 4 * PI + PI)) * 0.6;
    } else if (b.kind === 'keys') {
      arms[0].rotation.x = -1.1 + Math.sin(t * 11) * 0.08;
      arms[1].rotation.x = -1.1 + Math.cos(t * 9) * 0.08;
    } else {
      g.rotation.y = -0.3;
      arms[1].rotation.x = -0.8 + Math.sin(beat * 4 * PI) * 0.25;
      arms[0].rotation.x = -1.2;
    }
  }
  /* vendeurs de bière : marchent dans l'allée de leur rangée, viennent quand on les appelle */
  const { r0, secs } = ARENA;
  for (const v of ARENA.vendors) {
    const r = r0 + v.row + 0.2,
      [a0, a1] = secs[v.s];
    let moving = true;
    if (ARENA.call === v && ARENA.seat && ARENA.seat.mode === 'stands') {
      const d = 40 * ARAD - v.a;
      if (Math.abs(d) * r < 0.9) {
        moving = false;
        ARENA.call = null;
        arenaFood('Vendeur de bière');
        toast('Vendeur : « Une bonne bière froide? »');
      } else v.dir = Math.sign(d);
      v.a += (v.dir * v.sp * 1.8 * dt) / r;
    } else {
      v.a += (v.dir * v.sp * dt) / r;
      if (v.a > a1 * ARAD - 0.04) v.dir = -1;
      if (v.a < a0 * ARAD + 0.04) v.dir = 1;
    }
    v.a = Math.max(a0 * ARAD + 0.03, Math.min(a1 * ARAD - 0.03, v.a));
    const [x, z] = ap(v.a, r);
    v.g.position.set(x, arRowY(v.row), z);
    v.g.rotation.y = faceStg(x, z) + (v.dir > 0 ? PI / 2 : -PI / 2);
    if (moving) walkAnim(v.g, PV.t * 6 + v.row, 0.4);
  }
  /* projecteurs : balayent la scène et la foule */
  for (const c of ARENA.cones) {
    const k = c.k,
      sp = S.chorus ? 1.6 : 0.7;
    if (c.over) {
      c.pv.rotation.z = Math.sin(t * sp + k) * 0.7;
      c.pv.rotation.x = Math.cos(t * sp * 0.8 + k) * 0.5;
    } else {
      c.pv.rotation.z = Math.sin(t * sp * 1.3 + k * 1.1) * 0.35;
      c.pv.rotation.x = -0.35 + Math.cos(t * sp + k) * 0.2;
    }
  }
}
/* musique du spectacle : programmée une mesure à l'avance sur l'horloge audio */
function scheduleBar(bar, when, vol) {
  const sb = ((bar % 18) + 18) % 18,
    song = ((Math.floor(bar / 18) % 3) + 3) % 3,
    A = artAt(bar),
    key = A.key + KEYS[song] - (A.key > 6 ? 12 : 0),
    P = PROGS[(A.prog + song) % PROGS.length],
    mi = (sb + A.mel + song) % 4;
  if (sb >= 16) {
    if (sb === 16) {
      noise(3.4, 900, 0.16 * vol, when);
      noise(3, 1700, 0.09 * vol, when + 0.2);
      tone(2300, 0.35, when + 0.4, 'sine', 0.03 * vol);
      tone(2600, 0.5, when + 0.8, 'sine', 0.03 * vol);
    }
    return;
  }
  const ch = sb >= 8,
    c = P[sb % 4];
  for (let b = 0; b < 4; b++) {
    const w = when + b * 0.5;
    tone(58, 0.16, w, 'sine', 0.32 * vol);
    if (b % 2) noise(0.14, 1800, (A.rock ? 0.22 : 0.16) * vol, w);
    if (A.rock && b === 2) tone(58, 0.16, w + 0.25, 'sine', 0.25 * vol);
    noise(0.03, 8000, 0.035 * vol, w);
    noise(0.03, 8000, 0.025 * vol, w + 0.25);
    const bs = nf(key + c[0] - 24);
    tone(bs, 0.22, w, 'triangle', 0.13 * vol);
    if (ch) tone(bs, 0.2, w + 0.25, 'triangle', 0.1 * vol);
  }
  for (const s of c) tone(nf(key + s), 1.9, when, ch ? 'triangle' : 'sine', 0.03 * vol);
  for (const [o, s, d] of (ch ? CHORUS : VERSE)[mi]) {
    tone(nf(key + s + A.oct), d * 0.5 * 0.95, when + o * 0.5, A.lead, (A.lead === 'sine' ? 0.05 : 0.035) * vol);
    if (ch) tone(nf(key + s + 12), d * 0.5 * 0.9, when + o * 0.5, 'sine', 0.02 * vol);
  }
}
export function updateArena(dt) {
  const { cx, cz, R } = ARENA,
    p = PV.player.position;
  if (ARENA.seat && !(PV.pose && PV.pose.extra === 'arena')) leaveArenaSeat();
  const d = PV.inside >= 0 ? 999 : Math.hypot(p.x - cx, p.z - cz);
  const inA = !!ARENA.seat || d < R - 0.2;
  ARENA.inA = inA;
  /* ambiance de salle de spectacle : on baisse le soleil à l'intérieur */
  if (inA !== ARENA.dim) {
    ARENA.dim = inA;
    sun.intensity = inA ? 0.45 : 2.5;
    if (ARENA.hemi) ARENA.hemi.intensity = inA ? 0.2 : 0.35;
  }
  if (d > 150) {
    ARENA.aud = false;
    return;
  }
  /* musique (seulement si l'audio est déverrouillé) */
  const vol = inA ? 1 : Math.max(0, 1 - (d - R) / 45) * 0.25;
  if (AC && AC.state === 'running' && vol > 0.02) {
    if (!ARENA.aud) {
      ARENA.aud = true;
      const bar = Math.floor(PV.t / 2);
      ARENA.t0 = AC.currentTime + 0.1 - bar * 2;
      ARENA.nextBar = bar;
    }
    while (ARENA.t0 + ARENA.nextBar * 2 < AC.currentTime + 0.4) {
      const w = ARENA.t0 + ARENA.nextBar * 2 - AC.currentTime;
      if (w > -0.05) scheduleBar(ARENA.nextBar, Math.max(0.05, w), vol);
      ARENA.nextBar++;
    }
  } else ARENA.aud = false;
  if (ARENA.seat) {
    ARENA.lookYaw += Math.atan2(Math.sin(PV.camYaw - ARENA.lastYaw), Math.cos(PV.camYaw - ARENA.lastYaw));
    ARENA.lookYaw -= (PV.JOYX || 0) * dt * 1.5;
    ARENA.lookPitch -= (PV.JOYY || 0) * dt * 0.9;
    ARENA.lastYaw = PV.camYaw;
    ARENA.lookYaw = Math.max(-2.6, Math.min(2.6, ARENA.lookYaw));
    ARENA.lookPitch = Math.max(-0.6, Math.min(0.8, ARENA.lookPitch));
  }
  if (d > 110 && !ARENA.seat) return;
  const S = showState();
  const A = ARTISTS[S.art];
  if (inA && S.song !== ARENA.lastSong && S.sb < 2)
    toast(
      (S.song === 0 ? 'Sur scène : ' + A.n + ' (' + A.kind + ') · ' : '♪ ' + A.n + ' · ') +
        '« ' +
        A.songs[S.song] +
        ' »',
    );
  if (inA && S.sb === 16 && ARENA.lastSb !== 16)
    toast(A.n + (S.song === 2 ? ' : « Merci Petiteville! Bonne soirée! »' : ' : « Merci Petiteville! Je vous aime! »'));
  ARENA.lastSong = S.song;
  ARENA.lastSb = S.sb;
  updateArenaPeople(dt);
  /* le joueur danse aussi */
  if (ARENA.seat) {
    const { arms } = PV.player.userData;
    /* vue « mes yeux » : on cache son propre corps (sinon sa tête et ses bras bouchent la vue) */
    PV.player.visible = ARENA.view !== 0;
    if (ARENA.seat.mode === 'floor') p.y = S.chorus ? (1 - S.ph) * (1 - S.ph) * 0.3 : 0;
    if (ARENA.arms) {
      arms[0].rotation.x = -2.8 + Math.sin(S.ph * 2 * PI) * 0.25;
      arms[1].rotation.x = -2.8 - Math.sin(S.ph * 2 * PI) * 0.25;
    } else if (ARENA.seat.mode !== 'floor') arms.forEach(l => (l.rotation.x = -0.3));
    else arms.forEach(l => (l.rotation.x = 0));
    if (ARENA.seat.mode === 'stands' && PV.t > ARENA.shoutT) {
      ARENA.shoutT = PV.t + 16;
      toast(['Vendeur : « Bière! Bière froide! »', 'Vendeur : « Qui veut une bière? »'][Math.floor(PV.t) % 2]);
    }
  }
  ARENA.fanT -= dt;
  if (ARENA.fanT <= 0) {
    /* 30 fois/s dans l'aréna (avant : à chaque image) : ~10 000 matrices renvoyées au GPU à chaque fois,
       coûteux sur iPhone (26 déc. 2026) ; mouvement en rythme toujours fluide à 30 i/s */
    ARENA.fanT = inA ? 1 / 30 : 0.1;
    placeArenaFans(S.chorus ? 1 : 0, S.ph, S.pause);
  }
  if (!inA) return;
  ARENA.ledT -= dt;
  if (ARENA.ledT <= 0) {
    ARENA.ledT = 0.12;
    drawArenaLed(S.song, S.chorus);
  }
  /* télé en direct de la chanteuse sur les écrans (masqués pendant leur propre rendu) */
  ARENA.tvT -= dt;
  if (ARENA.tvT > 0) return;
  ARENA.tvT = 0.15;
  const sp = ARENA.singer.position,
    cam = ARENA.cam,
    k = Math.sin(PV.t * 0.25);
  cam.position.set(sp.x + k * 2, sp.y + 1.75, sp.z + 4.2);
  cam.lookAt(sp.x, sp.y + 1.45, sp.z);
  const old = renderer.getRenderTarget();
  ARENA.live.forEach(m => (m.visible = false));
  renderer.setRenderTarget(ARENA.rt);
  renderNear(cam, 90); /* la caméra filme la scène : rien de loin n'est visible */
  renderer.setRenderTarget(old);
  ARENA.live.forEach(m => (m.visible = true));
}
