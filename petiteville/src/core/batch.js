/* ---------- Performance : regroupement des petits objets immobiles ----------
   La ville compte des milliers de petites boîtes (bordures, poteaux, meubles…) qui coûtent chacune un appel de dessin.
   Après le démarrage, les meshes simples (de la scène ou de ses groupes) qui n'ont pas bougé sont fusionnés, par matériau
   et par case de 50 m, en un seul mesh. Les originaux restent dans la scène (la logique du jeu n'y voit aucune
   différence) mais ne sont plus dessinés (calque 31). À chaque image, si un original bouge, change de matériau ou de
   géométrie, est masqué ou retiré (lui ou un groupe parent), il sort du lot pour toujours et redevient dessiné normalement. */
import * as THREE from 'three';
import { scene } from './engine.js';

const CELL = 50;
let snap = null; /* Map objet → état au début de l'observation */
let items = []; /* originaux fusionnés : { o, b, st } */
let batches = null; /* Map clé → { mesh, items } */
let frame = 0;
let ancSt = null; /* Map ancêtre (groupe) → état */

/* version de la géométrie (sommets modifiés sur place, ex. vagues) */
const gv = o => (o.geometry ? o.geometry.attributes.position.version + (o.geometry.index?.version || 0) : 0);
/* état local d'un objet : position, rotation, échelle, visibilité, matériau, géométrie */
function state(o) {
  const p = o.position,
    q = o.quaternion,
    s = o.scale;
  return [p.x, p.y, p.z, q.x, q.y, q.z, q.w, s.x, s.y, s.z, o.visible, o.material, o.geometry, o.parent, gv(o)];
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
  if (!m || Array.isArray(m) || m.transparent || m.opacity < 1 || !g || !g.isBufferGeometry || !g.index) return false;
  const a = g.attributes;
  if (!a.position || !a.normal || !a.uv || Object.keys(a).length !== 3)
    return false; /* (les groupes d'une BoxGeometry sont ignorés : un seul matériau) */
  if (a.position.count > 400 || g.morphAttributes.position) return false;
  if (
    a.position.isInterleavedBufferAttribute ||
    a.normal.isInterleavedBufferAttribute ||
    a.uv.isInterleavedBufferAttribute
  )
    return false;
  return true;
}

let bM, bN, bV;
/* (re)construit la géométrie fusionnée d'un lot */
function rebuild(b) {
  if (b.mesh) {
    b.mesh.geometry.dispose();
    if (!b.items.length) {
      scene.remove(b.mesh);
      b.mesh = null;
      return;
    }
  }
  let nv = 0,
    ni = 0;
  for (const it of b.items) {
    nv += it.o.geometry.attributes.position.count;
    ni += it.o.geometry.index.count;
  }
  const P = new Float32Array(nv * 3),
    N = new Float32Array(nv * 3),
    U = new Float32Array(nv * 2),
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
    for (let k = 0; k < ix.count; k++) I[i0 + k] = ix.getX(k) + v0;
    v0 += pa.count;
    i0 += ix.count;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(P, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(N, 3));
  g.setAttribute('uv', new THREE.BufferAttribute(U, 2));
  g.setIndex(new THREE.BufferAttribute(I, 1));
  g.computeBoundingSphere();
  g.computeBoundingBox();
  if (!b.mesh) {
    const it = b.items[0].o;
    b.mesh = new THREE.Mesh(g, it.material);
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
  for (const [o, s0] of snap) {
    if (!same(o, s0.st) || !candidate(o) || s0.anc.some(p => !same(p, ancSt.get(p)))) continue;
    o.updateWorldMatrix(true, false);
    if (o.matrixWorld.determinant() <= 0) continue; /* miroir : les faces seraient inversées */
    const e = o.matrixWorld.elements;
    const k =
      o.material.uuid +
      (o.castShadow ? 's' : '') +
      (o.receiveShadow ? 'r' : '') +
      Math.floor(e[12] / CELL) +
      ',' +
      Math.floor(e[14] / CELL);
    let b = batches.get(k);
    if (!b) batches.set(k, (b = { mesh: null, items: [] }));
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
  /* on ne surveille que les ancêtres d'objets retenus */
  const used = new Set();
  for (const it of items) for (const p of it.anc) used.add(p);
  for (const p of [...ancSt.keys()]) if (!used.has(p)) ancSt.delete(p);
  for (const b of batches.values()) rebuild(b);
  for (const it of items) it.o.layers.set(31);
  snap = null;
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
  if (!items.length) return;
  /* ancêtres qui ont bougé ou ont été masqués : tous leurs descendants sortent du lot */
  let moved = null;
  for (const [p, st] of ancSt)
    if (!same(p, st)) {
      (moved ||= new Set()).add(p);
      ancSt.delete(p);
    }
  let dirty = null;
  for (let i = items.length - 1; i >= 0; i--) {
    const it = items[i];
    if (same(it.o, it.st) && !(moved && it.anc.some(p => moved.has(p)))) continue;
    /* l'objet a changé : il sort du lot et redevient dessiné tel quel */
    it.o.layers.mask = it.mask;
    items[i] = items[items.length - 1];
    items.pop();
    const b = it.b;
    b.items.splice(b.items.indexOf(it), 1);
    (dirty ||= new Set()).add(b);
  }
  if (dirty) for (const b of dirty) rebuild(b);
}
