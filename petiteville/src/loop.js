import { perfFrame, perfMark, perfStart } from './ui/perfHud.js';
import { loadSave } from './save.js';
import { restoreHyundais } from './places/dealer.js';
import { BAK } from './places/bakery.js';
import * as THREE from 'three';
import { PV } from './core/state.js';
import { MASTER, ac, audioWatch, noise, tone } from './audio.js';
import { carry, hitStop, nearLoose, pickBall, throwBall, updateImpFx, updateLoose } from './balls.js';
import { PEOPLE, walkAnim } from './characters.js';
import { running, tackleT, updateRiposte } from './combat.js';
import { startReturn, updateReturn, walkerAvoid } from './npcs/walkers.js';
import { jx, jy, keys } from './controls.js';
import { $, PI, camera, liteTree, renderer, scene, sky, sun } from './core/engine.js';
import { adaptRes, renderNear, skipFrame, updateRoomLights } from './core/perf.js';
import { batchNow, updateBatches } from './core/batch.js';
import { colliders, rnd, steps } from './core/textures.js';
import { songMenu } from './music.js';
import { indoorAt, indoorShove, updateIndoorPeople } from './npcs/indoor.js';
import { updateKids } from './npcs/kids.js';
import { blocked, carCircles, nearCar, physics, toggleCar } from './physics.js';
import { DART, POOL, mg, mgShoot, updateMg } from './places/barGames.js';
import { BB, bb, bbHoop, bbShoot, updateBB } from './places/basketball.js';
import { APH, LH, ROOF, ball, beam, updateVolley, vHitT, vb } from './places/beach.js';
import { plook } from './places/buildings.js';
import { updateCasino } from './places/casino.js';
import { seatMenu, updateStadium } from './places/stadium.js';
import { footPeopleAt, updateFootball } from './places/football.js';
import { F1R, updateF1 } from './places/f1Race.js';
import { arenaCamClamp, arenaSeatMenu, crowdAt, updateArena } from './places/arena.js';
import { updateCruise } from './places/cruise.js';
import { ARC, updateArcade } from './places/arcade.js';
import { updateChocoOut } from './places/chocolaterie.js';
import { B, buildCity, cars, coins, npcs, spots, spreadWalkers } from './places/city.js';
import { enter, exitTo, setIndoor } from './places/doors.js';
import { PARK, RIDE, updatePark, updateRide } from './places/fantasia.js';
import { QUEUES, updateFantasia2 } from './places/fantasia2.js';
import { updateFantasia3 } from './places/fantasia3.js';
import { updatePromenade } from './places/promenade.js';
import { updateToutouGames } from './places/toutouGames.js';
import { animalCar, updateCorn } from './places/farm.js';
import { updateUsine } from './places/industrie.js';
import { PIS, bpThrow, updateBeach, updatePartyIsland } from './places/islands.js';
import { updateParadise } from './places/paradise.js';
import { CAS, golf, golfShoot, updateGolf } from './places/minigolf.js';
import { updateOuest } from './places/ouest.js';
import { AQ, aqPeopleAt, updateAquapark } from './places/aquapark.js';
import { updateAirport } from './places/airport.js';
import { updateQuarry } from './places/quarry.js';
import { updateCamping } from './places/camping.js';
import { FJ, updateFarmJob } from './places/farmJob.js';
import { updateHospital } from './places/hospital.js';
import { updateHeist } from './places/bankHeist.js';
import { updateCassy } from './places/dealer.js';
import { FLY, updatePlanes } from './vehicles/plane.js';
import { deloreanAct } from './vehicles/delorean.js';
import { updatePlaces } from './places/park.js';
import { updateZoo } from './places/zoo.js';
import { armMouth, ease, fxs, updateEat, updateParts } from './player/eat.js';
import { BODY, updateBody, updateNpcBodies } from './player/body.js';
import { updateMulti } from './net/multi.js';
import { BARN, baseY, endEmote, updateEmote, updateFireworks, updatePoolDive } from './player/emotes.js';
import { updateJump } from './player/jump.js';
import { angDiff, makePlayer, rebuildPlayer, standUp, updatePose } from './player/player.js';
import { docks, landH, updateSwim, waterState } from './player/swim.js';
import { arrest } from './police.js';
import { tvMenu } from './tv.js';
import { hud, toast } from './ui/hud.js';
import { closeMenu } from './ui/menus.js';
import { riderUpdate } from './vehicles/bikes.js';
import { board, boat, boating, boats, floatBoat, leaveBoat, updateBoat, updateMoor } from './vehicles/boats.js';
import { checkWkDoor, exitWk, wk, wkPanel } from './vehicles/garage.js';
import { updateRadio } from './vehicles/radio.js';
import { updateGeysers } from './world/hydrants.js';
import { updateProps } from './world/props.js';
import { updateSway } from './world/sway.js';
import { updateWaterTower } from './world/waterTower.js';

export let camPos, look, clock, rideLk;

export function update(dt) {
  const kx = (keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0);
  const ky = (keys.KeyS || keys.ArrowDown ? 1 : 0) - (keys.KeyW || keys.ArrowUp ? 1 : 0);
  const ix = Math.max(-1, Math.min(1, jx + kx)),
    iy = Math.max(-1, Math.min(1, jy + ky));
  if (wk) {
    physics(dt, 0, 0);
    const u = wk.car.userData;
    u.vx = u.vz = u.w = 0;
    wk.car.position.set(B[wk.i].ox, 0, 0);
    u.h = PI / 2 - 0.55;
    wk.car.rotation.set(0, PI / 2 - 0.55, 0);
  } else physics(dt, ix, iy);
  checkWkDoor();
  for (const b of boats)
    if (!(boating && b === boat)) {
      updateMoor(b, dt);
      floatBoat(b);
    }
  if (beam) beam.rotation.y += dt * 0.8;
  if (boating) {
    updateBoat(dt, ix, iy);
  } else if (PV.driving) {
    const w = PV.car.userData.wheels;
    w[0].rotation.y = w[1].rotation.y = -PV.steer * 0.45;
    PV.player.position.copy(PV.car.position);
    riderUpdate(dt);
    if (wk) PV.camYaw -= ix * dt * 1.6;
    else if (PV.t - PV.lastDrag > 1.2) PV.camYaw += angDiff(PV.camYaw, PV.car.userData.h) * Math.min(1, dt * 3);
  } else {
    const mag = Math.min(1, Math.hypot(ix, iy));
    PV.JOYX = ix;
    PV.JOYY = iy;
    if (PV.pose) {
      updatePose(dt);
      /* assis au stade : le joystick sert à regarder autour (se lever via le menu des estrades) */
      if (
        PV.pose &&
        mag > 0.35 &&
        !PV.pose.joy &&
        PV.pose.extra !== 'ride' &&
        PV.pose.extra !== 'stade' &&
        PV.pose.extra !== 'arena'
      )
        standUp();
      PV.mvx = PV.mvz = 0;
    }
    if (PV.emote) {
      updateEmote(dt);
      if (PV.emote && mag > 0.35) endEmote();
      PV.mvx = PV.mvz = 0;
    }
    const ws = PV.lh || PV.roof ? null : waterState(PV.player.position),
      wf = ws && !ws.dock ? (ws.depth >= 1 ? 0.5 : 1 - ws.depth * 0.5) : 1;
    if (PV.HUG) {
      PV.mvx = PV.mvz = 0;
    } else if (PV.pose || PV.emote || PV.dive || PV.pdive || golf.on || mg || (PV.hitBack && PV.hitBack.down)) {
    } else if (mag > 0.12) {
      const fx = Math.sin(PV.camYaw),
        fz = Math.cos(PV.camYaw),
        rx = -Math.cos(PV.camYaw),
        rz = Math.sin(PV.camYaw);
      let dx = fx * -iy + rx * ix,
        dz = fz * -iy + rz * ix;
      const l = Math.hypot(dx, dz);
      dx /= l;
      dz /= l;
      const sp =
          6.5 *
          mag *
          dt *
          wf *
          (PV.t < fxs.until ? fxs.speed : 1) *
          (running ? 1.75 : 1) *
          PV.heavy *
          (PV.t - tackleT < 0.45 ? 0.3 : 1),
        p = PV.player.position;
      const nx = p.x + dx * sp,
        nz = p.z + dz * sp;
      const npcAt = (x, z) => {
        if (PV.inside >= 0) {
          const o = indoorAt(x, z);
          return o ? { indoor: o } : null;
        }
        for (const n of npcs) {
          if (n.hit) continue;
          const g = n.g;
          if (Math.abs(g.position.y - p.y) > 1.2) continue;
          if (Math.hypot(g.position.x - x, g.position.z - z) < 0.7) return n;
        }
        return crowdAt(x, z) || footPeopleAt(x, z) || aqPeopleAt(x, z);
      };
      const bumpN = n => {
        if (n && n.indoor) {
          indoorShove(n.indoor, dx, dz, mag);
          return;
        }
        /* foule de l'aréna ou de la place du stade : bloque, sans tomber (aucune bulle de texte sur les collisions) */
        if (n && n.crowd) return;
        if (!n || PV.t - (n.shT || 0) < 0.45 || ['sit', 'lie', 'swim'].includes(n.mode)) return;
        n.shT = PV.t;
        const f = 1.4 + 3.2 * mag;
        n.shove = { vx: dx * f, vz: dz * f, age: 0, fx: PV.player.position.x, fz: PV.player.position.z };
        noise(0.08, 260, 0.25);
      };
      const stkN = npcAt(p.x, p.z);
      /* déjà collé à quelqu'un : on peut bouger, mais une personne de la foule ne se traverse pas (on doit s'en éloigner) */
      const freeOf = (st, n, x, z) =>
        !!st && (!n.crowd || Math.hypot(x - n.x, z - n.z) > Math.hypot(p.x - n.x, p.z - n.z));
      if (PV.loftOn) {
        p.x = Math.max(BARN.ox - 3.6, Math.min(BARN.ox + 3.6, nx));
        p.z = Math.max(-7.6, Math.min(-4.9, nz));
      } else if (!PV.roof && !PV.lh) {
        const stk = blocked(p.x, p.z, 0.45, null, p.y - baseY()),
          ox0 = p.x,
          oz0 = p.z;
        let nA = npcAt(nx, p.z);
        if ((stk || !blocked(nx, p.z, 0.45, null, p.y - baseY())) && (!nA || freeOf(stkN, nA, nx, p.z))) p.x = nx;
        else bumpN(nA);
        let nB = npcAt(p.x, nz);
        if ((stk || !blocked(p.x, nz, 0.45, null, p.y - baseY())) && (!nB || freeOf(stkN, nB, p.x, nz))) p.z = nz;
        else bumpN(nB);
        /* glisser le long d'un mur courbe ou en biais (aréna, stade…) : si on n'a presque pas bougé,
           on essaie la direction tournée de ±35° puis ±70° */
        if (!nA && !nB && Math.hypot(p.x - ox0, p.z - oz0) < sp * 0.3) {
          for (const a of [0.6, -0.6, 1.2, -1.2]) {
            const c = Math.cos(a),
              s = Math.sin(a),
              k = sp * c,
              tx = ox0 + (dx * c - dz * s) * k,
              tz = oz0 + (dx * s + dz * c) * k;
            if (!blocked(tx, tz, 0.45, null, p.y - baseY()) && !npcAt(tx, tz)) {
              p.x = tx;
              p.z = tz;
              break;
            }
          }
        }
      } else if (PV.roof) {
        const cx = Math.max(ROOF.x0, Math.min(ROOF.x1, nx)),
          cz = Math.max(ROOF.z0, Math.min(ROOF.z1, nz)),
          stk = blocked(p.x, p.z, 0.45, null, p.y - baseY());
        let nA = npcAt(cx, p.z);
        if ((stk || !blocked(cx, p.z, 0.45, null, p.y - baseY())) && (stkN || !nA)) p.x = cx;
        else bumpN(nA);
        let nB = npcAt(p.x, cz);
        if ((stk || !blocked(p.x, cz, 0.45, null, p.y - baseY())) && (stkN || !nB)) p.z = cz;
        else bumpN(nB);
      } else if (PV.lh) {
        const a = Math.atan2(nz - LH.z, nx - LH.x),
          r = Math.max(1.4, Math.min(1.82, Math.hypot(nx - LH.x, nz - LH.z)));
        p.x = LH.x + Math.cos(a) * r;
        p.z = LH.z + Math.sin(a) * r;
      }
      PV.mvx = dx;
      PV.mvz = dz;
      PV.face += angDiff(PV.face, Math.atan2(dx, dz)) * Math.min(1, dt * 12);
      walkAnim(
        PV.player,
        PV.t * 11 * (PV.t < fxs.until ? Math.min(1.4, fxs.speed) : 1) * (running ? 1.6 : 1),
        (running ? 1 : 0.7) * mag,
      );
    } else {
      walkAnim(PV.player, 0, 0);
      PV.mvx = PV.mvz = 0;
    }
    updateEat(dt);
    if (PV.loftOn && !PV.bjump && !PV.pose) PV.player.position.y = 2.75;
    if (PV.bjump) {
      const k = (PV.t - PV.bjump.t0) / 0.9,
        p = PV.player.position;
      if (k < 1) {
        p.x = PV.bjump.x0 + (BARN.ox + 2.6 - PV.bjump.x0) * k;
        p.z = PV.bjump.z0 + (-2.2 - PV.bjump.z0) * k;
        p.y = 2.75 + Math.sin(k * PI) * 0.8 - 2.75 * k * k;
        PV.player.userData.arms.forEach(a => (a.rotation.x = -2.6));
      } else {
        p.y = 0;
        PV.bjump = null;
        PV.player.userData.arms.forEach((a, j) => a.rotation.set(0, 0, j ? 0.08 : -0.08));
        noise(0.4, 900, 0.35);
        toast('Pouf! Atterrissage dans le foin!');
      }
    }
    if (PV.lh) PV.player.position.y = LH.top + 0.2;
    else if (PV.roof) {
      PV.swimTilt *= Math.exp(-dt * 5);
      if (PV.pdive) updatePoolDive();
      else if (!PV.pose && !PV.emote) {
        const pl = ROOF.pool,
          q = PV.player.position,
          inP = q.x > pl.x0 && q.x < pl.x1 && q.z > pl.z0 && q.z < pl.z1;
        q.y += (ROOF.y - (inP ? 0.85 : 0) - q.y) * Math.min(1, dt * 8);
        if (inP && mag > 0.3 && PV.t - PV.lastSpl > 0.4) {
          PV.lastSpl = PV.t;
          noise(0.15, 1200, 0.12);
        }
      }
    } else if (!PV.pose && !PV.loftOn && !PV.bjump && !PV.jumping && !PV.floorY) updateSwim(dt, mag, ws);
    updateJump(dt);
    if (PV.t - vHitT < 0.4) {
      const k = (PV.t - vHitT) / 0.4,
        { arms } = PV.player.userData;
      arms[0].rotation.x = arms[1].rotation.x = -2.9 * Math.sin(k * PI);
    }
    if (PV.t - PV.punchT < 0.35) {
      const k = (PV.t - PV.punchT) / 0.35,
        a = PV.player.userData.arms[1];
      a.rotation.x = -1.6 * Math.sin(k * PI);
      a.rotation.z = 0.08;
      PV.player.userData.arms[0].rotation.x = -0.6 * Math.sin(k * PI);
    }
    if (PV.hitBack) {
      /* frappé par un PNJ : petit recul aux premiers coups ; le dernier le projette ~3,5 m sur le dos,
         il reste au sol un instant puis se relève (Jul voulait plus violent, 26 déc. 2026) */
      const hb = PV.hitBack,
        T = hb.down ? 2.1 : 0.35,
        t = PV.t - hb.t,
        k = t / T;
      if (k >= 1 || PV.driving || PV.pose) PV.hitBack = null;
      else {
        const q = PV.player.position,
          fly = hb.down ? Math.max(0, 1 - t / 0.5) : 1 - k,
          sp = fly * (hb.down ? 14 : 4.5) * dt,
          ny = q.y - baseY();
        if (sp > 0) {
          if (!blocked(q.x + hb.x * sp, q.z, 0.45, null, ny)) q.x += hb.x * sp;
          if (!blocked(q.x, q.z + hb.z * sp, 0.45, null, ny)) q.z += hb.z * sp;
        }
        const { arms, legs } = PV.player.userData;
        if (hb.down && t > 0.45) {
          /* au sol : bras écartés, puis se relève */
          const up = Math.max(0, (t - 1.4) / 0.7);
          arms[0].rotation.set(-0.4 * up, 0, -1.2 * (1 - up) - 0.08);
          arms[1].rotation.set(-0.4 * up, 0, 1.2 * (1 - up) + 0.08);
          legs[0].rotation.set(-0.9 * Math.sin(up * PI), 0, -0.12 * (1 - up));
          legs[1].rotation.set(0, 0, 0.12 * (1 - up));
        } else {
          const s = Math.sin(Math.min(1, hb.down ? t / 0.45 : k) * PI);
          arms[0].rotation.set(-1.3 * s, 0, -0.08 - 0.7 * s);
          arms[1].rotation.set(-1.3 * s, 0, 0.08 + 0.7 * s);
        }
      }
    }
    const pp = PV.player.position;
    if (PV.t > PV.doorCd) {
      if (PV.inside < 0 && !PV.driving) {
        B.forEach((b, i) => {
          const dxx = b.k === 'garage' ? b.x + (b.s < 0 ? 3.2 : -3.2) : b.x;
          if (
            PV.t > PV.doorCd &&
            Math.abs(pp.x - dxx) < (b.k === 'garage' ? 0.8 : 1.0) &&
            pp.z * b.s > 9.15 &&
            pp.z * b.s < 10.3 &&
            PV.mvz * b.s > 0.3
          ) {
            PV.doorCd = PV.t + 1.2;
            enter(i);
          }
        });
      }
      if (PV.inside < 0 && !PV.roof && PV.t > PV.doorCd)
        for (let k = 0; k < B.length; k++) {
          const d = B[k].door;
          if (!d) continue;
          const rx = pp.x - d.x,
            rz = pp.z - d.z,
            al = Math.abs(rx * d.nz - rz * d.nx),
            ou = rx * d.nx + rz * d.nz;
          if (al < 1.1 && ou > 0.15 && ou < 1.3 && PV.mvx * d.nx + PV.mvz * d.nz < -0.3) {
            PV.doorCd = PV.t + 1.2;
            /* lieu qui gère lui-même l'entrée (navire : pont 1, ciel visible, face à la réception) */
            if (B[k].enterFn) B[k].enterFn();
            else enter(k);
            break;
          }
        }
      if (
        PV.inside < 0 &&
        !PV.roof &&
        PV.t > PV.doorCd &&
        Math.abs(pp.x - 34) < 1.1 &&
        pp.z > CAS.z1 + 0.2 &&
        pp.z < CAS.z1 + 1.3 &&
        PV.mvz < -0.3
      ) {
        PV.doorCd = PV.t + 1.2;
        enter(PV.CASI);
      } else if (PV.inside >= 0 && pp.z > (B[PV.inside].exitZ ?? 5.55) && Math.abs(pp.x - B[PV.inside].ox) < 1.1) {
        PV.doorCd = PV.t + 1.2;
        exitTo(PV.inside);
      }
    }
    if (!PV.pose && !PV.emote) PV.player.rotation.y = PV.face;
    if (!PV.pose)
      PV.player.rotation.x =
        PV.dive || PV.pdive || PV.swimming || PV.swimTilt > 0.02
          ? PV.swimTilt
          : PV.hitBack
            ? hitTilt(PV.hitBack, PV.t - PV.hitBack.t)
            : PV.t - tackleT < 0.45
              ? 0.7 * Math.sin(((PV.t - tackleT) / 0.45) * PI)
              : 0;
  }
  updateFireworks(dt);
  updateCasino(dt);
  updateStadium(dt);
  updateFootball(dt);
  updateF1(dt);
  updateArena(dt);
  updateCruise(dt);
  updatePlaces(dt);
  updateGolf(dt);
  updateMg(dt);
  updateBB(dt);
  updateLoose(dt);
  updateImpFx(dt);
  updateGeysers(dt);
  updateOuest(dt);
  updateZoo(dt);
  updatePark(dt);
  updateFantasia2(dt);
  updateFantasia3(dt);
  updatePromenade(dt);
  updateToutouGames(dt);
  updateAquapark(dt);
  updateAirport();
  updateQuarry(dt);
  updateCamping(dt);
  updateFarmJob(dt);
  updateHospital(dt);
  updateHeist(dt);
  updateCassy(dt);
  updatePlanes(dt);
  updateRide();
  updatePartyIsland(dt);
  updateParadise(dt);
  updateKids(dt);
  updateUsine(dt);
  updateChocoOut(dt);
  updateWaterTower(dt);
  updateCorn(dt);
  audioWatch();
  updateRadio();
  updateProps(dt);
  updateSway(dt);
  animalCar(dt);
  updateIndoorPeople(dt);
  if (PV.roof && PV.t > PV.beatT) {
    PV.beatT = PV.t + (PV.djOn ? 0.36 : 0.47);
    if (PV.djOn) tone([523, 659, 784, 659, 880, 784, 659, 587][PV.beatI % 8], 0.25, 0.05, 'square', 0.03);
    PV.beatI++;
    const a = ac();
    if (a) {
      const o = a.createOscillator(),
        g = a.createGain(),
        t0 = a.currentTime;
      o.frequency.setValueAtTime(140, t0);
      o.frequency.exponentialRampToValueAtTime(42, t0 + 0.16);
      g.gain.setValueAtTime(0.28, t0);
      g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.22);
      o.connect(g).connect(MASTER || a.destination);
      o.start(t0);
      o.stop(t0 + 0.25);
    }
    noise(0.05, 8000, 0.08);
    if (PV.beatI % 2 === 0) tone([55, 55, 65.4, 49][(PV.beatI >> 1) % 4], 0.4, 0.23, 'sawtooth', 0.05);
  }
  if (PV.inside < 0 && Math.hypot(PV.player.position.x - APH.x, PV.player.position.z - APH.z) < 30 && PV.t > PV.lyreT) {
    const sc = [440, 523.3, 587.3, 659.3, 784, 880, 1046.5];
    PV.lyreT = PV.t + 0.34;
    tone(sc[(PV.lyreI++ * 3 + (PV.lyreI % 5)) % 7] * (PV.lyreI % 8 < 4 ? 1 : 0.75), 1.4, 0, 'triangle', 0.045);
  }
  updateParts(dt);
  updateBeach();
  updateVolley(dt);
  if (vb.on) {
    const q = PV.player.position;
    if (PV.driving || PV.inside >= 0 || q.x < 25 || q.x > 37 || q.z < 39.3 || q.z > 46.6) {
      vb.on = false;
      hud();
      toast('Partie terminée : ' + vb.sc[0] + ' - ' + vb.sc[1]);
    }
  }
  const p = PV.player.position;
  for (const c of coins) {
    if (c.taken) {
      if (c.where < 0 && PV.t - c.taken > 45) {
        c.taken = 0;
        c.m.visible = true;
      }
      continue;
    }
    c.m.rotation.y += dt * 3;
    c.m.position.y = (c.by || 1) + Math.sin(PV.t * 3 + c.x) * 0.15;
    if (c.where === PV.inside && Math.hypot(p.x - c.x, p.z - c.z) < (PV.driving ? 2.2 : 1.2)) {
      c.taken = PV.t || 0.01;
      c.m.visible = false;
      PV.money += 10;
      hud();
      toast('+10 $');
      tone(1568, 0.15, 0, 'sine', 0.1);
      tone(2093, 0.25, 0.07, 'sine', 0.08);
    }
  }
  for (const n of npcs) {
    const g = n.g;
    if (n.hit) {
      /* frappé en pleine salutation : le bras et la main reprennent leur place ; plus de salut pendant 60 s */
      n.grudge = PV.t;
      if (n.waveT) {
        n.waveT = 0;
        const fo = g.userData.arms[1].userData.fore;
        if (fo) fo.rotation.set(0, 0, 0);
      }
      if (g.rotation.order !== 'YXZ') {
        const ry = g.rotation.y;
        g.rotation.order = 'YXZ';
        g.rotation.set(0, ry, 0);
      }
      const A = g.userData.arms,
        L = g.userData.legs,
        gy = n.gy != null ? n.gy : n.mode === 'walk' && !n.beach ? 0.15 : 0,
        hs = g.userData.hs || 1;
      if (n.v) {
        if (!n.grounded && PV.inside < 0) {
          const nx2 = g.position.x + n.v.x * dt,
            nz2 = g.position.z + n.v.z * dt;
          if (blocked(nx2, nz2, 0.35, null, g.position.y)) {
            n.v.x *= -0.25;
            n.v.z *= -0.25;
          }
        }
        g.position.addScaledVector(n.v, dt);
        if (gy > ROOF.y - 1.5) {
          g.position.x = Math.max(ROOF.x0, Math.min(ROOF.x1, g.position.x));
          g.position.z = Math.max(ROOF.z0, Math.min(ROOF.z1, g.position.z));
        }
        if (!n.grounded) {
          n.v.y -= 20 * dt;
          g.rotation.x += n.spin * dt;
          g.rotation.z *= Math.exp(-dt * 3);
          A[0].rotation.set(Math.sin(PV.t * 19) * 2, 0, -1.1);
          A[1].rotation.set(Math.cos(PV.t * 17) * 2, 0, 1.1);
          L[0].rotation.set(Math.sin(PV.t * 15) * 0.9, 0, -0.15);
          L[1].rotation.set(-Math.sin(PV.t * 15) * 0.9, 0, 0.15);
          const lo = Math.min(0, 2 * hs * Math.cos(g.rotation.x) * Math.cos(g.rotation.z));
          if (g.position.y + lo < gy) g.position.y = gy - lo;
          if (g.position.y + lo <= gy + 0.02 && n.v.y < 0) {
            g.position.y = gy - lo;
            noise(0.15, 160, 0.8);
            if (n.v.y < -5 && !n.bounced) {
              n.bounced = true;
              n.v.y *= -0.28;
              n.v.x *= 0.6;
              n.v.z *= 0.6;
              n.spin *= 0.4;
            } else {
              n.grounded = true;
              n.v.y = 0;
              g.rotation.x = (((g.rotation.x % (2 * PI)) + 3 * PI) % (2 * PI)) - PI;
              n.lieX = g.rotation.x >= 0 ? PI / 2 : -PI / 2;
            }
          }
        } else {
          const f = Math.exp(-dt * 5);
          n.v.x *= f;
          n.v.z *= f;
          const k = Math.min(1, dt * 9);
          g.rotation.x += (n.lieX - g.rotation.x) * k;
          g.rotation.z += (0 - g.rotation.z) * k;
          g.position.y += (gy + 0.2 * hs - g.position.y) * k;
          {
            const lo = Math.min(0, 2 * hs * Math.cos(g.rotation.x));
            if (g.position.y + lo < gy + 0.12 * hs) g.position.y = gy + 0.12 * hs - lo;
          }
          A[0].rotation.x += (0 - A[0].rotation.x) * k;
          A[0].rotation.z += (-1.35 - A[0].rotation.z) * k;
          A[1].rotation.x += (0 - A[1].rotation.x) * k;
          A[1].rotation.z += (1.25 - A[1].rotation.z) * k;
          A.forEach(a => (a.rotation.y += (0 - a.rotation.y) * k));
          L.forEach(l => (l.rotation.y += (0 - l.rotation.y) * k));
          L[0].rotation.x += (0.1 - L[0].rotation.x) * k;
          L[0].rotation.z += (-0.25 - L[0].rotation.z) * k;
          L[1].rotation.x += (-0.15 - L[1].rotation.x) * k;
          L[1].rotation.z += (0.22 - L[1].rotation.z) * k;
          if (Math.hypot(n.v.x, n.v.z) < 0.15 && Math.abs(g.rotation.x - n.lieX) < 0.05) {
            n.v = null;
            g.position.y = gy + 0.2 * hs;
            g.rotation.x = n.lieX;
            if (Math.hypot(g.position.x - PV.player.position.x, g.position.z - PV.player.position.z) < 30)
              noise(0.1, 120, 0.3);
          }
        }
      } else if (PV.t - n.hit > 4.5) {
        n.upT = n.upT || PV.t;
        const u = Math.min(1, (PV.t - n.upT) / 0.9),
          e = u * u * (3 - 2 * u);
        g.rotation.x = n.lieX * (1 - e);
        g.position.y = gy + 0.2 * hs * (1 - e);
        for (const p of [...A, ...L]) {
          p.rotation.x *= 0.85;
          p.rotation.z *= 0.85;
        }
        if (u >= 1) {
          n.hit = 0;
          n.upT = 0;
          n.bounced = false;
          n.grounded = false;
          g.rotation.x = g.rotation.z = 0;
          A[0].rotation.set(0, 0, -0.08);
          A[1].rotation.set(0, 0, 0.08);
          L.forEach(l => l.rotation.set(0, 0, 0));
          n.riposte = null;
          if (n.uniform && PV.POL && !PV.JAIL) {
            n.chase = { t0: PV.t, wh: 0 };
            toast("🚨 Le policier se relève… il vient t'arrêter!");
          } else if (n.revenge && PV.inside < 0 && !PV.driving && !PV.JAIL) {
            /* un PNJ sur trois revient frapper le joueur (combat.js) */
            n.revenge = false;
            n.riposte = { t0: PV.t };
          } else {
            n.revenge = false;
            /* revient à pied à sa place ou sur son trajet (avant : téléporté, il « disparaissait ») */
            startReturn(n);
          }
        }
      }
      continue;
    }
    if (
      PV.driving &&
      Math.abs(PV.car.userData.vf) > 3 &&
      PV.inside < 0 &&
      carCircles(PV.car).some(c => Math.hypot(g.position.x - c[0], g.position.z - c[1]) < PV.car.userData.rad + 0.5)
    ) {
      n.hit = PV.t;
      const cu = PV.car.userData,
        sp = Math.abs(cu.vf),
        dir = Math.sign(cu.vf);
      n.v = new THREE.Vector3(
        Math.sin(cu.h) * sp * 0.9 * dir + (rnd() - 0.5) * 4,
        6 + sp * 0.5,
        Math.cos(cu.h) * sp * 0.9 * dir + (rnd() - 0.5) * 4,
      );
      n.spin = 8 + rnd() * 8;
      cu.vx *= 0.85;
      cu.vz *= 0.85;
      noise(0.16, 200, Math.min(1, 0.5 + sp * 0.04));
      PV.shake = Math.max(PV.shake, 0.3);
      /* aucune bulle de texte sur les chocs (demande de Jul) */
      continue;
    }
    if (n.riposte && updateRiposte(n, dt)) continue;
    if (n.ret && updateReturn(n, dt)) continue;
    if (n.chase) {
      const P = PV.player.position,
        dx = P.x - g.position.x,
        dz = P.z - g.position.z,
        d = Math.hypot(dx, dz),
        cs = n.chase;
      if (PV.JAIL || PV.t - cs.t0 > 45 || d > 80 || (PV.inside >= 0 && PV.t - (cs.inT || (cs.inT = PV.t)) > 8)) {
        n.chase = null;
        if (n.home) {
          g.position.set(n.home[0], n.home[3], n.home[1]);
          g.rotation.y = n.home[2];
        }
        walkAnim(g, 0, 0);
        if (!PV.JAIL) toast('Le policier a perdu ta trace… ouf!');
        continue;
      }
      if (PV.inside < 0) cs.inT = 0;
      const slow = !PV.driving || Math.abs(PV.car.userData.vf) < 2.5;
      if (PV.inside < 0 && slow && d < (PV.driving ? 2.4 : 1.15)) {
        n.chase = null;
        arrest(n);
        continue;
      }
      if (PV.inside < 0) {
        const sp = 6.4 * dt;
        let a = Math.atan2(dx, dz);
        for (const o of [0, 0.6, -0.6, 1.2, -1.2, 1.9, -1.9]) {
          const x = g.position.x + Math.sin(a + o) * sp,
            z = g.position.z + Math.cos(a + o) * sp;
          if (!blocked(x, z, 0.3, null)) {
            g.position.x = x;
            g.position.z = z;
            a += o;
            break;
          }
        }
        if (!cs.ck || PV.t - cs.ck > 2.5) {
          if (cs.ck && cs.ld - d < 2 && d > 8) {
            for (const r of [10, 14, 7]) {
              const x = P.x - (dx / d) * r,
                z = P.z - (dz / d) * r;
              if (!blocked(x, z, 0.35, null)) {
                g.position.x = x;
                g.position.z = z;
                break;
              }
            }
          }
          cs.ck = PV.t;
          cs.ld = d;
        }
        g.rotation.y = a;
        g.position.y = n.home ? n.home[3] || 0 : 0;
        walkAnim(g, PV.t * 12, 0.95);
        if (PV.t - cs.wh > 2.6) {
          cs.wh = PV.t;
          if (d < 40) {
            tone(2600, 0.12, 0, 'square', 0.05);
            tone(2600, 0.25, 0.16, 'square', 0.05);
          }
        }
      } else walkAnim(g, 0, 0);
      continue;
    }
    const A = g.userData.arms,
      L = g.userData.legs,
      dxp = PV.player.position.x - g.position.x,
      dzp = PV.player.position.z - g.position.z,
      dp = Math.hypot(dxp, dzp);
    if (dp > 9) n.waved = false;
    if (
      !n.waved &&
      !n.waveT &&
      dp < 4.5 &&
      !(PV.t - n.grudge < 60) &&
      !PV.driving &&
      PV.inside < 0 &&
      !['dance', 'lie', 'swim', 'volley'].includes(n.mode)
    ) {
      n.waveT = PV.t;
      n.waved = true;
    }
    const waving = n.waveT && PV.t - n.waveT < 2.2;
    if (n.waveT && !waving) {
      n.waveT = 0;
      A[1].rotation.set(0, 0, 0.08);
      if (A[1].userData.fore) A[1].userData.fore.rotation.set(0, 0, 0);
    }
    if (n.mode === 'walk') {
      const ppx = PV.player.position.x,
        ppz = PV.player.position.z,
        la = n.lat || 0,
        ahead =
          !PV.driving &&
          PV.inside < 0 &&
          Math.hypot(
            (n.alongX ? n.p + n.dir * 0.5 : n.fix + la) - ppx,
            (n.alongX ? n.fix + la : n.p + n.dir * 0.5) - ppz,
          ) < 0.85;
      /* contourne les autres passants et les objets (boîtes aux lettres, bancs…) en se décalant de côté */
      const go = !waving && walkerAvoid(n, dt);
      if (go && !ahead) {
        n.p += n.dir * n.sp * dt;
        const c0 = n.c || 0,
          lm = n.lim || 64;
        if (Math.abs(n.p - c0) > lm) {
          n.dir *= -1;
          n.p = c0 + Math.sign(n.p - c0) * lm;
        }
        const wy = n.beach ? 0 : 0.15,
          o2 = n.off || { x: 0, z: 0 };
        if (n.off) n.off.multiplyScalar(Math.exp(-dt * 0.35));
        if (n.alongX) {
          g.position.set(n.p + o2.x, wy, n.fix + n.lat + o2.z);
          g.rotation.y = n.dir > 0 ? PI / 2 : -PI / 2;
        } else {
          g.position.set(n.fix + n.lat + o2.x, wy, n.p + o2.z);
          g.rotation.y = n.dir > 0 ? 0 : PI;
        }
        walkAnim(g, PV.t * 7 + n.fix, 0.5);
      } else {
        walkAnim(g, 0, 0);
        if (ahead && !waving) {
          if (n.alongX) g.rotation.y = n.dir > 0 ? PI / 2 : -PI / 2;
          else g.rotation.y = n.dir > 0 ? 0 : PI;
        }
      }
    } else if (n.mode === 'sit') {
      L.forEach(l => (l.rotation.x = -PI / 2));
      A[0].rotation.x = -0.45;
      if (!waving) A[1].rotation.x = -0.45;
      g.position.y = n.home[3];
    } else if (n.mode === 'chat' && g.userData.bottle) {
      walkAnim(g, 0, 0);
      if (!waving) {
        const c = (PV.t * 0.6 + n.ph * 5) % 5.5,
          up = c < 0.5 ? ease(c / 0.5) : c < 1.6 ? 1 : c < 2.1 ? ease((2.1 - c) / 0.5) : 0;
        armMouth(A[1], up, g.userData.bottle, -1.3 * ease((c - 0.45) / 0.3) * up);
        A[0].rotation.x = -0.15 * Math.max(0, Math.sin(PV.t * 1.3 + n.ph));
        g.rotation.y = n.home[2] + Math.sin(PV.t * 0.6 + n.ph) * 0.15;
      }
    } else if (n.mode === 'chat') {
      walkAnim(g, 0, 0);
      if (!waving) {
        const q = Math.max(0, Math.sin(PV.t * 1.7 + n.ph * 3));
        A[1].rotation.x = -0.25 - q * 0.9;
        A[1].rotation.z = 0.25 * q + 0.08;
        A[0].rotation.x = -0.15 * Math.max(0, Math.sin(PV.t * 1.3 + n.ph));
        g.rotation.y = n.home[2] + Math.sin(PV.t * 0.6 + n.ph) * 0.15;
      }
    } else if (n.mode === 'chill') {
      walkAnim(g, 0, 0);
      A[0].rotation.set(0.2, 0, -0.6);
      if (!waving) A[1].rotation.set(0.2, 0, 0.6);
      g.rotation.z = Math.sin(PV.t * 0.8 + n.ph) * 0.03;
    } else if (n.mode === 'lie') {
      g.rotation.x = -PI / 2;
      g.position.y = (n.home[3] || 0) + 0.17;
      A[0].rotation.set(0, 0, -0.5);
      A[1].rotation.set(0, 0, 0.5);
      L.forEach(l => (l.rotation.x = 0));
    } else if (n.mode === 'swim') {
      g.position.y = (n.home[3] || 0) - 1.0 + Math.sin(PV.t * 2 + n.ph) * 0.06;
      g.rotation.y = n.home[2] + Math.sin(PV.t * 0.5 + n.ph) * 0.4;
      A[0].rotation.set(-PI + Math.sin(PV.t * 3 + n.ph) * 1.2, 0, -0.3);
      A[1].rotation.set(-PI - Math.sin(PV.t * 3 + n.ph) * 1.2, 0, 0.3);
    } else if (n.mode === 'volley') {
      const near =
        Math.hypot(ball.position.x - g.position.x, ball.position.z - g.position.z) < 1.8 && ball.position.y < 3.3;
      const up = near ? -2.9 : -0.3;
      A[0].rotation.x += (up - A[0].rotation.x) * Math.min(1, dt * 10);
      A[1].rotation.x = A[0].rotation.x;
      L.forEach(l => (l.rotation.x = 0));
    } else if (n.mode === 'orbit') {
      if (!waving) n.a += n.sp * dt * (8 / n.r);
      const x = APH.x + Math.cos(n.a) * n.r,
        z = APH.z + Math.sin(n.a) * n.r;
      n.gy = landH(APH, x, z);
      const o3 = n.off || { x: 0, z: 0 };
      if (n.off) n.off.multiplyScalar(Math.exp(-dt * 0.35));
      g.position.set(x + o3.x, n.gy, z + o3.z);
      if (!waving) {
        g.rotation.y = Math.atan2(-Math.sin(n.a) * Math.sign(n.sp), Math.cos(n.a) * Math.sign(n.sp));
        walkAnim(g, PV.t * 6 + n.ph, 0.45);
      } else walkAnim(g, 0, 0);
    } else if (n.mode === 'dance') {
      const hype = n.pis
          ? PIS.dropT > PV.t
            ? 5
            : PIS.hypeT > PV.t
              ? 2.4
              : 1
          : PV.djOn && (n.home[3] || 0) > 10
            ? 2.2
            : 1,
        w = PV.t * 6 * (hype > 1 ? 1.3 : 1) + n.ph,
        sn = Math.sin(w);
      g.position.y = (n.home[3] || 0) + Math.abs(sn) * 0.08 * hype;
      g.rotation.y = n.home[2] + Math.sin(PV.t * 2.5 + n.ph) * 0.7;
      A[0].rotation.x = -2.3 + sn * 0.6;
      A[1].rotation.x = -2.3 - sn * 0.6;
      L[0].rotation.x = sn * 0.35;
      L[1].rotation.x = -sn * 0.35;
    } else walkAnim(g, 0, 0);
    if (waving) {
      if (n.mode !== 'sit') g.rotation.y = Math.atan2(dxp, dzp);
      /* salut naturel : coude un peu sous l'épaule, un peu vers l'avant, coude plié,
         avant-bras vertical et main qui oscille de gauche à droite (pas un bras tendu) */
      A[1].rotation.set(-0.3, 0, 0.95);
      const fo = A[1].userData.fore;
      if (fo) fo.rotation.set(0, 0, 2.2 + Math.sin(PV.t * 9) * 0.3);
    }
    if (n.shove) {
      const sv = n.shove;
      sv.age += dt;
      const mx2 = sv.vx * dt,
        mz2 = sv.vz * dt;
      if (
        !blocked(g.position.x + mx2, g.position.z + mz2, 0.3, null) &&
        Math.hypot(g.position.x + mx2 - PV.player.position.x, g.position.z + mz2 - PV.player.position.z) > 0.65
      ) {
        if (n.mode === 'walk' || n.mode === 'orbit') {
          n.off = n.off || new THREE.Vector3();
          n.off.x += mx2;
          n.off.z += mz2;
          g.position.x += mx2;
          g.position.z += mz2;
        } else {
          g.position.x += mx2;
          g.position.z += mz2;
          if (n.home) {
            n.home[0] += mx2;
            n.home[1] += mz2;
          }
        }
      }
      const fr = Math.exp(-dt * 4.5);
      sv.vx *= fr;
      sv.vz *= fr;
      const k = Math.max(0, 1 - sv.age / 0.75);
      g.rotation.y = Math.atan2(sv.fx - g.position.x, sv.fz - g.position.z);
      g.rotation.x = -0.3 * Math.sin(Math.min(1, sv.age / 0.75) * PI);
      A[0].rotation.set(-0.6 * k, 0, -0.9 * k - 0.08);
      A[1].rotation.set(-0.6 * k, 0, 0.9 * k + 0.08);
      L[0].rotation.x = -0.4 * k * Math.sin(sv.age * 14);
      L[1].rotation.x = 0.4 * k * Math.sin(sv.age * 14);
      if (sv.age > 0.75) {
        n.shove = null;
        g.rotation.x = 0;
        A[0].rotation.set(0, 0, -0.08);
        A[1].rotation.set(0, 0, 0.08);
      }
    }
  }
  {
    const e = $('fx'),
      on = PV.t < fxs.until;
    e.hidden = !on;
    if (on) e.textContent = fxs.label + ' · ' + Math.ceil(fxs.until - PV.t) + ' s';
  }
  if (
    PV.menuK &&
    !wk &&
    !PV.radioMenu &&
    (PV.driving || Math.hypot(PV.player.position.x - PV.menuPos[0], PV.player.position.z - PV.menuPos[1]) > 2.5)
  )
    closeMenu();
  PV.cur = null;
  let best = 1e9;
  if (mg)
    PV.cur = {
      label: mg.k === 'darts' ? (mg.left ? 'Lancer la fléchette' : '...') : mg.mov ? '...' : 'Frapper la blanche',
      act: mgShoot,
    };
  else if (golf.on) PV.cur = { label: golf.mov || golf.sunk ? '...' : 'Putter!', act: golfShoot };
  else if (bb.on && !PV.driving)
    PV.cur = {
      label: bb.dunk
        ? '...'
        : !bb.held
          ? '...'
          : Math.hypot(bbHoop().x - PV.player.position.x, BB.cz - PV.player.position.z) < 1.7
            ? 'SMASH!'
            : 'Lancer le ballon',
      act: bbShoot,
    };
  else if (carry && !PV.driving) PV.cur = { label: 'Lancer le ballon', act: throwBall };
  else if (boating) PV.cur = { label: 'Quitter le bateau', act: leaveBoat };
  else if (wk)
    PV.cur = $('menu').hidden
      ? { label: 'Modifier mon auto', act: () => wkPanel() }
      : { label: 'Sortir du garage', act: exitWk };
  else if (PV.driving)
    /* véhicule avec une action propre (chargeuse, bétonnière) près de sa cible ; sinon descendre */
    PV.cur = (PV.car.userData.act && PV.car.userData.act()) ||
      (PV.car.userData.air && deloreanAct()) || {
        label: PV.car.userData.out
          ? PV.car.userData.out
          : PV.car.userData.bike
            ? 'Descendre'
            : PV.car.userData.type === 'camion'
              ? 'Sortir du camion'
              : PV.car.userData.type === 'autobus'
                ? "Sortir de l'autobus"
                : "Sortir de l'auto",
        act: toggleCar,
      };
  else if (RIDE && RIDE.shoot) PV.cur = { label: 'TIRER! · ' + (RIDE.score || 0), act: RIDE.shoot };
  else if (PIS.bp && PIS.bp.on) PV.cur = { label: PIS.bp.turn === 'me' ? 'LANCER!' : '…', act: bpThrow };
  else if (PV.emote && PV.emote.pisdj) PV.cur = { label: 'Quitter les platines', act: () => endEmote() };
  else if (PV.pose && PV.pose.btn) PV.cur = PV.pose.btn();
  else if (PV.pose)
    PV.cur = {
      label:
        PV.pose.extra === 'piano'
          ? 'Choisir une chanson'
          : PV.pose.extra === 'tv'
            ? 'Changer de poste'
            : PV.pose.extra === 'stade'
              ? 'Menu des estrades'
              : PV.pose.extra === 'arena'
                ? 'Menu du concert'
                : 'Se lever',
      act:
        PV.pose.extra === 'piano'
          ? () => songMenu(PV.pose.inst || 'piano')
          : PV.pose.extra === 'tv'
            ? tvMenu
            : PV.pose.extra === 'stade'
              ? seatMenu
              : PV.pose.extra === 'arena'
                ? arenaSeatMenu
                : standUp,
    };
  else {
    if (PV.inside < 0) {
      const lb = nearLoose();
      if (lb) {
        best = lb.d - 0.4;
        PV.cur = { label: 'Ramasser le ballon', act: () => pickBall(lb.b) };
      }
    }
    for (const s of spots) {
      if (
        s.where !== PV.inside ||
        (s.lh !== undefined && s.lh !== PV.lh) ||
        (s.roof !== undefined && s.roof !== PV.roof) ||
        (s.loft !== undefined && s.loft !== PV.loftOn) ||
        (PV.loftOn && s.loft === undefined) ||
        (s.cond && !s.cond())
      )
        continue;
      const d = Math.hypot(p.x - s.x, p.z - s.z);
      if (d < s.r && d < best) {
        best = d;
        PV.cur = s;
      }
    }
    if (PV.inside < 0 && !PV.cur) {
      for (const b of boats)
        if (Math.hypot(b.position.x - PV.player.position.x, b.position.z - PV.player.position.z) < 3.4) {
          PV.cur = { label: 'Conduire : ' + b.userData.n, act: () => board(b) };
          break;
        }
    }
    if (PV.inside < 0 && !PV.cur) {
      const k = nearCar();
      if (k) PV.cur = { label: 'Conduire : ' + k.userData.n, act: toggleCar };
    }
  }
  {
    const pp = PV.player.position,
      near =
        !PV.driving &&
        !boating &&
        !PV.pose &&
        !PV.swimming &&
        PV.inside < 0 &&
        npcs.some(n => !n.hit && Math.hypot(n.g.position.x - pp.x, n.g.position.z - pp.z) < 2.2);
    $('run').style.display = PV.driving || boating || PV.pose || mg || golf.on || PV.swimming ? 'none' : 'block';
    $('jump').style.display =
      PV.driving || boating || PV.pose || mg || golf.on || PV.swimming || bb.on ? 'none' : 'block';
    const pb = $('punch');
    pb.style.display = (near && !carry) || vb.on || golf.on || mg || bb.on ? 'block' : 'none';
    const lb = golf.on || mg || bb.on ? 'Quitter' : vb.on ? 'Smash' : 'Frapper';
    if (pb.textContent !== lb) pb.textContent = lb;
  }
  $('rideExit').style.display = RIDE ? 'block' : 'none';
  $('reticle').style.display = RIDE && RIDE.shoot ? 'block' : 'none';
  const a = $('act');
  if (PV.cur) {
    const lab = typeof PV.cur.label === 'function' ? PV.cur.label() : PV.cur.label;
    if (a.textContent !== lab) {
      a.textContent = lab;
      a.style.fontSize = lab.length > 24 ? '15px' : '';
    }
    a.style.display = 'block';
  } else a.style.display = 'none';
  if (PV.inside >= 0 && B[PV.inside].W && !PV.pose) {
    const bi = B[PV.inside],
      P = PV.player.position,
      lim = bi.exitZ > 50 ? bi.D / 2 - 0.5 : bi.D / 2 + 0.2,
      oz = bi.oz || 0;
    P.x = Math.max(bi.ox - bi.W / 2 + 0.4, Math.min(bi.ox + bi.W / 2 - 0.4, P.x));
    P.z = Math.max(oz - bi.D / 2 + 0.4, Math.min(oz + lim, P.z));
  }
  if (RIDE && RIDE.yaw != null && PV.t - PV.lastDrag > 1.2)
    PV.camYaw += angDiff(PV.camYaw, RIDE.yaw) * Math.min(1, dt * (RIDE.kind === 'coaster' ? 2 : 4));
  let big = PV.inside >= 0 && B[PV.inside].big,
    dist = golf.on
      ? 4.2
      : PV.roof
        ? 6
        : PV.lh
          ? 5.5
          : boating
            ? 11
            : PV.driving
              ? Math.max(10, PV.car.userData.len / 2 + 6)
              : big
                ? 6
                : PV.inside >= 0
                  ? 6.5
                  : 7.5,
    hgt = golf.on
      ? 2.3
      : PV.roof
        ? 3
        : PV.lh
          ? 2.6
          : boating
            ? 5
            : PV.driving
              ? 4.6
              : big
                ? 6.8
                : PV.inside >= 0
                  ? 8
                  : 3.8;
  if (RIDE && RIDE.cam) {
    dist = RIDE.cam.d;
    hgt = RIDE.cam.h;
  }
  /* engin haut (chargeuse, bétonnière) : caméra plus haute qui regarde devant, pour voir par-dessus la cabine */
  const vcam = PV.driving && !RIDE ? PV.car.userData.cam : null;
  if (vcam) {
    dist = vcam.d;
    hgt = vcam.h;
  }
  const tx = p.x,
    tz = p.z;
  const gy =
    PV.inside < 0 && !PV.driving && !boating && !RIDE && !PV.lh && !PV.roof && !PV.loftOn
      ? Math.max(0, baseY())
      : PV.inside >= 0
        ? PV.deckY
        : 0;
  PV.CYS += (gy - PV.CYS) * Math.min(1, dt * 6);
  const cy = RIDE ? Math.max(0, p.y) : PV.lh ? LH.top : PV.roof ? ROOF.y : PV.loftOn ? 2.75 : PV.CYS;
  const want = new THREE.Vector3(tx - Math.sin(PV.camYaw) * dist, hgt + cy, tz - Math.cos(PV.camYaw) * dist);
  if (golf.on && golf.bm) {
    const gb = golf.bm.position,
      fx = Math.sin(golf.aim),
      fz = Math.cos(golf.aim);
    want.set(gb.x - fx * 3.4, 3.1 + gb.y, gb.z - fz * 3.4);
  } else if (PV.inside >= 0 && B[PV.inside].camWant) B[PV.inside].camWant(want, tx, tz);
  {
    const cf = (RIDE && RIDE.camFn) || PV.CAMFN;
    PV.CAMLOOK = null;
    if (cf) {
      const r = cf();
      want.copy(r.p);
      PV.CAMLOOK = r.l;
      /* manège : glisser le doigt tourne la tête à gauche/droite autour de la caméra, puis le regard revient */
      if ((RIDE && RIDE.camFn) || cf.look) {
        /* glissades : le regard revient vite vers la descente */
        const slide = (RIDE && RIDE.kind === 'slide') || (PV.pose && PV.pose.extra === 'aqslide');
        if (PV.t - PV.lastDrag > (slide ? 1 : 2.5)) PV.rideLook *= Math.max(0, 1 - dt * (slide ? 4 : 2));
        PV.rideLook = Math.max(-2.6, Math.min(2.6, PV.rideLook));
        if (Math.abs(PV.rideLook) > 0.001) {
          const dx = r.l.x - r.p.x,
            dz = r.l.z - r.p.z,
            c = Math.cos(PV.rideLook),
            s = Math.sin(PV.rideLook);
          rideLk.set(r.p.x + dx * c + dz * s, r.l.y, r.p.z - dx * s + dz * c);
          PV.CAMLOOK = rideLk;
        }
      } else PV.rideLook = 0;
    } else {
      /* hors manège, glisser le doigt tourne aussi PV.rideLook (controls.js) : sans remise à zéro, ce reste faisait
         partir la caméra d'une glissade ou d'un manège tournée vers l'arrière (jusqu'à 150°) */
      PV.rideLook = 0;
      arenaCamClamp(want);
    }
  }
  if (big && B[PV.inside].W) {
    const bi = B[PV.inside];
    want.x = Math.max(bi.ox - bi.W / 2 + 0.4, Math.min(bi.ox + bi.W / 2 - 0.4, want.x));
    want.z = Math.max(-bi.D / 2 + 0.4, Math.min(bi.D / 2 - 0.4, want.z));
  }
  if (mg && mg.k === 'darts') want.set(DART.bx + 4, 2.1, DART.bz - 0.6);
  if (mg && mg.k === 'pool') {
    const cb = mg.balls.find(b => b.cue),
      fx = Math.sin(mg.aim),
      fz = Math.cos(mg.aim);
    want.set(POOL.cx + cb.x - fx * 1.9, 2.7, POOL.cz + cb.z - fz * 1.9);
  }
  if (PV.snap) {
    camPos.copy(want);
    PV.snap = false;
  } else camPos.lerp(want, 1 - Math.exp(-dt * 8));
  camera.position.copy(camPos);
  sky.position.copy(camPos);
  if (PV.shake > 0.01) {
    camera.position.x += (Math.random() - 0.5) * PV.shake;
    camera.position.y += (Math.random() - 0.5) * PV.shake;
    PV.shake *= Math.exp(-dt * 5);
  }
  if (mg && mg.k === 'darts') look.set(DART.bx, DART.by - 0.2, DART.bz);
  else if (mg && mg.k === 'pool') {
    const cb = mg.balls.find(b => b.cue);
    look.set(POOL.cx + cb.x + Math.sin(mg.aim) * 0.5, POOL.y, POOL.cz + cb.z + Math.cos(mg.aim) * 0.5);
  } else if (golf.on && golf.bm) {
    const gb = golf.bm.position;
    look.set(gb.x + Math.sin(golf.aim) * 1.6, gb.y - 0.12, gb.z + Math.cos(golf.aim) * 1.6);
  } else if (PV.CAMLOOK) look.copy(PV.CAMLOOK);
  else {
    const ah = (RIDE && RIDE.cam && RIDE.cam.a) || (vcam ? vcam.a : 0);
    look.set(tx + Math.sin(PV.camYaw) * ah, (vcam ? vcam.ly : 1.3) + cy, tz + Math.cos(PV.camYaw) * ah);
  }
  camera.lookAt(look);
  if (window.__cc) window.__cc(camera);
  if (wk) {
    const c = wk.car.position;
    const sx = Math.sin(PV.camYaw),
      sz = Math.cos(PV.camYaw),
      Rw = Math.min(Math.abs(sx) > 0.01 ? 6.7 / Math.abs(sx) : 99, Math.abs(sz) > 0.01 ? 5.7 / Math.abs(sz) : 99),
      R = Math.min(8, Rw - 0.2);
    camera.position.set(c.x + sx * R, 5, c.z + sz * R);
    camera.lookAt(c.x - sx * 1.4, -1.8, c.z - sz * 1.4);
    if (camera.fov !== 72) {
      camera.fov = 72;
      camera.updateProjectionMatrix();
    }
  } else if (camera.fov !== (PV.fov || 58)) {
    camera.fov = PV.fov || 58;
    camera.updateProjectionMatrix();
  }
  if (0) {
  }
  if (PV.dressCam) {
    if ($('menu').hidden || PV.menuK !== 'custom') {
      PV.dressCam = null;
      $('menu').classList.remove('dress');
    } else {
      const a = PV.player.rotation.y,
        P = PV.player.position;
      camera.position.set(P.x + Math.sin(a) * PV.dressCam.d, P.y + PV.dressCam.h, P.z + Math.cos(a) * PV.dressCam.d);
      camera.lookAt(P.x, P.y + PV.dressCam.ly, P.z);
    }
  }
  if (PV.t < PV.drunkUntil) {
    const k = Math.min(1, (PV.drunkUntil - PV.t) / 4);
    camera.rotation.z += Math.sin(PV.t * 1.4) * 0.07 * k;
    camera.position.y += Math.sin(PV.t * 0.9) * 0.15 * k;
  }
  /* soleil recentré par pas de 2 m (ombres stables, et perf.js ne recalcule les ombres qu'1 image sur 2 entre deux pas) */
  const sx = Math.round(tx / 2) * 2,
    sz = Math.round(tz / 2) * 2;
  sun.position.set(sx + 30, 50, sz + 20);
  sun.target.position.set(sx, 0, sz);
  sun.target.updateMatrixWorld();
}
export function loop() {
  requestAnimationFrame(loop);
  const t0 = performance.now();
  if (skipFrame(t0)) return;
  let dt = Math.min(clock.getDelta(), 0.05);
  if (performance.now() < hitStop) dt *= 0.08;
  /* jeu d'arcade plein écran : la ville est en pause (et n'est pas redessinée) */
  if (ARC.st !== 'off') return updateArcade(dt);
  PV.t += dt;
  perfStart(t0);
  update(dt);
  perfMark('jeu');
  updateBatches();
  perfMark('regroupement');
  adaptRes();
  updateRoomLights(PV.player.position);
  updateMulti();
  updateBody(PV.player);
  updateNpcBodies(PEOPLE, camera.position);
  perfMark('pnj');
  renderNear(camera, undefined, PV.inside < 0 ? 900 : Infinity);
  perfMark('rendu');
  perfFrame(t0);
}
export function start(d) {
  buildCity();
  if (d && d.lk) Object.assign(plook, d.lk);
  plook.belt = false;
  PV.player = makePlayer();
  PV.player.position.set(-40, 0, -6.5);
  if (d && d.x != null) {
    PV.money = d.m | 0;
    PV.bank = d.bk | 0;
    PV.inside = d.i ?? -1;
    PV.camYaw = d.yaw ?? PV.camYaw;
    (d.cars || []).forEach((a, j) => {
      const k = cars[j];
      if (!k) return;
      k.position.set(a[0], 0, a[1]);
      k.rotation.y = k.userData.h = a[2];
      k.userData.bodyMat.color.set(a[3]);
    });
    PV.player.position.set(d.x, 0, d.z);
    PV.face = PV.camYaw; /* personnage et caméra dans le même sens */
    const bi = PV.inside >= 0 ? B[PV.inside] : null;
    if (bi && bi.k === 'cruise') {
      /* pont du navire : on voit le ciel et la mer (pas le fond noir des intérieurs) */
      PV.deckY = PV.CYS = bi.fy;
      PV.player.position.y = bi.fy;
      setIndoor(false);
    } else if (bi) setIndoor(true);
    if (d.di >= 0 && cars[d.di] && PV.inside < 0) {
      PV.car = cars[d.di];
      PV.driving = true;
      PV.player.visible = false;
    }
  } else {
    /* partie sauvegardée dans le navigateur (save.js) : argent, banque, autos achetées, dernier endroit sûr à pied */
    const sv = loadSave();
    if (sv) {
      PV.money = sv.m | 0;
      PV.bank = sv.bk | 0;
      restoreHyundais(sv.own);
      if (sv.p && isFinite(sv.p[0]) && isFinite(sv.p[1])) {
        PV.player.position.set(sv.p[0], 0, sv.p[1]);
        PV.face = +sv.p[2] || 0;
        PV.camYaw = +sv.p[3] || 0;
      }
    }
  }
  if (PV.inside < 0) spreadWalkers(PV.player.position.x, PV.player.position.z);
  hud();
  /* regroupement des objets et premières images sous l'écran de chargement (Jul, 27 déc. 2026 : « petit sacadement »
     ~1 s après le départ). Avant, le regroupement se faisait 2 s après le départ (~0,6 s de gel) et les 2 premières
     images (envoi au GPU, ombres, PNJ habillés) coûtaient ~0,4 s chacune, en plein premier pas du joueur. */
  liteTree(scene); /* graphismes allégés : matériaux changés après coup (o.material = …) aussi */
  batchNow(() => {
    PV.t += 0.05;
    update(0.05);
  }, 24); /* makeBatches compile aussi tous les shaders : sinon chaque nouveau lieu en vue fige le jeu */
  for (let i = 0; i < 3; i++) {
    PV.t += 1 / 60;
    update(1 / 60);
    updateBatches();
    updateBody(PV.player);
    updateNpcBodies(PEOPLE, camera.position);
    renderNear(camera, undefined, PV.inside < 0 ? 900 : Infinity);
  }
  $('load').remove();
  window.claude?.hot?.snapshot?.(() => ({
    x: PV.player.position.x,
    z: PV.player.position.z,
    m: PV.money,
    bk: PV.bank,
    i: PV.inside,
    yaw: PV.camYaw,
    lk: plook,
    cars: cars.map(k => [k.position.x, k.position.z, k.userData.h, k.userData.bodyMat.color.getHex()]),
    di: PV.driving ? cars.indexOf(PV.car) : -1,
  }));

  /* crochet pour les tests automatisés (inactif en jeu) */
  if (window.__PV_TEST)
    window.__g = {
      scene,
      camera,
      renderer,
      update,
      spots,
      npcs,
      B,
      colliders,
      cars,
      keys,
      enter,
      exitTo,
      closeMenu,
      toggleCar,
      hud,
      F1R,
      get player() {
        return PV.player;
      },
      get inside() {
        return PV.inside;
      },
      get money() {
        return PV.money;
      },
      get driving() {
        return PV.driving;
      },
      get car() {
        return PV.car;
      },
      get t() {
        return PV.t;
      },
      get RIDE() {
        return RIDE;
      },
      PARK,
      FJ,
      QUEUES,
      AQ,
      get CAMFN() {
        return PV.CAMFN;
      },
      FLY,
      BAK,
      PV,
      plook,
      rebuildPlayer,
      BODY,
      docks,
      PEOPLE,
      steps,
    };
  loop();
}

/* inclinaison du joueur frappé : léger recul, ou chute sur le dos (coup final) puis relevé */
function hitTilt(hb, t) {
  if (!hb.down) return -0.35 * Math.sin(Math.min(1, t / 0.35) * PI);
  if (t < 0.45) return -1.45 * Math.sin((t / 0.45) * (PI / 2));
  if (t < 1.4) return -1.45;
  return -1.45 * (1 - Math.min(1, (t - 1.4) / 0.7));
}

export function init() {
  /* ---------- Boucle ---------- */
  camPos = new THREE.Vector3();
  rideLk = new THREE.Vector3();
  look = new THREE.Vector3();
  clock = new THREE.Clock();
}
