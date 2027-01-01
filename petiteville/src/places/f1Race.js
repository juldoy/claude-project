import * as THREE from 'three';
import { PV } from '../core/state.js';
import { $, PI, scene } from '../core/engine.js';
import { noise, tone } from '../audio.js';
import { gc } from '../characters.js';
import { FW } from './islands.js';
import { F1, f1Lat, f1Near, onF1Track } from './f1Track.js';
import { F1_TEAMS } from '../vehicles/f1car.js';
import { setPose, standUp } from '../player/player.js';
import { panel } from './casino.js';
import { hud, toast } from '../ui/hud.js';
import { closeMenu } from '../ui/menus.js';
import { toggleCar } from '../physics.js';

/* ---------- Course de F1 au Circuit des Aurores ----------
   8 monoplaces (celles des garages) : le joueur + 7 pilotes du jeu, ou 8 pilotes du jeu quand on regarde des estrades.
   Pilotes du jeu : userData.drive (physics.js) = poursuite d'un point devant sur la piste, vitesse selon F1.V × habileté,
   couloir décalé pour dépasser. Départ aux 5 feux rouges. Tours comptés par la progression le long du tracé
   (pas de raccourci : l'échantillon courant n'avance que de proche en proche). */
export const F1R = {
  on: false,
  watch: false, // course regardée des estrades (sans le joueur)
  laps: 3,
  phase: '', // 'lights' | 'go' | 'done'
  t: 0,
  racers: [], // {k, i, lap, lane, skill, fin, best, lapT0, stuck, me}
  me: null,
  results: null,
  podiumT: 0,
  podiumPos: 0,
  podiumStage: 0,
  seat: null,
  look: 0,
  lookP: 0,
  lastYaw: 0,
  hud: null,
  lit: -1,
  visT: 0,
  go: null, // bouton « 🏁 Course de F1 » (au circuit)
  turbo: null, // bouton TURBO (en course)
  boost: 0, // turbos restants
  boostT: 0, // fin du turbo en cours
  hinted: false,
};
const angD = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a));
const fmt = t => {
  const m = Math.floor(t / 60),
    s = t - m * 60;
  return m + ':' + (s < 10 ? '0' : '') + s.toFixed(1);
};
const f1Ord = p => (p === 1 ? '1re' : p + 'e');

function hudEl() {
  if (F1R.hud) return F1R.hud;
  const e = document.createElement('div');
  e.id = 'f1hud';
  e.style.cssText =
    'position:fixed;left:50%;top:calc(env(safe-area-inset-top,0px) + 56px);transform:translateX(-50%);z-index:4;' +
    'pointer-events:none;background:rgba(10,20,40,.72);color:#fff;font:600 14px system-ui,sans-serif;padding:6px 12px;' +
    'border-radius:12px;text-align:center;display:none;white-space:nowrap';
  document.body.appendChild(e);
  F1R.hud = e;
  return e;
}
function btn(id, css, txt, fn) {
  const b = document.createElement('button');
  b.id = id;
  b.textContent = txt;
  b.style.cssText =
    'position:fixed;z-index:4;border:0;color:#fff;font:17px "Lilita One",sans-serif;display:none;' +
    'touch-action:manipulation;' +
    css;
  b.addEventListener('pointerdown', e => {
    e.preventDefault();
    e.stopPropagation();
    fn();
  });
  document.body.appendChild(b);
  return b;
}
function f1Buttons() {
  if (F1R.go) return;
  /* gros bouton bien visible en haut au centre (Jul ne trouvait pas comment lancer une course) */
  F1R.go = btn(
    'f1go',
    'left:50%;transform:translateX(-50%);top:calc(env(safe-area-inset-top,0px) + 196px);padding:12px 20px;' +
      'border-radius:24px;background:linear-gradient(90deg,#111 0 10%,#c62828 10% 90%,#111 90%);box-shadow:0 4px 0 #6d0000',
    '🏁 Lancer une course de F1',
    () => f1StartRace(3),
  );
  F1R.turbo = btn(
    'f1turbo',
    'right:30px;bottom:240px;width:84px;height:84px;border-radius:50%;background:#0277bd;box-shadow:0 5px 0 #01375f',
    'TURBO',
    f1Turbo,
  );
}
function showHud(html) {
  const e = hudEl();
  if (html == null) e.style.display = 'none';
  else {
    e.style.display = 'block';
    if (e.innerHTML !== html) e.innerHTML = html;
  }
}
function setLights(n, green = false) {
  F1.lightM.forEach((m, k) => {
    const on = green || k < n;
    m.color.set(on ? (green ? 0x00e676 : 0xff1744) : 0x220000);
    m.emissive.set(on ? (green ? 0x00c853 : 0xff1744) : 0x000000);
  });
}
const lightsHtml = (n, green) =>
  '<div style="display:flex;gap:6px;justify-content:center">' +
  [0, 1, 2, 3, 4]
    .map(
      k =>
        `<span style="width:18px;height:18px;border-radius:50%;background:${green ? '#00e676' : k < n ? '#ff1744' : '#333'}"></span>`,
    )
    .join('') +
  '</div>';

/* place une auto sur la piste à l'échantillon i, décalée de lat */
function placeOn(k, i, lat, v = 0) {
  const p = F1.P[i],
    n = F1.Nn[i],
    t = F1.T[i],
    u = k.userData;
  k.position.set(p[0] + n[0] * lat, 0, p[1] + n[1] * lat);
  u.h = Math.atan2(t[0], t[1]);
  k.rotation.set(0, u.h, 0);
  u.vx = t[0] * v;
  u.vz = t[1] * v;
  u.w = 0;
  u.vf = v;
  if (u.f1w) u.f1w.px = null;
}
function toGarages() {
  for (const k of F1.cars) {
    if (PV.driving && PV.car === k) continue;
    const [x, z, h] = k.userData.spawn,
      u = k.userData;
    u.drive = null;
    k.position.set(x, 0, z);
    k.rotation.set(0, h, 0);
    u.h = h;
    u.vx = u.vz = u.w = u.vf = 0;
    if (u.f1w) u.f1w.px = null;
  }
}
function endRace(msg) {
  for (const k of F1.cars) {
    k.userData.out = 'Sortir de la F1';
    turboOff(k);
  }
  if (PV.CAMFN === introCam) PV.CAMFN = null;
  F1R.on = false;
  F1R.watch = false;
  F1R.phase = '';
  F1R.racers = [];
  F1R.me = null;
  setLights(0);
  showHud(null);
  toGarages();
  if (msg) toast(msg);
}

/* ---------- pilotes du jeu ---------- */
function aiDrive(r, dt, vf) {
  const k = r.k,
    u = k.userData,
    N = F1.N;
  if (F1R.phase === 'lights') return [0, 0];
  const v = Math.max(0, vf),
    look = Math.round((7 + v * 0.32) / F1.ds),
    j = (r.i + look) % N,
    p = F1.P[j],
    n = F1.Nn[j];
  /* dépassement : une auto devant, dans le même couloir → changer de côté */
  let cap = 99;
  for (const o of F1R.racers) {
    if (o === r) continue;
    let d = (o.i - r.i + N) % N;
    if (d > N / 2) continue;
    d *= F1.ds;
    if (d < 0.5 || d > 18) continue;
    const dl = f1Lat(o.k.position.x, o.k.position.z, o.i) - r.lane;
    if (Math.abs(dl) < 2.4) {
      r.lane = Math.abs(r.lane) > 1 ? -r.lane : dl > 0 ? -3 : 3;
      if (d < 9) cap = Math.max(0, o.k.userData.vf - 1.5);
    }
  }
  if (Math.abs(r.lane) > 0.1 && Math.random() < dt * 0.15) r.lane *= 0.5;
  const tx = p[0] + n[0] * r.lane,
    tz = p[1] + n[1] * r.lane,
    want = Math.atan2(tx - k.position.x, tz - k.position.z),
    err = angD(u.h, want),
    w = Math.max(-2.8, Math.min(2.8, err * 4.2));
  /* vitesse : profil du tracé un peu devant, × habileté (+ un peu d'élastique face au joueur) */
  const ia = (r.i + 3) % N;
  let vt = F1.V[ia] * r.skill;
  if (r.fin) vt = Math.min(vt, 24);
  else if (F1R.me && !F1R.me.fin) {
    const gap = prog(r) - prog(F1R.me);
    if (gap > 30) vt *= 0.9;
    else if (gap < -60) vt *= 1.03;
  }
  vt = Math.min(vt, cap);
  if (!onF1Track(k.position.x, k.position.z, r.i)) vt = Math.min(vt, 22);
  const nv = vf + Math.max(-26 * dt, Math.min(u.acc * dt, vt - vf));
  return [nv, w];
}
const prog = r => r.lap * F1.N + r.i;

/* ---------- turbo (3 par course) ---------- */
function f1Turbo() {
  const me = F1R.me;
  if (!me || F1R.phase !== 'go' || F1R.boost <= 0 || PV.t < F1R.boostT) return;
  F1R.boost--;
  F1R.boostT = PV.t + 2.6;
  const u = me.k.userData;
  u.max = 78;
  u.acc = 40;
  u.flame.visible = true;
  PV.shake = Math.max(PV.shake, 0.25);
  noise(0.7, 900, 0.12);
  tone(220, 0.5, 0, 'sawtooth', 0.04);
}
function turboOff(k) {
  const u = k.userData;
  u.max = 66;
  u.acc = 24;
  u.flame.visible = false;
}
/* ---------- feux d'artifice au-dessus du podium (moteur de la Party Island : FW de islands.js) ---------- */
function f1Fireworks(n) {
  const Pd = F1.podium;
  for (let i = 0; i < n; i++)
    setTimeout(
      () => {
        const col = new THREE.Color().setHSL([0, 0.15, 0.33, 0.5, 0.75, 0.85][Math.floor(Math.random() * 6)], 1, 0.5),
          m = new THREE.Mesh(
            gc('fwr', () => new THREE.SphereGeometry(0.14, 6, 4)),
            new THREE.MeshBasicMaterial({ color: 0xfff3b0 }),
          );
        m.position.set(Pd.x + (Math.random() - 0.5) * 30, 2, Pd.z - 12 + (Math.random() - 0.5) * 12);
        scene.add(m);
        FW.rk.push({
          m,
          v: new THREE.Vector3((Math.random() - 0.5) * 3, 26 + Math.random() * 8, (Math.random() - 0.5) * 3),
          life: 1.1 + Math.random() * 0.4,
          col,
          type: ['sphere', 'ring', 'willow', 'double', 'palm'][Math.floor(Math.random() * 5)],
          tr: 0,
        });
        tone(300, 0.6, 0, 'sawtooth', 0.02);
      },
      i * 380 + Math.random() * 150,
    );
}
/* caméra « télé » pendant les feux : survol de la grille jusque derrière ton auto */
function introCam() {
  const me = F1R.me,
    k = me.k,
    u = k.userData,
    t = Math.min(1, F1R.t / 4),
    e = t * t * (3 - 2 * t),
    fx = Math.sin(u.h),
    fz = Math.cos(u.h),
    lx = Math.cos(u.h),
    lz = -Math.sin(u.h),
    a = [k.position.x + fx * 30 - lx * 12, 18, k.position.z + fz * 30 - lz * 12],
    b = [k.position.x - fx * 6.4, 2.3, k.position.z - fz * 6.4];
  return {
    p: new THREE.Vector3(a[0] + (b[0] - a[0]) * e, a[1] + (b[1] - a[1]) * e, a[2] + (b[2] - a[2]) * e),
    l: new THREE.Vector3(k.position.x + fx * 7 * e, 0.7, k.position.z + fz * 7 * e),
  };
}

/* ---------- départ ---------- */
export function f1StartRace(laps = 3, watch = false) {
  if (F1R.on) endRace();
  const N = F1.N;
  let mine = null;
  if (!watch) {
    standUp();
    closeMenu();
    if (PV.driving && PV.car && PV.car.userData.f1) mine = PV.car;
    else {
      if (PV.driving) toggleCar();
      if (PV.driving) return;
      mine = F1.cars[0];
      PV.player.position.set(mine.position.x, 0, mine.position.z);
      PV.car = mine;
      PV.driving = true;
      PV.player.visible = false;
      hud();
    }
  }
  const order = F1.cars.filter(k => k !== mine);
  /* le joueur part 5e sur 8 */
  const slots = watch ? order : [...order.slice(0, 4), mine, ...order.slice(4)];
  F1R.racers = slots.map((k, s) => {
    const i = (N - 3 - s * 4) % N,
      lat = s % 2 ? -2.8 : 2.8;
    placeOn(k, i, lat);
    const r = {
      k,
      i,
      lap: 0,
      lane: lat,
      skill: 0.74 + ((k.userData.team * 37) % 11) / 100 /* Jul : « trop difficiles » (0,84-0,94 avant) */,
      fin: 0,
      best: 0,
      lapT0: 0,
      stuck: 0,
      me: k === mine,
    };
    k.userData.drive = r.me ? null : (dt, vf) => aiDrive(r, dt, vf);
    return r;
  });
  F1R.me = F1R.racers.find(r => r.me) || null;
  if (F1R.me) mine.userData.out = 'Abandonner la course';
  for (const k of F1.cars) k.visible = true;
  F1.det.visible = true;
  F1R.on = true;
  F1R.watch = watch;
  F1R.laps = laps;
  F1R.phase = 'lights';
  F1R.t = 0;
  F1R.lit = -1;
  F1R.results = null;
  F1R.boost = 3;
  F1R.boostT = 0;
  if (!watch) {
    PV.camYaw = mine.userData.h;
    PV.snap = true;
    introCam.keep = true; /* garde-fou de la Party Island : ne pas la remettre à zéro */
    PV.CAMFN = introCam;
  }
}

/* ---------- estrades ---------- */
export function f1SeatSit(x, z) {
  const s = F1.seats.reduce(
    (b, q) => (!b || Math.hypot(q[0] - x, q[2] - z) < Math.hypot(b[0] - x, b[2] - z) ? q : b),
    null,
  );
  if (!s) return;
  setPose('sit', s[0], s[2], PI, 'f1', [x, z], s[1] + 0.45);
  PV.pose.cam = true;
  PV.pose.joy = true;
  PV.pose.btn = () => ({ label: 'Menu des estrades', act: f1SeatMenu });
  F1R.seat = s;
  F1R.look = 0;
  F1R.lookP = 0;
  F1R.lastYaw = PV.camYaw;
  PV.CAMFN = f1SeatCam;
  toast('Joystick ou glisser : regarder. Bouton : lancer une course.', 4000);
  if (!F1R.on) f1StartRace(3, true);
}
function f1SeatCam() {
  const s = F1R.seat,
    a = PI + F1R.look,
    y = s[1] + 1.55,
    pt = -0.08 + F1R.lookP;
  /* suivre la tête de course quand on regarde devant soi */
  return {
    p: new THREE.Vector3(s[0], y, s[2]),
    l: new THREE.Vector3(
      s[0] + Math.sin(a) * 40 * Math.cos(pt),
      y + Math.sin(pt) * 40,
      s[2] + Math.cos(a) * 40 * Math.cos(pt),
    ),
  };
}
function f1SeatMenu() {
  panel(
    'Estrades du circuit',
    '<div class="gbtns"><button data-a="r"><b>Nouvelle course</b><br>3 tours</button>' +
      '<button data-a="s"><b>Se lever</b></button></div>',
    a => {
      closeMenu();
      if (a === 'r') f1StartRace(3, true);
      else standUp();
    },
  );
  $('menu').classList.add('tvm');
}

/* ---------- glissières : murs minces à ±F1.WL du centre (autos et joueur à pied) ----------
   st = {i, px, pz} : échantillon et position de l'image précédente ; on ne peut pas traverser la ligne du mur,
   ni de la piste vers le gazon, ni du gazon vers la piste (entrées : voie des stands, portail). */
function wallFix(p, st, r, u) {
  /* téléporté (départ, garage, action) : pas de mur à traverser entre les deux positions */
  if (st.px != null && (st.px - p.x) ** 2 + (st.pz - p.z) ** 2 > 9) st.px = null;
  const P0 = st.i >= 0 ? F1.P[st.i] : null;
  st.i = !P0 || (P0[0] - p.x) ** 2 + (P0[1] - p.z) ** 2 > 900 ? f1Near(p.x, p.z) : f1Near(p.x, p.z, st.i, 6, 6);
  const i = st.i,
    lat = f1Lat(p.x, p.z, i),
    lp = st.px == null ? lat : f1Lat(st.px, st.pz, i),
    sd = lat >= 0 ? 1 : -1;
  if (F1.wall[sd > 0 ? 0 : 1][i] && Math.sign(lp) === sd) {
    const W = F1.WL,
      a = Math.abs(lp),
      b = Math.abs(lat);
    /* côté piste avant → rester en deçà ; côté gazon avant → rester au-delà */
    const lim = a < W ? W - r : W + r,
      bad = a < W ? b > lim : b < lim;
    if (bad) {
      const n = F1.Nn[i],
        d = (lim - b) * sd;
      p.x += n[0] * d;
      p.z += n[1] * d;
      if (u) {
        const into = a < W ? sd : -sd,
          vn = (u.vx * n[0] + u.vz * n[1]) * into;
        if (vn > 0) {
          u.vx -= 1.35 * vn * n[0] * into;
          u.vz -= 1.35 * vn * n[1] * into;
          u.vx *= 0.9;
          u.vz *= 0.9;
          if (PV.driving && PV.car && PV.car.userData === u && vn > 6) PV.shake = Math.max(PV.shake, 0.3);
        }
      }
    }
  }
  st.px = p.x;
  st.pz = p.z;
}
const pw = { i: -1, px: null, pz: null };
function f1Walls() {
  const P = PV.player.position,
    [bx0, bx1, bz0, bz1] = F1.box;
  if (PV.inside >= 0 || P.x < bx0 - 30 || P.x > bx1 + 30 || P.z < bz0 - 30 || P.z > bz1 + 30) {
    pw.px = null;
    for (const k of F1.cars) if (k.userData.f1w) k.userData.f1w.px = null;
    return;
  }
  const list = PV.driving && PV.car && !PV.car.userData.f1 ? [...F1.cars, PV.car] : F1.cars;
  for (const k of list) {
    const u = k.userData;
    u.f1w ||= { i: -1, px: null, pz: null };
    wallFix(k.position, u.f1w, u.rad, u);
  }
  if (PV.driving) pw.px = null;
  else if (!PV.pose) wallFix(P, pw, 0.35, null);
}

/* ---------- boucle ---------- */
export function updateF1(dt) {
  if (!F1.grp) return;
  f1Walls();
  f1Buttons();
  {
    const P = PV.player.position,
      [bx0, bx1, bz0, bz1] = F1.box,
      near = PV.inside < 0 && P.x > bx0 - 12 && P.x < bx1 + 8 && P.z > bz0 - 8 && P.z < bz1 + 50,
      /* bouton seulement SUR la piste (à pied ou en F1), pas ailleurs au circuit (Jul) */
      onTrack = near && P.z < bz1 + 4 && onF1Track(P.x, P.z, f1Near(P.x, P.z)),
      canGo = onTrack && !F1R.on && !F1R.podiumT && (!PV.driving || PV.car.userData.f1) && !PV.pose;
    const d1 = canGo ? 'block' : 'none',
      d2 = F1R.me && F1R.phase === 'go' && PV.driving ? 'block' : 'none';
    if (F1R.go.style.display !== d1) F1R.go.style.display = d1;
    if (F1R.turbo.style.display !== d2) F1R.turbo.style.display = d2;
    if (d2 === 'block') {
      const tx = PV.t < F1R.boostT ? '🚀🚀🚀' : 'TURBO ×' + F1R.boost;
      if (F1R.turbo.textContent !== tx) F1R.turbo.textContent = tx;
      F1R.turbo.style.opacity = F1R.boost > 0 || PV.t < F1R.boostT ? '1' : '0.45';
    }
    if (near && P.z < F1.gate[1] - 1 && !F1R.on && !F1R.hinted) {
      F1R.hinted = true;
      toast('Circuit des Aurores! Va sur la piste pour lancer une course.', 4500);
    }
    /* arches des Aurores qui ondulent (seulement de près) */
    if (near) F1.aurora.forEach(m => m.color.setScalar(0.75 + 0.25 * Math.sin(PV.t * 2.2)));
  }
  /* regard libre dans les estrades */
  if (F1R.seat) {
    if (!(PV.pose && PV.pose.extra === 'f1')) {
      F1R.seat = null;
      if (F1R.watch) endRace();
    } else {
      F1R.look += angD(F1R.lastYaw, PV.camYaw) - (PV.JOYX || 0) * dt * 1.5;
      F1R.lookP -= (PV.JOYY || 0) * dt * 0.9;
      F1R.lastYaw = PV.camYaw;
      F1R.look = Math.max(-1.9, Math.min(1.9, F1R.look));
      F1R.lookP = Math.max(-0.5, Math.min(0.6, F1R.lookP));
    }
  }
  if (F1R.podiumT && PV.t > F1R.podiumT) endPodium();
  /* monoplaces garées cachées de loin (aréna, stades : ~10 appels de dessin) */
  if (!F1R.on && PV.t > F1R.visT) {
    F1R.visT = PV.t + 0.5;
    const P = PV.player.position;
    F1.det.visible = Math.hypot(P.x - 350, P.z + 200) < 125;
    for (const k of F1.cars)
      k.visible = (PV.driving && PV.car === k) || Math.hypot(k.position.x - P.x, k.position.z - P.z) < 110;
  }
  if (!F1R.on) return;
  const me = F1R.me;
  /* le joueur a quitté son auto : course abandonnée */
  if (me && !(PV.driving && PV.car === me.k) && !F1R.podiumT) {
    endRace(F1R.phase === 'done' ? null : 'Course abandonnée.');
    return;
  }
  /* trop loin (regarder) */
  const P = PV.player.position;
  if (F1R.watch && (P.x < F1.box[0] - 60 || P.x > F1.box[1] + 60 || P.z > F1.box[3] + 60)) {
    endRace();
    return;
  }
  F1R.t += dt;
  const N = F1.N;
  if (F1R.phase === 'lights') {
    const n = Math.min(5, Math.floor(F1R.t / 0.8));
    if (n !== F1R.lit) {
      F1R.lit = n;
      setLights(n);
      if (n >= 1) tone(440, 0.18, 0, 'square', 0.05);
    }
    if (me) {
      /* l'auto du joueur reste sur sa place jusqu'au vert */
      const u = me.k.userData;
      u.vx = u.vz = u.w = 0;
      placeOn(me.k, me.i, f1Lat(me.k.position.x, me.k.position.z, me.i));
      showHud(lightsHtml(n) + `<div style="margin-top:4px">${F1R.laps} tours · pars au VERT · TURBO ×3</div>`);
    }
    if (F1R.t > 4.0 + ((F1.N * 7) % 10) / 20) {
      F1R.phase = 'go';
      F1R.t = 0;
      setLights(0, true);
      tone(880, 0.5, 0, 'square', 0.06);
      for (const r of F1R.racers) r.lapT0 = 0;
      if (me) {
        toast('GO!', 1200);
        if (PV.CAMFN === introCam) PV.CAMFN = null;
        PV.camYaw = me.k.userData.h;
      }
    }
    return;
  }
  if (F1R.phase === 'go' && F1R.t > 3) setLights(0);
  if (me && F1R.boostT && PV.t > F1R.boostT) {
    F1R.boostT = 0;
    turboOff(me.k);
  }
  /* progression de chaque auto */
  for (const r of F1R.racers) {
    const k = r.k,
      j = f1Near(k.position.x, k.position.z, r.i, 6, 24);
    if (j !== r.i) {
      if (r.i > N - 40 && j < 40) {
        /* ligne franchie */
        if (r.lap >= 1) {
          const lt = F1R.t - r.lapT0;
          if (!r.best || lt < r.best) r.best = lt;
          if (r.me && r.lap < F1R.laps) toast('Tour ' + r.lap + ' : ' + fmt(lt), 1800);
        }
        r.lap++;
        r.lapT0 = F1R.t;
        if (r.lap > F1R.laps && !r.fin) r.fin = F1R.t;
      } else if (r.i < 40 && j > N - 40) r.lap--; /* recul sur la ligne */
      r.i = j;
    }
    /* pilote du jeu coincé ou sorti loin : remis sur la piste */
    if (!r.me) {
      const sp = Math.abs(k.userData.vf),
        off = Math.abs(f1Lat(k.position.x, k.position.z, r.i));
      r.stuck = sp < 3 || off > 18 ? r.stuck + dt : 0;
      if (r.stuck > 2.5 && (!me || me.k.position.distanceTo(k.position) > 12)) {
        placeOn(k, r.i, 0, 8);
        r.lane = 0;
        r.stuck = 0;
      }
    }
  }
  const ord = [...F1R.racers].sort((a, b) =>
    a.fin && b.fin ? a.fin - b.fin : a.fin ? -1 : b.fin ? 1 : prog(b) - prog(a),
  );
  if (me) {
    const pos = ord.indexOf(me) + 1;
    if (me.fin && F1R.phase === 'go') {
      F1R.phase = 'done';
      me.k.userData.out = 'Sortir de la F1';
      F1R.t = 0;
      f1Finish(pos, ord);
    } else if (F1R.phase === 'go') {
      const lap = Math.max(1, Math.min(F1R.laps, me.lap)),
        off = !onF1Track(me.k.position.x, me.k.position.z, me.i),
        far = Math.abs(f1Lat(me.k.position.x, me.k.position.z, me.i)) > 24;
      showHud(
        `Tour ${lap}/${F1R.laps} · <b>${f1Ord(pos)}</b>/8 · ${fmt(F1R.t)}` +
          (far ? '<br>Retourne sur la piste!' : off ? '' : me.best ? `<br>Meilleur tour ${fmt(me.best)}` : ''),
      );
      /* gazon : ça ralentit */
      if (off) {
        const u = me.k.userData,
          f = Math.exp(-dt * 0.9);
        u.vx *= f;
        u.vz *= f;
      }
    } else showHud(null);
  } else if (F1R.watch) {
    const lead = ord[0];
    showHud(
      lead.fin
        ? `Victoire : ${F1_TEAMS[lead.k.userData.team].n}`
        : `Tour ${Math.max(1, Math.min(F1R.laps, lead.lap))}/${F1R.laps} · en tête : ${F1_TEAMS[lead.k.userData.team].n}`,
    );
    if (ord.every(r => r.fin)) {
      F1R.phase = 'done';
      if (F1R.t - ord[7].fin > 8) f1StartRace(F1R.laps, true);
    }
  }
  /* autos du jeu hors piste : freinées par le gazon */
  for (const r of F1R.racers)
    if (!r.me && !onF1Track(r.k.position.x, r.k.position.z, r.i)) {
      const u = r.k.userData,
        f = Math.exp(-dt * 0.6);
      u.vx *= f;
      u.vz *= f;
    }
}

/* ---------- arrivée ---------- */
const PRIZE = [3000, 2000, 1000, 500, 300, 200, 150, 100];
function f1Finish(pos, ord) {
  const me = F1R.me,
    gain = PRIZE[pos - 1];
  PV.money += gain;
  hud();
  const list = ord
    .slice(0, 3)
    .map((r, k) => `${k + 1}. ${r.me ? 'Toi' : F1_TEAMS[r.k.userData.team].drv} (${F1_TEAMS[r.k.userData.team].n})`)
    .join('<br>');
  showHud(`<b>${f1Ord(pos)} place!</b> +${gain} $<br><span style="font-weight:400">${list}</span>`);
  toast(pos === 1 ? 'VICTOIRE! Drapeau à damier!' : 'Arrivée : ' + f1Ord(pos) + ' place. +' + gain + ' $', 4000);
  tone(pos <= 3 ? 660 : 440, 0.25, 0, 'triangle', 0.08);
  F1R.results = { pos, best: me.best };
  /* top 3 : podium dans 4 s (on ralentit d'abord) */
  f1Fireworks(pos === 1 ? 14 : pos <= 3 ? 8 : 0);
  if (pos <= 3) {
    F1R.podiumPos = pos;
    F1R.podiumT = PV.t + 4;
    F1R.podiumStage = 0;
  }
}
function endPodium() {
  if (F1R.podiumStage === 0) {
    /* monter sur le podium : on sort de l'auto, les 2 autres pilotes montent aussi */
    F1R.podiumStage = 1;
    F1R.podiumT = PV.t + 7;
    const Pd = F1.podium,
      k = F1R.podiumPos - 1,
      st = Pd.steps[k];
    if (PV.driving) {
      PV.car.userData.vx = PV.car.userData.vz = PV.car.userData.w = 0;
      PV.driving = false;
      PV.player.visible = true;
      hud();
    }
    endRace();
    setPose('stand', st[0], st[2], 0, 'f1pod', [Pd.x, Pd.z + 4], st[1]);
    PV.pose.cam = true;
    const others = [0, 1, 2].filter(q => q !== k);
    Pd.drivers.forEach((d, q) => {
      const s2 = Pd.steps[others[q]];
      d.position.set(s2[0], s2[1], s2[2]);
      d.visible = true;
    });
    PV.CAMFN = () => ({
      p: new THREE.Vector3(Pd.x, 3.2, Pd.z + 9),
      l: new THREE.Vector3(Pd.x, 1.9, Pd.z),
    });
    toast(F1R.podiumPos === 1 ? 'Sur la plus haute marche!' : 'Sur le podium!', 3500);
    return;
  }
  F1R.podiumT = 0;
  F1.podium.drivers.forEach(d => (d.visible = false));
  if (PV.pose && PV.pose.extra === 'f1pod') standUp();
}
