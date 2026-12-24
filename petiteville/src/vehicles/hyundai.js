import * as THREE from 'three';
import { gc } from '../characters.js';
import { M, chrome, emit } from '../core/textures.js';
import { CARS } from './car.js';

/* ---------- gamme Hyundai du concessionnaire Cassy Auto ----------
   Chaque modèle = un type de CARS (profil de carrosserie propre) + des détails de marque (`decoHyundai`) :
   signature lumineuse (barre DEL, pixels des IONIQ, « H » du Santa Fe), logo, plaque, bande rouge des N.
   Prix du jeu = prix réel / 100 (environ). `ch` = puissance, `km` = autonomie électrique. */
export const HY_MODELS = [
  { k: 'hy_venue', n: 'Venue', cat: 'VUS urbain', price: 229, ch: 121, max: 22, acc: 10 },
  { k: 'hy_elantra', n: 'Elantra', cat: 'Berline compacte', price: 239, ch: 147, max: 24, acc: 11 },
  { k: 'hy_elantran', n: 'Elantra N', cat: 'Berline sport', price: 389, ch: 276, max: 33, acc: 17 },
  { k: 'hy_sonata', n: 'Sonata', cat: 'Berline intermédiaire', price: 339, ch: 191, max: 25, acc: 12 },
  { k: 'hy_kona', n: 'Kona', cat: 'VUS sous-compact', price: 289, ch: 147, max: 23, acc: 11 },
  { k: 'hy_konaev', n: 'Kona électrique', cat: 'VUS électrique', price: 459, ch: 201, km: 420, max: 25, acc: 14 },
  { k: 'hy_tucson', n: 'Tucson', cat: 'VUS compact', price: 339, ch: 187, max: 24, acc: 11 },
  { k: 'hy_santafe', n: 'Santa Fe', cat: 'VUS intermédiaire', price: 409, ch: 277, max: 25, acc: 12 },
  { k: 'hy_palisade', n: 'Palisade', cat: 'Grand VUS 8 places', price: 539, ch: 287, max: 24, acc: 11 },
  { k: 'hy_santacruz', n: 'Santa Cruz', cat: 'Camionnette', price: 389, ch: 281, max: 23, acc: 11 },
  { k: 'hy_ioniq5', n: 'IONIQ 5', cat: 'Multisegment électrique', price: 509, ch: 320, km: 470, max: 28, acc: 16 },
  {
    k: 'hy_ioniq5n',
    n: 'IONIQ 5 N',
    cat: 'Électrique haute performance',
    price: 799,
    ch: 641,
    km: 357,
    max: 37,
    acc: 21,
  },
  { k: 'hy_ioniq6', n: 'IONIQ 6', cat: 'Berline électrique', price: 549, ch: 320, km: 509, max: 29, acc: 16 },
  { k: 'hy_ioniq9', n: 'IONIQ 9', cat: 'Grand VUS électrique', price: 699, ch: 422, km: 497, max: 27, acc: 15 },
  { k: 'hy_nexo', n: 'NEXO', cat: 'VUS à hydrogène', price: 749, ch: 255, km: 700, h2: true, max: 24, acc: 13 },
];
/* couleurs du catalogue */
export const HY_COLORS = [
  ['Blanc Atlas', 0xf2f2ef],
  ['Noir Abysse', 0x15171c],
  ['Gris Ecotronic', 0x80878e],
  ['Bleu Intensité', 0x1d4fa0],
  ['Rouge Ultime', 0xa3121c],
  ['Vert Gravité', 0x46584a],
  ['Bleu Performance', 0x3f7fc4],
  ['Sable Doré', 0xc7b38a],
];

/* profils [x avant/arrière, y] (même convention que CARS.berline) */
const HY_SHAPES = {
  hy_venue: {
    L: 4.04,
    W: 1.77,
    wr: 0.38,
    wz: 1.26,
    light: 'std',
    top: [
      [2.0, 0.55],
      [2.04, 0.95],
      [1.15, 1.08],
      [-1.85, 1.1],
      [-2.0, 1.0],
      [-2.02, 0.55],
    ],
    cab: [
      [1.15, 1.05],
      [0.6, 1.6],
      [-1.75, 1.6],
      [-1.9, 1.07],
    ],
  },
  hy_elantra: {
    L: 4.7,
    W: 1.83,
    wr: 0.36,
    wz: 1.36,
    light: 'bar',
    top: [
      [2.34, 0.5],
      [2.4, 0.74],
      [2.2, 0.92],
      [1.0, 1.02],
      [-1.75, 1.06],
      [-2.3, 1.0],
      [-2.4, 0.74],
      [-2.34, 0.5],
    ],
    cab: [
      [1.02, 0.98],
      [0.15, 1.42],
      [-1.05, 1.44],
      [-2.0, 1.02],
    ],
  },
  hy_sonata: {
    L: 4.92,
    W: 1.86,
    wr: 0.37,
    wz: 1.42,
    light: 'bar',
    top: [
      [2.44, 0.5],
      [2.5, 0.74],
      [2.28, 0.92],
      [1.1, 1.02],
      [-1.85, 1.06],
      [-2.42, 1.0],
      [-2.5, 0.74],
      [-2.44, 0.5],
    ],
    cab: [
      [1.12, 0.98],
      [0.1, 1.46],
      [-1.2, 1.47],
      [-2.2, 1.03],
    ],
  },
  hy_kona: {
    L: 4.35,
    W: 1.83,
    wr: 0.39,
    wz: 1.33,
    light: 'bar',
    top: [
      [2.17, 0.58],
      [2.22, 0.92],
      [1.2, 1.05],
      [-1.95, 1.1],
      [-2.17, 0.98],
      [-2.2, 0.58],
    ],
    cab: [
      [1.2, 1.02],
      [0.5, 1.56],
      [-1.6, 1.55],
      [-2.0, 1.08],
    ],
  },
  hy_tucson: {
    L: 4.63,
    W: 1.87,
    wr: 0.4,
    wz: 1.38,
    light: 'bar',
    top: [
      [2.3, 0.6],
      [2.34, 0.98],
      [1.3, 1.1],
      [-2.1, 1.14],
      [-2.3, 1.02],
      [-2.32, 0.6],
    ],
    cab: [
      [1.3, 1.07],
      [0.55, 1.68],
      [-1.75, 1.68],
      [-2.15, 1.12],
    ],
  },
  hy_santafe: {
    L: 4.83,
    W: 1.9,
    wr: 0.41,
    wz: 1.41,
    light: 'h',
    top: [
      [2.4, 0.62],
      [2.44, 1.08],
      [1.45, 1.15],
      [-2.38, 1.17],
      [-2.42, 0.62],
    ],
    cab: [
      [1.45, 1.12],
      [0.85, 1.78],
      [-2.3, 1.8],
      [-2.36, 1.14],
    ],
  },
  hy_palisade: {
    L: 5.06,
    W: 1.98,
    wr: 0.42,
    wz: 1.45,
    light: 'std',
    grille: true,
    top: [
      [2.5, 0.62],
      [2.55, 1.12],
      [1.55, 1.2],
      [-2.45, 1.22],
      [-2.53, 0.62],
    ],
    cab: [
      [1.55, 1.17],
      [0.9, 1.82],
      [-2.25, 1.83],
      [-2.42, 1.2],
    ],
  },
  hy_santacruz: {
    L: 4.97,
    W: 1.9,
    wr: 0.41,
    wz: 1.52,
    light: 'bar',
    truck: true,
    top: [
      [2.48, 0.6],
      [2.52, 1.0],
      [1.4, 1.1],
      [-2.45, 1.12],
      [-2.5, 0.6],
    ],
    cab: [
      [1.4, 1.07],
      [0.75, 1.66],
      [-0.6, 1.66],
      [-0.85, 1.1],
    ],
  },
  hy_ioniq5: {
    L: 4.65,
    W: 1.89,
    wr: 0.4,
    wz: 1.5,
    light: 'pixel',
    top: [
      [2.32, 0.55],
      [2.36, 0.88],
      [1.4, 1.02],
      [-2.15, 1.08],
      [-2.32, 1.0],
      [-2.34, 0.55],
    ],
    cab: [
      [1.4, 0.99],
      [0.65, 1.58],
      [-1.95, 1.6],
      [-2.2, 1.05],
    ],
  },
  hy_ioniq6: {
    L: 4.86,
    W: 1.88,
    wr: 0.38,
    wz: 1.5,
    light: 'pixel',
    duck: true,
    top: [
      [2.43, 0.46],
      [2.47, 0.7],
      [2.2, 0.85],
      [0.9, 0.98],
      [-1.9, 1.02],
      [-2.4, 0.92],
      [-2.47, 0.68],
      [-2.43, 0.46],
    ],
    cab: [
      [0.92, 0.95],
      [-0.1, 1.45],
      [-0.9, 1.48],
      [-2.15, 0.98],
    ],
  },
  hy_ioniq9: {
    L: 5.06,
    W: 1.98,
    wr: 0.42,
    wz: 1.6,
    light: 'pixel',
    top: [
      [2.53, 0.6],
      [2.57, 1.0],
      [1.6, 1.14],
      [-2.4, 1.18],
      [-2.55, 1.05],
      [-2.56, 0.6],
    ],
    cab: [
      [1.6, 1.11],
      [0.8, 1.76],
      [-2.1, 1.78],
      [-2.45, 1.16],
    ],
  },
  hy_nexo: {
    L: 4.75,
    W: 1.86,
    wr: 0.4,
    wz: 1.45,
    light: 'bar',
    top: [
      [2.37, 0.6],
      [2.4, 1.02],
      [1.4, 1.12],
      [-2.33, 1.15],
      [-2.38, 0.6],
    ],
    cab: [
      [1.4, 1.09],
      [0.75, 1.7],
      [-2.15, 1.72],
      [-2.3, 1.12],
    ],
  },
};

/* logo, plaque et textures partagés (une seule texture pour toute la gamme) */
let badgeM = null,
  plateM = null;
function hyTex(w, h, draw) {
  const cv = document.createElement('canvas');
  cv.width = w;
  cv.height = h;
  draw(cv.getContext('2d'));
  const t = new THREE.CanvasTexture(cv);
  t.encoding = THREE.sRGBEncoding;
  return t;
}
function badgeMat() {
  return (badgeM ||= new THREE.MeshStandardMaterial({
    map: hyTex(128, 64, g => {
      g.fillStyle = '#c9ced3';
      g.beginPath();
      g.ellipse(64, 32, 62, 30, 0, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = '#0b2a55';
      g.beginPath();
      g.ellipse(64, 32, 54, 24, 0, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = '#e6e9ec';
      g.font = 'italic bold 44px sans-serif';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText('H', 64, 34);
    }),
    roughness: 0.3,
    metalness: 0.6,
    transparent: true,
  }));
}
function plateMat() {
  return (plateM ||= new THREE.MeshStandardMaterial({
    map: hyTex(128, 64, g => {
      g.fillStyle = '#ffffff';
      g.fillRect(0, 0, 128, 64);
      g.fillStyle = '#1d4fa0';
      g.font = 'bold 13px sans-serif';
      g.textAlign = 'center';
      g.fillText('Québec', 64, 15);
      g.font = 'bold 26px monospace';
      g.fillStyle = '#111';
      g.fillText('CASSY', 64, 44);
      g.font = 'bold 10px sans-serif';
      g.fillStyle = '#c62828';
      g.fillText('Je me souviens', 64, 59);
    }),
    roughness: 0.5,
  }));
}
/* détails Hyundai ajoutés par makeCar (S.deco) */
function decoHyundai(g, S, bodyMat, bx) {
  const fz = Math.max(...S.top.map(p => p[0])) + 0.11,
    rz = Math.min(...S.top.map(p => p[0])) - 0.11,
    ly = S.top[1][1] - 0.06,
    W = S.W,
    white = emit(0xf4f8ff),
    red = emit(0xd8121a);
  const plane = (w, h, m, x, y, z, ry = 0) => {
    const o = new THREE.Mesh(
      gc('hyp' + w + 'x' + h, () => new THREE.PlaneGeometry(w, h)),
      m,
    );
    o.position.set(x, y, z);
    o.rotation.y = ry;
    g.add(o);
    return o;
  };
  /* logo avant et arrière, plaque arrière */
  plane(0.26, 0.13, badgeMat(), 0, ly - 0.02, fz + 0.035);
  plane(0.24, 0.12, badgeMat(), 0, ly + 0.08, rz - 0.035, Math.PI);
  plane(0.46, 0.23, plateMat(), 0, ly - 0.3, rz - 0.035, Math.PI);
  /* signature lumineuse */
  if (S.light === 'bar') {
    bx(W - 0.35, 0.035, 0.03, white, 0, ly + 0.12, fz + 0.01);
    bx(W - 0.3, 0.05, 0.03, red, 0, ly + 0.02, rz - 0.01);
  } else if (S.light === 'pixel') {
    /* « pixels paramétriques » des IONIQ : petits carrés */
    for (const sx of [-1, 1])
      for (let i = 0; i < 4; i++)
        for (let j = 0; j < 2; j++) {
          bx(0.06, 0.06, 0.03, white, sx * (W / 2 - 0.34 - i * 0.08), ly + 0.06 - j * 0.08, fz + 0.012);
          bx(0.06, 0.06, 0.03, red, sx * (W / 2 - 0.32 - i * 0.08), ly + 0.06 - j * 0.08, rz - 0.012);
        }
    bx(W - 0.5, 0.025, 0.03, red, 0, ly + 0.14, rz - 0.01);
  } else if (S.light === 'h') {
    /* phares en « H » du Santa Fe */
    for (const sx of [-1, 1]) {
      const x = sx * (W / 2 - 0.3);
      bx(0.04, 0.3, 0.03, white, x - 0.12, ly, fz + 0.012);
      bx(0.04, 0.3, 0.03, white, x + 0.12, ly, fz + 0.012);
      bx(0.24, 0.04, 0.03, white, x, ly + 0.02, fz + 0.012);
      bx(0.04, 0.3, 0.03, red, x - 0.1, ly, rz - 0.012);
      bx(0.04, 0.3, 0.03, red, x + 0.1, ly, rz - 0.012);
      bx(0.2, 0.04, 0.03, red, x, ly + 0.02, rz - 0.012);
    }
    bx(W - 0.4, 0.02, 0.03, white, 0, ly + 0.2, fz + 0.01);
  }
  /* grande calandre (Palisade) */
  if (S.grille) {
    bx(1.3, 0.42, 0.03, M(0x16181b, 0.4, 0.6), 0, ly - 0.2, fz + 0.005);
    for (let i = 0; i < 5; i++) bx(1.26, 0.015, 0.035, chrome, 0, ly - 0.38 + i * 0.09, fz + 0.012);
  }
  /* versions N : bande rouge, aileron, freins rouges */
  if (S.isN) {
    for (const sx of [-1, 1]) bx(0.02, 0.05, S.L * 0.7, emit(0xe0102a), sx * (W / 2 + 0.005), 0.42, 0);
    const top = Math.max(...S.top.map(p => p[1]));
    bx(W - 0.3, 0.05, 0.36, bodyMat, 0, top + 0.12, rz + 0.3);
    for (const sx of [-0.6, 0.6]) bx(0.05, 0.14, 0.1, M(0x111111), sx, top, rz + 0.32);
  }
  /* aileron « queue de canard » de l'IONIQ 6 */
  if (S.duck) bx(W - 0.4, 0.04, 0.3, bodyMat, 0, S.top[S.top.length - 3][1] + 0.02, rz + 0.25);
  /* caisse de la Santa Cruz : parois et fond noir */
  if (S.truck) {
    const top = S.top[3][1];
    bx(W - 0.34, 0.02, 1.45, M(0x1c1c1c, 0.9), 0, top + 0.01, -1.67);
    for (const sx of [-1, 1]) bx(0.08, 0.22, 1.5, bodyMat, sx * (W / 2 - 0.16), top + 0.1, -1.67);
    bx(W - 0.3, 0.22, 0.08, bodyMat, 0, top + 0.1, -2.42);
  }
  /* bouchon de recharge (électrique) ou d'hydrogène, à l'arrière droit */
  if (S.ev || S.h2) bx(0.02, 0.14, 0.18, emit(S.h2 ? 0x4fc3f7 : 0x69f0ae), -(W / 2 + 0.01), ly + 0.1, rz + 0.7);
}

/* enregistre les types dans CARS (appelé une seule fois, avant de créer les autos du concessionnaire) */
export function hyundaiCars() {
  if (CARS.hy_venue) return;
  for (const m of HY_MODELS) {
    const base =
      m.k === 'hy_elantran' ? 'hy_elantra' : m.k === 'hy_konaev' ? 'hy_kona' : m.k === 'hy_ioniq5n' ? 'hy_ioniq5' : m.k;
    const S = HY_SHAPES[base];
    CARS[m.k] = {
      ...S,
      n: 'Hyundai ' + m.n,
      max: m.max,
      acc: m.acc,
      ev: !!m.km && !m.h2,
      h2: !!m.h2,
      isN: m.k === 'hy_elantran' || m.k === 'hy_ioniq5n',
      deco: decoHyundai,
    };
  }
}
