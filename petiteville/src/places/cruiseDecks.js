import * as THREE from 'three';
import { PV } from '../core/state.js';
import { noise, tone } from '../audio.js';
import { walkAnim } from '../characters.js';
import { PI, scene } from '../core/engine.js';
import { M, T, TM, checker, emit, label, tex } from '../core/textures.js';
import { songMenu } from '../music.js';
import { shell } from './buildings.js';
import { panel } from './casino.js';
import { B, spots } from './city.js';
import { CRUISE, CR_DECKS, cruiseLift, leaveShip } from './cruise.js';
import { hShower, hToilet, hTv } from './hotel.js';
import { hold, setFx } from '../player/eat.js';
import { openLook } from '../player/look.js';
import { setPose } from '../player/player.js';
import { buy, toast } from '../ui/hud.js';
import { closeMenu } from '../ui/menus.js';

/* ---------- ÉTOILE BORÉALE : ponts 1 à 3 (intérieurs) ---------- */
/* menus : [objet, nom, prix, message] ; prix 0 = inclus dans la croisière */
export const CR_FOOD = {
  dinner: [
    ['soupe', 'Entrée : soupe aux légumes', 0, 'Une bonne soupe chaude!'],
    ['poulet', 'Plat : poulet rôti', 0, 'Poulet rôti, sauce au poivre!'],
    ['lasagne', 'Plat : lasagne du chef', 0, 'Lasagne gratinée!'],
    ['tourtiere', 'Plat : tourtière', 0, 'Une tourtière comme chez grand-maman!'],
    ['gateau', 'Dessert : gâteau au chocolat', 0, 'Gâteau au chocolat!'],
    ['the', 'Thé glacé', 0, 'Un thé glacé!'],
  ],
  dessert: [
    ['gateau', 'Gâteau forêt-noire', 0, 'Une belle part de gâteau!'],
    ['brownie', 'Brownie', 0, 'Un brownie fondant!'],
    ['biscuits', 'Biscuits', 0, 'Des biscuits tout chauds!'],
    ['pouding', 'Pouding chômeur', 0, 'Pouding chômeur au sirop!'],
    ['icecream', 'Crème glacée molle', 0, 'Une crème glacée molle!'],
  ],
  grill: [
    ['poulet', 'Poulet BBQ', 14, 'Poulet grillé sur le BBQ!'],
    ['macaroni', 'Macaroni au fromage', 9, 'Macaroni bien crémeux!'],
    ['poutine', 'Poutine du capitaine', 10, 'Une poutine!'],
    ['hotdog', 'Hot-dog géant', 6, 'Un hot-dog géant!'],
    ['beer', 'Bière en fût', 7, 'Une bière froide!'],
  ],
  pizza: [
    ['pizza', 'Pizza Marina', 8, 'Une pointe de pizza!'],
    ['lasagne', 'Lasagne', 13, 'Lasagne gratinée!'],
    ['spaghetti', 'Spaghetti', 12, 'Spaghetti sauce à la viande!'],
    ['soda', 'Liqueur', 3, 'Une liqueur!'],
  ],
  creme: [
    ['icecream', 'Cornet de crème glacée', 5, 'Un cornet!'],
    ['popsicle', 'Popsicle', 3, 'Un popsicle!'],
    ['cafe', 'Café latté', 4, 'Un latté!'],
    ['donut', 'Beigne', 3, 'Un beigne!'],
    ['muffin', 'Muffin aux bleuets', 3, 'Un muffin!'],
  ],
  bar: [
    ['pina', 'Piña colada', 9, 'Une piña colada!'],
    ['mojito', 'Mojito', 9, 'Un mojito bien frais!'],
    ['daiquiri', 'Daïquiri aux fraises', 9, 'Un daïquiri!'],
    ['beer', 'Bière', 7, 'Une bière!'],
    ['lemonade', 'Limonade', 4, 'Une limonade!'],
  ],
  minibar: [
    ['water', "Bouteille d'eau", 3, "De l'eau fraîche!"],
    ['soda', 'Liqueur', 4, 'Une liqueur!'],
    ['chips', 'Chips', 5, 'Des chips!'],
    ['beer', 'Bière', 8, 'Une bière du minibar!'],
  ],
  room: [
    ['sandwich', 'Club sandwich', 12, 'Le club sandwich est arrivé!'],
    ['spaghetti', 'Spaghetti', 14, 'Les spaghetti sont arrivés!'],
    ['pancakes', 'Crêpes du matin', 10, 'Les crêpes sont arrivées!'],
    ['gateau', 'Gâteau au chocolat', 8, 'Le gâteau est arrivé!'],
    ['cafe', 'Café', 4, 'Le café est arrivé!'],
  ],
};
export function crMenu(title, k) {
  const F = CR_FOOD[k];
  panel(
    title,
    '<div class="gbtns">' +
      F.map(([, n, c], j) => `<button data-a="${j}"><b>${n}</b> · ${c ? c + ' $' : 'inclus'}</button>`).join('') +
      '</div>',
    a => {
      const f = F[+a];
      if (!f) return;
      closeMenu();
      if (k !== 'room') return buy(f[2], f[3], f[0]);
      if (PV.money < f[2]) return toast("Pas assez d'argent. Ramasse des pièces!");
      buy(f[2], 'Commande passée! Ça arrive dans un instant…');
      setTimeout(() => {
        noise(0.08, 900, 0.2);
        noise(0.08, 900, 0.2, 0.25);
        toast('Toc toc! Service aux chambres : ' + f[3]);
        hold(f[0]);
      }, 2500);
    },
  );
}
export function crSeaMat() {
  if (!CRUISE.seaMat) {
    const t = tex((g, S) => {
      const sg = g.createLinearGradient(0, 0, 0, S * 0.55);
      sg.addColorStop(0, '#7ec8f0');
      sg.addColorStop(1, '#d8f0fb');
      g.fillStyle = sg;
      g.fillRect(0, 0, S, S * 0.55);
      const wg = g.createLinearGradient(0, S * 0.55, 0, S);
      wg.addColorStop(0, '#2a7fb8');
      wg.addColorStop(1, '#0f4a73');
      g.fillStyle = wg;
      g.fillRect(0, S * 0.55, S, S * 0.45);
      g.fillStyle = 'rgba(255,255,255,.35)';
      for (let i = 0; i < 40; i++) g.fillRect(Math.random() * S, S * 0.58 + Math.random() * S * 0.4, 10, 2);
      g.fillStyle = '#fff';
      g.beginPath();
      g.ellipse(S * 0.3, S * 0.18, 30, 8, 0, 0, PI * 2);
      g.ellipse(S * 0.75, S * 0.28, 22, 6, 0, 0, PI * 2);
      g.fill();
    });
    CRUISE.seaMat = new THREE.MeshStandardMaterial({
      map: t,
      emissive: 0xffffff,
      emissiveMap: t,
      emissiveIntensity: 0.6,
    });
  }
  return CRUISE.seaMat;
}
/* un pont : intérieur (shell) + ascenseurs au fond (z = D/2) ; on n'en sort que par l'ascenseur ou la passerelle */
export function crDeck(n, W, D, wallC, floorMat, h = 3.2, ox0) {
  const i = B.length;
  B.push({ n: 'Étoile Boréale · ' + CR_DECKS[n][0], k: 'cruise' });
  CRUISE.decks[n] = i;
  const S = shell(i, W, D, wallC, floorMat, h, ox0);
  const { f, spot, ox } = S;
  f(2.2, h, 0.3, wallC, 0, D / 2 + 0.15, 0, true);
  for (const x of [-2.2, 2.2]) {
    f(2.6, 3, 0.4, 0xb0bec5, x, D / 2 - 0.2, 0, true);
    f(1, 2.3, 0.05, 0xd4af37, x - 0.52, D / 2 - 0.43, 0, false);
    f(1, 2.3, 0.05, 0xd4af37, x + 0.52, D / 2 - 0.43, 0, false);
  }
  const l = label('ASCENSEURS · ' + CR_DECKS[n][0].toUpperCase(), '#0d1b3d', '#f2c27b', 5.4, 0.5);
  l.position.set(ox, 2.7, D / 2 - 0.43);
  l.rotation.y = PI;
  spot(0, D / 2 - 2.2, "Prendre l'ascenseur", cruiseLift, 1.6);
  return S;
}
/* PNJ assis (jambes pliées, hauteur du siège sh) */
export function crSitNpc(S, x, z, rot, o, fem, shirt, pants, sh = 0.47) {
  const p = S.npc(x, z, rot, o, fem, shirt, pants);
  p.userData.legs.forEach(l => (l.rotation.x = -PI / 2));
  p.position.y = sh - 0.8 * p.userData.hs;
  return p;
}
/* table ronde avec 4 chaises */
export function crTable(S, x, z, cloth = 0xffffff) {
  const { f, ox, oz } = S;
  const t = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 0.06, 20), M(cloth, 0.8));
  t.position.set(ox + x, 0.76, oz + z);
  scene.add(t);
  f(0.16, 0.74, 0.16, 0x5d4037, x, z, 0, true);
  for (const [dx, dz] of [
    [0, -1.4],
    [0, 1.4],
    [-1.4, 0],
    [1.4, 0],
  ])
    f(0.5, 0.47, 0.5, 0x8d6e63, x + dx, z + dz, 0, false);
}
/* une cabine : côté s (−1 ou 1), centrée en zc (11 m de long), numéro num */
export function crCabin(S, s, zc, num, wallC) {
  const { f, spot, seat, ox, oz } = S,
    X = u => s * (1.6 + u),
    bc = [0x5c6bc0, 0x26a69a, 0xef5350, 0x8d6e63, 0xffb300, 0x7e57c2][num % 6];
  /* mur du corridor avec la porte */
  f(0.2, 3.2, 8.3, wallC, X(0), zc - 1.35, 0, true);
  f(0.2, 3.2, 1.3, wallC, X(0), zc + 4.85, 0, true);
  f(0.2, 0.6, 1.4, wallC, X(0), zc + 3.5, 2.6, false);
  {
    const l = label('CABINE ' + num, '#0d1b3d', '#f2c27b', 1.8, 0.4);
    l.position.set(ox + X(0) - s * 0.12, 2.3, oz + zc + 1.6);
    l.rotation.y = (-s * PI) / 2;
  }
  f(13.2, 0.02, 10.8, 0, X(6.7), zc, 0.006, false, {
    mat: M([0xd7ccc8, 0xcfd8dc, 0xe0d6c8][num % 3], 0.95),
    shadow: false,
  });
  /* salle de bain */
  f(0.15, 2.6, 3.9, 0xffffff, X(3.2), zc - 3.55, 0, true);
  f(2, 2.6, 0.15, 0xffffff, X(1), zc - 1.6, 0, true);
  f(3.1, 0.02, 3.8, 0, X(1.6), zc - 3.55, 0.008, false, { mat: checker('#ffffff', '#b3e5fc'), ts: 1, shadow: false });
  hShower(S, X(0.7), zc - 4.9, 1);
  hToilet(S, X(2.5), zc - 5.05, 0);
  /* garde-robe */
  f(0.6, 2.2, 1.6, 0x8d6e63, X(3.6), zc - 0.6, 0, true);
  spot(X(4.6), zc - 0.6, 'Garde-robe : changer de tenue', () => openLook('ward', 'tenues'), 0.9);
  /* lit */
  f(2.4, 0.4, 2.7, 0x6d4c41, X(8), zc - 4.1, 0, true);
  f(2.2, 0.25, 2.5, 0xffffff, X(8), zc - 4.1, 0.4, false);
  f(2.25, 0.08, 1.7, bc, X(8), zc - 3.6, 0.65, false);
  for (const d of [-0.55, 0.55]) f(0.8, 0.16, 0.45, 0xffffff, X(8) + d, zc - 5.05, 0.65, false);
  f(2.6, 1.3, 0.15, 0x5d4037, X(8), zc - 5.45, 0, false);
  for (const u of [6.4, 9.6]) {
    f(0.5, 0.55, 0.5, 0x6d4c41, X(u), zc - 5.1, 0, true);
    const lp = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.16, 0.25, 12), emit(0xfff3c4));
    lp.position.set(ox + X(u), 0.68, oz + zc - 5.1);
    scene.add(lp);
  }
  f(0.25, 0.1, 0.18, 0x212121, X(9.6) + 0.12, zc - 5.0, 0.55, false);
  spot(
    X(8.7),
    zc - 2.2,
    'Dormir dans la cabine ' + num,
    () => {
      setPose('lie', ox + X(8), oz + zc - 4.4, 0, 'sleep', [ox + X(8.7), oz + zc - 2.2], 0.66);
      setFx(1.25, 30, 'Bien reposé');
      toast('Zzz… bercé par les vagues dans la cabine ' + num + '!');
    },
    0.9,
  );
  /* télé (mêmes chaînes que partout) */
  f(1.8, 0.75, 0.5, 0x4e342e, X(8), zc + 5.15, 0, true);
  const TV = hTv(S, X(8), zc + 5.32, PI);
  TV.mesh.position.y = 1.45;
  f(1.45, 0.86, 0.04, 0x111111, X(8), zc + 5.36, 1.02, false);
  spot(
    X(7.2),
    zc - 2.1,
    'Regarder la télé',
    () => {
      setPose('sit', ox + X(7.4), oz + zc - 3, 0, 'tv', [ox + X(7.2), oz + zc - 2.1], 0.66);
      PV.tvOn = TV;
    },
    0.8,
  );
  spot(X(10.6), zc - 3.6, 'Téléphone : service aux chambres', () => crMenu('Service aux chambres', 'room'), 0.8);
  /* minibar */
  f(0.6, 0.85, 0.5, 0x37474f, X(5.6), zc + 5.1, 0, true);
  spot(X(5.6), zc + 4.1, 'Minibar', () => crMenu('Minibar de la cabine', 'minibar'), 0.8);
  /* balcon : baie vitrée, 2 chaises, vue sur la mer */
  const gm = CRUISE.glass;
  f(0.08, 2.6, 8, 0, X(12), zc - 1.5, 0, true, { mat: gm, shadow: false });
  f(0.08, 2.6, 1.4, 0, X(12), zc + 4.8, 0, true, { mat: gm, shadow: false });
  f(1.3, 0.02, 10.8, 0x9e9e9e, X(12.7), zc, 0.01, false, { shadow: false });
  f(0.06, 1, 10.8, 0xffffff, X(13.25), zc, 0, false);
  for (const d of [-1, 0.4]) f(0.55, 0.45, 0.55, 0xeceff1, X(12.7), zc + d, 0, false);
  {
    const v = new THREE.Mesh(new THREE.PlaneGeometry(10.9, 3.2), crSeaMat());
    v.position.set(ox + s * 14.83, 1.6, oz + zc);
    v.rotation.y = (-s * PI) / 2;
    scene.add(v);
  }
  seat(X(12.7), zc + 0.4, (s * PI) / 2, 0.45, [X(12.6), zc + 3.3], 'Profiter du balcon', 'balcon');
}
/* ----- PONT 1 : corridor, 12 cabines, suite royale ----- */
export function buildCruiseCabins() {
  const wallC = 0xf3ead8,
    S = crDeck(0, 30, 100, wallC, TM(T.wood(0x9c7a55), 'crparq'), 3.2);
  const { f, spot, seat, npc, anim, ox, oz } = S;
  CRUISE.glass = new THREE.MeshStandardMaterial({ color: 0xb3e5fc, transparent: true, opacity: 0.35, roughness: 0.05 });
  f(3.2, 0.02, 66, 0, 0, 5, 0.005, false, { mat: checker('#1f4e79', '#1a4268'), ts: 2, shadow: false });
  for (let k = 0; k < 6; k++)
    for (const s of [-1, 1]) {
      const zc = -22.5 + k * 11;
      if (k > 0) f(13.4, 3.2, 0.2, wallC, s * 8.3, zc - 5.5, 0, true);
      crCabin(S, s, zc, (s < 0 ? 100 : 200) + k + 1, wallC);
    }
  for (const s of [-1, 1]) f(13.4, 3.2, 0.2, wallC, s * 8.3, 38, 0, true);
  /* femme de chambre qui pousse son chariot dans le corridor */
  {
    const m = npc(0, 10, 0, { top: 'long' }, true, 0x37474f, 0x263238);
    const cart = S.f(0.8, 0.9, 0.6, 0x90a4ae, 0, 9, 0, false, { shadow: false });
    anim(() => {
      const u = Math.sin(PV.t * 0.08),
        z = 5 + u * 26,
        dir = Math.cos(PV.t * 0.08) > 0 ? 1 : -1;
      m.position.set(ox, 0, oz + z);
      m.rotation.y = dir > 0 ? 0 : PI;
      walkAnim(m, PV.t * 6, 0.4);
      cart.position.set(ox, 0.45, oz + z + dir * 0.9);
    });
  }
  /* hall des ascenseurs */
  for (const x of [-12, 12]) {
    f(0.8, 0.6, 0.8, 0xd4af37, x, 46, 0, true);
    const pl = new THREE.Mesh(new THREE.SphereGeometry(0.6, 10, 8), M(0x3f7a33, 0.9));
    pl.position.set(ox + x, 1.1, oz + 46);
    scene.add(pl);
  }
  {
    const l = label('CABINES 101-106 ◀   ▶ 201-206 · SUITE ROYALE ▲', '#0d1b3d', '#ffffff', 7, 0.6);
    l.position.set(ox, 2.2, oz + 38.12);
  }
  /* suite royale à la proue */
  f(14.2, 3.2, 0.2, wallC, -7.9, -28, 0, true);
  f(14.2, 3.2, 0.2, wallC, 7.9, -28, 0, true);
  {
    const l = label('SUITE ROYALE', '#4a148c', '#f2c27b', 3, 0.5);
    l.position.set(ox, 2.6, oz - 27.88);
  }
  f(30, 0.02, 22, 0, 0, -39, 0.006, false, { mat: TM(T.wood(0x5d4037), 'crsuite'), ts: 2, shadow: false });
  {
    const v = new THREE.Mesh(new THREE.PlaneGeometry(29.6, 3.2), crSeaMat());
    v.position.set(ox, 1.6, oz - 49.83);
    scene.add(v);
  }
  f(3.2, 0.45, 3.4, 0x6d4c41, 8, -45.5, 0, true);
  f(3, 0.28, 3.2, 0xffffff, 8, -45.5, 0.45, false);
  f(3.05, 0.08, 2, 0x6a1b9a, 8, -44.8, 0.73, false);
  f(3.4, 1.5, 0.15, 0xd4af37, 8, -47.25, 0, false);
  spot(
    9.8,
    -43,
    'Dormir dans le lit king',
    () => {
      setPose('lie', ox + 8, oz - 45.8, 0, 'sleep', [ox + 9.8, oz - 43], 0.76);
      setFx(1.3, 40, 'Repos royal');
      toast('Zzz… le grand luxe dans la suite royale!');
    },
    1,
  );
  const TV = hTv(S, 8, -28.25, 0, 2.4, 1.35);
  TV.mesh.position.y = 1.6;
  seat(6, -42.6, PI, 0.75, [6, -41.4], 'Regarder la télé du lit', 'tv');
  crTvSeat(TV);
  /* jacuzzi */
  {
    const j = new THREE.Mesh(new THREE.CylinderGeometry(1.7, 1.7, 0.7, 24), M(0xeceff1, 0.4));
    j.position.set(ox - 9, 0.35, oz - 45);
    scene.add(j);
    const w = new THREE.Mesh(new THREE.CircleGeometry(1.5, 24), M(0x4fc3f7, 0.1));
    w.rotation.x = -PI / 2;
    w.position.set(ox - 9, 0.68, oz - 45);
    scene.add(w);
    spot(
      -9,
      -42.6,
      'Jacuzzi de la suite',
      () => {
        setPose('sit', ox - 9, oz - 45, 0, 'jacuzzi', [ox - 9, oz - 42.6], 0.35);
        noise(1.2, 2500, 0.08);
        toast('Ahhh… les bulles chaudes avec vue sur la mer.');
      },
      1,
    );
  }
  f(4, 0.45, 1, 0x37474f, -9, -34.5, 0, true);
  f(4, 0.6, 0.25, 0x37474f, -9, -34, 0.45, false);
  f(1.6, 0.4, 0.9, 0x5d4037, -9, -36.4, 0, true);
  seat(-9, -34.6, PI, 0.45, [-9, -33.2], 'Sofa du salon');
  f(2.4, 1.05, 0.7, 0x3e2723, 0, -46, 0, true);
  spot(0, -44.8, 'Cocktail de bienvenue', () => {
    hold('pina');
    toast('Une piña colada offerte par le capitaine!');
  });
  f(0.6, 0.5, 0.5, 0x616161, 13.5, -46.5, 0.8, false);
  spot(12.6, -45, 'Coffre-fort', () => {
    tone(880, 0.08, 0, 'square', 0.05);
    tone(1175, 0.12, 0.1, 'square', 0.05);
    toast('Bip bip! Tes objets de valeur sont en sécurité.');
  });
  f(0.6, 2.2, 1.8, 0x8d6e63, 3, -29.2, 0, true);
  spot(3, -30.6, 'Garde-robe de la suite', () => openLook('ward', 'tenues'), 0.9);
  f(0.15, 2.6, 3, 0xffffff, 10.8, -29.5, 0, true);
  hShower(S, 14, -29.3, -1);
  hToilet(S, 12, -28.7, PI);
  npc(-3, -30, PI, { uniform: 'waiter' }, false);
  spot(-3, -31.4, 'Appeler le majordome', () => crMenu('Majordome · service privé', 'room'));
}
/* le dernier siège ajouté allume aussi la télé TV */
export function crTvSeat(TV) {
  const sp = spots[spots.length - 1],
    act = sp.act;
  sp.act = () => {
    act();
    PV.tvOn = TV;
  };
}
/* ----- PONT 2 : réception, boutiques, salle à manger ----- */
export const CR_SHOPS = [
  {
    n: 'HORS TAXES',
    c: '#6a1b9a',
    items: [
      ['Parfum Brise marine', 45, 'Ça sent la mer!'],
      ['Montre de plongée', 120, 'Étanche à 200 m!'],
      ['Lunettes de soleil', 25, 'Style capitaine!'],
      ['Chocolat chaud', 4, 'Un chocolat chaud!', 'choco'],
    ],
  },
  {
    n: 'SOUVENIRS DU LARGE',
    c: '#00838f',
    items: [
      ['T-shirt Étoile Boréale', 18, 'Tu fais vraiment touriste!'],
      ['Casquette de capitaine', 15, 'À vos ordres, capitaine!'],
      ['Boule à neige du navire', 8, 'Trop mignon!'],
      ['Bande dessinée de pirates', 6, 'Bonne lecture!', 'comic'],
    ],
  },
  {
    n: 'BIJOUTERIE PERLE',
    c: '#ad1457',
    items: [
      ['Collier de perles', 95, 'Magnifique!'],
      ['Bracelet ancre', 40, 'Très marin!'],
      ['Bague étoile de mer', 60, 'Elle brille!'],
    ],
  },
  {
    n: 'MODE PLAGE',
    c: '#ef6c00',
    items: [
      ['Maillot de bain', 30, 'Prêt pour la piscine!'],
      ['Paréo', 22, 'Très chic!'],
      ['Sandales', 18, 'Confortables!'],
    ],
  },
];
export function crShop(sh) {
  panel(
    sh.n,
    '<div class="gbtns">' +
      sh.items.map(([n, p], j) => `<button data-a="${j}"><b>${n}</b> · ${p} $</button>`).join('') +
      '</div>',
    a => {
      const it = sh.items[+a];
      if (!it) return;
      closeMenu();
      buy(it[1], 'Acheté : ' + it[0] + '! ' + it[2], it[3]);
    },
  );
}
export function buildCruisePromenade() {
  const wallC = 0xfaf3e0,
    S = crDeck(1, 30, 100, wallC, checker('#efe6d8', '#e3d6c2'), 3.4);
  const { f, spot, seat, npc, anim, ox, oz } = S;
  /* atrium : réception, passerelle vers le quai, fontaine, lustre */
  f(1, 1.1, 6, 0x5d4037, -8, 32, 0, true);
  f(1.1, 0.06, 6.1, 0xd4af37, -8, 32, 1.1, false);
  npc(-9.4, 30.5, PI / 2, { top: 'long' }, true, 0x0d1b3d, 0x263238);
  npc(-9.4, 33.5, PI / 2, { top: 'long' }, false, 0x0d1b3d, 0x263238);
  {
    const l = label('RÉCEPTION', '#0d1b3d', '#f2c27b', 3.4, 0.6);
    l.position.set(ox - 14.8, 2.5, oz + 32);
    l.rotation.y = PI / 2;
  }
  spot(-6.6, 32, 'Réception · carte du navire', crReception, 1.3);
  f(0.12, 2.7, 2.4, 0x37474f, 14.9, 30, 0, false);
  {
    const l = label('PASSERELLE · QUAI', '#0d1b3d', '#ffffff', 2.6, 0.45);
    l.position.set(ox + 14.82, 3, oz + 30);
    l.rotation.y = -PI / 2;
  }
  spot(13.8, 30, 'Débarquer sur le quai', leaveShip, 1.2);
  {
    const b = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 2.4, 0.6, 24), M(0xeceff1, 0.4));
    b.position.set(ox, 0.3, oz + 24);
    scene.add(b);
    const w = new THREE.Mesh(new THREE.CircleGeometry(2, 24), M(0x4fc3f7, 0.1));
    w.rotation.x = -PI / 2;
    w.position.set(ox, 0.61, oz + 24);
    scene.add(w);
    S.f(4.4, 0.6, 4.4, 0, 0, 24, 0, true).visible = false;
    const st = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.3, 1.6, 12), M(0xd4af37, 0.3, 0.6));
    st.position.set(ox, 1.4, oz + 24);
    scene.add(st);
    spot(0, 27, 'Lancer un sou dans la fontaine', () => {
      tone(1568, 0.1, 0, 'sine', 0.06);
      noise(0.2, 1500, 0.1, 0.25);
      toast('Plouf! Fais un vœu…');
    });
    for (let k = 0; k < 8; k++) {
      const c = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 8), emit(0xfff3c4));
      c.position.set(ox + Math.cos(k * 0.785) * 1.6, 3.2, oz + 24 + Math.sin(k * 0.785) * 1.6);
      scene.add(c);
    }
  }
  /* boutiques (2 de chaque côté de la promenade) */
  CR_SHOPS.forEach((sh, k) => {
    const s = k % 2 ? 1 : -1,
      zc = k < 2 ? -4 : 12,
      cc = parseInt(sh.c.slice(1), 16),
      xf = s * 4;
    f(0.2, 3.4, 5.5, wallC, xf, zc - 5.25, 0, true);
    f(0.2, 3.4, 5.5, wallC, xf, zc + 5.25, 0, true);
    f(11, 3.4, 0.2, wallC, s * 9.5, zc + 8, 0, true);
    f(11, 0.02, 16, 0, s * 9.5, zc, 0.006, false, { mat: M(cc, 0.85), shadow: false });
    const l = label(sh.n, sh.c, '#ffffff', 4.4, 0.6);
    l.position.set(ox + xf - s * 0.12, 2.9, oz + zc);
    l.rotation.y = (-s * PI) / 2;
    f(0.9, 1, 3.2, cc, s * 12.6, zc, 0, true);
    f(1, 0.06, 3.3, 0xfafafa, s * 12.6, zc, 1, false);
    npc(s * 13.8, zc, (-s * PI) / 2, { top: 't' }, k % 2 === 0, cc, 0x263238);
    spot(s * 11.4, zc, 'Acheter · ' + sh.n.toLowerCase(), () => crShop(sh), 1.2);
    for (const dz of [-6, 6]) {
      f(3, 2, 0.6, 0xeceff1, s * 9.5, zc + dz, 0, true);
      for (let j = 0; j < 6; j++)
        f(
          0.35,
          0.35,
          0.3,
          [0xe53935, 0x1e88e5, 0xfdd835, 0x43a047][(j + k) % 4],
          s * 9.5 - 1.1 + (j % 3) * 1.1,
          zc + dz,
          0.5 + Math.floor(j / 3) * 0.7,
          false,
        );
    }
    if (sh.n === 'MODE PLAGE') spot(s * 9, zc - 3.6, 'Essayer des vêtements', () => openLook('ward', 'tenues'), 1);
  });
  for (const z of [0, 10]) {
    f(2, 0.45, 0.6, 0x8d6e63, 0, z, 0, true);
    for (const x of [-2.6, 2.6]) {
      const pl = new THREE.Mesh(new THREE.SphereGeometry(0.55, 10, 8), M(0x3f7a33, 0.9));
      pl.position.set(ox + x, 1, oz + z);
      scene.add(pl);
      f(0.7, 0.6, 0.7, 0xd4af37, x, z, 0, true);
    }
  }
  seat(0, 10, 0, 0.45, [0, 11.2], 'Banc de la promenade');
  /* salle à manger « Le Grand Saint-Laurent » */
  f(12, 3.4, 0.2, wallC, -9, -12, 0, true);
  f(12, 3.4, 0.2, wallC, 9, -12, 0, true);
  {
    const l = label('SALLE À MANGER · LE GRAND SAINT-LAURENT', '#3e2723', '#f2c27b', 6.6, 0.6);
    l.position.set(ox, 2.9, oz - 11.88);
  }
  f(30, 0.02, 38, 0, 0, -31, 0.006, false, { mat: checker('#7b1f2a', '#6d1a24'), ts: 2, shadow: false });
  for (const s of [-1, 1]) {
    const v = new THREE.Mesh(new THREE.PlaneGeometry(36, 3.2), crSeaMat());
    v.position.set(ox + s * 14.83, 1.7, oz - 31);
    v.rotation.y = (-s * PI) / 2;
    scene.add(v);
  }
  const shirts = [0xe53935, 0x1e88e5, 0x8e24aa, 0x43a047, 0xffb300, 0x00897b];
  let d = 0;
  for (const x of [-9, 0, 9])
    for (const z of [-44, -36, -28, -20]) {
      crTable(S, x, z);
      if ((x + z) % 3 !== 0) {
        crSitNpc(S, x, z - 1.4, 0, {}, d % 2 === 0, shirts[d % 6], 0x263238);
        crSitNpc(S, x + 1.4, z, -PI / 2, {}, d % 2 === 1, shirts[(d + 3) % 6], 0x37474f);
        d++;
      }
    }
  for (const [x, z] of [
    [-9, -36],
    [0, -28],
    [9, -20],
  ])
    spot(x - 1.4, z + 1.2, "S'asseoir à une table", () => {
      setPose('sit', ox + x - 1.4, oz + z, PI / 2, 'chair', [ox + x - 1.4, oz + z + 1.4], 0.47);
      crMenu('Souper 3 services · inclus', 'dinner');
    });
  f(8, 1, 1, 0xfafafa, 8, -48.6, 0, true);
  for (let k = 0; k < 6; k++)
    f(0.6, 0.3, 0.5, [0x6d4c41, 0xf8bbd0, 0xfff59d, 0x8d6e63][k % 4], 5.2 + k * 1.1, -48.6, 1, false);
  spot(8, -47, 'Buffet de desserts', () => crMenu('Buffet de desserts · inclus', 'dessert'), 1.3);
  npc(3.5, -13.4, PI, { uniform: 'waiter' }, false);
  spot(3.5, -14.8, "Parler au maître d'hôtel", () =>
    toast(
      [
        'Bienvenue! Une table pour vous, au bord du hublot.',
        'Ce soir : soirée homard… euh, tourtière!',
        'Le capitaine soupe à la table 7.',
      ][Math.floor(Math.random() * 3)],
    ),
  );
  /* serveurs qui circulent avec un plateau */
  for (const k of [0, 1]) {
    const x = k ? 4.5 : -4.5,
      m = npc(x, -30, 0, { uniform: 'waiter' }, k === 1);
    const tray = S.f(0.6, 0.04, 0.6, 0xbdbdbd, x, -30, 1.25, false, { shadow: false });
    anim(() => {
      const u = Math.sin(PV.t * 0.25 + k * 2),
        z = -30 + u * 15,
        dir = Math.cos(PV.t * 0.25 + k * 2) > 0 ? 1 : -1;
      m.position.set(ox + x, 0, oz + z);
      m.rotation.y = dir > 0 ? 0 : PI;
      walkAnim(m, PV.t * 6, 0.35);
      m.userData.arms[1].rotation.x = -1.4;
      tray.position.set(ox + x + 0.1, 1.27, oz + z + dir * 0.45);
    });
  }
}
export function crReception() {
  panel(
    'Réception · Étoile Boréale',
    '<div class="gbtns">' +
      CR_DECKS.map(([n, d]) => `<button data-a="x"><b>${n}</b><br>${d}</button>`).join('') +
      '<button data-a="e"><b>Réserver une excursion</b></button><button data-a="r"><b>Appel de réveil</b></button></div>',
    a => {
      closeMenu();
      toast(
        a === 'e'
          ? 'Excursion réservée : tour en bateau autour de Party Island!'
          : a === 'r'
            ? 'Réveil demandé pour 7 h. Bonne nuit!'
            : "Prends l'ascenseur au fond du hall pour changer de pont.",
      );
    },
  );
}
/* ----- PONT 3 : salle de spectacle, piano duel, bar, restos ----- */
export function buildCruiseFun() {
  const wallC = 0x2b2340,
    S = crDeck(2, 30, 100, wallC, TM(T.wood(0x6d4c41), 'crfun'), 3.4);
  const { f, spot, seat, npc, anim, ox, oz } = S;
  /* --- salle de spectacle Aurora --- */
  f(13, 3.4, 0.2, wallC, -8.5, -14, 0, true);
  f(13, 3.4, 0.2, wallC, 8.5, -14, 0, true);
  {
    const l = label('SALLE DE SPECTACLE AURORA', '#4a148c', '#ffd54f', 5.6, 0.6);
    l.position.set(ox, 2.9, oz - 13.88);
  }
  f(30, 0.02, 36, 0, 0, -32, 0.006, false, { mat: checker('#311b92', '#2a1780'), ts: 2, shadow: false });
  f(26, 0.8, 7, 0x4e342e, 0, -46.5, 0, true);
  f(28, 3.4, 0.3, 0x8b0000, 0, -49.6, 0, false);
  for (const s of [-1, 1]) f(2, 3.4, 0.4, 0xb71c1c, s * 13.5, -43.2, 0, true);
  f(28, 0.8, 0.4, 0xb71c1c, 0, -43.2, 2.6, false);
  {
    const l = label('CIRQUE DES MERS', '#000000', '#ffd54f', 7, 1.1);
    l.position.set(ox, 2.6, oz - 49.4);
  }
  const dancers = [];
  for (let k = 0; k < 5; k++) {
    const p = npc(
      -6 + k * 3,
      -46,
      0,
      { top: k === 2 ? 'jacket' : 'tank' },
      k !== 2,
      [0xff4081, 0x7c4dff, 0xffd600, 0x00e5ff, 0xff6e40][k],
      0x111111,
    );
    p.position.y = 0.8;
    dancers.push(p);
  }
  const lights = [];
  for (let k = 0; k < 4; k++) {
    const c = new THREE.Mesh(
      new THREE.ConeGeometry(1.6, 3.4, 16, 1, true),
      new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.18, depthWrite: false }),
    );
    c.position.set(ox - 6 + k * 4, 2.5, oz - 46);
    scene.add(c);
    lights.push(c);
  }
  anim(() => {
    dancers.forEach((p, k) => {
      const ph = PV.t * 3 + k;
      p.position.set(ox - 6 + k * 3 + Math.sin(PV.t * 0.7 + k) * 0.8, 0.8 + Math.abs(Math.sin(ph)) * 0.25, oz - 46);
      p.rotation.y = Math.sin(PV.t * 0.5 + k) * 1.2;
      const A = p.userData.arms;
      A[0].rotation.set(-2.6 + Math.sin(ph) * 0.5, 0, -0.3);
      A[1].rotation.set(-2.6 + Math.cos(ph) * 0.5, 0, 0.3);
    });
    lights.forEach((c, k) => {
      c.material.color.setHSL((PV.t * 0.15 + k * 0.25) % 1, 0.9, 0.6);
      c.rotation.z = Math.sin(PV.t * 0.8 + k) * 0.3;
    });
  });
  for (let r = 0; r < 7; r++) {
    const z = -38 + r * 3.2;
    for (const s of [-1, 1]) {
      f(9.6, 0.45, 0.6, 0xb71c1c, s * 7, z, 0, true);
      f(9.6, 0.55, 0.12, 0x8b0000, s * 7, z + 0.32, 0.45, false);
    }
  }
  [
    [-4, -38, 0],
    [5, -34.8, 1],
    [-8, -31.6, 0],
    [9, -28.4, 1],
    [-5, -25.2, 1],
    [3, -22, 0],
    [-10, -18.8, 0],
    [7, -38, 1],
  ].forEach(([x, z, fem], k) =>
    crSitNpc(S, x, z, PI, {}, !!fem, [0xe53935, 0x1e88e5, 0x8e24aa, 0x43a047][k % 4], 0x263238, 0.45),
  );
  for (const [x, z] of [
    [-2.6, -38],
    [2.6, -31.6],
    [-2.6, -25.2],
  ])
    spot(x, z + 0.9, "S'asseoir pour le spectacle", () => {
      setPose('sit', ox + x, oz + z, PI, 'chair', [ox + x, oz + z + 1.2], 0.45);
      [523, 659, 784, 1047].forEach((fq, j) => tone(fq, 0.25, j * 0.18, 'triangle', 0.08));
      toast('Le Cirque des Mers commence! Applaudissements!');
    });
  /* --- piano duel --- */
  f(15, 0.02, 20, 0, -7.5, -2, 0.006, false, { mat: checker('#1b1b1b', '#262626'), ts: 2, shadow: false });
  f(10, 0.3, 5, 0x3e2723, -8, -8.5, 0, true);
  {
    const l = label('PIANO DUEL', '#000000', '#ff4081', 4.4, 0.8);
    l.position.set(ox - 8, 2.6, oz - 11.85);
  }
  const pianists = [];
  for (const [x, r] of [
    [-11, PI / 2],
    [-5, -PI / 2],
  ]) {
    S.f(1.6, 0.35, 2.1, 0x111111, x, -8.5, 0.95, false);
    const lid = S.f(1.6, 0.05, 2.1, 0x111111, x, -8.5, 1.3, false);
    lid.rotation.x = 0.4;
    S.f(0.3, 0.05, 1.4, 0xffffff, x + (r > 0 ? -0.9 : 0.9), -8.5, 1.12, false);
    const p = crSitNpc(
      S,
      x + (r > 0 ? -1.5 : 1.5),
      -8.5,
      r,
      { top: 'jacket' },
      r < 0,
      r > 0 ? 0x212121 : 0xc2185b,
      0x111111,
      0.78,
    );
    pianists.push(p);
  }
  anim(() => {
    const fast = PV.songEnd > PV.t ? 14 : 7;
    pianists.forEach((p, k) => {
      const A = p.userData.arms;
      A[0].rotation.x = -1.25 + Math.sin(PV.t * fast + k) * 0.15;
      A[1].rotation.x = -1.25 + Math.cos(PV.t * (fast - 1) + k) * 0.15;
    });
  });
  spot(-8, -5.2, 'Demander une chanson aux pianistes', () => songMenu('piano'), 1.2);
  spot(-12.8, -6, 'Jouer au piano (duel!)', () => {
    setPose('sit', ox - 12.5, oz - 6.2, PI / 2, 'piano', [ox - 12.8, oz - 4.8]);
    songMenu('piano');
  });
  spot(-3.6, -5.6, 'Applaudir les pianistes', () => {
    for (let k = 0; k < 6; k++) noise(0.05, 2500, 0.15, k * 0.12);
    toast('Bravo! Encore une!');
  });
  for (const [x, z] of [
    [-11, 0],
    [-6, 2],
    [-10, 5],
  ]) {
    const t = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.6, 0.05, 16), M(0x212121, 0.4));
    t.position.set(ox + x, 1.05, oz + z);
    scene.add(t);
    f(0.12, 1.05, 0.12, 0x9e9e9e, x, z, 0, true);
  }
  seat(-11, 1.1, PI, 0.7, [-11, 2.2], 'Table du piano-bar');
  /* --- bar Le Corail --- */
  f(0.8, 1.1, 10, 0x00695c, 12, -2, 0, true);
  f(0.9, 0.06, 10.1, 0xffffff, 12, -2, 1.1, false);
  f(0.4, 2.4, 10, 0x263238, 14.6, -2, 0, true);
  for (let k = 0; k < 12; k++) {
    const b = new THREE.Mesh(
      new THREE.CylinderGeometry(0.07, 0.07, 0.35, 8),
      emit([0x4fc3f7, 0xffb300, 0x66bb6a, 0xef5350][k % 4]),
    );
    b.position.set(ox + 14.4, 1.4 + Math.floor(k / 6) * 0.6, oz - 6 + (k % 6) * 1.6);
    scene.add(b);
  }
  {
    const l = label('BAR LE CORAIL', '#00695c', '#ffffff', 4, 0.7);
    l.position.set(ox + 14.78, 2.7, oz - 2);
    l.rotation.y = -PI / 2;
  }
  npc(13.6, -2, -PI / 2, { uniform: 'waiter' }, true);
  spot(10.8, -2, 'Commander un cocktail', () => crMenu('Bar Le Corail', 'bar'), 1.2);
  for (const z of [-5.5, 1.5]) {
    f(0.45, 0.75, 0.45, 0x9e9e9e, 10.9, z, 0, false);
    seat(10.9, z, PI / 2, 0.75, [9.7, z], 'Tabouret du bar');
  }
  crSitNpc(S, 10.9, -0.5, PI / 2, {}, false, 0x1e88e5, 0x263238, 0.75);
  /* --- restos --- */
  const resto = (x0, x1, z0, z1, name, col, key, cook) => {
    const cx = (x0 + x1) / 2,
      cz = (z0 + z1) / 2,
      s = cx < 0 ? -1 : 1,
      cc = parseInt(col.slice(1), 16);
    f(Math.abs(x1 - x0), 0.02, z1 - z0, 0, cx, cz, 0.006, false, { mat: M(cc, 0.9), shadow: false });
    const xw = s * 14.3;
    f(1, 1.1, (z1 - z0) * 0.6, 0x5d4037, xw - s * 1.2, cz, 0, true);
    f(1.1, 0.06, (z1 - z0) * 0.6, 0xfafafa, xw - s * 1.2, cz, 1.1, false);
    npc(xw, cz, (-s * PI) / 2, { top: 't' }, cook, cc, 0x263238);
    const l = label(name, col, '#ffffff', 4.2, 0.6);
    l.position.set(ox + s * 14.8, 2.6, oz + cz);
    l.rotation.y = (-s * PI) / 2;
    spot(xw - s * 2.4, cz, 'Commander · ' + name.toLowerCase(), () => crMenu(name, key), 1.2);
    const tx = cx - s * 2.5;
    crTable(S, tx, cz, 0xfff8e1);
    seat(tx - 1.4, cz, PI / 2, 0.47, [tx - 1.4, cz + 1.3], 'Table · ' + name.toLowerCase());
  };
  resto(-15, -3, 10, 37, 'GRILL DU CAPITAINE', '#bf360c', 'grill', false);
  resto(3, 15, 10, 23, 'PIZZERIA MARINA', '#2e7d32', 'pizza', true);
  resto(3, 15, 24, 37, 'CRÈMERIE DU PONT', '#ec407a', 'creme', true);
  f(12, 3.4, 0.2, wallC, 9, 23.5, 0, true);
  crTable(S, -9, 18);
  crSitNpc(S, -9, 16.6, 0, {}, true, 0xffb300, 0x263238);
  const oven = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 10, 0, PI * 2, 0, PI / 2), M(0xa1887f, 0.9));
  oven.position.set(ox + 13.8, 0, oz + 12);
  scene.add(oven);
  const fire = new THREE.Mesh(new THREE.CircleGeometry(0.4, 12), emit(0xff6d00));
  fire.position.set(ox + 12.85, 0.35, oz + 12);
  fire.rotation.y = -PI / 2;
  scene.add(fire);
}
export function buildCruiseDecks() {
  buildCruiseCabins();
  buildCruisePromenade();
  buildCruiseFun();
}
