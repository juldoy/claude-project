import * as THREE from 'three';
import { PV } from '../core/state.js';
import { PI, scene } from '../core/engine.js';
import { M, chrome, emit } from '../core/textures.js';
import { noise } from '../audio.js';
import { gc } from '../characters.js';
import { CARS } from './car.js';
import { wk } from './garage.js';

/* ---------- motos, vélos, scooters ---------- */
export function makeBike(color, type) {
  const S = CARS[type],
    g = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({ color, roughness: 0.3, metalness: 0.5 });
  const dark = M(0x1b1b1b, 0.6),
    add = (geo, m, x, y, z, rx = 0, ry = 0, rz = 0) => {
      const o = new THREE.Mesh(geo, m);
      o.position.set(x, y, z);
      o.rotation.set(rx, ry, rz);
      o.castShadow = true;
      g.add(o);
      return o;
    };
  const tube = (a, b, r, m) => {
    const A = new THREE.Vector3(...a),
      Bv = new THREE.Vector3(...b),
      L = A.distanceTo(Bv),
      o = new THREE.Mesh(new THREE.CylinderGeometry(r, r, L, 8), m);
    o.position.copy(A).add(Bv).multiplyScalar(0.5);
    o.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), Bv.clone().sub(A).normalize());
    o.castShadow = true;
    g.add(o);
    return o;
  };
  const wr = S.wr,
    wz = S.wz,
    wheels = [];
  for (const z of [wz, -wz]) {
    const w = new THREE.Group();
    w.rotation.order = 'YXZ';
    w.position.set(0, wr, z);
    const tire = new THREE.Mesh(new THREE.TorusGeometry(wr - S.tw, S.tw, 10, 28).rotateY(PI / 2), M(0x141414, 0.9));
    tire.castShadow = true;
    w.add(tire);
    const rim = new THREE.Mesh(
      new THREE.CylinderGeometry(
        wr - S.tw * 1.6,
        wr - S.tw * 1.6,
        0.04,
        type === 'velo' ? 24 : 12,
        1,
        type === 'velo',
      ).rotateZ(PI / 2),
      type === 'velo' ? new THREE.MeshStandardMaterial({ color: 0xcfd8dc, wireframe: true }) : chrome,
    );
    w.add(rim);
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.12, 10).rotateZ(PI / 2), chrome);
    w.add(hub);
    g.add(w);
    wheels.push(w);
  }
  if (type === 'cheval') {
    for (const w of wheels) w.visible = false;
    buildHorse(g, color);
  } else if (type === 'moto') {
    add(new THREE.BoxGeometry(0.34, 0.32, 0.62), bodyMat, 0, 0.92, 0.25);
    add(new THREE.BoxGeometry(0.3, 0.1, 0.7), dark, 0, 0.88, -0.35);
    add(new THREE.BoxGeometry(0.36, 0.4, 0.55), M(0x333333, 0.4, 0.6), 0, 0.55, 0.0);
    add(new THREE.BoxGeometry(0.3, 0.28, 0.5), bodyMat, 0, 0.72, -0.72, 0.35);
    add(new THREE.BoxGeometry(0.42, 0.36, 0.3), bodyMat, 0, 1.0, 0.72, -0.5);
    for (const s of [-1, 1]) tube([s * 0.1, wr, wz], [s * 0.1, 1.1, wz - 0.28], 0.03, chrome);
    tube([-0.36, 1.13, wz - 0.3], [0.36, 1.13, wz - 0.3], 0.022, dark);
    add(new THREE.CylinderGeometry(0.08, 0.08, 0.06, 14).rotateX(PI / 2), emit(0xfff6d5), 0, 1.0, wz - 0.05);
    add(new THREE.BoxGeometry(0.16, 0.07, 0.04), emit(0xd8121a), 0, 0.88, -1.0);
    tube([0.18, 0.4, -0.1], [0.2, 0.55, -0.95], 0.05, chrome);
  } else if (type === 'scooter') {
    add(new THREE.BoxGeometry(0.4, 0.1, 0.8), bodyMat, 0, 0.32, 0.05);
    add(new THREE.BoxGeometry(0.42, 0.42, 0.75), bodyMat, 0, 0.55, -0.45);
    add(new THREE.BoxGeometry(0.36, 0.1, 0.6), dark, 0, 0.8, -0.4);
    add(new THREE.BoxGeometry(0.44, 0.75, 0.14), bodyMat, 0, 0.72, 0.5, -0.25);
    tube([0, wr, wz], [0, 1.12, wz - 0.2], 0.035, chrome);
    tube([-0.3, 1.12, wz - 0.2], [0.3, 1.12, wz - 0.2], 0.02, dark);
    add(new THREE.CylinderGeometry(0.07, 0.07, 0.05, 12).rotateX(PI / 2), emit(0xfff6d5), 0, 0.95, wz - 0.1);
  } else {
    const fr = bodyMat;
    const B0 = [0, wr, -wz],
      C = [0, 0.62, 0.06],
      H = [0, 0.98, wz - 0.3],
      Sx = [0, 0.98, -0.32];
    tube(B0, C, 0.022, fr);
    tube(C, Sx, 0.024, fr);
    tube(Sx, H, 0.024, fr);
    tube(C, H, 0.026, fr);
    tube(B0, Sx, 0.018, fr);
    tube(H, [0, wr, wz], 0.02, fr);
    add(new THREE.BoxGeometry(0.14, 0.05, 0.26), dark, 0, 1.02, -0.36);
    tube([-0.28, 1.06, wz - 0.28], [0.28, 1.06, wz - 0.28], 0.016, dark);
    tube([0, 0.98, wz - 0.3], [0, 1.06, wz - 0.28], 0.016, fr);
    const crank = new THREE.Group();
    crank.position.set(0, 0.62, 0.06);
    for (const s of [-1, 1]) {
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.2, 0.03), dark);
      arm.position.set(s * 0.1, s * 0.08, 0);
      crank.add(arm);
      const ped = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.02, 0.06), dark);
      ped.position.set(s * 0.14, s * 0.17, 0);
      crank.add(ped);
    }
    g.add(crank);
    g.userData.crank = crank;
  }
  const dummy1 = new THREE.Group(),
    dummy2 = new THREE.Group();
  g.add(dummy1, dummy2);
  g.userData = Object.assign(
    {
      bodyMat,
      wheels: [wheels[0], dummy1, wheels[1], dummy2],
      type,
      h: 0,
      vx: 0,
      vz: 0,
      w: 0,
      vf: 0,
      len: S.L,
      rad: 0.45,
      mass: 0.35,
      bike: true,
      crank: g.userData.crank,
      hlegs: g.userData.hlegs,
      hbody: g.userData.hbody,
    },
    S,
  );
  g.rotation.order = 'YXZ';
  scene.add(g);
  return g;
}
export function riderUpdate(dt) {
  const u = PV.car.userData,
    { legs, arms } = PV.player.userData;
  if (!u.bike) {
    if (PV.player.visible && !wk) PV.player.visible = false;
    return;
  }
  PV.player.visible = !wk;
  if (u.type === 'cheval') return rideHorse(u, dt, legs, arms);
  const lean = -PV.steer * 0.32 * Math.min(1, Math.abs(u.vf) / 7);
  PV.car.rotation.z = lean;
  const seatH = u.type === 'moto' ? 0.95 : u.type === 'scooter' ? 0.85 : 1.05,
    back = u.type === 'moto' ? -0.3 : u.type === 'scooter' ? -0.35 : -0.36;
  PV.player.position.set(
    PV.car.position.x + Math.sin(u.h) * back,
    PV.car.position.y + seatH - 0.8,
    PV.car.position.z + Math.cos(u.h) * back,
  );
  PV.player.rotation.set(0, u.h, lean);
  if (u.type === 'velo') {
    u.ph = (u.ph || 0) + u.vf * dt * 2.2;
    if (u.crank) u.crank.rotation.x = u.ph;
    legs[0].rotation.set(-1.0 + Math.sin(u.ph) * 0.55, 0, 0);
    legs[1].rotation.set(-1.0 - Math.sin(u.ph) * 0.55, 0, 0);
    arms.forEach((a, i) => a.rotation.set(-1.05, 0, i ? 0.12 : -0.12));
  } else {
    legs.forEach((l, i) => l.rotation.set(u.type === 'scooter' ? -1.45 : -1.2, 0, i ? 0.12 : -0.12));
    arms.forEach((a, i) => a.rotation.set(-1.15, 0, i ? 0.18 : -0.18));
  }
}

/* cheval sellé : corps (groupe « hbody » qui sautille au galop), 4 pattes articulées (`hlegs` : cuisse + canon), selle */
function buildHorse(g, color) {
  const coat = M(color, 0.75),
    dark = M(color === 0xe8e0d0 ? 0x9e9e9e : 0x2b1a0e, 0.8),
    leather = M(0x4e2c16, 0.6),
    hoof = M(0x1b1b1b, 0.7);
  const hb = new THREE.Group();
  g.add(hb);
  const mk = (geo, m, x, y, z, par = hb, rx = 0) => {
    const o = new THREE.Mesh(geo, m);
    o.position.set(x, y, z);
    o.rotation.x = rx;
    o.castShadow = true;
    par.add(o);
    return o;
  };
  const body = mk(
    gc('hr_body', () => new THREE.SphereGeometry(0.5, 14, 10)),
    coat,
    0,
    1.22,
    0,
  );
  body.scale.set(0.72, 0.7, 1.7);
  mk(
    gc('hr_neck', () => new THREE.CylinderGeometry(0.15, 0.24, 0.85, 10)),
    coat,
    0,
    1.62,
    0.82,
    hb,
    0.65,
  );
  mk(
    gc('hr_head', () => new THREE.BoxGeometry(0.24, 0.26, 0.62)),
    coat,
    0,
    1.93,
    1.2,
    hb,
    0.75,
  );
  mk(
    gc('hr_nose', () => new THREE.BoxGeometry(0.2, 0.2, 0.16)),
    dark,
    0,
    1.72,
    1.42,
    hb,
    0.75,
  );
  for (const sx of [-0.08, 0.08])
    mk(
      gc('hr_ear', () => new THREE.ConeGeometry(0.04, 0.14, 5)),
      coat,
      sx,
      2.15,
      1.0,
    );
  mk(
    gc('hr_mane', () => new THREE.BoxGeometry(0.06, 0.8, 0.12)),
    dark,
    0,
    1.75,
    0.72,
    hb,
    0.65,
  );
  mk(
    gc('hr_tail', () => new THREE.CylinderGeometry(0.05, 0.11, 0.85, 6)),
    dark,
    0,
    1.05,
    -0.95,
    hb,
    -0.35,
  );
  /* selle, tapis, étriers, rênes */
  mk(
    gc('hr_pad', () => new THREE.BoxGeometry(0.62, 0.05, 0.7)),
    M(0xb71c1c, 0.8),
    0,
    1.55,
    -0.05,
  );
  mk(
    gc('hr_saddle', () => new THREE.BoxGeometry(0.42, 0.1, 0.55)),
    leather,
    0,
    1.6,
    -0.05,
  );
  mk(
    gc('hr_horn', () => new THREE.BoxGeometry(0.1, 0.14, 0.08)),
    leather,
    0,
    1.7,
    0.2,
  );
  for (const sx of [-0.33, 0.33]) {
    mk(
      gc('hr_strap', () => new THREE.BoxGeometry(0.02, 0.55, 0.04)),
      leather,
      sx,
      1.28,
      0,
    );
    mk(
      gc('hr_stir', () => new THREE.BoxGeometry(0.06, 0.04, 0.12)),
      chrome,
      sx,
      1.0,
      0,
    );
    const rein = mk(
      gc('hr_rein', () => new THREE.BoxGeometry(0.015, 0.015, 0.95)),
      leather,
      sx * 0.45,
      1.78,
      0.72,
    );
    rein.rotation.x = 0.35;
  }
  const hlegs = [];
  for (const [sx, sz] of [
    [-1, 1],
    [1, 1],
    [-1, -1],
    [1, -1],
  ]) {
    const up = new THREE.Group();
    up.position.set(sx * 0.2, 1.08, sz * 0.58);
    hb.add(up);
    mk(
      gc('hr_thigh', () => new THREE.CylinderGeometry(0.1, 0.08, 0.5, 8).translate(0, -0.25, 0)),
      coat,
      0,
      0,
      0,
      up,
    );
    const lo = new THREE.Group();
    lo.position.y = -0.5;
    up.add(lo);
    mk(
      gc('hr_shin', () => new THREE.CylinderGeometry(0.055, 0.05, 0.48, 8).translate(0, -0.24, 0)),
      dark,
      0,
      0,
      0,
      lo,
    );
    mk(
      gc('hr_hoof', () => new THREE.CylinderGeometry(0.07, 0.08, 0.1, 8)),
      hoof,
      0,
      -0.5,
      0.01,
      lo,
    );
    up.userData.lo = lo;
    hlegs.push(up);
  }
  g.userData.hlegs = hlegs;
  g.userData.hbody = hb;
}
/* cavalier : assis en selle, jambes de chaque côté, mains aux rênes ; galop et bruit de sabots selon la vitesse */
function rideHorse(u, dt, legs, arms) {
  const sp = Math.abs(u.vf || 0),
    amp = Math.min(1, sp / 8);
  u.ph = (u.ph || 0) + dt * (sp < 0.3 ? 0 : 4 + sp * 0.9);
  const bob = Math.abs(Math.sin(u.ph)) * 0.08 * amp;
  if (u.hbody) {
    u.hbody.position.y = bob;
    u.hbody.rotation.x = Math.sin(u.ph) * 0.05 * amp;
  }
  if (u.hlegs) {
    /* galop : pattes avant et arrière en décalé */
    const off = [0, 0.5, 2.2, 2.7];
    u.hlegs.forEach((l, i) => {
      const s = Math.sin(u.ph + off[i]);
      l.rotation.x = s * 0.55 * amp;
      l.userData.lo.rotation.x = (i < 2 ? 1 : -1) * Math.max(0, -s) * 0.9 * amp;
    });
  }
  if (sp > 0.5 && Math.floor(u.ph / PI) !== u.stepK) {
    u.stepK = Math.floor(u.ph / PI);
    noise(0.05, 700, 0.08 + 0.06 * amp);
  }
  PV.car.rotation.z = 0;
  const back = -0.08;
  PV.player.position.set(
    PV.car.position.x + Math.sin(u.h) * back,
    PV.car.position.y + 1.62 - 0.8 + bob,
    PV.car.position.z + Math.cos(u.h) * back,
  );
  PV.player.rotation.set(0, u.h, 0);
  legs.forEach((l, i) => l.rotation.set(-0.55, 0, i ? 0.5 : -0.5));
  arms.forEach((a, i) => a.rotation.set(-0.85 - bob, 0, i ? 0.12 : -0.12));
}
