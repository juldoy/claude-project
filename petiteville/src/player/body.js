/* ---------- Corps réaliste du joueur ----------
   Modèles « Universal Base Characters » de Quaternius (CC0, public/models/). Le personnage procédural de person()
   reste en place comme « squelette de commande » invisible : tout le code existant (marcher, frapper, manger,
   nager, s'asseoir, danser…) continue de tourner userData.legs / arms / fore et d'y accrocher les objets tenus.
   updateBody() recopie chaque image ces rotations sur les os du modèle (petite IK à deux os pour que la main
   arrive exactement là où était la main procédurale, donc sur l'objet tenu). Les vêtements sont des coques
   lissées collées au corps (même squelette) : plus de ceinture ni de « cerceau » à la taille. */
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { PV } from '../core/state.js';
import { gc, partsMesh } from '../characters.js';
import { M, label } from '../core/textures.js';
import { rebuildPlayer } from './player.js';

export const BODY = { m: null, f: null, hair: null, ml: null, fl: null };
let loading = null;

/* au démarrage : charge les modèles (main.js attend la fin avant de lancer le jeu) ; si le réseau est lent et que
   le jeu a déjà démarré, le joueur est rhabillé dès que c'est prêt */
export function init() {
  loadBodies(() => PV.player && !PV.player.userData.rig && rebuildPlayer());
}
/* charge les modèles (joueur + version allégée des PNJ) une seule fois ; onReady est appelé quand tout est prêt */
export function loadBodies(onReady) {
  if (loading) return loading.then(onReady);
  const L = new GLTFLoader(),
    base = import.meta.env.BASE_URL + 'models/';
  loading = Promise.all(['body_m', 'body_f', 'hair', 'body_m_lo', 'body_f_lo'].map(f => L.loadAsync(base + f + '.glb')))
    .then(([m, f, h, ml, fl]) => {
      BODY.m = prep(m.scene);
      BODY.f = prep(f.scene);
      BODY.hair = h.scene;
      BODY.ml = prep(ml.scene);
      BODY.fl = prep(fl.scene);
    })
    .catch(e => console.warn('Corps réaliste non chargé :', e));
  return loading.then(onReady);
}

/* mesures du modèle au repos (une fois par sexe) */
function prep(scene) {
  scene.updateMatrixWorld(true);
  const info = { scene, bodies: [], brows: null };
  scene.traverse(o => {
    if (!o.isSkinnedMesh) return;
    if (/superhero/i.test(o.material.name)) info.bodies.push(o);
    else if (/hair/i.test(o.material.name)) info.brows = o;
    fixWinding(o.geometry);
    if (/superhero/i.test(o.material.name)) smoothNormals(o.geometry);
  });
  const b0 = info.bodies[0],
    names = b0.skeleton.bones.map(b => b.name),
    bone = n => b0.skeleton.bones[names.indexOf(n)],
    wp = n => bone(n).getWorldPosition(new THREE.Vector3());
  /* boîte de la tête (sommets surtout portés par l'os Head) et hauteur totale */
  const P = b0.geometry.attributes.position,
    SI = b0.geometry.attributes.skinIndex,
    SW = b0.geometry.attributes.skinWeight,
    hi = names.indexOf('Head'),
    hb = new THREE.Box3(),
    all = new THREE.Box3().setFromBufferAttribute(P),
    v = new THREE.Vector3();
  for (let i = 0; i < P.count; i++) {
    if (dominant(SI, SW, i) === hi) hb.expandByPoint(v.fromBufferAttribute(P, i));
  }
  /* hanches (pour la jupe) : demi-largeurs et centre des sommets entre l'entrejambe et la taille */
  const hip = new THREE.Box3(),
    H0 = all.max.y - all.min.y;
  for (let i = 0; i < P.count; i++) {
    const y = (P.getY(i) - all.min.y) / H0;
    if (y > 0.46 && y < 0.6) hip.expandByPoint(v.fromBufferAttribute(P, i));
  }
  info.hip = hip;
  /* bouche ≈ 4 cm au-dessus du menton, à l'avant du visage */
  const mouth = new THREE.Vector3(0, hb.min.y + 0.04, hb.max.z);
  Object.assign(info, { names, bone, shoulder: wp('upperarm_l'), all, head: hb, mouth });
  return info;
}
/* certains triangles du modèle sont à l'envers : vus de face, three les traite comme
   des faces arrière (normale inversée → menton et mâchoire sombres). On les retourne
   pour que l'ordre des sommets suive les normales. */
function fixWinding(g) {
  const I = g.index,
    P = g.attributes.position,
    N = g.attributes.normal;
  if (!I || !N) return;
  const a = new THREE.Vector3(),
    b = new THREE.Vector3(),
    c = new THREE.Vector3(),
    n = new THREE.Vector3();
  for (let t = 0; t < I.count; t += 3) {
    const i0 = I.getX(t),
      i1 = I.getX(t + 1),
      i2 = I.getX(t + 2);
    a.fromBufferAttribute(P, i0);
    b.fromBufferAttribute(P, i1).sub(a);
    c.fromBufferAttribute(P, i2).sub(a);
    b.cross(c);
    n.fromBufferAttribute(N, i0);
    n.x += N.getX(i1) + N.getX(i2);
    n.y += N.getY(i1) + N.getY(i2);
    n.z += N.getZ(i1) + N.getZ(i2);
    if (b.dot(n) < 0) {
      I.setX(t + 1, i2);
      I.setX(t + 2, i1);
    }
  }
  I.needsUpdate = true;
}
/* la simplification laisse des normales d'origine sur des sommets déplacés (mâchoire
   et bouche sombres) : on les recalcule, lissées par-dessus les coutures de texture */
function smoothNormals(g) {
  g.computeVertexNormals();
  const P = g.attributes.position,
    N = g.attributes.normal,
    acc = new Map(),
    key = i => P.getX(i).toFixed(4) + ',' + P.getY(i).toFixed(4) + ',' + P.getZ(i).toFixed(4);
  for (let i = 0; i < P.count; i++) {
    const k = key(i),
      a = acc.get(k) || [0, 0, 0];
    a[0] += N.getX(i);
    a[1] += N.getY(i);
    a[2] += N.getZ(i);
    acc.set(k, a);
  }
  for (let i = 0; i < P.count; i++) {
    const a = acc.get(key(i)),
      l = Math.hypot(a[0], a[1], a[2]) || 1;
    N.setXYZ(i, a[0] / l, a[1] / l, a[2] / l);
  }
  N.needsUpdate = true;
}
const GK = ['getX', 'getY', 'getZ', 'getW'];
function dominant(SI, SW, v) {
  let best = -1,
    bi = 0;
  for (let k = 0; k < 4; k++) {
    const w = SW[GK[k]](v);
    if (w > best) {
      best = w;
      bi = SI[GK[k]](v);
    }
  }
  return bi;
}

/* coque de vêtement : triangles choisis, sommets soudés, lissage de Taubin (efface les muscles), poussés vers
   l'extérieur de `off` m. Même squelette que le corps. */
/* silhouettes : copie du corps déformée une seule fois par modèle et par forme (partagée entre PNJ) ;
   les coques de vêtements suivent (cache par géométrie). Le déplacement est pondéré par les poids de peau des os
   concernés, donc continu d'une zone à l'autre. Adultes par défaut (characters.js) : hommes selon la carrure 'muscled' (musclé), 'athletic' (torse,
   épaules et bras un peu plus pleins, taille affinée) et 'curvy' (femmes : sablier, poitrine, taille marquée,
   hanches et fessiers arrondis ; poitrine : 'curvy' = la plus forte, 'curvyM' intermédiaire, 'curvyS' moyenne). 'natural' : homme ordinaire (relief effacé, bras moins gros). */
const HIP_K = {
  curvy: [1.08, 1.06],
  curvyM: [1.08, 1.06],
  curvyS: [1.08, 1.06],
}; /* élargissement des hanches (x, z) : jupe et robe suivent */
let SHAPES = null;
function shapeGeo(g0, src, shape) {
  SHAPES = SHAPES || new Map();
  const ck = g0.uuid + shape;
  if (SHAPES.has(ck)) return SHAPES.get(ck);
  const g = g0.clone(),
    P = g.attributes.position,
    N = g.attributes.normal,
    SI = g.attributes.skinIndex,
    SW = g.attributes.skinWeight,
    H = src.all.max.y - src.all.min.y,
    y0 = src.all.min.y,
    hy = i => (P.getY(i) - y0) / H;
  /* poids de peau cumulés des os listés (0..1 par sommet) */
  const weights = names => {
    const ids = new Set(names.map(n => src.names.indexOf(n)));
    return i => {
      let a = 0;
      for (let k = 0; k < 4; k++) if (ids.has(SI[GK[k]](i))) a += SW[GK[k]](i);
      return a;
    };
  };
  /* gonfle le long de la normale : amt[os] en fraction de la hauteur */
  const inflate = (amt, k = 1) => {
    const a = {};
    for (const n in amt) a[src.names.indexOf(n)] = amt[n] * H * k;
    for (let i = 0; i < P.count; i++) {
      let d = 0;
      for (let q = 0; q < 4; q++) d += (a[SI[GK[q]](i)] || 0) * SW[GK[q]](i);
      if (d) P.setXYZ(i, P.getX(i) + N.getX(i) * d, P.getY(i) + N.getY(i) * d, P.getZ(i) + N.getZ(i) * d);
    }
  };
  /* resserre ou élargit le tronc autour de son axe : bandes gaussiennes en hauteur [centre, écart, kx, kz avant, kz arrière] */
  const torso = weights(['pelvis', 'spine_01', 'spine_02', 'spine_03', 'thigh_l', 'thigh_r']);
  const sculpt = bands => {
    const zc = new Float32Array(101),
      zn = new Float32Array(101);
    for (let i = 0; i < P.count; i++)
      if (torso(i) > 0.6) {
        const b = Math.max(0, Math.min(100, Math.round(hy(i) * 100)));
        zc[b] += P.getZ(i);
        zn[b]++;
      }
    const Z = b => (zn[b] ? zc[b] / zn[b] : 0);
    for (let i = 0; i < P.count; i++) {
      const t = torso(i);
      if (!t) continue;
      const h = hy(i),
        z0 = Z(Math.max(0, Math.min(100, Math.round(h * 100))));
      let kx = 0,
        kz = 0;
      for (const [c, s, bx, bf, bb] of bands) {
        const f = Math.exp(-((h - c) ** 2) / (2 * s * s));
        kx += bx * f;
        kz += (P.getZ(i) > z0 ? bf : bb) * f;
      }
      P.setX(i, P.getX(i) * (1 + kx * t));
      P.setZ(i, z0 + (P.getZ(i) - z0) * (1 + kz * t));
    }
  };
  /* lissage de Taubin pondéré (sommets soudés) : efface le relief sculpté trop marqué du modèle (abdos, veines) */
  const relax = (mask, iters) => {
    const key = new Int32Array(P.count),
      kmap = new Map();
    let nk = 0;
    for (let v = 0; v < P.count; v++) {
      const k = P.getX(v).toFixed(4) + ',' + P.getY(v).toFixed(4) + ',' + P.getZ(v).toFixed(4);
      let id = kmap.get(k);
      if (id === undefined) kmap.set(k, (id = nk++));
      key[v] = id;
    }
    const pos = new Float32Array(nk * 3),
      wt = new Float32Array(nk),
      nb = Array.from({ length: nk }, () => new Set()),
      I = g.index;
    for (let v = 0; v < P.count; v++) {
      const k = key[v];
      pos[k * 3] = P.getX(v);
      pos[k * 3 + 1] = P.getY(v);
      pos[k * 3 + 2] = P.getZ(v);
      wt[k] = Math.max(wt[k], mask(v));
    }
    for (let t = 0; t < I.count; t += 3)
      for (let e = 0; e < 3; e++) {
        const a = key[I.getX(t + e)],
          b = key[I.getX(t + ((e + 1) % 3))];
        nb[a].add(b);
        nb[b].add(a);
      }
    for (let it = 0; it < iters * 2; it++) {
      const lam = it % 2 ? -0.53 : 0.5,
        np = pos.slice();
      for (let k = 0; k < nk; k++) {
        if (!wt[k] || !nb[k].size) continue;
        const f = lam * wt[k];
        for (let c = 0; c < 3; c++) {
          let m = 0;
          for (const j of nb[k]) m += pos[j * 3 + c];
          np[k * 3 + c] += (m / nb[k].size - pos[k * 3 + c]) * f;
        }
      }
      pos.set(np);
    }
    for (let v = 0; v < P.count; v++) {
      const k = key[v] * 3;
      P.setXYZ(v, pos[k], pos[k + 1], pos[k + 2]);
    }
  };
  if (shape === 'toned' || shape === 'athletic' || shape === 'natural' || shape === 'muscled') {
    /* torse et bras moins « culturiste » (plus naturel torse nu) */
    const soft = weights([
      'spine_01',
      'spine_02',
      'spine_03',
      'pelvis',
      'clavicle_l',
      'clavicle_r',
      'upperarm_l',
      'upperarm_r',
      'lowerarm_l',
      'lowerarm_r',
    ]);
    const nat = shape === 'natural';
    relax(soft, (P.count > 6000 ? 6 : 3) * (nat ? 2 : shape === 'muscled' ? 0.5 : 1));
    /* normal : pas de gonflement, torse et bras un peu moins volumineux que le modèle de base */
    if (nat)
      inflate({
        spine_03: -0.006,
        spine_02: -0.003,
        clavicle_l: -0.005,
        clavicle_r: -0.005,
        upperarm_l: -0.007,
        upperarm_r: -0.007,
        lowerarm_l: -0.004,
        lowerarm_r: -0.004,
      });
    else
      inflate(
        {
          spine_03: 0.011,
          spine_02: 0.007,
          clavicle_l: 0.007 /* épaules : plus fort faisait des bosses aux trapèzes */,
          clavicle_r: 0.007,
          upperarm_l: 0.008,
          upperarm_r: 0.008,
          lowerarm_l: 0.005,
          lowerarm_r: 0.005,
          neck_01: 0.004,
          thigh_l: 0.004,
          thigh_r: 0.004,
        },
        { athletic: 1, muscled: 1.6 }[shape] || 1,
      );
    /* athlétique : taille légèrement affinée (torse en V) */
    if (shape === 'athletic') sculpt([[0.6, 0.035, -0.04, -0.05, -0.02]]);
  } else if (shape === 'girl') {
    /* enfant (fillette) : le modèle féminin a une poitrine → devant du thorax ramené à un plan légèrement bombé entre
       le ventre (sous les seins) et le haut du thorax. Règle de Jul : jamais de poitrine aux enfants */
    const w = weights(['spine_03', 'spine_02', 'spine_01']),
      LO = 0.63,
      HI = 0.82;
    let zLo = -1e9,
      zHi = -1e9;
    for (let i = 0; i < P.count; i++) {
      const h = hy(i);
      if (Math.abs(P.getX(i)) > 0.1 * H) continue;
      if (h > LO - 0.05 && h < LO + 0.01) zLo = Math.max(zLo, P.getZ(i));
      if (h > HI - 0.01 && h < HI + 0.04) zHi = Math.max(zHi, P.getZ(i));
    }
    if (zLo > -1e8 && zHi > -1e8)
      for (let i = 0; i < P.count; i++) {
        const a = w(i),
          h = hy(i),
          x = P.getX(i) / H;
        if (!a || h < LO - 0.02 || h > HI + 0.03) continue;
        const t = Math.max(0, Math.min(1, (h - LO) / (HI - LO))),
          ref = zLo + (zHi - zLo) * t + (0.006 * Math.sin(t * Math.PI) - 0.8 * x * x) * H,
          ex = P.getZ(i) - ref;
        if (ex > 0) P.setZ(i, ref + ex * (1 - Math.min(1, a * 1.5)));
      }
  } else {
    /* sablier : taille fine, hanches et fessiers arrondis, haut des cuisses un peu plus plein */
    sculpt([
      [0.625, 0.032, -0.09, -0.1, -0.05],
      [0.525, 0.035, 0.08, 0.02, 0.1],
      [0.45, 0.03, 0.03, 0.02, 0.05],
    ]);
    /* poitrine : sommet de chaque sein = point le plus avancé du torse entre 68 et 78 % de la hauteur */
    const w = weights(['spine_03', 'spine_02']);
    const ap = [null, null];
    for (let i = 0; i < P.count; i++) {
      const h = hy(i),
        x = P.getX(i);
      if (h < 0.68 || h > 0.78 || Math.abs(x) < 0.02 * H || Math.abs(x) > 0.11 * H || !w(i)) continue;
      const s = x < 0 ? 0 : 1;
      if (!ap[s] || P.getZ(i) > ap[s][2]) ap[s] = [x, P.getY(i), P.getZ(i)];
    }
    /* galbe ferme : centre remonté, pente douce vers la clavicule, pli net en dessous (définition) */
    const sg = 0.04 * H,
      sgUp = 0.05 * H,
      sgLo = 0.026 * H,
      A =
        { curvy: 0.022, curvyM: 0.005, curvyS: -0.014 }[shape] *
        H; /* variété demandée par Jul : de moyenne à l'actuelle */
    for (let i = 0; i < P.count; i++) {
      const a = w(i),
        c = ap[P.getX(i) < 0 ? 0 : 1];
      if (!a || !c || N.getZ(i) < 0.1) continue;
      const dx = P.getX(i) - c[0],
        dy = P.getY(i) - c[1] - 0.004 * H,
        sy = dy > 0 ? sgUp : sgLo,
        f = A * a * Math.exp(-(dx * dx) / (2 * sg * sg) - (dy * dy) / (2 * sy * sy));
      P.setXYZ(i, P.getX(i) + N.getX(i) * f * 0.35, P.getY(i) + f * 0.1, P.getZ(i) + f);
    }
  }
  P.needsUpdate = true;
  smoothNormals(g);
  g.computeBoundingSphere();
  SHAPES.set(ck, g);
  return g;
}
/* signe x des sommets de la cuisse gauche (repère du modèle), pour lier la jupe à la bonne cuisse */
function thighSide(src) {
  if (src.thighSide) return src.thighSide;
  let b = null;
  src.scene.traverse(o => {
    if (!b && o.isSkinnedMesh && /superhero/i.test(o.material.name)) b = o;
  });
  const g = b.geometry,
    P = g.attributes.position,
    il = src.names.indexOf('thigh_l');
  let sx = 0;
  for (let i = 0; i < P.count; i++)
    if (dominant(g.attributes.skinIndex, g.attributes.skinWeight, i) === il) sx += P.getX(i);
  return (src.thighSide = sx >= 0 ? 1 : -1);
}
let SHELLS = null; /* géométries de vêtements déjà calculées, partagées entre personnages */
function clothShell(body, names, test, off, color, rough, smooth, ck) {
  SHELLS = SHELLS || new Map();
  const ckey = ck && body.geometry.uuid + '|' + ck + '|' + off + '|' + smooth;
  let ng = ckey && SHELLS.get(ckey);
  if (ng === undefined) {
    ng = shellGeometry(body, names, test, off, smooth);
    if (ckey) SHELLS.set(ckey, ng);
  }
  if (!ng) return null;
  const m = new THREE.SkinnedMesh(ng, new THREE.MeshStandardMaterial({ color, roughness: rough }));
  m.bind(body.skeleton, body.bindMatrix);
  m.castShadow = true;
  m.frustumCulled = false;
  return m;
}
function shellGeometry(body, names, test, off, smooth) {
  const g = body.geometry,
    P = g.attributes.position,
    N = g.attributes.normal,
    SI = g.attributes.skinIndex,
    SW = g.attributes.skinWeight,
    I = g.index;
  const ok = new Uint8Array(P.count);
  for (let v = 0; v < P.count; v++) ok[v] = test(names[dominant(SI, SW, v)], P.getY(v), P.getX(v), P.getZ(v)) ? 1 : 0;
  const idx = [];
  for (let t = 0; t < I.count; t += 3) {
    const a = I.getX(t),
      b = I.getX(t + 1),
      c = I.getX(t + 2);
    if (ok[a] && ok[b] && ok[c]) idx.push(a, b, c);
  }
  if (!idx.length) return null;
  const key = new Int32Array(P.count),
    kmap = new Map();
  let nk = 0;
  for (let v = 0; v < P.count; v++) {
    const k = P.getX(v).toFixed(4) + ',' + P.getY(v).toFixed(4) + ',' + P.getZ(v).toFixed(4);
    let id = kmap.get(k);
    if (id === undefined) kmap.set(k, (id = nk++));
    key[v] = id;
  }
  const pos = new Float32Array(nk * 3),
    nor = new Float32Array(nk * 3),
    nb = Array.from({ length: nk }, () => new Set()),
    edge = new Map();
  for (let v = 0; v < P.count; v++) {
    const k = key[v] * 3;
    pos[k] = P.getX(v);
    pos[k + 1] = P.getY(v);
    pos[k + 2] = P.getZ(v);
    nor[k] += N.getX(v);
    nor[k + 1] += N.getY(v);
    nor[k + 2] += N.getZ(v);
  }
  for (let t = 0; t < idx.length; t += 3)
    for (let e = 0; e < 3; e++) {
      const a = key[idx[t + e]],
        b = key[idx[t + ((e + 1) % 3)]];
      nb[a].add(b);
      nb[b].add(a);
      const ek = a < b ? a * nk + b : b * nk + a;
      edge.set(ek, (edge.get(ek) || 0) + 1);
    }
  const border = new Uint8Array(nk);
  for (const [ek, n] of edge)
    if (n === 1) {
      border[Math.floor(ek / nk)] = 1;
      border[ek % nk] = 1;
    }
  const pos0 = pos.slice();
  for (let it = 0; it < smooth; it++) {
    const lam = it % 2 ? -0.53 : 0.5,
      np = pos.slice();
    for (let k = 0; k < nk; k++) {
      let x = 0,
        y = 0,
        z = 0,
        n = 0;
      for (const j of nb[k]) {
        if (border[k] && !border[j]) continue;
        x += pos[j * 3];
        y += pos[j * 3 + 1];
        z += pos[j * 3 + 2];
        n++;
      }
      if (!n) continue;
      for (let c = 0; c < 3; c++) np[k * 3 + c] += ([x, y, z][c] / n - pos[k * 3 + c]) * lam;
    }
    pos.set(np);
  }
  const ng = g.clone();
  ng.setIndex(idx);
  const p2 = ng.attributes.position;
  for (let v = 0; v < P.count; v++) {
    const k = key[v] * 3,
      l = Math.hypot(nor[k], nor[k + 1], nor[k + 2]) || 1;
    /* bords (poignets, ourlets, encolure) : collés à la peau plutôt que poussés vers l'extérieur (sinon évasés) */
    const b = border[key[v]],
      nx = nor[k] / l,
      ny = nor[k + 1] / l,
      nz = nor[k + 2] / l;
    let o = b ? off * 0.3 : off;
    /* le lissage contracte les parties minces (chevilles, poignets) : jamais sous la peau d'origine */
    const d = (pos[k] - pos0[k]) * nx + (pos[k + 1] - pos0[k + 1]) * ny + (pos[k + 2] - pos0[k + 2]) * nz + o,
      dMin = off * 0.6;
    if (!b && d < dMin) o += dMin - d;
    p2.setXYZ(v, pos[k] + nx * o, pos[k + 1] + ny * o, pos[k + 2] + nz * o);
  }
  /* normales recalculées sur la forme lissée ; chaque triangle est orienté comme la normale d'origine
     (certains triangles du modèle sont à l'envers : sinon des morceaux de tissu deviennent noirs) */
  const acc = new Float32Array(nk * 3),
    fa = new THREE.Vector3(),
    fb = new THREE.Vector3(),
    fc = new THREE.Vector3();
  for (let t = 0; t < idx.length; t += 3) {
    const ks = [key[idx[t]] * 3, key[idx[t + 1]] * 3, key[idx[t + 2]] * 3];
    fa.fromArray(pos, ks[0]);
    fb.fromArray(pos, ks[1]).sub(fa);
    fc.fromArray(pos, ks[2]).sub(fa);
    fb.cross(fc);
    let d = 0;
    for (const k of ks) d += fb.x * nor[k] + fb.y * nor[k + 1] + fb.z * nor[k + 2];
    if (d < 0) fb.negate();
    for (const k of ks) {
      acc[k] += fb.x;
      acc[k + 1] += fb.y;
      acc[k + 2] += fb.z;
    }
  }
  const NN = ng.attributes.normal;
  for (let v = 0; v < P.count; v++) {
    const k = key[v] * 3,
      l = Math.hypot(acc[k], acc[k + 1], acc[k + 2]) || 1;
    NN.setXYZ(v, acc[k] / l, acc[k + 1] / l, acc[k + 2] / l);
  }
  ng.deleteAttribute('uv');
  ng.deleteAttribute('tangent');
  return ng;
}

/* accroche un objet (coordonnées du modèle au repos) à un os en gardant sa place */
/* découpes de la barbe Quaternius (repère de la tête d'homme, bouche ≈ y 1.635) */
const BEARD_CUT = {
  stache: c => c.y > 1.628 && c.y < 1.66 && Math.abs(c.x) < 0.04 && c.z > 0.06,
  goatee: c =>
    (c.y > 1.628 && c.y < 1.66 && Math.abs(c.x) < 0.035 && c.z > 0.06) ||
    (c.y < 1.628 && Math.abs(c.x) < 0.028 && c.z > 0.04),
};
let CUTS = null; /* découpes de barbe déjà faites */
/* garde les triangles dont le centre passe le test */
/* carré (bob) = cheveux longs coupés sous le menton (sinon identique à « Longue ») */
const BOB_CUT = c => c.y > 1.6;
function cutGeometry(g, keep) {
  const I = g.index,
    P = g.attributes.position,
    out = [],
    c = new THREE.Vector3(),
    v = new THREE.Vector3();
  for (let t = 0; t < I.count; t += 3) {
    c.set(0, 0, 0);
    for (let k = 0; k < 3; k++) c.add(v.fromBufferAttribute(P, I.getX(t + k)));
    if (keep(c.multiplyScalar(1 / 3))) out.push(I.getX(t), I.getX(t + 1), I.getX(t + 2));
  }
  const ng = g.clone();
  ng.setIndex(out);
  return ng;
}
/* passe une coiffure d'une tête à l'autre : boîtes de tête alignées par le dessus */
function refit(a, b) {
  const sa = a.getSize(new THREE.Vector3()),
    sb = b.getSize(new THREE.Vector3());
  return new THREE.Matrix4()
    .makeTranslation((b.min.x + b.max.x) / 2, b.max.y, (b.min.z + b.max.z) / 2)
    .multiply(new THREE.Matrix4().makeScale(sb.x / sa.x, sb.y / sa.y, sb.z / sa.z))
    .multiply(new THREE.Matrix4().makeTranslation(-(a.min.x + a.max.x) / 2, -a.max.y, -(a.min.z + a.max.z) / 2));
}
function attach(bone, obj, root) {
  root.updateMatrixWorld(true);
  obj.applyMatrix4(new THREE.Matrix4().copy(bone.matrixWorld).invert().multiply(root.matrixWorld));
  bone.add(obj);
}

let POLICE_TAG = null;
/* uniforme de police sur le corps réaliste : ceinturon (bande collée au corps), insigne doré, radio, étui et
   écussons d'épaule (petites pièces rigides fixées aux os, posées sur la peau au repos) */
function policeKit(b, src, hy, HIP, add, root, bone, fem) {
  const P = b.geometry.attributes.position,
    cx = (src.all.min.x + src.all.max.x) / 2,
    W = src.all.max.x - src.all.min.x /* bras compris (pose en T) */,
    side = x => (x - cx) / W;
  const belt = clothShell(
    b,
    src.names,
    (n, y) => /pelvis|spine_01|thigh/.test(n) && hy(y) > HIP + 0.02 && hy(y) < HIP + 0.085,
    0.06,
    0x111111,
    0.45,
    0,
    'pol-belt',
  );
  if (belt) add(belt, 'acc');
  /* point de la peau le plus en avant (ou le plus haut, ou le plus à l'extérieur) près de (côté, hauteur) */
  const surf = (sx, h, axis, sign = 1) => {
    let best = null,
      bv = -1e9;
    for (let v = 0; v < P.count; v++) {
      const x = P.getX(v),
        y = P.getY(v),
        z = P.getZ(v);
      if (Math.abs(side(x) - sx) > 0.03 || Math.abs(hy(y) - h) > 0.03) continue;
      const q = sign * [x, y, z][axis];
      if (q > bv) [bv, best] = [q, new THREE.Vector3(x, y, z)];
    }
    return best;
  };
  const piece = (bn, at, w, h, d, color, off, metal = 0) => {
    if (!at) return;
    const m = new THREE.Mesh(
      gc('pk' + w + h + d, () => new THREE.BoxGeometry(w, h, d)),
      new THREE.MeshStandardMaterial({ color, roughness: metal ? 0.3 : 0.6, metalness: metal }),
    );
    m.position.copy(at).add(off);
    attach(bone(bn), m, root);
  };
  /* femmes : insigne et radio au-dessus de la poitrine (sinon ils flottent devant) */
  const ch = fem ? 0.81 : 0.765;
  piece('spine_03', surf(0.06, ch, 2), 0.05, 0.06, 0.012, 0xe0b23a, new THREE.Vector3(0, 0, fem ? 0.035 : 0.05), 0.8);
  piece('spine_03', surf(-0.06, ch, 2), 0.045, 0.085, 0.03, 0x111111, new THREE.Vector3(0, 0, fem ? 0.045 : 0.06));
  piece('pelvis', surf(0.085, HIP + 0.01, 0), 0.07, 0.17, 0.11, 0x161616, new THREE.Vector3(0.04, -0.04, 0));
  {
    /* « POLICE » dans le dos */
    const at = surf(0, 0.75, 2, -1);
    if (at) {
      if (!POLICE_TAG) {
        POLICE_TAG = label('POLICE', '#1d2b4a', '#ffffff', 0.26, 0.07);
        POLICE_TAG.removeFromParent(); /* modèle partagé (une seule texture) */
      }
      const l = POLICE_TAG.clone();
      l.position.copy(at).add(new THREE.Vector3(0, 0, -0.06));
      l.rotation.y = Math.PI;
      attach(bone('spine_03'), l, root);
    }
  }
  for (const s of [1, -1])
    piece(
      Math.sign(src.shoulder.x - cx) === s ? 'upperarm_l' : 'upperarm_r',
      surf(s * 0.16, 0.79, 1),
      0.09,
      0.01,
      0.1,
      0x1d2b4a,
      new THREE.Vector3(0, 0.05, 0),
    );
}

/* complet de directeur (banque) : plastron de chemise blanche, cravate et pochette, petites pièces rigides fixées au torse */
function bossKit(b, src, hy, root, bone) {
  const P = b.geometry.attributes.position,
    cx = (src.all.min.x + src.all.max.x) / 2,
    W = src.all.max.x - src.all.min.x,
    side = x => (x - cx) / W;
  const front = (sx, h) => {
    let best = null,
      bv = -1e9;
    for (let v = 0; v < P.count; v++) {
      const x = P.getX(v),
        y = P.getY(v),
        z = P.getZ(v);
      if (Math.abs(side(x) - sx) > 0.03 || Math.abs(hy(y) - h) > 0.03) continue;
      if (z > bv) [bv, best] = [z, new THREE.Vector3(x, y, z)];
    }
    return best;
  };
  const piece = (h, sx, w, hh, d, color, dz, rx = 0, rz = 0) => {
    const at = front(sx, h);
    if (!at) return;
    const m = new THREE.Mesh(
      gc('bk' + w + hh + d, () => new THREE.BoxGeometry(w, hh, d)),
      M(color, 0.55),
    );
    m.position.copy(at).add(new THREE.Vector3(0, 0, dz));
    m.rotation.set(rx, 0, rz);
    attach(bone('spine_03'), m, root);
  };
  /* cravate : lame droite du col au ventre, décollée de la poitrine là où elle bombe ; col, nœud et plastron en V
     posés par rapport au haut de la lame (sinon décalés : la peau du cou n'est pas centrée au même endroit) */
  const top = front(0, 0.818),
    bot = front(0, 0.635);
  if (top && bot) {
    let lift = 0;
    for (const h of [0.7, 0.74, 0.78]) {
      const q = front(0, h);
      if (!q) continue;
      const k = (q.y - bot.y) / (top.y - bot.y || 1);
      lift = Math.max(lift, q.z - (bot.z + (top.z - bot.z) * k));
    }
    const len = top.distanceTo(bot),
      tilt = Math.atan2(top.z - bot.z, top.y - bot.y),
      put = (geo, color, sx, sy, sz, x, y, z, rx, rz = 0) => {
        const m = new THREE.Mesh(geo, M(color, 0.55));
        m.scale.set(sx, sy, sz);
        m.position.set(top.x + x, top.y + y, top.z + z);
        m.rotation.set(rx, 0, rz);
        attach(bone('spine_03'), m, root);
        return m;
      },
      cube = gc('bkcube', () => new THREE.BoxGeometry(1, 1, 1)),
      blade = gc('bktie', () => {
        const g = new THREE.BoxGeometry(1, 1, 1),
          P2 = g.attributes.position;
        for (let v = 0; v < P2.count; v++) P2.setX(v, P2.getX(v) * (P2.getY(v) < 0 ? 1.35 : 0.85));
        return g;
      });
    put(cube, 0xf5f5f5, 0.075, 0.035, 0.01, 0, 0.012, 0.04, tilt); /* col */
    put(cube, 0xf5f5f5, 0.035, 0.11, 0.01, -0.028, -0.035, 0.042, tilt, -0.32); /* plastron en V */
    put(cube, 0xf5f5f5, 0.035, 0.11, 0.01, 0.028, -0.035, 0.042, tilt, 0.32);
    const tb = put(
      blade,
      0xa31d1d,
      0.04,
      len,
      0.014,
      (bot.x - top.x) / 2,
      (bot.y - top.y) / 2,
      (bot.z - top.z) / 2 + lift + 0.05,
      tilt,
    );
    tb.material = M(0xa31d1d, 0.55);
    put(cube, 0x8e1b1b, 0.038, 0.032, 0.024, 0, 0.005, lift * 0.3 + 0.056, tilt); /* nœud */
  }
  piece(0.79, -0.085, 0.05, 0.022, 0.012, 0xf5f5f5, 0.048); /* pochette */
  piece(0.79, 0.085, 0.06, 0.018, 0.012, 0xd4af37, 0.048); /* insigne doré */
}

/* coiffures du salon → coiffures réalistes ; les autres gardent la coiffure procédurale ajustée à la tête */
/* coiffure Quaternius de base pour chaque style ; les styles marqués dans HAIR_EXTRA
   gardent en plus leurs pièces procédurales (queue, chignon, crête…) sans la calotte */
const HAIR_MAP = {
  buzz: 'Hair_Buzzed',
  short: 'Hair_SimpleParted',
  sidepart: 'Hair_SimpleParted',
  slick: 'Hair_SimpleParted',
  spiky: 'Hair_SimpleParted',
  mullet: 'Hair_SimpleParted',
  manbun: 'Hair_SimpleParted',
  pony: 'Hair_SimpleParted',
  bun: 'Hair_SimpleParted',
  plume: 'Hair_SimpleParted',
  braids: 'Hair_SimpleParted',
  mohawk: 'Hair_Buzzed',
  long: 'Hair_Long',
  bob: 'Hair_Long',
  pigtails: 'Hair_Buns',
};
const HAIR_EXTRA = { mullet: 1, manbun: 1, pony: 1, bun: 1, plume: 1, braids: 1, mohawk: 1 };
/* coiffures modelées pour la tête de femme (les autres le sont pour l'homme) */
const FEM_HAIR = { Hair_Long: 1, Hair_Buns: 1, Hair_BuzzedFemale: 1 };
/* passes de lissage des vêtements (modèle allégé : peu de sommets, trop lisser replie les triangles) */
const SMOOTH = { shirt: 30, pants: 24, shoe: 10 };
const SHIRT_B = /spine|clavicle|pelvis/,
  LEGS_B = /thigh|calf|pelvis|spine_01/;
/* maillot des femmes (hauteurs relatives) : bas, haut de la une-pièce, bande du bikini */
const SWIM_LOW = 0.475,
  SWIM_ONE = 0.83,
  SWIM_BIK = [0.72, 0.81];

/* habille le personnage procédural p (joueur) avec le corps réaliste ; ne fait rien si les modèles ne sont pas chargés */
/* couleurs actuelles du corps procédural (un PNJ peut avoir été recoloré après sa création) */
function liveColors(p, L) {
  const m = p.userData.bodyMesh,
    g = m && m.geometry,
    out = { shirt: 0x777777, pants: 0x333333, skin: 0xe8bf9c, hair: 0x3b2a1a, ...L };
  for (const k of ['shirt', 'pants', 'skin', 'hair'])
    if (out[k] == null) out[k] = { shirt: 0x777777, pants: 0x333333, skin: 0xe8bf9c, hair: 0x3b2a1a }[k];
  if (!g || !g.userData.ranges) return out;
  const C = g.attributes.color,
    c = new THREE.Color();
  for (const role of ['skin', 'shirt', 'pants', 'hair', 'shoe']) {
    const r = g.userData.ranges.find(q => q.role === role && q.n);
    if (r) out[role] = c.setRGB(C.getX(r.s), C.getY(r.s), C.getZ(r.s)).getHex();
  }
  return out;
}
export function dressBody(p, L, lite = false) {
  if (lite) L = liveColors(p, L);
  const src = BODY[(L.fem ? 'f' : 'm') + (lite ? 'l' : '')];
  if (!src) return;
  const root = cloneSkinned(src.scene),
    k = 1.545 / src.mouth.y; /* bouche à la hauteur de celle du personnage procédural (IK de manger/boire) */
  /* carrure : le corps entier un peu plus mince ou plus large */
  const W =
    (L.fem
      ? { thin: 0.9, avg: 0.94, fit: 0.97, big: 1.06, muscle: 1.03 }
      : { thin: 0.9, avg: 0.95, fit: 1, big: 1.06, muscle: 1.07 })[L.build] || 1;
  root.scale.set(k * W, k, k * W);
  root.userData.skinBody = true;
  const bodies = [];
  let brows = null;
  root.traverse(o => {
    if (!o.isSkinnedMesh) return;
    o.frustumCulled = false;
    o.castShadow = true;
    if (/superhero/i.test(o.material.name)) bodies.push(o);
    else if (/hair/i.test(o.material.name)) brows = o;
  });
  const shape = L.shape || (p.userData.look && p.userData.look.shape);
  if (shape) for (const b of bodies) b.geometry = shapeGeo(b.geometry, src, shape);
  const b0 = bodies[0],
    bones = b0.skeleton.bones,
    bone = n => bones[src.names.indexOf(n)];
  /* peau « réaliste chaude » (choix de Jul) : satinée, léger reflet et lueur chaude */
  const src0 = b0.material,
    topless = !!L.topless && !!L.fem,
    skinMat = new (lite ? THREE.MeshStandardMaterial : THREE.MeshPhysicalMaterial)({
      name: src0.name,
      color: L.skin,
      map: topless ? null : src0.map,
      normalMap: topless ? null : src0.normalMap,
      normalScale: new THREE.Vector2(1, 1).multiplyScalar(
        L.fem ? 0.35 : { toned: 0.32, athletic: 0.25, natural: 0.12, muscled: 0.5 }[shape] || 0.3,
      ) /* relief des muscles, doux */,
      roughness: lite ? 0.5 : 0.42,
      metalness: 0,
      emissive: new THREE.Color(0x1a0804),
      ...(lite
        ? {}
        : {
            sheen: 0.5,
            sheenRoughness: 0.5,
            sheenColor: new THREE.Color(0xffb38a),
            clearcoat: 0.25,
            clearcoatRoughness: 0.45,
          }),
    });
  skinMat.side = THREE.FrontSide; /* cache l’intérieur de la bouche qui ressort après simplification */
  bodies.forEach(b => (b.material = skinMat));
  if (brows) {
    brows.material = brows.material.clone();
    brows.material.color.set(L.hair);
  }

  /* vêtements selon la tenue */
  const H = src.all.max.y - src.all.min.y,
    y0 = src.all.min.y,
    hy = y => (y - y0) / H,
    HIP = 0.5,
    swim = !!L.swim,
    top = L.uniform ? 'long' : swim ? 'none' : L.top,
    skirt = !swim && (top === 'dress' || L.skirt),
    party = !!L.party /* tenue de soirée : robe courte et ajustée, camisole courte (nombril), tissus satinés */,
    shirtHi = party && L.fem ? 0.835 : 0.865 /* décolleté */,
    shirtLo =
      party && L.fem && top !== 'dress'
        ? 0.6 /* camisole courte */
        : L.uniform === 'police'
          ? HIP + 0.07 /* chemise rentrée sous le ceinturon */
          : HIP + 0.035,
    shirtC = L.uniform === 'police' ? 0x8fb8e0 : L.uniform === 'waiter' ? 0xf4f4f4 : L.shirt,
    pantsC = L.uniform === 'police' ? 0x1b2440 : L.uniform === 'waiter' ? 0x15151a : L.pants,
    mats = { skin: skinMat, shirt: null, pants: null, shoe: null };
  for (const b of bodies) {
    const add = (m, role) => {
      if (!m) return;
      /* là où les couches se croisent (taille, hanches), la chemise passe devant le
         pantalon, qui passe devant la peau */
      const po = { shirt: -2, pants: -1, acc: -4 }[role];
      if (po) Object.assign(m.material, { polygonOffset: true, polygonOffsetFactor: po, polygonOffsetUnits: po * 2 });
      b.parent.add(m);
      mats[role] = m.material;
    };
    if (top !== 'none' && top !== 'shirtless') {
      const sleeve =
        party && L.fem
          ? /^$/
          : top === 't' || top === 'dress'
            ? /upperarm/
            : top === 'tank'
              ? /^$/
              : /upperarm|lowerarm/;
      add(
        clothShell(
          b,
          src.names,
          (n, y) => (SHIRT_B.test(n) || sleeve.test(n)) && hy(y) > shirtLo && hy(y) < shirtHi,
          top === 'hoodie' || top === 'jacket' ? 0.038 : party ? 0.024 : 0.03,
          shirtC,
          party ? 0.45 : 0.9,
          SMOOTH.shirt,
          'shirt' + sleeve.source + shirtLo + shirtHi + party,
        ),
        'shirt',
      );
    }
    /* maillot des femmes, couleur du personnage : une-pièce (tronc) ou haut de bikini (bande sur la poitrine) */
    if (swim && L.fem && !topless)
      add(
        clothShell(
          b,
          src.names,
          L.bikini
            ? (n, y) => SHIRT_B.test(n) && hy(y) > SWIM_BIK[0] && hy(y) < SWIM_BIK[1]
            : (n, y) => SHIRT_B.test(n) && hy(y) > HIP && hy(y) < SWIM_ONE,
          0.022,
          shirtC,
          0.55,
          SMOOTH.shirt,
          'swim' + (L.bikini ? 'b' : '1'),
        ),
        'shirt',
      );
    if (!skirt) {
      /* pantalon jusque dans la chaussure : sinon les longs triangles de la cheville (modèle allégé) sont exclus → fente */
      const low = swim ? (L.fem ? 0.48 : 0.4) : 0.03,
        hi = HIP + (swim ? 0.125 : 0.1);
      if (low < 1)
        add(
          clothShell(
            b,
            src.names,
            (n, y) => (LEGS_B.test(n) || (low < 0.1 && /foot/.test(n))) && hy(y) < hi && hy(y) > low,
            0.028,
            swim && L.fem ? shirtC : pantsC /* bas de maillot : même couleur que le haut */,
            swim && L.fem ? 0.55 : 0.8,
            SMOOTH.pants,
            'pants' + low + hi,
          ),
          'pants',
        );
    }
    if (!swim)
      add(
        clothShell(b, src.names, (n, y) => hy(y) < 0.08, 0.03, L.shoe ?? 0x2b2b2b, 0.5, SMOOTH.shoe, 'shoe'),
        'shoe',
      );
    if (L.uniform === 'police') policeKit(b, src, hy, HIP, add, root, bone, L.fem);
    if (L.boss) bossKit(b, src, hy, root, bone);
  }
  /* jupe ou robe : cône autour des hanches, lié au squelette (bassin en haut, cuisses vers l'ourlet) : il suit
     les jambes en marchant, assis, en conduisant ou en dansant au lieu d'être traversé */
  if (skirt) {
    const wy = y0 + H * (HIP + 0.08),
      ky = y0 + H * (party ? 0.415 : top === 'dress' ? 0.3 : 0.36) /* soirée : mi-cuisse */,
      hb = src.hip,
      hk = HIP_K[shape] || [1, 1],
      rx = ((hb.max.x - hb.min.x) / 2) * hk[0] + 0.02,
      rz = ((hb.max.z - hb.min.z) / 2) * hk[1] + 0.02,
      cz = (hb.max.z + hb.min.z) / 2;
    const geo = new THREE.LatheGeometry(
      [
        [0.001, ky - 0.001],
        [party ? 1.08 : 1.16, ky],
        [party ? 1.07 : 1.1, (wy + ky) / 2] /* un peu d'aisance : la cuisse en mouvement reste dessous */,
        /* sablier : la jupe épouse les hanches puis se resserre à la taille */
        ...(HIP_K[shape]
          ? [
              [1.04, y0 + H * (HIP + 0.025)],
              [0.82, wy],
            ]
          : [[1, wy]]),
        [0, wy + 0.01],
      ].map(([a, b]) => new THREE.Vector2(a, b)),
      32,
      Math.PI / 2 /* couture au dos : le devant reste continu */,
    );
    geo.scale(rx, 1, rz);
    geo.translate(0, 0, cz);
    const sP = geo.attributes.position,
      n = sP.count,
      si = new Uint16Array(n * 4),
      sw = new Float32Array(n * 4),
      ip = src.names.indexOf('pelvis'),
      side = thighSide(src),
      il = src.names.indexOf('thigh_l'),
      ir = src.names.indexOf('thigh_r');
    for (let i = 0; i < n; i++) {
      const x = sP.getX(i),
        t = Math.min(1, Math.max(0, (wy - sP.getY(i)) / (wy - ky) / 0.4)) /* plein effet dès 40 % de la hauteur */,
        back = sP.getZ(i) < cz,
        /* part des cuisses : nulle à la taille, forte à l'ourlet (moins au dos, qui reste sous le siège) */
        k = t * t * (3 - 2 * t) * (back ? 0.55 : 1),
        u = Math.min(1, Math.max(-1, (x * side) / (rx * 0.3))) /* +1 côté cuisse gauche */,
        wl = k * (0.5 + 0.5 * u);
      si.set([ip, il, ir, 0], i * 4);
      sw.set([1 - k, wl, k - wl, 0], i * 4);
    }
    geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(si, 4));
    geo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(sw, 4));
    const sk = new THREE.SkinnedMesh(
      geo,
      new THREE.MeshStandardMaterial({
        color: top === 'dress' ? shirtC : pantsC,
        roughness: party ? 0.38 : 0.85,
        metalness: party ? 0.12 : 0,
        side: THREE.DoubleSide /* l'intérieur se voit quand la jupe se soulève (assis) */,
      }),
    );
    sk.bind(b0.skeleton, b0.bindMatrix);
    sk.frustumCulled = false;
    sk.castShadow = true;
    if (top !== 'dress') mats.pants = sk.material;
    b0.parent.add(sk);
  }
  if (topless) {
    const matA = new THREE.MeshStandardMaterial({
      color: 0xd4a898, // visible mais pas trop sombre
      roughness: 0.88,
    });
    const matT = new THREE.MeshStandardMaterial({
      color: 0xd4a898, // pointe un cran plus marquée
      roughness: 0.7,
    });
    const chest = bone('spine_03') || bone('spine_02');
    if (chest) {
      for (const sx of [-1, 1]) {
        const gN = new THREE.Group();
        gN.position.set(sx * 0.115, 0.01, 0.15);

        /* aréole moyenne, un peu plate */
        const a = new THREE.Mesh(new THREE.SphereGeometry(0.026, 14, 12), matA);
        a.scale.set(1.35, 1.05, 0.45);

        /* mamelon clairement lisible */
        const t = new THREE.Mesh(new THREE.SphereGeometry(0.011, 12, 10), matT);
        t.position.z = 0.028;
        t.scale.set(1, 1, 1.45);

        gN.add(a, t);
        chest.add(gN);
      }
    }
  }
  /* cheveux et barbe réalistes */
  const head = bone('Head'),
    hp = p.userData.headParts || {},
    real = L.fem && L.style === 'buzz' ? 'Hair_BuzzedFemale' : HAIR_MAP[L.style];
  const addHair = (name, keep, opacity) => {
    const n = BODY.hair.getObjectByName(name);
    if (!n) return;
    const h = n.clone(true),
      from = BODY[FEM_HAIR[name] ? 'f' : 'm'];
    if (from !== src) h.applyMatrix4(refit(from.head, src.head));
    h.traverse(o => {
      if (o.isMesh) {
        o.material = o.material.clone();
        o.material.color.set(L.hair);
        o.castShadow = !opacity;
        if (keep) {
          CUTS = CUTS || new Map();
          const ck = o.geometry.uuid + '|' + L.beard;
          o.geometry = CUTS.get(ck) || CUTS.set(ck, cutGeometry(o.geometry, keep)).get(ck);
        }
        if (opacity) Object.assign(o.material, { transparent: true, opacity, depthWrite: false });
      }
    });
    attach(head, h, root);
  };
  if (real) addHair(real, L.style === 'bob' ? BOB_CUT : null);
  if (L.beard === 'full' || L.beard === true) addHair('Hair_Beard');
  else if (L.beard === 'stubble') addHair('Hair_Beard', null, 0.35);
  else if (L.beard) addHair('Hair_Beard', BEARD_CUT[L.beard]);
  const hairs = hp.hair || [],
    cap = hairs.findIndex(q => q.role === 'hair'); /* 1re pièce = calotte, remplacée par la vraie coiffure */
  /* pièces procédurales (autres coiffures, barbes, chapeaux, lunettes, boucles) ajustées à la vraie tête */
  const keep = [
    ...hairs.filter((q, i) => q.role !== 'hair' || (HAIR_EXTRA[L.style] && (!real || i !== cap))),
    ...(hp.hat || []),
  ];
  if (keep.length) {
    const hb = src.head,
      hs = hb.getSize(new THREE.Vector3()),
      sx = hs.x / 2 / 0.106,
      sz = hs.z / 2 / 0.116,
      s = (sx + sz) / 2,
      fit = new THREE.Matrix4()
        .makeTranslation((hb.min.x + hb.max.x) / 2, hb.max.y - 0.127 * s, (hb.min.z + hb.max.z) / 2 + 0.004)
        .multiply(new THREE.Matrix4().makeScale(sx, s, sz))
        .multiply(new THREE.Matrix4().makeTranslation(0, -1.6, 0));
    const m = partsMesh(keep);
    m.applyMatrix4(fit);
    attach(head, m, root);
  }

  /* le corps procédural devient invisible (ses groupes restent : objets tenus, poses) */
  const ud = p.userData;
  /* de quoi revenir au corps procédural (PNJ qui s'éloigne) */
  ud.undo = {
    arms: ud.arms.map(a => [a.position.clone(), a.userData.fore ? a.userData.fore.position.clone() : null]),
    dims: ud.dims,
    recolor: ud.recolor,
  };
  ud.legs.forEach(l => (l.children[0].visible = false));
  ud.arms.forEach(a => {
    a.children[0].visible = false;
    if (a.userData.fore) a.userData.fore.children[0].visible = false;
  });
  (ud.bodyMesh || p.children[4]).visible = false;
  p.add(root);
  const RIG = {
    root,
    k,
    dims: null,
    arms: [
      [bone('upperarm_r'), bone('lowerarm_r'), bone('hand_r')],
      [bone('upperarm_l'), bone('lowerarm_l'), bone('hand_l')],
    ],
    legs: [
      [bone('thigh_r'), bone('calf_r'), bone('foot_r')],
      [bone('thigh_l'), bone('calf_l'), bone('foot_l')],
    ],
    rest: new Map(),
    /* jupe ou robe : bras au repos un peu écartés pour que les mains ne traversent pas le tissu */
    armOut: skirt ? (party ? 0.05 : 0.08) : 0,
  };
  for (const b of [...RIG.arms.flat(), ...RIG.legs.flat()]) RIG.rest.set(b, b.quaternion.clone());
  /* proportions du bras du modèle : le squelette de commande les adopte (épaule, coude, paume) et l'IK
     de manger/boire (solveMouth) s'en sert */
  {
    const w = n => src.bone(n).getWorldPosition(new THREE.Vector3()),
      S = w('upperarm_l'),
      E = w('lowerarm_l'),
      Hd = w('hand_l');
    ud.dims = RIG.dims = {
      sx: Math.abs(S.x) * k * W,
      sy: S.y * k,
      sz: S.z * k,
      l1: S.distanceTo(E) * k,
      l2: (E.distanceTo(Hd) + 0.07) * k,
    };
  }
  ud.rig = RIG;
  if (root.userData.nipples) RIG.nipples = root.userData.nipples;
  /* recolor (bronzage, etc.) vise aussi le corps réaliste */
  const rc = ud.recolor;
  ud.recolor = (role, c) => {
    rc(role, c);
    if (mats[role]) mats[role].color.set(c);
  };
}

/* retour au corps procédural */
export function undressBody(p) {
  const ud = p.userData,
    R = ud.rig;
  if (!R) return;
  if (R.nipples) {
    R.nipples.forEach(n => n.parent && n.parent.remove(n));
    R.nipples = null;
  }
  p.remove(R.root);
  /* texture des os (une par squelette) : jamais libérée avant (25 déc. 2026 : ~900 de plus sur le GPU en 3 min de jeu) */
  const sks = new Set();
  R.root.traverse(o => o.isSkinnedMesh && sks.add(o.skeleton));
  sks.forEach(k => k.dispose());
  ud.legs.forEach(l => (l.children[0].visible = true));
  ud.arms.forEach((a, i) => {
    a.children[0].visible = true;
    const [ap, fp] = ud.undo.arms[i];
    a.position.copy(ap);
    if (a.userData.fore) {
      a.userData.fore.children[0].visible = true;
      if (fp) a.userData.fore.position.copy(fp);
    }
  });
  (ud.bodyMesh || p.children[4]).visible = true;
  ud.dims = ud.undo.dims;
  ud.recolor = ud.undo.recolor;
  ud.rig = null;
  ud.undo = null;
}

/* ---------- PNJ proches : corps réaliste allégé, les autres gardent le corps procédural ---------- */
const NPC_MAX = 48 /* corps réalistes en même temps */,
  NPC_IN = 34 /* m : un PNJ plus proche devient réaliste… */,
  NPC_OUT = 40 /* …et redevient procédural au-delà */,
  NPC_FAR = 130 /* m : joueurs et arbitres de baseball (userData.npcFarOk), vus depuis les estrades */,
  NPC_STEP = 4; /* habillés par passage (~1 ms chacun, coques en cache) ; tous d'un coup au premier passage */
const NPC = { on: null, tick: 0, first: false };
let TMPV = null;
const shown = o => {
  for (let q = o; q; q = q.parent) {
    if (!q.visible) return false;
    if (q.isScene) return true;
  }
  return false; /* retiré de la scène */
};
export function updateNpcBodies(people, cam) {
  TMPV = TMPV || new THREE.Vector3();
  NPC.on = NPC.on || new Set();
  if (!BODY.ml) return;
  const me = PV.player;
  if (++NPC.tick % 2 === 0) {
    /* position du monde de l'image précédente (sans remonter les parents : getWorldPosition × ~1 000 personnages
       coûtait ~1 ms/image) ; personnage enfant direct de la scène : sa position */
    const d2 = g =>
      (g.parent && g.parent.isScene
        ? TMPV.copy(g.position)
        : TMPV.setFromMatrixPosition(g.matrixWorld)
      ).distanceToSquared(cam);
    /* sortants : loin, cachés ou retirés */
    for (const g of NPC.on)
      if (!shown(g) || d2(g) > (g.userData.npcFarOk ? NPC_FAR + 10 : NPC_OUT) ** 2) {
        undressBody(g);
        NPC.on.delete(g);
      }
    /* entrants : les plus proches d'abord */
    const cand = [];
    for (let i = people.length - 1; i >= 0; i--) {
      const g = people[i];
      if (!g.parent && g !== me) {
        if (!g.userData.rig) people.splice(i, 1); /* personnage supprimé */
        continue;
      }
      if (g === me || NPC.on.has(g) || g.userData.rig || !g.userData.look) continue;
      const d = d2(g),
        far = g.userData.npcFarOk;
      /* corps procédural (PNJ non habillé) : ombre seulement à moins de 25 m. Au centre-ville, leurs pièces faisaient
         ~220 dessins de la passe d'ombres (26 déc. 2026) pour des ombres de quelques pixels */
      const sh = d < 625;
      if (g.userData.psh !== sh) {
        g.userData.psh = sh;
        g.traverse(o => {
          if (o.isMesh && o.geometry.userData.ranges) o.castShadow = sh;
        });
      }
      if (d < (far ? NPC_FAR : NPC_IN) ** 2 && shown(g)) cand.push([far ? d * 0.01 : d, g]); /* prioritaires */
    }
    cand.sort((a, b) => a[0] - b[0]);
    /* plein : un PNJ habillé nettement plus loin que le candidat le plus proche lui cède sa place */
    if (cand.length && NPC.on.size >= NPC_MAX) {
      let far = null,
        fd = 0;
      for (const g of NPC.on) {
        const d = g.userData.npcFarOk ? 0 : d2(g);
        if (d > fd) [far, fd] = [g, d];
      }
      if (far && Math.sqrt(fd) > Math.sqrt(cand[0][0]) + 4) {
        undressBody(far);
        NPC.on.delete(far);
      }
    }
    for (const [, g] of cand.slice(0, Math.min(NPC.first ? NPC_STEP : NPC_MAX, NPC_MAX - NPC.on.size))) {
      dressBody(g, g.userData.look, true);
      if (!g.userData.rig) continue;
      NPC.on.add(g);
      /* ombre portée par le corps seulement (vêtements et cheveux : coût de rendu en moins) */
      g.userData.rig.root.traverse(o => {
        if (o.isMesh && !/superhero/i.test(o.material.name || '')) o.castShadow = false;
      });
    }
    NPC.first = true;
    for (const g of NPC.on) g.userData.npcFar = d2(g) > 144;
  }
  /* au-delà de 12 m (20 m avant le 26 déc. 2026) : pose recopiée une image sur deux (moitié moins de calcul) */
  for (const g of NPC.on) if (!g.userData.npcFar || NPC.tick & 1) updateBody(g);
}

/* ---------- copie des poses du squelette de commande vers les os (appelé chaque image) ---------- */
let TMP = null; /* vecteurs de travail (créés au premier appel) */
const mkTmp = () => ({
  v: new THREE.Vector3(),
  a: new THREE.Vector3(),
  b: new THREE.Vector3(),
  c: new THREE.Vector3(),
  t: new THREE.Vector3(),
  e: new THREE.Vector3(),
  n: new THREE.Vector3(),
  q: new THREE.Quaternion(),
  q2: new THREE.Quaternion(),
  pa: new THREE.Vector3(),
  pb: new THREE.Vector3(),
  pc: new THREE.Vector3(),
  pq: new THREE.Quaternion(),
  pq2: new THREE.Quaternion(),
});
/* tourne l'os b (dans le monde) pour que la direction b→enfant devienne dir */
function aim(b, child, dir) {
  const T = TMP;
  b.getWorldPosition(T.pa);
  child.getWorldPosition(T.pb);
  T.pc.subVectors(T.pb, T.pa).normalize();
  T.pq.setFromUnitVectors(T.pc, dir);
  b.getWorldQuaternion(T.pq2);
  T.pq2.premultiply(T.pq);
  b.parent.getWorldQuaternion(T.pq).invert();
  b.quaternion.copy(T.pq.multiply(T.pq2));
  b.updateMatrixWorld(true);
}
export function updateBody(p) {
  const R = p && p.userData.rig;
  if (!R || !p.visible) return;
  const T = TMP || (TMP = mkTmp());
  for (const [b, q] of R.rest) b.quaternion.copy(q);
  R.root.updateMatrixWorld(true);
  const ud = p.userData;
  /* bras : IK à deux os, la main va où était la main procédurale */
  ud.arms.forEach((arm, i) => {
    const [ua, la, ha] = R.arms[i],
      fo = arm.userData.fore,
      holding = fo && fo.children.length > 1;
    const D = R.dims;
    arm.position.set((i ? 1 : -1) * D.sx, D.sy, D.sz);
    if (fo) fo.position.set(0, -D.l1, 0);
    const fr = fo && fo.rotation,
      rest = !holding && (!fr || (Math.abs(fr.x) < 0.02 && Math.abs(fr.z) < 0.02));
    /* paume voulue : coude (0,-l1,0) + rotation de l'avant-bras·(0,-l2,0) dans le repère du bras
       (toute la rotation, pas seulement x : le salut plie l'avant-bras vers le haut en z) */
    if (rest)
      T.t.set(
        (i ? 1 : -1) * R.armOut,
        -D.l2 * Math.cos(0.22),
        D.l2 * Math.sin(0.22),
      ); /* coude un peu plié au repos : pose détendue */
    else T.t.set(0, -D.l2, 0).applyQuaternion(fo.quaternion);
    T.t.y -= D.l1;
    arm.updateMatrixWorld(true);
    arm.localToWorld(T.t);
    T.e.set(0, -D.l1, -0.12);
    arm.localToWorld(T.e); /* le coude plie vers l'arrière du bras */
    ua.getWorldPosition(T.a);
    la.getWorldPosition(T.b);
    ha.getWorldPosition(T.c);
    const l1 = T.a.distanceTo(T.b),
      l2 = T.b.distanceTo(T.c) + 0.07 * R.k,
      d = Math.min(Math.max(T.a.distanceTo(T.t), 0.01), l1 + l2 - 0.001);
    T.v.subVectors(T.t, T.a).normalize();
    T.n.subVectors(T.e, T.a);
    T.n.addScaledVector(T.v, -T.n.dot(T.v)).normalize();
    const x = (l1 * l1 - l2 * l2 + d * d) / (2 * d),
      h = Math.sqrt(Math.max(l1 * l1 - x * x, 0));
    const E = T.b.copy(T.a).addScaledVector(T.v, x).addScaledVector(T.n, h);
    aim(ua, la, T.c.subVectors(E, T.a).normalize());
    la.getWorldPosition(T.a);
    aim(la, ha, T.c.subVectors(T.t, T.a).normalize());
    /* l'avant-bras de commande (et l'objet tenu) est décalé pour que sa main tombe sur la vraie main */
    if (fo) {
      ha.getWorldPosition(T.b);
      la.getWorldPosition(T.a);
      T.b.addScaledVector(T.c.subVectors(T.b, T.a).normalize(), 0.07 * R.k).sub(T.t); /* paume, pas poignet */
      arm.getWorldQuaternion(T.q).invert();
      arm.getWorldScale(T.e);
      T.b.applyQuaternion(T.q).divide(T.e);
      fo.position.add(T.b);
    }
  });
  /* jambes : la cuisse suit la jambe procédurale ; le genou plie quand la jambe est derrière (marche)
     ou quand on est assis (mollet vers le bas) */
  /* assis (joueur, PNJ assis, conducteur) : cuisse vers l'avant → mollet vers le bas */
  const sitP = PV.pose && PV.player === p && PV.pose.kind === 'sit',
    /* assis dans un lit (`pose.legsOut`) : jambes allongées, le mollet suit la cuisse */
    flatP = sitP && PV.pose.legsOut;
  p.getWorldQuaternion(T.q2);
  ud.legs.forEach((leg, i) => {
    const [th, ca, ft] = R.legs[i],
      rx = leg.rotation.x;
    T.v.set(0, -1, 0).applyEuler(leg.rotation).applyQuaternion(T.q2);
    aim(th, ca, T.v);
    if (!flatP && ((sitP && rx < -1) || rx < -1.2)) T.v.set(0, -1, 0).applyQuaternion(T.q2);
    else if (rx > 0)
      T.v
        .set(0, -1, 0)
        .applyAxisAngle(T.e.set(1, 0, 0), rx + rx * 1.4)
        .applyQuaternion(T.q2);
    aim(ca, ft, T.v);
  });
}
