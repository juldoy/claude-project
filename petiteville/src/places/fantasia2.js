import * as THREE from 'three';
import { PV } from '../core/state.js';
import { noise, tone } from '../audio.js';
import { SKINS, person } from '../characters.js';
import { PI, camera, scene } from '../core/engine.js';
import { M, blob, box, checker, colliders, emit, label } from '../core/textures.js';
import { propSign } from '../world/props.js';
import { insideAnims, placeBld, shell } from './buildings.js';
import { B, spots } from './city.js';
import { PARK, RIDE, _rv, rideBoard, rideEnd, rider, scream } from './fantasia.js';
import { stripeTex } from './industrie.js';
import { mapLabels } from './zoo.js';
import { angDiff } from '../player/player.js';
import { toast } from '../ui/hud.js';

/* ---------- PARC FANTASIA : files d'attente, nouveaux manèges, manège intérieur ---------- */
/* gens qui attendent dans les files (s'écartent contre la corde pour laisser passer le joueur) */
export const QUEUES = [];
/* file d'attente en zigzag : (bx,bz) = point d'embarquement, ang = direction vers l'entrée de la file.
   Couloirs de 1,45 m : un PNJ collé à la corde (0,3 m) + le joueur (0,9 m) y passent côte à côte. */
export function queueLine(bx, bz, ang, name, spotRef, lat = 1, b0 = -0.6) {
  const fx = Math.sin(ang),
    fz = Math.cos(ang),
    rx = Math.cos(ang) * lat,
    rz = -Math.sin(ang) * lat,
    L = 6,
    lanes = 3,
    W = 1.45;
  const pm = M(0xb0bec5, 0.3, 0.8),
    rm = M(0xc62828, 0.5);
  const P = (a, b) => [bx + fx * a + rx * b, bz + fz * a + rz * b];
  const post = (a, b) => {
    const [x, z] = P(a, b);
    const m = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.07, 1, 8), pm);
    m.position.set(x, 0.5, z);
    scene.add(m);
  };
  const rope = (a0, b0, a1, b1) => {
    const [x0, z0] = P(a0, b0),
      [x1, z1] = P(a1, b1),
      len = Math.hypot(x1 - x0, z1 - z0);
    const r = new THREE.Mesh(new THREE.BoxGeometry(len, 0.05, 0.05), rm);
    r.position.set((x0 + x1) / 2, 0.85, (z0 + z1) / 2);
    r.rotation.y = -Math.atan2(z1 - z0, x1 - x0);
    scene.add(r);
    colliders.push({
      x0: Math.min(x0, x1) - 0.06,
      x1: Math.max(x0, x1) + 0.06,
      z0: Math.min(z0, z1) - 0.06,
      z1: Math.max(z0, z1) + 0.06,
      h: 99,
    });
  };
  for (let l = 0; l <= lanes; l++) {
    const b = b0 + l * W;
    for (let a = 1; a <= L; a += 1.25) post(a, b);
    if (l === 0 || l === lanes) rope(1, b, L, b);
    else if (l % 2) rope(1, b, L - 1.2, b);
    else rope(2.2, b, L, b);
  }
  rope(1, b0 + W, 1, b0 + W * lanes);
  rope(L, b0, L, b0 + W * lanes - W);
  const fl = new THREE.Mesh(new THREE.BoxGeometry(W * lanes, 0.02, L), M(0x90a4ae, 0.95));
  fl.rotation.y = ang;
  const [cx, cz] = P(0.5 + L / 2, b0 + (W * lanes) / 2);
  fl.position.set(cx, 0.03, cz);
  scene.add(fl);
  /* pancarte plantée sur la corde extérieure, à côté de l'entrée (avant : son poteau était au milieu de l'entrée et la bloquait) */
  const [ex, ez] = P(L - 0.35, b0 + W * lanes);
  const sg = label("FILE D'ATTENTE", '#2e7d32', '#ffffff', 2.4, 0.5);
  sg.position.set(ex, 2.2, ez);
  sg.rotation.y = ang;
  const sg2 = label("FILE D'ATTENTE", '#2e7d32', '#ffffff', 2.4, 0.5);
  sg2.position.set(ex, 2.2, ez);
  sg2.rotation.y = ang + PI;
  const qm = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 2, 8), pm);
  qm.position.set(ex, 1, ez);
  scene.add(qm);
  const ar = label('▼ ENTRÉE ▼', '#ffeb3b', '#1b1b1b', 1.6, 0.4);
  ar.position.set(ex, 1.6, ez);
  ar.rotation.y = ang;
  propSign([sg, sg2, qm, ar], [qm], 0.06);
  const [ox2, oz2] = P(0.2, 0);
  const sg3 = label('EMBARQUEMENT', '#c62828', '#ffffff', 2.2, 0.45);
  sg3.position.set(ox2, 2.4, oz2);
  sg3.rotation.y = ang;
  const Q = { x: P(L / 2, 0.9)[0], z: P(L / 2, 0.9)[1], ppl: [], P, L, W, lanes, b0 };
  QUEUES.push(Q);
  for (let k = 0; k < 3; k++) {
    const a = 1.8 + k * 1.4,
      l = k % lanes,
      b = b0 + W * l + W / 2,
      [x, z] = P(a, b);
    const p = person(
      [0xe53935, 0x43a047, 0xfdd835, 0x1e88e5][k % 4],
      [0x2c3e50, 0x5b7fa6][k % 2],
      SKINS[(k * 2 + 1) % 5],
      [0x3b2a1a, 0x111111][k % 2],
      k % 2 === 0,
    );
    p.position.set(x, 0, z);
    const rot = ang + PI + (k % 2 ? 0.3 : -0.2);
    p.rotation.y = rot;
    /* on ne traverse pas les gens dans la file : collider qui suit le PNJ quand il s'écarte.
       Côté où il se colle : la corde du bord extérieur de la file (couloirs 0 et 2) ou côté entrée (couloir 1). */
    const side = l === 0 ? -1 : 1,
      off = W / 2 - 0.23,
      c = { x0: x - 0.25, x1: x + 0.25, z0: z - 0.25, z1: z + 0.25, h: 99 };
    colliders.push(c);
    Q.ppl.push({
      g: p,
      x,
      z,
      rot,
      c,
      s: 0,
      sx: rx * side * off,
      sz: rz * side * off,
      face: Math.atan2(-rx * side, -rz * side),
    });
  }
  if (spotRef) {
    const [sx, sz] = P(L + 0.4, b0 + W * (lanes - 0.5));
    spots.push({ x: sx, z: sz, r: 1.6, where: -1, label: spotRef.label, act: spotRef.act });
  }
}
export function buildFantasia2() {
  const cw = PV.curWhere;
  PV.curWhere = -1;
  const pm = M(0xffe0b2, 0.95);
  const seg = (ax, az, bx, bz, w = 4) => {
    const L = Math.hypot(bx - ax, bz - az) + w;
    const s = new THREE.Mesh(
      new THREE.BoxGeometry(Math.abs(bx - ax) > 0.1 ? L : w, 0.05, Math.abs(bx - ax) > 0.1 ? w : L),
      pm,
    );
    s.position.set((ax + bx) / 2, 0.021, (az + bz) / 2);
    s.receiveShadow = true;
    scene.add(s);
  };
  const sp = l => spots.find(s => s.where === -1 && s.label === l);
  /* files d'attente des manèges existants */
  /* montagne russe : file le long du quai de la station (entrée à l'est, près de l'allée) */
  queueLine(-179.4, -101.2, PI / 2, '', null, -1, -1.1); /* décalée vers la station : ne touche pas l'allée z -97,5 */
  /* grande roue : file au sud du quai d'embarquement, entrée sur l'allée du bateau pirate */
  queueLine(-116.1, -125.6, 0, '', null);
  seg(-112.8, -118, -104, -118, 3);
  queueLine(-118, -34, 0, '', sp('Monter sur un cheval du carrousel'));
  queueLine(-186, -57.4, 0, '', sp('Embarquer : LA CHUTE LIBRE'));
  queueLine(-150, -47.6, 0, '', sp('Embarquer : SAUTE-GRENOUILLE'), -1);
  queueLine(-134, -67, 0, '', sp('Monter dans les chaises volantes'));
  /* ===== BATEAU PIRATE ===== */
  {
    /* coque en « banane » : le dessous suit un arc centré sur l'axe, comme un vrai bateau pirate, donc il ne touche
       jamais le sol en oscillant ; rangées en gradins de chaque côté, face au centre du bateau, avec barre de sécurité */
    const C = { x: -92, y: 9, z: -118 },
      piv = new THREE.Group(),
      Ro = 8.3,
      SPAN = 0.72;
    piv.position.set(C.x, C.y, C.z);
    scene.add(piv);
    const wd = M(0x6d4c41, 0.8),
      dk = M(0x4e342e, 0.8),
      gold = M(0xffd54f, 0.4, 0.5),
      steel = M(0x37474f, 0.5);
    for (const s of [-1, 1]) {
      for (const dz of [-3.2, 3.2]) {
        const lg = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.35, Math.hypot(C.y, 3.2), 8), steel);
        lg.position.set(C.x + s * 3.4, C.y / 2, C.z + dz / 2);
        lg.rotation.x = -Math.atan2(dz, C.y);
        lg.castShadow = true;
        scene.add(lg);
      }
      colliders.push({ x0: C.x + s * 3.4 - 0.5, x1: C.x + s * 3.4 + 0.5, z0: C.z - 3.7, z1: C.z + 3.7, h: 99 });
    }
    const ax = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 7.2, 10), steel);
    ax.rotation.z = PI / 2;
    ax.position.set(C.x, C.y, C.z);
    scene.add(ax);
    /* bandes de l'arc (r1 → r2, angles a0 → a1 depuis la verticale), extrudées en largeur w, centrées en x = x0 */
    const arcBand = (r1, r2, a0, a1, w, x0, m, r2b = r2) => {
      const sh = new THREE.Shape(),
        N = 24;
      for (let i = 0; i <= N; i++) {
        const a = a0 + ((a1 - a0) * i) / N;
        if (i) sh.lineTo(Math.sin(a) * r1, -Math.cos(a) * r1);
        else sh.moveTo(Math.sin(a) * r1, -Math.cos(a) * r1);
      }
      for (let i = N; i >= 0; i--) {
        const a = a0 + ((a1 - a0) * i) / N,
          u = Math.abs((2 * i) / N - 1),
          r = r2 + (r2b - r2) * u * u * u;
        sh.lineTo(Math.sin(a) * r, -Math.cos(a) * r);
      }
      const g = new THREE.ExtrudeGeometry(sh, { depth: w, bevelEnabled: false, curveSegments: 1 });
      g.translate(0, 0, -w / 2);
      g.rotateY(PI / 2);
      const me = new THREE.Mesh(g, m);
      me.position.x = x0;
      me.castShadow = true;
      piv.add(me);
      return me;
    };
    const Rd = 7.35;
    arcBand(Ro, Rd, -SPAN, SPAN, 3, 0, wd); /* coque + pont incurvé */
    arcBand(Ro - 0.25, Ro - 0.45, -SPAN, SPAN, 3.04, 0, gold); /* liseré doré */
    for (const s of [-1, 1]) {
      /* bastingage des deux côtés : plus haut aux extrémités (proue et poupe relevées) */
      arcBand(Rd + 0.05, Rd - 0.95, -SPAN, SPAN, 0.14, s * 1.45, dk, 5.6);
      arcBand(Rd - 0.95, Rd - 1.05, -SPAN * 0.92, SPAN * 0.92, 0.2, s * 1.45, gold);
    }
    for (const s of [-1, 1]) {
      /* proue / poupe : cloison verticale au bout du pont + figure de proue à l'extérieur */
      const e = new THREE.Mesh(new THREE.BoxGeometry(3, 1.9, 0.2), dk);
      e.position.set(0, -Math.cos(SPAN) * Rd + 0.9, s * 4.8);
      piv.add(e);
      const fh = new THREE.Mesh(new THREE.ConeGeometry(0.3, 1.5, 6), gold);
      fh.position.set(0, -4.5, s * 5.15);
      fh.rotation.x = s * (PI / 2 - 0.5);
      piv.add(fh);
    }
    /* bras de suspension à l'extérieur de la coque (en V vers les deux bouts), comme une vraie nacelle */
    for (const s of [-1, 1])
      for (const a of [-0.42, 0, 0.42]) {
        const L = Rd - 0.6,
          arm = new THREE.Mesh(new THREE.BoxGeometry(0.28, L, 0.28), steel);
        arm.position.set(s * 1.75, (-Math.cos(a) * L) / 2, (Math.sin(a) * L) / 2);
        arm.rotation.x = a;
        arm.castShadow = true;
        piv.add(arm);
      }
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.15, 5.2, 8), dk);
    mast.position.set(0, -Rd + 2.6, 0);
    piv.add(mast);
    const sail = new THREE.Mesh(
      new THREE.PlaneGeometry(2.6, 2.2),
      new THREE.MeshStandardMaterial({ color: 0xfafafa, side: THREE.DoubleSide, roughness: 0.9 }),
    );
    sail.position.set(0, -Rd + 3.4, 0.12);
    piv.add(sail);
    const flag = new THREE.Mesh(
      new THREE.PlaneGeometry(1, 0.6),
      new THREE.MeshStandardMaterial({ color: 0x111111, side: THREE.DoubleSide }),
    );
    flag.position.set(0.5, -Rd + 5, 0);
    flag.rotation.y = PI / 2;
    piv.add(flag);
    const sk = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 6), M(0xffffff, 0.5));
    sk.position.set(0.5, -Rd + 5, 0.02);
    piv.add(sk);
    /* rangées en gradins : 4 de chaque côté du mât, 3 places chacune, dos vers le bout du bateau */
    const seats = [];
    [0.13, 0.26, 0.39, 0.52].forEach((a0, r) => {
      for (const s of [-1, 1]) {
        const a = s * a0,
          zc = Math.sin(a) * Rd,
          yf = -Math.cos(a) * Rd + 0.05; /* plancher de la rangée (sur le pont) */
        const st = new THREE.Mesh(new THREE.BoxGeometry(2.76, 0.5, 0.95), wd);
        st.position.set(0, yf - 0.25, zc);
        piv.add(st);
        const bn = new THREE.Mesh(new THREE.BoxGeometry(2.7, 0.12, 0.5), M(0xc62828, 0.6));
        bn.position.set(0, yf + 0.45, zc + s * 0.15);
        piv.add(bn);
        const bk = new THREE.Mesh(new THREE.BoxGeometry(2.7, 0.7, 0.1), M(0xc62828, 0.6));
        bk.position.set(0, yf + 0.8, zc + s * 0.42);
        piv.add(bk);
        const lb = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 2.6, 6), gold);
        lb.rotation.z = PI / 2;
        lb.position.set(0, yf + 0.85, zc - s * 0.25);
        piv.add(lb);
        for (const sx of [-0.85, 0, 0.85]) {
          const seat = new THREE.Object3D();
          seat.position.set(sx, yf + 0.68, zc + s * 0.12);
          seat.rotation.y = s > 0 ? PI : 0;
          piv.add(seat);
          seats.push(seat);
          const k = seats.length;
          if (k % 3 === r % 3 && k % 2) rider(seat, k);
        }
      }
    });
    {
      const l = label('LE BATEAU PIRATE', '#4e342e', '#ffd54f', 5, 0.8);
      l.position.set(C.x + 6.5, 3, C.z - 5.2);
      const p = box(0.12, 2.6, 0.12, 0x5d4037, C.x + 6.5, 0, C.z - 5.3);
      propSign([l, p], [p]);
    }
    box(2, 0.35, 8, 0x8d6e63, C.x + 2.6, 0, C.z, { shadow: false, step: true });
    const PS = { piv, seats, ph: 0 };
    PARK.pirate = PS;
    mapLabels.push({ n: 'Bateau pirate', door: { x: C.x, z: C.z } });
    const act = () => {
      if (PS.ph > 5) return toast('Le bateau est en mer! Attends le prochain départ.');
      /* place libre la plus au bout (là où ça brasse le plus) */
      const free = seats.findLast(s => !s.children.length);
      PS.ph = Math.min(PS.ph, 3.5);
      rideBoard('pirate', free, [C.x + 3.6, C.z], () => -PI / 2);
      /* caméra embarquée : derrière la tête, du côté du bout, regarde vers le centre du bateau (bouge avec lui) */
      const sz = Math.sign(free.position.z),
        cp = new THREE.Vector3(),
        cl = new THREE.Vector3(),
        cr = { p: cp, l: cl };
      RIDE.camFn = () => {
        piv.updateWorldMatrix(true, false);
        cp.set(free.position.x * 0.6, free.position.y + 1.45, free.position.z + sz * 0.35);
        cl.set(0, -5.6, 0);
        piv.localToWorld(cp);
        piv.localToWorld(cl);
        return cr;
      };
      toast("À l'abordage, moussaillon!");
    };
    const s0 = { x: C.x + 3.6, z: C.z, r: 2.2, where: -1, label: 'Monter dans le bateau pirate', act };
    spots.push(s0);
    /* file vers le sud, hors des pattes du bateau ; allée au sud des pattes */
    queueLine(C.x + 4.4, C.z + 1, 0, '', null);
    seg(-104, -109.1, -84.5, -109.1, 3);
  }
  /* ===== TASSES TOURNANTES ===== */
  {
    const C = { x: -92, z: -50 },
      top = new THREE.Group();
    top.position.set(C.x, 0, C.z);
    scene.add(top);
    const pl = new THREE.Mesh(
      new THREE.CylinderGeometry(6.5, 6.5, 0.35, 40),
      new THREE.MeshStandardMaterial({ map: stripeTex('#ce93d8', '#f3e5f5'), roughness: 0.5 }),
    );
    pl.position.y = 0.18;
    top.add(pl);
    const tp = new THREE.Mesh(new THREE.SphereGeometry(1.1, 16, 10, 0, PI * 2, 0, PI / 2), M(0xffd54f, 0.4));
    tp.position.y = 0.35;
    top.add(tp);
    colliders.push({ x0: C.x - 6, x1: C.x + 6, z0: C.z - 6, z1: C.z + 6, h: 0.35 });
    const cups = [];
    for (let k = 0; k < 5; k++) {
      const a = (k / 5) * PI * 2,
        tt = new THREE.Group();
      tt.position.set(Math.cos(a) * 4, 0.35, Math.sin(a) * 4);
      top.add(tt);
      const cm = M([0xe53935, 0x1e88e5, 0x43a047, 0xfdd835, 0x8e24aa][k], 0.35);
      const cup = new THREE.Mesh(
        new THREE.CylinderGeometry(1.1, 0.8, 1.1, 20, 1, true),
        new THREE.MeshStandardMaterial({ color: cm.color, roughness: 0.35, side: THREE.DoubleSide }),
      );
      cup.position.y = 0.6;
      tt.add(cup);
      const bt = new THREE.Mesh(new THREE.CircleGeometry(0.8, 20), cm);
      bt.rotation.x = -PI / 2;
      bt.position.y = 0.06;
      tt.add(bt);
      const hd = new THREE.Mesh(new THREE.TorusGeometry(0.35, 0.08, 8, 16, PI), cm);
      hd.position.set(1.05, 0.6, 0);
      hd.rotation.z = -PI / 2;
      tt.add(hd);
      const wh = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.25, 0.5, 10), M(0xffffff, 0.4));
      wh.position.y = 0.3;
      tt.add(wh);
      const seats = [];
      for (const sa of [0, PI]) {
        const seat = new THREE.Object3D();
        seat.position.set(Math.cos(sa) * 0.55, 0.45, Math.sin(sa) * 0.55);
        seat.rotation.y = -sa - PI / 2;
        tt.add(seat);
        seats.push(seat);
      }
      if (k % 2) rider(seats[1], k);
      cups.push({ tt, seats, sp: 0.8 + k * 0.3 });
    }
    {
      const l = label('TASSES TOURNANTES', '#8e24aa', '#ffffff', 5, 0.8);
      l.position.set(C.x - 7.5, 2.6, C.z + 5);
      const p = box(0.12, 2.2, 0.12, 0x5d4037, C.x - 7.5, 0, C.z + 4.9);
      propSign([l, p], [p]);
    }
    const TC = { top, cups, ph: 0, C };
    PARK.cups = TC;
    mapLabels.push({ n: 'Tasses tournantes', door: C });
    const act = () => {
      if (TC.ph > 5) return toast('Les tasses tournent! Attends le prochain tour.');
      let best = null,
        bd = 1e9;
      cups.forEach(c =>
        c.seats.forEach(s => {
          if (s.children.length) return;
          s.getWorldPosition(_rv);
          const d = _rv.distanceTo(PV.player.position);
          if (d < bd) {
            bd = d;
            best = s;
          }
        }),
      );
      TC.ph = Math.min(TC.ph, 3.5);
      rideBoard('cups', best, [C.x, C.z + 7.4], () => {
        best.getWorldPosition(_rv);
        return Math.atan2(_rv.x - C.x, _rv.z - C.z) + PI;
      });
      toast('Ça va tourner!');
    };
    const s0 = { x: C.x, z: C.z + 7.2, r: 2.2, where: -1, label: 'Monter dans une tasse', act };
    spots.push(s0);
    queueLine(C.x, C.z + 7.5, 0, '', s0);
    seg(-104, -34.6, -89.7, -34.6, 3);
  }
  /* ===== AUTOS TAMPONNEUSES ===== */
  {
    const C = { x: -120, z: -108 },
      AW = 14,
      AD = 10;
    const fl = new THREE.Mesh(new THREE.PlaneGeometry(AW, AD), M(0x90a4ae, 0.3, 0.7));
    fl.rotation.x = -PI / 2;
    fl.position.set(C.x, 0.05, C.z);
    scene.add(fl);
    for (const [w, d, x, z] of [
      [AW + 0.6, 0.3, 0, -AD / 2],
      [AW + 0.6, 0.3, 0, AD / 2],
      [0.3, AD, -AW / 2, 0],
      [0.3, AD, AW / 2, 0],
    ]) {
      if (z === AD / 2) {
        box(AW / 2 - 1.5, 0.6, 0.3, 0xfdd835, C.x - AW / 4 - 0.75, 0, C.z + z, { col: true });
        box(AW / 2 - 1.5, 0.6, 0.3, 0xfdd835, C.x + AW / 4 + 0.75, 0, C.z + z, { col: true });
      } else box(w, 0.6, d, 0xfdd835, C.x + x, 0, C.z + z, { col: true });
    }
    for (const [x, z] of [
      [-AW / 2, -AD / 2],
      [AW / 2, -AD / 2],
      [-AW / 2, AD / 2],
      [AW / 2, AD / 2],
    ])
      box(0.25, 4.5, 0.25, 0x37474f, C.x + x, 0, C.z + z, { shadow: false });
    const rf = new THREE.Mesh(
      new THREE.BoxGeometry(AW + 1, 0.3, AD + 1),
      new THREE.MeshStandardMaterial({ map: stripeTex('#e53935', '#ffffff'), roughness: 0.5 }),
    );
    rf.position.set(C.x, 4.6, C.z);
    scene.add(rf);
    {
      const l = label('AUTOS TAMPONNEUSES', '#e53935', '#ffffff', 6, 0.8);
      l.position.set(C.x, 5.2, C.z + AD / 2 + 0.6);
    }
    const cars = [];
    for (let k = 0; k < 6; k++) {
      const g = new THREE.Group();
      const b = new THREE.Mesh(
        new THREE.BoxGeometry(1.3, 0.5, 1.8),
        M([0xe53935, 0x1e88e5, 0x43a047, 0xfdd835, 0x8e24aa, 0xff7043][k], 0.3),
      );
      b.position.y = 0.35;
      g.add(b);
      const bm = new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.12, 8, 20), M(0x212121, 0.6));
      bm.rotation.x = PI / 2;
      bm.scale.set(0.8, 1.05, 1);
      bm.position.y = 0.25;
      g.add(bm);
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 3.6, 4), M(0x9e9e9e, 0.3, 0.8));
      pole.position.set(0, 2.2, -0.7);
      g.add(pole);
      const seat = new THREE.Object3D();
      seat.position.set(0, 0.55, -0.2);
      g.add(seat);
      g.position.set(C.x - 5 + k * 2, 0.05, C.z + (k % 2 ? 2 : -2));
      g.rotation.order = 'YXZ';
      g.rotation.y = Math.random() * 6;
      scene.add(g);
      const p = k > 0 ? rider(seat, k) : null;
      /* vx/vz : vitesse (m/s), w : rotation (rad/s), tx/tz : bascule de la caisse au choc (ressort) */
      cars.push({
        g,
        seat,
        p,
        h: g.rotation.y,
        vx: 0,
        vz: 0,
        w: 0,
        tx: 0,
        tz: 0,
        tvx: 0,
        tvz: 0,
        tgt: null,
        aiT: 0,
        back: 0,
        joy: 0,
      });
    }
    const BC = { cars, C, AW, AD, rideT: 0, bumps: 0 };
    PARK.bumper = BC;
    mapLabels.push({ n: 'Autos tamponneuses', door: C });
    const act = () => {
      BC.rideT = PV.t;
      BC.bumps = 0;
      cars[0].vx = cars[0].vz = cars[0].w = 0;
      rideBoard('bumper', cars[0].seat, [C.x, C.z + AD / 2 + 1.6], () => cars[0].h);
      toast('Conduis avec le joystick et fonce dans les autres autos!');
    };
    const s0 = { x: C.x, z: C.z + AD / 2 + 1.4, r: 2, where: -1, label: 'Conduire une auto tamponneuse', act };
    spots.push(s0);
    /* file couchée le long de la piste (avant : elle débordait sur l'allée nord) */
    queueLine(
      C.x - 0.6,
      C.z + AD / 2 + 1.7,
      PI / 2,
      '',
      null,
      -1,
      -1,
    ); /* couloirs élargis : décalée pour rester hors de l'allée z -97,5 */
  }
  /* ===== MANÈGE INTÉRIEUR : MISSION GALACTIQUE ===== */
  {
    const i = B.length;
    B.push({ n: 'Mission Galactique', k: 'darkride', big: true });
    placeBld(i, -190, -35, PI / 2, 22, 18, (g, w, d) => {
      const P = { parent: g };
      box(w, 8, d, 0x1a1040, 0, 0, 0, P);
      box(w + 0.4, 0.4, d + 0.4, 0x7c4dff, 0, 8, 0, P);
      box(3, 3.2, 0.12, 0x111111, 0, 0, d / 2 + 0.07, P);
      const pl = new THREE.Mesh(new THREE.SphereGeometry(3.4, 24, 16), M(0xff7043, 0.5));
      pl.position.set(-4, 10, 0);
      g.add(pl);
      const rg = new THREE.Mesh(new THREE.TorusGeometry(5, 0.35, 8, 40), M(0xffd54f, 0.4));
      rg.position.copy(pl.position);
      rg.rotation.x = 1.2;
      g.add(rg);
      const rk = new THREE.Group();
      const rb = new THREE.Mesh(new THREE.CylinderGeometry(0.8, 0.8, 5, 16), M(0xeceff1, 0.3, 0.4));
      rk.add(rb);
      const rn = new THREE.Mesh(new THREE.ConeGeometry(0.8, 1.6, 16), M(0xe53935, 0.4));
      rn.position.y = 3.3;
      rk.add(rn);
      for (let k = 0; k < 3; k++) {
        const fn = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.4, 1), M(0xe53935, 0.4));
        const a = (k / 3) * PI * 2;
        fn.position.set(Math.cos(a) * 0.85, -2, Math.sin(a) * 0.85);
        fn.rotation.y = -a;
        rk.add(fn);
      }
      rk.position.set(6, 10.5, 2);
      g.add(rk);
      const l = label('MISSION GALACTIQUE', '#1a1040', '#00e5ff', 11, 1.6, g);
      l.position.set(0, 6.2, d / 2 + 0.08);
      for (let k = 0; k < 20; k++) {
        const st = new THREE.Mesh(new THREE.SphereGeometry(0.1, 6, 5), emit(0xffffff));
        st.position.set(-w / 2 + Math.random() * w, 0.5 + Math.random() * 7, d / 2 + 0.08);
        g.add(st);
      }
      const l2 = label('MANÈGE INTÉRIEUR · TIRE SUR LES CIBLES!', '#7c4dff', '#ffffff', 8, 0.6, g);
      l2.position.set(0, 4.2, d / 2 + 0.09);
    });
    const pth = new THREE.Mesh(new THREE.BoxGeometry(17, 0.05, 4), pm);
    pth.position.set(-170.5, 0.021, -35);
    scene.add(pth);
    const S = shell(i, 40, 50, 0x0b0820, checker('#120c2a', '#0d0820'), 6);
    const { f, spot, npc, anim } = S,
      ox = S.ox,
      oz = S.oz;
    const V = (x, z) => new THREE.Vector3(ox + x, 0, oz + z);
    /* parcours en serpentin : 8 rangées + corridor d'hyperespace */
    const tp = [
      [0, 21],
      [14, 21],
      [17.5, 17.5],
      [14, 14],
      [-10, 14],
      [-13, 11],
      [-10, 8],
      [14, 8],
      [17.5, 4.5],
      [14, 1],
      [-10, 1],
      [-13, -2],
      [-10, -5],
      [14, -5],
      [17.5, -8.5],
      [14, -12],
      [-10, -12],
      [-13, -15],
      [-10, -18],
      [14, -18],
      [17.5, -21],
      [14, -23.2],
      [-16, -23.2],
      [-18.6, -19],
      [-18.6, 16],
      [-17, 20],
      [-10, 21],
    ];
    const tc = new THREE.CatmullRomCurve3(
        tp.map(([x, z]) => V(x, z)),
        true,
        'centripetal',
      ),
      TL = tc.getLength();
    {
      const tm = new THREE.Mesh(new THREE.TubeGeometry(tc, 900, 0.12, 6, true), emit(0x00e5ff));
      tm.position.y = 0.05;
      scene.add(tm);
    }
    /* murs sombres entre les rangées (les virages passent par les ouvertures) */
    const wc = 0x1a1238;
    for (const [z, x0, x1] of [
      [17.5, -16, 13],
      [11, -9, 20],
      [4.5, -16, 13],
      [-2, -9, 20],
      [-8.5, -16, 13],
      [-15, -9, 20],
      [-20.6, -16, 13],
    ])
      f(x1 - x0, 4.5, 0.4, wc, (x0 + x1) / 2, z, 0, true);
    f(0.4, 4.5, 39, wc, -16, -1, 0, true);
    for (let k = 0; k < 220; k++) {
      const st = new THREE.Mesh(
        new THREE.SphereGeometry(0.04 + Math.random() * 0.05, 5, 4),
        emit([0xffffff, 0xb3e5fc, 0xfff59d][k % 3]),
      );
      const side = k % 2;
      st.position.set(side ? ox + 19.8 : ox - 19.8, 0.5 + Math.random() * 5, oz - 24 + Math.random() * 48);
      scene.add(st);
    }
    /* quai + file d'attente */
    f(10, 0.3, 1.4, 0x37474f, 0, 23, 0, false);
    {
      const qp = (x0, z0, x1, z1) => {
        const L2 = Math.hypot(x1 - x0, z1 - z0),
          n = Math.max(1, Math.round(L2 / 1.2));
        for (let k = 0; k <= n; k++) {
          const u = k / n,
            m = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 1, 8), M(0xb0bec5, 0.3, 0.8));
          m.position.set(ox + x0 + (x1 - x0) * u, 0.5, oz + z0 + (z1 - z0) * u);
          scene.add(m);
        }
        const r = new THREE.Mesh(
          new THREE.BoxGeometry(Math.max(0.05, Math.abs(x1 - x0)), 0.05, Math.max(0.05, Math.abs(z1 - z0))),
          emit(0x7c4dff),
        );
        r.position.set(ox + (x0 + x1) / 2, 0.85, oz + (z0 + z1) / 2);
        scene.add(r);
        colliders.push({
          x0: ox + Math.min(x0, x1) - 0.06,
          x1: ox + Math.max(x0, x1) + 0.06,
          z0: oz + Math.min(z0, z1) - 0.06,
          z1: oz + Math.max(z0, z1) + 0.06,
          h: 99,
        });
      };
      qp(-7, 22.6, 4.4, 22.6);
      qp(-7, 22.6, -7, 25);
      qp(6.4, 22.2, 6.4, 25);
    }
    {
      const l = label("FILE D'ATTENTE → EMBARQUEMENT", '#7c4dff', '#ffffff', 4.4, 0.5);
      l.position.set(ox, 2.6, oz + 24.8);
      l.rotation.y = PI;
    }
    /* décors par rangée */
    const spin = [],
      ast = [],
      robots = [],
      aliens = [],
      crystals = [],
      lava = [],
      rings = [],
      targets = [];
    const tgt = (obj, pts, pos) => {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.38, 0.08, 8, 20), emit(0xffeb3b));
      ring.position.copy(pos);
      scene.add(ring);
      /* cible à bouclier : ouverte (jaune) une partie du temps seulement ; une sur trois se déplace */
      const n = targets.length;
      targets.push({
        obj,
        ring,
        pts,
        hit: 0,
        base: pos.clone(),
        ph: Math.random() * 6,
        mv: n % 3 === 1 ? 0.9 : 0,
        open: true,
      });
    };
    /* rangée 1 (z 21) : planètes */
    for (const [x, y, z, r, c] of [
      [4, 3.4, 18.6, 1.2, 0xff7043],
      [10, 2.4, 18.4, 0.8, 0x4fc3f7],
      [-12, 3.6, 24.2, 0.9, 0x9ccc65],
      [12, 4, 24.5, 1, 0xba68c8],
    ]) {
      const p = new THREE.Mesh(
        new THREE.SphereGeometry(r, 20, 14),
        new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: 0.35 }),
      );
      p.position.set(ox + x, y, oz + z);
      scene.add(p);
      spin.push(p);
      tgt(p, 100, p.position.clone().add(new THREE.Vector3(0, 0, z > 21 ? -r - 0.3 : r + 0.3)));
    }
    /* rangée 2 (z 14) : astéroïdes */
    for (let k = 0; k < 10; k++) {
      const a = new THREE.Mesh(blob(0.4 + Math.random() * 0.5), M(0x8d6e63, 0.9));
      a.position.set(ox - 8 + k * 2.4, 1.4 + Math.random() * 2.6, oz + (k % 2 ? 16.6 : 11.6));
      scene.add(a);
      ast.push(a);
      if (k % 2 === 0) tgt(a, 100, a.position.clone().add(new THREE.Vector3(0, 0, k % 2 ? -0.8 : 0.8)));
    }
    /* rangée 3 (z 8) : usine à robots */
    for (let k = 0; k < 6; k++) {
      const g = new THREE.Group();
      const bd = new THREE.Mesh(new THREE.BoxGeometry(0.9, 1.1, 0.6), M(0x90a4ae, 0.3, 0.7));
      bd.position.y = 1.3;
      g.add(bd);
      const hd = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.5, 0.5), M(0xb0bec5, 0.3, 0.7));
      hd.position.y = 2.15;
      g.add(hd);
      for (const s of [-1, 1]) {
        const e = new THREE.Mesh(new THREE.SphereGeometry(0.08, 6, 5), emit(0xff1744));
        e.position.set(s * 0.14, 2.2, 0.26);
        g.add(e);
      }
      const arms = [];
      for (const s of [-1, 1]) {
        const a = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.8, 0.18), M(0x78909c, 0.3, 0.7));
        a.position.set(s * 0.6, 1.3, 0);
        g.add(a);
        arms.push(a);
      }
      const zz = k % 2 ? 10.2 : 5.6;
      g.position.set(ox - 6 + k * 3.6, 0, oz + zz);
      g.rotation.y = k % 2 ? PI : 0;
      scene.add(g);
      robots.push({ g, arms });
      tgt(g, 150, g.position.clone().add(new THREE.Vector3(0, 2.15, k % 2 ? -0.5 : 0.5)));
    }
    f(26, 0.5, 0.6, 0x37474f, 2, 10.4, 0, false);
    /* rangée 4 (z 1) : planète extraterrestre */
    for (let k = 0; k < 6; k++) {
      const g = new THREE.Group();
      const b = new THREE.Mesh(
        new THREE.SphereGeometry(0.45, 14, 10),
        new THREE.MeshStandardMaterial({ color: 0x76ff03, emissive: 0x33691e, emissiveIntensity: 0.6 }),
      );
      b.position.y = 1.2;
      g.add(b);
      const ey = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), M(0xffffff, 0.3));
      ey.position.set(0, 1.35, 0.42);
      g.add(ey);
      const pu = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 6), M(0x111111, 0.3));
      pu.position.set(0, 1.35, 0.56);
      g.add(pu);
      const an = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.5, 4), M(0x76ff03, 0.5));
      an.position.y = 1.8;
      g.add(an);
      const ab = new THREE.Mesh(new THREE.SphereGeometry(0.08, 6, 5), emit(0xffeb3b));
      ab.position.y = 2.05;
      g.add(ab);
      const zz = k % 2 ? 3.4 : -1.2;
      g.position.set(ox - 7 + k * 3.8, 0, oz + zz);
      g.rotation.y = k % 2 ? PI : 0;
      scene.add(g);
      aliens.push(g);
      tgt(g, 200, g.position.clone().add(new THREE.Vector3(0, 1.25, k % 2 ? -0.6 : 0.6)));
    }
    for (let k = 0; k < 8; k++) {
      const sh = new THREE.Mesh(
        new THREE.SphereGeometry(0.6, 14, 8, 0, PI * 2, 0, PI / 2),
        new THREE.MeshStandardMaterial({ color: 0xe040fb, emissive: 0xaa00ff, emissiveIntensity: 0.7 }),
      );
      const zz = k % 2 ? 3.8 : -1.6,
        x = -9 + k * 3.1;
      sh.position.set(ox + x, 1 + (k % 3) * 0.3, oz + zz);
      scene.add(sh);
      f(0.15, 1 + (k % 3) * 0.3, 0.15, 0xfff59d, x, zz, 0, false);
    }
    /* rangée 5 (z -5) : volcans de lave */
    for (let k = 0; k < 5; k++) {
      const x = -8 + k * 5,
        zz = k % 2 ? -2.9 : -7.3;
      const v = new THREE.Mesh(new THREE.ConeGeometry(1.2, 2.2, 10), M(0x4e342e, 0.9));
      v.position.set(ox + x, 1.1, oz + zz);
      scene.add(v);
      const lv = new THREE.Mesh(new THREE.SphereGeometry(0.45, 12, 8), emit(0xff3d00));
      lv.position.set(ox + x, 2.3, oz + zz);
      scene.add(lv);
      lava.push(lv);
      tgt(lv, 150, lv.position.clone().add(new THREE.Vector3(0, 0.5, 0)));
    }
    /* rangée 6 (z -12) : planète de glace */
    for (let k = 0; k < 7; k++) {
      const x = -8 + k * 3.6,
        zz = k % 2 ? -9.6 : -14.4;
      const c = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.7),
        new THREE.MeshStandardMaterial({ color: 0x80deea, emissive: 0x00acc1, emissiveIntensity: 0.5, roughness: 0.1 }),
      );
      c.scale.y = 1.8;
      c.position.set(ox + x, 1.3, oz + zz);
      scene.add(c);
      crystals.push(c);
      if (k % 2 === 0) tgt(c, 150, c.position.clone().add(new THREE.Vector3(0, 0.6, zz > -12 ? -0.7 : 0.7)));
    }
    /* rangée 7 (z -18) : le Capitaine Nébulor */
    const mkBoss = (x, z, ry) => {
      const boss = new THREE.Group();
      const bh = new THREE.Mesh(new THREE.BoxGeometry(3, 2.4, 0.8), M(0x4527a0, 0.3, 0.6));
      bh.position.y = 2.6;
      boss.add(bh);
      const be = [];
      for (const s of [-1, 1]) {
        const e = new THREE.Mesh(new THREE.SphereGeometry(0.35, 12, 10), emit(0xff1744));
        e.position.set(s * 0.7, 2.9, 0.45);
        boss.add(e);
        be.push(e);
      }
      const mo = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.2, 0.1), emit(0x00e5ff));
      mo.position.set(0, 2, 0.42);
      boss.add(mo);
      for (const s of [-1, 1]) {
        const h = new THREE.Mesh(new THREE.ConeGeometry(0.25, 1, 8), M(0xffd54f, 0.4));
        h.position.set(s * 1.2, 4.2, 0);
        h.rotation.z = -s * 0.4;
        boss.add(h);
      }
      boss.position.set(ox + x, 0, oz + z);
      boss.rotation.y = ry;
      scene.add(boss);
      const l = label('CAPITAINE NÉBULOR', '#4527a0', '#ffeb3b', 3.4, 0.45, boss);
      l.position.set(0, 1.2, 0.42);
      tgt(boss, 500, boss.position.clone().add(new THREE.Vector3(0, 2.9, ry ? -0.6 : 0.6)));
      return be;
    };
    const be = [...mkBoss(2, -20.2, 0), ...mkBoss(-4, -15.6, PI), ...mkBoss(9, -15.6, PI)];
    /* corridor d'hyperespace */
    for (let k = 0; k < 14; k++) {
      const r = new THREE.Mesh(new THREE.TorusGeometry(2.1, 0.08, 6, 30), emit([0x00e5ff, 0xff4081, 0x76ff03][k % 3]));
      r.position.set(ox - 18.6, 2, oz - 17 + k * 2.6);
      scene.add(r);
      rings.push(r);
    }
    /* véhicules */
    const cars = [];
    for (let k = 0; k < 3; k++) {
      const g = new THREE.Group();
      const b = new THREE.Mesh(
        new THREE.CylinderGeometry(0.9, 1, 0.7, 16),
        M([0x7c4dff, 0x00bcd4, 0xff4081][k], 0.3, 0.5),
      );
      b.position.y = 0.45;
      g.add(b);
      const gun = new THREE.Group();
      gun.position.set(0.45, 1.05, 0.3);
      g.add(gun);
      const gm = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 0.7, 8), emit(0x76ff03));
      gm.rotation.x = PI / 2;
      gm.position.z = 0.3;
      gun.add(gm);
      const seat = new THREE.Object3D();
      seat.position.set(0, 0.8, -0.1);
      g.add(seat);
      g.traverse(o => {
        if (o.isMesh) o.castShadow = true;
      });
      scene.add(g);
      if (k) rider(seat, k + 5);
      cars.push({ g, seat, gun });
    }
    const DR = {
      cars,
      tc,
      TL,
      s: 0,
      state: 'dwell',
      dw: 4,
      score: 0,
      combo: 0,
      shots: 0,
      hits: 0,
      cool: 0,
      targets,
      laser: null,
      aimY: 0,
      aimP: 0.08,
      lastCam: null,
    };
    PARK.dark = DR;
    const beam = new THREE.Mesh(
      new THREE.CylinderGeometry(0.04, 0.04, 1, 6),
      new THREE.MeshBasicMaterial({ color: 0x76ff03 }),
    );
    beam.visible = false;
    scene.add(beam);
    const trackYaw = () => {
      const u = (((DR.s % TL) + TL) % TL) / TL,
        tg = tc.getTangentAt(u);
      return Math.atan2(tg.x, tg.z);
    };
    const aimDir = () => {
      const y = trackYaw() + DR.aimY,
        p = DR.aimP;
      return new THREE.Vector3(Math.sin(y) * Math.cos(p), Math.sin(p), Math.cos(y) * Math.cos(p));
    };
    const placeCars = () =>
      cars.forEach((c, k) => {
        const u = ((((DR.s - k * 4) % TL) + TL) % TL) / TL,
          p = tc.getPointAt(u),
          tg = tc.getTangentAt(u);
        c.g.position.set(p.x, 0, p.z);
        c.g.rotation.y = Math.atan2(tg.x, tg.z);
        if (k === 0) c.gun.rotation.set(-DR.aimP, DR.aimY, 0);
      });
    placeCars();
    const shoot = () => {
      if (PV.t < DR.cool) return;
      DR.cool = PV.t + 0.45;
      DR.shots++;
      const o = camera.position.clone(),
        d = new THREE.Vector3();
      camera.getWorldDirection(d);
      let best = null,
        bt = 99;
      for (const T2 of targets) {
        if (T2.hit || !T2.open) continue;
        const v = T2.ring.position.clone().sub(o),
          along = v.dot(d);
        if (along < 0.5 || along > 30) continue;
        const perp = v.clone().addScaledVector(d, -along).length();
        if (perp < 0.6 + along * 0.025 && along < bt) {
          bt = along;
          best = T2;
        }
      }
      const gp = new THREE.Vector3();
      cars[0].gun.children[0].getWorldPosition(gp);
      const end = best ? best.ring.position.clone() : o.clone().addScaledVector(d, 20);
      tone(1400, 0.08, 0, 'square', 0.05);
      tone(700, 0.1, 0.05, 'square', 0.04);
      beam.position.copy(gp).add(end).multiplyScalar(0.5);
      beam.scale.y = gp.distanceTo(end);
      beam.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), end.clone().sub(gp).normalize());
      beam.visible = true;
      DR.laser = PV.t + 0.15;
      if (best) {
        best.hit = 1;
        DR.hits++;
        DR.combo = Math.min(4, DR.combo + 1);
        DR.score += best.pts * DR.combo;
        best.ring.material = emit(0xff1744);
        best.obj.userData.spinT = PV.t;
        tone(500 + DR.combo * 120, 0.2, 0.1, 'sawtooth', 0.06);
      } else {
        /* tir raté : la série retombe et coûte des points */
        DR.combo = 0;
        DR.score = Math.max(0, DR.score - 50);
        tone(160, 0.15, 0.05, 'square', 0.04);
      }
    };
    anim(dt => {
      spin.forEach((p, k) => (p.rotation.y += dt * (0.3 + k * 0.1)));
      ast.forEach((a, k) => {
        a.rotation.x += dt * 0.4;
        a.rotation.y += dt * 0.3;
      });
      robots.forEach((r, k) => {
        r.arms[0].rotation.x = Math.sin(PV.t * 3 + k) * 0.8;
        r.arms[1].rotation.x = -Math.sin(PV.t * 3 + k) * 0.8;
      });
      aliens.forEach((a, k) => {
        a.position.y = Math.abs(Math.sin(PV.t * 2 + k)) * 0.6;
      });
      be.forEach(e => (e.material.emissiveIntensity = 0.6 + Math.abs(Math.sin(PV.t * 4))));
      lava.forEach((l, k) => {
        l.position.y = 2.3 + Math.abs(Math.sin(PV.t * 1.5 + k)) * 0.8;
      });
      crystals.forEach((c, k) => (c.rotation.y += dt * 0.5));
      rings.forEach((r, k) => {
        r.material.emissiveIntensity = 0.5 + Math.abs(Math.sin(PV.t * 6 - k * 0.6));
      });
      targets.forEach(T2 => {
        T2.ring.rotation.y += dt * 2;
        /* cycle de 5 s : ouverte ~2,6 s, fermée ~2,4 s */
        T2.open = (PV.t + T2.ph) % 5 < 2.6;
        if (T2.mv) T2.ring.position.set(T2.base.x, T2.base.y + Math.sin(PV.t * 1.7 + T2.ph) * T2.mv * 0.6, T2.base.z);
        if (T2.mv) T2.ring.position.x += Math.cos(PV.t * 1.3 + T2.ph) * T2.mv;
        T2.ring.scale.setScalar(T2.hit ? 0.6 : T2.open ? 1 + Math.sin(PV.t * 5) * 0.1 : 0.45);
        const want = T2.hit ? 0xff1744 : T2.open ? 0xffeb3b : 0x3d2b7a;
        if (T2.ring.material.emissive.getHex() !== want) T2.ring.material = emit(want);
        if (T2.obj.userData.spinT && PV.t - T2.obj.userData.spinT < 0.8)
          T2.obj.rotation.z = Math.sin((PV.t - T2.obj.userData.spinT) * 25) * 0.3;
        else T2.obj.rotation.z = 0;
      });
      if (DR.laser && PV.t > DR.laser) {
        beam.visible = false;
        DR.laser = null;
      }
      const on = RIDE && RIDE.kind === 'dark';
      if (on) {
        if (DR.lastCam !== null) {
          const dd = angDiff(DR.lastCam, PV.camYaw);
          DR.aimY -= dd;
        }
        DR.aimY += -PV.JOYX * 1.7 * dt;
        DR.aimP = Math.max(-0.35, Math.min(0.7, DR.aimP - PV.JOYY * 1.1 * dt));
        DR.aimY = Math.max(-1.5, Math.min(1.5, DR.aimY));
        PV.camYaw = trackYaw() + DR.aimY;
        DR.lastCam = PV.camYaw;
      } else {
        DR.lastCam = null;
        DR.aimY = 0;
        DR.aimP = 0.08;
      }
      if (DR.state === 'dwell') {
        if (on) {
          DR.dw -= dt;
          if (DR.dw <= 0) {
            DR.state = 'run';
            DR.lap = DR.s;
            toast('Décollage! Vise avec le joystick ou en glissant le doigt.');
          }
        }
      } else {
        const rem = DR.lap + TL - DR.s;
        DR.s += Math.min(3, 0.4 + rem * 0.5) * dt;
        if (rem <= 0.02) {
          DR.s = (((DR.lap + TL) % TL) + TL) % TL;
          DR.state = 'dwell';
          DR.dw = 5;
          if (on) {
            const sc = DR.score,
              rank =
                sc >= 11000
                  ? 'Commandant de la galaxie'
                  : sc >= 6500
                    ? "Pilote d'élite"
                    : sc >= 2500
                      ? "Cadet de l'espace"
                      : 'Recrue';
            const pr = DR.shots ? Math.round((DR.hits / DR.shots) * 100) : 0;
            rideEnd('Mission terminée! Score : ' + sc + ' · Précision : ' + pr + ' % · Rang : ' + rank);
          }
        }
      }
      placeCars();
      if (on) {
        RIDE.score = DR.combo > 1 ? DR.score + ' · x' + DR.combo : DR.score;
        const A = PV.player.userData.arms;
        A[1].rotation.x = -1.4 - DR.aimP;
        A[1].rotation.z = -DR.aimY * 0.5;
      }
    });
    const act = () => {
      if (DR.state !== 'dwell') return toast('Le vaisseau est parti! Attends le prochain au quai.');
      if (RIDE) return;
      DR.score = 0;
      DR.combo = DR.shots = DR.hits = 0;
      targets.forEach(T2 => (T2.hit = 0));
      DR.dw = 2.5;
      DR.aimY = 0;
      DR.aimP = 0.08;
      rideBoard('dark', cars[0].seat, [ox, oz + 23.6], null);
      RIDE.shoot = shoot;
      RIDE.score = 0;
      RIDE.camFn = () => {
        const c = cars[0].g.position,
          d = aimDir(),
          fl = new THREE.Vector3(d.x, 0, d.z).normalize();
        return {
          p: c
            .clone()
            .add(new THREE.Vector3(0, 2.9, 0))
            .addScaledVector(fl, -3.1),
          l: c
            .clone()
            .add(new THREE.Vector3(0, 1.9, 0))
            .addScaledVector(d, 12),
        };
      };
      toast('Mission Galactique! Tire sur les cibles jaunes ouvertes. Un tir raté brise ta série!');
    };
    spot(0, 23.6, 'Embarquer : Mission Galactique', act, 1.6);
    spot(5.4, 22.4, 'Embarquer : Mission Galactique', act, 1.2);
    insideAnims[i].forEach(fn => fn(0.016));
    mapLabels.push({ n: 'Mission Galactique', door: { x: -180, z: -35 } });
  }
  PV.curWhere = cw;
}
/* les gens de la file s'écartent contre la corde quand le joueur arrive, se tournent de côté, puis reprennent leur place */
function updateQueues(dt, P) {
  for (const Q of QUEUES) {
    if (Math.abs(P.x - Q.x) > 14 || Math.abs(P.z - Q.z) > 14) continue;
    for (const q of Q.ppl) {
      const d = Math.hypot(P.x - q.x, P.z - q.z);
      const want = d < 1.7 ? 1 : d > 2.1 ? 0 : q.s > 0.5 ? 1 : 0;
      if (want === q.s) continue;
      q.s = want > q.s ? Math.min(1, q.s + dt * 3.5) : Math.max(0, q.s - dt * 2);
      const x = q.x + q.sx * q.s,
        z = q.z + q.sz * q.s;
      q.g.position.set(x, 0, z);
      q.g.rotation.y = q.rot + angDiff(q.rot, q.face) * Math.min(1, q.s * 1.5);
      /* collé à la corde, de côté : 0,3 m d'épaisseur dans le couloir */
      const hx = 0.25 - Math.abs(q.sx / (Math.abs(q.sx) + Math.abs(q.sz) || 1)) * 0.1 * q.s,
        hz = 0.25 - Math.abs(q.sz / (Math.abs(q.sx) + Math.abs(q.sz) || 1)) * 0.1 * q.s;
      q.c.x0 = x - hx;
      q.c.x1 = x + hx;
      q.c.z0 = z - hz;
      q.c.z1 = z + hz;
    }
  }
}
export function updateFantasia2(dt) {
  const P = PV.player.position;
  if (PV.inside < 0) updateQueues(dt, P);
  const near = PV.inside < 0 && P.x < -60 && P.x > -230 && P.z < 10 && P.z > -170;
  const PS = PARK.pirate;
  if (PS && (near || (RIDE && RIDE.kind === 'pirate'))) {
    PS.ph += dt;
    if (PS.ph > 30) PS.ph = 0;
    const p = PS.ph,
      amp = p < 6 ? 0 : p < 16 ? ((p - 6) / 10) * 1.05 : p < 20 ? 1.05 : p < 28 ? ((28 - p) / 8) * 1.05 : 0;
    PS.piv.rotation.x = amp * Math.sin((p - 6) * 1.25);
    if (RIDE && RIDE.kind === 'pirate') {
      if (amp > 0.9 && Math.abs(PS.piv.rotation.x) > 0.95 && !PS.sc) {
        PS.sc = 1;
        scream();
      }
      if (Math.abs(PS.piv.rotation.x) < 0.3) PS.sc = 0;
      if (p > 28.5) rideEnd('Terre en vue! Quel voyage, matelot!');
    }
  }
  const TC = PARK.cups;
  if (TC && (near || (RIDE && RIDE.kind === 'cups'))) {
    TC.ph += dt;
    if (TC.ph > 28) TC.ph = 0;
    const p = TC.ph,
      f = p < 5 ? 0 : p < 8 ? (p - 5) / 3 : p < 23 ? 1 : p < 26 ? (26 - p) / 3 : 0;
    TC.top.rotation.y += dt * 0.5 * f;
    TC.cups.forEach(c => (c.tt.rotation.y += dt * c.sp * 2.2 * f));
    if (RIDE && RIDE.kind === 'cups' && p > 26.5) rideEnd('Ouf! La tête me tourne!');
  }
  const BC = PARK.bumper;
  if (BC && (near || (RIDE && RIDE.kind === 'bumper'))) updateBumper(BC, dt);
}
/* Autos tamponneuses : vraie physique (élan, glisse, rebonds élastiques, tête-à-queue, caisse qui bascule).
   Aucun toast au choc (règle de Jul) : seulement son, secousse et réactions des passagers. */
function updateBumper(BC, dt) {
  dt = Math.min(dt, 0.05);
  const C = BC.C,
    hx = BC.AW / 2 - 0.95,
    hz = BC.AD / 2 - 0.95,
    R = 0.85,
    riding = RIDE && RIDE.kind === 'bumper',
    cars = BC.cars;
  cars.forEach((c, k) => {
    const me = k === 0 && riding,
      fx = Math.sin(c.h),
      fz = Math.cos(c.h);
    let acc = 0,
      wt = 0;
    if (me) {
      acc = -PV.JOYY * 7;
      wt = -PV.JOYX * 2.8;
    } else {
      /* IA : choisit une proie (souvent le joueur), fonce dessus, recule après un gros choc */
      c.aiT -= dt;
      if (c.aiT <= 0 || !c.tgt || c.tgt === c) {
        c.aiT = 2 + Math.random() * 3;
        c.tgt = riding && Math.random() < 0.35 ? cars[0] : cars[(k + 1 + Math.floor(Math.random() * 5)) % cars.length];
      }
      if (c.back > 0) {
        c.back -= dt;
        acc = -4;
        wt = 1.6;
      } else {
        const o = c.tgt.g.position,
          want = Math.atan2(o.x - c.g.position.x, o.z - c.g.position.z);
        wt = Math.max(-2.2, Math.min(2.2, angDiff(c.h, want) * 2.5));
        acc = Math.abs(angDiff(c.h, want)) < 1.2 ? 5.5 : 2;
      }
      if (k === 0) acc *= 0.6;
    }
    c.vx += fx * acc * dt;
    c.vz += fz * acc * dt;
    /* avant / côté : la caisse glisse de côté (adhérence faible) */
    let fw = c.vx * fx + c.vz * fz,
      lt = c.vx * fz - c.vz * fx;
    fw *= Math.exp(-dt * 0.9);
    lt *= Math.exp(-dt * 2.6);
    fw = Math.max(-2.6, Math.min(5.2, fw));
    c.vx = fx * fw + fz * lt;
    c.vz = fz * fw - fx * lt;
    c.w += (wt - c.w) * Math.min(1, dt * 3.2);
    c.h += c.w * dt;
    const P = c.g.position;
    P.x += c.vx * dt;
    P.z += c.vz * dt;
    /* bande de caoutchouc : rebond */
    let wj = 0;
    if (P.x < C.x - hx || P.x > C.x + hx) {
      P.x = Math.max(C.x - hx, Math.min(C.x + hx, P.x));
      wj = Math.abs(c.vx);
      c.vx *= -0.7;
      c.w += (Math.random() - 0.5) * wj * 0.8;
      c.tvz += Math.sign(c.vx) * wj * 0.25;
    }
    if (P.z < C.z - hz || P.z > C.z + hz) {
      P.z = Math.max(C.z - hz, Math.min(C.z + hz, P.z));
      wj = Math.max(wj, Math.abs(c.vz));
      c.vz *= -0.7;
      c.w += (Math.random() - 0.5) * wj * 0.8;
      c.tvx -= Math.sign(c.vz) * wj * 0.25;
    }
    if (wj > 1.5) {
      if (me) {
        noise(0.18, 220, Math.min(0.35, wj * 0.07));
        PV.shake = Math.max(PV.shake, Math.min(0.3, wj * 0.05));
      }
      if (!me) c.back = 0.6;
    }
  });
  /* chocs entre autos : impulsion élastique (masses égales), effet de vrille et bascule */
  for (let i = 0; i < cars.length; i++)
    for (let j = i + 1; j < cars.length; j++) {
      const a = cars[i],
        b = cars[j],
        dx = a.g.position.x - b.g.position.x,
        dz = a.g.position.z - b.g.position.z,
        d = Math.hypot(dx, dz);
      if (d >= 2 * R || d < 0.001) continue;
      const nx = dx / d,
        nz = dz / d,
        pen = (2 * R - d) / 2;
      a.g.position.x += nx * pen;
      a.g.position.z += nz * pen;
      b.g.position.x -= nx * pen;
      b.g.position.z -= nz * pen;
      const rel = (a.vx - b.vx) * nx + (a.vz - b.vz) * nz;
      if (rel >= 0) continue;
      const J = (-(1 + 0.85) * rel) / 2;
      a.vx += nx * J;
      a.vz += nz * J;
      b.vx -= nx * J;
      b.vz -= nz * J;
      for (const [c, sx, sz] of [
        [a, -nx, -nz],
        [b, nx, nz],
      ]) {
        /* (sx,sz) = direction du point de contact vu de l'auto c */
        const fx = Math.sin(c.h),
          fz = Math.cos(c.h),
          co = fx * sx + fz * sz,
          si = fz * sx - fx * sz;
        c.w += 2 * si * co * J * 0.9;
        c.tvx += co * J * 0.35;
        c.tvz -= si * J * 0.35;
        if (J > 1.2 && c.p) c.joy = PV.t;
        if (J > 1.4 && c !== cars[0]) c.back = Math.random() < 0.5 ? 0.5 : 0;
      }
      if (riding && (a === cars[0] || b === cars[0])) {
        if (J > 0.6) {
          noise(0.22, 150 + Math.random() * 60, Math.min(0.45, 0.1 + J * 0.08));
          tone(90, 0.12, 0, 'triangle', Math.min(0.12, J * 0.03));
          PV.shake = Math.max(PV.shake, Math.min(0.45, J * 0.09));
        }
        if (J > 1.5) BC.bumps++;
      } else if (J > 1.5 && near2(a, 12)) noise(0.15, 180, Math.min(0.15, J * 0.03));
    }
  cars.forEach(c => {
    /* ressort de la caisse (bascule avant/arrière et côté) */
    c.tvx += (-c.tx * 140 - c.tvx * 9) * dt;
    c.tvz += (-c.tz * 140 - c.tvz * 9) * dt;
    c.tx = Math.max(-0.2, Math.min(0.2, c.tx + c.tvx * dt));
    c.tz = Math.max(-0.2, Math.min(0.2, c.tz + c.tvz * dt));
    c.g.rotation.set(c.tx, c.h, c.tz);
    if (c.p) {
      /* passagers : bras en l'air quelques instants après un gros choc */
      const u = PV.t - c.joy < 0.9 ? 1 - (PV.t - c.joy) / 0.9 : 0,
        A = c.p.userData.arms;
      A[0].rotation.x = -2.6 * u;
      A[1].rotation.x = -2.6 * u;
    }
  });
  if (riding && PV.t - BC.rideT > 40)
    rideEnd(BC.bumps ? 'Fin du tour! ' + BC.bumps + ' gros chocs!' : 'Fin du tour! Bonne conduite!');
}
const near2 = (c, r) => {
  const P = PV.player.position;
  return Math.hypot(P.x - c.g.position.x, P.z - c.g.position.z) < r;
};
export const bulbs = [];
