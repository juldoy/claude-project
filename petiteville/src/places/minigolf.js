import * as THREE from 'three';
import { PV } from '../core/state.js';
import { kaching, noise, tone } from '../audio.js';
import { SKINS, gc, person, walkAnim } from '../characters.js';
import { jx, keys } from '../controls.js';
import { $, PI, scene } from '../core/engine.js';
import { M, T, TM, box, colliders, label, speck, steps, tex } from '../core/textures.js';
import { propSign } from '../world/props.js';
import { panel } from './casino.js';
import { spots } from './city.js';
import { endEmote } from '../player/emotes.js';
import { angDiff } from '../player/player.js';
import { hud, toast } from '../ui/hud.js';

export let HOLES, golf;

/* ---------- casino ---------- */
export const CAS = { x0: 26, x1: 42, z0: 22, z1: 34, door: 34 };
/* ---------- mini-putt 9 trous ---------- */
export const rectP = (x0, z0, x1, z1) => [
  [x0, z1],
  [x1, z1],
  [x1, z0],
  [x0, z0],
];
export function puttTurf() {
  return TM(
    tex((g, S) => {
      g.fillStyle = '#2e9d48';
      g.fillRect(0, 0, S, S);
      speck(g, S, 6000, 0.12);
      speck(g, S, 2500, 0.08, true);
    }),
    'turf',
    { roughness: 0.95 },
  );
}
export function buildMiniPutt(still) {
  const area = new THREE.Mesh(new THREE.PlaneGeometry(34, 38), M(0x8bc34a, 1));
  area.rotation.x = -PI / 2;
  area.position.set(-46, 0.011, -46);
  area.receiveShadow = true;
  scene.add(area);
  for (const [w, d, x, z] of [
    [34, 1.6, -46, -40],
    [34, 1.6, -46, -52],
    [2, 38, -41, -46],
    [2, 38, -51, -46],
  ])
    box(w, 0.03, d, 0, x, 0, z, { mat: TM(T.concrete(), 'cc'), ts: 3, shadow: false });
  box(23, 0.05, 2.4, 0, -18.5, 0, -43.5, { mat: TM(T.concrete(), 'cc'), ts: 3, shadow: false });
  buildPuttHoles(HOLES, 0);
  golf.mill = HOLES.find(H => H.millG).millG;
  {
    const kx = -31.5,
      kz = -41.2;
    box(3, 2.4, 2, 0xfff3e0, kx, 0, kz, { col: true });
    const rf = box(3.6, 0.15, 2.6, 0x2e7d32, kx, 2.4, kz);
    rf.rotation.z = 0.08;
    const l = label('MINI-PUTT 9 TROUS', '#2e7d32', '#fff', 3.2, 0.6);
    l.position.set(kx + 1.52, 1.9, kz);
    l.rotation.y = PI / 2;
    still(person(0x2e7d32, 0x263238, SKINS[2], 0x5a3a1a, true, { top: 't' }), 'idle', kx + 1.6, kz - 0.3, PI / 2);
    spots.push({ x: kx + 2.4, z: kz, r: 1.4, where: -1, label: 'Jouer au mini-putt (5 $)', act: () => startGolf() });
  }
}
/* construit les trous d'un parcours (plage ou bateau) ; y = hauteur du sol */
export function buildPuttHoles(holes, y = 0) {
  const turf = puttTurf();
  holes.forEach((H, k) => {
    const [cx, cz] = H.c;
    H.segs2 = [];
    const sh = new THREE.Shape();
    H.poly.forEach(([x, z], i) => (i ? sh.lineTo(x, -z) : sh.moveTo(x, -z)));
    sh.closePath();
    const gm = new THREE.Mesh(new THREE.ShapeGeometry(sh), turf);
    gm.rotation.x = -PI / 2;
    gm.position.set(cx, y + 0.03, cz);
    gm.receiveShadow = true;
    scene.add(gm);
    const wallM = M([0xd32f2f, 0x1565c0, 0xf9a825][k % 3], 0.5);
    const addSeg = (x0, z0, x1, z1, th = 0.08, vis = true) => {
      H.segs2.push([x0, z0, x1, z1, th]);
      if (!vis) return;
      const L = Math.hypot(x1 - x0, z1 - z0),
        w = box(L + th * 2, 0.2, th * 2, 0, cx + (x0 + x1) / 2, y + 0.03, cz + (z0 + z1) / 2, { mat: wallM });
      w.rotation.y = -Math.atan2(z1 - z0, x1 - x0);
      /* bordure = marche basse : on l'enjambe à pied, un véhicule monte par-dessus (au lieu de la traverser) ;
         une bordure en biais est découpée en petits morceaux pour suivre sa forme */
      if (!y) {
        const n = Math.max(1, Math.ceil((Math.abs((x1 - x0) * (z1 - z0)) / (L || 1) / 0.3) * 2)),
          r = th + 0.12;
        for (let i = 0; i < n; i++) {
          const ax = cx + x0 + ((x1 - x0) * i) / n,
            az = cz + z0 + ((z1 - z0) * i) / n,
            bx = cx + x0 + ((x1 - x0) * (i + 1)) / n,
            bz = cz + z0 + ((z1 - z0) * (i + 1)) / n;
          steps.push({
            x0: Math.min(ax, bx) - r,
            x1: Math.max(ax, bx) + r,
            z0: Math.min(az, bz) - r,
            z1: Math.max(az, bz) + r,
            h: 0.23,
          });
        }
      }
    };
    for (let i = 0; i < H.poly.length; i++) {
      const a = H.poly[i],
        b = H.poly[(i + 1) % H.poly.length];
      addSeg(a[0], a[1], b[0], b[1]);
    }
    (H.segs || []).forEach(s => addSeg(...s));
    (H.bump || []).forEach(([x, z, r]) => {
      const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 0.25, 20), M(0xffffff, 0.3));
      m.position.set(cx + x, y + 0.15, cz + z);
      m.castShadow = true;
      scene.add(m);
      const rg = new THREE.Mesh(new THREE.TorusGeometry(r, 0.04, 6, 20), M(0xe53935, 0.4));
      rg.rotation.x = PI / 2;
      rg.position.set(cx + x, y + 0.2, cz + z);
      scene.add(rg);
      if (!y) steps.push({ x0: cx + x - r, x1: cx + x + r, z0: cz + z - r, z1: cz + z + r, h: 0.27 });
    });
    const cup = new THREE.Mesh(new THREE.CircleGeometry(0.17, 20), M(0x0b0b0b, 0.9));
    cup.rotation.x = -PI / 2;
    cup.position.set(cx + H.cup[0], y + 0.035, cz + H.cup[1]);
    scene.add(cup);
    const pole = new THREE.Mesh(
      gc('fpole', () => new THREE.CylinderGeometry(0.015, 0.015, 1.2, 6)),
      M(0xeeeeee, 0.4),
    );
    pole.position.set(cx + H.cup[0], y + 0.63, cz + H.cup[1]);
    scene.add(pole);
    const fl = label(String(k + 1), '#e53935', '#fff', 0.4, 0.28);
    fl.position.set(cx + H.cup[0] + 0.21, y + 1.06, cz + H.cup[1]);
    box(0.6, 0.01, 0.5, 0xa5d6a7, cx + H.tee[0], y + 0.03, cz + H.tee[1], { shadow: false });
    const ex = Math.max(...H.poly.map(p => p[0])) + 0.9;
    const sg = label('TROU ' + (k + 1) + ' · PAR ' + H.par, '#1b5e20', '#fff', 1.6, 0.35);
    sg.position.set(cx + ex, y + 0.75, cz + H.tee[1]);
    sg.rotation.y = -0.6;
    const sp = box(0.06, 0.6, 0.06, 0x5d4037, cx + ex, y, cz + H.tee[1] - 0.05);
    if (!y) propSign([sg, sp], [sp], 0.03);
    if (H.mill) {
      const g = new THREE.Group();
      g.position.set(cx, y, cz - 0.25);
      scene.add(g);
      box(2.6, 1.6, 0.5, 0xfff8e1, 0, 0.03, 0, { parent: g });
      box(1.1, 0.5, 0.52, 0x111111, 0, 0.03, 0, { parent: g });
      const rf = new THREE.Mesh(new THREE.ConeGeometry(1.4, 1, 4), M(0x8d3b2b, 0.7));
      rf.rotation.y = PI / 4;
      rf.position.y = 2.1;
      g.add(rf);
      const bl = new THREE.Group();
      bl.position.set(0, 1.1, 0.32);
      for (let i = 0; i < 4; i++) {
        const b = new THREE.Mesh(new THREE.BoxGeometry(0.18, 1.05, 0.04), M(0x6d4c41, 0.6));
        b.position.y = 0.55;
        const p = new THREE.Group();
        p.rotation.z = (i * PI) / 2;
        p.add(b);
        bl.add(p);
      }
      g.add(bl);
      H.millG = bl;
      /* moulin solide (à pied et en véhicule) */
      if (!y) colliders.push({ x0: cx - 1.3, x1: cx + 1.3, z0: cz - 0.5, z1: cz });
      H.gate = [-0.55, 0.4, 0.55, 0.4, 0.08];
    }
    /* obstacles mobiles : [z, amplitude, vitesse, demi-largeur, phase] (mover: true = ancien réglage) */
    if (H.mover === true) H.mover = [[0, 0.8, 1.6, 0.45, 0]];
    H.moverMs = (H.mover || []).map(([mz, , , hw]) => box(hw * 2, 0.25, 0.3, 0xff7043, cx, y + 0.03, cz + mz));
    /* fosses de sable (la balle freine beaucoup) */
    (H.sand || []).forEach(([x0, z0, x1, z1]) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, z1 - z0), M(0xe8d39a, 1));
      m.rotation.x = -PI / 2;
      m.position.set(cx + (x0 + x1) / 2, y + 0.034, cz + (z0 + z1) / 2);
      m.receiveShadow = true;
      scene.add(m);
    });
    /* pentes : [x0, z0, x1, z1, ax, az] (la balle est poussée dans le sens des flèches) */
    (H.slope || []).forEach(([x0, z0, x1, z1, ax, az]) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, z1 - z0), M(0x5fb86a, 0.95));
      m.rotation.x = -PI / 2;
      m.position.set(cx + (x0 + x1) / 2, y + 0.034, cz + (z0 + z1) / 2);
      m.receiveShadow = true;
      scene.add(m);
      const tri = gc('gchev', () => {
          const sh = new THREE.Shape();
          sh.moveTo(0, 0.16);
          sh.lineTo(0.13, -0.08);
          sh.lineTo(-0.13, -0.08);
          sh.closePath();
          return new THREE.ShapeGeometry(sh);
        }),
        ang = Math.atan2(ax, az),
        nx = Math.max(1, Math.round((x1 - x0) / 0.8)),
        nz = Math.max(1, Math.round((z1 - z0) / 0.8));
      for (let i = 0; i < nx; i++)
        for (let j = 0; j < nz; j++) {
          const a = new THREE.Mesh(tri, M(0xf1f8e9, 0.8));
          a.rotation.set(-PI / 2, 0, ang + PI);
          a.position.set(cx + x0 + ((i + 0.5) * (x1 - x0)) / nx, y + 0.037, cz + z0 + ((j + 0.5) * (z1 - z0)) / nz);
          scene.add(a);
        }
    });
  });
}
export function startGolf(C) {
  C = C || { holes: HOLES, y: 0, fee: 5, end: [-28.6, -41.2, -PI / 2] };
  if (PV.money < C.fee) return toast('Il te faut ' + C.fee + ' $.');
  PV.money -= C.fee;
  golf.C = C;
  hud();
  endEmote();
  golf.on = true;
  golf.h = 0;
  golf.sc = [];
  if (!golf.bm) {
    golf.bm = new THREE.Mesh(new THREE.SphereGeometry(0.09, 16, 12), M(0xffffff, 0.3));
    golf.bm.castShadow = true;
    scene.add(golf.bm);
    golf.arrow = new THREE.Mesh(
      new THREE.BoxGeometry(0.06, 0.01, 1).translate(0, 0, 0.5),
      new THREE.MeshBasicMaterial({ color: 0xffeb3b, transparent: true, opacity: 0.8 }),
    );
    scene.add(golf.arrow);
    golf.putter = new THREE.Group();
    const sh = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.85, 6), M(0x9e9e9e, 0.3, 0.9));
    sh.position.y = -0.42;
    golf.putter.add(sh);
    const hd = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.05, 0.16), M(0x333333, 0.3, 0.8));
    hd.position.set(0, -0.86, 0.04);
    golf.putter.add(hd);
  }
  golf.bm.visible = golf.arrow.visible = true;
  PV.player.userData.arms[1].add(golf.putter);
  golf.putter.position.set(0, -0.6, 0.05);
  golf.putter.rotation.x = 0.5;
  golfHole(0);
  $('gbar').hidden = $('gscb').hidden = false;
  toast('Vise avec le joystick, frappe avec le bouton orange!');
}
export function golfHole(h) {
  const H = golf.C.holes[h];
  golf.h = h;
  golf.st = 0;
  golf.sunk = 0;
  golf.mov = false;
  golf.ball = { x: H.tee[0], z: H.tee[1], vx: 0, vz: 0 };
  golf.aim = Math.atan2(H.cup[0] - H.tee[0], H.cup[1] - H.tee[1]);
  PV.camYaw = golf.aim;
  hud();
}
export function endGolf(final) {
  golf.on = false;
  $('gbar').hidden = $('gscb').hidden = $('gcard').hidden = true;
  golf.bm.visible = golf.arrow.visible = false;
  if (golf.putter.parent) golf.putter.parent.remove(golf.putter);
  const { arms } = PV.player.userData;
  arms[0].rotation.set(0, 0, -0.08);
  arms[1].rotation.set(0, 0, 0.08);
  const E = golf.C.end;
  PV.player.position.set(E[0], golf.C.y, E[1]);
  PV.face = E[2];
  hud();
  if (final) {
    const HOLES = golf.C.holes,
      tot = golf.sc.reduce((a, b) => a + b, 0),
      par = HOLES.reduce((a, b) => a + b.par, 0),
      d = tot - par,
      rew = !golf.C.fee ? 0 : d < 0 ? 25 : d === 0 ? 12 : d <= 3 ? 5 : 0;
    PV.money += rew;
    hud();
    if (rew) kaching();
    panel(
      'Carte de pointage',
      '<div class="bj" style="background:#1b5e20">' +
        HOLES.map(
          (H, k) =>
            `<div><small>Trou ${k + 1} · par ${H.par}</small><b>${golf.sc[k]} coup${golf.sc[k] > 1 ? 's' : ''}</b></div>`,
        ).join('') +
        '</div><p class="gres">Total : ' +
        tot +
        ' (par ' +
        par +
        ') · ' +
        (d < 0 ? d + ' sous la normale!' : d === 0 ? 'à la normale' : '+' + d) +
        (rew ? ' · prix ' + rew + ' $' : '') +
        '</p>',
      () => {},
    );
    PV.menuPos = [PV.player.position.x, PV.player.position.z];
  }
}
/* pointage en cours (total des trous finis, écart à la normale) */
export function golfTotal() {
  const HS = golf.C.holes;
  let tot = 0,
    par = 0;
  golf.sc.forEach((v, k) => {
    if (v == null) return;
    tot += v;
    par += HS[k].par;
  });
  return { tot, d: tot - par };
}
const ecart = d => (d === 0 ? 'E' : d > 0 ? '+' + d : String(d));
/* petite carte de pointage (coin droit, ne cache pas le jeu) */
export function golfCard() {
  const c = $('gcard');
  if (!golf.on || c.hidden) return;
  const HS = golf.C.holes,
    { tot, d } = golfTotal();
  const row = (t, f) =>
    `<tr><th>${t}</th>` +
    HS.map((H, k) => `<td${k === golf.h && golf.sc[k] == null ? ' class="cur"' : ''}>${f(H, k)}</td>`).join('') +
    '</tr>';
  c.innerHTML =
    '<table>' +
    row('Trou', (H, k) => k + 1) +
    row('Par', H => H.par) +
    row('Coups', (H, k) => (golf.sc[k] != null ? golf.sc[k] : k === golf.h ? golf.st : '–')) +
    `</table><div class="tot">Total : ${tot} (${ecart(d)})</div>`;
}
export function golfShoot() {
  if (!golf.on || golf.mov || golf.sunk) return;
  const pw = 0.5 - 0.5 * Math.cos(PV.t * 2.6);
  /* plus de force au maximum (≈ 11 au lieu de 7,5), petits coups inchangés */
  const v = pw * 7.5 + pw * pw * 3.5;
  golf.ball.vx = Math.sin(golf.aim) * v;
  golf.ball.vz = Math.cos(golf.aim) * v;
  golf.mov = true;
  golf.st++;
  golf.swing = PV.t;
  noise(0.05, 1800, 0.4);
  hud();
}
export function golfCol(b, s, r, e) {
  const ex = s[2] - s[0],
    ez = s[3] - s[1],
    l2 = ex * ex + ez * ez || 1e-6;
  let u = ((b.x - s[0]) * ex + (b.z - s[1]) * ez) / l2;
  u = Math.max(0, Math.min(1, u));
  const px = s[0] + ex * u,
    pz = s[1] + ez * u;
  let dx = b.x - px,
    dz = b.z - pz;
  const d = Math.hypot(dx, dz),
    rr = r + s[4];
  if (d < rr) {
    if (d < 1e-6) {
      dx = -b.vx;
      dz = -b.vz;
      const l = Math.hypot(dx, dz) || 1;
      dx /= l;
      dz /= l;
    } else {
      dx /= d;
      dz /= d;
    }
    b.x = px + dx * rr;
    b.z = pz + dz * rr;
    const vn = b.vx * dx + b.vz * dz;
    if (vn < 0) {
      b.vx -= e * vn * dx;
      b.vz -= e * vn * dz;
      if (-vn > 0.6) tone(900 + Math.random() * 300, 0.05, 0, 'square', 0.03);
    }
  }
}
export function updateGolf(dt) {
  if (golf.mill) golf.mill.rotation.z += dt * 1.3;
  const moverX = (H, i) => {
    const [, amp, spd, , ph = 0] = H.mover[i];
    return Math.sin(PV.t * spd + ph) * amp;
  };
  for (const Hs of [HOLES, golf.C && golf.C.holes])
    if (Hs) for (const Hm of Hs) (Hm.moverMs || []).forEach((m, i) => (m.position.x = Hm.c[0] + moverX(Hm, i)));
  if (!golf.on) return;
  const H = golf.C.holes[golf.h],
    gy = golf.C.y,
    [cx, cz] = H.c,
    b = golf.ball,
    { arms } = PV.player.userData;
  if (golf.mov) {
    const n = 5;
    for (let i = 0; i < n; i++) {
      const h = dt / n;
      b.x += b.vx * h;
      b.z += b.vz * h;
      const segs = H.segs2.slice();
      if (H.gate) {
        const a = (((H.millG || golf.mill).rotation.z % (PI / 2)) + PI / 2) % (PI / 2);
        if (a < 0.35 || a > PI / 2 - 0.35) segs.push(H.gate);
      }
      (H.mover || []).forEach(([mz, , , hw], k) => {
        const mx = moverX(H, k);
        segs.push([mx - hw, mz, mx + hw, mz, 0.15]);
      });
      for (const [x0, z0, x1, z1, ax, az] of H.slope || [])
        if (b.x > x0 && b.x < x1 && b.z > z0 && b.z < z1) {
          b.vx += ax * h;
          b.vz += az * h;
        }
      for (const s of segs) golfCol(b, s, 0.09, 1.75);
      for (const [x, z, r] of H.bump || []) golfCol(b, [x, z, x, z, r], 0.09, 1.95);
      const dc = Math.hypot(b.x - H.cup[0], b.z - H.cup[1]),
        sp = Math.hypot(b.vx, b.vz);
      if (dc < 0.16 && sp < 4.2) {
        golf.mov = false;
        golf.sunk = PV.t;
        b.x = H.cup[0];
        b.z = H.cup[1];
        b.vx = b.vz = 0;
        tone(660, 0.15, 0, 'triangle', 0.08);
        tone(990, 0.25, 0.12, 'triangle', 0.08);
        break;
      } else if (dc < 0.4 && sp < 2.5) {
        b.vx += (H.cup[0] - b.x) * h * 4;
        b.vz += (H.cup[1] - b.z) * h * 4;
      }
    }
    const sp = Math.hypot(b.vx, b.vz);
    if (golf.mov) {
      const inSand = (H.sand || []).some(([x0, z0, x1, z1]) => b.x > x0 && b.x < x1 && b.z > z0 && b.z < z1),
        onSlope = (H.slope || []).some(([x0, z0, x1, z1]) => b.x > x0 && b.x < x1 && b.z > z0 && b.z < z1),
        k = Math.max(0, sp - dt * (inSand ? 4 : 0.55)) * Math.exp(-dt * (inSand ? 3 : 1.1));
      if (sp > 0) {
        b.vx *= k / sp;
        b.vz *= k / sp;
      }
      /* sur une pente, la balle continue de rouler (sauf coincée contre une bordure après 8 s) */
      if (k < 0.05 && (!onSlope || PV.t - golf.swing > 8)) {
        golf.mov = false;
        b.vx = b.vz = 0;
        if (golf.st >= 7) {
          golf.sc[golf.h] = 7;
          toast('Maximum de 7 coups atteint');
          nextHole();
        }
      }
    }
  }
  if (golf.sunk) {
    golf.bm.position.set(cx + b.x, gy + 0.12 - Math.min(0.2, (PV.t - golf.sunk) * 0.6), cz + b.z);
    if (PV.t - golf.sunk > 1.6 && golf.sc[golf.h] == null) {
      golf.sc[golf.h] = golf.st;
      const d = golf.st - H.par;
      toast(
        golf.st === 1
          ? "TROU D'UN COUP!"
          : d < 0
            ? 'Birdie! ' + golf.st + ' coups'
            : d === 0
              ? 'Par! ' + golf.st + ' coups'
              : golf.st + ' coups (+' + d + ')',
      );
      setTimeout(nextHole, 1200);
    }
  } else golf.bm.position.set(cx + b.x, gy + 0.12, cz + b.z);
  if (!golf.mov && !golf.sunk) {
    golf.aim -= (jx + ((keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0))) * dt * 1.6;
  }
  /* jauge cachée pendant que la balle roule et après qu'elle tombe (revient au coup/trou suivant) */
  const gh = golf.mov || !!golf.sunk;
  if ($('gbar').hidden !== gh) $('gbar').hidden = gh;
  const pw = 0.5 - 0.5 * Math.cos(PV.t * 2.6);
  $('gfill').style.width = (pw * 100).toFixed(0) + '%';
  golf.arrow.visible = !golf.mov && !golf.sunk;
  golf.arrow.position.set(cx + b.x, gy + 0.06, cz + b.z);
  golf.arrow.rotation.y = golf.aim;
  golf.arrow.scale.z = 0.4 + pw * 1.6;
  golf.arrow.material.color.setHSL(0.33 - pw * 0.33, 1, 0.5);
  if (!golf.mov) {
    const g = golf.aim - PI / 2;
    PV.player.position.set(cx + b.x - Math.sin(g) * 0.55, gy + 0.03, cz + b.z - Math.cos(g) * 0.55);
    PV.face = g;
  }
  PV.player.rotation.y = PV.face;
  walkAnim(PV.player, 0, 0);
  const sw = PV.t - golf.swing,
    s = sw < 0.45 ? Math.sin((sw / 0.45) * PI * 2) * (sw < 0.225 ? 1 : -0.6) : 0;
  arms[1].rotation.set(-0.45 + s * 0.6, 0, 0.08);
  arms[0].rotation.set(-0.45 + s * 0.6, 0, -0.08);
  PV.camYaw += angDiff(PV.camYaw, golf.aim) * Math.min(1, dt * 5);
}
export function nextHole() {
  if (!golf.on) return;
  if (golf.h < golf.C.holes.length - 1) golfHole(golf.h + 1);
  else endGolf(true);
}

export function init() {
  $('gscb').addEventListener('click', () => {
    $('gcard').hidden = !$('gcard').hidden;
    golfCard();
  });
  /* parcours de la plage : chaque trou a son élément (pente, sable, moulin, murets, mobiles, plots…) */
  HOLES = [
    /* 1. la colline : pente de côté au milieu, il faut viser en biais */
    {
      c: [-36, -34],
      par: 2,
      poly: rectP(-1.2, -4, 1.2, 4),
      tee: [0, 3.2],
      cup: [-0.5, -3.1],
      slope: [[-1.2, -1.2, 1.2, 1.2, 2.2, 0]],
    },
    /* 2. la plage : grande fosse de sable, un seul couloir étroit à gauche */
    {
      c: [-46, -34],
      par: 2,
      poly: rectP(-1.3, -4, 1.3, 4),
      tee: [0.6, 3.2],
      cup: [0.4, -3.2],
      sand: [[-0.55, -1.8, 1.3, 1.2]],
      bump: [[-0.9, -2.6, 0.22]],
    },
    /* 3. le coude : virage en L, sable dans le coin (pas de rebond facile) */
    {
      c: [-56, -34],
      par: 3,
      poly: [
        [-3, 4],
        [-0.6, 4],
        [-0.6, -1.6],
        [3, -1.6],
        [3, -4],
        [-3, -4],
      ],
      tee: [-1.8, 3.2],
      cup: [2.2, -2.8],
      sand: [[-3, -4, -1.6, -2.6]],
      bump: [[0.9, -2.8, 0.24]],
    },
    /* 4. le moulin */
    {
      c: [-56, -46],
      par: 3,
      poly: rectP(-1.3, -4.5, 1.3, 4.5),
      tee: [0, 3.7],
      cup: [0, -3.6],
      segs: [
        [-1.3, 0, -0.55, 0, 0.15],
        [0.55, 0, 1.3, 0, 0.15],
      ],
      mill: true,
    },
    /* 5. le zigzag : deux murets en chicane */
    {
      c: [-46, -46],
      par: 3,
      poly: rectP(-1.5, -5, 1.5, 5),
      tee: [-0.8, 4.2],
      cup: [0.8, -4.2],
      segs: [
        [-1.5, 1.5, 0.5, 1.5, 0.08],
        [1.5, -1.5, -0.5, -1.5, 0.08],
      ],
    },
    /* 6. la circulation : deux barres qui glissent, en sens contraire */
    {
      c: [-36, -46],
      par: 3,
      poly: rectP(-1.3, -4.5, 1.3, 4.5),
      tee: [0, 3.7],
      cup: [0, -3.7],
      mover: [
        [1.4, 0.75, 2.1, 0.45, 0],
        [-1.4, 0.75, 1.4, 0.45, PI],
      ],
    },
    /* 7. la montée : la fin monte vers le trou, un coup trop mou redescend */
    {
      c: [-36, -58],
      par: 3,
      poly: [
        [-1.2, 4.5],
        [1.2, 4.5],
        [2.6, 0.5],
        [0.6, -4.5],
        [-0.6, -4.5],
        [-2.6, 0.5],
      ],
      tee: [0, 3.8],
      cup: [0, -3.9],
      bump: [[0, 1.2, 0.35]],
      slope: [
        [-0.6, -4.5, 0.6, -3, 0, 2.4],
        [-1.2, -3, 1.2, -1.5, 0, 2.4],
      ],
    },
    /* 8. le flipper : quelques plots et une barre mobile devant le trou */
    {
      c: [-46, -58],
      par: 3,
      poly: rectP(-2, -4.5, 2, 4.5),
      tee: [0, 3.8],
      cup: [0.6, -3.7],
      bump: [
        [-1, 1.8, 0.24],
        [1, 1.8, 0.24],
        [0, 0.4, 0.24],
        [-1.2, -1.2, 0.24],
        [1.2, -1.2, 0.24],
      ],
      mover: [[-2.7, 1.1, 1.8, 0.5, 0]],
    },
    /* 9. le U : sable au fond du virage, muret devant le trou (entrée par la droite) */
    {
      c: [-56, -58],
      par: 4,
      poly: [
        [-3, 4.5],
        [-0.8, 4.5],
        [-0.8, -2],
        [0.8, -2],
        [0.8, 4.5],
        [3, 4.5],
        [3, -4.5],
        [-3, -4.5],
      ],
      tee: [-1.9, 3.8],
      cup: [1.9, 3.8],
      segs: [[0.8, 2.7, 2.35, 2.7, 0.08]],
      sand: [[-0.8, -4.5, 0.8, -3.3]],
      bump: [
        [-1.9, -0.6, 0.22],
        [1.9, -0.9, 0.22],
      ],
    },
  ];
  golf = {
    on: false,
    h: 0,
    sc: [],
    st: 0,
    ball: null,
    bm: null,
    arrow: null,
    putter: null,
    aim: PI,
    mov: false,
    sunk: 0,
    swing: -9,
    mill: null,
    C: null,
  };
}
