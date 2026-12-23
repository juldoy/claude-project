import * as THREE from 'three';
import { PV } from '../core/state.js';
import { noise } from '../audio.js';
import { SKINS, gc, person } from '../characters.js';
import { PI, scene } from '../core/engine.js';
import { M, T, TM, box, colliders, emit, glassMat, label, merged, rnd, speck, tex } from '../core/textures.js';
import { npcs, poles, spots } from './city.js';
import { fade } from './doors.js';
import { hotelLift } from './hotel.js';
import { buildAphrodite, buildPartyIsland } from './islands.js';
import { buildParadise } from './paradise.js';
import { buildMiniPutt } from './minigolf.js';
import { dust, setFx } from '../player/eat.js';
import { endEmote, launchFireworks, startEmote } from '../player/emotes.js';
import { setPose } from '../player/player.js';
import { startDive } from '../player/swim.js';
import { hud, toast } from '../ui/hud.js';
import { openMenu } from '../ui/menus.js';
import { boats, makeBoat, moor } from '../vehicles/boats.js';
import { addBench } from '../world/props.js';
import { addSway, breakable } from '../world/sway.js';

export let ISL, APH, ISLES, ROCKS, doves, LH;

/* ---------- la plage ---------- */
export let water = null,
  foam = null,
  ball = null,
  vbN = null;
export const carCol = [];
export const buoys = [];
export const TOWER = { x0: 48, x1: 64, z0: 22, z1: 34, h: 18 },
  ROOF = { y: 18.2, x0: 48.7, x1: 63.3, z0: 22.7, z1: 33.3, pool: { x0: 49.6, x1: 57.4, z0: 26, z1: 30 } };
export const SPA = { x: 0, z: 0, y: 0, wt: null },
  fireRockets = [],
  sparks = [];
export let beam = null;
export const vb = { on: false, sc: [0, 0], f: null, wait: 0, next: 0 },
  volleyT = -9;
export let vHitT = -9;
export const hpos = (g, side) => new THREE.Vector3(g.position.x, 2.2, g.position.z + (side ? -0.35 : 0.35));
export function vbFlight(from, to, tg) {
  vb.f = { from: from.clone(), to: to.clone(), t0: PV.t, dur: 1.45 + Math.random() * 0.35, tg };
}
export function vbSpot(side) {
  if (side === 0 && vb.on && Math.random() < 0.6)
    return { tg: 'p', pos: new THREE.Vector3(28.6 + Math.random() * 4.8, 2.2, 41.6 + Math.random() * 2.4) };
  return { tg: 'n' + side, pos: hpos(vbN[side], side) };
}
export function vbServe(side) {
  const s = vbSpot(1 - side);
  vbFlight(hpos(vbN[side], side), s.pos, s.tg);
}
export function joinVolley() {
  if (vb.on) return;
  vb.on = true;
  vb.sc = [0, 0];
  vb.f = null;
  vb.wait = PV.t + 1.5;
  vb.next = 1;
  PV.player.position.set(32.6, 0, 42.6);
  PV.face = 0;
  PV.camYaw = 0;
  PV.snap = true;
  hud();
  toast('Tu joues! Va sous le ballon et appuie sur Smash');
}
export function volleyHit() {
  vHitT = PV.t;
  noise(0.08, 500, 0.2);
  const f = vb.f;
  if (!f || f.tg !== 'p') return;
  const k = (PV.t - f.t0) / f.dur,
    bp = ball.position,
    d = Math.hypot(PV.player.position.x - bp.x, PV.player.position.z - bp.z);
  if ((k > 0.72 || f.drop) && bp.y > 0.55 && d < 1.7) {
    const s = vbSpot(1);
    vbFlight(new THREE.Vector3(bp.x, Math.max(bp.y, 1.9), bp.z), s.pos, s.tg);
    toast(['Beau smash!', 'Bien joué!', 'Bang!'][Math.floor(Math.random() * 3)]);
  }
}
export function updateVolley(dt) {
  if (!ball) return;
  if (!vb.f) {
    if (PV.t > vb.wait) vbServe(vb.next);
    return;
  }
  const f = vb.f,
    bp = ball.position;
  if (!f.drop) {
    const k = Math.min(1, (PV.t - f.t0) / f.dur);
    bp.lerpVectors(f.from, f.to, k);
    bp.y += 2.6 * Math.sin(k * PI);
    if (k >= 1) {
      if (f.tg === 'p') {
        f.drop = true;
        f.vy = -2;
        f.loser = 0;
      } else {
        const side = +f.tg[1];
        if (vb.on && Math.random() < 0.13) {
          f.drop = true;
          f.vy = -1;
          f.loser = side;
        } else {
          {
            const dv = Math.hypot(PV.player.position.x - bp.x, PV.player.position.z - bp.z);
          }
          const s = vbSpot(1 - side);
          vbFlight(bp.clone(), s.pos, s.tg);
        }
      }
    }
  } else {
    f.vy -= 12 * dt;
    bp.y += f.vy * dt;
    if (bp.y <= 0.17) {
      bp.y = 0.17;
      const w = 1 - f.loser;
      vb.f = null;
      vb.wait = PV.t + 1.6;
      vb.next = w;
      dust(bp, 2);
      if (vb.on) {
        vb.sc[w]++;
        hud();
        toast((w === 0 ? 'Point pour ton équipe! ' : 'Point pour eux! ') + vb.sc[0] + ' - ' + vb.sc[1]);
      }
    }
  }
}
/* rivage sablé là où la côte n'a pas encore de plage (ouest du quai des croisières, est du stade) :
   sable, fondu vers le gazon au nord, écume au bord de l'eau */
function coastSand(x0, x1, foamMat) {
  const W = x1 - x0,
    cx = (x0 + x1) / 2;
  const st = tex((g, S) => {
    g.fillStyle = '#e6d3a3';
    g.fillRect(0, 0, S, S);
    speck(g, S, 9000, 0.12);
    speck(g, S, 4000, 0.25, true);
  });
  st.repeat.set(W / 4, 4);
  const sand = new THREE.Mesh(
    new THREE.PlaneGeometry(W, 15),
    new THREE.MeshStandardMaterial({ map: st, roughness: 1 }),
  );
  sand.rotation.x = -PI / 2;
  sand.position.set(cx, 0.013, 53.5);
  sand.receiveShadow = true;
  scene.add(sand);
  const gt = tex((g, S) => {
    const gr = g.createLinearGradient(0, 0, 0, S);
    gr.addColorStop(0, 'rgba(230,211,163,0)');
    gr.addColorStop(0.6, 'rgba(230,211,163,0.75)');
    gr.addColorStop(1, 'rgba(230,211,163,1)');
    g.fillStyle = gr;
    g.fillRect(0, 0, S, S);
  });
  gt.wrapS = THREE.RepeatWrapping;
  gt.wrapT = THREE.ClampToEdgeWrapping;
  gt.repeat.set(W / 5, 1);
  const edge = new THREE.Mesh(
    new THREE.PlaneGeometry(W, 6),
    new THREE.MeshStandardMaterial({ map: gt, transparent: true, depthWrite: false, roughness: 1 }),
  );
  edge.rotation.x = -PI / 2;
  edge.position.set(cx, 0.024, 43.5); // chevauche le sable de 0,5 m (1 cm plus haut) : pas de liséré vert
  edge.receiveShadow = true;
  scene.add(edge);
  const fo = new THREE.Mesh(new THREE.PlaneGeometry(W, 1.2), foamMat);
  fo.rotation.x = -PI / 2;
  fo.position.set(cx, 0.2, 59.4);
  scene.add(fo);
}
export function buildBeach(still) {
  const sandT = tex((g, S) => {
    g.fillStyle = '#e6d3a3';
    g.fillRect(0, 0, S, S);
    speck(g, S, 9000, 0.12);
    speck(g, S, 4000, 0.25, true);
  });
  sandT.repeat.set(40, 6);
  const sand = new THREE.Mesh(
    new THREE.PlaneGeometry(160, 22),
    new THREE.MeshStandardMaterial({ map: sandT, roughness: 1 }),
  );
  sand.rotation.x = -PI / 2;
  sand.position.set(0, 0.015, 51);
  {
    const gt = tex((g, S) => {
      const gr = g.createLinearGradient(0, 0, 0, S);
      gr.addColorStop(0, 'rgba(230,211,163,0)');
      gr.addColorStop(0.6, 'rgba(230,211,163,0.75)');
      gr.addColorStop(1, 'rgba(230,211,163,1)');
      g.fillStyle = gr;
      g.fillRect(0, 0, S, S);
      for (let i = 0; i < 1400; i++) {
        const y = Math.random() * S;
        g.fillStyle = `rgba(120,100,60,${(0.15 * y) / S})`;
        g.fillRect(Math.random() * S, y, 2, 2);
      }
    });
    gt.wrapS = THREE.RepeatWrapping;
    gt.repeat.set(30, 1);
    const gs = new THREE.Mesh(
      new THREE.PlaneGeometry(160, 7),
      new THREE.MeshStandardMaterial({ map: gt, transparent: true, depthWrite: false, roughness: 1 }),
    );
    gs.rotation.x = -PI / 2;
    gs.position.set(0, 0.017, 36.5);
    gs.receiveShadow = true;
    scene.add(gs);
    const tc = new THREE.Color();
    const tufts = [];
    for (let i = 0; i < 90; i++) {
      const x = (rnd() - 0.5) * 136,
        z = 35 + rnd() * 6;
      if (Math.abs(x) < 9) continue;
      tc.setHSL(0.2 + rnd() * 0.06, 0.45, 0.3 + rnd() * 0.1);
      /* pas de touffes dans l'allée de l'hôtel ni devant le casino (après les tirages : le reste de la ville ne bouge pas) */
      if ((x > 51.5 && x < 60.5) || (x > 31 && x < 37)) continue;
      tufts.push({
        g: null,
        m: new THREE.Matrix4().compose(
          new THREE.Vector3(x, 0.25, z),
          new THREE.Quaternion(),
          new THREE.Vector3(0.25, 0.55, 0.25),
        ),
        c: tc.clone(),
      });
    }
    const tg = new THREE.ConeGeometry(1, 1, 5);
    tufts.forEach(o => (o.g = tg));
    merged(tufts);
  }
  sand.receiveShadow = true;
  scene.add(sand);
  /* mer sur tout le sud de la carte, d'un bout à l'autre (x -850..450, z 60..450) : même densité de vagues */
  const wg = new THREE.PlaneGeometry(1300, 390, 325, 98);
  wg.rotateX(-PI / 2);
  const wm = new THREE.MeshStandardMaterial({
    color: 0x1f7fa8,
    roughness: 0.08,
    metalness: 0.35,
    envMapIntensity: 1.4,
  });
  wm.onBeforeCompile = sh => {
    sh.uniforms.uT = { value: 0 };
    wm.userData.sh = sh;
    sh.vertexShader =
      'uniform float uT;\n' +
      sh.vertexShader
        .replace(
          '#include <beginnormal_vertex>',
          'vec4 wq=modelMatrix*vec4(position,1.0);float ax=wq.x-66.0,az=wq.z-129.0;float ddx=0.0245*cos(ax*0.35+uT*1.6)+0.027*cos((ax+az)*0.9+uT*2.3);float ddz=0.0275*cos(az*0.55-uT*1.2)+0.027*cos((ax+az)*0.9+uT*2.3);vec3 objectNormal=normalize(vec3(-ddx,1.0,-ddz));',
        )
        .replace(
          '#include <begin_vertex>',
          'vec3 transformed=vec3(position);transformed.y+=0.07*sin(ax*0.35+uT*1.6)+0.05*sin(az*0.55-uT*1.2)+0.03*sin((ax+az)*0.9+uT*2.3);',
        );
  };
  water = new THREE.Mesh(wg, wm);
  water.position.set(-200, 0.17, 255);
  water.receiveShadow = true;
  scene.add(water);
  foam = new THREE.Mesh(
    new THREE.PlaneGeometry(160, 1.2),
    new THREE.MeshStandardMaterial({ color: 0xffffff, transparent: true, opacity: 0.7, roughness: 0.6 }),
  );
  foam.rotation.x = -PI / 2;
  foam.position.set(0, 0.2, 59.4);
  scene.add(foam);
  coastSand(-850, -270.5, foam.material);
  coastSand(301.5, 450, foam.material);
  const stripes = [
    ['#e53935', '#ffffff'],
    ['#1e88e5', '#ffffff'],
    ['#fdd835', '#ff7043'],
    ['#43a047', '#ffffff'],
  ];
  const parasol = (x, z, k) => {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    const pole = new THREE.Mesh(
      gc('ppole', () => new THREE.CylinderGeometry(0.04, 0.04, 2.5, 8)),
      M(0xeeeeee, 0.4),
    );
    pole.position.y = 1.25;
    pole.castShadow = true;
    g.add(pole);
    const can = new THREE.Mesh(
      gc('canopy', () => new THREE.ConeGeometry(1.5, 0.55, 16, 1, true)),
      TM(T.stripes(...stripes[k]), 'can' + k, { side: THREE.DoubleSide, roughness: 0.8 }),
    );
    can.position.y = 2.55;
    can.castShadow = true;
    g.add(can);
    scene.add(g);
    const c = { x0: x - 0.12, x1: x + 0.12, z0: z - 0.12, z1: z + 0.12 };
    const P = { g, c, down: 0, ang: 0, va: 0, soft: true };
    c.pole = P;
    colliders.push(c);
    poles.push(P);
  };
  [
    [20, 50],
    [34, 52],
    [50, 49],
    [62, 51],
  ].forEach(([x, z], k) => {
    parasol(x, z, k);
    box(1.1, 0.02, 2.1, [0xff7043, 0x26c6da, 0xab47bc, 0xffca28][k], x + 1.3, 0.03, z + 0.4, { shadow: false });
    box(0.9, 0.02, 1.9, [0xffffff, 0x1565c0, 0xfff59d, 0x2e7d32][k], x - 1.4, 0.03, z - 0.2, { shadow: false });
  });
  const wd = TM(T.wood(0x8a6a48), 'dock');
  box(2.6, 0.15, 18.5, 0, 55.2, 0.4, 65.05, { mat: wd, ts: 2 });
  for (let z = 58; z <= 74; z += 4)
    for (const x of [54.05, 56.35]) {
      const pl = new THREE.Mesh(
        gc('dpost', () => new THREE.CylinderGeometry(0.1, 0.1, 2, 8)),
        M(0x5d4632, 0.9),
      );
      pl.position.set(x, -0.4, z);
      scene.add(pl);
    }
  for (const x of [54, 56.4]) box(0.08, 0.9, 0.08, 0xffffff, x, 0.55, 74.1);
  spots.push({ x: 55.2, z: 73.4, r: 1.2, where: -1, label: 'Plonger', act: startDive });
  {
    const b1 = makeBoat('boat');
    b1.position.set(58.3, 0, 67);
    b1.userData.h = 0;
    boats.push(b1);
    const b2 = makeBoat('jet');
    b2.position.set(52.1, 0, 66);
    b2.userData.h = 0;
    boats.push(b2);
    moor(b1);
    moor(b2);
  }
  box(3, 2.4, 2, 0, 12, 0, 44.5, {
    col: true,
    mat: TM(T.stripes('#f8bbd0', '#ffffff'), 'kiosk', { roughness: 0.7 }),
    ts: 2,
  });
  const kr = box(3.6, 0.15, 2.8, 0xd81b60, 12, 2.4, 44.9);
  kr.rotation.x = 0.12;
  box(2.8, 1.0, 0.5, 0xffffff, 12, 0, 46.3, { col: true });
  const kl = label('CRÈMERIE', '#d81b60', '#fff', 2.6, 0.6);
  kl.position.set(12, 2.05, 45.52);
  still(person(0xffffff, 0x263238, SKINS[0], 0x8a5a2b, true, { top: 't' }), 'idle', 12, 45.85, 0);
  spots.push({ x: 12, z: 47.3, r: 1.5, where: -1, label: 'Commander', act: () => openMenu('creme') });
  for (const [x, z] of [
    [18.6, 49.8],
    [32.6, 51.8],
    [63.3, 51.4],
    [60.6, 50.8],
  ])
    spots.push({
      x,
      z: z + 0.6,
      r: 1.3,
      where: -1,
      label: 'Bronzer',
      act: () => {
        setPose('lie', x, z + 0.9, 0, 'tan', [x + 1, z + 0.6], 0.17);
        toast('Ahhh, le soleil...');
      },
    });
  /* chaise du sauveteur : un groupe (pivot au sol) qui tremble quand une auto la frappe ; solide sur toute
     sa base, échelle comprise (avant : seulement une bande à l'avant, on passait au travers des pattes) */
  const lg = 0xf5f5f5,
    lgG = new THREE.Group(),
    LGP = { parent: lgG };
  lgG.position.set(42, 0, 45.5);
  scene.add(lgG);
  for (const [dx, dz] of [
    [-0.6, -0.6],
    [0.6, -0.6],
    [-0.6, 0.6],
    [0.6, 0.6],
  ]) {
    box(0.12, 2.2, 0.12, lg, dx, 0, dz, LGP);
  }
  const lgC = { x0: 41.3, x1: 42.7, z0: 44.8, z1: 46.45 };
  colliders.push(lgC);
  box(1.6, 0.15, 1.6, 0xd32f2f, 0, 2.2, 0, LGP);
  box(1.2, 0.6, 0.15, 0xd32f2f, 0, 2.35, -0.6, LGP);
  for (let k = 0; k < 5; k++) box(0.7, 0.05, 0.12, 0xf5f5f5, 0, 0.35 + k * 0.42, 0.85, LGP);
  addSway(lgG, lgC, { amp: 0.05, k: 40 });
  breakable(lgG, lgC, 'Chaise du sauveteur à terre!');
  spots.push({
    x: 42,
    z: 47,
    r: 1.4,
    where: -1,
    label: 'Monter dans la chaise',
    act: () => {
      setPose('sit', 42, 45.4, 0, 'chair', [42, 47.2], 2.37);
      toast('Tu surveilles la plage!');
    },
  });
  const ls = label('SAUVETEUR', '#d32f2f', '#fff', 1.4, 0.35, lgG);
  ls.position.set(0, 2.05, 0.82);
  /* filet + poteaux = un groupe (pied au centre) : solide à pied, plie quand on le pousse, tombe sous une auto */
  const netG = new THREE.Group();
  netG.position.set(31, 0, 45);
  scene.add(netG);
  for (const x of [-3.5, 3.5]) box(0.1, 2.4, 0.1, 0xffffff, x, 0, 0, { parent: netG });
  const net = new THREE.Mesh(
    new THREE.PlaneGeometry(7, 0.8),
    new THREE.MeshStandardMaterial({ color: 0xffffff, transparent: true, opacity: 0.55, side: THREE.DoubleSide }),
  );
  net.position.set(0, 1.95, 0);
  netG.add(net);
  const netC = { x0: 27.45, x1: 34.55, z0: 44.92, z1: 45.08 };
  colliders.push(netC);
  addSway(net, netC, { soft: true, amp: 0.3, k: 22, bulge: 0.3 });
  breakable(netG, netC, 'Filet de volley arraché!');
  ball = new THREE.Mesh(new THREE.SphereGeometry(0.16, 14, 10), M(0xfff176, 0.5));
  ball.castShadow = true;
  scene.add(ball);
  {
    const wdb = TM(T.wood(0x9c7a55), 'bw');
    box(3.4, 0.12, 8, 0, 0, 0, 47.5, { mat: wdb, ts: 2, shadow: false });
    for (const x of [-1.9, 1.9]) box(0.22, 3.4, 0.22, 0x6d4c41, x, 0, 44.2);
    box(4.2, 0.25, 0.3, 0x6d4c41, 0, 3.3, 44.2);
    const sg = label('PLAGE', '#0277bd', '#fff', 3.4, 0.9);
    sg.position.set(0, 3.95, 44.05);
    sg.rotation.y = PI;
    const sg2 = label('PLAGE', '#0277bd', '#fff', 3.4, 0.9);
    sg2.position.set(0, 3.95, 44.36);
    /* bancs face à la plage : ils éclatent quand une auto les frappe */
    for (const x of [-12, -30, -48]) {
      addBench(x, 42.5, 0);
      spots.push({
        x,
        z: 43.4,
        r: 1,
        where: -1,
        label: "S'asseoir sur le banc",
        act: () => setPose('sit', x, 42.5, 0, 'bench', [x, 43.6], 0.57),
      });
    }
    carCol.push(
      { x0: 53.9, x1: 56.5, z0: 55.8, z1: 74.3 },
      { x0: -1.9, x1: -1.6, z0: 44, z1: 44.4 },
      { x0: 1.6, x1: 1.9, z0: 44, z1: 44.4 },
    );
  }
  [
    [-20, 50, 0],
    [-44, 52, 2],
    [-60, 49, 1],
  ].forEach(([x, z, k]) => {
    parasol(x, z, k);
    box(1.1, 0.02, 2.1, [0xef5350, 0x29b6f6, 0x9ccc65][k], x + 1.3, 0.03, z + 0.4, { shadow: false });
  });
  /* île, phare et bouées */
  {
    const isl = new THREE.Mesh(
      new THREE.SphereGeometry(16, 32, 16),
      new THREE.MeshStandardMaterial({ map: sandT, roughness: 1 }),
    );
    isl.scale.set(1, 0.07, 1);
    isl.position.set(30, -0.6, 150);
    isl.receiveShadow = true;
    scene.add(isl);
    const gr = new THREE.Mesh(new THREE.SphereGeometry(11, 28, 12), M(0x5d9a3c, 1));
    gr.scale.set(1, 0.06, 1);
    gr.position.set(30, -0.2, 150);
    gr.receiveShadow = true;
    scene.add(gr);
    const segs = 6;
    for (let k = 0; k < segs; k++) {
      const r0 = 1.3 - k * 0.07,
        r1 = 1.3 - (k + 1) * 0.07;
      const c = new THREE.Mesh(new THREE.CylinderGeometry(r1, r0, 1.5, 20), M(k % 2 ? 0xffffff : 0xc62828, 0.5));
      c.position.set(30, 0.4 + k * 1.5 + 0.75, 150);
      c.castShadow = true;
      scene.add(c);
    }
    const top = 0.4 + segs * 1.5;
    {
      const gal = new THREE.Mesh(new THREE.CylinderGeometry(2.1, 2.1, 0.2, 28), M(0x333333, 0.6));
      gal.position.set(30, top + 0.1, 150);
      gal.castShadow = true;
      scene.add(gal);
      const rail = new THREE.Mesh(new THREE.TorusGeometry(2.02, 0.04, 6, 40), M(0x222222, 0.4, 0.6));
      rail.rotation.x = PI / 2;
      rail.position.set(30, top + 1.15, 150);
      scene.add(rail);
      for (let k = 0; k < 16; k++) {
        const a = (k / 16) * PI * 2,
          po = new THREE.Mesh(
            gc('rpost', () => new THREE.CylinderGeometry(0.025, 0.025, 1, 6)),
            M(0x222222, 0.4, 0.6),
          );
        po.position.set(30 + Math.cos(a) * 2.02, top + 0.7, 150 + Math.sin(a) * 2.02);
        scene.add(po);
      }
      box(0.9, 1.9, 0.1, 0x3e2723, 30, 0.4, 148.68);
      beam = new THREE.Mesh(
        new THREE.ConeGeometry(2.2, 16, 20, 1, true).rotateZ(PI / 2).translate(8, 0, 0),
        new THREE.MeshBasicMaterial({
          color: 0xfff6c8,
          transparent: true,
          opacity: 0.12,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
          side: THREE.DoubleSide,
        }),
      );
      beam.position.set(30, top + 0.7, 150);
      scene.add(beam);
      spots.push({
        x: 30,
        z: 148.1,
        r: 1.3,
        where: -1,
        lh: false,
        label: 'Monter au sommet du phare',
        act: () =>
          fade(() => {
            PV.lh = true;
            PV.player.position.set(30, top + 0.2, 148.3);
            PV.face = PI;
            PV.camYaw = PI;
            hud();
            toast('Quelle vue!');
          }),
      });
      spots.push({
        x: 30,
        z: 148.3,
        r: 0.9,
        where: -1,
        lh: true,
        label: 'Redescendre',
        act: () =>
          fade(() => {
            PV.lh = false;
            PV.player.position.set(30, 0.4, 147.6);
            PV.face = PI;
            hud();
          }),
      });
    }
    const lamp = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.6, 1, 16), emit(0xfff3b0));
    lamp.position.set(30, top + 0.7, 150);
    scene.add(lamp);
    const rf = new THREE.Mesh(new THREE.ConeGeometry(0.9, 0.8, 16), M(0xc62828, 0.5));
    rf.position.set(30, top + 1.6, 150);
    scene.add(rf);
    colliders.push({ x0: 28.7, x1: 31.3, z0: 148.7, z1: 151.3 });
    for (const [dx, dz] of [
      [-6, 4],
      [5, -5],
      [7, 5],
      [-4, -7],
    ]) {
      const tr = new THREE.Mesh(
        gc('icone', () => new THREE.ConeGeometry(1.4, 3.4, 8)),
        M(0x2f6b3a, 0.9),
      );
      tr.position.set(30 + dx, 2.1, 150 + dz);
      tr.castShadow = true;
      scene.add(tr);
      colliders.push({ x0: 30 + dx - 0.4, x1: 30 + dx + 0.4, z0: 150 + dz - 0.4, z1: 150 + dz + 0.4 });
    }
    buildAphrodite(sandT, still);
    buildPartyIsland(sandT, still);
    buildParadise(sandT, still);
    buildParty(still);
    buildMiniPutt(still);
    for (const [x, z, c] of [
      [-10, 95, 0xd32f2f],
      [10, 95, 0x2e7d32],
      [-12, 120, 0xd32f2f],
      [14, 122, 0x2e7d32],
      [60, 100, 0xd32f2f],
      [-40, 110, 0x2e7d32],
    ]) {
      const b = new THREE.Group();
      const c1 = new THREE.Mesh(
        gc('buoy', () => new THREE.CylinderGeometry(0.35, 0.45, 0.9, 12)),
        M(c, 0.5),
      );
      c1.position.y = 0.3;
      b.add(c1);
      const c2 = new THREE.Mesh(
        gc('buoyt', () => new THREE.ConeGeometry(0.3, 0.6, 12)),
        M(c, 0.5),
      );
      c2.position.y = 1.05;
      b.add(c2);
      b.position.set(x, 0, z);
      scene.add(b);
      buoys.push(b);
    }
  }
  const cols = [0xe53935, 0x1e88e5, 0x8e24aa, 0x00897b, 0xfdd835, 0xff7043, 0x3949ab];
  const hairs = [0x2a1a10, 0x111111, 0x8a5a2b, 0xc9a55a, 0x5a3a1a];
  let ci = 0;
  const P = (fem, pants) =>
    person(cols[ci % 7], pants || cols[(ci + 3) % 7], SKINS[ci++ % 5], hairs[ci % 5], fem, {
      swim: true,
      bikini: ci % 2 === 0,
    });
  [
    [21.3, 51.3],
    [35.4, 53.3],
    [48.6, 48.9],
  ].forEach(([x, z], k) => {
    const g = P(k !== 1);
    still(g, 'lie', x, z + 0.9, 0);
  });
  const a = P(true),
    b = P(false);
  still(a, 'idle', 39.4, 54, PI / 2);
  still(b, 'idle', 40.6, 54, -PI / 2);
  for (const [fem, x, dir] of [
    [true, 30, 1],
    [false, 48, -1],
  ]) {
    const g = P(fem);
    npcs.push({
      g,
      mode: 'walk',
      beach: true,
      alongX: true,
      fix: 55 /* devant le bout du quai (planches dès z=55,8) : ils ne le traversent plus */,
      p: x,
      c: 40,
      lim: 24,
      dir,
      sp: 1.2 + rnd() * 0.4,
    });
  }
  [
    [30, 63.5, PI * 0.2],
    [48, 65, PI * 1.3],
    [58, 62.5, PI],
  ].forEach(([x, z, r], k) => {
    const g = P(k === 1);
    still(g, 'swim', x, z, r);
  });
  const v1 = P(false),
    v2 = P(true);
  still(v1, 'volley', 29.8, 42.2, 0);
  still(v2, 'volley', 31, 47.8, PI);
  vbN = [v1, v2];
  spots.push({ x: 31, z: 40.2, r: 1.6, where: -1, label: 'Jouer au volley', act: joinVolley });
}
export function chatGroup(still, cx, cz, n, by, mk) {
  for (let k = 0; k < n; k++) {
    const a = (k / n) * PI * 2,
      x = cx + Math.cos(a) * 0.95,
      z = cz + Math.sin(a) * 0.95;
    still(mk(k), 'chat', x, z, Math.atan2(cx - x, cz - z), { baseY: by });
  }
}
export function buildParty(still) {
  const cols = [0x222222, 0xffffff, 0x1e88e5, 0xe53935, 0xf4b400, 0x8e24aa, 0x00897b, 0xff7043],
    hairs = [0x2a1a10, 0x111111, 0x8a5a2b, 0xc9a55a, 0x5a3a1a, 0xe0c27a];
  let pi = 0;
  const P = (fem, o = {}) => {
    const i = pi++;
    return person(
      cols[i % 8],
      cols[(i + 3) % 8],
      SKINS[i % 5],
      hairs[i % 6],
      fem,
      o.swim ? { bikini: i % 2 === 0, ...o } : o,
    );
  };
  /* palmiers : un mesh par palmier (pivot au pied) pour qu'il tremble quand une auto le frappe */
  let palmMat = null,
    parts = [];
  const d = new THREE.Object3D(),
    add = (g, c) => {
      d.updateMatrix();
      parts.push({ g, m: d.matrix.clone(), c: new THREE.Color(c) });
    };
  const seg = new THREE.CylinderGeometry(0.17, 0.22, 0.95, 8),
    frond = new THREE.BoxGeometry(2.8, 0.03, 0.6).translate(1.4, 0, 0),
    nut = new THREE.SphereGeometry(0.16, 8, 6);
  for (const [px, pz] of [
    [-64, 42],
    [-54, 43],
    [-38, 41.5],
    [-25, 43],
    [-16, 42],
    [-8, 41.6],
    [8, 42],
    [20, 42.5],
    [46, 42],
    [58, 41.5],
    [66, 42.5],
    [46, 36.5],
    [66, 36.5],
  ]) {
    const dir = rnd() < 0.5 ? -1 : 1;
    parts = [];
    let x = 0,
      y = 0;
    for (let i = 0; i < 8; i++) {
      d.position.set(x, y + 0.45, 0);
      d.rotation.set(0, 0, -dir * 0.05 * i);
      d.scale.set(1 - i * 0.04, 1, 1 - i * 0.04);
      add(seg, i % 2 ? 0x8b6b4a : 0x7a5c3e);
      x += dir * 0.07 * i;
      y += 0.9;
    }
    for (let k = 0; k < 8; k++) {
      d.position.set(x, y + 0.1, 0);
      d.rotation.set(0, (k / 8) * PI * 2 + rnd() * 0.3, -0.35 - rnd() * 0.3);
      d.scale.set(1, 1, 1);
      add(frond, new THREE.Color().setHSL(0.27 + rnd() * 0.05, 0.5, 0.28 + rnd() * 0.08).getHex());
    }
    for (let k = 0; k < 3; k++) {
      d.position.set(x + Math.cos(k * 2) * 0.25, y - 0.1, Math.sin(k * 2) * 0.25);
      d.rotation.set(0, 0, 0);
      add(nut, 0x5d3a1a);
    }
    const pc = { x0: px - 0.25, x1: px + 0.25, z0: pz - 0.25, z1: pz + 0.25 };
    colliders.push(pc);
    const pm = merged(parts);
    if (palmMat) {
      pm.material.dispose();
      pm.material = palmMat;
    } else palmMat = pm.material;
    pm.position.set(px, 0, pz);
    pm.userData.sway = 1;
    addSway(pm, pc, { amp: 0.07, k: 14 });
    breakable(pm, pc, 'Palmier à terre!');
  }
  /* bar de plage */
  {
    const X = -32,
      Z = 45;
    box(4.4, 2.5, 0.3, 0x8d6e4a, X, 0, 44, { col: true });
    for (const dx of [-2.1, 2.1]) box(0.18, 2.6, 0.18, 0x6d4c41, X + dx, 0, 46.7);
    const roof = new THREE.Mesh(new THREE.ConeGeometry(3.6, 1.5, 10), M(0xc9a35a, 1));
    roof.scale.set(1, 1, 0.85);
    roof.position.set(X, 3.25, 45.4);
    roof.castShadow = true;
    scene.add(roof);
    box(4.2, 1.05, 0.7, 0xb08850, X, 0, 46.5, { col: true });
    box(4.4, 0.08, 0.9, 0x5d4037, X, 1.05, 46.5);
    for (let k = 0; k < 9; k++) {
      const b = new THREE.Mesh(
        gc('bottle', () => new THREE.CylinderGeometry(0.05, 0.06, 0.32, 8)),
        M([0x2e7d32, 0x8d6e63, 0x1565c0, 0xc62828, 0xf9a825][k % 5], 0.2),
      );
      b.position.set(X - 1.6 + k * 0.4, 1.7, 44.25);
      scene.add(b);
    }
    box(3.8, 0.06, 0.3, 0x5d4037, X, 1.52, 44.25);
    const lb = label('BAR DE PLAGE', '#00838f', '#fff', 3, 0.6);
    lb.position.set(X, 2.35, 46.85);
    still(P(false, { top: 'tank' }), 'idle', X, 45.3, 0);
    for (const dx of [-1.4, 1.4]) {
      const st = new THREE.Mesh(
        gc('stool', () => new THREE.CylinderGeometry(0.25, 0.2, 0.72, 12)),
        M(0x6d4c41, 0.7),
      );
      st.position.set(X + dx, 0.36, 47.4);
      scene.add(st);
      spots.push({
        x: X + dx,
        z: 47.4,
        r: 1.1,
        where: -1,
        label: "S'asseoir au bar",
        act: () => setPose('sit', X + dx, 47.4, PI, 'chair', [X + dx, 48.4], 0.72),
      });
    }
    spots.push({ x: X, z: 47.6, r: 1.3, where: -1, label: 'Commander', act: () => openMenu('bar') });
  }
  /* groupes qui jasent sur la plage */
  chatGroup(still, -8, 51, 3, 0, k => P(k !== 1, { swim: true }));
  chatGroup(still, -40, 48.6, 3, 0, k => P(k === 0, { top: k ? 't' : 'tank' }));
  for (const [x, z, r] of [
    [2.5, 47, PI * 0.3],
    [-24, 51, PI],
  ]) {
    still(P(true, { swim: true }), 'chill', x, z, r);
  }
  /* hôtel avec party sur le toit */
  const TW = TOWER,
    fac = tex((g, S) => {
      const gr = g.createLinearGradient(0, 0, S, S);
      gr.addColorStop(0, '#3d6e8f');
      gr.addColorStop(1, '#1d3a52');
      g.fillStyle = gr;
      g.fillRect(0, 0, S, S);
      for (let i = 0; i < 4; i++)
        for (let j = 0; j < 4; j++) {
          g.fillStyle = `rgba(255,255,255,${0.05 + Math.random() * 0.15})`;
          g.fillRect(i * 64 + 6, j * 64 + 6, 52, 52);
        }
      g.fillStyle = '#d9dde2';
      for (let i = 0; i <= 4; i++) {
        g.fillRect(i * 64 - 3, 0, 6, S);
        g.fillRect(0, i * 64 - 3, S, 6);
      }
    });
  box(TW.x1 - TW.x0, TW.h, TW.z1 - TW.z0, 0, (TW.x0 + TW.x1) / 2, 0, (TW.z0 + TW.z1) / 2, {
    mat: TM(fac, 'fac', { roughness: 0.15, metalness: 0.5, envMapIntensity: 1.3 }),
    ts: 6,
  });
  colliders.push({ x0: TW.x0, x1: TW.x1, z0: TW.z0, z1: TW.z1, tower: true });
  box(TW.x1 - TW.x0 + 0.4, 0.6, TW.z1 - TW.z0 + 0.4, 0xe8e6e1, (TW.x0 + TW.x1) / 2, TW.h - 0.4, (TW.z0 + TW.z1) / 2);
  box(4, 3, 0.2, 0x222222, 56, 0, TW.z1 + 0.05);
  box(3.4, 2.7, 0.05, 0, 56, 0, TW.z1 + 0.17, { mat: glassMat });
  box(0.06, 2.7, 0.07, 0x222222, 56, 0, TW.z1 + 0.2);
  for (const dx of [-0.25, 0.25]) box(0.05, 0.6, 0.08, 0xd4af37, 56 + dx, 0.9, TW.z1 + 0.24);
  box(6, 0.25, 2, 0xe8e6e1, 56, 3, TW.z1 + 1);
  for (const dx of [-2.8, 2.8]) box(0.15, 3, 0.15, 0xd4af37, 56 + dx, 0, TW.z1 + 1.9);
  {
    const e = label('ENTRÉE', '#d4af37', '#111111', 1.8, 0.4);
    e.position.set(56, 2.75, TW.z1 + 2.02);
  }
  /* tapis rouge posé SUR le béton (dessus à 0,07 ; le béton finit à 0,05) : plus de scintillement */
  box(1.6, 0.02, 5, 0x8e2430, 56, 0.05, TW.z1 + 2.6, { shadow: false });
  {
    const l = label('HÔTEL PETITEVILLE', '#111111', '#f2c27b', 6, 0.9);
    l.position.set(56, 4.2, TW.z1 + 0.12);
  }
  box(4, 0.05, 6, 0, 56, 0, TW.z1 + 3, { mat: TM(T.concrete(), 'cc'), ts: 3, shadow: false });
  const Y = ROOF.y,
    deck = TM(T.wood(0x9c7552), 'roofdeck', { roughness: 0.6 });
  box(ROOF.x1 - ROOF.x0 + 0.6, 0.12, ROOF.z1 - ROOF.z0 + 0.6, 0, (TW.x0 + TW.x1) / 2, Y - 0.105, (TW.z0 + TW.z1) / 2, {
    mat: deck,
    ts: 2.5,
    shadow: false,
  });
  const pl = ROOF.pool,
    pw = new THREE.MeshStandardMaterial({
      color: 0x29b6f6,
      roughness: 0.05,
      metalness: 0.2,
      emissive: 0x0b4f78,
      emissiveIntensity: 0.35,
    });
  box(pl.x1 - pl.x0, 0.03, pl.z1 - pl.z0, 0, (pl.x0 + pl.x1) / 2, Y + 0.0, (pl.z0 + pl.z1) / 2, {
    mat: pw,
    shadow: false,
  });
  for (const [w, dd, x, z] of [
    [pl.x1 - pl.x0 + 0.5, 0.25, (pl.x0 + pl.x1) / 2, pl.z0 - 0.12],
    [pl.x1 - pl.x0 + 0.5, 0.25, (pl.x0 + pl.x1) / 2, pl.z1 + 0.12],
    [0.25, pl.z1 - pl.z0, pl.x0 - 0.12, (pl.z0 + pl.z1) / 2],
    [0.25, pl.z1 - pl.z0, pl.x1 + 0.12, (pl.z0 + pl.z1) / 2],
  ])
    box(w, 0.1, dd, 0xf2f2f2, x, Y, z, { shadow: false });
  const glassR = new THREE.MeshStandardMaterial({ color: 0xbfe6ff, transparent: true, opacity: 0.3, roughness: 0.05 });
  for (const [w, dd, x, z] of [
    [TW.x1 - TW.x0, 0.06, (TW.x0 + TW.x1) / 2, TW.z0 + 0.1],
    [TW.x1 - TW.x0, 0.06, (TW.x0 + TW.x1) / 2, TW.z1 - 0.1],
    [0.06, TW.z1 - TW.z0, TW.x0 + 0.1, (TW.z0 + TW.z1) / 2],
    [0.06, TW.z1 - TW.z0, TW.x1 - 0.1, (TW.z0 + TW.z1) / 2],
  ]) {
    const g = new THREE.Mesh(new THREE.BoxGeometry(w, 1.1, dd), glassR);
    g.position.set(x, Y + 0.55, z);
    scene.add(g);
  }
  box(1.6, 2.5, 1.4, 0xe8e6e1, 50, Y, 23.5, { col: true });
  box(1, 2.1, 0.05, 0x444444, 50, Y, 24.22);
  spots.push({ x: 50, z: 24.9, r: 0.9, where: -1, roof: true, label: "Prendre l'ascenseur", act: () => hotelLift() });
  for (const x of [50.2, 52.2, 54.2, 56.2]) {
    box(0.75, 0.35, 2, 0xffffff, x, Y, 31.6);
    box(0.7, 0.12, 1.9, 0xf06292, x, Y + 0.35, 31.6);
    colliders.push({ x0: x - 0.4, x1: x + 0.4, z0: 30.6, z1: 32.6, roofOnly: true }); /* solide */
    spots.push({
      x,
      z: 30.4,
      r: 0.9,
      where: -1,
      roof: true,
      label: "S'allonger",
      act: () => setPose('lie', x, 32.5, 0, 'lounge', [x, 30.2], Y + 0.47),
    });
  }
  for (const [x, z] of [
    [51.2, 32.9],
    [55.2, 32.9],
  ]) {
    const pole = new THREE.Mesh(
      gc('ppole', () => new THREE.CylinderGeometry(0.04, 0.04, 2.5, 8)),
      M(0xeeeeee, 0.4),
    );
    pole.position.set(x, Y + 1.25, z);
    scene.add(pole);
    colliders.push({ x0: x - 0.12, x1: x + 0.12, z0: z - 0.12, z1: z + 0.12, roofOnly: true });
    const can = new THREE.Mesh(
      gc('canopy', () => new THREE.ConeGeometry(1.5, 0.55, 16, 1, true)),
      TM(T.stripes('#111111', '#ffffff'), 'canbw', { side: THREE.DoubleSide, roughness: 0.8 }),
    );
    can.position.set(x, Y + 2.55, z);
    scene.add(can);
  }
  box(3, 1.1, 0.8, 0x111111, 61, Y, 31.4, { col: true });
  box(3.2, 0.08, 1, 0xd4af37, 61, Y + 1.1, 31.4);
  spots.push({ x: 61, z: 30.4, r: 1.3, where: -1, roof: true, label: 'Commander', act: () => openMenu('bar') });
  /* tremplin */
  box(2.2, 0.08, 0.5, 0xffffff, 58.5, Y + 0.55, 29.3);
  box(0.4, 0.55, 0.4, 0xb0bec5, 59.3, Y, 29.3);
  colliders.push({ x0: 59.1, x1: 59.5, z0: 29.1, z1: 29.5, roofOnly: true });
  spots.push({
    x: 59.9,
    z: 29.3,
    r: 0.9,
    where: -1,
    roof: true,
    label: 'Plonger dans la piscine',
    act: () => {
      endEmote();
      PV.pdive = { t0: PV.t };
      PV.face = -PI / 2;
      toast('Plouf!');
    },
  });
  /* platines */
  spots.push({
    x: 62.2,
    z: 24.9,
    r: 1,
    where: -1,
    roof: true,
    label: 'Prendre les platines',
    act: () => {
      PV.player.position.set(60.15, Y, 23.4);
      PV.face = 0;
      startEmote('dj');
      PV.djOn = true;
      toast('Le party lève! Tout le monde danse!');
    },
  });
  /* spa : coin est, à côté du tremplin (dégage le passage entre l'ascenseur et le DJ) ; on y entre par le nord
     ou par l'ouest et on s'assoit au bord, dans l'eau, comme le spa des suites de l'hôtel */
  {
    const sx = 61.85,
      sz = 27.9,
      R = 1.3;
    const tub = new THREE.Mesh(
      new THREE.CylinderGeometry(R, R - 0.05, 0.6, 32, 1, true),
      new THREE.MeshStandardMaterial({ color: 0xf5f5f5, roughness: 0.35, side: THREE.DoubleSide }),
    );
    tub.position.set(sx, Y + 0.3, sz);
    tub.castShadow = true;
    scene.add(tub);
    const rim = new THREE.Mesh(new THREE.RingGeometry(R - 0.14, R + 0.02, 32), M(0xf5f5f5, 0.35));
    rim.rotation.x = -PI / 2;
    rim.position.set(sx, Y + 0.601, sz);
    scene.add(rim);
    const fl = new THREE.Mesh(new THREE.CircleGeometry(R - 0.05, 32), M(0x80deea, 0.3));
    fl.rotation.x = -PI / 2;
    fl.position.set(sx, Y + 0.03, sz);
    scene.add(fl);
    const wt = new THREE.Mesh(
      new THREE.CircleGeometry(R - 0.14, 32),
      new THREE.MeshStandardMaterial({
        color: 0x4dd0e1,
        emissive: 0x00838f,
        emissiveIntensity: 0.5,
        roughness: 0.05,
        transparent: true,
        opacity: 0.88,
      }),
    );
    wt.rotation.x = -PI / 2;
    wt.position.set(sx, Y + 0.56, sz);
    scene.add(wt);
    const lb = label('SPA', '#00838f', '#ffffff', 0.9, 0.3);
    lb.position.set(sx + R + 0.02, Y + 0.32, sz);
    lb.rotation.y = PI / 2;
    colliders.push({ x0: sx - R, x1: sx + R, z0: sz - R, z1: sz + R, roofOnly: true });
    SPA.x = sx;
    SPA.z = sz;
    SPA.y = Y + 0.57;
    SPA.wt = wt;
    for (const [a, lab] of [
      [PI, 'nord'],
      [-PI / 2, 'ouest'],
    ]) {
      const ix = sx + Math.sin(a) * (R - 0.45),
        iz = sz + Math.cos(a) * (R - 0.45),
        ex = sx + Math.sin(a) * (R + 0.7),
        ez = sz + Math.cos(a) * (R + 0.7);
      spots.push({
        x: ex,
        z: ez,
        r: 1,
        where: -1,
        roof: true,
        label: 'Entrer dans le spa (côté ' + lab + ')',
        act: () => {
          setPose('sit', ix, iz, a + PI, 'spa', [ex, ez], Y + 0.15);
          setFx(1.2, 40, 'Détendu');
          toast('Ahhh... les bulles chaudes!');
          noise(2, 500, 0.2);
        },
      });
    }
  }
  /* feux d'artifice */
  spots.push({
    x: 56,
    z: 32.6,
    r: 1.2,
    where: -1,
    roof: true,
    label: "Feux d'artifice (10 $)",
    act: () => {
      if (PV.money < 10) return toast('Il te faut 10 $.');
      PV.money -= 10;
      hud();
      launchFireworks();
      toast('Regarde le ciel!');
    },
  });
  box(2.2, 0.95, 0.8, 0x222222, 61, Y, 24.4, { col: true });
  for (const dx of [-0.5, 0.5]) {
    const tt = new THREE.Mesh(
      gc('tt', () => new THREE.CylinderGeometry(0.28, 0.28, 0.04, 20)),
      M(0x111111, 0.3),
    );
    tt.position.set(61 + dx, Y + 0.98, 24.4);
    scene.add(tt);
  }
  for (const dx of [-1.6, 1.6]) {
    box(0.7, 1.6, 0.6, 0x1a1a1a, 61 + dx, Y, 23.6);
    const cone = new THREE.Mesh(
      gc('spkc', () => new THREE.CircleGeometry(0.22, 16)),
      M(0x444444, 0.4),
    );
    cone.position.set(61 + dx, Y + 1.05, 23.92);
    scene.add(cone);
  }
  for (const [x0, z0, x1, z1] of [
    [48.6, 22.9, 63.4, 22.9],
    [48.6, 33.1, 63.4, 33.1],
    [48.6, 22.9, 48.6, 33.1],
    [63.4, 22.9, 63.4, 33.1],
  ])
    for (let k = 0; k <= 12; k++) {
      const f = k / 12,
        b = new THREE.Mesh(
          gc('bulb2', () => new THREE.SphereGeometry(0.06, 6, 4)),
          emit([0xfff3b0, 0xff80ab, 0x80d8ff][k % 3]),
        );
      b.position.set(x0 + (x1 - x0) * f, Y + 2.3 - Math.sin(f * PI) * 0.4, z0 + (z1 - z0) * f);
      scene.add(b);
    }
  for (const [x, z] of [
    [48.7, 23],
    [63.3, 23],
    [48.7, 33],
    [63.3, 33],
  ])
    box(0.08, 2.4, 0.08, 0x333333, x, Y, z);
  still(P(false, { top: 't', build: 'fit' }), 'dance', 61, 23.75, 0, { baseY: Y });
  still(P(true, { top: 'tank' }), 'idle', 61, 32.2, PI, { baseY: Y });
  for (let k = 0; k < 5; k++) {
    /* piste de danse devant les platines */
    const x = 57.9 + k * 0.55,
      z = 26.1 + (k % 2) * 0.6;
    still(P(k % 2 === 0, { swim: k === 2 }), 'dance', x, z, Math.atan2(61 - x, 24.4 - z), { baseY: Y });
  }
  chatGroup(still, 58.5, 30.6, 3, Y, k => P(k === 1));
  for (const x of [52, 55.5]) {
    still(P(x > 53, { swim: true }), 'swim', x, 28, rnd() * 6, { baseY: Y - 0.05 });
  }
  for (const x of [51, 54]) {
    const g = P(x > 52, { swim: true });
    still(g, 'sit', x, 25.7, PI, { baseY: Y });
    npcs[npcs.length - 1].home[3] = Y - 0.8 * g.userData.hs + 0.02;
  }
  {
    const g = P(true, { swim: true });
    still(g, 'lie', 56.2, 32.5, 0, { baseY: Y + 0.3 });
  }
}

export function init() {
  ISL = { x: 30, z: 150, r: 11.6, R: 16, cy: -0.6, n: "l'île du phare" };
  APH = { x: -80, z: 235, r: 22, R: 26, cy: -0.8, n: "l'île d'Aphrodite" };
  ISLES = [ISL, APH];
  ROCKS = [];
  doves = [];
  LH = { x: 30, z: 150, top: 9.4 };
}
