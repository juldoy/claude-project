import * as THREE from 'three';
import { PV } from '../core/state.js';
import { MASTER, ac, kaching, noise, tone } from '../audio.js';
import { SKINS, gc, person } from '../characters.js';
import { $, PI, scene } from '../core/engine.js';
import { M, MT, blob, box, colliders, emit, label, rnd } from '../core/textures.js';
import { APH, ISLES, ROCKS, buoys, chatGroup, doves, foam, water } from './beach.js';
import { coins, npcs, spots } from './city.js';
import { fade } from './doors.js';
import { mapLabels } from './zoo.js';
import { hold } from '../player/eat.js';
import { reclinePerson } from './lounger.js';
import { setPose } from '../player/player.js';
import { endEmote, startEmote } from '../player/emotes.js';
import { docks, landH, waveY } from '../player/swim.js';
import { boats, makeBoat } from '../vehicles/boats.js';
import { hud, toast } from '../ui/hud.js';
import { openMenu } from '../ui/menus.js';
import { swimCabin } from './paradise.js';

/* ---------- PARTY ISLAND ---------- */
export const PRT = { x: 140, z: 330, r: 28, R: 32, cy: -0.9, n: 'Party Island' };
export const PIS = {
  conf: [],
  style: 'house',
  dropT: 0,
  hypeT: 0,
  tiles: null,
  spk: [],
  lights: [],
  lasers: [],
  screen: null,
  beat: 0,
  beatT: 0,
  foam: [],
  foamT: -99,
  fire: [],
};
export function buildPartyIsland(sandT, still) {
  const X = PRT.x,
    Z = PRT.z,
    H = (x, z) => landH(PRT, x, z);
  const isl = new THREE.Mesh(
    new THREE.SphereGeometry(PRT.R, 44, 18),
    new THREE.MeshStandardMaterial({ map: sandT, roughness: 1 }),
  );
  isl.scale.set(1, 0.07, 1);
  isl.position.set(X, PRT.cy, Z);
  isl.receiveShadow = true;
  scene.add(isl);
  mapLabels.push({ n: 'Party Island', door: { x: X, z: Z } });
  const cols = [0xe53935, 0x1e88e5, 0x8e24aa, 0x00897b, 0xfdd835, 0xff7043, 0x3949ab, 0xec407a, 0x26c6da],
    hairs = [0x2a1a10, 0x111111, 0x8a5a2b, 0xc9a55a, 0x5a3a1a, 0xe0c27a];
  let ci = 0;
  const P = fem => {
    const i = ci++;
    return person(cols[i % 9], cols[(i + 4) % 9], SKINS[i % 5], hairs[i % 6], fem, { swim: true, bikini: i % 3 !== 2 });
  };
  const bottle = g => {
    const b = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.04, 0.22, 8), M(0x6d4c1a, 0.3));
    b.position.set(0, -0.31, 0.06);
    g.userData.bottle = b;
    g.userData.arms[1].userData.fore.add(b);
  };
  /* palmiers */
  for (let k = 0; k < 12; k++) {
    const a = (k / 12) * PI * 2 + 0.2,
      r = PRT.r - 4 - (k % 3),
      x = X + Math.cos(a) * r,
      z = Z + Math.sin(a) * r,
      y = H(x, z);
    const tr = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.26, 6, 8), M(0x8b6b4a, 0.9));
    tr.position.set(x, y + 3, z);
    tr.rotation.z = 0.08;
    tr.castShadow = true;
    scene.add(tr);
    colliders.push({ x0: x - 0.3, x1: x + 0.3, z0: z - 0.3, z1: z + 0.3 });
    for (let f = 0; f < 7; f++) {
      const fr = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.04, 0.6), M(0x388e3c, 0.8));
      const fa = (f / 7) * PI * 2;
      fr.position.set(x + Math.cos(fa) * 1.3, y + 6, z + Math.sin(fa) * 1.3);
      fr.rotation.y = -fa;
      fr.rotation.z = -0.4;
      fr.castShadow = true;
      scene.add(fr);
    }
  }
  /* scène du DJ */
  const SZ = Z + 10,
    sy = Math.max(0.35, PRT.cy + 0.07 * PRT.R * Math.sqrt(Math.max(0, 1 - (10 / PRT.R) ** 2)));
  PRT.stage = sy + 1.02;
  box(12, 1.2, 6, 0x212121, X, sy - 0.2, SZ);
  box(12.2, 0.1, 6.2, 0x7c4dff, X, sy + 1, SZ);
  for (const x of [-5.8, 5.8])
    for (const z of [-2.8, 2.8]) box(0.25, 7, 0.25, 0x9e9e9e, X + x, sy + 1, SZ + z, { shadow: false });
  box(12, 0.35, 0.35, 0x9e9e9e, X, sy + 8, SZ - 2.8, { shadow: false });
  box(12, 0.35, 0.35, 0x9e9e9e, X, sy + 8, SZ + 2.8, { shadow: false });
  for (let k = 0; k < 6; k++) {
    const sp = new THREE.Mesh(new THREE.ConeGeometry(0.25, 0.5, 10), emit(cols[k]));
    sp.position.set(X - 5 + k * 2, sy + 7.6, SZ - 2.8);
    sp.rotation.x = PI * 0.75;
    scene.add(sp);
    PIS.lights.push(sp);
    const lz = new THREE.Mesh(
      new THREE.CylinderGeometry(0.025, 0.025, 22, 4),
      new THREE.MeshBasicMaterial({
        color: [0x00ff6a, 0xff00e6, 0x00e5ff][k % 3],
        transparent: true,
        opacity: 0.55,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    lz.geometry.translate(0, -11, 0);
    lz.position.copy(sp.position);
    scene.add(lz);
    PIS.lasers.push({ m: lz, ph: k });
  }
  {
    const cv = document.createElement('canvas');
    cv.width = 512;
    cv.height = 192;
    const tx = new THREE.CanvasTexture(cv);
    const sc = new THREE.Mesh(new THREE.PlaneGeometry(10, 3.75), new THREE.MeshBasicMaterial({ map: tx }));
    sc.position.set(X, sy + 4.3, SZ + 2.75);
    sc.rotation.y = PI;
    scene.add(sc);
    PIS.screen = { cv, g: cv.getContext('2d'), tx };
  }
  box(3, 1, 1, 0x111111, X, sy + 1, SZ - 0.8);
  for (const s of [-0.8, 0.8]) {
    const pl = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, 0.05, 20), M(0x424242, 0.3, 0.6));
    pl.position.set(X + s, sy + 2.03, SZ - 0.8);
    scene.add(pl);
    PIS.spk.push({ m: pl, deck: true });
  }
  for (const x of [-7.6, 7.6]) {
    for (let k = 0; k < 3; k++) {
      const sp = new THREE.Group();
      const bx2 = new THREE.Mesh(new THREE.BoxGeometry(1.8, 1.6, 1.4), M(0x111111, 0.6));
      sp.add(bx2);
      for (const [cy, r] of [
        [0.35, 0.5],
        [-0.4, 0.3],
      ]) {
        const cn = new THREE.Mesh(new THREE.CircleGeometry(r, 20), M(0x424242, 0.4, 0.4));
        cn.position.set(0, cy, -0.71);
        cn.rotation.y = PI;
        sp.add(cn);
        const cc = new THREE.Mesh(new THREE.CircleGeometry(r * 0.35, 16), M(0x9e9e9e, 0.3, 0.7));
        cc.position.set(0, cy, -0.72);
        cc.rotation.y = PI;
        sp.add(cc);
      }
      sp.position.set(X + x, sy + 0.8 + k * 1.6, SZ - 1);
      sp.castShadow = true;
      scene.add(sp);
      PIS.spk.push({ m: sp });
    }
    colliders.push({ x0: X + x - 0.9, x1: X + x + 0.9, z0: SZ - 1.7, z1: SZ - 0.3, h: 99 });
  }
  {
    const l = label('PARTY ISLAND', '#ff00e6', '#ffffff', 8, 1.2);
    l.position.set(X, sy + 8.9, SZ - 2.9);
    l.rotation.y = PI;
  }
  const dj = person(0x111111, 0x1e88e5, SKINS[2], 0x111111, false, { swim: true });
  dj.position.set(X, sy + 1.05, SZ + 0.2);
  dj.rotation.y = PI;
  const hp = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.04, 6, 14, PI), M(0x212121, 0.4));
  hp.position.set(0, 1.75, 0);
  dj.add(hp);
  PIS.dj = dj;
  spots.push({
    x: X,
    z: SZ - 3.6,
    r: 1.6,
    where: -1,
    label: 'Monter sur scène et prendre les platines',
    act: () => {
      PV.player.position.set(X + 1.8, PRT.stage, SZ - 0.2);
      PV.face = PI;
      startEmote('dj');
      if (PV.emote) {
        PV.emote.by = PRT.stage;
        PV.emote.pisdj = 1;
      }
      PIS.boost = PV.t + 30;
      PIS.hypeT = PV.t + 20;
      toast("C'est TOI le DJ! Mixe avec la console à gauche.");
      djConsole();
    },
  });
  /* piste de danse lumineuse */
  const FZ = Z - 1,
    fy = H(X, FZ) + 0.06,
    NX = 12,
    NZ = 10,
    tiles = new THREE.InstancedMesh(
      new THREE.BoxGeometry(0.95, 0.08, 0.95),
      new THREE.MeshStandardMaterial({ roughness: 0.3, emissive: 0xffffff, emissiveIntensity: 0.4 }),
      NX * NZ,
    ),
    mt = new THREE.Matrix4();
  for (let i = 0; i < NX; i++)
    for (let j = 0; j < NZ; j++) {
      mt.makeTranslation(X - NX / 2 + 0.5 + i, fy, FZ - NZ / 2 + 0.5 + j);
      tiles.setMatrixAt(i * NZ + j, mt);
      tiles.setColorAt(i * NZ + j, new THREE.Color(cols[(i + j) % 9]));
    }
  scene.add(tiles);
  PIS.tiles = tiles;
  /* on marche SUR les dalles (dessus à fy + 0.04) au lieu d'y enfoncer les pieds */
  docks.push({ x0: X - NX / 2, x1: X + NX / 2, z0: FZ - NZ / 2, z1: FZ + NZ / 2, top: fy + 0.04 });
  for (let k = 0; k < 34; k++) {
    const x = X - 5.5 + Math.random() * 11,
      z = FZ - 4.5 + Math.random() * 9.5,
      g = P(k % 2 === 0);
    if (k % 3 === 0) bottle(g);
    still(g, 'dance', x, z, Math.atan2(X - x, SZ - z) + (Math.random() - 0.5) * 0.8, { baseY: fy + 0.04, pis: true });
  }
  /* bars tiki (tournés vers la piste de danse) */
  for (const s of [-1, 1]) {
    const bx = X + s * 13,
      bz = Z - 1,
      by = H(bx, bz),
      ry = s < 0 ? PI / 2 : -PI / 2,
      c = Math.cos(ry),
      sn = Math.sin(ry);
    const W = (lx, lz) => [bx + lx * c + lz * sn, bz - lx * sn + lz * c];
    const g = new THREE.Group();
    g.position.set(bx, by, bz);
    g.rotation.y = ry;
    scene.add(g);
    const Pp = { parent: g };
    box(4.4, 1.1, 1.4, 0x8d6e63, 0, 0, 0, Pp);
    box(4.6, 0.1, 1.6, 0xd7ccc8, 0, 1.1, 0, Pp);
    const rf = new THREE.Mesh(new THREE.ConeGeometry(4, 1.6, 10), M(0xc8a165, 1));
    rf.position.set(0, 3.6, -0.6);
    rf.castShadow = true;
    g.add(rf);
    for (const dx of [-2, 2]) box(0.2, 2.9, 0.2, 0x6d4c41, dx, 0, 0.3, { ...Pp, shadow: false });
    for (let k = 0; k < 3; k++) {
      const kg = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.7, 14), M(0xb0bec5, 0.3, 0.8));
      kg.position.set(-1.4 + k * 1.4, 0.35, -1.4);
      g.add(kg);
    }
    for (let k = 0; k < 3; k++) {
      const tp = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.4, 6), M(0xd4af37, 0.2, 0.9));
      tp.position.set(-0.6 + k * 0.6, 1.35, -0.3);
      g.add(tp);
    }
    const l = label(s < 0 ? 'TIKI BAR' : 'BAR DE LA PLAGE', '#ff6f00', '#ffffff', 3.4, 0.6, g);
    l.position.set(0, 2.5, 0.35);
    colliders.push({ x0: bx - 0.75, x1: bx + 0.75, z0: bz - 2.25, z1: bz + 2.25 });
    const [tx, tz] = W(0, -1);
    const bt = person(0xffffff, 0x263238, SKINS[(s + 2) % 5], 0x3b2a1a, s > 0, {});
    bt.position.set(tx, by, tz);
    bt.rotation.y = ry;
    const [sx, sz] = W(0, 1.6);
    spots.push({ x: sx, z: sz, r: 1.6, where: -1, label: 'Commander au bar', act: () => openMenu('bar') });
    for (let k = 0; k < 4; k++) {
      const g2 = P(k % 2 === 1);
      bottle(g2);
      const [x, z] = W(-1.6 + k * 1.1, 1.4 + (k % 2) * 0.6);
      still(g2, 'chat', x, z, ry + PI + (Math.random() - 0.5) * 0.6, { baseY: H(x, z) });
    }
  }
  /* glacières à bière */
  for (const [dx, dz] of [
    [-8, -8],
    [8, -8],
    [0, -12],
  ]) {
    const x = X + dx,
      z = Z + dz,
      y = H(x, z);
    box(1.2, 0.6, 0.7, 0x1565c0, x, y, z, { col: true });
    box(1.25, 0.1, 0.75, 0xffffff, x, y + 0.6, z);
    spots.push({
      x,
      z: z + 1.1,
      r: 1.2,
      where: -1,
      label: 'Prendre une bière dans la glacière',
      act: () => {
        hold('beer');
        toast('Une bière froide de la glacière!');
      },
    });
  }
  /* beer pong (jouable) */
  {
    const x = X - 9,
      z = Z - 15,
      y = H(x, z);
    box(1.2, 0.75, 2.6, 0xf5f5f5, x, y, z, { col: true });
    box(1.22, 0.02, 0.04, 0x1e88e5, x, y + 0.76, z, { shadow: false });
    const BP = { on: false, turn: 'me', me: [], them: [], ball: null, x, z, y, score: [0, 0] };
    PIS.bp = BP;
    for (const s of [-1, 1])
      for (let r = 0; r < 3; r++)
        for (let c = 0; c <= r; c++) {
          const cp = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.045, 0.13, 10), M(0xe53935, 0.4));
          cp.position.set(x - r * 0.07 + c * 0.14, y + 0.82, z + s * (1.1 - r * 0.12));
          scene.add(cp);
          (s > 0 ? BP.me : BP.them).push(cp);
        }
    const opp = P(false);
    still(opp, 'idle', x, z - 1.85, 0, { baseY: H(x, z - 1.85) });
    BP.opp = opp;
    const fan = P(true);
    bottle(fan);
    still(fan, 'idle', x + 1.6, z + 0.4, -PI / 2, { baseY: H(x + 1.6, z + 0.4) });
    const bl = new THREE.Mesh(new THREE.SphereGeometry(0.035, 10, 8), M(0xffffff, 0.3));
    bl.visible = false;
    scene.add(bl);
    BP.bm = bl;
    spots.push({
      x,
      z: z + 2.5,
      r: 1.5,
      where: -1,
      label: 'Jouer au beer pong',
      act: () => {
        if (BP.on) return;
        BP.on = true;
        BP.turn = 'me';
        BP.me.concat(BP.them).forEach(c => (c.visible = true));
        PV.player.position.set(x, H(x, z + 1.8), z + 1.8);
        PV.face = PI;
        PV.camYaw = PI;
        $('bpm').style.display = 'block';
        PV.CAMFN = () => ({
          p: new THREE.Vector3(x + 0.9, y + 3.9, z + 3.9),
          l: new THREE.Vector3(x, y + 0.6, z - 0.7),
        });
        toast('Beer pong! Appuie sur LANCER quand le curseur est dans le vert.');
      },
    });
  }
  /* feu de camp */
  {
    const x = X + 9,
      z = Z - 15,
      y = H(x, z);
    for (let k = 0; k < 4; k++) {
      const lg = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 1.4, 8), M(0x5d4037, 0.9));
      lg.rotation.z = PI / 2;
      lg.rotation.y = (k * PI) / 4;
      lg.position.set(x, y + 0.15, z);
      scene.add(lg);
    }
    for (let k = 0; k < 3; k++) {
      const fl = new THREE.Mesh(
        new THREE.ConeGeometry(0.4 - k * 0.1, 1.2 - k * 0.2, 8),
        emit([0xff6f00, 0xffa000, 0xffeb3b][k]),
      );
      fl.position.set(x, y + 0.6, z);
      scene.add(fl);
      PIS.fire.push(fl);
    }
    colliders.push({ x0: x - 0.7, x1: x + 0.7, z0: z - 0.7, z1: z + 0.7 });
    chatGroup(still, x, z, 6, y, k => {
      const g = P(k % 2 === 0);
      if (k % 2) bottle(g);
      return g;
    });
    npcs.slice(-6).forEach(n => {
      const a = Math.atan2(n.home[0] - x, n.home[1] - z);
      n.g.position.x = x + Math.sin(a) * 2.2;
      n.g.position.z = z + Math.cos(a) * 2.2;
      n.home[0] = n.g.position.x;
      n.home[1] = n.g.position.z;
    });
  }
  /* canon à mousse */
  {
    const x = X + 6.8,
      z = SZ - 3.2,
      y = H(x, z);
    const cn = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.45, 1.4, 12), M(0x00bcd4, 0.3, 0.5));
    cn.position.set(x, y + 1, z);
    cn.rotation.x = -0.9;
    scene.add(cn);
    box(0.8, 0.6, 0.8, 0x37474f, x, y, z, { col: true });
    spots.push({
      x: x + 1.2,
      z: z - 0.6,
      r: 1.3,
      where: -1,
      label: 'Lancer le canon à mousse',
      act: () => {
        PIS.foamT = PV.t;
        toast('FOAM PARTY! De la mousse partout!');
        noise(1.5, 1200, 0.25);
      },
    });
  }
  /* cabine de plage pour se mettre en maillot (entre le Tiki bar et la scène, ouverte vers la piste) */
  swimCabin(X - 11.5, Z + 6, H(X - 11.5, Z + 6), -1, [0xffffff, 0xd500f9], 0x00e5ff);
  /* serviettes, gens couchés, baigneurs, bouées */
  for (let k = 0; k < 6; k++) {
    const a = -0.4 - k * 0.42,
      r = PRT.r - 7,
      x = X + Math.cos(a) * r,
      z = Z + Math.sin(a) * r,
      y = H(x, z);
    box(1, 0.02, 2, cols[k], x, y + 0.02, z, { shadow: false });
    const g = P(k % 2 === 0);
    still(g, 'lie', x, z + 0.8, 0, { baseY: y + 0.04 });
  }
  for (let k = 0; k < 7; k++) {
    const a = (k / 7) * PI * 2 + 0.5,
      r = PRT.r + 3,
      x = X + Math.cos(a) * r,
      z = Z + Math.sin(a) * r;
    const g = P(k % 2 === 1);
    still(g, 'swim', x, z, a + PI / 2);
    if (k % 2 === 0) {
      const fl = new THREE.Mesh(
        new THREE.TorusGeometry(0.7, 0.25, 10, 20),
        M([0xff4081, 0xffeb3b, 0x40c4ff][k % 3], 0.4),
      );
      fl.rotation.x = PI / 2;
      fl.position.set(x + 1.4, 0.15, z);
      scene.add(fl);
    }
  }
  for (let k = 0; k < 2; k++) {
    const a = 1.8 + k * 0.6,
      r = PRT.r + 5,
      x = X + Math.cos(a) * r,
      z = Z + Math.sin(a) * r;
    const fm = new THREE.Group();
    const b = new THREE.Mesh(new THREE.TorusGeometry(0.8, 0.3, 10, 20), M(0xf48fb1, 0.4));
    b.rotation.x = PI / 2;
    fm.add(b);
    const nk = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.18, 1.4, 8), M(0xf48fb1, 0.4));
    nk.position.set(0.7, 0.7, 0);
    nk.rotation.z = -0.3;
    fm.add(nk);
    const hd = new THREE.Mesh(new THREE.SphereGeometry(0.25, 10, 8), M(0xf48fb1, 0.4));
    hd.position.set(0.85, 1.45, 0.1);
    fm.add(hd);
    fm.position.set(x, 0.1, z);
    scene.add(fm);
  }
  /* quai + bateau-taxi */
  const dz0 = Z - PRT.r + 1;
  box(3, 0.3, 8, 0x8d6e4a, X, 0.3, dz0 - 3, { shadow: false });
  docks.push({ x0: X - 1.5, x1: X + 1.5, z0: dz0 - 7, z1: dz0 + 1, top: 0.6 }); /* on marche dessus */
  for (const s of [-1, 1])
    for (let k = 0; k < 4; k++)
      box(0.25, 1.4, 0.25, 0x6d4c41, X + s * 1.4, -0.8, dz0 - 6.5 + k * 2.2, { shadow: false });
  /* bateau-taxi amarré : on peut aussi le conduire soi-même */
  {
    const tb = makeBoat('boat');
    tb.position.set(X + 2.9, 0, dz0 - 4);
    tb.userData.h = 0;
    tb.userData.n = 'Bateau-taxi';
    tb.children[1].material = M(0xffeb3b, 0.3); /* bande haute de la coque en jaune taxi */
    const sg = label('TAXI', '#111111', '#ffeb3b', 1.2, 0.35, tb);
    sg.position.set(0, 1.9, -0.2);
    boats.push(tb);
  }
  spots.push({
    x: X,
    z: Z - PRT.r + 3,
    r: 1.6,
    where: -1,
    label: 'Bateau-taxi : retour en ville',
    act: () =>
      fade(() => {
        PV.player.position.set(55.2, 0.5, 72.5);
        PV.face = PI;
        PV.camYaw = PI;
        hud();
        toast('De retour en ville!');
      }),
  });
  spots.push({
    x: 55.2,
    z: 73.2,
    r: 1.5,
    where: -1,
    label: 'Bateau-taxi vers Party Island',
    act: () =>
      fade(() => {
        PV.player.position.set(X, H(X, Z - PRT.r + 4), Z - PRT.r + 4);
        PV.face = 0;
        PV.camYaw = 0;
        hud();
        toast('Bienvenue sur Party Island! 🎉');
      }),
  });
}
/* beer pong : lancer */
export function bpThrow() {
  const BP = PIS.bp;
  if (!BP || !BP.on || BP.turn !== 'me' || BP.ball) return;
  const v = Math.sin(PV.t * 2.6),
    acc = Math.abs(v),
    hit = acc < 0.2 || (acc < 0.38 && Math.random() < 0.4);
  const left = BP.them.filter(c => c.visible);
  if (!left.length) return;
  const cup = left[Math.floor(Math.random() * left.length)];
  const p0 = new THREE.Vector3(BP.x, BP.y + 1.45, BP.z + 1.6),
    p1 = hit
      ? cup.position.clone().add(new THREE.Vector3(0, 0.05, 0))
      : cup.position.clone().add(new THREE.Vector3(v * 0.5 + (v > 0 ? 0.15 : -0.15), 0.02, -0.25));
  BP.turn = 'flying';
  tone(700, 0.08, 0, 'triangle', 0.06);
  BP.ball = {
    p0,
    p1,
    t0: PV.t,
    dur: 0.9,
    cb: () => {
      if (hit) {
        cup.visible = false;
        tone(880, 0.12, 0, 'triangle', 0.1);
        tone(1320, 0.2, 0.12, 'triangle', 0.1);
        toast(['Dans le verre!', 'SPLASH! Ton adversaire boit!', 'Quel lancer!'][Math.floor(Math.random() * 3)]);
      } else toast(acc < 0.38 ? 'Ça a rebondi sur le bord!' : 'Raté!');
      if (!BP.them.some(c => c.visible)) {
        BP.on = false;
        $('bpm').style.display = 'none';
        PV.CAMFN = null;
        PV.camYaw = PV.face;
        kaching();
        hold('beer');
        toast('VICTOIRE au beer pong! 🏆 Une bière pour le champion!');
        return;
      }
      BP.turn = 'them';
      setTimeout(bpOpp, 1300);
    },
  };
}
export function bpOpp() {
  const BP = PIS.bp;
  if (!BP.on) return;
  const left = BP.me.filter(c => c.visible);
  const cup = left[Math.floor(Math.random() * left.length)],
    hit = Math.random() < 0.42;
  const p0 = new THREE.Vector3(BP.x, BP.y + 1.45, BP.z - 1.6),
    p1 = hit
      ? cup.position.clone().add(new THREE.Vector3(0, 0.05, 0))
      : cup.position.clone().add(new THREE.Vector3((Math.random() - 0.5) * 0.8, 0.02, 0.3));
  BP.opp.userData.arms[1].rotation.x = -2.4;
  BP.ball = {
    p0,
    p1,
    t0: PV.t,
    dur: 0.9,
    cb: () => {
      BP.opp.userData.arms[1].rotation.x = 0;
      if (hit) {
        cup.visible = false;
        toast("L'adversaire marque! Cul sec!");
        noise(0.3, 800, 0.15);
      } else toast("L'adversaire a raté! À toi!");
      if (!BP.me.some(c => c.visible)) {
        BP.on = false;
        $('bpm').style.display = 'none';
        PV.CAMFN = null;
        PV.camYaw = PV.face;
        toast('Défaite… ton adversaire a gagné! Revanche?');
        return;
      }
      BP.turn = 'me';
    },
  };
}
/* console DJ */
export const DJB = [
  [
    '🎵',
    [
      ['house', 'House'],
      ['techno', 'Techno'],
      ['reggaeton', 'Reggaeton'],
      ['hiphop', 'Hip-hop'],
    ],
  ],
  [
    '🎛️',
    [
      ['drop', '💥 Drop'],
      ['scratch', '💿 Scratch'],
      ['horn', '📯 Klaxon'],
    ],
  ],
  [
    '✨',
    [
      ['fire', '🎆 Feux'],
      ['foam', '🫧 Mousse'],
    ],
  ],
];
export function djConsole() {
  const bar = $('djbar');
  if (!bar.dataset.ok) {
    bar.dataset.ok = 1;
    bar.innerHTML = DJB.map(
      ([l, bs]) =>
        `<div class="dr"><span class="dl">${l}</span>${bs.map(([k, n, c]) => `<button data-a="${k}" class="${c || ''}">${n}</button>`).join('')}</div>`,
    ).join('');
    bar.addEventListener('click', e => {
      const b = e.target.closest('button');
      if (b) {
        e.stopPropagation();
        djAct(b.dataset.a);
      }
    });
    ['pointerdown', 'touchstart'].forEach(ev => bar.addEventListener(ev, e => e.stopPropagation()));
  }
  bar.style.display = 'flex';
  bar.querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.a === PIS.style));
  const st = PRT.stage,
    X = PRT.x,
    SZ = PRT.z + 10;
  PV.CAMFN = () => ({
    p: new THREE.Vector3(X + 1.2, st + 5.6, SZ + 2.2),
    l: new THREE.Vector3(X, st - 1.2 + (FW.lift || 0) * 13, PRT.z - 3),
  });
}
export function djAct(a) {
  PIS.hypeT = PV.t + 25;
  const a2 = ac();
  if (['house', 'techno', 'reggaeton', 'hiphop'].includes(a)) {
    PIS.style = a;
    PIS.beat = 0;
    $('djbar')
      .querySelectorAll('button')
      .forEach(b => b.classList.toggle('on', b.dataset.a === a));
    toast(
      'Style : ' +
        { house: 'House', techno: 'Techno', reggaeton: 'Reggaeton', hiphop: 'Hip-hop' }[a] +
        '! La foule adore!',
    );
  } else if (a === 'drop') {
    for (let k = 0; k < 10; k++) tone(200 + k * 90, 0.12, k * 0.09, 'sawtooth', 0.05);
    setTimeout(() => {
      PIS.dropT = PV.t + 6;
      noise(1.2, 120, 0.6);
      PV.shake = 0.35;
      toast('💥 DROP!!! Tout le monde saute!');
      for (let k = 0; k < 60; k++) {
        const m = new THREE.Mesh(
          new THREE.PlaneGeometry(0.15, 0.25),
          new THREE.MeshBasicMaterial({
            color: [0xff4081, 0xffeb3b, 0x40c4ff, 0x69f0ae, 0xe040fb][k % 5],
            side: THREE.DoubleSide,
          }),
        );
        m.position.set(
          PRT.x + (Math.random() - 0.5) * 14,
          PRT.stage + 5 + Math.random() * 4,
          PRT.z - 1 + (Math.random() - 0.5) * 12,
        );
        scene.add(m);
        PIS.conf.push({ m, vy: -0.5 - Math.random(), sp: Math.random() * 6 });
      }
    }, 950);
  } else if (a === 'scratch') {
    if (a2)
      for (let k = 0; k < 6; k++) {
        const o = a2.createOscillator(),
          g = a2.createGain(),
          t0 = a2.currentTime + k * 0.11;
        o.type = 'sawtooth';
        o.frequency.setValueAtTime(k % 2 ? 900 : 300, t0);
        o.frequency.exponentialRampToValueAtTime(k % 2 ? 250 : 1100, t0 + 0.1);
        g.gain.setValueAtTime(0.06, t0);
        g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.11);
        o.connect(g).connect(MASTER || a2.destination);
        o.start(t0);
        o.stop(t0 + 0.12);
      }
    toast('Wikki-wikki! 💿');
  } else if (a === 'horn') {
    [0, 0.32, 0.64].forEach((d, k) => {
      tone(466, k === 2 ? 0.5 : 0.22, d, 'sawtooth', 0.08);
      tone(587, k === 2 ? 0.5 : 0.22, d, 'sawtooth', 0.06);
    });
    toast('📯 BWAAAH!');
  } else if (a === 'fire') {
    islandFireworks(12);
    toast("🎆 Feux d'artifice!");
  } else if (a === 'foam') {
    PIS.foamT = PV.t;
    toast('🫧 FOAM PARTY!');
    noise(1.5, 1200, 0.25);
  } else if (a === 'quit') {
    endEmote();
  }
}
/* feux d'artifice spectaculaires de l'île */
/* flash des feux d'artifice : on teinte la lumière d'ambiance (hemi) au lieu d'ajouter une lampe ponctuelle,
   qui recompilait tous les shaders au 1er feu puis alourdissait chaque pixel de la ville pour toujours */
export const FW = { rk: [], bursts: [], hemi: null, hc: null, hi: 0, fc: null, flash: 0 };
export function islandFireworks(n = 10) {
  for (let i = 0; i < n; i++)
    setTimeout(
      () => {
        const x = PRT.x + (Math.random() - 0.5) * 20,
          dj = !!(PV.emote && PV.emote.pisdj),
          z = dj ? PRT.z - 14 + (Math.random() - 0.5) * 10 : PRT.z + 8 + (Math.random() - 0.5) * 8,
          y = (PRT.stage || 2) + 1,
          vk = dj ? 0.62 : 1;
        const col = new THREE.Color().setHSL(
          [0, 0.08, 0.15, 0.33, 0.55, 0.75, 0.85, 0.92][Math.floor(Math.random() * 8)],
          1,
          0.5,
        );
        const m = new THREE.Mesh(
          gc('fwr', () => new THREE.SphereGeometry(0.14, 6, 4)),
          new THREE.MeshBasicMaterial({ color: 0xfff3b0 }),
        );
        m.position.set(x, y, z);
        scene.add(m);
        FW.rk.push({
          m,
          v: new THREE.Vector3((Math.random() - 0.5) * 3, (24 + Math.random() * 8) * vk, (Math.random() - 0.5) * 3),
          life: 1 + Math.random() * 0.45,
          col,
          type: ['sphere', 'ring', 'willow', 'double', 'palm'][Math.floor(Math.random() * 5)],
          tr: 0,
        });
        tone(300, 0.6, 0, 'sawtooth', 0.02);
        noise(0.5, 3000, 0.06);
      },
      i * 320 + Math.random() * 120,
    );
}
export function fwBurst(p, col, type) {
  const N = type === 'double' ? 220 : type === 'willow' ? 150 : 130,
    pos = new Float32Array(N * 3),
    cols = new Float32Array(N * 3),
    vel = [];
  const c2 = new THREE.Color().setHSL((col.getHSL({}).h + 0.5) % 1, 1, 0.5);
  for (let i = 0; i < N; i++) {
    let d;
    if (type === 'ring') {
      const a = (i / N) * PI * 2;
      d = new THREE.Vector3(Math.cos(a), Math.sin(a) * 0.25, Math.sin(a)).normalize();
    } else {
      d = new THREE.Vector3(Math.random() * 2 - 1, Math.random() * 2 - 1, Math.random() * 2 - 1).normalize();
    }
    const sp =
      type === 'willow' ? 7 + Math.random() * 2 : type === 'palm' ? 11 + Math.random() * 3 : 13 + Math.random() * 4;
    const v = d.multiplyScalar(type === 'double' && i % 2 ? sp * 0.55 : sp);
    if (type === 'palm') v.y = Math.abs(v.y) * 0.5 + 3;
    vel.push(v);
    pos.set([p.x, p.y, p.z], i * 3);
    const cc = type === 'double' && i % 2 ? c2 : type === 'willow' ? new THREE.Color(0xffb300) : col;
    cols.set([cc.r, cc.g, cc.b], i * 3);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(cols, 3));
  if (!FW.tex) {
    const cv = document.createElement('canvas');
    cv.width = cv.height = 64;
    const g = cv.getContext('2d'),
      gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, 'rgba(255,255,255,1)');
    gr.addColorStop(0.25, 'rgba(255,255,255,0.95)');
    gr.addColorStop(0.55, 'rgba(255,255,255,0.35)');
    gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr;
    g.fillRect(0, 0, 64, 64);
    FW.tex = new THREE.CanvasTexture(cv);
  }
  const mat = new THREE.PointsMaterial({
    size: type === 'willow' ? 1.5 : 1.9,
    map: FW.tex,
    vertexColors: true,
    transparent: true,
    opacity: 1,
    depthWrite: false,
    sizeAttenuation: true,
  });
  const pts = new THREE.Points(geo, mat);
  scene.add(pts);
  FW.bursts.push({
    pts,
    vel,
    life: 0,
    max: type === 'willow' ? 3.2 : 2.2,
    drag: type === 'willow' ? 1.6 : 2.4,
    g: type === 'willow' ? 3.5 : 6,
  });
  if (!FW.hemi) {
    FW.hemi = scene.children.find(o => o.isHemisphereLight);
    FW.hc = FW.hemi.color.clone();
    FW.fc = new THREE.Color();
  }
  if (FW.flash <= 0) FW.hi = FW.hemi.intensity;
  const near = Math.max(0, 1 - PV.player.position.distanceTo(p) / 140);
  FW.flash = Math.max(FW.flash, near * near);
  FW.fc.copy(col);
  const d = PV.player.position.distanceTo(p),
    dl = Math.min(1.2, d / 340);
  setTimeout(() => {
    noise(0.9, 120, 0.5);
    noise(0.4, 500, 0.25);
  }, dl * 1000);
  setTimeout(
    () => {
      for (let k = 0; k < 8; k++) noise(0.05, 6000 + Math.random() * 3000, 0.05, k * 0.07 + Math.random() * 0.05);
    },
    dl * 1000 + 350,
  );
}
export function updateIslandFW(dt) {
  FW.lift = (FW.lift || 0) + ((FW.rk.length || FW.bursts.length ? 1 : 0) - (FW.lift || 0)) * Math.min(1, dt * 3);
  for (let i = FW.rk.length - 1; i >= 0; i--) {
    const r = FW.rk[i];
    r.life -= dt;
    r.v.y -= 9 * dt;
    r.m.position.addScaledVector(r.v, dt);
    r.tr -= dt;
    if (r.tr <= 0) {
      r.tr = 0.03;
      const s = new THREE.Mesh(
        gc('fwt', () => new THREE.SphereGeometry(0.07, 4, 3)),
        new THREE.MeshBasicMaterial({ color: 0xffcc80, transparent: true, opacity: 0.9 }),
      );
      s.position.copy(r.m.position);
      scene.add(s);
      FW.bursts.push({ trail: s, life: 0, max: 0.5 });
    }
    if (r.life <= 0) {
      scene.remove(r.m);
      fwBurst(r.m.position.clone(), r.col, r.type);
      FW.rk.splice(i, 1);
    }
  }
  for (let i = FW.bursts.length - 1; i >= 0; i--) {
    const b = FW.bursts[i];
    b.life += dt;
    const u = b.life / b.max;
    if (b.trail) {
      b.trail.material.opacity = 0.9 * (1 - u);
      b.trail.scale.setScalar(1 - u * 0.7);
      if (u >= 1) {
        scene.remove(b.trail);
        b.trail.material.dispose();
        FW.bursts.splice(i, 1);
      }
      continue;
    }
    const pa = b.pts.geometry.attributes.position,
      k = Math.exp(-b.drag * dt);
    for (let j = 0; j < b.vel.length; j++) {
      const v = b.vel[j];
      v.multiplyScalar(k);
      v.y -= b.g * dt;
      pa.array[j * 3] += v.x * dt;
      pa.array[j * 3 + 1] += v.y * dt;
      pa.array[j * 3 + 2] += v.z * dt;
    }
    pa.needsUpdate = true;
    b.pts.material.opacity = u < 0.6 ? 1 : Math.max(0, 1 - (u - 0.6) / 0.4) * (0.7 + Math.random() * 0.3);
    if (u >= 1) {
      scene.remove(b.pts);
      b.pts.geometry.dispose();
      b.pts.material.dispose();
      FW.bursts.splice(i, 1);
    }
  }
  if (FW.flash > 0) {
    FW.flash = Math.max(0, FW.flash - dt * 2.3);
    FW.hemi.color.copy(FW.hc).lerp(FW.fc, FW.flash * 0.7);
    FW.hemi.intensity = FW.hi + FW.flash * 1.2;
  }
}
export function updatePartyIsland(dt) {
  updateIslandFW(dt);
  const P = PV.player.position,
    d = Math.hypot(P.x - PRT.x, P.z - PRT.z);
  const BP = PIS.bp;
  if (BP) {
    if (BP.on && (PV.inside >= 0 || Math.hypot(P.x - BP.x, P.z - (BP.z + 1.8)) > 2.5)) {
      BP.on = false;
      $('bpm').style.display = 'none';
      PV.CAMFN = null;
      PV.camYaw = PV.face;
      toast('Partie de beer pong abandonnée.');
    }
    if (BP.on) {
      $('bpmk').style.left = 50 + Math.sin(PV.t * 2.6) * 46 + '%';
      $('bpm').style.opacity = BP.turn === 'me' ? 1 : 0.4;
    }
    if (BP.ball) {
      const B = BP.ball,
        u = Math.min(1, (PV.t - B.t0) / B.dur);
      BP.bm.visible = true;
      BP.bm.position.lerpVectors(B.p0, B.p1, u);
      BP.bm.position.y += Math.sin(u * PI) * 0.9;
      if (u >= 1) {
        BP.bm.visible = false;
        BP.ball = null;
        B.cb();
      }
    }
  }
  for (let k = PIS.conf.length - 1; k >= 0; k--) {
    const c = PIS.conf[k];
    c.m.position.y += c.vy * dt;
    c.m.rotation.x += c.sp * dt;
    c.m.rotation.z += c.sp * 0.7 * dt;
    c.m.position.x += Math.sin(PV.t * 2 + k) * dt * 0.5;
    if (c.m.position.y < landH(PRT, c.m.position.x, c.m.position.z) + 0.05) {
      scene.remove(c.m);
      PIS.conf.splice(k, 1);
    }
  }
  if (
    PV.CAMFN &&
    !PV.CAMFN.keep /* caméra d'un véhicule (DeLorean en vol) : jamais remise à zéro ici */ &&
    !PV.HUG &&
    !(BP && BP.on) &&
    !(PV.emote && PV.emote.pisdj) &&
    !(PV.pose && (PV.pose.extra === 'stade' || PV.pose.extra === 'arena' || PV.pose.cam))
  ) {
    PV.CAMFN = null;
    PV.camYaw = PV.face;
  }
  if (PV.inside >= 0 || d > 90) return;
  const near = d < 70;
  const boost = PIS.boost && PV.t < PIS.boost,
    drop = PIS.dropT > PV.t,
    ST = {
      house: { iv: 0.47, bass: [55, 55, 65.4, 49] },
      techno: { iv: 0.4, bass: [41.2, 41.2, 49, 36.7] },
      reggaeton: { iv: 0.5, bass: [49, 49, 55, 43.7] },
      hiphop: { iv: 0.62, bass: [41.2, 49, 36.7, 43.7] },
    }[PIS.style || 'house'];
  const md = 55;
  if (d < md && PV.t > PIS.beatT) {
    PIS.beatT = PV.t + ST.iv * (drop ? 0.5 : 1);
    PIS.beat++;
    const b = PIS.beat,
      v = Math.max(0, 1 - d / md) * (boost ? 1.15 : 1),
      a = ac(),
      sty = PIS.style || 'house';
    const kick = (dl, vol) => {
      if (!a) return;
      const o = a.createOscillator(),
        g = a.createGain(),
        t0 = a.currentTime + dl;
      o.frequency.setValueAtTime(130, t0);
      o.frequency.exponentialRampToValueAtTime(42, t0 + 0.16);
      g.gain.setValueAtTime(vol, t0);
      g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.22);
      o.connect(g).connect(MASTER || a.destination);
      o.start(t0);
      o.stop(t0 + 0.24);
    };
    if (v > 0) {
      const kv = 0.22 * v;
      if (sty === 'hiphop') {
        if (b % 4 === 0 || b % 4 === 2) kick(0, kv);
        if (b % 4 === 1 || b % 4 === 3) noise(0.15, 1800, 0.12 * v);
        noise(0.03, 9000, 0.05 * v);
      } else if (sty === 'reggaeton') {
        kick(0, kv);
        noise(0.07, 2200, 0.08 * v, ST.iv * 0.375);
        noise(0.06, 2200, 0.07 * v, ST.iv * 0.75);
      } else {
        kick(0, kv);
        if (sty === 'techno') {
          noise(0.03, 10000, 0.05 * v);
          noise(0.04, 9000, 0.06 * v, ST.iv * 0.5);
        } else {
          noise(0.05, 8000, 0.06 * v, ST.iv * 0.5);
          if (b % 2) noise(0.1, 2500, 0.05 * v);
        }
      }
      tone(ST.bass[(b >> 2) % 4], ST.iv * 0.8, ST.iv * 0.5, 'sawtooth', 0.06 * v);
      if (b % 4 === 0)
        [
          [262, 330, 392],
          [220, 262, 330],
          [294, 349, 440],
          [247, 294, 370],
        ][(b >> 2) % 4].forEach(n =>
          tone(sty === 'techno' ? n * 0.5 : n, ST.iv * 0.5, 0, sty === 'reggaeton' ? 'triangle' : 'square', 0.022 * v),
        );
      if (sty !== 'techno' && b % 2 === 0)
        tone(
          [784, 880, 988, 1047, 880, 784, 659, 698][(b >> 1) % 8] * (sty === 'hiphop' ? 0.5 : 1),
          ST.iv * 0.4,
          ST.iv * 0.25,
          'triangle',
          0.035 * v,
        );
      if (drop && b % 2 === 0) noise(0.3, 300, 0.15 * v);
    }
    if (PIS.tiles) {
      const c = new THREE.Color();
      for (let i = 0; i < PIS.tiles.count; i++) {
        c.setHSL((i * 0.13 + b * 0.17) % 1, 0.9, (i + b) % 3 === 0 ? 0.6 : 0.25);
        PIS.tiles.setColorAt(i, c);
      }
      PIS.tiles.instanceColor.needsUpdate = true;
    }
    PIS.spk.forEach(s => {
      if (!s.deck) s.m.scale.set(1.06, 1.06, 1.06);
    });
  }
  PIS.spk.forEach(s => {
    if (s.deck) s.m.rotation.y += dt * 6;
    else s.m.scale.lerp(new THREE.Vector3(1, 1, 1), Math.min(1, dt * 10));
  });
  const ls = drop ? 3.5 : 1;
  PIS.lasers.forEach((L, k) => {
    L.m.rotation.x = Math.sin(PV.t * 1.3 * ls + L.ph) * 0.7;
    L.m.rotation.z = Math.cos(PV.t * 0.9 * ls + L.ph * 1.7) * 0.7;
    L.m.visible = Math.sin(PV.t * 2 + L.ph) > -0.3;
  });
  PIS.lights.forEach((l, k) => (l.material.emissiveIntensity = 0.5 + Math.abs(Math.sin(PV.t * 4 + k))));
  PIS.fire.forEach((f, k) => {
    f.scale.y = 0.8 + Math.random() * 0.5;
    f.scale.x = f.scale.z = 0.9 + Math.random() * 0.2;
  });
  if (PIS.dj) {
    const A = PIS.dj.userData.arms;
    A[0].rotation.x = -1.2 + Math.sin(PV.t * 7) * 0.3;
    A[1].rotation.x = boost ? -2.9 : -1.2 + Math.cos(PV.t * 7) * 0.3;
    PIS.dj.position.y += Math.sin(PV.t * 14.6) * 0.004;
  }
  if (PIS.screen && near) {
    const { g, tx } = PIS.screen,
      W = 512,
      Hh = 192;
    g.fillStyle = `hsl(${(PV.t * 60) % 360},80%,15%)`;
    g.fillRect(0, 0, W, Hh);
    for (let k = 0; k < 16; k++) {
      const h = (Math.abs(Math.sin(PV.t * 6 + k * 0.7)) * 0.8 + 0.2) * Hh * 0.8;
      g.fillStyle = `hsl(${(k * 22 + PV.t * 90) % 360},90%,55%)`;
      g.fillRect(k * 32 + 4, Hh - h, 24, h);
    }
    g.fillStyle = '#fff';
    g.font = 'bold 40px sans-serif';
    g.textAlign = 'center';
    g.fillText(boost ? 'DJ ' + 'INVITÉ!' : 'PARTY ISLAND', W / 2, 60);
    tx.needsUpdate = true;
  }
  if (PV.t - PIS.foamT < 15) {
    if (PIS.foam.length < 140 && Math.random() < 0.6) {
      const m = new THREE.Mesh(new THREE.SphereGeometry(0.25 + Math.random() * 0.35, 8, 6), M(0xffffff, 0.9));
      m.position.set(
        PRT.x + (Math.random() - 0.5) * 11,
        landH(PRT, PRT.x, PRT.z - 1) + 3 + Math.random() * 2,
        PRT.z - 1 + (Math.random() - 0.5) * 9,
      );
      m.userData.vy = 0;
      scene.add(m);
      PIS.foam.push(m);
    }
  }
  for (let k = PIS.foam.length - 1; k >= 0; k--) {
    const m = PIS.foam[k];
    if (m.position.y > landH(PRT, PRT.x, PRT.z - 1) + 0.4) {
      m.userData.vy -= 1.5 * dt;
      m.position.y += m.userData.vy * dt;
    } else if (PV.t - PIS.foamT > 20) {
      m.scale.multiplyScalar(1 - dt * 0.5);
      if (m.scale.x < 0.1) {
        scene.remove(m);
        PIS.foam.splice(k, 1);
      }
    }
  }
}
export function buildAphrodite(sandT, still) {
  const A = APH,
    X = A.x,
    Z = A.z,
    marble = M(0xf4f1ea, 0.45),
    marbleD = M(0xe3ded2, 0.5);
  const isl = new THREE.Mesh(
    new THREE.SphereGeometry(A.R, 40, 18),
    new THREE.MeshStandardMaterial({ map: sandT, roughness: 1 }),
  );
  isl.scale.set(1, 0.07, 1);
  isl.position.set(X, A.cy, Z);
  isl.receiveShadow = true;
  scene.add(isl);
  const gr = new THREE.Mesh(new THREE.SphereGeometry(18, 36, 14), M(0x7fa65a, 1));
  gr.scale.set(1, 0.06, 1);
  gr.position.set(X, -0.12, Z);
  gr.receiveShadow = true;
  scene.add(gr);
  /* temple grec */
  [
    [14, 10, 0.9],
    [13, 9, 1.2],
    [12, 8, 1.5],
  ].forEach(([w, d, y]) => box(w, 0.3, d, 0, X, y, Z, { mat: marbleD }));
  const colG = gc('dcol', () => new THREE.CylinderGeometry(0.3, 0.34, 1, 18)),
    capG = gc('dcap', () => new THREE.BoxGeometry(0.8, 0.22, 0.8));
  const cols = [];
  for (let k = 0; k < 6; k++) {
    const x = -5.2 + k * 2.08;
    cols.push([x, -3.3], [x, 3.3]);
  }
  cols.push([-5.2, -1.1], [-5.2, 1.1], [5.2, -1.1], [5.2, 1.1]);
  cols.forEach(([dx, dz], k) => {
    const broken = k === 3 || k === 8,
      h = broken ? (k === 3 ? 1.7 : 2.6) : 4.2;
    const c = new THREE.Mesh(colG, marble);
    c.scale.y = h;
    c.position.set(X + dx, 1.8 + h / 2, Z + dz);
    c.castShadow = true;
    scene.add(c);
    if (!broken) {
      const cp = new THREE.Mesh(capG, marble);
      cp.position.set(X + dx, 1.8 + h + 0.11, Z + dz);
      scene.add(cp);
    }
    colliders.push({ x0: X + dx - 0.35, x1: X + dx + 0.35, z0: Z + dz - 0.35, z1: Z + dz + 0.35 });
  });
  for (const [dx, dz, r] of [
    [3.2, 6.2, 0.4],
    [4.4, 6.6, 1.2],
  ]) {
    const d = new THREE.Mesh(colG, marble);
    d.scale.y = 1.1;
    d.rotation.z = PI / 2;
    d.rotation.y = r;
    d.position.set(X + dx, 0.75, Z + dz);
    d.castShadow = true;
    scene.add(d);
  }
  box(11.6, 0.55, 7.6, 0, X, 6.1, Z, { mat: marble });
  box(12, 0.25, 8, 0, X, 6.65, Z, { mat: marbleD });
  {
    const sh = new THREE.Shape();
    sh.moveTo(-6, 0);
    sh.lineTo(6, 0);
    sh.lineTo(0, 1.5);
    sh.closePath();
    for (const zz of [-4, 3.6]) {
      const pd = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: 0.4, bevelEnabled: false }), marble);
      pd.position.set(X, 6.9, Z + zz);
      pd.castShadow = true;
      scene.add(pd);
    }
    const rg = new THREE.BoxGeometry(12.6, 0.12, 4.4);
    for (const s2 of [-1, 1]) {
      const r = new THREE.Mesh(rg, M(0xb5542f, 0.8));
      r.rotation.x = s2 * 0.24;
      r.position.set(X, 7.55, Z + s2 * 2);
      r.castShadow = true;
      scene.add(r);
    }
  }
  box(1.1, 1.2, 1.1, 0, X, 1.8, Z, { mat: marbleD, col: true });
  const st = person(0xf4f1ea, 0xf4f1ea, 0xf4f1ea, 0xe9e4d8, true, { top: 'dress', plain: true, style: 'bun', h: 1.25 });
  st.position.set(X, 3.0, Z);
  st.rotation.y = PI;
  st.userData.arms[1].rotation.set(-2.6, 0, 0.25);
  st.userData.arms[0].rotation.set(-0.5, 0, -0.35);
  const lab = label("ÎLE D'APHRODITE", '#1f5f99', '#fff', 4.2, 0.85);
  lab.position.set(X, 2.6, Z - 21.2);
  lab.rotation.y = PI;
  for (const dx of [-2, 2]) box(0.15, 2.6, 0.15, 0x8d6e63, X + dx, 0.2, Z - 21.1);
  /* rocher d'Aphrodite */
  const rockM = M(0xcdbfa8, 0.95);
  for (const [x, z, sx, sy, sz] of [
    [X + 30, Z - 6, 5, 9, 4.2],
    [X + 34, Z - 2, 2.4, 3.6, 2.2],
    [X + 27, Z - 11, 2, 2.4, 1.8],
    [X - 24, Z + 8, 3, 2.6, 2.6],
    [X + 8, Z + 23, 2.6, 2, 2.2],
  ]) {
    const r = new THREE.Mesh(
      gc('rock', () => new THREE.DodecahedronGeometry(1, 1)),
      rockM,
    );
    r.scale.set(sx, sy, sz);
    r.position.set(x, sy * 0.35 - 0.4, z);
    r.rotation.y = x;
    r.castShadow = r.receiveShadow = true;
    scene.add(r);
    ROCKS.push({ x, z, r: Math.max(sx, sz) + 0.8 });
  }
  /* oliviers et rosiers */
  for (const [dx, dz] of [
    [-12, -8],
    [11, -10],
    [-14, 6],
    [13, 7],
    [-6, 13],
    [7, 14],
    [-16, -1],
  ]) {
    const x = X + dx,
      z = Z + dz,
      y = landH(A, x, z);
    const tr = new THREE.Mesh(
      gc('olt', () => new THREE.CylinderGeometry(0.18, 0.38, 2.4, 7)),
      M(0x6b5a48, 0.95),
    );
    tr.position.set(x, y + 1.1, z);
    tr.rotation.z = 0.15;
    tr.castShadow = true;
    scene.add(tr);
    for (let k = 0; k < 4; k++) {
      const f = new THREE.Mesh(blob(1), M(0x8a9a5b, 0.9));
      const a = k * 1.7;
      f.scale.setScalar(1.1 + 0.3 * Math.sin(k * 3));
      f.position.set(x + Math.cos(a) * 0.9, y + 2.5 + (k % 2) * 0.5, z + Math.sin(a) * 0.9);
      f.castShadow = true;
      scene.add(f);
    }
    colliders.push({ x0: x - 0.4, x1: x + 0.4, z0: z - 0.4, z1: z + 0.4 });
  }
  for (const [dx, dz] of [
    [-3.5, -6.4],
    [3.5, -6.4],
    [-8.5, -3],
    [8.5, -3],
    [-8.5, 3],
    [8.5, 3],
  ]) {
    const x = X + dx,
      z = Z + dz,
      y = landH(A, x, z);
    const b = new THREE.Mesh(blob(0.7), M(0x3f7a33, 0.9));
    b.position.set(x, y + 0.5, z);
    b.castShadow = true;
    scene.add(b);
    for (let k = 0; k < 7; k++) {
      const f = new THREE.Mesh(
        gc('rose', () => new THREE.SphereGeometry(0.11, 8, 6)),
        M(k % 2 ? 0xe91e63 : 0xc2185b, 0.5),
      );
      const a = k * 0.9;
      f.position.set(x + Math.cos(a) * 0.55, y + 0.55 + Math.sin(k * 2) * 0.25, z + Math.sin(a) * 0.55);
      scene.add(f);
    }
  }
  /* coquillage géant (naissance de Vénus) */
  {
    const sx = X + 6,
      sz = Z - 18.5,
      y = landH(A, sx, sz);
    const g = new THREE.Group();
    for (let k = 0; k < 11; k++) {
      const a = -PI / 2 + (k / 10) * PI;
      const rib = new THREE.Mesh(
        gc('rib', () => new THREE.ConeGeometry(0.32, 2.6, 8).translate(0, 1.3, 0)),
        M(k % 2 ? 0xf8d7d0 : 0xfbe9e4, 0.5),
      );
      rib.rotation.z = a;
      rib.rotation.x = -0.25;
      g.add(rib);
    }
    const base = new THREE.Mesh(new THREE.SphereGeometry(0.4, 10, 8), M(0xf4c6bd, 0.5));
    g.add(base);
    g.position.set(sx, y + 0.2, sz);
    g.rotation.y = PI * 0.9;
    scene.add(g);
    colliders.push({ x0: sx - 1.6, x1: sx + 1.6, z0: sz - 1, z1: sz + 1 });
  }
  /* colombes */
  for (let k = 0; k < 6; k++) {
    const d = new THREE.Group();
    const body = new THREE.Mesh(
      gc('dove', () => new THREE.SphereGeometry(0.16, 10, 8)),
      M(0xffffff, 0.6),
    );
    body.scale.set(0.8, 0.8, 1.5);
    d.add(body);
    const wg = gc('dwing', () => new THREE.BoxGeometry(0.42, 0.02, 0.18));
    const w1 = new THREE.Mesh(wg, M(0xffffff, 0.6));
    w1.position.x = -0.24;
    const w2 = w1.clone();
    w2.position.x = 0.24;
    d.add(w1, w2);
    scene.add(d);
    doves.push({ d, w1, w2, a: (k / 6) * PI * 2, r: 6 + (k % 3) * 2.5, h: 8.5 + (k % 2) * 1.5 });
  }
  for (const [dx, dz] of [
    [-8, -14],
    [9, 12],
    [0, -10],
  ])
    addCoin(X + dx, Z + dz, -1);
  for (const c of coins.slice(-3)) c.by = landH(A, c.x, c.z) + 0.9;
  /* les nymphes de l'île : courte tunique blanche, cheveux lilas en haut chignon panache, bandeau blanc,
     peau dorée, bijoux d'or ; elles chantent, dansent et se prélassent sur de grands coussins */
  const lilas = [0x9c7fd0, 0xae93dc, 0x8a6cc4, 0xb8a2e3],
    peaux = [0xe7a982, 0xdf9f78, 0xeab48e];
  let hi = 0;
  const W = (o = {}) => {
    const k = hi++;
    return person(
      0xfdfbf6,
      0xfdfbf6,
      peaux[k % 3],
      lilas[k % 4],
      true,
      Object.assign(
        {
          party: true,
          top: 'dress',
          skirt: true,
          hoops: true,
          bracelet: true,
          plain: true,
          style: 'plume',
          shoe: 0xd9b77a /* sandales */,
          build: 'thin',
          hat: false,
          shades: false,
        },
        o,
      ),
    );
  };
  for (let k = 0; k < 5; k++) {
    const a = (k / 5) * PI * 2,
      x = X + Math.cos(a) * 2.3,
      z = Z - 15 + Math.sin(a) * 2.3,
      y = landH(A, x, z);
    still(W(), 'dance', x, z, Math.atan2(X - x, Z - 15 - z), { baseY: y });
  }
  for (const dx of [-4.6, -3.4, 3.4, 4.6]) {
    const g = W(),
      x = X + dx,
      z = Z - 4.72;
    still(g, 'sit', x, z, PI, { baseY: 1.2 });
    npcs[npcs.length - 1].home[3] = 1.2 - 0.8 * g.userData.hs + 0.04;
  }
  aphCushions(A, X + 9.5, Z - 10.5, W);
  for (let k = 0; k < 4; k++) {
    const g = W();
    npcs.push({
      g,
      mode: 'orbit',
      a: (k / 4) * PI * 2,
      r: 15 + (k % 2) * 2,
      sp: (k % 2 ? -1 : 1) * 0.06,
      ph: rnd() * 6,
      gy: 0.9,
    });
  }
  {
    const tx = X - 11,
      tz = Z - 6,
      y = landH(A, tx, tz);
    box(4.2, 0.12, 1.4, 0, tx, y + 0.8, tz, { mat: marbleD });
    for (const [dx, dz] of [
      [-1.8, -0.5],
      [1.8, -0.5],
      [-1.8, 0.5],
      [1.8, 0.5],
    ])
      box(0.14, 0.8, 0.14, 0xe3ded2, tx + dx, y, tz + dz);
    colliders.push({ x0: tx - 2.1, x1: tx + 2.1, z0: tz - 0.7, z1: tz + 0.7 });
    for (let k = 0; k < 4; k++) {
      const bw = new THREE.Mesh(
        gc('bowl', () => new THREE.SphereGeometry(0.28, 14, 8, 0, PI * 2, PI / 2, PI / 2)),
        M(0xc08a3e, 0.5),
      );
      bw.position.set(tx - 1.5 + k, y + 1.2, tz);
      scene.add(bw);
      for (let j = 0; j < 6; j++) {
        const f = new THREE.Mesh(
          gc('fruit', () => new THREE.SphereGeometry(0.07, 8, 6)),
          M([0x6a1b9a, 0xc62828, 0xf9a825, 0x7cb342][k], 0.4),
        );
        f.position.set(tx - 1.5 + k + Math.cos(j) * 0.13, y + 1.2 + (j % 2) * 0.06, tz + Math.sin(j) * 0.13);
        scene.add(f);
      }
    }
    for (const dx of [-2.6, 2.6]) {
      const am = new THREE.Mesh(
        gc(
          'amph',
          () =>
            new THREE.LatheGeometry(
              [
                [0, 0],
                [0.18, 0.02],
                [0.3, 0.35],
                [0.25, 0.7],
                [0.1, 0.85],
                [0.12, 1.0],
                [0, 1.01],
              ].map(([r, yy]) => new THREE.Vector2(r, yy)),
              16,
            ),
        ),
        M(0xb5542f, 0.7),
      );
      am.position.set(tx + dx, y, tz);
      am.castShadow = true;
      scene.add(am);
    }
    still(W(), 'idle', tx, tz - 1.2, PI, { baseY: y });
    spots.push({
      x: tx,
      z: tz - 1.6,
      r: 1.6,
      where: -1,
      label: 'Goûter au festin',
      act: () => {
        hold('grapes');
        toast('Une grappe de raisins sucrés...');
      },
    });
  }
}
/* coin des coussins de l'île d'Aphrodite (cx, cz) : grands coussins colorés, nymphes allongées ou assises,
   une joue de la lyre ; chaque coussin libre est assoyable */
export function aphCushions(A, cx, cz, W) {
  const cols = [0x4a63c9, 0x6a3fa0, 0xd9a441, 0x3f7f9c, 0x8e5cc2],
    geo = gc('cushion', () => new THREE.SphereGeometry(0.5, 18, 10));
  const cushion = (dx, dz, rot, k, sx = 1.6, sz = 1.0) => {
    const x = cx + dx,
      z = cz + dz,
      y = landH(A, x, z),
      m = new THREE.Mesh(geo, M(cols[k % cols.length], 0.85));
    m.scale.set(sx, 0.55, sz);
    m.rotation.y = rot;
    m.position.set(x, y + 0.2, z);
    m.castShadow = true;
    m.receiveShadow = true;
    scene.add(m);
    const hw = (Math.abs(Math.cos(rot)) * sx + Math.abs(Math.sin(rot)) * sz) / 2,
      hd = (Math.abs(Math.sin(rot)) * sx + Math.abs(Math.cos(rot)) * sz) / 2;
    colliders.push({ x0: x - hw, x1: x + hw, z0: z - hd, z1: z + hd, h: y + 0.45 });
    return [x, y, z];
  };
  /* allongées (dos vers le temple), assises en tailleur, joueuse de lyre */
  const lie = (dx, dz, rot, k) => {
    const [x, y, z] = cushion(dx, dz, rot, k, 1.0, 2.0);
    const g = W();
    reclinePerson(g, x, y - 0.12, z, rot);
    g.userData.arms[1].rotation.set(-0.4, 0, 0.5); /* une main posée sur le coussin */
  };
  const sitOn = (dx, dz, rot, k) => {
    const [x, y, z] = cushion(dx, dz, rot, k, 1.1, 1.1);
    const g = W();
    g.position.set(x, y + 0.42 - 0.8 * g.userData.hs, z);
    g.rotation.y = rot;
    g.userData.legs.forEach(l => (l.rotation.x = -PI / 2));
    return g;
  };
  lie(-2.2, 0.4, PI * 0.95, 0);
  lie(2.4, 0.2, -PI * 0.9, 1);
  sitOn(-0.9, -1.6, PI, 3);
  sitOn(1.1, -1.7, PI * 1.08, 4);
  {
    /* joueuse de lyre : lyre dorée tenue devant elle */
    const g = sitOn(0, 1.0, PI, 2),
      ud = g.userData;
    ud.arms[0].rotation.set(-1.0, 0, -0.25);
    ud.arms[1].rotation.set(-1.0, 0, 0.25);
    ud.arms.forEach(a => a.userData.fore && (a.userData.fore.rotation.x = -0.6));
    const gold = M(0xe0b43c, 0.35, 0.7),
      ly = new THREE.Group();
    for (const s2 of [-1, 1]) {
      const arm = new THREE.Mesh(
        gc('lyreArm', () => new THREE.TorusGeometry(0.11, 0.014, 6, 14, PI * 0.8)),
        gold,
      );
      arm.position.set(s2 * 0.07, 0.12, 0);
      arm.rotation.z = s2 > 0 ? -0.2 : PI * 0.2 + 0.2;
      ly.add(arm);
    }
    const bar = new THREE.Mesh(
      gc('lyreBar', () => new THREE.CylinderGeometry(0.012, 0.012, 0.3, 6)),
      gold,
    );
    bar.rotation.z = PI / 2;
    bar.position.y = 0.24;
    ly.add(bar);
    const base = new THREE.Mesh(
      gc('lyreBase', () => new THREE.BoxGeometry(0.16, 0.05, 0.05)),
      gold,
    );
    ly.add(base);
    for (let k = 0; k < 5; k++) {
      const st = new THREE.Mesh(
        gc('lyreStr', () => new THREE.CylinderGeometry(0.002, 0.002, 0.22, 3)),
        M(0xfff8e1, 0.4),
      );
      st.position.set(-0.05 + k * 0.025, 0.13, 0);
      ly.add(st);
    }
    ly.position.set(g.position.x, g.position.y + 0.95 * ud.hs, g.position.z - 0.32);
    ly.rotation.y = PI;
    ly.userData.lyre = true; /* reste à part du regroupement (core/batch.js) */
    scene.add(ly);
  }
  /* coussins libres pour le joueur */
  for (const [dx, dz, rot, k] of [
    [-2.6, -2.4, PI, 1],
    [2.8, -2.6, PI, 0],
  ]) {
    const [x, , z] = cushion(dx, dz, rot, k, 1.1, 1.1);
    spots.push({
      x,
      z: z - 0.9,
      r: 1,
      where: -1,
      label: "S'asseoir sur un coussin",
      act: () => setPose('sit', x, z, rot, 'chair', [x, z - 1.1], landH(A, x, z) + 0.42),
    });
  }
}
export function updateBeach() {
  if (!water) return;
  const sh = water.material.userData.sh;
  if (sh) sh.uniforms.uT.value = PV.t;
  for (const v of doves) {
    v.a += 0.012 * (8 / v.r);
    v.d.position.set(APH.x + Math.cos(v.a) * v.r, v.h + Math.sin(PV.t * 2 + v.r) * 0.3, APH.z + Math.sin(v.a) * v.r);
    v.d.rotation.y = -v.a;
    const f = Math.sin(PV.t * 14 + v.r) * 0.6;
    v.w1.rotation.z = f;
    v.w2.rotation.z = -f;
  }
  for (const b of buoys) {
    b.position.y = waveY(b.position.x, b.position.z) - 0.35;
    b.rotation.z = Math.sin(PV.t * 1.3 + b.position.x) * 0.12;
    b.rotation.x = Math.cos(PV.t * 1.1 + b.position.z) * 0.1;
  }
  foam.material.opacity = 0.45 + 0.3 * Math.sin(PV.t * 1.3);
  foam.position.z = 59.4 + Math.sin(PV.t * 1.3) * 0.35;
}
/* liasse d'argent (billets verts tenus par une bande) : remplace les anciennes pièces */
function cashTex() {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 64;
  const x = c.getContext('2d');
  x.fillStyle = '#5fae5a';
  x.fillRect(0, 0, 128, 64);
  x.strokeStyle = '#2e6b2c';
  x.lineWidth = 4;
  x.strokeRect(5, 5, 118, 54);
  x.fillStyle = '#d7efc9';
  x.beginPath();
  x.ellipse(64, 32, 17, 20, 0, 0, PI * 2);
  x.fill();
  x.fillStyle = '#2e6b2c';
  x.font = 'bold 26px sans-serif';
  x.textAlign = 'center';
  x.textBaseline = 'middle';
  x.fillText('$', 64, 33);
  x.font = 'bold 14px sans-serif';
  x.fillText('10', 20, 18);
  x.fillText('10', 108, 46);
  const t = new THREE.CanvasTexture(c);
  t.anisotropy = 4;
  return t;
}

export function addCoin(x, z, where) {
  const geo = gc('cash', () => new THREE.BoxGeometry(0.78, 0.26, 0.38));
  const band = gc('cashBand', () => new THREE.BoxGeometry(0.16, 0.28, 0.4));
  if (!MT.cash) {
    const edge = new THREE.MeshStandardMaterial({ color: 0xe9f2df, roughness: 0.9 });
    const face = new THREE.MeshStandardMaterial({ map: cashTex(), roughness: 0.8 });
    MT.cash = [edge, edge, face, face, edge, edge];
    MT.cashBand = new THREE.MeshStandardMaterial({ color: 0xc9a227, roughness: 0.5, metalness: 0.3 });
  }
  const m = new THREE.Group();
  const s = new THREE.Mesh(geo, MT.cash);
  s.castShadow = true;
  m.add(s, new THREE.Mesh(band, MT.cashBand));
  m.rotation.x = -0.35; /* inclinée pour qu'on voie le billet en tournant */
  m.position.set(x, 1, z);
  scene.add(m);
  coins.push({ m, x, z, where, taken: 0 });
}

export function init() {
  ISLES.push(PRT);
}
