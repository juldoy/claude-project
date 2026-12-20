import { PV } from '../core/state.js';
import { kaching, noise } from '../audio.js';
import { $, PI } from '../core/engine.js';
import { HAIR_C, plook } from '../places/buildings.js';
import { cars } from '../places/city.js';
import { rebuildPlayer } from '../player/player.js';
import { buy, hud, toast } from './hud.js';
import { makeCar } from '../vehicles/car.js';

export let MENUS;

/* ---------- menus des commerces ---------- */
export let lastInt = -99;
export const food = (c, item, msg) => () => buy(c, msg, item);
export function loto() {
  if (PV.money < 2) return toast('Il te faut 2 $.');
  PV.money -= 2;
  const r = Math.random(),
    w = r < 0.02 ? 500 : r < 0.08 ? 100 : r < 0.3 ? 10 : 0;
  PV.money += w;
  hud();
  if (w) {
    kaching();
    toast(w >= 100 ? 'JACKPOT! Tu gagnes ' + w + ' $!' : 'Tu gagnes ' + w + ' $');
  } else toast('Pas chanceux cette fois...');
}
export function withdraw(a) {
  const v = a === 'all' ? PV.bank : a;
  if (!v || PV.bank < v) return toast('Pas assez dans ton compte.');
  PV.bank -= v;
  PV.money += v;
  hud();
  kaching();
  toast('Tu retires ' + v + ' $');
}
export function interest() {
  const w = 60 - (PV.t - lastInt);
  if (w > 0) return toast('Reviens dans ' + Math.ceil(w) + ' s');
  if (!PV.bank) return toast('Ton compte est vide.');
  const g = Math.max(1, Math.round(PV.bank * 0.1));
  PV.bank += g;
  lastInt = PV.t;
  hud();
  toast('Intérêts : +' + g + ' $');
}
export function paint() {
  if (PV.money < 20) return toast('Il te faut 20 $.');
  PV.money -= 20;
  hud();
  const p = [0xe74c3c, 0x27ae60, 0x8e44ad, 0xf1c40f, 0x1abc9c, 0x111111, 0xffffff, 0xff6fa8],
    c = PV.car.userData.bodyMat.color;
  c.set(p[(Math.max(0, p.indexOf(c.getHex())) + 1 + Math.floor(Math.random() * 6)) % p.length]);
  toast('Nouvelle couleur pour ta ' + PV.car.userData.n.toLowerCase() + '!');
}
export function wash() {
  if (PV.money < 5) return toast('Il te faut 5 $.');
  PV.money -= 5;
  hud();
  const m = PV.car.userData.bodyMat;
  m.roughness = 0.06;
  m.envMapIntensity = 1.8;
  noise(1.2, 3000, 0.2);
  toast('Ta ' + PV.car.userData.n.toLowerCase() + ' brille comme neuve!');
}
export function turbo() {
  if (PV.money < 50) return toast('Il te faut 50 $.');
  const u = PV.car.userData;
  if (u.turbo >= 3) return toast('Turbo déjà au maximum!');
  PV.money -= 50;
  hud();
  u.turbo = (u.turbo || 0) + 1;
  u.max += 6;
  u.acc += 4;
  toast('Turbo ' + u.turbo + '/3 : ' + u.max * 5 + ' km/h');
}
export function buyCar() {
  if (PV.money < 120) return toast('Il te faut 120 $.');
  PV.money -= 120;
  hud();
  const ty = ['berline', 'sport', 'pickup', 'jeep'][Math.floor(Math.random() * 4)],
    c = [0xe74c3c, 0x27ae60, 0x8e44ad, 0xf1c40f, 0x1abc9c, 0x111111, 0xffffff, 0xff6fa8][Math.floor(Math.random() * 8)];
  const k = makeCar(c, ty);
  let x = 30;
  while (cars.some(o => Math.hypot(o.position.x - x, o.position.z - 2.5) < 5)) x -= 5.5;
  k.position.set(x, 0, 2.5);
  k.rotation.y = k.userData.h = -PI / 2;
  k.userData.spawn = [x, 2.5, -PI / 2];
  cars.push(k);
  kaching();
  toast('Ta nouvelle ' + k.userData.n.toLowerCase() + " t'attend devant le garage!");
}
export function openMenu(k) {
  PV.menuK = k;
  const Mn = MENUS[k];
  $('mtitle').textContent = Mn.t;
  $('mlist').innerHTML = Mn.items
    .map(
      (it, i) =>
        `<button data-i="${i}"><b>${it[0]}</b><span>${it[1] ? it[1] + ' $' : ''}</span>${it[3] ? `<small>${it[3]}</small>` : ''}</button>`,
    )
    .join('');
  $('menu').hidden = false;
  PV.menuPos = [PV.player.position.x, PV.player.position.z];
}
export function closeMenu() {
  $('menu').hidden = true;
  PV.menuK = null;
  PV.radioMenu = false;
  $('menu').classList.remove('dress', 'wkm', 'tvm');
}

export function init() {
  MENUS = {
    salonp: {
      t: 'Produits capillaires',
      items: [
        ['Gel coiffant', 3, () => buy(3, 'Cheveux bien en place!'), 'Tenue extra-forte'],
        ['Fixatif', 4, () => buy(4, 'Pschhht! Coiffure figée.'), 'Résiste au vent de Beauce'],
        ['Shampoing de luxe', 6, () => buy(6, 'Tes cheveux sentent la vanille.'), 'Brillance garantie'],
        [
          'Coloration surprise',
          5,
          () => {
            if (PV.money < 5) return toast("Pas assez d'argent.");
            PV.money -= 5;
            hud();
            kaching();
            plook.hair = HAIR_C[Math.floor(Math.random() * HAIR_C.length)][1];
            rebuildPlayer();
            toast('Surprise! Nouvelle couleur!');
          },
          'Couleur au hasard!',
        ],
      ],
    },
    depanneur: {
      t: 'Dépanneur',
      items: [
        ['Slush aux bleuets', 5, food(5, 'slush', 'Une slush!'), 'Brain freeze garanti'],
        ['Chips au ketchup', 3, food(3, 'chips', 'Un sac de chips!'), 'Un petit creux'],
        ['Boisson énergisante', 4, food(4, 'energy', "Une canette d'énergie!"), 'Super vitesse 10 s'],
        ['Liqueur', 2, food(2, 'soda', 'Une liqueur!'), 'Attention au rot'],
        ['Billet de loto', 2, loto, "Gagne jusqu'à 500 $", true],
      ],
    },
    pizzeria: {
      t: 'Pizzeria',
      items: [
        ['Pointe de pizza', 5, food(5, 'pizza', 'Une pointe toute garnie!'), 'Énergie 20 s'],
        ['Poutine', 8, food(8, 'poutine', 'Une poutine bien chaude!'), 'Le classique du Québec'],
        ['Pizza complète', 15, food(15, 'pizzabox', 'Une pizza large!'), 'Festin : vitesse 45 s'],
        ['Liqueur', 2, food(2, 'soda', 'Une liqueur!'), 'Format géant'],
      ],
    },
    cafe: {
      t: 'Café',
      items: [
        ['Latte', 3, food(3, 'cafe', 'Un latte bien chaud.'), 'Turbo café 15 s'],
        ['Chocolat chaud', 3, food(3, 'choco', 'Un chocolat chaud!'), 'Avec crème fouettée'],
        ['Beigne glacé', 2, food(2, 'donut', 'Un beigne!'), 'Glaçage à la fraise'],
        ['Muffin aux bleuets', 3, food(3, 'muffin', 'Un muffin!'), 'Tout frais du matin'],
      ],
    },
    banque: {
      t: 'Banque',
      items: [
        [
          'Déposer tout',
          0,
          () => {
            if (!PV.money) return toast('Rien à déposer.');
            PV.bank += PV.money;
            PV.money = 0;
            hud();
            kaching();
            toast('Argent déposé!');
          },
          'Ton argent en sécurité',
          true,
        ],
        ['Retirer 20 $', 0, () => withdraw(20), '', true],
        ['Retirer tout', 0, () => withdraw('all'), '', true],
        ['Collecter les intérêts', 0, interest, '+10 % chaque minute', true],
      ],
    },
    bar: {
      t: 'Bar',
      items: [
        ['Piña colada', 6, food(6, 'pina', 'Une piña colada!'), 'Ananas et noix de coco'],
        ['Mojito', 6, food(6, 'mojito', 'Un mojito bien frais!'), 'Menthe et lime'],
        ['Daiquiri aux fraises', 6, food(6, 'daiquiri', 'Un daiquiri!'), 'Rose et sucré'],
        ['Bière froide', 4, food(4, 'beer', 'Une bière froide!'), 'Locale, bien sûr'],
        ['Eau pétillante', 2, food(2, 'water', "De l'eau pétillante."), 'Sans alcool'],
      ],
    },
    creme: {
      t: 'Crèmerie de la plage',
      items: [
        ['Cornet vanille-fraise', 3, food(3, 'icecream', 'Un gros cornet!'), 'Ça rafraîchit'],
        ['Popsicle aux cerises', 2, food(2, 'popsicle', 'Un popsicle!'), 'Fond vite au soleil'],
        ['Hot-dog moutarde', 4, food(4, 'hotdog', 'Un hot-dog!'), "Le classique du bord de l'eau"],
        ['Limonade', 2, food(2, 'lemonade', 'Une limonade!'), 'Bien froide'],
      ],
    },
    garage: {
      t: 'Garage',
      items: [
        ['Acheter une auto', 120, buyCar, 'Un modèle surprise devant le garage', true],
        [
          'Modifier ton auto',
          0,
          () => toast('Entre au volant de ton auto par la grande porte de garage!'),
          'Peinture, jantes, néons, aileron, turbo…',
          true,
        ],
      ],
    },
  };
  $('mlist').addEventListener('click', e => {
    const b = e.target.closest('button');
    if (!b || !PV.menuK) return;
    if (PV.menuK === 'custom') {
      if (b.dataset.a && PV.customFn) PV.customFn(b.dataset.a);
      return;
    }
    const it = MENUS[PV.menuK].items[+b.dataset.i];
    it[2]();
    if (!it[4]) closeMenu();
    else $('mtitle').textContent = MENUS[PV.menuK].t + ' · ' + PV.money + ' $';
  });
  $('mclose').addEventListener('click', closeMenu);
  for (const ev of ['pointerdown', 'touchstart']) $('menu').addEventListener(ev, e => e.stopPropagation());
}
