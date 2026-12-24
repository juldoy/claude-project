/* ---------- Performance : rendu limité à ce qui est visible ----------
   Le brouillard cache tout au-delà de scene.fog.far, mais Three.js dessinait quand même toute la ville
   (≈ 5 600 appels de dessin, 2,3 M triangles) et recalculait les matrices des 28 000 objets à chaque image.
   On masque, le temps d'un rendu, les enfants directs de la scène entièrement au-delà du brouillard
   (et on saute leurs matrices). Rien ne change pour la logique du jeu : `visible` est remis tout de suite. */
import * as THREE from 'three';
import { renderer, scene } from './engine.js';
import { BATCHED } from './batch.js';

let tmpBox, tmpV, tmpQ;
let bounds; /* WeakMap : objet → { lx, ly, lz (centre en repère local), r (rayon), s (échelle) } */
let refreshI = 0;
let hidden = [];

let tmpM, tmpP;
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
  tmpBox.setFromObject(o);
  /* three r149 ne connaît pas l'étendue d'un InstancedMesh (seulement sa géométrie, à l'origine) :
     sans ça, les spectateurs instanciés de l'aréna et du stade étaient masqués (vus « à l'origine », loin) */
  o.traverse(c => {
    if (c.isInstancedMesh) expandInstances(c);
  });
  if (tmpBox.isEmpty()) {
    bounds.delete(o); /* lumière, groupe vide : jamais masqué */
    return;
  }
  tmpBox.getCenter(tmpV);
  const r = tmpBox.getSize(tmpBox.min).length() / 2;
  const s = Math.max(o.scale.x, o.scale.y, o.scale.z) || 1;
  tmpV.sub(o.position).applyQuaternion(tmpQ.copy(o.quaternion).invert()).divideScalar(s);
  bounds.set(o, { lx: tmpV.x, ly: tmpV.y, lz: tmpV.z, r: r / s, s });
}

function hideFar(cam, dist, xMax, minR) {
  if (!tmpBox) {
    tmpBox = new THREE.Box3();
    tmpV = new THREE.Vector3();
    tmpQ = new THREE.Quaternion();
    bounds = new WeakMap();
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
    let b = bounds.get(o);
    if (b === undefined) {
      measure(o);
      b = bounds.get(o);
      if (!b) continue;
    }
    const s = Math.max(o.scale.x, o.scale.y, o.scale.z) || 1;
    tmpV
      .set(b.lx * s, b.ly * s, b.lz * s)
      .applyQuaternion(o.quaternion)
      .add(o.position);
    const r = b.r * s,
      d = tmpV.distanceTo(cp) - r;
    /* petits objets (r < 2 m) : quelques pixels à plus de 60 % de la distance du brouillard */
    /* intérieurs (construits à x ≥ 1000) : jamais dessinés quand on est dehors (visibles d'avion sinon) */
    if (d > dist || (r < 2 && d > dist * 0.6) || tmpV.x - r > xMax || r < minR) {
      o.visible = false;
      hidden.push(o);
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
  hideFar(cam, D, xMax, minR);
  const upd = scene.updateMatrixWorld,
    sm = renderer.shadowMap,
    au = sm.autoUpdate;
  scene.updateMatrixWorld = updateVisibleMatrices;
  if (renderer.getRenderTarget()) sm.autoUpdate = false;
  try {
    renderer.render(scene, cam);
  } finally {
    sm.autoUpdate = au;
    scene.updateMatrixWorld = upd;
    for (const o of hidden) o.visible = true;
    hidden = [];
  }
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
const PR = { max: 1.75, min: 1, cur: 0, acc: 0, n: 0, last: 0, t0: 0, good: 0, ups: 0 };
export function adaptRes() {
  const now = performance.now();
  if (!PR.cur) {
    /* grand écran (ordinateur) : au plus ~2,4 M pixels dessinés ; un MacBook Retina plein écran en faisait 5 M */
    const area = innerWidth * innerHeight;
    PR.max = Math.min(devicePixelRatio || 1, 1.75, Math.sqrt(2.4e6 / area));
    PR.min = Math.min(1, Math.sqrt(1.3e6 / area));
    PR.cur = PR.max;
    renderer.setPixelRatio(PR.cur);
    PR.t0 = now + 3000; /* on ignore le démarrage (compilation des shaders) */
    PR.last = now;
    return;
  }
  const f = now - PR.last;
  PR.last = now;
  if (now < PR.t0 || f > 100 || document.hidden) return; /* menus, onglet en arrière-plan */
  PR.acc += f;
  PR.n++;
  if (PR.acc < 2000) return;
  const avg = PR.acc / PR.n;
  PR.acc = PR.n = 0;
  let next = PR.cur;
  if (avg > 22) {
    next = Math.max(PR.min, PR.cur - 0.25);
    PR.good = 0;
  } else if (avg < 18 && ++PR.good >= 3 && PR.ups < 2) {
    /* on remonte au plus 2 fois par partie : redimensionner le canvas en boucle fait fuir la mémoire sur iPhone */
    PR.ups++;
    next = Math.min(PR.max, PR.cur + 0.25);
    PR.good = 0;
  }
  if (next !== PR.cur) {
    PR.cur = next;
    renderer.setPixelRatio(next);
  }
}
