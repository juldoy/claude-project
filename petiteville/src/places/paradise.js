import * as THREE from 'three';
import { PV } from '../core/state.js';
import { SKINS, gc, person, walkAnim } from '../characters.js';
import { PI, scene } from '../core/engine.js';
import { M, box, colliders, label, rnd } from '../core/textures.js';
import { ISLES } from './beach.js';
import { spots } from './city.js';
import { fade } from './doors.js';
import { lounger, reclineOn, reclinePerson } from './lounger.js';
import { docks, landH } from '../player/swim.js';
import { hud, toast } from '../ui/hud.js';
import { seaBlocks } from '../vehicles/boats.js';
import { noise } from '../audio.js';
import { plook } from './buildings.js';
import { rebuildPlayer, setPose } from '../player/player.js';
import { openMenu } from '../ui/menus.js';

/* ---------- ÎLE PARADIS ----------
   Petite île tranquille loin au sud-ouest : palmiers, bar de plage (comptoir), chaises longues sous les parasols,
   serviettes, hamac, baigneurs allongés et couples qui marchent main dans la main sur le sable. */
/* slide : le bateau glisse sur 4 m de sable avant d'être arrêté (au lieu de 1,2 m) */
export const PAR = { x: -250, z: 340, r: 20, R: 24, cy: -0.8, n: "l'île Paradis", slide: 4 };
/* couples qui marchent : { a: [g, g], ang, sp, rp, ph } ; chacun son sentier (rp) pour ne jamais se croiser */
const COUPLES = [];

export function buildParadise(sandT, still) {
  const X = PAR.x,
    Z = PAR.z,
    H = (x, z) => landH(PAR, x, z);
  const isl = new THREE.Mesh(
    new THREE.SphereGeometry(PAR.R, 36, 12),
    new THREE.MeshStandardMaterial({ map: sandT, roughness: 1 }),
  );
  isl.scale.set(1, 0.07, 1);
  isl.position.set(X, PAR.cy, Z);
  isl.receiveShadow = true;
  scene.add(isl);
  /* île secrète (règle de Jul) : jamais d'étiquette ni de dessin sur la carte (voir ui/map.js) */
  const cols = [0x26c6da, 0xff7043, 0xffca28, 0xec407a, 0x66bb6a, 0x42a5f5, 0xab47bc, 0xef5350, 0x8d6e63],
    hairs = [0x2a1a10, 0x111111, 0x8a5a2b, 0xc9a55a, 0x5a3a1a, 0xe0c27a, 0x7a3b1a];
  let ci = 0;
  /* adultes en maillot de bain : toutes les femmes en bikini (demande de Jul, 2026-12-30) */
  const P = fem => {
    const i = ci++;
    return person(cols[i % 9], cols[(i + 5) % 9], SKINS[(i * 3) % 5], hairs[i % 7], fem, {
      swim: true,
      bikini: !!fem,
      build: fem ? 'fit' : 'muscle',
      shape: fem ? 'curvy' : 'toned',
    });
  };

  /* palmiers (tronc incliné, palmes, noix de coco) */
  const trunkG = gc('parTrunk', () => new THREE.CylinderGeometry(0.17, 0.27, 6, 7)),
    frondG = gc('parFrond', () => new THREE.BoxGeometry(2.9, 0.04, 0.62)),
    cocoG = gc('parCoco', () => new THREE.SphereGeometry(0.16, 7, 5));
  const palm = (x, z, lean, dir) => {
    const y = H(x, z),
      tx = x + Math.cos(dir) * lean * 3,
      tz = z + Math.sin(dir) * lean * 3;
    const tr = new THREE.Mesh(trunkG, M(0x8b6b4a, 0.9));
    tr.position.set((x + tx) / 2, y + 3, (z + tz) / 2);
    tr.rotation.set(Math.sin(dir) * lean, 0, -Math.cos(dir) * lean);
    tr.castShadow = true;
    scene.add(tr);
    colliders.push({ x0: x - 0.32, x1: x + 0.32, z0: z - 0.32, z1: z + 0.32 });
    for (let f = 0; f < 7; f++) {
      const fa = (f / 7) * PI * 2 + dir,
        fr = new THREE.Mesh(frondG, M(f % 2 ? 0x2e7d32 : 0x388e3c, 0.8));
      fr.position.set(tx + Math.cos(fa) * 1.3, y + 5.9, tz + Math.sin(fa) * 1.3);
      fr.rotation.set(0, -fa, -0.42);
      fr.castShadow = true;
      scene.add(fr);
    }
    for (let c = 0; c < 3; c++) {
      const co = new THREE.Mesh(cocoG, M(0x5d4037, 0.7));
      co.position.set(tx + Math.cos(c * 2.1) * 0.25, y + 5.65, tz + Math.sin(c * 2.1) * 0.25);
      scene.add(co);
    }
    return { x, z, y };
  };
  for (let k = 0; k < 7; k++) {
    const a = (k / 7) * PI * 2 + 0.35;
    palm(X + Math.cos(a) * 18.3, Z + Math.sin(a) * 18.3, 0.22, a);
  }
  for (const [dx, dz] of [
    [-9, -6],
    [8, -7],
    [-11, 3],
    [11, 2],
  ])
    palm(X + dx, Z + dz, 0.12, Math.atan2(dz, dx));

  /* hamac entre deux palmiers (on peut s'y étendre) */
  {
    const hx = X - 4,
      hz = Z - 11,
      y = H(hx, hz);
    palm(hx, hz - 2.1, 0.04, -PI / 2);
    palm(hx, hz + 2.1, 0.04, PI / 2);
    /* toile en creux (demi-cylindre vers le bas), visible des deux côtés */
    const cloth = new THREE.Mesh(
      gc('parHammock', () => new THREE.CylinderGeometry(0.55, 0.55, 2.6, 10, 1, true, -PI / 2, PI)),
      new THREE.MeshStandardMaterial({ color: 0xffb74d, roughness: 0.9, side: THREE.DoubleSide }),
    );
    cloth.rotation.x = PI / 2;
    cloth.scale.set(1, 1, 0.45);
    cloth.position.set(hx, y + 0.95, hz);
    cloth.castShadow = true;
    scene.add(cloth);
    for (const s of [-1, 1]) {
      const rp = new THREE.Mesh(
        gc('parRope', () => new THREE.CylinderGeometry(0.02, 0.02, 0.9, 4)),
        M(0xd7ccc8),
      );
      rp.position.set(hx, y + 1.25, hz + s * 1.65);
      rp.rotation.x = s * 1.1;
      scene.add(rp);
    }
    colliders.push({ x0: hx - 0.55, x1: hx + 0.55, z0: hz - 1.3, z1: hz + 1.3, h: y + 1.1 });
    spots.push({
      x: hx + 1.1,
      z: hz,
      r: 1.3,
      where: -1,
      label: "S'étendre dans le hamac",
      act: () => {
        /* dos au fond de la toile ; caméra de côté (les palmiers sont aux deux bouts) */
        setPose('lie', hx, hz + 1.0, 0, 'tan', [hx + 1.2, hz], y + 0.84);
        PV.camYaw = PI / 2;
        toast('Bercé par la brise...');
      },
    });
  }

  /* bar de plage (comptoir sous un toit de paille) */
  {
    const bx = X + 3,
      bz = Z - 6,
      y = H(bx, bz);
    box(4.2, 1.1, 0.7, 0xa1887f, bx, y - 0.05, bz + 1.2, { col: true });
    box(4.4, 0.08, 0.9, 0x6d4c41, bx, y + 1.05, bz + 1.2, { shadow: false });
    for (const s of [-1, 1]) box(0.7, 1.1, 2.4, 0xa1887f, bx + s * 1.75, y - 0.05, bz, { col: true });
    for (const [px, pz] of [
      [-2, -1.3],
      [2, -1.3],
      [-2, 1.6],
      [2, 1.6],
    ])
      box(0.16, 2.9, 0.16, 0x8d6e63, bx + px, y - 0.05, bz + pz, { shadow: false, col: true });
    const roof = new THREE.Mesh(
      gc('parRoof', () => new THREE.ConeGeometry(3.7, 1.5, 4)),
      M(0xd4b26a, 1),
    );
    roof.position.set(bx, y + 3.55, bz + 0.15);
    roof.rotation.y = PI / 4;
    roof.castShadow = true;
    scene.add(roof);
    /* bouteilles et noix de coco sur le comptoir */
    for (let k = 0; k < 5; k++) {
      const b = new THREE.Mesh(
        gc('parBottle', () => new THREE.CylinderGeometry(0.05, 0.06, 0.3, 6)),
        M(cols[k], 0.3),
      );
      b.position.set(bx - 1.2 + k * 0.6, y + 0.75, bz - 0.9);
      scene.add(b);
    }
    const sg = label('BAR PARADIS', '#00838f', '#fff8e1', 2.6, 0.55, scene);
    sg.position.set(bx, y + 2.6, bz + 1.72);
    still(P(true), 'idle', bx, bz - 0.2, 0, { baseY: y });
    /* clientes au comptoir, verre à la main */
    for (const [dx, dz, r, drink] of [
      [-1.7, 2.1, PI + 0.3, true],
      [1.6, 2.1, PI - 0.3, true],
      [2.7, 1.3, -PI / 2 - 0.4, false],
      [-2.8, 1.5, PI / 2 + 0.3, true],
    ]) {
      const g = P(true),
        x = bx + dx,
        z = bz + dz;
      if (drink) {
        const c = new THREE.Mesh(
          gc('parGlass', () => new THREE.CylinderGeometry(0.04, 0.03, 0.14, 8)),
          M(0xffb74d, 0.2),
        );
        c.position.set(0, -0.31, 0.06);
        g.userData.bottle = c;
        g.userData.arms[1].userData.fore.add(c);
      }
      still(g, 'chat', x, z, r, { baseY: H(x, z) });
    }
    spots.push({ x: bx, z: bz + 2.3, r: 1.5, where: -1, label: 'Commander au bar', act: () => openMenu('bar') });
  }

  /* chaises longues sous les parasols (côté sud, face au large) */
  {
    const frame = M(0xf5f5f5, 0.4),
      poleG = gc('parPole', () => new THREE.CylinderGeometry(0.04, 0.04, 2.4, 6)),
      canG = gc('parCanopy', () => new THREE.ConeGeometry(1.5, 0.55, 10));
    [
      [-9, 7, true],
      [-6.6, 7.6, false],
      [6.4, 7.8, true],
      [8.8, 7.2, false],
    ].forEach(([dx, dz, busy], k) => {
      const x = X + dx,
        z = Z + dz,
        y = H(x, z) - 0.02;
      lounger(scene, x, y, z, 0, M([0x26c6da, 0xff7043][k >> 1], 0.8), frame);
      if (busy) reclinePerson(P(k === 0), x, y, z, 0);
      else
        spots.push({
          x: x + 0.9,
          z,
          r: 1.0,
          where: -1,
          label: 'Chaise longue : se faire bronzer',
          act: () => reclineOn(x, y, z, 0, 'tan', [x + 0.9, z]),
        });
      if (k % 2 === 0) {
        const ux = x + 1.2,
          uz = z - 0.6;
        const pole = new THREE.Mesh(poleG, M(0xeeeeee, 0.5));
        pole.position.set(ux, y + 1.2, uz);
        scene.add(pole);
        const can = new THREE.Mesh(canG, M(k ? 0xffca28 : 0xef5350, 0.7));
        can.position.set(ux, y + 2.5, uz);
        can.castShadow = true;
        scene.add(can);
        colliders.push({ x0: ux - 0.12, x1: ux + 0.12, z0: uz - 0.12, z1: uz + 0.12 });
      }
    });
  }

  /* serviettes : baigneurs allongés directement sur le sable (tête vers le nord, pieds vers la mer) */
  for (let k = 0; k < 8; k++) {
    const x = X - 5.6 + k * 1.6,
      z = Z + 10 + (k % 2) * 1.1,
      y = H(x, z);
    box(0.95, 0.02, 2, cols[(k + 2) % 9], x, y + 0.01, z, { shadow: false });
    if (k === 2 || k === 5) {
      spots.push({
        x,
        z: z + 0.6,
        r: 0.9,
        where: -1,
        label: 'Bronzer sur la serviette',
        act: () => {
          setPose('lie', x, z + 0.9, 0, 'tan', [x + 1, z + 0.6], y + 0.2);
          toast('Ahhh, le soleil...');
        },
      });
      continue;
    }
    still(P(k % 2 === 0), 'lie', x, z + 0.8, 0, { baseY: y + 0.04 });
  }

  /* baigneurs dans le lagon, tout autour de l'île (sauf devant le quai, au nord) */
  for (let k = 0; k < 12; k++) {
    const a = 0.9 + k * 0.38 + (k > 7 ? 0.9 : 0),
      r = PAR.r + 2.2 + (k % 3) * 1.6,
      x = X + Math.cos(a) * r,
      z = Z + Math.sin(a) * r;
    still(P(k % 2 === 1), 'swim', x, z, a + PI / 2 + (k % 2) * 0.8);
    if (k % 4 === 0) {
      const fl = new THREE.Mesh(
        gc('parFloat', () => new THREE.TorusGeometry(0.7, 0.24, 8, 18)),
        M([0xff4081, 0xffeb3b, 0x40c4ff][(k / 4) % 3], 0.4),
      );
      fl.rotation.x = PI / 2;
      fl.position.set(x + 1.3, 0.15, z);
      scene.add(fl);
    }
  }
  /* petits groupes debout dans l'eau jusqu'à la taille, qui jasent */
  for (const [a, n] of [
    [0.35, 2],
    [2.9, 3],
    [5.5, 2],
  ])
    for (let k = 0; k < n; k++) {
      const aa = a + (k - (n - 1) / 2) * 0.05,
        r = PAR.r + 1.6 + (k % 2) * 0.6,
        x = X + Math.cos(aa) * r,
        z = Z + Math.sin(aa) * r,
        cx = X + Math.cos(a) * (PAR.r + 1.9),
        cz = Z + Math.sin(a) * (PAR.r + 1.9);
      still(P(k % 2 === 0), 'chat', x, z, Math.atan2(cx - x, cz - z), { baseY: -0.75 });
    }

  /* rochers le long du rivage */
  for (const [a, s] of [
    [2.6, 1.1],
    [3.9, 0.8],
    [5.6, 1.3],
  ]) {
    const x = X + Math.cos(a) * 19.5,
      z = Z + Math.sin(a) * 19.5;
    const rk = new THREE.Mesh(
      gc('parRock', () => new THREE.DodecahedronGeometry(1, 0)),
      M(0x8d8d8d, 0.95),
    );
    rk.position.set(x, 0.2, z);
    rk.scale.set(s * 1.3, s * 0.7, s);
    rk.rotation.y = a;
    rk.castShadow = true;
    scene.add(rk);
    colliders.push({ x0: x - s, x1: x + s, z0: z - s, z1: z + s });
  }

  /* cabine de plage pour se mettre en maillot (ouverte vers l'ouest, rideau) */
  swimCabin(X + 10.5, Z - 1.5, H(X + 10.5, Z - 1.5));

  /* couples qui marchent main dans la main autour de l'île */
  [
    [true, false, 0.2, 1, 16.8],
    [true, true, 2.3, 1, 15.7],
    [false, true, 4.1, -1, 14.6],
  ].forEach(([fa, fb, ang, dir, rp], k) => {
    COUPLES.push({ a: [P(fa), P(fb)], ang, rp, sp: dir * (0.85 + k * 0.08), ph: rnd() * 6 });
  });
  placeCouples(0);

  /* quai + bateau-taxi (côté nord, vers la ville) */
  const dz0 = Z - PAR.r + 1;
  box(3, 0.3, 8, 0x8d6e4a, X, 0.3, dz0 - 3, { shadow: false });
  docks.push({ x0: X - 1.5, x1: X + 1.5, z0: dz0 - 7, z1: dz0 + 1, top: 0.6 });
  /* quai et bateau-taxi solides pour les bateaux */
  seaBlocks.push(
    { x0: X - 1.7, x1: X + 1.7, z0: dz0 - 7.2, z1: dz0 + 1 },
    { x0: X + 1.7, x1: X + 3.9, z0: dz0 - 6.4, z1: dz0 - 1.6 },
  );
  for (const s of [-1, 1])
    for (let k = 0; k < 4; k++)
      box(0.25, 1.4, 0.25, 0x6d4c41, X + s * 1.4, -0.8, dz0 - 6.5 + k * 2.2, { shadow: false });
  {
    const g = new THREE.Group();
    g.add(
      new THREE.Mesh(
        gc('parTaxiH', () => new THREE.BoxGeometry(2, 0.8, 4.5)),
        M(0xffeb3b, 0.4),
      ),
    );
    const c = new THREE.Mesh(
      gc('parTaxiC', () => new THREE.BoxGeometry(1.6, 1, 1.6)),
      M(0xffffff, 0.4),
    );
    c.position.set(0, 0.9, -0.6);
    g.add(c);
    g.position.set(X + 2.8, 0.2, dz0 - 4);
    scene.add(g);
    const sg = label('ÎLE PARADIS', '#00838f', '#ffffff', 2.4, 0.5, scene);
    sg.position.set(X - 1.6, 1.9, dz0 - 0.5);
    sg.rotation.y = PI;
    box(0.12, 1.6, 0.12, 0x6d4c41, X - 1.6, 0.4, dz0 - 0.45, { shadow: false });
  }
  spots.push({
    x: X,
    z: Z - PAR.r + 3,
    r: 1.6,
    where: -1,
    label: 'Bateau-taxi : retour en ville',
    act: () =>
      fade(() => {
        PV.player.position.set(55.2, 0.5, 65.5);
        PV.face = PI;
        PV.camYaw = PI;
        hud();
        toast('De retour en ville!');
      }),
  });
  spots.push({
    x: 55.2,
    z: 66.5,
    r: 1.2,
    where: -1,
    label: "Bateau-taxi vers l'île Paradis",
    act: () =>
      fade(() => {
        PV.player.position.set(X, H(X, Z - PAR.r + 4), Z - PAR.r + 4);
        PV.face = 0;
        PV.camYaw = 0;
        hud();
        toast("Bienvenue sur l'île Paradis! 🌴");
      }),
  });
}

/* place les couples sur le sentier ; main intérieure de chacun tendue vers l'autre */
function placeCouples(dt) {
  for (const c of COUPLES) {
    c.ang += (c.sp * dt) / c.rp;
    const ca = Math.cos(c.ang),
      sa = Math.sin(c.ang),
      cx = PAR.x + ca * c.rp,
      cz = PAR.z + sa * c.rp,
      s = Math.sign(c.sp),
      tx = -sa * s,
      tz = ca * s,
      rot = Math.atan2(tx, tz),
      ph = PV.t * 5.2 + c.ph;
    /* droite du marcheur = (-tz, tx) : a[0] à gauche, a[1] à droite */
    c.a.forEach((g, i) => {
      const o = i ? 0.27 : -0.27,
        x = cx - tz * o,
        z = cz + tx * o;
      g.position.set(x, landH(PAR, x, z), z);
      g.rotation.set(0, rot, 0);
      walkAnim(g, ph, 0.42);
      const A = g.userData.arms,
        inner = A[i ? 1 : 0];
      inner.rotation.x = 0.12 * Math.sin(ph);
      inner.rotation.z = i ? 0.26 : -0.26;
      A[i ? 0 : 1].rotation.z = i ? -0.06 : 0.06;
    });
  }
}

export function updateParadise(dt) {
  if (PV.inside >= 0) return;
  const P = PV.player.position;
  if (Math.abs(P.x - PAR.x) > 70 || Math.abs(P.z - PAR.z) > 70) return;
  placeCouples(dt);
  /* les marcheurs ne se laissent pas traverser */
  for (const c of COUPLES)
    for (const g of c.a) {
      const dx = P.x - g.position.x,
        dz = P.z - g.position.z,
        d = Math.hypot(dx, dz);
      if (d < 0.5 && d > 1e-4) {
        P.x = g.position.x + (dx / d) * 0.5;
        P.z = g.position.z + (dz / d) * 0.5;
      }
    }
}

export function init() {
  ISLES.push(PAR);
}

/* cabine de plage (île Paradis, Party Island) : on y entre pour mettre ou enlever son maillot.
   Ouverte vers -x (s = 1) ou +x (s = -1), rideau ; st = [rayure claire, couleur], cur = rideau */
export function swimCabin(cx, cz, y, s = 1, st = [0xffffff, 0x26a69a], cur = 0xff7043) {
  box(0.08, 2.2, 1.6, st[1], cx + s * 0.8, y - 0.05, cz, { col: true });
  for (const t of [-1, 1]) {
    for (let k = 0; k < 4; k++)
      box(0.4, 2.2, 0.08, st[k % 2], cx - s * (0.6 - k * 0.4), y - 0.05, cz + t * 0.8, { col: k === 0 });
    colliders.push({ x0: cx - 0.84, x1: cx + 0.84, z0: cz + t * 0.8 - 0.05, z1: cz + t * 0.8 + 0.05 });
  }
  box(1.9, 0.1, 1.9, st[1], cx, y + 2.15, cz);
  const cu = new THREE.Mesh(
    gc('parCurtain', () => new THREE.BoxGeometry(0.04, 1.8, 0.7)),
    M(cur, 0.9),
  );
  cu.position.set(cx - s * 0.8, y + 1.15, cz + 0.42);
  scene.add(cu);
  spots.push({
    x: cx,
    z: cz,
    r: 0.9,
    where: -1,
    label: () => (plook.swim ? 'Cabine : remettre tes vêtements' : 'Cabine : mettre ton maillot de bain'),
    act: () => {
      plook.swim = !plook.swim;
      rebuildPlayer();
      noise(0.3, 1800, 0.06);
      toast(plook.swim ? 'Te voilà en maillot!' : 'Te revoilà habillé.');
    },
  });
}
