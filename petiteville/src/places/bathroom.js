import * as THREE from 'three';
import { PV } from '../core/state.js';
import { noise } from '../audio.js';
import { PI, scene } from '../core/engine.js';
import { M, checker, emit } from '../core/textures.js';
import { CRUISE } from './cruise.js';
import { CRB, crLook, crPick } from './cruiseDecks.js';
import { setFx } from '../player/eat.js';
import { setPose, standUp } from '../player/player.js';
import { toast } from '../ui/hud.js';

/* ---------- Salle de bain partagée (modèle de la suite du navire) ----------
   Toilette, lavabo-miroir (gestes animés), douche vitrée, baignoire moussante, faïence.
   Utilisée par le navire, les maisons, l'hôtel et le parc aquatique.
   S = { X, Z, fy, f, spot, mesh, anim } en coordonnées locales ; bathKit() en fabrique un pour un intérieur ordinaire. */
/* matériaux partagés, créés au premier besoin (les maisons sont construites avant le navire) */
export function bathMats() {
  if (!CRB.mirror)
    CRB.mirror = new THREE.MeshStandardMaterial({
      color: 0xc9dbe6,
      roughness: 0.05,
      metalness: 0.6,
      emissive: 0x2a3a44,
    });
  if (!CRB.glass)
    CRB.glass =
      CRUISE.glass ||
      new THREE.MeshStandardMaterial({ color: 0xb3e5fc, transparent: true, opacity: 0.3, roughness: 0.05 });
  return CRB;
}
/* adapte un intérieur ordinaire (shell, maison) au format attendu par les équipements ci-dessous */
export function bathKit(i, ox, oz, f, spot, anim) {
  return {
    X: ox,
    Z: oz,
    fy: 0,
    sea: false,
    f,
    spot,
    anim,
    mesh: (geo, mat, dx, y, dz) => {
      const m = new THREE.Mesh(geo, mat);
      m.position.set(ox + dx, y, oz + dz);
      scene.add(m);
      return m;
    },
  };
}
/* carrelage et faïence comme dans la suite : plancher en damier, faïence à mi-hauteur sur les murs listés
   (walls = [x0, z0, x1, z1] : segments le long des faces intérieures) */
export function bathTiles(
  S,
  x0,
  x1,
  z0,
  z1,
  walls,
  y = 0.016,
  light = ['#f3efe6', '#d7ccc8'],
  dark = ['#a1887f', '#8d6e63'],
) {
  const T = [checker(light[0], light[1]), checker(dark[0], dark[1])];
  S.f(x1 - x0, 0.02, z1 - z0, 0, (x0 + x1) / 2, (z0 + z1) / 2, y, false, { mat: T[0], ts: 1, shadow: false });
  for (const [a, b, c, d] of walls)
    S.f(Math.max(0.02, Math.abs(c - a)), 1.25, Math.max(0.02, Math.abs(d - b)), 0, (a + c) / 2, (b + d) / 2, 0, false, {
      mat: T[1],
      ts: 1,
      shadow: false,
    });
}
/* ---------- équipements (coordonnées locales, rot = direction vers laquelle l'objet fait face) ---------- */
export function crToilet(S, x, z, rot) {
  const fx = Math.round(Math.sin(rot)),
    fz = Math.round(Math.cos(rot)),
    al = fz !== 0,
    w = (a, b) => (al ? a : b),
    d = (a, b) => (al ? b : a);
  S.f(w(0.4, 0.5), 0.4, d(0.4, 0.5), 0xffffff, x, z, 0, true);
  S.f(w(0.42, 0.52), 0.04, d(0.42, 0.52), 0xeceff1, x + fx * 0.02, z + fz * 0.02, 0.4, false);
  S.f(w(0.44, 0.18), 0.42, d(0.44, 0.18), 0xffffff, x - fx * 0.32, z - fz * 0.32, 0.4, false);
  S.f(w(0.1, 0.04), 0.03, d(0.1, 0.04), 0xb0bec5, x - fx * 0.3, z - fz * 0.3, 0.83, false);
  S.f(0.12, 0.12, 0.12, 0xfafafa, x - fz * 0.45, z + fx * 0.45, 0.7, false); /* papier de toilette */
  S.spot(
    x + fx * 0.8,
    z + fz * 0.8,
    "S'asseoir sur la toilette",
    () => {
      setPose('sit', S.X + x, S.Z + z, rot, 'toilet', [S.X + x + fx * 0.8, S.Z + z + fz * 0.8], S.fy + 0.44);
      toast('Un petit moment de tranquillité…');
      setTimeout(() => {
        if (PV.pose && PV.pose.extra === 'toilet') {
          noise(1.4, 700, 0.25);
          toast("FLOUSH! N'oublie pas de te laver les mains.");
        }
      }, 3500);
    },
    0.7,
  );
}
export function crSink(S, x, z, rot, wide = 0.9) {
  const fx = Math.round(Math.sin(rot)),
    fz = Math.round(Math.cos(rot)),
    al = fz !== 0,
    w = (a, b) => (al ? a : b),
    d = (a, b) => (al ? b : a);
  S.f(w(wide, 0.5), 0.8, d(wide, 0.5), 0x6d4c41, x, z, 0, true);
  S.f(w(wide + 0.04, 0.54), 0.05, d(wide + 0.04, 0.54), 0xf5f5f5, x, z, 0.8, false);
  for (const o of wide > 1.2 ? [-0.4, 0.4] : [0]) {
    const bx = x + fz * o,
      bz = z - fx * o;
    S.f(w(0.4, 0.3), 0.02, d(0.4, 0.3), 0xb3e5fc, bx + fx * 0.04, bz + fz * 0.04, 0.84, false);
    S.f(0.04, 0.22, 0.04, 0xcfd8dc, bx - fx * 0.18, bz - fz * 0.18, 0.85, false);
    S.f(w(0.04, 0.14), 0.03, d(0.04, 0.14), 0xcfd8dc, bx - fx * 0.12, bz - fz * 0.12, 1.04, false);
  }
  /* miroir, cadre et réglette lumineuse */
  const mr = S.mesh(new THREE.PlaneGeometry(wide - 0.05, 0.8), bathMats().mirror, x - fx * 0.24, 1.5, z - fz * 0.24);
  mr.rotation.y = rot;
  S.f(w(wide + 0.06, 0.03), 0.9, d(wide + 0.06, 0.03), 0x8d6e63, x - fx * 0.26, z - fz * 0.26, 1.05, false);
  const lt = S.mesh(
    new THREE.BoxGeometry(w(wide - 0.1, 0.05), 0.05, d(wide - 0.1, 0.05)),
    emit(0xfff3c4),
    x - fx * 0.21,
    2.0,
    z - fz * 0.21,
  );
  void lt;
  S.f(0.08, 0.16, 0.08, 0xec407a, x + fz * (wide / 2 - 0.12), z - fx * (wide / 2 - 0.12), 0.85, false); /* savon */
  S.spot(
    x + fx * 0.7,
    z + fz * 0.7,
    'Lavabo et miroir',
    () => {
      CRB.sink = { x: S.X + x, z: S.Z + z, fx, fz, rot, fy: S.fy };
      crSinkMenu();
    },
    0.7,
  );
}
/* gestes au lavabo : le joueur se place devant, bouge les bras ~4 s (eau qui coule pour les mains et les dents) */
export const CR_SINK = {
  hands: ['Se laver les mains', 'Mains propres! Ça sent le savon à la lavande.', 3000],
  face: ["S'asperger le visage", 'Splash! Bien réveillé.', 2600],
  teeth: ['Se brosser les dents', 'Sourire étincelant! ✨', 5000],
  flex: ['Prendre la pose devant le miroir', 'Tu es superbe aujourd’hui!', 0],
};
export function crSinkGo(mode) {
  const K = CRB.sink;
  if (!K) return;
  standUp();
  PV.pose = {
    kind: 'stand',
    extra: 'crsink',
    mode,
    t: 0,
    wx: K.x - K.fx * 0.12,
    wz: K.z - K.fz * 0.12,
    wy: K.fy + 0.94,
    back: [K.x + K.fx * 0.7, K.z + K.fz * 0.7],
  };
  PV.face = K.rot + PI;
  PV.player.position.set(K.x + K.fx * 0.55, K.fy, K.z + K.fz * 0.55);
  PV.player.rotation.set(0, PV.face, 0);
  if (CR_SINK[mode][2]) noise(1.6, CR_SINK[mode][2], 0.06);
}
export function crSinkMenu() {
  crPick('Lavabo et miroir', [
    ...Object.keys(CR_SINK).map(k => [CR_SINK[k][0], () => crSinkGo(k)]),
    ['Se recoiffer devant le miroir', () => crLook('salon', undefined, PV.face + PI, 0.9)],
  ]);
}
export function crSinkAnim() {
  const P = PV.pose,
    on = P && P.extra === 'crsink',
    water = on && P.mode !== 'flex' && P.t < 3.2,
    teeth = on && P.mode === 'teeth';
  if (!CRB.stream) {
    if (!on) return;
    CRB.stream = new THREE.Mesh(
      new THREE.CylinderGeometry(0.012, 0.02, 0.16, 6),
      new THREE.MeshStandardMaterial({ color: 0xb3e5fc, transparent: true, opacity: 0.7 }),
    );
    scene.add(CRB.stream);
    /* brosse à dents tenue dans la main droite (enfant de l'avant-bras) */
    CRB.brush = new THREE.Group();
    const h = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.025, 0.17), M(0x29b6f6, 0.5));
    const b = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.035, 0.04), M(0xffffff, 0.8));
    h.position.z = 0.06;
    b.position.set(0, 0.025, 0.13);
    CRB.brush.add(h, b);
    CRB.brush.position.set(0, -0.3, 0.04);
  }
  CRB.stream.visible = water;
  const fo = PV.player.userData.arms[0].userData.fore;
  if (teeth && CRB.brush.parent !== fo) fo.add(CRB.brush);
  else if (!teeth && CRB.brush.parent) {
    CRB.brush.parent.remove(CRB.brush);
    fo.rotation.x = 0; /* coude replié pendant le brossage : on le remet droit */
    PV.player.userData.arms[0].rotation.z = -0.08;
  }
  if (!on) return;
  if (water) {
    CRB.stream.position.set(P.wx, P.wy, P.wz);
    CRB.stream.scale.x = CRB.stream.scale.z = 1 + Math.sin(PV.t * 30) * 0.2;
  }
  const A = PV.player.userData.arms,
    t = P.t;
  if (P.mode === 'hands') {
    A[0].rotation.x = -1.0 + Math.sin(t * 14) * 0.18;
    A[1].rotation.x = -1.0 - Math.sin(t * 14) * 0.18;
  } else if (P.mode === 'face') {
    const up = Math.sin(Math.min(1, (t % 1.2) / 1.2) * PI);
    A[0].rotation.x = A[1].rotation.x = -0.9 - up * 1.4;
    if (t % 1.2 < 0.05 && t > 0.5) noise(0.25, 2500, 0.06);
  } else if (P.mode === 'teeth') {
    /* bras le long du corps vers l'avant, coude plié : la brosse arrive à la bouche et va de gauche à droite */
    A[0].rotation.x = -1.1;
    A[0].rotation.z = -0.08 + Math.sin(t * 18) * 0.08;
    fo.rotation.x = -1.9 + Math.sin(t * 18) * 0.06;
    A[1].rotation.x = 0;
  } else {
    /* pose : bras levés, puis clin d'œil */
    const k = Math.min(1, t * 2);
    A[0].rotation.x = A[1].rotation.x = -2.6 * k;
    PV.player.rotation.y = PV.face + Math.sin(t * 3) * 0.25;
  }
  if (t > 4) {
    const msg = CR_SINK[P.mode][1];
    standUp();
    if (P.mode === 'teeth') setFx(1.1, 15, 'Haleine fraîche');
    toast(msg);
  }
}
export function crShower(S, x, z, rot) {
  const fx = Math.round(Math.sin(rot)),
    fz = Math.round(Math.cos(rot));
  S.f(0.95, 0.08, 0.95, 0xeceff1, x, z, 0, false);
  /* parois vitrées sur les côtés ouverts, demi-porte devant */
  for (const [px, pz] of [
    [fz, -fx],
    [-fz, fx],
  ])
    S.f(px ? 0.03 : 0.95, 2.1, pz ? 0.03 : 0.95, 0, x + px * 0.47, z + pz * 0.47, 0.08, false, {
      mat: bathMats().glass,
    });
  S.f(fx ? 0.03 : 0.5, 2.1, fz ? 0.03 : 0.5, 0, x + fx * 0.47 + fz * 0.22, z + fz * 0.47 - fx * 0.22, 0.08, false, {
    mat: bathMats().glass,
  });
  S.f(0.05, 2.2, 0.05, 0xb0bec5, x - fx * 0.42, z - fz * 0.42, 0, false);
  const hd = S.mesh(
    new THREE.CylinderGeometry(0.13, 0.08, 0.05, 12),
    M(0xcfd8dc, 0.2, 0.8),
    x - fx * 0.3,
    2.12,
    z - fz * 0.3,
  );
  void hd;
  S.f(0.25, 0.3, 0.08, 0xffffff, x - fx * 0.44 + fz * 0.3, z - fz * 0.44 - fx * 0.3, 1.2, false); /* shampoing */
  S.spot(
    x + fx * 0.9,
    z + fz * 0.9,
    'Prendre une douche',
    () => {
      standUp();
      PV.pose = {
        kind: 'stand',
        extra: 'crshower',
        hx: S.X + x - fx * 0.3,
        hz: S.Z + z - fz * 0.3,
        hy: S.fy + 2.1,
        back: [S.X + x + fx * 0.9, S.Z + z + fz * 0.9],
        t: 0,
      };
      PV.face = rot + PI;
      PV.player.position.set(S.X + x, S.fy + 0.05, S.Z + z);
      PV.player.rotation.set(0, PV.face, 0);
      toast('Ahhh… une bonne douche chaude!');
    },
    0.7,
  );
}
export function crShowerAnim(dt) {
  const P = PV.pose,
    on = P && P.extra === 'crshower';
  if (!CRB.drops) {
    if (!on) return;
    CRB.drops = [];
    const g = new THREE.CylinderGeometry(0.008, 0.008, 0.16, 4),
      m = M(0x81d4fa, 0.1);
    for (let k = 0; k < 40; k++) {
      const d = new THREE.Mesh(g, m);
      scene.add(d);
      CRB.drops.push({ m: d, ph: Math.random(), a: Math.random() * PI * 2, r: 0.04 + Math.random() * 0.2 });
    }
  }
  CRB.drops.forEach(D => {
    D.m.visible = on;
    if (!on) return;
    D.ph = (D.ph + dt * 1.8) % 1;
    D.m.position.set(
      P.hx + Math.cos(D.a) * D.r * (1 + D.ph),
      P.hy - D.ph * 2.05,
      P.hz + Math.sin(D.a) * D.r * (1 + D.ph),
    );
  });
  if (!on) return;
  const A = PV.player.userData.arms;
  A[0].rotation.x = -2.4 + Math.sin(PV.t * 8) * 0.4;
  A[1].rotation.x = -2.2 + Math.cos(PV.t * 8) * 0.4;
  if (!P.snd || PV.t > P.snd) {
    P.snd = PV.t + 0.9;
    noise(1, 3500, 0.07);
  }
  if (P.t > 7) {
    standUp();
    setFx(1.2, 20, 'Tout propre');
    toast('Tout propre! Ça sent bon le savon.');
  }
}
/* baignoire de la suite (comme à l'hôtel) : le long de z, centrée en (X, Z), mousse animée */
export function crSuiteBath(S, X, Z, s = 1) {
  const { f } = S;
  f(1.1, 0.12, 2.6, 0xffffff, X, Z, 0, false);
  for (const s2 of [-1, 1]) {
    f(0.1, 0.62, 2.6, 0xffffff, X + s2 * 0.5, Z, 0, false);
    f(1.1, 0.62, 0.1, 0xffffff, X, Z + s2 * 1.25, 0, false);
  }
  f(1.1, 0.62, 2.6, 0, X, Z, 0, true).visible = false;
  const bw = S.mesh(
    new THREE.PlaneGeometry(0.9, 2.4),
    new THREE.MeshStandardMaterial({ color: 0x80deea, roughness: 0.05, transparent: true, opacity: 0.55 }),
    X,
    0.46,
    Z,
  );
  bw.rotation.x = -PI / 2;
  const foam = [],
    fg = new THREE.SphereGeometry(1, 8, 6),
    fm = M(0xffffff, 0.6);
  for (let k = 0; k < 26; k++) {
    const m = S.mesh(fg, fm, X + (Math.random() - 0.5) * 0.75, 0.47, Z + (Math.random() - 0.5) * 2.2);
    m.userData.r = 0.05 + Math.random() * 0.05;
    foam.push(m);
  }
  const fa = S.mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.35, 8), M(0xcfd8dc, 0.2, 0.8), X, 0.8, Z - 1.2);
  void fa;
  /* bougies, serviettes roulées, canard */
  for (const o of [-0.8, 0, 0.8]) {
    S.f(0.07, 0.12, 0.07, 0xfff8e1, X + s * 0.62, Z + o, 0.62, false);
    S.mesh(new THREE.SphereGeometry(0.025, 6, 4), emit(0xffb74d), X + s * 0.62, 0.77, Z + o);
  }
  S.f(0.5, 0.5, 0.4, 0xd7ccc8, X - s * 1.1, Z + 1.0, 0, true);
  for (let k = 0; k < 3; k++) S.f(0.4, 0.1, 0.3, 0xffffff, X - s * 1.1, Z + 1.0, 0.5 + k * 0.11, false);
  const duck = S.mesh(new THREE.SphereGeometry(0.07, 8, 6), M(0xffeb3b, 0.5), X + s * 0.2, 0.5, Z + 0.4);
  S.anim(() => {
    const on = PV.pose && PV.pose.extra === 'bath';
    bw.position.y = S.fy + 0.46 + Math.sin(PV.t * 3) * 0.005;
    duck.position.y = S.fy + 0.5 + Math.sin(PV.t * 2.2) * 0.012;
    foam.forEach((m, k) => m.scale.setScalar(m.userData.r * (on ? 1.2 + Math.sin(PV.t * 2 + k) * 0.15 : 0.8)));
    if (on && Math.random() < 0.01) noise(0.4, 1800, 0.04);
  });
  foam.forEach(m => m.scale.setScalar(m.userData.r * 0.8));
  S.spot(
    X - s * 1.0,
    Z - 0.3,
    'Prendre un bain moussant',
    () => {
      setPose('lie', S.X + X, S.Z + Z + 1.05, 0, 'bath', [S.X + X - s * 1.0, S.Z + Z - 0.3], S.fy + 0.2);
      setFx(1.25, 40, 'Bain de luxe');
      noise(2, 3000, 0.12);
      toast(
        S.sea === false
          ? 'Tu te glisses dans le bain moussant… quelle détente!'
          : 'Tu te glisses dans le bain moussant… avec vue sur la mer!',
      );
      setTimeout(() => {
        if (PV.pose && PV.pose.extra === 'bath') toast('Blub blub… tu fais des bulles avec la mousse!');
      }, 5000);
    },
    0.9,
  );
}
