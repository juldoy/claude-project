/* ---------- Performance : regroupement des petits objets immobiles ----------
   La ville compte des milliers de petites boîtes (bordures, poteaux, meubles…) qui coûtent chacune un appel de dessin.
   Au démarrage (sous l'écran de chargement, `batchNow`), les meshes simples (de la scène ou de ses groupes) qui n'ont pas bougé sont fusionnés, par matériau
   et par case de 50 m, en un seul mesh. Les originaux restent dans la scène (la logique du jeu n'y voit aucune
   différence) mais ne sont plus dessinés (calque 31). À chaque image, si un original bouge, change de matériau ou de
   géométrie, est masqué ou retiré (lui ou un groupe parent), il sort du lot pour toujours et redevient dessiné normalement.
   Matériaux qui ne diffèrent que par la couleur (le cas de la plupart des `M(couleur)`) : un seul lot, la couleur de
   chaque objet est copiée dans les sommets (rendu identique, beaucoup moins d'appels de dessin, surtout sur iPad/iPhone).
   Si la couleur ou un réglage d'un de ces matériaux change ensuite, ses objets sortent du lot. */
import * as THREE from 'three';
import { camera, renderer, scene } from './engine.js';

const CELL = 100;
const MAXV = 1200; /* sommets au plus par objet regroupé */
/* masque du calque 31 : originaux regroupés (non dessinés ; perf.js saute aussi leurs matrices) */
export const BATCHED = 2147483648; /* (1 << 31) >>> 0, comme THREE.Layers.set(31) */
let batchList = []; /* lots actifs (vérification des objets : chaque image si proches, sinon 1 image sur 8) */
let watch = null; /* Map matériau d'origine → { m, sig, items } pour les lots à couleurs dans les sommets */
let watchList = []; /* les mêmes, en tableau (vérifiés par quart à chaque image) */
let snap = null; /* Map objet → état au début de l'observation */
let items = []; /* originaux fusionnés : { o, b, st } (seulement pendant makeBatches ; ensuite dans chaque lot) */
let batches = null; /* Map clé → { mesh, items } */
let frame = 0;
let ancSt = null; /* Map ancêtre (groupe) → état */
let ancList = []; /* ancêtres surveillés : { p, st, c, r } (centre et rayon de leur contenu) */

/* version de la géométrie (sommets modifiés sur place, ex. vagues) */
const gv = o => (o.geometry ? o.geometry.attributes.position.version + (o.geometry.index?.version || 0) : 0);
/* état local d'un objet : position, rotation, échelle, visibilité, matériau, géométrie */
function state(o) {
  const p = o.position,
    q = o.quaternion,
    s = o.scale;
  return [p.x, p.y, p.z, q.x, q.y, q.z, q.w, s.x, s.y, s.z, o.visible, o.material, o.geometry, o.parent, gv(o)];
}
/* vérification rapide (position, rotation, visibilité, parent) : à chaque passage ; `same` complet 1 passage sur 8 */
function quickSame(o, st) {
  const p = o.position,
    q = o.quaternion;
  return (
    p.x === st[0] &&
    p.y === st[1] &&
    p.z === st[2] &&
    q.x === st[3] &&
    q.y === st[4] &&
    q.z === st[5] &&
    q.w === st[6] &&
    o.visible === st[10] &&
    o.parent === st[13]
  );
}
function same(o, st) {
  const p = o.position,
    q = o.quaternion,
    s = o.scale;
  return (
    p.x === st[0] &&
    p.y === st[1] &&
    p.z === st[2] &&
    q.x === st[3] &&
    q.y === st[4] &&
    q.z === st[5] &&
    q.w === st[6] &&
    s.x === st[7] &&
    s.y === st[8] &&
    s.z === st[9] &&
    o.visible === st[10] &&
    o.material === st[11] &&
    o.geometry === st[12] &&
    o.parent === st[13] &&
    gv(o) === st[14]
  );
}

/* candidat : mesh simple, opaque, petite géométrie indexée position/normal/uv, sans rien de particulier */
function candidate(o) {
  if (!o.isMesh || o.isInstancedMesh || o.isSkinnedMesh || o.children.length || !o.visible) return false;
  if (o.layers.mask !== 1 || o.renderOrder !== 0 || !o.frustumCulled || Object.keys(o.userData).length) return false;
  if (o.onBeforeRender !== THREE.Object3D.prototype.onBeforeRender) return false;
  const m = o.material,
    g = o.geometry;
  if (!m || Array.isArray(m) || m.transparent || m.opacity < 1 || !g || !g.isBufferGeometry) return false;
  const a = g.attributes;
  if (!a.position || !a.normal || !a.uv || Object.keys(a).length !== 3)
    return false; /* (les groupes d'une BoxGeometry sont ignorés : un seul matériau) */
  if (a.position.count > MAXV || g.morphAttributes.position) return false;
  if (g.index && g.index.isInterleavedBufferAttribute) return false;
  if (
    a.position.isInterleavedBufferAttribute ||
    a.normal.isInterleavedBufferAttribute ||
    a.uv.isInterleavedBufferAttribute
  )
    return false;
  return true;
}

/* ---------- matériaux regroupables par couleur ---------- */
const VC = { MeshStandardMaterial: 1, MeshLambertMaterial: 1, MeshPhongMaterial: 1, MeshBasicMaterial: 1 };
const SKIP = { uuid: 1, name: 1, id: 1, color: 1, version: 1, userData: 1, _listeners: 1 };
let mKeys = null; /* WeakMap matériau → clé (tout sauf la couleur), ou son uuid s'il ne se regroupe pas */
function matKey(m) {
  let k = mKeys.get(m);
  if (k !== undefined) return k;
  /* standard sans carte de rugosité : rugosité et métal aussi copiés dans les sommets (attribut rmv) */
  const rm = m.type === 'MeshStandardMaterial' && !m.roughnessMap && !m.metalnessMap;
  k = (rm ? 'vr:' : 'vc:') + m.type;
  const c = m.color;
  if (!VC[m.type] || m.vertexColors || m.onBeforeCompile !== THREE.Material.prototype.onBeforeCompile) k = null;
  if (!c || c.r > 1 || c.g > 1 || c.b > 1) k = null;
  if (k)
    for (const p of Object.keys(m)) {
      /* Lambert (graphismes allégés, engine.js liteMat) : rugosité et métal ignorés au rendu → ne séparent pas les lots */
      if (SKIP[p] || ((rm || m.isMeshLambertMaterial) && (p === 'roughness' || p === 'metalness'))) continue;
      const v = m[p];
      if (typeof v === 'function') {
        k = null;
        break;
      }
      if (v && typeof v === 'object')
        k +=
          '|' +
          p +
          ':' +
          (v.isColor ? v.getHexString() : v.isTexture ? v.uuid : v.isVector2 ? v.x + ',' + v.y : JSON.stringify(v));
      else k += '|' + p + ':' + v;
    }
  if (!k) k = m.uuid;
  mKeys.set(m, k);
  return k;
}
/* état d'un matériau regroupé par couleur : si ça change, ses objets sortent du lot */
function sig(m) {
  const c = m.color,
    e = m.emissive;
  return [
    c.r,
    c.g,
    c.b,
    m.version,
    m.opacity,
    m.transparent,
    m.visible,
    m.map,
    e ? e.getHex() : 0,
    m.emissiveIntensity,
    m.roughness,
    m.metalness,
  ];
}
function sigSame(m, s) {
  const c = m.color,
    e = m.emissive;
  return (
    c.r === s[0] &&
    c.g === s[1] &&
    c.b === s[2] &&
    m.version === s[3] &&
    m.opacity === s[4] &&
    m.transparent === s[5] &&
    m.visible === s[6] &&
    m.map === s[7] &&
    (e ? e.getHex() : 0) === s[8] &&
    m.emissiveIntensity === s[9] &&
    m.roughness === s[10] &&
    m.metalness === s[11]
  );
}

/* matériau partagé d'un lot « vr » : rugosité et métal lus dans les sommets */
function useVertexRM(mat) {
  mat.onBeforeCompile = sh => {
    sh.vertexShader = sh.vertexShader.replace(
      'void main() {',
      'attribute vec2 rmv;\nvarying vec2 vRmv;\nvoid main() {\n  vRmv = rmv;',
    );
    sh.fragmentShader = sh.fragmentShader
      .replace('void main() {', 'varying vec2 vRmv;\nvoid main() {')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = vRmv.x;')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vRmv.y;');
  };
  mat.customProgramCacheKey = () => 'pv-rmv';
}

let bM, bN, bV;
/* (re)construit la géométrie fusionnée d'un lot */
function rebuild(b) {
  if (b.mesh) {
    b.mesh.geometry.dispose();
    if (!b.items.length) {
      scene.remove(b.mesh);
      if (b.vc) b.mesh.material.dispose();
      b.mesh = null;
      batchList.splice(batchList.indexOf(b), 1);
      return;
    }
  }
  let nv = 0,
    ni = 0;
  for (const it of b.items) {
    const g = it.o.geometry;
    nv += g.attributes.position.count;
    ni += g.index ? g.index.count : g.attributes.position.count;
  }
  const P = new Float32Array(nv * 3),
    N = new Float32Array(nv * 3),
    U = new Float32Array(nv * 2),
    C = b.vc ? new Uint16Array(nv * 3) : null,
    R = b.vr ? new Uint16Array(nv * 2) : null,
    I = nv > 65535 ? new Uint32Array(ni) : new Uint16Array(ni);
  let v0 = 0,
    i0 = 0;
  for (const it of b.items) {
    const o = it.o,
      g = o.geometry,
      pa = g.attributes.position,
      na = g.attributes.normal,
      ua = g.attributes.uv,
      ix = g.index;
    o.updateWorldMatrix(true, false);
    bM.copy(o.matrixWorld);
    bN.getNormalMatrix(bM);
    for (let k = 0; k < pa.count; k++) {
      const j = (v0 + k) * 3;
      bV.fromBufferAttribute(pa, k).applyMatrix4(bM);
      P[j] = bV.x;
      P[j + 1] = bV.y;
      P[j + 2] = bV.z;
      bV.fromBufferAttribute(na, k).applyMatrix3(bN).normalize();
      N[j] = bV.x;
      N[j + 1] = bV.y;
      N[j + 2] = bV.z;
      U[(v0 + k) * 2] = ua.getX(k);
      U[(v0 + k) * 2 + 1] = ua.getY(k);
    }
    if (C) {
      const c = o.material.color,
        r = Math.round(Math.min(1, c.r) * 65535),
        gg = Math.round(Math.min(1, c.g) * 65535),
        bb = Math.round(Math.min(1, c.b) * 65535);
      for (let k = v0 * 3, e = (v0 + pa.count) * 3; k < e; k += 3) {
        C[k] = r;
        C[k + 1] = gg;
        C[k + 2] = bb;
      }
    }
    if (R) {
      const r = Math.round(Math.min(1, Math.max(0, o.material.roughness)) * 65535),
        mt = Math.round(Math.min(1, Math.max(0, o.material.metalness)) * 65535);
      for (let k = v0 * 2, e = (v0 + pa.count) * 2; k < e; k += 2) {
        R[k] = r;
        R[k + 1] = mt;
      }
    }
    it.i0 = i0; /* plage d'indices de l'objet (pour le retirer sans tout refaire, voir eject) */
    it.ic = ix ? ix.count : pa.count;
    if (ix) for (let k = 0; k < ix.count; k++) I[i0 + k] = ix.getX(k) + v0;
    else for (let k = 0; k < pa.count; k++) I[i0 + k] = k + v0;
    v0 += pa.count;
    i0 += ix ? ix.count : pa.count;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(P, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(N, 3));
  g.setAttribute('uv', new THREE.BufferAttribute(U, 2));
  if (C) g.setAttribute('color', new THREE.BufferAttribute(C, 3, true));
  if (R) g.setAttribute('rmv', new THREE.BufferAttribute(R, 2, true));
  g.setIndex(new THREE.BufferAttribute(I, 1));
  g.computeBoundingSphere();
  g.computeBoundingBox();
  b.c = g.boundingSphere.center;
  b.r = g.boundingSphere.radius;
  if (!b.mesh) {
    const it = b.items[0].o;
    let mat = it.material;
    if (b.vc) {
      /* même matériau, couleur blanche × couleur des sommets */
      mat = mat.clone();
      mat.color.setRGB(1, 1, 1);
      mat.vertexColors = true;
      if (b.vr) useVertexRM(mat);
    }
    b.mesh = new THREE.Mesh(g, mat);
    b.mesh.castShadow = it.castShadow;
    b.mesh.receiveShadow = it.receiveShadow;
    b.mesh.matrixAutoUpdate = false;
    b.mesh.userData.noGrid = true; /* la grille d'obstacles des avions utilise les originaux */
    b.mesh.userData.batch = true;
    scene.add(b.mesh);
  } else b.mesh.geometry = g;
}

/* ancêtres d'un objet jusqu'à la scène (null si un ancêtre est masqué, animé ou est un personnage) */
function ancestors(o) {
  const a = [];
  for (let p = o.parent; p !== scene; p = p.parent) {
    if (!p || !p.visible || p.userData.arms || p.layers.mask !== 1) return null;
    a.push(p);
  }
  return a;
}

function makeBatches() {
  batches = new Map();
  bM = new THREE.Matrix4();
  bN = new THREE.Matrix3();
  bV = new THREE.Vector3();
  mKeys = new WeakMap();
  watch = new Map();
  for (const [o, s0] of snap) {
    if (!same(o, s0.st) || !candidate(o) || s0.anc.some(p => !same(p, ancSt.get(p)))) continue;
    o.updateWorldMatrix(true, false);
    if (o.matrixWorld.determinant() <= 0) continue; /* miroir : les faces seraient inversées */
    const e = o.matrixWorld.elements;
    const mk = matKey(o.material);
    const k =
      mk +
      (o.castShadow ? 's' : '') +
      (o.receiveShadow ? 'r' : '') +
      Math.floor(e[12] / CELL) +
      ',' +
      Math.floor(e[14] / CELL);
    let b = batches.get(k);
    if (!b)
      batches.set(
        k,
        (b = { mesh: null, items: [], vc: mk[0] === 'v', vr: mk.startsWith('vr:'), i: batches.size, c: null, r: 0 }),
      );
    const it = { o, b, st: s0.st, anc: s0.anc, mask: o.layers.mask };
    b.items.push(it);
    items.push(it);
  }
  /* un objet seul ne gagne rien */
  for (const [k, b] of batches)
    if (b.items.length < 2) {
      batches.delete(k);
      items = items.filter(it => it.b !== b);
    }
  /* matériaux à surveiller (couleur copiée dans les sommets) */
  for (const it of items)
    if (it.b.vc) {
      const m = it.o.material;
      let w = watch.get(m);
      if (!w) watch.set(m, (w = { m, sig: sig(m), items: [] }));
      w.items.push(it);
    }
  batchList = [...batches.values()];
  watchList = [...watch.values()];
  watch = null;
  /* on ne surveille que les ancêtres d'objets retenus */
  const used = new Set();
  for (const it of items) for (const p of it.anc) used.add(p);
  for (const p of [...ancSt.keys()]) if (!used.has(p)) ancSt.delete(p);
  const box = new THREE.Box3(),
    byAnc = new Map();
  for (const it of items) for (const p of it.anc) (byAnc.get(p) || byAnc.set(p, []).get(p)).push(it);
  ancList = [...ancSt].map(([p, st]) => {
    box.setFromObject(p);
    const c = box.getCenter(new THREE.Vector3());
    /* its : objets regroupés sous ce groupe (pour les sortir du lot sans parcourir tous les lots) */
    return { p, st, c, r: box.isEmpty() ? 0 : box.getSize(new THREE.Vector3()).length() / 2, its: byAnc.get(p) };
  });
  ancSt = null;
  for (const b of batches.values()) rebuild(b);
  for (const it of items) it.o.layers.set(31);
  snap = null;
  items = null;
  /* les lots à couleurs dans les sommets utilisent d'autres shaders : on les compile tout de suite (sinon saccade) */
  renderer.compile(scene, camera);
  /* écrans filmés (jumbotron du stade, aréna) : le rendu dans une texture utilise d'autres shaders (sortie linéaire).
     Jul, 28 déc. 2026 : « petit lag quand je passe près du zoo » = le jumbotron se met à filmer à 140 m du stade et
     compilait ~25 shaders d'un coup (1 à 3 s de gel sur l'iPad). On les compile ici, sous l'écran de chargement. */
  const old = renderer.getRenderTarget(),
    rt = new THREE.WebGLRenderTarget(1, 1);
  renderer.setRenderTarget(rt);
  renderer.compile(scene, camera);
  renderer.setRenderTarget(old);
  rt.dispose();
}

/* l'objet a changé : il sort du lot et redevient dessiné tel quel. Ses triangles sont rendus dégénérés dans le lot
   (indices mis à 0) au lieu de refusionner toute la case : refaire un gros lot gelait le jeu une fraction de seconde
   à chaque objet frappé en auto (boîte aux lettres, poteau…). Le lot n'est refait que s'il devient vide. */
function eject(it, dirty) {
  if (it.out) return;
  it.out = true;
  it.o.layers.mask = it.mask;
  const b = it.b;
  b.items.splice(b.items.indexOf(it), 1);
  if (!b.items.length || !b.mesh) {
    dirty.add(b);
    return;
  }
  const ix = b.mesh.geometry.index;
  ix.array.fill(0, it.i0, it.i0 + it.ic);
  ix.needsUpdate = true;
}

/* regroupement fait d'avance, pendant l'écran de chargement : observe `n` pas de jeu (`step`) puis fusionne.
   Avant (déc. 2026), il se faisait 2 s après le départ, en plein jeu : ~0,6 s de gel (plus sur iPad) juste après
   que le joueur commence à bouger (« petit sacadement » signalé par Jul). */
export function batchNow(step, n) {
  frame = 29;
  updateBatches(); /* photo de l'état (frame 30) */
  for (let i = 0; i < n; i++) step();
  makeBatches();
  frame = 120;
}

/* appelé à chaque image avant le rendu */
export function updateBatches() {
  frame++;
  if (frame === 30) {
    /* début de l'observation : on note l'état des candidats (enfants directs de la scène et de ses groupes) */
    snap = new Map();
    ancSt = new Map();
    scene.traverse(o => {
      if (o === scene || !candidate(o)) return;
      const anc = ancestors(o);
      if (!anc) return;
      for (const p of anc) if (!ancSt.has(p)) ancSt.set(p, state(p));
      snap.set(o, { st: state(o), anc });
    });
    return;
  }
  if (frame === 120) return makeBatches();
  if (!batchList.length) return;
  const dirty = new Set();
  /* ancêtres qui ont bougé ou ont été masqués : tous leurs descendants sortent du lot */
  /* comme les objets : groupes proches à chaque image, groupes au-delà du brouillard 1 image sur 8 */
  const cp = camera.position,
    near = (scene.fog ? scene.fog.far : 300) + 30;
  for (let i = ancList.length - 1; i >= 0; i--) {
    const a = ancList[i];
    if ((frame + i) & 7 && cp.distanceTo(a.c) - a.r > near) continue;
    if (same(a.p, a.st)) continue;
    for (const it of a.its) eject(it, dirty);
    ancList[i] = ancList[ancList.length - 1];
    ancList.pop();
  }
  /* matériaux dont la couleur (copiée dans les sommets) ou un réglage a changé */
  /* un quart des matériaux par image (des centaines ; un changement de couleur se voit au plus 4 images plus tard) */
  for (let i = watchList.length - 1; i >= 0; i--) {
    if ((frame + i) & 3) continue;
    const w = watchList[i];
    if (sigSame(w.m, w.sig)) continue;
    for (const it of w.items) eject(it, dirty);
    watchList[i] = watchList[watchList.length - 1];
    watchList.pop();
  }
  /* objets : lots proches 1 image sur 2 (un objet frappé part au plus 1 image en retard, invisible à 60 i/s) */
  /* (25 déc. 2026, ~1 ms gagnée) lots à plus de 60 m : 1 image sur 4 ; au-delà du brouillard : 1 sur 16 */
  for (const b of batchList) {
    if ((frame + b.i) & 1) continue;
    const d = cp.distanceTo(b.c) - b.r;
    if (d > 60 && (frame + b.i) & (d > near ? 15 : 3)) continue;
    const its = b.items,
      full = ((frame + b.i) >> 1) % 8 === 0,
      chk = full ? same : quickSame;
    for (let i = its.length - 1; i >= 0; i--) if (!chk(its[i].o, its[i].st)) eject(its[i], dirty);
  }
  for (const b of dirty) rebuild(b);
}
