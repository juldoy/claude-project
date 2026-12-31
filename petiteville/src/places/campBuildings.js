import * as THREE from 'three';
import { PV } from '../core/state.js';
import { kaching, noise } from '../audio.js';
import { PI, scene } from '../core/engine.js';
import { M, T, TM, box, checker, colliders, label } from '../core/textures.js';
import { bathKit, bathTiles, crShower, crSink, crToilet } from './bathroom.js';
import { placeBld, shell } from './buildings.js';
import { panel } from './casino.js';
import { B, gableRoof, makeWindow } from './city.js';
import { mapLabels } from './zoo.js';
import { CAMP } from './camping.js';
import { trailer } from './campUnits.js';
import { hold } from '../player/eat.js';
import { setPose } from '../player/player.js';
import { hud, toast } from '../ui/hud.js';
import { closeMenu } from '../ui/menus.js';

/* ---------- Camping : accueil/dépanneur, bloc sanitaire, Ta roulotte (fifth wheel visitable) ----------
   Retourne les zones occupées (pour ne pas y planter d'arbres). */
export function buildCampBuildings(ta) {
  const i0 = B.length;
  B.push(
    { n: 'Accueil du camping', k: 'campacc' },
    { n: 'Bloc sanitaire du camping', k: 'campwc' },
    { n: 'Ta roulotte', k: 'campta' },
  );
  const [IA, IS, IR] = [i0, i0 + 1, i0 + 2];
  const wood = TM(T.wood(0x9c6b43), 'campwood');
  /* accueil : chalet en bois, porte vers l'allée principale (ouest) */
  placeBld(IA, -380, -20, -PI / 2, 12, 8, (g, w, d) => {
    const P = { parent: g };
    box(w, 3.2, d, 0, 0, 0, 0, { ...P, mat: wood, ts: 2 });
    const rf = gableRoof(w, d, 2.2, wood, TM(T.shingle(0x3e5f3a), 'sh3e5f'));
    rf.position.y = 3.2;
    g.add(rf);
    box(1.8, 2.5, 0.1, 0x4e342e, 0, 0, d / 2 + 0.05, P);
    for (const x of [-3.6, 3.6]) {
      const wn = makeWindow(1.6, 1.2, 0x2e5d34);
      wn.position.set(x, 1.7, d / 2 + 0.01);
      g.add(wn);
    }
    const l = label('ACCUEIL · DÉPANNEUR', '#2e5d34', '#f4ecd0', 5.5, 0.8, g);
    l.position.set(0, 2.85, d / 2 + 0.07);
    /* congélateur à glace et bois à vendre le long de la façade */
    box(1.6, 1.0, 0.8, 0xeceff1, 4.6, 0, d / 2 + 0.5, P);
    const gl = label('GLACE', '#1565c0', '#ffffff', 1.2, 0.3, g);
    gl.position.set(4.6, 0.7, d / 2 + 0.91);
    for (let k = 0; k < 3; k++) box(1.4, 0.35, 0.7, 0x6d4c41, -4.4, k * 0.35, d / 2 + 0.45, P);
    const bl = label('BOIS 6 $', '#5d4037', '#ffffff', 1.1, 0.3, g);
    bl.position.set(-4.4, 1.3, d / 2 + 0.81);
  });
  /* objets de façade solides (côté ouest, x ≈ -384,5) */
  colliders.push(
    { x0: -384.9, x1: -384, z0: -25.1, z1: -23.7, h: 1.05 },
    { x0: -384.9, x1: -384, z0: -16.2, z1: -14.6, h: 1.0 },
  );
  {
    const S = shell(IA, 14, 10, 0xf3e5c8, TM(T.wood(0xa1887f), 'campfloor'), 3.2),
      { f, spot, npc, anim } = S;
    f(5, 1.05, 0.8, 0x8d6e63, -2, -2.4);
    f(5.2, 0.06, 1, 0x5d4037, -2, -2.4, 1.05, false);
    f(0.45, 0.32, 0.38, 0x263238, -3.2, -2.4, 1.11, false);
    const clerk = npc(-2, -3.4, 0, { top: 't', hat: 'cap', hatC: 0x2e5d34 }, true, 0x2e7d32, 0x37474f);
    anim(() => (clerk.userData.arms[1].rotation.x = -0.3 + Math.sin(PV.t * 1.3) * 0.2));
    /* étagères de produits */
    f(0.6, 1.9, 6.5, 0xbcaaa4, -6.6, 1.2);
    const pc = [0xe53935, 0xfdd835, 0x43a047, 0x1e88e5, 0xff7043, 0x8e24aa, 0xffffff];
    for (let y = 0; y < 3; y++)
      for (let k = 0; k < 9; k++)
        f(0.35, 0.3, 0.55, pc[(k + y * 2) % 7], -6.45, -1.7 + k * 0.72, 0.4 + y * 0.55, false, { shadow: false });
    f(3, 1.4, 0.6, 0xbcaaa4, 2.5, -4.6);
    for (let k = 0; k < 6; k++) f(0.4, 0.35, 0.4, pc[(k + 3) % 7], 1.25 + k * 0.5, -4.5, 1.4, false, { shadow: false });
    /* congélateur, bois cordé, présentoir à dépliants */
    f(1.8, 0.9, 0.8, 0xeceff1, 5.6, -3.8);
    f(1.4, 0.7, 1.0, 0x6d4c41, 5.8, 2.6);
    f(0.8, 1.5, 0.3, 0x5d4037, 6.7, 0.5);
    const lb = label('GLACE', '#1565c0', '#ffffff', 1.2, 0.3);
    lb.position.set(S.ox + 5.6, 1.3, S.oz - 4.19);
    const pl = label('PLAN DU CAMPING', '#2e5d34', '#f4ecd0', 2.6, 0.5);
    pl.position.set(S.ox + 2.5, 2.3, S.oz - 4.84);
    const menu = [
      ['bois', 'Bois de chauffage (Ta roulotte)', 6],
      ['glace', 'Sac de glace', 3],
      ['hotdog', 'Hot-dog', 4],
      ['chips', 'Chips', 2],
      ['soda', 'Boisson gazeuse', 2],
      ['icecream', 'Crème glacée', 3],
      ['cafe', 'Café', 2],
      ['water', "Bouteille d'eau", 1],
    ];
    spot(
      -2,
      -1.2,
      'Acheter au comptoir',
      () =>
        panel(
          'Dépanneur du camping',
          '<div class="gbtns">' +
            menu.map(([k, n, p]) => `<button data-a="${k}"><b>${n}</b> · ${p} $</button>`).join('') +
            '</div>',
          a => {
            const it = menu.find(m => m[0] === a);
            closeMenu();
            if (!it) return;
            if (a === 'bois' && CAMP.wood) return toast('Tu as déjà du bois à ta roulotte.');
            if (PV.money < it[2]) return toast('Il te faut ' + it[2] + ' $.');
            PV.money -= it[2];
            hud();
            kaching();
            if (a === 'bois') {
              CAMP.wood = true;
              toast('Bois livré à Ta roulotte! Va allumer ton feu.');
            } else if (a === 'glace') toast('Ta glacière est pleine de glace. Ça garde la bière froide!');
            else {
              hold(a);
              toast('Bonne journée au camping!');
            }
          },
        ),
      1.4,
    );
  }
  /* bloc sanitaire : porte vers l'allée principale (est) */
  placeBld(IS, -412, -72.5, PI / 2, 12, 8, (g, w, d) => {
    const P = { parent: g };
    box(w, 3, d, 0, 0, 0, 0, { ...P, mat: TM(T.siding(0xe8dcc0), 'sdcamp') });
    box(w + 0.6, 0.3, d + 0.6, 0x5d4037, 0, 3, 0, P);
    box(1.8, 2.4, 0.1, 0x6d4c41, 0, 0, d / 2 + 0.05, P);
    for (const x of [-4, -2.2, 2.2, 4]) box(1.2, 0.5, 0.05, 0x1d262e, x, 2.1, d / 2 + 0.03, P);
    const l = label('TOILETTES · DOUCHES · BUANDERIE', '#2e5d34', '#ffffff', 6.5, 0.6, g);
    l.position.set(0, 2.65, d / 2 + 0.07);
  });
  {
    const S = shell(IS, 14, 10, 0xf1f8e9, checker('#ffffff', '#dcedc8'), 3.2),
      { f, spot } = S,
      K = bathKit(IS, S.ox, S.oz, f, spot, S.anim);
    bathTiles(
      K,
      -6.9,
      6.9,
      -4.9,
      4.4,
      [
        [-6.89, -4.85, -6.89, 4.4],
        [-6.85, -4.89, 6.85, -4.89],
        [6.89, -4.85, 6.89, 4.4],
      ],
      0.016,
      ['#ffffff', '#e8f5e9'],
      ['#8d6e63', '#6d4c41'],
    );
    /* toilettes (fond, à gauche) avec cloisons, lavabos au centre */
    for (let k = 0; k < 3; k++) {
      const x = -6 + k * 1.6;
      f(0.06, 2, 1.6, 0x8d6e63, x + 0.8, -4.1, 0, true);
      crToilet(K, x, -4.5, 0);
    }
    f(3.1, 2.3, 0.12, 0x8d6e63, -4.4, 0.6, 0, true);
    for (const o of [-0.75, 0.75]) crSink(K, -4.4 + o, 0.25, PI, 1.4);
    /* douches (fond, à droite) */
    for (let k = 0; k < 3; k++) crShower(K, 1.6 + k * 1.6, -4.3, 0);
    /* buanderie près de la porte, à droite */
    for (let k = 0; k < 4; k++) {
      const x = 3.6 + k * 0.85;
      f(0.75, 0.9, 0.7, 0xfafafa, x, 3.9);
      const dr = new THREE.Mesh(new THREE.CircleGeometry(0.22, 12), M(k < 2 ? 0x263238 : 0x546e7a, 0.3));
      dr.position.set(S.ox + x, 0.5, S.oz + 3.54);
      dr.rotation.y = PI;
      scene.add(dr);
    }
    spot(
      4.9,
      2.7,
      'Faire un lavage',
      () => {
        if (PV.money < 2) return toast('Il te faut 2 $.');
        PV.money -= 2;
        hud();
        noise(2.5, 160, 0.15);
        toast('Vrrr… tes serviettes de plage seront propres!');
      },
      1,
    );
  }
  /* Ta roulotte : fifth wheel bordeaux au terrain près de l'entrée, porte vers l'allée */
  {
    const [x, z] = ta.W(0, 9.4);
    placeBld(IR, x, z, ta.rotU, 11, 2.6, g => {
      trailer(0, 0, 0, { kind: 'fifth', g, doorX: 0, acc: 0x8e1b1b, awning: false });
      const l = label('TA ROULOTTE', '#8e1b1b', '#ffffff', 1.8, 0.35, g);
      l.position.set(2.4, 2.4, 1.24);
    });
    mapLabels.push({ n: 'Ta roulotte (camping)', door: B[IR].door });
    const S = shell(IR, 11, 4.6, 0xefe6d8, TM(T.wood(0xb08d6a), 'rvfloor'), 2.5),
      { f, spot, seat } = S,
      ox = S.ox,
      oz = S.oz;
    /* chambre à l'avant (col de cygne) */
    /* cloison courte : passage large vers la chambre côté porte (z 0,2..2,3) */
    f(0.1, 2.3, 2.5, 0xd7ccc8, 3, -1.05);
    /* lit : tête contre le mur du fond (z -2,3), le corps couché s'allonge vers -z depuis les pieds */
    f(1.6, 0.55, 2.0, 0xf5f5f5, 4.4, -1.25);
    f(1.5, 0.1, 1.9, 0x8e1b1b, 4.4, -1.2, 0.55, false);
    f(1.6, 1.1, 0.12, 0x6d4c41, 4.4, -2.2);
    f(0.6, 0.12, 0.4, 0xffffff, 4.0, -1.92, 0.65, false);
    f(0.6, 0.12, 0.4, 0xffffff, 4.8, -1.92, 0.65, false);
    spot(4.4, 0.4, 'Faire une sieste', () =>
      setPose('lie', ox + 4.4, oz - 0.35, PI, 'bed', [ox + 4.4, oz + 0.6], 0.68),
    );
    /* cuisine le long du mur du fond, frigo au bout du comptoir contre le mur */
    f(1.6, 0.9, 0.6, 0x8d6e63, 1.5, -1.95);
    f(1.7, 0.05, 0.65, 0xd7ccc8, 1.5, -1.95, 0.9, false);
    f(1.6, 0.55, 0.35, 0x8d6e63, 1.5, -2.1, 1.6, false);
    f(0.5, 0.04, 0.4, 0x212121, 1.95, -1.95, 0.95, false);
    f(0.45, 0.06, 0.35, 0x9e9e9e, 1.0, -1.95, 0.92, false);
    spot(1.5, -1.2, 'Faire du café', () => {
      hold('cafe');
      toast('Un bon café du matin au camping.');
    });
    f(0.62, 1.9, 0.65, 0xeceff1, 2.64, -1.95);
    f(0.03, 0.5, 0.04, 0x9e9e9e, 2.36, -1.6, 0.9, false);
    spot(2.6, -1.1, 'Prendre une boisson', () => hold('soda'));
    /* dînette : table et 2 banquettes */
    f(0.7, 0.06, 0.9, 0xd7ccc8, -0.6, -1.75, 0.72, true);
    f(0.08, 0.72, 0.08, 0x5d4037, -0.6, -1.75, 0, false);
    for (const [bx, a, back] of [
      [-1.45, PI / 2, -0.8],
      [0.25, -PI / 2, -0.8],
    ]) {
      f(0.5, 0.45, 0.9, 0x8e1b1b, bx, -1.75);
      f(0.12, 0.6, 0.9, 0x8e1b1b, bx + (a > 0 ? -0.25 : 0.25), -1.75, 0.45, false);
      seat(bx, -1.75, a, 0.47, [bx, back], "S'asseoir à la dînette");
    }
    /* salon : sofa tourné vers la télé du mur arrière */
    f(0.8, 0.45, 2.0, 0x6d4c41, -2.6, -1.0);
    f(0.2, 0.85, 2.0, 0x6d4c41, -2.15, -1.0);
    B[IR].tv = new THREE.MeshStandardMaterial({ color: 0x050505, roughness: 0.15, metalness: 0.3 });
    f(0.4, 0.6, 1.4, 0x3e2723, -5.25, -1.0);
    f(0.1, 0.8, 1.3, 0x111111, -5.3, -1.0, 0.95, false);
    {
      const sc = new THREE.Mesh(new THREE.PlaneGeometry(1.15, 0.65), B[IR].tv);
      sc.position.set(ox - 5.24, 1.35, oz - 1.0);
      sc.rotation.y = PI / 2;
      scene.add(sc);
    }
    spot(-3.3, -1.0, 'Regarder la télé', () => {
      setPose('sit', ox - 2.55, oz - 1.0, -PI / 2, 'tv', [ox - 3.4, oz - 1.0], 0.5);
      PV.tvOn = B[IR];
    });
    f(3.4, 0.02, 2.0, 0x6d8a4a, -3.6, 0.6, 0, false, { shadow: false });
  }
  return [
    [-385, -375, -27, -13],
    [-417, -407, -79.5, -65.5],
  ];
}
