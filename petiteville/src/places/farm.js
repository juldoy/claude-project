import * as THREE from 'three';
import { PV } from '../core/state.js';
import { MASTER, ac, noise, tone } from '../audio.js';
import { impFx } from '../balls.js';
import { gc } from '../characters.js';
import { $, PI, scene } from '../core/engine.js';
import { M, box, colliders } from '../core/textures.js';
import { carCircles } from '../physics.js';
import { panel } from './casino.js';
import { cars } from './city.js';
import { angDiff } from '../player/player.js';
import { toast } from '../ui/hud.js';
import { addProp } from '../world/props.js';

/* décalage de la ferme vers l'ouest (déc. 2026 : déplacée loin, le parc aquatique a pris sa place) */
export const FARM_DX = -300;
export let corn, _q, _q2, _up, _bx;

export function buildCorn() {
  const geo = new THREE.BoxGeometry(0.22, 1.8, 0.22);
  geo.translate(0, 0.9, 0);
  const lf = new THREE.BoxGeometry(0.7, 0.04, 0.12);
  lf.translate(0.3, 1.1, 0);
  lf.rotateY(0.8);
  const lf2 = lf.clone();
  lf2.rotateY(PI * 0.9);
  lf2.translate(0, 0.25, 0);
  const g = mergeGeos([geo, lf, lf2]);
  const m = new THREE.InstancedMesh(g, M(0xffffff, 0.8), 168);
  m.castShadow = true;
  m.receiveShadow = true;
  const col = new THREE.Color();
  let i = 0;
  for (let r = 0; r < 12; r++)
    for (let k = 0; k < 14; k++) {
      const S = {
        x: -344 + FARM_DX + r * 2.2 + (Math.random() - 0.5) * 0.3,
        z: 2 + k * 2.6 + (Math.random() - 0.5) * 0.3,
        ry: Math.random() * 6,
        ang: 0,
        tg: 0,
        ax: new THREE.Vector3(1, 0, 0),
        down: 0,
        sc: 0.85 + Math.random() * 0.3,
      };
      corn.st.push(S);
      col.setHSL(0.22 + Math.random() * 0.05, 0.55, 0.3 + Math.random() * 0.08);
      m.setColorAt(i, col);
      i++;
    }
  corn.im = m;
  scene.add(m);
  cornApply(true);
}
export function mergeGeos(list) {
  const pos = [],
    nor = [],
    idx = [];
  let off = 0;
  for (const g0 of list) {
    const g = g0.index ? g0.toNonIndexed() : g0;
    const p = g.attributes.position.array,
      n = g.attributes.normal.array;
    for (let j = 0; j < p.length; j++) {
      pos.push(p[j]);
      nor.push(n[j]);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  return g;
}
export function cornApply(all) {
  const d = corn.dm;
  corn.st.forEach((S, i) => {
    if (!all && !S.dirty) return;
    S.dirty = false;
    _q.setFromAxisAngle(S.ax, S.ang);
    _q2.setFromAxisAngle(_up, S.ry);
    d.quaternion.copy(_q).multiply(_q2);
    d.position.set(S.x, 0, S.z);
    d.scale.set(1, S.sc, 1);
    d.updateMatrix();
    corn.im.setMatrixAt(i, d.matrix);
  });
  corn.im.instanceMatrix.needsUpdate = true;
}
export function updateCorn(dt) {
  if (!corn.im || PV.inside >= 0) return;
  const P = PV.player.position;
  let any = false;
  const near = (x, z) => x > corn.x0 - 3 && x < corn.x1 + 3 && z > corn.z0 - 3 && z < corn.z1 + 3;
  for (const k of cars) {
    if (!near(k.position.x, k.position.z)) continue;
    const u = k.userData,
      sp = Math.hypot(u.vx, u.vz);
    if (sp < 0.8) continue;
    const cc = carCircles(k);
    for (const S of corn.st) {
      if (S.tg > 1) continue;
      for (const [cx, cz] of cc) {
        const dx = S.x - cx,
          dz = S.z - cz;
        if (dx * dx + dz * dz < (u.rad + 0.35) ** 2) {
          S.tg = 1.45 + Math.random() * 0.1;
          S.down = PV.t;
          S.ax.set(u.vz / sp, 0, -u.vx / sp);
          u.vx *= 0.985;
          u.vz *= 0.985;
          if (sp > 5 && Math.random() < 0.6) cornLeaf(S.x, S.z, u.vx, u.vz);
          if (Math.random() < 0.3) noise(0.08, 1800, 0.12);
          break;
        }
      }
    }
  }
  if (!PV.driving && near(P.x, P.z))
    for (const S of corn.st) {
      if (S.tg > 1) continue;
      const dx = S.x - P.x,
        dz = S.z - P.z,
        d = Math.hypot(dx, dz);
      if (d < 0.7) {
        S.tg = 0.45;
        S.ax.set(dz / (d || 1), 0, -dx / (d || 1));
        S.down = PV.t;
        if (Math.random() < 0.05) noise(0.1, 2500, 0.06);
      }
    }
  for (const S of corn.st) {
    if (S.tg <= 1 && S.tg > 0 && PV.t - S.down > 0.8) S.tg = 0;
    if (
      S.tg > 1 &&
      PV.t - S.down > 70 &&
      Math.hypot(P.x - S.x, P.z - S.z) > 25 &&
      !cars.some(k => Math.hypot(k.position.x - S.x, k.position.z - S.z) < 4)
    )
      S.tg = 0;
    if (Math.abs(S.ang - S.tg) > 0.002) {
      S.ang +=
        (S.tg - S.ang) * Math.min(1, dt * (S.tg > S.ang ? (S.tg > 1 ? 9 : 6) : S.tg === 0 && S.ang > 1 ? 0.6 : 5));
      S.dirty = true;
      any = true;
    }
  }
  if (any) cornApply(false);
}
export function cornLeaf(x, z, vx, vz) {
  for (let i = 0; i < 3; i++) {
    const fe = new THREE.Mesh(
      gc('cleaf', () => new THREE.PlaneGeometry(0.12, 0.35)),
      new THREE.MeshBasicMaterial({ color: 0x8bc34a, side: THREE.DoubleSide, transparent: true }),
    );
    fe.position.set(x, 0.8 + Math.random(), z);
    fe.rotation.set(Math.random() * 3, Math.random() * 3, 0);
    fe.userData.v = new THREE.Vector3(
      vx * 0.4 + (Math.random() - 0.5) * 3,
      2 + Math.random() * 3,
      vz * 0.4 + (Math.random() - 0.5) * 3,
    );
    scene.add(fe);
    impFx.push({ o: fe, t0: PV.t, k: 'p' });
  }
}
/* ---------- discothèque, école, ferme ---------- */
/* ---------- objets physiques de la ferme (réagissent aux autos) ---------- */
export const props = [];
export function fenceProps(x0, z0, x1, z1, c = 0xf4f1ea) {
  const L = Math.hypot(x1 - x0, z1 - z0),
    n = Math.max(1, Math.round(L / 2.5)),
    a = Math.atan2(x1 - x0, z1 - z0),
    seg = L / n,
    m = M(c, 0.8);
  for (let k = 0; k < n; k++) {
    const g = new THREE.Group();
    g.position.set(x0 + ((x1 - x0) * (k + 0.5)) / n, 0, z0 + ((z1 - z0) * (k + 0.5)) / n);
    g.rotation.y = a;
    for (const s of [-1, 1]) {
      const p = new THREE.Mesh(
        gc('fpost', () => new THREE.BoxGeometry(0.12, 1.1, 0.12)),
        m,
      );
      p.position.set(0, 0.55, ((s * seg) / 2) * 0.96);
      p.castShadow = true;
      g.add(p);
    }
    for (const y of [0.45, 0.9]) {
      const r = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.1, seg), m);
      r.position.y = y;
      r.castShadow = true;
      g.add(r);
    }
    scene.add(g);
    addProp(g, 0.04, { bounce: 0.25, snd: 500 });
  }
}
export function animalCar(dt) {
  for (const a of animals) {
    const g = a.g;
    if (a.fly) {
      const f = a.fly;
      f.v.y -= 12 * dt;
      g.position.addScaledVector(f.v, dt);
      g.rotation.x += f.sx * dt;
      g.rotation.z += f.sz * dt;
      if (g.position.y <= 0 && f.v.y < 0) {
        g.position.y = 0;
        if (f.v.y < -3) {
          f.v.y *= -0.3;
          f.v.x *= 0.5;
          f.v.z *= 0.5;
          f.sx *= 0.5;
          f.sz *= 0.5;
        } else {
          a.fly = null;
          a.down = PV.t;
          g.rotation.x = 0;
          g.rotation.z = a.kind === 'chicken' ? 0 : PI / 2;
          animalSound(a.kind, 2);
        }
      }
      continue;
    }
    if (a.down) {
      if (PV.t - a.down > 3) {
        g.rotation.z *= 0.9;
        if (Math.abs(g.rotation.z) < 0.02) {
          g.rotation.z = 0;
          a.down = 0;
        }
      }
      continue;
    }
    for (const k of cars) {
      const u = k.userData,
        cs = Math.hypot(u.vx, u.vz);
      if (cs < 2) continue;
      const R = { cow: 0.9, horse: 0.9, pig: 0.6, chicken: 0.3 }[a.kind];
      for (const [cx, cz] of carCircles(k)) {
        const dx = g.position.x - cx,
          dz = g.position.z - cz,
          d = Math.hypot(dx, dz);
        if (d < u.rad + R) {
          const am = { cow: 0.7, horse: 0.6, pig: 0.15, chicken: 0.01 }[a.kind],
            mr = am / (am + (u.mass || 1));
          a.fly = {
            v: new THREE.Vector3(
              u.vx * (1 - mr) * 1.2 + (dx / d) * 2,
              2 + cs * 0.3 * (1 - mr),
              u.vz * (1 - mr) * 1.2 + (dz / d) * 2,
            ),
            sx: (Math.random() - 0.5) * 8 * (1 - mr),
            sz: (Math.random() < 0.5 ? -1 : 1) * (4 + Math.random() * 4) * (1 - mr),
          };
          u.vx *= 1 - mr * 0.85;
          u.vz *= 1 - mr * 0.85;
          noise(0.15, a.kind === 'chicken' ? 800 : 180, 0.7);
          animalSound(a.kind, 1);
          if (k === PV.car && PV.driving) {
            PV.shake = Math.max(PV.shake, 0.1 + mr * 0.7);
            toast(
              {
                cow: 'Meuh! Pauvre vache!',
                horse: "Le cheval s'envole!",
                pig: 'Groin! Le cochon roule!',
                chicken: 'Cot cot! Plumes partout!',
              }[a.kind],
            );
          }
          if (a.kind === 'chicken')
            for (let i = 0; i < 10; i++) {
              const fe = new THREE.Mesh(
                gc('feath', () => new THREE.PlaneGeometry(0.06, 0.12)),
                new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide, transparent: true }),
              );
              fe.position.copy(g.position).add(new THREE.Vector3(0, 0.4, 0));
              fe.userData.v = new THREE.Vector3(
                (Math.random() - 0.5) * 3,
                2 + Math.random() * 2,
                (Math.random() - 0.5) * 3,
              );
              scene.add(fe);
              impFx.push({ o: fe, t0: PV.t, k: 'p' });
            }
          break;
        }
      }
      if (a.fly) break;
    }
  }
}
export const chalk = { cv: null, tx: null, lines: ['Bonjour la classe!'] };
export function drawBoard() {
  const c = chalk.cv,
    g = c.getContext('2d');
  g.fillStyle = '#1b4d2b';
  g.fillRect(0, 0, c.width, c.height);
  g.strokeStyle = '#6d4c41';
  g.lineWidth = 10;
  g.strokeRect(0, 0, c.width, c.height);
  g.fillStyle = '#f5f5f0';
  g.textAlign = 'left';
  g.textBaseline = 'top';
  const L = chalk.lines.slice(-5),
    fs = L.length > 3 ? 46 : 60;
  g.font = `${fs}px "Comic Sans MS","Chalkboard SE","Marker Felt",cursive`;
  L.forEach((s, i) => {
    let txt = s;
    while (g.measureText(txt).width > c.width - 50 && txt.length > 1) txt = txt.slice(0, -1);
    g.fillText(txt, 25, 20 + i * (fs + 12));
  });
  chalk.tx.needsUpdate = true;
}
export function makeBoard(x, y, z) {
  chalk.cv = document.createElement('canvas');
  chalk.cv.width = 1024;
  chalk.cv.height = 256;
  chalk.tx = new THREE.CanvasTexture(chalk.cv);
  chalk.tx.encoding = THREE.sRGBEncoding;
  const m = new THREE.Mesh(
    new THREE.PlaneGeometry(8, 2),
    new THREE.MeshStandardMaterial({ map: chalk.tx, roughness: 0.9 }),
  );
  m.position.set(x, y, z);
  scene.add(m);
  drawBoard();
}
export function boardPanel() {
  panel(
    'Écrire au tableau',
    '<input id="bdin" maxlength="40" placeholder="Écris quelque chose…" style="width:100%;box-sizing:border-box;font:18px Nunito,sans-serif;padding:12px;border-radius:12px;border:2px solid #ccd;margin-bottom:10px"><div class="gbtns"><button data-a="w"><b>Écrire</b></button><button data-a="c"><b>Effacer le tableau</b></button></div>',
    a => {
      if (a === 'c') {
        chalk.lines = [];
        drawBoard();
        noise(0.6, 2500, 0.1);
        toast('Tableau effacé!');
        return;
      }
      const v = ($('bdin').value || '').trim();
      if (!v) return toast("Écris quelque chose d'abord!");
      chalk.lines.push(v);
      drawBoard();
      for (let k = 0; k < 6; k++) noise(0.05, 3200, 0.08);
      $('bdin').value = '';
      toast("C'est écrit au tableau!");
    },
  );
  setTimeout(() => {
    const e = $('bdin');
    e && e.focus();
  }, 100);
}
export const tether = { ang: 0, va: 0, wraps: 0, ball: null, rope: null, cx: 0, cz: 0, len: 1.6 };
export const animals = [];
export function animal(kind, x, z, area) {
  const g = new THREE.Group(),
    col = { cow: 0xf5f5f5, horse: 0x7b4a2a, pig: 0xf4a6b8, chicken: 0xffffff }[kind],
    m = M(col, 0.8),
    dk = M(kind === 'cow' ? 0x222222 : kind === 'horse' ? 0x3e2412 : kind === 'pig' ? 0xe08aa0 : 0xf9a825, 0.8);
  const S = { cow: 1, horse: 1.05, pig: 0.6, chicken: 0.28 }[kind],
    legs = [];
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.7 * S, 0.6 * S, 1.4 * S), m);
  body.position.y = 0.95 * S;
  body.castShadow = true;
  g.add(body);
  if (kind === 'cow') {
    for (let k = 0; k < 4; k++) {
      const sp = new THREE.Mesh(
        gc('cowsp' + k, () => new THREE.BoxGeometry(0.716, 0.24 + (k % 2) * 0.06, 0.26 + (k % 3) * 0.06)),
        dk,
      );
      sp.position.set(0, 0.82 + (k % 2) * 0.16, -0.48 + k * 0.33);
      g.add(sp);
    }
    const top = new THREE.Mesh(
      gc('cowtp', () => new THREE.BoxGeometry(0.34, 0.012, 0.4)),
      dk,
    );
    top.position.set(0.12, 1.256, 0.2);
    g.add(top);
  }
  const neckLen = kind === 'horse' ? 0.7 : 0.25,
    head = new THREE.Mesh(
      new THREE.BoxGeometry(0.42 * S, 0.42 * S, (kind === 'horse' ? 0.7 : 0.5) * S),
      kind === 'chicken' ? m : m,
    );
  head.position.set(0, (1.15 + (kind === 'horse' ? 0.45 : 0)) * S, (0.85 + (kind === 'horse' ? 0.2 : 0)) * S);
  head.castShadow = true;
  g.add(head);
  if (kind === 'horse') {
    const nk = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.8, 0.35), m);
    nk.position.set(0, 1.45, 0.75);
    nk.rotation.x = 0.5;
    g.add(nk);
    const mane = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.8, 0.4), dk);
    mane.position.set(0, 1.55, 0.62);
    mane.rotation.x = 0.5;
    g.add(mane);
  }
  if (kind === 'pig') {
    const sn = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.08, 10).rotateX(PI / 2), dk);
    sn.position.set(0, 0.68, 0.78);
    g.add(sn);
  }
  if (kind === 'chicken') {
    const cb = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.08, 0.1), M(0xd32f2f, 0.6));
    cb.position.set(0, 0.48, 0.3);
    g.add(cb);
    const bk = new THREE.Mesh(new THREE.ConeGeometry(0.03, 0.08, 4).rotateX(PI / 2), dk);
    bk.position.set(0, 0.38, 0.38);
    g.add(bk);
  }
  if (kind === 'cow') {
    for (const s of [-1, 1]) {
      const hn = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.18, 6), M(0xeeeeee, 0.4));
      hn.position.set(s * 0.16, 1.45, 0.9);
      hn.rotation.z = -s * 0.5;
      g.add(hn);
    }
  }
  if (kind !== 'chicken')
    for (const [a, c] of [
      [-1, -1],
      [1, -1],
      [-1, 1],
      [1, 1],
    ]) {
      const lp = new THREE.Group();
      lp.position.set(a * 0.25 * S, 0.7 * S, c * 0.5 * S);
      const lg = new THREE.Mesh(
        new THREE.BoxGeometry(0.14 * S, 0.7 * S, 0.14 * S),
        kind === 'horse' || kind === 'cow' ? dk : m,
      );
      lg.position.y = -0.35 * S;
      lp.add(lg);
      g.add(lp);
      legs.push(lp);
    }
  else
    for (const a of [-1, 1]) {
      const lp = new THREE.Group();
      lp.position.set(a * 0.06, 0.2, 0);
      const lg = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.2, 0.03), dk);
      lg.position.y = -0.1;
      lp.add(lg);
      g.add(lp);
      legs.push(lp);
    }
  g.position.set(x, 0, z);
  g.rotation.y = Math.random() * 6;
  scene.add(g);
  animals.push({
    g,
    kind,
    area,
    legs,
    tx: x,
    tz: z,
    wait: Math.random() * 3,
    sp: { cow: 0.7, horse: 1.4, pig: 0.8, chicken: 1.2 }[kind],
    snd: 0,
  });
}
export function updateAnimals(dt) {
  const P = PV.player.position;
  for (const a of animals) {
    const g = a.g;
    if (a.fly || a.down) continue;
    if (a.static) continue;
    if (PV.inside >= 0 !== Math.abs(g.position.x) > 900) continue;
    if (a.wait > 0) {
      a.wait -= dt;
      a.legs.forEach(l => (l.rotation.x *= 0.8));
      if (a.wait <= 0) {
        const A = a.area;
        a.tx = A[0] + Math.random() * (A[1] - A[0]);
        a.tz = A[2] + Math.random() * (A[3] - A[2]);
      }
      continue;
    }
    const dx = a.tx - g.position.x,
      dz = a.tz - g.position.z,
      d = Math.hypot(dx, dz);
    if (d < 0.3) {
      a.wait = 1 + Math.random() * (a.kind === 'chicken' ? 2 : 6);
      continue;
    }
    g.rotation.y += angDiff(g.rotation.y, Math.atan2(dx, dz)) * Math.min(1, dt * 3);
    g.position.x += Math.sin(g.rotation.y) * a.sp * dt;
    g.position.z += Math.cos(g.rotation.y) * a.sp * dt;
    a.legs.forEach(
      (l, i) => (l.rotation.x = Math.sin(PV.t * a.sp * 7 + i * PI * (i % 3 ? 1 : 0)) * 0.5 * (i % 2 ? 1 : -1)),
    );
    const pd = Math.hypot(P.x - g.position.x, P.z - g.position.z);
    if (pd < 6 && PV.t - a.snd > 8 + Math.random() * 10) {
      a.snd = PV.t;
      animalSound(a.kind, pd);
    }
  }
}
export function animalSound(k, d) {
  const v = Math.max(0, 1 - d / 8);
  if (!v) return;
  if (k === 'cow') {
    const a = ac();
    if (!a) return;
    const o = a.createOscillator(),
      g = a.createGain(),
      t0 = a.currentTime;
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(140, t0);
    o.frequency.linearRampToValueAtTime(95, t0 + 1);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(0.08 * v, t0 + 0.15);
    g.gain.linearRampToValueAtTime(0.0001, t0 + 1.1);
    const f = a.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = 600;
    o.connect(f)
      .connect(g)
      .connect(MASTER || a.destination);
    o.start(t0);
    o.stop(t0 + 1.2);
  } else if (k === 'pig') {
    for (let i = 0; i < 2; i++) noise(0.12, 350 + i * 80, 0.3 * v);
  } else if (k === 'chicken') {
    for (let i = 0; i < 3; i++) tone(900 + Math.random() * 300, 0.06, i * 0.09, 'square', 0.03 * v);
  } else {
    tone(500, 0.3, 0, 'sawtooth', 0.03 * v);
    tone(700, 0.2, 0.25, 'sawtooth', 0.03 * v);
  }
}
export function fenceLine(x0, z0, x1, z1, c = 0xf4f1ea) {
  const L = Math.hypot(x1 - x0, z1 - z0),
    n = Math.ceil(L / 2.5),
    a = Math.atan2(x1 - x0, z1 - z0);
  for (let k = 0; k <= n; k++) {
    const x = x0 + ((x1 - x0) * k) / n,
      z = z0 + ((z1 - z0) * k) / n;
    box(0.12, 1.1, 0.12, c, x, 0, z, { shadow: false });
  }
  for (const y of [0.45, 0.9]) {
    const r = box(0.06, 0.1, L, c, (x0 + x1) / 2, y, (z0 + z1) / 2, { shadow: false });
    r.rotation.y = a;
  }
  colliders.push({
    x0: Math.min(x0, x1) - 0.1,
    x1: Math.max(x0, x1) + 0.1,
    z0: Math.min(z0, z1) - 0.1,
    z1: Math.max(z0, z1) + 0.1,
    h: 1.1,
  });
}

export function init() {
  /* ---------- maïs qui se couche + saut ---------- */
  corn = { im: null, st: [], x0: -345 + FARM_DX, x1: -319 + FARM_DX, z0: 1, z1: 37, dm: new THREE.Object3D() };
  _q = new THREE.Quaternion();
  _q2 = new THREE.Quaternion();
  _up = new THREE.Vector3(0, 1, 0);
  _bx = new THREE.Box3();
}
