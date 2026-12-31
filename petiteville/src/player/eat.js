import * as THREE from 'three';
import { PV } from '../core/state.js';
import { crunch, noise, sizzle, tone } from '../audio.js';
import { gc } from '../characters.js';
import { $, PI, scene } from '../core/engine.js';
import { M, chrome } from '../core/textures.js';
import { panel } from '../places/casino.js';
import { toutouItem } from '../places/fantasia.js';
import { ripples } from './swim.js';
import { toast } from '../ui/hud.js';
import { closeMenu } from '../ui/menus.js';

export let DRINK, _qa, _qb;

/* ---------- objets tenus et manger ---------- */
export let polLights = [];
export let fxs = { speed: 1, until: 0, label: '' };
export const crumbs = [];
export function makeItem(k) {
  if (typeof DISH !== 'undefined' && DISH[k]) return makeDish(k);
  if (k.startsWith('toutou_')) return toutouItem(k.slice(7));
  const g = new THREE.Group();
  const add = (geo, c, x, y, z, r = 0.6) => {
    const m = new THREE.Mesh(geo, typeof c === 'number' ? M(c, r) : c);
    m.position.set(x, y, z);
    m.castShadow = true;
    g.add(m);
    return m;
  };
  if (k === 'pizza') {
    const sh = new THREE.Shape();
    sh.moveTo(-0.15, 0);
    sh.lineTo(0.15, 0);
    sh.lineTo(0, 0.34);
    sh.closePath();
    add(new THREE.ExtrudeGeometry(sh, { depth: 0.025, bevelEnabled: false }), 0xe3b05c, 0, 0, 0);
    add(new THREE.ExtrudeGeometry(sh, { depth: 0.012, bevelEnabled: false }), 0xffcf3f, 0, 0.02, 0.022).scale.set(
      0.88,
      0.9,
      1,
    );
    add(new THREE.BoxGeometry(0.32, 0.05, 0.045), 0xc98a3a, 0, 0, 0.015);
    for (const [x, y] of [
      [-0.05, 0.08],
      [0.05, 0.11],
      [0, 0.2],
    ])
      add(new THREE.CylinderGeometry(0.032, 0.032, 0.012, 12).rotateX(PI / 2), 0xb3261e, x, y, 0.038);
    g.rotation.x = -PI / 2.4;
  } else if (k === 'slush') {
    add(
      new THREE.CylinderGeometry(0.075, 0.055, 0.22, 16),
      new THREE.MeshStandardMaterial({ color: 0x2f7bff, roughness: 0.25, emissive: 0x0a2a66 }),
      0,
      0.1,
      0,
    );
    add(new THREE.SphereGeometry(0.076, 16, 8, 0, PI * 2, 0, PI / 2), 0xdbeeff, 0, 0.21, 0);
    add(new THREE.CylinderGeometry(0.01, 0.01, 0.22, 6), 0xe0242c, 0.02, 0.3, 0).rotation.z = -0.2;
  } else if (k === 'cafe') {
    add(new THREE.CylinderGeometry(0.06, 0.047, 0.17, 16), 0xffffff, 0, 0.08, 0);
    add(new THREE.CylinderGeometry(0.0625, 0.055, 0.07, 16), 0x8b5a2b, 0, 0.07, 0, 0.9);
    add(new THREE.CylinderGeometry(0.064, 0.064, 0.025, 16), 0x2b2b2b, 0, 0.175, 0);
  } else if (k === 'apple') {
    add(new THREE.SphereGeometry(0.075, 16, 12), M(0xc8102e, 0.35), 0, 0.07, 0).scale.set(1, 0.92, 1);
    add(new THREE.CylinderGeometry(0.006, 0.008, 0.05, 6), 0x5a3a1a, 0, 0.15, 0);
    add(new THREE.SphereGeometry(0.025, 8, 6), 0x3c8d2f, 0.025, 0.15, 0).scale.set(1.4, 0.4, 0.8);
  } else if (k === 'chips') {
    add(new THREE.BoxGeometry(0.17, 0.22, 0.05), M(0xf2c22e, 0.4), 0, 0.11, 0);
    add(new THREE.BoxGeometry(0.172, 0.06, 0.052), 0xc81e1e, 0, 0.12, 0);
  } else if (k === 'popcorn') {
    for (let i = 0; i < 8; i++)
      add(
        new THREE.BoxGeometry(0.06, 0.22, 0.012),
        i % 2 ? 0xffffff : 0xd32f2f,
        Math.sin((i / 8) * PI * 2) * 0.07,
        0.11,
        Math.cos((i / 8) * PI * 2) * 0.07,
      ).rotation.y = (i / 8) * PI * 2;
    for (let i = 0; i < 12; i++)
      add(
        new THREE.SphereGeometry(0.028, 6, 4),
        0xfff3b0,
        (Math.random() - 0.5) * 0.1,
        0.22 + Math.random() * 0.05,
        (Math.random() - 0.5) * 0.1,
      );
  } else if (k === 'energy') {
    add(new THREE.CylinderGeometry(0.036, 0.036, 0.14, 16), M(0x1db954, 0.25, 0.7), 0, 0.07, 0);
    add(new THREE.CylinderGeometry(0.037, 0.037, 0.04, 16), M(0x111111, 0.3, 0.6), 0, 0.07, 0);
    add(new THREE.CylinderGeometry(0.03, 0.034, 0.012, 16), chrome, 0, 0.146, 0);
  } else if (k === 'soda') {
    add(new THREE.CylinderGeometry(0.07, 0.052, 0.2, 16), M(0xd7261e, 0.4), 0, 0.1, 0);
    add(new THREE.CylinderGeometry(0.071, 0.071, 0.02, 16), 0xffffff, 0, 0.205, 0);
    add(new THREE.CylinderGeometry(0.009, 0.009, 0.18, 6), 0xffffff, 0.02, 0.28, 0).rotation.z = -0.2;
  } else if (k === 'poutine') {
    add(new THREE.CylinderGeometry(0.12, 0.085, 0.08, 18), M(0xf4f1e8, 0.5), 0, 0.04, 0.04);
    for (let i = 0; i < 10; i++) {
      const f = add(
        new THREE.BoxGeometry(0.018, 0.018, 0.11),
        0xf2c14e,
        (Math.random() - 0.5) * 0.15,
        0.085,
        0.04 + (Math.random() - 0.5) * 0.12,
      );
      f.rotation.y = Math.random() * 3;
    }
    add(new THREE.SphereGeometry(0.09, 14, 8), M(0x6b3a17, 0.2), 0, 0.08, 0.04).scale.set(1, 0.3, 1);
    for (let i = 0; i < 6; i++)
      add(
        new THREE.SphereGeometry(0.016, 6, 5),
        0xf7f3e3,
        (Math.random() - 0.5) * 0.12,
        0.105,
        0.04 + (Math.random() - 0.5) * 0.1,
      );
  } else if (k === 'donut') {
    add(new THREE.TorusGeometry(0.065, 0.032, 10, 20), 0xc58a45, 0, 0.06, 0).rotation.x = PI / 2;
    const ic = add(new THREE.TorusGeometry(0.065, 0.026, 10, 20), M(0xf48fb1, 0.3), 0, 0.075, 0);
    ic.rotation.x = PI / 2;
  } else if (k === 'muffin') {
    add(new THREE.CylinderGeometry(0.055, 0.042, 0.065, 14), 0xd8cfc0, 0, 0.033, 0);
    add(new THREE.SphereGeometry(0.062, 14, 8), 0xa36a33, 0, 0.075, 0).scale.set(1, 0.7, 1);
    for (let i = 0; i < 5; i++)
      add(new THREE.SphereGeometry(0.01, 6, 4), 0x2b2a6b, Math.cos(i * 1.3) * 0.035, 0.105, Math.sin(i * 1.3) * 0.035);
  } else if (k === 'choco') {
    add(new THREE.CylinderGeometry(0.06, 0.047, 0.16, 16), 0xffffff, 0, 0.08, 0);
    add(new THREE.CylinderGeometry(0.0625, 0.055, 0.07, 16), 0x8e1e2a, 0, 0.07, 0);
    add(new THREE.SphereGeometry(0.055, 12, 8), 0xffffff, 0, 0.17, 0).scale.set(1, 0.6, 1);
  } else if (k === 'icecream') {
    add(new THREE.ConeGeometry(0.05, 0.16, 14).rotateX(PI), 0xd9a35a, 0, 0.08, 0);
    add(new THREE.SphereGeometry(0.055, 14, 10), 0xfff3d6, 0, 0.18, 0);
    add(new THREE.SphereGeometry(0.05, 14, 10), 0xf48fb1, 0, 0.26, 0);
  } else if (k === 'popsicle') {
    add(new THREE.BoxGeometry(0.07, 0.14, 0.035), M(0xc2185b, 0.3), 0, 0.15, 0);
    add(new THREE.BoxGeometry(0.015, 0.09, 0.008), 0xe0c08a, 0, 0.05, 0);
  } else if (k === 'hotdog') {
    add(new THREE.CapsuleGeometry(0.035, 0.16, 4, 10).rotateZ(PI / 2), 0xe0a960, 0, 0.05, 0.06);
    add(new THREE.CapsuleGeometry(0.022, 0.2, 4, 10).rotateZ(PI / 2), 0xa8432a, 0, 0.08, 0.06);
    add(new THREE.BoxGeometry(0.17, 0.008, 0.012), 0xf2c200, 0, 0.1, 0.06);
  } else if (k === 'guimauve') {
    /* guimauve dorée au bout d'un bâton (feu de camp) */
    add(new THREE.CylinderGeometry(0.008, 0.01, 0.3, 5), 0x8d6e63, 0, 0.0, 0);
    add(new THREE.CylinderGeometry(0.045, 0.045, 0.08, 8), 0xe0b46a, 0, 0.19, 0, 0.7);
  } else if (k === 'lemonade') {
    add(
      new THREE.CylinderGeometry(0.065, 0.05, 0.19, 16),
      new THREE.MeshStandardMaterial({ color: 0xfff176, roughness: 0.15, transparent: true, opacity: 0.85 }),
      0,
      0.095,
      0,
    );
    add(new THREE.CylinderGeometry(0.008, 0.008, 0.18, 6), 0x43a047, 0.02, 0.24, 0).rotation.z = -0.2;
  } else if (['pina', 'mojito', 'daiquiri', 'water'].includes(k)) {
    const lc = { pina: 0xfff3c4, mojito: 0xc5e8a7, daiquiri: 0xf06292, water: 0xe3f2fd }[k];
    add(
      new THREE.CylinderGeometry(0.065, 0.04, 0.2, 16),
      new THREE.MeshStandardMaterial({ color: 0xffffff, transparent: true, opacity: 0.35, roughness: 0.05 }),
      0,
      0.1,
      0,
    );
    add(new THREE.CylinderGeometry(0.058, 0.038, 0.16, 16), M(lc, 0.3), 0, 0.09, 0);
    if (k !== 'water') {
      add(new THREE.ConeGeometry(0.08, 0.04, 10), M([0xe91e63, 0x00bcd4, 0xffeb3b][k.length % 3], 0.5), 0.03, 0.27, 0);
      add(new THREE.CylinderGeometry(0.004, 0.004, 0.12, 4), 0x8d6e63, 0.03, 0.22, 0);
      add(
        new THREE.CylinderGeometry(0.035, 0.035, 0.01, 12).rotateZ(PI / 2),
        M(k === 'mojito' ? 0x7cb342 : 0xffc107, 0.4),
        0.06,
        0.19,
        0,
      );
    }
    add(new THREE.CylinderGeometry(0.006, 0.006, 0.2, 5), 0xffffff, -0.02, 0.2, 0).rotation.z = 0.2;
  } else if (k === 'beer') {
    add(
      new THREE.LatheGeometry(
        [
          [0, 0],
          [0.035, 0],
          [0.037, 0.12],
          [0.03, 0.16],
          [0.013, 0.2],
          [0.013, 0.24],
          [0, 0.24],
        ].map(([r, y]) => new THREE.Vector2(r, y)),
        14,
      ),
      M(0x6d3b0b, 0.15),
      0,
      0,
      0,
    );
    add(new THREE.CylinderGeometry(0.038, 0.038, 0.05, 14), 0xf5f0e1, 0, 0.07, 0);
  } else if (k === 'newspaper') {
    add(new THREE.BoxGeometry(0.34, 0.24, 0.01), M(0xeeeeee, 0.9), 0, 0.13, 0.04);
    for (let i = 0; i < 5; i++)
      add(new THREE.BoxGeometry(0.28, 0.012, 0.012), M(0x444444, 0.9), 0, 0.04 + i * 0.04, 0.047);
  } else if (k === 'comic') {
    add(new THREE.BoxGeometry(0.2, 0.27, 0.015), M(0xffeb3b, 0.6), 0, 0.14, 0.04);
    add(new THREE.BoxGeometry(0.17, 0.08, 0.017), M(0xe53935, 0.6), 0, 0.22, 0.04);
  } else if (k === 'book') {
    for (const s2 of [-1, 1]) {
      const pg = add(new THREE.BoxGeometry(0.15, 0.2, 0.02), M(0xfaf6ea, 0.8), s2 * 0.075, 0.12, 0.05);
      pg.rotation.y = -s2 * 0.35;
    }
    add(new THREE.BoxGeometry(0.32, 0.21, 0.015), M(0x8e2b23, 0.6), 0, 0.12, 0.03);
  } else if (k === 'grapes') {
    for (let i = 0; i < 14; i++) {
      const row = Math.floor(Math.sqrt(i * 2)),
        a = i * 2.4;
      add(
        new THREE.SphereGeometry(0.03, 8, 6),
        M(0x5e2a84, 0.3),
        Math.cos(a) * 0.012 * (5 - row),
        0.2 - row * 0.04,
        Math.sin(a) * 0.012 * (5 - row),
      );
    }
    add(new THREE.CylinderGeometry(0.006, 0.006, 0.06, 5), 0x5a3a1a, 0, 0.24, 0);
  } else if (k === 'pizzabox') {
    add(new THREE.BoxGeometry(0.42, 0.05, 0.42), M(0xc9a26b, 0.9), 0, 0.025, 0.1);
    add(new THREE.CylinderGeometry(0.19, 0.19, 0.012, 24), 0xffcf3f, 0, 0.056, 0.1);
    for (let i = 0; i < 6; i++)
      add(
        new THREE.CylinderGeometry(0.03, 0.03, 0.01, 10),
        0xb3261e,
        Math.cos(i) * 0.11,
        0.064,
        0.1 + Math.sin(i) * 0.11,
      );
  } else {
    add(new THREE.CylinderGeometry(0.17, 0.15, 0.02, 24), 0xffffff, 0, 0.01, 0.05, 0.3);
    for (let i = 0; i < 3; i++)
      add(new THREE.CylinderGeometry(0.12, 0.12, 0.026, 20), 0xd9a35a, 0, 0.035 + i * 0.027, 0.05, 0.8);
    add(new THREE.CylinderGeometry(0.1, 0.11, 0.008, 20), M(0x8a3f0a, 0.15), 0, 0.12, 0.05);
    add(new THREE.BoxGeometry(0.04, 0.02, 0.04), 0xfff2a8, 0, 0.13, 0.05);
  }
  return g;
}
export const CRUMB = {
  pina: 0xfff3c4,
  mojito: 0xc5e8a7,
  daiquiri: 0xf06292,
  beer: 0xf5f0e1,
  water: 0xe3f2fd,
  grapes: 0x5e2a84,
  icecream: 0xfff3d6,
  popsicle: 0xc2185b,
  hotdog: 0xe0a960,
  guimauve: 0xf3dfa8,
  lemonade: 0xfff176,
  pizza: 0xe3b05c,
  slush: 0x9fd0ff,
  cafe: 0x6b4226,
  apple: 0xf3e3b0,
  crepes: 0xd9a35a,
  chips: 0xf2c22e,
  popcorn: 0xfff3b0,
  energy: 0x9be7b4,
  soda: 0xd7261e,
  poutine: 0xf2c14e,
  donut: 0xc58a45,
  muffin: 0xa36a33,
  choco: 0x6b3a17,
  pizzabox: 0xe3b05c,
};
export const BITES = { pizzabox: 6, poutine: 4 };
/* ---------- frigo et four : beaucoup de choix ---------- */
export const DISH = {
  spaghetti: {
    n: 'Spaghetti sauce à la viande',
    plate: 1,
    food: [0xf2d27a, 0xb3261e],
    shape: 'mound',
    msg: 'Spaghetti comme chez nonna!',
    fx: [1.3, 25, "Plein d'énergie"],
  },
  pate: {
    n: 'Pâté chinois',
    plate: 1,
    food: [0xf5e6b8, 0xf2c94c, 0x8d5a3b],
    shape: 'layers',
    msg: "Steak, blé d'Inde, patates : le classique!",
    fx: [1.3, 30, 'Réconforté'],
  },
  tourtiere: {
    n: 'Tourtière du Lac',
    plate: 1,
    food: [0xd9a35a, 0x8d5a3b],
    shape: 'pie',
    msg: 'Une tourtière comme au Lac-Saint-Jean!',
    fx: [1.3, 30, 'Bien nourri'],
  },
  soupe: {
    n: 'Soupe aux pois',
    bowl: 1,
    food: [0xd9c34a],
    shape: 'bowl',
    msg: 'Une bonne soupe aux pois chaude.',
    fx: [1.15, 20, 'Au chaud'],
  },
  lasagne: {
    n: 'Lasagne gratinée',
    plate: 1,
    food: [0xe8b04a, 0xb3261e, 0xfff3c4],
    shape: 'layers',
    msg: 'Lasagne bien gratinée!',
    fx: [1.3, 25, 'Repu'],
  },
  oeufs: {
    n: 'Déjeuner œufs-bacon',
    plate: 1,
    food: [0xffffff, 0xffc107, 0xb5502a],
    shape: 'breakfast',
    msg: 'Œufs, bacon et rôties : bon matin!',
    fx: [1.25, 25, 'Bien déjeuné'],
  },
  pancakes: {
    n: 'Pancakes au sirop',
    plate: 1,
    food: [0xd9a35a, 0x8a3f0a],
    shape: 'stack',
    msg: "Pancakes au sirop d'érable!",
    fx: [1.4, 25, "Sirop d'érable"],
  },
  pain: {
    n: 'Pain doré',
    plate: 1,
    food: [0xe0b060, 0xffffff],
    shape: 'toast',
    msg: 'Pain doré à la cannelle.',
    fx: [1.2, 15, 'Sucré'],
  },
  gateau: {
    n: 'Gâteau au chocolat',
    plate: 1,
    food: [0x4e2a14, 0xfff3e0],
    shape: 'cake',
    msg: 'Gâteau au chocolat fondant!',
    fx: [1.3, 20, 'Sucre'],
  },
  biscuits: {
    n: 'Biscuits aux pépites',
    plate: 1,
    food: [0xd9a35a, 0x3e2723],
    shape: 'cookies',
    msg: 'Biscuits tout chauds du four!',
    fx: [1.2, 15, 'Sucre'],
  },
  pouding: {
    n: 'Pouding chômeur',
    bowl: 1,
    food: [0xe8c070, 0x8a3f0a],
    shape: 'bowl',
    msg: "Pouding chômeur au sirop d'érable!",
    fx: [1.3, 25, "Sirop d'érable"],
  },
  brownie: {
    n: 'Brownies',
    plate: 1,
    food: [0x3e2010],
    shape: 'cake',
    msg: 'Des brownies bien fudgy.',
    fx: [1.25, 15, 'Chocolat'],
  },
  poulet: {
    n: 'Poulet rôti et patates',
    plate: 1,
    food: [0xc8812a, 0xf5e6b8],
    shape: 'roast',
    msg: 'Poulet rôti du dimanche!',
    fx: [1.35, 30, 'Repu'],
  },
  macaroni: {
    n: 'Macaroni au fromage',
    bowl: 1,
    food: [0xffb300],
    shape: 'bowl',
    msg: 'Macaroni au fromage crémeux!',
    fx: [1.2, 20, 'Fromage'],
  },
  sandwich: {
    n: 'Sandwich jambon-fromage',
    plate: 1,
    food: [0xe8c890, 0xf48fb1, 0xffd54f],
    shape: 'sandwich',
    msg: 'Un bon sandwich!',
    fx: [1.2, 15, 'Rassasié'],
  },
  yogourt: {
    n: 'Yogourt aux fraises',
    bowl: 1,
    food: [0xf8bbd0],
    shape: 'bowl',
    msg: 'Yogourt aux fraises bien frais.',
    fx: [1.15, 12, 'Léger'],
  },
  fromage: {
    n: 'Fromage cheddar',
    plate: 1,
    food: [0xffc107],
    shape: 'wedge',
    msg: 'Du bon cheddar de chez nous.',
    fx: [1.15, 12, 'Fromage'],
  },
  banane: { n: 'Banane', food: [0xffeb3b], shape: 'banana', msg: 'Une banane bien mûre.', fx: [1.2, 12, 'Potassium'] },
  carottes: {
    n: 'Carottes',
    plate: 1,
    food: [0xff7043],
    shape: 'sticks',
    msg: 'Crounch! Bon pour les yeux.',
    fx: [1.15, 12, 'Vitamines'],
  },
  restes: {
    n: 'Restes de pizza froide',
    plate: 1,
    food: [0xffcf3f, 0xb3261e],
    shape: 'slice',
    msg: "La pizza froide, c'est encore meilleur!",
    fx: [1.3, 15, 'Pizza'],
  },
  painfrais: {
    n: 'Pain frais St-Méthode',
    food: [0xc68642],
    shape: 'loaf',
    msg: "Pain blanc tout chaud de l'usine!",
    fx: [1.3, 20, 'Pain chaud'],
  },
  lait: {
    n: 'Verre de lait',
    glass: 0xffffff,
    msg: 'Un grand verre de lait frais.',
    fx: [1.1, 12, 'Os solides'],
    drink: 1,
  },
  jus: {
    n: "Jus d'orange",
    glass: 0xffa726,
    msg: "Jus d'orange plein de vitamines!",
    fx: [1.2, 12, 'Vitamines'],
    drink: 1,
  },
  laitchoco: {
    n: 'Lait au chocolat',
    glass: 0x6d4c41,
    msg: 'Lait au chocolat bien froid!',
    fx: [1.2, 12, 'Chocolat'],
    drink: 1,
  },
  the: { n: 'Thé glacé', glass: 0xbf6c1d, msg: 'Thé glacé à la pêche.', fx: [1.15, 12, 'Rafraîchi'], drink: 1 },
};
export function makeDish(k) {
  const D = DISH[k],
    g = new THREE.Group(),
    add = (geo, c, x, y, z, r = 0.6) => {
      const m = new THREE.Mesh(geo, typeof c === 'number' ? M(c, r) : c);
      m.position.set(x, y, z);
      m.castShadow = true;
      g.add(m);
      return m;
    };
  const F = D.food || [];
  if (D.glass) {
    add(
      new THREE.CylinderGeometry(0.055, 0.045, 0.17, 16),
      new THREE.MeshStandardMaterial({ color: 0xffffff, transparent: true, opacity: 0.35, roughness: 0.05 }),
      0,
      0.085,
      0,
    );
    add(new THREE.CylinderGeometry(0.05, 0.042, 0.14, 16), D.glass, 0, 0.072, 0, 0.3);
    return g;
  }
  if (D.plate) add(new THREE.CylinderGeometry(0.17, 0.14, 0.02, 24), 0xffffff, 0, 0.01, 0.05, 0.3);
  if (D.bowl) {
    add(new THREE.SphereGeometry(0.12, 16, 10, 0, PI * 2, PI / 2, PI / 2), 0xffffff, 0, 0.12, 0.05, 0.3).scale.y = 0.8;
    add(new THREE.CylinderGeometry(0.11, 0.11, 0.01, 18), F[0], 0, 0.1, 0.05, 0.4);
    if (F[1]) add(new THREE.CylinderGeometry(0.06, 0.06, 0.012, 14), F[1], 0.02, 0.105, 0.05, 0.2);
    return g;
  }
  const s = D.shape,
    y0 = 0.02,
    z = 0.05;
  if (s === 'mound') {
    add(new THREE.SphereGeometry(0.11, 14, 8, 0, PI * 2, 0, PI / 2), F[0], 0, y0, z).scale.y = 0.6;
    add(new THREE.SphereGeometry(0.07, 12, 6, 0, PI * 2, 0, PI / 2), F[1], 0, y0 + 0.05, z).scale.y = 0.5;
  } else if (s === 'layers') {
    F.forEach((c, i) => add(new THREE.BoxGeometry(0.18, 0.03, 0.13), c, 0, y0 + 0.015 + i * 0.03, z));
  } else if (s === 'pie') {
    add(new THREE.CylinderGeometry(0.13, 0.11, 0.06, 20), F[0], 0, y0 + 0.03, z);
    for (let i = 0; i < 3; i++)
      add(new THREE.BoxGeometry(0.2, 0.008, 0.012), F[1], 0, y0 + 0.062, z - 0.05 + i * 0.05).rotation.y = 0.6;
  } else if (s === 'breakfast') {
    add(new THREE.CylinderGeometry(0.05, 0.05, 0.01, 14), F[0], -0.05, y0 + 0.005, z);
    add(new THREE.SphereGeometry(0.022, 10, 6), F[1], -0.05, y0 + 0.01, z).scale.y = 0.5;
    for (let i = 0; i < 2; i++)
      add(new THREE.BoxGeometry(0.13, 0.008, 0.025), F[2], 0.06, y0 + 0.006, z - 0.02 + i * 0.04);
    add(new THREE.BoxGeometry(0.08, 0.015, 0.08), 0xd9a35a, 0.02, y0 + 0.008, z + 0.08);
  } else if (s === 'stack') {
    for (let i = 0; i < 4; i++)
      add(new THREE.CylinderGeometry(0.1, 0.1, 0.02, 20), F[0], 0, y0 + 0.012 + i * 0.022, z, 0.8);
    add(new THREE.CylinderGeometry(0.085, 0.095, 0.006, 20), M(F[1], 0.15), 0, y0 + 0.1, z);
  } else if (s === 'toast') {
    for (let i = 0; i < 2; i++)
      add(new THREE.BoxGeometry(0.11, 0.02, 0.1), F[0], -0.03 + i * 0.06, y0 + 0.012 + i * 0.02, z);
    add(new THREE.SphereGeometry(0.02, 8, 6), F[1], 0.03, y0 + 0.05, z);
  } else if (s === 'cake') {
    const sh = new THREE.Shape();
    sh.moveTo(0, 0);
    sh.lineTo(0.13, -0.06);
    sh.lineTo(0.13, 0.06);
    sh.closePath();
    const c = add(new THREE.ExtrudeGeometry(sh, { depth: 0.08, bevelEnabled: false }), F[0], -0.06, y0, z + 0.04);
    c.rotation.x = -PI / 2;
    if (F[1]) {
      const c2 = add(
        new THREE.ExtrudeGeometry(sh, { depth: 0.012, bevelEnabled: false }),
        F[1],
        -0.06,
        y0 + 0.08,
        z + 0.04,
      );
      c2.rotation.x = -PI / 2;
    }
  } else if (s === 'cookies') {
    for (let i = 0; i < 4; i++) {
      add(
        new THREE.CylinderGeometry(0.04, 0.04, 0.012, 14),
        F[0],
        Math.cos(i * 1.6) * 0.06,
        y0 + 0.008 + i * 0.004,
        z + Math.sin(i * 1.6) * 0.06,
      );
      for (let j = 0; j < 3; j++)
        add(
          new THREE.SphereGeometry(0.007, 5, 4),
          F[1],
          Math.cos(i * 1.6) * 0.06 + (j - 1) * 0.015,
          y0 + 0.016 + i * 0.004,
          z + Math.sin(i * 1.6) * 0.06,
        );
    }
  } else if (s === 'roast') {
    add(new THREE.SphereGeometry(0.07, 12, 8), F[0], -0.03, y0 + 0.04, z).scale.set(1.2, 0.8, 1);
    for (let i = 0; i < 3; i++) add(new THREE.SphereGeometry(0.025, 8, 6), F[1], 0.08, y0 + 0.02, z - 0.04 + i * 0.04);
  } else if (s === 'sandwich') {
    F.slice()
      .reverse()
      .forEach((c, i) => {});
    add(new THREE.BoxGeometry(0.13, 0.02, 0.11), F[0], 0, y0 + 0.01, z);
    add(new THREE.BoxGeometry(0.135, 0.012, 0.115), F[1], 0, y0 + 0.026, z);
    add(new THREE.BoxGeometry(0.135, 0.01, 0.115), F[2], 0, y0 + 0.037, z);
    add(new THREE.BoxGeometry(0.13, 0.02, 0.11), F[0], 0, y0 + 0.052, z);
  } else if (s === 'wedge') {
    const sh = new THREE.Shape();
    sh.moveTo(0, 0);
    sh.lineTo(0.12, 0.05);
    sh.lineTo(0, 0.1);
    sh.closePath();
    const w = add(new THREE.ExtrudeGeometry(sh, { depth: 0.06, bevelEnabled: false }), F[0], -0.04, y0, z + 0.05);
    w.rotation.x = -PI / 2;
  } else if (s === 'banana') {
    const b = add(new THREE.TorusGeometry(0.08, 0.022, 8, 16, PI * 0.8), F[0], 0, 0.08, 0);
    b.rotation.z = PI * 0.1;
  } else if (s === 'sticks') {
    for (let i = 0; i < 5; i++) {
      const c = add(
        new THREE.CylinderGeometry(0.008, 0.012, 0.12, 6).rotateZ(PI / 2),
        F[0],
        0,
        y0 + 0.012,
        z - 0.04 + i * 0.02,
      );
      c.rotation.y = (i - 2) * 0.15;
    }
  } else if (s === 'loaf') {
    add(new THREE.BoxGeometry(0.22, 0.11, 0.12), F[0], 0, 0.08, 0);
    add(new THREE.CylinderGeometry(0.06, 0.06, 0.22, 12).rotateZ(PI / 2), F[0], 0, 0.13, 0);
  } else if (s === 'slice') {
    const sh = new THREE.Shape();
    sh.moveTo(-0.07, 0);
    sh.lineTo(0.07, 0);
    sh.lineTo(0, 0.15);
    sh.closePath();
    const p = add(new THREE.ExtrudeGeometry(sh, { depth: 0.015, bevelEnabled: false }), F[0], 0, y0, z + 0.07);
    p.rotation.x = -PI / 2;
    for (let i = 0; i < 3; i++)
      add(new THREE.CylinderGeometry(0.014, 0.014, 0.006, 8), F[1], (i - 1) * 0.025, y0 + 0.018, z + 0.03 - i * 0.025);
  }
  return g;
}
export const FRIDGE = [
  'lait',
  'jus',
  'laitchoco',
  'the',
  'water',
  'soda',
  'lemonade',
  'beer',
  'yogourt',
  'fromage',
  'sandwich',
  'restes',
  'apple',
  'banane',
  'grapes',
  'carottes',
  'icecream',
  'popsicle',
  'pouding',
  'gateau',
];
export const OVEN = [
  'crepes',
  'pancakes',
  'oeufs',
  'pain',
  'spaghetti',
  'pate',
  'tourtiere',
  'lasagne',
  'poulet',
  'macaroni',
  'soupe',
  'pizza',
  'biscuits',
  'brownie',
  'muffin',
  'hotdog',
];
export const FOODN = {
  crepes: "Crêpes au sirop d'érable",
  pizza: 'Pizza maison',
  muffin: 'Muffins aux bleuets',
  hotdog: 'Hot-dogs',
  water: 'Eau froide',
  soda: 'Liqueur',
  popcorn: 'Pop-corn',
  lemonade: 'Limonade',
  beer: 'Bière',
  apple: 'Pomme',
  grapes: 'Raisins',
  icecream: 'Crème glacée',
  popsicle: 'Popsicle',
};
export const foodName = k => (DISH[k] ? DISH[k].n : FOODN[k] || k);
export function fridgeMenu() {
  panel(
    'Frigo · que veux-tu prendre?',
    '<div class="gbtns">' + FRIDGE.map(k => `<button data-a="${k}"><b>${foodName(k)}</b></button>`).join('') + '</div>',
    k => {
      closeMenu();
      noise(0.25, 600, 0.08);
      hold(k);
      toast(foodName(k) + (DRINK.has(k) ? ' : bonne gorgée!' : ' : bon appétit!'));
    },
  );
}
export function ovenMenu() {
  panel(
    'Cuisinière · que veux-tu cuisiner?',
    '<div class="gbtns">' + OVEN.map(k => `<button data-a="${k}"><b>${foodName(k)}</b></button>`).join('') + '</div>',
    k => {
      closeMenu();
      toast('Ça cuit… ' + foodName(k));
      sizzle();
      setTimeout(() => sizzle(), 900);
      setTimeout(() => {
        tone(1320, 0.15, 0, 'sine', 0.08);
        tone(1320, 0.15, 0.25, 'sine', 0.08);
        hold(k);
        toast(foodName(k) + " : c'est prêt!");
      }, 2200);
    },
  );
}
export function hold(kind) {
  if (PV.eat && PV.eat.m.parent) PV.eat.m.parent.remove(PV.eat.m);
  if (['book', 'newspaper', 'comic'].includes(kind) || kind.startsWith('toutou_')) {
    const m = makeItem(kind);
    m.scale.setScalar(1.5);
    m.position.set(0, -0.66, 0.12);
    PV.player.userData.arms[1].add(m);
    PV.eat = { m, kind, t: 0, noeat: true };
    return;
  }
  const m = makeItem(kind);
  m.scale.setScalar(1.5);
  const bb = new THREE.Box3().setFromObject(m),
    dr = DRINK.has(kind),
    flat = !dr && bb.min.z < -0.25,
    ft = flat ? 0 : dr ? -1.35 : -0.45,
    c0 = Math.cos(ft),
    s0 = Math.sin(ft);
  let top;
  if (flat) top = { py: ((bb.min.y + bb.max.y) / 2) * c0, pz: bb.min.z };
  else {
    const Y = bb.max.y,
      Zb = bb.min.z;
    top = { py: Y * c0 - Zb * s0, pz: Y * s0 + Zb * c0 };
  }
  const fo = PV.player.userData.arms[1].userData.fore;
  m.userData.q0 = m.quaternion.clone();
  m.position.set(0, -0.35, 0.07);
  fo.add(m);
  PV.eat = { m, kind, t: -0.6, bit: -1, top, ft };
}
export function bite() {
  if (DRINK.has(PV.eat.kind)) {
    noise(0.2, 420, 0.22);
    return;
  }
  crunch();
  const hp = new THREE.Vector3(0, 1.54, 0.18).applyMatrix4(PV.player.matrixWorld);
  for (let i = 0; i < 7; i++) {
    const m = new THREE.Mesh(
      gc('crumb', () => new THREE.BoxGeometry(0.04, 0.04, 0.04)),
      M(CRUMB[PV.eat.kind]),
    );
    m.position.copy(hp);
    scene.add(m);
    crumbs.push({
      m,
      v: new THREE.Vector3((Math.random() - 0.5) * 2, Math.random() * 1.5, (Math.random() - 0.5) * 2),
      life: 0.9,
    });
  }
}
export function dust(p, sp) {
  const n = Math.min(16, (6 + sp * 0.8) | 0);
  for (let i = 0; i < n; i++) {
    const m = new THREE.Mesh(
      gc('dust', () => new THREE.SphereGeometry(0.055, 6, 4)),
      M(0xd6cdbd, 1),
    );
    m.position.set(p.x, p.y + 0.1, p.z);
    scene.add(m);
    const a = Math.random() * PI * 2,
      v = 1 + Math.random() * 2.5;
    crumbs.push({
      m,
      v: new THREE.Vector3(Math.cos(a) * v, 0.6 + Math.random() * 1.2, Math.sin(a) * v),
      life: 0.7,
      grow: true,
    });
  }
}
export function setFx(sp, sec, label) {
  fxs = { speed: sp, until: PV.t + sec, label };
}
export function finishEat() {
  const k = PV.eat.kind;
  if (PV.eat.m.parent) PV.eat.m.parent.remove(PV.eat.m);
  PV.eat = null;
  if (k === 'pizza') {
    setFx(1.5, 20, 'Énergie pizza');
    toast('Miam! Énergie pour 20 s');
  } else if (k === 'cafe') {
    setFx(1.9, 15, 'Turbo café');
    toast('Turbo café! Tu cours super vite');
  } else if (k === 'slush') {
    setFx(0.55, 4, 'Gelé');
    PV.shake = 0.7;
    const f = $('freeze');
    f.style.opacity = 1;
    setTimeout(() => (f.style.opacity = 0), 1600);
    toast('BRAIN FREEZE!');
    tone(180, 0.6, 0, 'sawtooth', 0.05);
  } else if (k === 'apple') {
    setFx(1.2, 15, 'Vitamines');
    toast('Croquant et santé!');
  } else if (k === 'popcorn') {
    setFx(1.15, 12, 'Salé');
    toast('Du bon pop-corn au beurre!');
  } else if (k === 'chips') {
    setFx(1.15, 10, 'Salé');
    toast('Croustillant!');
  } else if (k === 'energy') {
    setFx(2.3, 10, 'Énergie extrême');
    PV.shake = 0.4;
    toast('WOUH! Ça fesse!');
  } else if (k === 'soda') {
    setFx(1.1, 8, 'Sucre');
    toast('BURP!');
    tone(85, 0.45, 0, 'sawtooth', 0.08);
  } else if (k === 'poutine') {
    setFx(1.35, 40, 'Poutine power');
    toast('Frites, fromage en grains et sauce brune!');
  } else if (k === 'donut') {
    setFx(1.25, 15, 'Sucre');
    toast('Un beigne glacé à la fraise!');
  } else if (k === 'muffin') {
    setFx(1.2, 15, 'Muffin');
    toast('Muffin aux bleuets du Lac!');
  } else if (k === 'choco') {
    setFx(1.2, 20, 'Bien au chaud');
    toast('Chocolat chaud avec crème fouettée');
  } else if (k === 'icecream') {
    setFx(1.2, 20, 'Rafraîchi');
    toast('Miam, ça rafraîchit!');
  } else if (k === 'popsicle') {
    setFx(1.15, 15, 'Rafraîchi');
    toast('Langue toute rouge!');
  } else if (k === 'hotdog') {
    setFx(1.3, 25, 'Bien bourré');
    toast('Un vrai hot-dog de plage!');
  } else if (k === 'guimauve') {
    setFx(1.2, 15, 'Sucré');
    toast('Mmm… fondante et collante!');
  } else if (k === 'lemonade') {
    setFx(1.15, 15, 'Désaltéré');
    toast('Ahhh, bien froide!');
  } else if (['pina', 'mojito', 'daiquiri', 'beer'].includes(k)) {
    PV.drunkUntil = PV.t + 18;
    setFx(0.9, 18, 'Pompette');
    toast(['Santé!', 'Ça monte à la tête...', 'Ouh, ça tourne un peu!'][Math.floor(Math.random() * 3)]);
  } else if (k === 'water') {
    setFx(1.1, 10, 'Hydraté');
    toast('Rafraîchissant!');
  } else if (k === 'grapes') {
    setFx(0.7, 12, 'Envoûté');
    toast("Tu n'as plus du tout envie de partir...");
  } else if (k === 'pizzabox') {
    setFx(1.6, 45, 'Festin pizza');
    toast('Tu as mangé la pizza au complet!');
  } else if (DISH[k]) {
    const D = DISH[k];
    setFx(...D.fx);
    toast(D.msg);
  } else {
    setFx(1.4, 25, "Sirop d'érable");
    toast('Délicieux!');
  }
}
export function updateParts(dt) {
  for (let i = ripples.length; i--;) {
    const r = ripples[i];
    r.life -= dt;
    r.m.scale.multiplyScalar(1 + dt * 1.6);
    r.m.material.opacity = Math.max(0, r.life * 0.5);
    if (r.life <= 0) {
      scene.remove(r.m);
      r.m.material.dispose();
      ripples.splice(i, 1);
    }
  }
  for (let i = crumbs.length; i--;) {
    const c = crumbs[i];
    c.life -= dt;
    c.v.y -= (c.bubble ? 0 : c.grow ? 2 : 9) * dt;
    if (c.grow) c.m.scale.setScalar(0.7 + (0.7 - c.life) * 1.8);
    c.m.position.addScaledVector(c.v, dt);
    if (c.m.position.y < 0.02) {
      c.m.position.y = 0.02;
      c.v.set(0, 0, 0);
    }
    if (c.life <= 0) {
      scene.remove(c.m);
      crumbs.splice(i, 1);
    }
  }
}
export const ease = x => (x < 0 ? 0 : x > 1 ? 1 : x * x * (3 - 2 * x));
export function solveMouth(py, pz, shx) {
  /* proportions du bras : celles du corps réaliste du joueur (player/body.js) s'il est chargé */
  const D = PV.player.userData.dims || { sy: 1.33, sz: 0, l1: 0.3, l2: 0.35 };
  const Tx = 0.01,
    Ty = 1.545 - py,
    Tz = 0.16 - pz;
  let best = null,
    bd = 1e9;
  for (let ax = -2; ax <= 0.01; ax += 0.05)
    for (let ay = -1.4; ay <= 0.4; ay += 0.05) {
      const ca = Math.cos(ax),
        sa = Math.sin(ax),
        cb = Math.cos(ay),
        sb = Math.sin(ay);
      // R=Rx(ax)Ry(ay); coude = S + R*(0,-l1,0)
      const ex = shx,
        ey = D.sy - D.l1 * ca,
        ez = D.sz - D.l1 * sa;
      if (ez - D.sz < 0.04) continue;
      for (let fx = -3.1; fx <= -0.8; fx += 0.05) {
        const cf = Math.cos(fx),
          sf = Math.sin(fx);
        const ly = -D.l2 * cf - 0.07 * sf,
          lz = -D.l2 * sf + 0.07 * cf;
        // R*(0,ly,lz): Ry*(0,ly,lz)=(sb*lz,ly,cb*lz); Rx: (x, ca*y-sa*z, sa*y+ca*z)
        const vx = sb * lz,
          vy = ca * ly - sa * cb * lz,
          vz = sa * ly + ca * cb * lz;
        const d = (ex + vx - Tx) ** 2 + (ey + vy - Ty) ** 2 + (ez + vz - Tz) ** 2;
        if (d < bd) {
          bd = d;
          best = { ax, ay, fx };
        }
      }
    }
  return best;
}
export const MPOSE = {};
export function armMouth(arm, k, item, tilt, sx = 1, top = 0.12, T0) {
  const fo = arm.userData.fore;
  let py, pz;
  if (typeof top === 'object') {
    py = top.py;
    pz = top.pz;
  } else {
    const a = T0 ?? -1.3;
    py = top * Math.cos(a);
    pz = top * Math.sin(a);
  }
  const key =
    py.toFixed(2) + '_' + pz.toFixed(2) + '_' + arm.position.x.toFixed(2) + '_' + (PV.player.userData.dims ? 'b' : 'p');
  const ps = MPOSE[key] || (MPOSE[key] = solveMouth(py, pz, Math.abs(arm.position.x)));
  const ax = -0.25 + (ps.ax + 0.25) * k,
    fx = -1.05 + (ps.fx + 1.05) * k;
  arm.rotation.set(ax, sx * ps.ay * k, sx * 0.08 * (1 - k));
  if (fo) fo.rotation.x = fx;
  if (item) {
    fo.updateMatrix();
    arm.updateMatrix();
    _qa.copy(arm.quaternion).multiply(fo.quaternion).invert();
    _qb.set(tilt || 0, 0, 0);
    item.quaternion.copy(_qa).multiply(new THREE.Quaternion().setFromEuler(_qb));
    if (item.userData.q0) item.quaternion.multiply(item.userData.q0);
  }
}
export function updateEat(dt) {
  if (!PV.eat) {
    const fo = PV.player.userData.arms[1].userData.fore;
    if (fo && fo.rotation.x && !(PV.emote && PV.emote.pisdj)) fo.rotation.x = 0;
    return;
  }
  PV.eat.t += dt;
  const arm = PV.player.userData.arms[1],
    cyc = 0.9;
  if (PV.eat.noeat) {
    arm.rotation.x = -1.0;
    if (PV.eat.t > 4 && !(PV.pose && PV.pose.extra === 'read')) {
      if (PV.eat.m.parent) PV.eat.m.parent.remove(PV.eat.m);
      PV.eat = null;
      arm.rotation.set(0, 0, 0.08);
    }
    return;
  }
  const dr = DRINK.has(PV.eat.kind),
    C = dr ? 1.9 : 1.5;
  const T0 = dr ? -1.35 : PV.eat.ft;
  if (PV.eat.t < 0) {
    armMouth(arm, 0, PV.eat.m, 0, 1, PV.eat.top, T0);
    return;
  }
  const sc = PV.eat.m.scale.x / 1.5,
    tp = { py: PV.eat.top.py * sc, pz: PV.eat.top.pz * sc };
  const k = Math.floor(PV.eat.t / C),
    f = (PV.eat.t % C) / C,
    up = f < 0.28 ? ease(f / 0.28) : f < 0.72 ? 1 : ease((1 - f) / 0.28);
  const tl = dr ? -1.35 * ease((f - 0.25) / 0.2) * (f < 0.72 ? 1 : up) : T0 * up;
  armMouth(arm, up, PV.eat.m, tl, 1, tp, T0);
  if (f > 0.5 && PV.eat.bit !== k) {
    PV.eat.bit = k;
    bite();
    if (!dr) PV.eat.m.scale.multiplyScalar(Math.pow(0.3, 1 / (BITES[PV.eat.kind] || 3)));
  }
  if (PV.eat.t > C * (BITES[PV.eat.kind] || 3)) {
    finishEat();
    if (arm.userData.fore) arm.userData.fore.rotation.x = 0;
    arm.rotation.set(0, 0, 0.08);
  }
}

export function init() {
  DRINK = new Set([
    'pina',
    'mojito',
    'daiquiri',
    'beer',
    'water',
    'soda',
    'slush',
    'cafe',
    'choco',
    'lemonade',
    'energy',
  ]);
  for (const k in DISH) {
    if (DISH[k].drink) DRINK.add(k);
    CRUMB[k] = DISH[k].food ? DISH[k].food[0] : DISH[k].glass;
  }
  _qa = new THREE.Quaternion();
  _qb = new THREE.Euler();
}
