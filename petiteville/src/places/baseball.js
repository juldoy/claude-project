import * as THREE from 'three';
import { PV } from '../core/state.js';
import { noise, tone } from '../audio.js';
import { SKINS, person, walkAnim } from '../characters.js';
import { PI, scene } from '../core/engine.js';
import { M, box, colliders, label, tex } from '../core/textures.js';
import { L2W, STADE, cheer, nearStade, organCharge, rIn, startWave } from './stadium.js';
import { buildJumbo, jumboShow, jumboWatched, updateJumbo } from './jumbotron.js';
import { splash } from '../player/swim.js';
import { toast } from '../ui/hud.js';

/* ---------- MATCH DE BASEBALL simulé au Stade de la Baie ----------
   Coordonnées locales (u, v) : u vers le champ centre, v vers le champ droit, marbre en (0, 0).
   Balle frappée : direction (angle θ), type (roulant, flèche, ballon, chandelle), distance et temps de vol ;
   chaque joueur calcule s'il peut l'atteindre (attrapé, relais au premier, double jeu), sinon coup sûr. */
export const BSB = {
  teams: [], // [local, visiteur], tirées au hasard à chaque partie dans TEAMS (pickTeams)
  dug: [], // abris : {g, lb, roof} par équipe (nom et couleur changent avec les équipes)
  inning: 1,
  top: true, // haut de manche : les visiteurs (teams[1]) frappent
  outs: 0,
  balls: 0,
  strikes: 0,
  runs: [[], [0]],
  hits: [0, 0],
  bases: [null, null, null, null], // 1..3 = coureurs
  next: [0, 0],
  phase: 'start',
  t: 2,
  batter: null,
  ball: null,
  fly: null, // trajectoire de la balle (locale)
  swingT: -9,
  windT: -9,
  umpT: -9,
  msg: '',
  msgT: -9,
  sb: null, // tableau indicateur {cv, t}
  actors: [],
  umps: [],
  floats: [], // balles qui flottent dans la baie
  plays: [], // meilleurs jeux de la partie
  after: null,
  blink: 0,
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
/* ligue : chaque partie oppose deux équipes tirées au hasard (jamais les mêmes que la partie précédente,
   ni un duel déjà vu récemment, même d'une session à l'autre : historique dans localStorage) */
export const TEAMS = [
  { n: 'PÉLICANS', short: 'PTV', shirt: 0xf4f4f4, pants: 0xf4f4f4, cap: 0x0e6e74, css: '#0e6e74' },
  { n: 'BISONS', short: 'BCE', shirt: 0x8e8e93, pants: 0x6d6d72, cap: 0x7b1e2b, css: '#7b1e2b' },
  { n: 'CARCAJOUS', short: 'SAG', shirt: 0x1b1b1b, pants: 0x9e9e9e, cap: 0xf9a825, css: '#c68400' },
  { n: 'HARFANGS', short: 'QUE', shirt: 0xf4f4f4, pants: 0x1a237e, cap: 0x1565c0, css: '#1565c0' },
  { n: 'ORIGNAUX', short: 'ABI', shirt: 0x5d4037, pants: 0xd7ccc8, cap: 0x3e2723, css: '#5d4037' },
  { n: 'GOÉLANDS', short: 'GAS', shirt: 0x0277bd, pants: 0xf4f4f4, cap: 0x01579b, css: '#0277bd' },
  { n: 'CASTORS', short: 'TRV', shirt: 0xbf360c, pants: 0xf4f4f4, cap: 0x4e342e, css: '#bf360c' },
  { n: 'LOUPS', short: 'LAU', shirt: 0x37474f, pants: 0x263238, cap: 0x00897b, css: '#00796b' },
  { n: 'FAUCONS', short: 'SHE', shirt: 0xc62828, pants: 0x212121, cap: 0x111111, css: '#c62828' },
  { n: 'HUARDS', short: 'MEG', shirt: 0x2e7d32, pants: 0xf4f4f4, cap: 0x1b5e20, css: '#2e7d32' },
  { n: 'ESTURGEONS', short: 'LEV', shirt: 0x6a1b9a, pants: 0xe0e0e0, cap: 0x4a148c, css: '#6a1b9a' },
  { n: 'MARMOTTES', short: 'RIM', shirt: 0xff8f00, pants: 0x3e2723, cap: 0x3e2723, css: '#e65100' },
];
export const SURNAMES = [
  'Roy',
  'Gagnon',
  'Tremblay',
  'Côté',
  'Bouchard',
  'Gauthier',
  'Morin',
  'Lavoie',
  'Fortin',
  'Pelletier',
  'Bélanger',
  'Lévesque',
  'Bergeron',
  'Leblanc',
  'Paquette',
  'Girard',
  'Simard',
  'Boucher',
  'Ouellet',
  'Caron',
  'Cloutier',
  'Poirier',
  'Beaulieu',
  'Dubé',
  'Fournier',
  'Lapointe',
  'Mercier',
  'Nadeau',
  'Gingras',
  'Lemieux',
  'Thibault',
  'Martel',
  'Vachon',
  'Drouin',
  'Bédard',
  'Rousseau',
  'Gosselin',
  'Hébert',
  'Picard',
  'Boivin',
  'Lessard',
  'Turcotte',
  'Plante',
  'Brassard',
  'Lacroix',
  'Rioux',
  'Savard',
  'Ménard',
  'Doyon',
  'Laflamme',
  'Gendron',
  'Bilodeau',
  'Charest',
  'Vézina',
  'Sirois',
  'Labrecque',
  'Pouliot',
  'Proulx',
  'Desjardins',
  'Audet',
];
export const POSN = ['L', 'R', '1B', '2B', 'AC', '3B', 'CG', 'CC', 'CD'];
export const W = (u, v) => L2W(u, v);
const offense = () => (BSB.top ? 1 : 0);
const defense = () => (BSB.top ? 0 : 1);
const def = i => BSB.actors.find(a => a.team === defense() && a.i === i);
const benchPos = (team, i) => {
  const s = BSB.teams[team].bench;
  const x = -3.6 + i * 0.9;
  return [7.6 + x * 0.707 - 0.67, s * (18.6 + x * 0.707 + 0.67)];
};
export const sum = t => BSB.runs[t].reduce((a, b) => a + b, 0);
export const avg = a => {
  const s = a.st;
  return ((s.h0 + s.h) / Math.max(1, s.ab0 + s.ab)).toFixed(3).replace(/^0/, '');
};
const nearMe = () => {
  if (PV.inside >= 0) return false;
  const p = PV.player.position,
    [cx, cz] = W(20, 0);
  return Math.hypot(p.x - cx, p.z - cz) < 75;
};
function say(m, big) {
  BSB.msg = m;
  BSB.msgT = PV.t;
  drawScoreboard();
  if (big && nearMe()) toast(m);
}
function sfx(fn) {
  const v = nearStade();
  if (v > 0.05) fn(v);
}
function highlight(txt, w) {
  BSB.plays.push({ txt: txt + ' · ' + BSB.inning + 'e', w });
  BSB.plays.sort((a, b) => b.w - a.w);
  BSB.plays.length = Math.min(BSB.plays.length, 3);
  jumboShow('plays', 7);
}
function makeBallPlayer(team, i, name, num) {
  const T = BSB.teams[team],
    R = Math.random;
  const g = person(T.shirt, T.pants, SKINS[(i * 3 + team) % 5], [0x3b2a1a, 0x111111, 0x8a5a2b][i % 3], false, {
    hat: 'cap',
    hatC: T.cap,
    plain: true,
    top: 'long',
    build: 'fit',
    shoe: 0x111111,
  });
  g.userData.npcFarOk = true; /* corps réaliste visible de loin (estrades) */
  const nl = label(String(num), team === 0 ? '#ffffff' : '#8e8e93', '#0e3550', 0.3, 0.16, g);
  nl.position.set(0, 1.28, -0.16);
  nl.rotation.y = PI;
  const glove = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 6), M(0x6d4c2a, 0.7));
  glove.scale.set(1, 1.2, 0.6);
  glove.position.set(0, -0.68, 0.05);
  g.userData.arms[0].add(glove);
  /* bâton : pivot (tourne autour de la verticale) → inclinaison → bâton, tenu à deux mains devant la poitrine */
  const pivot = new THREE.Group();
  pivot.position.set(0.05, 1.02, 0.32);
  const tilt = new THREE.Group();
  pivot.add(tilt);
  const bat = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.045, 0.86, 8), M(0xc8a165, 0.5));
  bat.position.y = 0.43;
  tilt.add(bat);
  pivot.visible = false;
  g.add(pivot);
  const ab0 = 120 + Math.floor(R() * 180);
  const a = {
    g,
    team,
    i,
    num,
    name,
    nl,
    q: [],
    sp: 5,
    role: 'bench',
    glove,
    pivot,
    tilt,
    base: 0,
    st: {
      ab0,
      h0: Math.round(ab0 * (0.2 + R() * 0.13)),
      hr0: Math.floor(R() * 19),
      rbi0: 8 + Math.floor(R() * 40),
      ab: 0,
      h: 0,
      hr: 0,
      rbi: 0,
    },
  };
  BSB.actors.push(a);
  return a;
}
export function buildBaseball() {
  const G = STADE.grp,
    fence = STADE.fence;
  const P0 = { parent: G };
  /* ----- terrain (repère local, dans le groupe du stade) ----- */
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
      G.add(m);
      return m;
    };
    flat(new THREE.CircleGeometry(STADE.r0, 64), M(0x3c8a37, 0.95), 0, 0, 0.02);
    flat(new THREE.CircleGeometry(fence, 72, -PI / 4, PI / 2), gm, 0, 0, 0.03);
    const dirt = M(0xb5835a, 1);
    flat(new THREE.RingGeometry(fence - 3, fence, 60, 1, -PI / 4, PI / 2), dirt, 0, 0, 0.04);
    flat(new THREE.CircleGeometry(26, 48, -PI / 4, PI / 2), dirt, 0, 0, 0.05);
    flat(new THREE.PlaneGeometry(12.6, 12.6), gm, 10.6, 0, 0.06).rotation.z = PI / 4;
    flat(new THREE.CircleGeometry(2.4, 24), dirt, 10, 0, 0.07);
    flat(new THREE.CircleGeometry(3.4, 24), dirt, 0, 0, 0.07);
    box(1.4, 0.3, 1.4, 0xb5835a, 10, 0, 0, { ...P0, shadow: false });
    box(0.15, 0.04, 0.6, 0xffffff, 10, 0.3, 0, { ...P0, shadow: false });
    for (let k = 1; k < 4; k++) box(0.6, 0.12, 0.6, 0xffffff, BASES[k][0], 0.02, BASES[k][1], P0);
    box(0.6, 0.05, 0.6, 0xffffff, 0, 0.08, 0, { ...P0, shadow: false });
    for (const s of [-1, 1]) {
      const l = box(fence, 0.02, 0.12, 0xffffff, 0, 0.08, 0, { ...P0, shadow: false });
      l.position.set((Math.cos((s * PI) / 4) * fence) / 2, 0.08, (Math.sin((s * PI) / 4) * fence) / 2);
      l.rotation.y = (-s * PI) / 4;
      /* poteau de démarcation (jaune) */
      const pu = Math.cos((s * PI) / 4) * fence,
        pv = Math.sin((s * PI) / 4) * fence;
      box(0.22, 12, 0.22, 0xffd600, pu, 0, pv, P0);
      const [x, z] = W(pu, pv);
      colliders.push({ x0: x - 0.2, x1: x + 0.2, z0: z - 0.2, z1: z + 0.2 });
    }
    /* clôture du champ extérieur */
    const fm = M(0x1b5e20, 0.8);
    const n = 40;
    for (let k = 0; k < n; k++) {
      const a0 = -PI / 4 + (k / n) * (PI / 2),
        a1 = -PI / 4 + ((k + 1) / n) * (PI / 2),
        am = (a0 + a1) / 2,
        len = 2 * fence * Math.sin((a1 - a0) / 2) + 0.05;
      const u = Math.cos(am) * fence,
        v = Math.sin(am) * fence;
      box(len, 2.6, 0.3, 0, u, 0, v, { ...P0, mat: fm }).rotation.y = -am - PI / 2;
      box(len, 0.12, 0.34, 0xffd600, u, 2.6, v, { ...P0, shadow: false }).rotation.y = -am - PI / 2;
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
    const s = team === 0 ? 1 : -1;
    const g = new THREE.Group();
    g.position.set(7.6, 0, s * 18.6);
    g.rotation.y = (-s * PI) / 4;
    G.add(g);
    const P = { parent: g };
    box(10, 2.6, 0.25, 0x263238, 0, 0, s * 1.5, P);
    const roof = box(10.4, 0.2, 3.2, 0x777777, 0, 2.6, s * 0.2, P);
    box(10, 0.45, 0.6, 0x5d4037, 0, 0, s * 0.95, P);
    box(10, 1, 0.12, 0x9e9e9e, 0, 0, -s * 1.3, P);
    BSB.dug[team] = { g, roof, lb: null, s };
  }
  /* ----- tableau indicateur (champ centre, à gauche du jumbotron : visible depuis les estrades) ----- */
  {
    const u = 59,
      v = -15;
    const g = new THREE.Group();
    g.position.set(u, 0, v);
    g.rotation.y = Math.atan2(-u, -v);
    G.add(g);
    for (const px of [-8, 8]) box(0.8, 11, 0.8, 0x37474f, px, 0, 0, { parent: g });
    box(23, 12, 0.8, 0x263238, 0, 10.5, -0.5, { parent: g });
    const cv = document.createElement('canvas');
    cv.width = 1024;
    cv.height = 512;
    const t = new THREE.CanvasTexture(cv);
    t.encoding = THREE.sRGBEncoding;
    const m = new THREE.Mesh(
      new THREE.PlaneGeometry(22, 11),
      new THREE.MeshBasicMaterial({ map: t, toneMapped: false }),
    );
    m.position.set(0, 16.5, 0);
    g.add(m);
    BSB.sb = { cv, t };
    for (const px of [-8, 8]) {
      const [x, z] = W(u + Math.cos(g.rotation.y) * px, v - Math.sin(g.rotation.y) * px);
      colliders.push({ x0: x - 0.5, x1: x + 0.5, z0: z - 0.5, z1: z + 0.5, h: 99 });
    }
  }
  buildJumbo(G);
  /* ----- équipes, arbitres, balle ----- */
  const cw = PV.curWhere;
  PV.curWhere = -1;
  for (let k = 0; k < 3; k++) {
    const g = person(0x1a237e, 0x212121, SKINS[(k + 2) % 5], 0x222222, false, {
      hat: 'cap',
      hatC: 0x111111,
      plain: true,
      top: 'long',
      shoe: 0x111111,
    });
    g.userData.npcFarOk = true;
    const pos = [
      [-2.5, 0, PI / 2],
      [16.5, 12.5, -PI * 0.75],
      [15.5, -12.5, -PI * 0.25],
    ][k];
    const [x, z] = W(pos[0], pos[1]);
    g.position.set(x, 0, z);
    g.rotation.y = pos[2] + STADE.rot;
    BSB.umps.push({ g, k });
  }
  PV.curWhere = cw;
  BSB.ball = new THREE.Mesh(new THREE.SphereGeometry(0.15, 10, 8), M(0xffffff, 0.4));
  BSB.ball.visible = false;
  scene.add(BSB.ball);
  newGame(true);
}
/* ---------- choix des équipes ---------- */
const HIST_KEY = 'pv_bsb_hist';
function pickTeams() {
  let hist = [];
  try {
    hist = JSON.parse(localStorage.getItem(HIST_KEY) || '[]');
  } catch (e) {
    hist = [];
  }
  const prev = BSB.teams.map(T => T.id);
  const last = hist.length ? hist[hist.length - 1].split('-').map(Number) : [];
  const key = (a, b) => Math.min(a, b) + '-' + Math.max(a, b);
  let a = 0,
    b = 1;
  for (let k = 0; k < 200; k++) {
    a = Math.floor(Math.random() * TEAMS.length);
    b = Math.floor(Math.random() * TEAMS.length);
    if (a === b || prev.includes(a) || prev.includes(b)) continue;
    /* au début d'une session : pas les équipes du dernier match de la session précédente */
    if (!prev.length && (last.includes(a) || last.includes(b)) && k < 150) continue;
    if (hist.includes(key(a, b)) && k < 100) continue;
    break;
  }
  hist.push(key(a, b));
  try {
    localStorage.setItem(HIST_KEY, JSON.stringify(hist.slice(-30)));
  } catch (e) {
    /* stockage indisponible (navigation privée) : tant pis */
  }
  BSB.teams = [
    { ...TEAMS[a], id: a, bench: 1 },
    { ...TEAMS[b], id: b, bench: -1 },
  ];
}
/* nouvelles équipes : abris aux couleurs du jour et joueurs recréés (noms, numéros, stats au hasard) */
function setupTeams() {
  pickTeams();
  for (const a of BSB.actors) {
    scene.remove(a.g);
    a.nl.material.map.dispose();
  }
  BSB.actors.length = 0;
  for (const team of [0, 1]) {
    const T = BSB.teams[team],
      D = BSB.dug[team];
    D.roof.material = M(T.cap);
    if (D.lb) {
      D.g.remove(D.lb);
      D.lb.material.map.dispose();
    }
    D.lb = label(T.n, T.css, '#ffffff', 4, 0.6, D.g);
    D.lb.position.set(0, 2.25, -D.s * 1.38);
    D.lb.rotation.y = D.s < 0 ? 0 : PI;
  }
  const names = SURNAMES.slice(),
    nums = [];
  for (let n = 1; n < 60; n++) nums.push(n);
  const take = arr => arr.splice(Math.floor(Math.random() * arr.length), 1)[0];
  const cw = PV.curWhere;
  PV.curWhere = -1;
  for (const team of [0, 1]) {
    const tn = nums.slice();
    for (let i = 0; i < 9; i++) makeBallPlayer(team, i, take(names), take(tn));
  }
  PV.curWhere = cw;
}
/* ---------- déroulement ---------- */
function goTo(a, pts, sp = 5, role) {
  a.q = pts.map(p => W(p[0], p[1]));
  a.sp = sp;
  if (role) a.role = role;
}
/* position locale (destination si le joueur se déplace) */
const at = a => {
  const [x, z] = a.q.length ? a.q[a.q.length - 1] : [a.g.position.x, a.g.position.z];
  return [z - STADE.hz, STADE.hx - x];
};
function placeTeams(instant) {
  const d = defense(),
    o = offense();
  for (const a of BSB.actors) {
    a.pivot.visible = false;
    a.onArrive = null;
    a.base = 0;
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
export function newGame(first) {
  if (window.__PV_TEST) window.__bsb = BSB;
  setupTeams();
  Object.assign(BSB, { inning: 1, top: true, outs: 0, balls: 0, strikes: 0, runs: [[], [0]], hits: [0, 0] });
  BSB.bases = [null, null, null, null];
  BSB.next = [0, 0];
  BSB.plays = [];
  /* en arrivant dans le jeu, la partie est déjà commencée (manche et pointage au hasard) */
  if (first) {
    const inn = 1 + Math.floor(Math.random() * 5),
      r = () => [0, 0, 0, 0, 1, 1, 1, 2, 2, 3][Math.floor(Math.random() * 10)];
    BSB.runs = [[], []];
    for (let k = 1; k < inn; k++) {
      BSB.runs[1].push(r());
      BSB.runs[0].push(r());
    }
    BSB.runs[1].push(0);
    BSB.inning = inn;
    BSB.hits = [0, 1].map(t => sum(t) + Math.floor(Math.random() * inn * 1.5));
    BSB.next = [0, 1].map(() => Math.floor(Math.random() * 9));
  }
  placeTeams(true);
  BSB.batter = null;
  BSB.phase = 'start';
  BSB.t = 1.5;
  say('PLAY BALL!');
  updateActors(0, false);
}
function callBatter() {
  const o = offense(),
    i = BSB.next[o] % 9;
  BSB.next[o]++;
  const a = BSB.actors.find(a => a.team === o && a.i === i);
  BSB.batter = a;
  a.pivot.visible = true;
  a.base = 0;
  a.onArrive = null;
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
  jumboShow('batter', 9);
  drawScoreboard();
}
function toBench(a) {
  a.pivot.visible = false;
  a.base = 0;
  a.onArrive = null;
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
function addRuns(n, batter) {
  if (!n) return;
  const R = BSB.runs[offense()];
  R[R.length - 1] += n;
  if (batter) batter.st.rbi += n;
  drawScoreboard();
  setTimeout(() => cheer(1, 3), 900);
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
/* avance les coureurs : adv[k] = buts gagnés par le coureur du but k (0 = frappeur) */
function moveRunners(adv) {
  const B = BSB.bases,
    nb = [null, null, null, null],
    b = BSB.batter;
  let scored = 0;
  for (let j = 3; j >= 0; j--) {
    const r = j === 0 ? b : B[j];
    if (!r) continue;
    const to = Math.min(4, j + adv[j]);
    if (to >= 4) scored++;
    else nb[to] = r;
    if (to > j) runTo(r, to, j === 0 && to === 4 ? 4.8 : 7);
  }
  b.pivot.visible = false;
  BSB.bases = nb;
  addRuns(scored, b);
  return scored;
}
function walkBatter() {
  const B = BSB.bases;
  const adv = [1, 0, 0, 0];
  if (B[1]) {
    adv[1] = 1;
    if (B[2]) {
      adv[2] = 1;
      if (B[3]) adv[3] = 1;
    }
  }
  moveRunners(adv);
}
function out(msg) {
  BSB.outs++;
  say(msg + (BSB.outs < 3 ? ' · ' + BSB.outs + (BSB.outs > 1 ? ' RETRAITS' : ' RETRAIT') : ''), false);
  BSB.umpT = PV.t;
}
function endAtBat() {
  BSB.batter = null;
  if (BSB.outs >= 3) {
    BSB.phase = 'switch';
    BSB.t = 7;
    for (let k = 1; k <= 3; k++) if (BSB.bases[k]) toBench(BSB.bases[k]);
    BSB.bases = [null, null, null, null];
    if (!BSB.top && BSB.inning >= 9) {
      const [h, v] = [sum(0), sum(1)];
      const [nh, nv] = [BSB.teams[0].n, BSB.teams[1].n];
      say('FIN · ' + (h > v ? 'Les ' + nh + ' gagnent!' : h < v ? 'Les ' + nv + ' gagnent!' : 'Match nul!'), true);
      BSB.phase = 'final';
      BSB.t = 30;
      jumboShow('plays', 25);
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
    jumboShow('plays', 6);
    if (BSB.inning === 7 && BSB.top) {
      startWave();
      say('7e MANCHE · ÉTIREMENT!', true);
    } else if (Math.random() < 0.35) startWave();
  } else {
    BSB.phase = 'next';
    BSB.t = 1.6;
  }
}
/* trajectoire de la balle (coordonnées locales) */
function flyBall(p0, p1, h, T, onEnd) {
  BSB.ball.visible = true;
  BSB.fly = { p0, p1, h, T, t: 0, onEnd };
}
function crack(v0 = 1) {
  sfx(v => {
    noise(0.07, 2600, 0.3 * v * v0);
    tone(1500, 0.05, 0, 'square', 0.06 * v * v0);
  });
}
const mitt = () => sfx(v => noise(0.05, 380, 0.15 * v));
/* relance la balle d'un joueur à une cible (par un relayeur si c'est loin), puis fn() */
function relay(from, fu, fv, target, tu, tv, fn) {
  const d = Math.hypot(tu - fu, tv - fv);
  if (target) goTo(target, [[tu, tv]], 7, 'field');
  if (d > 34 && from.i >= 6) {
    const cut = def(fv > 0 ? 3 : 4);
    const mu = (fu + tu) / 2,
      mv = (fv + tv) / 2;
    goTo(cut, [[mu, mv]], 7.5, 'field');
    flyBall([fu, 1.6, fv], [mu, 1.4, mv], 2.5, Math.hypot(mu - fu, mv - fv) / 28 + 0.1, () => {
      mitt();
      flyBall([mu, 1.6, mv], [tu, 1.2, tv], 1.5, Math.hypot(tu - mu, tv - mv) / 30 + 0.25, () => {
        mitt();
        BSB.ball.visible = false;
        goTo(cut, [FIELD[cut.i]], 4);
        if (fn) fn();
      });
    });
  } else
    flyBall([fu, 1.6, fv], [tu, 1.2, tv], Math.min(4, d / 12), Math.max(0.35, d / 29), () => {
      mitt();
      BSB.ball.visible = false;
      if (fn) fn();
    });
}
function resolvePitch() {
  const r = Math.random(),
    b = BSB.batter;
  const glove = () => {
    BSB.ball.visible = false;
    mitt();
  };
  if (r < 0.33) {
    glove();
    BSB.balls++;
    if (BSB.balls >= 4) {
      say('BUT SUR BALLES');
      walkBatter();
      return endAtBat();
    }
    say('BALLE ' + BSB.balls);
  } else if (r < 0.58) {
    if (r >= 0.45) BSB.swingT = PV.t;
    glove();
    BSB.strikes++;
    BSB.umpT = PV.t;
    if (BSB.strikes >= 3) {
      b.st.ab++;
      out('RETRAIT SUR TROIS PRISES');
      toBench(b);
      return endAtBat();
    }
    say('PRISE ' + BSB.strikes);
  } else return contact();
  BSB.phase = 'next';
  BSB.t = 1.2;
}
/* la balle est frappée */
function contact() {
  BSB.swingT = PV.t;
  BSB.phase = 'play';
  BSB.t = 99;
  const b = BSB.batter;
  const r = Math.random(),
    kind = r < 0.4 ? 'ground' : r < 0.64 ? 'liner' : r < 0.93 ? 'fly' : 'pop';
  let th = (Math.random() - 0.5) * 1.9;
  if (kind === 'pop') th *= 1.3;
  const foul = Math.abs(th) > PI / 4;
  crack(kind === 'pop' ? 0.5 : 1);
  const dir = [Math.cos(th), Math.sin(th)];
  if (kind === 'ground') return grounder(b, dir, foul);
  const d =
    kind === 'liner' ? 22 + Math.random() * 28 : kind === 'fly' ? 34 + Math.random() * 46 : 6 + Math.random() * 18;
  const T = kind === 'liner' ? 0.9 + d / 45 : kind === 'fly' ? 2.4 + d / 40 : 3.6 + Math.random();
  const h = kind === 'liner' ? 2.5 + d / 14 : kind === 'fly' ? 12 + d / 4 : 24;
  const L = [dir[0] * d, dir[1] * d];
  /* qui peut l'attraper? */
  let best = null,
    bt = 1e9;
  for (const a of BSB.actors)
    if (a.team === defense() && (a.i !== 1 || kind === 'pop')) {
      const [u, v] = at(a),
        t = 0.35 + Math.hypot(L[0] - u, L[1] - v) / 7.2;
      if (t < bt) {
        bt = t;
        best = a;
      }
    }
  const sr = rIn(th); /* devant des estrades dans cette direction */
  const inStands = foul && d > sr - 1.5;
  const overFence = !foul && d > STADE.fence + 0.8;
  if (!overFence && !inStands && bt <= T) {
    /* ballon attrapé */
    const [bu, bv] = at(best);
    goTo(best, [L], Math.max(4, Math.hypot(L[0] - bu, L[1] - bv) / Math.max(0.3, T - 0.3)), 'field');
    b.pivot.visible = false;
    if (!foul) runTo(b, 1, 6);
    b.onArrive = null;
    flyBall([0, 1, 0], [L[0], 1.6, L[1]], h, T, () => {
      mitt();
      BSB.ball.visible = false;
      b.st.ab++;
      const tag = !foul && d > 38 && BSB.bases[3] && BSB.outs < 2;
      out(foul ? 'ATTRAPÉ EN TERRITOIRE DES FAUSSES BALLES' : kind === 'liner' ? 'FLÈCHE ATTRAPÉE' : 'BALLON ATTRAPÉ');
      if (d > 44 && bt > T - 0.35) {
        say('QUEL ATTRAPÉ DE ' + best.name.toUpperCase() + '!', true);
        cheer(0.8, 2.5);
        highlight('Attrapé de ' + best.name + ' (#' + best.num + ')', 6);
      }
      toBench(b);
      if (tag && BSB.outs < 3) {
        /* ballon sacrifice : le coureur du 3e revient au marbre après l'attrapé */
        const r3 = BSB.bases[3];
        BSB.bases[3] = null;
        runTo(r3, 4, 7.5);
        addRuns(1, b);
        b.st.ab--;
        say('BALLON SACRIFICE!', true);
        relay(best, L[0], L[1], null, -1.3, 0, null);
      } else relay(best, L[0], L[1], null, 20, 0, null);
      BSB.t = 2.4;
      BSB.after = () => {
        goTo(best, [FIELD[best.i]], 4);
        endAtBat();
      };
    });
    return;
  }
  if (foul) {
    /* fausse balle dans les estrades ou hors de portée */
    BSB.strikes = Math.min(2, BSB.strikes + 1);
    say('FAUSSE BALLE');
    const rr = inStands ? Math.min(d, sr + 14) : d,
      y = inStands ? 1.2 + (rr - sr) * 0.55 : 0.15;
    flyBall([0, 1, 0], [dir[0] * rr, y, dir[1] * rr], h, T, () => {
      BSB.ball.visible = false;
      if (inStands) cheer(0.35, 1.2);
    });
    BSB.t = T + 0.8;
    BSB.after = () => {
      BSB.phase = 'next';
      BSB.t = 0.5;
    };
    return;
  }
  b.st.ab++;
  if (overFence) return homeRun(b, L, h);
  /* coup sûr : la balle tombe (ou frappe la clôture) */
  const wall = d > STADE.fence - 2.5;
  const land = wall ? [dir[0] * (STADE.fence - 1.2), dir[1] * (STADE.fence - 1.2)] : L;
  const roll = wall
    ? [dir[0] * (STADE.fence - 3), dir[1] * (STADE.fence - 3)]
    : [land[0] + dir[0] * 5, land[1] + dir[1] * 5];
  const n = wall ? (Math.abs(th) > 0.55 && Math.random() < 0.45 ? 3 : 2) : d > 38 ? 2 : 1;
  hitAndRetrieve(b, kind === 'liner' ? 4 : h * 0.6, Math.min(T, 2.4), land, roll, n);
}
function grounder(b, dir, foul) {
  const sp = 14 + Math.random() * 12;
  if (foul) {
    BSB.strikes = Math.min(2, BSB.strikes + 1);
    say('FAUSSE BALLE');
    flyBall([0, 0.9, 0], [dir[0] * 9, 0.15, dir[1] * 9], 0.5, 0.6, () => (BSB.ball.visible = false));
    BSB.t = 1.4;
    BSB.after = () => {
      BSB.phase = 'next';
      BSB.t = 0.5;
    };
    return;
  }
  b.st.ab++;
  /* l'avant-champ intercepte-t-il le roulant? */
  let best = null,
    bs = 1e9;
  for (const i of [0, 2, 3, 4, 5]) {
    const a = def(i),
      [u, v] = at(a),
      s = u * dir[0] + v * dir[1],
      perp = Math.abs(-u * dir[1] + v * dir[0]);
    if (s < 2 || s > 32) continue;
    if (0.25 + perp / 6.5 <= s / sp + 0.12 && s < bs) {
      bs = s;
      best = a;
    }
  }
  b.pivot.visible = false;
  if (!best) {
    /* entre deux joueurs : coup sûr au champ extérieur */
    return hitAndRetrieve(b, 0.3, 30 / sp + 0.4, [dir[0] * 30, dir[1] * 30], [dir[0] * 34, dir[1] * 34], 1);
  }
  const P = [dir[0] * bs, dir[1] * bs],
    tf = bs / sp;
  goTo(best, [P], 6.5, 'field');
  runTo(b, 1, 7);
  b.onArrive = null;
  const r1 = BSB.bases[1];
  flyBall([0, 0.9, 0], [P[0], 0.25, P[1]], 0.3, tf, () => {
    mitt();
    const thr1 = Math.hypot(P[0] - BASES[1][0], P[1] - BASES[1][1]) / 30 + 0.3;
    if (r1 && BSB.outs < 2 && best.i !== 2 && Math.random() < 0.7) {
      /* double jeu : au 2e puis au 1er */
      const cov = def(best.i === 4 || best.i === 5 ? 3 : 4);
      goTo(cov, [BASES[2]], 7.5, 'field');
      flyBall([P[0], 1.4, P[1]], [21.2, 1.2, 0], 1, Math.hypot(P[0] - 21.2, P[1]) / 30 + 0.25, () => {
        mitt();
        out('RETIRÉ AU 2e');
        BSB.bases[1] = null;
        toBench(r1);
        flyBall([21.2, 1.4, 0], [BASES[1][0], 1.2, BASES[1][1]], 1, 0.75, () => {
          mitt();
          BSB.ball.visible = false;
          out('DOUBLE JEU!');
          highlight('Double jeu ' + POSN[best.i] + '-' + POSN[cov.i] + '-1B', 5);
          cheer(0.7, 2);
          toBench(b);
          BSB.t = 1.2;
          BSB.after = () => {
            goTo(best, [FIELD[best.i]], 4);
            goTo(cov, [FIELD[cov.i]], 4);
            endAtBat();
          };
        });
      });
      return;
    }
    const safe = tf + 0.3 + thr1 > 0.3 + 15 / 7;
    const first = best.i === 2 ? def(0) : def(2);
    goTo(first, [BASES[1]], 7, 'field');
    flyBall([P[0], 1.4, P[1]], [BASES[1][0], 1.2, BASES[1][1]], 1.2, thr1, () => {
      mitt();
      BSB.ball.visible = false;
      if (safe) {
        say("COUP SÛR À L'AVANT-CHAMP");
        b.st.h++;
        BSB.hits[offense()]++;
        b.base = 0;
        const B = BSB.bases;
        moveRunners([1, B[1] ? 1 : 0, B[2] && B[1] ? 1 : 0, B[3] && B[2] && B[1] ? 1 : 0]);
      } else {
        out('RETIRÉ AU 1er');
        toBench(b);
        /* les coureurs forcés avancent */
        const B = BSB.bases;
        if (BSB.outs < 3 && B[1]) {
          if (B[3] && B[2]) {
            runTo(B[3], 4);
            addRuns(1, b);
            B[3] = null;
          }
          if (B[2]) {
            runTo(B[2], 3);
            B[3] = B[2];
            B[2] = null;
          }
          runTo(B[1], 2);
          B[2] = B[1];
          B[1] = null;
        }
      }
      BSB.t = 1.4;
      BSB.after = () => {
        goTo(best, [FIELD[best.i]], 4);
        goTo(first, [FIELD[first.i]], 4);
        endAtBat();
      };
    });
  });
}
function homeRun(b, L, h) {
  const d = Math.hypot(L[0], L[1]),
    [x, z] = W(L[0], L[1]),
    water = z > 59.6;
  say(water ? 'CIRCUIT DANS LA BAIE!' : 'CIRCUIT!', true);
  cheer(1, 5);
  b.st.h++;
  b.st.hr++;
  BSB.hits[offense()]++;
  const on = [1, 2, 3].filter(k => BSB.bases[k]).length;
  highlight(
    (on === 3 ? 'Grand chelem' : 'Circuit') + ' de ' + b.name + ' (#' + b.num + ')' + (water ? ' dans la baie' : ''),
    10 + on * 2 + (water ? 1 : 0),
  );
  jumboShow('hr', 6);
  flyBall([0, 1, 0], [L[0], water ? 0.15 : 0.6, L[1]], Math.max(h, 24), 2.8 + d / 30, () => {
    if (water) {
      splash(new THREE.Vector3(x, 0, z), true);
      BSB.floats.push({ x, z, t: PV.t });
    } else BSB.ball.visible = false;
  });
  moveRunners([4, 3, 2, 1]);
  BSB.t = 7;
  BSB.after = endAtBat;
}
/* coup sûr : un voltigeur récupère la balle et la relaie à l'avant-champ */
function hitAndRetrieve(b, h, T, land, roll, n) {
  BSB.hits[offense()]++;
  b.st.h++;
  let f = null,
    bd = 1e9;
  for (const a of BSB.actors)
    if (a.team === defense() && a.i >= 2) {
      const [u, v] = at(a),
        dd = Math.hypot(roll[0] - u, roll[1] - v);
      if (dd < bd) {
        bd = dd;
        f = a;
      }
    }
  goTo(f, [roll], 7, 'field');
  say(['', 'COUP SÛR', 'DOUBLÉ', 'TRIPLÉ'][n], n > 1);
  if (n > 1) cheer(0.7, 2.5);
  if (n === 3) highlight('Triplé de ' + b.name + ' (#' + b.num + ')', 5);
  const deep = Math.hypot(land[0], land[1]) > 30;
  const B0 = BSB.bases;
  const adv = [n, 0, 0, 0];
  if (B0[1]) adv[1] = n === 3 ? 3 : n === 2 ? (deep && Math.random() < 0.5 ? 3 : 2) : 1;
  if (B0[2]) adv[2] = n >= 2 || deep ? 2 : 1;
  if (B0[3]) adv[3] = 1;
  moveRunners(adv);
  const tgt = n >= 3 ? BASES[3] : BASES[2];
  const cover = n >= 3 ? def(5) : def(roll[1] > 0 ? 3 : 4);
  const tr = Math.max(0.4, bd / 7);
  flyBall([0, 1, 0], [land[0], 0.15, land[1]], h, T, () => {
    flyBall([land[0], 0.15, land[1]], [roll[0], 0.15, roll[1]], 0.2, Math.max(0.3, tr - T), () => {
      relay(f, roll[0], roll[1], cover, tgt[0], tgt[1], () => {
        goTo(cover, [FIELD[cover.i]], 4);
        goTo(f, [FIELD[f.i]], 4);
      });
    });
  });
  BSB.t = Math.max(4.5, T + tr + 2.5);
  BSB.after = endAtBat;
}
/* ---------- mise à jour ---------- */
export function updateBaseball(dt) {
  if (!BSB.sb) return;
  const p = PV.player.position,
    [cx, cz] = W(20, 0),
    far = (Math.hypot(p.x - cx, p.z - cz) > 230 || PV.inside >= 0) && !jumboWatched();
  /* balle */
  const F = BSB.fly;
  if (F) {
    F.t += dt;
    const k = Math.min(1, F.t / F.T),
      u = F.p0[0] + (F.p1[0] - F.p0[0]) * k,
      y = F.p0[1] + (F.p1[1] - F.p0[1]) * k + 4 * F.h * k * (1 - k),
      v = F.p0[2] + (F.p1[2] - F.p0[2]) * k;
    const [x, z] = W(u, v);
    BSB.ball.position.set(x, y, z);
    if (k >= 1) {
      BSB.fly = null;
      if (F.onEnd) F.onEnd();
    }
  }
  for (let i = BSB.floats.length; i--;) {
    const f = BSB.floats[i];
    if (BSB.fly || PV.t - f.t > 6) {
      BSB.floats.splice(i, 1);
      if (!BSB.fly) BSB.ball.visible = false;
      continue;
    }
    BSB.ball.visible = true;
    BSB.ball.position.set(f.x, 0.15 + Math.sin(PV.t * 2) * 0.05, f.z);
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
        BSB.t = 1.4;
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
  updateJumbo(dt, far);
}
function actorsSettled() {
  return BSB.actors.every(a => a.team !== defense() || !a.q.length);
}
function updateActors(dt, far) {
  const pitcher = def(0),
    R = STADE.rot;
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
      g.userData.arms.forEach(m => m.rotation.set(0, 0, 0, 'XYZ'));
      walkAnim(g, PV.t * (a.sp > 5 ? 11 : 7) + a.i, a.sp > 5 ? 0.85 : 0.5);
      if (a.pivot.visible) {
        a.pivot.rotation.set(0, 0, 0);
        a.tilt.rotation.set(0, 0, 0.5);
      }
      continue;
    }
    legs[0].rotation.x = legs[1].rotation.x = 0;
    arms[0].rotation.set(0, 0, 0, 'XYZ');
    arms[1].rotation.set(0, 0, 0, 'XYZ');
    if (a.role === 'bench') {
      g.rotation.y = (a.team === 0 ? PI * 0.75 : PI * 0.25) + R;
      legs[0].rotation.x = legs[1].rotation.x = -PI / 2;
      P.y = -0.33;
    } else if (a.role === 'catcher') {
      g.rotation.y = PI / 2 + R;
      legs[0].rotation.x = legs[1].rotation.x = -1.4;
      P.y = -0.42;
      arms[0].rotation.x = -1.3;
    } else if (a.role === 'batter' && BSB.batter === a) {
      batterPose(a, R);
    } else if (a.role === 'run' || a.role === 'field') {
      const [hx, hz] = W(0, 0);
      if (a.role === 'field') g.rotation.y = Math.atan2(hx - P.x, hz - P.z);
      if (a === pitcher && (BSB.phase === 'windup' || (BSB.phase === 'pitch' && PV.t - BSB.windT < 1.1))) {
        const k = (PV.t - BSB.windT) / 0.8;
        g.rotation.y = -PI / 2 + R;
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
/* frappeur droitier : mains près de l'épaule arrière, bâton levé ; l'élan fait passer le bâton
   à l'horizontale au-dessus du marbre puis par-dessus l'épaule gauche. Les bras visent les mains (ordre YXZ). */
const aimArm = (arm, sx, sy, sz, tx, ty, tz) => {
  const dx = tx - sx,
    dy = ty - sy,
    dz = tz - sz,
    d = Math.hypot(dx, dy, dz) || 1;
  arm.rotation.order = 'YXZ';
  arm.rotation.set(-Math.acos(Math.max(-1, Math.min(1, -dy / d))), Math.atan2(dx, dz), 0);
};
function batterPose(a, R) {
  const g = a.g,
    { arms, legs } = g.userData;
  const e = PV.t - BSB.swingT,
    sw = e < 1.2;
  let hand = -0.9, // direction des mains (0 = devant, vers le marbre)
    hy = 1.12,
    bdir = -PI / 2, // direction du bâton à l'horizontale
    tl = 0.45, // 0 = bâton vertical, π/2 = horizontal
    twist = 0;
  if (sw) {
    const s = Math.min(1, e / 0.36),
      k = x => Math.max(0, Math.min(1, x));
    const a1 = k(s / 0.25),
      a2 = k((s - 0.25) / 0.45),
      a3 = k((s - 0.7) / 0.3);
    tl = 0.45 + a1 * 1.08 - a3 * 0.65;
    bdir = -PI / 2 - 0.3 * a1 + a2 * 3.8 + a3 * 0.7;
    hand = -0.9 + a1 * 0.3 + a2 * 1.5 + a3 * 0.3;
    hy = 1.12 - a1 * 0.1;
    twist = a2 * 0.6 + a3 * 0.2;
  } else if (BSB.phase === 'windup') tl = 0.4 + Math.sin(PV.t * 6) * 0.06;
  g.rotation.y = R + twist;
  const hx = Math.sin(hand) * 0.34,
    hz = Math.cos(hand) * 0.34;
  a.pivot.position.set(hx, hy, hz);
  a.pivot.rotation.set(0, bdir + PI / 2, 0);
  a.tilt.rotation.set(0, 0, tl);
  for (const arm of arms) {
    const P = arm.position;
    aimArm(arm, P.x, P.y, P.z, hx, hy, hz);
  }
  legs[0].rotation.x = sw ? -0.35 : -0.15;
  legs[1].rotation.x = 0.15;
}
/* ---------- tableau indicateur ---------- */
export function drawScoreboard() {
  const S = BSB.sb;
  if (!S) return;
  const g = S.cv.getContext('2d');
  g.fillStyle = '#0b2e1f';
  g.fillRect(0, 0, 1024, 512);
  g.strokeStyle = '#ffd54f';
  g.lineWidth = 10;
  g.strokeRect(6, 6, 1012, 500);
  /* gros pointage : une ligne par équipe */
  [1, 0].forEach((t, row) => {
    const y = 120 + row * 110,
      bat = BSB.top === (t === 1) && BSB.phase !== 'final';
    g.fillStyle = BSB.teams[t].css;
    g.fillRect(30, y - 78, 560, 96);
    g.textAlign = 'left';
    g.fillStyle = '#ffffff';
    g.font = 'bold 78px sans-serif';
    g.fillText((bat ? '▶ ' : '') + BSB.teams[t].n, 46, y);
    g.textAlign = 'center';
    g.fillStyle = '#ffd54f';
    g.font = 'bold 110px monospace';
    g.fillText(String(sum(t)), 680, y + 6);
  });
  g.fillStyle = '#ffffff';
  g.font = 'bold 70px sans-serif';
  g.fillText((BSB.top ? '▲' : '▼') + BSB.inning, 880, 110);
  g.font = 'bold 30px sans-serif';
  g.fillStyle = '#80cbc4';
  g.fillText('MANCHE', 880, 150);
  g.fillText('CS ' + BSB.hits[1] + '-' + BSB.hits[0], 880, 220);
  const dots = (lab, n, max, x, c) => {
    g.textAlign = 'left';
    g.fillStyle = '#ffffff';
    g.font = 'bold 44px sans-serif';
    g.fillText(lab, x, 345);
    for (let i = 0; i < max; i++) {
      g.fillStyle = i < n ? c : '#24493a';
      g.beginPath();
      g.arc(x + 75 + i * 52, 330, 21, 0, 7);
      g.fill();
    }
  };
  dots('B', BSB.balls, 3, 40, '#66bb6a');
  dots('P', BSB.strikes, 2, 380, '#ef5350');
  dots('R', BSB.outs, 2, 680, '#ffca28');
  const fresh = PV.t - BSB.msgT < 4,
    on = !fresh || Math.floor(PV.t * 3) % 2 === 0;
  g.textAlign = 'center';
  g.fillStyle = fresh ? '#ffeb3b' : '#80cbc4';
  let f = 60;
  g.font = 'bold ' + f + 'px sans-serif';
  while (f > 30 && g.measureText(BSB.msg).width > 960) g.font = 'bold ' + (f -= 4) + 'px sans-serif';
  if (on && BSB.msg) g.fillText(BSB.msg, 512, 460);
  S.t.needsUpdate = true;
}
