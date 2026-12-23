import * as THREE from 'three';
import { PV } from '../core/state.js';
import { kaching, noise, tone } from '../audio.js';
import { PI, scene } from '../core/engine.js';
import { M, blob, box, checker, colliders, emit, label, once, tex } from '../core/textures.js';
import { insideAnims, placeBld, shell } from './buildings.js';
import { panel } from './casino.js';
import { B } from './city.js';
import { stripeTex } from './industrie.js';
import { zCyl } from './zoo.js';
import { hold, setFx } from '../player/eat.js';
import { setPose, standUp } from '../player/player.js';
import { hud, toast } from '../ui/hud.js';
import { closeMenu } from '../ui/menus.js';

/* ---------- CHOCOLATERIE FANTASTIQUE ---------- */
export const choco = { smoke: [], chim: [], ride: null, bars: [], count: 0, last: 0, boat: null };
export function chocTex() {
  return once('choctex', () => {
    const t2 = tex((g, S) => {
      g.fillStyle = '#5d3418';
      g.fillRect(0, 0, S, S);
      for (let i = 0; i < 60; i++) {
        g.strokeStyle = ['#7b4a26', '#4a2810', '#8d5a32'][i % 3];
        g.lineWidth = 4 + Math.random() * 8;
        g.beginPath();
        const y = Math.random() * S;
        g.moveTo(0, y);
        for (let x = 0; x <= S; x += 32) g.lineTo(x, y + Math.sin(x * 0.03 + i) * 10);
        g.stroke();
      }
    });
    t2.wrapS = t2.wrapT = THREE.RepeatWrapping;
    return t2;
  });
}
export function spiralTex(a, b) {
  return once('spi' + a + b, () =>
    tex((g, S) => {
      g.fillStyle = a;
      g.fillRect(0, 0, S, S);
      g.strokeStyle = b;
      g.lineWidth = S / 14;
      g.beginPath();
      for (let k = 0; k < 600; k++) {
        const u = (k / 600) * PI * 8,
          r = ((u / (PI * 8)) * S) / 2;
        g.lineTo(S / 2 + Math.cos(u) * r, S / 2 + Math.sin(u) * r);
      }
      g.stroke();
    }),
  );
}
export function lolli(x, y, z, r, c1, c2, p = scene, stick = true) {
  const d = new THREE.Mesh(
    new THREE.CylinderGeometry(r, r, r * 0.25, 28),
    new THREE.MeshStandardMaterial({ map: spiralTex(c1, c2), roughness: 0.3 }),
  );
  d.rotation.x = PI / 2;
  d.position.set(x, y, z);
  d.castShadow = true;
  p.add(d);
  if (stick) {
    const s = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.08, r * 0.08, y, 8), M(0xffffff, 0.4));
    s.position.set(x, y / 2, z);
    p.add(s);
  }
  return d;
}
export function caneMat() {
  const m = new THREE.MeshStandardMaterial({ map: stripeTex('#ffffff', '#e53935'), roughness: 0.35 });
  m.map = m.map.clone();
  m.map.needsUpdate = true;
  m.map.repeat.set(1, 6);
  m.map.rotation = 0.5;
  return m;
}
export function buildChoco() {
  const i = B.length;
  B.push({ n: 'Chocolaterie Fantastique', k: 'choco', big: true });
  const IC = i;
  placeBld(IC, 27, -138, -PI / 2, 24, 18, (g, W, D) => {
    const P = { parent: g };
    /* collider d'un décor extérieur, donné en coordonnées locales du bâtiment */
    const solid = (lx, lz, hw, h) => {
      g.updateMatrixWorld(true);
      const v = g.localToWorld(new THREE.Vector3(lx, 0, lz)),
        c = { x0: v.x - hw, x1: v.x + hw, z0: v.z - hw, z1: v.z + hw };
      if (h) c.h = h;
      colliders.push(c);
    };
    box(W, 7, D, 0xb388ff, 0, 0, 0, P);
    box(W + 0.4, 0.4, D + 0.4, 0x5d3418, 0, 7, 0, P);
    for (let k = 0; k < 26; k++) {
      const x = -W / 2 + (k * W) / 25;
      const dr = new THREE.Mesh(new THREE.SphereGeometry(0.35 + Math.random() * 0.2, 10, 8), M(0x5d3418, 0.3));
      dr.scale.set(0.8, 1.2 + Math.random() * 0.9, 0.6);
      dr.position.set(x, 6.95 - Math.random() * 0.25, D / 2 + 0.12);
      g.add(dr);
    }
    for (let k = 0; k < 5; k++) {
      const r = new THREE.Mesh(
        new THREE.ConeGeometry(2.6, 2.2, 4),
        M([0xff80ab, 0xffd54f, 0x80deea, 0xa5d6a7, 0xff8a65][k], 0.5),
      );
      r.position.set(-W / 2 + 2.6 + k * 4.7, 8.3, 0);
      r.rotation.y = PI / 4;
      g.add(r);
    }
    for (const [x, c] of [
      [-7, 0xff4081],
      [0, 0x00e5ff],
      [7, 0x76ff03],
    ]) {
      const ch = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.7, 4, 12), caneMat());
      ch.position.set(x, 9, -3);
      g.add(ch);
      choco.chim.push({ g, x, y: 11, z: -3, c });
    }
    for (const x of [-W / 2 + 0.6, W / 2 - 0.6, -3.2, 3.2]) {
      const cn = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, 6.6, 12), caneMat());
      cn.position.set(x, 3.3, D / 2 + 0.5);
      g.add(cn);
      solid(x, D / 2 + 0.5, 0.35);
    }
    box(4.6, 3.6, 0.15, 0x4e2a10, 0, 0, D / 2 + 0.08, P);
    for (let r = 0; r < 3; r++)
      for (let c = 0; c < 2; c++) box(2, 1, 0.1, 0x6d3c1c, -1.05 + c * 2.1, 0.2 + r * 1.15, D / 2 + 0.18, P);
    const l = label('CHOCOLATERIE FANTASTIQUE', '#ff4081', '#fff59d', 10, 1.3, g);
    l.position.set(0, 4.9, D / 2 + 0.12);
    for (const s of [-1, 1]) {
      lolli(s * (W / 2 + 1.6), 4.5, D / 2 - 2, 1.4, s < 0 ? '#ff4081' : '#ffeb3b', s < 0 ? '#ffffff' : '#e91e63', g);
      solid(s * (W / 2 + 1.6), D / 2 - 2, 0.2); /* bâton du suçon géant */
      for (let k = 0; k < 3; k++) {
        const gd = new THREE.Mesh(new THREE.SphereGeometry(0.5, 12, 10), M([0xff5252, 0x69f0ae, 0x40c4ff][k], 0.2));
        gd.position.set(s * (W / 2 - 2 - k * 1.8), 0.5, D / 2 + 2.2);
        gd.castShadow = true;
        g.add(gd);
        solid(s * (W / 2 - 2 - k * 1.8), D / 2 + 2.2, 0.45, 1); /* jujube : on peut sauter dessus */
      }
    }
    for (let k = 0; k < 8; k++) {
      const p = new THREE.Mesh(
        new THREE.BoxGeometry(2.2, 0.04, 1.2),
        M([0xff80ab, 0xfff59d, 0x80deea, 0xa5d6a7][k % 4], 0.6),
      );
      p.position.set(0, 0.075, D / 2 + 1.2 + k * 1.25);
      g.add(p);
    }
  });
  /* intérieur */
  const S = shell(IC, 32, 26, 0xf8bbd0, checker('#fce4ec', '#f8bbd0'), 7);
  const { f, spot, seat, npc, anim } = S,
    ox = S.ox,
    oz = S.oz;
  const ct = chocTex(),
    rm = new THREE.MeshStandardMaterial({ map: ct, roughness: 0.15, metalness: 0.1 });
  rm.map.repeat.set(6, 1);
  const RZ = -4,
    riv = new THREE.Mesh(new THREE.PlaneGeometry(32, 4.4), rm);
  riv.rotation.x = -PI / 2;
  riv.position.set(ox, 0.08, oz + RZ);
  scene.add(riv);
  for (const s of [-1, 1]) f(32, 0.25, 0.3, 0x4e2a10, 0, RZ + s * 2.35, 0, false);
  colliders.push(
    { x0: ox - 16, x1: ox + 2.8, z0: oz + RZ - 2.3, z1: oz + RZ + 2.3, h: 4 },
    { x0: ox + 5.2, x1: ox + 16, z0: oz + RZ - 2.3, z1: oz + RZ + 2.3, h: 4 },
  );
  /* cascade */
  const wm = new THREE.MeshStandardMaterial({ map: ct.clone(), roughness: 0.15, transparent: true, opacity: 0.95 });
  wm.map.needsUpdate = true;
  wm.map.repeat.set(1, 2);
  const wf = new THREE.Mesh(new THREE.PlaneGeometry(4, 6.6), wm);
  wf.rotation.y = PI / 2;
  wf.position.set(ox - 15.75, 3.4, oz + RZ);
  scene.add(wf);
  f(0.6, 6.8, 6, 0xe1bee7, -15.7, RZ, 0, false);
  for (let k = 0; k < 6; k++) {
    const fo = new THREE.Mesh(new THREE.SphereGeometry(0.4 + Math.random() * 0.3, 10, 8), M(0x8d5a32, 0.2));
    fo.position.set(ox - 15 + Math.random(), 0.2, oz + RZ - 1.5 + Math.random() * 3);
    scene.add(fo);
  }
  /* pont en bonbon */
  {
    const br = new THREE.Group();
    for (let k = 0; k < 9; k++) {
      const p = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.15, 0.6), M([0xff80ab, 0xffffff][k % 2], 0.4));
      const u = (k - 4) / 4;
      p.position.set(0, 0.35 + (1 - u * u) * 0.5, u * 2.7);
      p.rotation.x = -u * 0.35;
      br.add(p);
    }
    for (const s of [-1, 1]) {
      const rl = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 5.6, 8), caneMat());
      rl.rotation.x = PI / 2;
      rl.position.set(s * 1.25, 1.3, 0);
      br.add(rl);
      for (const z of [-2.6, 0, 2.6]) zCyl(caneMat(), 0.08, 0.08, 1.2, br, s * 1.25, 0.7, z);
    }
    br.position.set(ox + 4, 0, oz + RZ);
    scene.add(br);
  }
  /* jardin de bonbons (nord) */
  for (const [x, z, r, a, b] of [
    [-11, -10, 1.2, '#ff4081', '#ffffff'],
    [-6, -11.5, 0.9, '#ffeb3b', '#ff5722'],
    [9, -10.5, 1.3, '#00e5ff', '#ffffff'],
    [13, -8.6, 0.8, '#76ff03', '#ffffff'],
  ]) {
    lolli(ox + x, 2.6 + r, oz + z, r, a, b);
    colliders.push({ x0: ox + x - 0.3, x1: ox + x + 0.3, z0: oz + z - 0.3, z1: oz + z + 0.3 });
  }
  for (const [x, z, s] of [
    [-13.5, -11.5, 1.3],
    [5, -11.5, 1],
    [14, -12, 1.1],
    [-8, -8.4, 0.7],
  ]) {
    f(0.5 * s, 1.4 * s, 0.5 * s, 0xfff8e1, x, z, 0, true);
    const cap = new THREE.Mesh(
      new THREE.SphereGeometry(1.1 * s, 16, 10, 0, PI * 2, 0, PI / 2),
      M([0xff5252, 0xff80ab, 0xb388ff, 0xffd54f][Math.round(x) & 3], 0.4),
    );
    cap.position.set(ox + x, 1.4 * s, oz + z);
    cap.castShadow = true;
    scene.add(cap);
    for (let k = 0; k < 6; k++) {
      const d = new THREE.Mesh(new THREE.SphereGeometry(0.14 * s, 8, 6), M(0xffffff, 0.3));
      const a = (k / 6) * 6.28;
      d.position.set(ox + x + Math.cos(a) * 0.65 * s, 1.4 * s + 0.55 * s, oz + z + Math.sin(a) * 0.65 * s);
      scene.add(d);
    }
  }
  {
    const gr = new THREE.Mesh(new THREE.PlaneGeometry(31, 6.4), M(0x9ccc65, 1));
    gr.rotation.x = -PI / 2;
    gr.position.set(ox, 0.02, oz - 9.6);
    scene.add(gr);
  }
  /* fontaine de chocolat */
  {
    f(3, 0.5, 3, 0xd7ccc8, 6.5, -9, 0, true);
    const tiers = [];
    for (let k = 0; k < 3; k++) {
      const ti = new THREE.Mesh(
        new THREE.CylinderGeometry(1.2 - k * 0.35, 1.3 - k * 0.35, 0.15, 24),
        M(0xcfd8dc, 0.2, 0.8),
      );
      ti.position.set(ox + 6.5, 0.9 + k * 0.6, oz - 9);
      scene.add(ti);
      const cv = new THREE.Mesh(
        new THREE.CylinderGeometry(1.15 - k * 0.35, 1.3 - k * 0.35, 0.6, 24, 1, true),
        new THREE.MeshStandardMaterial({ map: ct.clone(), roughness: 0.15, side: THREE.DoubleSide }),
      );
      cv.material.map.needsUpdate = true;
      cv.position.set(ox + 6.5, 0.6 + k * 0.6, oz - 9);
      scene.add(cv);
      tiers.push(cv);
    }
    anim(dt => tiers.forEach(c => (c.material.map.offset.y -= dt * 0.6)));
    spot(
      6.5,
      -7,
      'Tremper une fraise dans le chocolat',
      () => {
        hold('choco');
        toast('Une fraise toute enrobée de chocolat… miam!');
      },
      1.4,
    );
  }
  /* mur de bonbons */
  {
    for (let r = 0; r < 5; r++)
      for (let c = 0; c < 14; c++) {
        const m = new THREE.Mesh(
          new THREE.SphereGeometry(0.22, 10, 8),
          M([0xff5252, 0x69f0ae, 0x40c4ff, 0xffeb3b, 0xe040fb, 0xff9100][(r * 3 + c) % 6], 0.15),
        );
        m.position.set(ox - 7 + c * 1, 1 + r * 0.7, oz - 12.75);
        scene.add(m);
      }
    f(15, 4.4, 0.2, 0xfce4ec, 0, -12.95, 0.4, false);
    spot(
      -0.5,
      -11.6,
      'Goûter un bonbon magique',
      () => {
        const r = Math.floor(Math.random() * 4);
        if (r === 0) {
          setFx(1.3, 20, 'Bonbon turbo');
          toast('Bonbon turbo! Tu cours super vite pendant 20 secondes!');
        } else if (r === 1) {
          toast('Bonbon pétillant! Ça explose de saveurs dans ta bouche!');
          for (let k = 0; k < 8; k++) noise(0.05, 3000, 0.05);
        } else if (r === 2) {
          hold('popsicle');
          toast('Un bonbon glacé à la framboise!');
        } else toast('Saveur mystère : tarte au sucre de la Beauce!');
      },
      1.6,
    );
  }
  /* barbe à papa */
  {
    f(1.4, 1, 1.4, 0xff80ab, -4, -8.4);
    const cc = new THREE.Mesh(blob(0.6), M(0xf8bbd0, 1));
    cc.position.set(ox - 4, 1.6, oz - 8.4);
    scene.add(cc);
    anim(() => {
      cc.rotation.y += 0.08;
      cc.scale.setScalar(1 + Math.sin(PV.t * 2) * 0.1);
    });
    spot(-4, -7, 'Barbe à papa géante', () => toast('Une barbe à papa grosse comme ta tête!'), 1.3);
  }
  /* bateau sur la rivière */
  {
    const bt = new THREE.Group();
    const hull = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.6, 3), M(0xff4081, 0.4));
    hull.position.y = 0.25;
    bt.add(hull);
    const prow = new THREE.Mesh(new THREE.ConeGeometry(0.8, 1.4, 4), M(0xff4081, 0.4));
    prow.rotation.x = PI / 2;
    prow.rotation.y = PI / 4;
    prow.position.set(0, 0.25, 2.1);
    bt.add(prow);
    box(1.5, 0.12, 0.6, 0xfff59d, 0, 0.55, -0.6, { parent: bt });
    lolli(0, 1.8, -1.3, 0.4, '#ffeb3b', '#e91e63', bt);
    bt.position.set(ox - 12, 0, oz + RZ);
    bt.rotation.y = PI / 2;
    scene.add(bt);
    choco.boat = bt;
    f(3, 0.3, 1.6, 0x8d6e4a, -12, RZ + 3, 0, false);
    spot(
      -12,
      RZ + 3.4,
      'Faire un tour de bateau sur la rivière',
      () => {
        const bx = bt.position.x,
          bz = bt.position.z;
        setPose('sit', bx, bz, PI / 2, 'chair', [ox - 12, oz + RZ + 3.6], 0.62);
        choco.ride = { t0: PV.t };
        toast('Tout le monde à bord! On descend la rivière de chocolat!');
        [523, 659, 784].forEach((n, k) => tone(n, 0.25, k * 0.15, 'triangle', 0.1));
      },
      1.4,
    );
    anim(dt => {
      rm.map.offset.x -= dt * 0.25;
      wm.map.offset.y += dt * 0.8;
      const R = choco.ride;
      let x;
      if (R) {
        const u = (PV.t - R.t0) / 16;
        if (u >= 1 || !PV.pose) {
          choco.ride = null;
          if (PV.pose) {
            standUp();
            PV.player.position.set(ox - 12, 0, oz + RZ + 3.6);
          }
          x = ox - 12;
        } else {
          const v = u < 0.5 ? u * 2 : 2 - u * 2;
          x = ox - 12.5 + (Math.sin((v - 0.5) * PI) * 0.5 + 0.5) * 12.5;
          bt.rotation.y = u < 0.5 ? PI / 2 : -PI / 2;
          PV.player.position.set(x, -0.18 + Math.sin(PV.t * 2) * 0.05, oz + RZ);
          PV.face = bt.rotation.y;
          PV.player.rotation.y = PV.face;
        }
      } else {
        x = ox - 12;
        bt.rotation.y = PI / 2;
      }
      bt.position.set(x, Math.sin(PV.t * 2) * 0.05, oz + RZ);
    });
  }
  /* ligne de production (sud) */
  {
    const LZ = 4,
      bm = new THREE.MeshStandardMaterial({ map: stripeTex('#455a64', '#37474f'), roughness: 0.6 });
    bm.map.repeat.set(10, 1);
    f(20, 0.9, 1, 0x9e9e9e, -3, LZ, 0, true);
    const belt = box(20, 0.04, 0.9, 0, ox - 3, 0.9, oz + LZ, { mat: bm, shadow: false });
    f(2.4, 2.6, 1.8, 0x7b4a26, -12, LZ, 0, true);
    {
      const pot = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 0.9, 1.2, 20), M(0xcfd8dc, 0.2, 0.8));
      pot.position.set(ox - 12, 3.2, oz + LZ);
      scene.add(pot);
      const sp = new THREE.Mesh(new THREE.CylinderGeometry(1.05, 1.05, 0.05, 20), rm);
      sp.position.set(ox - 12, 3.78, oz + LZ);
      scene.add(sp);
      const st = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.4, 0.1), M(0x8d6e4a, 0.6));
      st.position.set(ox - 12, 4, oz + LZ);
      scene.add(st);
      anim(() => {
        st.rotation.z = Math.sin(PV.t * 2) * 0.4;
        st.position.x = ox - 12 + Math.sin(PV.t * 2) * 0.3;
      });
    }
    {
      const wr = new THREE.Group();
      box(2.2, 2.4, 1.6, 0xff4081, 0, 0, 0, { parent: wr });
      box(2.3, 0.5, 1.7, 0xffeb3b, 0, 2.4, 0, { parent: wr });
      const lt = new THREE.Mesh(new THREE.SphereGeometry(0.2, 10, 8), emit(0x76ff03));
      lt.position.set(0, 3.1, 0);
      wr.add(lt);
      wr.position.set(ox, 0, oz + LZ);
      scene.add(wr);
      colliders.push({ x0: ox - 1.1, x1: ox + 1.1, z0: oz + LZ - 0.8, z1: oz + LZ + 0.8 });
      anim(() => (lt.material.emissiveIntensity = 0.6 + Math.abs(Math.sin(PV.t * 5))));
    }
    {
      const l = label('EMBALLEUSE', '#ff4081', '#fff', 2, 0.4);
      l.position.set(ox, 2, oz + LZ + 0.82);
    }
    const geoL = new THREE.SphereGeometry(0.2, 10, 8),
      geoB = new THREE.BoxGeometry(0.6, 0.12, 0.3),
      mL = M(0x5d3418, 0.2),
      wrapC = [0xe53935, 0x1e88e5, 0x8e24aa, 0x43a047, 0xff9100].map(c => M(c, 0.4));
    for (let k = 0; k < 14; k++) {
      const m = new THREE.Mesh(geoL, mL);
      m.castShadow = true;
      scene.add(m);
      choco.bars.push({ m, s: k * 1.3, c: k % 5 });
    }
    anim(dt => {
      bm.map.offset.x -= dt * 0.4;
      for (const b of choco.bars) {
        b.s += dt * 0.8;
        if (b.s > 18.2) {
          b.s -= 18.2;
          choco.count++;
          b.c = (b.c + 1) % 5;
        }
        const x = ox - 11 + b.s;
        b.m.position.set(x, 1.02, oz + LZ);
        if (x < ox - 9.5) {
          b.m.geometry = geoL;
          b.m.material = mL;
          b.m.scale.set(1, 0.6, 1);
        } else if (x < ox) {
          b.m.geometry = geoB;
          b.m.material = mL;
          b.m.scale.set(1, 1, 1);
        } else {
          b.m.geometry = geoB;
          b.m.material = wrapC[b.c];
          b.m.scale.set(1.08, 1.3, 1.1);
        }
      }
    });
    f(3, 0.9, 1.4, 0xd7ccc8, 9, LZ, 0, true);
    for (let k = 0; k < 6; k++)
      f(
        0.5,
        0.3,
        0.4,
        [0xe53935, 0x1e88e5, 0xffeb3b][k % 3],
        8 + (k % 3) * 0.6,
        LZ - 0.3 + Math.floor(k / 3) * 0.6,
        0.9,
        false,
      );
    spot(
      9,
      LZ + 1.4,
      'Remplir une boîte de chocolats (+5 $)',
      () => {
        if (choco.count - choco.last < 10) return toast('Pas assez de tablettes emballées : attends la machine.');
        choco.last = choco.count;
        PV.money += 5;
        hud();
        kaching();
        toast('Une belle boîte de chocolats prête à vendre! +5 $');
      },
      1.4,
    );
    spot(
      -12,
      LZ + 1.6,
      'Brasser le chocolat',
      () => {
        toast('Le chocolat fondu est lisse et brillant!');
        noise(0.6, 250, 0.2);
      },
      1.4,
    );
    spot(
      0,
      LZ + 1.6,
      'Goûter une tablette',
      () => {
        hold('choco');
        toast(
          [
            'Chocolat au lait et érable!',
            'Chocolat noir 70 %, intense!',
            'Chocolat blanc aux framboises!',
            'Chocolat aux noisettes croquantes!',
          ][Math.floor(Math.random() * 4)],
        );
      },
      1.3,
    );
  }
  /* boutique près de la porte */
  {
    f(4, 1.1, 1, 0x6d3c1c, 9, 9.5);
    f(4.2, 0.08, 1.2, 0xff80ab, 9, 9.5, 1.1, false);
    npc(9, 8.4, 0, { top: 'long', hat: 'beanie', hatC: 0xffffff }, true, 0xff80ab, 0x4e2a10);
    spot(
      9,
      10.8,
      'Acheter des friandises (2 $)',
      () =>
        panel(
          'Boutique de la chocolaterie',
          '<div class="gbtns">' +
            [
              ['choco', 'Tablette de chocolat'],
              ['icecream', 'Crème glacée au chocolat'],
              ['popsicle', 'Sucette glacée'],
              ['donut', 'Beigne au chocolat'],
            ]
              .map(([k, n]) => `<button data-a="${k}"><b>${n}</b> · 2 $</button>`)
              .join('') +
            '</div>',
          a => {
            closeMenu();
            if (PV.money < 2) return toast('Il te faut 2 $.');
            PV.money -= 2;
            hud();
            hold(a);
            toast('Miam!');
          },
        ),
      1.4,
    );
    for (let k = 0; k < 5; k++)
      lolli(
        ox - 13 + k * 1.4,
        1.6,
        oz + 11.6,
        0.45,
        ['#ff4081', '#ffeb3b', '#00e5ff', '#76ff03', '#e040fb'][k],
        '#ffffff',
      );
    colliders.push({ x0: ox - 13.3, x1: ox - 7.1, z0: oz + 11.35, z1: oz + 11.85 }); /* rangée de suçons */
  }
  /* chocolatiers */
  for (const [x, z, r, fe] of [
    [-12, 2.6, 0, false],
    [-3, 2.6, 0, true],
    [3, 5.4, PI, false],
    [9, 2.4, 0, true],
    [-9, -7.2, PI, true],
    [11, -6.8, PI / 2, false],
  ]) {
    const w = npc(x, z, r, { top: 'long', hat: 'beanie', hatC: 0xffffff }, fe, 0xffffff, 0x6d3c1c);
    const ph = x;
    anim(() => {
      w.userData.arms[1].rotation.x = -0.9 + Math.sin(PV.t * 2 + ph) * 0.4;
      w.userData.arms[0].rotation.x = -0.6 + Math.sin(PV.t * 1.5 + ph) * 0.2;
    });
  }
  insideAnims[IC].forEach(fn => fn(0));
}
export function updateChocoOut(dt) {
  if (PV.inside >= 0) return;
  const P = PV.player.position;
  if (Math.hypot(P.x - 27, P.z + 138) > 80) return;
  if (Math.random() < dt * 6) {
    const c = choco.chim[Math.floor(Math.random() * choco.chim.length)];
    if (c) {
      const v = new THREE.Vector3(c.x, c.y, c.z);
      c.g.localToWorld(v);
      const m = new THREE.Mesh(
        new THREE.SphereGeometry(0.5, 10, 8),
        new THREE.MeshStandardMaterial({ color: c.c, transparent: true, opacity: 0.7, roughness: 1 }),
      );
      m.position.copy(v);
      scene.add(m);
      choco.smoke.push({ m, t: 0 });
    }
  }
  for (let k = choco.smoke.length - 1; k >= 0; k--) {
    const s = choco.smoke[k];
    s.t += dt;
    s.m.position.y += dt * 1.6;
    s.m.position.x += dt * 0.4;
    s.m.scale.setScalar(1 + s.t * 0.8);
    s.m.material.opacity = Math.max(0, 0.7 - s.t * 0.18);
    if (s.t > 4) {
      scene.remove(s.m);
      s.m.material.dispose();
      choco.smoke.splice(k, 1);
    }
  }
}
