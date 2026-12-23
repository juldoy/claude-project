import * as THREE from 'three';
import { PV } from '../core/state.js';
import { renderer } from '../core/engine.js';
import { renderNear } from '../core/perf.js';
import { box, colliders } from '../core/textures.js';
import { BSB, W, avg, sum } from './baseball.js';

/* ---------- JUMBOTRON du Stade de la Baie ----------
   Écran géant (coin du champ droit) : télé en direct du match (rendu dans une texture, quelques images/s
   seulement quand le joueur est proche), bandeau du frappeur, fiche du prochain frappeur avec statistiques,
   et les meilleurs jeux de la partie. */
export const JUMBO = {
  rt: null,
  cam: null,
  live: null,
  card: null,
  bar: null,
  mode: 'live',
  until: 0,
  tvT: 0,
  watchT: -9,
  tv: null, // poste baseball des télés : image du stade + bandeau de score {rt, scene, cam, bug, key}
};
const mk = (w, h) => {
  const cv = document.createElement('canvas');
  cv.width = w;
  cv.height = h;
  const t = new THREE.CanvasTexture(cv);
  t.encoding = THREE.sRGBEncoding;
  return { cv, t };
};
export function buildJumbo(G) {
  /* champ centre, à droite du tableau indicateur, sur la promenade : face aux estrades */
  const u = 60,
    v = 12;
  const g = new THREE.Group();
  g.position.set(u, 0, v);
  g.rotation.y = Math.atan2(-u, -v);
  G.add(g);
  for (const px of [-8, 8]) box(1, 13, 1, 0x37474f, px, 0, 0, { parent: g });
  box(26, 15.5, 1, 0x111111, 0, 12.5, -0.6, { parent: g });
  JUMBO.rt = new THREE.WebGLRenderTarget(512, 288);
  JUMBO.rt.texture.encoding = THREE.sRGBEncoding;
  JUMBO.cam = new THREE.PerspectiveCamera(30, 16 / 9, 0.5, 320);
  const scr = (map, z, h = 13.5, y = 20.25) => {
    const m = new THREE.Mesh(
      new THREE.PlaneGeometry(24, h),
      new THREE.MeshBasicMaterial({ map, toneMapped: false, transparent: z > 0.01 }),
    );
    m.position.set(0, y, z);
    g.add(m);
    return m;
  };
  JUMBO.live = scr(JUMBO.rt.texture, 0);
  buildTvFeed();
  JUMBO.bar = mk(1024, 128);
  JUMBO.barM = scr(JUMBO.bar.t, 0.02, 3, 15);
  JUMBO.card = mk(1024, 576);
  JUMBO.cardM = scr(JUMBO.card.t, 0.04);
  JUMBO.cardM.visible = false;
  for (const px of [-8, 8]) {
    const [x, z] = W(u + Math.cos(g.rotation.y) * px, v - Math.sin(g.rotation.y) * px);
    colliders.push({ x0: x - 0.6, x1: x + 0.6, z0: z - 0.6, z1: z + 0.6, h: 99 });
  }
  JUMBO.cam.position.set(0, 30, 0);
}
/* affiche une fiche (batter = prochain frappeur, plays = meilleurs jeux, hr = circuit) pendant s secondes */
export function jumboShow(kind, s) {
  JUMBO.mode = kind;
  JUMBO.until = PV.t + s;
  if (kind !== 'hr') drawCard();
}
function drawCard() {
  const C = JUMBO.card;
  if (!C) return;
  const g = C.cv.getContext('2d'),
    k = JUMBO.mode;
  g.fillStyle = '#071c2c';
  g.fillRect(0, 0, 1024, 576);
  g.textAlign = 'center';
  if (k === 'batter' && BSB.batter) {
    const a = BSB.batter,
      T = BSB.teams[a.team],
      s = a.st;
    g.fillStyle = T.css;
    g.fillRect(0, 0, 1024, 120);
    g.fillStyle = '#ffffff';
    g.font = 'bold 54px sans-serif';
    g.fillText('AU BÂTON', 512, 80);
    g.font = 'bold 150px sans-serif';
    g.fillStyle = '#ffd54f';
    g.fillText('#' + a.num, 230, 330);
    g.textAlign = 'left';
    g.fillStyle = '#ffffff';
    g.font = 'bold 76px sans-serif';
    g.fillText(a.name.toUpperCase(), 420, 250);
    g.font = '40px sans-serif';
    g.fillStyle = '#b0bec5';
    g.fillText(
      T.n +
        ' · ' +
        [
          'Lanceur',
          'Receveur',
          '1er but',
          '2e but',
          'Arrêt-court',
          '3e but',
          'Champ gauche',
          'Champ centre',
          'Champ droit',
        ][a.i],
      420,
      310,
    );
    g.textAlign = 'center';
    const cols = [
      ['MOY.', avg(a)],
      ['CC', String(s.hr0 + s.hr)],
      ['PP', String(s.rbi0 + s.rbi)],
      ['AUJ.', s.h + ' en ' + s.ab],
    ];
    cols.forEach(([l, val], i) => {
      const x = 150 + i * 240;
      g.fillStyle = '#0e3550';
      g.fillRect(x - 105, 380, 210, 160);
      g.fillStyle = '#80cbc4';
      g.font = 'bold 36px sans-serif';
      g.fillText(l, x, 425);
      g.fillStyle = '#ffffff';
      g.font = 'bold 58px sans-serif';
      g.fillText(val, x, 505);
    });
  } else {
    g.fillStyle = '#ffd54f';
    g.font = 'bold 64px sans-serif';
    g.fillText('MEILLEURS JEUX', 512, 90);
    g.font = 'bold 34px sans-serif';
    g.fillStyle = '#ffffff';
    g.fillText(BSB.teams[1].n + ' ' + sum(1) + '  ·  ' + BSB.teams[0].n + ' ' + sum(0), 512, 150);
    if (!BSB.plays.length) {
      g.fillStyle = '#90a4ae';
      g.font = '40px sans-serif';
      g.fillText('Le match ne fait que commencer!', 512, 330);
    }
    BSB.plays.forEach((p, i) => {
      const y = 230 + i * 110;
      g.fillStyle = i === 0 ? '#c62828' : '#0e3550';
      g.fillRect(60, y - 60, 904, 90);
      g.fillStyle = '#ffffff';
      g.font = 'bold 40px sans-serif';
      g.textAlign = 'left';
      g.fillText(i + 1 + '. ' + p.txt, 90, y);
      g.textAlign = 'center';
    });
  }
  C.t.needsUpdate = true;
}
function drawBar() {
  const B = JUMBO.bar,
    g = B.cv.getContext('2d');
  g.fillStyle = 'rgba(7,28,44,0.85)';
  g.fillRect(0, 0, 1024, 128);
  g.fillStyle = '#ffd54f';
  g.font = 'bold 44px sans-serif';
  g.textAlign = 'left';
  g.fillText(BSB.teams[1].short + ' ' + sum(1) + '  ' + BSB.teams[0].short + ' ' + sum(0), 24, 80);
  g.fillStyle = '#ffffff';
  const a = BSB.batter;
  if (a) g.fillText('#' + a.num + ' ' + a.name + '  ' + avg(a), 380, 80);
  g.textAlign = 'right';
  g.fillText(BSB.balls + '-' + BSB.strikes + '  ' + BSB.outs + ' R  ' + (BSB.top ? '▲' : '▼') + BSB.inning, 1000, 80);
  B.t.needsUpdate = true;
}
/* caméra télé : plan serré depuis le champ centre pendant le lancer, plan large qui suit la balle en jeu */
function aimCam() {
  const c = JUMBO.cam,
    bl = BSB.ball;
  const toW = (u, y, v) => {
    const [x, z] = W(u, v);
    return new THREE.Vector3(x, y, z);
  };
  if (JUMBO.mode === 'hr' || (BSB.phase === 'play' && bl.visible)) {
    c.position.copy(toW(-6, 14, 0));
    c.lookAt(bl.position);
    c.fov = 38;
  } else {
    c.position.copy(toW(56, 6, -3));
    c.lookAt(toW(0, 1.2, 0));
    c.fov = 7;
  }
  c.updateProjectionMatrix();
}
/* ---------- poste baseball des télés : image du stade + bandeau de score comme une vraie diffusion ----------
   Deux quads dans une petite scène orthographique, rendus dans une 2e texture seulement quand une télé regarde. */
function buildTvFeed() {
  const rt = new THREE.WebGLRenderTarget(512, 288);
  rt.texture.encoding = THREE.sRGBEncoding;
  const scene = new THREE.Scene(),
    cam = new THREE.OrthographicCamera(0, 1, 1, 0, -1, 1);
  const quad = (map, w, h, x, y, transparent) => {
    const m = new THREE.Mesh(
      new THREE.PlaneGeometry(w, h),
      new THREE.MeshBasicMaterial({ map, toneMapped: false, transparent, depthTest: false }),
    );
    m.position.set(x + w / 2, y + h / 2, 0);
    scene.add(m);
    return m;
  };
  quad(JUMBO.rt.texture, 1, 1, 0, 0, false);
  const bug = mk(512, 128);
  /* bandeau : 44 % de la largeur, en bas à gauche (proportions gardées : 512×128 sur un écran 16:9) */
  quad(bug.t, 0.44, 0.44 * 0.25 * (16 / 9), 0.03, 0.05, true).renderOrder = 1;
  JUMBO.tv = { rt, scene, cam, bug, key: '' };
}
/* texture du poste baseball (télé en direct + score) */
export function tvFeedTex() {
  return JUMBO.tv ? JUMBO.tv.rt.texture : JUMBO.rt.texture;
}
function drawTvBug() {
  const T = JUMBO.tv,
    b = BSB.bases,
    key = [
      sum(0),
      sum(1),
      BSB.inning,
      BSB.top,
      BSB.balls,
      BSB.strikes,
      BSB.outs,
      !!b[1],
      !!b[2],
      !!b[3],
      BSB.phase,
    ].join();
  if (key === T.key || !BSB.teams.length) return;
  T.key = key;
  const g = T.bug.cv.getContext('2d');
  g.clearRect(0, 0, 512, 128);
  g.fillStyle = '#0a121e';
  g.fillRect(0, 0, 512, 128);
  /* équipes (visiteurs en haut), couleur, nom court, pointage */
  [1, 0].forEach((t, i) => {
    const y = 6 + i * 58,
      bat = BSB.top === (t === 1) && BSB.phase !== 'final';
    g.fillStyle = BSB.teams[t].css;
    g.fillRect(6, y, 14, 52);
    g.fillStyle = bat ? '#1e2f45' : 'rgba(0,0,0,0)';
    g.fillRect(20, y, 230, 52);
    g.fillStyle = '#fff';
    g.font = 'bold 36px sans-serif';
    g.textAlign = 'left';
    g.fillText(BSB.teams[t].short, 30, y + 40);
    g.textAlign = 'right';
    g.font = 'bold 42px sans-serif';
    g.fillText(String(sum(t)), 240, y + 42);
    if (bat) {
      g.fillStyle = '#ffd54f';
      g.beginPath();
      g.arc(170, y + 26, 7, 0, 7);
      g.fill();
    }
  });
  /* losange : coureurs sur les buts */
  const base = (x, y, on) => {
    g.save();
    g.translate(x, y);
    g.rotate(Math.PI / 4);
    g.fillStyle = on ? '#ffd54f' : 'rgba(255,255,255,0.15)';
    g.fillRect(-13, -13, 26, 26);
    g.strokeStyle = '#fff';
    g.lineWidth = 3;
    g.strokeRect(-13, -13, 26, 26);
    g.restore();
  };
  base(330, 34, b[2]);
  base(300, 64, b[3]);
  base(360, 64, b[1]);
  /* retraits */
  for (let i = 0; i < 3; i++) {
    g.fillStyle = i < BSB.outs ? '#ff5252' : 'rgba(255,255,255,0.2)';
    g.beginPath();
    g.arc(306 + i * 24, 108, 8, 0, 7);
    g.fill();
  }
  /* manche et compte */
  g.fillStyle = '#fff';
  g.textAlign = 'center';
  if (BSB.phase === 'final') {
    g.font = 'bold 34px sans-serif';
    g.fillText('FINAL', 446, 76);
  } else {
    g.font = 'bold 40px sans-serif';
    g.fillText((BSB.top ? '▲' : '▼') + BSB.inning, 446, 52);
    g.font = 'bold 36px sans-serif';
    g.fillStyle = '#ffd54f';
    g.fillText(BSB.balls + '-' + BSB.strikes, 446, 104);
  }
  T.bug.t.needsUpdate = true;
}
/* une télé du jeu est sur le poste baseball (tvDraw met watchT à jour à chaque image) */
export function jumboWatched() {
  return PV.t - JUMBO.watchT < 0.5;
}
export function updateJumbo(dt, far) {
  if (!JUMBO.rt) return;
  const card = (JUMBO.mode === 'batter' || JUMBO.mode === 'plays') && PV.t < JUMBO.until;
  if (JUMBO.cardM.visible !== card) {
    JUMBO.cardM.visible = card;
    if (card) drawCard();
  }
  if (PV.t > JUMBO.until && JUMBO.mode !== 'live') JUMBO.mode = 'live';
  const watch = jumboWatched();
  if ((far || card) && !watch) return; /* une télé regarde le match : on filme même pendant les fiches */
  const p = PV.player.position,
    [cx, cz] = W(30, 0);
  if (!watch && Math.hypot(p.x - cx, p.z - cz) > 140) return;
  /* regardé de loin (télé d'un intérieur, ex. maternité) : rendu allégé pour ne pas faire planter l'iPhone
     (avant : toute la ville à 174 m de la caméra + intérieurs, 5,5 fois par seconde, en plus de la pièce) */
  const remote = far || PV.inside >= 0;
  JUMBO.tvT -= dt;
  if (JUMBO.tvT > 0) return;
  JUMBO.tvT = remote ? 0.3 : 0.18;
  drawBar();
  aimCam();
  /* rendu de la télé dans la texture de l'écran (l'écran lui-même est masqué pendant ce rendu) */
  const old = renderer.getRenderTarget();
  JUMBO.live.visible = JUMBO.barM.visible = false;
  renderer.setRenderTarget(JUMBO.rt);
  if (remote) renderNear(JUMBO.cam, 110, 999);
  else renderNear(JUMBO.cam);
  renderer.setRenderTarget(old);
  JUMBO.live.visible = JUMBO.barM.visible = true;
  if (watch && JUMBO.tv) {
    drawTvBug();
    renderer.setRenderTarget(JUMBO.tv.rt);
    renderer.render(JUMBO.tv.scene, JUMBO.tv.cam);
    renderer.setRenderTarget(old);
  }
}
