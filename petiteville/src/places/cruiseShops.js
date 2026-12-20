import * as THREE from 'three';
import { PV } from '../core/state.js';
import { noise } from '../audio.js';
import { PI } from '../core/engine.js';
import { M, checker, emit } from '../core/textures.js';
import { CRUISE } from './cruise.js';
import { CRB, crLook, crPick, crR, crShelf, crShopMenu } from './cruiseDecks.js';
import { crSinkGo } from './bathroom.js';
import { setFx } from '../player/eat.js';
import { startEmote } from '../player/emotes.js';
import { buy, toast } from '../ui/hud.js';

/* ---------- ÉTOILE BORÉALE, pont 2 : les 4 boutiques de la promenade ---------- */
export const CR_SHOPS = {
  mode: [
    ['Maillot de bain', 30, 'Prêt pour la piscine!'],
    ['Lunettes de soleil', 25, 'Style capitaine!'],
    ['Chapeau de paille', 18, 'Très chic au soleil!'],
    ['Sandales', 18, 'Confortables!'],
    ['Serviette de plage', 12, 'Toute douce!'],
    ['Robe soleil fleurie', 35, 'Parfaite pour le souper!'],
    ['Chemise hawaïenne', 28, 'Aloha!'],
    ['Casquette de capitaine', 22, 'Bonjour, capitaine!'],
    ['Veste de quart', 55, 'Chaude pour le pont la nuit!'],
  ],
  bijoux: [
    ['Collier de perles', 95, 'Magnifique!'],
    ['Bracelet ancre', 40, 'Très marin!'],
    ['Bague étoile de mer', 60, 'Elle brille!'],
    ['Montre de plongée', 120, 'Étanche à 200 m!'],
    ['Parfum Brise marine', 45, 'Ça sent la mer!'],
    ['Boucles d’oreilles coquillage', 35, 'Ravissantes!'],
    ['Pendentif boussole', 50, 'Tu ne te perdras jamais!'],
    ['Montre dorée du capitaine', 180, 'Le grand luxe!'],
  ],
  souvenirs: [
    ['Toutou panda du navire', 15, 'Trop mignon!', 'toutou_panda'],
    ['Toutou ourson capitaine', 15, 'Il a une petite casquette!', 'toutou_ours'],
    ['Toutou licorne des mers', 15, 'Magique!', 'toutou_licorne'],
    ['Bande dessinée de pirates', 6, 'Bonne lecture!', 'comic'],
    ['Maquette de l’Étoile Boréale', 35, 'Une belle maquette!'],
    ['Carte postale', 2, 'À envoyer à grand-maman!'],
    ['Boule à neige du navire', 8, 'Secoue-la!'],
    ['T-shirt « J’❤ l’Étoile Boréale »', 20, 'Tu vas être le plus beau à la piscine!'],
    ['Porte-clés ancre', 4, 'Pour tes clés d’auto!'],
    ['Aimant de frigo baleine', 5, 'Sur le frigo en revenant!'],
    ['Casquette du navire', 15, 'Brodée avec le logo!'],
  ],
  bonbons: [
    ['Tablette de chocolat suisse', 5, 'Fondant!', 'choco'],
    ['Sac de bonbons au choix', 4, 'Plein de jujubes!'],
    ['Sucette géante', 3, 'Elle est énorme!'],
    ['Chips au ketchup', 3, 'Croustillant!', 'chips'],
    ['Liqueur', 3, 'Rafraîchissant!', 'soda'],
    ['Popsicle', 3, 'Bien froid!', 'popsicle'],
    ['Pomme d’amour', 4, 'Croquante et sucrée!', 'apple'],
    ['Boîte de truffes', 12, 'Six truffes assorties!'],
    ['Réglisse rouge géante', 3, 'Un mètre de réglisse!'],
  ],
};
export const CR_PERFUMES = ['Brise marine', 'Vanille des îles', 'Fleur de sel', 'Bois de cèdre', 'Agrumes du Sud'];
/* une boutique entre z0 et z0+10, côté s ; murs, vitrine sur l'allée, comptoir et caisse */
export function crShopShell(S, s, z0, name, bg, fg, clerk) {
  const { f, lab, npc } = S,
    u = v => s * v,
    zc = z0 + 5;
  f(9.4, 3.2, 0.12, 0xfafafa, u(6.3), z0 + 10, 0, true);
  /* vitrine sur l'allée avec porte (z0+6 … z0+8) */
  f(0.08, 2.6, 5.6, 0, u(1.6), z0 + 3.0, 0.1, true, { mat: CRUISE.glass });
  f(0.08, 2.6, 1.6, 0, u(1.6), z0 + 9.0, 0.1, true, { mat: CRUISE.glass });
  f(0.14, 0.1, 10, 0xd4af37, u(1.6), zc, 0, false);
  f(0.14, 0.5, 10, bg, u(1.6), zc, 2.7, false);
  lab(name, '#' + bg.toString(16).padStart(6, '0'), fg, 3.6, 0.42, u(1.52), 2.95, zc, -s * (PI / 2));
  f(9.4, 0.02, 10, 0, u(6.3), zc, 0.008, false, { mat: checker('#fafafa', '#eeeeee'), ts: 2 });
  /* comptoir-caisse au fond (côté hublots) */
  f(0.7, 1.0, 2.6, 0xfafafa, u(9.2), z0 + 7.4, 0, true);
  f(0.75, 0.05, 2.65, bg, u(9.2), z0 + 7.4, 1.0, false);
  f(0.35, 0.25, 0.3, 0x263238, u(9.2), z0 + 6.8, 1.05, false);
  npc(u(10.1), z0 + 7.4, -crR(s), { top: 'long' }, clerk, bg, 0x263238);
  return { u, zc };
}
/* les 4 boutiques (S = pont 2) */
export function buildCruiseShops(S) {
  const { f, spot, npc } = S;
  /* 1. Mode Marine (bâbord, z -8 … 2) : vêtements, cabine d'essayage, chapeaux */
  {
    const z0 = -8,
      { u } = crShopShell(S, -1, z0, 'MODE MARINE', 0x0277bd, '#ffffff', true);
    for (const [x, z] of [
      [3.6, z0 + 2],
      [6.2, z0 + 2],
      [3.6, z0 + 5],
    ]) {
      f(0.5, 1.5, 1.9, 0, u(x), z, 0, true).visible = false; /* portant : on ne passe plus au travers */
      f(0.05, 1.5, 1.8, 0x9e9e9e, u(x), z, 0, false);
      f(0.06, 0.04, 1.8, 0x9e9e9e, u(x), z, 1.5, false);
      for (let k = 0; k < 7; k++)
        f(
          0.4,
          0.75,
          0.06,
          [0xe53935, 0x1e88e5, 0xffffff, 0xffeb3b, 0x43a047, 0xff7043, 0x7e57c2][(k + x) % 7],
          u(x),
          z - 0.75 + k * 0.25,
          0.72,
          false,
        );
    }
    const mq = [
      [8.6, z0 + 1.2, 0xff4081, true],
      [8.6, z0 + 3.0, 0x00897b, false],
    ];
    for (const [x, z, c, fe] of mq) {
      const p = npc(u(x), z, PI / 2, { swim: true, bikini: fe }, fe, c, c);
      p.traverse(o => o.material && o.isMesh && (o.material = M(0xe0e0e0, 0.4)));
      f(0.5, 0.06, 0.5, 0x212121, u(x), z, 0, false);
      f(0.5, 1.8, 0.5, 0, u(x), z, 0, true).visible = false;
    }
    /* cabine d'essayage avec rideau */
    f(1.6, 2.3, 0.08, 0xfafafa, u(3.4), z0 + 8.6, 0, true);
    f(0.08, 2.3, 1.4, 0xfafafa, u(2.6), z0 + 9.3, 0, true);
    f(0.06, 2.1, 1.0, 0xc2185b, u(4.2), z0 + 9.5, 0.15, false);
    f(0.04, 1.4, 0.6, 0, u(3.4), z0 + 9.92, 0.6, false, { mat: CRB.mirror });
    spot(u(3.4), z0 + 9.2, "Cabine d'essayage : essayer des vêtements", () => crLook('ward', 'top', PI), 0.7);
    f(0.3, 1.8, 2.4, 0xefebe9, u(10.8), z0 + 3.0, 0.3, true);
    for (let k = 0; k < 5; k++) {
      const h = S.mesh(
        new THREE.CylinderGeometry(0.22, 0.24, 0.12, 12),
        M([0xf9a825, 0x5d4037, 0xffffff, 0x1565c0, 0xe53935][k], 0.7),
        u(10.7),
        0.9 + (k % 2) * 0.6,
        z0 + 2.0 + k * 0.5,
      );
      h.rotation.z = PI / 2;
    }
    spot(u(9.9), z0 + 3.0, 'Mur des chapeaux : en essayer', () => crLook('ward', 'hat', PI / 2), 0.8);
    spot(
      u(8.3),
      z0 + 7.4,
      'Caisse · Mode Marine',
      () => crShopMenu('Mode Marine', CR_SHOPS.mode, [['Essayer des souliers', () => crLook('ward', 'shoe', PI / 2)]]),
      0.9,
    );
  }
  /* 2. Bijouterie Perle & parfums (bâbord, z 2 … 12) */
  {
    const z0 = 2,
      { u } = crShopShell(S, -1, z0, 'PERLE · BIJOUX & PARFUMS', 0xad1457, '#ffffff', true);
    for (const [x, z] of [
      [4, z0 + 2.5],
      [6.6, z0 + 2.5],
    ]) {
      f(1.8, 0.9, 0.7, 0x3e2723, u(x), z, 0, true);
      f(1.8, 0.3, 0.7, 0, u(x), z, 0.9, false, { mat: CRUISE.glass });
      for (let k = 0; k < 6; k++)
        S.mesh(
          new THREE.TorusGeometry(0.06, 0.015, 6, 12),
          emit([0xffd54f, 0xe0e0e0, 0xf48fb1][k % 3]),
          u(x) - 0.7 + k * 0.28,
          0.95,
          z,
        );
    }
    spot(u(5.3), z0 + 3.6, 'Vitrine : essayer des bijoux', () => crLook('ward', 'acc', 0), 0.9);
    /* présentoir de parfums */
    f(0.5, 1.1, 2.4, 0xfce4ec, u(3.2), z0 + 6.4, 0, true);
    for (let k = 0; k < 6; k++)
      S.mesh(
        new THREE.CylinderGeometry(0.06, 0.07, 0.2, 8),
        M([0xf06292, 0x81d4fa, 0xfff176, 0xce93d8, 0xa5d6a7][k % 5], 0.2),
        u(3.2),
        1.2,
        z0 + 5.4 + k * 0.4,
      );
    spot(
      u(4.1),
      z0 + 6.4,
      'Tester un parfum',
      () => {
        noise(0.25, 6000, 0.08);
        toast('Pschitt! Parfum « ' + CR_PERFUMES[Math.floor(Math.random() * CR_PERFUMES.length)] + ' »… ça sent bon!');
      },
      0.8,
    );
    spot(u(8.3), z0 + 7.4, 'Caisse · Perle', () => crShopMenu('Perle · bijoux & parfums', CR_SHOPS.bijoux), 0.9);
  }
  /* 3. Souvenirs & jouets (tribord, z -8 … 2) */
  {
    const z0 = -8,
      { u } = crShopShell(S, 1, z0, 'SOUVENIRS DU LARGE', 0x00838f, '#ffffff', false);
    crShelf(S, u(10.7), z0 + 3, 3.6, true, [0xe53935, 0x1e88e5, 0xffeb3b, 0x43a047, 0xffffff]);
    crShelf(S, u(5.6), z0 + 9.7, 4.6, false, [0x8d6e63, 0xf8bbd0, 0xffffff, 0x90caf9]);
    /* toutous en pile */
    for (let k = 0; k < 9; k++) {
      const t = S.mesh(
        new THREE.SphereGeometry(0.17, 10, 8),
        M([0xffffff, 0x8d6e63, 0xf8bbd0][k % 3], 0.9),
        u(4 + (k % 3) * 0.35),
        0.95 + Math.floor(k / 3) * 0.28,
        z0 + 3 + ((k * 0.3) % 0.6),
      );
      void t;
    }
    f(1.4, 0.8, 1.0, 0x00838f, u(4.3), z0 + 3.2, 0, true);
    /* tourniquet de cartes postales, maquette du navire */
    f(1.6, 0.9, 0.6, 0x3e2723, u(6.6), z0 + 1.2, 0, true);
    f(1.2, 0.25, 0.3, 0xffffff, u(6.6), z0 + 1.2, 0.9, false);
    f(1.0, 0.18, 0.28, 0x0d1b3d, u(6.6), z0 + 1.2, 0.82, false);
    spot(
      u(4.3),
      z0 + 4.4,
      'Toutous du navire',
      () => crShopMenu('Souvenirs du large · toutous', CR_SHOPS.souvenirs.slice(0, 3)),
      0.8,
    );
    spot(u(8.3), z0 + 7.4, 'Caisse · Souvenirs', () =>
      crShopMenu('Souvenirs du large', CR_SHOPS.souvenirs, [
        [
          'Photo souvenir avec la mascotte',
          () => {
            noise(0.12, 5000, 0.12);
            toast('Clic! Photo avec Capitaine Moustache.');
          },
        ],
      ]),
    );
    const mas = npc(u(4.5), z0 + 6.5, PI / 2, { hat: 'cap', beard: true }, false, 0xffffff, 0x0d47a1);
    mas.scale.setScalar(1.15);
  }
  /* 4. Bonbons & chocolats (tribord, z 2 … 12) */
  {
    const z0 = 2,
      { u } = crShopShell(S, 1, z0, 'BONBONS & CHOCOLATS', 0xf06292, '#ffffff', true);
    for (let r = 0; r < 2; r++)
      for (let k = 0; k < 6; k++) {
        const x = 3.4 + k * 0.62,
          z = z0 + 2.2 + r * 1.8;
        f(0.55, 0.8, 0.55, 0xfafafa, u(x), z, 0, true);
        S.mesh(
          new THREE.SphereGeometry(0.22, 10, 6, 0, PI * 2, 0, PI / 2),
          M([0xe53935, 0xffeb3b, 0x43a047, 0x1e88e5, 0xff9800, 0xab47bc][(k + r) % 6], 0.5),
          u(x),
          0.8,
          z,
        );
      }
    spot(
      u(5),
      z0 + 3.1,
      'Bar à bonbons : remplir un sac',
      () => buy(4, 'Un gros sac de jujubes et de réglisses!'),
      0.9,
    );
    crShelf(S, u(10.7), z0 + 3, 3.6, true, [0x5d4037, 0x795548, 0xd7ccc8, 0xffd54f]);
    spot(
      u(9.8),
      z0 + 3,
      'Goûter un échantillon de chocolat',
      () => {
        setFx(1.3, 10, 'Sucre!');
        toast('Mmm! Chocolat noir à la fleur de sel.');
      },
      0.8,
    );
    spot(u(8.3), z0 + 7.4, 'Caisse · Bonbons', () => crShopMenu('Bonbons & chocolats', CR_SHOPS.bonbons), 0.9);
  }
  crShopExtras(S);
}
export const CR_TEES = ['Rayures marines', 'Ancre dorée', 'Baleine bleue', 'Coucher de soleil', 'Phare de Petiteville'];
export const CR_DEALS = [
  ['Lunettes de soleil roses', 5],
  ['Bob de pêcheur', 4],
  ['Gougounes fluo', 3],
  ['Bandana de pirate', 2],
  ['Bas de laine « capitaine »', 3],
];
/* miroir sur pied : se placer devant et prendre la pose (même geste qu'au lavabo) */
export function crMirror(S, x, z, rot) {
  const fx = Math.round(Math.sin(rot)),
    fz = Math.round(Math.cos(rot));
  const m = S.mesh(new THREE.PlaneGeometry(0.8, 1.7), CRB.mirror, x, 1.05, z);
  m.rotation.y = rot;
  S.f(fz ? 0.9 : 0.05, 1.9, fx ? 0.9 : 0.05, 0xd4af37, x - fx * 0.03, z - fz * 0.03, 0.1, false);
  S.spot(
    x + fx * 0.8,
    z + fz * 0.8,
    'Grand miroir : prendre la pose',
    () => {
      CRB.sink = { x: S.X + x, z: S.Z + z, fx, fz, rot, fy: S.fy };
      crSinkGo('flex');
    },
    0.7,
  );
}
/* détails et activités en plus dans les boutiques */
export function crShopExtras(S) {
  const { f, spot, anim } = S;
  /* Mode Marine (bâbord, z -8 … 2) : table de t-shirts pliés, bac des soldes, grand miroir, mur de souliers */
  {
    const u = v => -v,
      z0 = -8;
    f(1.5, 0.8, 0.9, 0xd7ccc8, u(6.4), z0 + 5.4, 0, true);
    for (let k = 0; k < 6; k++)
      f(
        0.4,
        0.06 + (k % 3) * 0.05,
        0.3,
        [0xe53935, 0x1e88e5, 0xffffff, 0x43a047, 0xffeb3b, 0x0d47a1][k],
        u(5.9 + (k % 3) * 0.5),
        z0 + 5.15 + Math.floor(k / 3) * 0.5,
        0.8,
        false,
      );
    spot(
      u(6.4),
      z0 + 4.5,
      'Table des t-shirts : choisir un motif',
      () =>
        crPick(
          'T-shirts · 15 $',
          CR_TEES.map(n => [n, () => buy(15, 'T-shirt « ' + n + ' » acheté!')]),
        ),
      0.8,
    );
    f(1.1, 0.5, 0.8, 0xff7043, u(5.6), z0 + 7.6, 0, true);
    for (let k = 0; k < 8; k++)
      f(
        0.25,
        0.08,
        0.2,
        [0xf06292, 0xffeb3b, 0x4fc3f7, 0x81c784][k % 4],
        u(5.25 + (k % 4) * 0.23),
        z0 + 7.4 + Math.floor(k / 4) * 0.35,
        0.5,
        false,
      );
    S.lab('SOLDES -70 %', '#ff7043', '#ffffff', 1, 0.25, u(5.6), 0.8, z0 + 7.18, PI);
    spot(
      u(5.6),
      z0 + 6.8,
      'Fouiller dans le bac des soldes',
      () => {
        const d = CR_DEALS[Math.floor(Math.random() * CR_DEALS.length)];
        noise(0.4, 1200, 0.06);
        buy(d[1], 'Aubaine! ' + d[0] + ' pour ' + d[1] + ' $.');
      },
      0.8,
    );
    crMirror(S, u(7.6), z0 + 9.88, PI);
    f(0.4, 1.8, 1.7, 0, u(10.8), z0 + 5.5, 0, true).visible = false; /* mur de souliers */
    for (let r = 0; r < 3; r++) {
      f(0.35, 0.03, 1.6, 0xefebe9, u(10.8), z0 + 5.5, 0.5 + r * 0.5, false);
      for (let k = 0; k < 3; k++)
        f(
          0.26,
          0.1,
          0.12,
          [0x212121, 0xffffff, 0x8d6e63, 0xe53935][(k + r) % 4],
          u(10.75),
          z0 + 4.95 + k * 0.5,
          0.53 + r * 0.5,
          false,
        );
    }
  }
  /* Perle (bâbord, z 2 … 12) : présentoir de montres, bustes avec colliers, miroir, gravure */
  {
    const u = v => -v,
      z0 = 2;
    f(1.0, 1.0, 0.6, 0x3e2723, u(6.6), z0 + 6.2, 0, true);
    f(1.0, 0.3, 0.6, 0, u(6.6), z0 + 6.2, 1.0, false, { mat: CRUISE.glass });
    for (let k = 0; k < 4; k++)
      S.mesh(
        new THREE.CylinderGeometry(0.07, 0.07, 0.02, 12),
        emit([0xffd54f, 0xe0e0e0][k % 2]),
        u(6.25 + k * 0.23),
        1.03,
        z0 + 6.2,
      );
    spot(
      u(6.6),
      z0 + 5.4,
      'Essayer une montre',
      () =>
        toast(
          [
            'Montre de plongée : parfaite à ton poignet!',
            'Montre dorée : très chic!',
            'Montre intelligente : 12 000 pas aujourd’hui!',
          ][Math.floor(Math.random() * 3)],
        ),
      0.7,
    );
    for (const [z, c] of [
      [z0 + 0.8, 0xffffff],
      [z0 + 1.6, 0xffd54f],
    ]) {
      f(0.3, 1.2, 0.3, 0x212121, u(8.8), z, 0, true);
      S.mesh(new THREE.SphereGeometry(0.16, 10, 8), M(0x212121, 0.5), u(8.8), 1.35, z);
      S.mesh(new THREE.TorusGeometry(0.14, 0.02, 6, 16), emit(c), u(8.8), 1.2, z).rotation.x = PI / 2;
    }
    crMirror(S, u(5.4), z0 + 9.88, PI);
    spot(
      u(8.3),
      z0 + 9.0,
      'Faire graver un bracelet (25 $)',
      () => {
        const n = ['Capitaine', 'Matelot', 'Sirène', 'Moussaillon', 'Amiral'][Math.floor(Math.random() * 5)];
        noise(1.2, 4000, 0.04);
        buy(25, 'Bracelet gravé : « ' + n + ' de l’Étoile Boréale »!');
      },
      0.7,
    );
  }
  /* Souvenirs (tribord, z -8 … 2) : tourniquet de cartes qui tourne, boules à neige, câlin à la mascotte */
  {
    const u = v => v,
      z0 = -8;
    const rack = S.mesh(new THREE.CylinderGeometry(0.32, 0.32, 1.2, 6), M(0xffffff, 0.6), u(6.6), 1.0, z0 + 5.2);
    for (let k = 0; k < 6; k++) {
      const c = new THREE.Mesh(
        new THREE.PlaneGeometry(0.22, 0.3),
        M([0x4fc3f7, 0xffb74d, 0x81c784, 0xf06292, 0xfff176, 0x9575cd][k], 0.7),
      );
      const a = (k / 6) * PI * 2;
      c.position.set(Math.sin(a) * 0.33, 0.2 - (k % 2) * 0.4, Math.cos(a) * 0.33);
      c.rotation.y = a;
      rack.add(c);
    }
    f(0.7, 1.6, 0.7, 0, u(6.6), z0 + 5.2, 0, true).visible = false;
    let spin = 0;
    anim(dt => {
      spin = Math.max(0, spin - (dt || 0.016));
      if (spin > 0) rack.rotation.y += (dt || 0.016) * spin * 3;
    });
    spot(
      u(6.6),
      z0 + 4.3,
      'Cartes postales : en écrire une',
      () => {
        spin = 2;
        crPick('Carte postale · 2 $', [
          ['À grand-maman', () => buy(2, 'Envoyée : « Grand-maman, il fait beau et il y a des dauphins! »')],
          ['À un ami', () => buy(2, 'Envoyée : « Tu devrais voir la glissade sur le pont 4! »')],
          ['À la maison', () => buy(2, 'Envoyée : « On se voit au retour! »')],
        ]);
      },
      0.8,
    );
    f(1.2, 0.9, 0.5, 0x3e2723, u(8.9), z0 + 9.6, 0, true);
    for (let k = 0; k < 4; k++) {
      S.mesh(
        new THREE.SphereGeometry(0.11, 12, 8),
        new THREE.MeshStandardMaterial({ color: 0xe1f5fe, transparent: true, opacity: 0.6 }),
        u(8.45 + k * 0.3),
        1.03,
        z0 + 9.6,
      );
      S.f(0.16, 0.06, 0.16, 0x5d4037, u(8.45 + k * 0.3), z0 + 9.6, 0.9, false);
    }
    spot(
      u(8.9),
      z0 + 8.9,
      'Secouer une boule à neige',
      () => {
        noise(0.6, 6000, 0.05);
        toast('Shake shake… la neige tombe sur le petit navire!');
      },
      0.7,
    );
    spot(
      u(4.5),
      z0 + 7.4,
      'Faire un câlin à Capitaine Moustache',
      () => {
        startEmote('wave');
        toast('Câlin! « Bienvenue à bord, moussaillon! »');
      },
      0.8,
    );
  }
  /* Bonbons (tribord, z 2 … 12) : fontaine de chocolat, barbe à papa, arbre à sucettes */
  {
    const u = v => v,
      z0 = 2;
    f(1.0, 0.9, 1.0, 0xfafafa, u(5.8), z0 + 7.2, 0, true);
    const tiers = [];
    for (let k = 0; k < 3; k++)
      tiers.push(
        S.mesh(
          new THREE.CylinderGeometry(0.38 - k * 0.11, 0.4 - k * 0.11, 0.12, 16),
          M(0x5d4037, 0.25),
          u(5.8),
          0.98 + k * 0.2,
          z0 + 7.2,
        ),
      );
    S.mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.5, 8), M(0x3e2723, 0.2), u(5.8), 1.2, z0 + 7.2);
    anim(() => tiers.forEach((t, k) => (t.scale.y = 1 + Math.sin(PV.t * 6 + k) * 0.15)));
    spot(
      u(5.8),
      z0 + 6.3,
      'Fontaine de chocolat : tremper une fraise (3 $)',
      () => {
        buy(3, 'Une fraise trempée dans le chocolat chaud!', 'choco');
      },
      0.8,
    );
    f(0.7, 0.8, 0.7, 0xf48fb1, u(3.7), z0 + 7.6, 0, true);
    const cc = S.mesh(new THREE.SphereGeometry(0.28, 12, 8), M(0xf8bbd0, 0.9), u(3.7), 1.1, z0 + 7.6);
    anim(() => (cc.rotation.y += 0.05));
    spot(
      u(3.7),
      z0 + 6.7,
      'Barbe à papa (4 $)',
      () => {
        if (PV.money < 4) return toast("Pas assez d'argent.");
        buy(4, 'Une barbe à papa rose géante!');
        setFx(1.3, 15, 'Sucre!');
      },
      0.8,
    );
    S.mesh(new THREE.CylinderGeometry(0.05, 0.08, 1.4, 8), M(0xffffff, 0.5), u(8.2), 0.7, z0 + 1.0);
    for (let k = 0; k < 10; k++) {
      const a = k * 0.63;
      S.mesh(
        new THREE.CylinderGeometry(0.12, 0.12, 0.03, 12),
        M([0xe53935, 0xffeb3b, 0x43a047, 0x1e88e5, 0xab47bc][k % 5], 0.4),
        u(8.2) + Math.cos(a) * 0.3,
        1.2 + (k % 3) * 0.2,
        z0 + 1.0 + Math.sin(a) * 0.3,
      ).rotation.x = PI / 2;
    }
    spot(u(8.2), z0 + 1.9, 'Arbre à sucettes : en choisir une (2 $)', () => buy(2, 'Une sucette arc-en-ciel!'), 0.7);
  }
}
