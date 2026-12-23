import * as THREE from 'three';
import { PV } from '../core/state.js';
import { noise, tone } from '../audio.js';
import { SKINS, gc, person } from '../characters.js';
import { $, PI, scene } from '../core/engine.js';
import { M, T, TM, colliders, emit, label, merged, tex } from '../core/textures.js';
import { shell } from './buildings.js';
import { spots } from './city.js';
import { panel } from './casino.js';
import { hpChair, hpSitNpc } from './hospital.js';
import { hold } from '../player/eat.js';
import { setPose } from '../player/player.js';
import { toast } from '../ui/hud.js';
import { closeMenu } from '../ui/menus.js';

const lpick = a => a[Math.floor(Math.random() * a.length)];

/* questions du quiz de l'ordinateur : [question, bonne réponse, mauvaise, mauvaise] */
const QUIZ = [
  ['Capitale du Québec?', 'Québec', 'Montréal', 'Gatineau'],
  ["Le sirop d'érable vient de…", "L'érable à sucre", 'Le bouleau', 'Le sapin'],
  ['Combien de provinces au Canada?', '10', '8', '13'],
  ['Le plus grand fleuve du Québec?', 'Saint-Laurent', 'Outaouais', 'Saguenay'],
  ['Combien de pattes a une araignée?', '8', '6', '10'],
  ['La planète la plus proche du Soleil?', 'Mercure', 'Vénus', 'Mars'],
  ['Un orignal mâle a…', 'Des panaches', 'Des cornes torsadées', 'Une trompe'],
  ['La poutine, c’est frites, fromage et…', 'Sauce brune', 'Ketchup', 'Sirop'],
  ['Combien de joueurs par équipe au hockey (sur la glace)?', '6', '5', '11'],
  ['L’eau gèle à…', '0 °C', '10 °C', '-10 °C'],
  ['Le plus grand océan?', 'Pacifique', 'Atlantique', 'Arctique'],
  ['Qui pond des œufs?', 'La poule', 'La vache', 'Le cheval'],
];
const LIB_NEWS = [
  'Un orignal visite le dépanneur, il repart avec des chips',
  'Le stade affiche complet pour le match de ce soir',
  'Record de glissades au parc Splash cette semaine',
  'La boulangerie St-Méthode lance un pain au chocolat géant',
  "L'île du phare : le gardien a vu une baleine",
  'Concert surprise ce soir à l’Aréna Petiteville',
];

/* ---------- bibliothèque (20 × 16 m, porte au sud) ----------
   Nord : rayons (murs + 4 îlots doubles), globe. Centre : grande table de lecture (6 chaises).
   Est : coin journaux (3 fauteuils), comptoir de prêt, chute à livres. Ouest : bandes dessinées, heure du conte.
   Sud-ouest : 3 ordinateurs (quiz, vidéos, météo, nouvelles). */
export function buildLibrary(IL) {
  const S = shell(IL, 20, 16, 0xe8dcc5, TM(T.wood(0x8d6e4a), 'libf', { roughness: 0.6 }), 3.2);
  const { f, spot, seat, npc, anim } = S,
    ox = S.ox,
    oz = S.oz;
  const books = [],
    bg = new THREE.BoxGeometry(1, 1, 1),
    bc = [
      0xc0392b, 0x2980b9, 0xf1c40f, 0x27ae60, 0x8e44ad, 0xe67e22, 0x6d4c41, 0x1abc9c, 0x34495e, 0xd35400, 0x7f8c8d,
      0xffffff,
    ],
    m4 = new THREE.Matrix4(),
    q = new THREE.Quaternion(),
    v = new THREE.Vector3(),
    sc = new THREE.Vector3();
  /* rayon : sides = côtés où sont les livres (+1 = vers +x ou +z, -1 = vers -x ou -z) */
  const shelf = (cx, cz, len, alongX, h, sides) => {
    const W2 = alongX ? len : 0.6,
      D2 = alongX ? 0.6 : len;
    f(W2, h, D2, 0x5d4037, cx, cz);
    f(W2 + 0.06, 0.05, D2 + 0.06, 0x4e342e, cx, cz, h, false);
    const lv = Math.floor(h / 0.5);
    for (const side of sides)
      for (let L = 0; L < lv; L++) {
        let a = -len / 2 + 0.08;
        while (a < len / 2 - 0.1) {
          const w = 0.05 + Math.random() * 0.05,
            hh = 0.28 + Math.random() * 0.14;
          const off = side * 0.31;
          const px = alongX ? cx + a + w / 2 : cx + off,
            pz = alongX ? cz + off : cz + a + w / 2;
          books.push({
            g: bg,
            m: m4
              .clone()
              .compose(
                v.set(ox + px, 0.08 + L * 0.5 + hh / 2, oz + pz),
                q.identity(),
                sc.set(alongX ? w : 0.16, hh, alongX ? 0.16 : w),
              ),
            c: new THREE.Color(bc[Math.floor(Math.random() * bc.length)]),
          });
          a += w + 0.005;
        }
      }
  };
  /* les livres font toujours face à la salle (le rayon du mur est avait les livres dans le mur) */
  shelf(0, -7.55, 19.4, true, 2.6, [1]);
  shelf(-9.55, -3.5, 6, false, 2.6, [1]);
  shelf(9.55, -3.5, 6, false, 2.6, [-1]);
  for (const z of [-5.2, -2.4]) for (const x of [-5.4, 5.4]) shelf(x, z, 4.4, true, 2, [-1, 1]);
  merged(books);
  /* plaques de section au bout des îlots */
  {
    const gq = new THREE.Group();
    scene.add(gq);
    for (const [x, t] of [
      [-5.4, 'ROMANS'],
      [5.4, 'SCIENCES'],
    ]) {
      const lb = label(t, '#2e3b4e', '#f3e7c3', 1.6, 0.3, gq);
      lb.position.set(ox + x, 2.3, oz - 2.08);
    }
  }

  /* globe */
  {
    const gl = new THREE.Group();
    gl.position.set(ox, 0, oz - 3.8);
    scene.add(gl);
    const gs = new THREE.Mesh(
      new THREE.SphereGeometry(0.42, 24, 16),
      new THREE.MeshStandardMaterial({
        map: tex((g, S2) => {
          g.fillStyle = '#2b6cb0';
          g.fillRect(0, 0, S2, S2);
          g.fillStyle = '#4caf50';
          for (let k = 0; k < 14; k++) {
            g.beginPath();
            g.ellipse(
              Math.random() * S2,
              30 + Math.random() * (S2 - 60),
              20 + Math.random() * 30,
              12 + Math.random() * 25,
              Math.random() * 3,
              0,
              PI * 2,
            );
            g.fill();
          }
        }),
        roughness: 0.5,
      }),
    );
    gs.position.y = 1.15;
    gl.add(gs);
    const gst = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.25, 0.75, 10), M(0x5d4037, 0.6));
    gst.position.y = 0.38;
    gl.add(gst);
    colliders.push({ x0: ox - 0.45, x1: ox + 0.45, z0: oz - 4.25, z1: oz - 3.35 });
    anim(dt => (gs.rotation.y += dt * (PV.libGlobeSpin > PV.t ? 4 : 0.2)));
    spot(
      0,
      -2.8,
      'Faire tourner le globe',
      () => {
        PV.libGlobeSpin = PV.t + 2.5;
        setTimeout(
          () =>
            toast(
              lpick([
                'Le Canada est le 2e plus grand pays au monde.',
                "L'Islande n'a presque pas de moustiques.",
                'Le Nil traverse 11 pays.',
                "L'Australie est plus large que la Lune.",
                "Le lac Baïkal contient 20 % de l'eau douce du monde.",
              ]),
            ),
          2500,
        );
      },
      1.1,
    );
  }

  /* grande table de lecture : 6 chaises bien alignées (3 de chaque côté) */
  f(3.6, 0.06, 1.4, 0x795548, 0, 1.6, 0.72, true);
  for (const [x, z] of [
    [-1.65, 1.0],
    [1.65, 1.0],
    [-1.65, 2.2],
    [1.65, 2.2],
  ])
    f(0.08, 0.72, 0.08, 0x5d4037, x, z, 0, false);
  for (const x of [-1.1, 1.1]) {
    const lp = new THREE.Mesh(
      gc('lampb', () => new THREE.SphereGeometry(0.12, 8, 6)),
      emit(0xfff1c4),
    );
    lp.position.set(ox + x, 0.98, oz + 1.6);
    scene.add(lp);
    f(0.04, 0.2, 0.04, 0x9e9e9e, x, 1.6, 0.78, false);
  }
  const readers = [];
  for (const x of [-1.15, 0, 1.15])
    for (const [z, r] of [
      [0.45, 0],
      [2.75, PI],
    ]) {
      hpChair(S, x, z, r, 0x6d4c41);
      readers.push([x, z, r]);
    }
  /* 2 lectrices déjà assises ; les autres chaises sont libres */
  for (const [k, shirt] of [
    [1, 0x8e5aa8],
    [4, 0x2f8f7a],
  ]) {
    const [x, z, r] = readers[k];
    const p = hpSitNpc(npc(x, z, r, { top: 't', hat: false, shades: false }, k === 1, shirt), 0.49);
    p.userData.arms.forEach(a => (a.rotation.x = -1));
    f(0.32, 0.03, 0.24, lpick([0xc0392b, 0x2980b9, 0x27ae60]), x, z + (r ? -0.55 : 0.55), 0.78, false);
    anim(() => (p.rotation.y = r + Math.sin(PV.t * 0.4 + k) * 0.12));
  }
  readers.forEach(([x, z, r], k) => {
    if (k === 1 || k === 4) return;
    seat(x, z, r, 0.49, [x + (x < 0 ? -0.8 : 0.8), z + (r ? 0.9 : -0.9)], 'Lire un livre', 'read');
  });

  /* coin journaux (est) : table basse et 3 fauteuils tournés vers elle */
  f(0.9, 0.42, 0.9, 0x5d4037, 6.6, 1.6);
  f(0.5, 0.02, 0.35, 0xeeeeee, 6.6, 1.6, 0.43, false, { shadow: false });
  for (const [x, z, r] of [
    [5.35, 1.6, PI / 2],
    [7.85, 1.6, -PI / 2],
    [6.6, 0.35, 0],
  ]) {
    const bx = -Math.sin(r),
      bz = -Math.cos(r);
    f(0.9, 0.45, 0.9, 0x8e2b23, x, z);
    f(
      Math.abs(bx) > 0.5 ? 0.2 : 0.9,
      0.6,
      Math.abs(bx) > 0.5 ? 0.9 : 0.2,
      0x7b1f1f,
      x + bx * 0.35,
      z + bz * 0.35,
      0.45,
      false,
    );
    seat(x, z, r, 0.45, [x, z - 1], 'Lire le journal', 'news');
  }
  /* présentoir à magazines */
  f(0.5, 1.2, 1.2, 0x6d4c41, 9.6, 1.6);
  for (let k = 0; k < 6; k++)
    f(
      0.03,
      0.28,
      0.2,
      [0xe91e63, 0x3f51b5, 0xffc107, 0x009688, 0xff5722, 0x9c27b0][k],
      9.33,
      1.15 + Math.floor(k / 3) * 0.4,
      1.25 + (k % 3) * 0.35,
      false,
      { shadow: false },
    );
  spot(
    8.7,
    1.6,
    'Feuilleter un magazine',
    () =>
      toast(
        lpick([
          '📖 « 10 trucs pour réussir ta poutine maison »',
          '📖 « Le chalet de rêve au bord du lac »',
          '📖 « Hockey : les meilleurs gardiens de la saison »',
          '📖 « Mode d’hiver : la tuque est de retour »',
        ]),
      ),
    1,
  );

  /* comptoir de prêt (bibliothécaire) et chute à livres */
  f(3, 1, 0.8, 0x4e342e, 6.5, 5.8);
  f(3.1, 0.05, 0.9, 0xb08850, 6.5, 5.8, 1, false);
  f(0.45, 0.32, 0.04, 0x111111, 7.3, 5.95, 1.05, false);
  {
    const lb = npc(6.5, 6.6, PI, { top: 'long', shades: false }, true, 0x6d4c41);
    anim(() => {
      lb.userData.arms[0].rotation.x = -0.6 - Math.max(0, Math.sin(PV.t * 1.3)) * 0.4;
      lb.rotation.y = PI + Math.sin(PV.t * 0.35) * 0.4;
    });
  }
  spot(
    6.5,
    4.8,
    'Emprunter un livre',
    () => {
      toast(
        'Tu empruntes « ' +
          lpick([
            'Les Belles-sœurs',
            'Maria Chapdelaine',
            'Le Survenant',
            "Bonheur d'occasion",
            'Les Anciens Canadiens',
          ]) +
          ' »',
      );
      hold('book');
    },
    1.2,
  );
  f(0.6, 1.0, 0.5, 0x546e7a, 8.9, 5.6, 0, true, { metal: true });
  f(0.4, 0.08, 0.04, 0x111111, 8.9, 5.34, 0.8, false);
  spot(
    8.6,
    4.7,
    'Retourner un livre',
    () => {
      noise(0.15, 500, 0.3);
      tone(220, 0.1, 0.12, 'square', 0.04);
      toast('Plouf! Le livre glisse dans la chute. Merci!');
    },
    0.9,
  );
  /* photocopieur près de l'entrée */
  {
    f(0.8, 0.95, 0.6, 0xeceff1, 3.4, 7.3);
    f(0.82, 0.04, 0.62, 0x90a4ae, 3.4, 7.3, 0.95, false);
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.03, 0.05), emit(0x80d8ff));
    bar.position.set(ox + 3.4, 0.98, oz + 7.1);
    bar.visible = false;
    bar.userData.copy = 1;
    scene.add(bar);
    let cp = 0;
    anim(() => {
      bar.visible = PV.t < cp;
      if (bar.visible) bar.position.z = oz + 7.05 + ((PV.t * 0.8) % 0.5);
    });
    spot(
      3.4,
      6.5,
      'Photocopier',
      () => {
        cp = PV.t + 2;
        noise(1.6, 900, 0.12);
        setTimeout(
          () =>
            toast(
              lpick([
                '10 copies de ta face! 😄',
                'Une copie de ta carte de bibliothèque.',
                'Tu photocopies une recette de tarte au sucre.',
              ]),
            ),
          2000,
        );
      },
      0.9,
    );
  }

  /* bandes dessinées (ouest) */
  f(0.6, 1.5, 1.4, 0xc0392b, -9.6, 1.4);
  for (let k = 0; k < 6; k++)
    f(
      0.04,
      0.3,
      0.22,
      [0xffeb3b, 0x29b6f6, 0xff7043, 0x66bb6a, 0xab47bc, 0xef5350][k],
      -9.28,
      1.0 + 0.15 + Math.floor(k / 3) * 0.4,
      1.0 + (k % 3) * 0.3,
      false,
      { shadow: false },
    );
  spot(
    -8.6,
    1.4,
    'Lire une bande dessinée',
    () => {
      hold('comic');
      setTimeout(
        () =>
          toast(
            lpick([
              '« Ils sont fous ces Romains! »',
              'Le chat a encore mangé la lasagne...',
              'Tintin part en Amérique!',
            ]),
          ),
        900,
      );
    },
    1.2,
  );

  /* heure du conte : tapis, conteuse sur sa chaise, enfants sur des poufs */
  {
    f(3.2, 0.02, 2.4, 0x26a69a, -5.6, 1.9, 0.01, false, { shadow: false });
    hpChair(S, -5.6, 0.5, 0, 0xffb300);
    const ct = hpSitNpc(npc(-5.6, 0.5, 0, { top: 'long', shades: false }, true, 0xff7043), 0.49);
    ct.userData.arms.forEach(a => (a.rotation.x = -0.9));
    f(0.32, 0.04, 0.24, 0x1565c0, -5.6, 0.95, 0.72, false);
    anim(() => {
      ct.userData.arms[1].rotation.z = Math.max(0, Math.sin(PV.t * 0.6)) * 0.5;
      ct.rotation.y = Math.sin(PV.t * 0.5) * 0.3;
    });
    const kc = [0xffeb3b, 0x42a5f5, 0xef5350];
    [-6.6, -5.6, -4.6].forEach((x, k) => {
      f(0.5, 0.25, 0.5, [0xe91e63, 0x7e57c2, 0x26c6da][k], x, 2.4, 0.02, true);
      const kid = person(kc[k], 0x37474f, SKINS[(k + 2) % 5], [0x2a1a10, 0x8a5a2b, 0x111111][k], k === 1, {
        h: 0.6,
        top: 't',
        hat: false,
        shades: false,
      });
      kid.position.set(ox + x, 0, oz + 2.4);
      kid.rotation.y = PI;
      hpSitNpc(kid, 0.27);
      kid.userData.arms.forEach(a => (a.rotation.x = -0.5));
      anim(() => (kid.rotation.y = PI + Math.sin(PV.t * 0.7 + k * 2) * 0.2));
    });
    /* un pouf libre pour le joueur */
    f(0.5, 0.25, 0.5, 0xffa726, -3.6, 2.4, 0.02, true);
    seat(-3.6, 2.4, PI - 0.5, 0.27, [-3.6, 3.4], "Écouter l'heure du conte");
    const STORY = [
      '📚 « Il était une fois, au bord du lac, un petit castor… »',
      '📚 « …qui voulait construire le plus grand barrage de Petiteville. »',
      '📚 « Mais un orignal curieux mangeait toutes ses branches! »',
      '📚 « Alors ils sont devenus amis et ont bâti le barrage ensemble. Fin! »',
    ];
    let busy = false;
    spot(
      -4.2,
      1.4,
      'Demander une histoire',
      () => {
        if (busy) return;
        busy = true;
        STORY.forEach((t, k) => setTimeout(() => toast(t), k * 2800));
        setTimeout(() => (busy = false), STORY.length * 2800);
      },
      0.9,
    );
  }

  buildLibraryPCs(S, IL);
}

/* 3 ordinateurs au mur sud-ouest ; celui qu'on utilise affiche un vrai écran (quiz, vidéos, météo, nouvelles) */
function buildLibraryPCs(S, IL) {
  const { f, anim } = S,
    ox = S.ox,
    oz = S.oz;
  const cv = document.createElement('canvas');
  cv.width = 512;
  cv.height = 320;
  const cx = cv.getContext('2d');
  const ct = new THREE.CanvasTexture(cv);
  const liveMat = new THREE.MeshBasicMaterial({ map: ct });
  const idle = label('Catalogue · Bibliothèque', '#1a237e', '#e8eaf6', 0.64, 0.38, scene);
  idle.visible = false;
  const screens = [];
  const PC = { k: -1, mode: 'home', q: null, score: 0, n: 0, msg: '', t: 0, w: null };
  const XS = [-8.4, -6.4, -4.4];
  XS.forEach(x => {
    f(1.4, 0.06, 0.7, 0xf5f5f5, x, 7.2, 0.72, true);
    for (const dx of [-0.66, 0.66]) f(0.06, 0.72, 0.66, 0xe0e0e0, x + dx, 7.2, 0, false);
    f(0.7, 0.44, 0.04, 0x111111, x, 7.45, 0.86, false);
    f(0.06, 0.12, 0.06, 0x263238, x, 7.47, 0.78, false);
    f(0.45, 0.02, 0.15, 0x263238, x, 7.05, 0.78, false, { shadow: false });
    const m = idle.clone();
    m.visible = true;
    m.position.set(ox + x, 1.08, oz + 7.42);
    m.rotation.y = PI;
    m.userData.pc = 1;
    scene.add(m);
    screens.push(m);
    hpChair(S, x, 6.35, 0, 0x212121);
  });
  const draw = () => {
    const g = cx,
      t = PV.t;
    g.fillStyle = '#0d1b2a';
    g.fillRect(0, 0, 512, 320);
    g.fillStyle = '#1565c0';
    g.fillRect(0, 0, 512, 40);
    g.fillStyle = '#fff';
    g.font = 'bold 24px sans-serif';
    g.textAlign = 'left';
    const title = {
      home: 'Bibliothèque · Accueil',
      quiz: 'Quiz Petiteville',
      cats: 'Vidéos de chats',
      meteo: 'Météo',
      news: 'Nouvelles',
    }[PC.mode];
    g.fillText(title, 14, 29);
    g.textAlign = 'center';
    if (PC.mode === 'home') {
      g.font = '26px sans-serif';
      ['🧠 Quiz', '🐱 Vidéos', '⛅ Météo', '📰 Nouvelles'].forEach((s, k) => {
        g.fillStyle = ['#43a047', '#fb8c00', '#039be5', '#8e24aa'][k];
        g.fillRect(30 + (k % 2) * 236, 64 + Math.floor(k / 2) * 120, 216, 100);
        g.fillStyle = '#fff';
        g.fillText(s, 138 + (k % 2) * 236, 124 + Math.floor(k / 2) * 120);
      });
    } else if (PC.mode === 'quiz' && PC.q) {
      g.font = 'bold 22px sans-serif';
      g.fillStyle = '#fff';
      g.fillText(PC.q.t, 256, 82, 490);
      PC.q.a.forEach((s, k) => {
        g.fillStyle = PC.msg && k === PC.q.ok ? '#2e7d32' : '#37474f';
        g.fillRect(40, 104 + k * 56, 432, 46);
        g.fillStyle = '#fff';
        g.font = '22px sans-serif';
        g.fillText('ABC'[k] + ') ' + s, 256, 135 + k * 56, 420);
      });
      g.font = 'bold 20px sans-serif';
      g.fillStyle = '#ffd54f';
      g.fillText(PC.msg || 'Pointage : ' + PC.score + ' / ' + PC.n, 256, 308);
    } else if (PC.mode === 'cats') {
      g.fillStyle = '#a5d6a7';
      g.fillRect(0, 40, 512, 280);
      g.fillStyle = '#8d6e63';
      g.fillRect(0, 270, 512, 50);
      const x = 256 + Math.sin(t * 1.3) * 170,
        y = 230 - Math.abs(Math.sin(t * 4)) * 70;
      g.font = '84px sans-serif';
      g.fillText('🐱', x, y);
      g.font = '40px sans-serif';
      g.fillText('🧶', 256 + Math.sin(t * 1.3 + 0.6) * 200, 290);
      g.fillStyle = '#c62828';
      g.fillRect(14, 54, 70, 26);
      g.fillStyle = '#fff';
      g.font = 'bold 16px sans-serif';
      g.fillText('▶ EN DIRECT', 49, 73);
    } else if (PC.mode === 'meteo' && PC.w) {
      g.font = '90px sans-serif';
      g.fillText(PC.w[0], 140, 190);
      g.fillStyle = '#fff';
      g.font = 'bold 64px sans-serif';
      g.fillText(PC.w[1] + ' °C', 360, 170);
      g.font = '24px sans-serif';
      g.fillText(PC.w[2], 360, 215);
      g.fillText('Petiteville · Beauce', 256, 290);
    } else if (PC.mode === 'news') {
      g.font = 'bold 20px sans-serif';
      for (let k = 0; k < 4; k++) {
        const s = LIB_NEWS[(Math.floor(t / 3) + k) % LIB_NEWS.length];
        g.fillStyle = k ? '#cfd8dc' : '#ffd54f';
        g.fillText((k ? '• ' : '🔴 ') + s, 256, 90 + k * 60, 490);
      }
    }
    ct.needsUpdate = true;
  };
  const newQ = () => {
    const [t, ok, ...bad] = lpick(QUIZ);
    const a = [ok, ...bad].sort(() => Math.random() - 0.5);
    PC.q = { t, a, ok: a.indexOf(ok) };
    PC.msg = '';
  };
  const btns = items =>
    '<div class="gbtns">' + items.map(([a, l]) => `<button data-a="${a}"><b>${l}</b></button>`).join('') + '</div>';
  const menu = () => {
    const items =
      PC.mode === 'quiz'
        ? [
            ['0', 'A'],
            ['1', 'B'],
            ['2', 'C'],
            ['home', '⌂ Accueil'],
          ]
        : [
            ['quiz', '🧠 Quiz'],
            ['cats', '🐱 Vidéos'],
            ['meteo', '⛅ Météo'],
            ['news', '📰 Nouvelles'],
          ];
    panel('Ordinateur', btns(items), a => {
      if (PC.mode === 'quiz' && /^[012]$/.test(a)) {
        if (PC.msg) return;
        PC.n++;
        if (+a === PC.q.ok) {
          PC.score++;
          PC.msg = 'Bonne réponse! ✔';
          tone(880, 0.12, 0, 'triangle', 0.08);
          tone(1320, 0.15, 0.12, 'triangle', 0.08);
        } else {
          PC.msg = 'Oups! C’était ' + 'ABC'[PC.q.ok] + '.';
          tone(200, 0.3, 0, 'square', 0.05);
        }
        draw();
        setTimeout(() => {
          if (PC.k >= 0 && PC.mode === 'quiz') {
            newQ();
            draw();
          }
        }, 1500);
        return;
      }
      PC.mode = a;
      if (a === 'quiz') newQ();
      if (a === 'meteo')
        PC.w = lpick([
          ['☀️', 24, 'Ensoleillé'],
          ['⛅', 18, 'Passages nuageux'],
          ['🌧️', 12, 'Averses'],
          ['❄️', -8, 'Neige légère'],
        ]);
      tone(660, 0.05, 0, 'sine', 0.05);
      draw();
      menu();
    });
    $('menu').classList.add('tvm');
  };
  const stop = () => {
    if (PC.k >= 0) screens[PC.k].material = idle.material;
    PC.k = -1;
  };
  XS.forEach((x, k) =>
    spots.push({
      x: ox + x,
      z: oz + 5.6,
      r: 0.9,
      where: IL,
      label: "Utiliser l'ordinateur",
      act: () => {
        stop();
        setPose('sit', ox + x, oz + 6.35, 0, 'pc', [ox + x, oz + 5.4], 0.49);
        PC.k = k;
        PC.mode = 'home';
        PC.score = PC.n = 0;
        screens[k].material = liveMat;
        draw();
        menu();
      },
    }),
  );
  anim(() => {
    if (PC.k < 0) return;
    if (!PV.pose || PV.pose.extra !== 'pc') {
      stop();
      if (PV.menuK === 'custom' && $('mtitle').textContent === 'Ordinateur') closeMenu();
      return;
    }
    if ((PC.mode === 'cats' || PC.mode === 'news') && PV.t > PC.t) {
      PC.t = PV.t + 0.15;
      draw();
    }
  });
}
