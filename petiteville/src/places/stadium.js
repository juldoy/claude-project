import * as THREE from 'three';
import { PV } from '../core/state.js';
import { noise, tone } from '../audio.js';
import { SKINS, person, walkAnim } from '../characters.js';
import { PI, camera, scene } from '../core/engine.js';
import { M, T, TM, box, colliders, emit, label, tex } from '../core/textures.js';
import { panel } from './casino.js';
import { spots } from './city.js';
import { BSB, buildBaseball, updateBaseball } from './baseball.js';
import { mapLabels } from './zoo.js';
import { carCircles } from '../physics.js';
import { setPose, standUp } from '../player/player.js';
import { waveY } from '../player/swim.js';
import { buy, toast } from '../ui/hud.js';
import { closeMenu } from '../ui/menus.js';
import { propPole } from '../world/props.js';

/* ---------- STADE DE BASEBALL « Stade de la Baie » ----------
   À l'est du centre commercial. Le marbre est au nord (côté place), le champ centre au sud :
   tout le champ extérieur fait face à la mer, les longs circuits tombent dans la baie.
   Repère LOCAL du terrain : marbre en (0,0), u vers le champ centre, v vers le champ droit.
   Angles θ locaux mesurés depuis +u, direction (cos θ, sin θ). L2W() passe au repère du monde ;
   les éléments fixes sont dans STADE.grp, un groupe placé au marbre et tourné de STADE.rot. */
export const STADE = {
  hx: 240, // marbre (monde)
  hz: -4,
  rot: -Math.PI / 2, // u → +z monde (vers la mer), v → −x monde
  r0: 22, // devant des estrades
  rows: 16,
  fence: 52, // clôture du champ extérieur
  segs: [
    [50, 145],
    [155, 205],
    [215, 310],
  ], // sections d'estrades (degrés) ; portes A (150°) et B (210°) entre elles
  gates: [
    [150, 'A'],
    [210, 'B'],
  ],
  grp: null,
  fans: null, // InstancedMesh corps + têtes
  heads: null,
  fanData: null,
  cheerT: 0,
  cheerUntil: 0,
  waveT: -9,
  vendors: [],
  seat: null, // siège du joueur {th,row,seg}
  view: 0, // vue assis : index dans VIEWS
  lookYaw: 0, // regard assis (joystick / glisser) : décalage horizontal et vertical
  lookPitch: 0,
  lastYaw: 0,
  call: null, // vendeur appelé
  shoutT: 0,
  kayaks: [],
  crowd: [], // gens sur la place
  statues: [], // socles des statues [x, z] (2,6 m) : la foule les contourne
};
export const FOOD = [
  ['hotdog', 'Hot-dog', 4, 'Un hot-dog moutarde-relish!'],
  ['popcorn', 'Pop-corn', 3, 'Pop-corn au beurre!'],
  ['beer', 'Bière', 6, 'Une bière froide!'],
  ['soda', 'Liqueur', 2, 'Une liqueur bien pétillante!'],
];
const RAD = Math.PI / 180;
export const rowY = k => 1.2 + k * 0.55;
/* repère local du terrain → monde */
export const L2W = (u, v) => [STADE.hx - v, STADE.hz + u];
export const lp = (th, r) => [Math.cos(th) * r, Math.sin(th) * r];
export const stPos = (th, r) => L2W(Math.cos(th) * r, Math.sin(th) * r);
/* forme des estrades (comme un vrai stade) : près du marbre (10 m) et parallèles aux lignes des fausses balles
   (10 m de la ligne), au lieu d'un grand cercle de 22 m. rIn(θ) = rayon du devant des estrades ;
   stOff(θ) = décalage radial appliqué à tout ce qui appartient aux estrades (rangées, murs, portes, kiosques…). */
export const rIn = th => {
  let a = Math.abs(Math.atan2(Math.sin(th), Math.cos(th))); // 0 = champ centre, π = derrière le marbre
  if (a <= PI / 4 + 0.01) return STADE.r0;
  if (a >= (3 * PI) / 4) return 10; // derrière le marbre : arc à 10 m
  return Math.max(10, Math.min(STADE.r0, 10 / Math.sin(a - PI / 4)));
};
export const stOff = th => rIn(th) - STADE.r0;
export const wlp = (th, r) => lp(th, r + stOff(th));
export const wPos = (th, r) => stPos(th, r + stOff(th));
/* déforme une géométrie du repère du terrain (x = u, z = v) : chaque sommet recule de stOff(θ) */
function warpGeo(g) {
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      z = p.getZ(i),
      r = Math.hypot(x, z);
    if (r < 1e-6) continue;
    const th = Math.atan2(z, x),
      k = (r + stOff(th)) / r;
    p.setX(i, x * k);
    p.setZ(i, z * k);
  }
  p.needsUpdate = true;
  g.computeVertexNormals();
  return g;
}
/* orientation (monde) d'un personnage qui regarde vers le marbre */
export const faceHome = th => Math.atan2(-Math.cos(th), -Math.sin(th)) + STADE.rot;
export const nearStade = () => {
  if (PV.inside >= 0) return 0;
  const p = PV.player.position,
    [cx, cz] = L2W(20, 0);
  return Math.max(0, 1 - Math.hypot(p.x - cx, p.z - cz) / 120);
};
/* collision non sautable d'une petite case polaire [t0,t1]×[ra,rb] (la boîte englobante déborde peu) */
function polarCol(t0, t1, ra, rb) {
  const xs = [],
    zs = [];
  for (const th of [t0, t1])
    for (const r of [ra, rb]) {
      const [x, z] = wPos(th, r);
      xs.push(x);
      zs.push(z);
    }
  colliders.push({ x0: Math.min(...xs), x1: Math.max(...xs), z0: Math.min(...zs), z1: Math.max(...zs), h: 99 });
}
export function buildStadium() {
  const cw = PV.curWhere;
  PV.curWhere = -1;
  const { hx, hz, r0, rows } = STADE,
    r1 = r0 + rows,
    top = rowY(rows - 1);
  const G = new THREE.Group();
  G.position.set(hx, 0, hz);
  G.rotation.y = STADE.rot;
  scene.add(G);
  STADE.grp = G;
  const P0 = { parent: G };
  const cm = TM(T.concrete(), 'cc');
  /* ----- place, allée depuis la rue et promenade au bord de l'eau ----- */
  {
    const draw = (g, S) => {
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
    };
    const flat = (w, d, x, z, y) => {
      const t = tex(draw);
      t.repeat.set(w / 4, d / 4);
      const m = new THREE.Mesh(
        new THREE.PlaneGeometry(w, d),
        new THREE.MeshStandardMaterial({ map: t, roughness: 0.85 }),
      );
      m.rotation.x = -PI / 2;
      m.position.set(x, y, z);
      m.receiveShadow = true;
      scene.add(m);
    };
    flat(104, 28, hx, hz - r1 - 17, 0.025); // place
    flat(16, 8, 189, 0, 0.024); // prolongement de la rue
    flat(8, 76, 193, -34, 0.026); // allée vers la place
    flat(122, 8.5, hx, 54.8, 0.024); // promenade
    /* anneau autour des estrades (RingGeometry couchée : angle α ↔ θ = −α) */
    const ring = new THREE.Mesh(
      warpGeo(new THREE.RingGeometry(r1 - 0.5, r1 + 6, 64, 2, -320 * RAD, 280 * RAD).rotateX(-PI / 2)),
      new THREE.MeshStandardMaterial({ color: 0xbdb6a8, roughness: 0.9 }),
    );
    ring.position.y = 0.022;
    ring.receiveShadow = true;
    G.add(ring);
    for (let x = hx - 59; x <= hx + 59; x += 2.4) box(0.08, 1.1, 0.08, 0x37474f, x, 0, 59.1, { shadow: false });
    box(118.2, 0.08, 0.1, 0x37474f, hx, 1.1, 59.1, { shadow: false });
    /* garde-corps solide (Jul : on le traversait) ; h 1,5 > saut max (~1,24 m) : on ne l'enjambe pas */
    colliders.push({ x0: hx - 59.1, x1: hx + 59.1, z0: 59.0, z1: 59.2, h: 1.5 });
    for (const x of [hx - 50, hx - 25, hx, hx + 25, hx + 50]) {
      const lm = new THREE.Mesh(new THREE.SphereGeometry(0.3, 12, 8), emit(0xfff3c4));
      propPole(x, 57.8, 4.2, 0x263238, lm);
    }
    for (const z of [-62, -34, -6]) {
      const lm = new THREE.Mesh(new THREE.SphereGeometry(0.3, 12, 8), emit(0xfff3c4));
      propPole(188.4, z, 4.2, 0x263238, lm);
    }
  }
  /* ----- statues de légendes sur la place ----- */
  const sz = hz - r1 - 19;
  {
    const bronze = new THREE.MeshStandardMaterial({ color: 0x8c6239, roughness: 0.35, metalness: 0.65 });
    [
      [hx - 16, 'batter', 'M. ROY · #24'],
      [hx, 'pitcher', 'L. GAGNON · #7'],
      [hx + 16, 'cheer', 'J. TREMBLAY · #11'],
    ].forEach(([x, pose, nm]) => {
      STADE.statues.push([x, sz]);
      box(2.6, 1.8, 2.6, 0, x, 0, sz, { mat: cm, ts: 2, col: true });
      box(2.9, 0.2, 2.9, 0x9e9e9e, x, 1.8, sz, {});
      const g = person(0, 0, 0, 0, false, { hat: 'cap', plain: true, top: 'long', build: 'fit', h: 1 });
      g.traverse(o => {
        if (o.isMesh) o.material = bronze;
      });
      g.scale.setScalar(1.7);
      g.position.set(x, 2, sz);
      g.rotation.y = PI;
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
      const pg = new THREE.Group();
      pg.position.set(x, 0.95, sz - 1.32);
      pg.rotation.y = PI;
      scene.add(pg);
      label(nm, '#3e2723', '#ffd54f', 2.4, 0.6, pg);
    });
    /* drapeaux */
    [
      [hx - 32, '#0e6e74', 'BASEBALL'],
      [hx - 8, '#ffffff', 'PETITEVILLE'],
      [hx + 8, '#ffffff', 'PETITEVILLE'],
      [hx + 32, '#7b1e2b', 'BASEBALL'],
    ].forEach(([x, c, t]) => {
      box(0.14, 11, 0.14, 0xcfd8dc, x, 0, sz - 6, { col: true });
      const fg = new THREE.Group();
      fg.position.set(x - 1.65, 9.9, sz - 6);
      fg.rotation.y = PI;
      scene.add(fg);
      label(t, c, c === '#ffffff' ? '#0e6e74' : '#ffffff', 3.2, 1.7, fg);
    });
    /* billetterie (guichet) */
    const bx = hx + 42,
      bz = hz - r1 - 12;
    box(3, 2.6, 2, 0x0e6e74, bx, 0, bz, { col: true });
    box(3.4, 0.25, 2.6, 0xffffff, bx, 2.6, bz, {});
    const bg = new THREE.Group();
    bg.position.set(bx, 2.2, bz - 1.02);
    bg.rotation.y = PI;
    scene.add(bg);
    label('BILLETS', '#0e6e74', '#ffffff', 2.6, 0.6, bg);
    spots.push({
      x: bx,
      z: bz - 2.4,
      r: 1.8,
      where: -1,
      label: 'Billet VIP derrière le marbre (10 $)',
      act: () => {
        if (PV.money < 10) return toast('Le billet VIP coûte 10 $.');
        buy(10, 'Billet VIP! Bonne partie!');
        sitStade(180 * RAD, 2, [bx, bz - 2.4]);
      },
    });
  }
  /* ----- estrades : profil en escalier tourné autour du marbre (repère local) ----- */
  {
    const prof = [new THREE.Vector2(r0, 0), new THREE.Vector2(r0, rowY(0))];
    for (let k = 0; k < rows; k++) {
      prof.push(new THREE.Vector2(r0 + k + 1, rowY(k)));
      if (k < rows - 1) prof.push(new THREE.Vector2(r0 + k + 1, rowY(k + 1)));
    }
    prof.push(new THREE.Vector2(r1, top + 1.1), new THREE.Vector2(r1 + 0.5, top + 1.1), new THREE.Vector2(r1 + 0.5, 0));
    const sm = new THREE.MeshStandardMaterial({ color: 0xbdb7ad, roughness: 0.9, flatShading: true, side: 2 });
    const capS = new THREE.Shape(prof.map(v => new THREE.Vector2(v.x, v.y)));
    capS.lineTo(r0, 0);
    const capG = new THREE.ShapeGeometry(capS);
    for (const [a, b] of STADE.segs) {
      const n = Math.ceil((b - a) / 3);
      /* LatheGeometry : point (sin φ·r, cos φ·r) → θ = 90° − φ */
      const m = new THREE.Mesh(warpGeo(new THREE.LatheGeometry(prof, n * 2, PI / 2 - b * RAD, (b - a) * RAD)), sm);
      m.castShadow = m.receiveShadow = true;
      G.add(m);
      for (const th of [a, b]) {
        const c = new THREE.Mesh(warpGeo(capG.clone().rotateY(-th * RAD)), sm);
        G.add(c);
      }
      /* collisions : muret avant, mur arrière et côtés des portes (le dedans des gradins est fermé) */
      const A = a * RAD,
        Bq = b * RAD;
      for (const [ra, rb] of [
        [r0 - 0.3, r0 + 1.2],
        [r1 - 0.8, r1 + 0.6],
      ]) {
        const st = 1.8 / ra;
        for (let t = A; t < Bq - 1e-6; t += st) polarCol(t, Math.min(Bq, t + st), ra, rb);
      }
      for (const [t, s] of [
        [A, 1],
        [Bq, -1],
      ])
        for (let r = r0; r < r1 + 0.6; r += 1.8) {
          const w = 0.9 / r;
          polarCol(s > 0 ? t : t - w, s > 0 ? t + w : t, r, Math.min(r1 + 0.6, r + 1.8));
        }
    }
    /* toit au-dessus des rangées du haut derrière le marbre */
    const roof = new THREE.Mesh(
      warpGeo(
        new THREE.LatheGeometry(
          [new THREE.Vector2(r1 - 7, top + 5.2), new THREE.Vector2(r1 + 0.8, top + 6)],
          30,
          PI / 2 - 205 * RAD,
          50 * RAD,
        ),
      ),
      new THREE.MeshStandardMaterial({ color: 0x0e6e74, roughness: 0.6, side: 2 }),
    );
    roof.castShadow = true;
    G.add(roof);
    for (let th = 160; th <= 200; th += 10) {
      const [x, z] = wlp(th * RAD, r1 + 0.2);
      box(0.3, 6, 0.3, 0xeceff1, x, top + 0.1, z, { ...P0, shadow: false });
    }
    /* filet protecteur derrière le marbre */
    const net = new THREE.Mesh(
      warpGeo(
        new THREE.LatheGeometry(
          [new THREE.Vector2(r0 - 0.3, 0), new THREE.Vector2(r0 - 0.3, 7)],
          20,
          PI / 2 - 200 * RAD,
          40 * RAD,
        ),
      ),
      new THREE.MeshBasicMaterial({ color: 0x222222, transparent: true, opacity: 0.18, side: 2, depthWrite: false }),
    );
    G.add(net);
    /* façade : arches et fenêtres côté place */
    for (let th = 100; th <= 260; th += 5) {
      if (STADE.gates.some(([gt]) => Math.abs(th - gt) < 6)) continue;
      const [x, z] = wlp(th * RAD, r1 + 0.56);
      box(2.2, 4.2, 0.12, 0x263238, x, 0, z, { ...P0, shadow: false }).rotation.y = PI / 2 - th * RAD;
      const [x2, z2] = wlp(th * RAD, r1 + 0.57);
      box(1.6, 1.4, 0.1, 0x90caf9, x2, 5.6, z2, { ...P0, shadow: false }).rotation.y = PI / 2 - th * RAD;
    }
    const sg = new THREE.Group();
    sg.position.set(-r1 - stOff(PI) - 0.8, top + 2.4, 0);
    sg.rotation.y = -PI / 2;
    G.add(sg);
    label('STADE DE LA BAIE', '#0e6e74', '#ffffff', 16, 3.2, sg);
    /* portes A et B : vrais passages entre les sections */
    for (const [gt, nm] of STADE.gates) {
      const th = gt * RAD;
      const ag = new THREE.Group();
      const [ax, az] = wlp(th, r1 + 1.1);
      ag.position.set(ax, top + 1.8, az);
      ag.rotation.y = PI / 2 - th;
      G.add(ag);
      label('PORTE ' + nm, '#263238', '#ffd54f', 4, 1, ag);
      const [px, pz] = wlp(th, r1 + 0.3);
      box(0.3, 0.5, 6, 0xffd54f, px, top + 0.9, pz, P0).rotation.y = -th;
      const back = wPos(th, r1 + 3);
      const seatTh = (gt < 180 ? gt + 9 : gt - 9) * RAD;
      for (const [x, z] of [back, wPos(th, (r0 + r1) / 2), wPos(th, r0 - 1.6)])
        spots.push({
          x,
          z,
          r: 2.6,
          where: -1,
          label: "S'asseoir dans les estrades",
          act: () => sitStade(seatTh, 5, back),
        });
    }
  }
  /* ----- sièges et spectateurs (instanciés pour la performance) ----- */
  {
    const seats = [];
    for (const [a, b] of STADE.segs)
      for (let k = 0; k < rows; k++) {
        const r = r0 + k + 0.6;
        /* pas angulaire selon le rayon réel (déformé) : sièges espacés de 0,78 m partout */
        let th = a * RAD + 0.78 / (r + stOff(a * RAD));
        while (th < b * RAD - 0.39 / (r + stOff(th))) {
          seats.push([th, k, r]);
          th += 0.78 / (r + stOff(th));
        }
      }
    const dm = new THREE.Object3D();
    const si = new THREE.InstancedMesh(new THREE.BoxGeometry(0.55, 0.42, 0.5), M(0x1a3a6b, 0.6), seats.length);
    seats.forEach(([th, k, r], i) => {
      const [x, z] = wPos(th, r);
      dm.position.set(x, rowY(k) + 0.21, z);
      dm.rotation.set(0, faceHome(th), 0);
      dm.updateMatrix();
      si.setMatrixAt(i, dm.matrix);
    });
    si.receiveShadow = true;
    scene.add(si);
    /* spectateurs : on laisse libres les sièges du joueur */
    const free = [...STADE.gates.map(([gt]) => [gt < 180 ? gt + 9 : gt - 9, 5]), [180, 2]];
    const fans = seats.filter(
      ([th, k], i) =>
        (i * 7919) % 100 < 66 &&
        !free.some(([a, kk]) => kk === k && Math.abs(th - a * RAD) * (r0 + k + stOff(th)) < 1.6),
    );
    const n = fans.length;
    const body = new THREE.InstancedMesh(new THREE.BoxGeometry(0.46, 0.62, 0.3), M(0xffffff, 0.8), n);
    const head = new THREE.InstancedMesh(
      new THREE.SphereGeometry(0.15, 6, 5),
      M(0xffffff, 0.7),
      n,
    ); /* 48 triangles (80 avant) : des milliers de têtes */
    const shirts = [0x0e6e74, 0xffffff, 0x0e6e74, 0xe53935, 0xfdd835, 0x1e88e5, 0x212121, 0x7b1e2b, 0x43a047, 0xff7043];
    const col = new THREE.Color(),
      data = new Float32Array(n * 5);
    fans.forEach(([th, k, r], i) => {
      data.set([...wPos(th, r - 0.05), rowY(k), faceHome(th), th], i * 5);
      body.setColorAt(i, col.setHex(shirts[(i * 37) % shirts.length]));
      head.setColorAt(i, col.setHex(SKINS[(i * 13) % 5]));
    });
    STADE.fans = body;
    STADE.heads = head;
    STADE.fanData = data;
    scene.add(body, head);
    placeFans();
  }
  /* ----- vendeurs dans les estrades ----- */
  [
    [1, 7],
    [0, 9],
    [2, 9],
    [0, 4],
    [2, 4],
  ].forEach(([seg, row], k) => {
    const g = person(0xff8f00, 0xf4f4f4, SKINS[(k * 2 + 1) % 5], 0x3b2a1a, k % 2 === 1, {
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
    STADE.vendors.push({ g, seg, row, th: (a + ((b - a) * (k + 1)) / 6) * RAD, dir: k % 2 ? 1 : -1, sp: 1, a, b });
  });
  /* ----- kiosques de bouffe (comptoirs) sur le parvis ----- */
  for (const [th, nm] of [
    [170, 'HOT-DOGS · POP-CORN'],
    [190, 'BIÈRE · LIQUEURS'],
    [100, 'CASSE-CROÛTE'],
    [260, 'CASSE-CROÛTE'],
  ]) {
    const [lx, lz] = wlp(th * RAD, r1 + 2);
    const g = new THREE.Group();
    g.position.set(lx, 0, lz);
    g.rotation.y = PI / 2 - th * RAD;
    G.add(g);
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
    const [x, z] = wPos(th * RAD, r1 + 2);
    colliders.push({ x0: x - 2.2, x1: x + 2.2, z0: z - 2.2, z1: z + 2.2 });
    const [sx, sz2] = wPos(th * RAD, r1 + 4.6);
    spots.push({ x: sx, z: sz2, r: 1.8, where: -1, label: 'Commander au casse-croûte', act: foodMenu });
  }
  /* ----- tours d'éclairage ----- */
  for (const th of [76, 128, 232, 284]) {
    const [lx, lz] = wlp(th * RAD, r1 + 2.4);
    box(0.7, 30, 0.7, 0x90a4ae, lx, 0, lz, P0);
    const [x, z] = wPos(th * RAD, r1 + 2.4);
    colliders.push({ x0: x - 0.4, x1: x + 0.4, z0: z - 0.4, z1: z + 0.4 });
    const g = new THREE.Group();
    g.position.set(lx, 30, lz);
    g.rotation.y = PI / 2 - th * RAD + PI;
    G.add(g);
    box(6, 3.4, 0.5, 0x455a64, 0, 0, 0, { parent: g });
    for (let i = 0; i < 4; i++)
      for (let j = 0; j < 2; j++) {
        const lm = new THREE.Mesh(new THREE.CircleGeometry(0.55, 12), emit(0xfffde7));
        lm.position.set(-2.1 + i * 1.4, 0.9 + j * 1.6, -0.27);
        lm.rotation.y = PI;
        g.add(lm);
      }
  }
  /* ----- foule sur la place devant le stade ----- */
  {
    const sh = [0x0e6e74, 0xffffff, 0x7b1e2b, 0xe53935, 0xfdd835, 0x1e88e5, 0x212121, 0x43a047, 0xff7043, 0x8e24aa];
    const groups = [
      [hx - 26, hz - r1 - 10],
      [hx + 24, hz - r1 - 24],
      [hx + 7, hz - r1 - 9],
    ];
    for (let k = 0; k < 36; k++) {
      const g = person(
        sh[k % sh.length],
        [0x2c3e50, 0x5b7fa6, 0x1b1b1b, 0xd2b48c][k % 4],
        SKINS[k % 5],
        0x3b2a1a,
        k % 3 === 1,
        {
          hat: k % 2 ? 'cap' : false,
          hatC: [0x0e6e74, 0x7b1e2b, 0x1b1b1b][k % 3],
        },
      );
      const c = { g, k, wait: 0, sp: 1.1 + (k % 5) * 0.12, chat: k >= 27 };
      if (c.chat) {
        /* petits groupes qui jasent */
        const [cx, cz] = groups[Math.floor((k - 27) / 3)],
          a = ((k - 27) % 3) * 2.1;
        c.x = cx + Math.cos(a) * 0.9;
        c.z = cz + Math.sin(a) * 0.9;
        c.face = Math.atan2(cx - c.x, cz - c.z);
      } else {
        c.x = hx - 45 + ((k * 37) % 90);
        c.z = hz - r1 - 7 - ((k * 13) % 20);
        if (statueNear(c.x, c.z, 1.9)) c.z += 3.2;
        crowdTarget(c);
      }
      g.position.set(c.x, 0, c.z);
      STADE.crowd.push(c);
    }
  }
  /* ----- kayaks dans la baie (attendent les balles de circuit) ----- */
  for (let k = 0; k < 5; k++) {
    const g = new THREE.Group();
    const hull = new THREE.Mesh(
      new THREE.SphereGeometry(1, 12, 6),
      M([0xffeb3b, 0xff5722, 0x26c6da, 0x8bc34a, 0xab47bc][k], 0.5),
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
    STADE.kayaks.push({ g, x: hx - 40 + k * 20, z: 66 + (k % 2) * 7, ph: k * 1.7 });
  }
  updateVendors(0);
  updateCrowd(0);
  buildBaseball();
  mapLabels.push({ n: 'Stade de la Baie', door: { x: hx, z: hz - r1 - 8 } });
  PV.curWhere = cw;
}
function crowdTarget(c) {
  for (let k = 0; k < 6; k++) {
    crowdPick(c);
    if (!statueNear(c.tx, c.tz, 2.4)) return;
  }
}
/* socle de statue à moins de m (carré de 2,6 m + marge) */
function statueNear(x, z, m) {
  for (const [sx, sz] of STADE.statues) if (Math.abs(x - sx) < m && Math.abs(z - sz) < m) return [sx, sz];
  return null;
}
function crowdPick(c) {
  const { hx, hz, r0, rows } = STADE,
    r1 = r0 + rows,
    r = Math.random();
  if (r < 0.35) {
    /* vers une porte ou un casse-croûte */
    const th = [150, 210, 170, 190][Math.floor(Math.random() * 4)] * RAD;
    [c.tx, c.tz] = wPos(th, r1 + 5 + Math.random() * 2);
  } else if (r < 0.5) {
    c.tx = 193 + (Math.random() - 0.5) * 4;
    c.tz = -10 - Math.random() * 50;
  } else {
    c.tx = hx - 48 + Math.random() * 96;
    c.tz = hz - r1 - 7 - Math.random() * 20;
  }
}
/* l'auto frappe un piéton de la place : il revole, tombe, puis se relève (comme les autres passants) */
function crowdCar(c, dt) {
  const g = c.g;
  if (c.hit) {
    if (c.v) {
      g.position.addScaledVector(c.v, dt);
      c.v.y -= 20 * dt;
      g.rotation.x += (-PI / 2 - g.rotation.x) * Math.min(1, dt * 6);
      g.rotation.y += c.spin * dt;
      if (g.position.y <= 0.15 && c.v.y < 0) {
        g.position.y = 0.15;
        c.v = null;
        g.rotation.x = -PI / 2;
      }
    } else if (PV.t - c.hit > 4.5) {
      g.rotation.x *= 0.85;
      g.position.y *= 0.85;
      if (Math.abs(g.rotation.x) < 0.02) {
        g.rotation.x = 0;
        g.position.y = 0;
        c.hit = 0;
        c.x = g.position.x;
        c.z = g.position.z;
        if ((c.near || statueNear)(c.x, c.z, 1.9)) c.z -= 2.5;
        if (!c.chat) (c.pick || crowdTarget)(c);
      }
    }
    return true;
  }
  if (!PV.driving || PV.inside >= 0 || !PV.car) return false;
  const cu = PV.car.userData;
  for (const [cx, cz] of carCircles(PV.car)) {
    const dx = c.x - cx,
      dz = c.z - cz,
      d = Math.hypot(dx, dz);
    if (d > cu.rad + 0.5) continue;
    const sp = Math.abs(cu.vf);
    if (sp > 3) {
      const dir = Math.sign(cu.vf);
      c.hit = PV.t;
      c.spin = (Math.random() - 0.5) * 10;
      c.v = new THREE.Vector3(
        Math.sin(cu.h) * sp * 0.9 * dir + (Math.random() - 0.5) * 4,
        5 + sp * 0.45,
        Math.cos(cu.h) * sp * 0.9 * dir + (Math.random() - 0.5) * 4,
      );
      cu.vx *= 0.85;
      cu.vz *= 0.85;
      noise(0.16, 200, Math.min(1, 0.5 + sp * 0.04));
      PV.shake = Math.max(PV.shake, 0.3);
      return true;
    }
    /* au pas : le piéton s'écarte de l'auto au lieu de se faire traverser */
    const k = (cu.rad + 0.5 - d) / (d || 1);
    c.x += dx * k;
    c.z += dz * k;
    g.position.set(c.x, 0, c.z);
  }
  return false;
}
/* le pas (x, z) ne fait entrer dans personne de la foule ni dans un décor de c.cols (on peut toujours s'éloigner :
   deux personnes déjà collées se décollent au lieu de rester figées) */
function crowdFree(c, list, x, z) {
  for (const q of list) {
    if (q === c || q.hit) continue;
    const dx = x - q.x,
      dz = z - q.z,
      d = dx * dx + dz * dz;
    if (d < 0.36 && d < (c.x - q.x) ** 2 + (c.z - q.z) ** 2) return false;
  }
  if (c.cols)
    for (const b of c.cols) {
      const ex = Math.max(b.x0 - x, 0, x - b.x1),
        ez = Math.max(b.z0 - z, 0, z - b.z1);
      if (ex * ex + ez * ez < 0.12) {
        const ox = Math.max(b.x0 - c.x, 0, c.x - b.x1),
          oz = Math.max(b.z0 - c.z, 0, c.z - b.z1);
        if (ex * ex + ez * ez < ox * ox + oz * oz) return false;
      }
    }
  return true;
}
/* foule d'une place (par défaut celle du Stade de la Baie) ; c.near / c.pick = socles et destinations d'une autre place */
export function updateCrowd(dt, list = STADE.crowd) {
  for (const c of list) {
    const g = c.g,
      near = c.near || statueNear,
      retarget = c.pick || crowdTarget;
    if (crowdCar(c, dt)) continue;
    if (c.chat) {
      g.position.set(c.x, 0, c.z);
      g.rotation.y = c.face;
      g.userData.arms[1].rotation.x = -0.4 + Math.sin(PV.t * 2 + c.k) * 0.3;
      continue;
    }
    if (c.wait > 0) {
      c.wait -= dt;
      g.userData.legs[0].rotation.x = g.userData.legs[1].rotation.x = 0;
      continue;
    }
    const dx = c.tx - c.x,
      dz = c.tz - c.z,
      d = Math.hypot(dx, dz);
    if (d < 0.3) {
      c.wait = 1 + Math.random() * 4;
      retarget(c);
      continue;
    }
    const st = Math.min(d, c.sp * dt),
      pp = PV.player ? PV.player.position : null;
    /* ne marche pas à travers le joueur : attend qu'il se tasse */
    if (pp && PV.inside < 0 && Math.hypot(c.x + (dx / d) * 0.6 - pp.x, c.z + (dz / d) * 0.6 - pp.z) < 0.75) {
      g.rotation.y = Math.atan2(pp.x - c.x, pp.z - c.z);
      g.userData.legs[0].rotation.x = g.userData.legs[1].rotation.x = 0;
      c.block = (c.block || 0) + dt;
      if (c.block > 2.5) {
        c.block = 0;
        retarget(c);
      }
      continue;
    }
    /* contourne les socles des statues : glisse le long du côté au lieu de passer au travers */
    let ux = dx / d,
      uz = dz / d;
    const sn = near(c.x + ux * st * 4, c.z + uz * st * 4, 1.85);
    if (sn) {
      const px = c.x - sn[0],
        pz = c.z - sn[1];
      if (Math.abs(px) > Math.abs(pz)) [ux, uz] = [0, Math.sign(dz) || 1];
      else [ux, uz] = [Math.sign(dx) || 1, 0];
      if (near(c.x + ux * st * 4, c.z + uz * st * 4, 1.85)) {
        /* coin : on recule et on choisit une autre destination */
        ux = Math.sign(px) || 1;
        uz = Math.sign(pz) || 1;
        retarget(c);
      }
    }
    /* les autres gens de la place et les décors solides (c.cols) : on contourne de côté, sinon on attend */
    if (!crowdFree(c, list, c.x + ux * st, c.z + uz * st)) {
      c.side = c.side || (c.k % 2 ? 1 : -1);
      let ok = false;
      for (const sg of [c.side, -c.side]) {
        const a = Math.atan2(ux, uz) + sg * 1.1,
          sx = Math.sin(a),
          sz = Math.cos(a);
        if (crowdFree(c, list, c.x + sx * st, c.z + sz * st)) {
          [ux, uz, ok] = [sx, sz, true];
          c.side = sg;
          break;
        }
      }
      if (!ok) {
        g.userData.legs[0].rotation.x = g.userData.legs[1].rotation.x = 0;
        c.block = (c.block || 0) + dt;
        if (c.block > 2.5) {
          c.block = 0;
          retarget(c);
        }
        continue;
      }
    }
    /* ne marche jamais sur le joueur (même de côté) */
    if (pp && PV.inside < 0 && Math.hypot(c.x + ux * st - pp.x, c.z + uz * st - pp.z) < 0.95) {
      g.userData.legs[0].rotation.x = g.userData.legs[1].rotation.x = 0;
      continue;
    }
    c.x += ux * st;
    c.z += uz * st;
    g.position.set(c.x, 0, c.z);
    g.rotation.y = Math.atan2(ux, uz);
    walkAnim(g, PV.t * 6 + c.k, 0.45);
  }
}
/* positionne les spectateurs : assis, debout (vague) ou sautant (acclamations) */
export function placeFans() {
  const { fans, heads, fanData: D } = STADE;
  if (!fans) return;
  const m = new THREE.Matrix4(),
    q = new THREE.Quaternion(),
    up = new THREE.Vector3(0, 1, 0),
    v = new THREE.Vector3(),
    one = new THREE.Vector3(1, 1, 1);
  const cheer = PV.t < STADE.cheerUntil ? STADE.cheerT : 0,
    wave = PV.t - STADE.waveT < 9 ? ((PV.t - STADE.waveT) / 9) * 2 * PI + 50 * RAD : -9;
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
  const [x, z] = wPos(th, STADE.r0 + row + 0.6);
  setPose('sit', x, z, faceHome(th), 'stade', back, rowY(row) + 0.45);
  STADE.seat = { th, row, seg };
  STADE.view = 0;
  STADE.lookYaw = STADE.lookPitch = 0;
  STADE.lastYaw = PV.camYaw;
  PV.CAMFN = seatCam;
  toast('Bonne partie! Joystick ou glisser : regarder autour. Menu des estrades : se lever.');
}
/* vues assis : yeux du spectateur, caméra télé, gros plan sur le tableau ou le jumbotron */
const VIEWS = ['Estrades', 'Télé', 'Tableau indicateur', 'Jumbotron'];
const V3 = (u, y, v) => {
  const [x, z] = L2W(u, v);
  return new THREE.Vector3(x, y, z);
};
/* caméra face à un écran du champ centre (local u,v ; centre à la hauteur y, demi-largeur hw), assez loin pour le voir en entier */
function boardCam(u, v, y, hw) {
  const t = Math.tan((29 * PI) / 180),
    d = Math.max(hw / (t * Math.min(camera.aspect, 1.6)), (hw * 0.6) / t) + 3,
    n = Math.hypot(u, v);
  return { p: V3(u - (u / n) * d, y - 1.5, v - (v / n) * d), l: V3(u, y, v) };
}
function seatCam() {
  const p = PV.player.position,
    row = STADE.seat ? STADE.seat.row : 4;
  const k = STADE.view;
  if (k === 1) {
    const bl = BSB.ball;
    const l = BSB.phase === 'play' && bl && bl.visible ? bl.position.clone() : V3(10, 0.5, 0);
    l.y = Math.max(1, l.y);
    return { p: V3(-15, 11, 0), l };
  }
  if (k === 2) return boardCam(59, -15, 16.5, 12);
  if (k === 3) return boardCam(60, 12, 20, 13);
  /* yeux du spectateur : juste devant sa tête, regard vers les écrans du champ centre, un peu plongeant pour voir le jeu */
  const t = V3(60, 0, -1.5),
    dx = t.x - p.x,
    dz = t.z - p.z,
    y = rowY(row) + 1.75;
  const a = Math.atan2(dx, dz) + STADE.lookYaw,
    ux = Math.sin(a),
    uz = Math.cos(a),
    ch = Math.cos(STADE.lookPitch) * 40;
  return {
    p: new THREE.Vector3(p.x + ux * 0.5, y, p.z + uz * 0.5),
    l: new THREE.Vector3(p.x + ux * ch, y + 2 + Math.sin(STADE.lookPitch) * 40, p.z + uz * ch),
  };
}
const angDiffS = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a));
export function nextSeatView() {
  STADE.view = (STADE.view + 1) % VIEWS.length;
  PV.snap = true;
  toast('Vue : ' + VIEWS[STADE.view]);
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
    '<div class="gbtns"><button data-a="c"><b>Changer de vue</b><br>' +
      VIEWS[(STADE.view + 1) % VIEWS.length] +
      '</button><button data-a="v"><b>Appeler le vendeur</b></button>' +
      '<button data-a="w"><b>Partir la vague</b></button><button data-a="s"><b>Se lever</b></button></div>',
    a => {
      closeMenu();
      if (a === 'c') nextSeatView();
      else if (a === 'v') {
        const seg = STADE.seat ? STADE.seat.seg : 1,
          th = STADE.seat ? STADE.seat.th : PI;
        const v = STADE.vendors.filter(v => v.seg === seg).sort((p, q) => Math.abs(p.th - th) - Math.abs(q.th - th))[0];
        STADE.call = v || STADE.vendors[0];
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
  if (STADE.seat) {
    /* regarder autour sans se lever : joystick (gauche/droite, haut/bas) et glisser à droite de l'écran */
    STADE.lookYaw += angDiffS(STADE.lastYaw, PV.camYaw) - (PV.JOYX || 0) * dt * 1.5;
    STADE.lookPitch -= (PV.JOYY || 0) * dt * 0.9;
    STADE.lastYaw = PV.camYaw;
    STADE.lookYaw = Math.max(-2.4, Math.min(2.4, STADE.lookYaw));
    STADE.lookPitch = Math.max(-0.45, Math.min(0.7, STADE.lookPitch));
  }
  const p = PV.player.position,
    [cx, cz] = L2W(10, 0);
  if (Math.hypot(p.x - cx, p.z - cz) > 220 || PV.inside >= 0) return;
  if (PV.t < STADE.cheerUntil + 0.5 || PV.t - STADE.waveT < 9.5) placeFans();
  updateVendors(dt);
  updateCrowd(dt);
}
/* vendeurs et kayaks (aussi appelé au build : sinon ils restent à l'origine, au milieu de la rue) */
export function updateVendors(dt) {
  for (const v of STADE.vendors) {
    const r = STADE.r0 + v.row + 0.18 + stOff(v.th);
    let moving = true;
    if (STADE.call === v && STADE.seat) {
      const d = STADE.seat.th - v.th;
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
    v.g.rotation.y = faceHome(v.th) + (v.dir > 0 ? -PI / 2 : PI / 2);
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
