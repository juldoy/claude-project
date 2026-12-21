import * as THREE from 'three';
import { PV } from '../core/state.js';
import { noise, tone } from '../audio.js';
import { hud, toast } from '../ui/hud.js';
import { ARC_DANCE, ARC_MAZE, ARC_RACER } from './arcadeGames.js';
import { ARC_HOCKEY, ARC_HOOPS, ARC_ROBOTS } from './arcadeGames2.js';

/* ---------- ARCADE DU CENTRE COMMERCIAL : vrais jeux jouables à l'écran ----------
   Un panneau plein écran (#arc) avec un canevas logique 360×540 (portrait, pensé pour l'iPhone).
   Chaque jeu = objet { id, name, col, help, init(A), update(s, dt, A), draw(g, s, A), down/move/up(s, x, y, id, A), key(s, code, on, A) }.
   A = API du moteur : W, H, over(score, msg), sfx(f, d, type, v, when), hiss(d, freq, v, when), keys (touches tenues). */
export const ARC_W = 360,
  ARC_H = 540;
export const ARC = {
  el: null,
  g: null,
  cv: null,
  game: null,
  s: null,
  st: 'off',
  at: null,
  keys: {},
  shown: '',
  msg: '',
  rec: false,
};
export function arcGames() {
  return {
    racer: ARC_RACER,
    dance: ARC_DANCE,
    maze: ARC_MAZE,
    hoops: ARC_HOOPS,
    robots: ARC_ROBOTS,
    hockey: ARC_HOCKEY,
  };
}
export function arcBest(id) {
  try {
    return JSON.parse(localStorage.getItem('pv_arcade_best') || '{}')[id] || 0;
  } catch (e) {
    return 0;
  }
}
function arcSaveBest(id, v) {
  try {
    const o = JSON.parse(localStorage.getItem('pv_arcade_best') || '{}');
    o[id] = v;
    localStorage.setItem('pv_arcade_best', JSON.stringify(o));
  } catch (e) {}
}
const arcApi = () => ({
  W: ARC_W,
  H: ARC_H,
  keys: ARC.keys,
  over: (score, msg) => arcOver(score, msg),
  sfx: (f, d, type = 'square', v = 0.05, when = 0) => tone(f, d, when, type, v),
  hiss: (d, freq, v = 0.06, when = 0) => noise(d, freq, v, when),
});
function arcBuild() {
  const el = document.createElement('div');
  el.id = 'arc';
  el.hidden = true;
  el.innerHTML =
    '<div id="arcbar"><b id="arct"></b><span id="arcs"></span><button id="arcx">✖</button></div>' +
    '<canvas id="arccv"></canvas>' +
    '<div id="arcbtn"><button id="arcgo">Rejouer · 1 $</button><button id="arcq">Quitter</button></div>';
  document.body.appendChild(el);
  const cv = el.querySelector('#arccv');
  cv.width = ARC_W * 2;
  cv.height = ARC_H * 2;
  ARC.el = el;
  ARC.cv = cv;
  ARC.g = cv.getContext('2d');
  const pos = e => {
    const r = cv.getBoundingClientRect();
    return [((e.clientX - r.left) * ARC_W) / r.width, ((e.clientY - r.top) * ARC_H) / r.height];
  };
  const G = (ev, fn) =>
    cv.addEventListener(ev, e => {
      e.preventDefault();
      if (ev === 'pointerdown') cv.setPointerCapture(e.pointerId);
      const [x, y] = pos(e);
      fn(x, y, e.pointerId);
    });
  G('pointerdown', (x, y, id) => {
    if (ARC.st === 'title') return arcStart();
    if (ARC.st === 'play' && ARC.game.down) ARC.game.down(ARC.s, x, y, id, arcApi());
  });
  G('pointermove', (x, y, id) => ARC.st === 'play' && ARC.game.move && ARC.game.move(ARC.s, x, y, id, arcApi()));
  for (const ev of ['pointerup', 'pointercancel'])
    G(ev, (x, y, id) => ARC.st === 'play' && ARC.game.up && ARC.game.up(ARC.s, x, y, id, arcApi()));
  el.querySelector('#arcx').onclick = closeArcade;
  el.querySelector('#arcq').onclick = closeArcade;
  el.querySelector('#arcgo').onclick = () => {
    if (PV.money < 1) return toast('Il te faut 1 $.');
    PV.money -= 1;
    hud();
    arcReset();
    arcStart();
  };
  /* clavier (ordinateur) : capturé avant les contrôles du jeu tant que l'arcade est ouverte */
  const onKey = on => e => {
    if (ARC.st === 'off') return;
    e.preventDefault();
    e.stopImmediatePropagation();
    if (e.code === 'Escape' && on) return closeArcade();
    ARC.keys[e.code] = on;
    if (on && ARC.st === 'title' && (e.code === 'Space' || e.code === 'Enter')) return arcStart();
    if (ARC.st === 'play' && ARC.game.key && !e.repeat) ARC.game.key(ARC.s, e.code, on, arcApi());
  };
  addEventListener('keydown', onKey(true), true);
  addEventListener('keyup', onKey(false), true);
}
function arcReset() {
  ARC.s = ARC.game.init(arcApi());
  ARC.st = 'title';
  ARC.msg = '';
  ARC.rec = false;
  ARC.el.querySelector('#arcbtn').hidden = true;
}
function arcStart() {
  ARC.st = 'play';
  ARC.el.querySelector('#arcbtn').hidden = true;
  tone(660, 0.08, 0, 'square', 0.05);
  tone(990, 0.12, 0.09, 'square', 0.05);
}
function arcOver(score, msg) {
  if (ARC.st !== 'play') return;
  ARC.st = 'over';
  ARC.s.score = score;
  ARC.msg = msg || '';
  ARC.rec = score > arcBest(ARC.game.id);
  if (ARC.rec) arcSaveBest(ARC.game.id, score);
  ARC.el.querySelector('#arcbtn').hidden = false;
  for (let j = 0; j < 4; j++) tone([523, 440, 349, 262][j], 0.16, j * 0.14, 'square', 0.05);
}
/* ouvre le jeu id (1 $) ; x, z = position du joueur devant la machine (on quitte en s'éloignant) */
export function openArcade(id) {
  if (PV.money < 1) return toast('Il te faut 1 $.');
  PV.money -= 1;
  hud();
  if (!ARC.el) arcBuild();
  ARC.game = arcGames()[id];
  ARC.at = [PV.player.position.x, PV.player.position.z];
  ARC.keys = {};
  ARC.el.hidden = false;
  ARC.el.querySelector('#arct').textContent = ARC.game.name;
  ARC.el.style.setProperty('--arc', ARC.game.col);
  arcReset();
}
export function closeArcade() {
  if (ARC.st === 'off') return;
  ARC.st = 'off';
  ARC.el.hidden = true;
  ARC.keys = {};
}
/* appelé par loop() à la place du monde 3D tant que l'arcade est ouverte (le jeu de ville est en pause) */
export function updateArcade(dt) {
  if (ARC.st === 'off') return;
  const p = PV.player.position;
  if (Math.hypot(p.x - ARC.at[0], p.z - ARC.at[1]) > 3) return closeArcade();
  const A = arcApi(),
    s = ARC.s;
  if (ARC.st === 'play') ARC.game.update(s, dt, A);
  const g = ARC.g;
  g.setTransform(2, 0, 0, 2, 0, 0);
  g.textAlign = 'left';
  g.textBaseline = 'alphabetic';
  ARC.game.draw(g, s, A);
  const txt = (s.score || 0) + ' pts · record ' + Math.max(arcBest(ARC.game.id), s.score || 0);
  if (txt !== ARC.shown) ARC.el.querySelector('#arcs').textContent = ARC.shown = txt;
  if (ARC.st === 'title') arcCard(g, ARC.game.name, ARC.game.help, 'Touche l’écran pour jouer');
  else if (ARC.st === 'over')
    arcCard(
      g,
      'PARTIE TERMINÉE',
      [ARC.msg, 'Pointage : ' + s.score, ARC.rec ? '★ NOUVEAU RECORD! ★' : 'Record : ' + arcBest(ARC.game.id)],
      '',
    );
}
/* carte de titre / fin de partie par-dessus le jeu */
function arcCard(g, title, lines, foot) {
  g.fillStyle = 'rgba(10,0,30,0.72)';
  g.fillRect(0, 0, ARC_W, ARC_H);
  g.textAlign = 'center';
  g.fillStyle = ARC.game.col;
  g.font = 'bold 30px sans-serif';
  g.fillText(title, ARC_W / 2, 170, ARC_W - 20);
  g.fillStyle = '#fff';
  g.font = '16px sans-serif';
  lines.forEach((l, k) => g.fillText(l, ARC_W / 2, 220 + k * 26, ARC_W - 24));
  if (foot && Math.sin(performance.now() / 250) > -0.3) {
    g.fillStyle = '#ffeb3b';
    g.font = 'bold 20px sans-serif';
    g.fillText(foot, ARC_W / 2, 420);
  }
  g.textAlign = 'left';
}
/* écran d'une borne dans le centre commercial : aperçu du jeu + nom (« 1 $ » clignote) */
export function arcScreen(id) {
  const G = arcGames()[id],
    cv = document.createElement('canvas');
  cv.width = 256;
  cv.height = 186;
  const g = cv.getContext('2d'),
    tx = new THREE.CanvasTexture(cv),
    s = G.init(arcApi());
  const sc = 186 / ARC_H;
  g.fillStyle = '#000';
  g.fillRect(0, 0, 256, 186);
  g.save();
  g.scale(sc, sc);
  G.draw(g, s, arcApi());
  g.restore();
  const lw = ARC_W * sc;
  const draw = on => {
    g.fillStyle = '#120024';
    g.fillRect(lw, 0, 256 - lw, 186);
    g.textAlign = 'center';
    g.fillStyle = G.col;
    g.font = 'bold 17px sans-serif';
    G.name.split(' ').forEach((w, k, a) => g.fillText(w, lw + (256 - lw) / 2, 70 + (k - (a.length - 1) / 2) * 20, 126));
    g.fillStyle = on ? '#ffeb3b' : '#7e57c2';
    g.font = 'bold 15px sans-serif';
    g.fillText('1 $', lw + (256 - lw) / 2, 150);
    tx.needsUpdate = true;
  };
  draw(true);
  return { tx, blink: on => draw(on) };
}
