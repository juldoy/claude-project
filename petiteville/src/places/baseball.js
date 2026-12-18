import * as THREE from 'three';
import { PV } from '../core/state.js';
import { noise, tone } from '../audio.js';
import { SKINS, person, walkAnim } from '../characters.js';
import { PI, scene } from '../core/engine.js';
import { M, box, colliders, emit, label, tex } from '../core/textures.js';
import { STADE, cheer, nearStade, organCharge, startWave } from './stadium.js';
import { splash } from '../player/swim.js';
import { toast } from '../ui/hud.js';
import { propPole } from '../world/props.js';

/* ---------- MATCH DE BASEBALL simulé au Stade de la Baie ----------
   Coordonnées locales (u, v) : u vers le champ centre (+x), v vers le champ droit / la mer (+z), marbre en (0, 0). */
export const BSB = {
  teams: [
    { n: 'PÉLICANS', short: 'PTV', shirt: 0xf4f4f4, pants: 0xf4f4f4, cap: 0x0e6e74, bench: 1 },
    { n: 'BISONS', short: 'BCE', shirt: 0x8e8e93, pants: 0x6d6d72, cap: 0x7b1e2b, bench: -1 },
  ],
  inning: 1,
  top: true, // haut de manche : les visiteurs (BISONS) frappent
  outs: 0,
  balls: 0,
  strikes: 0,
  runs: [[], []],
  hits: [0, 0],
  bases: [null, null, null, null], // 1..3 = coureurs
  phase: 'start',
  t: 2,
  batter: null,
  ball: null,
  fly: null, // trajectoire de la balle
  swingT: -9,
  windT: -9,
  umpT: -9,
  msg: '',
  msgT: -9,
  sb: null, // tableau indicateur {cv, g, tex}
  actors: [],
  umps: [],
  floats: [], // balles qui flottent dans la baie
};
export const BASES = [
  [0, 0],
  [10.6, 10.6],
  [21.2, 0],
  [10.6, -10.6],
];
/* positions défensives : P, C, 1B, 2B, SS, 3B, LF, CF, RF */
export const FIELD = [
  [10, 0],
  [-1.3, 0],
  [14.5, 9.5],
  [20, 4.5],
  [18, -5.5],
  [13.5, -10],
  [36, -21],
  [42, 0],
  [36, 21],
];
export const W = (u, v) => [STADE.hx + u, STADE.hz + v];
const offense = () => (BSB.top ? 1 : 0);
const defense = () => (BSB.top ? 0 : 1);
const benchPos = (team, i) => {
  const s = BSB.teams[team].bench;
  const x = -3.6 + i * 0.9;
  return [7.6 + x * 0.707 - 0.67, s * (18.6 + x * 0.707 + 0.67)];
};
const say = (m, big) => {
  BSB.msg = m;
  BSB.msgT = PV.t;
  drawScoreboard();
  if (big && PV.inside < 0) {
    const p = PV.player.position;
    if (Math.hypot(p.x - STADE.hx - 20, p.z - STADE.hz) < 70) toast(m);
  }
};
const sfx = fn => {
  const v = nearStade();
  if (v > 0.05) fn(v);
};
function makeBallPlayer(team, i) {
  const T = BSB.teams[team];
  const g = person(T.shirt, T.pants, SKINS[(i * 3 + team) % 5], [0x3b2a1a, 0x111111, 0x8a5a2b][i % 3], false, {
    hat: 'cap',
    hatC: T.cap,
    plain: true,
    top: 'long',
    build: 'fit',
    shoe: 0x111111,
  });
  const num = label(
    String(((i * 7 + team * 3) % 40) + 2),
    T.n === 'PÉLICANS' ? '#ffffff' : '#8e8e93',
    '#0e3550',
    0.3,
    0.16,
    g,
  );
  num.position.set(0, 1.28, -0.16);
  num.rotation.y = PI;
  const glove = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 6), M(0x6d4c2a, 0.7));
  glove.scale.set(1, 1.2, 0.6);
  glove.position.set(0, -0.68, 0.05);
  g.userData.arms[0].add(glove);
  const pivot = new THREE.Group();
  pivot.position.set(0, 1.22, 0);
  const bat = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.055, 0.86, 8), M(0xc8a165, 0.5));
  bat.position.set(0, 0.43, 0);
  pivot.add(bat);
  pivot.visible = false;
  g.add(pivot);
  const a = { g, team, i, q: [], sp: 5, role: 'bench', face: 0, glove, pivot, bat, base: 0 };
  BSB.actors.push(a);
  return a;
}
export function buildBaseball() {
  const { hx, hz, fence } = STADE;
  /* ----- terrain ----- */
  {
    const grass = tex((g, S) => {
      for (let i = 0; i < 8; i++) {
        g.fillStyle = i % 2 ? '#3f8f3a' : '#4aa244';
        g.fillRect(0, (i * S) / 8, S, S / 8);
      }
    });
    grass.repeat.set(6, 6);
    const gm = new THREE.MeshStandardMaterial({ map: grass, roughness: 0.95 });
    const flat = (geo, mat, x, z, y) => {
      const m = new THREE.Mesh(geo, mat);
      m.rotation.x = -PI / 2;
      m.position.set(x, y, z);
      m.receiveShadow = true;
      scene.add(m);
      return m;
    };
    flat(new THREE.CircleGeometry(STADE.r0, 64), M(0x3c8a37, 0.95), hx, hz, 0.02);
    flat(new THREE.CircleGeometry(fence, 72, -PI / 4, PI / 2), gm, hx, hz, 0.03);
    const dirt = M(0xb5835a, 1);
    flat(new THREE.RingGeometry(fence - 3, fence, 60, 1, -PI / 4, PI / 2), dirt, hx, hz, 0.04);
    flat(new THREE.CircleGeometry(26, 48, -PI / 4, PI / 2), dirt, hx, hz, 0.05);
    const sq = flat(new THREE.PlaneGeometry(12.6, 12.6), gm, hx + 10.6, hz, 0.06);
    sq.rotation.z = PI / 4;
    flat(new THREE.CircleGeometry(2.4, 24), dirt, hx + 10, hz, 0.07);
    flat(new THREE.CircleGeometry(3.4, 24), dirt, hx, hz, 0.07);
    box(1.4, 0.3, 1.4, 0xb5835a, hx + 10, 0, hz, { shadow: false });
    box(0.15, 0.04, 0.6, 0xffffff, hx + 10, 0.3, hz, { shadow: false });
    for (let k = 1; k < 4; k++) {
      const [x, z] = W(...BASES[k]);
      box(0.6, 0.12, 0.6, 0xffffff, x, 0.02, z, {});
    }
    box(0.6, 0.05, 0.6, 0xffffff, hx, 0.03, hz, { shadow: false });
    for (const s of [-1, 1]) {
      const l = box(fence, 0.02, 0.12, 0xffffff, 0, 0.05, 0, { shadow: false });
      l.position.set(hx + (Math.cos((s * PI) / 4) * fence) / 2, 0.06, hz + (Math.sin((s * PI) / 4) * fence) / 2);
      l.rotation.y = (-s * PI) / 4;
      /* poteau de démarcation (jaune) */
      const [x, z] = W(Math.cos((s * PI) / 4) * fence, Math.sin((s * PI) / 4) * fence);
      box(0.22, 12, 0.22, 0xffd600, x, 0, z, { col: true });
    }
    /* clôture du champ extérieur */
    const fm = M(0x1b5e20, 0.8);
    const n = 30;
    for (let k = 0; k < n; k++) {
      const a0 = -PI / 4 + (k / n) * (PI / 2),
        a1 = -PI / 4 + ((k + 1) / n) * (PI / 2),
        am = (a0 + a1) / 2,
        len = 2 * fence * Math.sin((a1 - a0) / 2) + 0.05;
      const [x, z] = W(Math.cos(am) * fence, Math.sin(am) * fence);
      const w = box(len, 2.6, 0.3, 0, x, 0, z, { mat: fm });
      w.rotation.y = -am - PI / 2;
      box(len, 0.12, 0.34, 0xffd600, x, 2.6, z, { shadow: false }).rotation.y = -am - PI / 2;
      const [xa, za] = W(Math.cos(a0) * fence, Math.sin(a0) * fence),
        [xb, zb] = W(Math.cos(a1) * fence, Math.sin(a1) * fence);
      colliders.push({
        x0: Math.min(xa, xb) - 0.2,
        x1: Math.max(xa, xb) + 0.2,
        z0: Math.min(za, zb) - 0.2,
        z1: Math.max(za, zb) + 0.2,
        h: 99,
      });
    }
  }
  /* ----- abris des joueurs ----- */
  for (const team of [0, 1]) {
    const s = BSB.teams[team].bench;
    const g = new THREE.Group();
    const [x, z] = W(7.6, s * 18.6);
    g.position.set(x, 0, z);
    g.rotation.y = (-s * PI) / 4;
    scene.add(g);
    const P = { parent: g };
    box(10, 2.6, 0.25, 0x263238, 0, 0, s * 1.5, P);
    box(10.4, 0.2, 3.2, BSB.teams[team].cap, 0, 2.6, s * 0.2, P);
    box(10, 0.45, 0.6, 0x5d4037, 0, 0, s * 0.95, P);
    box(10, 1, 0.12, 0x9e9e9e, 0, 0, -s * 1.3, P);
    const lb = label(BSB.teams[team].n, '#' + BSB.teams[team].cap.toString(16).padStart(6, '0'), '#ffffff', 4, 0.6, g);
    lb.position.set(0, 2.25, -s * 1.38);
    if (s < 0) lb.rotation.y = 0;
    else lb.rotation.y = PI;
  }
  /* ----- tableau indicateur (champ gauche-centre) ----- */
  {
    const [x, z] = W(53, -28);
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    g.rotation.y = Math.atan2(STADE.hx - x, STADE.hz - z);
    scene.add(g);
    for (const px of [-8, 8]) box(0.8, 6, 0.8, 0x37474f, px, 0, 0, { parent: g });
    box(23, 12, 0.8, 0x263238, 0, 5.5, -0.5, { parent: g });
    const cv = document.createElement('canvas');
    cv.width = 1024;
    cv.height = 512;
    const t = new THREE.CanvasTexture(cv);
    t.encoding = THREE.sRGBEncoding;
    const m = new THREE.Mesh(
      new THREE.PlaneGeometry(22, 11),
      new THREE.MeshBasicMaterial({ map: t, toneMapped: false }),
    );
    m.position.set(0, 11.5, 0);
    g.add(m);
    BSB.sb = { cv, t };
    colliders.push({ x0: x - 9, x1: x + 9, z0: z - 9, z1: z + 9, h: 99 });
    const lp = new THREE.Mesh(new THREE.SphereGeometry(0.3, 8, 6), emit(0xfff3c4));
    propPole(x + 12, z + 6, 5, 0x37474f, lp);
  }
  /* ----- équipes, arbitres, balle ----- */
  const cw = PV.curWhere;
  PV.curWhere = -1;
  for (const team of [0, 1]) for (let i = 0; i < 9; i++) makeBallPlayer(team, i);
  for (let k = 0; k < 3; k++) {
    const g = person(0x1a237e, 0x212121, SKINS[(k + 2) % 5], 0x222222, false, {
      hat: 'cap',
      hatC: 0x111111,
      plain: true,
      top: 'long',
      shoe: 0x111111,
    });
    const at = [
      [-2.5, 0, PI / 2],
      [16.5, 12.5, -PI * 0.75],
      [15.5, -12.5, -PI * 0.25],
    ][k];
    const [x, z] = W(at[0], at[1]);
    g.position.set(x, 0, z);
    g.rotation.y = at[2];
    BSB.umps.push({ g, k });
  }
  PV.curWhere = cw;
  BSB.ball = new THREE.Mesh(new THREE.SphereGeometry(0.15, 10, 8), M(0xffffff, 0.4));
  BSB.ball.visible = false;
  scene.add(BSB.ball);
  newGame();
}
/* ---------- déroulement ---------- */
function goTo(a, pts, sp = 5, role) {
  a.q = pts.map(p => W(p[0], p[1]));
  a.sp = sp;
  if (role) a.role = role;
}
function placeTeams(instant) {
  const d = defense(),
    o = offense();
  for (const a of BSB.actors) {
    a.pivot.visible = false;
    if (a.team === d) {
      a.glove.visible = true;
      a.role = a.i === 1 ? 'catcher' : 'field';
      goTo(a, [FIELD[a.i]], 6);
    } else {
      a.glove.visible = false;
      a.role = 'bench';
      goTo(a, [benchPos(o, a.i)], 5);
    }
    if (instant && a.q.length) {
      const [x, z] = a.q[a.q.length - 1];
      a.g.position.set(x, 0, z);
      a.q = [];
    }
  }
}
export function newGame() {
  if (window.__PV_TEST) window.__bsb = BSB;
  Object.assign(BSB, { inning: 1, top: true, outs: 0, balls: 0, strikes: 0, runs: [[], [0]], hits: [0, 0] });
  BSB.bases = [null, null, null, null];
  BSB.next = [0, 0];
  placeTeams(true);
  BSB.batter = null;
  BSB.phase = 'start';
  BSB.t = 1.5;
  say('PLAY BALL!');
  updateActors(0, true);
}
function callBatter() {
  const o = offense(),
    i = BSB.next[o] % 9;
  BSB.next[o]++;
  const a = BSB.actors.find(a => a.team === o && a.i === i);
  BSB.batter = a;
  a.pivot.visible = true;
  goTo(
    a,
    [
      [-1, -3],
      [0, -0.95],
    ],
    3.2,
    'batter',
  );
  BSB.balls = BSB.strikes = 0;
  BSB.phase = 'walkup';
  drawScoreboard();
}
function toBench(a) {
  a.pivot.visible = false;
  a.base = 0;
  const [u, v] = benchPos(a.team, a.i);
  goTo(
    a,
    [
      [u - 3, v * 0.75],
      [u, v],
    ],
    4.5,
    'bench',
  );
}
function addRun(n = 1) {
  const o = offense(),
    R = BSB.runs[o];
  R[R.length - 1] += n;
}
/* avance les coureurs ; n = nombre de buts pour le frappeur (4 = circuit), force = but sur balles */
function advance(n, force) {
  const B = BSB.bases,
    nb = [null, null, null, null];
  let scored = 0;
  if (force) {
    let k = 1;
    while (k <= 3 && B[k]) k++;
    for (let j = 1; j <= 3; j++) if (B[j]) nb[j] = B[j];
    if (k === 4) {
      scored = 1;
      const r = B[3];
      runTo(r, 4);
      for (let j = 3; j > 1; j--) nb[j] = B[j - 1];
    } else for (let j = k; j > 1; j--) nb[j] = B[j - 1];
    for (let j = 2; j <= 3; j++) if (nb[j] && nb[j] !== B[j]) runTo(nb[j], j);
    nb[1] = BSB.batter;
  } else {
    for (let j = 3; j >= 1; j--) {
      const r = B[j];
      if (!r) continue;
      const to = j + n;
      if (to >= 4) scored++;
      else nb[to] = r;
      runTo(r, Math.min(4, to));
    }
    if (n >= 4) scored++;
    else nb[n] = BSB.batter;
  }
  const b = BSB.batter;
  b.pivot.visible = false;
  runTo(b, Math.min(4, n), n >= 4 ? 4.6 : 7);
  BSB.bases = nb;
  if (scored) {
    addRun(scored);
    setTimeout(() => cheer(1, 3), 1200);
  }
}
function runTo(a, to, sp = 7) {
  const pts = [];
  for (let k = a.base + 1; k <= to; k++) pts.push(BASES[k % 4]);
  a.role = 'run';
  a.q = pts.map(p => W(p[0], p[1]));
  a.sp = sp;
  a.base = to;
  a.onArrive = to >= 4 ? () => toBench(a) : null;
}
function out(msg) {
  BSB.outs++;
  say(msg + (BSB.outs < 3 ? ' · ' + BSB.outs + (BSB.outs > 1 ? ' retraits' : ' retrait') : ''), false);
  BSB.umpT = PV.t;
}
function endAtBat() {
  BSB.batter = null;
  if (BSB.outs >= 3) {
    BSB.phase = 'switch';
    BSB.t = 7;
    for (let k = 1; k <= 3; k++) if (BSB.bases[k]) toBench(BSB.bases[k]);
    BSB.bases = [null, null, null, null];
    const end = !BSB.top && BSB.inning >= 9;
    if (end) {
      const [h, v] = [sum(0), sum(1)];
      say(
        'FIN DE LA PARTIE · ' + (h > v ? 'Les PÉLICANS gagnent!' : h < v ? 'Les BISONS gagnent!' : 'Match nul!'),
        true,
      );
      BSB.phase = 'final';
      BSB.t = 30;
      if (h > v) cheer(1, 5);
      return;
    }
    if (BSB.top) BSB.top = false;
    else {
      BSB.top = true;
      BSB.inning++;
    }
    BSB.outs = BSB.balls = BSB.strikes = 0;
    BSB.runs[offense()].push(0);
    placeTeams(false);
    say('CHANGEMENT DE CÔTÉ');
    organCharge();
    if (BSB.inning === 7 && BSB.top) {
      startWave();
      say('7e MANCHE · ÉTIREMENT!', true);
    } else if (Math.random() < 0.35) startWave();
  } else {
    BSB.phase = 'next';
    BSB.t = 1.6;
  }
}
const sum = t => BSB.runs[t].reduce((a, b) => a + b, 0);
/* trajectoire de la balle */
function flyBall(p0, p1, h, T, onEnd, roll) {
  BSB.ball.visible = true;
  BSB.fly = { p0, p1, h, T, t: 0, onEnd, roll };
}
function nearestFielder(u, v, from = 0) {
  let best = null,
    bd = 1e9;
  for (const a of BSB.actors)
    if (a.team === defense() && a.i >= from && a.i !== 1) {
      const [x, z] = a.q.length ? a.q[a.q.length - 1] : [a.g.position.x, a.g.position.z],
        d = Math.hypot(x - STADE.hx - u, z - STADE.hz - v);
      if (d < bd) {
        bd = d;
        best = a;
      }
    }
  return best;
}
function crack() {
  sfx(v => {
    noise(0.07, 2600, 0.3 * v);
    tone(1500, 0.05, 0, 'square', 0.06 * v);
  });
}
function resolvePitch() {
  const r = Math.random(),
    b = BSB.batter;
  const glove = () => {
    BSB.ball.visible = false;
    sfx(v => noise(0.05, 380, 0.15 * v));
  };
  if (r < 0.34) {
    glove();
    BSB.balls++;
    if (BSB.balls >= 4) {
      say('BUT SUR BALLES');
      advance(1, true);
      return endAtBat();
    }
    say('BALLE ' + BSB.balls);
  } else if (r < 0.62) {
    if (r >= 0.48) BSB.swingT = PV.t;
    glove();
    BSB.strikes++;
    BSB.umpT = PV.t;
    if (BSB.strikes >= 3) {
      out('RETIRÉ SUR TROIS PRISES');
      toBench(b);
      return endAtBat();
    }
    say('PRISE ' + BSB.strikes);
  } else if (r < 0.76) {
    BSB.swingT = PV.t;
    crack();
    BSB.strikes = Math.min(2, BSB.strikes + 1);
    say('FAUSSE BALLE');
    const th = (Math.random() < 0.5 ? 1 : -1) * (1.7 + Math.random() * 1.2),
      rr = STADE.r0 + 3 + Math.random() * 10;
    flyBall([0, 1, 0], [Math.cos(th) * rr, 1.2 + (rr - STADE.r0) * 0.55, Math.sin(th) * rr], 8, 1.4, () => {
      BSB.ball.visible = false;
      cheer(0.3, 1);
    });
    BSB.phase = 'play';
    BSB.t = 1.8;
    BSB.after = () => {
      BSB.phase = 'next';
      BSB.t = 0.6;
    };
    return;
  } else return inPlay();
  BSB.phase = 'next';
  BSB.t = 1.2;
}
function inPlay() {
  BSB.swingT = PV.t;
  crack();
  BSB.phase = 'play';
  BSB.t = 99;
  const r = Math.random(),
    b = BSB.batter;
  const o = offense();
  if (r < 0.31) {
    /* roulant : un joueur d'avant-champ attrape et relaie au premier but */
    const fi = [0, 2, 3, 4, 5][Math.floor(Math.random() * 5)];
    const f = BSB.actors.find(a => a.team === defense() && a.i === fi);
    const [x, z] = f.q.length ? f.q[f.q.length - 1] : [f.g.position.x, f.g.position.z];
    const u = x - STADE.hx + (Math.random() - 0.5) * 3,
      v = z - STADE.hz + (Math.random() - 0.5) * 3;
    goTo(f, [[u, v]], 6, 'field');
    b.pivot.visible = false;
    runTo(b, 1, 6.5);
    b.onArrive = () => toBench(b);
    flyBall([0, 0.9, 0], [u, 0.3, v], 0.4, Math.hypot(u, v) / 22, () => {
      const first = f.i === 2 ? BSB.actors.find(a => a.team === defense() && a.i === 3) : null;
      const tgt = f.i === 2 ? [10.6, 10.6] : BASES[1];
      if (first) goTo(first, [tgt], 7);
      flyBall([u, 1.4, v], [tgt[0], 1.2, tgt[1]], 1.2, Math.max(0.35, Math.hypot(u - tgt[0], v - tgt[1]) / 30), () => {
        BSB.ball.visible = false;
        out('RETIRÉ AU PREMIER');
        goTo(f, [FIELD[f.i]], 4);
        if (first) goTo(first, [FIELD[3]], 4);
        endAtBat();
      });
    });
    return;
  }
  if (r < 0.62) {
    /* chandelle attrapée */
    const fi = [3, 4, 5, 6, 7, 8, 6, 7, 8][Math.floor(Math.random() * 9)];
    const f = BSB.actors.find(a => a.team === defense() && a.i === fi);
    const [x, z] = f.q.length ? f.q[f.q.length - 1] : [f.g.position.x, f.g.position.z];
    const u = x - STADE.hx + (Math.random() - 0.5) * 8,
      v = z - STADE.hz + (Math.random() - 0.5) * 8;
    goTo(f, [[u, v]], 6.5, 'field');
    b.pivot.visible = false;
    runTo(b, 1, 6);
    b.onArrive = () => toBench(b);
    const T = 2.4 + Math.hypot(u, v) / 40;
    flyBall([0, 1, 0], [u, 1.6, v], 14 + Math.random() * 8, T, () => {
      BSB.ball.visible = false;
      out('RETIRÉ SUR UN BALLON');
      goTo(f, [FIELD[f.i]], 4);
      if (b.q.length) toBench(b);
      endAtBat();
    });
    return;
  }
  /* coup sûr */
  const k = Math.random();
  const n = k < 0.58 ? 1 : k < 0.8 ? 2 : k < 0.86 ? 3 : 4;
  BSB.hits[o]++;
  if (n === 4) {
    const water = Math.random() < 0.55;
    const th = water ? 0.25 + Math.random() * 0.5 : -0.75 + Math.random() * 1.2,
      d = water ? 64 + Math.random() * 14 : 58 + Math.random() * 10;
    let u = Math.cos(th) * d,
      v = Math.sin(th) * d;
    if (water && STADE.hz + v < 62) v = 62 - STADE.hz + Math.random() * 6;
    say(water ? 'CIRCUIT DANS LA BAIE!' : 'CIRCUIT!', true);
    cheer(1, 5);
    flyBall([0, 1, 0], [u, 0.15, v], 26, 3.6, () => {
      const [x, z] = W(u, v);
      if (z > 59.3) {
        splash(new THREE.Vector3(x, 0, z), true);
        BSB.floats.push({ x, z, t: PV.t });
      } else BSB.ball.visible = false;
      BSB.fly = null;
    });
    advance(4);
    BSB.t = 6.5;
    BSB.after = endAtBat;
    return;
  }
  const th = (Math.random() - 0.5) * (n === 3 ? 1.5 : 1.3),
    d = n === 1 ? 26 + Math.random() * 10 : n === 2 ? 40 + Math.random() * 7 : 46;
  const u = Math.cos(th) * d,
    v = Math.sin(th) * d;
  const f = nearestFielder(u, v, 6);
  goTo(f, [[u + 2, v]], 7, 'field');
  say(['', 'COUP SÛR', 'DOUBLÉ', 'TRIPLÉ'][n], n > 1);
  if (n > 1) cheer(0.7, 2.5);
  advance(n);
  flyBall([0, 1, 0], [u, 0.15, v], n === 1 ? 4 : 9, n === 1 ? 1.3 : 2, () => {
    flyBall([u, 0.15, v], [u + 4, 0.15, v], 0, 0.6, () => {
      flyBall([u + 2, 1.4, v], [20, 1.2, 0], 3, 1.3, () => {
        BSB.ball.visible = false;
        goTo(f, [FIELD[f.i]], 4);
      });
    });
  });
  BSB.t = 4.5;
  BSB.after = endAtBat;
}
/* ---------- mise à jour ---------- */
export function updateBaseball(dt) {
  if (!BSB.sb) return;
  const p = PV.player.position,
    far = Math.hypot(p.x - STADE.hx - 20, p.z - STADE.hz) > 230 || PV.inside >= 0;
  /* balle */
  const F = BSB.fly;
  if (F) {
    F.t += dt;
    const k = Math.min(1, F.t / F.T),
      x = F.p0[0] + (F.p1[0] - F.p0[0]) * k,
      y = F.p0[1] + (F.p1[1] - F.p0[1]) * k + 4 * F.h * k * (1 - k),
      z = F.p0[2] + (F.p1[2] - F.p0[2]) * k;
    BSB.ball.position.set(STADE.hx + x, y, STADE.hz + z);
    if (k >= 1) {
      BSB.fly = null;
      if (F.onEnd) F.onEnd();
    }
  }
  for (let i = BSB.floats.length; i--;) {
    const f = BSB.floats[i];
    BSB.ball.visible = true;
    BSB.ball.position.set(f.x, 0.15 + Math.sin(PV.t * 2) * 0.05, f.z);
    if (PV.t - f.t > 6 || BSB.fly) {
      BSB.floats.splice(i, 1);
      if (!BSB.fly) BSB.ball.visible = false;
    }
  }
  /* machine à états */
  BSB.t -= dt;
  switch (BSB.phase) {
    case 'start':
    case 'next':
      if (BSB.t <= 0) {
        if (!BSB.batter) callBatter();
        else {
          BSB.phase = 'ready';
          BSB.t = 1;
        }
      }
      break;
    case 'switch':
      if (BSB.t <= 0) callBatter();
      break;
    case 'final':
      if (BSB.t <= 0) newGame();
      break;
    case 'walkup':
      if (!BSB.batter.q.length) {
        BSB.phase = 'ready';
        BSB.t = 1.2;
      }
      break;
    case 'ready':
      if (BSB.t <= 0 && actorsSettled()) {
        BSB.phase = 'windup';
        BSB.windT = PV.t;
        BSB.t = 0.8;
      }
      break;
    case 'windup':
      if (BSB.t <= 0) {
        BSB.phase = 'pitch';
        BSB.t = 99;
        flyBall([9.6, 1.9, 0.3], [0, 0.9, 0], 0.15, 0.5, resolvePitch);
      }
      break;
    case 'play':
      if (BSB.t <= 0 && BSB.after) {
        const f = BSB.after;
        BSB.after = null;
        f();
      }
      break;
  }
  updateActors(dt, far);
  if (PV.t - BSB.msgT < 4 && Math.floor(PV.t * 3) !== BSB.blink) {
    BSB.blink = Math.floor(PV.t * 3);
    if (!far) drawScoreboard();
  }
}
function actorsSettled() {
  return BSB.actors.every(a => a.team !== defense() || !a.q.length);
}
function updateActors(dt, far) {
  const pitcher = BSB.actors.find(a => a.team === defense() && a.i === 0);
  for (const a of BSB.actors) {
    const g = a.g,
      P = g.position;
    let moving = false;
    if (a.q.length) {
      const [tx, tz] = a.q[0],
        dx = tx - P.x,
        dz = tz - P.z,
        d = Math.hypot(dx, dz),
        st = a.sp * dt;
      if (d <= st || d < 0.01) {
        P.x = tx;
        P.z = tz;
        a.q.shift();
        if (!a.q.length && a.onArrive) {
          const f = a.onArrive;
          a.onArrive = null;
          f();
        }
      } else {
        P.x += (dx / d) * st;
        P.z += (dz / d) * st;
        g.rotation.y = Math.atan2(dx, dz);
        moving = true;
      }
    }
    if (far) continue;
    const { arms, legs } = g.userData;
    P.y = 0;
    if (moving) {
      walkAnim(g, PV.t * (a.sp > 5 ? 11 : 7) + a.i, a.sp > 5 ? 0.85 : 0.5);
      continue;
    }
    legs[0].rotation.x = legs[1].rotation.x = 0;
    arms[0].rotation.set(0, 0, 0);
    arms[1].rotation.set(0, 0, 0);
    if (a.role === 'bench') {
      g.rotation.y = a.team === 0 ? PI * 0.75 : PI * 0.25;
      legs[0].rotation.x = legs[1].rotation.x = -PI / 2;
      P.y = -0.33;
    } else if (a.role === 'catcher') {
      g.rotation.y = PI / 2;
      legs[0].rotation.x = legs[1].rotation.x = -1.4;
      P.y = -0.42;
      arms[0].rotation.x = -1.3;
    } else if (a.role === 'batter' && BSB.batter === a) {
      g.rotation.y = 0;
      const s = Math.min(1, Math.max(0, (PV.t - BSB.swingT) / 0.28));
      const sw = PV.t - BSB.swingT < 0.9;
      arms[0].rotation.set(-1.1, 0, 0.3);
      arms[1].rotation.set(-1.1, 0, -0.3);
      a.pivot.rotation.set(0, sw ? 0.6 - s * 3.6 : 0.6, sw ? -1.35 : -0.35);
      legs[0].rotation.x = -0.15;
      legs[1].rotation.x = 0.15;
    } else if (a.role === 'run' || a.role === 'field') {
      const [x, z] = W(0, 0);
      if (a.role === 'field') g.rotation.y = Math.atan2(x - P.x, z - P.z);
      if (a === pitcher && (BSB.phase === 'windup' || (BSB.phase === 'pitch' && PV.t - BSB.windT < 1.1))) {
        const k = (PV.t - BSB.windT) / 0.8;
        g.rotation.y = -PI / 2;
        if (k < 1) {
          arms[1].rotation.x = -k * 2.9;
          legs[0].rotation.x = -Math.sin(k * PI) * 1.1;
        } else arms[1].rotation.x = -2.9 + Math.min(1, (k - 1) * 4) * 3.4;
      } else if (a.role === 'field' && a.i > 1) {
        arms[0].rotation.x = arms[1].rotation.x = -0.35;
        legs[0].rotation.x = -0.15;
        legs[1].rotation.x = 0.15;
      }
    }
  }
  if (far) return;
  /* arbitres */
  for (const u of BSB.umps) {
    const { arms, legs } = u.g.userData;
    if (u.k === 0) {
      const crouch = BSB.phase === 'windup' || BSB.phase === 'pitch';
      legs[0].rotation.x = legs[1].rotation.x = crouch ? -0.9 : 0;
      u.g.position.y = crouch ? -0.22 : 0;
      arms[1].rotation.x = PV.t - BSB.umpT < 1 ? -PI * 0.95 : 0;
    } else arms[1].rotation.x = PV.t - BSB.umpT < 1 ? -1.6 : 0;
  }
}
/* ---------- tableau indicateur ---------- */
export function drawScoreboard() {
  const S = BSB.sb;
  if (!S) return;
  const g = S.cv.getContext('2d');
  g.fillStyle = '#0b2e1f';
  g.fillRect(0, 0, 1024, 512);
  g.strokeStyle = '#ffd54f';
  g.lineWidth = 8;
  g.strokeRect(8, 8, 1008, 496);
  g.fillStyle = '#ffd54f';
  g.font = 'bold 44px sans-serif';
  g.textAlign = 'center';
  g.fillText('STADE DE LA BAIE', 512, 62);
  g.font = 'bold 34px monospace';
  const cols = Math.max(9, BSB.inning);
  const x0 = 250,
    cwd = (640 - 120) / cols;
  g.fillStyle = '#ffffff';
  for (let i = 0; i < cols; i++) g.fillText(String(i + 1), x0 + cwd * (i + 0.5), 118);
  g.fillStyle = '#ffd54f';
  g.fillText('P', x0 + 560, 118);
  g.fillText('CS', x0 + 640, 118);
  [1, 0].forEach((t, row) => {
    const y = 175 + row * 62;
    g.textAlign = 'left';
    g.fillStyle = BSB.top === (t === 1) && BSB.phase !== 'final' ? '#ffd54f' : '#ffffff';
    g.fillText(BSB.teams[t].n, 40, y);
    g.textAlign = 'center';
    g.fillStyle = '#ffffff';
    BSB.runs[t].forEach((r, i) => {
      if (i < cols) g.fillText(String(r), x0 + cwd * (i + 0.5), y);
    });
    g.fillStyle = '#ffd54f';
    g.fillText(String(sum(t)), x0 + 560, y);
    g.fillStyle = '#ffffff';
    g.fillText(String(BSB.hits[t]), x0 + 640, y);
  });
  const dots = (lab, n, max, x, c) => {
    g.textAlign = 'left';
    g.fillStyle = '#ffffff';
    g.font = 'bold 30px sans-serif';
    g.fillText(lab, x, 312);
    for (let i = 0; i < max; i++) {
      g.fillStyle = i < n ? c : '#24493a';
      g.beginPath();
      g.arc(x + 20 + i * 40, 345, 14, 0, 7);
      g.fill();
    }
  };
  dots('BALLES', BSB.balls, 3, 60, '#66bb6a');
  dots('PRISES', BSB.strikes, 2, 330, '#ef5350');
  dots('RETRAITS', BSB.outs, 2, 580, '#ffca28');
  g.textAlign = 'center';
  g.fillStyle = '#ffffff';
  g.font = 'bold 30px sans-serif';
  g.fillText((BSB.top ? '▲ ' : '▼ ') + BSB.inning + 'e', 900, 340);
  const fresh = PV.t - BSB.msgT < 4,
    on = !fresh || Math.floor(PV.t * 3) % 2 === 0;
  g.fillStyle = fresh ? '#ffeb3b' : '#80cbc4';
  g.font = 'bold 46px sans-serif';
  if (on && BSB.msg) g.fillText(BSB.msg, 512, 450);
  S.t.needsUpdate = true;
}
