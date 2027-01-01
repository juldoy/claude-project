import * as THREE from 'three';
import { PV } from './core/state.js';
import { noise } from './audio.js';
import { PI } from './core/engine.js';
import { colliders, stepH } from './core/textures.js';
import { carCol } from './places/beach.js';
import { swayKick, swayStop } from './world/sway.js';
import { cars, poles } from './places/city.js';
import { endEmote } from './player/emotes.js';
import { dockY, ripple, splash, waveY } from './player/swim.js';
import { hud, toast } from './ui/hud.js';
import { hydrantHit, updateHydrants } from './world/hydrants.js';
import { propHit } from './world/props.js';
import { wtCollapse } from './world/waterTower.js';
import { arenaBlocked } from './places/arena.js';
import { peerBlocked } from './net/multi.js';

export function blocked(x, z, r, skip, py) {
  for (const c of colliders) {
    if ((c.tower && PV.roof) || (c.roofOnly && !PV.roof)) continue;
    if (c.fl !== undefined && c.fl !== PV.inside) continue; /* collisions d'un seul intérieur (ponts du navire) */
    if (py !== undefined && c.h !== undefined && py >= c.h - 0.08) continue;
    /* garde-fous en hauteur (ponts, plateformes) : seulement pour le joueur à cette hauteur (on passe dessous à la nage) */
    if (c.yMin !== undefined && py !== undefined && PV.player.position.y < c.yMin) continue;
    if (c.yMax !== undefined && py !== undefined && PV.player.position.y > c.yMax) continue;
    const cx = Math.max(c.x0, Math.min(x, c.x1)),
      cz = Math.max(c.z0, Math.min(z, c.z1)),
      dx = x - cx,
      dz = z - cz;
    if (dx * dx + dz * dz < r * r) return true;
  }
  if (PV.inside < 0 && arenaBlocked(x, z, r)) return true;
  if (peerBlocked(x, z, r)) return true; /* autres joueurs (multijoueur) */
  if (PV.inside < 0)
    for (const k of cars) {
      if (k === skip) continue;
      for (const [cx, cz] of carCircles(k)) if (Math.hypot(x - cx, z - cz) < r + k.userData.rad) return true;
    }
  return false;
}
export function curbH(x, z) {
  return stepH(x, z);
}
export function carCircles(k) {
  /* en vol (DeLorean) au-dessus des gens et des autos : aucun contact au sol */
  if (k.position.y > 2.2) return [];
  const u = k.userData,
    fx = Math.sin(u.h),
    fz = Math.cos(u.h),
    o = u.len / 2 - u.rad,
    /* 3 cercles pour une auto ; plus pour un long véhicule (autobus) pour ne pas laisser de trous */
    n = Math.max(3, Math.ceil((2 * o) / (u.rad * 1.2)) + 1);
  return Array.from({ length: n }, (_, i) => -o + (2 * o * i) / (n - 1)).map(q => [
    k.position.x + fx * q,
    k.position.z + fz * q,
    fx * q,
    fz * q,
  ]);
}
export function impact(sp) {
  if (sp < 3) return;
  PV.shake = Math.max(PV.shake, Math.min(1, sp / 16));
  PV.bumpT = PV.t;
  PV.bumpSp = sp;
}
export function knock(P, vx, vz) {
  if (P.down) return;
  P.down = PV.t;
  P.c.dead = true;
  if (P.hyd) {
    hydrantHit(P, vx, vz);
    return;
  }
  const d = Math.hypot(vx, vz) || 1;
  P.axis = new THREE.Vector3(vz / d, 0, -vx / d);
  P.ang = 0;
  P.va = 1.5;
}
export function physics(dt, ix, iy) {
  for (const k of cars) {
    const u = k.userData;
    /* véhicule volant (DeLorean) : en vol, sa propre physique (vehicles/delorean.js) */
    if (u.air && u.air(dt, ix, iy)) continue;
    const fx = Math.sin(u.h),
      fz = Math.cos(u.h);
    let vf = u.vx * fx + u.vz * fz,
      vl = u.vx * fz - u.vz * fx;
    if (u.sink) {
      const st = PV.t - u.sink.t0;
      vf *= Math.exp(-dt * 1.8);
      vl *= Math.exp(-dt * 2.2);
      u.w *= Math.exp(-dt * 2);
      const sinkD = Math.max(0, st - 3.5) * 0.45,
        wy = waveY(k.position.x, k.position.z);
      k.position.y = wy - 0.62 - sinkD;
      k.rotation.x = -Math.min(0.5, Math.max(0, st - 2.5) * 0.12);
      k.rotation.z = Math.sin(PV.t * 1.3) * 0.05 * (1 - Math.min(1, sinkD));
      if (st > 0.6 && PV.t - (u.sink.bub || 0) > 0.25 && sinkD < 3) {
        u.sink.bub = PV.t;
        ripple(k.position.x + (Math.random() - 0.5) * 1.5, k.position.z + (Math.random() - 0.5) * 2, 0.5);
        if (st > 3) splash(new THREE.Vector3(k.position.x, 0, k.position.z), false);
      }
      if (PV.driving && k === PV.car && st > 2.2) {
        PV.driving = false;
        PV.player.visible = true;
        PV.player.position.set(k.position.x + Math.cos(u.h) * 2, 0, k.position.z - Math.sin(u.h) * 2);
        hud();
        toast('Tu sors par la fenêtre! Nage!');
      }
      if (st > 12) {
        const sp = u.spawn || [0, 0, 0];
        k.position.set(sp[0], 0, sp[1]);
        u.h = sp[2];
        k.rotation.set(0, sp[2], 0);
        u.vx = u.vz = u.w = 0;
        vf = vl = 0;
        u.sink = null;
        toast('Une ' + u.n.toLowerCase() + ' a été remorquée à son stationnement');
      }
    } else if (k.position.z > 60.6 && dockY(k.position.x, k.position.z) < 0) {
      u.sink = { t0: PV.t };
      splash(new THREE.Vector3(k.position.x, 0, k.position.z), true);
      if (PV.driving && k === PV.car) toast("Ton auto prend l'eau!");
      noise(0.6, 500, 0.7);
    }
    if (PV.driving && k === PV.car && !u.sink) {
      const thr = -iy;
      if (Math.abs(thr) > 0.1) vf += thr * (thr * vf < 0 ? 28 : u.acc) * dt;
      else vf *= Math.pow(0.35, dt);
      vf = Math.max(-7, Math.min(u.max, vf));
      vl *= Math.exp(-dt * 6);
      {
        const dz = 0.2,
          ax = Math.abs(ix),
          si =
            ax < dz
              ? 0
              : Math.sign(ix) *
                Math.pow((ax - dz) / (1 - dz), 1.7) *
                (1 - Math.min(0.45, (Math.abs(vf) / u.max) * 0.45));
        PV.steer += (si - PV.steer) * Math.min(1, dt * (si === 0 ? 10 : 6));
      }
      u.w += (-PV.steer * (u.steerK || 2.3) * Math.max(-1, Math.min(1, vf / 7)) - u.w) * Math.min(1, dt * 5);
    } else if (u.drive && !u.sink) {
      /* auto pilotée par le jeu (poursuite de police, bankHeist.js) : [vitesse avant, vitesse de lacet] */
      [vf, u.w] = u.drive(dt, vf);
      vl *= Math.exp(-dt * 6);
    } else {
      vf *= Math.exp(-dt * 1.6);
      vl *= Math.exp(-dt * 3.5);
      u.w *= Math.exp(-dt * 2.5);
      if (Math.abs(vf) < 0.05) vf = 0;
    }
    u.vx = vf * fx + vl * fz;
    u.vz = vf * fz - vl * fx;
    u.vf = vf;
    k.position.x += u.vx * dt;
    k.position.z += u.vz * dt;
    u.h += u.w * dt;
    k.rotation.y = u.h;
    const dy = dockY(k.position.x, k.position.z);
    if (!u.sink && !u.bike && dy < 0) {
      /* autos : chaque roue monte sur le trottoir (hauteur moyenne + tangage/roulis amortis) */
      const hw = (u.W || 1.8) / 2 - 0.12,
        hl = u.wz || 1.3,
        lx = Math.cos(u.h),
        lz = -Math.sin(u.h),
        px = k.position.x,
        pz = k.position.z,
        H = (a, b) => curbH(px + lx * a + fx * b, pz + lz * a + fz * b),
        fl = H(-hw, hl),
        fr = H(hw, hl),
        bl = H(-hw, -hl),
        br = H(hw, -hl),
        s = Math.min(1, dt * 14);
      k.position.y += ((fl + fr + bl + br) / 4 - k.position.y) * s;
      k.rotation.x += (-Math.atan2((fl + fr - bl - br) / 2, hl * 2) - k.rotation.x) * s;
      k.rotation.z += (Math.atan2((fr + br - fl - bl) / 2, hw * 2) - k.rotation.z) * s;
      if (Math.abs(k.position.y) < 1e-4) k.position.y = 0;
    } else {
      const gy = dy >= 0 ? dy : u.bike ? curbH(k.position.x, k.position.z) : 0;
      if (!u.sink && k.position.y !== gy) {
        k.position.y = gy;
        k.rotation.x = 0;
        if (!u.bike) k.rotation.z = 0;
      }
    }
    u.wheels.forEach(o => (o.rotation.x += (vf * dt) / 0.45));
  }
  if (PV.inside >= 0 && !PV.driving) return;
  for (const k of cars) {
    const u = k.userData;
    if (u.sink || Math.abs(u.vx) + Math.abs(u.vz) + Math.abs(u.w) < 0.01) continue;
    for (const [cx, cz, rx, rz] of carCircles(k)) {
      /* deux listes parcourues sans concat (une copie de milliers de colliders par roue et par image) */
      for (let ci = 0, nc = colliders.length, nt = nc + carCol.length; ci < nt; ci++) {
        const c = ci < nc ? colliders[ci] : carCol[ci - nc];
        if (c.dead) continue;
        const px = Math.max(c.x0, Math.min(cx, c.x1)),
          pz = Math.max(c.z0, Math.min(cz, c.z1));
        let dx = cx - px,
          dz = cz - pz;
        const d = Math.hypot(dx, dz);
        if (d >= u.rad || d < 1e-6) continue;
        if (c.wt && Math.hypot(u.vx, u.vz) > 5) {
          wtCollapse(u.vx, u.vz);
          u.vx *= 0.55;
          u.vz *= 0.55;
          continue;
        }
        if (c.prop) {
          propHit(c.prop, k, dx / d, dz / d);
          if (!c.dead) {
            const nx = dx / d,
              nz = dz / d,
              pen = u.rad - d;
            k.position.x += nx * pen;
            k.position.z += nz * pen;
          }
          continue;
        }
        const nx = dx / d,
          nz = dz / d,
          pen = u.rad - d;
        k.position.x += nx * pen;
        k.position.z += nz * pen;
        const vn = u.vx * nx + u.vz * nz;
        if (vn >= 0) continue;
        if (c.pole && -vn > 5) {
          if (c.sway) swayStop(c.sway);
          knock(c.pole, u.vx, u.vz);
          u.vx *= 0.8;
          u.vz *= 0.8;
          PV.shake = Math.max(PV.shake, 0.35);
          continue;
        }
        if (c.sway) swayKick(c.sway, u.vx, u.vz);
        const J = -(1 + 0.25) * vn,
          Jx = J * nx,
          Jz = J * nz;
        u.vx += Jx;
        u.vz += Jz;
        u.w += (Jx * rz - Jz * rx) / (u.len * 0.7);
        if (k === PV.car && PV.driving) impact(-vn);
      }
    }
  }
  for (let a = 0; a < cars.length; a++)
    for (let b = a + 1; b < cars.length; b++) {
      const A = cars[a],
        B2 = cars[b],
        ua = A.userData,
        ub = B2.userData;
      if (ua.sink || ub.sink) continue;
      if (Math.hypot(A.position.x - B2.position.x, A.position.z - B2.position.z) > 6) continue;
      let hit = null;
      for (const p of carCircles(A))
        for (const q of carCircles(B2)) {
          const dx = p[0] - q[0],
            dz = p[1] - q[1],
            d = Math.hypot(dx, dz),
            pen = ua.rad + ub.rad - d;
          if (pen > 0 && d > 1e-6 && (!hit || pen > hit.pen)) hit = { pen, nx: dx / d, nz: dz / d, p, q };
        }
      if (!hit) continue;
      const { pen, nx, nz, p, q } = hit,
        ia = 1 / ua.mass,
        ib = 1 / ub.mass,
        s2 = pen / (ia + ib);
      A.position.x += nx * s2 * ia;
      A.position.z += nz * s2 * ia;
      B2.position.x -= nx * s2 * ib;
      B2.position.z -= nz * s2 * ib;
      const vn = (ua.vx - ub.vx) * nx + (ua.vz - ub.vz) * nz;
      if (vn >= 0) continue;
      const J = (-(1 + 0.3) * vn) / (ia + ib),
        Jx = J * nx,
        Jz = J * nz;
      ua.vx += Jx * ia;
      ua.vz += Jz * ia;
      ub.vx -= Jx * ib;
      ub.vz -= Jz * ib;
      ua.w += ((Jx * p[3] - Jz * p[2]) * ia) / (ua.len * 0.7);
      ub.w -= ((Jx * q[3] - Jz * q[2]) * ib) / (ub.len * 0.7);
      if (PV.driving && (A === PV.car || B2 === PV.car)) impact(-vn);
    }
  for (let i = colliders.length; i--;) if (colliders[i].dead) colliders.splice(i, 1);
  updateHydrants(dt);
  for (const P of poles) {
    if (!P.down || P.hyd) continue;
    if (P.ang < PI / 2 - 0.03) {
      P.va += dt * 7;
      P.ang = Math.min(PI / 2 - 0.03, P.ang + P.va * dt);
      P.g.quaternion.setFromAxisAngle(P.axis, P.ang);
    } else if (
      PV.t - P.down > 40 &&
      !cars.some(k => Math.hypot(k.position.x - P.g.position.x, k.position.z - P.g.position.z) < 4)
    ) {
      P.down = 0;
      P.ang = 0;
      P.c.dead = false;
      colliders.push(P.c);
      P.g.quaternion.identity();
    }
  }
}
/* distance du joueur à la carrosserie (rectangle L × W orienté) : un long véhicule (autobus, camion) se prend
   aussi par ses coins et son milieu, pas seulement près de son centre */
function bodyDist(k, x, z) {
  const u = k.userData,
    dx = x - k.position.x,
    dz = z - k.position.z,
    df = dx * Math.sin(u.h) + dz * Math.cos(u.h),
    dl = dx * Math.cos(u.h) - dz * Math.sin(u.h);
  return Math.hypot(Math.max(0, Math.abs(df) - (u.len || u.L) / 2), Math.max(0, Math.abs(dl) - u.W / 2));
}
export function nearCar() {
  let b = null,
    bd = 3.4;
  const px = PV.player.position.x,
    pz = PV.player.position.z;
  for (const k of cars) {
    if (k.userData.sink) continue;
    const c =
      k.userData.len > 6
        ? Math.min(...carCircles(k).map(c => Math.hypot(px - c[0], pz - c[1])))
        : Math.hypot(px - k.position.x, pz - k.position.z);
    /* à moins de 1,8 m de la carrosserie, compte comme tout près (le plus proche l'emporte) */
    const e = bodyDist(k, px, pz),
      d = e < 1.8 ? Math.min(c, e) : c;
    if (d < bd) {
      bd = d;
      b = k;
    }
  }
  return b;
}
export function toggleCar() {
  endEmote();
  if (PV.driving) {
    const lx = Math.cos(PV.car.userData.h),
      lz = -Math.sin(PV.car.userData.h);
    let ok = false;
    const u = PV.car.userData,
      fx = Math.sin(u.h),
      fz = Math.cos(u.h),
      side = Math.max(2.5, u.W / 2 + 1),
      end = (u.len || u.L) / 2 + 1;
    /* côtés d'abord (comme avant), puis plus loin sur les côtés, puis devant et derrière */
    for (const [a, l] of [
      [0, side],
      [0, -side],
      [0, side + 1.2],
      [0, -side - 1.2],
      [end, 0],
      [-end, 0],
      [end * 0.6, side],
      [-end * 0.6, side],
      [end * 0.6, -side],
      [-end * 0.6, -side],
    ]) {
      const x = PV.car.position.x + fx * a + lx * l,
        z = PV.car.position.z + fz * a + lz * l;
      if (!blocked(x, z, 0.5, PV.car)) {
        PV.player.position.set(x, 0, z);
        ok = true;
        break;
      }
    }
    if (!ok) return toast('Pas de place pour sortir ici.');
    PV.driving = false;
    PV.player.visible = true;
    PV.car.rotation.z = 0;
    PV.player.rotation.set(0, PV.face, 0);
    {
      const { legs, arms } = PV.player.userData;
      legs.forEach(l => l.rotation.set(0, 0, 0));
      arms[0].rotation.set(0, 0, -0.08);
      arms[1].rotation.set(0, 0, 0.08);
    }
  } else {
    const k = nearCar();
    if (!k) return;
    PV.car = k;
    PV.driving = true;
    PV.player.visible = false;
    PV.camYaw = k.userData.h;
    toast((k.userData.bike ? 'En selle! ' : '') + k.userData.n + ' : vitesse max ' + k.userData.max * 5 + ' km/h');
  }
  hud();
}
