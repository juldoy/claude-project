import * as THREE from 'three';
import { PV } from '../core/state.js';
import { noise } from '../audio.js';
import { PI, camera, scene } from '../core/engine.js';
import { M, box, emit, label } from '../core/textures.js';
import { spots } from './city.js';
import { PARK, RIDE, rideBoard, rideEnd, rider, scream } from './fantasia.js';
import { mapLabels } from './zoo.js';
import { toast } from '../ui/hud.js';

/* ===== MONTAGNE RUSSE « LE DRAGON ROUGE » (parc Fantasia) =====
   Parcours : station → montée (24 m) → grande descente → loop → bosse de chameau inclinée →
   2 bosses (sensation d'apesanteur) → hélice descendante → freins → station.
   Repère local (O) : x vers l'est, z vers le sud ; le train roule dans le sens de la courbe. */
const G = 9.81,
  TOP = 24, // hauteur du sommet de la montée
  LOSS = 1.1; // perte d'énergie (m²/s² par mètre roulé) : frottement + air

/* points de contrôle du parcours (x, y, z) dans le repère local */
export function coasterRaw(LC) {
  const raw = [
    [-25, 1.2, 18],
    [-10, 1.2, 18],
    [2, 3, 18],
    [10, 12, 18],
    [17, 23.3, 18],
    [21, 24, 18],
    [27, 12, 16.5],
    [31, 3, 12],
    [34, 1.6, 6],
  ];
  for (let k = 0; k <= 8; k++) {
    const ph = (k * PI) / 4;
    raw.push([LC.x + (2.5 * ph) / (2 * PI), LC.cy - LC.R * Math.cos(ph), LC.cz - LC.R * Math.sin(ph)]);
  }
  raw.push(
    [36.6, 1.8, -8.5],
    [36.1, 5, -13.5],
    [34.2, 9.5, -18],
    [30.6, 13.5, -21],
    [26, 15, -22],
    [19, 3, -22],
    [14, 2, -22],
    [9, 8.2, -22],
    [4, 2.4, -22],
    [-1, 6.8, -21.6],
    [-9, 5.5, -19.8],
    [-16, 6.6, -16.8],
  );
  /* hélice : 1 tour 1/6 en descendant, centre (-22, -3), rayon 9 ; entrée dans le sens du virage d'approche */
  const hx = -22,
    hz = -3,
    hr = 9,
    n = 10;
  for (let k = 0; k <= n; k++) {
    const a = (-2 * PI) / 3 - (k / n) * ((PI * 7) / 3);
    raw.push([hx + hr * Math.cos(a), 7.2 - (k / n) * 5.7, hz + hr * Math.sin(a)]);
  }
  raw.push([-31, 1.2, 4], [-31, 1.2, 11], [-29.6, 1.2, 16.2]);
  return raw;
}

/* calcule le parcours échantillonné : positions, repères (T, U, S), vitesse prévue et quaternions */
export function coasterTrack(O, LC) {
  const curve = new THREE.CatmullRomCurve3(
      coasterRaw(LC).map(([x, y, z]) => new THREE.Vector3(O.x + x, y, O.z + z)),
      true,
      'centripetal',
    ),
    L = curve.getLength(),
    N = 1200,
    ds = L / N;
  const P = [],
    Tn = [],
    U = [],
    S = [],
    V = [],
    Q = [];
  for (let i = 0; i < N; i++) {
    P.push(curve.getPointAt(i / N));
    Tn.push(curve.getTangentAt(i / N));
  }
  const loc = i => [P[i].x - O.x, P[i].y, P[i].z - O.z];
  const zone = i => {
    const [lx, , lz] = loc(i);
    return lx > -4 && lx < 21.5 && lz > 14 ? 'lift' : (lz > 14 && lx < -4) || (lx < -28 && lz > 8) ? 'stn' : '';
  };
  /* vitesse prévue : énergie depuis le sommet de la montée, moins les pertes */
  let d = 0,
    top = false;
  for (let i = 0; i < N; i++) {
    const z = zone(i);
    if (z === 'lift' || z === 'stn') {
      V.push(z === 'lift' ? 4 : 3);
      if (z === 'lift') {
        top = true;
        d = 0;
      }
      continue;
    }
    d += top ? ds : 0;
    V.push(Math.sqrt(Math.max(9, 16 + 2 * G * (TOP - P[i].y) - LOSS * d)));
  }
  /* « haut » de la voie : retourné dans le loop ; ailleurs, roulis (angle scalaire) calculé selon la vitesse et le
     taux de virage, puis lissé sur ~8 m : jamais de bascule gauche-droite (les « zigzags » d'avant) */
  const inLoop = i => {
    const [lx, ly, lz] = loc(i);
    return lx > 33 && lx < 37.5 && ly > 2.4 && Math.hypot(ly - LC.cy, lz - LC.cz) < LC.R + 1.5;
  };
  const head = [],
    hf = [];
  for (let i = 0; i < N; i++) {
    const t = Tn[i];
    hf.push(Math.hypot(t.x, t.z));
    let h = Math.atan2(t.x, t.z);
    if (i && hf[i] > 0.3 && hf[i - 1] > 0.3) {
      while (h - head[i - 1] > PI) h -= 2 * PI;
      while (h - head[i - 1] < -PI) h += 2 * PI;
    } else if (i) h = head[i - 1];
    head.push(h);
  }
  let roll = [];
  for (let i = 0; i < N; i++) {
    if (zone(i) || inLoop(i) || hf[i] < 0.3) {
      roll.push(0);
      continue;
    }
    const i0 = Math.max(0, i - 4),
      i1 = Math.min(N - 1, i + 4),
      dpsi = (head[i1] - head[i0]) / ((i1 - i0) * ds),
      lat = V[i] * V[i] * hf[i] * dpsi;
    roll.push(Math.max(-1.15, Math.min(1.15, Math.atan2(lat, G))));
  }
  const W = 14;
  for (let pass = 0; pass < 3; pass++) {
    const nr = [];
    for (let i = 0; i < N; i++) {
      if (inLoop(i)) {
        nr.push(0);
        continue;
      }
      let sum = 0;
      for (let k = -W; k <= W; k++) sum += roll[(i + k + N) % N];
      nr.push(sum / (2 * W + 1));
    }
    roll = nr;
  }
  const vert = new THREE.Vector3(),
    rq = new THREE.Quaternion();
  for (let i = 0; i < N; i++) {
    const [, ly, lz] = loc(i);
    if (inLoop(i)) {
      U.push(new THREE.Vector3(0, LC.cy - ly, LC.cz - lz).normalize());
      continue;
    }
    vert.set(0, 1, 0).addScaledVector(Tn[i], -Tn[i].y).normalize();
    /* roulis positif = penche vers l'intérieur d'un virage à gauche */
    rq.setFromAxisAngle(Tn[i], -roll[i]);
    U.push(vert.clone().applyQuaternion(rq));
  }
  /* raccord doux à l'entrée et à la sortie du loop */
  for (let pass = 0; pass < 6; pass++) {
    const nu = U.map((u, i) =>
      u
        .clone()
        .add(U[(i + 1) % N])
        .add(U[(i - 1 + N) % N])
        .normalize(),
    );
    nu.forEach((u, i) => (U[i] = u));
  }
  const bm = new THREE.Matrix4();
  for (let i = 0; i < N; i++) {
    const u = U[i];
    u.sub(Tn[i].clone().multiplyScalar(u.dot(Tn[i]))).normalize();
    S.push(new THREE.Vector3().crossVectors(u, Tn[i]).normalize());
    bm.makeBasis(S[i], U[i], Tn[i]);
    Q.push(new THREE.Quaternion().setFromRotationMatrix(bm));
  }
  return { P, Tn, U, S, V, Q, L, N, zone };
}

export function buildCoaster() {
  const O = new THREE.Vector3(-168, 0, -124),
    LC = { x: 34, cy: 8.6, cz: -1, R: 6.8 };
  const { P, Tn, U, S, V, Q, L, N, zone } = coasterTrack(O, LC);
  const off = (a, b) =>
    new THREE.CatmullRomCurve3(
      P.map((p, i) => p.clone().addScaledVector(S[i], a).addScaledVector(U[i], b)),
      true,
    );
  const rm = M(0xc62828, 0.35, 0.4);
  for (const a of [0.55, -0.55]) scene.add(new THREE.Mesh(new THREE.TubeGeometry(off(a, 0), 1600, 0.08, 6, true), rm));
  {
    const sp = new THREE.Mesh(new THREE.TubeGeometry(off(0, -0.35), 1200, 0.16, 6, true), M(0xfdd835, 0.4, 0.3));
    sp.castShadow = true;
    scene.add(sp);
  }
  const tieN = Math.floor(N / 4),
    ties = new THREE.InstancedMesh(new THREE.BoxGeometry(1.3, 0.08, 0.18), M(0x424242, 0.6), tieN),
    mt = new THREE.Matrix4(),
    one = new THREE.Vector3(1, 1, 1);
  for (let k = 0; k < tieN; k++) {
    const i = k * 4;
    mt.compose(P[i].clone().addScaledVector(U[i], -0.12), Q[i], one);
    ties.setMatrixAt(k, mt);
  }
  scene.add(ties);
  /* poteaux : jamais à travers une autre partie de la voie (hélice, bosses) */
  const sup = [];
  for (let i = 0; i < N; i += 12) {
    if (U[i].y < 0.5 || P[i].y < 1.6) continue;
    let clear = true;
    for (let j = 0; j < N && clear; j += 2) {
      const dj = Math.min(Math.abs(j - i), N - Math.abs(j - i));
      if (dj > 20 && P[j].y < P[i].y - 0.5 && Math.hypot(P[j].x - P[i].x, P[j].z - P[i].z) < 2) clear = false;
    }
    if (clear) sup.push(i);
  }
  const supM = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.16, 0.2, 1, 8), M(0x1565c0, 0.5), sup.length);
  sup.forEach((i, k) => {
    const h = P[i].y - 0.4;
    mt.compose(new THREE.Vector3(P[i].x, h / 2, P[i].z), new THREE.Quaternion(), new THREE.Vector3(1, h, 1));
    supM.setMatrixAt(k, mt);
  });
  supM.castShadow = true;
  scene.add(supM);
  for (const x of [-5.6, 5.6]) {
    const lg = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.28, LC.cy, 8), M(0x1565c0, 0.5));
    lg.position.set(O.x + LC.x + 1.2 + x * 0.25, LC.cy / 2 - 2, O.z + LC.cz + x);
    lg.rotation.x = x > 0 ? 0.55 : -0.55;
    scene.add(lg);
  }
  /* station */
  const sx = O.x - 18,
    sz = O.z + 18;
  box(18, 0.35, 3.2, 0x8d6e63, sx, 0, sz + 2.6, { shadow: false });
  box(18, 0.2, 6, 0xc62828, sx, 4.2, sz + 1);
  for (const x of [-8.5, 8.5])
    for (const z of [-1.5, 3.6]) box(0.2, 4.2, 0.2, 0x5d4037, sx + x, 0, sz + z, { shadow: false });
  {
    const l = label('LE DRAGON ROUGE', '#c62828', '#ffeb3b', 7, 1.1);
    l.position.set(sx, 5.3, sz + 4.1);
  }
  mapLabels.push({ n: 'Montagne russe', door: { x: sx, z: sz + 3 } });
  /* train */
  const cars = [];
  for (let k = 0; k < 3; k++) {
    const g = new THREE.Group();
    const body = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.6, 1.9), M([0xc62828, 0xfdd835, 0x1565c0][k], 0.35));
    body.position.y = 0.35;
    g.add(body);
    const bk = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.6, 0.15), M(0x212121, 0.6));
    bk.position.set(0, 0.85, -0.7);
    g.add(bk);
    if (k === 0) {
      const nose = new THREE.Mesh(new THREE.ConeGeometry(0.6, 1, 4), M(0xc62828, 0.35));
      nose.rotation.x = PI / 2;
      nose.rotation.y = PI / 4;
      nose.position.set(0, 0.35, 1.35);
      g.add(nose);
      for (const s of [-1, 1]) {
        const e = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 6), emit(0xffeb3b));
        e.position.set(s * 0.3, 0.6, 1.1);
        g.add(e);
      }
    }
    const lb = new THREE.Mesh(new THREE.TorusGeometry(0.35, 0.04, 6, 12, PI), M(0x9e9e9e, 0.3, 0.8));
    lb.position.set(0, 0.9, 0.1);
    lb.rotation.y = PI / 2;
    g.add(lb);
    const seat = new THREE.Object3D();
    seat.position.set(0, 0.55, -0.15);
    g.add(seat);
    g.traverse(o => {
      if (o.isMesh) o.castShadow = true;
    });
    scene.add(g);
    cars.push({ g, seat });
    if (k > 0) {
      const p = rider(seat, k + 3);
      p.userData.arms.forEach(a => (a.rotation.x = -2.8));
    }
  }
  const C = { cars, P, Tn, U, S, V, Q, L, N, zone, s: 10, v: 0, state: 'dwell', dw: 3, O };
  PARK.coaster = C;
  /* position continue sur la voie (interpolée entre deux échantillons : pas de saccades) */
  C.at = (s, pos, q, up, tg) => {
    const f = ((((s % L) + L) % L) / L) * N,
      i = Math.floor(f) % N,
      j = (i + 1) % N,
      t = f - Math.floor(f);
    if (pos) pos.lerpVectors(P[i], P[j], t);
    if (q) q.slerpQuaternions(Q[i], Q[j], t);
    if (up) up.lerpVectors(U[i], U[j], t).normalize();
    if (tg) tg.lerpVectors(Tn[i], Tn[j], t).normalize();
    return i;
  };
  C.place = () => {
    cars.forEach((c, k) => C.at(C.s - k * 2.3, c.g.position, c.g.quaternion));
  };
  C.place();
  /* chaîne de traction de la montée : maillons qui avancent à la vitesse du train (4 m/s), roues dentées en bas et en haut */
  {
    let i0 = -1,
      i1 = -1;
    for (let i = 0; i < N; i++)
      if (zone(i) === 'lift') {
        if (i0 < 0) i0 = i;
        i1 = i;
      }
    const sA = (i0 / N) * L,
      sB = (i1 / N) * L,
      STEP = 0.3,
      n = Math.floor((sB - sA) / STEP),
      mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(0.17, 0.07, 0.3), M(0xffffff, 0.4, 0.6), n);
    /* maillons gris acier, un sur six jaune : on voit la chaîne avancer même sur un petit écran */
    const cA = new THREE.Color(0x9eaab2),
      cB = new THREE.Color(0xffc107);
    for (let k = 0; k < n; k++) mesh.setColorAt(k, k % 6 ? cA : cB);
    mesh.frustumCulled = false;
    scene.add(mesh);
    /* goulotte sombre sous la chaîne */
    const tr = [];
    for (let i = i0; i <= i1; i += 4) tr.push(P[i].clone().addScaledVector(U[i], -0.1));
    scene.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(tr), 160, 0.13, 6), M(0x212121, 0.7)));
    const gears = [sA, sB].map(sg => {
      const g = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.12, 10), M(0x546e7a, 0.4, 0.7));
      const holder = new THREE.Group();
      C.at(sg, holder.position, holder.quaternion);
      holder.position.addScaledVector(U[Math.floor((sg / L) * N) % N], -0.3);
      g.rotation.z = PI / 2;
      holder.add(g);
      scene.add(holder);
      return g;
    });
    C.chain = {
      mesh,
      sA,
      STEP,
      n,
      gears,
      q: new THREE.Quaternion(),
      q90: new THREE.Quaternion(),
      p: new THREE.Vector3(),
    };
    C.chain.q90.setFromAxisAngle(new THREE.Vector3(0, 0, 1), PI / 2);
  }
  C.moveChain = () => {
    const K = C.chain,
      off = (PV.t * 4) % (K.STEP * 2);
    for (let k = 0; k < K.n; k++) {
      const s = K.sA + k * K.STEP + off,
        i = C.at(s, K.p, K.q);
      K.p.addScaledVector(U[i], 0.02);
      if (k % 2) K.q.multiply(K.q90);
      mt.compose(K.p, K.q, one);
      K.mesh.setMatrixAt(k, mt);
    }
    K.mesh.instanceMatrix.needsUpdate = true;
    K.gears.forEach(g => (g.rotation.x = -(PV.t * 4) / 0.32));
  };
  C.moveChain();
  /* caméra du passager (1re voiture) : à la hauteur des yeux, regarde la voie devant, penche avec le train */
  const camP = new THREE.Vector3(),
    camL = new THREE.Vector3(),
    cu = new THREE.Vector3(),
    ct = new THREE.Vector3(),
    tmp = new THREE.Vector3(),
    camR = { p: camP, l: camL };
  C.cam = () => {
    PV.snap = true;
    C.at(C.s, camP, null, cu, ct);
    camP.addScaledVector(cu, 1.45).addScaledVector(ct, 0.1);
    /* regarde dans l'axe du train, un peu en avance (anticipe les courbes sans à-coups) */
    C.at(C.s + 1.2, null, null, null, tmp);
    camL.copy(camP).addScaledVector(tmp, 10).addScaledVector(cu, 0.6);
    camera.up.copy(cu);
    C.camUp = true;
    return camR;
  };
  spots.push({
    x: sx + 8,
    z: sz + 2.8,
    r: 2.4,
    where: -1,
    label: 'Monter dans le Dragon Rouge',
    act: () => {
      if (C.state !== 'dwell') return toast('Attends que le train revienne à la station!');
      rideBoard('coaster', cars[0].seat, [sx + 8, sz + 3], () => {
        C.at(C.s, null, null, null, ct);
        return Math.atan2(ct.x, ct.z);
      });
      RIDE.camFn = C.cam;
      C.dw = Math.min(C.dw, 2.5);
      toast("Attache ta ceinture… c'est parti!");
    },
  });
}

export function updateCoaster(dt, near) {
  const C = PARK.coaster;
  const on = RIDE && RIDE.kind === 'coaster';
  if (C && C.camUp && !on) {
    camera.up.set(0, 1, 0);
    C.camUp = false;
  }
  if (!C || !(near || on)) return;
  if (C.state === 'dwell') {
    C.dw -= dt;
    if (C.dw <= 0) {
      C.state = 'run';
      C.v = 1;
      C.lap = C.s;
    }
  } else {
    const i = C.at(C.s),
      z = C.zone(i),
      p = C.P[i],
      rem = C.lap + C.L - C.s;
    let v = C.V[i];
    if (rem < 12) v = Math.min(v, 0.6 + rem * 0.5);
    /* accélère/freine en douceur (pas de secousse de vitesse) */
    C.v += (v - C.v) * Math.min(1, dt * (z === 'lift' ? 1.5 : 4));
    C.s += C.v * dt;
    if (z === 'lift' && on && Math.random() < dt * 6) noise(0.04, 900, 0.12);
    if (z !== 'lift' && p.y > 20 && !C.scr && on) {
      C.scr = 1;
      scream();
    }
    if (rem <= 0.05) {
      C.s = (((C.lap + C.L) % C.L) + C.L) % C.L;
      C.state = 'dwell';
      C.dw = 7;
      C.scr = 0;
      if (on) rideEnd('Quelle descente! On recommence?');
    }
  }
  C.place();
  C.moveChain();
  if (on) {
    const A = PV.player.userData.arms;
    A[0].rotation.x = -2.8;
    A[1].rotation.x = -2.8;
  }
}
