import * as THREE from 'three';
import { PV } from '../core/state.js';
import { tone } from '../audio.js';
import { PI, scene } from '../core/engine.js';
import { M, box, label } from '../core/textures.js';
import { spots } from './city.js';
import { setPose, standUp } from '../player/player.js';
import { hud, toast } from '../ui/hud.js';

/* Pince à toutous pilotée (Fantasia, jeux d'adresse) : on paie 1 $, on déplace la pince au joystick
   pendant 20 s, puis on la descend. Probabilités réalistes, sans tirage caché à l'avance :
   - il faut être centré sur un toutou du dessus (au-delà de ~22 cm du centre : raté) ;
   - comme les vraies machines, la pince serre fort seulement de temps en temps (≈ 1 essai sur 5) ;
     sinon elle serre mou et lâche presque toujours le toutou en montant ou en revenant ;
   - un toutou qui tombe dans la trappe en glissant compte quand même.
   Résultat : ≈ 1 chance sur 4 pour un essai parfaitement centré, ≈ 1 sur 10 pour un essai moyen. */

const AIM_S = 20,
  CTOP = 2.72,
  FLOOR = 0.9,
  HALF = 0.92,
  SPD = 0.55,
  STRONG = 0.2;
let C = null,
  _cp = null,
  _cl = null;

export function buildClaw(cx, cz, kinds, toutouItem, win) {
  _cp = new THREE.Vector3();
  _cl = new THREE.Vector3();
  box(2.4, 0.9, 2.4, 0x8e24aa, cx, 0, cz, { col: true });
  const gl = new THREE.Mesh(
    new THREE.BoxGeometry(2.3, 2, 2.3),
    new THREE.MeshStandardMaterial({ color: 0xe1f5fe, transparent: true, opacity: 0.18, depthWrite: false }),
  );
  gl.position.set(cx, 1.9, cz);
  scene.add(gl);
  box(2.5, 0.4, 2.5, 0x8e24aa, cx, 2.9, cz);
  /* trappe (coin avant gauche) : parois transparentes + porte de récupération sur la façade */
  const hx = cx - 0.78,
    hz = cz + 0.78;
  const chute = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.35,
    depthWrite: false,
  });
  for (const [w, d, x, z] of [
    [0.56, 0.02, hx, hz - 0.28],
    [0.02, 0.56, hx + 0.28, hz],
  ]) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, 0.3, d), chute);
    m.position.set(x, FLOOR + 0.15, z);
    scene.add(m);
  }
  box(0.54, 0.02, 0.54, 0x212121, hx, FLOOR, hz, { shadow: false });
  box(0.5, 0.32, 0.04, 0x212121, hx, 0.3, cz + 1.21, { shadow: false });
  /* manette et bouton sur la façade */
  box(0.5, 0.06, 0.2, 0x6a1b9a, cx + 0.35, 0.86, cz + 1.25, { shadow: false });
  box(0.03, 0.14, 0.03, 0x212121, cx + 0.25, 0.92, cz + 1.25, { shadow: false });
  box(0.07, 0.03, 0.07, 0xe53935, cx + 0.5, 0.92, cz + 1.25, { shadow: false });
  /* portique : barre qui suit la pince en profondeur */
  const bar = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.04, 0.06), M(0x9e9e9e, 0.3, 0.8));
  scene.add(bar);
  const cable = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 1, 4), M(0x757575, 0.3, 0.8));
  scene.add(cable);
  /* pince : moyeu + 3 griffes articulées */
  const claw = new THREE.Group();
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.09, 0.12, 10), M(0xb0bec5, 0.3, 0.8));
  claw.add(hub);
  const hinges = [];
  for (let k = 0; k < 3; k++) {
    const arm = new THREE.Group();
    arm.rotation.y = (k / 3) * PI * 2;
    const hg = new THREE.Group();
    hg.position.set(0.07, -0.05, 0);
    const prong = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.3, 0.025), M(0xcfd8dc, 0.3, 0.8));
    prong.position.y = -0.15;
    const tip = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.025, 0.025), M(0xcfd8dc, 0.3, 0.8));
    tip.position.set(-0.025, -0.3, 0);
    hg.add(prong, tip);
    arm.add(hg);
    claw.add(arm);
    hinges.push(hg);
  }
  scene.add(claw);
  /* repère au sol de la pince (petite ombre) */
  const dot = new THREE.Mesh(
    new THREE.CircleGeometry(0.09, 16),
    new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.3, depthWrite: false }),
  );
  dot.rotation.x = -PI / 2;
  scene.add(dot);
  const l = label('PINCE À TOUTOUS (1 $)', '#8e24aa', '#ffffff', 2.6, 0.45);
  l.position.set(cx, 3.4, cz + 1.27);

  C = {
    cx,
    cz,
    hx,
    hz,
    kinds,
    toutouItem,
    win,
    claw,
    hinges,
    cable,
    bar,
    dot,
    sign: l,
    T: [],
    st: 0,
    t: 0,
    open: 0.15,
  };
  C.x = hx;
  C.z = hz;
  C.y = CTOP;
  for (let k = 0; k < 16; k++) addToutou(kinds[k % kinds.length], k);
  place();
  const sp = {
    x: cx,
    z: cz + 1.9,
    r: 1.5,
    where: -1,
    label: 'Pince à toutous (1 $)',
    act: () => play(),
  };
  spots.push(sp);
  /* crochets de test (inactifs en jeu) */
  if (window.__PV_TEST) {
    window.__clawC = () => C;
    window.__clawT = () => C.T.filter(t => !t.fall).map(t => ({ x: t.m.position.x, z: t.m.position.z }));
  }
}

function inChute(x, z) {
  return x < C.hx + 0.3 && z > C.hz - 0.3;
}
function restY(t, x, z) {
  /* posé sur le fond, ou sur un toutou en dessous */
  let y = FLOOR + 0.19;
  for (const o of C.T)
    if (o !== t && !o.fall && o !== C.held && Math.hypot(o.m.position.x - x, o.m.position.z - z) < 0.3)
      y = Math.max(y, o.m.position.y + 0.24);
  return Math.min(y, FLOOR + 0.67);
}
function addToutou(kind, k) {
  const m = C.toutouItem(kind);
  m.scale.setScalar(3);
  let x, z;
  for (let n = 0; n < 30; n++) {
    x = C.cx - HALF + 0.15 + Math.random() * (HALF * 2 - 0.3);
    z = C.cz - HALF + 0.15 + Math.random() * (HALF * 2 - 0.3);
    if (!inChute(x, z)) break;
  }
  if (inChute(x, z)) x = C.cx + 0.4;
  const t = { m, kind };
  m.position.set(x, 0, z);
  m.position.y = restY(t, x, z);
  m.rotation.y = k * 1.7 + Math.random();
  scene.add(m);
  C.T.push(t);
  return t;
}

function place() {
  const { claw, cable, bar, dot } = C;
  claw.position.set(C.x, C.y, C.z);
  const len = CTOP + 0.1 - C.y + 0.06;
  cable.scale.y = Math.max(0.01, len);
  cable.position.set(C.x, C.y + 0.06 + len / 2, C.z);
  bar.position.set(C.cx, CTOP + 0.12, C.z);
  dot.position.set(C.x, restY(null, C.x, C.z) + 0.2, C.z);
  dot.visible = C.st === 1;
  /* enseigne cachée pendant la partie : elle masquait la pince en vue de face */
  C.sign.visible = !C.st;
  for (const h of C.hinges) h.rotation.z = C.open;
}

function clawCam() {
  /* écran en portrait (iPhone) : reculer pour voir toute la vitrine */
  const k = Math.min(1.6, Math.max(1, 0.9 / Math.max(0.3, innerWidth / innerHeight)));
  return { p: _cp.set(C.cx - 0.15, 2.55 + 0.3 * k, C.cz + 2.95 * k), l: _cl.set(C.cx - 0.1, 1.55, C.cz - 0.1) };
}
function clawBtn() {
  if (C.st === 1) return { label: 'DESCENDRE LA PINCE! · ' + Math.ceil(AIM_S - C.t) + ' s', act: drop };
  return { label: '…', act: () => {} };
}

function play() {
  if (C.st) return;
  if (PV.money < 1) return toast('Il te faut 1 $.');
  PV.money -= 1;
  hud();
  setPose('stand', C.cx + 0.55, C.cz + 1.6, PI, 'claw', [C.cx, C.cz + 2], 0);
  Object.assign(PV.pose, { joy: true, cam: true, btn: clawBtn });
  PV.CAMFN = clawCam;
  PV.snap = true;
  C.st = 1;
  C.t = 0;
  C.open = 0.15;
  tone(500, 0.3, 0, 'square', 0.04);
  toast('Joystick : placer la pince. Vise le centre d’un toutou!');
}

function drop() {
  if (C.st !== 1) return;
  C.st = 2;
  C.t = 0;
  C.open = 0.6;
  /* la pince s'arrête sur le toutou le plus haut sous elle, sinon au fond */
  let y = FLOOR + 0.42;
  for (const t of C.T)
    if (!t.fall && Math.hypot(t.m.position.x - C.x, t.m.position.z - C.z) < 0.3) y = Math.max(y, t.m.position.y + 0.26);
  C.yStop = y;
  tone(300, 0.5, 0, 'sawtooth', 0.03);
}

function grab() {
  /* toutou saisi = le plus centré parmi ceux du dessus, à moins de 22 cm */
  let best = null,
    bd = 0.22;
  for (const t of C.T) {
    if (t.fall) continue;
    const d = Math.hypot(t.m.position.x - C.x, t.m.position.z - C.z);
    if (d < bd && t.m.position.y + 0.26 >= C.yStop - 0.08) {
      best = t;
      bd = d;
    }
  }
  C.held = null;
  if (!best) {
    let near = null,
      nd = 1e9;
    for (const t of C.T) {
      const d = Math.hypot(t.m.position.x - C.x, t.m.position.z - C.z);
      if (d < nd) {
        nd = d;
        near = t;
      }
    }
    C.miss = near ? missHint(near.m.position.x - C.x, near.m.position.z - C.z) : 'La pince n’a rien attrapé.';
    return;
  }
  const q = 1 - bd / 0.22,
    strong = Math.random() < STRONG;
  C.held = best;
  C.strong = strong;
  C.off = [best.m.position.x - C.x, best.m.position.z - C.z];
  /* tenir en montant, puis tenir pendant le retour vers la trappe */
  C.holdUp = Math.random() < (strong ? 0.92 * Math.pow(q, 0.6) : 0.25 * q * q);
  C.holdCarry = Math.random() < (strong ? 0.9 : 0.4);
  C.slipAt = 0.15 + Math.random() * 0.75;
  if (strong) tone(180, 0.25, 0, 'square', 0.05);
}
function missHint(dx, dz) {
  const h = Math.abs(dx) > Math.abs(dz) ? (dx > 0 ? 'à gauche' : 'à droite') : dz > 0 ? 'au fond' : 'en avant';
  return 'Raté! La pince était trop ' + h + ' du toutou.';
}
function slip() {
  const t = C.held;
  C.held = null;
  t.fall = true;
  t.vy = 0;
  tone(220, 0.2, 0, 'triangle', 0.04);
}

function finish(msg) {
  C.st = 0;
  C.dot.visible = false;
  if (PV.pose && PV.pose.extra === 'claw') {
    const held = PV.eat;
    PV.eat = null;
    standUp();
    PV.eat = held;
  }
  if (PV.CAMFN === clawCam) {
    PV.CAMFN = null;
    PV.camYaw = PV.face;
  }
  if (msg) toast(msg);
}

function moveTo(x, z, y, dt, sp) {
  const dx = x - C.x,
    dz = z - C.z,
    dy = y - C.y,
    d = Math.hypot(dx, dz, dy),
    s = Math.min(d, sp * dt);
  if (d > 1e-4) {
    C.x += (dx / d) * s;
    C.z += (dz / d) * s;
    C.y += (dy / d) * s;
  }
  return d - s < 1e-3;
}

export function updateClaw(dt, near) {
  if (!C) return;
  /* toutous qui tombent (lâchés par la pince) */
  for (const t of C.T) {
    if (!t.fall) continue;
    const p = t.m.position;
    t.vy -= 9.8 * dt;
    p.y += t.vy * dt;
    const ch = inChute(p.x, p.z);
    const ry = ch ? 0.2 : restY(t, p.x, p.z);
    if (p.y <= ry) {
      p.y = ry;
      t.fall = false;
      if (ch) prize(t);
    }
  }
  if (!C.st) return;
  if (!near || PV.driving || !PV.pose || PV.pose.extra !== 'claw') {
    if (C.held) slip();
    C.st = 0;
    C.x = C.hx;
    C.z = C.hz;
    C.y = CTOP;
    C.open = 0.15;
    finish();
    place();
    return;
  }
  C.t += dt;
  const { arms } = PV.player.userData;
  arms[1].rotation.set(-0.75, 0, 0.1);
  if (C.st === 1) {
    C.x = Math.max(C.cx - HALF, Math.min(C.cx + HALF, C.x + (PV.JOYX || 0) * SPD * dt));
    C.z = Math.max(C.cz - HALF, Math.min(C.cz + HALF, C.z + (PV.JOYY || 0) * SPD * dt));
    if (C.t >= AIM_S) drop();
  } else if (C.st === 2) {
    if (moveTo(C.x, C.z, C.yStop, dt, 0.6)) {
      C.st = 3;
      C.t = 0;
    }
  } else if (C.st === 3) {
    C.open = 0.6 - Math.min(1, C.t / 0.6) * 0.5;
    if (C.t >= 0.7) {
      grab();
      C.st = 4;
      C.t = 0;
      C.y0 = C.y;
      if (C.held) C.open = 0.22;
    }
  } else if (C.st === 4) {
    const done = moveTo(C.x, C.z, CTOP, dt, 0.55);
    if (C.held && !C.holdUp && (C.y - C.y0) / (CTOP - C.y0) >= C.slipAt) slip();
    if (done) {
      C.st = 5;
      C.t = 0;
      C.d0 = Math.hypot(C.x - C.hx, C.z - C.hz);
    }
  } else if (C.st === 5) {
    const done = moveTo(C.hx, C.hz, CTOP, dt, 0.5);
    const u = C.d0 > 0.01 ? 1 - Math.hypot(C.x - C.hx, C.z - C.hz) / C.d0 : 1;
    if (C.held && !C.holdCarry && u >= C.slipAt) slip();
    if (done) {
      C.st = 6;
      C.t = 0;
      C.open = 0.6;
      if (C.held) slip();
    }
  } else if (C.st === 6) {
    if (C.t > 0.4) C.open = 0.15;
    const busy = C.T.some(t => t.fall);
    if (C.t > 1.6 && !busy) {
      const won = C.won;
      C.won = false;
      finish(
        won
          ? null
          : C.miss
            ? C.miss
            : C.strong
              ? 'Elle serrait fort… mais le toutou a glissé! Presque!'
              : 'La pince serrait mou : le toutou a glissé. C’est ça, les machines à pince!',
      );
      C.miss = null;
      C.strong = false;
    }
  }
  if (C.held) {
    const k = C.held.m.position;
    k.set(C.x + C.off[0] * 0.5, C.y - 0.26, C.z + C.off[1] * 0.5);
  }
  place();
}

function prize(t) {
  scene.remove(t.m);
  C.T.splice(C.T.indexOf(t), 1);
  C.won = true;
  const kind = t.kind;
  setTimeout(() => {
    /* finir la partie avant de donner le toutou (se relever lâche les objets tenus) */
    if (C.st && C.st !== 1) finish();
    C.win(kind);
  }, 400);
  setTimeout(() => addToutou(C.kinds[Math.floor(Math.random() * C.kinds.length)], C.T.length), 3000);
}
