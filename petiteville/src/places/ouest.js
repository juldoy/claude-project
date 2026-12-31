import * as THREE from 'three';
import { PV } from '../core/state.js';
import { kaching, noise, tone } from '../audio.js';
import { addLoose, carry, pickBall } from '../balls.js';
import { SKINS, gc, partyLook, person } from '../characters.js';
import { KIDS, PI, scene } from '../core/engine.js';
import { roomLight } from '../core/perf.js';
import { M, T, TM, blob, box, checker, chrome, colliders, emit, label } from '../core/textures.js';
import { SONGS, playSong, songMenu } from '../music.js';
import { updateKids } from '../npcs/kids.js';
import { parkFx, placeBld, shell } from './buildings.js';
import { B, gableRoof, makeWindow, npcs, spots } from './city.js';
import { fade } from './doors.js';
import {
  animal,
  animalSound,
  animals,
  boardPanel,
  buildCorn,
  fenceLine,
  fenceProps,
  makeBoard,
  tether,
  FARM_DX,
  updateAnimals,
} from './farm.js';
import { buildHouse } from './houses.js';
import { hold } from '../player/eat.js';
import { BARN, danceMenu, endEmote, startEmote } from '../player/emotes.js';
import { setPose } from '../player/player.js';
import { hud, toast } from '../ui/hud.js';
import { openMenu } from '../ui/menus.js';
import { addProp, propSign } from '../world/props.js';

export function buildOuest() {
  const cw = PV.curWhere;
  PV.curWhere = -1;
  const i0 = B.length;
  B.push(
    { n: 'Discothèque Le Néon', k: 'disco' },
    { n: 'École Saint-Joseph', k: 'ecole' },
    { n: 'Maison de la ferme', k: 'ferme' },
  );
  const [ID, IS, IF] = [i0, i0 + 1, i0 + 2];
  /* route de campagne */
  const am = TM(T.asphalt(), 'asph2', { roughness: 0.95 });
  am.map = am.map.clone();
  am.map.repeat.set(100, 2);
  am.map.needsUpdate = true;
  /* route de campagne jusqu'à l'arche de la ferme (x -73.5 … -571) : ni asphalte ni lignes dans la cour */
  const rd = new THREE.Mesh(new THREE.PlaneGeometry(497.5, 7.5), am);
  rd.rotation.x = -PI / 2;
  rd.position.set(-322.25, 0.02, 0);
  rd.receiveShadow = true;
  scene.add(rd);
  for (let x = -80; x > -566; x -= 8) box(2.6, 0.01, 0.2, 0xf2cc3a, x, 0.03, 0, { shadow: false });
  {
    const l = label('FERME ← 2 km · ÉCOLE', '#2e7d32', '#ffffff', 5, 0.8);
    l.position.set(-74, 2.6, -6.5);
    l.rotation.y = PI / 2;
    const p1 = box(0.12, 2.2, 0.12, 0x5d4037, -74, 0, -7.6);
    const p2 = box(0.12, 2.2, 0.12, 0x5d4037, -74, 0, -5.4);
    propSign([l, p1, p2], [p1, p2]);
  }
  /* clôtures de bois retirées près du parc aquatique (demande de Jul) ; il en reste plus loin à l'ouest */
  /* cassables en auto (addProp), solides à pied */
  /* ouverture x -405..-395 : entrée du Camping du Lac-Vert (camping.js) */
  fenceProps(-372, -4.6, -395, -4.6, 0x8d6e4a);
  fenceProps(-405, -4.6, -560, -4.6, 0x8d6e4a);
  fenceProps(-372, 4.6, -560, 4.6, 0x8d6e4a);
  for (let k = 0; k < 34; k++) {
    const x = -118 - k * 4.6 - Math.random() * 2,
      z = (k % 2 ? 1 : -1) * (10 + Math.random() * 30);
    if (x < -262 || z < 0) continue;
    const tr = new THREE.Mesh(blob(1.4 + Math.random() * 0.6), M([0x3f7a33, 0x4f8a3a, 0x2f6a2b][k % 3], 0.9));
    tr.position.set(x, 3 + Math.random(), z);
    tr.castShadow = true;
    scene.add(tr);
    box(0.35, 2.6, 0.35, 0x5a3e2b, x, 0, z, { col: true, shadow: false });
  }
  /* discothèque */
  placeBld(ID, 52, 15, PI, 14, 10, (g, w, d) => {
    const P = { parent: g };
    box(w, 5.5, d, 0x1a1426, 0, 0, 0, P);
    box(w + 0.4, 0.4, d + 0.4, 0xff00aa, 0, 5.5, 0, P);
    box(2.2, 3, 0.1, 0x111111, 0, 0, d / 2 + 0.06, P);
    const l = label('LE NÉON', '#120018', '#ff4fd8', 6, 1.3, g);
    l.position.set(0, 4.1, d / 2 + 0.08);
    l.material.emissiveIntensity = 1.2;
    for (const [x, c] of [
      [-5, 0x00e5ff],
      [-3.2, 0xff4081],
      [3.2, 0xffeb3b],
      [5, 0x76ff03],
    ]) {
      const st = new THREE.Mesh(new THREE.BoxGeometry(0.15, 3.6, 0.1), emit(c));
      st.position.set(x, 2.2, d / 2 + 0.06);
      g.add(st);
    }
    for (const x of [-1.6, 1.6]) {
      const ro = box(0.08, 1, 0.08, 0xd4af37, x, 0, d / 2 + 1.3, P);
    }
    const rope = box(3.2, 0.06, 0.06, 0xc62828, 0, 0.85, d / 2 + 1.3, P);
  });
  {
    const S = shell(ID, 22, 18, 0x14101e, checker('#1d1530', '#120c20'), 4);
    const { f, spot, seat, npc, anim } = S,
      ox = S.ox,
      oz = S.oz;
    const tiles = [];
    for (let a = 0; a < 6; a++)
      for (let c = 0; c < 6; c++) {
        const m = new THREE.MeshStandardMaterial({ color: 0x111111, emissive: 0xff00aa, emissiveIntensity: 1 });
        const tl = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.05, 1.15), m);
        tl.position.set(ox - 3 + a * 1.2 + 0.6 - 0.6, 0.03, oz - 3 + c * 1.2);
        scene.add(tl);
        tiles.push({ m, a, c });
      }
    anim(() =>
      tiles.forEach(T2 =>
        T2.m.emissive.setHSL(
          ((T2.a + T2.c) * 0.08 + PV.t * 0.35) % 1,
          1,
          Math.sin(PV.t * 4 + T2.a * 1.3 + T2.c) > 0.2 ? 0.45 : 0.12,
        ),
      ),
    );
    const ball = new THREE.Mesh(
      new THREE.IcosahedronGeometry(0.55, 1),
      new THREE.MeshStandardMaterial({ color: 0xffffff, metalness: 1, roughness: 0.15, flatShading: true }),
    );
    ball.position.set(ox, 3.3, oz);
    scene.add(ball);
    f(0.03, 0.4, 0.03, 0xaaaaaa, 0, 0, 3.8, false);
    anim(() => (ball.rotation.y += 0.02));
    const beams = [];
    for (const [x, z, c] of [
      [-9, -7, 0xff00ff],
      [9, -7, 0x00ffff],
      [-9, 7, 0xffff00],
      [9, 7, 0x00ff66],
    ]) {
      const bm = new THREE.Mesh(
        new THREE.ConeGeometry(1.2, 7, 16, 1, true),
        new THREE.MeshBasicMaterial({
          color: c,
          transparent: true,
          opacity: 0.18,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          side: THREE.DoubleSide,
        }),
      );
      bm.geometry.translate(0, -3.5, 0);
      const piv = new THREE.Group();
      piv.position.set(ox + x, 3.9, oz + z);
      piv.add(bm);
      scene.add(piv);
      beams.push(piv);
    }
    anim(() =>
      beams.forEach((b, k) => {
        b.rotation.x = Math.sin(PV.t * 0.9 + k) * 0.6;
        b.rotation.z = Math.cos(PV.t * 0.7 + k * 1.7) * 0.6;
      }),
    );
    f(6, 1.1, 1.4, 0x222222, 0, -7.4);
    f(6.2, 0.08, 1.6, 0xff00aa, 0, -7.4, 1.1, false);
    for (const x of [-1.2, 1.2]) {
      const tt = new THREE.Mesh(
        gc('ttd', () => new THREE.CylinderGeometry(0.4, 0.4, 0.05, 24)),
        M(0x111111, 0.3),
      );
      tt.position.set(ox + x, 1.16, oz - 7.4);
      scene.add(tt);
      anim(() => (tt.rotation.y += 0.1));
    }
    for (const x of [-3.6, 3.6]) {
      f(1, 2.6, 1, 0x111111, x, -7.8);
      const sp = new THREE.Mesh(
        gc('spkb', () => new THREE.CylinderGeometry(0.35, 0.35, 0.05, 20).rotateX(PI / 2)),
        M(0x333333, 0.4),
      );
      sp.position.set(ox + x, 1.6, oz - 7.28);
      scene.add(sp);
      anim(() => sp.scale.setScalar(1 + Math.max(0, Math.sin(PV.t * 12)) * 0.08));
    }
    {
      const dj = npc(0, -8.3, 0, { top: 't' }, false, 0x111111, 0x111111);
      anim(() => {
        dj.userData.arms[1].rotation.x = -1.2 + Math.sin(PV.t * 6) * 0.2;
        dj.userData.arms[0].rotation.x = -1.0;
        dj.rotation.y = Math.sin(PV.t * 2) * 0.2;
      });
    }
    spot(0, -5.8, 'Demander une chanson au DJ', () => songMenu('disco'), 1.4);
    spot(0, 0, 'Danser sur la piste', danceMenu, 2.5);
    const dancers = [
      [-2.2, -1.5],
      [1.8, -2],
      [-1.2, 1.6],
      [2.4, 1.2],
      [0.3, -0.4],
      [-2.8, 0.4],
      [1, 2.6],
      [-3.4, -2.6],
      [3.3, -0.4],
      [-0.7, -2.7],
      [3.4, 2.5],
      [-3.3, 2.4],
    ];
    dancers.forEach(([x, z], k) => {
      const [sh, pa, po] = partyLook(k % 2 === 0, k);
      const p = npc(x, z, Math.random() * 6, po, k % 2 === 0, sh, pa);
      const ph = k * 1.3;
      anim(() => {
        const q = Math.sin(PV.t * 7 + ph);
        p.position.y = Math.abs(q) * 0.08;
        p.rotation.y += 0.01 * (k % 2 ? 1 : -1);
        p.userData.arms[0].rotation.set(-1.5 - q * 0.8, 0, -0.3);
        p.userData.arms[1].rotation.set(-0.6 + q * 0.8, 0, 0.3);
        p.userData.legs[0].rotation.x = q * 0.25;
        p.userData.legs[1].rotation.x = -q * 0.25;
      });
    });
    f(1.2, 1.1, 7, 0x2a0a3a, 8.6, -1);
    f(1.4, 0.08, 7.2, 0x00e5ff, 8.6, -1, 1.1, false);
    npc(9.9, -1, -PI / 2, partyLook(true, 0)[2], true, 0x111111, 0x111111);
    spot(7.4, -1, 'Commander au bar', () => openMenu('bar'), 1.4);
    for (const z of [-3, -1, 1]) {
      const st = new THREE.Mesh(
        gc('stoolD', () => new THREE.CylinderGeometry(0.22, 0.2, 0.75, 12)),
        M(0xff00aa, 0.4),
      );
      st.position.set(ox + 7.5, 0.375, oz + z);
      scene.add(st);
    }
    for (const z of [-5, -1, 3]) {
      f(1, 0.45, 3, 0x4a148c, -10, z);
      f(0.4, 1, 3, 0x4a148c, -10.6, z);
      seat(-9.8, z, PI / 2, 0.45, [-8.8, z]);
    }
    for (const z of [-5.6, 3.6]) {
      const [sh, pa, po] = partyLook(z > 0, z > 0 ? 2 : 3);
      const p = npc(-9.8, z, PI / 2, po, z > 0, sh, pa);
      p.position.y = 0.45 - 0.8 * p.userData.hs;
      p.userData.legs.forEach(l => (l.rotation.x = -PI / 2));
    }
    anim(() => {
      if (PV.inside === ID && PV.t > PV.songEnd + 0.8)
        playSong(Math.floor(Math.random() * SONGS.disco.length), 'disco');
    });
  }
  /* école + cour de récré */
  placeBld(IS, -100, 20, PI, 18, 12, (g, w, d) => {
    const P = { parent: g };
    box(w, 6, d, 0, 0, 0, 0, { ...P, mat: TM(T.brick(0xb5651d), 'bkecole'), ts: 2 });
    box(w + 0.4, 0.4, d + 0.4, 0xf5f5f5, 0, 6, 0, P);
    box(2.4, 3, 0.12, 0x1565c0, 0, 0, d / 2 + 0.06, P);
    for (const x of [-6.5, -3.5, 3.5, 6.5])
      for (const y of [1.5, 4.2]) {
        const wn = makeWindow(1.8, 1.6, null);
        wn.position.set(x, y, d / 2 + 0.01);
        g.add(wn);
      }
    const l = label('ÉCOLE SAINT-JOSEPH', '#1565c0', '#ffffff', 7, 1, g);
    l.position.set(0, 4.9, d / 2 + 0.06);
    const fl = box(0.08, 7, 0.08, 0xbdbdbd, w / 2 + 1, 0, d / 2 + 1, P);
    const fg = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 0.9), M(0x1565c0, 0.8));
    fg.position.set(w / 2 + 1.7, 6.3, d / 2 + 1);
    fg.material.side = THREE.DoubleSide;
    g.add(fg);
  });
  {
    const S = shell(IS, 22, 16, 0xfff8e1, TM(T.wood(0xc8a070), 'ecolef', { roughness: 0.55 }), 3.4);
    const { f, spot, seat, npc, anim } = S,
      ox = S.ox,
      oz = S.oz;
    f(8, 1.8, 0.08, 0x1b5e20, 0, -7.85, 0.9, false);
    f(8.3, 0.1, 0.25, 0x8d6e63, 0, -7.75, 0.85, false);
    makeBoard(ox, 1.8, oz - 7.8);
    spot(0, -6.3, 'Écrire au tableau', boardPanel, 1.5);
    f(2.4, 0.8, 1.1, 0x6d4c41, -6, -5.6);
    npc(-6, -6.6, 0, { top: 'jacket' }, true, 0x7b1fa2);
    for (let r = 0; r < 3; r++)
      for (let c = 0; c < 4; c++) {
        const x = -4.5 + c * 3,
          z = -2.5 + r * 2.6;
        f(1.1, 0.72, 0.7, 0xd7b98e, x, z);
        f(0.45, 0.45, 0.45, 0x1565c0, x, z + 0.75, 0, false);
        if ((r === 2 && c === 1) || (r === 1 && c === 3)) {
          seat(x, z + 0.75, PI, 0.45, [x, z + 1.6], "S'asseoir à un pupitre");
          continue;
        }
        {
          const k = r * 4 + c,
            st = person(
              [0xe53935, 0x43a047, 0x1e88e5, 0xfdd835, 0x8e24aa, 0xff7043, 0x00897b, 0xf06292][k % 8],
              [0x1f3a5f, 0x5b7fa6, 0x2c3e50, 0x5d4037][k % 4],
              SKINS[(k * 2 + 1) % 5],
              [0x3b2a1a, 0x111111, 0x8a5a2b, 0xc9a55a, 0x6b4423][k % 5],
              k % 2 === 0,
              {
                plain: true,
                h: 0.82,
                style:
                  k % 2 === 0
                    ? ['pony', 'long', 'bun', 'pigtails'][k % 4]
                    : ['short', 'buzz', 'curly', 'sidepart'][k % 4],
                top: ['t', 'hoodie', 'long', 't'][k % 4],
              },
            );
          st.position.set(ox + x, 0.45 - 0.8 * 0.82, oz + z + 0.75);
          st.rotation.y = PI;
          st.userData.legs.forEach(l => (l.rotation.x = -PI / 2));
          st.userData.arms.forEach(a => (a.rotation.x = -0.9));
          const ph = k * 0.7;
          anim(() => {
            st.userData.arms[1].rotation.x = -0.9 + Math.max(0, Math.sin(PV.t * 0.6 + ph) - 0.7) * -4;
          });
        }
      }
    for (let k = 0; k < 10; k++) f(0.8, 2, 0.5, [0xe53935, 0x1e88e5, 0xfdd835, 0x43a047][k % 4], -9 + k * 0.85, 7.4);
    f(0.4, 2.2, 4, 0x8d6e63, 10.6, -2);
    for (let k = 0; k < 14; k++)
      f(
        0.25,
        0.4,
        0.15,
        [0xc0392b, 0x2980b9, 0xf1c40f, 0x27ae60][k % 4],
        10.35,
        -3.6 + (k % 7) * 0.45,
        0.3 + Math.floor(k / 7) * 0.9,
        false,
        { shadow: false },
      );
    spot(
      9.4,
      -2,
      'Lire un livre de la classe',
      () => {
        hold('book');
        toast('Les Belles Histoires…');
      },
      1.3,
    );
    {
      const cl = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.4, 0.05, 24).rotateX(PI / 2), M(0xffffff, 0.4));
      cl.position.set(ox + 6, 2.8, oz - 7.9);
      scene.add(cl);
    }
    spot(
      6,
      -6.6,
      'Sonner la cloche',
      () => {
        [880, 660, 880, 660].forEach((n, k) => tone(n, 0.5, k * 0.25, 'triangle', 0.08));
        toast("Dring! C'est la récré!");
      },
      1.3,
    );
    {
      const p = npc(7, 4, -PI / 2, { top: 'long' }, false, 0x37474f);
      anim(() => {
        p.userData.arms[1].rotation.x = -0.4 + Math.sin(PV.t) * 0.2;
      });
    }
  }
  /* cour de récré (à l'ouest de l'école) */
  {
    const X = -122,
      Z = 20;
    box(18, 0.03, 20, 0, X, 0, Z, { mat: TM(T.asphalt(), 'asph'), ts: 4, shadow: false });
    fenceLine(X - 9, Z - 10, X - 9, Z + 10, 0x9e9e9e);
    fenceLine(X - 9, Z + 10, X + 9, Z + 10, 0x9e9e9e);
    fenceLine(X + 9, Z + 10, X + 9, Z + 2, 0x9e9e9e);
    fenceLine(X - 9, Z - 10, X - 2, Z - 10, 0x9e9e9e);
    {
      const l = label('COUR DE RÉCRÉ', '#e65100', '#ffffff', 3.6, 0.7);
      l.position.set(X + 3, 2.4, Z - 10.2);
      l.rotation.y = PI;
      const p1 = box(0.1, 2, 0.1, 0x5d4037, X + 1.4, 0, Z - 10.2);
      const p2 = box(0.1, 2, 0.1, 0x5d4037, X + 4.6, 0, Z - 10.2);
      propSign([l, p1, p2], [p1, p2]);
    }
    const sx = X - 5,
      sz = Z + 6;
    for (const s of [-1, 1]) {
      box(0.12, 2.8, 0.12, 0x1e88e5, sx + s * 2, 0, sz - 0.6);
      box(0.12, 2.8, 0.12, 0x1e88e5, sx + s * 2, 0, sz + 0.6);
    }
    box(4.2, 0.12, 0.12, 0x1e88e5, sx, 2.75, sz);
    for (const dx of [-1, 1]) {
      const sw = new THREE.Group();
      sw.position.set(sx + dx, 2.75, sz);
      const seatM = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.06, 0.3), M(0xfdd835, 0.5));
      seatM.position.y = -2.1;
      sw.add(seatM);
      for (const s of [-1, 1]) {
        const ch = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 2.1, 4), chrome);
        ch.position.set(s * 0.27, -1.05, 0);
        sw.add(ch);
      }
      scene.add(sw);
      parkFx.swings.push(sw);
      spots.push({
        x: sx + dx,
        z: sz - 1.2,
        r: 0.9,
        where: -1,
        label: 'Se balancer',
        act: () => {
          setPose('sit', sx + dx, sz, 0, 'swing', [sx + dx, sz - 1.6], 0.65);
          PV.pose.sw = sw;
        },
      });
    }
    const lx = X + 5,
      lz = Z + 1;
    box(1.4, 2, 1.4, 0xe53935, lx, 0, lz, { col: true });
    const sl = box(0.9, 0.1, 4, 0xfdd835, lx, 1, lz + 2.6);
    sl.rotation.x = 0.5;
    for (const s of [-1, 1]) box(0.06, 2, 0.06, 0x9e9e9e, lx + s * 0.5, 0, lz - 0.9);
    spots.push({
      x: lx,
      z: lz - 1.4,
      r: 1.1,
      where: -1,
      label: 'Glisser',
      act: () => {
        PV.player.position.set(lx, 0, lz - 1.1);
        PV.face = 0;
        startEmote('slide');
        PV.slideP = { x: lx, z: lz };
      },
    });
    /* marelle */
    const hx0 = X - 5,
      hz0 = Z - 7,
      cells = [
        [0, 0],
        [0, 1],
        [-0.5, 2],
        [0.5, 2],
        [0, 3],
        [-0.5, 4],
        [0.5, 4],
        [0, 5],
      ];
    cells.forEach(([a, c], k) => {
      box(0.9, 0.01, 0.9, 0xffffff, hx0 + a * 1.0, 0.035, hz0 + c * 1.0, { shadow: false });
      box(0.8, 0.012, 0.8, [0xef5350, 0x42a5f5, 0x66bb6a, 0xffca28][k % 4], hx0 + a * 1.0, 0.037, hz0 + c * 1.0, {
        shadow: false,
      });
    });
    PV.hopP = { x: hx0, z: hz0, cells };
    spots.push({
      x: hx0,
      z: hz0 - 1.2,
      r: 1,
      where: -1,
      label: 'Jouer à la marelle',
      act: () => {
        if (PV.driving || PV.pose) return;
        endEmote();
        PV.hopT = PV.t;
        PV.player.position.set(hx0, 0, hz0 - 0.8);
        PV.face = 0;
        toast('Saute de case en case!');
      },
    });
    /* ballon-poire */
    const tx = X + 3,
      tz = Z - 4;
    tether.cx = tx;
    tether.cz = tz;
    box(0.1, 3, 0.1, 0xbdbdbd, tx, 0, tz, { col: true });
    tether.ball = new THREE.Mesh(new THREE.SphereGeometry(0.16, 14, 10), M(0xfdd835, 0.5));
    scene.add(tether.ball);
    tether.rope = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 1, 4), M(0xffffff, 0.6));
    scene.add(tether.rope);
    spots.push({
      x: tx,
      z: tz + 1.4,
      r: 1.6,
      where: -1,
      label: 'Frapper le ballon-poire',
      act: () => {
        PV.punchT = PV.t;
        const bp = tether.ball.position,
          dx = bp.x - PV.player.position.x,
          dz = bp.z - PV.player.position.z;
        if (Math.hypot(dx, dz) > 2.2) return toast('Approche-toi du ballon!');
        const rx = bp.x - tether.cx,
          rz = bp.z - tether.cz,
          cr = Math.sin(PV.face) * rz - Math.cos(PV.face) * rx;
        tether.va += (cr >= 0 ? -1 : 1) * 4.2;
        tether.va = Math.max(-14, Math.min(14, tether.va));
        noise(0.08, 450, 0.5);
      },
    });
    /* buts de soccer + ballon */
    for (const s of [-1, 1]) {
      const gx = X + s * 0.0,
        gz = Z + (s < 0 ? -1 : 9.3);
    }
    box(3, 0.08, 0.08, 0xffffff, X + 4, 2, Z + 9.3);
    box(0.08, 2, 0.08, 0xffffff, X + 2.5, 0, Z + 9.3);
    box(0.08, 2, 0.08, 0xffffff, X + 5.5, 0, Z + 9.3);
    addLoose('soccer', X + 4, Z + 6);
    addLoose('soccer', X - 2, Z);
    for (const z of [Z - 2, Z + 2]) {
      box(1.8, 0.45, 0.5, 0x6d4c41, X - 8.2, 0, z, { col: true });
    }
    {
      const sv = person(0x2e7d32, 0x34495e, SKINS[2], 0x3b2a1a, true, { top: 'jacket' });
      sv.position.set(X - 7, 0, Z - 3);
      sv.rotation.y = PI / 2;
      npcs.push({ g: sv, mode: 'idle', home: [X - 7, Z - 3, PI / 2, 0], ph: 1 });
    }
    {
      let ki = 0;
      const SH = [0xef5350, 0x42a5f5, 0x66bb6a, 0xffca28, 0xab47bc, 0xff7043, 0x26c6da, 0xec407a],
        PA = [0x1e3a5f, 0x5d4037, 0x37474f, 0x8e24aa, 0x2e7d32],
        HA = [0x3b2a1a, 0x111111, 0x8a5a2b, 0xd4a24c, 0x5a3825];
      const kid = (o = {}) => {
        const fem = ki % 2 === 1,
          g = person(SH[ki % 8], PA[ki % 5], SKINS[ki % 5], HA[(ki * 3) % 5], fem, {
            build: 'thin',
            h: 0.56 + (ki % 3) * 0.04,
            top: fem ? 't' : ki % 3 ? 't' : 'hoodie',
          });
        ki++;
        const K = { g, off: new THREE.Vector3(), ph: ki * 1.7, ...o };
        KIDS.push(K);
        return K;
      };
      for (let k = 0; k < 5; k++)
        kid({ kind: 'tag', cx: X - 0.5, cz: Z + 1.5, r: 2.2 + (k % 2) * 0.6, a: k * 1.25, sp: 1.15 + k * 0.06 });
      {
        const b = new THREE.Mesh(new THREE.SphereGeometry(0.11, 12, 8), M(0xffffff, 0.5));
        scene.add(b);
        const a = kid({ kind: 'kick', x0: X + 2.6, x1: X + 5.6, z: Z + 6.2, zb: Z + 6.2, ball: b, side: 0 }),
          c = kid({ kind: 'kick', x0: X + 2.6, x1: X + 5.6, z: Z + 6.2, ball: b, side: 1 });
        a.pair = c;
      }
      {
        const rope = new THREE.Mesh(new THREE.TorusGeometry(1.2, 0.012, 4, 24, PI), M(0xff4081, 0.6));
        scene.add(rope);
        kid({ kind: 'rope', x: X - 1.35, z: Z - 7, ry: PI / 2, rope });
        kid({ kind: 'rope', x: X + 1.35, z: Z - 7, ry: -PI / 2 });
        kid({ kind: 'jump', x: X, z: Z - 7, ry: PI });
        kid({ kind: 'jump', x: X + 0.5, z: Z - 6.6, ry: PI, wait: 1 });
      }
      for (const [x, z] of [
        [X - 8.65, Z - 2],
        [X - 7.75, Z - 2],
        [X - 8.2, Z + 2],
      ])
        kid({ kind: 'sit', x, z: z - 0.05, ry: 0, seatY: 0.45 });
      kid({ kind: 'hop', x: hx0, z: hz0, cells });
      kid({ kind: 'cheer', x: X + 6.5, z: Z + 8, ry: -0.6 });
      kid({ kind: 'cheer', x: X + 1.8, z: Z + 7.5, ry: 0.8 });
      updateKids(0, true);
      updateKids(0, true);
    }
  }
  /* ferme */
  const DX = FARM_DX,
    FX = -292 + DX;
  box(42, 0.03, 46, 0xb8a27a, FX, 0, 0, { shadow: false });
  farmGate(-269 + DX);
  placeBld(IF, FX, -22, 0, 12, 10, (g, w, d) => {
    const P = { parent: g };
    const wm = TM(T.siding(0xfafafa), 'wsfarm');
    box(w, 4.2, d, 0, 0, 0, 0, { ...P, mat: wm, ts: 1.8 });
    const rf = gableRoof(w, d, 3, wm, TM(T.shingle(0x3e2723), 'shfarm'));
    rf.position.y = 4.2;
    g.add(rf);
    box(2, 2.6, 0.12, 0xc62828, 0, 0, d / 2 + 0.06, P);
    for (const x of [-3.8, 3.8]) {
      const wn = makeWindow(1.4, 1.6, 0x2e7d32);
      wn.position.set(x, 2.2, d / 2 + 0.01);
      g.add(wn);
    }
    box(w, 0.15, 2.2, 0x8d6e4a, 0, 0.4, d / 2 + 1.1, P);
    for (const x of [-5.8, 5.8]) box(0.18, 2.8, 0.18, 0xffffff, x, 0.4, d / 2 + 2.1, P);
    box(w, 0.12, 2.4, 0x6d4c41, 0, 3.2, d / 2 + 1.1, P);
  });
  {
    PV.curWhere = IF;
    const ox = 1000 + IF * 50;
    B[IF].ox = ox;
    B[IF].rug = 0x8d6e63;
    buildHouse(IF, B[IF], ox, 0);
    PV.curWhere = -1;
  }
  /* grange et silo */
  {
    const gx = FX,
      gz = 24,
      g = new THREE.Group();
    g.position.set(gx, 0, gz);
    scene.add(g);
    const rm = M(0xb71c1c, 0.8),
      wt = M(0xffffff, 0.6);
    const bd = new THREE.Mesh(new THREE.BoxGeometry(14, 6, 12), rm);
    bd.position.y = 3;
    bd.castShadow = bd.receiveShadow = true;
    g.add(bd);
    const sh = new THREE.Shape();
    sh.moveTo(-7, 0);
    sh.lineTo(-5.5, 2.4);
    sh.lineTo(0, 4);
    sh.lineTo(5.5, 2.4);
    sh.lineTo(7, 0);
    sh.closePath();
    const rg = new THREE.ExtrudeGeometry(sh, { depth: 12, bevelEnabled: false });
    rg.translate(0, 0, -6);
    const rf = new THREE.Mesh(rg, M(0x5d4037, 0.8));
    rf.position.y = 6;
    rf.castShadow = true;
    g.add(rf);
    const rf2 = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: 0.2, bevelEnabled: false }), rm);
    rf2.position.set(0, 6, -6.1);
    g.add(rf2);
    const dr = new THREE.Mesh(new THREE.BoxGeometry(4.5, 4.5, 0.1), M(0x8e1414, 0.8));
    dr.position.set(0, 2.25, -6.05);
    g.add(dr);
    for (const [a, b2] of [
      [1, 1],
      [1, -1],
    ]) {
      const x2 = new THREE.Mesh(new THREE.BoxGeometry(6.2, 0.2, 0.05), wt);
      x2.position.set(0, 2.25, -6.12);
      x2.rotation.z = a * b2 * 0.785;
      g.add(x2);
    }
    const tr = new THREE.Mesh(
      new THREE.BoxGeometry(4.7, 4.7, 0.04),
      new THREE.MeshStandardMaterial({ color: 0xffffff, wireframe: true }),
    );
    tr.position.set(0, 2.25, -6.1);
    g.add(tr);
    colliders.push({ x0: gx - 7, x1: gx + 7, z0: gz - 6, z1: gz + 6 });
    const si = new THREE.Mesh(new THREE.CylinderGeometry(2.4, 2.4, 12, 20), M(0xb0bec5, 0.4, 0.6));
    si.position.set(gx - 11, 6, gz);
    si.castShadow = true;
    scene.add(si);
    const dm = new THREE.Mesh(new THREE.SphereGeometry(2.4, 20, 10, 0, PI * 2, 0, PI / 2), M(0x90a4ae, 0.4, 0.6));
    dm.position.set(gx - 11, 12, gz);
    scene.add(dm);
    colliders.push({ x0: gx - 13.4, x1: gx - 8.6, z0: gz - 2.4, z1: gz + 2.4 });
    for (const [x, z] of [
      [gx + 5, gz - 8],
      [gx + 6.4, gz - 8.2],
      [gx + 5.6, gz - 8],
      [gx - 4, gz - 7.6],
    ]) {
      const hb = new THREE.Mesh(
        gc('hay', () => new THREE.CylinderGeometry(0.7, 0.7, 1.2, 16).rotateZ(PI / 2)),
        M(0xe0b84a, 1),
      );
      hb.position.set(x, 0.7, z);
      hb.castShadow = true;
      scene.add(hb);
      addProp(hb, 0.25, { bounce: 0.35, snd: 160 });
    }
    for (const [x, z] of [
      [gx + 9, gz - 4],
      [gx + 9, gz + 1],
      [gx - 8, gz - 9],
      [gx + 2, gz - 11],
    ]) {
      const sq = new THREE.Mesh(
        gc('hays', () => new THREE.BoxGeometry(1.1, 0.55, 0.6)),
        M(0xd9b24a, 1),
      );
      sq.position.set(x, 0.275, z);
      sq.rotation.y = Math.random();
      sq.castShadow = true;
      scene.add(sq);
      addProp(sq, 0.06, { bounce: 0.3, snd: 200 });
    }
  }
  /* intérieur de la grange */
  {
    const IGR = B.length;
    B.push({ n: 'Grange', k: 'grange' });
    const gx = FX,
      gz = 24,
      dz = gz - 6.1;
    B[IGR].door = { x: gx, z: dz, nx: 0, nz: -1 };
    B[IGR].exit = [gx, dz - 1.7, PI, 0];
    const S = shell(IGR, 20, 16, 0x8e3a2a, TM(T.wood(0x8d6e4a), 'barnf', { roughness: 0.9 }), 3.6);
    BARN.i = IGR;
    BARN.ox = S.ox;
    const { f, spot, seat, npc, anim } = S,
      ox = S.ox,
      oz = S.oz;
    for (const s2 of [-1, 1])
      for (let k = 0; k < 3; k++) {
        const z = -6 + k * 3.2;
        f(0.08, 0.9, 2.8, 0x8d6e4a, s2 * 5.5, z + 1.6, 0.15);
        f(4, 1.4, 0.12, 0x6d4c41, s2 * 7.5, z, 0, true);
      }
    f(4, 1.4, 0.12, 0x6d4c41, 7.5, 3.6, 0, true);
    f(4, 1.4, 0.12, 0x6d4c41, -7.5, 3.6, 0, true);
    for (const [x, z, k] of [
      [-7.6, -4.4, 'cow'],
      [-7.6, -1.2, 'horse'],
      [7.6, -4.4, 'cow'],
      [7.6, -1.2, 'horse'],
      [7.6, 2, 'pig'],
    ]) {
      animal(k, ox + x, oz + z, [ox + x, ox + x, oz + z, oz + z]);
      const an = animals[animals.length - 1];
      an.static = true;
      an.g.rotation.y = x < 0 ? PI / 2 : -PI / 2;
    }
    for (const z of [-4.4, -1.2, 2]) for (const s2 of [-1, 1]) f(0.6, 0.4, 1.2, 0x795548, s2 * 9.4, z);
    f(8, 0.15, 3.4, 0x6d4c41, 0, -6.3, 2.6, false);
    for (const x of [-3.9, 3.9]) f(0.15, 2.6, 0.15, 0x5d4037, x, -4.7, 0, true);
    f(8, 0.5, 0.08, 0x5d4037, 0, -4.6, 2.75, false);
    for (let k = 0; k < 4; k++) {
      const hb = new THREE.Mesh(
        gc('hays', () => new THREE.BoxGeometry(1.1, 0.55, 0.6)),
        M(0xd9b24a, 1),
      );
      hb.position.set(ox - 3 + k * 1.6 + (k > 1 ? 0.8 : 0), 3.03, oz - 7.3);
      scene.add(hb);
    }
    for (let k = 0; k < 6; k++) f(0.6, 0.06, 0.08, 0x5d4037, 0, -4.45, 0.3 + k * 0.42, false);
    for (const x of [-0.3, 0.3]) f(0.08, 2.8, 0.08, 0x5d4037, x, -4.45, 0, false);
    spots.push({
      x: ox,
      z: oz - 3.6,
      r: 1,
      where: IGR,
      loft: false,
      label: 'Monter au grenier',
      act: () =>
        fade(() => {
          PV.loftOn = true;
          PV.player.position.set(ox, 2.75, oz - 5.6);
          PV.face = PI;
          PV.camYaw = PI;
          toast('Bienvenue au grenier!');
        }),
    });
    spots.push({
      x: ox,
      z: oz - 5,
      r: 1,
      where: IGR,
      loft: true,
      label: "Descendre l'échelle",
      act: () =>
        fade(() => {
          PV.loftOn = false;
          PV.player.position.set(ox, 0, oz - 3.4);
          PV.face = 0;
        }),
    });
    spots.push({
      x: ox + 2.6,
      z: oz - 5.2,
      r: 1.1,
      where: IGR,
      loft: true,
      label: 'Sauter dans le foin en bas',
      act: () => {
        PV.loftOn = false;
        PV.emote = null;
        PV.bjump = { t0: PV.t, x0: PV.player.position.x, z0: PV.player.position.z };
        toast('Wiiiii!');
      },
    });
    for (let k = 0; k < 8; k++) {
      const hb = new THREE.Mesh(
        gc('hays', () => new THREE.BoxGeometry(1.1, 0.55, 0.6)),
        M(0xd9b24a, 1),
      );
      hb.position.set(ox + 2 + (k % 4) * 1.15, 0.275 + Math.floor(k / 4) * 0.55, oz + 5.6);
      scene.add(hb);
    }
    colliders.push({ x0: ox + 1.4, x1: ox + 6.6, z0: oz + 5.2, z1: oz + 6 });
    const pile = new THREE.Mesh(new THREE.SphereGeometry(1.6, 16, 10, 0, PI * 2, 0, PI / 2), M(0xe0c060, 1));
    pile.scale.y = 0.6;
    pile.position.set(ox + 2.6, 0, oz - 2.2);
    scene.add(pile);
    spot(
      2.6,
      -0.2,
      'Sauter dans le tas de foin',
      () => {
        PV.player.position.set(ox + 2.6, 0, oz - 1.2);
        PV.face = 0;
        startEmote('dance');
        noise(0.4, 900, 0.3);
        toast('Pouf! Du foin partout!');
      },
      1.4,
    );
    spot(
      -5.2,
      -4.4,
      'Traire la vache (+2 $)',
      () => {
        if (PV.t - (window.__milkT || -9) < 4) return toast("La vache a besoin d'une pause...");
        window.__milkT = PV.t;
        animalSound('cow', 1);
        PV.money += 2;
        hud();
        kaching();
        toast('Un seau de lait frais! +2 $');
      },
      1.2,
    );
    spot(
      -5.2,
      -1.2,
      'Donner du foin au cheval',
      () => {
        animalSound('horse', 1);
        toast('Le cheval croque son foin.');
      },
      1.2,
    );
    spot(
      5.2,
      2,
      'Gratter le cochon',
      () => {
        animalSound('pig', 1);
        toast('Il grogne de plaisir!');
      },
      1.2,
    );
    for (const [x, z] of [
      [-2, 6.6],
      [1, -1],
    ]) {
    }
    f(3, 0.06, 1, 0x9e9e9e, 0, -7.85, 1.6, false);
    for (let k = 0; k < 5; k++) f(0.06, 0.9, 0.06, [0x8d6e63, 0x9e9e9e][k % 2], -1.2 + k * 0.6, -7.8, 1.2, false);
    {
      const wb = new THREE.Group();
      wb.position.set(ox + 1.5, 0, oz + 2.5);
      const tb = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.35, 1), M(0x2e7d32, 0.6));
      tb.position.y = 0.55;
      wb.add(tb);
      const wh = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.08, 12).rotateZ(PI / 2), M(0x111111, 0.8));
      wh.position.set(0, 0.2, 0.6);
      wb.add(wh);
      scene.add(wb);
    }
    for (const [x, z] of [
      [-6, 6.5],
      [6, -7],
    ]) {
      const l = new THREE.PointLight(0xffc870, 0.6, 10);
      l.position.set(ox + x, 3.6, oz + z);
      scene.add(l);
      roomLight(l);
      const lb = new THREE.Mesh(
        gc('lant', () => new THREE.SphereGeometry(0.12, 8, 6)),
        emit(0xffc870),
      );
      lb.position.copy(l.position);
      scene.add(lb);
    }
    for (let k = 0; k < 4; k++) {
      const c = new THREE.Group();
      animal('chicken', ox - 1 + k * 0.7, oz + 4.4, [ox - 2, ox + 1.5, oz + 3.5, oz + 5]);
    }
    {
      const fm = npc(-2.5, 4.5, 0.6, { top: 'long', hat: 'cap', hatC: 0x2e7d32 }, false, 0x5d4037, 0x1f3a5f);
      anim(() => {
        fm.userData.arms.forEach(a => (a.rotation.x = -0.7 + Math.sin(PV.t * 3) * 0.3));
      });
    }
  }
  /* pâturage : vaches et chevaux */
  fenceProps(-308 + DX, -42, -308 + DX, -8);
  fenceProps(-308 + DX, -8, -334 + DX, -8);
  fenceProps(-334 + DX, -8, -334 + DX, -42);
  fenceProps(-334 + DX, -42, -308 + DX, -42);
  for (let k = 0; k < 4; k++) animal('cow', -318 + DX - k * 3, -20 - k * 4, [-331 + DX, -311 + DX, -39, -11]);
  for (let k = 0; k < 2; k++) animal('horse', -325 + DX + k * 4, -34, [-331 + DX, -311 + DX, -39, -11]);
  spots.push({
    x: -306.8 + DX,
    z: -22,
    r: 1.4,
    where: -1,
    label: 'Traire une vache (+2 $)',
    act: () => {
      if (PV.t - (window.__milkT || -9) < 4) return toast("La vache a besoin d'une pause...");
      window.__milkT = PV.t;
      animalSound('cow', 1);
      PV.money += 2;
      hud();
      kaching();
      toast('Du bon lait frais! +2 $');
    },
  });
  spots.push({
    x: -306.8 + DX,
    z: -34,
    r: 1.4,
    where: -1,
    label: 'Brosser un cheval',
    act: () => {
      animalSound('horse', 1);
      toast('Le cheval hennit de bonheur!');
    },
  });
  /* porcherie */
  fenceProps(-279 + DX, 14, -271 + DX, 14);
  fenceProps(-271 + DX, 14, -271 + DX, 22);
  fenceProps(-271 + DX, 22, -279 + DX, 22);
  fenceProps(-279 + DX, 22, -279 + DX, 14);
  box(6, 0.02, 6, 0x5d4037, -275 + DX, 0, 18, { shadow: false });
  for (let k = 0; k < 3; k++) animal('pig', -276 + DX + k, 17 + k, [-278 + DX, -272 + DX, 15, 21]);
  spots.push({
    x: -275 + DX,
    z: 12.8,
    r: 1.4,
    where: -1,
    label: 'Nourrir les cochons',
    act: () => {
      animalSound('pig', 1);
      toast('Groin groin! Ils adorent les épluchures.');
    },
  });
  /* poulailler */
  {
    const cx = -276 + DX,
      cz = -10;
    {
      const cg = new THREE.Group();
      cg.position.set(cx, 0, cz);
      const bx = new THREE.Mesh(new THREE.BoxGeometry(2.4, 1.6, 1.8), M(0xc62828, 0.8));
      bx.position.y = 1.1;
      bx.castShadow = true;
      cg.add(bx);
      for (let k = 0; k < 4; k++) {
        const lg = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.3, 0.12), M(0x5d4037, 0.8));
        lg.position.set(k % 2 ? 1 : -1, 0.15, k < 2 ? 0.8 : -0.8);
        cg.add(lg);
      }
      const rf = new THREE.Mesh(new THREE.ConeGeometry(1.8, 0.9, 4), M(0x5d4037, 0.8));
      rf.rotation.y = PI / 4;
      rf.position.y = 2.35;
      cg.add(rf);
      const dr = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.6), M(0x3e2723, 0.9));
      dr.position.set(0, 0.9, 0.91);
      cg.add(dr);
      scene.add(cg);
      addProp(cg, 0.35, { bounce: 0.2, snd: 300 });
    }
    for (let k = 0; k < 7; k++)
      animal('chicken', cx - 3 + Math.random() * 6, cz + 2 + Math.random() * 4, [-284 + DX, -268 + DX, -8, 6]);
    spots.push({
      x: cx,
      z: cz + 1.6,
      r: 1.4,
      where: -1,
      label: 'Ramasser des œufs (+1 $)',
      act: () => {
        if (PV.t - (window.__eggT || -9) < 3) return toast('Les poules pondent encore...');
        window.__eggT = PV.t;
        animalSound('chicken', 1);
        PV.money += 1;
        hud();
        kaching();
        toast('Trois beaux œufs frais! +1 $');
      },
    });
  }
  /* champs */
  {
    buildCorn();
    box(28, 0.02, 38, 0x6d4c2e, -332 + DX, 0, 19, { shadow: false });
    {
      const l = label('MAÏS', '#33691e', '#fff', 2, 0.6);
      l.position.set(-318 + DX, 1.6, 0.4);
      const p = box(0.1, 1.4, 0.1, 0x5d4037, -318 + DX, 0, 0.4);
      propSign([l, p], [p], 0.05);
    }
    for (let k = 0; k < 10; k++) addLoose('pumpkin', -312 + DX + (k % 5) * 1.2, 4 + Math.floor(k / 5) * 1.6);
    box(7, 0.02, 4, 0x5d4037, -309.6 + DX, 0, 4.8, { shadow: false });
    spots.push({
      x: -309.6 + DX,
      z: 2.4,
      r: 1.6,
      where: -1,
      label: 'Cueillir une citrouille',
      act: () => {
        if (carry) return;
        const b = addLoose('pumpkin', PV.player.position.x, PV.player.position.z);
        pickBall(b);
        toast('Une belle citrouille! Lance-la si tu veux…');
      },
    });
  }
  {
    const fm = person(0x1565c0, 0x1f3a5f, SKINS[3], 0x9e9e9e, false, {
      top: 'long',
      hat: 'cowboy',
      hatC: 0xd7b98e,
      plain: true,
    });
    fm.position.set(FX + 6, 0, 4);
    fm.rotation.y = -PI / 2;
    npcs.push({ g: fm, mode: 'idle', home: [FX + 6, 4, -PI / 2, 0], ph: 2 });
  }
  PV.curWhere = cw;
}
export function updateOuest(dt) {
  if (tether.ball) {
    const T2 = tether;
    T2.ang += T2.va * dt;
    T2.va *= Math.exp(-dt * 0.35);
    T2.wraps += (T2.va * dt) / (PI * 2);
    if (Math.abs(T2.va) < 0.8 && Math.abs(T2.wraps) > 0.01) T2.wraps *= Math.exp(-dt * 0.5);
    const L = Math.max(0.3, T2.len - Math.abs(T2.wraps) * 0.15),
      w2 = T2.va * T2.va * L,
      tgt = w2 > 9.8 ? Math.acos(Math.min(1, 9.8 / w2)) : 0;
    T2.th = (T2.th || 0) + (tgt - (T2.th || 0)) * Math.min(1, dt * 4);
    const top = 2.95,
      hr = Math.max(0.24, Math.sin(T2.th) * L),
      bx = T2.cx + Math.cos(T2.ang) * hr,
      by = top - Math.cos(T2.th) * L,
      bz = T2.cz + Math.sin(T2.ang) * hr;
    T2.ball.position.set(bx, by, bz);
    const ax = T2.cx + Math.cos(T2.ang) * 0.06,
      az = T2.cz + Math.sin(T2.ang) * 0.06,
      ay = top - Math.abs(T2.wraps) * 0.15 * 0.3;
    const mid = new THREE.Vector3((bx + ax) / 2, (by + ay) / 2, (bz + az) / 2);
    T2.rope.position.copy(mid);
    T2.rope.scale.y = Math.hypot(bx - ax, by - ay, bz - az);
    T2.rope.quaternion.setFromUnitVectors(
      new THREE.Vector3(0, 1, 0),
      new THREE.Vector3(bx - ax, by - ay, bz - az).normalize(),
    );
    if (!T2.coil) {
      T2.coil = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 1, 10), M(0xffffff, 0.6));
      scene.add(T2.coil);
    }
    const cl = Math.min(1.2, Math.abs(T2.wraps) * 0.15 * 0.3 + 0.02);
    T2.coil.scale.y = cl;
    T2.coil.position.set(T2.cx, top - cl / 2, T2.cz);
    if (L <= 0.32 && !T2.done) {
      T2.done = 1;
      toast("Le ballon-poire s'est enroulé au complet! Bravo!");
      noise(0.3, 600, 0.3);
    }
    if (T2.done && Math.abs(T2.wraps) < 1) T2.done = 0;
  }
  if (PV.t - PV.hopT < 4.2 && PV.hopP) {
    const k = (PV.t - PV.hopT) / 0.5,
      i = Math.min(PV.hopP.cells.length - 1, Math.floor(k)),
      fr = k - Math.floor(k),
      c = PV.hopP.cells[i],
      n = PV.hopP.cells[Math.min(PV.hopP.cells.length - 1, i + 1)];
    const p = PV.player.position;
    p.x = PV.hopP.x + (c[0] + (n[0] - c[0]) * fr);
    p.z = PV.hopP.z + (c[1] + (n[1] - c[1]) * fr);
    p.y = Math.sin(fr * PI) * 0.35;
    PV.face = 0;
    PV.player.rotation.y = 0;
    const { legs, arms } = PV.player.userData;
    legs[0].rotation.x = -0.6 * Math.sin(fr * PI);
    legs[1].rotation.x = c[0] === 0 ? 0.2 : -0.6 * Math.sin(fr * PI);
    arms.forEach((a, j) => a.rotation.set(-0.3, 0, j ? 0.6 : -0.6));
    if (PV.t - PV.hopT > 4.0 && !PV.hopP.done) {
      PV.hopP.done = 1;
      p.y = 0;
      toast('Marelle réussie! Bravo!');
      arms[0].rotation.set(0, 0, -0.08);
      arms[1].rotation.set(0, 0, 0.08);
      legs.forEach(l => (l.rotation.x = 0));
    }
  } else if (PV.hopP && PV.hopP.done) {
    PV.hopP.done = 0;
    PV.player.position.y = 0;
  }
  updateAnimals(dt);
}

/* entrée de la ferme : arche en rondins au-dessus de la route avec l'enseigne suspendue, clôture blanche le long du
   terrain (ouverte sur la route et sur le chemin de la carrière), tonneaux fleuris, balles de foin */
function farmGate(X) {
  const wood = M(0x6d4c41, 0.85);
  for (const sz of [-1, 1]) {
    const m = new THREE.Mesh(
      gc('fg_log', () => new THREE.CylinderGeometry(0.28, 0.32, 6, 10)),
      wood,
    );
    m.position.set(X, 3, sz * 4.9);
    m.castShadow = true;
    scene.add(m);
    colliders.push({ x0: X - 0.35, x1: X + 0.35, z0: sz * 4.9 - 0.35, z1: sz * 4.9 + 0.35 });
    /* jambes de force */
    const br = new THREE.Mesh(
      gc('fg_br', () => new THREE.CylinderGeometry(0.12, 0.12, 1.6, 8)),
      wood,
    );
    br.position.set(X, 5.1, sz * 4.3);
    br.rotation.x = sz * 0.75;
    scene.add(br);
  }
  const beam = new THREE.Mesh(
    gc('fg_beam', () => new THREE.CylinderGeometry(0.26, 0.26, 11.4, 10)),
    wood,
  );
  beam.rotation.x = PI / 2;
  beam.position.set(X, 5.75, 0);
  beam.castShadow = true;
  scene.add(beam);
  for (const sz of [-1.6, 1.6]) box(0.04, 0.75, 0.04, 0x3e2723, X, 4.85, sz, { shadow: false });
  box(0.16, 1.25, 4.3, 0x5d4037, X, 3.65, 0);
  for (const sx of [-1, 1]) {
    const l = label("FERME LES CHAMPS D'OR", '#795548', '#fff8e1', 4.1, 1.05);
    l.position.set(X + sx * 0.09, 4.28, 0);
    l.rotation.y = (sx * PI) / 2;
  }
  /* clôture blanche côté route (le chemin de la carrière part au nord-est de l'arche) */
  fenceProps(X - 1.6, -5.2, X - 1.6, -22.5);
  fenceProps(X - 1.6, 5.2, X - 1.6, 22.5);
  /* tonneaux fleuris au pied de l'arche */
  for (const sz of [-1, 1]) {
    const b = new THREE.Mesh(
      gc('fg_barrel', () => new THREE.CylinderGeometry(0.42, 0.38, 0.8, 12)),
      M(0x8d6e4a, 0.8),
    );
    b.position.set(X - 0.8, 0.4, sz * 5.9);
    b.castShadow = true;
    scene.add(b);
    const fl = new THREE.Mesh(
      gc('fg_flow', () => blob(0.45, 0)),
      M(sz > 0 ? 0xe53935 : 0xfdd835, 0.8),
    );
    fl.position.set(X - 0.8, 0.95, sz * 5.9);
    fl.scale.y = 0.6;
    scene.add(fl);
    colliders.push({ x0: X - 1.25, x1: X - 0.35, z0: sz * 5.9 - 0.45, z1: sz * 5.9 + 0.45, h: 0.8 });
  }
  /* balles de foin du côté sud (au nord, c'est le chemin de la carrière) */
  for (const dz of [6.6, 8.2]) {
    const hb = new THREE.Mesh(
      gc('fg_hay', () => new THREE.CylinderGeometry(0.7, 0.7, 1.1, 14)),
      M(0xd4b04c, 0.95),
    );
    hb.rotation.x = PI / 2;
    hb.position.set(X + 1.6, 0.7, dz);
    hb.castShadow = true;
    scene.add(hb);
    colliders.push({ x0: X + 0.9, x1: X + 2.3, z0: dz - 0.55, z1: dz + 0.55, h: 1.4 });
  }
}
