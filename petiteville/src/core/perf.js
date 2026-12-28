/* ---------- Performance : rendu limité à ce qui est visible ----------
   Le brouillard cache tout au-delà de scene.fog.far, mais Three.js dessinait quand même toute la ville
   (≈ 5 600 appels de dessin, 2,3 M triangles) et recalculait les matrices des 28 000 objets à chaque image.
   On masque, le temps d'un rendu, les enfants directs de la scène entièrement au-delà du brouillard
   (et on saute leurs matrices). Rien ne change pour la logique du jeu : `visible` est remis tout de suite. */
import * as THREE from 'three';
import { LITE, camera, renderer, scene, sun } from './engine.js';
import { BATCHED } from './batch.js';

let tmpBox, tmpV, tmpQ;
/* bornes d'un enfant de la scène : o._pvB = { lx, ly, lz (centre en repère local), r (rayon), s (échelle), cache de hideFar }
   (propriété directe : plus rapide qu'une WeakMap sur 12 600 enfants à chaque image) */
let refreshI = 0;
let hidden = [];
let nowT = 0,
  odo = 0 /* distance parcourue par la caméra principale (hideFar) */,
  lastCam = null,
  sweepD = 170,
  sweepOn = false;

let tmpM, tmpP, tmpB2;
let shF = 0,
  shX,
  shZ;
function expandInstances(c) {
  if (!tmpM) {
    tmpM = new THREE.Matrix4();
    tmpP = new THREE.Vector3();
  }
  /* même problème pour le test de champ de vision de three : on le coupe, hideFar s'occupe de la distance */
  c.frustumCulled = false;
  const g = c.geometry;
  if (!g.boundingSphere) g.computeBoundingSphere();
  const rr = g.boundingSphere.radius;
  c.updateWorldMatrix(true, false);
  for (let i = 0; i < c.count; i++) {
    c.getMatrixAt(i, tmpM);
    tmpP.setFromMatrixPosition(tmpM).applyMatrix4(c.matrixWorld);
    tmpBox.expandByPoint(tmpP.addScalar(rr));
    tmpBox.expandByPoint(tmpP.addScalar(-2 * rr));
  }
}

/* boîte englobante d'un enfant de la scène, mémorisée en repère local (suit l'objet s'il bouge) */
function measure(o) {
  /* comme Box3.setFromObject, sauf pour les InstancedMesh : three r149 ne connaît que leur géométrie (à l'origine).
     On prend l'étendue des instances SEULEMENT : avant, la boîte allait de l'origine aux spectateurs de l'aréna et
     du stade (rayon ~150 m), donc ~3 700 spectateurs (437 k triangles) dessinés depuis le centre-ville. */
  if (!tmpB2) tmpB2 = new THREE.Box3();
  tmpBox.makeEmpty();
  o.updateWorldMatrix(false, true);
  o.traverse(c => {
    if (c.isInstancedMesh) expandInstances(c);
    else if (c.geometry) {
      if (!c.geometry.boundingBox) c.geometry.computeBoundingBox();
      tmpBox.union(tmpB2.copy(c.geometry.boundingBox).applyMatrix4(c.matrixWorld));
    }
  });
  if (tmpBox.isEmpty()) {
    o._pvB = null; /* lumière, groupe vide : jamais masqué */
    return;
  }
  tmpBox.getCenter(tmpV);
  const r = tmpBox.getSize(tmpBox.min).length() / 2;
  const s = Math.max(o.scale.x, o.scale.y, o.scale.z) || 1;
  tmpV.sub(o.position).applyQuaternion(tmpQ.copy(o.quaternion).invert()).divideScalar(s);
  o._pvB = { lx: tmpV.x, ly: tmpV.y, lz: tmpV.z, r: r / s, s };
}

function hideFar(cam, dist, xMax, minR) {
  if (!tmpBox) {
    tmpBox = new THREE.Box3();
    tmpV = new THREE.Vector3();
    tmpQ = new THREE.Quaternion();
  }
  const ch = scene.children,
    n = ch.length;
  /* on remesure ~60 objets par image, tour complet en ~3 s (les lieux qui changent restent justes) */
  for (let k = 0; k < 60 && n; k++) {
    refreshI = (refreshI + 1) % n;
    const o = ch[refreshI];
    if (o.layers.mask !== BATCHED || o.children.length) measure(o);
  }
  const cp = cam.position;
  for (let i = 0; i < n; i++) {
    const o = ch[i];
    /* original regroupé (calque 31, sans enfants) : jamais dessiné, rien à mesurer */
    if (!o.visible || (o.layers.mask === BATCHED && !o.children.length)) continue;
    let b = o._pvB;
    if (b === undefined) {
      measure(o);
      b = o._pvB;
    }
    if (!b) continue;
    const P = o.position;
    /* rendu principal : décision de l'image précédente réutilisée tant que l'objet n'a pas bougé et que la caméra
       n'a pas parcouru plus que la marge qui le séparait du seuil (12 600 enfants : ~1,5 ms/image gagnée) */
    if (
      sweepOn &&
      b.odo !== undefined &&
      odo - b.odo < b.slack &&
      b.D === dist &&
      b.xm === xMax &&
      b.mr === minR &&
      b.px === P.x &&
      b.py === P.y &&
      b.pz === P.z &&
      b.qy === o.quaternion.y &&
      b.qw === o.quaternion.w &&
      b.sx === o.scale.x
    ) {
      if (b.hide) {
        o.visible = false;
        hidden.push(o);
      }
      continue;
    }
    const s = Math.max(o.scale.x, o.scale.y, o.scale.z) || 1;
    tmpV
      .set(b.lx * s, b.ly * s, b.lz * s)
      .applyQuaternion(o.quaternion)
      .add(P);
    const r = b.r * s,
      d = tmpV.distanceTo(cp) - r;
    /* petits objets (r < 2 m) : quelques pixels à plus de 60 % de la distance du brouillard */
    /* intérieurs (construits à x ≥ 1000) : jamais dessinés quand on est dehors (visibles d'avion sinon) */
    const hide = d > dist || (r < 2 && d > dist * 0.6) || tmpV.x - r > xMax || r < minR;
    if (hide) {
      o.visible = false;
      hidden.push(o);
    }
    if (sweepOn) {
      b.odo = odo;
      b.slack = Math.min(Math.abs(d - dist), r < 2 ? Math.abs(d - dist * 0.6) : Infinity) - 1;
      b.hide = hide;
      b.D = dist;
      b.xm = xMax;
      b.mr = minR;
      b.px = P.x;
      b.py = P.y;
      b.pz = P.z;
      b.qy = o.quaternion.y;
      b.qw = o.quaternion.w;
      b.sx = o.scale.x;
    }
  }
}

/* matrices : on saute les objets masqués par hideFar (recalculées dès qu'ils redeviennent visibles)
   et les originaux regroupés immobiles (batch.js les sort du lot, avant le rendu, dès qu'ils bougent) */
function updateVisibleMatrices(force) {
  if (this.matrixAutoUpdate) this.updateMatrix();
  if (this.matrixWorldNeedsUpdate || force) {
    this.matrixWorld.copy(this.matrix);
    this.matrixWorldNeedsUpdate = false;
    force = true;
  }
  const ch = this.children;
  for (let i = 0, n = ch.length; i < n; i++) {
    const c = ch[i];
    if (c.layers.mask === BATCHED && c.children.length === 0) continue;
    if (c.visible && (c.matrixWorldAutoUpdate === true || force === true)) c.updateMatrixWorld(force);
  }
}

/* rendu de la scène depuis `cam` sans ce qui est au-delà de `dist` (par défaut : fin du brouillard).
   Rendu secondaire (écran en direct, `renderer.getRenderTarget()` non nul) : la carte d'ombres de l'image principale
   est réutilisée (avant : toutes les ombres redessinées à chaque rafraîchissement d'un écran = saccade).
   `minR` : masque aussi les objets plus petits que ce rayon (carte vue du ciel : invisibles à cette échelle). */
export function renderNear(cam, dist, xMax = Infinity, minR = 0) {
  const D = dist ?? (scene.fog ? scene.fog.far : cam.far) + 4;
  /* seul le rendu principal (écran, caméra du joueur) compte pour la libération GPU (gpuSweep) */
  sweepOn = cam === camera && !renderer.getRenderTarget();
  if (sweepOn) {
    nowT = performance.now();
    sweepD = D;
    if (!lastCam) lastCam = cam.position.clone();
    odo += lastCam.distanceTo(cam.position);
    lastCam.copy(cam.position);
  }
  hideFar(cam, D, xMax, minR);
  const upd = scene.updateMatrixWorld,
    sm = renderer.shadowMap,
    au = sm.autoUpdate;
  scene.updateMatrixWorld = updateVisibleMatrices;
  const nu = sm.needsUpdate;
  if (renderer.getRenderTarget()) {
    sm.autoUpdate = false;
    sm.needsUpdate = false;
  } else if (sweepOn && au) {
    /* ombres recalculées 1 image sur 2 (passe d'ombres : ~270 dessins), et tout de suite quand le soleil se recentre
       (il suit le joueur par pas de 2 m, voir loop.js) : un objet qui bouge a son ombre au plus 1 image en retard */
    const tp = sun.target.position,
      moved = tp.x !== shX || tp.z !== shZ;
    sm.autoUpdate = false;
    sm.needsUpdate = moved || (++shF & 1) === 0;
    if (sm.needsUpdate) {
      shX = tp.x;
      shZ = tp.z;
    }
  }
  try {
    renderer.render(scene, cam);
  } finally {
    if (renderer.getRenderTarget()) sm.needsUpdate = nu;
    sm.autoUpdate = au;
    scene.updateMatrixWorld = upd;
    for (const o of hidden) o.visible = true;
    hidden = [];
  }
  if (sweepOn) gpuSweep(); /* après le rendu : les objets masqués par hideFar sont redevenus visibles */
}

/* ---------- Libération de la mémoire GPU ----------
   three garde sur le GPU tout ce qui a été dessiné une fois (après un tour : ~8 900 géométries, ~1 570 textures) ;
   sur iPad/iPhone, cette mémoire fait recharger la page par Safari (« le jeu redémarre »).
   On libère (dispose) géométries et textures des enfants de la scène loin du joueur depuis SWEEP_MS (30 s),
   sauf si un objet proche s'en sert (attributs partagés des personnages, textures communes).
   three les renvoie tout seul au GPU quand ils redeviennent visibles (petit délai à l'arrivée, accepté par Jul).
   Le tour de la scène est réparti sur plusieurs images (SWEEP_STEP enfants par image, tour complet en ~4 s). */
const SWEEP_MS = 30000,
  SWEEP_MARGIN = 120 /* m au-delà du brouillard : encore « proche » */,
  SWEEP_STEP = 60;
let sw = null;
export const gpuStats = { geos: 0, tex: 0 };
const gpuHeld = o => !!(o._listeners && o._listeners.dispose && o._listeners.dispose.length);
/* ressources d'un mesh : géométrie (avec ses attributs, parfois partagés) et textures de ses matériaux */
function meshRes(c, fn) {
  fn(c.geometry, true);
  if (c.material && !c.material.isShaderMaterial)
    for (const m of [].concat(c.material))
      for (const k in m) {
        const t = m[k];
        if (t && t.isTexture) fn(t, false);
      }
}
/* proche = sphère englobante (repère du monde, matrice de la dernière image dessinée) à moins de sweepD + marge */
function meshNear(c, cp) {
  if (c.isInstancedMesh) return true; /* étendue inconnue de three (voir expandInstances) */
  const g = c.geometry;
  if (!g.boundingSphere) g.computeBoundingSphere();
  const bs = g.boundingSphere,
    e = c.matrixWorld.elements,
    sc = Math.sqrt(Math.max(e[0] * e[0] + e[1] * e[1] + e[2] * e[2], e[8] * e[8] + e[9] * e[9] + e[10] * e[10]));
  tmpV.copy(bs.center).applyMatrix4(c.matrixWorld);
  return tmpV.distanceTo(cp) - bs.radius * sc < sweepD + SWEEP_MARGIN;
}
function gpuSweep() {
  if (!sw) sw = { i: 0, keep: new Set(), cand: new Set(), t: new WeakMap() };
  const ch = scene.children,
    n = ch.length,
    cp = camera.position;
  const visit = c => {
    if (!c.geometry || !c.isMesh) return;
    let near = meshNear(c, cp);
    if (near) sw.t.set(c, nowT);
    else {
      const t = sw.t.get(c);
      if (t === undefined) sw.t.set(c, nowT); /* jamais vu proche : on attend quand même SWEEP_MS */
      near = t === undefined || nowT - t < SWEEP_MS;
    }
    if (near)
      meshRes(c, (r, isG) => {
        sw.keep.add(r);
        if (isG) {
          if (r.index) sw.keep.add(r.index);
          for (const a in r.attributes) sw.keep.add(r.attributes[a]);
        }
      });
    else
      meshRes(c, r => {
        if (gpuHeld(r)) sw.cand.add(r);
      });
  };
  for (let k = 0; k < SWEEP_STEP && sw.i < n; k++, sw.i++) {
    const o = ch[sw.i];
    if (o.layers.mask === BATCHED && !o.children.length) continue;
    o.traverse(visit);
  }
  if (sw.i < n) return;
  /* tour complet : on libère ce qui n'est utilisé par rien de proche */
  for (const r of sw.cand) {
    if (sw.keep.has(r)) continue;
    if (r.isTexture) {
      if (r.isRenderTargetTexture || r.isVideoTexture || r.isCubeTexture || !r.image || !r.version) continue;
      r.dispose();
      gpuStats.tex++;
    } else {
      if (r.index && sw.keep.has(r.index)) continue;
      let shared = false;
      for (const a in r.attributes) if (sw.keep.has(r.attributes[a])) shared = true;
      if (shared) continue;
      r.dispose();
      gpuStats.geos++;
    }
  }
  sw.i = 0;
  sw.keep.clear();
  sw.cand.clear();
}

/* ---------- Lampes d'intérieur ----------
   Chaque lampe ponctuelle de la scène est calculée pour chaque pixel de toute la ville, même à 1 km.
   Les lampes des intérieurs ne sont donc allumées (visibles) que quand on est à moins de `r` mètres.
   (Changer le nombre de lampes recompile les shaders : ça arrive en entrant/sortant, pendant le fondu au noir.) */
const ROOM = [];
export function roomLight(l, r = 40) {
  l.visible = false;
  ROOM.push({ l, r });
}
export function updateRoomLights(p) {
  for (const { l, r } of ROOM) {
    const on = Math.abs(l.position.x - p.x) < r && Math.abs(l.position.z - p.z) < r;
    if (l.visible !== on) l.visible = on;
  }
}

/* ---------- Résolution adaptative ----------
   Si le jeu tourne sous ~45 images/s pendant 2 s, on baisse la résolution du rendu par paliers (jusqu'à 1×, moins sur grand écran) ;
   on la remonte quand il redevient fluide. Sur iPhone (écran 3×), le coût du rendu suit le nombre de pixels. */
const PR = {
  half: false,
  halfAt: 0,
  touch: false,
  fixed: 0,
  max: 1.75,
  min: 1,
  cur: 0,
  acc: 0,
  n: 0,
  last: 0,
  t0: 0,
  good: 0,
  ups: 0,
  upAt: -1e9,
};
/* cadence fixe de 30 images/s (voir adaptRes) : vrai = sauter cette image (loop.js) */
let lastDraw = 0;
export function skipFrame(now) {
  if (!PR.half) return false;
  if (now - lastDraw < 25) return true;
  lastDraw = now;
  return false;
}
export function halfRate() {
  return PR.half;
}
/* test ?perf : impose une netteté (0 = retour à l'automatique) */
export function testRes(v) {
  PR.fixed = v;
  renderer.setPixelRatio(v || PR.cur || 1);
}
export function adaptRes() {
  const now = performance.now();
  if (!PR.cur) {
    /* grand écran (ordinateur) : au plus ~2,4 M pixels dessinés ; un MacBook Retina plein écran en faisait 5 M */
    const area = innerWidth * innerHeight;
    /* téléphone (écran tactile, petit côté < 500 px css) : au plus ×1,5. À ×1,75, l'iPhone Air chauffait et se bridait
       après ~3 min (tous les postes ×2, retour à ×1 et ~48 images/s) — choix de Jul, 26 déc. 2026 */
    const phone = matchMedia('(pointer: coarse)').matches && Math.min(innerWidth, innerHeight) < 500;
    PR.max = Math.min(devicePixelRatio || 1, phone ? 1.5 : 1.75, Math.sqrt(2.4e6 / area));
    PR.min = Math.min(1, Math.sqrt(1.3e6 / area));
    PR.touch = navigator.maxTouchPoints > 1;
    /* départ à la netteté retenue à la partie précédente (`pv_res`), sinon au maximum (au minimum en graphismes allégés).
       iPad 9 (Jul, 28 déc. 2026 : « lent quand j'entre, pas fluide ensuite ») : départ à ×1,73 = 3 fois trop de pixels
       pour sa carte graphique (~10 images/s), puis 3 paliers de 2 s et 3 redimensionnements du canevas avant ×1. */
    let mem = null;
    try {
      mem = JSON.parse(localStorage.getItem('pv_res') || 'null');
    } catch (e) {}
    PR.cur = mem && mem.l === LITE && mem.r > 0 ? Math.min(PR.max, Math.max(PR.min, mem.r)) : LITE ? PR.min : PR.max;
    if (mem && mem.l === LITE && mem.h && PR.touch && PR.cur <= PR.min) {
      PR.half = true; /* cadence fixe 30 dès le départ si la partie précédente y était (réessai 60 après 60 s) */
      PR.halfAt = now;
    }
    renderer.setPixelRatio(PR.cur);
    PR.t0 = now + 3000; /* on ignore le démarrage (compilation des shaders) */
    PR.last = now;
    return;
  }
  const f = now - PR.last;
  PR.last = now;
  if (PR.fixed) return; /* test ?perf : netteté imposée */
  if (now < PR.t0 || f > 100 || document.hidden) return; /* menus, onglet en arrière-plan */
  PR.acc += f;
  PR.n++;
  if (PR.acc < 2000) return;
  const avg = PR.acc / PR.n;
  PR.acc = PR.n = 0;
  let next = PR.cur;
  /* tablette/téléphone déjà à la netteté minimum et encore sous ~45 images/s : cadence fixe de 30 images/s (une image
     sur deux). La carte graphique de l'iPad 9 ratait une image sur ~30 (saccades de 50 ms « hors boucle ») ; un rythme
     régulier paraît plus fluide (choix de Jul, 26 déc. 2026). On réessaie 60 images/s toutes les 60 s. */
  if (PR.half && now - PR.halfAt > 60000) {
    PR.half = false;
    resMemo();
  } else if (!PR.half && PR.touch && avg > 22 && PR.cur <= PR.min) {
    PR.half = true;
    PR.halfAt = now;
    resMemo();
  }
  if (PR.half) return;
  if (avg > 22) {
    next = Math.max(PR.min, PR.cur - 0.25);
    PR.good = 0;
    /* redescendu moins de 20 s après une remontée : ce palier est trop lourd pour l'appareil, on ne remonte plus */
    if (next < PR.cur && now - PR.upAt < 20000) PR.ups = 99;
  } else if (avg < 18 && ++PR.good >= 5 && PR.ups < 6) {
    /* fluide depuis 10 s : on remonte d'un palier. Au plus 6 fois par partie et jamais après un aller-retour
       (redimensionner le canvas en boucle fait fuir la mémoire sur iPhone). Avant (26 déc. 2026) : 2 remontées
       seulement, l'iPhone Air restait à ×1 toute la partie même à 60 images/s. */
    PR.ups++;
    PR.upAt = now;
    next = Math.min(PR.max, PR.cur + 0.25);
    PR.good = 0;
  }
  if (next !== PR.cur) {
    PR.cur = next;
    renderer.setPixelRatio(next);
    resMemo();
  }
}
function resMemo() {
  try {
    localStorage.setItem('pv_res', JSON.stringify({ r: PR.cur, h: PR.half, l: LITE }));
  } catch (e) {}
}
