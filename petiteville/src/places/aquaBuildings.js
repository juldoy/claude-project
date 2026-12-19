import * as THREE from 'three';
import { PV } from '../core/state.js';
import { kaching, noise } from '../audio.js';
import { SKINS, person } from '../characters.js';
import { PI, scene } from '../core/engine.js';
import { M, T, TM, box, checker, label } from '../core/textures.js';
import { placeBld, plook, shell } from './buildings.js';
import { panel } from './casino.js';
import { B } from './city.js';
import { hold } from '../player/eat.js';
import { rebuildPlayer, setPose, standUp } from '../player/player.js';
import { hud, toast } from '../ui/hud.js';
import { closeMenu } from '../ui/menus.js';

/* ---------- PARC AQUATIQUE : vestiaires, toilettes, 2 restaurants (tous visitables) ----------
   Le long de la clôture sud, portes au nord (vers le parc). */
export const AQB = { shower: null };

/* cabane de plage : murs en bois, toit de paille, enseigne */
export function aqShack(i, x, z, w, d, wall, sign) {
  placeBld(i, x, z, PI, w, d, (g, W, D) => {
    const P = { parent: g };
    box(W, 3.6, D, wall, 0, 0, 0, { ...P, mat: TM(T.wood(wall), 'aqw' + wall), ts: 2 });
    const rf = new THREE.Mesh(new THREE.ConeGeometry(Math.hypot(W, D) / 2 + 0.8, 2.2, 4), M(0xd7b36a, 1));
    rf.position.y = 4.7;
    rf.rotation.y = PI / 4;
    rf.scale.z = D / W;
    g.add(rf);
    box(1.8, 2.5, 0.1, 0x4e342e, 0, 0, D / 2 + 0.05, P);
    for (const sx of [-W / 2 + 2, W / 2 - 2]) box(1.8, 1.1, 0.08, 0x81d4fa, sx, 1.2, D / 2 + 0.05, P);
    const l = label(sign[0], sign[1], sign[2], Math.min(W - 1, 8), 0.9, g);
    l.position.set(0, 3, D / 2 + 0.08);
  });
}
export function buildAquaBuildings() {
  const i0 = B.length;
  B.push(
    { n: 'Vestiaires du parc aquatique', k: 'aqvest' },
    { n: 'Toilettes du parc aquatique', k: 'aqwc' },
    { n: 'Casse-croûte La Vague', k: 'aqresto' },
    { n: 'Pizzeria Tiki', k: 'aqresto' },
  );
  const [IV, IW, IR1, IR2] = [i0, i0 + 1, i0 + 2, i0 + 3];
  aqShack(IV, -336, -18, 16, 10, 0x4fc3f7, ['VESTIAIRES', '#0277bd', '#ffffff']);
  aqShack(IW, -316, -18, 10, 8, 0x81c784, ['TOILETTES', '#2e7d32', '#ffffff']);
  aqShack(IR1, -252, -18, 14, 10, 0xffb74d, ['CASSE-CROÛTE LA VAGUE', '#e65100', '#ffffff']);
  aqShack(IR2, -232, -18, 12, 10, 0xa1887f, ['PIZZERIA TIKI', '#4e342e', '#ffeb3b']);
  buildLockers(IV);
  buildRestrooms(IW);
  aqResto(
    IR1,
    'Casse-croûte La Vague',
    0xfff3e0,
    ['#ffe0b2', '#ffcc80'],
    [
      ['hotdog', 'Hot-dog', 4],
      ['poutine', 'Poutine', 6],
      ['chips', 'Chips', 2],
      ['soda', 'Boisson gazeuse', 2],
      ['slush', 'Slush bleue', 3],
      ['icecream', 'Crème glacée', 3],
    ],
  );
  aqResto(
    IR2,
    'Pizzeria Tiki',
    0xefebe9,
    ['#d7ccc8', '#bcaaa4'],
    [
      ['pizza', 'Pointe de pizza', 4],
      ['pizzabox', 'Pizza entière', 14],
      ['lemonade', 'Limonade tropicale', 2],
      ['popsicle', 'Sucette glacée', 2],
      ['water', "Bouteille d'eau", 1],
    ],
  );
}
/* ---------- vestiaires : casiers, bancs, douches, cabines pour mettre son maillot ---------- */
export function buildLockers(i) {
  const S = shell(i, 18, 14, 0xe3f2fd, checker('#e0f7fa', '#b2ebf2'), 3.4),
    { f, spot, seat, npc, anim } = S,
    ox = S.ox,
    oz = S.oz;
  /* casiers le long du mur du fond */
  const lc = [0x1e88e5, 0xfdd835, 0xe53935, 0x43a047];
  for (let k = 0; k < 14; k++) {
    f(0.9, 2.2, 0.5, lc[k % 4], -6.3 + k * 0.97, -6.7, 0, true);
    f(0.06, 0.2, 0.04, 0xcfd8dc, -6.0 + k * 0.97, -6.43, 1.2, false);
    f(0.5, 0.04, 0.02, 0x263238, -6.3 + k * 0.97, -6.43, 1.8, false);
  }
  spot(0, -5.6, 'Ranger tes affaires dans un casier', () => {
    noise(0.15, 3000, 0.1);
    toast('Clac! Casier n° ' + (10 + Math.floor(Math.random() * 80)) + ' verrouillé. Bracelet-clé au poignet!');
  });
  /* bancs */
  for (const z of [-3.2, -0.6]) {
    f(8, 0.1, 0.6, 0x8d6e63, 0, z, 0.45, true);
    for (const x of [-3.5, 0, 3.5]) f(0.1, 0.45, 0.5, 0x5d4037, x, z, 0, false);
    for (const x of [-2.5, 2.5]) seat(x, z, PI, 0.5, [x, z + 1]);
  }
  /* cabines pour se changer (côté ouest) */
  for (let k = 0; k < 3; k++) {
    const z = 0.8 + k * 1.6;
    f(1.6, 2.2, 0.08, 0xffffff, -8, z - 0.8, 0, true);
    f(0.06, 0.06, 1.3, 0x9e9e9e, -7.2, z, 2.1, false);
    const cu = new THREE.Mesh(new THREE.BoxGeometry(0.04, 1.8, 1.3), M([0xff7043, 0x29b6f6, 0x66bb6a][k], 0.9));
    cu.position.set(ox - 7.2, 1.15, oz + z);
    scene.add(cu);
  }
  f(1.6, 2.2, 0.08, 0xffffff, -8, 5.6, 0, true);
  spot(
    -6.4,
    2.4,
    () => (plook.swim ? 'Remettre tes vêtements' : 'Mettre ton maillot de bain'),
    () => {
      plook.swim = !plook.swim;
      rebuildPlayer();
      noise(0.3, 1800, 0.06);
      toast(plook.swim ? 'Te voilà en maillot! Direction les glissades!' : 'Te revoilà habillé.');
    },
  );
  /* douches (côté est) */
  const drops = [];
  for (let k = 0; k < 4; k++) {
    const z = -3 + k * 2;
    f(0.08, 2.2, 1.6, 0xb0bec5, 6.2, z - 1, 0, false);
    f(0.06, 0.5, 0.06, 0xcfd8dc, 8.6, z, 2.2, false);
    f(0.3, 0.05, 0.3, 0xcfd8dc, 8.4, z, 2.5, false);
    f(1.8, 0.02, 1.6, 0x90a4ae, 7.6, z, 0, false);
  }
  const dm = new THREE.MeshBasicMaterial({ color: 0xbfefff, transparent: true, opacity: 0.6 });
  for (let k = 0; k < 30; k++) {
    const d = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.18, 0.02), dm);
    d.position.set(
      ox + 8.4 + (Math.random() - 0.5) * 0.4,
      2.4 - Math.random() * 2.4,
      oz - 3 + (Math.random() - 0.5) * 0.4,
    );
    d.visible = false;
    scene.add(d);
    drops.push(d);
  }
  AQB.shower = { drops, until: 0, z: -3 };
  for (let k = 0; k < 4; k++) {
    const z = -3 + k * 2;
    spot(
      6.9,
      z,
      'Prendre une douche',
      () => {
        standUp();
        setPose('stand', ox + 8, oz + z, PI / 2, 'shower', [ox + 6.3, oz + z]);
        AQB.shower.until = PV.t + 5;
        AQB.shower.z = z;
        noise(4.5, 2500, 0.08);
        toast('Aaah, une bonne douche avant la baignade!');
      },
      0.9,
    );
  }
  anim(dt => {
    const Sh = AQB.shower,
      on = PV.t < Sh.until && PV.pose && PV.pose.extra === 'shower';
    for (const d of Sh.drops) {
      d.visible = on;
      if (!on) continue;
      d.position.y -= dt * 5;
      d.position.z = oz + Sh.z + (d.position.z - oz - Sh.z) * 0.98;
      if (d.position.y < 0) {
        d.position.y = 2.4;
        d.position.z = oz + Sh.z + (Math.random() - 0.5) * 0.4;
      }
    }
  });
  /* miroir + séchoir */
  f(3, 1.2, 0.05, 0xcfd8dc, 4, 6.9, 1.2, false);
  f(3.2, 0.8, 0.5, 0xeceff1, 4, 6.6, 0, true);
  const at = npc(-3, 5.2, PI, { top: 't' }, true, 0x0288d1, 0x263238);
  anim(() => (at.rotation.y = PI + Math.sin(PV.t * 0.6) * 0.4));
  const sw = npc(2.5, -2.2, PI, { swim: true }, false, 0x1e88e5, 0x1e88e5);
  sw.position.y = 0.5 - 0.8 * sw.userData.hs;
  sw.userData.legs.forEach(l => (l.rotation.x = -PI / 2));
}
/* ---------- toilettes ---------- */
export function buildRestrooms(i) {
  const S = shell(i, 14, 10, 0xf1f8e9, checker('#ffffff', '#dcedc8'), 3.2),
    { f, spot } = S,
    ox = S.ox,
    oz = S.oz;
  /* cloison hommes / femmes */
  f(0.12, 2.4, 6, 0x81c784, 0, -2, 0, true);
  for (const [sx, t] of [
    [-1, 'HOMMES'],
    [1, 'FEMMES'],
  ]) {
    const l = label(t, '#2e7d32', '#ffffff', 1.6, 0.35);
    l.position.set(ox + sx * 3.5, 2.6, oz - 4.84);
    for (let k = 0; k < 3; k++) {
      const x = sx * (1.4 + k * 1.8);
      f(0.06, 2, 1.6, 0x66bb6a, x + sx * 0.9, -4.1, 0, true);
      /* toilette */
      f(0.45, 0.42, 0.55, 0xffffff, x, -4.5, 0, true);
      f(0.48, 0.05, 0.58, 0xeceff1, x, -4.45, 0.42, false);
      f(0.45, 0.5, 0.18, 0xffffff, x, -4.85, 0.42, false);
      spot(
        x,
        -3.6,
        "S'asseoir sur la toilette",
        () => {
          setPose('sit', ox + x, oz - 4.45, 0, 'toilet', [ox + x, oz - 3.4], 0.46);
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
    /* lavabos */
    f(3, 0.85, 0.55, 0x8d6e63, sx * 3.5, 3.6, 0, true);
    f(3.1, 0.05, 0.6, 0xf5f5f5, sx * 3.5, 3.6, 0.85, false);
    f(2.8, 1, 0.05, 0xcfd8dc, sx * 3.5, 3.95, 1.25, false);
    spot(sx * 3.5, 2.7, 'Se laver les mains', () => {
      noise(2, 2600, 0.08);
      toast('Des mains bien propres!');
    });
    spot(
      sx * 6.2,
      1.5,
      'Sécher tes mains',
      () => {
        noise(2.5, 600, 0.15);
        toast('VRRRRRR! Mains sèches.');
      },
      0.9,
    );
    f(0.4, 0.5, 0.25, 0xeceff1, sx * 6.6, 1.5, 1.2, false);
  }
}
/* ---------- restaurant du parc ---------- */
export function aqResto(i, name, wallC, floor, menu) {
  const S = shell(i, 16, 12, wallC, checker(floor[0], floor[1]), 3.4),
    { f, spot, seat, npc, anim } = S,
    ox = S.ox,
    oz = S.oz;
  f(8, 1.1, 1, 0x5d4037, 0, -4.2);
  f(8.2, 0.08, 1.2, 0xffcc80, 0, -4.2, 1.1, false);
  f(8, 2, 0.4, 0x8d6e63, 0, -5.8);
  f(2.4, 0.9, 0.6, 0x9e9e9e, -2.5, -5.6, 0.9, false);
  const cook = npc(-2.5, -5.1, 0, { top: 'long', hat: 'beanie', hatC: 0xffffff }, false, 0xffffff, 0x37474f);
  anim(() => (cook.userData.arms[1].rotation.x = -1 + Math.sin(PV.t * 4) * 0.4));
  npc(2, -5, 0, { top: 't' }, true, 0xff7043, 0x263238);
  const l = label(name.toUpperCase(), '#e65100', '#ffffff', 5, 0.7);
  l.position.set(ox, 2.8, oz - 5.55);
  spot(
    1,
    -2.8,
    'Commander',
    () =>
      panel(
        name + ' · menu',
        '<div class="gbtns">' +
          menu.map(([k, n, p]) => `<button data-a="${k}"><b>${n}</b> · ${p} $</button>`).join('') +
          '</div>',
        a => {
          const it = menu.find(m => m[0] === a);
          closeMenu();
          if (!it) return;
          if (PV.money < it[2]) return toast('Il te faut ' + it[2] + ' $.');
          PV.money -= it[2];
          hud();
          kaching();
          hold(a);
          toast('Bon appétit!');
        },
      ),
    1.4,
  );
  for (const [tx, tz] of [
    [-5, 0],
    [0, 1.2],
    [5, 0],
    [-5, 3.6],
    [5, 3.6],
  ]) {
    f(1.6, 0.08, 1.1, 0xfafafa, tx, tz, 0.75, true);
    f(0.12, 0.75, 0.12, 0x5d4037, tx, tz, 0, false);
    for (const s of [-1, 1]) {
      f(0.5, 0.45, 0.5, 0x8d6e4a, tx + s * 1.15, tz, 0, false);
      seat(tx + s * 1.15, tz, (-s * PI) / 2, 0.45, [tx + s * 1.9, tz]);
    }
  }
  for (const [x, z, r, fe, k] of [
    [-6.15, 0, PI / 2, true, 0],
    [1.15, 1.2, -PI / 2, false, 1],
    [3.85, 3.6, PI / 2, true, 2],
  ]) {
    const c = [0xe91e63, 0x1e88e5, 0xfdd835][k];
    const p = person(c, c, SKINS[(k * 2 + i) % 5], 0x3b2a1a, fe, { swim: true, bikini: fe });
    p.position.set(ox + x, 0.45 - 0.8 * p.userData.hs, oz + z);
    p.rotation.y = r;
    p.userData.legs.forEach(lg => (lg.rotation.x = -PI / 2));
    anim(() => (p.userData.arms[0].rotation.x = -0.9 + Math.sin(PV.t * 2 + k) * 0.4));
  }
}
