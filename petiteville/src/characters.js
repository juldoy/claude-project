import * as THREE from 'three';
import { PV } from './core/state.js';
import { PI, scene } from './core/engine.js';
import { indoorPeople } from './npcs/indoor.js';

export let PM;

/* ---------- personnages ---------- */
export const GC = {};
/* tous les personnages créés (le corps réaliste des PNJ proches s'en sert : player/body.js) */
export const PEOPLE = [];
export const gc = (k, f) => GC[k] || (GC[k] = f());
export const lathe = (k, pts, seg = 18) =>
  gc(
    'L' + k,
    () =>
      new THREE.LatheGeometry(
        pts.map(([r, y]) => new THREE.Vector2(r, y)),
        seg,
      ),
  );
export const mx = (x, y, z, sx = 1, sy = 1, sz = 1, rx = 0, ry = 0, rz = 0) =>
  new THREE.Matrix4().compose(
    new THREE.Vector3(x, y, z),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)),
    new THREE.Vector3(sx, sy, sz),
  );
/* Pièces d'un personnage fusionnées en un seul mesh. Mémoire (25 déc. 2026, 780 Mo pour ~970 personnages) :
   géométrie indexée ; position/normale/index PARTAGÉS entre personnages aux mêmes pièces (même géométrie + même
   matrice) → ne jamais modifier ces attributs ; seule la couleur (Uint8 normalisé, `recolor`) est propre à chacun. */
let SHARED = null;
function sharedParts(parts) {
  if (!SHARED) SHARED = new Map();
  /* clé numérique rapide (avant : 16 nombres par pièce convertis en texte, ~0,7 s au chargement), puis comparaison
     exacte des géométries et matrices parmi les candidats de même clé */
  let h = parts.length;
  for (const p of parts) {
    h = (Math.imul(h, 31) + p.g.id) | 0;
    const e = p.m.elements;
    for (let k = 0; k < 16; k++) h = (Math.imul(h, 31) + ((e[k] * 1e5) | 0)) | 0;
  }
  let list = SHARED.get(h);
  if (list)
    for (const c of list) {
      if (c.parts.length !== parts.length) continue;
      let ok = true;
      for (let i = 0; ok && i < parts.length; i++) {
        const a = parts[i],
          b = c.parts[i];
        if (a.g !== b.g) ok = false;
        else for (let k = 0; ok && k < 16; k++) if (a.m.elements[k] !== b.m[k]) ok = false;
      }
      if (ok) return c.sh;
    }
  else SHARED.set(h, (list = []));
  /* pièces transformées directement dans les tableaux (avant : clone() d'une SphereGeometry reconstruisait d'abord
     une sphère par défaut, ~0,4 s au chargement) */
  const qs = parts.map(p => p.g),
    v = new THREE.Vector3(),
    nm = new THREE.Matrix3();
  let nv = 0,
    ni = 0;
  for (const q of qs) {
    nv += q.attributes.position.count;
    ni += q.index ? q.index.count : q.attributes.position.count;
  }
  const pos = new Float32Array(nv * 3),
    nor = new Float32Array(nv * 3),
    idx = nv > 65535 ? new Uint32Array(ni) : new Uint16Array(ni),
    spans = [];
  let o = 0,
    oi = 0;
  qs.forEach((q, qi) => {
    const P = q.attributes.position,
      N = q.attributes.normal,
      I = q.index,
      m = parts[qi].m;
    nm.getNormalMatrix(m);
    for (let k = 0; k < P.count; k++) {
      v.fromBufferAttribute(P, k).applyMatrix4(m);
      pos[(o + k) * 3] = v.x;
      pos[(o + k) * 3 + 1] = v.y;
      pos[(o + k) * 3 + 2] = v.z;
      v.fromBufferAttribute(N, k).applyMatrix3(nm).normalize();
      nor[(o + k) * 3] = v.x;
      nor[(o + k) * 3 + 1] = v.y;
      nor[(o + k) * 3 + 2] = v.z;
    }
    if (I) for (let k = 0; k < I.count; k++) idx[oi + k] = I.getX(k) + o;
    else for (let k = 0; k < P.count; k++) idx[oi + k] = k + o;
    oi += I ? I.count : P.count;
    spans.push([o, P.count]);
    o += P.count;
  });
  const sh = {
    pos: new THREE.BufferAttribute(pos, 3),
    nor: new THREE.BufferAttribute(nor, 3),
    idx: new THREE.BufferAttribute(idx, 1),
    spans,
    nv,
    box: null,
    sphere: null,
  };
  list.push({ parts: parts.map(p => ({ g: p.g, m: p.m.elements.slice() })), sh });
  return sh;
}
export function partsMesh(parts) {
  const sh = sharedParts(parts),
    col = new Uint8Array(sh.nv * 3),
    ranges = [];
  parts.forEach((p, i) => {
    const [s, n] = sh.spans[i],
      c = new THREE.Color(p.c),
      r = Math.round(c.r * 255),
      gg = Math.round(c.g * 255),
      b = Math.round(c.b * 255);
    for (let k = s * 3, e = (s + n) * 3; k < e; k += 3) {
      col[k] = r;
      col[k + 1] = gg;
      col[k + 2] = b;
    }
    ranges.push({ role: p.role, s, n });
  });
  const g = new THREE.BufferGeometry();
  g.setIndex(sh.idx);
  g.setAttribute('position', sh.pos);
  g.setAttribute('normal', sh.nor);
  g.setAttribute('color', new THREE.BufferAttribute(col, 3, true));
  g.userData.ranges = ranges;
  if (!sh.box) {
    g.computeBoundingBox();
    g.computeBoundingSphere();
    sh.box = g.boundingBox;
    sh.sphere = g.boundingSphere;
  }
  g.boundingBox = sh.box.clone();
  g.boundingSphere = sh.sphere.clone();
  const m = new THREE.Mesh(g, PM);
  m.castShadow = true;
  return m;
}
/* coiffures retirées du salon (laides ou identiques à une autre avec le corps réaliste) → coiffure équivalente */
const HAIR_ALIAS = { slick: 'short', sidepart: 'short', spiky: 'short', curly: 'short', afro: 'buzz' };
export const SKINS = [0xf1d2b6, 0xe8bf9c, 0xdeaa80, 0xcd9466, 0xbb7d52];
/* tenue de soirée (bar, discothèque) : robe courte ou camisole + mini-jupe, chemise ajustée ; couleurs de party.
   Renvoie [haut, bas, options de person()] */
const PARTY_F = [0x111111, 0xc2185b, 0xd4af37, 0xb71c1c, 0xe0e0e0, 0x6a1b9a, 0x00897b, 0xff4081];
const PARTY_M = [0x111111, 0xfafafa, 0x1a237e, 0x4a148c, 0x263238, 0x8b0000, 0x37474f];
export function partyLook(fem, k = Math.floor(Math.random() * 8)) {
  if (fem) {
    const dress = k % 3 !== 1,
      c = PARTY_F[k % PARTY_F.length];
    return [
      c,
      dress ? c : 0x111111,
      { party: true, top: dress ? 'dress' : 'tank', skirt: true, hoops: true, bracelet: true },
    ];
  }
  return [
    PARTY_M[k % PARTY_M.length],
    k % 2 ? 0x15151a : 0x2b2b33,
    { party: true, top: ['t', 'long', 'tank', 'long'][k % 4], chain: k % 3 === 0, hat: false, shades: false },
  ];
}
export function person(shirt, pants, skin = 0xe8bf9c, hair = 0x3b2a1a, fem = false, o = {}) {
  const g = new THREE.Group(),
    R = Math.random;
  const S = (r, w = 16, h = 12) => gc('S' + r + w, () => new THREE.SphereGeometry(r, w, h));
  const pick = a => a[Math.floor(R() * a.length)];
  if (o.uniform === 'police') {
    shirt = 0x8fb8e0; /* chemise bleu pâle, pantalon marine */
    pants = 0x1b2440;
  } else if (o.uniform === 'waiter') {
    shirt = 0xf4f4f4;
    pants = 0x15151a;
  }
  const build =
    o.build ||
    (fem
      ? pick(['fit', 'avg', 'fit'])
      : pick(['muscle', 'fit', 'fit', 'avg', 'avg', 'thin'])); /* hommes : du musclé au normal */
  const swim = !!o.swim,
    kidF = fem && o.h > 0 && o.h < 0.8 /* fillette : jamais de poitrine (règle de Jul), donc ni bikini ni seins nus */,
    bikini = swim && fem && !kidF && !!o.bikini,
    topless = swim && fem && !kidF && !!o.topless;
  const top = o.greek
    ? 'dress'
    : swim
      ? fem
        ? 'swimsuit'
        : 'shirtless'
      : o.uniform
        ? 'long'
        : o.top ||
          pick(fem ? ['t', 'long', 'tank', 'dress', 'jacket', 't'] : ['t', 'long', 'tank', 'hoodie', 'jacket', 't']);
  const skirt =
      !swim && (top === 'dress' || (o.skirt !== undefined ? !!o.skirt && !o.uniform : fem && !o.uniform && R() < 0.4)),
    style0 = o.style || (fem ? pick(['long', 'pony', 'bun']) : pick(['short', 'buzz', 'slick'])),
    style = HAIR_ALIAS[style0] || style0;
  let beard = !fem && R() < 0.35,
    hat = !fem && R() < 0.3,
    shades = R() < (swim ? 0.5 : 0.15),
    chain = !fem && R() < 0.22;
  if (o.plain || o.uniform) {
    hat = shades = chain = false;
  }
  if (o.plain) beard = false;
  if (o.uniform === 'police') hat = true;
  if (o.beard !== undefined) beard = o.beard;
  if (o.hat !== undefined) hat = o.hat;
  if (o.shades !== undefined) shades = o.shades;
  if (o.chain !== undefined) chain = o.chain;
  const shoe = swim
    ? skin
    : o.shoe != null
      ? o.shoe
      : o.uniform
        ? 0x111111
        : pick([0x2b2b2b, 0x6b4a33, 0xf2f2f2, 0x1f3a5f, 0xb3261e]);
  const bx = { fit: 1.08, big: 1.15, muscle: 1.25, thin: 0.88, avg: 1 }[build] * 1.2,
    bel = build === 'big' ? 0.05 : build === 'thin' ? -0.015 : 0;
  let hp = fem ? 0.212 : 0.19 /* femmes : hanches plus rondes, taille plus fine (sablier) */,
    wa = (fem ? 0.14 : 0.158) + bel,
    ch = fem ? (build === 'thin' ? 0.16 : 0.172) : { fit: 0.205, muscle: 0.238, thin: 0.175 }[build] || 0.19,
    sh = fem ? (build === 'thin' ? 0.185 : 0.198) : { fit: 0.25, muscle: 0.278, thin: 0.21 }[build] || 0.228,
    H = 1.6;
  hp *= 1.16;
  wa *= 1.2;
  ch *= 1.17;
  sh *= 1.13;
  const longS = top === 'long' || top === 'hoodie' || top === 'jacket',
    armSkin = top === 'tank' || top === 'dress' || swim;
  const legs = [],
    arms = [];
  for (const sx of [-1, 1]) {
    const p = new THREE.Group();
    p.position.set(sx * 0.1 * bx, 0.82, 0);
    p.add(
      partsMesh([
        {
          g: lathe('leg3', [
            [0, -0.8],
            [0.05, -0.795],
            [0.055, -0.73],
            [0.066, -0.58],
            [0.072, -0.5],
            [0.064, -0.42],
            [0.068, -0.38],
            [0.09, -0.22],
            [0.1, -0.07],
            [0.096, 0],
            [0, 0.02],
          ]),
          m: mx(0, 0, 0, bx, 1, bx * 0.95),
          c: skirt || swim ? skin : pants,
          role: skirt || swim ? 'skin' : 'pants',
        },
        ...(swim && !fem
          ? [
              {
                g: lathe('shorts', [
                  [0.104, -0.34],
                  [0.112, -0.22],
                  [0.112, -0.06],
                  [0.103, 0.02],
                  [0, 0.03],
                ]),
                m: mx(0, 0, 0, bx, 1, bx * 0.95),
                c: pants,
                role: 'pants',
              },
            ]
          : []),
        { g: S(0.066), m: mx(0, -0.785, 0.05, 1, 0.6, 1.9), c: shoe, role: 'shoe' },
        {
          g: gc('sole3', () => new THREE.BoxGeometry(0.115, 0.03, 0.28)),
          m: mx(0, -0.82, 0.05),
          c: swim ? skin : 0x1a1a1a,
          role: 'sole',
        },
      ]),
    );
    g.add(p);
    legs.push(p);
  }
  const bracelet = o.bracelet !== undefined ? o.bracelet : !o.uniform && !o.plain && R() < 0.45,
    hoops = o.hoops !== undefined ? o.hoops : fem && !o.uniform && R() < 0.55;
  for (const sx of [-1, 1]) {
    const p = new THREE.Group();
    p.position.set(sx * (sh + 0.008), 1.33, 0);
    p.rotation.z = sx * 0.08;
    const ac = armSkin ? skin : shirt,
      ar = armSkin ? 'skin' : 'shirt';
    const ps = [
      { g: S(0.068), m: mx(0, 0, 0, bx, bx, bx), c: ac, role: ar },
      {
        g: lathe('uarm3', [
          [0, -0.31],
          [0.042, -0.3],
          [0.048, -0.2],
          [0.057, -0.12],
          [0.06, -0.04],
          [0.045, 0.03],
          [0, 0.04],
        ]),
        m: mx(0, 0, 0, bx, 1, bx),
        c: longS ? shirt : skin,
        role: longS ? 'shirt' : 'skin',
      },
    ];
    const fps = [
      {
        g: lathe('farm3', [
          [0, -0.58],
          [0.032, -0.575],
          [0.035, -0.46],
          [0.045, -0.36],
          [0.044, -0.3],
          [0, -0.29],
        ]),
        m: mx(0, 0, 0, bx, 1, bx),
        c: longS ? shirt : skin,
        role: longS ? 'shirt' : 'skin',
      },
      { g: S(0.045, 12, 8), m: mx(0, -0.63, 0.005, 0.75, 1.25, 0.5), c: skin, role: 'skin' },
      { g: S(0.018, 8, 6), m: mx(-sx * 0.024, -0.605, 0.022, 1, 1.5, 1, 0.3), c: skin, role: 'skin' },
    ];
    if (bracelet && sx < 0)
      fps.push({
        g: gc('brace', () => new THREE.TorusGeometry(0.044, 0.009, 6, 16)),
        m: mx(0, -0.575, 0, bx, 1, bx, PI / 2),
        c: 0xd4af37,
        role: 'brace',
      });
    if (top === 't')
      ps.push({
        g: lathe('slv3', [
          [0.055, -0.15],
          [0.06, -0.08],
          [0.064, 0],
          [0.05, 0.035],
          [0, 0.045],
        ]),
        m: mx(0, 0, 0, bx, 1, bx),
        c: shirt,
        role: 'shirt',
      });
    p.add(partsMesh(ps));
    {
      const fo = new THREE.Group();
      fo.position.y = -0.3;
      const fm = partsMesh(fps);
      fm.position.y = 0.3;
      fo.add(fm);
      p.add(fo);
      p.userData.fore = fo;
    }
    g.add(p);
    arms.push(p);
  }
  const hd = (x, y, z) => [x, H + y, z];
  const at = (geo, [x, y, z], sx, sy, sz, c, role, rx = 0, rz = 0) => ({
    g: geo,
    m: mx(x, y, z, sx, sy, sz, rx, 0, rz),
    c,
    role,
  });
  const tk = `${hp}${wa}${ch}${sh}`;
  const body = [
    {
      g: lathe('pel3' + hp, [
        [0, 0.74],
        [0.13, 0.755],
        [hp - 0.005, 0.8],
        [hp, 0.85],
        [hp - 0.01, 0.9],
        [0, 0.91],
      ]),
      m: mx(0, 0, 0, bx * 0.98, 1, 0.68),
      c: top === 'dress' || top === 'swimsuit' || bikini || topless ? shirt : pants,
      role: top === 'dress' || top === 'swimsuit' || bikini || topless ? 'shirt' : 'pants',
    },
    {
      g: lathe('tor3' + tk, [
        [0, 0.8],
        [hp + 0.012, 0.815],
        [hp + 0.004, 0.87],
        [wa, 0.97],
        [wa + 0.006, 1.06],
        [ch, 1.22],
        [sh, 1.32],
        [sh - 0.04, 1.39],
        [0.1, 1.44],
        [0, 1.45],
      ]),
      m: mx(0, 0, 0, 1, 1, 0.7),
      c: top === 'shirtless' || bikini || topless ? skin : shirt,
      role: top === 'shirtless' || bikini || topless ? 'skin' : 'shirt',
    },
    {
      g: gc('neck3', () => new THREE.CylinderGeometry(0.053, 0.062, 0.13, 12)),
      m: mx(0, 1.47, 0, bx, 1, bx),
      c: skin,
      role: 'skin',
    },
    at(S(0.118, 22, 18), hd(0, 0, 0), 0.9, 1.08, 0.98, skin, 'skin'),
    at(S(0.028, 8, 6), hd(-0.106, -0.01, -0.005), 0.45, 1, 0.8, skin, 'skin'),
    at(S(0.028, 8, 6), hd(0.106, -0.01, -0.005), 0.45, 1, 0.8, skin, 'skin'),
    at(S(0.018, 8, 6), hd(0, -0.022, 0.112), 0.85, 1.1, 1.35, skin, 'skin'),
    at(S(0.017, 10, 8), hd(-0.04, 0.012, 0.1), 1.1, 0.7, 0.55, 0xf4f1ec, 'eyew'),
    at(S(0.017, 10, 8), hd(0.04, 0.012, 0.1), 1.1, 0.7, 0.55, 0xf4f1ec, 'eyew'),
    at(S(0.0105, 8, 6), hd(-0.04, 0.011, 0.108), 1, 1, 0.5, 0x2e2016, 'eye'),
    at(S(0.0105, 8, 6), hd(0.04, 0.011, 0.108), 1, 1, 0.5, 0x2e2016, 'eye'),
    at(
      gc('brow3', () => new THREE.BoxGeometry(0.046, 0.012, 0.014)),
      hd(-0.041, 0.036, 0.106),
      1,
      1,
      1,
      hair,
      'brow',
      0,
      0.12,
    ),
    at(
      gc('brow3', () => new THREE.BoxGeometry(0.046, 0.012, 0.014)),
      hd(0.041, 0.036, 0.106),
      1,
      1,
      1,
      hair,
      'brow',
      0,
      -0.12,
    ),
    at(
      gc('mouth3', () => new THREE.BoxGeometry(0.04, 0.008, 0.01)),
      hd(0, -0.058, 0.098),
      1,
      1,
      1,
      0x9a5048,
      'mouth',
    ),
  ];
  /* bikini : haut deux-pièces (bande sur la poitrine), ventre à découvert */
  if (bikini && !topless)
    body.push({
      g: lathe('bik3' + tk, [
        [(wa + ch) / 2 + 0.012, 1.12],
        [ch + 0.012, 1.2],
        [ch + 0.008, 1.24],
        [(ch + sh) / 2 + 0.006, 1.27],
      ]),
      m: mx(0, 0, 0, 1, 1, 0.72),
      c: shirt,
      role: 'shirt',
    });
  if (topless) {
    const areola = 0xb07a6a,
      tip = 0x9a5f55,
      yChest = 1.22,
      xOff = ch * 0.55,
      zOff = 0.11;
    for (const sx of [-1, 1]) {
      body.push(
        {
          g: S(0.028, 12, 10),
          m: mx(sx * xOff, yChest, zOff, 1.15, 0.85, 0.55),
          c: areola,
          role: 'skin',
        },
        {
          g: S(0.012, 10, 8),
          m: mx(sx * xOff, yChest, zOff + 0.012, 1, 0.9, 0.9),
          c: tip,
          role: 'skin',
        },
      );
    }
  }

  const iHair = body.length;
  {
    const capK = { buzz: 0.5, mohawk: 0.45, spiky: 0.5 }[style] || 0.56;
    if (style !== 'bald')
      body.push(
        at(
          gc('cap3' + capK, () => new THREE.SphereGeometry(0.127, 22, 14, 0, PI * 2, 0, PI * capK)),
          hd(0, style === 'slick' ? 0.02 : 0.012, -0.01),
          0.96,
          1.06,
          1.06,
          hair,
          'hair',
          -0.62,
        ),
      );
    const hsh = (th, yo, sy) =>
      at(
        gc('hsh' + th, () => new THREE.SphereGeometry(0.135, 22, 14, PI / 2 + 0.85, PI * 2 - 1.7, 0, PI * th)),
        hd(0, yo, -0.012),
        1,
        sy,
        1.05,
        hair,
        'hair',
      );
    if (style === 'slick') body.push(at(S(0.05), hd(0, 0.1, 0.06), 1.6, 0.6, 1.1, hair, 'hair'));
    if (style === 'long')
      body.push(
        hsh(0.66, 0.005, 1.05),
        at(
          gc('hl3', () => new THREE.CapsuleGeometry(0.08, 0.2, 4, 12)),
          hd(0, -0.11, -0.062),
          1.5,
          1,
          0.7,
          hair,
          'hair',
        ),
      );
    if (style === 'bob') body.push(hsh(0.68, 0.0, 1.0));
    if (style === 'pony')
      body.push(
        at(S(0.045), hd(0, 0.01, -0.125), 1, 1, 1, hair, 'hair'),
        at(
          gc('hp3', () => new THREE.CapsuleGeometry(0.04, 0.18, 4, 10)),
          hd(0, -0.105, -0.16),
          1,
          1,
          1,
          hair,
          'hair',
          0.35,
        ),
      );
    if (style === 'bun') body.push(at(S(0.058), hd(0, 0.13, -0.055), 1, 1, 1, hair, 'hair'));
    if (style === 'plume')
      /* chignon en panache : grosse masse bouffante relevée et rejetée vers l'arrière, retenue par un ruban blanc */
      body.push(
        at(S(0.1), hd(0, 0.13, -0.07), 1.05, 0.7, 1.15, hair, 'hair', -0.4),
        at(S(0.1), hd(0, 0.21, -0.18), 0.85, 1.1, 0.95, hair, 'hair', -1.05),
        at(
          gc('hband', () => new THREE.TorusGeometry(0.085, 0.016, 6, 22)),
          hd(0, 0.16, -0.11),
          1,
          1,
          1,
          0xffffff,
          'hair',
          PI / 2 - 0.55,
        ),
      );
    if (style === 'manbun') body.push(at(S(0.045), hd(0, 0.095, -0.115), 1, 1, 1, hair, 'hair'));
    if (style === 'mohawk') body.push(at(S(0.05), hd(0, 0.12, -0.005), 0.42, 1.15, 2.5, hair, 'hair', -0.25));
    if (style === 'spiky')
      for (let k = 0; k < 8; k++) {
        const a = (k / 7) * PI * 2,
          r = k ? 0.075 : 0;
        body.push(
          at(
            gc('spk', () => new THREE.ConeGeometry(0.03, 0.1, 6)),
            hd(Math.cos(a) * r, 0.128 - (r ? 0.02 : 0), Math.sin(a) * r - 0.01),
            1,
            1,
            1,
            hair,
            'hair',
            r ? Math.sin(a) * 0.7 : 0,
            r ? -Math.cos(a) * 0.7 : 0,
          ),
        );
      }
    if (style === 'mullet')
      body.push(
        at(
          gc('mul', () => new THREE.CapsuleGeometry(0.065, 0.1, 4, 10)),
          hd(0, -0.1, -0.085),
          1.6,
          1,
          0.7,
          hair,
          'hair',
        ),
      );
    if (style === 'sidepart') body.push(at(S(0.05), hd(0.035, 0.105, 0.045), 1.9, 0.55, 1.3, hair, 'hair', 0, -0.3));
    if (style === 'pigtails')
      for (const sx of [-1, 1])
        body.push(
          at(S(0.04), hd(sx * 0.125, 0.0, -0.04), 1, 1, 1, hair, 'hair'),
          at(
            gc('pgt', () => new THREE.CapsuleGeometry(0.035, 0.16, 4, 8)),
            hd(sx * 0.15, -0.11, -0.045),
            1,
            1,
            1,
            hair,
            'hair',
            0,
            sx * 0.25,
          ),
        );
    if (style === 'braids')
      for (const sx of [-1, 1])
        for (let k = 0; k < 5; k++)
          body.push(at(S(0.03, 8, 6), hd(sx * 0.06, -0.06 - k * 0.055, -0.115 + k * 0.004), 1, 1.25, 1, hair, 'hair'));
  }
  if (hoops)
    for (const sx of [-1, 1])
      body.push(
        at(
          gc('hoop', () => new THREE.TorusGeometry(0.02, 0.004, 6, 14)),
          hd(sx * 0.108, -0.045, 0),
          1,
          1,
          1,
          0xd4af37,
          'hoop',
          0,
          PI / 2,
        ),
      );
  if (o.greek) {
    body.push(
      at(
        gc('crown', () => new THREE.TorusGeometry(0.128, 0.012, 6, 28)),
        hd(0, 0.07, -0.01),
        1,
        1,
        1.05,
        0x4f8a3a,
        'crown',
        PI / 2 + 0.25,
      ),
    );
    for (let k = 0; k < 7; k++) {
      const a = (k / 7) * PI * 2;
      body.push(
        at(
          S(0.018, 8, 6),
          hd(Math.cos(a) * 0.128, 0.07 + Math.sin(a) * 0.03, -0.01 + Math.sin(a) * 0.128),
          1,
          1,
          1,
          [0xf48fb1, 0xffffff, 0xffd54f][k % 3],
          'crown',
        ),
      );
    }
    body.push(
      at(
        gc('sash', () => new THREE.TorusGeometry(0.17, 0.012, 6, 24)),
        [0, 0.98, 0],
        1.08,
        1,
        0.75,
        0xd4af37,
        'sash',
        PI / 2,
      ),
    );
    body.push(
      at(
        gc('drape', () => new THREE.BoxGeometry(0.045, 0.5, 0.03)),
        [0.08, 1.2, ch * 0.7 + 0.004],
        1,
        1,
        1,
        shirt,
        'shirt',
        0,
        -0.45,
      ),
    );
  }
  const iHairEnd = body.length,
    iBeard = body.length;
  if (beard) {
    const bc = beard === 'stubble' ? new THREE.Color(skin).lerp(new THREE.Color(hair), 0.4).getHex() : hair,
      br = beard === 'stubble' ? 'stub' : 'hair';
    if (beard === true || beard === 'full' || beard === 'stubble')
      body.push(
        at(
          gc('beard', () => new THREE.SphereGeometry(0.121, 20, 10, 0, PI * 2, PI * 0.56, PI * 0.3)),
          hd(0, 0.004, 0.004),
          0.92,
          1.08,
          1.0,
          bc,
          br,
        ),
      );
    if (beard !== 'stubble')
      body.push(
        at(
          gc('stache', () => new THREE.BoxGeometry(0.05, 0.012, 0.012)),
          hd(0, -0.042, 0.104),
          beard === 'stache' ? 1.3 : 1,
          beard === 'stache' ? 1.5 : 1,
          1,
          hair,
          'hair',
        ),
      );
    if (beard === 'goatee') body.push(at(S(0.03), hd(0, -0.088, 0.088), 1.1, 1.3, 0.8, hair, 'hair'));
  }
  const iHat = body.length;
  if (hat) {
    const hc =
        o.hatC != null
          ? o.hatC
          : o.uniform === 'police'
            ? 0x1d2b4a
            : pick([0x1b1b1b, 0xb3261e, 0x1f3a5f, 0xffffff, 0x2e7d32]),
      ht = hat === true ? 'cap' : hat,
      cyl = (a, b, h, n = 20) => gc('cyl' + a + b + h, () => new THREE.CylinderGeometry(a, b, h, n));
    if (o.uniform === 'police')
      body.push(
        at(
          gc('hbadge', () => new THREE.BoxGeometry(0.035, 0.035, 0.01)),
          hd(0, 0.08, 0.128),
          1,
          1,
          1,
          0xe0b23a,
          'badge',
          -0.3,
        ),
      );
    if (ht === 'cap')
      body.push(
        at(
          gc('hat', () => new THREE.SphereGeometry(0.132, 20, 10, 0, PI * 2, 0, PI * 0.5)),
          hd(0, 0.035, -0.005),
          0.97,
          0.95,
          1.04,
          hc,
          'hat',
        ),
        at(
          gc('brim', () => new THREE.BoxGeometry(0.15, 0.014, 0.12)),
          hd(0, 0.04, 0.135),
          1,
          1,
          1,
          hc,
          'hat',
          -0.12,
        ),
      );
    if (ht === 'tuque' || ht === 'beanie')
      body.push(
        at(
          gc('tuq', () => new THREE.SphereGeometry(0.134, 20, 10, 0, PI * 2, 0, PI * 0.55)),
          hd(0, 0.03, -0.008),
          0.97,
          ht === 'tuque' ? 1.2 : 1.02,
          1.04,
          hc,
          'hat',
        ),
        at(
          gc('tqb', () => new THREE.TorusGeometry(0.124, 0.022, 8, 24)),
          hd(0, 0.035, -0.008),
          0.97,
          1.04,
          1,
          hc,
          'hat',
          PI / 2 + 0.05,
        ),
      );
    if (ht === 'tuque') body.push(at(S(0.042, 10, 8), hd(0, 0.2, -0.02), 1, 1, 1, 0xffffff, 'pom'));
    if (ht === 'cowboy')
      body.push(
        at(cyl(0.095, 0.115, 0.13), hd(0, 0.135, -0.005), 1, 1, 1.05, hc, 'hat'),
        at(cyl(0.25, 0.25, 0.014, 28), hd(0, 0.072, -0.005), 1, 1, 0.85, hc, 'hat'),
        at(cyl(0.117, 0.117, 0.025), hd(0, 0.09, -0.005), 1, 1, 1.05, 0x3e2723, 'band'),
      );
    if (ht === 'fedora')
      body.push(
        at(cyl(0.1, 0.118, 0.12), hd(0, 0.13, -0.005), 1, 1, 1.05, hc, 'hat'),
        at(cyl(0.18, 0.18, 0.012, 24), hd(0, 0.075, -0.005), 1, 1, 1, hc, 'hat'),
        at(cyl(0.12, 0.12, 0.03), hd(0, 0.09, -0.005), 1, 1, 1.05, 0x111111, 'band'),
      );
    if (ht === 'tophat')
      body.push(
        at(cyl(0.105, 0.105, 0.24), hd(0, 0.19, -0.005), 1, 1, 1.05, hc, 'hat'),
        at(cyl(0.165, 0.165, 0.012, 24), hd(0, 0.075, -0.005), 1, 1, 1, hc, 'hat'),
        at(cyl(0.107, 0.107, 0.035), hd(0, 0.1, -0.005), 1, 1, 1.05, 0xc62828, 'band'),
      );
    if (ht === 'helmet')
      /* casque de football : coque arrondie qui descend sur les oreilles + grille devant le visage */
      body.push(
        at(
          gc('helm', () => new THREE.SphereGeometry(0.152, 16, 10, 0, PI * 2, 0, PI * 0.64)),
          hd(0, 0.012, -0.012),
          1,
          1.02,
          1.08,
          hc,
          'hat',
        ),
        at(
          gc('hmask', () => new THREE.BoxGeometry(0.17, 0.014, 0.016)),
          hd(0, -0.03, 0.152),
          1,
          1,
          1,
          0xb0b0b0,
          'band',
        ),
        at(
          gc('hmask', () => null),
          hd(0, -0.075, 0.142),
          0.9,
          1,
          1,
          0xb0b0b0,
          'band',
        ),
        at(
          gc('hmaskv', () => new THREE.BoxGeometry(0.014, 0.07, 0.016)),
          hd(0, -0.052, 0.152),
          1,
          1,
          1,
          0xb0b0b0,
          'band',
        ),
      );
  }
  if (shades)
    body.push(
      at(
        gc('shades', () => new THREE.BoxGeometry(0.135, 0.032, 0.02)),
        hd(0, 0.014, 0.11),
        1,
        1,
        1,
        0x0c0c0c,
        'shades',
      ),
    );
  const iHeadEnd = body.length;
  if (chain)
    body.push(
      at(
        gc('chain', () => new THREE.TorusGeometry(0.085, 0.007, 6, 24)),
        [0, 1.4, 0.035],
        1,
        1,
        0.75,
        0xe0b23a,
        'chain',
        PI / 2 + 0.35,
      ),
    );
  if (top === 'hoodie') body.push(at(S(0.1), [0, 1.445, -0.1], 1.35, 0.6, 0.85, shirt, 'shirt'));
  if (skirt)
    body.push({
      g: o.greek
        ? lathe('robe', [
            [0, 0.1],
            [0.27, 0.11],
            [0.26, 0.35],
            [0.235, 0.62],
            [0.215, 0.82],
            [0.21, 0.9],
            [0, 0.91],
          ])
        : lathe('skirt3', [
            [0, 0.52],
            [0.27, 0.535],
            [0.25, 0.64],
            [0.215, 0.8],
            [0.21, 0.9],
            [0, 0.91],
          ]),
      m: mx(0, 0, 0, 1, 1, 0.8),
      c: top === 'dress' ? shirt : pants,
      role: top === 'dress' ? 'shirt' : 'pants',
    });
  const cz = ((wa + ch) / 2) * 0.7 + 0.006,
    crx = -Math.atan(((ch - wa) * 0.7) / 0.25);
  if (top === 'jacket')
    body.push(
      at(
        gc('panel', () => new THREE.BoxGeometry(0.1, 0.44, 0.012)),
        [0, 1.1, cz],
        1,
        1,
        1,
        pick([0xf4f4f4, 0xb0b7bd, 0x222222, 0xc0392b]),
        'inner',
        crx,
      ),
    );
  if (!skirt && !swim && (o.uniform || (o.belt !== undefined ? o.belt : R() < 0.6))) {
    body.push(
      at(
        gc('belt' + hp, () => new THREE.TorusGeometry(hp * 0.99, 0.014, 6, 28)),
        [0, 0.86, 0],
        bx * 0.98,
        1,
        0.68,
        0x1c1c1c,
        'belt',
        PI / 2,
      ),
      at(
        gc('buckle', () => new THREE.BoxGeometry(0.05, 0.035, 0.012)),
        [0, 0.86, hp * 0.68 + 0.008],
        1,
        1,
        1,
        0xc9a54a,
        'buckle',
      ),
    );
  }
  if (o.uniform === 'police')
    body.push(
      at(
        gc('cbadge', () => new THREE.BoxGeometry(0.04, 0.05, 0.01)),
        [0.085, 1.25, ch * 0.7 + 0.004],
        1,
        1,
        1,
        0xe0b23a,
        'badge',
        crx,
      ),
      at(
        gc('radio', () => new THREE.BoxGeometry(0.04, 0.07, 0.03)),
        [-0.09, 1.27, ch * 0.7 + 0.01],
        1,
        1,
        1,
        0x111111,
        'radio',
      ),
    );
  if (o.uniform === 'waiter')
    body.push(
      {
        g: lathe('vest' + tk, [
          [0, 0.85],
          [wa + 0.012, 0.86],
          [wa + 0.018, 1.06],
          [ch + 0.01, 1.22],
          [sh - 0.03, 1.31],
          [0.115, 1.37],
          [0, 1.375],
        ]),
        m: mx(0, 0, 0, 1, 1, 0.72),
        c: 0x15151a,
        role: 'vest',
      },
      at(
        gc('bow', () => new THREE.BoxGeometry(0.035, 0.025, 0.012)),
        [-0.022, 1.45, 0.062],
        1,
        1,
        1,
        0x111111,
        'bow',
        0,
        0.3,
      ),
      at(
        gc('bow', () => new THREE.BoxGeometry(0.035, 0.025, 0.012)),
        [0.022, 1.45, 0.062],
        1,
        1,
        1,
        0x111111,
        'bow',
        0,
        -0.3,
      ),
    );
  /* pièces de la tête gardées pour le corps réaliste (joueur et PNJ proches) */
  const headParts = {
    hair: body.slice(iHair, iHairEnd),
    beard: body.slice(iBeard, iHat),
    hat: body.slice(iHat, iHeadEnd),
  };
  const bodyMesh = partsMesh(body);
  g.add(bodyMesh);
  const hs = o.h || (o.plain ? 1 : fem ? 0.9 + R() * 0.08 : 0.93 + R() * 0.13);
  g.scale.setScalar(hs);
  g.userData = {
    legs,
    arms,
    hs,
    bodyMesh,
    headParts,
    look: {
      fem,
      style,
      beard,
      top,
      skirt,
      swim,
      bikini,
      topless,
      uniform: o.uniform || null,
      party: !!o.party,
      boss: !!o.boss /* complet-cravate (directeur de la banque, body.js bossKit) */,
      /* silhouette du corps réaliste des adultes : sablier (femmes) ; hommes selon la carrure (musclé, athlétique, normal) */
      shape:
        hs >= 0.8
          ? o.shape ||
            (fem ? pick(['curvy', 'curvyM', 'curvyS']) : { muscle: 'muscled', fit: 'athletic' }[build] || 'natural')
          : fem
            ? 'girl' /* enfant : torse plat (le modèle féminin de base a une poitrine) */
            : null,
      build,
      skin,
      hair,
      shirt,
      pants,
      shoe,
    },
    recolor(role, c) {
      const col = new THREE.Color(c);
      g.traverse(o => {
        const Rg = o.geometry && o.geometry.userData.ranges;
        if (!Rg) return;
        const a = o.geometry.attributes.color;
        for (const r of Rg) if (r.role === role) for (let k = r.s; k < r.s + r.n; k++) a.setXYZ(k, col.r, col.g, col.b);
        a.needsUpdate = true;
      });
    },
  };
  if (PV.curWhere >= 0) indoorPeople.push({ g, where: PV.curWhere });
  scene.add(g);
  PEOPLE.push(g);
  return g;
}
export function walkAnim(g, t, a) {
  const s = Math.sin(t) * a,
    { legs, arms } = g.userData;
  legs[0].rotation.x = s;
  legs[1].rotation.x = -s;
  arms[0].rotation.x = -s * 0.8;
  arms[1].rotation.x = s * 0.8;
}

export function init() {
  PM = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.62 });
}
