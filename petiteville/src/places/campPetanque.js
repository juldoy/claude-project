import * as THREE from 'three';
import { PV } from '../core/state.js';
import { noise, tone } from '../audio.js';
import { SKINS, gc, person } from '../characters.js';
import { PI, scene } from '../core/engine.js';
import { M, box, colliders, label, once } from '../core/textures.js';
import { npcs, spots } from './city.js';
import { setPose, standUp } from '../player/player.js';
import { toast } from '../ui/hud.js';
import { propSign } from '../world/props.js';

/* ---------- Pétanque du camping (bande centrale, entre le feu communautaire et le bloc sanitaire) ----------
   Partie contre Ginette, une campeuse. Même geste que le jeu de poches : glisser le doigt vers le bas pour doser,
   gauche/droite pour viser, relâcher pour lancer. Boules qui roulent et se frappent (carreau possible).
   Règle simplifiée : 3 boules chacun, l'équipe la plus loin du cochonnet rejoue ; partie en 7 points. */
export const PET = { s: null };
const PCX = -438.5 /* cercle de lancer */,
  PCZ = -72.5,
  PX1 = -422.6 /* bordure du fond */,
  PHW = 1.9 /* demi-largeur intérieure du terrain */,
  PR_B = 0.05 /* rayon d'une boule (un peu grossie pour être visible) */,
  PR_C = 0.03 /* cochonnet */,
  PMU = 1.7 /* freinage du gravier (m/s²) */,
  PWIN = 7;

export function buildPetanque() {
  /* terrain de gravier fin et bordure de madriers */
  const L = PX1 - PCX + 1.4,
    mx = (PCX - 1 + PX1) / 2;
  box(L, 0.03, PHW * 2, 0xc8b79a, mx, 0.015, PCZ, { shadow: false });
  for (const s of [-1, 1]) box(L + 0.2, 0.12, 0.1, 0x8d6e63, mx, 0, PCZ + s * (PHW + 0.05));
  box(0.1, 0.12, PHW * 2, 0x8d6e63, PX1 + 0.05, 0, PCZ);
  box(0.1, 0.12, PHW * 2, 0x8d6e63, PCX - 1, 0, PCZ);
  /* cercle de lancer */
  {
    const c = new THREE.Mesh(
      gc('petcircle', () => new THREE.RingGeometry(0.22, 0.26, 24).rotateX(-PI / 2)),
      once('petcircleM', () => new THREE.MeshBasicMaterial({ color: 0xffffff })),
    );
    c.position.set(PCX, 0.035, PCZ);
    scene.add(c);
  }
  /* pancarte */
  {
    const l = label('PÉTANQUE', '#2e5d34', '#ffffff', 1.8, 0.45);
    l.position.set(PCX - 1.6, 1.8, PCZ - 2.4);
    l.rotation.y = PI / 2;
    const p = box(0.1, 1.6, 0.1, 0x6d4c41, PCX - 1.62, 0, PCZ - 2.4);
    propSign([l, p], [p]);
  }
  /* boules : 3 argent (toi), 3 bronze striées (Ginette), cochonnet orange */
  const bg = gc('petboule', () => new THREE.SphereGeometry(PR_B, 14, 10));
  const mk = (geo, mat, x, z) => {
    const m = new THREE.Mesh(geo, mat);
    m.userData.petBall = 1;
    m.castShadow = true;
    m.position.set(x, 0.12 + PR_B, z);
    scene.add(m);
    return m;
  };
  const balls = [];
  for (let k = 0; k < 6; k++) {
    const me = k < 3;
    balls.push({
      m: mk(bg, me ? M(0xcfd8dc, 0.25, 0.9) : M(0x8d6e63, 0.35, 0.8), 0, 0),
      r: PR_B,
      w: 1,
      me,
      on: false,
      vx: 0,
      vz: 0,
    });
  }
  const coch = {
    m: mk(
      gc('petcoch', () => new THREE.SphereGeometry(PR_C, 10, 8)),
      M(0xff6f00, 0.6),
      0,
      0,
    ),
    r: PR_C,
    w: 0.3,
    coch: true,
    on: false,
    vx: 0,
    vz: 0,
  };
  /* boules rangées sur le madrier, à côté du cercle */
  const rest = () => {
    balls.forEach((b, k) => {
      b.on = false;
      b.vx = b.vz = 0;
      b.m.position.set(PCX - 1 + (k % 3) * 0.14, 0.12 + PR_B, PCZ + (b.me ? -1 : 1) * (PHW + 0.05));
    });
    coch.on = false;
    coch.m.position.set(PCX - 1, 0.12 + PR_C, PCZ);
  };
  /* Ginette, l'adversaire, debout à côté du cercle */
  const gi = person(0xec407a, 0x5b7fa6, SKINS[1], 0xd7ccc8, true, { top: 'hoodie' });
  gi.position.set(PCX - 0.4, 0, PCZ + 1.3);
  gi.rotation.y = PI / 2;
  scene.add(gi);
  npcs.push({ g: gi, mode: 'idle', home: [PCX - 0.4, PCZ + 1.3, PI / 2, 0], ph: 2 });
  colliders.push({ x0: PCX - 0.65, x1: PCX - 0.15, z0: PCZ + 1.05, z1: PCZ + 1.55 });
  /* aperçu : points de la trajectoire et anneau à l'arrêt prévu */
  const prev = new THREE.Group();
  prev.userData.petPrev = 1;
  const dots = [];
  for (let k = 0; k < 14; k++) {
    const d = new THREE.Mesh(
      gc('petdot', () => new THREE.SphereGeometry(0.05, 6, 4)),
      once('petdotM', () => new THREE.MeshBasicMaterial({ color: 0x1565c0 })),
    );
    /* placés sur le terrain dès le départ : la boîte du groupe (perf.js, mesurée une fois) doit couvrir le terrain */
    d.position.set(PCX + k, 0.3, PCZ + (k % 2 ? PHW : -PHW));
    prev.add(d);
    dots.push(d);
  }
  const ring = new THREE.Mesh(
    gc('petring', () => new THREE.RingGeometry(0.1, 0.17, 18).rotateX(-PI / 2)),
    once('petringM', () => new THREE.MeshBasicMaterial({ color: 0x76ff03 })),
  );
  ring.position.set(PX1, 0.04, PCZ);
  prev.add(ring);
  prev.visible = false;
  scene.add(prev);
  PET.s = {
    balls,
    coch,
    rest,
    gi,
    prev,
    dots,
    ring,
    aim: null,
    pad: null,
    hint: null,
    fly: null,
    turn: null,
    wait: 0,
    me: 0,
    her: 0,
    cam: new THREE.Vector3(),
    look: new THREE.Vector3(),
    tmp: new THREE.Vector3(),
  };
  rest();
  spots.push({ x: PCX - 0.2, z: PCZ - 0.6, r: 1.4, where: -1, label: 'Jouer à la pétanque', act: petStart });
  return [PCX - 3, PX1 + 1, PCZ - PHW - 1.5, PCZ + PHW + 1.5];
}

/* visée du doigt → distance visée (3 à 12 m) et décalage latéral au point visé */
const petAimToTarget = (f, a) => ({ D: 3 + f * 9, lat: a * 1.6 });
/* lancer : vol en cloche jusqu'à 72 % de la distance, puis roule le reste */
function petPlan(x0, z0, D, lat, hand) {
  const dx = PCX + D - x0,
    dz = PCZ + lat - z0,
    d = Math.hypot(dx, dz) || 1,
    ux = dx / d,
    uz = dz / d,
    fl = d * 0.72,
    roll = d - fl;
  return {
    x0,
    z0,
    y0: hand,
    x1: x0 + ux * fl,
    z1: z0 + uz * fl,
    v: Math.sqrt(2 * PMU * roll),
    ux,
    uz,
    sx: x0 + ux * d,
    sz: z0 + uz * d,
    h: 1.0 + d * 0.12,
  };
}
function petArc(P, t, out) {
  return out.set(P.x0 + (P.x1 - P.x0) * t, P.y0 + (PR_B - P.y0) * t + 4 * P.h * t * (1 - t), P.z0 + (P.z1 - P.z0) * t);
}
function petHint() {
  const S = PET.s;
  if (!S.hint) return;
  const left = S.balls.filter(b => b.me && !b.on).length;
  const who =
    S.turn === 'me'
      ? `À toi · ${left} boule${left > 1 ? 's' : ''}`
      : S.turn === 'her'
        ? 'Ginette joue…'
        : S.turn === 'coch'
          ? 'Le cochonnet…'
          : '…';
  const on = S.balls.filter(b => b.on);
  const best = on.length && S.coch.on ? on.reduce((a, b) => (petDist(b) < petDist(a) ? b : a)) : null;
  const lead = best && S.turn !== 'score' ? ` · Plus proche : ${best.me ? 'toi' : 'Ginette'}` : '';
  S.hint.style.top = innerHeight > innerWidth ? '104px' : '12px';
  S.hint.innerHTML =
    `<b>Toi ${S.me} – ${S.her} Ginette</b> · ${who}${lead}<br>` + 'Glisse vers le bas pour doser, relâche pour lancer';
}
function petPad() {
  const S = PET.s;
  if (S.pad) return S.pad;
  const pad = document.createElement('div');
  pad.id = 'petPad';
  pad.style.cssText = 'position:fixed;inset:0;z-index:3;touch-action:none;display:none';
  const h = document.createElement('div');
  h.style.cssText =
    'position:absolute;left:50%;top:104px;transform:translateX(-50%);background:rgba(20,50,30,.78);color:#fff;' +
    'padding:6px 12px;border-radius:12px;font:14px system-ui,sans-serif;text-align:center;pointer-events:none;max-width:92vw';
  pad.appendChild(h);
  document.body.appendChild(pad);
  const move = e => {
    const A = S.aim;
    if (!A || e.pointerId !== A.id) return;
    A.f = Math.max(0, Math.min(1, (e.clientY - A.y0) / (innerHeight * 0.5)));
    A.a = Math.max(-1, Math.min(1, -(e.clientX - A.x0) / (innerWidth * 0.3)));
  };
  pad.addEventListener('pointerdown', e => {
    if (S.turn !== 'me' || S.fly || S.aim || S.wait > 0) return;
    S.aim = { id: e.pointerId, x0: e.clientX, y0: e.clientY, f: 0, a: 0 };
    try {
      pad.setPointerCapture(e.pointerId);
    } catch (_) {}
  });
  pad.addEventListener('pointermove', move);
  pad.addEventListener('pointerup', e => {
    const A = S.aim;
    if (!A || e.pointerId !== A.id) return;
    move(e);
    S.aim = null;
    S.prev.visible = false;
    if (A.f > 0.04) {
      const T = petAimToTarget(A.f, A.a);
      petThrow(true, T.D + (Math.random() - 0.5) * 0.25, T.lat + (Math.random() - 0.5) * 0.12);
    }
  });
  pad.addEventListener('pointercancel', () => {
    S.aim = null;
    S.prev.visible = false;
  });
  S.pad = pad;
  S.hint = h;
  return pad;
}
function petJoy(on) {
  const j = document.getElementById('joy');
  if (j) j.style.visibility = on ? '' : 'hidden';
}
/* nouvelle mène : le cochonnet part tout seul entre 6 et 10 m */
function petMene() {
  const S = PET.s;
  S.rest();
  S.turn = 'coch';
  const P = petPlan(PCX + 0.3, PCZ, 6 + Math.random() * 4, (Math.random() - 0.5) * 1.2, 1.0);
  P.b = S.coch;
  P.t = 0;
  S.fly = P;
  petHint();
}
function petStart() {
  const S = PET.s;
  petPad().style.display = 'block';
  petJoy(false);
  S.me = S.her = 0;
  setPose('stand', PCX, PCZ - 0.6, PI / 2, 'petanque', [PCX - 0.2, PCZ - 0.9], 0);
  PV.pose.cam = true;
  PV.pose.joy = true;
  PV.pose.btn = () => ({ label: 'Quitter la partie', act: petEnd });
  PV.CAMFN = () => {
    /* au décompte : on va voir le cochonnet de près */
    if (S.turn === 'score' && S.coch.on) {
      const c = S.coch.m.position;
      return { p: S.cam.set(c.x - 1.6, 1.5, c.z - 0.9), l: S.look.set(c.x, 0, c.z) };
    }
    /* derrière le joueur, dans l'axe du terrain */
    return { p: S.cam.set(PCX - 2.2, 2.7, PCZ), l: S.look.set(PCX + 5, 0, PCZ) };
  };
  PV.snap = true;
  petMene();
}
function petEnd() {
  const S = PET.s;
  if (S.pad) S.pad.style.display = 'none';
  petJoy(true);
  S.aim = null;
  S.fly = null;
  S.turn = null;
  S.prev.visible = false;
  S.rest();
  if (PV.pose && PV.pose.extra === 'petanque') standUp();
}
function petThrow(me, D, lat) {
  const S = PET.s;
  const b = S.balls.find(b => b.me === me && !b.on);
  if (!b) return;
  const x0 = me ? PCX + 0.3 : PCX - 0.1,
    z0 = me ? PCZ - 0.3 : PCZ + 1.0;
  const P = petPlan(x0, z0, D, lat, 1.05);
  P.b = b;
  P.t = 0;
  S.fly = P;
  S.turn = 'fly';
  noise(0.08, 600, 0.08);
  if (me) PV.player.userData.arms[1].rotation.x = -1.9;
  petHint();
}
const petDist = b => Math.hypot(b.m.position.x - PET.s.coch.m.position.x, b.m.position.z - PET.s.coch.m.position.z);
/* qui joue : l'équipe qui n'a pas la boule la plus proche (ou celle à qui il reste des boules) */
function petNext() {
  const S = PET.s;
  const on = S.balls.filter(b => b.on);
  const leftMe = S.balls.some(b => b.me && !b.on),
    leftHer = S.balls.some(b => !b.me && !b.on);
  if (!leftMe && !leftHer) return petScore();
  let who;
  if (!on.length) who = 'me';
  else if (!leftMe) who = 'her';
  else if (!leftHer) who = 'me';
  else {
    const best = on.reduce((a, b) => (petDist(b) < petDist(a) ? b : a));
    who = best.me ? 'her' : 'me';
  }
  S.turn = who;
  if (who === 'her') S.wait = 1.1;
  petHint();
}
/* Ginette pointe près du cochonnet, ou tire ta boule si elle colle au cochonnet */
function petHer() {
  const S = PET.s;
  const c = S.coch.m.position;
  const mine = S.balls.filter(b => b.on && b.me).sort((a, b) => petDist(a) - petDist(b))[0];
  let tx = c.x + (Math.random() - 0.5) * 0.9,
    tz = c.z + (Math.random() - 0.5) * 0.7;
  if (mine && petDist(mine) < 0.35 && Math.random() < 0.4) {
    /* tir : vise ta boule et la dépasse pour la chasser */
    const p = mine.m.position,
      dx = p.x - (PCX - 0.1),
      dz = p.z - (PCZ + 1.0),
      d = Math.hypot(dx, dz);
    tx = p.x + (dx / d) * 0.8 + (Math.random() - 0.5) * 0.12;
    tz = p.z + (dz / d) * 0.8 + (Math.random() - 0.5) * 0.12;
  }
  /* petThrow vise à partir du centre du cercle : on corrige pour son point de départ */
  petThrow(false, tx - PCX, tz - PCZ);
}
function petScore() {
  const S = PET.s;
  const on = S.balls.filter(b => b.on).sort((a, b) => petDist(a) - petDist(b));
  S.turn = 'score';
  if (!on.length) return petMene();
  const win = on[0].me;
  let n = 0;
  for (const b of on) {
    if (b.me !== win) break;
    n++;
  }
  if (win) S.me += n;
  else S.her += n;
  tone(win ? 880 : 330, 0.15, 0, 'triangle', 0.1);
  if (S.me >= PWIN || S.her >= PWIN) {
    toast(S.me >= PWIN ? `Tu gagnes ${S.me} à ${S.her}! Bravo!` : `Ginette gagne ${S.her} à ${S.me}. Revanche?`);
    S.me = S.her = 0;
  } else toast(win ? `Tu marques ${n} point${n > 1 ? 's' : ''}!` : `Ginette marque ${n} point${n > 1 ? 's' : ''}.`);
  petHint();
  S.wait = 2.4;
}
/* roulement sur le gravier, chocs entre boules et contre les madriers */
function petRoll(dt) {
  const S = PET.s;
  const all = [...S.balls.filter(b => b.on), ...(S.coch.on ? [S.coch] : [])];
  let moving = false;
  for (const b of all) {
    const sp = Math.hypot(b.vx, b.vz);
    if (sp < 0.01) {
      b.vx = b.vz = 0;
      continue;
    }
    moving = true;
    const ns = Math.max(0, sp - PMU * dt) / sp;
    b.vx *= ns;
    b.vz *= ns;
    const p = b.m.position;
    p.x += b.vx * dt;
    p.z += b.vz * dt;
    b.m.rotation.z -= (b.vx * dt) / b.r;
    b.m.rotation.x += (b.vz * dt) / b.r;
    if (p.x > PX1 - b.r) {
      p.x = PX1 - b.r;
      b.vx = -Math.abs(b.vx) * 0.3;
    }
    if (p.x < PCX - 0.95 + b.r) {
      p.x = PCX - 0.95 + b.r;
      b.vx = Math.abs(b.vx) * 0.3;
    }
    if (Math.abs(p.z - PCZ) > PHW - b.r) {
      p.z = PCZ + Math.sign(p.z - PCZ) * (PHW - b.r);
      b.vz = -b.vz * 0.3;
    }
  }
  for (let i = 0; i < all.length; i++)
    for (let j = i + 1; j < all.length; j++) {
      const a = all[i],
        c = all[j],
        pa = a.m.position,
        pb = c.m.position,
        dx = pb.x - pa.x,
        dz = pb.z - pa.z,
        d = Math.hypot(dx, dz),
        rr = a.r + c.r;
      if (d >= rr || d < 1e-6) continue;
      const nx = dx / d,
        nz = dz / d;
      /* séparer, puis échange élastique selon la normale (masses a.w, c.w) */
      const ov = (rr - d) / 2;
      pa.x -= nx * ov;
      pa.z -= nz * ov;
      pb.x += nx * ov;
      pb.z += nz * ov;
      const rel = (a.vx - c.vx) * nx + (a.vz - c.vz) * nz;
      if (rel <= 0) continue;
      const k = (2 * rel * 0.9) / (a.w + c.w);
      a.vx -= k * c.w * nx;
      a.vz -= k * c.w * nz;
      c.vx += k * a.w * nx;
      c.vz += k * a.w * nz;
      moving = true;
      if (rel > 0.4) tone(1900 + Math.random() * 400, 0.05, 0, 'square', Math.min(0.12, rel * 0.05));
    }
  return moving;
}
export function updatePetanque(dt) {
  const S = PET.s;
  if (!S) return;
  const on = PV.pose && PV.pose.extra === 'petanque';
  if (!on) {
    if (S.turn) petEnd();
    return;
  }
  /* aperçu pendant qu'on dose */
  const A = S.aim;
  if (A && A.f > 0.04) {
    const T = petAimToTarget(A.f, A.a),
      P = petPlan(PCX + 0.3, PCZ - 0.3, T.D, T.lat, 1.05);
    S.dots.forEach((d, k) => petArc(P, (k + 1) / (S.dots.length + 1), d.position));
    S.ring.position.set(Math.min(PX1 - PR_B, P.sx), 0.04, Math.max(PCZ - PHW, Math.min(PCZ + PHW, P.sz)));
    S.prev.visible = true;
    PV.player.userData.arms[1].rotation.x = 0.3 + A.f * 0.7;
  } else S.prev.visible = false;
  const F = S.fly;
  if (F) {
    F.t += dt / (0.7 + Math.hypot(F.x1 - F.x0, F.z1 - F.z0) * 0.05);
    const t = Math.min(1, F.t);
    petArc(F, t, F.b.m.position);
    if (t >= 1) {
      F.b.on = true;
      F.b.vx = F.ux * F.v;
      F.b.vz = F.uz * F.v;
      F.b.m.position.y = F.b.r + 0.03;
      noise(0.07, 300, 0.12);
      S.fly = null;
      PV.player.userData.arms[1].rotation.x = 0;
    }
    return;
  }
  const moving = petRoll(dt);
  if (moving) return;
  if (S.wait > 0) {
    S.wait -= dt;
    if (S.wait <= 0) {
      if (S.turn === 'her') petHer();
      else if (S.turn === 'score') petMene();
    }
    return;
  }
  if (S.turn === 'coch' || S.turn === 'fly') petNext();
}
