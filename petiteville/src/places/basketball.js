import * as THREE from 'three';
import { PV } from '../core/state.js';
import { kaching, noise, tone } from '../audio.js';
import { spawnLoose } from '../balls.js';
import { SKINS, gc, person } from '../characters.js';
import { running } from '../combat.js';
import { jx, jy, keys } from '../controls.js';
import { $, PI, scene } from '../core/engine.js';
import { M, T, TM, box, colliders, label } from '../core/textures.js';
import { breakable } from '../world/sway.js';
import { npcs, spots } from './city.js';
import { endEmote } from '../player/emotes.js';
import { setPose } from '../player/player.js';
import { hud, toast } from '../ui/hud.js';
import { boating } from '../vehicles/boats.js';

export let bb;

/* ---------- terrain de basket ---------- */
export const BB = { cx: 42, cz: -78, L: 26, W: 14, rimY: 3.05, rimR: 0.23, R: 0.12 };
export function buildCourt() {
  const cw = PV.curWhere;
  PV.curWhere = -1;
  const { cx, cz, L, W } = BB;
  box(L + 4, 0.04, W + 4, 0, cx, 0, cz, { mat: TM(T.asphalt(), 'asph'), ts: 4, shadow: false });
  box(L, 0.045, W, 0x1e6fa8, cx, 0, cz, { shadow: false });
  const ln = (w, d, x, z) => box(w, 0.05, d, 0xffffff, x, 0, z, { shadow: false });
  ln(L, 0.08, cx, cz - W / 2);
  ln(L, 0.08, cx, cz + W / 2);
  ln(0.08, W, cx - L / 2, cz);
  ln(0.08, W, cx + L / 2, cz);
  ln(0.08, W, cx, cz);
  const ring = (r, x, z, a0, al, c = 0xffffff) => {
    const m = new THREE.Mesh(
      new THREE.RingGeometry(r - 0.05, r + 0.05, 48, 1, a0, al),
      new THREE.MeshStandardMaterial({ color: c, roughness: 0.8 }),
    );
    m.rotation.x = -PI / 2;
    m.position.set(x, 0.052, z);
    m.receiveShadow = true;
    scene.add(m);
  };
  ring(1.8, cx, cz, 0, PI * 2);
  for (const h of BB.hoops) {
    const ex = cx + (h.dir > 0 ? -L / 2 : L / 2);
    box(5.8, 0.048, 4.9, 0xd84315, ex + h.dir * 2.9, 0, cz, { shadow: false });
    ln(0.08, 4.9, ex + h.dir * 5.8, cz);
    ring(1.8, ex + h.dir * 5.8, cz, h.dir > 0 ? -PI / 2 : PI / 2, PI);
    ring(6.75, h.x, cz, h.dir > 0 ? -PI / 2 + 0.25 : PI / 2 + 0.25, PI - 0.5);
    for (const s of [-1, 1]) ln(1.5, 0.08, ex + h.dir * 0.75, cz + s * 6.6);
    const px = h.x - h.dir * 1.6;
    const pole = new THREE.Mesh(
      gc('bbpole', () => new THREE.CylinderGeometry(0.1, 0.12, 3.4, 12)),
      M(0x37474f, 0.4, 0.6),
    );
    pole.position.set(px - h.dir * 0.3, 1.7, cz);
    pole.castShadow = true;
    scene.add(pole);
    colliders.push({ x0: px - h.dir * 0.3 - 0.15, x1: px - h.dir * 0.3 + 0.15, z0: cz - 0.15, z1: cz + 0.15 });
    box(1.2, 0.1, 0.1, 0x37474f, px + h.dir * 0.3, 3.3, cz, { shadow: false });
    const bd = new THREE.Mesh(
      new THREE.BoxGeometry(0.05, 1.05, 1.8),
      new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.3, transparent: true, opacity: 0.85 }),
    );
    bd.position.set(h.x - h.dir * 0.38, 3.4, cz);
    scene.add(bd);
    h.bx = h.x - h.dir * 0.38;
    const sq = new THREE.Mesh(new THREE.PlaneGeometry(0.59, 0.45), M(0xd32f2f, 0.6));
    sq.position.set(h.x - h.dir * 0.35, 3.3, cz);
    sq.rotation.y = (h.dir * PI) / 2;
    scene.add(sq);
    const rim = new THREE.Mesh(
      gc('rim', () => new THREE.TorusGeometry(BB.rimR, 0.018, 8, 28)),
      M(0xff6d00, 0.4, 0.5),
    );
    rim.rotation.x = PI / 2;
    rim.position.set(h.x, BB.rimY, cz);
    scene.add(rim);
    const net = new THREE.Mesh(
      gc('net', () => new THREE.CylinderGeometry(BB.rimR, 0.14, 0.42, 14, 3, true)),
      new THREE.MeshBasicMaterial({ color: 0xffffff, wireframe: true }),
    );
    net.position.set(h.x, BB.rimY - 0.21, cz);
    scene.add(net);
    bb.nets.push(net);
    h.net = net;
  }
  /* clôtures des côtés : un groupe par côté (poteaux + grillage), solide à pied ; renversée par un véhicule rapide */
  for (const s of [-1, 1]) {
    const fg = new THREE.Group(),
      fz = cz + s * (W / 2 + 2);
    fg.position.set(cx, 0, fz);
    scene.add(fg);
    for (const x of [-8, 0, 8]) box(0.08, 3, 0.08, 0x9e9e9e, x, 0, 0, { shadow: false, parent: fg });
    const f = new THREE.Mesh(
      new THREE.PlaneGeometry(L + 4, 3),
      new THREE.MeshBasicMaterial({ color: 0x777777, wireframe: true, transparent: true, opacity: 0.35 }),
    );
    f.position.set(0, 1.5, 0);
    fg.add(f);
    const fc = { x0: cx - (L + 4) / 2, x1: cx + (L + 4) / 2, z0: fz - 0.06, z1: fz + 0.06 };
    colliders.push(fc);
    breakable(fg, fc);
  }
  box(4, 0.45, 0.6, 0x8d6e63, cx - 4, 0, cz + W / 2 + 1.2, { col: true });
  box(4, 0.45, 0.6, 0x8d6e63, cx + 4, 0, cz + W / 2 + 1.2, { col: true });
  for (let k = 0; k < 4; k++)
    spots.push({
      x: cx - 5.5 + k * 1,
      z: cz + W / 2 + 0.6,
      r: 0.6,
      where: -1,
      label: "S'asseoir sur le banc",
      act: () =>
        setPose('sit', cx - 5.5 + k * 1, cz + W / 2 + 1.2, PI, 'bench', [cx - 5.5 + k * 1, cz + W / 2 + 0.2], 0.45),
    });
  box(1.4, 0.9, 0.5, 0xff6d00, cx, 0, cz + W / 2 + 1.3);
  spawnLoose();
  spots.push({ x: cx, z: cz + W / 2 + 0.4, r: 1.6, where: -1, label: 'Jouer au basket', act: startBB });
  const l = label('TERRAIN DE BASKET', '#e65100', '#ffffff', 5, 0.8);
  l.position.set(cx, 3.4, cz + W / 2 + 2.05);
  l.rotation.y = PI;
  for (const s of [-1, 1]) {
    const lp = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 7, 8), M(0x455a64, 0.5));
    lp.position.set(cx + s * (L / 2 + 1.5), 3.5, cz - W / 2 - 1.5);
    scene.add(lp);
  }
  /* joueurs NPC sur le panier de droite */
  const hr = BB.hoops[0];
  for (const [dx, dz, c] of [
    [4.5, -2, 0xc62828],
    [3, 3.2, 0xfdd835],
  ]) {
    const p = person(c, 0x1b1b1b, SKINS[dx < 4 ? 2 : 4], 0x111111, false, { top: 'tank', plain: true, build: 'fit' });
    p.position.set(hr.x + dx, 0, cz + dz);
    p.rotation.y = Math.atan2(hr.x - p.position.x, cz - p.position.z);
    const ne = { g: p, mode: 'bball', hx: hr.x };
    npcs.push(ne);
    const b = new THREE.Mesh(
      gc('bbball', () => new THREE.SphereGeometry(BB.R, 16, 12)),
      bbMat(),
    );
    scene.add(b);
    bb.npcBalls.push({ p, b, t0: Math.random() * 3, from: p.position.clone(), hx: hr.x, ne });
  }
  for (const [x, fe] of [
    [-3, true],
    [3.5, false],
  ]) {
    const p = person(fe ? 0x7e57c2 : 0x26a69a, 0x34495e, SKINS[fe ? 1 : 3], 0x3b2a1a, fe, {});
    p.position.set(cx + x, 0.45 - 0.8 * p.userData.hs, cz + W / 2 + 1.2);
    p.rotation.y = PI;
    p.userData.legs.forEach(l => (l.rotation.x = -PI / 2));
  }
  PV.curWhere = cw;
}
export let BBMAT = null;
export function bbMat() {
  if (BBMAT) return BBMAT;
  const cv = document.createElement('canvas');
  cv.width = 128;
  cv.height = 64;
  const g = cv.getContext('2d');
  g.fillStyle = '#e8661a';
  g.fillRect(0, 0, 128, 64);
  g.strokeStyle = '#2a1208';
  g.lineWidth = 3;
  g.beginPath();
  g.moveTo(0, 32);
  g.lineTo(128, 32);
  g.moveTo(32, 0);
  g.lineTo(32, 64);
  g.moveTo(96, 0);
  g.lineTo(96, 64);
  g.stroke();
  g.beginPath();
  g.arc(64, 32, 26, 0, PI * 2);
  g.stroke();
  const tx = new THREE.CanvasTexture(cv);
  tx.encoding = THREE.sRGBEncoding;
  BBMAT = new THREE.MeshStandardMaterial({ map: tx, roughness: 0.75 });
  return BBMAT;
}
export function startBB() {
  if (bb.on) return;
  endEmote();
  bb.on = true;
  bb.made = bb.shots = bb.streak = 0;
  bb.ball = new THREE.Mesh(
    gc('bbball', () => new THREE.SphereGeometry(BB.R, 16, 12)),
    bbMat(),
  );
  bb.ball.castShadow = true;
  scene.add(bb.ball);
  bb.held = true;
  $('gbar').hidden = false;
  hud();
  toast("Approche-toi d'un panier et lance! Plus près = smash!");
}
export function endBB() {
  if (!bb.on) return;
  bb.on = false;
  scene.remove(bb.ball);
  bb.ball = null;
  bb.dunk = null;
  PV.player.position.y = 0;
  $('gbar').hidden = true;
  $('gzone') && ($('gzone').style.display = 'none');
  const { arms } = PV.player.userData;
  arms[0].rotation.set(0, 0, -0.08);
  arms[1].rotation.set(0, 0, 0.08);
  hud();
  toast('Partie terminée : ' + bb.made + ' paniers sur ' + bb.shots);
}
export function bbHoop() {
  const p = PV.player.position;
  let best = BB.hoops[0];
  for (const h of BB.hoops) if (Math.abs(p.x - h.x) < Math.abs(p.x - best.x)) best = h;
  return best;
}
export function bbIdeal(d) {
  return Math.min(0.92, 0.32 + d * 0.065);
}
export function bbShoot() {
  if (!bb.on || !bb.held || bb.dunk) return;
  const h = bbHoop(),
    p = PV.player.position,
    dx = h.x - p.x,
    dz = BB.cz - p.z,
    d = Math.hypot(dx, dz);
  PV.player.rotation.y = PV.face = Math.atan2(dx, dz);
  if (d < 1.7) {
    bb.dunk = { h, t0: PV.t, from: p.clone() };
    bb.held = false;
    bb.shots++;
    return;
  }
  const pw = 0.5 - 0.5 * Math.cos(PV.t * 2.6),
    err = pw - bbIdeal(d);
  const sx = p.x + Math.sin(PV.face) * 0.3,
    sz = p.z + Math.cos(PV.face) * 0.3,
    sy = 2.3,
    ang = ((52 + Math.min(8, d)) * PI) / 180;
  const hd = Math.hypot(h.x - sx, BB.cz - sz),
    hy = BB.rimY - sy,
    v = Math.sqrt((9.8 * hd * hd) / (2 * Math.cos(ang) ** 2 * (hd * Math.tan(ang) - hy)));
  const vs = v * (1 + err * 0.32),
    aimErr = (Math.random() - 0.5) * 0.04 * (1 + Math.abs(err) * 6),
    a2 = Math.atan2(h.x - sx, BB.cz - sz) + aimErr;
  bb.ball.position.set(sx, sy, sz);
  bb.v.set(Math.sin(a2) * Math.cos(ang) * vs, Math.sin(ang) * vs, Math.cos(a2) * Math.cos(ang) * vs);
  bb.held = false;
  bb.shots++;
  bb.jumpT = PV.t;
  bb.shotFrom = d;
  bb.scored = false;
  bb.freeT = PV.t;
  bb.target = h;
  hud();
}
export function bbScore(h, dunk) {
  bb.scored = true;
  bb.made++;
  bb.streak++;
  const three = !dunk && bb.shotFrom > 6.75,
    gain = dunk ? 2 : three ? 2 : 1;
  PV.money += gain;
  hud();
  kaching();
  h.net.userData.sw = PV.t;
  toast(
    (dunk ? 'SMASH!' : three ? 'Panier à 3 points!' : 'Panier!') +
      ' +' +
      gain +
      ' $' +
      (bb.streak >= 3 ? ' · ' + bb.streak + ' de suite, en feu! 🔥' : ''),
  );
  if (bb.streak === 5) {
    PV.money += 5;
    hud();
    toast('5 paniers de suite! Bonus +5 $');
  }
}
export function updateBB(dt) {
  for (const n of bb.npcBalls) {
    const k = ((PV.t + n.t0) % 3.2) / 3.2,
      p = n.p,
      b = n.b;
    if (n.ne.hit || n.ne.shove) {
      b.visible = false;
      continue;
    }
    b.visible = true;
    if (k < 0.05) {
      n.from.set(p.position.x, 0, p.position.z);
      p.rotation.y = Math.atan2(n.hx - p.position.x, BB.cz - p.position.z);
    }
    const from = n.from;
    if (k < 0.55) {
      const q = k / 0.55;
      b.position.set(
        from.x + Math.sin(p.rotation.y) * 0.35 + 0.15,
        0.15 + Math.abs(Math.sin(q * PI * 6)) * 0.85,
        from.z + Math.cos(p.rotation.y) * 0.35,
      );
      p.userData.arms[1].rotation.x = -0.5;
      p.position.y = 0;
    } else {
      const q = (k - 0.55) / 0.45,
        j = q < 0.25 ? Math.sin((q / 0.25) * PI) * 0.4 : 0;
      p.position.y = j;
      p.userData.arms.forEach(a => (a.rotation.x = q < 0.25 ? -2.8 : -0.3));
      const s = new THREE.Vector3(from.x, 2.4, from.z),
        e = new THREE.Vector3(n.hx, BB.rimY, BB.cz);
      b.position.lerpVectors(s, e, Math.min(1, q * 1.6));
      b.position.y += Math.sin(Math.min(1, q * 1.6) * PI) * 2.2;
      if (q * 1.6 > 1) {
        b.position.y = BB.rimY - (q * 1.6 - 1) * 5;
      }
    }
  }
  for (const h of BB.hoops) {
    const sw = PV.t - (h.net.userData.sw || -9);
    h.net.scale.y = sw < 0.5 ? 1 + Math.sin(sw * PI * 2) * 0.35 * (1 - sw * 2) : 1;
    h.net.position.y = BB.rimY - 0.21 * h.net.scale.y;
  }
  if (!bb.on) return;
  const p = PV.player.position,
    { arms } = PV.player.userData;
  if (
    PV.driving ||
    boating ||
    PV.inside >= 0 ||
    Math.abs(p.x - BB.cx) > BB.L / 2 + 6 ||
    Math.abs(p.z - BB.cz) > BB.W / 2 + 5
  ) {
    endBB();
    return;
  }
  const b = bb.ball;
  if (bb.dunk) {
    const D = bb.dunk,
      k = (PV.t - D.t0) / 0.9,
      h = D.h,
      tx = h.x - h.dir * 0.55;
    if (k < 0.5) {
      const q = k / 0.5;
      p.x = D.from.x + (tx - D.from.x) * q;
      p.z = D.from.z + (BB.cz - D.from.z) * q;
      p.y = Math.sin((q * PI) / 2) * 1.55;
      arms.forEach(a => a.rotation.set(-2.9, 0, 0));
      b.position.set(p.x + Math.sin(PV.face) * 0.35, p.y + 2.35, p.z + Math.cos(PV.face) * 0.35);
    } else if (k < 1.2) {
      p.y = 1.55 - Math.max(0, k - 0.8) * 3;
      b.position.set(h.x, BB.rimY - (k - 0.5) * 4, BB.cz);
      if (!D.done) {
        D.done = 1;
        bb.shotFrom = 0;
        bbScore(h, true);
        PV.shake = 0.15;
      }
    } else {
      p.y = 0;
      bb.dunk = null;
      bb.held = true;
    }
    return;
  }
  if (bb.held) {
    const mv = Math.hypot(jx, jy) > 0.12 || keys.KeyW || keys.KeyS || keys.KeyA || keys.KeyD;
    const fx = Math.sin(PV.player.rotation.y),
      fz = Math.cos(PV.player.rotation.y);
    const js = PV.t - bb.jumpT;
    p.y = 0;
    if (mv) {
      b.position.set(
        p.x + fx * 0.35 - fz * 0.25,
        0.13 + Math.abs(Math.sin(PV.t * (running ? 10 : 7))) * 0.85,
        p.z + fz * 0.35 + fx * 0.25,
      );
      arms[1].rotation.set(-0.5 - Math.abs(Math.sin(PV.t * (running ? 10 : 7))) * 0.3, 0, 0.08);
    } else {
      b.position.set(p.x + fx * 0.38, 1.15, p.z + fz * 0.38);
      arms.forEach((a, i) => a.rotation.set(-1.1, 0, i ? 0.3 : -0.3));
    }
    const h = bbHoop(),
      d = Math.hypot(h.x - p.x, BB.cz - p.z),
      id = bbIdeal(d),
      pw = 0.5 - 0.5 * Math.cos(PV.t * 2.6);
    $('gfill').style.width = (pw * 100).toFixed(0) + '%';
    let z = $('gzone');
    if (!z) {
      z = document.createElement('div');
      z.id = 'gzone';
      z.style.cssText =
        'position:absolute;top:0;bottom:0;background:rgba(76,175,80,.55);border-left:2px solid #fff;border-right:2px solid #fff';
      $('gbar').appendChild(z);
    }
    z.style.display = d < 1.7 ? 'none' : 'block';
    z.style.left = (id - 0.07) * 100 + '%';
    z.style.width = '14%';
    $('gbar').hidden = false;
    return;
  }
  $('gbar').hidden = true;
  const js = PV.t - bb.jumpT;
  p.y = js < 0.45 ? Math.sin((js / 0.45) * PI) * 0.35 : 0;
  if (js < 0.5) arms.forEach(a => a.rotation.set(-2.9 + js * 2, 0, 0));
  const n = 6,
    hs = dt / n,
    R = BB.R;
  for (let s = 0; s < n; s++) {
    bb.v.y -= 9.8 * hs;
    b.position.addScaledVector(bb.v, hs);
    const P = b.position;
    if (P.y < R) {
      P.y = R;
      if (bb.v.y < -0.5) noise(0.05, 180, Math.min(0.5, -bb.v.y * 0.08));
      bb.v.y = -bb.v.y * 0.72;
      bb.v.x *= 0.9;
      bb.v.z *= 0.9;
      if (Math.abs(bb.v.y) < 0.4) bb.v.y = 0;
    }
    for (const h of BB.hoops) {
      const rx = P.x - h.x,
        rz = P.z - BB.cz,
        rd = Math.hypot(rx, rz),
        ry = P.y - BB.rimY;
      const cx2 = rd > 1e-4 ? (rx / rd) * BB.rimR : BB.rimR,
        cz2 = rd > 1e-4 ? (rz / rd) * BB.rimR : 0,
        dx = rx - cx2,
        dz = rz - cz2,
        dist = Math.hypot(dx, ry, dz);
      if (dist < R + 0.02) {
        const nx = dx / dist,
          ny = ry / dist,
          nz = dz / dist,
          vn = bb.v.x * nx + bb.v.y * ny + bb.v.z * nz;
        if (vn < 0) {
          bb.v.x -= 1.6 * vn * nx;
          bb.v.y -= 1.6 * vn * ny;
          bb.v.z -= 1.6 * vn * nz;
          if (vn < -1) tone(320, 0.08, 0, 'square', 0.04);
        }
        const pen = R + 0.02 - dist;
        P.x += nx * pen;
        P.y += ny * pen;
        P.z += nz * pen;
      }
      if (
        Math.abs(P.x - h.bx) < R + 0.03 &&
        P.y > BB.rimY - 0.18 &&
        P.y < BB.rimY + 0.9 &&
        Math.abs(P.z - BB.cz) < 0.9
      ) {
        const side = Math.sign(h.x - h.bx);
        if ((P.x - h.bx) * side < R + 0.03 && bb.v.x * side < 0) {
          bb.v.x = -bb.v.x * 0.6;
          P.x = h.bx + side * (R + 0.03);
          noise(0.06, 500, 0.3);
        }
      }
      if (
        !bb.scored &&
        bb.v.y < 0 &&
        ry < 0 &&
        ry > -0.12 &&
        rd < BB.rimR - 0.06 &&
        P.y - bb.v.y * hs >= BB.rimY - 0.001
      )
        bbScore(h, false);
    }
  }
  if (!bb.scored && b.position.y < 0.5 && PV.t - bb.freeT > 0.6 && bb.streak && !bb.missed) {
    bb.streak = 0;
  }
  const dd = Math.hypot(b.position.x - p.x, b.position.z - p.z);
  if ((dd < 0.9 && b.position.y < 1.8 && PV.t - bb.freeT > 0.5) || PV.t - bb.freeT > 5) {
    if (!bb.scored) bb.streak = 0;
    bb.held = true;
    if (dd >= 0.9) toast('Le ballon te revient.');
  }
}

export function init() {
  BB.hoops = [
    { x: BB.cx - BB.L / 2 + 1.6, dir: 1 },
    { x: BB.cx + BB.L / 2 - 1.6, dir: -1 },
  ];
  bb = {
    on: false,
    ball: null,
    held: false,
    v: new THREE.Vector3(),
    made: 0,
    shots: 0,
    streak: 0,
    jumpT: -9,
    shotFrom: 0,
    scored: false,
    freeT: 0,
    dunk: null,
    nets: [],
    npcBalls: [],
  };
}
