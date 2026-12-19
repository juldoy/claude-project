import * as THREE from 'three';
import { PV } from '../core/state.js';
import { noise, tone } from '../audio.js';
import { SKINS, person, walkAnim } from '../characters.js';
import { PI, scene } from '../core/engine.js';
import { M, T, TM, box, colliders, emit, label, tex } from '../core/textures.js';
import { panel } from './casino.js';
import { spots } from './city.js';
import { buildBaseball, updateBaseball } from './baseball.js';
import { mapLabels } from './zoo.js';
import { setPose, standUp } from '../player/player.js';
import { waveY } from '../player/swim.js';
import { buy, toast } from '../ui/hud.js';
import { closeMenu } from '../ui/menus.js';
import { propPole } from '../world/props.js';

/* ---------- STADE DE BASEBALL « Stade de la Baie » ----------
   À l'est du centre commercial. Le marbre est à l'ouest (côté place), le champ centre à l'est ;
   le champ droit longe la mer : les circuits peuvent tomber à l'eau. Angles θ mesurés depuis +x
   (direction du champ centre), sens (cos θ, sin θ) dans le plan x-z. */
export const STADE = {
  hx: 240, // marbre (monde)
  hz: 12,
  r0: 22, // devant des estrades
  rows: 16,
  fence: 52, // clôture du champ extérieur
  segs: [
    [50, 125],
    [135, 225],
    [235, 310],
  ], // sections d'estrades (degrés) ; tunnels entre elles
  fans: null, // InstancedMesh corps + têtes
  heads: null,
  fanData: null,
  cheerT: 0,
  cheerUntil: 0,
  waveT: -9,
  vendors: [],
  seat: null, // siège du joueur {th,row,seg}
  call: null, // vendeur appelé
  shoutT: 0,
  kayaks: [],
};
export const FOOD = [
  ['hotdog', 'Hot-dog', 4, 'Un hot-dog moutarde-relish!'],
  ['popcorn', 'Pop-corn', 3, 'Pop-corn au beurre!'],
  ['beer', 'Bière', 6, 'Une bière froide!'],
  ['soda', 'Liqueur', 2, 'Une liqueur bien pétillante!'],
];
const RAD = Math.PI / 180;
export const rowY = k => 1.2 + k * 0.55;
export const stPos = (th, r) => [STADE.hx + Math.cos(th) * r, STADE.hz + Math.sin(th) * r];
/* orientation d'un personnage qui regarde vers le marbre */
export const faceHome = th => Math.atan2(-Math.cos(th), -Math.sin(th));
export const nearStade = () => {
  if (PV.inside >= 0) return 0;
  const p = PV.player.position,
    d = Math.hypot(p.x - STADE.hx - 20, p.z - STADE.hz);
  return Math.max(0, 1 - d / 120);
};
export function buildStadium() {
  const cw = PV.curWhere;
  PV.curWhere = -1;
  const { hx, hz, r0, rows } = STADE,
    r1 = r0 + rows;
  const cm = TM(T.concrete(), 'cc');
  /* ----- place, parvis et promenade au bord de l'eau ----- */
  {
    const pave = tex((g, S) => {
      g.fillStyle = '#c9c2b4';
      g.fillRect(0, 0, S, S);
      g.strokeStyle = '#a99f8e';
      g.lineWidth = 3;
      for (let i = 0; i <= S; i += S / 4) {
        g.beginPath();
        g.moveTo(i, 0);
        g.lineTo(i, S);
        g.moveTo(0, i);
        g.lineTo(S, i);
        g.stroke();
      }
    });
    pave.repeat.set(10, 28);
    const pm = new THREE.MeshStandardMaterial({ map: pave, roughness: 0.85 });
    const pl = new THREE.Mesh(new THREE.PlaneGeometry(22, 56), pm);
    pl.rotation.x = -PI / 2;
    pl.position.set(hx - r1 - 11, 0.025, hz);
    pl.receiveShadow = true;
    scene.add(pl);
    /* anneau autour des estrades */
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(r1 - 0.5, r1 + 6, 64, 1, 40 * RAD, 280 * RAD),
      new THREE.MeshStandardMaterial({ color: 0xbdb6a8, roughness: 0.9 }),
    );
    ring.rotation.x = -PI / 2;
    ring.position.set(hx, 0.022, hz);
    ring.receiveShadow = true;
    scene.add(ring);
    /* promenade au bord de la baie */
    const pr = new THREE.Mesh(new THREE.PlaneGeometry(110, 8), pm);
    pr.rotation.x = -PI / 2;
    pr.position.set(hx + 30, 0.024, 55.3);
    pr.receiveShadow = true;
    scene.add(pr);
    for (let x = hx - 24; x <= hx + 84; x += 2.4) box(0.08, 1.1, 0.08, 0x37474f, x, 0, 59.1, { shadow: false });
    box(108.2, 0.08, 0.1, 0x37474f, hx + 30, 1.1, 59.1, { shadow: false });
    for (const x of [hx - 20, hx, hx + 20, hx + 40, hx + 60, hx + 80]) {
      const lp = new THREE.Mesh(new THREE.SphereGeometry(0.3, 12, 8), emit(0xfff3c4));
      propPole(x, 57.8, 4.2, 0x263238, lp);
    }
  }
  /* ----- statues de légendes sur la place ----- */
  {
    const bronze = new THREE.MeshStandardMaterial({ color: 0x8c6239, roughness: 0.35, metalness: 0.65 });
    const sx = hx - r1 - 12;
    [
      [hz - 14, 'batter', 'M. ROY · #24'],
      [hz, 'pitcher', 'L. GAGNON · #7'],
      [hz + 14, 'cheer', 'J. TREMBLAY · #11'],
    ].forEach(([z, pose, nm]) => {
      box(2.6, 1.8, 2.6, 0, sx, 0, z, { mat: cm, ts: 2, col: true });
      box(2.9, 0.2, 2.9, 0x9e9e9e, sx, 1.8, z, {});
      const g = person(0, 0, 0, 0, false, { hat: 'cap', plain: true, top: 'long', build: 'fit', h: 1 });
      g.traverse(o => {
        if (o.isMesh) o.material = bronze;
      });
      g.scale.setScalar(1.7);
      g.position.set(sx, 2, z);
      g.rotation.y = PI / 2;
      const { arms, legs } = g.userData;
      if (pose === 'batter') {
        arms[0].rotation.set(-1.9, 0, 0.3);
        arms[1].rotation.set(-1.9, 0, -0.3);
        const bat = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.06, 0.9, 10), bronze);
        bat.position.set(0, -0.55, 0.15);
        bat.rotation.x = 0.4;
        arms[1].add(bat);
        legs[0].rotation.x = -0.25;
        legs[1].rotation.x = 0.2;
      } else if (pose === 'pitcher') {
        arms[1].rotation.set(-2.6, 0, 0);
        arms[0].rotation.set(-0.9, 0, 0.4);
        legs[0].rotation.x = -1.2;
      } else {
        arms[0].rotation.set(-PI, 0, 0.35);
        arms[1].rotation.set(-PI, 0, -0.35);
      }
      const pq = label(nm, '#3e2723', '#ffd54f', 2.4, 0.6, scene);
      pq.position.set(sx - 1.32, 0.95, z);
      pq.rotation.y = -PI / 2;
    });
    /* drapeaux */
    [
      [hz - 24, '#0e6e74'],
      [hz - 7, '#ffffff'],
      [hz + 7, '#ffffff'],
      [hz + 24, '#7b1e2b'],
    ].forEach(([z, c]) => {
      box(0.14, 11, 0.14, 0xcfd8dc, sx + 5, 0, z, { col: true });
      const f = label(
        c === '#ffffff' ? 'PETITEVILLE' : 'BASEBALL',
        c,
        c === '#ffffff' ? '#0e6e74' : '#ffffff',
        3.2,
        1.7,
      );
      f.position.set(sx + 5, 9.9, z + 1.65);
      f.rotation.y = -PI / 2;
    });
    /* billetterie (guichet) */
    box(3, 2.6, 2, 0x0e6e74, hx - r1 - 3, 0, hz + 22, { col: true });
    box(3.4, 0.25, 2.6, 0xffffff, hx - r1 - 3, 2.6, hz + 22, {});
    const bl = label('BILLETS', '#0e6e74', '#ffffff', 2.6, 0.6, scene);
    bl.position.set(hx - r1 - 4.52, 2.2, hz + 22);
    bl.rotation.y = -PI / 2;
    spots.push({
      x: hx - r1 - 5.6,
      z: hz + 22,
      r: 1.6,
      where: -1,
      label: 'Billet VIP derrière le marbre (10 $)',
      act: () => {
        if (PV.money < 10) return toast('Le billet VIP coûte 10 $.');
        buy(10, 'Billet VIP! Bonne partie!');
        sitStade(180 * RAD, 2, [hx - r1 - 5.6, hz + 22]);
      },
    });
  }
  /* ----- estrades : profil en escalier tourné autour du marbre ----- */
  {
    const prof = [new THREE.Vector2(r0, 0), new THREE.Vector2(r0, rowY(0))];
    for (let k = 0; k < rows; k++) {
      prof.push(new THREE.Vector2(r0 + k + 1, rowY(k)));
      if (k < rows - 1) prof.push(new THREE.Vector2(r0 + k + 1, rowY(k + 1)));
    }
    const top = rowY(rows - 1);
    prof.push(new THREE.Vector2(r1, top + 1.1), new THREE.Vector2(r1 + 0.5, top + 1.1), new THREE.Vector2(r1 + 0.5, 0));
    const sm = new THREE.MeshStandardMaterial({ color: 0xb0aaa0, roughness: 0.9, flatShading: true, side: 2 });
    const capS = new THREE.Shape(prof.map(v => new THREE.Vector2(v.x, v.y)));
    capS.lineTo(r0, 0);
    const capG = new THREE.ShapeGeometry(capS);
    for (const [a, b] of STADE.segs) {
      const n = Math.ceil((b - a) / 3);
      const m = new THREE.Mesh(new THREE.LatheGeometry(prof, n, PI / 2 - b * RAD, (b - a) * RAD), sm);
      m.position.set(hx, 0, hz);
      m.castShadow = m.receiveShadow = true;
      scene.add(m);
      for (const th of [a, b]) {
        const c = new THREE.Mesh(capG, sm);
        c.position.set(hx, 0, hz);
        c.rotation.y = -th * RAD;
        scene.add(c);
      }
      /* collisions (non sautables) */
      for (let t = a; t < b; t += 4) {
        const t2 = Math.min(b, t + 4);
        for (const [ra, rb] of [
          [r0, r0 + 8],
          [r0 + 8, r1 + 0.6],
        ]) {
          const xs = [],
            zs = [];
          for (const th of [t, t2, (t + t2) / 2])
            for (const r of [ra, rb]) {
              const [x, z] = stPos(th * RAD, r);
              xs.push(x);
              zs.push(z);
            }
          colliders.push({
            x0: Math.min(...xs),
            x1: Math.max(...xs),
            z0: Math.min(...zs),
            z1: Math.max(...zs),
            h: 99,
          });
        }
      }
    }
    /* toit au-dessus des rangées du haut derrière le marbre */
    const roof = new THREE.Mesh(
      new THREE.LatheGeometry(
        [new THREE.Vector2(r1 - 7, top + 5.2), new THREE.Vector2(r1 + 0.8, top + 6)],
        40,
        PI / 2 - 215 * RAD,
        70 * RAD,
      ),
      new THREE.MeshStandardMaterial({ color: 0x0e6e74, roughness: 0.6, side: 2 }),
    );
    roof.position.set(hx, 0, hz);
    roof.castShadow = true;
    scene.add(roof);
    for (let th = 145; th <= 215; th += 10) {
      const [x, z] = stPos(th * RAD, r1 + 0.2);
      box(0.3, 6, 0.3, 0xeceff1, x, top + 0.1, z, { shadow: false });
    }
    /* filet protecteur derrière le marbre */
    const net = new THREE.Mesh(
      new THREE.LatheGeometry(
        [new THREE.Vector2(r0 - 0.3, 0), new THREE.Vector2(r0 - 0.3, 7)],
        20,
        PI / 2 - 205 * RAD,
        50 * RAD,
      ),
      new THREE.MeshBasicMaterial({ color: 0x222222, transparent: true, opacity: 0.18, side: 2, depthWrite: false }),
    );
    net.position.set(hx, 0, hz);
    scene.add(net);
    /* façade : arches et grande enseigne côté place */
    for (let th = 140; th <= 220; th += 5) {
      if (Math.abs(th - 130) < 6 || Math.abs(th - 230) < 6) continue;
      const [x, z] = stPos(th * RAD, r1 + 0.56);
      const ar = box(2.2, 4.2, 0.12, 0x263238, x, 0, z, { shadow: false });
      ar.rotation.y = PI / 2 - th * RAD;
      const [x2, z2] = stPos(th * RAD, r1 + 0.57);
      const wn = box(1.6, 1.4, 0.1, 0x90caf9, x2, 5.6, z2, { shadow: false });
      wn.rotation.y = PI / 2 - th * RAD;
    }
    const sg = new THREE.Group();
    sg.position.set(hx - r1 - 0.8, top + 2.4, hz);
    sg.rotation.y = -PI / 2;
    scene.add(sg);
    label('STADE DE LA BAIE', '#0e6e74', '#ffffff', 16, 3.2, sg);
    /* tunnels d'accès (vomitoires) */
    for (const th of [130, 230]) {
      const [x, z] = stPos(th * RAD, r1 + 1.2);
      const g = new THREE.Group();
      g.position.set(x, 3.6, z);
      g.rotation.y = PI / 2 - th * RAD;
      scene.add(g);
      label('PORTE ' + (th === 130 ? 'A' : 'B'), '#263238', '#ffd54f', 3.4, 0.9, g);
      spots.push({
        x: stPos(th * RAD, r1 + 2)[0],
        z: stPos(th * RAD, r1 + 2)[1],
        r: 1.8,
        where: -1,
        label: "S'asseoir dans les estrades",
        act: () => sitStade((th === 130 ? 140 : 220) * RAD, 4, stPos(th * RAD, r1 + 2)),
      });
      spots.push({
        x: stPos(th * RAD, r0 - 1.2)[0],
        z: stPos(th * RAD, r0 - 1.2)[1],
        r: 1.6,
        where: -1,
        label: "S'asseoir dans les estrades",
        act: () => sitStade((th === 130 ? 140 : 220) * RAD, 4, stPos(th * RAD, r0 - 1.2)),
      });
    }
  }
  /* ----- sièges et spectateurs (instanciés pour la performance) ----- */
  {
    const seats = [];
    for (const [a, b] of STADE.segs)
      for (let k = 0; k < rows; k++) {
        const r = r0 + k + 0.6,
          step = 0.78 / r;
        for (let th = a * RAD + step; th < b * RAD - step * 0.5; th += step) seats.push([th, k, r]);
      }
    const dm = new THREE.Object3D(),
      sg = new THREE.BoxGeometry(0.55, 0.42, 0.5);
    const si = new THREE.InstancedMesh(sg, M(0x1a3a6b, 0.6), seats.length);
    seats.forEach(([th, k, r], i) => {
      const [x, z] = stPos(th, r);
      dm.position.set(x, rowY(k) + 0.21, z);
      dm.rotation.set(0, faceHome(th), 0);
      dm.updateMatrix();
      si.setMatrixAt(i, dm.matrix);
    });
    si.receiveShadow = true;
    scene.add(si);
    /* spectateurs : on laisse libres les sièges du joueur */
    const free = [
      [140, 4],
      [220, 4],
      [180, 2],
    ];
    const fans = seats.filter(
      ([th, k], i) =>
        (i * 7919) % 100 < 58 && !free.some(([a, kk]) => kk === k && Math.abs(th - a * RAD) * (r0 + k) < 1.6),
    );
    const n = fans.length;
    const body = new THREE.InstancedMesh(new THREE.BoxGeometry(0.46, 0.62, 0.3), M(0xffffff, 0.8), n);
    const head = new THREE.InstancedMesh(new THREE.SphereGeometry(0.15, 8, 6), M(0xffffff, 0.7), n);
    const shirts = [0x0e6e74, 0xffffff, 0x0e6e74, 0xe53935, 0xfdd835, 0x1e88e5, 0x212121, 0x7b1e2b, 0x43a047, 0xff7043];
    const col = new THREE.Color(),
      data = new Float32Array(n * 5);
    fans.forEach(([th, k, r], i) => {
      data.set([...stPos(th, r - 0.05), rowY(k), faceHome(th), th], i * 5);
      body.setColorAt(i, col.setHex(shirts[(i * 37) % shirts.length]));
      head.setColorAt(i, col.setHex(SKINS[(i * 13) % 5]));
    });
    STADE.fans = body;
    STADE.heads = head;
    STADE.fanData = data;
    scene.add(body, head);
    placeFans(0);
  }
  /* ----- vendeurs dans les estrades ----- */
  [
    [1, 7],
    [0, 9],
    [2, 9],
  ].forEach(([seg, row], k) => {
    const g = person(0xff8f00, 0xf4f4f4, SKINS[(k * 2 + 1) % 5], 0x3b2a1a, k === 1, {
      hat: 'cap',
      hatC: 0xc62828,
      plain: true,
      top: 't',
    });
    const tray = new THREE.Group();
    box(0.7, 0.28, 0.42, 0xf5f5f5, 0, 0, 0, { parent: tray });
    for (let i = 0; i < 3; i++) box(0.14, 0.06, 0.32, 0xe0a960, -0.2 + i * 0.2, 0.28, 0, { parent: tray });
    box(0.03, 0.55, 0.03, 0x9e9e9e, -0.3, 0.28, 0.18, { parent: tray, shadow: false });
    tray.position.set(0, 0.92, 0.36);
    g.add(tray);
    const [a, b] = STADE.segs[seg];
    STADE.vendors.push({ g, seg, row, th: ((a + b) / 2) * RAD, dir: k % 2 ? 1 : -1, sp: 0.9 + k * 0.15, a, b });
  });
  /* ----- kiosques de bouffe (comptoirs) sur le parvis ----- */
  for (const [th, nm] of [
    [158, 'HOT-DOGS · POP-CORN'],
    [202, 'BIÈRE · LIQUEURS'],
    [118, 'CASSE-CROÛTE'],
    [242, 'CASSE-CROÛTE'],
  ]) {
    const [x, z] = stPos(th * RAD, r1 + 2);
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    g.rotation.y = PI / 2 - th * RAD;
    scene.add(g);
    const P = { parent: g };
    box(4.6, 1.1, 1.4, 0xffffff, 0, 0, 0, P);
    box(4.8, 0.1, 1.6, 0x8d6e63, 0, 1.1, 0, P);
    box(4.6, 3.4, 0.2, 0xc62828, 0, 0, -0.9, P);
    const aw = new THREE.Mesh(
      new THREE.BoxGeometry(5, 0.12, 2),
      TM(T.stripes('#c62828', '#ffffff'), 'stAw', { roughness: 0.8 }),
    );
    aw.position.set(0, 3.1, 0.2);
    aw.rotation.x = 0.25;
    g.add(aw);
    const l = label(nm, '#c62828', '#ffffff', 4.2, 0.8, g);
    l.position.set(0, 2.45, -0.78);
    const cook = person(0xffffff, 0x263238, SKINS[th % 5], 0x111111, th % 2 === 1, { plain: true, top: 't' });
    cook.position.set(0.6, 0, -0.5);
    g.add(cook);
    for (let i = 0; i < 3; i++) box(0.25, 0.3, 0.25, [0xfdd835, 0xd32f2f, 0x4caf50][i], -1.6 + i * 0.4, 1.2, 0.2, P);
    const n = Math.cos(th * RAD),
      s = Math.sin(th * RAD);
    colliders.push({ x0: x - 2.6, x1: x + 2.6, z0: z - 1.4, z1: z + 1.4 });
    spots.push({
      x: x + n * 2.4,
      z: z + s * 2.4,
      r: 1.6,
      where: -1,
      label: 'Commander au casse-croûte',
      act: foodMenu,
    });
  }
  /* ----- tours d'éclairage ----- */
  for (const th of [56, 140, 220, 304]) {
    const [x, z] = stPos(th * RAD, r1 + 2.4);
    box(0.7, 30, 0.7, 0x90a4ae, x, 0, z, { col: true });
    const g = new THREE.Group();
    g.position.set(x, 30, z);
    g.rotation.y = faceHome(th) + PI;
    scene.add(g);
    box(6, 3.4, 0.5, 0x455a64, 0, 0, 0, { parent: g });
    for (let i = 0; i < 4; i++)
      for (let j = 0; j < 2; j++) {
        const lp = new THREE.Mesh(new THREE.CircleGeometry(0.55, 12), emit(0xfffde7));
        lp.position.set(-2.1 + i * 1.4, 0.9 + j * 1.6, -0.27);
        lp.rotation.y = PI;
        g.add(lp);
      }
  }
  /* ----- kayaks dans la baie (attendent les balles de circuit) ----- */
  for (let k = 0; k < 4; k++) {
    const g = new THREE.Group();
    const hull = new THREE.Mesh(
      new THREE.SphereGeometry(1, 12, 6),
      M([0xffeb3b, 0xff5722, 0x26c6da, 0x8bc34a][k], 0.5),
    );
    hull.scale.set(0.35, 0.18, 1.6);
    g.add(hull);
    const pp = person(0x1e88e5, 0x263238, SKINS[k % 5], 0x3b2a1a, k % 2 === 1, { plain: true, top: 'tank' });
    pp.position.set(0, -0.45, 0);
    pp.userData.legs.forEach(l => (l.rotation.x = -PI / 2));
    pp.userData.arms[1].rotation.x = -1.6;
    pp.userData.arms[0].rotation.x = -1.6;
    const net = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.02, 6, 12), M(0x212121));
    net.position.set(0, -0.75, 0.2);
    pp.userData.arms[1].add(net);
    g.add(pp);
    scene.add(g);
    STADE.kayaks.push({ g, x: hx + 30 + k * 9, z: 66 + (k % 2) * 6, ph: k * 1.7 });
  }
  updateVendors(0);
  buildBaseball();
  mapLabels.push({ n: 'Stade de la Baie', door: { x: hx - r1 - 6, z: hz } });
  PV.curWhere = cw;
}
/* positionne les spectateurs : assis, debout (vague) ou sautant (acclamations) */
export function placeFans(dt) {
  const { fans, heads, fanData: D } = STADE;
  if (!fans) return;
  const m = new THREE.Matrix4(),
    q = new THREE.Quaternion(),
    up = new THREE.Vector3(0, 1, 0),
    v = new THREE.Vector3(),
    one = new THREE.Vector3(1, 1, 1);
  const cheer = PV.t < STADE.cheerUntil ? STADE.cheerT : 0,
    wave = PV.t - STADE.waveT < 9 ? ((PV.t - STADE.waveT) / 9) * 2 * PI + 50 * RAD : -9;
  void dt;
  for (let i = 0; i < fans.count; i++) {
    const x = D[i * 5],
      z = D[i * 5 + 1],
      y = D[i * 5 + 2],
      ry = D[i * 5 + 3],
      th = D[i * 5 + 4];
    let lift = 0;
    if (cheer) lift = Math.max(0, Math.sin(PV.t * 9 + i * 1.7)) * 0.35 * cheer + 0.25 * cheer;
    if (wave > 0 && Math.abs(th - wave) < 0.18) lift = Math.max(lift, 0.55);
    q.setFromAxisAngle(up, ry);
    m.compose(v.set(x, y + 0.75 + lift, z), q, one);
    fans.setMatrixAt(i, m);
    m.compose(v.set(x, y + 1.22 + lift, z), q, one);
    heads.setMatrixAt(i, m);
  }
  fans.instanceMatrix.needsUpdate = true;
  heads.instanceMatrix.needsUpdate = true;
}
/* la foule réagit (intensité 0..1, durée en s) */
export function cheer(k, dur = 3) {
  STADE.cheerT = k;
  STADE.cheerUntil = PV.t + dur;
  const v = nearStade();
  if (v > 0.05) {
    noise(dur * 0.6, 700, 0.1 * k * v);
    noise(dur * 0.5, 1400, 0.06 * k * v, 0.2);
  }
}
export function startWave() {
  STADE.waveT = PV.t;
}
/* petit air d'orgue « Charge! » entre les manches */
export function organCharge() {
  const v = nearStade();
  if (v < 0.05) return;
  [392, 523, 659, 784, 0, 659, 784].forEach((f, i) => {
    if (f) tone(f, i === 6 ? 0.6 : 0.18, i * 0.2, 'square', 0.05 * v);
  });
}
export function foodMenu() {
  panel(
    'Casse-croûte du stade',
    '<div class="gbtns">' +
      FOOD.map(([k, n, c]) => `<button data-a="${k}"><b>${n}</b> · ${c} $</button>`).join('') +
      '</div>',
    k => {
      const f = FOOD.find(f => f[0] === k);
      if (!f) return;
      closeMenu();
      buy(f[2], f[3], f[0]);
    },
  );
}
/* s'asseoir dans les estrades : caméra vers le terrain */
export function sitStade(th, row, back) {
  const seg = STADE.segs.findIndex(([a, b]) => th >= a * RAD && th <= b * RAD);
  const r = STADE.r0 + row + 0.6,
    [x, z] = stPos(th, r);
  setPose('sit', x, z, faceHome(th), 'stade', back, rowY(row) + 0.45);
  STADE.seat = { th, row, seg };
  const fx = STADE.hx + 14,
    fz = STADE.hz;
  PV.CAMFN = () => {
    const p = PV.player.position,
      dx = fx - p.x,
      dz = fz - p.z,
      d = Math.hypot(dx, dz);
    return {
      p: new THREE.Vector3(p.x - (dx / d) * 2.2, rowY(row) + 4.6, p.z - (dz / d) * 2.2),
      l: new THREE.Vector3(fx, 0, fz),
    };
  };
  toast('Bonne partie! Le vendeur passe dans les estrades.');
}
export function leaveSeat() {
  STADE.seat = null;
  STADE.call = null;
  PV.CAMFN = null;
  PV.camYaw = PV.face;
}
export function seatMenu() {
  panel(
    'Dans les estrades',
    '<div class="gbtns"><button data-a="v"><b>Appeler le vendeur</b></button>' +
      '<button data-a="w"><b>Partir la vague</b></button><button data-a="s"><b>Se lever</b></button></div>',
    a => {
      closeMenu();
      if (a === 'v') {
        const v = STADE.vendors.find(v => v.seg === (STADE.seat && STADE.seat.seg)) || STADE.vendors[0];
        STADE.call = v;
        toast('« Hé! Vendeur! »');
      } else if (a === 'w') {
        startWave();
        cheer(0.6, 2);
        toast('La vague fait le tour du stade!');
      } else standUp();
    },
  );
}
export function updateStadium(dt) {
  updateBaseball(dt);
  if (STADE.seat && !(PV.pose && PV.pose.extra === 'stade')) leaveSeat();
  const p = PV.player.position,
    far = Math.hypot(p.x - STADE.hx - 20, p.z - STADE.hz) > 220 || PV.inside >= 0;
  if (far) return;
  if (PV.t < STADE.cheerUntil + 0.5 || PV.t - STADE.waveT < 9.5) placeFans(dt);
  updateVendors(dt);
}
/* vendeurs et kayaks (aussi appelé au build : sinon ils restent à l'origine, au milieu de la rue) */
export function updateVendors(dt) {
  for (const v of STADE.vendors) {
    const r = STADE.r0 + v.row + 0.18;
    let moving = true;
    if (STADE.call === v && STADE.seat) {
      const goal = STADE.seat.th,
        d = goal - v.th;
      if (Math.abs(d) * r < 0.9) {
        moving = false;
        STADE.call = null;
        foodMenu();
        toast('Vendeur : « Qu’est-ce que je te sers? »');
      } else v.dir = Math.sign(d);
      v.th += (v.dir * v.sp * 1.8 * dt) / r;
    } else {
      v.th += (v.dir * v.sp * dt) / r;
      if (v.th > v.b * RAD - 0.03) v.dir = -1;
      if (v.th < v.a * RAD + 0.03) v.dir = 1;
    }
    v.th = Math.max(v.a * RAD + 0.02, Math.min(v.b * RAD - 0.02, v.th));
    const [x, z] = stPos(v.th, r);
    v.g.position.set(x, rowY(v.row), z);
    v.g.rotation.y = faceHome(v.th) + (v.dir > 0 ? PI / 2 : -PI / 2);
    if (moving) walkAnim(v.g, PV.t * 6 + v.row, 0.4);
  }
  if (STADE.seat && PV.t > STADE.shoutT) {
    STADE.shoutT = PV.t + 14;
    toast(
      ['Vendeur : « Hot-dogs! Pop-corn! »', 'Vendeur : « Bière froide! Liqueurs! »', 'Vendeur : « Pop-corn chaud! »'][
        Math.floor(PV.t) % 3
      ],
    );
  }
  for (const k of STADE.kayaks) {
    k.g.position.set(k.x + Math.sin(PV.t * 0.2 + k.ph) * 3, waveY(k.x, k.z) - 0.05, k.z);
    k.g.rotation.y = Math.sin(PV.t * 0.3 + k.ph) * 0.8;
    k.g.rotation.z = Math.sin(PV.t * 1.3 + k.ph) * 0.06;
  }
}
