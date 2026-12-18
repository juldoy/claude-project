import * as THREE from 'three';
import { PV } from './core/state.js';
import { noise, tone } from './audio.js';
import { gc } from './characters.js';
import { running } from './combat.js';
import { PI, scene } from './core/engine.js';
import { M } from './core/textures.js';
import { blocked, carCircles } from './physics.js';
import { BB, bb, bbMat } from './places/basketball.js';
import { cars, npcs } from './places/city.js';
import { endEmote } from './player/emotes.js';
import { waveY } from './player/swim.js';
import { toast } from './ui/hud.js';
import { boating } from './vehicles/boats.js';

export let carry, throwT, lastBallMsg, lastOut;

/* ---------- ballons qui traînent : ramasser, transporter, lancer ---------- */
export const looseBalls = [];
export const BALLK = {
  basket: { r: 0.12, e: 0.75, drag: 0.05, g: 9.8 },
  soccer: { r: 0.11, e: 0.6, drag: 0.08, g: 9.8 },
  beach: { r: 0.26, e: 0.55, drag: 0.9, g: 6 },
  pumpkin: { r: 0.28, e: 0.25, drag: 0.06, g: 9.8 },
};
export let SOCM = null,
  BEACHM = null;
export function socMat() {
  if (SOCM) return SOCM;
  const cv = document.createElement('canvas');
  cv.width = 128;
  cv.height = 64;
  const g = cv.getContext('2d');
  g.fillStyle = '#fff';
  g.fillRect(0, 0, 128, 64);
  g.fillStyle = '#111';
  for (let i = 0; i < 10; i++) {
    const x = (i % 5) * 26 + (i > 4 ? 13 : 0),
      y = i > 4 ? 44 : 16;
    g.beginPath();
    for (let k = 0; k < 5; k++) {
      const a = (k / 5) * PI * 2;
      g.lineTo(x + Math.cos(a) * 7, y + Math.sin(a) * 7);
    }
    g.fill();
  }
  const tx = new THREE.CanvasTexture(cv);
  tx.encoding = THREE.sRGBEncoding;
  return (SOCM = new THREE.MeshStandardMaterial({ map: tx, roughness: 0.6 }));
}
export function beachMat() {
  if (BEACHM) return BEACHM;
  const cv = document.createElement('canvas');
  cv.width = 128;
  cv.height = 16;
  const g = cv.getContext('2d');
  ['#e53935', '#ffffff', '#1e88e5', '#fdd835', '#ffffff', '#43a047'].forEach((c, i) => {
    g.fillStyle = c;
    g.fillRect(i * 21.4, 0, 22, 16);
  });
  const tx = new THREE.CanvasTexture(cv);
  tx.encoding = THREE.sRGBEncoding;
  return (BEACHM = new THREE.MeshStandardMaterial({ map: tx, roughness: 0.45 }));
}
export function addLoose(kind, x, z, y) {
  const K = BALLK[kind],
    m = new THREE.Mesh(
      new THREE.SphereGeometry(K.r, 18, 14),
      kind === 'basket' ? bbMat() : kind === 'soccer' ? socMat() : kind === 'pumpkin' ? M(0xef6c00, 0.7) : beachMat(),
    );
  if (kind === 'pumpkin') m.scale.y = 0.82;
  m.castShadow = true;
  m.position.set(x, y ?? K.r, z);
  scene.add(m);
  const b = { m, kind, K, v: new THREE.Vector3(), hitT: 0, hitN: null };
  looseBalls.push(b);
  return b;
}
export function spawnLoose() {
  for (const [k, x, z, y] of [
    ['basket', BB.cx - 0.4, BB.cz + BB.W / 2 + 1.3, 1.02],
    ['basket', BB.cx, BB.cz + BB.W / 2 + 1.3, 1.02],
    ['basket', BB.cx + 0.4, BB.cz + BB.W / 2 + 1.3, 1.02],
    ['basket', BB.cx + 6, BB.cz - 3],
    ['soccer', 36, -40],
    ['soccer', 48, -52],
    ['soccer', -38, -9.5],
    ['beach', 30, 50],
    ['beach', 47, 54],
    ['beach', 60, 48],
  ])
    addLoose(k, x, z, y);
}
export function nearLoose() {
  if (carry || bb.on || PV.inside >= 0 || PV.driving || boating || PV.swimming) return null;
  const p = PV.player.position;
  let best = null;
  for (const b of looseBalls) {
    const d = Math.hypot(b.m.position.x - p.x, b.m.position.z - p.z);
    if (d < 1.2 && b.m.position.y < 1.4 && (!best || d < best.d)) best = { b, d };
  }
  return best;
}
export function pickBall(b) {
  if (PV.eat && PV.eat.m.parent) {
    PV.eat.m.parent.remove(PV.eat.m);
    PV.eat = null;
  }
  endEmote();
  carry = b;
  b.v.set(0, 0, 0);
  toast(b.kind === 'beach' ? 'Ballon de plage ramassé!' : 'Ballon ramassé! Lance-le avec le bouton orange.');
}
export function dropBall() {
  if (!carry) return;
  const b = carry;
  carry = null;
  {
    const { arms } = PV.player.userData;
    arms[0].rotation.set(0, 0, -0.08);
    arms[1].rotation.set(0, 0, 0.08);
  }
  const p = PV.inside >= 0 ? lastOut : PV.player.position;
  b.m.position.set(p.x + Math.sin(PV.face) * 0.6, 0.8, p.z + Math.cos(PV.face) * 0.6);
  b.v.set(Math.sin(PV.face) * 1.2, 0, Math.cos(PV.face) * 1.2);
}
export function throwBall() {
  if (!carry) return;
  const b = carry,
    p = PV.player.position,
    fx = Math.sin(PV.face),
    fz = Math.cos(PV.face);
  carry = null;
  throwT = PV.t;
  const s = new THREE.Vector3(p.x + fx * 0.4, p.y + 1.75, p.z + fz * 0.4);
  b.m.position.copy(s);
  let tgt = null,
    bd = 1e9;
  for (const n of npcs) {
    if (n.hit) continue;
    const g = n.g,
      dx = g.position.x - p.x,
      dz = g.position.z - p.z,
      d = Math.hypot(dx, dz);
    if (d < 16 && d > 0.6 && (dx * fx + dz * fz) / d > 0.82 && Math.abs(g.position.y - p.y) < 3 && d < bd) {
      bd = d;
      tgt = n;
    }
  }
  const S = b.kind === 'beach' ? 9 : 19;
  if (tgt) {
    const g = tgt.g,
      hs = g.userData.hs || 1,
      h = new THREE.Vector3(g.position.x, g.position.y + 1.6 * hs, g.position.z);
    if (tgt.mode === 'walk' && tgt.sp) {
    }
    let T0 = Math.hypot(h.x - s.x, h.z - s.z) / S;
    if (!tgt.hit && !tgt.shove) {
      h.x += (tgt._vx || 0) * T0;
      h.z += (tgt._vz || 0) * T0;
    }
    const dx = h.x - s.x,
      dz = h.z - s.z,
      dh = Math.hypot(dx, dz),
      T = dh / S,
      gg = b.K.g;
    b.v.set(dx / T, (h.y - s.y + 0.5 * gg * T * T) / T, dz / T);
    const sp = b.v.length();
    if (b.kind === 'beach') b.v.multiplyScalar(1.12);
  } else b.v.set(fx * S * 0.8, 4.2, fz * S * 0.8);
  noise(0.06, 500, 0.2);
}
export function ballHitNpc(b, n, rel, head, sp) {
  const g = n.g,
    hd = Math.hypot(rel.x, rel.z) || 1,
    nx = rel.x / hd,
    nz = rel.z / hd;
  const vn = b.v.x * nx + b.v.z * nz;
  if (vn > 0) return;
  b.v.x -= (1 + 0.3) * vn * nx;
  b.v.z -= (1 + 0.3) * vn * nz;
  b.v.x *= 0.12;
  b.v.z *= 0.12;
  b.v.y = head ? 1.2 : 0.5;
  b.hitT = PV.t;
  b.hitN = n;
  const heavy = b.kind !== 'beach',
    dir = new THREE.Vector3(-nx, 0, -nz),
    pos = b.m.position.clone();
  if (heavy && ((head && sp > 6) || sp > 10)) {
    const k = head ? 1 : 0.75;
    n.hit = PV.t;
    const hv = Math.min(4.2, sp * 0.22) * k;
    g.rotation.order = 'YXZ';
    g.rotation.set(0, Math.atan2(-dir.x, -dir.z), 0);
    n.v = new THREE.Vector3(dir.x * hv, head ? 2.8 : 2.2, dir.z * hv);
    n.spin = -((head ? 7 : 5) + Math.random() * 3);
    impactFx(pos, dir, true);
    msgB(
      n.uniform
        ? 'Hé! Pas le policier!'
        : head
          ? ['En plein visage!', 'Dans la face!', 'BONK!', 'K.O. au ballon!', 'Direct sur le nez!'][
              Math.floor(Math.random() * 5)
            ]
          : ['Strike!', 'En plein ventre!', 'Renversé!'][Math.floor(Math.random() * 3)],
    );
  } else if (sp > 2.5) {
    const f = heavy ? Math.min(7, sp * 0.55) : 1.6;
    n.shove = { vx: dir.x * f, vz: dir.z * f, age: 0, fx: g.position.x + nx * 3, fz: g.position.z + nz * 3 };
    impactFx(pos, dir, false);
    msgB(
      head
        ? heavy
          ? ['Aïe! Mon nez!', 'Ayoye!', 'Hé! Dans la face!'][Math.floor(Math.random() * 3)]
          : 'Pouf! Ha ha!'
        : heavy
          ? ['Ouch!', 'Hé, fais attention!', 'Aïe!'][Math.floor(Math.random() * 3)]
          : 'Hé! Ha ha!',
    );
  }
}
export let hitStop = 0;
export const impFx = [];
export let POWT = null;
export function powTex() {
  if (POWT) return POWT;
  POWT = ['BONK!', 'POW!', 'BAM!', 'PAF!'].map(w => {
    const cv = document.createElement('canvas');
    cv.width = 256;
    cv.height = 128;
    const g = cv.getContext('2d');
    g.translate(128, 64);
    g.fillStyle = '#ffeb3b';
    g.beginPath();
    for (let k = 0; k < 18; k++) {
      const a = (k / 18) * PI * 2,
        r = k % 2 ? 40 : 62;
      g.lineTo(Math.cos(a) * r * 1.8, Math.sin(a) * r);
    }
    g.closePath();
    g.fill();
    g.lineWidth = 5;
    g.strokeStyle = '#d32f2f';
    g.stroke();
    g.font = 'bold 52px Lilita One, Arial Black, sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.lineWidth = 8;
    g.strokeStyle = '#fff';
    g.strokeText(w, 0, 2);
    g.fillStyle = '#c62828';
    g.fillText(w, 0, 2);
    const tx = new THREE.CanvasTexture(cv);
    tx.encoding = THREE.sRGBEncoding;
    return tx;
  });
  return POWT;
}
export function impactFx(pos, dir, big) {
  hitStop = performance.now() + (big ? 140 : 60);
  PV.shake = Math.max(PV.shake, big ? 0.45 : 0.18);
  noise(0.18, big ? 140 : 220, big ? 1 : 0.6);
  tone(big ? 90 : 140, 0.18, 0, 'sine', big ? 0.35 : 0.2);
  if (big) setTimeout(() => tone(1400, 0.25, 0, 'triangle', 0.08), 80);
}
export function dizzyFx(g) {
  const grp = new THREE.Group();
  for (let k = 0; k < 4; k++) {
    const s = new THREE.Mesh(
      gc('star', () => new THREE.OctahedronGeometry(0.06)),
      new THREE.MeshBasicMaterial({ color: 0xffeb3b }),
    );
    const a = (k / 4) * PI * 2;
    s.position.set(Math.cos(a) * 0.25, 0, Math.sin(a) * 0.25);
    grp.add(s);
  }
  scene.add(grp);
  impFx.push({ o: grp, t0: PV.t, k: 'dizzy', g });
}
export function updateImpFx(dt) {
  for (let i = impFx.length - 1; i >= 0; i--) {
    const f = impFx[i],
      a = PV.t - f.t0,
      o = f.o;
    let dead = false;
    if (f.k === 'pow') {
      const S2 = f.big ? 1.9 : 1,
        s = a < 0.1 ? (a / 0.1) * S2 * 1.2 : a < 0.2 ? S2 * (1.2 - (a - 0.1) * 2) : S2;
      o.scale.set(s, s * 0.5, 1);
      o.position.y += dt * 0.5;
      o.material.opacity = a < 0.8 ? 1 : Math.max(0, 1 - (a - 0.8) * 4);
      dead = a > 1.1;
    } else if (f.k === 'p') {
      o.userData.v.y -= 9.8 * dt;
      o.position.addScaledVector(o.userData.v, dt);
      o.material.opacity = Math.max(0, 1 - a * 2);
      dead = a > 0.5;
    } else if (f.k === 'ring') {
      const s = 1 + a * 14;
      o.scale.set(s, s, s);
      o.material.opacity = Math.max(0, 1 - a * 4);
      dead = a > 0.25;
    } else if (f.k === 'dizzy') {
      const g = f.g,
        hs = g.userData.hs || 1;
      o.position.set(g.position.x, g.position.y + (g.rotation.x || g.rotation.z ? 0.4 : 1.95 * hs), g.position.z);
      o.rotation.y += dt * 6;
      dead = a > 3.5;
    }
    if (dead) {
      scene.remove(o);
      if (o.material && o.material.map && f.k !== 'pow') o.material.dispose && o.material.dispose();
      impFx.splice(i, 1);
    }
  }
}
export function msgB(s) {
  if (PV.t - lastBallMsg > 0.8) {
    lastBallMsg = PV.t;
    toast(s);
  }
}
export function updateLoose(dt) {
  const p = PV.player.position;
  if (PV.inside < 0) lastOut.copy(p);
  if (carry) {
    if (PV.driving || boating || PV.pose || bb.on || PV.inside >= 0 || PV.swimming) {
      dropBall();
    } else {
      const fx = Math.sin(PV.face),
        fz = Math.cos(PV.face),
        { arms } = PV.player.userData,
        moving = Math.hypot(PV.mvx, PV.mvz) > 0.01;
      if (carry.kind !== 'beach' && moving && carry.kind === 'basket') {
        carry.m.position.set(
          p.x + fx * 0.35 - fz * 0.25,
          p.y + 0.13 + Math.abs(Math.sin(PV.t * (running ? 10 : 7))) * 0.85,
          p.z + fz * 0.35 + fx * 0.25,
        );
        arms[1].rotation.set(-0.5 - Math.abs(Math.sin(PV.t * (running ? 10 : 7))) * 0.3, 0, 0.08);
      } else {
        const fr = carry.K.r + 0.22;
        carry.m.position.set(p.x + fx * fr, p.y + 1.1, p.z + fz * fr);
        if (!PV.emote && !PV.eat)
          arms.forEach((a, i) => a.rotation.set(-1.05, 0, i ? 0.3 + carry.K.r : -0.3 - carry.K.r));
      }
    }
  } else if (PV.t - throwT < 0.35) {
    const k = (PV.t - throwT) / 0.35,
      { arms } = PV.player.userData;
    arms[1].rotation.set(-2.8 + k * 2.8, 0, 0.08);
    arms[0].rotation.set(-1.4 + k * 1.4, 0, -0.08);
  } else if (throwT > 0) {
    throwT = -9;
    const { arms } = PV.player.userData;
    arms[0].rotation.set(0, 0, -0.08);
    arms[1].rotation.set(0, 0, 0.08);
  }
  if (dt > 0)
    for (const n of npcs) {
      const g = n.g.position;
      if (n._lp) {
        n._vx = (g.x - n._lp.x) / dt;
        n._vz = (g.z - n._lp.z) / dt;
      } else n._lp = new THREE.Vector3();
      n._lp.copy(g);
    }
  if (PV.inside >= 0) return;
  for (const b of looseBalls) {
    if (b === carry) continue;
    const P = b.m.position,
      K = b.K,
      v = b.v;
    const ground = P.y <= K.r + 0.02 && Math.abs(v.y) < 0.5;
    if (!ground || v.lengthSq() > 1e-4) {
      const n = Math.min(40, Math.max(4, Math.ceil((v.length() * dt) / 0.06))),
        h = dt / n;
      for (let s = 0; s < n; s++) {
        v.y -= K.g * h;
        v.multiplyScalar(Math.exp(-K.drag * h));
        const nx = P.x + v.x * h,
          nz = P.z + v.z * h;
        if (P.y < 2.5 && blocked(nx, P.z, K.r, null)) {
          v.x = -v.x * 0.6;
          noise(0.04, 400, Math.min(0.3, Math.abs(v.x) * 0.05));
        } else P.x = nx;
        if (P.y < 2.5 && blocked(P.x, nz, K.r, null)) {
          v.z = -v.z * 0.6;
          noise(0.04, 400, Math.min(0.3, Math.abs(v.z) * 0.05));
        } else P.z = nz;
        P.y += v.y * h;
        if (P.z > 59.3) {
          const sy = waveY(P.x, P.z) + 0.12;
          if (P.y < sy) {
            v.y += (sy - P.y) * 40 * h;
            v.multiplyScalar(Math.exp(-2.5 * h));
          }
        } else if (P.y < K.r) {
          P.y = K.r;
          if (v.y < -1.2) {
            const d = Math.hypot(P.x - p.x, P.z - p.z);
            if (d < 25) noise(0.05, b.kind === 'beach' ? 500 : 180, Math.min(0.45, -v.y * 0.06) * (1 - d / 25));
          }
          v.y = -v.y * K.e;
          if (Math.abs(v.y) < 0.6) v.y = 0;
          v.x *= Math.exp(-h * 2.2);
          v.z *= Math.exp(-h * 2.2);
        }
        const spd = v.length();
        if (spd > 2.2)
          for (const nn of npcs) {
            if (nn.hit || (b.hitN === nn && PV.t - b.hitT < 0.4)) continue;
            const g = nn.g,
              hs = g.userData.hs || 1,
              rel = new THREE.Vector3(P.x - g.position.x, P.y - g.position.y, P.z - g.position.z);
            if (Math.abs(rel.x) > 1.5 || Math.abs(rel.z) > 1.5) continue;
            if (rel.y < -K.r || rel.y > 1.85 * hs + K.r) continue;
            const head = rel.y > 1.4 * hs,
              rad = (head ? 0.17 : 0.3) * hs + K.r;
            if (Math.hypot(rel.x, rel.z) < rad) {
              ballHitNpc(b, nn, rel, head, spd);
              break;
            }
          }
      }
      if (P.y <= K.r + 0.02) {
        const sp = Math.hypot(v.x, v.z);
        if (sp > 0) {
          const k = Math.max(0, sp - dt * (b.kind === 'beach' ? 2 : 2.6)) / sp;
          v.x *= k;
          v.z *= k;
        }
      }
      const sp = Math.hypot(v.x, v.z);
      if (sp > 0.01) {
        const ax = new THREE.Vector3(v.z, 0, -v.x).normalize();
        b.m.rotateOnWorldAxis(ax, (sp * dt) / K.r);
      }
    }
    if (!PV.driving && !boating) {
      const dx = P.x - p.x,
        dz = P.z - p.z,
        d = Math.hypot(dx, dz);
      if (d < 0.38 + K.r && P.y < 1 && Math.hypot(PV.mvx, PV.mvz) > 0.01) {
        const f = (running ? 7.5 : 4.5) * (b.kind === 'beach' ? 1.3 : 1);
        v.set(PV.mvx * f, b.kind === 'beach' ? 3 : 1.6, PV.mvz * f);
        P.x = p.x + (dx / (d || 1)) * (0.4 + K.r);
        P.z = p.z + (dz / (d || 1)) * (0.4 + K.r);
        noise(0.05, b.kind === 'beach' ? 600 : 250, 0.3);
      }
    }
    for (const k of cars) {
      const u = k.userData,
        cs = Math.hypot(u.vx, u.vz);
      if (cs < 1) continue;
      for (const [cx, cz] of carCircles(k)) {
        const dx = P.x - cx,
          dz = P.z - cz,
          d = Math.hypot(dx, dz);
        if (d < u.rad + K.r && P.y < 1.6) {
          v.set(u.vx * 1.3 + (dx / d) * 2, 2 + cs * 0.25, u.vz * 1.3 + (dz / d) * 2);
          P.x = cx + (dx / d) * (u.rad + K.r + 0.05);
          P.z = cz + (dz / d) * (u.rad + K.r + 0.05);
          noise(0.08, 220, 0.5);
          break;
        }
      }
    }
  }
}

export function init() {
  carry = null;
  throwT = -9;
  lastBallMsg = 0;
  lastOut = new THREE.Vector3();
}
