import * as THREE from 'three';
import { PV } from '../core/state.js';
import { MASTER, ac, noise } from '../audio.js';
import { PI, scene } from '../core/engine.js';
import { M, T, TM, chrome, glassMat } from '../core/textures.js';
import { ISLES, ROCKS } from '../places/beach.js';
import { dust } from '../player/eat.js';
import { endEmote } from '../player/emotes.js';
import { angDiff, standUp } from '../player/player.js';
import { landH, ripple, splash, waveY } from '../player/swim.js';
import { hud, toast } from '../ui/hud.js';

/* ---------- bateaux ---------- */
export const boats = [];
export let boat = null,
  boating = false,
  motor = null,
  lastWake = 0,
  lastSpray = 0;
export function makeBoat(type) {
  const g = new THREE.Group(),
    jet = type === 'jet',
    L = jet ? 2.7 : 5.2,
    W = jet ? 1.05 : 2.1,
    H = jet ? 0.55 : 0.85;
  const sh = new THREE.Shape(),
    hw = W / 2;
  sh.moveTo(-hw * 0.9, -L / 2);
  sh.lineTo(hw * 0.9, -L / 2);
  sh.lineTo(hw, L * 0.1);
  sh.quadraticCurveTo(hw * 0.92, L * 0.4, 0, L / 2);
  sh.quadraticCurveTo(-hw * 0.92, L * 0.4, -hw, L * 0.1);
  sh.closePath();
  const ex = (d, b) => {
    const q = new THREE.ExtrudeGeometry(sh, {
      depth: d,
      bevelEnabled: true,
      bevelThickness: b,
      bevelSize: b,
      bevelSegments: 4,
      curveSegments: 16,
    });
    q.rotateX(PI / 2);
    q.translate(0, d, 0);
    return q;
  };
  const add = (geo, m, x = 0, y = 0, z = 0) => {
    const o = new THREE.Mesh(geo, m);
    o.position.set(x, y, z);
    o.castShadow = true;
    o.receiveShadow = true;
    g.add(o);
    return o;
  };
  const c1 = jet ? 0x111418 : 0x1d3557,
    c2 = jet ? 0xf2b705 : 0xf7f7f2;
  add(ex(H * 0.45, 0.1), M(c1, 0.35));
  add(ex(H * 0.55, 0.1), M(c2, 0.3), 0, H * 0.45, 0);
  const dk = add(ex(0.04, 0.02), TM(T.wood(0x9c6b3f), 'teak', { roughness: 0.6 }), 0, H + 0.08, 0);
  dk.scale.set(0.86, 1, 0.88);
  if (jet) {
    add(new THREE.CapsuleGeometry(0.2, 0.9, 4, 12).rotateX(PI / 2), M(0x1b1b1b, 0.6), 0, H + 0.25, -0.25);
    add(new THREE.BoxGeometry(0.08, 0.45, 0.08), M(0x222222, 0.5), 0, H + 0.35, 0.5).rotation.x = -0.4;
    add(new THREE.BoxGeometry(0.7, 0.05, 0.05), M(0x222222, 0.5), 0, H + 0.58, 0.6);
    add(new THREE.BoxGeometry(0.5, 0.2, 0.5), M(0xd62828, 0.4), 0, H + 0.12, 0.85).rotation.x = 0.25;
  } else {
    add(new THREE.BoxGeometry(W * 0.82, 0.5, 0.05), glassMat, 0, H + 0.42, L * 0.16).rotation.x = -0.55;
    add(new THREE.BoxGeometry(0.6, 0.6, 0.5), M(0xf7f7f2, 0.35), 0.38, H + 0.3, -0.05);
    add(new THREE.TorusGeometry(0.16, 0.022, 8, 20), M(0x111111, 0.4), 0.38, H + 0.72, 0.12).rotation.x = -0.9;
    for (const x of [0.38, -0.38]) add(new THREE.BoxGeometry(0.55, 0.4, 0.55), M(0xe9e1cf, 0.7), x, H + 0.2, -0.85);
    add(new THREE.BoxGeometry(W * 0.8, 0.4, 0.6), M(0xe9e1cf, 0.7), 0, H + 0.2, -L * 0.38);
    add(new THREE.BoxGeometry(0.38, 0.75, 0.45), M(0x141414, 0.4), 0, H * 0.75, -L / 2 - 0.2);
    add(new THREE.CylinderGeometry(0.06, 0.06, 0.7, 8), M(0x2a2a2a, 0.5), 0, 0.05, -L / 2 - 0.25);
    for (const sx of [-1, 1])
      add(
        new THREE.CylinderGeometry(0.02, 0.02, L * 0.5, 6).rotateX(PI / 2),
        chrome,
        sx * hw * 0.85,
        H + 0.4,
        L * 0.12,
      );
  }
  g.rotation.order = 'YXZ';
  g.userData = {
    type,
    L,
    W,
    H,
    h: 0,
    vx: 0,
    vz: 0,
    w: 0,
    st: 0,
    max: jet ? 22 : 15,
    acc: jet ? 9 : 6,
    turn: jet ? 2.6 : 1.6,
    n: jet ? 'Motomarine' : 'Bateau à moteur',
    seat: jet ? new THREE.Vector3(0, H + 0.3, -0.2) : new THREE.Vector3(0.38, H + 0.3, -0.85),
  };
  scene.add(g);
  return g;
}
export function moor(b) {
  const u = b.userData,
    side = b.position.x > 55.2 ? 1 : -1,
    tx = 55.2 + side * (1.3 + u.W / 2 + 0.15),
    tz = Math.max(57.5 + u.L / 2, Math.min(73.8 - u.L / 2, b.position.z));
  const th = Math.cos(u.h) >= 0 ? 0 : PI;
  u.vx = u.vz = u.w = 0;
  u.moor = { tx, tz, th, side };
  if (!u.ropes) {
    u.ropes = [0, 1].map(() => {
      const g = new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(),
        new THREE.Vector3(),
        new THREE.Vector3(),
      ]);
      const l = new THREE.Line(g, new THREE.LineBasicMaterial({ color: 0xd8c79a }));
      scene.add(l);
      return l;
    });
  }
  u.ropes.forEach(r => (r.visible = true));
}
export function unmoor(b) {
  const u = b.userData;
  u.moor = null;
  if (u.ropes) u.ropes.forEach(r => (r.visible = false));
}
export function updateMoor(b, dt) {
  const u = b.userData,
    m = u.moor;
  if (!m) return;
  const k = Math.min(1, dt * 2);
  b.position.x += (m.tx - b.position.x) * k;
  b.position.z += (m.tz - b.position.z) * k;
  u.h += angDiff(u.h, m.th) * k;
  const fx = Math.sin(u.h),
    fz = Math.cos(u.h);
  u.ropes.forEach((r, i) => {
    const s = i ? 0.38 : -0.38,
      a = b.localToWorld(new THREE.Vector3(-m.side * u.W * 0.42 * (Math.cos(u.h) >= 0 ? 1 : -1), u.H + 0.15, u.L * s)),
      dx = 55.2 + m.side * 1.25,
      dz = b.position.z + fz * u.L * s * 1.15,
      p = r.geometry.attributes.position;
    p.setXYZ(0, a.x, a.y, a.z);
    p.setXYZ(1, (a.x + dx) / 2, Math.min(a.y, 0.6) - 0.18, (a.z + dz) / 2);
    p.setXYZ(2, dx, 0.58, dz);
    p.needsUpdate = true;
  });
}
export function boatGround(b) {
  const u = b.userData,
    fx = Math.sin(u.h),
    fz = Math.cos(u.h),
    bx = b.position.x + fx * u.L * 0.45,
    bz = b.position.z + fz * u.L * 0.45,
    sx = b.position.x - fx * u.L * 0.45,
    sz = b.position.z - fz * u.L * 0.45;
  const pen = (x, z) => Math.max(0, 61 - z, ...ISLES.map(I => I.r + 0.4 - Math.hypot(x - I.x, z - I.z)));
  const pb = pen(bx, bz),
    ps = pen(sx, sz);
  return pb >= ps
    ? { pen: pb, bow: true, p: new THREE.Vector3(bx, 0, bz) }
    : { pen: ps, bow: false, p: new THREE.Vector3(sx, 0, sz) };
}
export let lastSand = 0;
export function floatBoat(b) {
  const u = b.userData,
    fx = Math.sin(u.h),
    fz = Math.cos(u.h),
    p = b.position;
  const yb = waveY(p.x + fx * u.L * 0.4, p.z + fz * u.L * 0.4),
    ys = waveY(p.x - fx * u.L * 0.4, p.z - fz * u.L * 0.4),
    yl = waveY(p.x + fz * u.W * 0.5, p.z - fx * u.W * 0.5),
    yr = waveY(p.x - fz * u.W * 0.5, p.z + fx * u.W * 0.5);
  const spd = b === boat && boating ? Math.hypot(u.vx, u.vz) : 0;
  const gr = boatGround(b),
    gp = Math.min(1, gr.pen / 2.5);
  p.y = (yb + ys) / 2 - u.H * 0.4 + Math.min(0.15, spd * 0.008) + gp * 0.32;
  b.rotation.set(
    -Math.atan2(yb - ys, u.L * 0.8) * (1 - gp) - Math.min(0.16, spd * 0.011) - (gr.bow ? 1 : -1) * gp * 0.09,
    u.h,
    Math.atan2(yl - yr, u.W) - u.st * Math.min(1, spd / 8) * (u.type === 'jet' ? 0.38 : 0.14),
  );
}
/* obstacles en mer {x0,x1,z0,z1} (quai des croisières, navire) */
export const seaBlocks = [];
export function boatBlocked(x, z, b) {
  const u = b.userData,
    fx = Math.sin(u.h),
    fz = Math.cos(u.h);
  for (const s of [-0.45, 0, 0.45]) {
    const px = x + fx * u.L * s,
      pz = z + fz * u.L * s;
    if (px < -840 || px > 440 || pz < 57.6 || pz > 398) return true; // mer sur tout le sud (x -850..450)
    for (const I of ISLES)
      if (Math.hypot(px - I.x, pz - I.z) < (I.edge ? I.edge - (I.slide || 1.2) : I.r - 3.6)) return true;
    for (const R of ROCKS) if (Math.hypot(px - R.x, pz - R.z) < R.r) return true;
    if (px > 53.3 && px < 57.1 && pz < 74.8) return true;
    for (const r of seaBlocks) if (px > r.x0 && px < r.x1 && pz > r.z0 && pz < r.z1) return true;
  }
  for (const o of boats)
    if (o !== b && Math.hypot(o.position.x - x, o.position.z - z) < (u.L + o.userData.L) * 0.38) return true;
  return false;
}
export function board(b) {
  unmoor(b);
  endEmote();
  standUp();
  PV.swimming = false;
  PV.dive = null;
  boat = b;
  boating = true;
  b.userData.st = 0;
  PV.camYaw = b.userData.h;
  const { arms, legs } = PV.player.userData,
    jet = b.userData.type === 'jet';
  legs[0].rotation.set(-PI / 2 + (jet ? 0.4 : 0), 0, jet ? -0.35 : 0);
  legs[1].rotation.set(-PI / 2 + (jet ? 0.4 : 0), 0, jet ? 0.35 : 0);
  arms[0].rotation.set(-1.1, 0, -0.08);
  arms[1].rotation.set(-1.1, 0, 0.08);
  try {
    const a = ac();
    if (a) {
      const o = a.createOscillator(),
        f = a.createBiquadFilter(),
        g = a.createGain();
      o.type = 'sawtooth';
      o.frequency.value = 50;
      f.type = 'lowpass';
      f.frequency.value = 380;
      g.gain.value = 0.035;
      o.connect(f)
        .connect(g)
        .connect(MASTER || a.destination);
      o.start();
      motor = { o, g };
    }
  } catch (e) {}
  hud();
  toast(b.userData.n + ' : vitesse max ' + b.userData.max * 5 + ' km/h');
}
export function leaveBoat() {
  const b = boat,
    u = b.userData,
    p = b.position;
  boating = false;
  u.vx *= 0.2;
  u.vz *= 0.2;
  u.st = 0;
  if (motor) {
    try {
      motor.o.stop();
    } catch (e) {}
    motor = null;
  }
  const { arms, legs } = PV.player.userData;
  legs.forEach(l => l.rotation.set(0, 0, 0));
  arms[0].rotation.set(0, 0, -0.08);
  arms[1].rotation.set(0, 0, 0.08);
  PV.face = u.h;
  PV.player.rotation.set(0, PV.face, 0);
  const NI = ISLES.find(I => Math.hypot(p.x - I.x, p.z - I.z) < I.r + 8);
  if (NI) {
    const di = Math.hypot(p.x - NI.x, p.z - NI.z),
      k = (NI.r - 2.5) / di,
      x = NI.x + (p.x - NI.x) * k,
      z = NI.z + (p.z - NI.z) * k;
    PV.player.position.set(x, landH(NI, x, z), z);
    toast('Bienvenue sur ' + NI.n + '!');
  } else if (p.x > 49 && p.x < 61 && p.z < 79) {
    PV.player.position.set(55.2, 0.55, Math.max(57, Math.min(73.6, p.z)));
    moor(b);
    toast('Bateau amarré au quai');
  } else if (p.z < 64) {
    PV.player.position.set(p.x, 0, 61.5);
  } else {
    PV.player.position.set(p.x + Math.cos(u.h) * 1.8, 0, p.z - Math.sin(u.h) * 1.8);
  }
  hud();
}
export function updateBoat(dt, ix, iy) {
  const b = boat,
    u = b.userData,
    fx = Math.sin(u.h),
    fz = Math.cos(u.h);
  let vf = u.vx * fx + u.vz * fz,
    vl = u.vx * fz - u.vz * fx;
  const thr = -iy;
  if (Math.abs(thr) > 0.1) vf += thr * (thr * vf < 0 ? 10 : u.acc) * dt;
  else vf *= Math.exp(-dt * 0.6);
  vf = Math.max(-4, Math.min(u.max, vf));
  vl *= Math.exp(-dt * 1.4);
  {
    const g = boatGround(b);
    if (g.pen > 0) {
      const fwd = vf > 0 === g.bow;
      if (fwd || Math.abs(thr) < 0.1) vf *= Math.exp(-dt * (1.5 + g.pen * 5));
      else vf *= Math.exp(-dt * 0.8);
      vl *= Math.exp(-dt * (2 + g.pen * 6));
      const sp = Math.abs(vf);
      if (sp > 1.2 && PV.t - lastSand > 0.09) {
        lastSand = PV.t;
        dust(g.p, sp * 1.5);
        noise(0.12, 350, Math.min(0.5, sp * 0.06));
      }
      if (g.pen > 0.4 && !u.beachedMsg && sp < 0.6) {
        u.beachedMsg = true;
        toast('Échoué sur le sable!');
      }
    } else u.beachedMsg = false;
  }
  u.st += (ix - u.st) * Math.min(1, dt * 4);
  const tf = Math.max(-1, Math.min(1, vf / 5));
  u.w =
    -u.st *
    u.turn *
    (Math.abs(tf) < 0.35 ? (Math.abs(thr) > 0.1 || Math.abs(ix) > 0.1 ? 0.35 * (vf < 0 ? -1 : 1) : tf) : tf);
  u.vx = vf * fx + vl * fz;
  u.vz = vf * fz - vl * fx;
  const nx = b.position.x + u.vx * dt,
    nz = b.position.z + u.vz * dt;
  if (!boatBlocked(b.position.x, b.position.z, b) && boatBlocked(nx, nz, b)) {
    if (Math.abs(vf) > 6) {
      toast('Boum!');
      PV.shake = 0.4;
      noise(0.2, 180, 0.7);
    }
    u.vx *= -0.3;
    u.vz *= -0.3;
  } else {
    b.position.x = nx;
    b.position.z = nz;
  }
  u.h += u.w * dt;
  floatBoat(b);
  const sw = b.localToWorld(u.seat.clone());
  PV.player.position.set(sw.x, sw.y - 0.8, sw.z);
  PV.player.rotation.set(b.rotation.x, u.h, b.rotation.z);
  const spd = Math.abs(vf);
  if (spd > 1.5 && PV.t - lastWake > 0.07) {
    lastWake = PV.t;
    const sx = b.position.x - fx * u.L * 0.5,
      sz = b.position.z - fz * u.L * 0.5;
    ripple(sx, sz, 0.5 + spd * 0.05);
    if (spd > 5) ripple(sx + fz * 0.5, sz - fx * 0.5, 0.4);
  }
  if (spd > 8 && PV.t - lastSpray > 0.12) {
    lastSpray = PV.t;
    for (const sd of [-1, 1])
      splash(
        new THREE.Vector3(
          b.position.x + fx * u.L * 0.35 + fz * sd * u.W * 0.5,
          0,
          b.position.z + fz * u.L * 0.35 - fx * sd * u.W * 0.5,
        ),
        false,
      );
  }
  if (motor) {
    motor.o.frequency.value = 48 + spd * 7;
    motor.g.gain.value = 0.03 + spd * 0.002;
  }
  if (PV.t - PV.lastDrag > 1.2) PV.camYaw += angDiff(PV.camYaw, u.h) * Math.min(1, dt * 2.5);
}
