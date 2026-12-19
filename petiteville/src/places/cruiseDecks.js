import * as THREE from 'three';
import { PV } from '../core/state.js';
import { noise, tone } from '../audio.js';
import { PI, scene } from '../core/engine.js';
import { M, T, TM, checker, emit } from '../core/textures.js';
import { panel } from './casino.js';
import { CRUISE, CR_DECKS, crDeck, crDeckDone, leaveShip } from './cruise.js';
import { duelMenu, DUEL } from './cruisePiano.js';
import { hold, setFx } from '../player/eat.js';
import { startEmote } from '../player/emotes.js';
import { lookPanel } from '../player/look.js';
import { setPose, standUp } from '../player/player.js';
import { songMenu } from '../music.js';
import { buy, toast } from '../ui/hud.js';
import { closeMenu } from '../ui/menus.js';

/* ---------- ÉTOILE BORÉALE : ponts 1 à 3 (fermés, fenêtres sur la mer et la ville) ----------
   Coordonnées locales : x ∈ [-11, 11] (bâbord → tribord), z ∈ [-36, 36] (poupe → proue), y = 0 au plancher. */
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
    ['slush', 'Slush aux framboises', 4, 'Un slush!'],
    ['yogourt', 'Yogourt glacé', 4, 'Un yogourt glacé!'],
  ],
  cafe: [
    ['cafe', 'Café latté', 4, 'Un latté!'],
    ['donut', 'Beigne', 3, 'Un beigne!'],
    ['muffin', 'Muffin aux bleuets', 3, 'Un muffin!'],
    ['sandwich', 'Croque-monsieur', 8, 'Un croque-monsieur!'],
    ['laitchoco', 'Lait au chocolat', 3, 'Un lait au chocolat!'],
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
    ['choco', 'Tablette de chocolat', 4, 'Du chocolat!'],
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
/* petit menu d'actions : [[libellé, fonction], …] */
export function crPick(title, opts, html = '') {
  panel(
    title,
    html +
      '<div class="gbtns">' +
      opts.map(([l], j) => `<button data-a="${j}"><b>${l}</b></button>`).join('') +
      '</div>',
    a => {
      const o = opts[+a];
      if (!o) return;
      closeMenu();
      o[1]();
    },
  );
}
/* essayer des vêtements / se recoiffer sur place (caméra devant le joueur) */
export function crLook(kind, tab, face, d = 2) {
  standUp();
  if (face !== undefined) PV.face = face;
  PV.player.rotation.y = PV.face;
  PV.dressCam = { d, h: 1.25, ly: 0.85 };
  lookPanel(kind, tab);
  PV.menuPos = [PV.player.position.x, PV.player.position.z];
}
export const CRB = { drops: null, mirror: null, wood: null, frost: null };
/* ---------- équipements (coordonnées locales, rot = direction vers laquelle l'objet fait face) ---------- */
export function crToilet(S, x, z, rot) {
  const fx = Math.round(Math.sin(rot)),
    fz = Math.round(Math.cos(rot)),
    al = fz !== 0,
    w = (a, b) => (al ? a : b),
    d = (a, b) => (al ? b : a);
  S.f(w(0.4, 0.5), 0.4, d(0.4, 0.5), 0xffffff, x, z, 0, true);
  S.f(w(0.42, 0.52), 0.04, d(0.42, 0.52), 0xeceff1, x + fx * 0.02, z + fz * 0.02, 0.4, false);
  S.f(w(0.44, 0.18), 0.42, d(0.44, 0.18), 0xffffff, x - fx * 0.32, z - fz * 0.32, 0.4, false);
  S.f(w(0.1, 0.04), 0.03, d(0.1, 0.04), 0xb0bec5, x - fx * 0.3, z - fz * 0.3, 0.83, false);
  S.f(0.12, 0.12, 0.12, 0xfafafa, x - fz * 0.45, z + fx * 0.45, 0.7, false); /* papier de toilette */
  S.spot(
    x + fx * 0.8,
    z + fz * 0.8,
    "S'asseoir sur la toilette",
    () => {
      setPose('sit', S.X + x, S.Z + z, rot, 'toilet', [S.X + x + fx * 0.8, S.Z + z + fz * 0.8], S.fy + 0.44);
      toast('Un petit moment de tranquillité…');
      setTimeout(() => {
        if (PV.pose && PV.pose.extra === 'toilet') {
          noise(1.4, 700, 0.25);
          toast("FLOUSH! N'oublie pas de te laver les mains.");
        }
      }, 3500);
    },
    0.7,
  );
}
export function crSink(S, x, z, rot, wide = 0.9) {
  const fx = Math.round(Math.sin(rot)),
    fz = Math.round(Math.cos(rot)),
    al = fz !== 0,
    w = (a, b) => (al ? a : b),
    d = (a, b) => (al ? b : a);
  S.f(w(wide, 0.5), 0.8, d(wide, 0.5), 0x6d4c41, x, z, 0, true);
  S.f(w(wide + 0.04, 0.54), 0.05, d(wide + 0.04, 0.54), 0xf5f5f5, x, z, 0.8, false);
  for (const o of wide > 1.2 ? [-0.4, 0.4] : [0]) {
    const bx = x + fz * o,
      bz = z - fx * o;
    S.f(w(0.4, 0.3), 0.02, d(0.4, 0.3), 0xb3e5fc, bx + fx * 0.04, bz + fz * 0.04, 0.84, false);
    S.f(0.04, 0.22, 0.04, 0xcfd8dc, bx - fx * 0.18, bz - fz * 0.18, 0.85, false);
    S.f(w(0.04, 0.14), 0.03, d(0.04, 0.14), 0xcfd8dc, bx - fx * 0.12, bz - fz * 0.12, 1.04, false);
  }
  /* miroir, cadre et réglette lumineuse */
  const mr = S.mesh(new THREE.PlaneGeometry(wide - 0.05, 0.8), CRB.mirror, x - fx * 0.24, 1.5, z - fz * 0.24);
  mr.rotation.y = rot;
  S.f(w(wide + 0.06, 0.03), 0.9, d(wide + 0.06, 0.03), 0x8d6e63, x - fx * 0.26, z - fz * 0.26, 1.05, false);
  const lt = S.mesh(
    new THREE.BoxGeometry(w(wide - 0.1, 0.05), 0.05, d(wide - 0.1, 0.05)),
    emit(0xfff3c4),
    x - fx * 0.21,
    2.0,
    z - fz * 0.21,
  );
  void lt;
  S.f(0.08, 0.16, 0.08, 0xec407a, x + fz * (wide / 2 - 0.12), z - fx * (wide / 2 - 0.12), 0.85, false); /* savon */
  S.spot(x + fx * 0.7, z + fz * 0.7, 'Lavabo et miroir', crSinkMenu, 0.7);
}
export function crSinkMenu() {
  crPick('Lavabo et miroir', [
    [
      'Se laver les mains',
      () => {
        noise(1.2, 3000, 0.07);
        toast('Mains propres!');
      },
    ],
    [
      'Se brosser les dents',
      () => {
        noise(0.9, 5000, 0.05);
        toast('Sourire étincelant!');
      },
    ],
    ['Se recoiffer devant le miroir', () => crLook('salon', undefined, PV.face + PI, 1.5)],
    [
      'Se regarder dans le miroir',
      () =>
        toast(
          ['Tu es superbe aujourd’hui!', 'Prêt pour la croisière!', 'Un petit clin d’œil au miroir…'][
            Math.floor(Math.random() * 3)
          ],
        ),
    ],
  ]);
}
export function crShower(S, x, z, rot) {
  const fx = Math.round(Math.sin(rot)),
    fz = Math.round(Math.cos(rot));
  S.f(0.95, 0.08, 0.95, 0xeceff1, x, z, 0, false);
  /* parois vitrées sur les côtés ouverts, demi-porte devant */
  for (const [px, pz] of [
    [fz, -fx],
    [-fz, fx],
  ])
    S.f(px ? 0.03 : 0.95, 2.1, pz ? 0.03 : 0.95, 0, x + px * 0.47, z + pz * 0.47, 0.08, false, { mat: CRUISE.glass });
  S.f(fx ? 0.03 : 0.5, 2.1, fz ? 0.03 : 0.5, 0, x + fx * 0.47 + fz * 0.22, z + fz * 0.47 - fx * 0.22, 0.08, false, {
    mat: CRUISE.glass,
  });
  S.f(0.05, 2.2, 0.05, 0xb0bec5, x - fx * 0.42, z - fz * 0.42, 0, false);
  const hd = S.mesh(
    new THREE.CylinderGeometry(0.13, 0.08, 0.05, 12),
    M(0xcfd8dc, 0.2, 0.8),
    x - fx * 0.3,
    2.12,
    z - fz * 0.3,
  );
  void hd;
  S.f(0.25, 0.3, 0.08, 0xffffff, x - fx * 0.44 + fz * 0.3, z - fz * 0.44 - fx * 0.3, 1.2, false); /* shampoing */
  S.spot(
    x + fx * 0.9,
    z + fz * 0.9,
    'Prendre une douche',
    () => {
      standUp();
      PV.pose = {
        kind: 'stand',
        extra: 'crshower',
        hx: S.X + x - fx * 0.3,
        hz: S.Z + z - fz * 0.3,
        hy: S.fy + 2.1,
        back: [S.X + x + fx * 0.9, S.Z + z + fz * 0.9],
        t: 0,
      };
      PV.face = rot + PI;
      PV.player.position.set(S.X + x, S.fy + 0.05, S.Z + z);
      PV.player.rotation.set(0, PV.face, 0);
      toast('Ahhh… une bonne douche chaude!');
    },
    0.7,
  );
  if (!S.shw) {
    S.shw = true;
    S.anim(crShowerAnim);
  }
}
export function crShowerAnim(dt) {
  const P = PV.pose,
    on = P && P.extra === 'crshower';
  if (!CRB.drops) {
    if (!on) return;
    CRB.drops = [];
    const g = new THREE.CylinderGeometry(0.008, 0.008, 0.16, 4),
      m = M(0x81d4fa, 0.1);
    for (let k = 0; k < 40; k++) {
      const d = new THREE.Mesh(g, m);
      scene.add(d);
      CRB.drops.push({ m: d, ph: Math.random(), a: Math.random() * PI * 2, r: 0.04 + Math.random() * 0.2 });
    }
  }
  CRB.drops.forEach(D => {
    D.m.visible = on;
    if (!on) return;
    D.ph = (D.ph + dt * 1.8) % 1;
    D.m.position.set(
      P.hx + Math.cos(D.a) * D.r * (1 + D.ph),
      P.hy - D.ph * 2.05,
      P.hz + Math.sin(D.a) * D.r * (1 + D.ph),
    );
  });
  if (!on) return;
  const A = PV.player.userData.arms;
  A[0].rotation.x = -2.4 + Math.sin(PV.t * 8) * 0.4;
  A[1].rotation.x = -2.2 + Math.cos(PV.t * 8) * 0.4;
  if (!P.snd || PV.t > P.snd) {
    P.snd = PV.t + 0.9;
    noise(1, 3500, 0.07);
  }
  if (P.t > 7) {
    standUp();
    setFx(1.2, 20, 'Tout propre');
    toast('Tout propre! Ça sent bon le savon.');
  }
}
export function crTv(S, x, y, z, ry, w = 1.1, h = 0.62) {
  const m = new THREE.MeshStandardMaterial({ color: 0x050505, roughness: 0.3 });
  const sc = S.mesh(new THREE.PlaneGeometry(w, h), m, x, y, z);
  sc.rotation.y = ry;
  const bk = S.mesh(
    new THREE.BoxGeometry(w + 0.06, h + 0.06, 0.04),
    M(0x111111, 0.4),
    x - Math.sin(ry) * 0.025,
    y,
    z - Math.cos(ry) * 0.025,
  );
  bk.rotation.y = ry;
  return { tv: m, mesh: sc };
}
export function crTvSeat(S, x, z, rot, seatH, TV, back, lb = 'Regarder la télé') {
  S.spot(
    x,
    z,
    lb,
    () => {
      setPose('sit', S.X + x, S.Z + z, rot, 'tv', [S.X + back[0], S.Z + back[1]], S.fy + seatH);
      PV.tvOn = TV;
    },
    0.8,
  );
}
/* lit le long de z, tête vers -z à z0 ; spot pour se coucher en (sx, sz) */
export function crBed(S, x, z0, w, duvet, sx, sz) {
  const { f } = S;
  f(w, 0.42, 2.1, 0x5d4037, x, z0 + 1.05, 0, true);
  f(w - 0.08, 0.18, 2.0, 0xfafafa, x, z0 + 1.05, 0.42, false);
  f(w - 0.04, 0.07, 1.35, duvet, x, z0 + 1.38, 0.58, false);
  f(w - 0.04, 0.02, 0.3, 0xffffff, x, z0 + 0.72, 0.6, false);
  for (const o of w > 1.5 ? [-w / 4, w / 4] : [0]) f(w / 2 - 0.15, 0.14, 0.35, 0xffffff, x + o, z0 + 0.3, 0.6, false);
  f(w + 0.2, 1.1, 0.1, 0x4e342e, x, z0 + 0.05, 0.2, false);
  f(w * 0.8, 0.03, 0.3, 0xd4af37, x, z0 + 1.9, 0.65, false); /* serviette pliée / chocolat */
  S.spot(
    sx,
    sz,
    'Se coucher et dormir',
    () => setPose('lie', S.X + x, S.Z + z0 + 1.85, 0, 'sleep', [S.X + sx, S.Z + sz], S.fy + 0.64),
    0.7,
  );
}
export function crLamp(S, x, y, z) {
  S.f(0.05, 0.3, 0.05, 0xd4af37, x, z, y, false);
  S.mesh(new THREE.CylinderGeometry(0.1, 0.15, 0.18, 10), emit(0xfff3c4), x, y + 0.38, z);
}
export function crChair(S, x, z, rot, c = 0x8d6e63, hh = 0.45) {
  const fx = Math.round(Math.sin(rot)),
    fz = Math.round(Math.cos(rot));
  S.f(0.45, hh, 0.45, c, x, z, 0, false);
  S.f(fz ? 0.45 : 0.08, 0.5, fx ? 0.45 : 0.08, c, x - fx * 0.2, z - fz * 0.2, hh, false);
}
export function crTable(S, x, z, cloth = 0xffffff, r = 0.55) {
  const t = S.mesh(new THREE.CylinderGeometry(r, r, 0.05, 18), M(cloth, 0.8), x, 0.74, z);
  void t;
  S.f(0.08, 0.72, 0.08, 0x9e9e9e, x, z, 0, false);
  S.f(r * 1.2, 0.05, r * 1.2, 0, x, z, 0, true).visible = false;
  S.f(0.06, 0.12, 0.06, 0xffffff, x + 0.15, z, 0.77, false);
  S.mesh(new THREE.SphereGeometry(0.05, 8, 6), emit(0xffcc80), x - 0.12, 0.83, z + 0.1);
}
export function crPlant(S, x, z, big = false) {
  S.f(0.4, 0.45, 0.4, 0xbcaaa4, x, z, 0, true);
  const p = S.mesh(new THREE.SphereGeometry(big ? 0.55 : 0.35, 10, 8), M(0x2e7d32, 0.9), x, big ? 1.0 : 0.75, z);
  void p;
}
/* rangée de produits sur une étagère : n boîtes colorées */
export function crShelf(S, x, z, len, alongZ, cols, rows = 3, deep = 0.35) {
  const { f } = S,
    w = alongZ ? deep : len,
    d = alongZ ? len : deep;
  f(w, 1.9, d, 0xefebe9, x, z, 0, true);
  for (let r = 0; r < rows; r++) {
    const y = 0.35 + r * 0.52,
      n = Math.floor(len / 0.22);
    for (let k = 0; k < n; k++) {
      const o = -len / 2 + 0.12 + k * 0.22,
        c = cols[(k + r * 3) % cols.length],
        h = 0.18 + ((k * 7 + r * 3) % 4) * 0.05;
      S.f(alongZ ? 0.16 : 0.16, h, 0.16, c, x + (alongZ ? 0 : o), z + (alongZ ? o : 0), y, false);
    }
  }
}
/* boutique : liste d'articles [nom, prix, message, objet?] */
export function crShopMenu(title, items, extra = []) {
  panel(
    title,
    '<div class="gbtns">' +
      items.map(([n, p], j) => `<button data-a="${j}"><b>${n}</b> · ${p ? p + ' $' : 'gratuit'}</button>`).join('') +
      extra.map(([l], j) => `<button data-a="x${j}"><b>${l}</b></button>`).join('') +
      '</div>',
    a => {
      if (a[0] === 'x') {
        const e = extra[+a.slice(1)];
        if (!e) return;
        closeMenu();
        return e[1]();
      }
      const it = items[+a];
      if (!it) return;
      closeMenu();
      buy(it[1], 'Acheté : ' + it[0] + '! ' + it[2], it[3]);
    },
  );
}
/* coque visible de loin (groupe du navire) : poupe, proue, flancs vitrés ou balcons ; door = [z0, z1] côté tribord */
export function crOuter(S, balc, bowGlass, door) {
  const o = { parent: CRUISE.shellG },
    W = 0xf5f5f5,
    f = (w, hh, d, c, x, z, y, col, oo = {}) => S.f(w, hh, d, c, x, z, y, col, Object.assign({}, o, oo));
  f(22.4, 3.4, 0.2, W, 0, -36.1, -0.2, true);
  if (bowGlass) {
    f(22.4, 0.6, 0.2, W, 0, 36.1, -0.2, true);
    f(22.4, 2.2, 0.08, 0, 0, 36.1, 0.4, true, { mat: CRUISE.glass });
    f(22.4, 0.6, 0.2, W, 0, 36.1, 2.6, false);
  } else f(22.4, 3.4, 0.2, W, 0, 36.1, -0.2, true);
  for (const s of [-1, 1]) {
    f(0.12, 0.45, 72.4, W, s * 11.05, 0, -0.4, false);
    if (balc) {
      f(0.05, 1.05, 72, 0, s * 11, 0, 0.05, true, { mat: CRUISE.glass });
      f(0.1, 0.06, 72, 0x8d6e63, s * 11, 0, 1.1, false);
      continue;
    }
    const segs =
      s > 0 && door
        ? [
            [-36, door[0]],
            [door[1], 36],
          ]
        : [[-36, 36]];
    for (const [z0, z1] of segs) {
      f(0.15, 0.8, z1 - z0, W, s * 11.05, (z0 + z1) / 2, 0, true);
      f(0.06, 1.8, z1 - z0, 0, s * 11.05, (z0 + z1) / 2, 0.8, true, { mat: CRUISE.glass });
    }
    f(0.15, 0.6, 72, W, s * 11.05, 0, 2.6, false);
  }
}
/* ======================= PONT 1 : CABINES ======================= */
/* une cabine de 5 m × 8 m côté s (±1) centrée en zc : entrée, salle de bain complète, chambre, balcon */
export function crCabin(S, s, zc, num) {
  const { f, spot, seat, lab } = S,
    u = v => s * v,
    R = (s * PI) / 2,
    wc = 0xf6f0e4,
    cc = 0xe6d8c0,
    pal = [0x1e3a5f, 0x00695c, 0x6a1b9a, 0xad1457, 0x37474f][Math.abs(num) % 5];
  /* murs : séparation (côté +z), couloir avec porte, salle de bain */
  f(8.1, 3.2, 0.12, wc, u(4.9), zc + 2.5, 0, true);
  f(0.12, 3.2, 3.5, cc, u(0.9), zc - 0.75, 0, true);
  f(0.12, 3.2, 0.3, cc, u(0.9), zc + 2.35, 0, true);
  f(0.12, 1.0, 1.2, cc, u(0.9), zc + 1.6, 2.2, false);
  f(0.14, 2.2, 0.08, 0x8d6e63, u(0.9), zc + 1.0, 0, false);
  f(0.14, 2.2, 0.08, 0x8d6e63, u(0.9), zc + 2.2, 0, false);
  lab(String(num), '#0d1b3d', '#f2c27b', 0.42, 0.2, u(0.83), 1.65, zc + 0.6, -R);
  f(0.1, 3.2, 3.0, wc, u(3.4), zc - 1.0, 0, true);
  f(1.15, 3.2, 0.1, wc, u(1.475), zc + 0.5, 0, true);
  f(1.3, 1.0, 0.1, wc, u(2.75), zc + 0.5, 2.2, false);
  /* salle de bain : carrelage, douche, toilette, lavabo avec miroir */
  f(2.5, 0.02, 3, 0, u(2.15), zc - 1, 0.006, false, { mat: checker('#ffffff', '#dfe6ea'), ts: 1 });
  crShower(S, u(1.4), zc - 1.98, 0);
  crToilet(S, u(2.85), zc - 2.2, 0);
  crSink(S, u(3.1), zc - 0.45, -R, 0.8);
  f(0.05, 0.05, 0.5, 0xcfd8dc, u(1.0), zc - 0.4, 1.2, false);
  f(0.06, 0.5, 0.45, 0xffffff, u(0.98), zc - 0.4, 0.75, false); /* serviette */
  /* entrée : garde-robe, minibar */
  f(1.3, 2.3, 0.5, 0x8d6e63, u(2.0), zc + 2.2, 0, true);
  f(0.02, 2.1, 0.02, 0xd4af37, u(2.0), zc + 1.94, 0.1, false);
  spot(u(2.0), zc + 1.35, 'Garde-robe : changer de tenue', () => crLook('ward', 'tenues', R), 0.7);
  f(0.5, 0.75, 0.5, 0x4e342e, u(3.9), zc + 2.2, 0, true);
  f(0.5, 0.02, 0.5, 0x212121, u(3.9), zc + 2.2, 0.75, false);
  spot(u(3.9), zc + 1.5, 'Minibar', () => crMenu('Minibar de la cabine ' + num, 'minibar'), 0.7);
  /* chambre : moquette, lit double, tables de chevet, télé, commode, fauteuil */
  f(5.5, 0.02, 5, 0, u(6.15), zc, 0.006, false, { mat: TM(T.tile('#cdbfa8', '#c6b79f'), 'crcarpet'), ts: 1 });
  crBed(S, u(6.0), zc - 2.44, 1.7, pal, u(7.6), zc - 0.9);
  for (const o of [-1.15, 1.15]) {
    f(0.45, 0.5, 0.4, 0x6d4c41, u(6.0 + o), zc - 2.2, 0, true);
    crLamp(S, u(6.0 + o), 0.5, zc - 2.25);
  }
  f(0.12, 0.05, 0.2, 0x263238, u(4.85), zc - 2.1, 0.5, false); /* téléphone */
  spot(u(4.5), zc - 0.9, 'Téléphone : service aux chambres', () => crMenu('Service aux chambres', 'room'), 0.7);
  f(1.6, 0.75, 0.45, 0x6d4c41, u(6.0), zc + 2.2, 0, true);
  const TV = crTv(S, u(6.0), 1.55, zc + 2.43, PI);
  crTvSeat(S, u(6.0), zc - 0.2, 0, 0.62, TV, [u(6.0), zc + 0.5], 'Regarder la télé (au pied du lit)');
  f(0.7, 0.42, 0.7, pal, u(8.2), zc + 1.75, 0, true);
  f(0.7, 0.45, 0.15, pal, u(8.2), zc + 2.05, 0.42, false);
  seat(u(8.2), zc + 1.7, PI, 0.45, [u(8.0), zc + 0.9], 'Fauteuil');
  f(0.02, 0.6, 0.9, 0x90a4ae, u(3.46), zc - 1.6, 1.3, false); /* cadre : phare */
  /* façade vitrée avec porte-fenêtre, balcon */
  for (const o of [-1.55, 1.55]) {
    f(0.06, 2.55, 1.9, 0, u(8.9), zc + o, 0.05, true, { mat: CRUISE.glass });
    f(0.1, 0.05, 1.9, 0x90a4ae, u(8.9), zc + o, 0, false);
  }
  f(0.12, 0.6, 5, wc, u(8.9), zc, 2.6, false);
  f(0.05, 2.5, 0.06, 0x90a4ae, u(8.9), zc - 0.6, 0.05, false);
  f(0.05, 2.5, 0.06, 0x90a4ae, u(8.9), zc + 0.6, 0.05, false);
  f(0.04, 2.4, 1.1, 0xfff8e1, u(8.82), zc - 1.9, 0.1, false); /* rideaux */
  f(0.04, 2.4, 1.1, 0xfff8e1, u(8.82), zc + 1.9, 0.1, false);
  f(2.1, 0.02, 5, 0, u(9.95), zc, 0.006, false, { mat: TM(T.wood(0xa1887f), 'crbalc'), ts: 1 });
  f(2.1, 2.4, 0.05, 0, u(9.95), zc + 2.5, 0, true, { mat: CRB.frost });
  for (const o of [-1.5, 1.5]) {
    f(0.5, 0.35, 0.5, 0xeceff1, u(10.1), zc + o, 0, false);
    f(0.08, 0.5, 0.5, 0xeceff1, u(9.85), zc + o, 0.35, false);
    f(0.42, 0.06, 0.42, 0x0288d1, u(10.1), zc + o, 0.36, false);
    seat(u(10.1), zc + o, R, 0.4, [u(9.6), zc], 'Balcon : admirer la mer');
  }
  S.mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.04, 14), M(0xeceff1, 0.4), u(10.3), 0.6, zc);
  f(0.05, 0.58, 0.05, 0x9e9e9e, u(10.3), zc, 0, false);
  if (num % 3 === 0) crPlant(S, u(10.6), zc + 2.1);
}
export function buildCruiseCabins() {
  const S = crDeck(0, 22, 72, TM(T.tile('#cdbfa8', '#c6b79f'), 'crcarpet'));
  const { f, spot, seat, sit, npc, lab } = S;
  const wc = 0xf6f0e4;
  /* plafond, couloir (moquette marine à motif), appliques */
  f(22, 0.04, 72, 0xfbf8f1, 0, 0, 3.16, false);
  f(1.8, 0.02, 50, 0, 0, -6, 0.008, false, { mat: TM(T.tile('#1e3a5f', '#21446e'), 'crcorr'), ts: 1 });
  for (let z = -30; z <= 18; z += 5) {
    S.mesh(new THREE.CircleGeometry(0.22, 14), emit(0xfff3c4), 0, 3.13, z).rotation.x = PI / 2;
  }
  /* hall des ascenseurs (z -36 … -31) */
  f(22, 3.2, 0.12, wc, 0, -31, 0, false);
  for (const s of [-1, 1]) f(8.1, 3.2, 0.12, wc, s * 4.95, -31, 0, true);
  f(17.8, 0.02, 4.9, 0, 0, -33.5, 0.008, false, { mat: checker('#efe6d8', '#e3d6c2'), ts: 2 });
  lab('PONT 1 · CABINES 101 – 120 · SUITE ROYALE ↑', '#0d1b3d', '#f2c27b', 4.6, 0.4, 0, 2.5, -31.07, PI);
  f(1.2, 1.6, 0.08, 0x0d1b3d, -6, -35.9, 0.6, false);
  lab('PLAN DU NAVIRE', '#0d1b3d', '#ffffff', 1.1, 0.25, -6, 2.0, -35.85);
  spot(-6, -34.8, 'Plan du navire', () =>
    crPick(
      'Plan du navire',
      CR_DECKS.map(([n, d]) => [n + ' · ' + d, () => toast("Prends l'ascenseur pour changer de pont.")]),
    ),
  );
  f(2.2, 0.42, 0.75, 0x1e3a5f, 6, -35.4, 0, true);
  f(2.2, 0.5, 0.15, 0x1e3a5f, 6, -35.75, 0.42, false);
  seat(6, -35.2, 0, 0.42, [6, -34.2], 'Banquette');
  crPlant(S, -9.8, -35.3, true);
  crPlant(S, 9.8, -35.3, true);
  f(0.12, 3.2, 5, wc, -8.9, -33.5, 0, true);
  f(0.12, 3.2, 5, wc, 8.9, -33.5, 0, true);
  /* 10 cabines par côté */
  for (let k = 0; k < 10; k++) {
    const zc = -28.5 + k * 5;
    crCabin(S, 1, zc, 102 + k * 2);
    crCabin(S, -1, zc, 101 + k * 2);
  }
  /* femme de chambre et son chariot, passagers */
  f(0.5, 0.9, 1.0, 0xeceff1, -0.45, -12.6, 0, true);
  f(0.45, 0.25, 0.9, 0xffffff, -0.45, -12.6, 0.9, false);
  npc(0.4, -12.6, PI, { uniform: 'waiter' }, true, 0x5c6bc0, 0x263238);
  spot(0.3, -11.4, 'Parler à la femme de chambre', () =>
    toast(
      ['« Je repasse faire la chambre plus tard! »', '« Un petit chocolat sur l’oreiller? »', '« Bonne croisière! »'][
        Math.floor(Math.random() * 3)
      ],
    ),
  );
  npc(-0.3, 4.6, 0, {}, false, 0xff7043, 0x37474f);
  sit(10.1, -27, PI / 2, { swim: false }, true, 0x26a69a, 0x37474f, 0.4);
  sit(-10.1, -7, -PI / 2, {}, false, 0xffca28, 0x263238, 0.4);
  sit(10.1, 8.5, PI / 2, {}, true, 0xe91e63, 0x263238, 0.4);
  /* ---- suite royale (z 19 … 36) ---- */
  f(8.1, 3.2, 0.12, wc, -4.95, 19, 0, true);
  f(8.1, 3.2, 0.12, wc, 4.95, 19, 0, true);
  f(1.8, 1.0, 0.12, wc, 0, 19, 2.2, false);
  for (const x of [-0.9, 0.9]) f(0.1, 2.25, 0.14, 0xd4af37, x, 19, 0, false);
  lab('SUITE ROYALE', '#0d1b3d', '#f2c27b', 1.6, 0.3, 0, 2.5, 18.92, PI);
  f(17.8, 0.02, 16.9, 0, 0, 27.5, 0.008, false, { mat: TM(T.wood(0x8d6e63), 'crsuite'), ts: 2 });
  f(6, 0.02, 4, 0x8e1b2e, -3.5, 23.6, 0.012, false);
  /* salon : sofa, grande télé, table à manger, piano à queue */
  f(3.4, 0.42, 0.9, 0xfff8e1, -3.5, 21.6, 0, true);
  f(3.4, 0.55, 0.2, 0xfff8e1, -3.5, 21.15, 0.42, false);
  for (const x of [-4.6, -3.5, -2.4]) f(0.5, 0.35, 0.15, 0xd4af37, x, 21.35, 0.55, false);
  f(1.2, 0.4, 0.6, 0x3e2723, -3.5, 23.4, 0, true);
  f(0.3, 0.12, 0.2, 0xffffff, -3.3, 23.4, 0.4, false);
  const TVs = crTv(S, -3.5, 1.6, 28.43, PI, 2.2, 1.24);
  f(2.6, 0.5, 0.45, 0x3e2723, -3.5, 28.2, 0, true);
  crTvSeat(S, -3.5, 21.7, 0, 0.42, TVs, [-3.5, 22.6], 'Sofa : regarder la grande télé');
  crTable(S, 4.2, 22.8, 0xffffff, 0.75);
  for (const [dx, dz, r] of [
    [-1, 0, PI / 2],
    [1, 0, -PI / 2],
    [0, -1, 0],
    [0, 1, PI],
  ])
    crChair(S, 4.2 + dx, 22.8 + dz, r, 0xfff8e1, 0.47);
  seat(4.2, 21.8, 0, 0.47, [4.2, 20.9], 'Table de la suite');
  spot(5.6, 21.2, 'Majordome : service privé', () => crMenu('Majordome · service privé', 'room'));
  {
    const pb = S.mesh(
      new THREE.CylinderGeometry(0.85, 0.85, 0.3, 20, 1, false, 0, PI),
      M(0x0b0b0b, 0.3),
      5,
      0.85,
      26.4,
    );
    pb.rotation.y = PI / 2;
    f(1.5, 0.3, 0.6, 0x0b0b0b, 5, 25.8, 0.7, true);
    f(1.4, 0.04, 0.18, 0xffffff, 5, 25.4, 0.86, false);
    f(0.9, 0.06, 0.4, 0x0b0b0b, 5, 25.05, 0, false);
    spot(5, 24.6, 'Jouer du piano à queue', () => {
      setPose('sit', S.X + 5, S.Z + 25.0, 0, 'piano', [S.X + 5, S.Z + 24.2], S.fy + 0.47);
      songMenu('piano');
    });
  }
  f(0.8, 0.9, 0.45, 0x4e342e, 7.8, 27.9, 0, true);
  for (let k = 0; k < 4; k++)
    S.mesh(
      new THREE.CylinderGeometry(0.05, 0.05, 0.3, 8),
      emit([0x4fc3f7, 0xffb300, 0x66bb6a, 0xef5350][k]),
      7.5 + k * 0.2,
      1.05,
      27.9,
    );
  spot(7.8, 27.1, 'Bar privé', () => crMenu('Bar privé de la suite', 'bar'), 0.8);
  crPlant(S, -8.2, 20, true);
  crPlant(S, 8.2, 20, true);
  /* cloison salon | chambre et salle de bain, portes */
  f(6.9, 3.2, 0.12, wc, -5.45, 28.5, 0, true);
  f(6.9, 3.2, 0.12, wc, 5.45, 28.5, 0, true);
  f(4, 1.0, 0.12, wc, 0, 28.5, 2.2, false);
  f(0.12, 3.2, 7.5, wc, 0, 32.25, 0, true);
  /* chambre : très grand lit, coiffeuse, dressing */
  crBed(S, -4.5, 28.6, 2.2, 0xf5f5f5, -6.4, 31.5);
  for (const o of [-1.5, 1.5]) {
    f(0.5, 0.5, 0.45, 0x3e2723, -4.5 + o, 28.85, 0, true);
    crLamp(S, -4.5 + o, 0.5, 28.85);
  }
  f(1.4, 2.3, 0.5, 0x3e2723, -1.0, 34, 0, true);
  spot(-1.8, 33.2, 'Dressing : changer de tenue', () => crLook('ward', 'tenues', PI), 0.8);
  f(1, 0.75, 0.45, 0xfafafa, -8.5, 34.5, 0, true);
  spot(-7.6, 34.2, 'Coiffeuse : se recoiffer', () => crLook('salon', undefined, PI), 0.8);
  /* salle de bain de la suite : baignoire, double lavabo, douche, toilette */
  f(8.8, 0.02, 7.4, 0, 4.45, 32.25, 0.01, false, { mat: checker('#ffffff', '#e0e0e0'), ts: 1 });
  f(1.8, 0.55, 0.9, 0xffffff, 6.8, 35.4, 0, true);
  f(1.6, 0.02, 0.7, 0x81d4fa, 6.8, 35.4, 0.5, false);
  spot(6.8, 34.4, 'Prendre un bain moussant', () => {
    setPose('sit', S.X + 6.8, S.Z + 35.4, PI, 'bath', [S.X + 6.8, S.Z + 34.3], S.fy + 0.3);
    noise(1.5, 2200, 0.08);
    toast('Un bain moussant avec vue sur la mer… le luxe!');
  });
  crSink(S, 4.0, 28.85, 0, 1.6);
  crShower(S, 1.0, 35.3, PI);
  crToilet(S, 8.4, 30.0, -PI / 2);
  /* balcons de la suite : jacuzzi (tribord), transats (bâbord) */
  for (const s of [-1, 1]) {
    f(0.12, 0.6, 17, wc, s * 8.9, 27.5, 2.6, false);
    for (const [z, l] of [
      [20.6, 3.2],
      [26.6, 5.2],
      [33.1, 5.8],
    ])
      f(0.06, 2.55, l, 0, s * 8.9, z, 0.05, true, { mat: CRUISE.glass });
    f(2.1, 0.02, 17, 0, s * 9.95, 27.5, 0.006, false, { mat: TM(T.wood(0xa1887f), 'crbalc'), ts: 1 });
  }
  {
    const j = S.mesh(new THREE.CylinderGeometry(0.95, 0.95, 0.55, 20), M(0xeceff1, 0.4), 9.95, 0.27, 27);
    void j;
    S.mesh(new THREE.CircleGeometry(0.85, 20), M(0x4dd0e1, 0.1), 9.95, 0.56, 27).rotation.x = -PI / 2;
    f(1.8, 0.55, 1.8, 0, 9.95, 27, 0, true).visible = false;
    spot(9.95, 25.6, 'Jacuzzi privé', () => {
      setPose('sit', S.X + 9.95, S.Z + 27, PI / 2, 'jacuzzi', [S.X + 9.95, S.Z + 25.6], S.fy + 0.28);
      noise(1.2, 2500, 0.08);
      toast('Les bulles et la mer… la vie de capitaine!');
    });
  }
  for (const z of [24, 30]) {
    f(0.75, 0.35, 1.8, 0xffffff, -10, z, 0, true);
    f(0.7, 0.06, 0.6, 0x0d47a1, -10, z - 0.7, 0.6, false).rotation.x = 0.6;
  }
  spot(
    -9.3,
    24,
    'Transat : se faire bronzer',
    () => setPose('lie', S.X - 10, S.Z + 24.85, 0, 'tan', [S.X - 9.2, S.Z + 24], S.fy + 0.4),
    0.8,
  );
  crOuter(S, true, true);
  crShowerAnim(0);
  crDeckDone(S);
}
/* ======================= PONT 2 : PROMENADE ======================= */
export const CR_SHOPS = {
  mode: [
    ['Maillot de bain', 30, 'Prêt pour la piscine!'],
    ['Lunettes de soleil', 25, 'Style capitaine!'],
    ['Chapeau de paille', 18, 'Très chic au soleil!'],
    ['Sandales', 18, 'Confortables!'],
    ['Serviette de plage', 12, 'Toute douce!'],
  ],
  bijoux: [
    ['Collier de perles', 95, 'Magnifique!'],
    ['Bracelet ancre', 40, 'Très marin!'],
    ['Bague étoile de mer', 60, 'Elle brille!'],
    ['Montre de plongée', 120, 'Étanche à 200 m!'],
    ['Parfum Brise marine', 45, 'Ça sent la mer!'],
  ],
  souvenirs: [
    ['Toutou panda du navire', 15, 'Trop mignon!', 'toutou_panda'],
    ['Toutou ourson capitaine', 15, 'Il a une petite casquette!', 'toutou_ours'],
    ['Toutou licorne des mers', 15, 'Magique!', 'toutou_licorne'],
    ['Bande dessinée de pirates', 6, 'Bonne lecture!', 'comic'],
    ['Maquette de l’Étoile Boréale', 35, 'Une belle maquette!'],
    ['Carte postale', 2, 'À envoyer à grand-maman!'],
    ['Boule à neige du navire', 8, 'Secoue-la!'],
  ],
  bonbons: [
    ['Tablette de chocolat suisse', 5, 'Fondant!', 'choco'],
    ['Sac de bonbons au choix', 4, 'Plein de jujubes!'],
    ['Sucette géante', 3, 'Elle est énorme!'],
    ['Chips au ketchup', 3, 'Croustillant!', 'chips'],
    ['Liqueur', 3, 'Rafraîchissant!', 'soda'],
  ],
};
export const CR_PERFUMES = ['Brise marine', 'Vanille des îles', 'Fleur de sel', 'Bois de cèdre', 'Agrumes du Sud'];
export function crReception() {
  crPick('Réception · Étoile Boréale', [
    ...CR_DECKS.map(([n, d]) => [
      n + ' · ' + d,
      () => toast("Prends l'ascenseur au fond du hall pour changer de pont."),
    ]),
    ['Réserver une excursion', () => toast('Excursion réservée : tour en bateau autour de Party Island!')],
    ['Appel de réveil', () => toast('Réveil demandé pour 7 h. Bonne nuit!')],
    ['Demander une carte de cabine', () => toast('Ta carte : cabine 104, pont 1, côté tribord.')],
  ]);
}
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
export function crR(s) {
  return (s * PI) / 2;
}
export function buildCruisePromenade() {
  const S = crDeck(1, 22, 72, checker('#efe6d8', '#e3d6c2'));
  const { f, spot, seat, sit, npc, lab, anim } = S;
  const wc = 0xfaf3e0;
  f(22, 0.04, 72, 0xfffdf7, 0, 0, 3.16, false);
  /* hall des ascenseurs → salle à manger */
  for (const s of [-1, 1]) f(9, 3.2, 0.12, wc, s * 6.5, -31, 0, true);
  f(4, 0.8, 0.12, wc, 0, -31, 2.4, false);
  lab('LE GRAND SAINT-LAURENT · SALLE À MANGER', '#5d1a1a', '#f2c27b', 4.6, 0.42, 0, 2.7, -30.93);
  crPlant(S, -9.8, -35.2, true);
  crPlant(S, 9.8, -35.2, true);
  f(2.2, 0.42, 0.75, 0x5d1a1a, -6, -35.4, 0, true);
  seat(-6, -35.2, 0, 0.42, [-6, -34.2], 'Banquette');
  lab('PONT 2 · PROMENADE', '#0d1b3d', '#f2c27b', 2.6, 0.36, 6, 2.2, -35.83);
  /* ---- salle à manger (z -31 … -8) ---- */
  f(21.8, 0.02, 23, 0, 0, -19.5, 0.008, false, { mat: TM(T.tile('#7b1f2b', '#6e1b26'), 'crdine'), ts: 1 });
  for (const z of [-26, -19.5, -13]) {
    S.mesh(new THREE.SphereGeometry(0.45, 14, 10), emit(0xffe8b0), 0, 2.6, z);
    f(0.03, 0.55, 0.03, 0xd4af37, 0, z, 2.6, false);
  }
  const guests = [0xe53935, 0x1e88e5, 0x8e24aa, 0x43a047, 0xffb300, 0x00897b];
  let gk = 0;
  for (const x of [-7.5, -3, 3, 7.5])
    for (const z of [-27, -21.5, -16]) {
      crTable(S, x, z, 0xffffff, 0.7);
      for (const [dx, dz, r] of [
        [-0.95, 0, PI / 2],
        [0.95, 0, -PI / 2],
      ])
        crChair(S, x + dx, z + dz, r, 0x5d1a1a, 0.47);
      if ((x + z) % 3 !== 0) sit(x + 0.95, z, -PI / 2, {}, gk % 2 === 0, guests[gk++ % 6], 0x263238);
    }
  for (const [x, z] of [
    [-7.5, -27],
    [3, -21.5],
    [7.5, -16],
  ])
    seat(x - 0.95, z, PI / 2, 0.47, [x - 0.95, z + 1.1], 'Souper au Grand Saint-Laurent');
  for (const sp of S.spotsFrom(-3)) {
    const a = sp.act;
    sp.act = () => {
      a();
      setTimeout(() => crMenu('Le Grand Saint-Laurent · menu du soir', 'dinner'), 400);
    };
  }
  /* buffet des desserts + table du capitaine + violoniste */
  f(5, 0.9, 0.8, 0xfafafa, 0, -11, 0, true);
  f(5.1, 0.05, 0.85, 0x5d1a1a, 0, -11, 0.9, false);
  for (let k = 0; k < 7; k++)
    S.mesh(
      new THREE.CylinderGeometry(0.16, 0.18, 0.14, 12),
      M([0x6d4c41, 0xf8bbd0, 0xfff59d, 0xffffff, 0xa1887f][k % 5], 0.6),
      -2.1 + k * 0.7,
      1.02,
      -11,
    );
  spot(0, -12.1, 'Buffet des desserts', () => crMenu('Buffet des desserts', 'dessert'), 1.2);
  npc(1.5, -10.3, PI, { uniform: 'waiter' }, false);
  npc(-5.2, -24.2, 0.6, { uniform: 'waiter' }, true);
  {
    const vi = npc(9.6, -12, -PI / 2, { top: 'jacket' }, true, 0x111111, 0x111111);
    anim(() => {
      vi.userData.arms[1].rotation.set(-1.4, 0, Math.sin(PV.t * 6) * 0.3);
      vi.userData.arms[0].rotation.set(-1.9, 0, -0.4);
    });
    spot(8.6, -12, 'Demander une chanson aux musiciens', () => songMenu('piano'), 1);
  }
  /* cloison salle à manger | boutiques */
  f(9.5, 3.2, 0.12, wc, -6.25, -8, 0, true);
  f(9.5, 3.2, 0.12, wc, 6.25, -8, 0, true);
  f(3, 0.8, 0.12, wc, 0, -8, 2.4, false);
  /* ---- allée des boutiques (z -8 … 14) : 4 boutiques remplies ---- */
  f(3.2, 0.02, 22, 0, 0, 3, 0.01, false, { mat: TM(T.wood(0xbcaaa4), 'crprom'), ts: 2 });
  for (const z of [-4, 3, 10]) {
    f(1.2, 0.42, 0.5, 0x8d6e63, 0, z, 0, true);
    crPlant(S, 0, z + 1.4);
  }
  seat(0, -4, PI / 2, 0.42, [0.9, -4], 'Banc de la promenade');
  sit(0, 3, -PI / 2, {}, true, 0x29b6f6, 0x37474f, 0.42);
  npc(-0.8, 6.5, 0.2, {}, false, 0xff7043, 0x2c3e50);
  npc(0.7, -1.5, PI, {}, true, 0xab47bc, 0x2c3e50);
  /* 1. Mode Marine (bâbord, z -8 … 2) : vêtements, cabine d'essayage, chapeaux */
  {
    const z0 = -8,
      { u } = crShopShell(S, -1, z0, 'MODE MARINE', 0x0277bd, '#ffffff', true);
    for (const [x, z] of [
      [3.6, z0 + 2],
      [6.2, z0 + 2],
      [3.6, z0 + 5],
    ]) {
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
    }
    /* cabine d'essayage avec rideau */
    f(1.6, 2.3, 0.08, 0xfafafa, u(3.4), z0 + 8.6, 0, true);
    f(0.08, 2.3, 1.4, 0xfafafa, u(2.6), z0 + 9.3, 0, true);
    f(0.06, 2.1, 1.0, 0xc2185b, u(4.2), z0 + 9.5, 0.15, false);
    f(0.04, 1.4, 0.6, 0, u(3.4), z0 + 9.92, 0.6, false, { mat: CRB.mirror });
    spot(u(3.4), z0 + 9.2, "Cabine d'essayage : essayer des vêtements", () => crLook('ward', 'top', PI), 0.7);
    f(0.1, 1.8, 2.4, 0xefebe9, u(10.9), z0 + 3.0, 0.3, false);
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
    S.mesh(new THREE.CylinderGeometry(0.3, 0.3, 1.5, 6), M(0xeeeeee, 0.6), u(6.6), 0.75, z0 + 5.2);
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
  /* ---- atrium (z 14 … 36) : réception, fontaine, escalier décoratif, sortie vers le quai ---- */
  f(21.8, 0.02, 22, 0, 0, 25, 0.01, false, { mat: checker('#f5f0e6', '#d9c9a8'), ts: 3 });
  for (const s of [-1, 1]) f(8, 3.2, 0.12, wc, s * 7, 14, 0, true);
  f(6, 0.8, 0.12, wc, 0, 14, 2.4, false);
  lab('ATRIUM · RÉCEPTION', '#0d1b3d', '#f2c27b', 2.8, 0.36, 0, 2.8, 13.93, PI);
  f(4, 1.05, 1.0, 0x3e2723, 0, 31.5, 0, true);
  f(4.1, 0.06, 1.05, 0xd4af37, 0, 31.5, 1.05, false);
  npc(0, 32.4, PI, { top: 'long' }, true, 0x0d1b3d, 0x0d1b3d);
  npc(1.4, 32.4, PI, { top: 'long' }, false, 0x0d1b3d, 0x0d1b3d);
  lab('RÉCEPTION', '#0d1b3d', '#f2c27b', 2.2, 0.36, 0, 2.6, 35.8, PI);
  spot(0, 30.4, 'Réception', crReception, 1.2);
  {
    const fo = S.mesh(new THREE.CylinderGeometry(1.4, 1.5, 0.5, 24), M(0xeceff1, 0.4), 0, 0.25, 22);
    void fo;
    S.mesh(new THREE.CircleGeometry(1.3, 24), M(0x4fc3f7, 0.1), 0, 0.51, 22).rotation.x = -PI / 2;
    const jet = S.mesh(
      new THREE.CylinderGeometry(0.04, 0.12, 1.4, 8),
      new THREE.MeshStandardMaterial({ color: 0xb3e5fc, transparent: true, opacity: 0.6 }),
      0,
      1.2,
      22,
    );
    f(3, 0.5, 3, 0, 0, 22, 0, true).visible = false;
    anim(() => (jet.scale.y = 0.85 + Math.sin(PV.t * 5) * 0.15));
    spot(
      0,
      23.9,
      'Lancer une pièce dans la fontaine',
      () => {
        if (PV.money < 1) return toast('Il te faut 1 $.');
        buy(1, 'Plouf! Fais un vœu…');
        tone(1568, 0.2, 0.3, 'sine', 0.08);
      },
      1,
    );
  }
  /* escalier décoratif (inaccessible) et lustre */
  for (let k = 0; k < 8; k++) f(3, 0.4 * (k + 1), 0.4, 0xfafafa, -7.5, 26 + k * 0.4, 0, true);
  f(0.08, 3.2, 3.2, 0xd4af37, -6, 27.4, 0, false);
  for (let k = 0; k < 5; k++)
    S.mesh(
      new THREE.SphereGeometry(0.16, 8, 6),
      emit(0xfff8e1),
      Math.cos(k * 1.26) * 0.9,
      2.6,
      25 + Math.sin(k * 1.26) * 0.9,
    );
  for (const x of [-5, 5]) {
    f(2.2, 0.42, 0.8, 0x0d1b3d, x, 18.5, 0, true);
    f(2.2, 0.5, 0.15, 0x0d1b3d, x, 18.1, 0.42, false);
  }
  seat(-5, 18.6, 0, 0.42, [-5, 19.6], 'Sofa du hall');
  sit(5, 18.6, 0, {}, true, 0xfdd835, 0x263238, 0.42);
  crPlant(S, -9.8, 15, true);
  crPlant(S, 9.8, 34.8, true);
  /* sortie vers le quai : porte vitrée sur la passerelle (tribord, z ≈ 18) */
  lab('SORTIE · QUAI', '#2e7d32', '#ffffff', 1.6, 0.3, 10.85, 2.6, CRUISE.gz - CRUISE.cz, -PI / 2);
  spot(10, CRUISE.gz - CRUISE.cz, 'Descendre sur le quai', leaveShip, 1.2);
  crOuter(S, false, false, [CRUISE.gz - CRUISE.cz - 1.1, CRUISE.gz - CRUISE.cz + 1.1]);
  crDeckDone(S);
}
/* ======================= PONT 3 : DIVERTISSEMENT ======================= */
export const CR_SHOW = { on: false, t0: 0, k: 0 };
export const CR_ACTS = ['Les danseuses étoiles', "L'acrobate des mers", 'Le magicien Marco', 'Grand final!'];
export function crShowSeat(S, x, z) {
  S.spot(
    x,
    z,
    "S'asseoir pour le spectacle",
    () => {
      setPose('sit', S.X + x, S.Z + z, 0, 'chair', [S.X + x, S.Z + z - 1], S.fy + 0.45);
      PV.pose.cam = true;
      const sx = S.X,
        sy = S.fy,
        sz = S.Z;
      PV.CAMFN = () => {
        const p = PV.player.position;
        return {
          p: new THREE.Vector3(p.x * 0.6 + sx * 0.4, sy + 2.2, p.z - 2.2),
          l: new THREE.Vector3(sx, sy + 1.4, sz + 31),
        };
      };
      PV.pose.btn = () => ({ label: 'Menu du spectacle', act: crShowMenu });
      if (!CR_SHOW.on) crStartShow();
      else toast('Le spectacle est commencé : ' + CR_ACTS[CR_SHOW.k]);
    },
    0.7,
  );
}
export function crStartShow() {
  CR_SHOW.on = true;
  CR_SHOW.t0 = PV.t;
  CR_SHOW.k = -1;
  [523, 659, 784, 1047].forEach((fq, j) => tone(fq, 0.25, j * 0.18, 'triangle', 0.08));
  toast('Mesdames et messieurs… le Cirque des Mers!');
}
export function crShowMenu() {
  crPick('Salle Aurora · spectacle', [
    [
      'Applaudir',
      () => {
        for (let k = 0; k < 8; k++) noise(0.05, 2500, 0.15, k * 0.1);
        toast('Bravo! Bravo!');
      },
    ],
    [
      'Crier « Encore! »',
      () => {
        crStartShow();
      },
    ],
    ['Se lever', standUp],
  ]);
}
export function buildCruiseFun() {
  const S = crDeck(2, 22, 72, TM(T.wood(0x6d4c41), 'crfun'));
  const { f, spot, seat, sit, npc, lab, anim } = S;
  const wc = 0x2b2340;
  f(22, 0.04, 72, 0x1d1730, 0, 0, 3.16, false);
  for (const s of [-1, 1]) f(9, 3.2, 0.12, wc, s * 6.5, -31, 0, true);
  f(4, 0.8, 0.12, wc, 0, -31, 2.4, false);
  lab('PONT 3 · DIVERTISSEMENT', '#2b2340', '#ffd54f', 3, 0.4, 0, 2.75, -30.93);
  crPlant(S, -9.8, -35.2, true);
  crPlant(S, 9.8, -35.2, true);
  f(2, 1.6, 0.06, 0x311b92, 6, -35.9, 0.6, false);
  lab('CE SOIR : CIRQUE DES MERS · SALLE AURORA', '#311b92', '#ffd54f', 1.9, 0.5, 6, 1.4, -35.85);
  f(2, 0.02, 50, 0, 0, -6, 0.01, false, { mat: TM(T.tile('#3a2d5c', '#33284f'), 'crfunc'), ts: 1 });
  /* ---- restos (z -31 … -10) : 4 comptoirs ---- */
  const resto = (s, z0, name, bg, key, deco) => {
    const u = v => s * v,
      zc = z0 + 5.25;
    f(9.9, 3.2, 0.12, wc, u(6.05), z0 + 10.5, 0, true);
    f(0.12, 3.2, 3.5, wc, u(1.1), z0 + 1.75, 0, true);
    f(0.12, 3.2, 3.5, wc, u(1.1), z0 + 8.75, 0, true);
    f(0.12, 0.8, 3.5, wc, u(1.1), zc, 2.4, false);
    lab(name, '#' + bg.toString(16).padStart(6, '0'), '#ffffff', 3.2, 0.45, u(1.03), 2.8, zc, -crR(s));
    f(9.8, 0.02, 10.4, 0, u(6.05), zc, 0.012, false, {
      mat: checker('#fafafa', '#' + bg.toString(16).padStart(6, '0')),
      ts: 1,
    });
    /* comptoir le long de la coque, cuisinier, menu au mur */
    f(0.8, 1.05, 6, bg, u(8.9), zc, 0, true);
    f(0.85, 0.05, 6.05, 0xfafafa, u(8.9), zc, 1.05, false);
    f(0.6, 2.4, 6, 0x9e9e9e, u(10.6), zc, 0, true);
    npc(u(9.8), zc, -crR(s), { uniform: 'chef' }, s > 0, 0xffffff, 0x263238);
    f(0.04, 0.9, 2.4, 0x212121, u(10.28), zc, 1.6, false);
    lab('MENU', '#212121', '#ffffff', 1.8, 0.3, u(10.24), 2.3, zc, -crR(s));
    spot(u(7.9), zc, 'Commander · ' + name.toLowerCase(), () => crMenu(name, key), 1.1);
    /* 2 tables de 2 */
    for (const dz of [-2.6, 2.6]) {
      crTable(S, u(4.5), zc + dz, 0xfff8e1, 0.5);
      crChair(S, u(3.7), zc + dz, crR(s), 0x5d4037);
      crChair(S, u(5.3), zc + dz, -crR(s), 0x5d4037);
    }
    seat(u(3.7), zc - 2.6, crR(s), 0.45, [u(3.0), zc - 2.6], 'Table · ' + name.toLowerCase());
    sit(u(5.3), zc + 2.6, -crR(s), {}, s < 0, [0xe53935, 0x1e88e5, 0x43a047][Math.abs(z0) % 3], 0x263238);
    deco(u, zc);
  };
  resto(-1, -31, 'GRILL DU CAPITAINE', 0xbf360c, 'grill', (u, zc) => {
    f(0.7, 0.9, 1.6, 0x212121, u(10.6), zc - 1.6, 0.9, false);
    const fl = [];
    for (let k = 0; k < 4; k++)
      fl.push(S.mesh(new THREE.ConeGeometry(0.1, 0.35, 6), emit(0xff6d00), u(10.5), 1.95, zc - 2.2 + k * 0.4));
    anim(() => fl.forEach((m, k) => (m.scale.y = 0.6 + Math.abs(Math.sin(PV.t * 9 + k)) * 0.8)));
  });
  resto(-1, -20.5, 'PIZZERIA MARINA', 0x2e7d32, 'pizza', (u, zc) => {
    const ov = S.mesh(
      new THREE.SphereGeometry(1, 16, 10, 0, PI * 2, 0, PI / 2),
      M(0xa1887f, 0.9),
      u(10.3),
      1.05,
      zc + 1.8,
    );
    void ov;
    S.mesh(new THREE.CircleGeometry(0.35, 12), emit(0xff6d00), u(9.55), 1.4, zc + 1.8).rotation.y = -crR(-1);
    S.mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.03, 16), M(0xffb74d, 0.7), u(8.9), 1.12, zc - 1.2);
  });
  resto(1, -31, 'CRÈMERIE DU PONT', 0xec407a, 'creme', (u, zc) => {
    for (let k = 0; k < 6; k++)
      f(
        0.6,
        0.06,
        0.55,
        [0xfff59d, 0x8d6e63, 0xf8bbd0, 0xa5d6a7, 0xffffff, 0xce93d8][k],
        u(8.9),
        zc - 2.2 + k * 0.6,
        1.1,
        false,
      );
    f(0.8, 0.25, 4, 0, u(8.9), zc + 0.6, 1.1, false, { mat: CRUISE.glass });
  });
  resto(1, -20.5, 'CAFÉ DU PORT', 0x6d4c41, 'cafe', (u, zc) => {
    f(0.5, 0.6, 0.5, 0xb0bec5, u(8.9), zc - 2, 1.1, false);
    for (let k = 0; k < 5; k++)
      S.mesh(new THREE.CylinderGeometry(0.06, 0.05, 0.1, 8), M(0xffffff, 0.4), u(8.9), 1.15, zc + k * 0.3);
    for (let k = 0; k < 4; k++)
      S.mesh(
        new THREE.TorusGeometry(0.08, 0.035, 6, 12),
        M(0xd7a86e, 0.8),
        u(8.75),
        1.14,
        zc + 1.6 + k * 0.25,
      ).rotation.x = PI / 2;
  });
  /* ---- piano duel (bâbord, z -10 … 8) ---- */
  f(9.9, 3.2, 0.12, wc, -6.05, 8, 0, true);
  f(9.8, 0.02, 18, 0, -6.05, -1, 0.012, false, { mat: checker('#1b1b1b', '#262626'), ts: 2 });
  f(0.12, 3.2, 6, wc, -1.1, -7, 0, true);
  f(0.12, 3.2, 6, wc, -1.1, 5, 0, true);
  lab('PIANO DUEL', '#000000', '#ff4081', 2.4, 0.5, -1.03, 2.7, -1, PI / 2);
  f(4.4, 0.35, 6, 0x3e2723, -8.6, -1, 0, true);
  f(0.1, 2.6, 6.4, 0x4a148c, -10.85, -1, 0.35, false);
  for (let k = 0; k < 10; k++) S.mesh(new THREE.SphereGeometry(0.06, 6, 4), emit(0xffeb3b), -10.75, 2.9, -4 + k * 0.66);
  const pianists = [];
  for (const [z, r, c, fe] of [
    [-2.6, 0, 0x212121, false],
    [0.6, PI, 0xc2185b, true],
  ]) {
    const pz = z + (r ? -0.6 : 0.6);
    f(1.5, 0.3, 1.0, 0x0b0b0b, -8.6, pz + (r ? -0.5 : 0.5), 1.05, false);
    f(1.4, 0.04, 0.2, 0xffffff, -8.6, pz + (r ? -0.05 : 0.05), 1.1, false);
    const lid = f(1.5, 0.04, 1.0, 0x0b0b0b, -8.6, pz + (r ? -0.5 : 0.5), 1.6, false);
    lid.rotation.x = r ? -0.4 : 0.4;
    f(0.06, 1.05, 0.06, 0x0b0b0b, -8.6, pz + (r ? -0.9 : 0.9), 0.35, false);
    const p = sit(-8.6, z, r, { top: 'jacket' }, fe, c, 0x111111, 0.8);
    pianists.push(p);
  }
  anim(() => {
    pianists.forEach((p, k) => {
      const last = k ? DUEL.lastB : DUEL.lastA,
        on = DUEL.on && PV.t - last < 0.35,
        sp = on ? 15 : 3,
        a = on ? 0.18 : 0.04,
        A = p.userData.arms;
      A[0].rotation.x = -1.25 + Math.sin(PV.t * sp + k) * a;
      A[1].rotation.x = -1.25 + Math.cos(PV.t * (sp - 1) + k) * a;
      p.rotation.z = on ? Math.sin(PV.t * 4 + k) * 0.06 : 0;
    });
  });
  spot(-5.6, -1, 'Piano duel : choisir une chanson', duelMenu, 1.2);
  for (const [x, z] of [
    [-4.2, 3.5],
    [-4.2, -5.5],
    [-2.6, -1],
  ]) {
    crTable(S, x, z, 0x212121, 0.45);
  }
  crChair(S, -3.4, 3.5, -PI / 2, 0x880e4f);
  crChair(S, -3.4, -5.5, -PI / 2, 0x880e4f);
  seat(-3.4, 3.5, -PI / 2, 0.45, [-2.4, 3.5], 'Table du piano-bar');
  sit(-3.4, -5.5, -PI / 2, {}, true, 0x26c6da, 0x263238);
  sit(-5.0, 3.5, PI / 2, {}, false, 0xffa726, 0x263238);
  spot(
    -2.6,
    -2.4,
    'Applaudir les pianistes',
    () => {
      for (let k = 0; k < 6; k++) noise(0.05, 2500, 0.15, k * 0.12);
      toast('Bravo! Encore une!');
    },
    0.8,
  );
  /* ---- bar Le Corail (tribord, z -10 … 8) ---- */
  f(9.9, 3.2, 0.12, wc, 6.05, 8, 0, true);
  f(9.8, 0.02, 18, 0, 6.05, -1, 0.012, false, { mat: TM(T.tile('#004d40', '#00594a'), 'crbar'), ts: 1 });
  f(0.12, 3.2, 6, wc, 1.1, -7, 0, true);
  f(0.12, 3.2, 6, wc, 1.1, 5, 0, true);
  lab('BAR LE CORAIL', '#00695c', '#ffffff', 2.4, 0.5, 1.03, 2.7, -1, -PI / 2);
  f(0.8, 1.1, 7, 0x00695c, 8.6, -1, 0, true);
  f(0.9, 0.06, 7.1, 0xfafafa, 8.6, -1, 1.1, false);
  f(0.4, 2.4, 7, 0x263238, 10.7, -1, 0, true);
  for (let k = 0; k < 18; k++)
    S.mesh(
      new THREE.CylinderGeometry(0.06, 0.06, 0.3, 8),
      emit([0x4fc3f7, 0xffb300, 0x66bb6a, 0xef5350, 0xce93d8][k % 5]),
      10.45,
      1.1 + Math.floor(k / 9) * 0.55,
      -4.6 + (k % 9) * 0.9,
    );
  npc(9.6, -1.5, -PI / 2, { uniform: 'waiter' }, true);
  spot(7.6, -1, 'Commander un cocktail', () => crMenu('Bar Le Corail', 'bar'), 1.1);
  for (const z of [-4, -2.2, 0.4, 2.2]) {
    f(0.4, 0.75, 0.4, 0x9e9e9e, 7.8, z, 0, false);
  }
  seat(7.8, -4, PI / 2, 0.75, [6.9, -4], 'Tabouret du bar');
  seat(7.8, 2.2, PI / 2, 0.75, [6.9, 2.2], 'Tabouret du bar');
  sit(7.8, -2.2, PI / 2, {}, false, 0x1e88e5, 0x263238, 0.75);
  sit(7.8, 0.4, PI / 2, {}, true, 0xe91e63, 0x263238, 0.75);
  for (const z of [-6, 4]) {
    crTable(S, 4, z, 0xffffff, 0.45);
    crChair(S, 3.2, z, PI / 2, 0x00695c);
  }
  seat(3.2, 4, PI / 2, 0.45, [2.4, 4], 'Table du bar');
  spot(4.8, -6, 'Danser sur la piste du Corail', () => startEmote('dance'), 0.8);
  /* ---- salle de spectacle Aurora (z 8 … 36), scène à la proue ---- */
  f(21.8, 0.02, 28, 0, 0, 22, 0.012, false, { mat: checker('#311b92', '#2a1780'), ts: 2 });
  f(2.4, 0.8, 0.12, wc, 0, 8, 2.4, false);
  lab('SALLE AURORA', '#4a148c', '#ffd54f', 2.6, 0.45, 0, 2.75, 7.93, PI);
  f(20, 0.8, 6, 0x4e342e, 0, 32.6, 0, true);
  f(21.6, 3.2, 0.3, 0x8b0000, 0, 35.7, 0, false);
  for (const s of [-1, 1]) {
    f(1.6, 3.2, 0.4, 0xb71c1c, s * 10, 29.6, 0, true);
    f(2.6, 2.4, 0.15, 0x8b0000, s * 8.6, 35.4, 0.8, false);
  }
  f(21, 0.6, 0.4, 0xb71c1c, 0, 29.6, 2.6, false);
  lab('CIRQUE DES MERS', '#000000', '#ffd54f', 4, 0.7, 0, 2.6, 35.5, PI);
  /* rangées de sièges en gradins face à la scène (+z) */
  for (let r = 0; r < 6; r++) {
    const z = 26 - r * 2.6,
      y = r * 0.18;
    for (const s of [-1, 1]) {
      f(8.4, y + 0.02, 1.3, 0x3e2a5c, s * 5.6, z - 0.2, 0, true);
      f(8.4, 0.45, 0.55, 0xb71c1c, s * 5.6, z, y, false);
      f(8.4, 0.6, 0.12, 0x8b0000, s * 5.6, z - 0.32, y + 0.45, false);
    }
  }
  [
    [-4, 26, 0],
    [5, 23.4, 1],
    [-7, 20.8, 0],
    [8, 18.2, 1],
    [-5, 15.6, 1],
    [3, 13, 0],
    [-9, 26, 1],
    [7, 26, 0],
    [-2.5, 20.8, 1],
  ].forEach(([x, z, fe], k) =>
    sit(x, z, 0, {}, !!fe, [0xe53935, 0x1e88e5, 0x8e24aa, 0x43a047][k % 4], 0x263238, 0.45 + ((26 - z) / 2.6) * 0.18),
  );
  for (const [x, z] of [
    [-2.4, 26],
    [2.4, 26],
    [-2.4, 18.2],
    [2.4, 18.2],
  ])
    crShowSeat(S, x, z - 0.1);
  /* artistes, projecteurs, numéro qui change toutes les 15 s */
  const dancers = [];
  for (let k = 0; k < 5; k++) {
    const p = npc(
      -6 + k * 3,
      33,
      PI,
      { top: k === 2 ? 'jacket' : 'tank' },
      k !== 2,
      [0xff4081, 0x7c4dff, 0xffd600, 0x00e5ff, 0xff6e40][k],
      0x111111,
    );
    p.position.y = S.fy + 0.8;
    dancers.push(p);
  }
  const lights = [];
  for (let k = 0; k < 4; k++) {
    const c = S.mesh(
      new THREE.ConeGeometry(1.3, 2.4, 16, 1, true),
      new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.16, depthWrite: false }),
      -6 + k * 4,
      2.0,
      33,
    );
    lights.push(c);
  }
  const ball = S.mesh(new THREE.SphereGeometry(0.25, 12, 8), emit(0xffeb3b), 0, 2, 33);
  anim(() => {
    const t = PV.t,
      k = CR_SHOW.on ? Math.floor((t - CR_SHOW.t0) / 15) : 0;
    if (CR_SHOW.on && k !== CR_SHOW.k) {
      if (k >= CR_ACTS.length) CR_SHOW.on = false;
      else {
        CR_SHOW.k = k;
        toast('🎭 ' + CR_ACTS[k]);
        [392, 523, 659].forEach((fq, j) => tone(fq, 0.3, j * 0.15, 'triangle', 0.07));
      }
    }
    const act = CR_SHOW.on ? CR_SHOW.k : 0;
    dancers.forEach((p, j) => {
      const ph = t * 3 + j,
        A = p.userData.arms;
      if (act === 1 && j === 2) {
        p.position.set(S.X + Math.sin(t * 1.2) * 4, S.fy + 0.8 + Math.abs(Math.sin(t * 3)) * 1.4, S.Z + 33);
        p.rotation.x = (t * 6) % (PI * 2);
      } else {
        p.rotation.x = 0;
        p.position.set(
          S.X - 6 + j * 3 + Math.sin(t * 0.7 + j) * 0.8,
          S.fy + 0.8 + Math.abs(Math.sin(ph)) * 0.25,
          S.Z + 33,
        );
      }
      p.visible = act !== 2 || j === 2;
      p.rotation.y = PI + Math.sin(t * 0.5 + j) * 1.2;
      A[0].rotation.set(-2.6 + Math.sin(ph) * 0.5, 0, -0.3);
      A[1].rotation.set(-2.6 + Math.cos(ph) * 0.5, 0, 0.3);
    });
    ball.visible = act === 2 || act === 3;
    ball.position.set(S.X + Math.sin(t * 2) * 1.2, S.fy + 2.2 + Math.sin(t * 4) * 0.5, S.Z + 32.6);
    lights.forEach((c, j) => {
      c.material.color.setHSL((t * 0.15 + j * 0.25) % 1, 0.9, 0.6);
      c.rotation.z = Math.sin(t * 0.8 + j) * 0.3;
    });
  });
  spot(0, 28.6, 'Monter sur scène et danser', () => startEmote('dance'), 1);
  crOuter(S, false, false);
  crDeckDone(S);
}
export function buildCruiseDecks() {
  CRB.mirror = new THREE.MeshStandardMaterial({ color: 0xc9dbe6, roughness: 0.05, metalness: 0.6, emissive: 0x2a3a44 });
  CRB.frost = new THREE.MeshStandardMaterial({ color: 0xe3f2fd, transparent: true, opacity: 0.75, roughness: 0.6 });
  buildCruiseCabins();
  buildCruisePromenade();
  buildCruiseFun();
}
