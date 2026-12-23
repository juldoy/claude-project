import * as THREE from 'three';
import { PV } from '../core/state.js';
import { noise, tone } from '../audio.js';
import { PI, renderer, scene } from '../core/engine.js';
import { M, box, checker, emit, label } from '../core/textures.js';
import { insideAnims, placeBld, shell } from './buildings.js';
import { panel } from './casino.js';
import { B } from './city.js';
import { mapLabels } from './zoo.js';
import { RIDE, rideBoard, rideEnd, rider } from './fantasia.js';
import { toast } from '../ui/hud.js';
import { closeMenu } from '../ui/menus.js';

/* ---------- SIMULATEUR 4D (parc Fantasia) ----------
   Grand écran courbe (120°) devant une plateforme mobile de 8 sièges. Le film est une vraie scène 3D
   (montagnes russes en montagne ou voyage spatial) rendue dans une texture par une 2e caméra qui suit une courbe.
   La plateforme penche selon la pente et les virages du film ; la caméra du joueur est à la hauteur de ses yeux,
   fixée au siège, donc elle bouge avec la plateforme. Le monde du film est construit au premier tour seulement. */

const RT_W = 1536,
  RT_H = 384,
  SCR_ARC = 2.0944,
  SCR_R = 6.5,
  SCR_H = 4.6;

export let SIM = null; // { scene, cam, rt, worlds:{montagne, espace} }

/* ciel en dégradé (sphère à couleurs de sommets) */
function simSky(top, mid, bot, r = 900) {
  const g = new THREE.SphereGeometry(r, 24, 12),
    p = g.attributes.position,
    col = [],
    c = new THREE.Color();
  for (let k = 0; k < p.count; k++) {
    const y = p.getY(k) / r;
    if (y > 0) c.copy(mid).lerp(top, Math.min(1, y * 1.6));
    else c.copy(mid).lerp(bot, Math.min(1, -y * 3));
    col.push(c.r, c.g, c.b);
  }
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  return new THREE.Mesh(
    g,
    new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false, depthWrite: false }),
  );
}
function cvTex(w, h, fn) {
  const cv = document.createElement('canvas');
  cv.width = w;
  cv.height = h;
  fn(cv.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(cv);
  t.encoding = THREE.sRGBEncoding;
  return t;
}
/* distance horizontale au point le plus proche d'une liste d'échantillons, et hauteur de la voie à cet endroit */
function nearPath(S, x, z) {
  let best = 1e9,
    by = 0;
  for (let k = 0; k < S.length; k++) {
    const dx = S[k].x - x,
      dz = S[k].z - z,
      d = dx * dx + dz * dz;
    if (d < best) {
      best = d;
      by = S[k].y;
    }
  }
  return [Math.sqrt(best), by];
}

/* ===== film 1 : montagnes russes en montagne ===== */
function buildMountain() {
  const G = new THREE.Group();
  const pts = [
    [0, 30, 168],
    [0, 38, 150],
    [0, 46, 134],
    [0, 45, 122],
    [1, 24, 104],
    [4, 7, 86],
    [18, 7, 68],
    [44, 13, 54],
    [62, 22, 30],
    [56, 25, 4],
    [36, 17, -16],
    [10, 8, -26],
    [-16, 11, -20],
    [-42, 19, -4],
    [-58, 13, 22],
    [-62, 6, 52],
    [-50, 10, 80],
    [-30, 15, 100],
    [-16, 9, 116],
    [-6, 7, 128],
  ].map(a => new THREE.Vector3(a[0], a[1], a[2]));
  const curve = new THREE.CatmullRomCurve3(pts, false, 'catmullrom', 0.5);
  const S = curve.getSpacedPoints(300);
  /* terrain : collines + bassin du lac, creusé en gorge le long de la voie */
  const TS = 420,
    TN = 84,
    tg = new THREE.PlaneGeometry(TS, TS, TN, TN);
  tg.rotateX(-PI / 2);
  const tp = tg.attributes.position,
    tc = [],
    c = new THREE.Color(),
    cG = new THREE.Color(0x4c8f3a),
    cD = new THREE.Color(0x2f6b2a),
    cR = new THREE.Color(0x7d746b),
    cW = new THREE.Color(0xf4f7fb),
    cS = new THREE.Color(0xd8c48c);
  const hAt = (x, z) => {
    const r = Math.hypot(x, z - 70);
    let h =
      14 * Math.sin(x * 0.018) * Math.cos(z * 0.021) +
      8 * Math.sin(x * 0.05 + 1) * Math.sin(z * 0.043) +
      4 * Math.sin(x * 0.11 + z * 0.09) +
      10 +
      Math.max(0, r - 110) * 0.45;
    h -= 22 * Math.exp(-((x - 12) ** 2 + (z - 80) ** 2) / 1400);
    return h;
  };
  const trees = [];
  for (let k = 0; k < tp.count; k++) {
    const x = tp.getX(k),
      z = tp.getZ(k);
    let h = hAt(x, z);
    const [d, py] = nearPath(S, x, z);
    const cap = d < 5 ? py - 2.5 : py - 2.5 + (d - 5) * 1.6;
    if (d < 22) h = Math.min(h, cap);
    tp.setY(k, h);
    if (h > 34) c.copy(cW);
    else if (h > 24) c.copy(cR).lerp(cW, Math.max(0, (h - 30) / 4));
    else if (h < 5) c.copy(cS);
    else c.copy((k * 7) % 3 ? cG : cD).lerp(cR, Math.max(0, (h - 18) / 6));
    tc.push(c.r, c.g, c.b);
    if (h > 6 && h < 22 && d > 8 && (k * 2654435761) % 7 < 2) trees.push([x, h, z]);
  }
  tg.setAttribute('color', new THREE.Float32BufferAttribute(tc, 3));
  tg.computeVertexNormals();
  G.add(new THREE.Mesh(tg, new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true })));
  /* lac */
  const lake = new THREE.Mesh(
    new THREE.CircleGeometry(60, 32),
    new THREE.MeshLambertMaterial({ color: 0x2f86c9, emissive: 0x0b2a4a }),
  );
  lake.rotation.x = -PI / 2;
  lake.position.set(12, 3.2, 80);
  G.add(lake);
  /* sapins */
  const tGeo = new THREE.ConeGeometry(2.2, 7, 6);
  tGeo.translate(0, 3.5, 0);
  const tr = new THREE.InstancedMesh(
    tGeo,
    new THREE.MeshLambertMaterial({ color: 0x1f5a2a, flatShading: true }),
    trees.length,
  );
  const m4 = new THREE.Matrix4(),
    q = new THREE.Quaternion(),
    sc = new THREE.Vector3(),
    ps = new THREE.Vector3();
  trees.forEach((t, k) => {
    const s = 0.7 + ((k * 37) % 10) / 12;
    tr.setMatrixAt(k, m4.compose(ps.set(t[0], t[1] - 0.3, t[2]), q, sc.set(s, s * (0.9 + (k % 3) * 0.2), s)));
  });
  G.add(tr);
  /* voie : 2 rails rouges, traverses, pylônes */
  const up = new THREE.Vector3(0, 1, 0),
    side = new THREE.Vector3(),
    tan = new THREE.Vector3();
  const railMat = new THREE.MeshLambertMaterial({ color: 0xe53935 });
  for (const o of [-0.75, 0.75]) {
    const rp = S.map((p, k) => {
      curve.getTangentAt(k / (S.length - 1), tan);
      side.crossVectors(tan, up).normalize();
      return p
        .clone()
        .addScaledVector(side, o)
        .add(new THREE.Vector3(0, -1.3, 0));
    });
    G.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(rp), 600, 0.12, 5), railMat));
  }
  const tie = new THREE.InstancedMesh(
    new THREE.BoxGeometry(2, 0.12, 0.3),
    new THREE.MeshLambertMaterial({ color: 0x5d4037 }),
    S.length,
  );
  const pyl = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(0.22, 0.3, 1, 6),
    new THREE.MeshLambertMaterial({ color: 0x90a4ae }),
    S.length,
  );
  let np = 0;
  const lk = new THREE.Vector3();
  S.forEach((p, k) => {
    curve.getTangentAt(k / (S.length - 1), tan);
    lk.copy(p).add(tan);
    m4.lookAt(p, lk, up);
    q.setFromRotationMatrix(m4);
    tie.setMatrixAt(k, m4.compose(ps.set(p.x, p.y - 1.42, p.z), q, sc.set(1, 1, 1)));
    const gh = hAt(p.x, p.z);
    if (k % 3 === 0 && p.y - 1.5 - gh > 1) {
      const hh = p.y - 1.5 - gh;
      pyl.setMatrixAt(np++, m4.compose(ps.set(p.x, gh + hh / 2, p.z), q.identity(), sc.set(1, hh, 1)));
    }
  });
  pyl.count = np;
  G.add(tie, pyl);
  /* tunnel de roche (arche) sur le creux après la grande boucle */
  const tun = new THREE.Mesh(
    new THREE.TubeGeometry(new THREE.CatmullRomCurve3(curve.getSpacedPoints(300).slice(150, 178)), 40, 4.2, 10),
    new THREE.MeshLambertMaterial({ color: 0x5b524a, side: THREE.BackSide, flatShading: true }),
  );
  G.add(tun);
  /* lanternes dans le tunnel */
  for (let k = 152; k < 177; k += 4) {
    const l = new THREE.Mesh(new THREE.SphereGeometry(0.35, 6, 4), new THREE.MeshBasicMaterial({ color: 0xffc94d }));
    l.position.copy(S[k]).add(new THREE.Vector3(0, 2.6, 0));
    G.add(l);
  }
  /* soleil et nuages */
  const sunM = new THREE.Mesh(
    new THREE.SphereGeometry(30, 16, 10),
    new THREE.MeshBasicMaterial({ color: 0xfff1b5, fog: false }),
  );
  sunM.position.set(-300, 260, -500);
  G.add(sunM);
  const cl = new THREE.MeshLambertMaterial({ color: 0xffffff, emissive: 0x888888, flatShading: true });
  for (let k = 0; k < 14; k++) {
    const g = new THREE.Group();
    for (let j = 0; j < 4; j++) {
      const s = new THREE.Mesh(new THREE.IcosahedronGeometry(8 + j * 2, 0), cl);
      s.position.set(j * 10 - 15, (j % 2) * 3, (j % 3) * 4);
      g.add(s);
    }
    const a = (k / 14) * PI * 2;
    g.position.set(Math.cos(a) * 280, 90 + (k % 4) * 15, Math.sin(a) * 280 + 60);
    G.add(g);
  }
  G.add(simSky(new THREE.Color(0x2f7fe0), new THREE.Color(0xbfe3ff), new THREE.Color(0x9cc7a0)));
  const hemi = new THREE.HemisphereLight(0xdff1ff, 0x4a5a3a, 0.9),
    dl = new THREE.DirectionalLight(0xfff2d6, 1.1);
  dl.position.set(-0.5, 1, 0.4);
  G.add(hemi, dl);
  return {
    G,
    curve,
    bg: 0xbfe3ff,
    fog: [0xbfe3ff, 80, 380],
    len: curve.getLength(),
    title: 'MONTAGNES EXTRÊMES',
    uLift: 0.12,
    v0: 6,
    yTop: 46.5,
  };
}

/* ===== film 2 : voyage spatial ===== */
function buildSpace() {
  const G = new THREE.Group();
  const pts = [
    [0, 0, 0],
    [0, 0, -30],
    [0, 1, -60],
    [8, 6, -110],
    [-18, 2, -170],
    [20, -8, -230],
    [-12, 10, -290],
    [24, 0, -350],
    [0, -4, -410],
    [0, -4, -470],
    [6, 0, -530],
    [36, 12, -600],
    [70, 18, -660],
    [60, 6, -740],
    [20, -6, -800],
  ].map(a => new THREE.Vector3(a[0], a[1], a[2]));
  const curve = new THREE.CatmullRomCurve3(pts, false, 'catmullrom', 0.5);
  const len = curve.getLength();
  /* nébuleuse (sphère peinte) + étoiles */
  const neb = cvTex(1024, 512, (g, w, h) => {
    g.fillStyle = '#02030a';
    g.fillRect(0, 0, w, h);
    const blobs = [
      [200, 220, 230, '#7b1fa2'],
      [520, 260, 260, '#1565c0'],
      [800, 200, 200, '#c2185b'],
      [380, 330, 160, '#00838f'],
      [950, 300, 180, '#4527a0'],
      [80, 300, 160, '#ad1457'],
    ];
    for (const [x, y, r, col] of blobs) {
      const gr = g.createRadialGradient(x, y, 0, x, y, r);
      gr.addColorStop(0, col + 'aa');
      gr.addColorStop(1, col + '00');
      g.fillStyle = gr;
      g.fillRect(0, 0, w, h);
    }
    for (let k = 0; k < 1400; k++) {
      const s = ((k * 7919) % 100) / 100;
      g.fillStyle = s > 0.9 ? '#ffffff' : s > 0.6 ? '#cfd8ff' : '#8899bb';
      g.fillRect((k * 7307) % w, (k * 4091) % h, s > 0.95 ? 2 : 1, s > 0.95 ? 2 : 1);
    }
  });
  G.add(
    new THREE.Mesh(
      new THREE.SphereGeometry(950, 32, 16),
      new THREE.MeshBasicMaterial({ map: neb, side: THREE.BackSide, fog: false, depthWrite: false }),
    ),
  );
  const sp = [];
  for (let k = 0; k < 1800; k++) {
    const a = Math.random() * PI * 2,
      b = Math.acos(Math.random() * 2 - 1),
      r = 500 + Math.random() * 400;
    sp.push(r * Math.sin(b) * Math.cos(a), r * Math.cos(b), r * Math.sin(b) * Math.sin(a) - 400);
  }
  const sg = new THREE.BufferGeometry();
  sg.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3));
  G.add(
    new THREE.Points(sg, new THREE.PointsMaterial({ color: 0xffffff, size: 2, sizeAttenuation: false, fog: false })),
  );
  /* hangar de départ : tunnel lumineux */
  for (let k = 0; k < 8; k++) {
    const fr = new THREE.Mesh(new THREE.TorusGeometry(6, 0.35, 4, 8), emit(k % 2 ? 0x00e5ff : 0xff4081));
    fr.position.set(0, 0, -6 - k * 7);
    fr.rotation.z = PI / 8;
    G.add(fr);
  }
  const hg = new THREE.Mesh(
    new THREE.CylinderGeometry(6.4, 6.4, 60, 8, 1, true),
    new THREE.MeshLambertMaterial({ color: 0x37474f, side: THREE.BackSide }),
  );
  hg.rotation.x = PI / 2;
  hg.rotation.y = PI / 8;
  hg.position.z = -28;
  G.add(hg);
  /* planètes */
  const bands = cvTex(512, 256, (g, w, h) => {
    const cols = ['#e0b07a', '#c98a52', '#f1d3a5', '#a86a3c', '#e8c08e', '#b77a48'];
    for (let y = 0; y < h; y += 8) {
      g.fillStyle = cols[(y / 8 + ((y * 13) % 3)) % cols.length];
      g.fillRect(0, y, w, 8);
    }
    g.fillStyle = '#b5482e';
    g.beginPath();
    g.ellipse(320, 160, 40, 18, 0, 0, 7);
    g.fill();
  });
  const big = new THREE.Mesh(new THREE.SphereGeometry(140, 40, 24), new THREE.MeshLambertMaterial({ map: bands }));
  big.position.set(-260, -60, -860);
  big.rotation.z = 0.3;
  G.add(big);
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(170, 250, 64),
    new THREE.MeshBasicMaterial({ color: 0xd9c19a, side: THREE.DoubleSide, transparent: true, opacity: 0.55 }),
  );
  ring.position.copy(big.position);
  ring.rotation.set(-PI / 2 + 0.35, 0.2, 0);
  G.add(ring);
  const red = new THREE.Mesh(
    new THREE.SphereGeometry(26, 24, 14),
    new THREE.MeshLambertMaterial({ color: 0xd84315, flatShading: true }),
  );
  red.position.set(90, 30, -260);
  G.add(red);
  const moon = new THREE.Mesh(
    new THREE.SphereGeometry(12, 16, 10),
    new THREE.MeshLambertMaterial({ color: 0x9e9e9e, flatShading: true }),
  );
  moon.position.set(-60, -30, -120);
  G.add(moon);
  /* champ d'astéroïdes le long de la courbe */
  const N = 240,
    ast = new THREE.InstancedMesh(
      new THREE.IcosahedronGeometry(1, 0),
      new THREE.MeshLambertMaterial({ color: 0x8d7b6a, flatShading: true }),
      N,
    );
  const m4 = new THREE.Matrix4(),
    q = new THREE.Quaternion(),
    e = new THREE.Euler(),
    ps = new THREE.Vector3(),
    sc = new THREE.Vector3(),
    off = new THREE.Vector3();
  for (let k = 0; k < N; k++) {
    const u = 0.14 + (k / N) * 0.36,
      p = curve.getPointAt(u);
    let r;
    do {
      off.set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).multiplyScalar(80);
      r = off.length();
    } while (r < 9);
    const s = 0.8 + Math.random() * (r > 25 ? 7 : 3);
    q.setFromEuler(e.set(Math.random() * 6, Math.random() * 6, 0));
    ast.setMatrixAt(k, m4.compose(ps.copy(p).add(off), q, sc.set(s, s * 0.8, s * 1.1)));
  }
  G.add(ast);
  /* trou de ver : tube rayé qui défile */
  /* anneaux le long du tube (u = longueur) */
  const stripes = cvTex(256, 64, (g, w, h) => {
    const cols = ['#00e5ff', '#7c4dff', '#ff4081', '#ffea00'];
    for (let x = 0; x < w; x += 64) {
      g.fillStyle = cols[(x / 64) % 4];
      g.fillRect(x, 0, 28, h);
      g.fillStyle = '#05040f';
      g.fillRect(x + 28, 0, 36, h);
    }
  });
  stripes.wrapS = stripes.wrapT = THREE.RepeatWrapping;
  stripes.repeat.set(12, 1);
  const wp = [];
  for (let k = 0; k <= 30; k++) wp.push(curve.getPointAt(0.6 + k * 0.006));
  const worm = new THREE.Mesh(
    new THREE.TubeGeometry(new THREE.CatmullRomCurve3(wp), 120, 7, 16),
    new THREE.MeshBasicMaterial({ map: stripes, side: THREE.BackSide, fog: false }),
  );
  G.add(worm);
  const hemi = new THREE.HemisphereLight(0xb0c4ff, 0x201030, 0.55),
    dl = new THREE.DirectionalLight(0xfff0e0, 1.4);
  dl.position.set(1, 0.6, 0.3);
  G.add(hemi, dl);
  return {
    G,
    curve,
    bg: 0x02030a,
    fog: null,
    len,
    title: 'VOYAGE SPATIAL',
    stripes,
    worm: [0.6, 0.78],
    v0: 30,
  };
}

function ensureSim() {
  if (SIM) return SIM;
  const sc = new THREE.Scene(),
    cam = new THREE.PerspectiveCamera(39, RT_W / RT_H, 0.3, 2000),
    rt = new THREE.WebGLRenderTarget(RT_W, RT_H);
  rt.texture.encoding = THREE.sRGBEncoding;
  SIM = { scene: sc, cam, rt, worlds: { montagne: buildMountain(), espace: buildSpace() } };
  for (const w of Object.values(SIM.worlds)) {
    w.G.visible = false;
    sc.add(w.G);
  }
  return SIM;
}

/* bâtiment : extérieur au parc, intérieur avec écran courbe et plateforme mobile */
export function buildSimulator() {
  const i = B.length;
  B.push({ n: 'Simulateur 4D', k: 'simu' });
  placeBld(i, -92, -85, -PI / 2, 14, 10, (g, w, d) => {
    const P = { parent: g };
    box(w, 6, d, 0x263238, 0, 0, 0, P);
    box(w + 0.4, 0.4, d + 0.4, 0x00e5ff, 0, 6, 0, P);
    box(2.2, 2.8, 0.1, 0x111111, 0, 0, d / 2 + 0.06, P);
    const dm = new THREE.Mesh(
      new THREE.SphereGeometry(4, 20, 12, 0, PI * 2, 0, PI / 2),
      new THREE.MeshStandardMaterial({ color: 0x37474f, metalness: 0.6, roughness: 0.3 }),
    );
    dm.position.y = 6;
    g.add(dm);
    const l = label('SIMULATEUR 4D', '#000000', '#00e5ff', 7, 1.1, g);
    l.position.set(0, 4.4, d / 2 + 0.08);
    for (const x of [-4.5, 4.5]) {
      const st = new THREE.Mesh(new THREE.BoxGeometry(0.2, 4, 0.1), emit(0x00e5ff));
      st.position.set(x, 2.2, d / 2 + 0.06);
      g.add(st);
    }
  });
  const S = shell(i, 20, 16, 0x101418, checker('#1a1f26', '#141920'), 5);
  const { f, spot, anim } = S,
    ox = S.ox,
    oz = S.oz;
  /* affiche d'attente (canevas) */
  const cv = document.createElement('canvas');
  cv.width = 1024;
  cv.height = 256;
  const g2 = cv.getContext('2d'),
    idle = new THREE.CanvasTexture(cv);
  idle.encoding = THREE.sRGBEncoding;
  {
    const gr = g2.createLinearGradient(0, 0, 0, 256);
    gr.addColorStop(0, '#04101e');
    gr.addColorStop(1, '#0b2a40');
    g2.fillStyle = gr;
    g2.fillRect(0, 0, 1024, 256);
    g2.textAlign = 'center';
    g2.fillStyle = '#00e5ff';
    g2.font = 'bold 54px sans-serif';
    g2.fillText('SIMULATEUR 4D', 512, 115);
    g2.fillStyle = '#ffffff';
    g2.font = '26px sans-serif';
    g2.fillText('Assieds-toi et choisis ton aventure!', 512, 165);
  }
  /* écran courbe centré sur la plateforme */
  const cz = -0.5,
    sg = new THREE.CylinderGeometry(SCR_R, SCR_R, SCR_H, 48, 1, true, PI - SCR_ARC / 2, SCR_ARC),
    uv = sg.attributes.uv;
  for (let k = 0; k < uv.count; k++) uv.setX(k, 1 - uv.getX(k));
  const smat = new THREE.MeshBasicMaterial({ map: idle, side: THREE.BackSide, toneMapped: false, fog: false });
  const scr = new THREE.Mesh(sg, smat);
  scr.position.set(ox, 0.3 + SCR_H / 2, oz + cz);
  scene.add(scr);
  /* cadre noir derrière l'écran et bandes DEL au plafond (couleur du film) */
  const frame = new THREE.Mesh(
    new THREE.CylinderGeometry(
      SCR_R + 0.15,
      SCR_R + 0.15,
      SCR_H + 0.3,
      24,
      1,
      true,
      PI - SCR_ARC / 2 - 0.03,
      SCR_ARC + 0.06,
    ),
    new THREE.MeshBasicMaterial({ color: 0x05070a }),
  );
  frame.position.copy(scr.position);
  scene.add(frame);
  const led = new THREE.MeshBasicMaterial({ color: 0x00e5ff });
  for (const x of [-9.6, 9.6]) {
    const s = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.12, 15), led);
    s.position.set(ox + x, 4.85, oz);
    scene.add(s);
  }
  const plat = new THREE.Group();
  plat.position.set(ox, 0.6, oz - 0.5);
  scene.add(plat);
  f(9, 0.6, 4.5, 0x37474f, 0, -0.5, 0, true);
  /* vérins visibles sous la plateforme */
  for (const x of [-3.5, 3.5])
    for (const z of [-1.6, 1.6]) {
      const j = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.7, 6), M(0xb0bec5, 0.3, 0.7));
      j.position.set(x, -0.3, z);
      plat.add(j);
    }
  const pd = new THREE.Mesh(new THREE.BoxGeometry(8.6, 0.15, 4.2), M(0x263238, 0.6));
  pd.position.y = 0.05;
  plat.add(pd);
  const seats = [];
  for (let r = 0; r < 2; r++)
    for (let c = 0; c < 4; c++) {
      const sgp = new THREE.Group();
      sgp.position.set(-3.3 + c * 2.2, 0.3 + r * 0.35, -1 + r * 1.8);
      plat.add(sgp);
      const b = new THREE.Mesh(new THREE.BoxGeometry(1, 0.3, 0.9), M(0xc62828, 0.5));
      sgp.add(b);
      const bk = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 0.2), M(0xc62828, 0.5));
      bk.position.set(0, 0.55, 0.4);
      sgp.add(bk);
      const seat = new THREE.Object3D();
      seat.position.set(0, 0.3, 0);
      seat.rotation.y = PI;
      sgp.add(seat);
      seats.push(seat);
      if ((r + c) % 3 === 1) rider(seat, r * 4 + c);
    }
  /* siège du joueur : rangée avant, le plus près du centre */
  const order = seats
    .map((s, k) => k)
    .sort((a, b) => {
      const A = seats[a].parent.position,
        Bp = seats[b].parent.position;
      return Math.abs(A.x) + A.z * 3 - (Math.abs(Bp.x) + Bp.z * 3);
    });
  const SM = { on: false, t0: 0, mode: 'espace', u: 0, v: 0, roll: 0, pitch: 0, fade: 0, bump: 0 };
  const P0 = new THREE.Vector3(),
    P1 = new THREE.Vector3(),
    T0 = new THREE.Vector3(),
    T1 = new THREE.Vector3(),
    sw = new THREE.Vector3(),
    sq = new THREE.Quaternion(),
    fw = new THREE.Vector3(),
    upv = new THREE.Vector3(),
    camP = new THREE.Vector3(),
    camL = new THREE.Vector3(),
    camR = { p: camP, l: camL },
    white = new THREE.Color(0xffffff),
    black = new THREE.Color(0x000000);
  const finish = () => {
    SM.on = false;
    plat.rotation.set(0, 0, 0);
    plat.position.y = 0.6;
    smat.map = idle;
    smat.color.copy(white);
    led.color.set(0x00e5ff);
    if (SIM) SIM.worlds[SM.mode].G.visible = false;
    if (RIDE && RIDE.kind === 'simu') rideEnd('Wow! Quelle aventure!');
  };
  anim(dt => {
    if (!SM.on) return;
    if (PV.inside !== i) return finish();
    const W = SIM.worlds[SM.mode],
      run = PV.t - SM.t0,
      L = W.len;
    /* vitesse : montée lente puis gravité (montagne) ; poussée puis vitesse de croisière (espace) */
    W.curve.getPointAt(SM.u, P0);
    if (SM.mode === 'montagne') {
      const vg = Math.sqrt(Math.max(0, 2 * 9.8 * (W.yTop - P0.y)));
      SM.v = SM.u < W.uLift ? W.v0 : Math.max(9, Math.min(34, vg));
      if (SM.u > 0.93) SM.v = Math.max(4, SM.v * (1 - (SM.u - 0.93) * 10));
    } else SM.v = run < 3 ? 4 + run * 9 : W.v0;
    SM.u = Math.min(1, SM.u + (SM.v * dt) / L);
    W.curve.getPointAt(SM.u, P0);
    W.curve.getTangentAt(SM.u, T0);
    W.curve.getTangentAt(Math.min(1, SM.u + 12 / L), T1);
    P1.copy(P0).addScaledVector(T0, 8).addScaledVector(T1, 4);
    /* virage : >0 à gauche ; pente : T.y */
    const turn = T0.z * T1.x - T0.x * T1.z,
      roll = Math.max(-0.5, Math.min(0.5, turn * SM.v * 0.12));
    SM.roll += (roll - SM.roll) * Math.min(1, dt * 3);
    SM.pitch += (T0.y - SM.pitch) * Math.min(1, dt * 4);
    const C = SIM.cam;
    C.position.copy(P0);
    C.up.set(0, 1, 0);
    C.lookAt(P1);
    C.rotateZ(SM.roll * 0.9);
    if (W.stripes) {
      const inW = SM.u > W.worm[0] && SM.u < W.worm[1];
      W.stripes.offset.x -= dt * (inW ? 2 : 0.3);
      if (inW) C.rotateZ(run * 1.5);
      SM.bump = inW ? 0.04 : 0.012;
    } else SM.bump = SM.u < W.uLift ? 0.012 : SM.v > 24 ? 0.05 : 0.02;
    /* fondu d'entrée et de sortie */
    SM.fade = Math.min(1, run / 1.2, (1 - SM.u) * 25 + (SM.u >= 1 ? 0 : 0.05));
    smat.color.copy(black).lerp(white, Math.max(0, SM.fade));
    renderer.setRenderTarget(SIM.rt);
    renderer.render(SIM.scene, C);
    renderer.setRenderTarget(null);
    /* plateforme : penche avec la pente et les virages, vibre avec la vitesse */
    const vib = Math.sin(run * 31) * SM.bump * 0.4 + Math.sin(run * 47) * SM.bump * 0.3;
    plat.rotation.x = Math.max(-0.2, Math.min(0.2, SM.pitch * 0.45)) + vib;
    plat.rotation.z = SM.roll * 0.35;
    plat.position.y = 0.6 + Math.abs(vib) * 1.5;
    PV.shake = Math.max(PV.shake, SM.bump * 0.6);
    led.color.setHSL(SM.mode === 'espace' ? (0.55 + run * 0.05) % 1 : 0.33, 0.9, 0.35 + SM.bump * 4);
    if (Math.random() < SM.v * 0.004) noise(0.25, 90 + SM.v * 8, 0.06 + SM.v * 0.004);
    if (SM.u >= 1 || run > 60) finish();
  });
  spot(
    0,
    2.8,
    'Lancer le simulateur',
    () => {
      if (SM.on) return toast('La simulation est déjà commencée!');
      panel(
        'Simulateur 4D',
        '<div class="gbtns"><button data-a="montagne"><b>Montagnes extrêmes</b></button><button data-a="espace"><b>Voyage spatial</b></button></div>',
        a => {
          closeMenu();
          ensureSim();
          SM.mode = a;
          SM.u = 0;
          SM.roll = SM.pitch = 0;
          const W = SIM.worlds[a];
          W.G.visible = true;
          SIM.scene.background = new THREE.Color(W.bg);
          SIM.scene.fog = W.fog ? new THREE.Fog(...W.fog) : null;
          smat.map = SIM.rt.texture;
          const k = order.find(n => !seats[n].children.length);
          const seat = seats[k === undefined ? 0 : k];
          rideBoard('simu', seat, [ox, oz + 2.8], () => PI);
          /* caméra à la hauteur des yeux, fixée au siège : elle suit la plateforme */
          RIDE.camFn = () => {
            seat.updateWorldMatrix(true, false);
            seat.getWorldPosition(sw);
            seat.getWorldQuaternion(sq);
            fw.set(0, 0, 1).applyQuaternion(sq);
            upv.set(0, 1, 0).applyQuaternion(sq);
            camP.copy(sw).addScaledVector(upv, 1.25).addScaledVector(fw, -0.2);
            camL.copy(camP).addScaledVector(fw, 10).addScaledVector(upv, 0.1);
            return camR;
          };
          SM.on = true;
          SM.t0 = PV.t;
          toast('Attache ta ceinture! ' + W.title + ' commence.');
          tone(220, 0.4, 0, 'sawtooth', 0.08);
          tone(330, 0.4, 0.4, 'sawtooth', 0.08);
          tone(440, 0.6, 0.8, 'sawtooth', 0.1);
        },
      );
    },
    1.4,
  );
  insideAnims[i].forEach(fn => fn(0.016));
  mapLabels.push({ n: 'Simulateur 4D', door: { x: -98, z: -85 } });
}
