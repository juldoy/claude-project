import * as THREE from 'three';
import { PV } from '../core/state.js';
import { noise, tone } from '../audio.js';
import { SKINS, person, walkAnim } from '../characters.js';
import { PI, renderer, scene } from '../core/engine.js';
import { renderNear } from '../core/perf.js';
import { M, box, colliders, label } from '../core/textures.js';
import { SURNAMES } from './baseball.js';
import { F2W, FOOT, footCheer, nearFoot } from './football.js';
import { toast } from '../ui/hud.js';

/* ---------- MATCH DE FOOTBALL simulé au Stade Boréal ----------
   Repère local du terrain (u, v) en mètres, centre du terrain en (0, 0). Le ballon se repère en verges X depuis
   le milieu (−50 = un but, +50 = l'autre). Chaque jeu est un petit scénario (course, passe, dégagement, placement,
   botté d'envoi) : les joueurs reçoivent des trajets, des poursuites et des gestes, planifiés dans le temps (fAt()).
   L'issue de chaque jeu est tirée au hasard selon des proportions réalistes, puis jouée par les joueurs. */
const YD = 0.9144;
export const NFL_TEAMS = [
  { n: 'CARIBOUS', short: 'CHX', shirt: 0x5d4037, pants: 0xd7ccc8, helm: 0x3e2723, css: '#5d4037' },
  { n: 'MUSTANGS', short: 'MTY', shirt: 0x1565c0, pants: 0xf4f4f4, helm: 0x0d47a1, css: '#1565c0' },
  { n: 'CORSAIRES', short: 'RIM', shirt: 0x212121, pants: 0xbdbdbd, helm: 0x111111, css: '#37474f' },
  { n: 'BÛCHERONS', short: 'MAU', shirt: 0xc62828, pants: 0x212121, helm: 0xb71c1c, css: '#c62828' },
  { n: 'AIGLES', short: 'GAS', shirt: 0x2e7d32, pants: 0xf4f4f4, helm: 0x1b5e20, css: '#2e7d32' },
  { n: 'OURS NOIRS', short: 'ABI', shirt: 0x151515, pants: 0xf9a825, helm: 0x111111, css: '#b28704' },
  { n: 'TEMPÊTE', short: 'QUE', shirt: 0x6a1b9a, pants: 0xf4f4f4, helm: 0x4a148c, css: '#6a1b9a' },
  { n: 'REQUINS', short: 'SEI', shirt: 0x00838f, pants: 0xf4f4f4, helm: 0x006064, css: '#00838f' },
  { n: 'COYOTES', short: 'SHE', shirt: 0xef6c00, pants: 0x3e2723, helm: 0xe65100, css: '#ef6c00' },
  { n: 'FOUDRE', short: 'LAV', shirt: 0x283593, pants: 0xfdd835, helm: 0x1a237e, css: '#283593' },
  { n: 'GRIZZLIS', short: 'SAG', shirt: 0x4e342e, pants: 0xffb300, helm: 0xffb300, css: '#6d4c41' },
  { n: 'LYNX', short: 'BCE', shirt: 0x78909c, pants: 0x263238, helm: 0x263238, css: '#546e7a' },
];
/* attaque : centre, gardes, bloqueurs, quart, porteur, ailier rapproché, 3 receveurs ; défense : 4 joueurs de ligne,
   3 secondeurs, 2 demis de coin, 2 maraudeurs (mêmes 11 joueurs des deux côtés du ballon) */
const FB_POSN = [
  'Centre',
  'Garde',
  'Garde',
  'Bloqueur',
  'Bloqueur',
  'Quart-arrière',
  'Porteur',
  'Ailier rapproché',
  'Receveur',
  'Receveur',
  'Receveur',
];
const FORM_O = [
  [-0.5, 0],
  [-0.6, -1.3],
  [-0.6, 1.3],
  [-0.7, -2.6],
  [-0.7, 2.6],
  [-5, 0],
  [-5.5, 1.6],
  [-0.8, -3.9],
  [-0.8, -17],
  [-0.8, 17],
  [-1.5, 11],
];
const FORM_D = [
  [1, -4.2],
  [1, -1.3],
  [1, 1.3],
  [1, 4.2],
  [5, -5],
  [5, 0.5],
  [5, 5],
  [6.5, -17],
  [6.5, 17],
  [12, -7],
  [12, 7],
];
const COVER = { 7: 8, 8: 9, 10: 10, 4: 7, 9: 6 }; /* défenseur → attaquant couvert */
export const FB = {
  teams: [],
  score: [0, 0],
  q: 1,
  clock: 900,
  poss: 0,
  X: -15, // ballon (verges depuis le milieu)
  down: 1,
  togo: 10,
  phase: 'start',
  actors: [],
  refs: [],
  ball: null,
  bs: { mode: 'spot' }, // état du ballon
  carrier: null,
  ev: [],
  gen: 0,
  time: 0,
  msg: '',
  msgT: -9,
  plays: [],
  fieldTex: null,
  sb: null,
  jb: null,
  sbU: 78.5,
  sbY: 21,
  jbU: -78.5,
  jbY: 24,
  cam: null,
  tvT: 0,
  watchT: -9, // une télé du jeu regarde le poste football
  tv: null, // image du poste football : caméra du stade + bandeau de score
  card: '',
  cardUntil: 0,
  blink: 0,
  after: null,
  tvCam: () => tvCamPos(),
};
const fR = () => Math.random();
const fRnd = (a, b) => a + (b - a) * fR();
/* l'équipe locale attaque vers +u en 1re demie (et en prolongation), vers −u en 2e demie */
const dirOf = t => ((t === 0) === (FB.q <= 2 || FB.q >= 5) ? 1 : -1);
const offD = () => dirOf(FB.poss);
const toGoal = () => 50 - FB.X * offD();
const team = t => FB.actors.filter(a => a.team === t);
const pl = (t, i) => FB.actors.find(a => a.team === t && a.i === i);
const ordinal = n => (n === 1 ? '1er' : n + 'e');
function fAt(dt, f) {
  FB.ev.push({ t: FB.time + dt, f, gen: FB.gen });
}
function clearEv() {
  FB.ev = [];
  FB.gen++;
}
function fSay(m, big) {
  FB.msg = m;
  FB.msgT = PV.t;
  drawSB();
  if (big && nearFoot() > 0.35 && PV.inside < 0) toast(m);
}
function fSfx(fn) {
  const v = nearFoot();
  if (v > 0.05) fn(v);
}
const whistle = () => fSfx(v => tone(2900, 0.35, 0, 'sine', 0.05 * v));
const thump = () => fSfx(v => noise(0.07, 300, 0.25 * v));
function fHighlight(txt, w) {
  FB.plays.push({ txt: txt + ' · ' + ordinal(FB.q) + ' Q', w });
  FB.plays.sort((a, b) => b.w - a.w);
  FB.plays.length = Math.min(FB.plays.length, 3);
  showCard('plays', 7);
}
/* ---------- construction : écrans, arbitres, ballon ---------- */
const mkCv = (w, h) => {
  const cv = document.createElement('canvas');
  cv.width = w;
  cv.height = h;
  const t = new THREE.CanvasTexture(cv);
  t.encoding = THREE.sRGBEncoding;
  return { cv, t };
};
function fbStand(G, u, w, h, y, rot) {
  const g = new THREE.Group();
  g.position.set(u, 0, 0);
  g.rotation.y = rot;
  G.add(g);
  for (const px of [-w * 0.32, w * 0.32]) {
    box(1.1, y - h / 2, 1.1, 0x37474f, px, 0, -0.4, { parent: g });
    /* pied (rotation ±π/2) : x local → v = −x·sin, z local → u + z·sin */
    const s = Math.sign(rot),
      [x, z] = F2W(u - s * 0.4, -px * s);
    colliders.push({ x0: x - 0.7, x1: x + 0.7, z0: z - 0.7, z1: z + 0.7, h: 99 });
  }
  box(w + 2, h + 1.6, 1, 0x111111, 0, y - h / 2 - 0.8, -0.6, { parent: g });
  return g;
}
const scr = (g, map, w, h, y, z) => {
  const m = new THREE.Mesh(
    new THREE.PlaneGeometry(w, h),
    new THREE.MeshBasicMaterial({ map, toneMapped: false, transparent: z > 0.01 }),
  );
  m.position.set(0, y, z);
  g.add(m);
  return m;
};
export function buildFootballGame(G) {
  /* tableau indicateur (bout sud) */
  {
    const g = fbStand(G, FB.sbU, 26, 13, FB.sbY, -PI / 2);
    FB.sb = mkCv(1024, 512);
    scr(g, FB.sb.t, 26, 13, FB.sbY, 0);
  }
  /* jumbotron (bout nord) : télé en direct + bandeau + fiches */
  {
    const g = fbStand(G, FB.jbU, 30, 16.9, FB.jbY, PI / 2);
    FB.rt = new THREE.WebGLRenderTarget(512, 288);
    FB.rt.texture.encoding = THREE.sRGBEncoding;
    FB.cam = new THREE.PerspectiveCamera(34, 16 / 9, 0.5, 300);
    FB.live = scr(g, FB.rt.texture, 30, 16.9, FB.jbY, 0);
    FB.bar = mkCv(1024, 128);
    FB.barM = scr(g, FB.bar.t, 30, 3.75, FB.jbY - 6.6, 0.02);
    FB.cardC = mkCv(1024, 576);
    FB.cardM = scr(g, FB.cardC.t, 30, 16.9, FB.jbY, 0.04);
    FB.cardM.visible = false;
    /* poste football des télés : image du stade + bandeau de score, dans une petite scène orthographique */
    const rt = new THREE.WebGLRenderTarget(512, 288);
    rt.texture.encoding = THREE.sRGBEncoding;
    const ts = new THREE.Scene(),
      tc = new THREE.OrthographicCamera(0, 1, 1, 0, -1, 1);
    const quad = (map, h, y, tr) => {
      const m = new THREE.Mesh(
        new THREE.PlaneGeometry(1, h),
        new THREE.MeshBasicMaterial({ map, toneMapped: false, transparent: tr, depthTest: false }),
      );
      m.position.set(0.5, y + h / 2, 0);
      ts.add(m);
      return m;
    };
    quad(FB.rt.texture, 1, 0, false);
    quad(FB.bar.t, 0.14, 0.02, true).renderOrder = 1;
    FB.tv = { rt, scene: ts, cam: tc };
    const [x, z] = F2W(0, 40);
    FB.cam.position.set(x, 26, z);
    FB.cam.lookAt(FOOT.cx, 0, FOOT.cz);
  }
  /* arbitres : chemise noire, pantalon blanc, casquette blanche (avant : rayures en boîtes qui flottaient
     autour du corps réaliste) */
  const cw = PV.curWhere;
  PV.curWhere = -1;
  for (let k = 0; k < 3; k++) {
    const g = person(0x1c1c1c, 0xf4f4f4, SKINS[(k + 1) % 5], 0x222222, false, {
      hat: 'cap',
      hatC: 0xf4f4f4,
      plain: true,
      top: 'long',
      shoe: 0x111111,
    });
    g.userData.npcFarOk = true;
    g.rotation.order = 'YXZ';
    FB.refs.push({ g, k, u: 0, v: 0, tu: 0, tv: 0, sig: '', sigT: -9 });
  }
  PV.curWhere = cw;
  FB.ball = new THREE.Mesh(new THREE.SphereGeometry(0.15, 10, 8), M(0x7b3f1d, 0.6));
  FB.ball.scale.set(0.62, 0.62, 1);
  FB.ball.rotation.order = 'YXZ';
  FB.ball.userData.fb = 1;
  scene.add(FB.ball);
  newFootGame(true);
}
/* ---------- équipes ---------- */
const FB_HIST = 'pv_nfl_hist';
function fbPickTeams() {
  let hist = [];
  try {
    hist = JSON.parse(localStorage.getItem(FB_HIST) || '[]');
  } catch (e) {
    hist = [];
  }
  const prev = FB.teams.map(T => T.id),
    last = hist.length ? hist[hist.length - 1].split('-').map(Number) : [],
    key = (a, b) => Math.min(a, b) + '-' + Math.max(a, b);
  let a = 0,
    b = 1;
  for (let k = 0; k < 200; k++) {
    a = Math.floor(fR() * NFL_TEAMS.length);
    b = Math.floor(fR() * NFL_TEAMS.length);
    if (a === b || prev.includes(a) || prev.includes(b)) continue;
    if (!prev.length && (last.includes(a) || last.includes(b)) && k < 150) continue;
    if (hist.includes(key(a, b)) && k < 100) continue;
    break;
  }
  hist.push(key(a, b));
  try {
    localStorage.setItem(FB_HIST, JSON.stringify(hist.slice(-30)));
  } catch (e) {
    /* stockage indisponible (navigation privée) */
  }
  FB.teams = [
    { ...NFL_TEAMS[a], id: a },
    { ...NFL_TEAMS[b], id: b, shirt: 0xf4f4f4 } /* les visiteurs portent le chandail blanc */,
  ];
}
function fbPlayer(t, i, name, num) {
  const T = FB.teams[t];
  const g = person(T.shirt, T.pants, SKINS[(i * 3 + t) % 5], [0x3b2a1a, 0x111111, 0x8a5a2b][i % 3], false, {
    hat: 'helmet',
    hatC: T.helm,
    plain: true,
    top: 'long',
    build: i < 5 ? 'muscle' : 'fit',
    style: 'buzz',
    beard: false,
    shoe: 0x111111,
  });
  g.userData.npcFarOk = true; /* corps réaliste visible de loin (estrades) */
  g.rotation.order = 'YXZ';
  const nl = label(String(num), t === 1 ? '#f4f4f4' : T.css, t === 1 ? T.css : '#ffffff', 0.34, 0.2, g);
  nl.position.set(0, 1.28, -0.17);
  nl.rotation.y = PI;
  const a = {
    g,
    team: t,
    i,
    num,
    name,
    nl,
    u: 0,
    v: 0,
    path: [],
    sp: 5,
    chase: null,
    anim: 'stand',
    animT: 0,
    onArrive: null,
    face: 0,
    st: { pa: 0, pc: 0, py: 0, ptd: 0, ra: 0, ry: 0, rtd: 0, rec: 0, recy: 0, td0: Math.floor(fR() * 14), y0: 0 },
  };
  a.st.y0 =
    i === 5
      ? 1800 + Math.floor(fR() * 2400)
      : i === 6
        ? 300 + Math.floor(fR() * 900)
        : i >= 7
          ? 200 + Math.floor(fR() * 900)
          : 0;
  FB.actors.push(a);
  return a;
}
function fbSetupTeams() {
  fbPickTeams();
  for (const a of FB.actors) {
    scene.remove(a.g);
    a.nl.material.map.dispose();
  }
  FB.actors.length = 0;
  const names = SURNAMES.slice(),
    take = arr => arr.splice(Math.floor(fR() * arr.length), 1)[0];
  const cw = PV.curWhere;
  PV.curWhere = -1;
  const NUM = [
    [52, 64, 66, 72, 77],
    [12, 9, 15],
    [28, 22, 33],
    [87, 85, 81],
    [11, 13, 18, 84, 88, 17, 19],
  ];
  for (const t of [0, 1]) {
    const used = new Set();
    for (let i = 0; i < 11; i++) {
      const pool = i < 5 ? NUM[0] : i === 5 ? NUM[1] : i === 6 ? NUM[2] : i === 7 ? NUM[3] : NUM[4];
      let n = pool[Math.floor(fR() * pool.length)];
      while (used.has(n)) n++;
      used.add(n);
      fbPlayer(t, i, take(names), n);
    }
  }
  PV.curWhere = cw;
  drawField();
}
/* ---------- terrain (lignes, chiffres, zones des buts aux couleurs du jour) ---------- */
function drawField() {
  const F = FB.fieldTex;
  if (!F) return;
  const g = F.cv.getContext('2d'),
    W = F.cv.width,
    H = F.cv.height,
    px = yd => ((yd + 60) / 120) * W,
    py = m => ((m + 24.38) / 48.77) * H;
  for (let k = 0; k < 20; k++) {
    g.fillStyle = k % 2 ? '#3f8f3a' : '#47a042';
    g.fillRect(px(-50 + k * 5), 0, px(-45) - px(-50) + 1, H);
  }
  [0, 1].forEach(t => {
    const T = FB.teams[t],
      s = dirOf(t) > 0 ? -1 : 1; /* zone défendue par l'équipe t */
    g.fillStyle = T.css;
    const x0 = s < 0 ? px(-60) : px(50);
    g.fillRect(x0, 0, px(-50) - px(-60), H);
    g.save();
    g.translate(x0 + (px(-50) - px(-60)) / 2, H / 2);
    g.rotate(s < 0 ? -PI / 2 : PI / 2);
    g.fillStyle = '#ffffff';
    g.font = 'bold ' + Math.round(H * 0.11) + 'px sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(T.n, 0, 0);
    g.restore();
  });
  g.strokeStyle = '#ffffff';
  g.fillStyle = '#ffffff';
  g.lineWidth = 3;
  for (let yd = -50; yd <= 50; yd += 5) {
    g.beginPath();
    g.moveTo(px(yd), py(-24.38));
    g.lineTo(px(yd), py(24.38));
    g.stroke();
  }
  g.lineWidth = 1.5;
  for (let yd = -49; yd < 50; yd++)
    for (const m of [-24, -2.82, 2.82, 23.6]) {
      g.beginPath();
      g.moveTo(px(yd), py(m - 0.3));
      g.lineTo(px(yd), py(m + 0.3));
      g.stroke();
    }
  g.lineWidth = 6;
  g.strokeRect(px(-60) + 3, 3, px(60) - px(-60) - 6, H - 6);
  g.font = 'bold ' + Math.round(H * 0.06) + 'px sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  for (let yd = -40; yd <= 40; yd += 10) {
    const n = String(50 - Math.abs(yd));
    for (const [m, r] of [
      [-13.4, PI],
      [13.4, 0],
    ]) {
      g.save();
      g.translate(px(yd), py(m));
      g.rotate(r);
      g.fillText(n, 0, 0);
      g.restore();
    }
  }
  /* logo au centre */
  g.fillStyle = 'rgba(26,42,79,0.85)';
  g.beginPath();
  g.arc(px(0), py(0), H * 0.09, 0, 7);
  g.fill();
  g.fillStyle = '#ffffff';
  g.font = 'bold ' + Math.round(H * 0.08) + 'px sans-serif';
  g.fillText('PV', px(0), py(0) + 2);
  F.t.needsUpdate = true;
}
/* ---------- partie ---------- */
export function newFootGame(first) {
  if (window.__PV_TEST) window.__fb = FB;
  fbSetupTeams();
  Object.assign(FB, { score: [0, 0], q: 1, clock: 900, plays: [], down: 1, togo: 10 });
  if (first) {
    /* en arrivant dans le jeu, le match est déjà commencé (quart, temps et pointage au hasard) */
    FB.q = 1 + Math.floor(fR() * 3);
    FB.clock = 60 + Math.floor(fR() * 780);
    const drives = (FB.q - 1) * 2 + 1;
    for (const t of [0, 1]) for (let k = 0; k < drives; k++) FB.score[t] += [0, 0, 0, 3, 7, 7][Math.floor(fR() * 6)];
    FB.poss = fR() < 0.5 ? 0 : 1;
    FB.X = Math.round(fRnd(-30, 20)) * offD();
    FB.down = 1 + Math.floor(fR() * 3);
    FB.togo = Math.min(toGoal(), 2 + Math.floor(fR() * 9));
    placeAll(true);
    FB.phase = 'huddle';
    huddle();
    fSay('LE MATCH EST COMMENCÉ!');
  } else {
    FB.poss = 1;
    FB.X = 0;
    placeAll(true);
    FB.phase = 'kick';
    fSay('BOTTÉ D’ENVOI!');
    kickoff(0);
  }
  updateBall(0);
  fbUpdateActors(0, false); /* tout le monde à sa place dès la construction (jamais à l'origine) */
}
/* ---------- positions ---------- */
const losU = () => FB.X * YD;
function go(a, pts, sp, onArrive) {
  a.path = pts.map(p => [p[0], p[1]]);
  a.sp = sp;
  a.chase = null;
  a.onArrive = onArrive || null;
}
const formPt = (side, i, d, X = FB.X, form = side === 'o' ? FORM_O : FORM_D) => [
  (X + d * form[i][0]) * YD,
  form[i][1] * d,
];
function placeAll(instant) {
  const d = offD();
  for (const a of FB.actors) {
    const [u, v] = formPt(a.team === FB.poss ? 'o' : 'd', a.i, d);
    if (instant) {
      a.u = u;
      a.v = v;
      a.path = [];
    } else go(a, [[u, v]], 5);
    a.anim = 'stand';
    a.g.rotation.x = 0;
  }
  refsTo(instant);
}
function refsTo(instant) {
  const d = offD(),
    u = losU(),
    pts = [
      [u - d * 12 * YD, 3],
      [u, 26.4],
      [u + d * 20 * YD, -4],
    ];
  FB.refs.forEach((r, k) => {
    r.tu = Math.max(-58, Math.min(58, pts[k][0]));
    r.tv = pts[k][1];
    if (instant) {
      r.u = r.tu;
      r.v = r.tv;
    }
  });
}
function signal(sig) {
  for (const r of FB.refs) {
    r.sig = sig;
    r.sigT = PV.t;
  }
}
/* rassemblement de l'attaque, défense en place, puis alignement et remise */
function huddle() {
  clearEv();
  FB.phase = 'huddle';
  FB.carrier = null;
  FB.bs = { mode: 'spot' };
  const d = offD(),
    cu = (FB.X - d * 8) * YD;
  for (const a of FB.actors) {
    a.anim = 'stand';
    a.g.rotation.x = 0;
    if (a.team === FB.poss) {
      const ang = (a.i / 11) * PI * 2;
      go(a, [[cu + Math.cos(ang) * 2.4, Math.sin(ang) * 2.4]], 6);
    } else go(a, [formPt('d', a.i, d)], 6);
  }
  refsTo(false);
  if (FB.down === 1 || fR() < 0.3) showCard('next', 6);
  fAt(5, lineUp);
}
function lineUp() {
  FB.phase = 'set';
  const d = offD(),
    kind = callPlay();
  FB.kind = kind;
  for (const a of FB.actors) {
    let p;
    if (a.team === FB.poss) {
      p = formPt('o', a.i, d);
      if (kind === 'punt' && a.i === 7) p = [(FB.X - d * 14) * YD, 0];
      if ((kind === 'fg' || kind === 'pat') && a.i === 5) p = [(FB.X - d * 7) * YD, 0.3];
      if ((kind === 'fg' || kind === 'pat') && a.i === 7) p = [(FB.X - d * 9.5) * YD, -2];
      if ((kind === 'fg' || kind === 'pat') && a.i >= 8) p = [(FB.X - d * 0.9) * YD, [-5.2, 5.2, -6.4][a.i - 8]];
    } else {
      p = formPt('d', a.i, d);
      if (kind === 'punt' && a.i === 9) p = [Math.max(-57, Math.min(57, (FB.X + d * 42) * YD)), 0];
      if (kind === 'fg' || kind === 'pat') p = [(FB.X + d * (a.i < 7 ? 1 : 3)) * YD, (a.i - 5) * 1.3];
    }
    go(a, [p], 4.5);
  }
  fAt(3.2, () => (FB.phase = 'ready'));
}
/* choix du jeu : 4e essai = dégagement ou placement ; sinon course ou passe */
function callPlay() {
  if (FB.pat) return 'pat';
  const g = toGoal();
  if (FB.down === 4) {
    if (g <= 37) return 'fg';
    if (FB.togo <= 1 && g < 55 && fR() < 0.5) return fR() < 0.6 ? 'run' : 'pass';
    return 'punt';
  }
  /* fin de demie : placement si à portée */
  if ((FB.q === 2 || FB.q === 4) && FB.clock < 20 && g <= 40) return 'fg';
  return fR() < (FB.togo > 7 ? 0.68 : 0.45) ? 'pass' : 'run';
}
function snapPlay() {
  FB.phase = 'live';
  clearEv();
  const d = offD(),
    k = FB.kind;
  whistle();
  for (const a of FB.actors) a.anim = 'stand';
  if (k === 'run') runPlay(d);
  else if (k === 'pass') passPlay(d);
  else if (k === 'punt') puntPlay(d);
  else kickPlay(d, k === 'pat');
}
/* ballon : passé du centre au receveur de la remise (T s) */
function snapTo(a, T, then) {
  const c = pl(FB.poss, 0);
  fbFly([c.u, 0.4, c.v], [a.u, 1.1, a.v], 0.2, T, () => {
    fbHold(a);
    if (then) then();
  });
}
function fbHold(a) {
  FB.carrier = a;
  FB.bs = { mode: 'held', by: a };
}
function fbFly(p0, p1, h, T, onEnd) {
  FB.carrier = null;
  FB.bs = { mode: 'fly', p0, p1, h, T, t: 0, onEnd, spin: 0 };
}
/* lignes : blocage à la ligne de mêlée */
function linePush(d, back) {
  for (const a of FB.actors) {
    if (a.team === FB.poss && a.i < 5) {
      go(a, [[a.u + d * (back ? -1.2 : 1), a.v]], 1.4);
      a.anim = 'block';
    } else if (a.team !== FB.poss && a.i < 4) {
      go(a, [[losU() + d * (back ? -0.6 : 0.4), a.v * 0.9]], 1.6);
      a.anim = 'block';
    }
  }
}
/* trajets des receveurs (décor si non ciblés) */
function routes(d, target) {
  for (const i of [7, 8, 9, 10]) {
    const a = pl(FB.poss, i);
    if (a === target) continue;
    const kind = Math.floor(fR() * 4),
      v0 = a.v,
      u0 = a.u;
    const pts = [
      [
        [u0 + d * 12 * YD, v0],
        [u0 + d * 28 * YD, v0],
      ],
      [
        [u0 + d * 4 * YD, v0],
        [u0 + d * 14 * YD, v0 * 0.4],
      ],
      [
        [u0 + d * 10 * YD, v0],
        [u0 + d * 10 * YD, Math.sign(v0 || 1) * 23],
      ],
      [
        [u0 + d * 12 * YD, v0],
        [u0 + d * 10 * YD, v0 * 0.9],
      ],
    ][kind];
    fAt(0.3, () =>
      go(
        a,
        pts.map(p => [clampU(p[0]), p[1]]),
        i === 7 ? 5.5 : 7,
      ),
    );
  }
  /* couverture : chaque défenseur suit son receveur */
  for (const [di, oi] of Object.entries(COVER)) {
    const a = pl(1 - FB.poss, +di),
      o = pl(FB.poss, oi);
    fAt(0.4, () => chase(a, o, +di === 9 ? 6.6 : 7));
  }
}
const clampU = u => Math.max(-58, Math.min(58, u));
function chase(a, target, sp) {
  a.path = [];
  a.onArrive = null;
  a.chase = target;
  a.sp = sp;
}
/* le porteur court jusqu'au point final ; le défenseur le plus proche le rejoint et le plaque */
function fbRunTo(a, pts, sp, end) {
  const last = pts[pts.length - 1];
  go(a, pts, sp, () => end(last));
}
function tackleAt(carrier, onDown) {
  let best = null,
    bd = 1e9;
  for (const o of FB.actors)
    if (o.team !== carrier.team && o.anim !== 'fall') {
      const dd = Math.hypot(o.u - carrier.u, o.v - carrier.v);
      if (dd < bd) {
        bd = dd;
        best = o;
      }
    }
  carrier.path = [];
  carrier.chase = null;
  if (best) {
    /* le plaqueur arrive en plongeant (jamais téléporté de loin : il était à la poursuite) */
    const k = Math.min(1, 1.1 / Math.max(bd, 0.01));
    best.u = carrier.u + (best.u - carrier.u) * k;
    best.v = carrier.v + (best.v - carrier.v) * k;
    best.path = [];
    best.chase = null;
    best.anim = 'dive';
    best.animT = PV.t;
    best.face = Math.atan2(-(carrier.v - best.v), carrier.u - best.u);
  }
  carrier.anim = 'fall';
  carrier.animT = PV.t;
  thump();
  for (const o of FB.actors) if (o.chase) o.chase = null;
  fAt(0.6, () => onDown(carrier.u / YD));
}
/* rejoint le porteur pour le plaquer : les poursuivants convergent quand il approche du point final */
function pursuit(carrier, exclude = []) {
  for (const o of FB.actors)
    if (o.team !== carrier.team && !exclude.includes(o) && (o.i >= 4 || fR() < 0.5))
      chase(o, carrier, o.i >= 9 ? 7.4 : 6.6);
}
/* ---------- course ---------- */
function runPlay(d) {
  const qb = pl(FB.poss, 5),
    rb = pl(FB.poss, 6),
    g = toGoal();
  let yds;
  const r = fR();
  if (r < 0.12) yds = -Math.round(fRnd(1, 3));
  else if (r < 0.84) yds = Math.round(fRnd(1, 7));
  else if (r < 0.97) yds = Math.round(fRnd(7, 19));
  else yds = Math.round(fRnd(20, 70));
  yds = Math.max(yds, -49 - FB.X * d);
  const td = yds >= g;
  linePush(d);
  routes(d, null);
  const hu = losU() - d * 4.4 * YD,
    hv = 0.7;
  snapTo(qb, 0.3, () => go(qb, [[hu, hv - 0.6]], 2.5));
  fAt(0.15, () => go(rb, [[hu, hv]], 4.5));
  fAt(0.8, () => {
    fbHold(rb);
    go(qb, [[losU() - d * 7 * YD, -2.5]], 2.5);
    const side = fR() < 0.5 ? -1 : 1,
      hole = [losU() + d * 0.4 * YD, side * 2.2],
      endU = td ? d * 54 : (FB.X + d * yds) * YD,
      endV = Math.max(-22, Math.min(22, side * 2.2 + fRnd(-7, 7)));
    rb.st.ra++;
    const pre = [endU - d * 3, endV * 0.9];
    pursuit(rb);
    fbRunTo(rb, [hole, Math.abs(endU - hole[0]) > 4 ? pre : hole, [endU, endV]], yds > 15 ? 8.6 : 7.4, () => {
      if (td) {
        rb.st.ry += yds;
        rb.st.rtd++;
        fbTouchdown(rb, 'Course de ' + yds + ' v. de ' + rb.name);
      } else
        tackleAt(rb, nx => {
          const gain = Math.round((nx - FB.X) * d);
          rb.st.ry += gain;
          if (gain >= 15) fHighlight('Course de ' + gain + ' v. de ' + rb.name, gain);
          endPlay(
            nx,
            true,
            gain >= 15
              ? 'Belle course de ' + gain + ' verges!'
              : gain > 0
                ? 'Course de ' + gain + ' v. de ' + rb.name
                : gain < 0
                  ? 'Perte de ' + -gain + ' v. sur la course'
                  : 'Aucun gain sur la course',
          );
        });
    });
  });
}
/* ---------- passe ---------- */
function passPlay(d) {
  const qb = pl(FB.poss, 5),
    g = toGoal(),
    r = fR();
  const out = r < 0.07 ? 'sack' : r < 0.39 ? 'inc' : r < 0.42 ? 'int' : 'cmp';
  linePush(d, true);
  snapTo(qb, 0.3, () => go(qb, [[losU() - d * 7.5 * YD, qb.v]], 2.6));
  qb.st.pa += out === 'sack' ? 0 : 1;
  if (out === 'sack') {
    routes(d, null);
    const de = pl(1 - FB.poss, fR() < 0.5 ? 0 : 3);
    fAt(1.2, () => chase(de, qb, 6.2));
    fAt(2.3, () =>
      tackleAt(qb, nx => {
        const loss = Math.round((FB.X - nx) * d);
        fHighlight('Sac du quart par ' + de.name, 8);
        endPlay(nx, true, 'Sac du quart! Perte de ' + loss + ' v.');
      }),
    );
    return;
  }
  /* receveur ciblé, point d'attrapé et chronométrage de son trajet */
  const ti = [8, 9, 10, 7, 6][Math.floor(fR() * 5)],
    tgt = pl(FB.poss, ti);
  let air = fR() < 0.07 ? fRnd(30, 48) : fRnd(4, 22);
  air = Math.round(Math.min(air, g + 5));
  const cu = clampU((FB.X + d * air) * YD),
    cv = Math.max(-21, Math.min(21, tgt.v * (0.5 + fR() * 0.5) + fRnd(-3, 3)));
  routes(d, tgt);
  const q = [losU() - d * 7.5 * YD, qb.v],
    tf = 0.5 + Math.hypot(cu - q[0], cv - q[1]) / 22;
  const mid = [tgt.u + (cu - tgt.u) * 0.5, tgt.v + (cv - tgt.v) * 0.25],
    L = Math.hypot(mid[0] - tgt.u, mid[1] - tgt.v) + Math.hypot(cu - mid[0], cv - mid[1]);
  let tThrow = 2.2;
  let sp = L / (tThrow + tf - 0.3);
  if (sp > 9.2) {
    sp = 9.2;
    tThrow = L / sp + 0.3 - tf;
  }
  if (sp < 4) sp = 4;
  fAt(0.3, () => go(tgt, [mid, [cu, cv], [clampU(cu + d * 4), cv]], sp));
  const cover = FB.actors.find(a => a.team !== FB.poss && COVER[a.i] === ti) || pl(1 - FB.poss, 9);
  fAt(0.4, () => chase(cover, tgt, sp * 0.93));
  fAt(tThrow, () => {
    qb.anim = 'throw';
    qb.animT = PV.t;
    qb.path = [];
    fSfx(v => noise(0.05, 900, 0.12 * v));
    fbFly([qb.u, 2.1, qb.v], [cu, out === 'inc' ? 1.9 : 1.4, cv], 1.2 + air * 0.12, tf, () => {
      if (out === 'inc') {
        tgt.anim = 'catch';
        tgt.animT = PV.t;
        const p1 = [cu + d * 3.5, 0.12, cv + fRnd(-1, 1)];
        fbFly([cu, 1.9, cv], p1, 0.3, 0.35, () => {
          FB.bs = { mode: 'ground', u: p1[0], v: p1[2] };
          for (const a of FB.actors) a.chase = null;
          signal('inc');
          endPlay(FB.X, false, 'Passe incomplète', true);
        });
        return;
      }
      if (out === 'int') {
        cover.u = cu - d * 0.6;
        cover.v = cv;
        cover.anim = 'catch';
        cover.animT = PV.t;
        fbHold(cover);
        fSfx(v => noise(0.05, 380, 0.15 * v));
        const back = Math.round(fRnd(0, 18)),
          eu = clampU(cu - d * back * YD),
          ev = cv + fRnd(-6, 6);
        for (const a of FB.actors) if (a.chase) a.chase = null;
        pursuit(cover);
        fbRunTo(cover, [[eu, ev]], 7.6, () =>
          tackleAt(cover, nx => {
            fHighlight('Interception de ' + cover.name, 30);
            endPlay(nx, true, 'INTERCEPTION! ' + FB.teams[cover.team].n, false, true);
          }),
        );
        return;
      }
      /* passe complétée */
      tgt.u = cu;
      tgt.v = cv;
      tgt.anim = 'catch';
      tgt.animT = PV.t;
      fbHold(tgt);
      fSfx(v => noise(0.05, 380, 0.15 * v));
      qb.st.pc++;
      tgt.st.rec++;
      let yac = fR() < 0.06 ? fRnd(15, 50) : fRnd(0, 8);
      const tot = Math.round(air + yac),
        td = tot >= g;
      if (td) yac = g - air;
      const eu = td ? d * 54 : clampU(cu + d * yac * YD),
        ev = Math.max(-22, Math.min(22, cv + fRnd(-4, 4)));
      for (const a of FB.actors) if (a.chase && a.chase !== tgt) a.chase = null;
      pursuit(tgt);
      fAt(0.25, () =>
        fbRunTo(tgt, [[eu, ev]], 7.8, () => {
          if (td) {
            qb.st.py += g;
            qb.st.ptd++;
            tgt.st.recy += g;
            fbTouchdown(tgt, 'Passe de ' + g + ' v. à ' + tgt.name);
          } else
            tackleAt(tgt, nx => {
              const gain = Math.round((nx - FB.X) * d);
              qb.st.py += gain;
              tgt.st.recy += gain;
              if (gain >= 20) fHighlight('Passe de ' + gain + ' v. à ' + tgt.name, gain);
              endPlay(nx, true, 'Passe complétée à ' + tgt.name + ', ' + gain + ' v.');
            });
        }),
      );
    });
  });
}
/* ---------- dégagement ---------- */
function puntPlay(d) {
  const p = pl(FB.poss, 7),
    ret = pl(1 - FB.poss, 9);
  linePush(d);
  snapTo(p, 0.7);
  let land = FB.X + d * Math.round(fRnd(34, 48));
  const tb = land * d > 50;
  land = Math.max(-57 / YD, Math.min(57 / YD, land));
  const lu = land * YD,
    lv = fRnd(-10, 10);
  go(ret, [[lu, lv]], 5);
  /* les ailiers éloignés foncent couvrir le botté */
  for (const i of [8, 9]) fAt(0.3, () => go(pl(FB.poss, i), [[lu - d * 6, lv + (i === 8 ? -4 : 4)]], 8));
  fAt(1.6, () => {
    p.anim = 'kick';
    p.animT = PV.t;
    thump();
    fbFly([p.u + d * 0.6, 0.9, p.v], [lu, tb ? 0.2 : 1.3, lv], 17, 4.2, () => {
      if (tb) {
        FB.bs = { mode: 'ground', u: lu, v: lv };
        endPlay(d * 30, false, 'Dégagement dans la zone des buts : ballon à la 20', true, true);
        return;
      }
      fbHold(ret);
      const back = Math.round(fRnd(0, 12)),
        eu = clampU(lu - d * back * YD);
      pursuit(ret);
      fbRunTo(ret, [[eu, lv + fRnd(-5, 5)]], 7.4, () =>
        tackleAt(ret, nx => endPlay(nx, true, 'Dégagement, retour de ' + back + ' v.', false, true)),
      );
    });
  });
}
/* ---------- placement et transformation ---------- */
function kickPlay(d, pat) {
  const h = pl(FB.poss, 5),
    k = pl(FB.poss, 7),
    dist = Math.round(toGoal() + 17);
  const pGood = pat ? 0.95 : Math.max(0.35, 0.99 - Math.max(0, dist - 30) * 0.014);
  const good = fR() < pGood;
  snapTo(h, 0.45, () => (h.anim = 'kneel'));
  fAt(0.5, () => go(k, [[h.u - d * 0.7, h.v - 0.4]], 3.2));
  fAt(1.35, () => {
    k.anim = 'kick';
    k.animT = PV.t;
    k.path = [];
    thump();
    const tv = good ? fRnd(-1.6, 1.6) : (fR() < 0.5 ? -1 : 1) * fRnd(3.4, 5.5);
    fbFly([h.u, 0.4, h.v], [d * 60, 6, tv], 7 + dist * 0.12, 1.1 + dist / 32, () => {
      FB.bs = { mode: 'hide' };
      if (pat) {
        FB.pat = false;
        if (good) {
          FB.score[FB.poss] += 1;
          fSay('Transformation réussie!');
        } else fSay('Transformation ratée!');
        signal(good ? 'td' : 'inc');
        fAt(2.5, () => kickoff(FB.poss));
        return;
      }
      if (good) {
        FB.score[FB.poss] += 3;
        footCheer(0.7, 3);
        signal('td');
        if (dist >= 45) fHighlight('Placement de ' + dist + ' v. de ' + k.name, dist - 20);
        fSay('PLACEMENT DE ' + dist + ' VERGES RÉUSSI!', true);
        tickClock(6);
        fAt(3, () => kickoff(FB.poss));
      } else {
        signal('inc');
        fSay('Placement de ' + dist + ' v. raté', true);
        tickClock(6);
        const spot = FB.X - d * 7;
        fAt(3, () => turnover(spot * d > 30 ? d * 30 : spot));
      }
    });
  });
}
/* ---------- botté d'envoi (équipe kt) ---------- */
function kickoff(kt) {
  clearEv();
  FB.phase = 'kick';
  FB.pat = false;
  FB.poss = kt;
  const d = offD(),
    line = -d * 15;
  FB.X = line;
  /* alignements */
  for (const a of FB.actors) {
    a.anim = 'stand';
    a.g.rotation.x = 0;
    let p;
    if (a.team === kt)
      p = a.i === 7 ? [(line - d * 7) * YD, 0] : [(line - d) * YD, -22 + (a.i < 7 ? a.i : a.i - 1) * 4.4];
    else
      p =
        a.i === 9
          ? [d * 50 * YD, 0]
          : a.i < 5
            ? [(line + d * 25) * YD, -16 + a.i * 8]
            : [(line + d * 45) * YD, -18 + (a.i - 5) * 9];
    go(a, [[clampU(p[0]), p[1]]], 7);
  }
  refsTo(false);
  FB.bs = { mode: 'tee', u: line * YD, v: 0 };
  fAt(6, () => {
    const k = pl(kt, 7),
      ret = pl(1 - kt, 9);
    go(k, [[line * YD - d * 0.6, 0]], 5);
    whistle();
    fAt(1.4, () => {
      k.anim = 'kick';
      k.animT = PV.t;
      thump();
      for (const a of team(kt)) if (a !== k) go(a, [[clampU((line + d * 35) * YD), a.v * 0.6]], 7.5);
      const ly = Math.min(57 / YD, -15 + Math.round(fRnd(58, 70))),
        land = d * ly,
        tb = ly >= 50 && fR() < 0.65,
        lu = clampU(land * YD),
        lv = fRnd(-6, 6);
      go(ret, [[lu, lv]], 6);
      fbFly([line * YD, 0.3, 0], [lu, 1.3, lv], 19, 4, () => {
        if (tb) {
          fbHold(ret);
          ret.anim = 'kneel';
          FB.poss = 1 - kt;
          endPlay(d * 15, false, 'Touché-arrière : ballon à la 35', true, false, true);
          return;
        }
        fbHold(ret);
        FB.poss = 1 - kt;
        const yl = Math.round(fRnd(18, 42)),
          eu = clampU(d * (50 - yl) * YD);
        pursuit(ret);
        fbRunTo(ret, [[eu, lv + fRnd(-8, 8)]], 8, () =>
          tackleAt(ret, nx => {
            if (yl >= 38) fHighlight('Retour de botté de ' + ret.name, yl - 20);
            endPlay(nx, true, 'Retour jusqu’à la ' + yl, false, false, true);
          }),
        );
      });
    });
  });
}
/* ---------- touché ---------- */
function fbTouchdown(a, txt) {
  FB.score[a.team] += 6;
  a.anim = 'celebrate';
  a.animT = PV.t;
  a.path = [];
  for (const o of FB.actors) o.chase = null;
  signal('td');
  whistle();
  footCheer(1, 5);
  FOOT.waveT = fR() < 0.3 ? PV.t + 2 : FOOT.waveT;
  fSay('TOUCHÉ! ' + FB.teams[a.team].n, true);
  showCard('td', 4);
  fHighlight('TOUCHÉ : ' + txt, 50);
  fSfx(v => [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.25, i * 0.18, 'square', 0.05 * v)));
  tickClock(fRnd(5, 12));
  FB.poss = a.team;
  fAt(5, () => {
    FB.pat = true;
    FB.X = offD() * 35; /* transformation : ballon à la 15 */
    FB.down = 1;
    FB.togo = 0;
    huddle();
  });
}
function turnover(nx) {
  FB.poss = 1 - FB.poss;
  FB.X = nx;
  FB.down = 1;
  FB.togo = Math.min(10, toGoal());
  drawSB();
  fAt(2.5, huddle);
}
/* fin du jeu : nouveau point du ballon, essais, horloge */
function endPlay(nx, run, msg, stop, change, kick) {
  FB.phase = 'dead';
  for (const o of FB.actors) o.chase = null;
  nx = Math.max(-49, Math.min(49, Math.round(nx)));
  whistle();
  tickClock(stop ? fRnd(4, 7) : fRnd(26, 38));
  if (msg) fSay(msg, /INTERCEPTION|Sac/.test(msg));
  if (change || kick) {
    if (change) FB.poss = 1 - FB.poss;
    FB.X = nx;
    FB.down = 1;
    FB.togo = Math.min(10, toGoal());
    if (endOfQuarter()) return;
    drawSB();
    fAt(3, huddle);
    return;
  }
  const d = offD(),
    gain = (nx - FB.X) * d;
  FB.X = nx;
  FB.togo -= Math.round(gain);
  if (FB.togo <= 0) {
    FB.down = 1;
    FB.togo = Math.min(10, toGoal());
    signal('first');
    if (!msg) fSay('1er essai!');
    else FB.msg += ' · 1er essai!';
  } else if (++FB.down > 4) {
    fSay('Revirement sur les essais!', true);
    FB.poss = 1 - FB.poss;
    FB.down = 1;
    FB.togo = Math.min(10, toGoal());
  }
  if (endOfQuarter()) return;
  drawSB();
  fAt(3, huddle);
}
function tickClock(s) {
  FB.clock = Math.max(0, FB.clock - Math.round(s));
}
/* fin d'un quart : changement de côté, demie, fin du match */
function endOfQuarter() {
  if (FB.clock > 0) return false;
  clearEv();
  if (FB.q === 4 || FB.q >= 5) {
    if (FB.score[0] === FB.score[1] && FB.q === 4) {
      FB.q = 5;
      FB.clock = 600;
      fSay('PROLONGATION!', true);
      fAt(5, () => kickoff(fR() < 0.5 ? 0 : 1));
      return true;
    }
    finalWhistle();
    return true;
  }
  const keep = { X: FB.X, poss: FB.poss };
  FB.q++;
  FB.clock = 900;
  if (FB.q === 3) {
    drawField(); /* changement de côté à la demie */
    fSay('MI-TEMPS', true);
    footCheer(0.5, 3);
    fAt(8, () => kickoff(1));
    return true;
  }
  fSay('FIN DU ' + ordinal(FB.q - 1).toUpperCase() + ' QUART');
  FB.poss = keep.poss;
  FB.X = keep.X;
  fAt(4, huddle);
  return true;
}
function finalWhistle() {
  FB.phase = 'final';
  const [a, b] = FB.score,
    w = a === b ? -1 : a > b ? 0 : 1;
  fSay(w < 0 ? 'FINAL : MATCH NUL' : 'FINAL : VICTOIRE DES ' + FB.teams[w].n, true);
  footCheer(1, 4);
  for (const o of FB.actors) {
    o.anim = o.team === w ? 'celebrate' : 'stand';
    o.animT = PV.t;
  }
  showCard('plays', 10);
  fAt(14, () => newFootGame(false));
}
/* première partie à l'écran : appel du 1er jeu */
function readyCheck() {
  if (FB.phase !== 'ready') return;
  if (FB.actors.some(a => a.path.length) && FB.time - FB.readyT < 6) return;
  snapPlay();
}
/* ---------- mise à jour ---------- */
export function updateFootballGame(dt, far, dist) {
  if (!FB.ball || far) return; /* loin : le match est en pause (personne ne le voit) */
  FB.time += dt;
  if (FB.phase === 'ready') {
    if (FB.readyT === undefined || FB.readyT < 0) FB.readyT = FB.time;
    readyCheck();
  } else FB.readyT = -1;
  const due = FB.ev.filter(e => e.t <= FB.time);
  if (due.length) {
    FB.ev = FB.ev.filter(e => e.t > FB.time);
    due.sort((a, b) => a.t - b.t);
    for (const e of due) if (e.gen === FB.gen) e.f();
  }
  updateBall(dt);
  fbUpdateActors(dt, dist > 170);
  if (PV.t - FB.msgT < 4 && Math.floor(PV.t * 3) !== FB.blink) {
    FB.blink = Math.floor(PV.t * 3);
    if (dist < 170) drawSB();
  }
  updateScreens(dt, dist);
}
function updateBall(dt) {
  const B = FB.ball,
    S = FB.bs;
  B.visible = S.mode !== 'hide';
  let u = 0,
    y = 0.15,
    v = 0;
  if (S.mode === 'fly') {
    S.t += dt;
    const k = Math.min(1, S.t / S.T);
    u = S.p0[0] + (S.p1[0] - S.p0[0]) * k;
    v = S.p0[2] + (S.p1[2] - S.p0[2]) * k;
    y = S.p0[1] + (S.p1[1] - S.p0[1]) * k + 4 * S.h * k * (1 - k);
    const du = S.p1[0] - S.p0[0],
      dv = S.p1[2] - S.p0[2],
      vy = (S.p1[1] - S.p0[1]) / S.T + (4 * S.h * (1 - 2 * k)) / S.T;
    B.rotation.y = Math.atan2(-dv, du);
    B.rotation.x = -Math.atan2(vy, Math.hypot(du, dv) / S.T);
    B.rotation.z += dt * 18;
    const [x, z] = F2W(u, v);
    B.position.set(x, y, z);
    if (k >= 1) {
      FB.bs = { mode: 'ground', u, v };
      if (S.onEnd) S.onEnd();
    }
    return;
  }
  if (S.mode === 'held') {
    const g = S.by.g,
      f = g.rotation.y;
    B.position.set(
      g.position.x + Math.sin(f) * 0.24,
      g.position.y + (S.by.anim === 'fall' ? 0.25 : 1.05),
      g.position.z + Math.cos(f) * 0.24,
    );
    B.rotation.set(0, f, 0);
    return;
  }
  if (S.mode === 'ground' || S.mode === 'tee') {
    u = S.u;
    v = S.v;
    y = S.mode === 'tee' ? 0.3 : 0.12;
  } else if (S.mode === 'spot') {
    u = losU();
    v = 0;
  }
  const [x, z] = F2W(u, v);
  B.position.set(x, y, z);
  B.rotation.set(0, S.mode === 'tee' ? 0 : PI / 2, S.mode === 'tee' ? 0 : 0, 'YXZ');
  if (S.mode === 'tee') B.rotation.x = -PI / 2;
}
function fbUpdateActors(dt, lite) {
  const d = offD();
  for (const a of FB.actors) {
    let mv = 0,
      du = 0,
      dv = 0;
    if (a.anim !== 'fall' && a.anim !== 'dive' && a.anim !== 'kneel') {
      let tu = null,
        tv = 0,
        stop = 0.05;
      if (a.chase) {
        tu = a.chase.u;
        tv = a.chase.v;
        stop = 1.1;
      } else if (a.path.length) [tu, tv] = a.path[0];
      if (tu !== null) {
        du = tu - a.u;
        dv = tv - a.v;
        const l = Math.hypot(du, dv),
          st = a.sp * dt;
        if (l <= stop || l <= st) {
          if (!a.chase) {
            a.u = tu;
            a.v = tv;
            a.path.shift();
            if (!a.path.length && a.onArrive) {
              const f = a.onArrive;
              a.onArrive = null;
              f();
            }
          }
        } else {
          a.u += (du / l) * st;
          a.v += (dv / l) * st;
          mv = a.sp;
          a.face = Math.atan2(-dv, du);
        }
      }
    }
    const g = a.g,
      [x, z] = F2W(a.u, a.v);
    g.position.x = x;
    g.position.z = z;
    if (lite) continue;
    actorPose(a, mv, d);
  }
  if (lite) return;
  for (const r of FB.refs) {
    const du = r.tu - r.u,
      dv = r.tv - r.v,
      l = Math.hypot(du, dv),
      st = 4 * dt,
      g = r.g,
      { arms, legs } = g.userData;
    if (l > st) {
      r.u += (du / l) * st;
      r.v += (dv / l) * st;
      g.rotation.y = Math.atan2(-dv, du);
      walkAnim(g, PV.t * 8 + r.k, 0.5);
    } else {
      legs[0].rotation.x = legs[1].rotation.x = 0;
      const b = FB.carrier || null,
        [bx, bz] = b ? [b.g.position.x, b.g.position.z] : F2W(losU(), 0);
      g.rotation.y = Math.atan2(bx - g.position.x, bz - g.position.z);
      const k = PV.t - r.sigT < 2.5 ? r.sig : '';
      arms[0].rotation.set(0, 0, 0);
      arms[1].rotation.set(0, 0, 0);
      if (k === 'td') arms[0].rotation.x = arms[1].rotation.x = -PI;
      else if (k === 'first') {
        g.rotation.y = d > 0 ? 0 : PI;
        arms[1].rotation.x = -PI / 2;
      } else if (k === 'inc') {
        const s = Math.sin((PV.t - r.sigT) * 9) * 0.6;
        arms[0].rotation.set(-0.5, 0, 0.9 + s);
        arms[1].rotation.set(-0.5, 0, -0.9 - s);
      }
    }
    const [x, z] = F2W(r.u, r.v);
    g.position.set(x, 0, z);
  }
}
function actorPose(a, mv, d) {
  const g = a.g,
    { arms, legs } = g.userData,
    t = PV.t - a.animT;
  g.position.y = 0;
  if (a.anim === 'fall' || a.anim === 'dive') {
    const k = Math.min(1, t / (a.anim === 'dive' ? 0.3 : 0.4));
    g.rotation.y = a.face;
    g.rotation.x = k * (PI / 2 - 0.05);
    g.position.y = k * 0.2;
    arms[0].rotation.set(-2.6 * k, 0, 0);
    arms[1].rotation.set(-2.6 * k, 0, 0);
    legs[0].rotation.x = legs[1].rotation.x = 0;
    return;
  }
  g.rotation.x = 0;
  if (mv > 0) {
    arms[0].rotation.set(0, 0, 0);
    arms[1].rotation.set(0, 0, 0);
    walkAnim(g, PV.t * (mv > 5 ? 12 : 8) + a.i, mv > 5 ? 0.9 : 0.55);
    g.rotation.y = a.face;
    if (FB.carrier === a) arms[1].rotation.x = -0.9;
    return;
  }
  legs[0].rotation.x = legs[1].rotation.x = 0;
  arms[0].rotation.set(0, 0, 0);
  arms[1].rotation.set(0, 0, 0);
  const off = a.team === FB.poss;
  /* en place : regarde vers l'adversaire (attaque vers d, défense vers −d), le rassemblement vers son centre */
  if (FB.phase === 'huddle' && off) {
    const cu = (FB.X - d * 8) * YD;
    g.rotation.y = Math.atan2(a.v, cu - a.u);
  } else if (FB.phase === 'set' || FB.phase === 'ready' || FB.phase === 'huddle' || FB.phase === 'live')
    g.rotation.y = off === d > 0 ? 0 : PI;
  if (a.anim === 'block') {
    arms[0].rotation.x = arms[1].rotation.x = -1.4;
    legs[0].rotation.x = -0.5;
    legs[1].rotation.x = 0.3;
    g.position.y = -0.06;
  } else if (a.anim === 'throw') {
    const k = Math.min(1, t / 0.35);
    arms[1].rotation.x = -2.8 + k * 3.2;
    arms[0].rotation.x = -0.8;
  } else if (a.anim === 'kick') {
    const k = Math.min(1, t / 0.4);
    legs[1].rotation.x = -Math.sin(k * PI) * 1.6;
    arms[0].rotation.set(0, 0, 0.6);
  } else if (a.anim === 'catch') {
    if (t < 0.6) arms[0].rotation.x = arms[1].rotation.x = -2.6;
  } else if (a.anim === 'kneel') {
    legs[0].rotation.x = -1.5;
    g.position.y = -0.35;
    arms[0].rotation.x = arms[1].rotation.x = -0.9;
  } else if (a.anim === 'celebrate') {
    arms[0].rotation.x = arms[1].rotation.x = -PI + Math.sin(PV.t * 8) * 0.2;
    g.position.y = Math.max(0, Math.sin(PV.t * 7 + a.i)) * 0.35;
  } else if (FB.phase === 'ready' && (a.i < 5 || (!off && a.i < 4))) {
    /* position à trois points des joueurs de ligne */
    legs[0].rotation.x = legs[1].rotation.x = -0.9;
    arms[1].rotation.x = -1.5;
    g.position.y = -0.2;
  }
}
/* ---------- écrans ---------- */
function tvCamPos() {
  const S = FB.bs;
  let u = losU();
  if (S.mode === 'held') u = S.by.u;
  else if (S.mode === 'fly') u = S.p0[0] + (S.p1[0] - S.p0[0]) * Math.min(1, S.t / S.T);
  const [x, z] = F2W(Math.max(-40, Math.min(40, u * 0.8)), 44);
  const B = FB.ball.position;
  return { p: new THREE.Vector3(x, 24, z), l: new THREE.Vector3(B.x, Math.max(0.5, Math.min(6, B.y)), B.z) };
}
function showCard(kind, s) {
  FB.card = kind;
  FB.cardUntil = PV.t + s;
  fbDrawCard();
}
const cardFont = (g, txt, max, f) => {
  g.font = 'bold ' + f + 'px sans-serif';
  while (f > 20 && g.measureText(txt).width > max) g.font = 'bold ' + (f -= 3) + 'px sans-serif';
};
function fbDrawCard() {
  const C = FB.cardC;
  if (!C || !FB.teams.length) return;
  const g = C.cv.getContext('2d'),
    k = FB.card;
  g.fillStyle = '#0b1630';
  g.fillRect(0, 0, 1024, 576);
  g.textAlign = 'center';
  if (k === 'td') {
    const T = FB.teams[FB.poss];
    g.fillStyle = T.css;
    g.fillRect(0, 140, 1024, 300);
    g.fillStyle = '#ffd54f';
    g.font = 'bold 200px sans-serif';
    g.fillText('TOUCHÉ!', 512, 360);
    g.fillStyle = '#ffffff';
    g.font = 'bold 56px sans-serif';
    g.fillText(T.n, 512, 520);
  } else if (k === 'next') {
    const T = FB.teams[FB.poss],
      a = pl(FB.poss, FB.down >= 3 || fR() < 0.5 ? 5 : 6) || FB.actors[0];
    g.fillStyle = T.css;
    g.fillRect(0, 0, 1024, 120);
    g.fillStyle = '#ffffff';
    g.font = 'bold 60px sans-serif';
    g.fillText(downTxt(), 512, 82);
    g.font = 'bold 150px sans-serif';
    g.fillStyle = '#ffd54f';
    g.fillText('#' + a.num, 220, 330);
    g.textAlign = 'left';
    g.fillStyle = '#ffffff';
    cardFont(g, a.name.toUpperCase(), 560, 76);
    g.fillText(a.name.toUpperCase(), 420, 250);
    g.font = '40px sans-serif';
    g.fillStyle = '#b0bec5';
    g.fillText(T.n + ' · ' + FB_POSN[a.i], 420, 310);
    g.textAlign = 'center';
    const s = a.st,
      cols =
        a.i === 5
          ? [
              ['PASSES', s.pc + '/' + s.pa],
              ['VERGES', String(s.py)],
              ['TOUCHÉS', String(s.ptd)],
              ['SAISON', s.y0 + s.py + ' v.'],
            ]
          : [
              ['COURSES', String(s.ra)],
              ['VERGES', String(s.ry)],
              ['TOUCHÉS', String(s.rtd)],
              ['SAISON', s.y0 + s.ry + ' v.'],
            ];
    cols.forEach(([l, val], i) => {
      const x = 150 + i * 240;
      g.fillStyle = '#16264a';
      g.fillRect(x - 105, 380, 210, 160);
      g.fillStyle = '#90caf9';
      g.font = 'bold 34px sans-serif';
      g.fillText(l, x, 425);
      g.fillStyle = '#ffffff';
      cardFont(g, val, 200, 56);
      g.fillText(val, x, 505);
    });
  } else {
    g.fillStyle = '#ffd54f';
    g.font = 'bold 64px sans-serif';
    g.fillText('MEILLEURS JEUX', 512, 90);
    g.font = 'bold 36px sans-serif';
    g.fillStyle = '#ffffff';
    g.fillText(FB.teams[1].n + ' ' + FB.score[1] + '  ·  ' + FB.teams[0].n + ' ' + FB.score[0], 512, 150);
    if (!FB.plays.length) {
      g.fillStyle = '#90a4ae';
      g.font = '40px sans-serif';
      g.fillText('Le match ne fait que commencer!', 512, 330);
    }
    FB.plays.forEach((p, i) => {
      const y = 230 + i * 110;
      g.fillStyle = i === 0 ? '#c62828' : '#16264a';
      g.fillRect(40, y - 60, 944, 90);
      g.fillStyle = '#ffffff';
      g.textAlign = 'left';
      cardFont(g, i + 1 + '. ' + p.txt, 900, 40);
      g.fillText(i + 1 + '. ' + p.txt, 62, y);
      g.textAlign = 'center';
    });
  }
  C.t.needsUpdate = true;
}
const clockTxt = () => Math.floor(FB.clock / 60) + ':' + String(FB.clock % 60).padStart(2, '0');
const qTxt = () => (FB.q >= 5 ? 'PROL.' : ordinal(FB.q) + ' QUART');
function downTxt() {
  if (FB.pat) return 'TRANSFORMATION';
  if (FB.phase === 'kick') return 'BOTTÉ D’ENVOI';
  const g = toGoal(),
    yl = 50 - Math.abs(Math.round(FB.X)),
    side = FB.X * offD() > 0 ? FB.teams[1 - FB.poss].short : FB.teams[FB.poss].short;
  return ordinal(FB.down) + ' & ' + (FB.togo >= g ? 'BUT' : FB.togo) + ' · ' + (yl === 50 ? 'MILIEU' : side + ' ' + yl);
}
export function drawSB() {
  const S = FB.sb;
  if (!S || !FB.teams.length) return;
  const g = S.cv.getContext('2d');
  g.fillStyle = '#0b1630';
  g.fillRect(0, 0, 1024, 512);
  g.strokeStyle = '#ffd54f';
  g.lineWidth = 10;
  g.strokeRect(6, 6, 1012, 500);
  [1, 0].forEach((t, row) => {
    const y = 120 + row * 110;
    g.fillStyle = FB.teams[t].css;
    g.fillRect(30, y - 78, 560, 96);
    g.textAlign = 'left';
    g.fillStyle = '#ffffff';
    cardFont(g, FB.teams[t].n, 470, 72);
    g.fillText(FB.teams[t].n, 46, y);
    if (FB.poss === t && FB.phase !== 'final') {
      g.fillStyle = '#ffd54f';
      g.beginPath();
      g.ellipse(560, y - 30, 18, 11, 0, 0, 7);
      g.fill();
    }
    g.textAlign = 'center';
    g.fillStyle = '#ffd54f';
    g.font = 'bold 110px monospace';
    g.fillText(String(FB.score[t]), 690, y + 6);
  });
  g.fillStyle = '#ffffff';
  g.font = 'bold 64px monospace';
  g.fillText(FB.phase === 'final' ? 'FINAL' : clockTxt(), 890, 110);
  g.font = 'bold 34px sans-serif';
  g.fillStyle = '#90caf9';
  g.fillText(qTxt(), 890, 160);
  g.fillStyle = '#ffffff';
  cardFont(g, downTxt(), 940, 50);
  g.fillText(downTxt(), 512, 350);
  const fresh = PV.t - FB.msgT < 4,
    on = !fresh || Math.floor(PV.t * 3) % 2 === 0;
  g.fillStyle = fresh ? '#ffeb3b' : '#90caf9';
  cardFont(g, FB.msg, 960, 54);
  if (on && FB.msg) g.fillText(FB.msg, 512, 455);
  S.t.needsUpdate = true;
}
function fbDrawBar() {
  const B = FB.bar,
    g = B.cv.getContext('2d');
  g.fillStyle = 'rgba(11,22,48,0.88)';
  g.fillRect(0, 0, 1024, 128);
  g.textAlign = 'left';
  g.fillStyle = '#ffd54f';
  g.font = 'bold 44px sans-serif';
  g.fillText(FB.teams[1].short + ' ' + FB.score[1] + '  ' + FB.teams[0].short + ' ' + FB.score[0], 24, 80);
  g.fillStyle = '#ffffff';
  g.textAlign = 'right';
  cardFont(g, downTxt() + '   ' + qTxt() + ' ' + clockTxt(), 620, 40);
  g.fillText(downTxt() + '   ' + qTxt() + ' ' + clockTxt(), 1000, 80);
  B.t.needsUpdate = true;
}
export const footWatched = () => PV.t - FB.watchT < 0.5;
export const footTvTex = () => (FB.tv ? FB.tv.rt.texture : FB.rt.texture);
function updateScreens(dt, dist) {
  if (!FB.rt) return;
  const card = PV.t < FB.cardUntil,
    watch = footWatched();
  if (FB.cardM.visible !== card) {
    FB.cardM.visible = card;
    if (card) fbDrawCard();
  }
  /* jumbotron en direct : seulement près du stade (dehors), au plus ~4 fois par seconde ;
     une télé du jeu sur le poste football : on filme aussi de loin (rendu allégé), même pendant les fiches */
  const remote = dist > 110 || PV.inside >= 0;
  if (!watch && (card || remote)) return;
  FB.tvT -= dt;
  if (FB.tvT > 0) return;
  FB.tvT = remote ? 0.3 : 0.25;
  fbDrawBar();
  const c = tvCamPos();
  FB.cam.position.copy(c.p);
  FB.cam.lookAt(c.l);
  const old = renderer.getRenderTarget();
  FB.live.visible = FB.barM.visible = false;
  renderer.setRenderTarget(FB.rt);
  if (remote) renderNear(FB.cam, 110, 999);
  else renderNear(FB.cam);
  renderer.setRenderTarget(old);
  FB.live.visible = FB.barM.visible = true;
  if (watch) {
    renderer.setRenderTarget(FB.tv.rt);
    renderer.render(FB.tv.scene, FB.tv.cam);
    renderer.setRenderTarget(old);
  }
}
