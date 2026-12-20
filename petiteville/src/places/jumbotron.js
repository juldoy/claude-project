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
  JUMBO.tvT -= dt;
  if (JUMBO.tvT > 0) return;
  JUMBO.tvT = 0.18;
  drawBar();
  aimCam();
  /* rendu de la télé dans la texture de l'écran (l'écran lui-même est masqué pendant ce rendu) */
  const old = renderer.getRenderTarget();
  JUMBO.live.visible = JUMBO.barM.visible = false;
  renderer.setRenderTarget(JUMBO.rt);
  renderNear(JUMBO.cam);
  renderer.setRenderTarget(old);
  JUMBO.live.visible = JUMBO.barM.visible = true;
}
