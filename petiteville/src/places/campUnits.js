import * as THREE from 'three';
import { gc } from '../characters.js';
import { PI, scene } from '../core/engine.js';
import { M, colliders, emit, once, tex } from '../core/textures.js';
import { addProp } from '../world/props.js';

/* ---------- Camping : modèles (roulottes, fifth wheels, tentes, tente-roulotte, mobilier de terrain) ----------
   Repère local d'une unité : longueur sur x (+x = avant, attelage), porte du côté +z. Rotation = multiple de PI/2
   (collisions en boîtes alignées). Tout groupe est positionné AVANT d'être ajouté à la scène (règle « tête dans la rue »). */

export function grp(x, z, rot = 0, parent = scene) {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  g.rotation.y = rot;
  parent.add(g);
  return g;
}
/* pièce (boîte) dans un groupe ; géométrie partagée par dimensions */
export function pc(g, w, h, d, mat, x, y, z, shadow = true) {
  const k = 'cb' + w + '_' + h + '_' + d;
  const m = new THREE.Mesh(
    gc(k, () => new THREE.BoxGeometry(w, h, d)),
    typeof mat === 'number' ? M(mat, 0.8) : mat,
  );
  m.position.set(x, y + h / 2, z);
  m.castShadow = shadow && h > 0.3;
  m.receiveShadow = true;
  g.add(m);
  return m;
}
/* collision d'une boîte locale (x0..x1, z0..z1) d'un groupe tourné d'un multiple de PI/2 */
export function colLocal(g, x0, x1, z0, z1, h) {
  const c = Math.round(Math.cos(g.rotation.y)),
    s = Math.round(Math.sin(g.rotation.y)),
    X = g.position.x,
    Z = g.position.z,
    xs = [],
    zs = [];
  for (const [lx, lz] of [
    [x0, z0],
    [x1, z0],
    [x0, z1],
    [x1, z1],
  ]) {
    xs.push(X + lx * c + lz * s);
    zs.push(Z - lx * s + lz * c);
  }
  const col = { x0: Math.min(...xs), x1: Math.max(...xs), z0: Math.min(...zs), z1: Math.max(...zs) };
  if (h !== undefined) col.h = h;
  colliders.push(col);
  return col;
}
/* point local → monde (pour les spots, sièges, portes) */
export function toWorld(g, lx, lz) {
  const c = Math.cos(g.rotation.y),
    s = Math.sin(g.rotation.y);
  return [g.position.x + lx * c + lz * s, g.position.z - lx * s + lz * c];
}
const DK = () => M(0x1d262e, 0.25, 0.3);
function wheelGeo() {
  return gc('campwheel', () => new THREE.CylinderGeometry(0.38, 0.38, 0.24, 12).rotateX(PI / 2));
}
function wheels(g, xs, W) {
  for (const x of xs)
    for (const s of [-1, 1]) {
      const w = new THREE.Mesh(wheelGeo(), M(0x161616, 0.95));
      w.position.set(x, 0.38, s * (W / 2 - 0.2));
      g.add(w);
    }
}
/* corps arrondi d'une roulotte (profil extrudé, partagé par longueur) */
function bodyGeo(k, L, H, W, fifth) {
  return gc('trl_' + k + L + '_' + H + '_' + W, () => {
    const x0 = -L / 2,
      x1 = L / 2,
      s = new THREE.Shape();
    s.moveTo(x0, 0.6);
    if (fifth) {
      const xg = x1 - 2.3;
      s.lineTo(xg, 0.6);
      s.lineTo(xg, 1.5);
      s.lineTo(x1 - 0.25, 1.5);
      s.quadraticCurveTo(x1, 1.5, x1, 1.85);
      s.lineTo(x1, H - 0.6);
      s.quadraticCurveTo(x1, H, x1 - 0.8, H);
    } else {
      s.lineTo(x1, 0.6);
      s.lineTo(x1, H - 0.75);
      s.quadraticCurveTo(x1, H, x1 - 0.75, H);
    }
    s.lineTo(x0 + 0.25, H);
    s.quadraticCurveTo(x0, H, x0, H - 0.25);
    s.closePath();
    const geo = new THREE.ExtrudeGeometry(s, {
      depth: W - 0.1,
      bevelEnabled: true,
      bevelThickness: 0.05,
      bevelSize: 0.05,
      bevelSegments: 1,
      curveSegments: 4,
    });
    geo.translate(0, 0, -(W - 0.1) / 2);
    return geo;
  });
}
/* auvent déroulé côté porte, guirlande de lumières, 2 poteaux (solides) ; retourne le groupe */
export function awning(g, xa, xb, W, top, color, bulbs = true) {
  const D = 2.4,
    y1 = top,
    y0 = top - 0.45,
    len = xb - xa,
    mid = (xa + xb) / 2;
  const cv = new THREE.Mesh(
    gc('awn' + len.toFixed(2), () => new THREE.BoxGeometry(len, 0.03, Math.hypot(D, y1 - y0))),
    M(color, 0.85),
  );
  cv.position.set(mid, (y0 + y1) / 2, W / 2 + D / 2);
  cv.rotation.x = Math.atan2(y1 - y0, D);
  cv.castShadow = true;
  g.add(cv);
  /* bande blanche au bord et tube enroulé contre la caisse */
  pc(g, len, 0.12, 0.04, 0xf4f4f4, mid, y0 - 0.12, W / 2 + D);
  const tube = new THREE.Mesh(
    gc('awnt' + len.toFixed(2), () => new THREE.CylinderGeometry(0.07, 0.07, len, 6).rotateZ(PI / 2)),
    M(0xe0e0e0, 0.5),
  );
  tube.position.set(mid, y1 + 0.02, W / 2 + 0.06);
  g.add(tube);
  for (const x of [xa + 0.1, xb - 0.1]) {
    pc(g, 0.05, y0, 0.05, M(0xb0bec5, 0.4, 0.6), x, 0, W / 2 + D - 0.05);
    colLocal(g, x - 0.12, x + 0.12, W / 2 + D - 0.17, W / 2 + D + 0.07);
  }
  if (bulbs) {
    const cols = [0xffd54f, 0xef5350, 0x66bb6a, 0x42a5f5];
    const n = Math.max(4, Math.round(len / 0.6));
    for (let k = 0; k < n; k++) {
      const b = new THREE.Mesh(
        gc('bulb', () => new THREE.SphereGeometry(0.05, 6, 4)),
        emit(cols[k % 4]),
      );
      b.position.set(xa + 0.2 + ((len - 0.4) * k) / (n - 1), y0 - 0.2 - 0.05 * Math.sin((k / (n - 1)) * PI), W / 2 + D);
      g.add(b);
    }
  }
}
/* roulotte de voyage (kind 'roul') ou fifth wheel (kind 'fifth') ; o.doorX pour placer la porte */
export function trailer(x, z, rot, o = {}) {
  const fifth = o.kind === 'fifth',
    L = o.L || (fifth ? 11 : 8.2),
    W = 2.45,
    H = fifth ? 3.45 : 3.1,
    acc = o.acc || 0x8d6e63,
    g = o.g || grp(x, z, rot),
    white = M(0xf2f1ec, 0.45),
    dk = DK();
  const b = new THREE.Mesh(bodyGeo(fifth ? 'f' : 'r', L, H, W, fifth), white);
  b.castShadow = b.receiveShadow = true;
  g.add(b);
  /* jupe sombre sous la caisse */
  pc(g, L - (fifth ? 2.4 : 0.2), 0.25, W - 0.3, 0x2b2b2b, fifth ? -1.15 : 0, 0.45, 0, false);
  const x0 = -L / 2,
    x1 = L / 2,
    doorX = o.doorX ?? (fifth ? x1 - 3.3 : x0 + L * 0.32);
  /* bandes décoratives des deux côtés */
  for (const s of [-1, 1]) {
    const Z = s * (W / 2 + 0.01);
    pc(g, L - 0.6, 0.14, 0.02, M(acc, 0.5), 0, 1.05, Z, false);
    pc(g, L - 1.6, 0.06, 0.02, M(0x3e2723, 0.5), -0.3, 1.26, Z, false);
    pc(g, (L - 2) * 0.5, 0.1, 0.02, M(acc, 0.5), -L * 0.18, H - 0.55, Z, false);
  }
  /* fenêtres */
  const winC = [
    [x0 + 0.9, 1.1],
    [doorX + (fifth ? -2.4 : 1.6), 1.3],
  ];
  for (const [wx, ww] of winC) pc(g, ww, 0.7, 0.02, dk, wx, 1.75, W / 2 + 0.02, false);
  for (const wx of [x0 + 1.5, 0.4, x1 - (fifth ? 1.4 : 1.6)]) pc(g, 1.1, 0.65, 0.02, dk, wx, 1.8, -W / 2 - 0.02, false);
  pc(g, 0.02, 0.6, 1.5, dk, x1 + 0.02, fifth ? 2.55 : 1.7, 0, false);
  pc(g, 0.02, 0.6, 1.5, dk, x0 - 0.02, 1.9, 0, false);
  /* porte + marches */
  pc(g, 0.72, 1.95, 0.03, M(0xfafafa, 0.4), doorX, 0.7, W / 2 + 0.03, false);
  pc(g, 0.3, 0.4, 0.02, dk, doorX, 1.95, W / 2 + 0.05, false);
  pc(g, 0.6, 0.06, 0.3, M(0x616161, 0.5, 0.5), doorX, 0.45, W / 2 + 0.2, false);
  pc(g, 0.6, 0.06, 0.3, M(0x616161, 0.5, 0.5), doorX, 0.2, W / 2 + 0.45, false);
  /* toit : climatiseur, lanterneau */
  pc(g, 0.8, 0.3, 0.9, 0xeeeeee, -0.5, H, 0);
  pc(g, 0.55, 0.12, 0.55, 0xb0bec5, x0 + 1.4, H, 0, false);
  if (fifth) {
    /* béquilles sous le col de cygne, glissières (slide-outs) */
    for (const s of [-1, 1]) pc(g, 0.1, 1.5, 0.1, 0x424242, x1 - 0.7, 0, s * 0.8);
    pc(g, 0.5, 0.1, 2, 0x424242, x1 - 0.7, 0.02, 0, false);
    pc(g, 3.6, 1.7, 0.5, white, x0 + 3, 1.0, -W / 2 - 0.25);
    pc(g, 2.6, 1.6, 0.45, white, x0 + 2.2, 1.05, W / 2 + 0.22);
    pc(g, 1.4, 0.6, 0.02, dk, x0 + 2.2, 1.75, W / 2 + 0.46, false);
    wheels(g, [-1.6, -0.75], W);
  } else {
    /* timon en A, bonbonnes de propane, béquille */
    for (const s of [-1, 1]) {
      const a = pc(g, 1.55, 0.1, 0.08, 0x333333, x1 + 0.7, 0.45, s * 0.42, false);
      a.rotation.y = -s * 0.5;
    }
    const tk = gc('propane', () => new THREE.CylinderGeometry(0.17, 0.17, 0.6, 8));
    for (const s of [-1, 1]) {
      const t = new THREE.Mesh(tk, M(0xeceff1, 0.4));
      t.position.set(x1 + 0.45, 0.95, s * 0.2);
      g.add(t);
    }
    pc(g, 0.08, 0.55, 0.08, 0x333333, x1 + 1.25, 0, 0, false);
    wheels(g, [-0.35, 0.45], W);
  }
  colLocal(g, x0, x1 + (fifth ? 0 : 1.4), -W / 2 - (fifth ? 0.5 : 0), W / 2 + (fifth ? 0.45 : 0));
  /* auvent : vers l'arrière pour un fifth wheel (porte près de l'avant), vers l'avant pour une roulotte */
  const len = Math.min(5, L * 0.5),
    awn = fifth ? [doorX - 0.6 - len, doorX - 0.6] : [doorX + 0.6, doorX + 0.6 + len];
  if (o.awning !== false) awning(g, awn[0], awn[1], W, fifth ? 2.85 : 2.7, acc);
  return { g, L, W, doorX, awn };
}
/* tente-roulotte : caisse basse, toile qui monte, 2 lits qui débordent aux bouts */
export function tentTrailer(x, z, rot, acc = 0x2e7d32) {
  const g = grp(x, z, rot),
    W = 2.1,
    L = 4.2,
    canvas = M(0xe8dcc0, 0.95),
    dk = DK();
  pc(g, L, 0.75, W, M(0xf4f4f2, 0.45), 0, 0.45, 0);
  pc(g, L + 0.02, 0.1, W + 0.02, M(acc, 0.5), 0, 0.85, 0, false);
  pc(g, L, 1.0, W - 0.1, canvas, 0, 1.2, 0);
  pc(g, L + 0.1, 0.12, W + 0.1, M(0xf4f4f2, 0.45), 0, 2.2, 0);
  for (const s of [-1, 1]) {
    const bunk = new THREE.Mesh(
      gc('ttbunk', () => new THREE.CylinderGeometry(0.75, 0.75, W - 0.2, 10, 1, false, 0, PI).rotateX(PI / 2)),
      canvas,
    );
    bunk.rotation.y = s > 0 ? PI / 2 : -PI / 2;
    bunk.rotation.order = 'YXZ';
    bunk.position.set(s * (L / 2), 1.2, 0);
    bunk.scale.set(1, 1, 1.25);
    bunk.castShadow = true;
    g.add(bunk);
    pc(g, 1.1, 0.06, W - 0.2, 0x9e9e9e, s * (L / 2 + 0.55), 1.15, 0, false);
    pc(g, 0.05, 1.15, 0.05, 0x9e9e9e, s * (L / 2 + 0.95), 0, 0.8, false);
    pc(g, 0.05, 1.15, 0.05, 0x9e9e9e, s * (L / 2 + 0.95), 0, -0.8, false);
  }
  pc(g, 1.4, 0.5, 0.02, dk, -0.6, 1.5, W / 2 - 0.03, false);
  pc(g, 0.6, 1.4, 0.02, M(0x8d6e63, 0.9), 1.1, 0.6, W / 2 + 0.01, false);
  pc(g, 1.3, 0.1, 0.08, 0x333333, L / 2 + 1.6, 0.45, 0, false);
  wheels(g, [0], W);
  colLocal(g, -L / 2 - 1.05, L / 2 + 1.05, -W / 2, W / 2);
  return g;
}
/* tente dôme (2 couleurs) ; retourne la porte (local +z) */
export function domeTent(x, z, rot, c1 = 0x1e88e5, c2 = 0x90a4ae, s = 1) {
  const g = grp(x, z, rot);
  const d = new THREE.Mesh(
    gc('dome', () => new THREE.SphereGeometry(1, 10, 5, 0, PI * 2, 0, PI / 2)),
    M(c1, 0.9),
  );
  d.scale.set(1.5 * s, 1.25 * s, 1.3 * s);
  d.castShadow = true;
  g.add(d);
  const fly = new THREE.Mesh(
    gc('domefly', () => new THREE.SphereGeometry(1, 10, 3, 0, PI * 2, 0, PI / 4)),
    M(c2, 0.85),
  );
  fly.scale.set(1.55 * s, 1.3 * s, 1.35 * s);
  g.add(fly);
  /* porte zippée (demi-ovale foncé) */
  const dr = new THREE.Mesh(
    gc('domedoor', () => new THREE.CircleGeometry(0.5, 10, 0, PI)),
    M(0x263238, 0.9),
  );
  dr.scale.set(1, 1.6, 1);
  dr.position.set(0, 0.02, 1.27 * s);
  dr.rotation.x = -0.25;
  g.add(dr);
  colLocal(g, -1.35 * s, 1.35 * s, -1.15 * s, 1.15 * s);
  return g;
}
/* tente familiale (murs droits + toit en pente) */
export function cabinTent(x, z, rot, c = 0x558b2f) {
  const g = grp(x, z, rot),
    cm = M(c, 0.95);
  pc(g, 3.6, 1.5, 2.8, cm, 0, 0, 0);
  const roof = new THREE.Mesh(
    gc('cabroof', () => new THREE.CylinderGeometry(1.62, 1.62, 3.6, 3).rotateZ(PI / 2)),
    M(0xd7ccc8, 0.9),
  );
  roof.rotation.x = PI;
  roof.scale.set(1, 0.55, 1.0);
  roof.position.set(0, 1.5 + 0.45, 0);
  roof.castShadow = true;
  g.add(roof);
  pc(g, 1.0, 1.3, 0.02, M(0x33691e, 0.9), 0.6, 0, 1.41, false);
  pc(g, 0.9, 0.45, 0.02, DK(), -1.0, 0.8, 1.41, false);
  for (const [px, pz] of [
    [-2.3, 2],
    [2.3, 2],
    [-2.3, -2],
    [2.3, -2],
  ]) {
    const r = pc(g, 0.02, 0.02, Math.hypot(0.8, 1.6), 0xeeeeee, px * 0.9, 0.7, pz * 0.85, false);
    r.rotation.x = 0.5 * Math.sign(pz);
  }
  colLocal(g, -1.85, 1.85, -1.45, 1.45);
  return g;
}
/* ---------- mobilier de terrain ---------- */
/* chaise de camping pliante (toile) ou chaise Adirondack (bois) ; face au local +z ; revole sous une auto */
export function campChair(x, z, a, kind = 0, c = 0x1565c0) {
  const g = grp(x, z, a),
    leg = M(0x37474f, 0.5, 0.5);
  if (kind === 0) {
    pc(g, 0.55, 0.05, 0.5, M(c, 0.9), 0, 0.42, 0, false);
    const bk = pc(g, 0.55, 0.55, 0.04, M(c, 0.9), 0, 0.47, -0.27, false);
    bk.rotation.x = -0.18;
    for (const s of [-1, 1]) {
      pc(g, 0.05, 0.04, 0.5, leg, s * 0.3, 0.62, 0, false);
      for (const t of [-1, 1]) {
        const l = pc(g, 0.03, 0.62, 0.03, leg, s * 0.28, 0, t * 0.2, false);
        l.rotation.x = t * 0.25;
      }
    }
    /* porte-gobelet */
    pc(g, 0.08, 0.06, 0.08, M(0x263238, 0.8), 0.34, 0.6, 0.15, false);
  } else {
    const wd = M(c, 0.75);
    for (let k = 0; k < 4; k++) pc(g, 0.6, 0.03, 0.11, wd, 0, 0.38 - k * 0.02, 0.2 - k * 0.13, false);
    for (let k = 0; k < 5; k++) {
      const s = pc(g, 0.1, 0.85, 0.03, wd, -0.24 + k * 0.12, 0.4, -0.32, false);
      s.rotation.x = -0.35;
    }
    for (const s of [-1, 1]) {
      pc(g, 0.12, 0.03, 0.72, wd, s * 0.36, 0.6, -0.02, false);
      pc(g, 0.06, 0.6, 0.06, wd, s * 0.36, 0, 0.28, false);
      pc(g, 0.06, 0.4, 0.06, wd, s * 0.33, 0, -0.3, false);
    }
  }
  addProp(g, 0.04, { snd: 340, bounce: 0.35 });
  const back = [x + Math.sin(a) * 0.85, z + Math.cos(a) * 0.85];
  return { x, z, a, h: kind === 0 ? 0.47 : 0.42, back, extra: 'chair' };
}
/* table à pique-nique en bois (axe local x), 4 places ; revole sous une auto */
export function picnicTable(x, z, rot, c = 0x8d6e4a) {
  const g = grp(x, z, rot),
    wd = M(c, 0.85);
  pc(g, 2, 0.06, 0.85, wd, 0, 0.72, 0);
  for (const s of [-1, 1]) {
    pc(g, 2, 0.05, 0.28, wd, 0, 0.42, s * 0.68, false);
    for (const t of [-1, 1]) {
      const l = pc(g, 0.08, 0.95, 0.08, wd, t * 0.75, -0.05, s * 0.3, false);
      l.rotation.x = s * 0.62;
    }
  }
  for (const t of [-1, 1]) pc(g, 0.06, 0.06, 1.6, wd, t * 0.75, 0.36, 0, false);
  addProp(g, 0.2, { snd: 260, bounce: 0.25 });
  const seats = [];
  for (const s of [-1, 1])
    for (const t of [-0.5, 0.5]) {
      const [wx, wz] = toWorld(g, t, s * 0.68),
        [bx, bz] = toWorld(g, t, s * 1.35),
        a = rot + (s > 0 ? PI : 0);
      seats.push({ x: wx, z: wz, a, h: 0.47, back: [bx, bz], extra: 'chair' });
    }
  return seats;
}
/* foyer en pierres avec bûches ; `flames` = groupe animé (caché quand le feu est éteint) */
export function firePit(x, z, lit = true) {
  const g = grp(x, z, 0);
  const ring = new THREE.Mesh(
    gc('firering', () => new THREE.TorusGeometry(0.62, 0.17, 5, 12).rotateX(PI / 2)),
    M(0x757575, 0.95),
  );
  ring.position.y = 0.12;
  ring.castShadow = true;
  g.add(ring);
  const ash = new THREE.Mesh(
    gc('fireash', () => new THREE.CircleGeometry(0.55, 12).rotateX(-PI / 2)),
    M(0x2b2b2b, 1),
  );
  ash.position.y = 0.05;
  g.add(ash);
  const lg = gc('firelog', () => new THREE.CylinderGeometry(0.07, 0.08, 0.8, 6).rotateZ(PI / 2));
  for (let k = 0; k < 3; k++) {
    const l = new THREE.Mesh(lg, M(0x4e342e, 0.95));
    l.position.y = 0.12;
    l.rotation.y = (k * PI) / 3;
    g.add(l);
  }
  const fl = new THREE.Group();
  fl.userData.fire = 1;
  fl.position.set(x, 0.12, z);
  for (const [c, r, h, ox, oz] of [
    [0xff6d00, 0.32, 0.9, 0, 0],
    [0xffab00, 0.2, 0.7, 0.12, 0.05],
    [0xffd600, 0.14, 0.5, -0.08, -0.06],
  ]) {
    const f = new THREE.Mesh(
      gc('flame' + r, () => new THREE.ConeGeometry(r, h, 6).translate(0, h / 2, 0)),
      once('flameM' + c, () => new THREE.MeshBasicMaterial({ color: c })),
    );
    f.position.set(ox, 0, oz);
    fl.add(f);
  }
  fl.visible = lit;
  scene.add(fl);
  colliders.push({ x0: x - 0.8, x1: x + 0.8, z0: z - 0.8, z1: z + 0.8, h: 0.3 });
  return { x, z, fl, lit };
}
/* borne électrique et d'eau du terrain */
export function powerPost(x, z, rot = 0) {
  const g = grp(x, z, rot);
  pc(g, 0.32, 1.05, 0.24, 0x8d8d8d, 0, 0, 0);
  pc(g, 0.26, 0.3, 0.05, 0x546e7a, 0, 0.6, 0.14, false);
  pc(g, 0.38, 0.06, 0.3, 0x5d4037, 0, 1.05, 0, false);
  const l = new THREE.Mesh(
    gc('pplamp', () => new THREE.BoxGeometry(0.12, 0.08, 0.12)),
    emit(0xfff3c4),
  );
  l.position.set(0, 1.15, 0);
  g.add(l);
  pc(g, 0.06, 0.4, 0.06, 0x1565c0, 0.22, 0, 0, false);
  addProp(g, 0.1, { snd: 520, bounce: 0.3 });
}
/* atlas des numéros de terrain : une seule texture pour tous les poteaux */
function numTex() {
  return once('campnum', () =>
    tex((c, S) => {
      c.fillStyle = '#2e5d34';
      c.fillRect(0, 0, S, S);
      c.font = 'bold 40px sans-serif';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      for (let k = 0; k < 64; k++) {
        const cx = (k % 8) * (S / 8),
          cy = Math.floor(k / 8) * (S / 8);
        c.fillStyle = '#f4ecd0';
        c.fillRect(cx + 3, cy + 3, S / 8 - 6, S / 8 - 6);
        c.fillStyle = '#2e5d34';
        c.fillText(String(k + 1), cx + S / 16, cy + S / 16 + 2);
      }
    }, 512),
  );
}
export function sitePost(x, z, n, rot = 0) {
  const g = grp(x, z, rot);
  pc(g, 0.14, 1.2, 0.14, 0x6d4c41, 0, 0, 0);
  const geo = gc('campnum' + n, () => {
    const q = new THREE.PlaneGeometry(0.42, 0.42),
      uv = q.attributes.uv,
      k = n - 1,
      u0 = (k % 8) / 8,
      v0 = 1 - (Math.floor(k / 8) + 1) / 8;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, u0 + uv.getX(i) / 8, v0 + uv.getY(i) / 8);
    return q;
  });
  const m = new THREE.Mesh(
    geo,
    once('campnumM', () => new THREE.MeshStandardMaterial({ map: numTex(), roughness: 0.8 })),
  );
  m.position.set(0, 1.05, 0.08);
  g.add(m);
  addProp(g, 0.06, { snd: 420, bounce: 0.3 });
}
/* drapeau du Québec (texture unique partagée) sur un mât */
function qcTex() {
  return once('qcflag', () =>
    tex((c, S) => {
      c.fillStyle = '#0b4ea2';
      c.fillRect(0, 0, S, S);
      c.fillStyle = '#ffffff';
      c.fillRect(S * 0.42, 0, S * 0.16, S);
      c.fillRect(0, S * 0.42, S, S * 0.16);
      for (const [x, y] of [
        [0.21, 0.21],
        [0.79, 0.21],
        [0.21, 0.79],
        [0.79, 0.79],
      ]) {
        const X = x * S,
          Y = y * S,
          r = S * 0.08;
        c.beginPath();
        c.ellipse(X, Y - r * 0.3, r * 0.35, r * 0.9, 0, 0, PI * 2);
        c.ellipse(X - r * 0.6, Y - r * 0.1, r * 0.3, r * 0.6, -0.6, 0, PI * 2);
        c.ellipse(X + r * 0.6, Y - r * 0.1, r * 0.3, r * 0.6, 0.6, 0, PI * 2);
        c.fill();
        c.fillRect(X - r * 0.8, Y + r * 0.35, r * 1.6, r * 0.25);
        c.fillRect(X - r * 0.12, Y + r * 0.35, r * 0.24, r * 0.7);
      }
    }, 256),
  );
}
export function qcFlag(x, z, h = 4.5) {
  const g = grp(x, z, 0);
  const p = new THREE.Mesh(
    gc('flagpole', () => new THREE.CylinderGeometry(0.04, 0.05, h, 6).translate(0, h / 2, 0)),
    M(0xcfd8dc, 0.3, 0.7),
  );
  p.castShadow = true;
  g.add(p);
  const f = new THREE.Mesh(
    gc('qcflaggeo', () => new THREE.PlaneGeometry(1.2, 0.8).translate(0.62, 0, 0)),
    once('qcflagM', () => new THREE.MeshStandardMaterial({ map: qcTex(), roughness: 0.8, side: THREE.DoubleSide })),
  );
  f.position.set(0, h - 0.45, 0);
  g.add(f);
  addProp(g, 0.06, { snd: 520, bounce: 0.3 });
  return f;
}
/* flamant rose en plastique (classique du camping) */
export function flamingo(x, z, a) {
  const g = grp(x, z, a),
    pink = M(0xf06292, 0.4);
  const body = new THREE.Mesh(
    gc('flambody', () => new THREE.SphereGeometry(0.16, 8, 6)),
    pink,
  );
  body.scale.set(1, 0.75, 1.5);
  body.position.set(0, 0.62, 0);
  g.add(body);
  const nk = pc(g, 0.04, 0.38, 0.04, pink, 0, 0.66, 0.16, false);
  nk.rotation.x = 0.3;
  const hd = new THREE.Mesh(
    gc('flamhead', () => new THREE.SphereGeometry(0.06, 6, 4)),
    pink,
  );
  hd.position.set(0, 1.04, 0.24);
  g.add(hd);
  pc(g, 0.03, 0.03, 0.1, 0x212121, 0, 1.02, 0.32, false);
  for (const s of [-1, 1]) pc(g, 0.015, 0.55, 0.015, 0x212121, s * 0.05, 0, 0, false);
  addProp(g, 0.01, { snd: 700, bounce: 0.5 });
}
/* BBQ au propane */
export function bbq(x, z, a) {
  const g = grp(x, z, a);
  pc(g, 0.9, 0.5, 0.55, 0x263238, 0, 0.45, 0);
  const lid = new THREE.Mesh(
    gc('bbqlid', () => new THREE.CylinderGeometry(0.27, 0.27, 0.88, 8, 1, false, 0, PI).rotateZ(PI / 2)),
    M(0x37474f, 0.4, 0.5),
  );
  lid.position.set(0, 0.95, 0);
  g.add(lid);
  for (const s of [-1, 1]) pc(g, 0.04, 0.45, 0.45, 0x424242, s * 0.42, 0, 0, false);
  pc(g, 0.35, 0.03, 0.5, 0x8d6e63, 0.62, 0.85, 0, false);
  addProp(g, 0.12, { snd: 300, bounce: 0.25 });
}
/* glacière */
export function cooler(x, z, a, c = 0xc62828) {
  const g = grp(x, z, a);
  pc(g, 0.7, 0.38, 0.42, M(c, 0.5), 0, 0, 0, false);
  pc(g, 0.72, 0.08, 0.44, 0xfafafa, 0, 0.38, 0, false);
  addProp(g, 0.04, { snd: 300, bounce: 0.3 });
}
/* corde à linge entre 2 poteaux, serviettes de plage */
export function clothesline(x, z, rot) {
  const g = grp(x, z, rot);
  for (const s of [-1, 1]) {
    pc(g, 0.08, 1.8, 0.08, 0x9e9e9e, s * 1.5, 0, 0);
    colLocal(g, s * 1.5 - 0.12, s * 1.5 + 0.12, -0.12, 0.12);
  }
  pc(g, 3, 0.01, 0.01, 0xeeeeee, 0, 1.75, 0, false);
  [0xff7043, 0x29b6f6, 0xffee58, 0xab47bc].forEach((c, k) =>
    pc(g, 0.5, 0.7, 0.02, M(c, 0.95), -1 + k * 0.65, 1.05, 0, false),
  );
}
/* tapis extérieur sous l'auvent (1 cm au-dessus du gravier) */
export function rug(x, z, w, d, c) {
  const m = new THREE.Mesh(
    gc('rug' + w + '_' + d, () => new THREE.BoxGeometry(w, 0.01, d)),
    M(c, 0.95),
  );
  m.position.set(x, 0.055, z);
  m.receiveShadow = true;
  scene.add(m);
}
