import * as THREE from 'three';
import { PV } from '../core/state.js';
import { $, PI, scene } from '../core/engine.js';
import { gc } from '../characters.js';
import { indoorPeople, indoorShove } from '../npcs/indoor.js';
import { M, box, chrome, colliders, emit, label } from '../core/textures.js';
import { kaching, noise, tone } from '../audio.js';
import { blocked } from '../physics.js';
import { setPose, standUp } from '../player/player.js';
import { hud, toast } from '../ui/hud.js';
import { spots } from './city.js';
import { crLookCam } from './cruise.js';
import { crPick } from './cruiseDecks.js';
import { bagTex, drawUsineBoard, usine } from './industrie.js';

/* ---------- Boulangerie St-Méthode : panneau de contrôle, chariot élévateur, tâches animées ---------- */
export const BAK = {
  ox: 0,
  oz: 0,
  temp: 230,
  recipe: 0,
  alarm: false,
  order: null,
  orderT: 0,
  tasks: 0,
  sent: 0,
  press: null,
  pressT: -9,
  btns: {},
  leds: [],
  beacons: [],
  scr: null,
  scrCv: null,
  fork: null,
  pal: null,
  spot: null,
  task: null,
  tools: {},
  ball: null,
  stream: null,
  extra: [],
  mats: null,
  bumpT: 0,
  beepT: 0,
  cam: null,
  dockLt: null,
  menuX: 0,
};
/* recettes : couleur de la pâte, de la croûte, proportions du pain */
export const RECIPES = [
  { n: 'Pain blanc', dough: 0xf3e0b5, baked: 0xb5651d, sc: [1, 1, 1] },
  { n: 'Blé entier', dough: 0xd6b07e, baked: 0x7b4a22, sc: [1, 1.05, 1] },
  { n: 'Pain aux raisins', dough: 0xe8cfa0, baked: 0x9c5a2c, sc: [0.9, 1.15, 1] },
  { n: 'Brioche dorée', dough: 0xf7dca0, baked: 0xd08a2a, sc: [0.8, 1.35, 1.1] },
  { n: 'Baguette', dough: 0xf0dcae, baked: 0xc27a32, sc: [1.9, 0.7, 0.6] },
];
/* tâches où le joueur participe : position (repère de l'usine), orientation, durée */
export const BAK_TASKS = {
  farine: { x: -17.6, z: -6.1, dur: 4, n: 'Verser la farine dans le pétrin' },
  faconner: { x: -5.5, z: -4.3, dur: 4, n: 'Façonner un pain à la main' },
  dorure: { x: 11, z: -0.6, dur: 4, n: 'Badigeonner les pains (dorure)' },
  ensacher: { x: 8, z: 5.45, dur: 3.5, n: 'Fermer les sacs de pain' },
  qualite: { x: -1, z: -5.6, dur: 3, n: 'Inspecter la qualité' },
};

/* couleurs de la pâte et de la croûte selon la recette et la température du four */
export function bakeColors(mat) {
  const R = RECIPES[BAK.recipe],
    k = (BAK.temp - 230) / 30,
    c = new THREE.Color(R.baked);
  if (k < 0) c.lerp(new THREE.Color(0xe8c48a), -k * 0.6);
  else c.lerp(new THREE.Color(0x3e2210), k * 0.65);
  mat.baked.color.copy(c);
  mat.dough.color.setHex(R.dough);
  mat.raw.color.setHex(R.dough).multiplyScalar(0.96);
}
export function recipeScale() {
  return RECIPES[BAK.recipe].sc;
}
function refresh() {
  if (usine.mat) bakeColors(usine.mat);
  drawUsineBoard();
}
function press(k) {
  BAK.press = k;
  BAK.pressT = PV.t;
  tone(k === 'stop' || k === 'urg' ? 420 : 900, 0.08, 0, 'square', 0.05);
}

/* ---------- panneau de contrôle ---------- */
function consoleGo() {
  const { ox, oz } = BAK;
  setPose('stand', ox - 6, oz + 10.55, PI, 'uconsole', [ox - 6, oz + 11]);
  PV.pose.btn = () => ({ label: 'Options du panneau', act: consoleMenu });
  BAK.menuX = 0;
  PV.camYaw = PI;
  /* vue de l'opérateur : par-dessus le pupitre, vers la ligne et le grand tableau du fond */
  crLookCam(new THREE.Vector3(ox - 5, 3.2, oz + 12.6), new THREE.Vector3(ox - 0.5, 3.9, oz - 11.6));
  consoleMenu();
}
export function consoleMenu() {
  const U = usine,
    R = RECIPES[BAK.recipe],
    O = BAK.order,
    again = fn => () => {
      fn();
      refresh();
      consoleMenu();
    };
  const opts = [];
  if (BAK.alarm)
    opts.push([
      '✅ Réarmer la ligne',
      again(() => {
        press('start');
        BAK.alarm = false;
        toast('Arrêt d’urgence réarmé. Appuie sur Démarrer.');
      }),
    ]);
  else
    opts.push([
      U.on ? '⏸ Arrêter la ligne' : '▶ Démarrer la ligne',
      again(() => {
        U.on = !U.on;
        press(U.on ? 'start' : 'stop');
        toast(U.on ? 'La ligne de production redémarre!' : 'Ligne de production arrêtée.');
      }),
    ]);
  opts.push(
    [
      '⏩ Cadence plus vite',
      again(() => {
        press('lever');
        U.speed = Math.min(2.4, +(U.speed + 0.3).toFixed(1));
      }),
    ],
    [
      '⏪ Cadence plus lente',
      again(() => {
        press('lever');
        U.speed = Math.max(0.6, +(U.speed - 0.3).toFixed(1));
      }),
    ],
    [
      '🔥 Four plus chaud',
      again(() => {
        press('knob');
        BAK.temp = Math.min(260, BAK.temp + 15);
        if (BAK.temp >= 260) toast('Attention : à 260 °C, les pains sortent très foncés!');
      }),
    ],
    [
      '❄️ Four moins chaud',
      again(() => {
        press('knob');
        BAK.temp = Math.max(200, BAK.temp - 15);
        if (BAK.temp <= 200) toast('À 200 °C, les pains sortent pâles.');
      }),
    ],
    ['🍞 Recette : ' + R.n, () => recipeMenu()],
    [
      O ? '📦 Commande en cours (' + Math.max(0, U.count - O.start) + '/' + O.need + ')' : '📦 Lancer une commande',
      again(() => {
        press('order');
        if (BAK.order) return toast('Une commande est déjà en cours!');
        const need = [18, 24, 30][Math.floor(Math.random() * 3)];
        BAK.order = {
          need,
          start: U.count,
          t0: PV.t,
          dur: 150,
          who: ['IGA', 'Metro', 'Provigo', 'Dépanneur'][need % 4],
        };
        toast('Commande de ' + need + ' pains en 2 min 30! Monte la cadence.');
      }),
    ],
    [
      BAK.alarm ? '🚨 Arrêt d’urgence (actif)' : '🚨 Arrêt d’urgence',
      again(() => {
        press('urg');
        if (BAK.alarm) return;
        BAK.alarm = true;
        U.on = false;
        for (let k = 0; k < 4; k++) {
          tone(880, 0.35, k * 0.7, 'sawtooth', 0.05);
          tone(620, 0.35, k * 0.7 + 0.35, 'sawtooth', 0.05);
        }
        toast('ARRÊT D’URGENCE! Toute la ligne est stoppée.');
      }),
    ],
    ['Quitter le panneau', () => standUp()],
  );
  crPick('Panneau · ' + (U.on ? '🟢' : '🔴') + ' x' + U.speed.toFixed(1) + ' · ' + BAK.temp + ' °C · ' + R.n, opts);
  /* liste compacte en bas de l'écran : la ligne et le tableau restent visibles */
  $('menu').classList.add('tvm');
  keepScroll();
}
function recipeMenu() {
  crPick(
    'Choisir la recette',
    RECIPES.map((r, j) => [
      (j === BAK.recipe ? '✔ ' : '') + r.n,
      () => {
        press('rec' + j);
        BAK.recipe = j;
        refresh();
        toast('La ligne passe à : ' + r.n + '!');
        consoleMenu();
      },
    ]),
  );
  $('menu').classList.add('tvm');
}
/* la bande de boutons garde sa position de défilement d'un choix à l'autre (sinon elle revenait au début) */
function keepScroll() {
  const gb = $('mlist').querySelector('.gbtns');
  if (!gb) return;
  gb.scrollLeft = BAK.menuX;
  gb.onscroll = () => (BAK.menuX = gb.scrollLeft);
}
function buildConsole(S) {
  const { f, spot, anim, ox, oz } = S,
    CX = -6,
    CZ = 9.6;
  /* pupitre : l'opérateur se tient côté entrée (z+) et regarde la ligne par-dessus le panneau */
  f(3.3, 0.88, 1, 0x37474f, CX, CZ);
  f(3.4, 0.05, 1.1, 0x263238, CX, CZ, 0.88, false);
  const top = new THREE.Group();
  top.position.set(ox + CX, 0.93, oz + CZ + 0.42);
  top.rotation.x = -1.0;
  scene.add(top);
  const slab = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.9, 0.08), M(0x455a64, 0.5, 0.3));
  slab.position.y = 0.45;
  slab.castShadow = true;
  top.add(slab);
  BAK.scrCv = document.createElement('canvas');
  BAK.scrCv.width = 512;
  BAK.scrCv.height = 256;
  BAK.scr = new THREE.CanvasTexture(BAK.scrCv);
  BAK.scr.encoding = THREE.sRGBEncoding;
  const scr = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 0.65), new THREE.MeshBasicMaterial({ map: BAK.scr }));
  scr.position.set(-0.8, 0.45, 0.045);
  top.add(scr);
  const btn = (k, c, x, y, r = 0.07, h = 0.05) => {
    const m = new THREE.Mesh(
      gcyl(r, h),
      k === 'urg' ? M(0xd50000, 0.4) : new THREE.MeshStandardMaterial({ color: c, roughness: 0.4 }),
    );
    m.position.set(x, y, 0.04 + h / 2);
    m.userData.z0 = m.position.z;
    top.add(m);
    BAK.btns[k] = m;
    return m;
  };
  btn('start', 0x00c853, 0.15, 0.62);
  btn('stop', 0xff1744, 0.38, 0.62);
  btn('order', 0x2979ff, 0.15, 0.36);
  RECIPES.forEach((r, j) => btn('rec' + j, r.baked, 0.08 + j * 0.15, 0.14, 0.05, 0.03));
  /* bouton d'urgence (champignon rouge sur socle jaune) */
  {
    const base = new THREE.Mesh(gcyl(0.13, 0.04), M(0xffd600, 0.5));
    base.position.set(1.3, 0.62, 0.06);
    top.add(base);
    btn('urg', 0, 1.3, 0.62, 0.1, 0.08);
  }
  /* bouton du four (gradué) et levier de cadence */
  {
    const kn = btn('knob', 0x212121, 0.7, 0.3, 0.09, 0.06);
    const tick = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.08, 0.02), M(0xff6d00, 0.4));
    tick.position.set(0, 0.05, 0.03);
    kn.add(tick);
    for (let k = 0; k < 5; k++) {
      const d = new THREE.Mesh(new THREE.BoxGeometry(0.015, 0.015, 0.01), emit(0xff9100));
      const a = -1.2 + k * 0.6;
      d.position.set(0.7 + Math.sin(a) * 0.14, 0.3 + Math.cos(a) * 0.14, 0.05);
      top.add(d);
    }
    const lv = new THREE.Group();
    lv.position.set(1.05, 0.3, 0.05);
    const st = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.22, 6), chrome);
    st.position.y = 0.11;
    const ball = new THREE.Mesh(new THREE.SphereGeometry(0.035, 8, 6), M(0x111111, 0.3));
    ball.position.y = 0.23;
    lv.add(st, ball);
    lv.rotation.x = PI / 2;
    top.add(lv);
    BAK.btns.lever = lv;
  }
  /* voyants : marche / arrêt / alarme */
  for (const [x, c] of [
    [0.15, 0x76ff03],
    [0.38, 0xff1744],
    [0.62, 0xffab00],
  ]) {
    const l = new THREE.Mesh(new THREE.SphereGeometry(0.03, 8, 6), new THREE.MeshBasicMaterial({ color: c }));
    l.position.set(x, 0.8, 0.05);
    top.add(l);
    BAK.leds.push(l);
  }
  /* gyrophares d'alarme sur les murs */
  for (const [x, z] of [
    [-19.7, 0],
    [19.7, 0],
    [-7.5, -11.8],
    [7.5, -11.8],
  ]) {
    const g = new THREE.Group();
    g.position.set(ox + x, 4.2, oz + z);
    const dome = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 8), M(0x8e0000, 0.3));
    const fl = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.18, 0.06), emit(0xff1744));
    fl.position.y = 0.02;
    fl.visible = false;
    g.add(dome, fl);
    scene.add(g);
    BAK.beacons.push({ dome, fl });
  }
  spot(CX, CZ + 0.95, 'Panneau de contrôle (options)', consoleGo, 1.3);
  anim(() => {
    const U = usine,
      bl = Math.sin(PV.t * 8) > 0;
    BAK.leds[0].visible = U.on;
    BAK.leds[1].visible = !U.on && (!BAK.alarm || bl);
    BAK.leds[2].visible = BAK.alarm ? bl : !!BAK.order;
    for (const b of BAK.beacons) {
      b.fl.visible = BAK.alarm;
      if (BAK.alarm) b.fl.rotation.y += 0.3;
    }
    for (const k in BAK.btns) {
      const m = BAK.btns[k],
        down = BAK.press === k && PV.t - BAK.pressT < 0.3;
      if (k === 'lever') m.rotation.x = PI / 2 - (U.speed - 1.5) * 0.5;
      else if (k === 'knob') m.rotation.z = -(BAK.temp - 230) / 25;
      else m.position.z = m.userData.z0 - (down ? 0.025 : 0);
      if (k.startsWith('rec')) m.scale.z = +k.slice(3) === BAK.recipe ? 0.4 : 1;
    }
  });
}
function gcyl(r, h) {
  return new THREE.CylinderGeometry(r, r, h, 14).rotateX(PI / 2);
}

/* ---------- chariot élévateur conductible (rigide) ---------- */
function buildFork(S) {
  const { ox, oz } = S,
    fk = new THREE.Group(),
    yel = M(0xfdd835, 0.5),
    dark = M(0x263238, 0.6);
  const part = (w, h, d, m, x, y, z, p = fk) => {
    const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
    o.position.set(x, y, z);
    o.castShadow = h > 0.4;
    p.add(o);
    return o;
  };
  part(1.2, 0.75, 1.5, yel, 0, 0.65, -0.15);
  part(1.22, 0.55, 0.45, dark, 0, 0.62, -0.95);
  part(1.24, 0.08, 1.95, M(0x212121, 0.7), 0, 0.3, -0.2);
  part(0.55, 0.1, 0.45, M(0x37474f, 0.8), 0, 1.08, -0.4);
  part(0.55, 0.5, 0.08, M(0x37474f, 0.8), 0, 1.35, -0.62);
  for (const [x, z] of [
    [-0.55, -0.85],
    [0.55, -0.85],
    [-0.55, 0.45],
    [0.55, 0.45],
  ])
    part(0.06, 1.25, 0.06, dark, x, 1.65, z);
  part(1.2, 0.05, 1.4, dark, 0, 2.28, -0.2);
  for (let k = 0; k < 4; k++) part(0.04, 0.03, 1.35, yel, -0.45 + k * 0.3, 2.32, -0.2);
  const wheel = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.025, 6, 14), M(0x111111, 0.5));
  wheel.position.set(0, 1.42, 0.12);
  wheel.rotation.x = -0.9;
  fk.add(wheel);
  /* gyrophare orange du toit */
  const bc = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 6), emit(0xff9100));
  bc.position.set(0, 2.4, -0.7);
  fk.add(bc);
  for (const x of [-0.4, 0.4]) part(0.1, 2.5, 0.12, M(0x424242, 0.6), x, 1.3, 0.72);
  part(0.9, 0.08, 0.1, M(0x424242, 0.6), 0, 2.5, 0.72);
  const fork = new THREE.Group();
  part(0.95, 0.45, 0.06, M(0x37474f, 0.6), 0, 0.25, 0.8, fork);
  for (const x of [-0.3, 0.3]) part(0.12, 0.05, 1.1, M(0x9e9e9e, 0.4, 0.7), x, 0.03, 1.38, fork);
  fork.position.y = 0.08;
  fk.add(fork);
  for (const [x, z, r] of [
    [-0.62, 0.45, 0.28],
    [0.62, 0.45, 0.28],
    [-0.62, -0.85, 0.22],
    [0.62, -0.85, 0.22],
  ]) {
    const wh = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 0.22, 12).rotateZ(PI / 2), M(0x111111, 0.8));
    wh.position.set(x, r, z);
    fk.add(wh);
  }
  for (const s of [-1, 1]) {
    const l = label('ST-MÉTHODE', '#fdd835', '#263238', 1.2, 0.26, fk);
    l.position.set(s * 0.61, 0.75, -0.15);
    l.rotation.y = (s * PI) / 2;
  }
  scene.add(fk);
  BAK.cam = { p: new THREE.Vector3(), l: new THREE.Vector3(), h: 0 };
  const F = { g: fk, fork, bc, x: ox + 12.5, z: oz + 8.6, h: -PI / 2, v: 0, lift: 0.08, liftT: 0.08, driving: false };
  F.col = { x0: 0, x1: 0, z0: 0, z1: 0 };
  colliders.push(F.col);
  BAK.fork = F;
  placeFork();
  S.spot(12.5, 8.6, 'Conduire le chariot élévateur', forkGo, 1.9);
  BAK.spot = spots[spots.length - 1];
}
/* centres des cercles de collision du chariot (corps) ; `forks` ajoute la pointe des fourches */
function forkCircles(x, z, h, forks) {
  const s = Math.sin(h),
    c = Math.cos(h),
    out = [
      [x - s * 0.65, z - c * 0.65, 0.68],
      [x + s * 0.3, z + c * 0.3, 0.66],
    ];
  if (forks) out.push([x + s * 1.45, z + c * 1.45, 0.5]);
  return out;
}
/* le chariot touche-t-il un mur, une machine ou un travailleur ? (le siège ne doit jamais atteindre la porte) */
function forkHit(x, z, h, shove = false) {
  if (z - Math.cos(h) * 0.4 > BAK.oz + 10.9) return true;
  const C = forkCircles(x, z, h, false);
  if (C.some(([cx, cz, r]) => blocked(cx, cz, r))) return true;
  for (const o of indoorPeople) {
    if (o.where !== PV.inside || !o.g.visible) continue;
    const p = o.g.position;
    if (C.some(([cx, cz, r]) => Math.hypot(p.x - cx, p.z - cz) < r + 0.3)) {
      /* on bouscule la personne : elle se tasse (s'écarte du chariot), on bloque le temps qu'elle bouge */
      if (shove && Math.abs(BAK.fork.v) > 0.2) {
        const dx = p.x - x,
          dz = p.z - z,
          l = Math.hypot(dx, dz) || 1;
        indoorShove(o, dx / l, dz / l, Math.min(1, Math.abs(BAK.fork.v) / 2));
      }
      return true;
    }
  }
  return false;
}
function placeFork() {
  const F = BAK.fork;
  F.g.position.set(F.x, 0, F.z);
  F.g.rotation.y = F.h;
  F.fork.position.y = F.lift;
  /* boîte de collision (pour le joueur et les PNJ) autour du corps et des fourches */
  const C = forkCircles(F.x, F.z, F.h, true);
  if (F.driving) {
    /* en conduite, la boîte est retirée : les gens bousculés peuvent s'écarter (le chariot teste lui-même ses collisions) */
    F.col.x0 = F.col.x1 = 1e9;
    if (BAK.spot) BAK.spot.x = 1e9;
    return;
  }
  F.col.x0 = Math.min(...C.map(q => q[0] - q[2] * 0.9));
  F.col.x1 = Math.max(...C.map(q => q[0] + q[2] * 0.9));
  F.col.z0 = Math.min(...C.map(q => q[1] - q[2] * 0.9));
  F.col.z1 = Math.max(...C.map(q => q[1] + q[2] * 0.9));
  if (BAK.spot) {
    BAK.spot.x = F.x;
    BAK.spot.z = F.z;
  }
}
function forkTip() {
  const F = BAK.fork;
  return [F.x + Math.sin(F.h) * 1.4, F.z + Math.cos(F.h) * 1.4];
}
function forkGo() {
  const F = BAK.fork;
  if (F.driving) return;
  const s = Math.sin(F.h),
    c = Math.cos(F.h);
  setPose('sit', F.x - s * 0.4, F.z - c * 0.4, F.h, 'ufork', [F.x + c * 1.2, F.z - s * 1.2], 1.13);
  F.driving = true;
  F.v = 0;
  BAK.cam.h = F.h;
  BAK.cam.yaw0 = PV.camYaw;
  Object.assign(PV.pose, { joy: true, cam: true, btn: forkBtn });
  PV.CAMFN = forkCam;
  tone(110, 0.4, 0, 'sawtooth', 0.05);
  toast('Joystick pour conduire. Va chercher la palette au bout de la ligne!');
}
function forkBtn() {
  const F = BAK.fork,
    P = BAK.pal,
    [tx, tz] = forkTip();
  if (P.onFork) {
    if (inZone(tx, tz)) return { label: 'Livrer la palette au camion', act: () => forkDrop(true) };
    return { label: 'Déposer la palette', act: () => forkDrop(false) };
  }
  if (!P.ship && Math.hypot(tx - P.x, tz - P.z) < 0.85 && F.lift < 0.3)
    return { label: 'Soulever la palette', act: forkLift };
  return { label: 'Descendre du chariot', act: forkLeave };
}
function inZone(x, z) {
  return Math.abs(x - (BAK.ox - 13.8)) < 1.8 && Math.abs(z - (BAK.oz + 10.2)) < 1.4;
}
function forkLift() {
  const P = BAK.pal,
    F = BAK.fork;
  P.onFork = true;
  P.home = false;
  P.col.x0 = P.col.x1 = 1e9;
  F.fork.add(P.g);
  P.g.position.set(0, 0.06, 1.38);
  P.g.rotation.set(0, 0, 0);
  F.liftT = 0.5;
  tone(220, 0.3, 0, 'sawtooth', 0.04);
  const n = usine.crate.filter(c => c.visible).length;
  toast(n ? 'Palette soulevée : ' + n + ' caisses de pain. Direction le camion (zone jaune)!' : 'Palette vide…');
}
function forkDrop(ship) {
  const P = BAK.pal,
    F = BAK.fork,
    [tx, tz] = forkTip();
  P.onFork = false;
  F.liftT = 0.08;
  scene.add(P.g);
  P.x = tx;
  P.z = tz;
  P.g.position.set(tx, 0, tz);
  P.g.rotation.y = F.h;
  if (!ship) {
    setPalCol();
    return toast('Palette déposée.');
  }
  P.ship = PV.t;
  const n = usine.crate.filter(c => c.visible).length;
  if (!n) return toast('La palette est vide : attends que le robot la remplisse!');
  const gain = 2 + n;
  PV.money += gain;
  BAK.sent++;
  hud();
  kaching();
  drawUsineBoard();
  toast('Palette livrée au camion : ' + n + ' caisses! +' + gain + ' $');
}
function setPalCol() {
  const P = BAK.pal;
  P.col.x0 = P.x - 0.65;
  P.col.x1 = P.x + 0.65;
  P.col.z0 = P.z - 0.65;
  P.col.z1 = P.z + 0.65;
}
function forkLeave() {
  const F = BAK.fork,
    s = Math.sin(F.h),
    c = Math.cos(F.h);
  /* descendre à gauche, sinon à droite, sinon derrière */
  const cands = [
    [F.x + c * 1.25, F.z - s * 1.25],
    [F.x - c * 1.25, F.z + s * 1.25],
    [F.x - s * 1.9, F.z - c * 1.9],
  ];
  F.col.x0 = F.col.x1 = 1e9;
  const ok = cands.find(([x, z]) => !blocked(x, z, 0.35)) || cands[0];
  if (PV.pose) PV.pose.back = ok;
  F.driving = false;
  standUp();
  /* caméra remise comme avant de monter (orientation d'origine, sans balayer à travers les murs) */
  PV.camYaw = BAK.cam.yaw0;
  PV.snap = true;
  placeFork();
}
function forkCam() {
  const CAM = BAK.cam,
    F = BAK.fork,
    { ox, oz } = BAK;
  CAM.h += Math.atan2(Math.sin(F.h - CAM.h), Math.cos(F.h - CAM.h)) * 0.06;
  const s = Math.sin(CAM.h),
    c = Math.cos(CAM.h);
  CAM.p.set(
    Math.max(ox - 19.3, Math.min(ox + 19.3, F.x - s * 4.3)),
    3,
    Math.max(oz - 11.5, Math.min(oz + 11.5, F.z - c * 4.3)),
  );
  CAM.l.set(F.x + s * 2, 1, F.z + c * 2);
  return { p: CAM.p, l: CAM.l };
}
function updateFork(dt) {
  const F = BAK.fork;
  F.lift += Math.sign(F.liftT - F.lift) * Math.min(Math.abs(F.liftT - F.lift), dt * 0.6);
  F.bc.visible = F.driving && Math.sin(PV.t * 9) > 0;
  if (F.driving && !(PV.pose && PV.pose.extra === 'ufork')) {
    F.driving = false;
    if (PV.CAMFN === forkCam) PV.CAMFN = null;
  }
  if (F.driving) {
    const jy = -(PV.JOYY || 0),
      jx = PV.JOYX || 0;
    F.v += (jy * 3.4 - F.v) * Math.min(1, dt * 2.2);
    const turn = (Math.abs(F.v) > 0.15 ? Math.min(1, Math.abs(F.v) / 1.2) * Math.sign(F.v) : 0.5) * 1.5;
    const nh = F.h - jx * dt * turn,
      nx = F.x + Math.sin(nh) * F.v * dt,
      nz = F.z + Math.cos(nh) * F.v * dt;
    F.col.x0 = F.col.x1 = 1e9;
    const hit0 = forkHit(F.x, F.z, F.h);
    let hit = forkHit(nx, nz, nh, true);
    if (hit && !hit0) {
      /* glisser : essayer seulement d'avancer, ou seulement de tourner */
      const tx = F.x + Math.sin(F.h) * F.v * dt,
        tz = F.z + Math.cos(F.h) * F.v * dt;
      if (!forkHit(tx, tz, F.h)) {
        F.x = tx;
        F.z = tz;
      } else if (!forkHit(F.x, F.z, nh)) F.h = nh;
    } else hit = false;
    if (hit) {
      if (Math.abs(F.v) > 0.6 && PV.t - BAK.bumpT > 0.8) {
        BAK.bumpT = PV.t;
        noise(0.12, 220, 0.2);
      }
      F.v = 0;
    } else {
      F.x = nx;
      F.z = nz;
      F.h = nh;
    }
    if (F.v < -0.3 && PV.t - BAK.beepT > 0.7) {
      BAK.beepT = PV.t;
      tone(1150, 0.18, 0, 'square', 0.035);
    }
    const p = PV.player.position,
      s = Math.sin(F.h),
      c = Math.cos(F.h);
    p.x = F.x - s * 0.4;
    p.z = F.z - c * 0.4;
    PV.face = F.h;
    PV.player.rotation.y = F.h;
    const A = PV.player.userData.arms;
    A[0].rotation.x = A[1].rotation.x = -1.05;
    PV.pose.back = [F.x + c * 1.25, F.z - s * 1.25];
  }
  placeFork();
  /* palette livrée : le camion l'emporte, une palette vide revient au robot */
  const P = BAK.pal;
  BAK.dockLt.visible = !P.ship || Math.sin(PV.t * 10) > 0;
  if (P.ship && PV.t - P.ship > 2.5) {
    P.ship = 0;
    P.home = true;
    P.x = P.hx;
    P.z = P.hz;
    P.g.position.set(P.x, 0, P.z);
    P.g.rotation.y = 0;
    setPalCol();
    usine.crate.forEach(c => (c.visible = false));
    toast('Le camion repart. Une palette vide est revenue au robot.');
  }
}
function buildPallet(S) {
  const { ox, oz, f, spot } = S,
    g = new THREE.Group(),
    hx = ox + 17,
    hz = oz + 4;
  const pl = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.14, 1.2), M(0x8d6e4a, 0.9));
  pl.position.y = 0.07;
  g.add(pl);
  const crate = [];
  for (let k = 0; k < 6; k++) {
    const cr = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.38, 1.1), M(0x1565c0, 0.6));
    cr.position.set(-0.29 + (k % 2) * 0.58, 0.34 + Math.floor(k / 2) * 0.4, 0);
    cr.visible = false;
    g.add(cr);
    crate.push(cr);
  }
  g.position.set(hx, 0, hz);
  scene.add(g);
  usine.crate = crate;
  BAK.pal = { g, x: hx, z: hz, hx, hz, home: true, onFork: false, ship: 0, col: { x0: 0, x1: 0, z0: 0, z1: 0 } };
  colliders.push(BAK.pal.col);
  setPalCol();
  /* socle du robot palettiseur : solide */
  colliders.push({ x0: ox + 15, x1: ox + 16, z0: oz + 5.7, z1: oz + 6.7 });
  /* zone d'expédition à l'avant de l'usine (comme les quais de chargement de la façade) : porte de quai et camion à reculons */
  const ZX = -13.8,
    ZZ = 10.2;
  f(3.6, 0.012, 2.8, 0xfdd835, ZX, ZZ, 0.005, false, { shadow: false });
  f(3.2, 0.014, 2.4, 0x9e9e9e, ZX, ZZ, 0.006, false, { shadow: false });
  {
    const l = label('EXPÉDITION · DÉPOSER LA PALETTE ICI', '#fdd835', '#263238', 3.4, 0.4);
    l.position.set(ox + ZX, 0.03, oz + 8.4);
    l.rotation.x = -PI / 2;
  }
  for (const x of [-1.9, 1.9]) f(0.2, 3.4, 0.2, 0xfdd835, ZX + x, 12.05, 0, false, { shadow: false });
  f(4, 0.25, 0.2, 0xfdd835, ZX, 12.05, 3.4, false, { shadow: false });
  {
    const l = label('QUAI 1 · CAMION ST-MÉTHODE', '#1565c0', '#ffffff', 3.4, 0.5);
    l.position.set(ox + ZX, 4.05, oz + 11.94);
    l.rotation.y = PI;
    const lt = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 6), new THREE.MeshBasicMaterial({ color: 0x00e676 }));
    lt.position.set(ox + ZX + 2.2, 2.6, oz + 11.9);
    scene.add(lt);
    BAK.dockLt = lt;
  }
  /* camion reculé contre le quai, portes ouvertes, quelques caisses déjà chargées */
  const tk = new THREE.Group();
  tk.position.set(ox + ZX, 0, oz + 15.6);
  scene.add(tk);
  box(2.5, 2.5, 5, 0xffffff, 0, 0.9, 0, { parent: tk });
  box(2.3, 2.2, 0.05, 0x263238, 0, 1.05, -2.52, { parent: tk });
  for (const x of [-1.6, 1.6]) box(0.06, 2.3, 1.2, 0xeceff1, x, 1, -3.05, { parent: tk });
  for (let k = 0; k < 4; k++)
    box(0.55, 0.38, 1, 0x1565c0, -0.6 + (k % 2) * 1.2, 0.92 + Math.floor(k / 2) * 0.4, -1.9, { parent: tk });
  for (const x of [-1, 1]) {
    const w = new THREE.Mesh(
      gc('baktw', () => new THREE.CylinderGeometry(0.45, 0.45, 0.3, 14).rotateZ(PI / 2)),
      M(0x111111, 0.8),
    );
    w.position.set(x * 1.15, 0.45, -1.4);
    tk.add(w);
  }
  {
    const l = label('ST-MÉTHODE', '#ffffff', '#1565c0', 2.3, 0.55, tk);
    l.position.set(0, 3.0, -2.53);
    l.rotation.y = PI;
  }
  spot(ZX, ZZ, "Zone d'expédition (avec le chariot)", () =>
    toast('Prends le chariot élévateur, soulève la palette pleine au robot et dépose-la ici.'),
  );
}

/* ---------- tâches animées ---------- */
function taskGo(k) {
  const T = BAK_TASKS[k],
    { ox, oz } = BAK;
  setPose('stand', ox + T.x, oz + T.z, PI, 'utask', [ox + T.x, oz + T.z + 0.2]);
  PV.pose.mode = k;
  PV.pose.btn = () => ({ label: 'Arrêter la tâche', act: standUp });
  PV.camYaw = PI;
  BAK.task = { k, done: false };
  const tool = BAK.tools[k];
  if (tool) {
    const A = PV.player.userData.arms,
      side = k === 'ensacher' ? 1 : 0;
    A[side].userData.fore.add(tool);
  }
  toast(
    {
      farine: 'Tu vides un sac de 20 kg de farine dans le pétrin…',
      faconner: 'Tu pétris et façonnes un pain à la main…',
      dorure: 'Tu badigeonnes les pains de dorure avant le four…',
      ensacher: 'Tu fermes les sacs avec les attaches…',
      qualite: 'Tu examines un pain de près…',
    }[k],
  );
}
function taskEnd(ok) {
  const T = BAK.task;
  BAK.task = null;
  for (const k in BAK.tools) if (BAK.tools[k].parent) BAK.tools[k].parent.remove(BAK.tools[k]);
  if (BAK.stream) BAK.stream.visible = false;
  const A = PV.player.userData.arms;
  A.forEach(a => {
    a.rotation.z = 0;
    a.userData.fore.rotation.set(0, 0, 0);
  });
  if (!ok) return;
  BAK.tasks++;
  PV.money += 2;
  hud();
  tone(660, 0.1, 0, 'triangle', 0.07);
  tone(990, 0.15, 0.1, 'triangle', 0.07);
  const R = RECIPES[BAK.recipe];
  if (T.k === 'faconner') launchLoaf();
  if (T.k === 'farine' && usine.dough) usine.dough.scale.set(1.25, 0.6, 1.25);
  toast(
    {
      farine: 'Pâte prête! Le pétrin est plein. +2 $',
      faconner: 'Ton pain (' + R.n + ') part sur la ligne : suis-le jusqu’à l’ensacheuse! +2 $',
      dorure: 'Les pains vont sortir bien dorés! +2 $',
      ensacher: 'Sacs fermés avec l’attache St-Méthode! +2 $',
      qualite:
        [
          'Croûte parfaite, mie moelleuse : conforme!',
          'Pâte bien levée, température idéale.',
          'Poids vérifié : 675 g, parfait!',
          BAK.temp >= 260 ? 'Trop foncé! Baisse le four au panneau.' : 'Un peu pâle… on monte le four de 2 °C.',
        ][Math.floor(Math.random() * 4)] + ' +2 $',
    }[T.k],
  );
  drawUsineBoard();
  standUp();
}
/* un pain façonné par le joueur rejoint la ligne (avec un petit fanion rouge) */
function launchLoaf() {
  const m = new THREE.Group(),
    b = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 8), usine.mat ? usine.mat.dough : M(0xf3e0b5, 0.9)),
    flag = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.08, 0.01), M(0xe53935, 0.6)),
    pole = new THREE.Mesh(new THREE.BoxGeometry(0.01, 0.3, 0.01), M(0xeeeeee, 0.5));
  b.scale.y = 0.7;
  pole.position.y = 0.25;
  flag.position.set(0.06, 0.36, 0);
  m.add(b, pole, flag);
  m.userData.body = b;
  scene.add(m);
  BAK.extra.push({ m, s: 9.5 });
}
export function updateExtraLoaves(dt, v, posAt) {
  for (let i = BAK.extra.length - 1; i >= 0; i--) {
    const L = BAK.extra[i];
    L.s += v * dt;
    if (L.s > usine.len) {
      scene.remove(L.m);
      BAK.extra.splice(i, 1);
      usine.count++;
      drawUsineBoard();
      toast('Ton pain est emballé et prêt à livrer!');
      continue;
    }
    const st = posAt(L.s, L.m.position);
    L.m.rotation.y = usine.segI % 2 ? PI / 2 : 0;
    const b = L.m.userData.body;
    if (st !== b.userData.st) {
      b.userData.st = st;
      const U = usine;
      const loaf = st !== 'dough' && st !== 'dough2';
      b.geometry = loaf ? U.geo.loaf : U.geo.dough;
      b.material = loaf ? U.mat[st] : U.mat.dough;
      const sc = recipeScale();
      if (loaf) b.scale.set(sc[0], sc[1], sc[2]);
      else b.scale.set(1, 0.7, 1);
    }
  }
}
function buildTasks(S) {
  const { f, spot, ox, oz } = S;
  /* table de façonnage enfarinée */
  f(1.8, 0.88, 0.8, 0x8d6e63, -5.5, -5.2);
  f(1.7, 0.03, 0.72, 0xf5efe2, -5.5, -5.2, 0.88, false, { shadow: false });
  BAK.ball = new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 8), M(0xf3e0b5, 0.9));
  BAK.ball.position.set(ox - 5.5, 1.02, oz - 5.15);
  scene.add(BAK.ball);
  {
    const l = label('FAÇONNAGE', '#37474f', '#fff', 1.6, 0.36);
    l.position.set(ox - 5.5, 1.35, oz - 5.62);
  }
  /* outils tenus en main (enfants de l'avant-bras) */
  const sack = new THREE.Group();
  {
    const s = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.46, 0.16), M(0xf1e4c8, 0.95));
    const l = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.12, 0.005), M(0xc62828, 0.6));
    l.position.z = 0.083;
    s.add(l);
    s.position.set(0.12, -0.1, 0.12);
    sack.add(s);
  }
  sack.position.set(0, -0.32, 0.05);
  const brush = new THREE.Group();
  {
    const h = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.025, 0.22), M(0x8d6e63, 0.6));
    const b = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.03, 0.06), M(0xffcc80, 0.9));
    h.position.z = 0.08;
    b.position.z = 0.2;
    brush.add(h, b);
  }
  brush.position.set(0, -0.32, 0.04);
  const bag = new THREE.Mesh(
    new THREE.BoxGeometry(0.3, 0.16, 0.16),
    new THREE.MeshStandardMaterial({ map: bagTex(), roughness: 0.4 }),
  );
  bag.position.set(0, -0.36, 0.1);
  const loaf = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.16, 0.18), M(0xb5651d, 0.6));
  loaf.position.set(0, -0.36, 0.1);
  BAK.tools = { farine: sack, dorure: brush, ensacher: bag, qualite: loaf };
  BAK.stream = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.06, 0.7, 8), M(0xf5ecd7, 1));
  BAK.stream.position.set(ox - 17.6, 2.15, oz - 7.3);
  BAK.stream.visible = false;
  scene.add(BAK.stream);
  for (const k in BAK_TASKS) {
    const T = BAK_TASKS[k];
    spot(T.x, T.z + 0.15, T.n, () => taskGo(k), 1.1);
  }
}
function updateTask() {
  const T = BAK.task;
  if (!T) return;
  const P = PV.pose;
  if (!P || P.extra !== 'utask') return taskEnd(false);
  const t = P.t,
    A = PV.player.userData.arms,
    D = BAK_TASKS[T.k];
  if (T.k === 'farine') {
    const lift = Math.min(1, t / 0.8);
    A[0].rotation.x = A[1].rotation.x = -1.3 - lift * 0.9;
    A[0].userData.fore.rotation.x = -0.3 - Math.max(0, Math.sin(t * 3)) * 0.3;
    BAK.stream.visible = t > 0.9 && t < 3.5;
    BAK.stream.scale.y = 0.8 + Math.sin(t * 20) * 0.1;
    if (usine.dough) usine.dough.scale.y = 0.45 + Math.min(1, t / D.dur) * 0.2;
  } else if (T.k === 'faconner') {
    A[0].rotation.x = -1.0 + Math.sin(t * 6) * 0.25;
    A[1].rotation.x = -1.0 - Math.sin(t * 6) * 0.25;
    const q = Math.abs(Math.sin(t * 6));
    BAK.ball.scale.set(1 + q * 0.4, 1 - q * 0.35, 1 + (1 - q) * 0.3);
    BAK.ball.visible = t < D.dur - 0.2;
  } else if (T.k === 'dorure') {
    A[0].rotation.x = -1.15;
    A[0].rotation.z = Math.sin(t * 5) * 0.35;
    A[1].rotation.x = -0.4;
  } else if (T.k === 'ensacher') {
    A[0].rotation.x = A[1].rotation.x = -1.1;
    A[0].userData.fore.rotation.y = Math.sin(t * 14) * 0.6;
    A[1].userData.fore.rotation.y = -Math.sin(t * 14) * 0.6;
  } else if (T.k === 'qualite') {
    A[0].rotation.x = -1.5 - Math.min(1, t) * 0.3;
    A[0].userData.fore.rotation.y = Math.sin(t * 2) * 0.8;
    A[1].rotation.x = -0.3;
  }
  if (t >= D.dur && !T.done) {
    T.done = true;
    taskEnd(true);
  }
}
function updateConsolePose() {
  const P = PV.pose;
  if (!P || P.extra !== 'uconsole') return;
  const A = PV.player.userData.arms,
    k = PV.t - BAK.pressT < 0.35 ? Math.sin(((PV.t - BAK.pressT) / 0.35) * PI) : 0;
  A[0].rotation.x = -0.75 - k * 0.45;
  A[1].rotation.x = -0.7;
}

/* machines surélevées et refroidisseur : solides (on ne passe plus au travers, ni à pied ni en chariot) */
function buildSolids(S) {
  const { ox, oz } = S;
  for (const [x, z, w, d] of [
    [-11, -8, 2, 1.6],
    [-1, -8, 5, 1.8],
    [1, -2, 12, 2],
    [2, 4, 1.8, 1.6],
    [9, 4, 2.2, 1.8],
    [-14, 1, 2.7, 2.7],
  ])
    colliders.push({ x0: ox + x - w / 2, x1: ox + x + w / 2, z0: oz + z - d / 2, z1: oz + z + d / 2 });
}
export function buildBakery(S) {
  buildSolids(S);
  BAK.ox = S.ox;
  BAK.oz = S.oz;
  buildConsole(S);
  buildPallet(S);
  buildFork(S);
  buildTasks(S);
  drawUsineBoard();
}
/* appelé par updateUsine (seulement dans l'usine) */
export function updateBakery(dt) {
  if (!BAK.fork) return;
  updateFork(dt);
  updateTask();
  updateConsolePose();
  const O = BAK.order;
  if (O) {
    const n = usine.count - O.start;
    if (n >= O.need) {
      BAK.order = null;
      PV.money += 15;
      hud();
      kaching();
      toast('Commande ' + O.who + ' livrée à temps : ' + O.need + ' pains! +15 $');
      drawUsineBoard();
    } else if (PV.t - O.t0 > O.dur) {
      BAK.order = null;
      toast('Commande ' + O.who + ' en retard… Essaie une cadence plus rapide!');
      drawUsineBoard();
    } else if (PV.t - BAK.orderT > 1) {
      BAK.orderT = PV.t;
      drawUsineBoard();
    }
  }
}
