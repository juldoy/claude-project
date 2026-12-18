import * as THREE from 'three';
import { PV } from '../core/state.js';
import { kaching, noise, tone } from '../audio.js';
import { SKINS, person, walkAnim } from '../characters.js';
import { PI, scene } from '../core/engine.js';
import { M, T, TM, blob, box, checker, colliders, emit, label, speck, tex } from '../core/textures.js';
import { insideAnims, placeBld, shell } from './buildings.js';
import { panel } from './casino.js';
import { B, cars, npcs } from './city.js';
import { stripeTex } from './industrie.js';
import { mapLabels, zEll } from './zoo.js';
import { hold, setFx } from '../player/eat.js';
import { hud, toast } from '../ui/hud.js';
import { closeMenu } from '../ui/menus.js';
import { makeCar } from '../vehicles/car.js';
import { propPole } from '../world/props.js';

/* ---------- CENTRE COMMERCIAL ---------- */
export const mall = { jets: [], shop: [], film: null };
export function buildMall() {
  const cw = PV.curWhere;
  PV.curWhere = -1;
  const cm = TM(T.concrete(), 'cc');
  /* prolongement de la rue principale + stationnement */
  {
    const am = TM(T.asphalt(), 'asph6', { roughness: 0.95 });
    am.map = am.map.clone();
    am.map.repeat.set(30, 2);
    am.map.needsUpdate = true;
    const rd = new THREE.Mesh(new THREE.PlaneGeometry(106, 8), am);
    rd.rotation.x = -PI / 2;
    rd.position.set(128, 0.021, 0);
    rd.receiveShadow = true;
    scene.add(rd);
    for (let x = 78; x < 180; x += 6) box(2.4, 0.01, 0.2, 0xf2cc3a, x, 0.03, 0, { shadow: false });
    box(43, 0.15, 3, 0, 96.5, 0, 5.5, { mat: cm, ts: 3, shadow: false });
    box(49, 0.15, 3, 0, 156.5, 0, 5.5, { mat: cm, ts: 3, shadow: false });
    const pk = am.clone();
    pk.map = am.map.clone();
    pk.map.repeat.set(20, 3);
    pk.map.needsUpdate = true;
    const lot = new THREE.Mesh(new THREE.PlaneGeometry(76, 9.6), pk);
    lot.rotation.x = -PI / 2;
    lot.position.set(125, 0.022, 11.8);
    lot.receiveShadow = true;
    scene.add(lot);
    const gp = new THREE.Mesh(new THREE.PlaneGeometry(14, 3.2), am);
    gp.rotation.x = -PI / 2;
    gp.position.set(125, 0.021, 5.5);
    scene.add(gp);
    for (let k = 0; k <= 18; k++) box(0.15, 0.01, 4, 0xf0f0f0, 89 + k * 4, 0.03, 12.6, { shadow: false });
    for (const [x, c, ty] of [
      [95, 0xc62828, 'berline'],
      [111, 0x1565c0, 'sport'],
      [143, 0xf5f5f5, 'pickup'],
      [155, 0x2e7d32, 'jeep'],
    ]) {
      const k = makeCar(c, ty);
      k.position.set(x, 0, 12.6);
      k.rotation.y = k.userData.h = 0;
      k.userData.spawn = [x, 12.6, 0];
      cars.push(k);
    }
    for (const x of [84, 104, 112, 146, 166]) {
      const lp = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.18, 0.4), emit(0xfff3c4));
      lp.position.set(0, 5, 0.4);
      propPole(x, 4.2, 5, 0x546e7a, lp);
    }
  }
  /* plage allongée */
  {
    const sandT = tex((g, S) => {
      g.fillStyle = '#e6d3a3';
      g.fillRect(0, 0, S, S);
      speck(g, S, 9000, 0.12);
      speck(g, S, 4000, 0.25, true);
    });
    sandT.repeat.set(26, 6);
    const sd = new THREE.Mesh(
      new THREE.PlaneGeometry(104, 22),
      new THREE.MeshStandardMaterial({ map: sandT, roughness: 1 }),
    );
    sd.rotation.x = -PI / 2;
    sd.position.set(132, 0.015, 51);
    sd.receiveShadow = true;
    scene.add(sd);
    const fo = new THREE.Mesh(
      new THREE.PlaneGeometry(104, 1.2),
      new THREE.MeshStandardMaterial({ color: 0xffffff, transparent: true, opacity: 0.7, roughness: 0.6 }),
    );
    fo.rotation.x = -PI / 2;
    fo.position.set(132, 0.2, 59.4);
    scene.add(fo);
    for (const [x, z] of [
      [84, 46],
      [98, 52],
      [150, 51],
      [166, 47],
      [176, 53],
      [110, 55],
    ]) {
      box(0.35, 5.5, 0.35, 0x8d6e4a, x, 0, z, { col: true, shadow: false });
      for (let k = 0; k < 6; k++) {
        const lf = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.06, 2.6), M(0x43a047, 0.8));
        const a = (k / 6) * 6.283;
        lf.position.set(x + Math.sin(a) * 1.1, 5.4, z + Math.cos(a) * 1.1);
        lf.rotation.y = a;
        lf.rotation.x = 0.45;
        lf.castShadow = true;
        scene.add(lf);
      }
    }
    const stp = [
      ['#e53935', '#ffffff'],
      ['#1e88e5', '#ffffff'],
      ['#fdd835', '#ff7043'],
    ];
    [
      [104, 50],
      [118, 52],
      [134, 49],
      [160, 52],
    ].forEach(([x, z], k) => {
      const pole = box(0.08, 2.5, 0.08, 0xeeeeee, x, 0, z, { shadow: false });
      const can = new THREE.Mesh(
        new THREE.ConeGeometry(1.5, 0.55, 16, 1, true),
        TM(T.stripes(...stp[k % 3]), 'can' + (k % 3), { side: THREE.DoubleSide, roughness: 0.8 }),
      );
      can.position.set(x, 2.55, z);
      scene.add(can);
      box(1.1, 0.02, 2.1, [0xff7043, 0x26c6da, 0xab47bc, 0xffca28][k], x + 1.3, 0.03, z + 0.4, { shadow: false });
    });
    for (let k = 0; k < 6; k++) {
      const g = person(
        [0xe53935, 0x1e88e5, 0xfdd835, 0x43a047, 0x8e24aa, 0xff7043][k],
        [0x2c3e50, 0x5b7fa6, 0xd2b48c][k % 3],
        SKINS[(k * 2) % 5],
        [0x3b2a1a, 0x111111, 0x8a5a2b][k % 3],
        k % 2 === 1,
      );
      npcs.push({
        g,
        mode: 'walk',
        beach: true,
        alongX: true,
        fix: 47 + (k % 3) * 3.5,
        c: 128,
        lim: 44,
        p: 90 + k * 14,
        dir: k % 2 ? 1 : -1,
        sp: 0.9 + Math.random() * 0.4,
      });
    }
  }
  /* bâtiment */
  const i = B.length;
  B.push({ n: 'Galeries de la Plage', k: 'mall', big: true });
  const IM = i;
  placeBld(IM, 125, 30, PI, 70, 26, (g, W, D) => {
    const P = { parent: g };
    box(W, 9, D, 0xeceff1, 0, 0, 0, P);
    box(W + 0.6, 0.6, D + 0.6, 0x37474f, 0, 9, 0, P);
    const gl = new THREE.MeshStandardMaterial({
      color: 0x4fc3f7,
      roughness: 0.05,
      metalness: 0.6,
      emissive: 0x0277bd,
      emissiveIntensity: 0.15,
    });
    for (const s of [1, -1])
      for (let k = 0; k < 7; k++) {
        if (s === 1 && k === 3) continue;
        const x = -W / 2 + 5 + k * 10;
        box(8, 5.5, 0.12, 0, x, 1.6, s * (D / 2 + 0.07), { ...P, mat: gl, shadow: false });
      }
    box(12, 6.2, 0.12, 0, 0, 0, D / 2 + 0.07, { ...P, mat: gl, shadow: false });
    box(3, 3, 0.14, 0x263238, 0, 0, D / 2 + 0.12, P);
    box(16, 0.4, 5, 0xff7043, 0, 6.6, D / 2 + 2.5, P);
    for (const x of [-7.6, 7.6]) box(0.3, 6.6, 0.3, 0x546e7a, x, 0, D / 2 + 4.8, P);
    const l = label('LES GALERIES DE LA PLAGE', '#0277bd', '#ffffff', 16, 1.8, g);
    l.position.set(0, 7.6, D / 2 + 0.12);
    const l2 = label('CENTRE COMMERCIAL', '#ff7043', '#ffffff', 8, 1, g);
    l2.position.set(0, 6.9, D / 2 + 5.02);
    const pyr = new THREE.Mesh(
      new THREE.ConeGeometry(9, 5, 4),
      new THREE.MeshStandardMaterial({
        color: 0x81d4fa,
        roughness: 0.05,
        metalness: 0.5,
        transparent: true,
        opacity: 0.85,
      }),
    );
    pyr.position.y = 11.9;
    pyr.rotation.y = PI / 4;
    g.add(pyr);
    for (const x of [-26, 26]) {
      const dm = new THREE.Mesh(
        new THREE.SphereGeometry(4, 20, 12, 0, PI * 2, 0, PI / 2),
        new THREE.MeshStandardMaterial({ color: 0x4dd0e1, roughness: 0.1, metalness: 0.4 }),
      );
      dm.position.set(x, 9.6, 0);
      g.add(dm);
    }
    const l3 = label('LES GALERIES DE LA PLAGE', '#ff7043', '#ffffff', 14, 1.6, g);
    l3.position.set(0, 7.6, -D / 2 - 0.12);
    l3.rotation.y = PI;
    for (let k = 0; k < 7; k++)
      box(9, 0.15, 4, 0x8d6e4a, -W / 2 + 5 + k * 10, 0, -D / 2 - 2.2, { ...P, shadow: false });
    for (const x of [-22, -8, 8, 22]) {
      box(1.4, 0.08, 1.4, 0xffffff, x, 0.75, -D / 2 - 2.6, P);
      box(0.06, 2.4, 0.06, 0xeeeeee, x, 0, -D / 2 - 2.6, P);
      const um = new THREE.Mesh(new THREE.ConeGeometry(1.6, 0.6, 10), M(0xff7043, 0.7));
      um.position.set(x, 2.5, -D / 2 - 2.6);
      g.add(um);
    }
  });
  box(12, 0.04, 4, 0, 125, 0, 15, { mat: cm, ts: 3, shadow: false });
  /* ---------- intérieur ---------- */
  const S = shell(IM, 58, 34, 0xf5f5f5, checker('#fafafa', '#e6e6e6'), 6);
  const { f, spot, seat, npc, anim } = S,
    ox = S.ox,
    oz = S.oz;
  const glass = new THREE.MeshStandardMaterial({
    color: 0xb3e5fc,
    transparent: true,
    opacity: 0.28,
    roughness: 0.05,
    metalness: 0.4,
    depthWrite: false,
  });
  const WH = 3.4,
    wallC = 0xeceff1;
  /* mur de façade avec porte : de x0 à x1 à la profondeur z, porte centrée en dx */
  const front = (x0, x1, z, door, col) => {
    const dl = door - 1.3,
      dr = door + 1.3;
    for (const [a, b] of [
      [x0, dl],
      [dr, x1],
    ]) {
      if (b - a < 0.05) continue;
      const w = b - a,
        c = (a + b) / 2;
      f(w, 0.5, 0.25, col, c, z, 0, true);
      f(w, 2.3, 0.12, 0, c, z, 0.5, true, { mat: glass, shadow: false });
      f(w, 0.6, 0.3, col, c, z, 2.8, false);
    }
    f(2.6, 0.6, 0.3, col, door, z, 2.8, false);
  };
  const side = (x, z0, z1, c = wallC) => f(0.25, WH, z1 - z0, c, x, (z0 + z1) / 2, 0, true);
  /* allée centrale : sol, fontaine, bancs */
  const FZ = -1.1;
  f(58, 0.02, 10.8, 0, 0, -1.1, 0, false, { mat: checker('#e3f2fd', '#bbdefb'), ts: 2, shadow: false });
  {
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(2.4, 2.6, 0.6, 32), M(0xeceff1, 0.3));
    rim.position.set(ox, 0.3, oz + FZ);
    scene.add(rim);
    const wa = new THREE.Mesh(
      new THREE.CircleGeometry(2.25, 32),
      new THREE.MeshStandardMaterial({
        color: 0x4fc3f7,
        roughness: 0.05,
        metalness: 0.3,
        emissive: 0x0288d1,
        emissiveIntensity: 0.25,
      }),
    );
    wa.rotation.x = -PI / 2;
    wa.position.set(ox, 0.56, oz + FZ);
    scene.add(wa);
    colliders.push({ x0: ox - 2.4, x1: ox + 2.4, z0: oz + FZ - 2.4, z1: oz + FZ + 2.4, h: 5 });
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.4, 1.6, 12), M(0xeceff1, 0.3));
    col.position.set(ox, 1.1, oz + FZ);
    scene.add(col);
    for (let k = 0; k < 40; k++) {
      const d = new THREE.Mesh(new THREE.SphereGeometry(0.07, 6, 5), M(0x81d4fa, 0.1));
      scene.add(d);
      mall.jets.push({ m: d, ph: Math.random(), a: (k / 40) * 6.283 });
    }
    spot(
      0,
      FZ + 3.3,
      'Fontaine : faire un vœu (1 $)',
      () => {
        if (PV.money < 1) return toast('Il te faut 1 $.');
        PV.money -= 1;
        hud();
        tone(1200, 0.1, 0, 'sine', 0.1);
        tone(800, 0.2, 0.1, 'sine', 0.08);
        toast(
          ['Fais un vœu… il va se réaliser!', 'Plouf! Bonne chance!', 'Ton vœu est bien reçu!'][
            Math.floor(Math.random() * 3)
          ],
        );
      },
      1.2,
    );
  }
  for (const x of [-18, -9, 9, 18]) {
    f(2.4, 0.45, 0.6, 0x8d6e4a, x, FZ, 0, true);
    seat(x, FZ, 0, 0.45, [x, FZ + 1.2], 'Banc');
    f(1, 0.8, 1, 0xff7043, x + 2.4, FZ, 0, true);
    const pl = new THREE.Mesh(blob(0.8), M(0x43a047, 0.9));
    pl.position.set(ox + x + 2.4, 1.5, oz + FZ);
    scene.add(pl);
  }
  /* rangée de boutiques (nord) : 5 boutiques profondes */
  const shops = [
    {
      n: 'JOUETS MÉGA-FUN',
      c: '#e53935',
      k: 'toy',
      items: [
        ['Toutou panda', 8, 'Un toutou panda tout doux!'],
        ['Robot télécommandé', 15, 'Bip bip! Ton robot est prêt!'],
        ['Casse-tête 1000 morceaux', 6, 'Bonne chance pour le finir!'],
        ['Ballon de plage', 3, 'Prêt pour la plage!'],
        ['Voiture téléguidée', 20, 'Vroum vroum!'],
        ['Jeu de société', 12, 'Parfait pour une soirée en famille!'],
      ],
    },
    {
      n: 'ÉLECTRO PLUS',
      c: '#1e88e5',
      k: 'elec',
      items: [
        ['Écouteurs sans fil', 25, 'Le son est incroyable!'],
        ['Console de jeu', 60, 'Des heures de jeux en vue!'],
        ['Tablette', 45, "Toute neuve, avec plein d'applis!"],
        ['Téléphone', 70, 'Le dernier modèle!'],
        ['Haut-parleur portable', 30, 'Parfait pour la plage!'],
        ['Clé USB', 5, 'Pour tes fichiers importants.'],
      ],
    },
    {
      n: 'SPORTS EXTRÊME',
      c: '#43a047',
      k: 'sport',
      items: [
        ['Bâton de hockey', 30, 'Prêt pour la game!'],
        ['Patins', 50, 'Les meilleurs patins en ville!'],
        ['Ballon de soccer', 12, 'Allez, on joue!'],
        ['Casquette', 10, 'Elle te fait bien!'],
        ['Planche à roulettes', 40, 'Attention aux pentes!'],
        ['Maillot du Canadien', 60, 'Go Habs Go!'],
      ],
    },
    {
      n: 'BIJOUTERIE DIAMANT',
      c: '#8e24aa',
      k: 'bijou',
      items: [
        ['Bague brillante', 80, 'Elle brille de mille feux!'],
        ['Montre dorée', 55, "Toujours à l'heure!"],
        ['Bracelet', 20, 'Très chic!'],
        ["Boucles d'oreilles", 30, 'Magnifiques!'],
        ['Collier de perles', 45, 'Élégant!'],
      ],
    },
    {
      n: 'LIBRAIRIE LA PAGE',
      c: '#6d4c41',
      k: 'livre',
      items: [
        ["Roman d'aventure", 12, 'book'],
        ['Bande dessinée', 8, 'comic'],
        ['Journal du jour', 2, 'newspaper'],
        ['Livre de recettes', 15, 'book'],
      ],
    },
  ];
  const SW = 58 / 5,
    ZF = -6.5,
    buyMenu = sh =>
      panel(
        sh.n,
        '<div class="gbtns">' +
          sh.items.map(([n, p], j) => `<button data-a="${j}"><b>${n}</b> · ${p} $</button>`).join('') +
          '</div>',
        a => {
          const it = sh.items[+a];
          closeMenu();
          if (!it) return;
          if (PV.money < it[1]) return toast('Il te faut ' + it[1] + ' $.');
          PV.money -= it[1];
          hud();
          kaching();
          if (['book', 'comic', 'newspaper'].includes(it[2])) {
            hold(it[2]);
            toast('Bonne lecture!');
          } else toast('Acheté : ' + it[0] + '! ' + it[2]);
        },
      );
  const rcol = () => [0xe53935, 0x1e88e5, 0xfdd835, 0x43a047, 0x8e24aa, 0xff7043][Math.floor(Math.random() * 6)];
  const mannequin = (x, z, r, shirt, pants) => {
    const p = person(shirt, pants, 0xeeeeee, 0xeeeeee, false, {});
    p.position.set(ox + x, 0.15, oz + z);
    p.rotation.y = r;
    f(0.6, 0.15, 0.6, 0x9e9e9e, x, z, 0, true);
    return p;
  };
  shops.forEach((sh, k) => {
    const x0 = -29 + k * SW,
      x1 = x0 + SW,
      cx = (x0 + x1) / 2,
      cc = parseInt(sh.c.slice(1), 16);
    if (k > 0) side(x0, -17, ZF);
    front(x0 + 0.12, x1 - 0.12, ZF, cx, cc);
    const lb = label(sh.n, sh.c, '#ffffff', Math.min(SW - 1.4, 8.6), 0.62);
    lb.position.set(ox + cx, 2.92, oz + ZF + 0.17);
    f(SW - 0.3, 0.02, 10.3, 0, cx, -11.75, 0.01, false, { mat: M(cc, 0.85), shadow: false });
    f(SW - 0.3, 0.4, 0.1, cc, cx, -16.9, 3, false);
    /* comptoir */
    f(3.2, 1, 0.9, cc, cx, -15.4, 0, true);
    f(3.3, 0.06, 1, 0xfafafa, cx, -15.4, 1, false);
    f(0.4, 0.3, 0.3, 0x263238, cx + 1, -15.4, 1.06, false);
    npc(cx, -16.4, 0, { top: 't' }, k % 2 === 0, cc, 0x263238);
    spot(cx, -14, 'Acheter', () => buyMenu(sh), 1.2);
    /* étagères murales */
    for (const s of [-1, 1]) {
      const sx = cx + s * (SW / 2 - 0.65);
      const hh = sh.k === 'livre' ? 2.8 : 2.2;
      f(0.9, hh, 8, 0xeceff1, sx, -12.6, 0, true);
      for (let j = 0; j < (sh.k === 'livre' ? 4 : 3); j++) f(0.95, 0.06, 8, 0xbdbdbd, sx, -12.6, 0.4 + j * 0.7, false);
      for (let j = 0; j < (sh.k === 'livre' ? 24 : 18); j++) {
        const rows = sh.k === 'livre' ? 4 : 3,
          y = 0.46 + (j % rows) * 0.7,
          z = -16.1 + Math.floor(j / rows) * 1.2;
        if (sh.k === 'livre') {
          for (let b = 0; b < 5; b++)
            f(
              0.5,
              0.38 + ((b * 7 + j) % 3) * 0.06,
              0.14,
              [0xc62828, 0x1565c0, 0x2e7d32, 0xf9a825, 0x6a1b9a, 0x00838f][(b + j) % 6],
              sx,
              z - 0.4 + b * 0.2,
              y,
              false,
              { shadow: false },
            );
        } else if (sh.k === 'elec') {
          f(0.5, 0.35, 0.6, j % 2 ? 0x212121 : 0xeceff1, sx, z, y, false, { shadow: false });
          if (j % 3 === 0) {
            const sc = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.28), emit([0x29b6f6, 0xab47bc, 0x66bb6a][j % 3]));
            sc.position.set(ox + sx - s * 0.26, y + 0.18, oz + z);
            sc.rotation.y = (-s * PI) / 2;
            scene.add(sc);
          }
        } else if (sh.k === 'sport') {
          if (j % 3 === 0) {
            const bl = new THREE.Mesh(
              new THREE.SphereGeometry(0.17, 12, 10),
              M([0xffffff, 0xff7043, 0x8d6e63][j % 3], 0.5),
            );
            bl.position.set(ox + sx, y + 0.17, oz + z);
            scene.add(bl);
          } else if (j % 3 === 1) f(0.5, 0.3, 0.4, rcol(), sx, z, y, false, { shadow: false });
          else {
            f(0.4, 0.2, 0.6, 0x212121, sx, z, y, false, { shadow: false });
            f(0.05, 0.02, 0.6, 0xb0bec5, sx, z, y + 0.2, false, { shadow: false });
          }
        } else if (sh.k === 'bijou') {
          f(0.6, 0.2, 0.6, 0x263238, sx, z, y, false, { shadow: false });
          const r = new THREE.Mesh(new THREE.TorusGeometry(0.08, 0.025, 8, 16), M(j % 2 ? 0xffd54f : 0xe0e0e0, 0.2, 1));
          r.position.set(ox + sx, y + 0.3, oz + z);
          scene.add(r);
        } else {
          const ty = j % 3;
          if (ty === 0) {
            const b = new THREE.Mesh(
              new THREE.SphereGeometry(0.2, 12, 10),
              M([0x8d6e63, 0xf5f5f5, 0xffcc80][j % 3], 0.9),
            );
            b.position.set(ox + sx, y + 0.2, oz + z);
            scene.add(b);
          } else if (ty === 1) f(0.35, 0.35, 0.35, rcol(), sx, z, y, false, { shadow: false });
          else {
            f(0.45, 0.28, 0.3, rcol(), sx, z, y, false, { shadow: false });
          }
        }
      }
    }
    /* aménagement propre à chaque boutique */
    if (sh.k === 'toy') {
      {
        const tb = new THREE.Group();
        const bm = M(0x8d6e63, 0.95);
        zEll(bm, 1.2, 1.3, 1, tb, 0, 0.75, 0);
        zEll(bm, 0.9, 0.85, 0.8, tb, 0, 1.85, 0.05);
        for (const s2 of [-1, 1]) {
          zEll(bm, 0.35, 0.35, 0.2, tb, s2 * 0.38, 2.2, 0);
          zEll(bm, 0.35, 0.6, 0.35, tb, s2 * 0.55, 0.9, 0.25);
          zEll(bm, 0.4, 0.3, 0.5, tb, s2 * 0.35, 0.18, 0.35);
          zEll(M(0x111111, 0.3), 0.1, 0.1, 0.1, tb, s2 * 0.15, 1.95, 0.42);
        }
        zEll(M(0xd7b98e, 0.9), 0.38, 0.28, 0.3, tb, 0, 1.75, 0.4);
        zEll(M(0xe53935, 0.4), 0.5, 0.18, 0.2, tb, 0, 1.45, 0.35);
        tb.position.set(ox + cx - 3.2, 0, oz - 14.6);
        tb.rotation.y = 0.5;
        scene.add(tb);
        colliders.push({ x0: ox + cx - 3.9, x1: ox + cx - 2.5, z0: oz - 15.2, z1: oz - 14 });
      }
      spot(cx - 3.2, -13.3, 'Câlin au toutou géant', () => toast('Un gros câlin tout doux! ❤'), 1.1);
      f(2.4, 0.7, 1.4, 0xffeb3b, cx + 2.4, -9.6, 0, true);
      const blocks = [];
      for (let j = 0; j < 12; j++) {
        const b = box(
          0.3,
          0.3,
          0.3,
          rcol(),
          ox + cx + 1.5 + (j % 4) * 0.6,
          0.7 + Math.floor(j / 4) * 0.3,
          oz - 9.6 + (j % 2) * 0.3 - 0.15,
          { shadow: false },
        );
        blocks.push(b);
      }
      spot(
        cx + 2.4,
        -8.2,
        'Construire une tour de blocs',
        () => {
          blocks.forEach((b, j) => {
            b.position.set(ox + cx + 2.4 + (Math.random() - 0.5) * 0.1, 0.85 + j * 0.3, oz - 9.6);
            b.rotation.y = Math.random();
          });
          toast('Une tour de 12 blocs!');
          setTimeout(() => {
            blocks.forEach((b, j) => {
              b.position.set(
                ox + cx + 1.5 + (j % 4) * 0.6 + Math.random() * 0.2,
                0.85 + Math.floor(j / 4) * 0.3,
                oz - 9.6 + Math.random() * 0.4 - 0.2,
              );
            });
            noise(0.4, 500, 0.25);
            toast("Oups! La tour s'est écroulée!");
          }, 3500);
        },
        1.2,
      );
      const tr = new THREE.Mesh(new THREE.TorusGeometry(1.3, 0.06, 6, 36), M(0x9e9e9e, 0.5));
      tr.rotation.x = PI / 2;
      tr.position.set(ox + cx - 1, 0.1, oz - 10.5);
      scene.add(tr);
      let tsp = 1,
        ta = 0;
      const loco = new THREE.Group();
      box(0.35, 0.3, 0.55, 0xe53935, 0, 0, 0, { parent: loco });
      box(0.16, 0.25, 0.16, 0x212121, 0, 0.3, 0.12, { parent: loco });
      scene.add(loco);
      const wags = [0x1e88e5, 0xfdd835, 0x43a047].map(c => box(0.32, 0.25, 0.45, c, 0, 0, 0, { shadow: false }));
      anim(dt => {
        ta += dt * 0.9 * tsp;
        [loco, ...wags].forEach((m, j) => {
          const aa = ta - j * 0.45;
          m.position.set(ox + cx - 1 + Math.cos(aa) * 1.3, 0.25, oz - 10.5 + Math.sin(aa) * 1.3);
          m.rotation.y = -aa;
        });
      });
      spot(
        cx - 1,
        -8.6,
        'Faire accélérer le train',
        () => {
          tsp = tsp > 1 ? 1 : 3;
          toast(tsp > 1 ? 'Tchou tchou! Pleine vitesse!' : 'Le train ralentit.');
          tone(700, 0.3, 0, 'square', 0.06);
          tone(560, 0.4, 0.3, 'square', 0.06);
        },
        1.1,
      );
      const bb = new THREE.Mesh(new THREE.SphereGeometry(0.25, 14, 10), M(0xff4081, 0.3));
      scene.add(bb);
      anim(() => bb.position.set(ox + cx + 3.4, 0.25 + Math.abs(Math.sin(PV.t * 3)) * 1.4, oz - 13.2));
    } else if (sh.k === 'elec') {
      const tvs = [];
      for (let j = 0; j < 6; j++) {
        const tv = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 0.75), emit(0x1565c0));
        tv.position.set(
          ox + cx - 2.9 + (((j % 3) * 1.45 * 2) / 1.45) * 1.45,
          1.9 + Math.floor(j / 3) * 0.9,
          oz - 16.84,
        );
        tv.position.x = ox + cx - 1.6 + (j % 3) * 1.6;
        scene.add(tv);
        tvs.push(tv);
      }
      anim(() =>
        tvs.forEach((tv, j) =>
          tv.material.emissive.setHSL((PV.t * 0.08 + j * 0.17) % 1, 0.75, 0.4 + Math.sin(PV.t * 2 + j) * 0.08),
        ),
      );
      f(1.6, 0.9, 0.8, 0x37474f, cx - 2.2, -10.4, 0, true);
      const gs = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 0.8), emit(0x7c4dff));
      gs.position.set(ox + cx - 2.2, 1.6, oz - 10.79);
      gs.rotation.y = PI;
      f(1.5, 0.9, 0.06, 0x212121, cx - 2.2, -10.83, 1.15, false);
      gs.position.z = oz - 10.86;
      gs.rotation.y = 0;
      gs.position.z = oz - 10.76;
      scene.add(gs);
      anim(() => gs.material.emissive.setHSL((PV.t * 0.3) % 1, 0.8, 0.45));
      f(0.5, 0.45, 0.5, 0xe53935, cx - 2.2, -9, 0, false);
      seat(cx - 2.2, -9, PI, 0.45, [cx - 2.2, -8.1], 'Essayer la console');
      spot(
        cx - 2.2,
        -8.2,
        'Jouer à la console',
        () => {
          const sc = Math.floor(Math.random() * 50) + 1;
          for (let j = 0; j < 5; j++) tone(500 + j * 120, 0.1, j * 0.1, 'square', 0.05);
          setTimeout(() => toast('Niveau ' + sc + ' atteint! Tu es un pro!'), 700);
        },
        1,
      );
      f(2.2, 0.9, 1, 0xeceff1, cx + 2.2, -10.4, 0, true);
      for (let j = 0; j < 6; j++) {
        f(0.18, 0.03, 0.34, 0x212121, cx + 1.5 + (j % 3) * 0.7, -10.6 + Math.floor(j / 3) * 0.45, 0.9, false, {
          shadow: false,
        });
        const ph = new THREE.Mesh(new THREE.PlaneGeometry(0.15, 0.3), emit([0x40c4ff, 0xff4081, 0x69f0ae][j % 3]));
        ph.rotation.x = -PI / 2;
        ph.position.set(ox + cx + 1.5 + (j % 3) * 0.7, 0.94, oz - 10.6 + Math.floor(j / 3) * 0.45);
        scene.add(ph);
      }
      spot(
        cx + 2.2,
        -9.2,
        'Essayer un téléphone',
        () =>
          toast(
            [
              'Belle caméra! Tu prends un égoportrait.',
              "L'écran est super clair!",
              'Tu essaies un jeu sur le téléphone.',
            ][Math.floor(Math.random() * 3)],
          ),
        1,
      );
      for (const s2 of [-1, 1]) {
        f(0.6, 1.4, 0.5, 0x212121, cx + s2 * 1.6, -13.4, 0, true);
        const cone = new THREE.Mesh(new THREE.CircleGeometry(0.2, 16), M(0x616161, 0.5));
        cone.position.set(ox + cx + s2 * 1.6, 0.9, oz - 13.14);
        scene.add(cone);
      }
      spot(
        cx,
        -12.8,
        'Tester les haut-parleurs',
        () => {
          const n = [392, 440, 523, 587, 659, 587, 523, 440];
          n.forEach((q, j) => {
            tone(q, 0.18, j * 0.2, 'square', 0.07);
            if (j % 2 === 0) noise(0.05, 80, 0.25);
          });
          toast('BOUM BOUM! Quel son!');
        },
        1.1,
      );
    } else if (sh.k === 'sport') {
      const mq1 = mannequin(cx - 3.4, -14.5, 0.4, 0xc62828, 0x1565c0),
        mq2 = mannequin(cx + 3.4, -14.5, -0.4, 0x1565c0, 0x212121);
      {
        const bk = new THREE.Group();
        for (const z of [-0.55, 0.55]) {
          const w = new THREE.Mesh(new THREE.TorusGeometry(0.35, 0.05, 8, 20), M(0x212121, 0.6));
          w.position.set(0, 0.4, z);
          w.rotation.y = PI / 2;
          bk.add(w);
        }
        const fr = box(0.06, 0.06, 1.1, 0xe53935, 0, 0.65, 0, { parent: bk });
        box(0.06, 0.5, 0.06, 0xe53935, 0, 0.65, -0.3, { parent: bk });
        box(0.06, 0.06, 0.5, 0x212121, 0, 1.15, -0.3, { parent: bk });
        box(0.5, 0.05, 0.06, 0x9e9e9e, 0, 1.05, 0.5, { parent: bk });
        bk.position.set(ox + cx - 2.4, 0, oz - 9.6);
        scene.add(bk);
        colliders.push({ x0: ox + cx - 2.7, x1: ox + cx - 2.1, z0: oz - 10.4, z1: oz - 8.8, h: 1.2 });
      }
      spot(
        cx - 2.4,
        -8.3,
        'Regarder le vélo de montagne',
        () => toast('Vélo de montagne 21 vitesses : 450 $. Wow!'),
        1,
      );
      f(1.2, 0.25, 2.4, 0x37474f, cx + 1.6, -11.2, 0, true);
      const belt = new THREE.Mesh(
        new THREE.PlaneGeometry(0.9, 2.2),
        new THREE.MeshStandardMaterial({ map: stripeTex('#212121', '#424242'), roughness: 0.8 }),
      );
      belt.material.map.repeat.set(1, 4);
      belt.rotation.x = -PI / 2;
      belt.position.set(ox + cx + 1.6, 0.27, oz - 11.2);
      scene.add(belt);
      f(1.2, 1.3, 0.12, 0x37474f, cx + 1.6, -12.35, 0.25, false);
      let tm = 0;
      anim(dt => {
        belt.material.map.offset.y += dt * (tm > PV.t ? 2.5 : 0.2);
      });
      spot(
        cx + 1.6,
        -9.6,
        'Courir sur le tapis roulant',
        () => {
          tm = PV.t + 6;
          setFx(1.2, 25, 'Bien réchauffé');
          toast('Tu cours 5 km… tu te sens en forme!');
          for (let j = 0; j < 10; j++) noise(0.04, 200, 0.15);
        },
        1.1,
      );
      const hp = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.03, 8, 20), M(0xff5722, 0.4));
      hp.rotation.x = PI / 2;
      hp.position.set(ox + cx - 1, 2.6, oz - 16.45);
      scene.add(hp);
      f(1.2, 0.8, 0.05, 0xffffff, cx - 1, -16.85, 2.4, false);
      const bl = new THREE.Mesh(new THREE.SphereGeometry(0.15, 12, 10), M(0xff7043, 0.5));
      bl.position.set(ox + cx - 1, 0.15, oz - 14.6);
      scene.add(bl);
      let sh0 = -9,
        ok = false;
      anim(() => {
        const u = (PV.t - sh0) / 1.2;
        if (u >= 0 && u < 1) {
          bl.position.set(
            ox + cx - 1,
            0.9 + Math.sin(u * PI) * 2.4 * (ok ? 1 : 1.15) + u * 1.6 * (ok ? 1 : 0.8),
            oz - 13.4 - u * 3 * (ok ? 1 : 0.9),
          );
        } else if (u >= 1 && u < 2) {
          bl.position.y = Math.max(0.15, bl.position.y - 0.08);
        }
      });
      spot(
        cx - 1,
        -12.6,
        'Lancer au panier',
        () => {
          sh0 = PV.t;
          ok = Math.random() < 0.55;
          setTimeout(() => {
            toast(ok ? 'PANIER! Deux points!' : 'Raté! Presque!');
            if (ok) tone(880, 0.2, 0, 'triangle', 0.1);
          }, 1100);
        },
        1.1,
      );
    } else if (sh.k === 'bijou') {
      for (const [dx, dz] of [
        [-2.6, -10],
        [2.6, -10],
        [-2.6, -12.8],
        [2.6, -12.8],
      ]) {
        f(1.6, 0.9, 1, 0x37474f, cx + dx, dz, 0, true);
        f(1.6, 0.5, 1, 0, cx + dx, dz, 0.9, false, { mat: glass, shadow: false });
        for (let j = 0; j < 3; j++) {
          const r = new THREE.Mesh(
            j === 1 ? new THREE.TorusGeometry(0.16, 0.02, 8, 24) : new THREE.TorusGeometry(0.09, 0.025, 8, 16),
            M(j === 1 ? 0xfafafa : 0xffd54f, 0.2, 1),
          );
          r.position.set(ox + cx + dx - 0.5 + j * 0.5, 1.05, oz + dz);
          if (j === 1) r.rotation.x = PI / 2;
          scene.add(r);
          anim(() => (r.rotation.y += 0.02));
        }
      }
      f(0.8, 1, 0.8, 0xfafafa, cx, -11.4, 0, true);
      const dm = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.35),
        new THREE.MeshStandardMaterial({
          color: 0xe1f5fe,
          emissive: 0x81d4fa,
          emissiveIntensity: 0.6,
          metalness: 0.9,
          roughness: 0.05,
        }),
      );
      dm.position.set(ox + cx, 1.5, oz - 11.4);
      scene.add(dm);
      anim(() => {
        dm.rotation.y += 0.02;
        dm.position.y = 1.5 + Math.sin(PV.t * 1.5) * 0.08;
        dm.material.emissiveIntensity = 0.5 + Math.abs(Math.sin(PV.t * 3)) * 0.6;
      });
      spot(
        cx,
        -9.4,
        'Admirer le gros diamant',
        () => toast('Le Diamant de la Beauce : 1 000 000 $… pas en solde!'),
        1.1,
      );
      f(0.1, 2, 1.2, 0xb0bec5, cx + SW / 2 - 1.25, -15.6, 0.4, false, { mat: M(0xe1f5fe, 0.05, 1) });
      spot(
        cx + 3.6,
        -15.4,
        'Essayer un collier devant le miroir',
        () =>
          toast(
            ['Ce collier te va à merveille!', 'Très élégant!', 'Tu brilles de mille feux!'][
              Math.floor(Math.random() * 3)
            ],
          ),
        1,
      );
      const ch = new THREE.Group();
      for (let j = 0; j < 8; j++) {
        const c2 = new THREE.Mesh(new THREE.OctahedronGeometry(0.08), emit(0xe1f5fe));
        const a = (j / 8) * 6.28;
        c2.position.set(Math.cos(a) * 0.6, -0.3 - (j % 2) * 0.2, Math.sin(a) * 0.6);
        ch.add(c2);
      }
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.6, 0.03, 8, 24), M(0xffd54f, 0.2, 1));
      ring.rotation.x = PI / 2;
      ch.add(ring);
      ch.position.set(ox + cx, 3, oz - 11.4);
      scene.add(ch);
      anim(() => (ch.rotation.y += 0.005));
    } else {
      f(1, 2.2, 4, 0xa1887f, cx, -10.8, 0, true);
      for (const s2 of [-1, 1])
        for (let j = 0; j < 9; j++) {
          const y = 0.3 + (j % 3) * 0.7,
            z = -12.4 + Math.floor(j / 3) * 1.1;
          for (let b = 0; b < 4; b++)
            f(
              0.12,
              0.38,
              0.5,
              [0xc62828, 0x1565c0, 0x2e7d32, 0xf9a825, 0x6a1b9a][(b + j) % 5],
              cx + s2 * 0.57,
              z - 0.3 + b * 0.2,
              y,
              false,
              { shadow: false },
            );
        }
      for (let j = 0; j < 3; j++) f(SW - 1.6, 0.06, 0.1, 0, cx, -16.95, 0.6 + j * 0.7, false);
      f(2.6, 0.02, 2.2, 0x81d4fa, cx - 2.8, -14.2, 0.015, false, { shadow: false });
      for (const [dx, dz, c2] of [
        [-3.4, -14.6, 0xff7043],
        [-2.2, -13.8, 0x7e57c2],
      ]) {
        const bb = new THREE.Mesh(new THREE.SphereGeometry(0.45, 12, 10), M(c2, 0.8));
        bb.scale.y = 0.6;
        bb.position.set(ox + cx + dx, 0.28, oz + dz);
        scene.add(bb);
        seat(cx + dx, dz, PI / 2, 0.35, [cx + dx + 0.8, dz], 'Pouf de lecture');
      }
      f(1, 0.5, 0.9, 0x6d4c41, cx + 2.9, -13.4, 0, true);
      f(1, 0.8, 0.2, 0x6d4c41, cx + 2.9, -13.9, 0.5, false);
      seat(cx + 2.9, -13.4, 0, 0.5, [cx + 2.9, -12.5], 'Fauteuil de lecture');
      spot(
        cx + 2.6,
        -9.4,
        'Lire un extrait',
        () =>
          toast(
            [
              "« Il était une fois, en Beauce, un dragon qui adorait le sirop d'érable… »",
              '« Le capitaine cria : Terre en vue! »',
              '« Dans la forêt enchantée, un orignal parlait aux étoiles… »',
              '« Mystère au centre commercial : qui a mangé le dernier beigne? »',
            ][Math.floor(Math.random() * 4)],
          ),
        1.1,
      );
      spot(
        cx - 2.6,
        -9.4,
        'Feuilleter une bande dessinée',
        () => {
          hold('comic');
          toast('Ha ha! Cette BD est trop drôle!');
        },
        1.1,
      );
    }
  });
  /* aire de restauration (sud-ouest, ouverte sur l'allée) */
  f(23, 0.02, 12.6, 0, -17.5, 10.6, 0.01, false, { mat: checker('#fff3e0', '#ffe0b2'), ts: 2, shadow: false });
  side(-6, 4.3, 17, 0xffe0b2);
  {
    const fc = [
      [
        'SOUS-MARINS',
        '#2e7d32',
        [
          ['sandwich', 'Sous-marin', 6],
          ['chips', 'Chips', 2],
          ['soda', 'Boisson', 2],
        ],
      ],
      [
        'POULET FRIT',
        '#c62828',
        [
          ['poulet', 'Poulet frit', 8],
          ['poutine', 'Poutine', 7],
          ['soda', 'Boisson', 2],
        ],
      ],
      [
        'PASTA EXPRESS',
        '#ef6c00',
        [
          ['spaghetti', 'Spaghetti', 8],
          ['macaroni', 'Macaroni', 6],
          ['jus', 'Jus', 2],
        ],
      ],
      [
        'SMOOTHIES',
        '#d81b60',
        [
          ['slush', 'Slush', 3],
          ['icecream', 'Crème glacée', 3],
          ['laitchoco', 'Lait au chocolat', 2],
        ],
      ],
    ];
    fc.forEach(([n, c, menu], k) => {
      const cx = -25.2 + k * 5.2,
        cc = parseInt(c.slice(1), 16);
      f(4.8, 1.1, 1, cc, cx, 14.4, 0, true);
      f(4.9, 0.06, 1.1, 0xfafafa, cx, 14.4, 1.1, false);
      if (k < 3) f(0.2, WH, 2.6, wallC, cx + 2.6, 15.7, 0, true);
      f(4.8, 0.7, 0.2, cc, cx, 16.75, 2.4, false);
      const lb = label(n, c, '#ffffff', 4.4, 0.6);
      lb.position.set(ox + cx, 2.75, oz + 16.6);
      lb.rotation.y = PI;
      npc(cx, 15.6, PI, { top: 'long', hat: 'cap', hatC: cc }, k % 2 === 1, cc, 0x263238);
      spot(
        cx,
        13,
        'Commander : ' + n.charAt(0) + n.slice(1).toLowerCase(),
        () =>
          panel(
            n,
            '<div class="gbtns">' +
              menu.map(([kk, nm, p]) => `<button data-a="${kk}"><b>${nm}</b> · ${p} $</button>`).join('') +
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
        1.3,
      );
    });
    f(1.4, 1.1, 1, 0x9e9e9e, -28.3, 14.4, 0, true);
    f(1.2, 1.1, 1, 0x9e9e9e, -6.7, 14.4, 0, true);
    for (const [tx, tz] of [
      [-24, 7],
      [-18, 7],
      [-12, 7],
      [-21, 10.4],
      [-15, 10.4],
      [-9.5, 10.4],
    ]) {
      f(1.3, 0.08, 1.3, 0xffffff, tx, tz, 0.75, true);
      f(0.12, 0.75, 0.12, 0x9e9e9e, tx, tz, 0, false);
      for (const s of [-1, 1]) {
        f(0.5, 0.45, 0.5, 0xff7043, tx + s * 1.05, tz, 0, false);
        seat(tx + s * 1.05, tz, (-s * PI) / 2, 0.45, [tx + s * 1.05, tz + 1]);
      }
    }
    for (const [x, z, r, fe] of [
      [-25.05, 7, PI / 2, true],
      [-13.95, 10.4, -PI / 2, false],
      [-16.05, 10.4, PI / 2, false],
    ]) {
      const p = person(
        [0x1e88e5, 0xfdd835, 0x8e24aa][Math.round(Math.abs(x)) % 3],
        0x2c3e50,
        SKINS[Math.round(Math.abs(x)) % 5],
        0x3b2a1a,
        fe,
      );
      p.position.set(ox + x, 0.45 - 0.8 * p.userData.hs, oz + z);
      p.rotation.y = r;
      p.userData.legs.forEach(l => (l.rotation.x = -PI / 2));
      const ph = x;
      anim(() => (p.userData.arms[1].rotation.x = -1.1 + Math.max(0, Math.sin(PV.t * 1.5 + ph)) * 0.6));
    }
    const lb = label('AIRE DE RESTAURATION', '#ef6c00', '#ffffff', 7, 0.8);
    lb.position.set(ox - 17, 3.2, oz + 4.4);
  }
  /* hall d'entrée */
  f(12, 0.02, 12.6, 0, 0, 10.6, 0.01, false, { mat: checker('#eceff1', '#cfd8dc'), ts: 2, shadow: false });
  {
    f(2.6, 1.1, 1.2, 0x0277bd, -3.6, 10);
    npc(-3.6, 9, 0, { top: 'jacket' }, true, 0x0277bd, 0x263238);
    spot(
      -3.6,
      11.6,
      "Comptoir d'information",
      () =>
        toast(
          [
            'Bienvenue aux Galeries de la Plage!',
            "La bouffe est à gauche, l'arcade et le cinéma à droite!",
            "Les boutiques sont au fond de l'allée.",
            'Lance une pièce dans la fontaine pour faire un vœu.',
          ][Math.floor(Math.random() * 4)],
        ),
      1.3,
    );
    for (const x of [-5.2, 5.2]) {
      f(1, 0.8, 1, 0xff7043, x, 15.6, 0, true);
      const pl = new THREE.Mesh(blob(0.8), M(0x43a047, 0.9));
      pl.position.set(ox + x, 1.5, oz + 15.6);
      scene.add(pl);
    }
    const dir = label('← RESTAURATION    BOUTIQUES ↑    ARCADE · CINÉMA →', '#263238', '#ffffff', 9, 0.5);
    dir.position.set(ox, 3, oz + 4.6);
    dir.rotation.y = PI;
  }
  /* arcade (sud-est) */
  side(6, 4.3, 17);
  side(17, 4.3, 17);
  front(6.12, 16.88, 4.3, 11.5, 0x6a1b9a);
  {
    const lb = label('ARCADE', '#6a1b9a', '#ffeb3b', 4, 0.62);
    lb.position.set(ox + 11.5, 2.92, oz + 4.13);
    lb.rotation.y = PI;
  }
  f(10.8, 0.02, 12.6, 0, 11.5, 10.6, 0.01, false, { mat: checker('#311b92', '#4527a0'), ts: 2, shadow: false });
  {
    const ac2 = [0xe91e63, 0x00e5ff, 0xffeb3b, 0x76ff03, 0xff9100],
      games = ['Course de bolides', 'Danse rythmée', 'Pac-glouton', 'Tir au panier', 'Robot-combat'];
    const scr = [];
    games.forEach((gm, k) => {
      const x = 7.4 + k * 2.1;
      f(1.5, 2.2, 1, 0x212121, x, 16.2);
      const sc = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 0.8), emit(ac2[k]));
      sc.position.set(ox + x, 1.55, oz + 15.68);
      sc.rotation.y = PI;
      scene.add(sc);
      scr.push(sc);
      spot(
        x,
        14.6,
        'Jouer : ' + gm + ' (1 $)',
        () => {
          if (PV.money < 1) return toast('Il te faut 1 $.');
          PV.money -= 1;
          hud();
          for (let j = 0; j < 6; j++) tone(400 + Math.random() * 900, 0.08, j * 0.09, 'square', 0.05);
          const sc2 = Math.floor(Math.random() * 90000) + 1000;
          setTimeout(() => toast(gm + ' : ' + sc2 + ' points!' + (sc2 > 80000 ? ' NOUVEAU RECORD!' : '')), 600);
        },
        0.9,
      );
    });
    anim(() => scr.forEach((s, k) => (s.material.emissiveIntensity = 0.6 + Math.abs(Math.sin(PV.t * 3 + k)) * 0.8)));
    f(2.4, 0.9, 1.4, 0x1b5e20, 11.5, 9.6, 0, true);
    const pk = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.04, 16), M(0xe53935, 0.4));
    scene.add(pk);
    anim(() => pk.position.set(ox + 11.5 + Math.sin(PV.t * 3.1) * 0.95, 0.93, oz + 9.6 + Math.sin(PV.t * 2.3) * 0.5));
    spot(
      11.5,
      7.9,
      "Hockey sur coussin d'air (1 $)",
      () => {
        if (PV.money < 1) return toast('Il te faut 1 $.');
        PV.money -= 1;
        hud();
        const a = Math.floor(Math.random() * 8),
          b = Math.floor(Math.random() * 8);
        toast(
          a > b
            ? 'Tu gagnes ' + a + ' à ' + b + '!'
            : a < b
              ? 'Tu perds ' + a + ' à ' + b + '…'
              : 'Égalité ' + a + ' à ' + b + '!',
        );
      },
      1.2,
    );
  }
  /* cinéma (sud-est) */
  front(17.12, 28.88, 4.3, 22.5, 0xb71c1c);
  {
    const lb = label('CINÉMA', '#b71c1c', '#ffeb3b', 4, 0.62);
    lb.position.set(ox + 22.5, 2.92, oz + 4.13);
    lb.rotation.y = PI;
  }
  f(11.8, 0.02, 12.6, 0, 23, 10.6, 0.01, false, { mat: M(0x4a1010, 0.9), shadow: false });
  {
    const cv = document.createElement('canvas');
    cv.width = 256;
    cv.height = 144;
    const cg = cv.getContext('2d'),
      ctx2 = new THREE.CanvasTexture(cv);
    const scrn = new THREE.Mesh(new THREE.PlaneGeometry(8, 3.2), new THREE.MeshBasicMaterial({ map: ctx2 }));
    scrn.position.set(ox + 22.5, 1.9, oz + 16.8);
    scrn.rotation.y = PI;
    scene.add(scrn);
    for (let r = 0; r < 3; r++)
      for (let c = 0; c < 4; c++) {
        const x = 19.5 + c * 2,
          z = 8 + r * 1.9;
        f(0.8, 0.45, 0.7, 0xb71c1c, x, z, 0, true);
        f(0.8, 0.8, 0.15, 0xb71c1c, x, z - 0.42, 0, true);
        seat(x, z, 0, 0.45, [x, z - 1.2], "S'asseoir au cinéma");
      }
    let fx = 0;
    anim(dt => {
      fx += dt;
      const g2 = cg;
      g2.fillStyle = '#87ceeb';
      g2.fillRect(0, 0, 256, 144);
      g2.fillStyle = '#4caf50';
      g2.fillRect(0, 100, 256, 44);
      const bx = ((fx * 40) % 300) - 30;
      g2.fillStyle = '#ffeb3b';
      g2.beginPath();
      g2.arc(220, 25, 14, 0, 7);
      g2.fill();
      g2.fillStyle = '#ff7043';
      g2.fillRect(bx, 78, 40, 22);
      g2.fillStyle = '#212121';
      g2.beginPath();
      g2.arc(bx + 8, 102, 6, 0, 7);
      g2.arc(bx + 32, 102, 6, 0, 7);
      g2.fill();
      g2.fillStyle = '#795548';
      const jx = 300 - ((fx * 25) % 300);
      g2.fillRect(jx, 70 - Math.abs(Math.sin(fx * 5)) * 20, 16, 30);
      g2.fillStyle = '#fff';
      g2.font = 'bold 14px sans-serif';
      g2.fillText('LA GRANDE COURSE', 70, 20);
      ctx2.needsUpdate = true;
    });
    f(1.4, 1, 0.8, 0xffeb3b, 26.6, 5.6, 0, true);
    spot(
      25.2,
      5.6,
      'Acheter du popcorn (3 $)',
      () => {
        if (PV.money < 3) return toast('Il te faut 3 $.');
        PV.money -= 3;
        hud();
        hold('chips');
        toast('Du popcorn pour le film!');
      },
      1.1,
    );
  }
  /* magasineurs qui marchent dans l'allée */
  for (let k = 0; k < 8; k++) {
    const fe = k % 2 === 0;
    const p = npc(
      0,
      0,
      0,
      { top: ['t', 'jacket', 'long'][k % 3] },
      fe,
      [0xe53935, 0x43a047, 0xfdd835, 0x1e88e5, 0x8e24aa, 0xff7043][k % 6],
      [0x2c3e50, 0x5b7fa6, 0x1b1b1b][k % 3],
    );
    const bag = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.4, 0.15), M([0xff4081, 0x40c4ff, 0xffeb3b][k % 3], 0.5));
    bag.position.set(0, -0.75, 0);
    p.userData.arms[k % 2].add(bag);
    const lane = [-5.4, 2.6, -4.6, 3.3][k % 4],
      ph = k * 0.9,
      sp = 0.05 + Math.random() * 0.03;
    anim(() => {
      const q = ph + PV.t * sp,
        x = Math.sin(q) * 25;
      p.position.set(ox + x, 0, oz + lane);
      p.rotation.y = Math.cos(q) > 0 ? PI / 2 : -PI / 2;
      walkAnim(p, PV.t * 6 + k, 0.45);
    });
  }
  anim(dt => {
    for (const J of mall.jets) {
      J.ph += dt * 0.7;
      if (J.ph > 1) J.ph -= 1;
      const u = J.ph,
        r = u * 1.9;
      J.m.position.set(ox + Math.cos(J.a) * r, 1.9 + u * 2.6 - u * u * 4.3, oz - 1.1 + Math.sin(J.a) * r);
    }
  });
  insideAnims[IM].forEach(fn => fn(0));
  mapLabels.push({ n: 'Plage', door: { x: 128, z: 52 } });
  PV.curWhere = cw;
}
