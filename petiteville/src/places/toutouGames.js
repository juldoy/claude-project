import * as THREE from 'three';
import { PV } from '../core/state.js';
import { kaching, noise, tone } from '../audio.js';
import { PI, scene } from '../core/engine.js';
import { M, box, colliders, label } from '../core/textures.js';
import { spots } from './city.js';
import { PARK, toutouItem } from './fantasia.js';
import { hold } from '../player/eat.js';
import { hud, toast } from '../ui/hud.js';

/* Nouveaux jeux pour gagner des toutous (demande de Jul, 30 déc. 2026), à droite (est) des jeux d'adresse de
   fantasia.js, face à l'allée z -22 : tir aux ballons (fléchettes), pêche aux canards (bassin rond), roue de fortune.
   Le lampadaire de l'allée (-130, -24.8) tombe entre les deux kiosques, devant le bassin. Animations dans
   updateToutouGames (boucle du jeu), rien au niveau du module. */
const KINDS = ['panda', 'ours', 'lapin', 'licorne', 'chat'],
  KN = { panda: 'panda', ours: 'ourson', lapin: 'lapin', licorne: 'licorne', chat: 'chat' };
const TG = { darts: null, ducks: null, wheel: null };

function win(how) {
  const k = KINDS[Math.floor(Math.random() * KINDS.length)];
  PARK.toutous++;
  hold('toutou_' + k);
  kaching();
  toast(
    how +
      ' Tu gagnes un toutou ' +
      KN[k] +
      '! (' +
      PARK.toutous +
      ' toutou' +
      (PARK.toutous > 1 ? 's' : '') +
      ' gagnés)',
  );
}
function pay() {
  if (PV.money < 1) {
    toast('Il te faut 1 $.');
    return false;
  }
  PV.money -= 1;
  hud();
  return true;
}
/* kiosque ouvert vers l'allée (+z) : comptoir, toit rayé, mur du fond, enseigne, toutous suspendus */
function booth(x, z, name, col, c2) {
  box(5, 1.1, 1.2, col, x, 0, z, { col: true });
  for (let k = 0; k < 6; k++)
    box(0.9, 0.22, 3.2, k % 2 ? c2 : 0xffffff, x - 2.25 + k * 0.9, 3.2, z - 1, { shadow: k === 0 });
  for (const dx of [-2.6, 2.6]) {
    box(0.15, 3.2, 0.15, 0xffffff, x + dx, 0, z + 0.5, { shadow: false });
    box(0.15, 3.2, 2.9, col, x + dx, 0, z - 0.95, { col: true, shadow: false });
  }
  box(5.3, 3.2, 0.15, col, x, 0, z - 2.4, { col: true });
  const l = label(name, '#' + col.toString(16).padStart(6, '0'), '#ffffff', 4.8, 0.6);
  l.position.set(x, 3.75, z + 0.62);
  for (let k = 0; k < 5; k++) {
    const tt = toutouItem(KINDS[(k + 2) % 5]);
    tt.scale.setScalar(2.6);
    tt.position.set(x - 2 + k, 2.92, z + 0.45);
    tt.rotation.y = (k - 2) * 0.2;
    scene.add(tt);
  }
}

/* ===== TIR AUX BALLONS : 3 fléchettes, crever les 3 ballons ===== */
function buildDartBooth(x, z) {
  booth(x, z, 'TIR AUX BALLONS', 0x00897b, 0xffca28);
  const board = box(4.4, 2, 0.1, 0xfff8e1, x, 0.9, z - 2.25, { shadow: false });
  board.receiveShadow = false;
  const cols = [0xe53935, 0x1e88e5, 0xfdd835, 0x43a047, 0x8e24aa, 0xfb8c00],
    geo = new THREE.SphereGeometry(0.17, 12, 10),
    balloons = [];
  for (let r = 0; r < 3; r++)
    for (let c = 0; c < 6; c++) {
      const b = new THREE.Mesh(geo, M(cols[(r * 2 + c) % 6], 0.35));
      b.scale.y = 1.2;
      b.position.set(x - 1.75 + c * 0.7, 1.3 + r * 0.6, z - 2.08);
      scene.add(b);
      balloons.push({ m: b, back: 0 });
    }
  const dart = new THREE.Group(),
    shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.22, 5), M(0xffd54f, 0.5));
  shaft.rotation.x = PI / 2;
  dart.add(shaft);
  const tip = new THREE.Mesh(new THREE.ConeGeometry(0.02, 0.07, 5), M(0x9e9e9e, 0.3, 0.8));
  tip.rotation.x = -PI / 2;
  tip.position.z = -0.14;
  dart.add(tip);
  const fl = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.005, 0.07), M(0xe53935, 0.6));
  fl.position.z = 0.1;
  dart.add(fl);
  dart.position.set(x, 1.4, z + 1);
  dart.visible = false;
  scene.add(dart);
  TG.darts = { x, z, balloons, dart, game: null };
  spots.push({
    x,
    z: z + 1.6,
    r: 1.8,
    where: -1,
    label: 'Tir aux ballons : 3 fléchettes (1 $)',
    act: () => {
      const D = TG.darts;
      if (D.game) return;
      if (!pay()) return;
      D.game = { n: 0, hit: 0, t0: PV.t, tgt: null, ok: false, from: PV.player.position.clone().setY(1.45) };
      toast('Crève les 3 ballons pour gagner!');
    },
  });
}
function updateDartBooth() {
  const D = TG.darts;
  for (const b of D.balloons)
    if (!b.m.visible && b.back && PV.t > b.back) {
      b.m.visible = true;
      b.back = 0;
      b.m.scale.set(0.3, 0.36, 0.3);
    } else if (b.m.visible && b.m.scale.x < 1) {
      b.m.scale.x = b.m.scale.z = Math.min(1, b.m.scale.x + 0.05);
      b.m.scale.y = b.m.scale.x * 1.2;
    }
  const G = D.game;
  if (!G) return;
  const u = (PV.t - G.t0) / 0.55;
  if (!G.tgt) {
    if (u < 0.3) return;
    const left = D.balloons.filter(b => b.m.visible);
    G.ok = left.length > 0 && Math.random() < 0.72;
    const pick = left.length ? left[Math.floor(Math.random() * left.length)] : D.balloons[0];
    G.bal = G.ok ? pick : null;
    G.tgt = G.ok
      ? pick.m.position.clone()
      : new THREE.Vector3(D.x - 2 + Math.random() * 4, 1 + Math.random() * 1.6, D.z - 2.15);
    if (!G.ok) G.tgt.x += (G.tgt.x > D.x ? 1 : -1) * 0.1;
    G.t0 = PV.t;
    D.dart.visible = true;
    tone(700, 0.08, 0, 'triangle', 0.05);
    return;
  }
  const v = Math.min(1, (PV.t - G.t0) / 0.45);
  D.dart.position.lerpVectors(G.from, G.tgt, v);
  D.dart.position.y += Math.sin(v * PI) * 0.25;
  D.dart.lookAt(G.tgt.x, G.tgt.y, G.tgt.z - 1);
  if (v < 1) return;
  if (G.ok) {
    G.bal.m.visible = false;
    G.bal.back = PV.t + 5;
    G.hit++;
    noise(0.12, 2500, 0.35);
  } else tone(180, 0.1, 0, 'square', 0.05);
  G.n++;
  G.tgt = null;
  G.t0 = PV.t + 0.25;
  if (G.n < 3) return;
  D.game = null;
  setTimeout(() => (D.dart.visible = false), 500);
  if (G.hit === 3) win('POP POP POP!');
  else toast(G.hit + ' ballon' + (G.hit > 1 ? 's' : '') + ' sur 3… presque!');
}

/* ===== PÊCHE AUX CANARDS : bassin rond, canards qui tournent, étoile sous le canard = toutou ===== */
function buildDuckPond(x, z) {
  const R = 1.45;
  const tub = new THREE.Mesh(new THREE.CylinderGeometry(R + 0.15, R + 0.2, 0.8, 28, 1, true), M(0xff7043, 0.6));
  tub.position.set(x, 0.4, z);
  tub.castShadow = true;
  scene.add(tub);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(R + 0.15, 0.08, 6, 28), M(0xffffff, 0.5));
  rim.rotation.x = PI / 2;
  rim.position.set(x, 0.8, z);
  scene.add(rim);
  const water = new THREE.Mesh(new THREE.CircleGeometry(R + 0.12, 28), M(0x29b6f6, 0.15, 0.1));
  water.rotation.x = -PI / 2;
  water.position.set(x, 0.66, z);
  scene.add(water);
  const isl = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.5, 0.75, 14), M(0xffffff, 0.6));
  isl.position.set(x, 0.38, z);
  scene.add(isl);
  colliders.push({ x0: x - R - 0.2, x1: x + R + 0.2, z0: z - R - 0.2, z1: z + R + 0.2, h: 0.8 });
  /* mât central : auvent rayé et enseigne */
  box(0.12, 3, 0.12, 0xffffff, x, 0.7, z, { shadow: false });
  const top = new THREE.Mesh(new THREE.ConeGeometry(1.9, 0.9, 12), M(0x29b6f6, 0.7));
  top.position.set(x, 3.9, z);
  top.castShadow = true;
  scene.add(top);
  for (let k = 0; k < 12; k += 2) {
    const s = new THREE.Mesh(
      new THREE.ConeGeometry(1.92, 0.9, 12, 1, true, (k / 12) * PI * 2, PI / 6),
      M(0xffffff, 0.7),
    );
    s.position.copy(top.position);
    scene.add(s);
  }
  const l = label('PÊCHE AUX CANARDS', '#0288d1', '#ffffff', 3.4, 0.5);
  l.position.set(x, 3.05, z + 0.2);
  for (let k = 0; k < 4; k++) {
    const tt = toutouItem(KINDS[k]);
    tt.scale.setScalar(2.6);
    const a = (k / 4) * PI * 2 + 0.4;
    tt.position.set(x + Math.cos(a) * 0.35, 0.95, z + Math.sin(a) * 0.35);
    tt.rotation.y = -a + PI / 2;
    scene.add(tt);
  }
  const body = new THREE.SphereGeometry(0.11, 10, 8),
    head = new THREE.SphereGeometry(0.07, 10, 8),
    beak = new THREE.ConeGeometry(0.03, 0.07, 6),
    ducks = [];
  for (let k = 0; k < 10; k++) {
    const d = new THREE.Group(),
      b = new THREE.Mesh(body, M(0xffeb3b, 0.4));
    b.scale.set(1, 0.8, 1.3);
    d.add(b);
    const h = new THREE.Mesh(head, M(0xffeb3b, 0.4));
    h.position.set(0, 0.11, 0.08);
    d.add(h);
    const bk = new THREE.Mesh(beak, M(0xff6f00, 0.5));
    bk.rotation.x = PI / 2;
    bk.position.set(0, 0.1, 0.17);
    d.add(bk);
    for (const s of [-1, 1]) {
      const e = new THREE.Mesh(new THREE.SphereGeometry(0.014, 6, 4), M(0x111111, 0.4));
      e.position.set(s * 0.04, 0.14, 0.13);
      d.add(e);
    }
    d.position.set(x + R * 0.72, 0.7, z);
    scene.add(d);
    ducks.push({ g: d, a: (k / 10) * PI * 2, bob: k });
  }
  const rod = new THREE.Group(),
    pole = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.02, 1.4, 5), M(0x8d6e63, 0.7));
  pole.position.y = 0.7;
  rod.add(pole);
  rod.visible = false;
  scene.add(rod);
  TG.ducks = { x, z, R, ducks, rod, game: null };
  spots.push({
    x,
    z: z + R + 0.9,
    r: 1.6,
    where: -1,
    label: 'Pêche aux canards (1 $)',
    act: () => {
      const D = TG.ducks;
      if (D.game) return;
      if (!pay()) return;
      /* le canard le plus proche du joueur */
      const P = PV.player.position;
      let best = D.ducks[0],
        bd = 1e9;
      for (const d of D.ducks) {
        const q = d.g.position.distanceToSquared(P);
        if (q < bd) {
          bd = q;
          best = d;
        }
      }
      D.game = { d: best, t0: PV.t, ok: Math.random() < 0.45 };
      tone(520, 0.12, 0, 'sine', 0.06);
    },
  });
}
function updateDuckPond(dt) {
  const D = TG.ducks,
    G = D.game;
  for (const d of D.ducks) {
    if (G && G.d === d) continue;
    d.a += dt * 0.35;
    d.g.position.set(
      D.x + Math.cos(d.a) * D.R * 0.72,
      0.7 + Math.sin(PV.t * 3 + d.bob) * 0.015,
      D.z + Math.sin(d.a) * D.R * 0.72,
    );
    d.g.rotation.set(0, -d.a + PI, Math.sin(PV.t * 2 + d.bob) * 0.08);
  }
  if (!G) return;
  const u = (PV.t - G.t0) / 2.2,
    g = G.d.g,
    P = PV.player.position;
  /* canne tenue au-dessus du bassin, le canard pêché monte et se retourne */
  D.rod.visible = true;
  const hx = P.x + (D.x - P.x) * 0.35,
    hz = P.z + (D.z - P.z) * 0.35;
  D.rod.position.set(hx, 1.1, hz);
  D.rod.lookAt(g.position.x, 1.1, g.position.z);
  D.rod.rotateX(0.9);
  const lift = u < 0.35 ? 0 : Math.min(1, (u - 0.35) / 0.3);
  g.position.y = 0.7 + lift * 0.6;
  g.rotation.x = lift > 0.99 && u > 0.7 ? PI : 0;
  if (u < 1) return;
  D.rod.visible = false;
  D.game = null;
  if (G.ok) win('Une étoile sous le canard!');
  else toast('Pas d’étoile sous ce canard… essaie encore!');
}

/* ===== ROUE DE FORTUNE : 8 cases, 3 « TOUTOU » ===== */
function buildFortuneWheel(x, z) {
  booth(x, z, 'ROUE DE FORTUNE', 0xd81b60, 0xffffff);
  const cv = document.createElement('canvas');
  cv.width = cv.height = 256;
  const c = cv.getContext('2d'),
    segs = ['TOUTOU', 'ZUT', 'ENCORE', 'TOUTOU', 'ZUT', 'ENCORE', 'TOUTOU', 'ZUT'],
    sc = ['#ffca28', '#5c6bc0', '#26a69a', '#ffca28', '#ef5350', '#26a69a', '#ffca28', '#8d6e63'];
  for (let k = 0; k < 8; k++) {
    c.fillStyle = sc[k];
    c.beginPath();
    c.moveTo(128, 128);
    c.arc(128, 128, 126, (k / 8) * PI * 2 - PI / 8 - PI / 2, ((k + 1) / 8) * PI * 2 - PI / 8 - PI / 2);
    c.fill();
    c.save();
    c.translate(128, 128);
    c.rotate((k / 8) * PI * 2 - PI / 2);
    c.fillStyle = sc[k] === '#ffca28' ? '#6a1b9a' : '#ffffff';
    c.font = 'bold 19px sans-serif';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText(segs[k], 72, 0);
    c.restore();
  }
  c.strokeStyle = '#ffffff';
  c.lineWidth = 6;
  c.beginPath();
  c.arc(128, 128, 124, 0, PI * 2);
  c.stroke();
  const tx = new THREE.CanvasTexture(cv);
  tx.encoding = THREE.sRGBEncoding;
  const wheel = new THREE.Mesh(
    new THREE.CircleGeometry(0.85, 32),
    new THREE.MeshStandardMaterial({ map: tx, roughness: 0.6 }),
  );
  wheel.position.set(x, 1.8, z - 2.3);
  scene.add(wheel);
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.08, 10), M(0xffd600, 0.3, 0.6));
  hub.rotation.x = PI / 2;
  hub.position.set(x, 1.8, z - 2.27);
  scene.add(hub);
  const ptr = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.25, 4), M(0xffffff, 0.4));
  ptr.rotation.z = PI;
  ptr.position.set(x, 2.72, z - 2.25);
  scene.add(ptr);
  /* ampoules autour de la roue (sans lampe : matériau seulement) */
  const bulb = new THREE.SphereGeometry(0.04, 6, 4);
  for (let k = 0; k < 16; k++) {
    const a = (k / 16) * PI * 2,
      b = new THREE.Mesh(bulb, M(0xfff59d, 0.3));
    b.position.set(x + Math.cos(a) * 0.93, 1.8 + Math.sin(a) * 0.93, z - 2.29);
    scene.add(b);
  }
  TG.wheel = { wheel, segs, game: null, ang: 0, tick: 0 };
  spots.push({
    x,
    z: z + 1.6,
    r: 1.8,
    where: -1,
    label: 'Roue de fortune (1 $)',
    act: () => {
      const W = TG.wheel;
      if (W.game) return;
      if (!pay()) return;
      /* résultat tiré d'avance, la roue s'arrête dessus : case k en haut quand rotation = k·45° */
      const k = Math.floor(Math.random() * 8),
        a0 = W.ang,
        a1 = Math.ceil(a0 / (PI * 2)) * PI * 2 + PI * 2 * 3 + (k / 8) * PI * 2 + (Math.random() - 0.5) * 0.5;
      W.game = { k, a0, a1, t0: PV.t, dur: 4 };
      toast('La roue tourne…');
    },
  });
}
function updateFortuneWheel() {
  const W = TG.wheel,
    G = W.game;
  if (!G) return;
  const u = Math.min(1, (PV.t - G.t0) / G.dur),
    e = 1 - Math.pow(1 - u, 3);
  W.ang = G.a0 + (G.a1 - G.a0) * e;
  W.wheel.rotation.z = W.ang;
  const t = Math.floor(W.ang / (PI / 4));
  if (t !== W.tick) {
    W.tick = t;
    tone(1200, 0.03, 0, 'square', 0.03);
  }
  if (u < 1) return;
  W.game = null;
  const s = W.segs[G.k];
  if (s === 'TOUTOU') win('TOUTOU!');
  else if (s === 'ENCORE') {
    toast('ENCORE : un tour gratuit!');
    PV.money += 1;
    hud();
  } else toast('Zut! La prochaine fois…');
}

export function buildToutouGames() {
  const cw = PV.curWhere;
  PV.curWhere = -1;
  buildDartBooth(-135.6, -28);
  buildDuckPond(-130, -29.6);
  buildFortuneWheel(-124.4, -28);
  const l = label('ENCORE PLUS DE JEUX!', '#6a1b9a', '#ffffff', 6, 0.7);
  l.position.set(-130, 5.3, -27.2);
  PV.curWhere = cw;
}
export function updateToutouGames(dt) {
  if (!TG.darts) return;
  const P = PV.player.position;
  if (PV.inside >= 0 || Math.abs(P.x + 130) > 60 || Math.abs(P.z + 28) > 60) return;
  updateDartBooth();
  updateDuckPond(dt);
  updateFortuneWheel();
}
