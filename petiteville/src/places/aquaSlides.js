import * as THREE from 'three';
import { PV } from '../core/state.js';
import { noise, tone } from '../audio.js';
import { person } from '../characters.js';
import { PI, camera, scene } from '../core/engine.js';
import { M, box, colliders, label } from '../core/textures.js';
import { propSign } from '../world/props.js';
import { spots } from './city.js';
import { fade } from './doors.js';
import { scream } from './fantasia.js';
import { mapLabels } from './zoo.js';
import { setPose, standUp } from '../player/player.js';
import { splash } from '../player/swim.js';
import { toast } from '../ui/hud.js';

/* ---------- PARC AQUATIQUE : moteur des glissades d'eau ----------
   Une glissade = trajectoire échantillonnée tous les 0,25 m (P = point de contact du glisseur, T = tangente,
   U = « haut » de la surface, S = côté). Physique simple le long de la courbe (gravité, frottement, traînée,
   jets d'eau qui font remonter la « montagne russe aquatique »). Le joueur glisse avec la pose 'aqslide'. */
export const SLIDES = [];
export const AQS = { ride: null, tube: null, ghosts: [], mats: null, cam: null };
export const SLIDE_DS = 0.25;

export function slideMats() {
  if (AQS.mats) return AQS.mats;
  const mk = (c, o) =>
    new THREE.MeshStandardMaterial({
      color: c,
      roughness: 0.25,
      metalness: 0.05,
      side: THREE.DoubleSide,
      transparent: o < 1,
      opacity: o,
      depthWrite: o >= 1,
    });
  AQS.mats = { mk, film: mk(0x9be7ff, 0.55), sup: M(0xeceff1, 0.5, 0.3) };
  return AQS.mats;
}
/* trajectoire → échantillons. upFn(p, t) peut imposer le « haut » (boucle, entonnoir, bol) */
export function slidePath(pts, upFn) {
  const c = new THREE.CatmullRomCurve3(pts, false, 'centripetal'),
    L = c.getLength(),
    N = Math.max(8, Math.ceil(L / SLIDE_DS)),
    P = [],
    T = [],
    U = [],
    S = [],
    K = [];
  for (let i = 0; i <= N; i++) {
    P.push(c.getPointAt(i / N));
    T.push(c.getTangentAt(i / N).normalize());
  }
  const Y = new THREE.Vector3(0, 1, 0);
  for (let i = 0; i <= N; i++) U.push((upFn && upFn(P[i], T[i])) || Y.clone());
  for (let pass = 0; pass < 3; pass++)
    for (let i = 1; i < N; i++)
      U[i] = U[i]
        .clone()
        .multiplyScalar(2)
        .add(U[i - 1])
        .add(U[i + 1])
        .normalize();
  for (let i = 0; i <= N; i++) {
    const u = U[i].clone().addScaledVector(T[i], -U[i].dot(T[i]));
    if (u.lengthSq() < 0.01) u.copy(i ? U[i - 1] : new THREE.Vector3(0, 0, 1));
    U[i] = u.normalize();
    S.push(new THREE.Vector3().crossVectors(U[i], T[i]).normalize());
  }
  for (let i = 0; i <= N; i++) {
    const a = T[Math.max(0, i - 2)],
      b = T[Math.min(N, i + 2)],
      n = Math.min(N, i + 2) - Math.max(0, i - 2);
    K.push(
      b
        .clone()
        .sub(a)
        .divideScalar(Math.max(1, n) * SLIDE_DS)
        .dot(S[i]),
    );
  }
  return { P, T, U, S, K, N, L: N * SLIDE_DS };
}
/* gouttière (a0..a1 autour du bas) ou tube fermé, de l'échantillon i0 à i1 */
export function sweepGeo(F, r, a0, a1, segA, i0 = 0, i1 = F.N, step = 2) {
  const pos = [],
    idx = [],
    rows = [];
  for (let i = i0; i <= i1; i += step) rows.push(i);
  if (rows[rows.length - 1] !== i1) rows.push(i1);
  for (const i of rows) {
    const P = F.P[i],
      U = F.U[i],
      S = F.S[i];
    for (let j = 0; j <= segA; j++) {
      const a = a0 + ((a1 - a0) * j) / segA,
        cu = r * (1 - Math.cos(a)),
        cs = r * Math.sin(a);
      pos.push(P.x + U.x * cu + S.x * cs, P.y + U.y * cu + S.y * cs, P.z + U.z * cu + S.z * cs);
    }
  }
  for (let k = 0; k < rows.length - 1; k++)
    for (let j = 0; j < segA; j++) {
      const a = k * (segA + 1) + j,
        b = a + segA + 1;
      idx.push(a, b, a + 1, b, b + 1, a + 1);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}
/* piliers sous la glissade */
export function slideSupports(F, r, list, i0 = 0, i1 = F.N) {
  for (let i = i0; i <= i1; i += 14) {
    const P = F.P[i];
    if (F.U[i].y < 0.6 || P.y < 1.4) continue;
    list.push([P.x + F.U[i].x * r, P.z + F.U[i].z * r, P.y - 0.1]);
  }
}
export function buildSupports(list, c = 0xeceff1) {
  if (!list.length) return;
  const im = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.14, 0.18, 1, 8), M(c, 0.5, 0.3), list.length),
    mt = new THREE.Matrix4(),
    q = new THREE.Quaternion(),
    v = new THREE.Vector3(),
    s = new THREE.Vector3();
  list.forEach(([x, z, h], k) => {
    mt.compose(v.set(x, h / 2, z), q, s.set(1, h, 1));
    im.setMatrixAt(k, mt);
    /* poteau solide (sous la glissade, on ne passe pas au travers) */
    colliders.push({ x0: x - 0.22, x1: x + 0.22, z0: z - 0.22, z1: z + 0.22, h: 99 });
  });
  im.castShadow = true;
  scene.add(im);
}
/* définit une glissade (échantillonnage) ; drawSlide la dessine ensuite selon sl.segs */
export function addSlide(o) {
  const F = slidePath(o.pts, o.upFn),
    sl = Object.assign({ F, r: 0.7, kind: 'body', mu: 0.035, kd: 0.004, vmin: 2.2, cf: true }, o);
  sl.segs = o.segs || [[0, F.N, o.tube ? 'tube' : 'open']];
  SLIDES.push(sl);
  return sl;
}
export function drawSlide(sl, supList) {
  const F = sl.F,
    o = sl,
    mats = slideMats();
  for (const [i0, i1, k] of sl.segs) {
    if (k === 'none') continue;
    const tube = k === 'tube';
    const g = sweepGeo(F, sl.r, tube ? -PI : -1.85, tube ? PI : 1.85, tube ? 16 : 10, i0, Math.min(F.N, i1));
    const m = new THREE.Mesh(g, tube ? mats.mk(o.color, 0.5) : mats.mk(o.color, 1));
    m.castShadow = !tube;
    m.receiveShadow = true;
    scene.add(m);
    if (!tube) {
      const fg = sweepGeo(F, sl.r - 0.03, -0.55, 0.55, 3, i0, Math.min(F.N, i1), 4);
      scene.add(new THREE.Mesh(fg, mats.film));
    }
    if (o.sup !== false) slideSupports(F, sl.r, supList, i0, Math.min(F.N, i1));
  }
  slideColliders(sl);
}
/* une glissade est solide là où elle passe à hauteur d'une personne au sol (sous 2 m) : on ne la traverse pas à pied
   ni à la nage. Pas sur la fin (sortie du glisseur) ni sur le plat au ras de l'eau. `yMax` : qui est sur un plancher
   surélevé ou un pont au-dessus n'est pas bloqué. */
export function slideColliders(sl) {
  const F = sl.F,
    r = sl.r + 0.05,
    iEnd = F.N - Math.round(1.6 / SLIDE_DS);
  for (let i = 0; i < iEnd; i += 3) {
    const P = F.P[i];
    if (P.y > 2 || P.y < 0.25) continue;
    colliders.push({ x0: P.x - r, x1: P.x + r, z0: P.z - r, z1: P.z + r, h: 99, yMax: 2 });
  }
}
/* ---------- physique ---------- */
export function slideStep(st, sl, dt) {
  const F = sl.F,
    i = Math.min(F.N, Math.max(0, Math.round(st.s / SLIDE_DS))),
    T = F.T[i];
  let a = -9.8 * T.y - sl.mu * 9.8 * Math.max(0.2, F.U[i].y) - sl.kd * st.v * st.v;
  if (sl.boost && T.y > 0.02) a += (8.5 - st.v) * 3;
  st.v = Math.max(sl.vmin, Math.min(24, st.v + a * dt));
  st.s += st.v * dt;
  return st.s >= F.L;
}
/* position + orientation du glisseur (g = groupe personnage) au point s */
export function slidePlace(sl, s, v, g, cfA) {
  const F = sl.F,
    f = Math.min(F.N - 0.001, Math.max(0, s / SLIDE_DS)),
    i = Math.floor(f),
    t = f - i,
    j = Math.min(F.N, i + 1),
    k = Math.round(f),
    P = F.P[i].clone().lerp(F.P[j], t),
    U = F.U[k],
    S = F.S[k],
    T = F.T[k];
  /* force centrifuge : on monte sur la paroi dans les virages */
  let a = 0;
  if (sl.cf) a = Math.max(-1.25, Math.min(1.25, -Math.atan((v * v * F.K[k]) / 9.8)));
  cfA.a += (a - cfA.a) * 0.15;
  const r = sl.r,
    cu = r * (1 - Math.cos(cfA.a)),
    cs = r * Math.sin(cfA.a);
  P.addScaledVector(U, cu).addScaledVector(S, cs);
  const N = U.clone().multiplyScalar(Math.cos(cfA.a)).addScaledVector(S, -Math.sin(cfA.a)).normalize(),
    Sx = new THREE.Vector3().crossVectors(N, T).normalize(),
    m = new THREE.Matrix4().makeBasis(Sx, N, T);
  g.quaternion.setFromRotationMatrix(m);
  const sit = sl.kind !== 'body';
  if (!sit) g.quaternion.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -1.25));
  g.position.copy(P).addScaledVector(N, sit ? -0.5 : -0.1);
  return { P, N, T };
}
export function riderLimbs(g, sit) {
  const { arms, legs } = g.userData;
  if (sit) {
    legs.forEach(l => (l.rotation.x = -PI / 2));
    arms.forEach((a, j) => a.rotation.set(-0.5, 0, j ? 0.5 : -0.5));
  } else {
    legs.forEach(l => (l.rotation.x = 0));
    arms.forEach((a, j) => a.rotation.set(-0.35, 0, j ? -0.55 : 0.55));
  }
}
export function tubeMesh(c) {
  const t = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.17, 8, 18), M(c, 0.5));
  t.rotation.x = PI / 2;
  t.position.set(0, 0.72, 0.05);
  return t;
}
/* ---------- tour de glissade du joueur ---------- */
export function slideStart(sl) {
  if (PV.driving || PV.inside >= 0) return;
  fade(() => {
    standUp();
    const F = sl.F,
      p0 = F.P[0],
      e = F.P[F.N];
    setPose('stand', p0.x, p0.z, Math.atan2(F.T[0].x, F.T[0].z), 'aqslide', [e.x, e.z], p0.y);
    Object.assign(PV.pose, {
      joy: true,
      cam: true,
      btn: () => ({
        label:
          AQS.ride && AQS.ride.trap > 0
            ? 'Attention… ' + Math.ceil(AQS.ride.trap)
            : Math.round(AQS.ride ? AQS.ride.v * 3.6 : 0) + ' km/h',
        act: () => {},
      }),
    });
    AQS.ride = { sl, s: 0, v: sl.v0 || 2.5, cf: { a: 0 }, trap: sl.trap ? 3.2 : 0, fall: null, beep: 4 };
    if (sl.kind !== 'body') {
      AQS.tube = tubeMesh(sl.tubeC || 0xff7043);
      PV.player.add(AQS.tube);
    }
    riderLimbs(PV.player, sl.kind !== 'body');
    /* allongé : bras le long du corps (en vue passager, ils ne cachent pas la glissade) */
    if (sl.kind === 'body') PV.player.userData.arms.forEach((a, j) => a.rotation.set(0.1, 0, j ? 0.12 : -0.12));
    if (sl.trap) {
      PV.player.rotation.set(0, 0, 0);
      PV.face = 0;
      PV.player.position.set(p0.x, p0.y + 0.05, p0.z);
      PV.player.userData.arms.forEach((a, j) => a.rotation.set(0, 0, j ? 0.25 : -0.25));
      toast('Dans la capsule… la trappe va s’ouvrir!');
    } else {
      noise(0.4, 1200, 0.1);
      toast(sl.name + ' : c’est parti!');
    }
    slideCam.look = true;
    PV.CAMFN = slideCam;
  });
}
/* caméra du glisseur : vue passager, à la hauteur des yeux (on voit ses pieds / sa bouée devant), qui penche avec
   la paroi dans les virages ; glisser le doigt tourne le regard (comme les manèges, voir loop.js `CAMFN.look`). */
export function slideCam() {
  const R = AQS.ride;
  if (!R) return { p: PV.player.position.clone().add(new THREE.Vector3(0, 3, -5)), l: PV.player.position.clone() };
  const F = R.sl.F;
  if (R.trap > 0) {
    const p0 = F.P[0];
    return { p: new THREE.Vector3(p0.x, p0.y + 1.9, p0.z + 2.9), l: new THREE.Vector3(p0.x, p0.y + 1.1, p0.z) };
  }
  const me = PV.player.position;
  if (R.fall || !R.fr) {
    camera.up.set(0, 1, 0);
    return { p: new THREE.Vector3(me.x, me.y + 4.5, me.z - 2.5), l: me.clone() };
  }
  /* entonnoir de la Tornade, Le Bol : vue d'ensemble propre à la glissade (de l'intérieur, on ne voit que la paroi) */
  const cc = R.sl.camFn && R.sl.camFn(me);
  if (cc) {
    camera.up.set(0, 1, 0);
    return cc;
  }
  PV.snap = true;
  const C = AQS.cam || (AQS.cam = { p: new THREE.Vector3(), l: new THREE.Vector3(), t: new THREE.Vector3() }),
    slP = C.p,
    slL = C.l,
    slT = C.t,
    fr = R.fr,
    body = R.sl.kind === 'body';
  /* allongé (pieds devant, dos sur la glissade) : tête derrière le point de contact ; assis dans une bouée : au-dessus */
  /* la tête est sur la glissade elle-même (pas en ligne droite derrière : on sortirait du tube dans les virages),
     décalée comme le corps qui monte sur la paroi */
  const i0 = Math.min(F.N, Math.round(R.s / SLIDE_DS)),
    ib = Math.max(0, Math.round((R.s - (body ? 1.1 : 0)) / SLIDE_DS));
  slP
    .copy(fr.P)
    .sub(F.P[i0])
    .add(F.P[ib])
    .addScaledVector(fr.N, body ? 0.8 : 1.05)
    .addScaledVector(fr.T, body ? 0 : 0.15);
  /* regarde dans l'axe de la glissade, un peu en avance pour anticiper les courbes */
  const ia = Math.min(F.N, Math.round((R.s + 5) / SLIDE_DS));
  slT.copy(F.P[ia]).addScaledVector(F.U[ia], 0.7);
  /* au bout de la glissade : on continue tout droit (dans le bassin) */
  if (R.s + 5 > F.N * SLIDE_DS) slT.addScaledVector(F.T[F.N], R.s + 5 - F.N * SLIDE_DS);
  slL.copy(slT);
  camera.up.set(0, 1, 0).lerp(fr.N, 0.4).normalize();
  return C;
}
export function slideEnd(fin) {
  const R = AQS.ride;
  AQS.ride = null;
  if (AQS.tube) {
    if (AQS.tube.parent) AQS.tube.parent.remove(AQS.tube);
    AQS.tube = null;
  }
  if (!R) return;
  if (PV.pose && PV.pose.extra === 'aqslide') standUp();
  PV.CAMFN = null;
  camera.up.set(0, 1, 0);
  const pl = PV.player;
  pl.rotation.set(0, PV.face, 0);
  pl.userData.arms.forEach((a, j) => a.rotation.set(0, 0, j ? 0.08 : -0.08));
  pl.userData.legs.forEach(l => (l.rotation.x = 0));
  if (fin) {
    const e = R.sl.F.P[R.sl.F.N];
    pl.position.set(e.x, 0, e.z);
    splash(new THREE.Vector3(e.x, 0.12, e.z), true, 0.12);
    toast(R.sl.endMsg || 'SPLASH! On recommence?');
  }
}
export function updateSlideRide(dt) {
  const R = AQS.ride;
  if (!R) return;
  const P = PV.pose;
  if (!P || P.extra !== 'aqslide') return slideEnd(false);
  const sl = R.sl,
    F = sl.F;
  if (R.trap > 0) {
    R.trap -= dt;
    const p0 = F.P[0];
    PV.player.position.set(p0.x, p0.y + 0.05, p0.z);
    PV.player.rotation.set(0, 0, 0);
    if (Math.ceil(R.trap) < R.beep && R.trap > 0) {
      R.beep = Math.ceil(R.trap);
      tone(R.beep === 1 ? 880 : 660, 0.18, 0, 'square', 0.05);
      toast(R.beep + '…');
    }
    if (sl.trapDoor) sl.trapDoor.rotation.x = 0;
    if (R.trap <= 0) {
      if (sl.trapDoor) sl.trapDoor.rotation.x = -1.4;
      sl.trapOpenT = PV.t;
      noise(0.3, 400, 0.4);
      scream();
      riderLimbs(PV.player, false);
      PV.player.userData.arms.forEach((a, j) => a.rotation.set(0.1, 0, j ? 0.12 : -0.12));
    }
    return;
  }
  if (sl.trapDoor && PV.t - (sl.trapOpenT || 0) > 2) sl.trapDoor.rotation.x = 0;
  if (R.fall) {
    const f = R.fall,
      p = PV.player.position;
    f.vy -= 9.8 * dt;
    p.x += f.vx * dt;
    p.z += f.vz * dt;
    p.y += f.vy * dt;
    PV.player.rotation.x += dt * 2;
    if (p.y <= -0.4) slideEnd(true);
    return;
  }
  const done = slideStep(R, sl, dt);
  const fr = slidePlace(sl, R.s, R.v, PV.player, R.cf);
  R.fr = fr;
  PV.face = Math.atan2(fr.T.x, fr.T.z);
  if (PV.t - (R.wT || 0) > 0.5) {
    R.wT = PV.t;
    noise(0.25, 1600 + R.v * 60, 0.02 + Math.min(0.05, R.v * 0.003));
  }
  if (sl.events)
    for (const ev of sl.events)
      if (!R['ev' + ev.s] && R.s >= ev.s) {
        R['ev' + ev.s] = 1;
        if (ev.msg) toast(ev.msg);
        if (ev.scream) scream();
      }
  if (done) {
    const e = F.P[F.N];
    if (e.y > 0.8) {
      const T = F.T[F.N];
      R.fall = { vx: T.x * R.v * 0.3, vz: T.z * R.v * 0.3, vy: Math.min(0, T.y * R.v) };
      PV.player.position.copy(e).add(new THREE.Vector3(0, -0.6, 0));
      noise(0.3, 900, 0.2);
    } else slideEnd(true);
  }
}
/* ---------- glisseurs PNJ (de la vie sur les glissades) ---------- */
export function addGhost(sl, k, delay) {
  const fem = k % 2 === 0,
    c = [0xe91e63, 0x1e88e5, 0xfdd835, 0x43a047, 0xff7043, 0x8e24aa][k % 6];
  const g = person(c, c, [0xf1c27d, 0xe0ac69, 0x8d5524, 0xffdbac, 0xc68642][k % 5], 0x3b2a1a, fem, {
    swim: true,
    bikini: fem,
  });
  riderLimbs(g, sl.kind !== 'body');
  if (sl.kind !== 'body') g.add(tubeMesh([0x29b6f6, 0xffca28, 0xef5350, 0x66bb6a][k % 4]));
  const st = { sl, g, s: 0, v: sl.v0 || 2.5, wait: delay, cf: { a: 0 } };
  const e = sl.F.P[sl.F.N];
  g.position.set(e.x, -3, e.z);
  g.visible = false;
  AQS.ghosts.push(st);
}
export function updateGhosts(dt) {
  for (const G of AQS.ghosts) {
    if (G.wait > 0) {
      G.wait -= dt;
      if (G.wait <= 0) {
        G.s = 0;
        G.v = G.sl.v0 || 2.5;
        G.cf.a = 0;
        G.g.visible = true;
      }
      continue;
    }
    if (slideStep(G, G.sl, dt) || G.sl.trap) {
      G.wait = 9 + Math.random() * 8;
      G.g.visible = false;
      continue;
    }
    slidePlace(G.sl, G.s, G.v, G.g, G.cf);
  }
}
/* ---------- tour d'escaliers (visuel) + bouton pour monter ---------- */
export function stairTower(cx, cz, w, d, h, c) {
  const pm = M(0xeceff1, 0.5, 0.3);
  for (const [sx, sz] of [
    [-1, -1],
    [1, -1],
    [-1, 1],
    [1, 1],
  ]) {
    const p = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, h + 2.6, 10), pm);
    p.position.set(cx + (sx * w) / 2, (h + 2.6) / 2, cz + (sz * d) / 2);
    p.castShadow = true;
    scene.add(p);
  }
  for (let y = 4; y <= h; y += 4) box(w + 0.6, 0.25, d + 0.6, c, cx, y - 0.25, cz);
  box(w + 0.6, 0.25, d + 0.6, c, cx, h - 0.25, cz);
  /* escalier en zigzag */
  const n = Math.round(h / 0.5);
  for (let k = 0; k < n; k++) {
    const y = k * 0.5,
      fl = Math.floor(y / 4),
      fr = (y % 4) / 4,
      side = fl % 2 ? -1 : 1,
      x = cx + side * (w / 2 - 0.9 - fr * (w - 1.8));
    box(0.5, 0.08, 1.1, 0xb0bec5, x, y, cz + d / 2 + 0.7, { shadow: false });
  }
  for (const y of [h + 1]) {
    box(w + 0.6, 0.06, 0.06, 0xffffff, cx, y, cz - d / 2 - 0.3, { shadow: false });
    box(0.06, 0.06, d + 0.6, 0xffffff, cx - w / 2 - 0.3, y, cz, { shadow: false });
    box(0.06, 0.06, d + 0.6, 0xffffff, cx + w / 2 + 0.3, y, cz, { shadow: false });
  }
  const rf = new THREE.Mesh(new THREE.ConeGeometry(Math.hypot(w, d) / 2 + 1, 1.8, 4), M(c, 0.6));
  rf.position.set(cx, h + 3.5, cz);
  rf.rotation.y = PI / 4;
  scene.add(rf);
  colliders.push({ x0: cx - w / 2 - 0.3, x1: cx + w / 2 + 0.3, z0: cz - d / 2 - 0.3, z1: cz + d / 2 + 1.4, h: 99 });
}
/* bouton au pied de la tour + panneau + carte */
export function slideSpot(sl, x, z, sign) {
  spots.push({ x, z, r: 1.4, where: -1, label: 'Glisser : ' + sl.name, act: () => slideStart(sl) });
  if (sign) {
    const l = label(sl.name.toUpperCase(), sign[0], sign[1], 3.6, 0.6);
    l.position.set(x, 2.4, z + (sign[2] || 0));
    l.rotation.y = sign[3] || 0;
    const p = box(0.1, 2.1, 0.1, 0x607d8b, x, 0, z + (sign[2] || 0) - 0.05);
    propSign([l, p], [p], 0.06);
  }
  mapLabels.push({ n: sl.name, door: { x, z } });
}
