import * as THREE from 'three';
import { mergeBufferGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { PI, scene } from '../core/engine.js';
import { M, T, box, checker, colliders, label } from '../core/textures.js';
import { cars, spots } from './city.js';
import { mapLabels } from './zoo.js';
import { makeCar } from '../vehicles/car.js';
import { F1_TEAMS } from '../vehicles/f1car.js';
import { propPole, propSign } from '../world/props.js';
import { SKINS, person } from '../characters.js';
import { f1SeatSit, f1StartRace } from './f1Race.js';

/* ---------- CIRCUIT DES AURORES : piste de F1 au nord du Stade Boréal ----------
   Tracé original (x 240..430, z -160..-405) : ligne droite des stands au sud (vers l'ouest), estrades entre la piste et
   le stade de football, stands (8 garages ouverts) dans l'infield. Courbe de Catmull-Rom fermée échantillonnée aux 2 m :
   F1.P (points), F1.T (tangentes), F1.Nn (normales vers la gauche), F1.K (courbure signée), F1.V (vitesse max conseillée,
   utilisée par les pilotes du jeu). L'échantillon 0 est sur la ligne de départ. */
export const F1 = {
  hw: 6.5, // demi-largeur de la piste
  WL: 11, // distance des glissières au centre
  wall: null, // [extérieur (+), intérieur (−)][échantillon] : glissière présente
  N: 0,
  ds: 2,
  len: 0,
  P: [],
  T: [],
  Nn: [],
  K: [],
  V: [],
  cars: [], // 8 monoplaces (une par écurie), rangées dans les garages
  garages: [], // [x, z, h] place de chaque auto au garage
  grid: [], // [x, z, h] places de la grille de départ
  lights: [], // 5 feux du portique de départ
  lightM: [],
  podium: null, // {x, z, steps: [[x, y, z]], drivers: [person, person]}
  seats: [], // places libres dans les estrades [x, y, z]
  grp: null,
  det: null,
  box: [236, 436, -412, -158],
  fenceL: null, // boîtes du grillage (fusionnées avec celles de l allée)
  aurora: [], // matériaux des arches des Aurores (pulsent)
  gate: [297.5, -173.7], // entrée (portail) au bout de l'allée venant de la place des stades
};
const CTRL = [
  [340, -182],
  [300, -182],
  [262, -190],
  [248, -215],
  [262, -240],
  [300, -246],
  [324, -256],
  [332, -278],
  [316, -298],
  [284, -304],
  [250, -314],
  [240, -345],
  [258, -385],
  [300, -400],
  [360, -402],
  [410, -395],
  [428, -370],
  [420, -335],
  [392, -322],
  [368, -302],
  [374, -272],
  [405, -256],
  [426, -232],
  [428, -205],
  [415, -186],
  [390, -182],
];
export const F1_GS = { z0: -172.5, z1: -163, x0: 304, x1: 396, rows: 8 }; // estrades (devant au nord)
const PIT = { z: -191, x0: 304, x1: 396, gz: -200.5, gd: 12 };

/* échantillonnage du tracé et profil de vitesse (braquage de physics.js : lacet max ≈ K·(1 − 0,45·v/vmax)) */
function sampleTrack() {
  const c = new THREE.CatmullRomCurve3(
    CTRL.map(([x, z]) => new THREE.Vector3(x, 0, z)),
    true,
    'centripetal',
  );
  F1.len = c.getLength();
  const N = (F1.N = Math.round(F1.len / 2));
  F1.ds = F1.len / N;
  const pts = c.getSpacedPoints(N);
  for (let i = 0; i < N; i++) F1.P.push([pts[i].x, pts[i].z]);
  const P = F1.P;
  for (let i = 0; i < N; i++) {
    const a = P[(i - 1 + N) % N],
      b = P[(i + 1) % N],
      l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const tx = (b[0] - a[0]) / l,
      tz = (b[1] - a[1]) / l;
    F1.T.push([tx, tz]);
    F1.Nn.push([tz, -tx]);
  }
  for (let i = 0; i < N; i++) {
    const a = F1.T[(i - 3 + N) % N],
      b = F1.T[(i + 3) % N];
    F1.K.push(Math.atan2(a[0] * b[1] - a[1] * b[0], a[0] * b[0] + a[1] * b[1]) / (6 * F1.ds));
  }
  /* vitesse max conseillée : virage + freinage anticipé (24 m/s²) */
  const vmax = 66,
    Kst = 2.6;
  const V = F1.K.map(k => {
    const R = 1 / Math.max(1e-4, Math.abs(k));
    return Math.min(vmax, (R * Kst) / (1 + (0.45 * R * Kst) / vmax));
  });
  for (let pass = 0; pass < 3; pass++)
    for (let i = N - 1; i >= 0; i--) V[i] = Math.min(V[i], Math.sqrt(V[(i + 1) % N] ** 2 + 2 * 24 * F1.ds));
  F1.V = V;
}
/* échantillon le plus proche de (x, z) ; autour de i0 (fenêtre [i0 - back, i0 + fwd]) ou partout si i0 < 0 */
export function f1Near(x, z, i0 = -1, back = 8, fwd = 30) {
  const N = F1.N;
  let best = 0,
    bd = 1e18;
  const a = i0 < 0 ? 0 : i0 - back,
    b = i0 < 0 ? N - 1 : i0 + fwd;
  for (let j = a; j <= b; j++) {
    const i = ((j % N) + N) % N,
      p = F1.P[i],
      d = (p[0] - x) ** 2 + (p[1] - z) ** 2;
    if (d < bd) {
      bd = d;
      best = i;
    }
  }
  return best;
}
/* distance latérale signée au centre de la piste (vers la gauche = +) */
export function f1Lat(x, z, i) {
  const p = F1.P[i],
    n = F1.Nn[i];
  return (x - p[0]) * n[0] + (z - p[1]) * n[1];
}
export function onF1Track(x, z, i) {
  return Math.abs(f1Lat(x, z, i)) < F1.hw + 0.9;
}

/* ruban le long du tracé entre les décalages o0 et o1 (couleur par sommet facultative) */
function ribbon(o0, o1, y, from = 0, to = F1.N, colorAt = null, uv = false) {
  const N = F1.N,
    pos = [],
    nor = [],
    col = [],
    uvs = [],
    c = new THREE.Color();
  let v = 0;
  for (let j = from; j < to; j++) {
    const i = j % N,
      k = (j + 1) % N,
      P = F1.P,
      n0 = F1.Nn[i],
      n1 = F1.Nn[k];
    const A = [P[i][0] + n0[0] * o0, P[i][1] + n0[1] * o0],
      B = [P[i][0] + n0[0] * o1, P[i][1] + n0[1] * o1],
      C = [P[k][0] + n1[0] * o0, P[k][1] + n1[1] * o0],
      D = [P[k][0] + n1[0] * o1, P[k][1] + n1[1] * o1];
    for (const q of [A, C, B, B, C, D]) {
      pos.push(q[0], y, q[1]);
      nor.push(0, 1, 0);
    }
    if (colorAt) {
      c.set(colorAt(j));
      for (let m = 0; m < 6; m++) col.push(c.r, c.g, c.b);
    }
    if (uv) {
      const v1 = v + F1.ds / 6;
      uvs.push(0, v, 0, v1, o1 - o0 > 0 ? (o1 - o0) / 6 : 1, v, (o1 - o0) / 6, v, 0, v1, (o1 - o0) / 6, v1);
      v = v1;
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  if (colorAt) g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  if (uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  return g;
}
function addMesh(g, m, shadow = false) {
  const o = new THREE.Mesh(g, m);
  o.receiveShadow = true;
  o.castShadow = shadow;
  F1.grp.add(o);
  return o;
}
/* fusion de boîtes [w, h, d, couleur, x, y, z, rotY] en un seul mesh à couleurs par sommet */
function boxes(list, shadow = true) {
  const pos = [],
    nor = [],
    col = [],
    c = new THREE.Color(),
    m4 = new THREE.Matrix4(),
    q = new THREE.Quaternion(),
    up = new THREE.Vector3(0, 1, 0),
    v = new THREE.Vector3(),
    nm = new THREE.Matrix3();
  for (const [w, h, d, cc, x, y, z, ry = 0] of list) {
    const g = new THREE.BoxGeometry(w, h, d).toNonIndexed();
    m4.compose(v.set(x, y + h / 2, z), q.setFromAxisAngle(up, ry), new THREE.Vector3(1, 1, 1));
    g.applyMatrix4(m4);
    nm.getNormalMatrix(m4);
    c.set(cc);
    const p = g.attributes.position,
      n = g.attributes.normal;
    for (let i = 0; i < p.count; i++) {
      pos.push(p.getX(i), p.getY(i), p.getZ(i));
      nor.push(n.getX(i), n.getY(i), n.getZ(i));
      col.push(c.r, c.g, c.b);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  return addMesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75 }), shadow);
}
const angOf = i => Math.atan2(F1.T[i][0], F1.T[i][1]);
const f1At = (i, o) => [F1.P[i][0] + F1.Nn[i][0] * o, F1.P[i][1] + F1.Nn[i][1] * o];
/* trop près de la piste (ailleurs que l'échantillon i) */
function nearTrack(x, z, d) {
  for (const p of F1.P) if ((p[0] - x) ** 2 + (p[1] - z) ** 2 < d * d) return true;
  return false;
}

export function buildF1Track() {
  sampleTrack();
  F1.grp = new THREE.Group();
  scene.add(F1.grp);
  /* enseignes (une texture chacune) : cachées de loin (aréna, stades) */
  F1.det = new THREE.Group();
  scene.add(F1.det);
  const { hw, N } = F1;
  /* piste : asphalte (texture répétée le long du tracé), lignes blanches, vibreurs rouge et blanc dans les virages */
  {
    const t = T.asphalt().clone();
    t.repeat.set(1, 1);
    t.needsUpdate = true;
    const am = new THREE.MeshStandardMaterial({ map: t, roughness: 0.92, color: 0x9a9a9a });
    addMesh(ribbon(-hw, hw, 0.03, 0, N, null, true), am);
    const wm = M(0xf4f4f4, 0.6);
    addMesh(ribbon(hw - 0.45, hw - 0.2, 0.036), wm);
    addMesh(ribbon(-hw + 0.2, -hw + 0.45, 0.036), wm);
    /* vibreurs : côté extérieur et intérieur des virages (courbure forte) */
    const curb = j => (Math.floor(j / 1) % 2 ? 0xd81e1e : 0xf6f6f6);
    const cm = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7 });
    const cg = [];
    let j = 0;
    while (j < N) {
      if (Math.abs(F1.K[j]) > 1 / 42) {
        let e = j;
        while (e < N && Math.abs(F1.K[e]) > 1 / 60) e++;
        const a = Math.max(0, j - 4),
          b = Math.min(N, e + 4);
        cg.push(ribbon(hw, hw + 1.3, 0.045, a, b, curb), ribbon(-hw - 1.3, -hw, 0.045, a, b, curb));
        j = e + 1;
      } else j++;
    }
    /* un seul mesh pour tous les vibreurs (1 appel de dessin) */
    addMesh(mergeBufferGeometries(cg), cm);
    /* ligne de départ en damier + places de la grille */
    const ck = new THREE.Mesh(new THREE.PlaneGeometry(2 * hw, 2), checker(0xffffff, 0x111111));
    ck.material.map.repeat.set(6.5, 1);
    ck.rotation.set(-PI / 2, 0, angOf(0));
    ck.position.set(F1.P[0][0], 0.04, F1.P[0][1]);
    F1.grp.add(ck);
    const marks = [];
    for (let k = 0; k < 8; k++) {
      const i = (N - 3 - k * 4) % N,
        lat = k % 2 ? -2.8 : 2.8,
        [x, z] = f1At(i, lat),
        h = angOf(i);
      F1.grid.push([x, z, h]);
      const [fx, fz] = f1At((i + 1) % N, lat);
      marks.push([2.4, 0.01, 0.18, 0xffffff, fx, 0.035, fz, h + PI / 2]);
      for (const s of [-1, 1]) {
        const [bx, bz] = f1At(i, lat + s * 1.2);
        marks.push([0.18, 0.01, 1.6, 0xffffff, bx, 0.035, bz, h]);
      }
    }
    boxes(marks, false);
  }
  /* glissières (Jul : « on peut couper au milieu de la piste ») : de chaque côté à F1.WL du centre, sauf là où le grillage
     ou la voie des stands en tient lieu ; collision « mur mince » dans f1Race.js (f1Walls), rail fusionné en 1 mesh */
  {
    const WL = F1.WL,
      inFence = (x, z) => x > 228.5 && x < 438 && z > -415 && z < -174.6,
      pitBox = (x, z) => x > 292 && x < 408 && z > -216;
    F1.wall = [[], []];
    for (let i = 0; i < N; i++)
      [1, -1].forEach((sd, k) => {
        const [x, z] = f1At(i, sd * WL);
        F1.wall[k].push(inFence(x, z) && !(sd < 0 && pitBox(x, z)) && !nearTrack(x, z, hw + 2));
      });
    const L = [],
      tires = [];
    for (let i = 0; i < N; i += 2) {
      const j = (i + 2) % N;
      [1, -1].forEach((sd, k) => {
        if (!F1.wall[k][i] || !F1.wall[k][j]) return;
        const [ax, az] = f1At(i, sd * WL),
          [bx, bz] = f1At(j, sd * WL),
          len = Math.hypot(bx - ax, bz - az) + 0.15,
          ry = Math.atan2(bx - ax, bz - az);
        L.push([0.16, 0.42, len, 0xcfd8dc, (ax + bx) / 2, 0.38, (az + bz) / 2, ry]);
        L.push([0.12, 0.8, 0.12, 0x607d8b, ax, 0, az]);
        /* pneus devant la glissière à l'extérieur des virages serrés */
        if (i % 4 === 0 && Math.abs(F1.K[i]) > 1 / 45 && sd === Math.sign(F1.K[i])) {
          const [tx, tz] = f1At(i, sd * (WL - 0.6));
          tires.push([tx, tz, ry]);
        }
      });
    }
    boxes(L);
    const geo = new THREE.CylinderGeometry(0.42, 0.42, 0.9, 10);
    const im = new THREE.InstancedMesh(geo, M(0xffffff, 0.9), Math.max(1, tires.length * 6));
    const d = new THREE.Object3D(),
      c = new THREE.Color();
    let n = 0;
    for (const [x, z, h] of tires)
      for (let k = 0; k < 3; k++)
        for (let q = 0; q < 2; q++) {
          const off = (k - 1) * 0.86;
          d.position.set(x + Math.sin(h) * off, 0.45 + q * 0.9, z + Math.cos(h) * off);
          d.updateMatrix();
          im.setMatrixAt(n, d.matrix);
          im.setColorAt(n, c.set(q === 0 ? 0x1c1c1c : k % 2 ? 0xf2f2f2 : 0xd32f2f));
          n++;
        }
    im.count = n;
    im.castShadow = true;
    im.receiveShadow = true;
    F1.grp.add(im);
  }
  buildPits();
  buildStands();
  buildGantries();
  buildSponsors();
  buildPodium();
  buildFence();
  buildAccess();
  buildAurora();
  /* 8 monoplaces dans les garages (toutes conduisibles) */
  F1_TEAMS.forEach((t, k) => {
    const [x, z, h] = F1.garages[k],
      c = makeCar(t.c1, 'f1');
    c.position.set(x, 0, z);
    c.rotation.y = c.userData.h = h;
    c.userData.spawn = [x, z, h];
    c.userData.team = k;
    c.userData.noGrid = true;
    cars.push(c);
    F1.cars.push(c);
  });
  /* actions : course (aux stands et à l'entrée des estrades) */
  /* action jamais affichée (cond) : en jeu, c'est le bouton 🏁 qui lance la course, seulement SUR la piste (demande de
     Jul) ; gardée pour que le smoke teste le départ d'une course */
  spots.push({
    x: F1.grid[0][0],
    z: F1.grid[0][1],
    r: 2.6,
    where: -1,
    label: 'Course de F1 (3 tours)',
    act: () => f1StartRace(3),
    cond: () => false,
  });
  mapLabels.push({ n: 'Circuit des Aurores (F1)', door: { x: 300, z: -150 }, box: F1.box });
}

/* stands : muret, voie des stands, 8 garages ouverts (on y entre à pied), toit avec enseigne */
function buildPits() {
  const { z, x0, x1, gz, gd } = PIT,
    L = [];
  /* muret des stands (ouvert aux deux bouts pour l'entrée et la sortie) */
  L.push([x1 - x0 - 14, 1.0, 0.5, 0xe0e0e0, (x0 + x1) / 2, 0, z]);
  colliders.push({ x0: x0 + 7, x1: x1 - 7, z0: z - 0.3, z1: z + 0.3, h: 1.0 });
  for (let x = x0 + 8; x < x1 - 7; x += 4) L.push([1.9, 0.12, 0.52, 0xd32f2f, x, 1.0, z]);
  /* voie des stands (asphalte plus foncé) */
  const pl = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0 + 20, z - gz + 0.6), M(0x3a3c40, 0.9));
  pl.rotation.x = -PI / 2;
  pl.position.set((x0 + x1) / 2, 0.028, (z + gz) / 2);
  pl.receiveShadow = true;
  F1.grp.add(pl);
  /* bâtiment des garages */
  const H = 5.2,
    W = (x1 - x0) / 8,
    back = gz - gd;
  L.push([x1 - x0, H, 0.4, 0xeceff1, (x0 + x1) / 2, 0, back]);
  colliders.push({ x0, x1, z0: back - 0.3, z1: back + 0.3 });
  L.push([x1 - x0 + 1, 0.5, gd + 1.5, 0x37474f, (x0 + x1) / 2, H, gz - gd / 2 + 0.5]);
  /* étage vitré (salon des écuries) : bandeau au-dessus des portes */
  L.push([x1 - x0 + 1, 1.4, 0.3, 0x263238, (x0 + x1) / 2, H - 1.4, gz + 0.9]);
  for (let k = 0; k <= 8; k++) {
    const x = x0 + k * W;
    L.push([0.35, H, gd, 0xeceff1, x, 0, gz - gd / 2]);
    colliders.push({ x0: x - 0.25, x1: x + 0.25, z0: back, z1: gz });
  }
  for (let k = 0; k < 8; k++) {
    const cx = x0 + (k + 0.5) * W,
      t = F1_TEAMS[k];
    F1.garages.push([cx, gz - 5.4, 0]);
    /* sol époxy gris, bande de la couleur de l'écurie au mur du fond */
    L.push([W - 0.4, 0.02, gd - 0.4, 0x9ea7ad, cx, 0.02, gz - gd / 2]);
    L.push([W - 0.4, 1.2, 0.05, t.c1, cx, 1.6, back + 0.25]);
    /* coffres à outils (solides) et piles de pneus */
    L.push([1.6, 1.0, 0.6, 0xc62828, cx - W / 2 + 1.3, 0, back + 0.7]);
    L.push([1.6, 1.0, 0.6, 0x455a64, cx + W / 2 - 1.3, 0, back + 0.7]);
    colliders.push({ x0: cx - W / 2 + 0.3, x1: cx + W / 2 - 0.3, z0: back, z1: back + 1.05, h: 1.0 });
    for (let s = 0; s < 3; s++) L.push([0.66, 0.34, 0.66, 0x151515, cx + W / 2 - 1.0, s * 0.34, gz - 2.2]);
    colliders.push({ x0: cx + W / 2 - 1.4, x1: cx + W / 2 - 0.6, z0: gz - 2.6, z1: gz - 1.8, h: 1.0 });
    const lb = label(
      t.n,
      '#' + t.c1.toString(16).padStart(6, '0'),
      t.c1 === 0xf4f4f4 ? '#111' : '#fff',
      6,
      1.1,
      F1.grp,
    );
    lb.position.set(cx, H - 0.7, gz + 1.06);
  }
  boxes(L);
  const sg = label('CIRCUIT DES AURORES', '#0b1f3a', '#7fffd4', 22, 3, F1.det);
  sg.position.set((x0 + x1) / 2, H + 2.2, gz + 0.3);
  const sb = box(24, 3.4, 0.2, 0x0b1f3a, (x0 + x1) / 2, H + 0.5, gz + 0.1, { parent: F1.grp });
  sb.castShadow = false;
}

/* estrades au sud de la ligne droite : gradins, sièges et spectateurs instanciés, grillage de protection */
function buildStands() {
  const { z0, z1, x0, x1, rows } = F1_GS,
    dep = (z0 - z1) / rows,
    L = [];
  for (let k = 0; k < rows; k++) {
    const zz = z0 - (k + 0.5) * dep;
    L.push([x1 - x0, 0.6 + k * 0.5, dep, 0xb0bec5, (x0 + x1) / 2, 0, zz]);
  }
  /* toit sur poteaux */
  L.push([x1 - x0 + 2, 0.35, z0 - z1 + 3, 0x1565c0, (x0 + x1) / 2, 8.4, (z0 + z1) / 2 + 0.5]);
  for (let x = x0; x <= x1; x += 23) L.push([0.35, 8.4, 0.35, 0x90a4ae, x, 0, z1 - 0.6]);
  /* grillage devant (poteaux + lisses ; collision) */
  const fz = z0 - 1.2;
  for (let x = x0 - 2; x <= x1 + 2; x += 4) L.push([0.12, 3.2, 0.12, 0x78909c, x, 0, fz]);
  for (const y of [1.1, 2.2, 3.1]) L.push([x1 - x0 + 4, 0.06, 0.06, 0x90a4ae, (x0 + x1) / 2, y, fz]);
  colliders.push({ x0: x0 - 2, x1: x1 + 2, z0: fz - 0.2, z1: fz + 0.2 });
  colliders.push({ x0: x0 - 0.2, x1: x1 + 0.2, z0, z1 }); /* gradins pleins : on ne passe pas au travers */
  colliders.push({ x0: x0 - 0.5, x1: x1 + 0.5, z0: z1 - 0.9, z1: z1 - 0.3 });
  boxes(L);
  /* sièges et spectateurs */
  const seat = [],
    fans = [];
  let r = 7;
  const rnd = () => (r = (r * 16807) % 2147483647) / 2147483647;
  for (let k = 0; k < rows; k++) {
    const zz = z0 - (k + 0.5) * dep,
      y = 0.6 + k * 0.5;
    for (let x = x0 + 0.8; x < x1 - 0.5; x += 0.85) {
      seat.push([x, y, zz]);
      if (rnd() < 0.62) fans.push([x, y, zz, rnd()]);
      else if (k >= 5) F1.seats.push([x, y, zz]);
    }
  }
  const d = new THREE.Object3D(),
    c = new THREE.Color();
  const sm = new THREE.InstancedMesh(new THREE.BoxGeometry(0.62, 0.42, 0.5), M(0xeceff1, 0.6), seat.length);
  seat.forEach(([x, y, z], i) => {
    d.position.set(x, y + 0.21, z + 0.05);
    d.updateMatrix();
    sm.setMatrixAt(i, d.matrix);
    sm.setColorAt(i, c.set(i % 7 === 0 ? 0xd32f2f : 0x1e88e5));
  });
  const shirts = [0xd32f2f, 0x1e88e5, 0xfdd835, 0x43a047, 0xffffff, 0x8e24aa, 0xfb8c00, 0x212121];
  const bm = new THREE.InstancedMesh(new THREE.BoxGeometry(0.44, 0.62, 0.28), M(0xffffff, 0.8), fans.length),
    hm = new THREE.InstancedMesh(new THREE.SphereGeometry(0.13, 6, 5), M(0xffffff, 0.8), fans.length);
  fans.forEach(([x, y, z, q], i) => {
    d.position.set(x, y + 0.72, z + 0.1);
    d.updateMatrix();
    bm.setMatrixAt(i, d.matrix);
    bm.setColorAt(i, c.set(shirts[Math.floor(q * 8)]));
    d.position.set(x, y + 1.18, z + 0.1);
    d.updateMatrix();
    hm.setMatrixAt(i, d.matrix);
    hm.setColorAt(i, c.set(SKINS[Math.floor(q * 97) % SKINS.length]));
  });
  for (const o of [sm, bm, hm]) {
    o.receiveShadow = true;
    F1.grp.add(o);
  }
  F1.fans = { bm, hm, list: fans };
  /* s'asseoir : aux deux escaliers (bouts) et au milieu, derrière les estrades */
  for (const [x, z] of [
    [x0 - 1.5, (z0 + z1) / 2],
    [x1 + 1.5, (z0 + z1) / 2],
    [(x0 + x1) / 2, z1 - 2],
  ])
    spots.push({ x, z, r: 2.4, where: -1, label: "S'asseoir dans les estrades", act: () => f1SeatSit(x, z) });
}

/* portique de départ (5 feux) et passerelle d'honneur au-dessus de la ligne droite du fond */
function buildGantries() {
  const { hw } = F1,
    L = [];
  const arch = (i, h, col) => {
    const a = angOf(i);
    for (const s of [-1, 1]) {
      const [x, z] = f1At(i, s * (hw + 1.6));
      L.push([0.9, h, 0.9, col, x, 0, z, a]);
      colliders.push({ x0: x - 0.6, x1: x + 0.6, z0: z - 0.6, z1: z + 0.6 });
    }
    const [x, z] = f1At(i, 0);
    L.push([2 * hw + 4.2, 1.2, 1.0, col, x, h - 1.2, z, a + PI / 2]);
    return [x, z, a];
  };
  /* portique de départ : juste après la ligne */
  const [gx, gz, ga] = arch(2, 7.2, 0x263238);
  for (let k = 0; k < 5; k++) {
    const m = new THREE.MeshStandardMaterial({ color: 0x220000, emissive: 0x000000, roughness: 0.4 }),
      o = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.55, 0.2), m),
      off = (k - 2) * 0.9;
    /* côté face aux autos qui arrivent (vers -tangente) */
    o.position.set(gx + Math.cos(ga) * off - Math.sin(ga) * 0.55, 6.6, gz - Math.sin(ga) * off - Math.cos(ga) * 0.55);
    o.rotation.y = ga;
    o.userData.f1 = true;
    F1.grp.add(o);
    F1.lights.push(o);
    F1.lightM.push(m);
  }
  const lb = label('DÉPART · ARRIVÉE', '#111111', '#ffffff', 9, 1.1, F1.det);
  lb.position.set(gx - Math.sin(ga) * 0.52, 6.0 + 1.8, gz - Math.cos(ga) * 0.52);
  lb.rotation.y = ga + PI;
  /* passerelle d'honneur (décor) sur la ligne droite du fond */
  const bi = f1Near(345, -402),
    [bx, bz, ba] = arch(bi, 9, 0x0d47a1);
  for (const s of [1, -1]) {
    const l2 = label('GRAND PRIX DE PETITEVILLE', '#0d47a1', '#ffeb3b', 14, 1.6, F1.det);
    l2.position.set(bx + Math.sin(ba) * s * 0.56, 8.4, bz + Math.cos(ba) * s * 0.56);
    l2.rotation.y = ba + (s > 0 ? 0 : PI);
  }
  boxes(L);
}

/* panneaux de commanditaires inventés, sur poteaux (revolent quand une auto les frappe) */
function buildSponsors() {
  const ads = [
    ['SIROP BORÉAL', '#6d3b12', '#ffe082'],
    ['PNEUS NORDIK', '#111111', '#ffeb3b'],
    ['CASSY AUTO', '#0d47a1', '#ffffff'],
    ['RADIO PETITEVILLE 98,7', '#c62828', '#ffffff'],
    ['CAFÉ DU COIN', '#4e342e', '#ffffff'],
    ['HUILE AURORE', '#00695c', '#b2ff59'],
    ['POUTINE EXPRESS', '#f9a825', '#3e2723'],
    ['BANQUE DE PETITEVILLE', '#1b5e20', '#ffffff'],
  ];
  const N = F1.N;
  let k = 0;
  for (let i = 20; i < N && k < 12; i += Math.floor(N / 12)) {
    if (Math.abs(F1.K[i]) > 1 / 80) continue;
    const s = i % 2 ? 1 : -1,
      o = s * (F1.WL + 2.5),
      [x, z] = f1At(i, o);
    if (nearTrack(x, z, F1.hw + 3) || z > -176 || (z > -215 && x > 300 && x < 400)) continue;
    const a = angOf(i) + (s > 0 ? -PI / 2 : PI / 2),
      [t, bg, fg] = ads[k % ads.length];
    const lx = Math.cos(a),
      lz = -Math.sin(a);
    const p1 = box(0.2, 1.2, 0.2, 0x607d8b, x - lx * 2.2, 0, z - lz * 2.2);
    const p2 = box(0.2, 1.2, 0.2, 0x607d8b, x + lx * 2.2, 0, z + lz * 2.2);
    const bk = box(5, 1.3, 0.08, 0x263238, x - Math.sin(a) * 0.06, 1.05, z - Math.cos(a) * 0.06);
    bk.rotation.y = a;
    const l = label(t, bg, fg, 5, 1.2);
    l.position.set(x, 1.7, z);
    l.rotation.y = a;
    propSign([p1, p2, bk, l], [p1, p2], 0.1);
    k++;
  }
}

/* podium près des stands (marches où l'on monte à pied) et 2 pilotes qui n'y montent qu'à la fin d'une course */
function buildPodium() {
  const x = PIT.x1 + 9,
    z = PIT.gz - 6;
  const st = [
    [x, 1.2, z],
    [x - 2.2, 0.85, z],
    [x + 2.2, 0.6, z],
  ];
  st.forEach(([sx, h, sz], k) => {
    box(2.2, h, 2.0, k ? 0xeceff1 : 0xffd54f, sx, 0, sz, { parent: F1.grp, step: true });
    const lb = label(String(k + 1), '#263238', '#ffffff', 0.9, 0.6, F1.det);
    lb.position.set(sx, h / 2, sz + 1.01);
  });
  box(8, 3.2, 0.2, 0x0b1f3a, x, 0, z - 1.4, { parent: F1.grp, col: true });
  const pl = label('PODIUM · GRAND PRIX', '#0b1f3a', '#ffd54f', 7, 1, F1.det);
  pl.position.set(x, 2.6, z - 1.28);
  const drivers = [1, 2].map(k => {
    const t = F1_TEAMS[k],
      g = person(t.c1, t.c1, SKINS[k * 2], 0x2a1a0a, k === 2, {});
    g.position.set(st[k][0], st[k][1], st[k][2]);
    g.rotation.y = 0;
    g.visible = false;
    return g;
  });
  F1.podium = { x, z, steps: st, drivers };
}

/* grillage tout autour du circuit (Jul : « ça prendrait un grillage autour de la piste ») : 4 côtés droits = 4 colliders,
   portail au sud-ouest ; côté sud = même ligne que le grillage des estrades */
const FENCE = { x0: 227, x1: 438.6, z0: -416, z1: -173.7, h: 3.2 };
function chainTex() {
  const t = new THREE.CanvasTexture(
    (() => {
      const cv = document.createElement('canvas');
      cv.width = cv.height = 64;
      const g = cv.getContext('2d');
      g.strokeStyle = '#b0bec5';
      g.lineWidth = 3;
      g.beginPath();
      g.moveTo(0, 0);
      g.lineTo(64, 64);
      g.moveTo(64, 0);
      g.lineTo(0, 64);
      g.stroke();
      return cv;
    })(),
  );
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}
function buildFence() {
  const { x0, x1, z0, z1, h } = FENCE,
    [gx] = F1.gate,
    gw = 4.2,
    segs = [
      [x0, z0, x1, z0],
      [x1, z0, x1, z1],
      [x0, z0, x0, z1],
      [x0, z1, gx - gw, z1],
      [F1_GS.x1 + 2, z1, x1, z1],
    ];
  /* treillis (texture découpée alphaTest : pas de transparence coûteuse) */
  const pos = [],
    uv = [],
    nor = [],
    L = [];
  for (const [ax, az, bx, bz] of segs) {
    const len = Math.hypot(bx - ax, bz - az),
      nx = (bz - az) / len,
      nz = -(bx - ax) / len;
    const q = [
      [ax, 0, az, 0, 0],
      [bx, 0, bz, len, 0],
      [ax, h, az, 0, h],
      [ax, h, az, 0, h],
      [bx, 0, bz, len, 0],
      [bx, h, bz, len, h],
    ];
    for (const [x, y, z, u, v] of q) {
      pos.push(x, y, z);
      uv.push(u / 0.5, v / 0.5);
      nor.push(nx, 0, nz);
    }
    for (let k = 0, n = Math.ceil(len / 4); k <= n; k++) {
      const t = k / n;
      L.push([0.12, h + 0.1, 0.12, 0x78909c, ax + (bx - ax) * t, 0, az + (bz - az) * t]);
    }
    const mx = (ax + bx) / 2,
      mz = (az + bz) / 2,
      ry = Math.atan2(bx - ax, bz - az);
    L.push([0.07, 0.07, len, 0x90a4ae, mx, h, mz, ry]);
    L.push([0.07, 0.07, len, 0x90a4ae, mx, 0.1, mz, ry]);
    colliders.push({
      x0: Math.min(ax, bx) - 0.2,
      x1: Math.max(ax, bx) + 0.2,
      z0: Math.min(az, bz) - 0.2,
      z1: Math.max(az, bz) + 0.2,
    });
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  const m = new THREE.MeshStandardMaterial({
    map: chainTex(),
    alphaTest: 0.5,
    side: THREE.DoubleSide,
    roughness: 0.6,
    metalness: 0.3,
  });
  const o = addMesh(g, m);
  o.receiveShadow = false;
  F1.fenceL = L;
  /* portail d'entrée : 2 piliers solides + arche lumineuse « CIRCUIT DES AURORES » */
  const P = [];
  for (const x of [gx - gw - 0.5, F1_GS.x0 - 0.9]) {
    P.push([1, 6.5, 1, 0x0b1f3a, x, 0, z1]);
    colliders.push({ x0: x - 0.55, x1: x + 0.55, z0: z1 - 0.55, z1: z1 + 0.55 });
  }
  const mid = (gx - gw - 0.5 + F1_GS.x0 - 0.9) / 2,
    w = F1_GS.x0 - 0.9 - (gx - gw - 0.5);
  P.push([w + 1, 1.3, 0.8, 0x0b1f3a, mid, 6.5, z1]);
  L.push(...P);
  for (const s of [1, -1]) {
    const l = label('CIRCUIT DES AURORES', '#0b1f3a', '#7fffd4', w, 1.1, F1.det);
    l.position.set(mid, 7.15, z1 + s * 0.42);
    l.rotation.y = s > 0 ? 0 : PI;
  }
}

/* allée depuis la place publique des stades (esplanade du Stade Boréal) jusqu'au portail, lampadaires et pancarte */
function buildAccess() {
  const [gx, gz] = F1.gate,
    z0 = -77.5 /* bord nord de l'esplanade du Stade Boréal (x 292..326, z -77..-13) */,
    len = z0 - gz;
  const path = new THREE.Mesh(new THREE.PlaneGeometry(8, len), M(0xcfc6b4, 0.9));
  path.rotation.x = -PI / 2;
  path.position.set(gx, 0.025, (z0 + gz) / 2);
  path.receiveShadow = true;
  F1.grp.add(path);
  /* bordures de damier de chaque côté */
  const L = [];
  for (let z = gz + 1; z < z0; z += 2)
    for (const s of [-1, 1])
      L.push([
        0.5,
        0.02,
        1,
        (Math.round(z / 2) + (s > 0 ? 1 : 0)) % 2 ? 0x111111 : 0xffffff,
        gx + s * 4.25,
        0.03,
        z + 0.5,
      ]);
  /* grillage, portail et bordures de l'allée : un seul mesh */
  boxes(F1.fenceL.concat(L), false);
  /* lampadaires en quinconce (4 : chacun est un objet à part, vu de l'aréna) */
  for (let k = 0, z = gz + 8; z < z0 - 12; z += 14, k++) propPole(gx + (k % 2 ? 5 : -5), z, 4.5, 0x37474f, 0xfff3c4);
  /* pancarte à l'entrée de l'allée (revole sous une auto) */
  /* pancarte sur le gazon à gauche de l'entrée (hors de l'allée et de l'esplanade : Jul s'y cognait) */
  const sx = 286.5,
    sz = z0 - 3;
  const p1 = box(0.2, 2.2, 0.2, 0x546e7a, sx - 1.4, 0, sz);
  const p2 = box(0.2, 2.2, 0.2, 0x546e7a, sx + 1.4, 0, sz);
  const l = label('🏁 CIRCUIT DE F1', '#0b1f3a', '#7fffd4', 3.6, 1, scene);
  l.position.set(sx, 2.7, sz + 0.15);
  propSign([p1, p2, l], [p1, p2], 0.1);
}

/* arches des Aurores : 3 grandes arches lumineuses (vert, turquoise, violet) au-dessus de la grille de départ */
function buildAurora() {
  const cols = [0x39ff9e, 0x2de2e6, 0xb266ff],
    geos = [],
    c = new THREE.Color();
  cols.forEach((cc, k) => {
    const i = (F1.N - 10 - k * 9) % F1.N,
      p = F1.P[i],
      g = new THREE.TorusGeometry(F1.WL + 1.2, 0.45, 8, 40, PI);
    g.rotateY(angOf(i));
    g.translate(p[0], 0, p[1]);
    c.set(cc);
    const n = g.attributes.position.count,
      col = new Float32Array(n * 3);
    for (let j = 0; j < n; j++) col.set([c.r, c.g, c.b], j * 3);
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    geos.push(g);
    for (const s of [-1, 1]) {
      const [x, z] = f1At(i, s * (F1.WL + 1.2));
      colliders.push({ x0: x - 0.5, x1: x + 0.5, z0: z - 0.5, z1: z + 0.5 });
    }
  });
  /* une seule géométrie, couleur sans éclairage (lumineuse) qui pulse par la couleur du matériau */
  const m = new THREE.MeshBasicMaterial({ vertexColors: true }),
    o = new THREE.Mesh(mergeBufferGeometries(geos), m);
  o.userData.f1 = true;
  F1.grp.add(o);
  F1.aurora.push(m);
}
