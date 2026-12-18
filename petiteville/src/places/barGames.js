import * as THREE from 'three';
import { PV } from '../core/state.js';
import { kaching, noise, tone } from '../audio.js';
import { gc, walkAnim } from '../characters.js';
import { jx, keys } from '../controls.js';
import { $, PI, scene } from '../core/engine.js';
import { M, tex } from '../core/textures.js';
import { endEmote } from '../player/emotes.js';
import { angDiff } from '../player/player.js';
import { hud, toast } from '../ui/hud.js';

/* ---------- mini-jeux du bar : fléchettes et billard ---------- */
export const DART = { bx: 0, by: 0, bz: 0 },
  POOL = {
    cx: 0,
    cz: 0,
    y: 0.86,
    pockets: [
      [-1.4, -0.7],
      [0, -0.72],
      [1.4, -0.7],
      [-1.4, 0.7],
      [0, 0.72],
      [1.4, 0.7],
    ],
  };
export let mg = null;
export const DSEC = [20, 1, 18, 4, 13, 6, 10, 15, 2, 17, 3, 19, 7, 16, 8, 11, 14, 9, 12, 5];
export function dartTex() {
  return tex((g, S) => {
    const c = S / 2,
      R = S / 2 - 4;
    g.fillStyle = '#111';
    g.fillRect(0, 0, S, S);
    const ring = (r0, r1, cols) => {
      for (let k = 0; k < 20; k++) {
        const a0 = ((-90 - 9 + k * 18) * PI) / 180,
          a1 = a0 + (18 * PI) / 180;
        g.beginPath();
        g.moveTo(c, c);
        g.arc(c, c, r1 * R, a0, a1);
        g.closePath();
        g.fillStyle = cols[k % 2];
        g.fill();
      }
    };
    ring(0, 1, ['#d32f2f', '#2e7d32']);
    ring(0, 0.94, ['#111111', '#f3e5c0']);
    ring(0, 0.53, ['#d32f2f', '#2e7d32']);
    ring(0, 0.47, ['#111111', '#f3e5c0']);
    g.beginPath();
    g.arc(c, c, 0.08 * R, 0, PI * 2);
    g.fillStyle = '#2e7d32';
    g.fill();
    g.beginPath();
    g.arc(c, c, 0.035 * R, 0, PI * 2);
    g.fillStyle = '#d32f2f';
    g.fill();
    g.fillStyle = '#fff';
    g.font = `bold ${S * 0.045}px sans-serif`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
  }, 512);
}
export function dartScore(u, v) {
  const R = 0.43,
    r = Math.hypot(u, v) / R;
  if (r < 0.035) return [50, 'Dans le mille!'];
  if (r < 0.08) return [25, 'Bull!'];
  if (r > 1) return [0, 'Raté!'];
  const a = ((Math.atan2(u, v) * 180) / PI + 9 + 360) % 360,
    base = DSEC[Math.floor(a / 18)];
  if (r > 0.94) return [base * 2, 'Double ' + base];
  if (r > 0.47 && r < 0.53) return [base * 3, 'Triple ' + base];
  return [base, String(base)];
}
export function startDarts() {
  endEmote();
  mg = { k: 'darts', left: 3, score: 0, flying: null, darts: [], cross: null };
  mg.cross = new THREE.Mesh(
    new THREE.TorusGeometry(0.03, 0.008, 6, 16),
    new THREE.MeshBasicMaterial({ color: 0x00e5ff }),
  );
  mg.cross.rotation.y = PI / 2;
  scene.add(mg.cross);
  PV.player.position.set(DART.bx + 2.4, 0, DART.bz - 0.25);
  PV.face = -PI / 2;
  PV.camYaw = -PI / 2;
  hud();
  toast('Lance quand le viseur est sur la cible!');
}
export function startPool() {
  endEmote();
  const balls = [{ x: -0.75, z: 0, c: 0xffffff, cue: true }];
  const cols = [0xfdd835, 0x1e88e5, 0xe53935, 0x8e24aa, 0xff9800, 0x2e7d32, 0x111111, 0x880e4f, 0x00acc1, 0x6d4c41];
  let k = 0;
  for (let r = 0; r < 4; r++)
    for (let i = 0; i <= r; i++) balls.push({ x: 0.5 + r * 0.088, z: (i - r / 2) * 0.1, c: cols[k++] });
  balls.forEach(b => {
    b.vx = b.vz = 0;
    b.m = new THREE.Mesh(
      gc('pball2', () => new THREE.SphereGeometry(0.05, 14, 10)),
      M(b.c, 0.2),
    );
    b.m.castShadow = true;
    scene.add(b.m);
  });
  mg = { k: 'pool', balls, aim: 0, mov: false, shots: 0, sunk: 0, cueStick: null };
  mg.cueStick = new THREE.Mesh(
    new THREE.CylinderGeometry(0.008, 0.014, 1.4, 8).rotateX(PI / 2).translate(0, 0, -0.78),
    M(0xc8a165, 0.5),
  );
  scene.add(mg.cueStick);
  PV.player.userData.arms[1].rotation.set(-0.9, 0, 0.08);
  hud();
  toast('Vise la boule blanche avec le joystick!');
}
export function endMg() {
  if (!mg) return;
  if (mg.k === 'darts') {
    scene.remove(mg.cross);
    mg.darts.forEach(d => scene.remove(d));
  } else {
    mg.balls.forEach(b => scene.remove(b.m));
    scene.remove(mg.cueStick);
  }
  mg = null;
  const { arms } = PV.player.userData;
  arms[0].rotation.set(0, 0, -0.08);
  arms[1].rotation.set(0, 0, 0.08);
  $('gbar').hidden = true;
  hud();
}
export function mgShoot() {
  if (!mg) return;
  if (mg.k === 'darts') {
    if (mg.flying || mg.left <= 0) return;
    const c = mg.cu,
      v = mg.cv,
      u2 = c + (Math.random() - 0.5) * 0.04,
      v2 = v + (Math.random() - 0.5) * 0.04;
    PV.punchT = PV.t;
    const d = new THREE.Group();
    const sh = new THREE.Mesh(
      gc('dshaft', () => new THREE.CylinderGeometry(0.008, 0.008, 0.18, 6).rotateZ(PI / 2)),
      M(0xb0bec5, 0.3, 0.9),
    );
    d.add(sh);
    const fl = new THREE.Mesh(
      gc('dfl', () => new THREE.BoxGeometry(0.06, 0.06, 0.005)),
      M(0xe53935, 0.5),
    );
    fl.position.x = 0.1;
    d.add(fl);
    scene.add(d);
    mg.darts.push(d);
    mg.flying = {
      d,
      t0: PV.t,
      from: new THREE.Vector3(PV.player.position.x - 0.2, 1.6, PV.player.position.z + 0.2),
      to: new THREE.Vector3(DART.bx + 0.08, DART.by + v2, DART.bz - u2),
      u: u2,
      v: v2,
    };
    return;
  }
  if (mg.k === 'pool') {
    if (mg.mov) return;
    const cue = mg.balls.find(b => b.cue);
    const pw = 0.5 - 0.5 * Math.cos(PV.t * 2.6);
    cue.vx = Math.sin(mg.aim) * pw * 4.2;
    cue.vz = Math.cos(mg.aim) * pw * 4.2;
    mg.mov = true;
    mg.shots++;
    mg.strike = PV.t;
    noise(0.04, 2200, 0.4);
    hud();
  }
}
export function updateMg(dt) {
  if (!mg) return;
  const { arms } = PV.player.userData;
  if (mg.k === 'darts') {
    const dr = PV.t < PV.drunkUntil ? 1.8 : 1;
    mg.cu = 0.34 * Math.sin(PV.t * 1.5 * dr) + 0.05 * Math.sin(PV.t * 5.3);
    mg.cv = 0.3 * Math.sin(PV.t * 2.1 * dr + 1) + 0.05 * Math.cos(PV.t * 4.1);
    mg.cross.position.set(DART.bx + 0.03, DART.by + mg.cv, DART.bz - mg.cu);
    mg.cross.visible = !mg.flying && mg.left > 0;
    PV.player.position.set(DART.bx + 2.4, 0, DART.bz - 0.25);
    PV.player.rotation.y = PV.face = -PI / 2;
    walkAnim(PV.player, 0, 0);
    const ps = PV.t - PV.punchT;
    arms[1].rotation.set(ps < 0.3 ? -2.2 + ps * 6 : -1.4, 0, 0.08);
    if (mg.flying) {
      const f = mg.flying,
        k = Math.min(1, (PV.t - f.t0) / 0.32);
      f.d.position.lerpVectors(f.from, f.to, k);
      f.d.position.y += Math.sin(k * PI) * 0.15;
      if (k >= 1) {
        mg.flying = null;
        mg.left--;
        const [p, txt] = dartScore(f.u, f.v);
        mg.score += p;
        noise(0.04, 900, 0.4);
        toast(txt + (p ? ' (+' + p + ')' : ''));
        hud();
        if (mg.left === 0) {
          setTimeout(() => {
            if (!mg || mg.k !== 'darts') return;
            const s = mg.score,
              rew = s >= 100 ? 10 : s >= 60 ? 3 : 0;
            PV.money += rew;
            hud();
            if (rew) kaching();
            toast('Total : ' + s + ' points' + (rew ? ' · +' + rew + ' $' : '') + ' · Nouvelle ronde!');
            mg.darts.forEach(d => scene.remove(d));
            mg.darts = [];
            mg.left = 3;
            mg.score = 0;
            hud();
          }, 1400);
        }
      }
    }
    return;
  }
  if (mg.k === 'pool') {
    const B = mg.balls,
      cue = B.find(b => b.cue),
      R = 0.05;
    if (mg.mov) {
      const n = 8,
        h = dt / n;
      for (let s = 0; s < n; s++) {
        for (const b of B) {
          if (b.in) continue;
          b.x += b.vx * h;
          b.z += b.vz * h;
          if (b.x < -1.4 + R) {
            b.x = -1.4 + R;
            b.vx = Math.abs(b.vx) * 0.85;
          }
          if (b.x > 1.4 - R) {
            b.x = 1.4 - R;
            b.vx = -Math.abs(b.vx) * 0.85;
          }
          if (b.z < -0.7 + R) {
            b.z = -0.7 + R;
            b.vz = Math.abs(b.vz) * 0.85;
          }
          if (b.z > 0.7 - R) {
            b.z = 0.7 - R;
            b.vz = -Math.abs(b.vz) * 0.85;
          }
          for (const [px, pz] of POOL.pockets)
            if (Math.hypot(b.x - px, b.z - pz) < 0.085) {
              b.in = true;
              b.vx = b.vz = 0;
              b.m.visible = false;
              noise(0.15, 300, 0.5);
              if (b.cue) {
                toast('Faute! La blanche est tombée.');
              } else {
                mg.sunk++;
                PV.money += 1;
                hud();
                toast('Boule rentrée! +1 $');
              }
              break;
            }
        }
        for (let i = 0; i < B.length; i++)
          for (let j = i + 1; j < B.length; j++) {
            const a = B[i],
              c = B[j];
            if (a.in || c.in) continue;
            let dx = c.x - a.x,
              dz = c.z - a.z;
            const d = Math.hypot(dx, dz);
            if (d < 2 * R && d > 1e-6) {
              dx /= d;
              dz /= d;
              const ov = (2 * R - d) / 2;
              a.x -= dx * ov;
              a.z -= dz * ov;
              c.x += dx * ov;
              c.z += dz * ov;
              const vn = (a.vx - c.vx) * dx + (a.vz - c.vz) * dz;
              if (vn > 0) {
                a.vx -= vn * dx * 0.97;
                a.vz -= vn * dz * 0.97;
                c.vx += vn * dx * 0.97;
                c.vz += vn * dz * 0.97;
                if (vn > 0.3) tone(1500 + Math.random() * 500, 0.03, 0, 'square', 0.03);
              }
            }
          }
      }
      let any = false;
      for (const b of B) {
        if (b.in) continue;
        const sp = Math.hypot(b.vx, b.vz);
        if (sp > 0) {
          const k = Math.max(0, sp - dt * 0.35) * Math.exp(-dt * 0.6);
          b.vx *= k / sp;
          b.vz *= k / sp;
          if (k > 0.02) any = true;
          else b.vx = b.vz = 0;
        }
      }
      if (!any) {
        mg.mov = false;
        if (cue.in) {
          cue.in = false;
          cue.x = -0.75;
          cue.z = 0;
          cue.m.visible = true;
        }
        if (mg.sunk >= 10) {
          const rew = mg.shots <= 20 ? 15 : 8;
          PV.money += rew;
          hud();
          kaching();
          toast('Table nettoyée en ' + mg.shots + ' coups! +' + rew + ' $');
          setTimeout(() => {
            endMg();
            startPool();
          }, 1800);
        }
      }
    } else mg.aim -= (jx + ((keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0))) * dt * 1.3;
    for (const b of B) b.m.position.set(POOL.cx + b.x, POOL.y + R, POOL.cz + b.z);
    const fx = Math.sin(mg.aim),
      fz = Math.cos(mg.aim),
      pw = 0.5 - 0.5 * Math.cos(PV.t * 2.6);
    $('gfill').style.width = (pw * 100).toFixed(0) + '%';
    $('gbar').hidden = mg.mov;
    const st = PV.t - (mg.strike || -9),
      pull = mg.mov ? (st < 0.15 ? -0.1 + st : 0.05) : 0.08 + pw * 0.25;
    mg.cueStick.visible = !mg.mov || st < 0.3;
    mg.cueStick.position.set(POOL.cx + cue.x - fx * pull, POOL.y + R + 0.02, POOL.cz + cue.z - fz * pull);
    mg.cueStick.rotation.y = mg.aim;
    mg.cueStick.rotation.x = 0.06;
    let px = POOL.cx + cue.x - fx * 1.1 - fz * 0.55,
      pz = POOL.cz + cue.z - fz * 1.1 + fx * 0.55;
    const ex = 1.95,
      ez = 1.25;
    const lx = px - POOL.cx,
      lz = pz - POOL.cz;
    if (Math.abs(lx) < ex && Math.abs(lz) < ez) {
      if (ex - Math.abs(lx) < ez - Math.abs(lz)) px = POOL.cx + Math.sign(lx || 1) * ex;
      else pz = POOL.cz + Math.sign(lz || 1) * ez;
    }
    PV.player.position.set(px, 0, pz);
    PV.player.rotation.y = PV.face = mg.aim;
    walkAnim(PV.player, 0, 0);
    arms[1].rotation.set(-1.1, 0, 0.08);
    arms[0].rotation.set(-0.9, 0, -0.25);
    PV.camYaw += angDiff(PV.camYaw, mg.aim) * Math.min(1, dt * 5);
  }
}
