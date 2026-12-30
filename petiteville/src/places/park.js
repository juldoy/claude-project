import * as THREE from 'three';
import { PV } from '../core/state.js';
import { kaching, noise, tone } from '../audio.js';
import { gc } from '../characters.js';
import { PI, scene } from '../core/engine.js';
import { M, T, TM, blob, box, chrome, colliders, label } from '../core/textures.js';
import { propSign } from '../world/props.js';
import { gymFx, insideAnims, parkFx } from './buildings.js';
import { spots } from './city.js';
import { crumbs } from '../player/eat.js';
import { ripple, splash, waterZones } from '../player/swim.js';
import { carCol } from './beach.js';
import { startEmote } from '../player/emotes.js';
import { setPose } from '../player/player.js';
import { hud, toast } from '../ui/hud.js';

export function buildPark() {
  const cw = PV.curWhere;
  PV.curWhere = -1;
  const X = 42,
    Z = -46,
    W = 32,
    D = 34;
  const gr = new THREE.Mesh(new THREE.PlaneGeometry(W, D), M(0x6fb24a, 1));
  gr.rotation.x = -PI / 2;
  gr.position.set(X, 0.012, Z);
  gr.receiveShadow = true;
  scene.add(gr);
  const cm = TM(T.concrete(), 'cc');
  for (const [w, d, x, z] of [
    [W, 2.2, X, Z],
    [2.2, D, X, Z],
    [W * 0.62, 1.8, X - 6, Z - 9],
  ])
    box(w, 0.04, d, 0, x, 0, z, { mat: cm, ts: 3, shadow: false });
  {
    const l = label('PARC DES ÉRABLES', '#2e7d32', '#fff', 4.4, 0.8);
    l.position.set(X - W / 2 - 0.2, 2.3, Z - 6);
    l.rotation.y = -PI / 2;
    const ps = [-2, 2].map(dz => box(0.15, 1.9, 0.15, 0x5d4037, X - W / 2 - 0.25, 0, Z - 6 + dz));
    propSign([l, ...ps], ps);
  }
  /* fontaine */
  {
    const bs = new THREE.Mesh(new THREE.CylinderGeometry(3, 3.2, 0.6, 32), M(0xd8d4cb, 0.6));
    bs.position.set(X, 0.3, Z);
    bs.castShadow = true;
    scene.add(bs);
    const w = new THREE.Mesh(
      new THREE.CylinderGeometry(2.7, 2.7, 0.05, 32),
      new THREE.MeshStandardMaterial({
        color: 0x4fc3f7,
        roughness: 0.05,
        metalness: 0.2,
        emissive: 0x01579b,
        emissiveIntensity: 0.3,
      }),
    );
    w.position.set(X, 0.56, Z);
    scene.add(w);
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.5, 1.8, 16), M(0xd8d4cb, 0.6));
    col.position.set(X, 1.2, Z);
    scene.add(col);
    const bw = new THREE.Mesh(new THREE.CylinderGeometry(1, 0.6, 0.3, 20), M(0xd8d4cb, 0.6));
    bw.position.set(X, 2.1, Z);
    scene.add(bw);
    colliders.push({ x0: X - 2.8, x1: X + 2.8, z0: Z - 2.8, z1: Z + 2.8 });
    parkFx.fountain = { x: X, z: Z };
    spots.push({
      x: X,
      z: Z + 3.6,
      r: 1.3,
      where: -1,
      label: 'Lancer une pièce (1 $)',
      act: () => {
        if (PV.money < 1) return toast('Il te faut 1 $.');
        PV.money -= 1;
        hud();
        noise(0.2, 1800, 0.2);
        if (Math.random() < 0.12) {
          PV.money += 20;
          hud();
          kaching();
          toast('Ton vœu est exaucé! +20 $');
        } else toast('Plouf! Fais un vœu...');
      },
    });
  }
  /* bancs */
  for (const [x, z, r] of [
    [X - 8, Z + 1.9, PI],
    [X + 8, Z + 1.9, PI],
    [X - 8, Z - 1.9, 0],
    [X + 8, Z - 1.9, 0],
  ]) {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    g.rotation.y = r;
    scene.add(g);
    box(1.8, 0.12, 0.55, 0x7a5236, 0, 0.45, 0, { parent: g });
    box(1.8, 0.5, 0.08, 0x7a5236, 0, 0.6, -0.28, { parent: g });
    box(0.1, 0.45, 0.5, 0x2a2a2a, -0.8, 0, 0, { parent: g });
    box(0.1, 0.45, 0.5, 0x2a2a2a, 0.8, 0, 0, { parent: g });
    const fz = Math.cos(r);
    colliders.push({ x0: x - 0.9, x1: x + 0.9, z0: z - 0.3, z1: z + 0.3 });
    spots.push({
      x,
      z: z + fz * 0.9,
      r: 1,
      where: -1,
      label: "S'asseoir sur le banc",
      act: () => setPose('sit', x, z, r, 'bench', [x, z + fz * 1.1], 0.57),
    });
  }
  /* étang et canards */
  {
    const px = X + 9,
      pz = Z + 10;
    const pond = new THREE.Mesh(
      new THREE.CircleGeometry(4.2, 36),
      new THREE.MeshStandardMaterial({ color: 0x2e7d9a, roughness: 0.05, metalness: 0.3 }),
    );
    pond.rotation.x = -PI / 2;
    pond.position.set(px, 0.04, pz);
    scene.add(pond);
    for (let k = 0; k < 22; k++) {
      const a = (k / 22) * PI * 2,
        r = new THREE.Mesh(
          gc('pstone', () => new THREE.DodecahedronGeometry(0.35, 0)),
          M(0x9e9e9e, 0.9),
        );
      r.position.set(px + Math.cos(a) * 4.4, 0.12, pz + Math.sin(a) * 4.4);
      r.scale.y = 0.6;
      scene.add(r);
    }
    /* on peut entrer dans l'étang (et y sauter) : bord peu profond, on nage au milieu ; les autos restent bloquées */
    carCol.push({ x0: px - 3.3, x1: px + 3.3, z0: pz - 3.3, z1: pz + 3.3 });
    parkFx.pond = { x: px, z: pz };
    parkFx.bread = [];
    waterZones.push(q => {
      const r = Math.hypot(q.x - px, q.z - pz);
      if (r > 4) return null;
      return { depth: Math.min(1.5, (4 - r) * 0.75), surf: 0.06 + Math.sin(PV.t * 1.5 + q.x) * 0.01 };
    });
    for (let k = 0; k < 4; k++) {
      const d = new THREE.Group();
      const col = k ? 0xffffff : 0x6d4c41;
      const b = new THREE.Mesh(
        gc('duckb', () => new THREE.SphereGeometry(0.22, 10, 8)),
        M(col, 0.6),
      );
      b.scale.set(1, 0.75, 1.4);
      d.add(b);
      const h = new THREE.Group();
      h.position.set(0, 0.2, 0.24);
      d.add(h);
      h.add(
        new THREE.Mesh(
          gc('duckh', () => new THREE.SphereGeometry(0.12, 10, 8)),
          M(k ? 0xffffff : 0x2e7d32, 0.6),
        ),
      );
      const bk = new THREE.Mesh(
        gc('beak', () => new THREE.ConeGeometry(0.05, 0.14, 6).rotateX(PI / 2)),
        M(0xff9800, 0.5),
      );
      bk.position.set(0, -0.02, 0.14);
      h.add(bk);
      const wings = [-1, 1].map(s => {
        const w = new THREE.Group();
        w.position.set(s * 0.17, 0.06, 0);
        const wm = new THREE.Mesh(
          gc('duckw', () => new THREE.SphereGeometry(0.16, 8, 6)),
          M(k ? 0xf2f2f2 : 0x5d4037, 0.6),
        );
        wm.scale.set(0.25, 0.4, 1);
        wm.position.x = s * 0.03;
        w.add(wm);
        d.add(w);
        return w;
      });
      const a = k * 1.6,
        r = 1.5 + k * 0.6;
      d.position.set(px + Math.cos(a) * r, 0.1, pz + Math.sin(a) * r);
      scene.add(d);
      parkFx.ducks.push({ d, h, wings, a, r, cx: px, cz: pz, vx: 0, vz: 0, peckT: 0, wakeT: 0, quackT: 0 });
    }
    spots.push({
      x: px - 5,
      z: pz,
      r: 1.4,
      where: -1,
      label: 'Nourrir les canards',
      act: () => {
        const P = PV.player.position;
        PV.face = Math.atan2(px - P.x, pz - P.z);
        parkFx.throwN = 3;
        parkFx.nextThrow = PV.t;
        toast('Coin coin! Les canards arrivent.');
      },
    });
  }
  /* balançoires et glissoire */
  {
    const sx = X - 9,
      sz = Z + 10;
    for (const s of [-1, 1]) {
      box(0.12, 2.8, 0.12, 0xe53935, sx + s * 2, 0, sz - 0.6);
      box(0.12, 2.8, 0.12, 0xe53935, sx + s * 2, 0, sz + 0.6);
    }
    box(4.2, 0.12, 0.12, 0xe53935, sx, 2.75, sz);
    for (const dx of [-1, 1]) {
      const sw = new THREE.Group();
      sw.position.set(sx + dx, 2.75, sz);
      const seatM = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.06, 0.3), M(0x1e88e5, 0.5));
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
        z: sz + 1.2,
        r: 0.9,
        where: -1,
        label: 'Se balancer',
        act: () => {
          setPose('sit', sx + dx, sz, 0, 'swing', [sx + dx, sz + 1.6], 0.65);
          PV.pose.sw = sw;
        },
      });
    }
    const lx = X - 15,
      lz = Z + 2;
    box(1.4, 2, 1.4, 0xfdd835, lx, 0, lz, { col: true });
    const sl = box(0.9, 0.1, 4, 0x43a047, lx, 1, lz + 2.6);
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
  }
  /* tables à pique-nique */
  for (const [x, z] of [
    [X + 10, Z - 10],
    [X + 4, Z - 12],
  ]) {
    box(2, 0.08, 0.9, 0x8d6e4a, x, 0.75, z);
    box(2, 0.06, 0.3, 0x8d6e4a, x, 0.45, z + 0.7);
    box(2, 0.06, 0.3, 0x8d6e4a, x, 0.45, z - 0.7);
    box(0.1, 0.75, 0.8, 0x5d4037, x - 0.8, 0, z, { col: true });
    box(0.1, 0.75, 0.8, 0x5d4037, x + 0.8, 0, z, { col: true });
    spots.push({
      x,
      z: z + 1.3,
      r: 1,
      where: -1,
      label: "S'asseoir à la table",
      act: () => setPose('sit', x, z + 0.7, PI, 'chair', [x, z + 1.5], 0.5),
    });
  }
  /* arbres, fleurs */
  const tc = new THREE.Color();
  for (const [dx, dz] of [
    [-13, -13],
    [13, -14],
    [-12, 14],
    [14, 15],
    [0, -15],
    [-4, 15],
    [15, 0],
    [-15, -5],
  ]) {
    const x = X + dx,
      z = Z + dz;
    box(0.4, 2.2, 0.4, 0x5a3e2b, x, 0, z, { col: true });
    for (let k = 0; k < 4; k++) {
      tc.setHSL(0.24 + Math.random() * 0.08, 0.5, 0.3 + Math.random() * 0.1);
      const m = new THREE.Mesh(blob(1.3), M(tc.getHex(), 0.9));
      const a = k * 1.6;
      m.position.set(x + Math.cos(a) * 0.8, 3 + (k % 2) * 0.6, z + Math.sin(a) * 0.8);
      m.castShadow = true;
      scene.add(m);
    }
  }
  PV.curWhere = cw;
  for (let k = 0; k < 30; k++) {
    const a = (k / 30) * PI * 2,
      f2 = new THREE.Mesh(
        gc('flower', () => new THREE.SphereGeometry(0.12, 6, 4)),
        M([0xe91e63, 0xffeb3b, 0xffffff, 0xab47bc][k % 4], 0.5),
      );
    f2.position.set(X + Math.cos(a) * 4, 0.15, Z + Math.sin(a) * 4);
    scene.add(f2);
  }
}
export function updatePlaces(dt) {
  if (insideAnims[PV.inside]) insideAnims[PV.inside].forEach(fn => fn(dt));
  for (const s of parkFx.swings) if (!(PV.pose && PV.pose.sw === s)) s.rotation.x *= Math.exp(-dt * 0.8);
  updateDucks(dt);
  const fo = parkFx.fountain;
  if (fo && Math.hypot(PV.player.position.x - fo.x, PV.player.position.z - fo.z) < 45 && Math.random() < 0.6) {
    const m = new THREE.Mesh(
      gc('drop', () => new THREE.SphereGeometry(0.04, 6, 4)),
      M(0xbfe9ff, 0.2),
    );
    const a = Math.random() * PI * 2;
    m.position.set(fo.x, 2.4, fo.z);
    scene.add(m);
    crumbs.push({ m, v: new THREE.Vector3(Math.cos(a) * 1.1, 2.2 + Math.random(), Math.sin(a) * 1.1), life: 1 });
  }
  if (gymFx.bag) gymFx.bag.rotation.x *= Math.exp(-dt * 2);
}

/* ---------- étang : pain lancé, canards qui accourent et picorent, plouf en sautant ---------- */
const BREAD_T = 0.7;
function throwBread() {
  const P = PV.player.position,
    pd = parkFx.pond;
  parkFx.armT = PV.t;
  let dx = P.x - pd.x,
    dz = P.z - pd.z;
  const L = Math.hypot(dx, dz) || 1;
  dx /= L;
  dz /= L;
  const r = 2 + Math.random() * 1.2,
    s = (Math.random() - 0.5) * 2.4,
    tx = pd.x + dx * r - dz * s,
    tz = pd.z + dz * r + dx * s;
  const hand = new THREE.Vector3(0.3, 1.25, 0.35).applyMatrix4(PV.player.matrixWorld);
  for (let i = 0; i < 6; i++) {
    const m = new THREE.Mesh(
      gc('bread', () => new THREE.BoxGeometry(0.07, 0.05, 0.07)),
      M(0xd7a96b, 0.9),
    );
    m.position.copy(hand);
    scene.add(m);
    const ex = tx + (Math.random() - 0.5) * 0.5,
      ez = tz + (Math.random() - 0.5) * 0.5;
    crumbs.push({
      m,
      v: new THREE.Vector3((ex - hand.x) / BREAD_T, (0.06 - hand.y) / BREAD_T + 4.5 * BREAD_T, (ez - hand.z) / BREAD_T),
      life: BREAD_T,
    });
  }
  parkFx.bread.push({ x: tx, z: tz, t: PV.t + BREAD_T, m: null, left: 4 });
  noise(0.08, 1800, 0.05);
}
function quack(P, d) {
  if (Math.hypot(P.x - d.d.position.x, P.z - d.d.position.z) > 28) return;
  const f = 430 + Math.random() * 90;
  tone(f, 0.09, 0, 'sawtooth', 0.05);
  tone(f * 0.8, 0.12, 0.11, 'sawtooth', 0.045);
}
function updateDucks(dt) {
  const pd = parkFx.pond;
  if (!pd) return;
  const P = PV.player.position,
    near = Math.hypot(P.x - pd.x, P.z - pd.z);
  /* lancers de pain */
  if (parkFx.throwN > 0 && PV.t >= parkFx.nextThrow && !PV.driving) {
    parkFx.throwN--;
    parkFx.nextThrow = PV.t + 1.2;
    throwBread();
  }
  const ak = (PV.t - (parkFx.armT || -9)) / 0.55;
  if (ak < 1 && !PV.driving && !PV.pose && !PV.swimming) {
    const arm = PV.player.userData.arms[1];
    arm.rotation.x = ak < 0.35 ? (ak / 0.35) * 0.9 : 0.9 - ((ak - 0.35) / 0.65) * 2.6;
  }
  /* pain qui flotte */
  for (let i = parkFx.bread.length; i--;) {
    const b = parkFx.bread[i];
    if (!b.m && PV.t >= b.t) {
      b.m = new THREE.Group();
      for (let j = 0; j < 5; j++) {
        const c = new THREE.Mesh(
          gc('bread', () => new THREE.BoxGeometry(0.07, 0.05, 0.07)),
          M(0xd7a96b, 0.9),
        );
        c.position.set((Math.random() - 0.5) * 0.4, 0, (Math.random() - 0.5) * 0.4);
        c.rotation.y = Math.random() * 3;
        b.m.add(c);
      }
      b.m.position.set(b.x, 0.07, b.z);
      scene.add(b.m);
      ripple(b.x, b.z, 0.8, 0.04);
    }
    if (b.m) b.m.position.y = 0.07 + Math.sin(PV.t * 2 + b.x) * 0.012;
    if (b.left <= 0) {
      if (b.m) scene.remove(b.m);
      parkFx.bread.splice(i, 1);
    }
  }
  for (const d of parkFx.ducks) {
    const g = d.d,
      dp = g.position;
    let tx,
      tz,
      sp,
      food = null;
    for (const b of parkFx.bread) {
      const dd = Math.hypot(b.x - dp.x, b.z - dp.z);
      if (!food || dd < food.dd) food = { b, dd };
    }
    if (food) {
      tx = food.b.x;
      tz = food.b.z;
      sp = food.dd > 1.2 ? 1.9 : 0.8;
    } else {
      d.a += dt * 0.25 * (3 / d.r);
      tx = d.cx + Math.cos(d.a) * d.r;
      tz = d.cz + Math.sin(d.a) * d.r;
      sp = 0.55;
    }
    /* s'écartent du joueur qui nage dans l'étang */
    let fx = 0,
      fz = 0;
    const pdist = Math.hypot(dp.x - P.x, dp.z - P.z);
    if (near < 4.3 && pdist < 1.8 && PV.inside < 0) {
      fx = ((dp.x - P.x) / (pdist || 1)) * 2.2;
      fz = ((dp.z - P.z) / (pdist || 1)) * 2.2;
      sp = 1.6;
    }
    let ux = tx - dp.x + fx,
      uz = tz - dp.z + fz;
    const ul = Math.hypot(ux, uz);
    const eating = food && food.dd < 0.35 && food.b.m && !fx && !fz;
    const want = eating || ul < 0.05 ? 0 : sp;
    if (ul > 0.001) {
      ux /= ul;
      uz /= ul;
    }
    d.vx += (ux * want - d.vx) * Math.min(1, dt * 3);
    d.vz += (uz * want - d.vz) * Math.min(1, dt * 3);
    dp.x += d.vx * dt;
    dp.z += d.vz * dt;
    /* rester dans l'eau */
    const cr = Math.hypot(dp.x - d.cx, dp.z - d.cz);
    if (cr > 3.6) {
      dp.x = d.cx + ((dp.x - d.cx) / cr) * 3.6;
      dp.z = d.cz + ((dp.z - d.cz) / cr) * 3.6;
    }
    const v = Math.hypot(d.vx, d.vz);
    if (v > 0.08) {
      const yaw = Math.atan2(d.vx, d.vz);
      let da = yaw - g.rotation.y;
      da = Math.atan2(Math.sin(da), Math.cos(da));
      g.rotation.y += da * Math.min(1, dt * 6);
    } else if (eating) {
      const yaw = Math.atan2(food.b.x - dp.x, food.b.z - dp.z);
      let da = yaw - g.rotation.y;
      g.rotation.y += Math.atan2(Math.sin(da), Math.cos(da)) * Math.min(1, dt * 6);
    }
    /* ailes : battent quand le canard se presse */
    const flap = v > 1.2 ? 0.9 + Math.sin(PV.t * 22 + d.r * 5) * 0.8 : 0;
    d.wings[0].rotation.z += (-flap - d.wings[0].rotation.z) * Math.min(1, dt * 10);
    d.wings[1].rotation.z += (flap - d.wings[1].rotation.z) * Math.min(1, dt * 10);
    /* picorer : la tête plonge dans l'eau */
    if (eating) {
      const pk = (PV.t * 2.2 + d.r) % 1;
      d.h.rotation.x = pk < 0.4 ? Math.sin((pk / 0.4) * PI) * 1.1 : 0;
      d.h.position.y = 0.2 - (pk < 0.4 ? Math.sin((pk / 0.4) * PI) * 0.12 : 0);
      if (PV.t - d.peckT > 0.45) {
        d.peckT = PV.t;
        ripple(dp.x + Math.sin(g.rotation.y) * 0.35, dp.z + Math.cos(g.rotation.y) * 0.35, 0.35, 0.04);
        food.b.left -= 0.5;
      }
    } else {
      d.h.rotation.x *= Math.exp(-dt * 8);
      d.h.position.y += (0.2 - d.h.position.y) * Math.min(1, dt * 8);
    }
    /* sillage et coin-coin */
    if (v > 0.4 && PV.t - d.wakeT > 0.5) {
      d.wakeT = PV.t;
      ripple(dp.x, dp.z, 0.45, 0.04);
    }
    if ((food || fx) && PV.t - d.quackT > 1.2 + d.r && Math.random() < dt * 1.5) {
      d.quackT = PV.t;
      quack(P, d);
    }
    g.rotation.x = v > 1.2 ? -0.15 : 0;
    dp.y = 0.1 + Math.sin(PV.t * 2 + d.r) * 0.02;
  }
  /* sauter dans l'étang : gros plouf */
  if (parkFx.wasJump && !PV.jumping && near < 3.9 && PV.inside < 0 && !PV.driving) splash(P, true, 0.06);
  parkFx.wasJump = PV.jumping;
}
