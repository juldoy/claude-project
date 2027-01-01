import * as THREE from 'three';
import { PV } from '../core/state.js';
import { noise } from '../audio.js';
import { SKINS, person, walkAnim } from '../characters.js';
import { PI, camera, scene } from '../core/engine.js';
import { M, T, TM, box, colliders, emit, label, tex } from '../core/textures.js';
import { spots } from './city.js';
import { mapLabels } from './zoo.js';
import { foodMenu, updateCrowd } from './stadium.js';
import { FB, buildFootballGame, footWatched, updateFootballGame } from './footballGame.js';
import { setPose, standUp } from '../player/player.js';
import { panel } from './casino.js';
import { buy, toast } from '../ui/hud.js';
import { closeMenu } from '../ui/menus.js';
import { propPole } from '../world/props.js';

/* ---------- STADE BORÉAL : stade de football (NFL) ----------
   À l'est du Stade de la Baie, au bout de la place publique. Terrain dans l'axe nord-sud.
   Repère LOCAL du terrain : centre en (0,0), u le long du terrain (vers le sud, la mer), v en travers (vers l'ouest).
   F2W() passe au monde ; les éléments fixes sont dans FOOT.grp (groupe au centre, tourné comme le Stade de la Baie).
   Estrades : un « rectangle arrondi » tout près du terrain (6 m des lignes de côté, 7 m des lignes de fond) ; tout ce
   qui appartient aux estrades se place avec rrAt(s, d) : s = abscisse le long du devant des estrades, d = recul. */
export const FOOT = {
  cx: 372,
  cz: -45,
  ca: 47.9, // demi-longueur du rectangle intérieur (u)
  cb: 16.4, // demi-largeur (v)
  R: 14, // rayon des coins
  rows: 14,
  dep: 0.9, // profondeur d'une rangée
  gw: 3, // demi-largeur d'une porte
  per: 0,
  gates: [], // [s, nom]
  pcs: null,
  grp: null,
  fans: null,
  heads: null,
  fanData: null,
  cheerT: 0,
  cheerUntil: 0,
  waveT: -9,
  vendors: [],
  seat: null, // {s, row}
  view: 0,
  lookYaw: 0,
  lookPitch: 0,
  lastYaw: 0,
  call: null,
  shoutT: 0,
  crowd: [],
  crowdCols: null,
  statues: [],
  free: [], // sièges gardés libres pour le joueur [s, rangée]
  farOk: true, // joueurs habillés de loin (seulement quand on est au stade)
  shown: true, // détails visibles (joueurs, vendeurs, spectateurs) : seulement à moins de 118 m
  inst: [], // sièges et spectateurs instanciés
  cooks: [],
};
export const fRowY = k => 1.2 + k * 0.55;
export const F2W = (u, v) => [FOOT.cx - v, FOOT.cz + u];
const fDepth = () => FOOT.rows * FOOT.dep;
/* morceaux du devant des estrades, parcourus dans le sens anti-horaire (u → v), départ au milieu du côté ouest */
function rrPieces() {
  const { ca, cb, R } = FOOT,
    H = PI / 2;
  const L = (u0, v0, du, dv, len, nu, nv) => ({
    len,
    arc: false,
    f: (t, d) => [u0 + du * t + nu * d, v0 + dv * t + nv * d, nu, nv],
  });
  const A = (cu, cv, a0) => ({
    len: R * H,
    arc: true,
    f: (t, d) => {
      const a = a0 + t / R,
        c = Math.cos(a),
        s = Math.sin(a);
      return [cu + (R + d) * c, cv + (R + d) * s, c, s];
    },
  });
  return [
    L(0, cb + R, -1, 0, ca, 0, 1),
    A(-ca, cb, H),
    L(-ca - R, cb, 0, -1, 2 * cb, -1, 0),
    A(-ca, -cb, PI),
    L(-ca, -cb - R, 1, 0, 2 * ca, 0, -1),
    A(ca, -cb, 3 * H),
    L(ca + R, -cb, 0, 1, 2 * cb, 1, 0),
    A(ca, cb, 0),
    L(ca, cb + R, -1, 0, ca, 0, 1),
  ];
}
/* point des estrades : [u, v, nu, nv, coin?] à l'abscisse s, reculé de d (normale vers l'extérieur) */
export function rrAt(s, d) {
  const P = FOOT.per;
  s = ((s % P) + P) % P;
  for (const p of FOOT.pcs) {
    if (s <= p.len) {
      const r = p.f(s, d);
      r.push(p.arc);
      return r;
    }
    s -= p.len;
  }
  const p = FOOT.pcs[FOOT.pcs.length - 1],
    r = p.f(p.len, d);
  r.push(p.arc);
  return r;
}
/* abscisses d'échantillonnage entre s0 et s1 : bouts des côtés droits, un point par mètre dans les coins */
function sList(s0, s1, step = 1) {
  const out = [s0];
  let a = 0;
  for (const p of FOOT.pcs) {
    const b = a + p.len;
    if (b > s0 && a < s1) {
      if (p.arc) for (let s = Math.max(a, s0) + step; s < Math.min(b, s1); s += step) out.push(s);
      if (b < s1 && b > s0) out.push(b);
    }
    a = b;
  }
  out.push(s1);
  return out.sort((x, y) => x - y).filter((s, i, A) => i === 0 || s - A[i - 1] > 1e-4);
}
/* surface balayée le long des estrades : profil [[d, y], ...] (repère du groupe : x = u, z = v) */
function rrSweep(ss, prof) {
  const pos = [],
    idx = [],
    n = prof.length;
  for (const s of ss)
    for (const [d, y] of prof) {
      const [u, v] = rrAt(s, d);
      pos.push(u, y, v);
    }
  for (let i = 0; i < ss.length - 1; i++)
    for (let j = 0; j < n - 1; j++) {
      const a = i * n + j,
        b = (i + 1) * n + j;
      idx.push(a, b, b + 1, a, b + 1, a + 1);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}
/* bout de section : le profil des gradins fermé (triangulé) à l'abscisse s */
function capGeo(s, prof) {
  const pts = prof.map(([d, y]) => new THREE.Vector2(d, y));
  const tris = THREE.ShapeUtils.triangulateShape(pts, []);
  const pos = [];
  for (const [d, y] of prof) {
    const [u, v] = rrAt(s, d);
    pos.push(u, y, v);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(tris.flat());
  g.computeVertexNormals();
  return g;
}
/* collisions (non sautables) d'une bande des estrades entre s0 et s1, de d = da à db */
function colStrip(s0, s1, da, db) {
  const ss = sList(s0, s1, 1.5);
  for (let i = 0; i < ss.length - 1; i++) {
    let x0 = 1e9,
      x1 = -1e9,
      z0 = 1e9,
      z1 = -1e9;
    for (const s of [ss[i], ss[i + 1]])
      for (const d of [da, db]) {
        const [u, v] = rrAt(s, d),
          [x, z] = F2W(u, v);
        x0 = Math.min(x0, x);
        x1 = Math.max(x1, x);
        z0 = Math.min(z0, z);
        z1 = Math.max(z1, z);
      }
    colliders.push({ x0, x1, z0, z1, h: 99 });
  }
}
/* orientation (monde) d'un personnage assis qui regarde le terrain depuis l'abscisse s */
export const faceField = s => {
  const [, , nu, nv] = rrAt(s, 0);
  return Math.atan2(nv, -nu);
};
/* rotation dans le groupe d'un objet dont la face +z regarde vers l'extérieur */
const outRot = s => {
  const [, , nu, nv] = rrAt(s, 0);
  return Math.atan2(nu, nv);
};
const sAt = (s, d) => {
  const [u, v] = rrAt(s, d);
  return F2W(u, v);
};
export const nearFoot = () => {
  if (PV.inside >= 0) return 0;
  const p = PV.player.position;
  return Math.max(0, 1 - Math.hypot(p.x - FOOT.cx, p.z - FOOT.cz) / 130);
};
const footStatueNear = (x, z, m) => {
  for (const [sx, sz] of FOOT.statues) if (Math.abs(x - sx) < m && Math.abs(z - sz) < m) return [sx, sz];
  return null;
};
const footInBox = (b, x, z) => x > b.x0 - 0.7 && x < b.x1 + 0.7 && z > b.z0 - 0.7 && z < b.z1 + 0.7;
/* la foule de l'esplanade : vers une porte, un casse-croûte, la billetterie ou au hasard (jamais dans un socle) */
function footCrowdPick(c) {
  for (let k = 0; k < 6; k++) {
    const r = Math.random();
    if (r < 0.3) {
      const s = [0, 12, -12][Math.floor(Math.random() * 3)];
      [c.tx, c.tz] = sAt(s, fDepth() + 3 + Math.random() * 2);
    } else if (r < 0.4) {
      c.tx = 313 + Math.random();
      c.tz = -58 + (Math.random() - 0.5) * 2;
    } else {
      c.tx = 295 + Math.random() * 25;
      c.tz = -75 + Math.random() * 60;
    }
    if (!footStatueNear(c.tx, c.tz, 2.4) && !(c.cols && c.cols.some(b => footInBox(b, c.tx, c.tz)))) return;
  }
}
/* gens qu'on ne traverse pas : foule de l'esplanade et joueurs sur le terrain */
export function footPeopleAt(x, z) {
  if (PV.inside >= 0 || !FOOT.grp || Math.abs(x - FOOT.cx) > 90 || Math.abs(z - FOOT.cz) > 95) return null;
  for (const c of FOOT.crowd)
    if (Math.abs(c.x - x) < 0.6 && Math.abs(c.z - z) < 0.6) return { crowd: true, x: c.x, z: c.z };
  for (const a of FB.actors) {
    const P = a.g.position;
    if (Math.abs(P.x - x) < 0.6 && Math.abs(P.z - z) < 0.6) return { crowd: true, x: P.x, z: P.z };
  }
  return null;
}
export function buildFootball() {
  const cw = PV.curWhere;
  PV.curWhere = -1;
  FOOT.pcs = rrPieces();
  FOOT.per = FOOT.pcs.reduce((a, p) => a + p.len, 0);
  const { ca, cb, R, rows, dep, gw, cx, cz } = FOOT,
    H = (PI / 2) * R,
    D = fDepth(),
    top = fRowY(rows - 1);
  FOOT.gates = [
    [0, 'A'],
    [ca + H + cb, 'B'],
    [2 * ca + 2 * H + 2 * cb, 'C'],
    [3 * ca + 3 * H + 3 * cb, 'D'],
  ];
  const G = new THREE.Group();
  G.position.set(cx, 0, cz);
  G.rotation.y = -PI / 2; /* comme le Stade de la Baie : x local = u (vers +z monde), z local = v (vers −x monde) */
  scene.add(G);
  FOOT.grp = G;
  const P0 = { parent: G };
  /* ----- esplanade (au bout de la place publique), anneau autour du stade ----- */
  {
    const t = tex((g, S) => {
      g.fillStyle = '#c9c2b4';
      g.fillRect(0, 0, S, S);
      g.strokeStyle = '#a99f8e';
      g.lineWidth = 3;
      for (let i = 0; i <= S; i += S / 4) {
        g.beginPath();
        g.moveTo(i, 0);
        g.lineTo(i, S);
        g.moveTo(0, i);
        g.lineTo(S, i);
        g.stroke();
      }
    });
    t.repeat.set(34 / 4, 64 / 4);
    const m = new THREE.Mesh(
      new THREE.PlaneGeometry(34, 64),
      new THREE.MeshStandardMaterial({ map: t, roughness: 0.85 }),
    );
    m.rotation.x = -PI / 2;
    m.position.set(309, 0.034, -45); /* x 292..326 : prolonge la place du Stade de la Baie (qui finit à x 292) */
    m.receiveShadow = true;
    scene.add(m);
    const ring = new THREE.Mesh(
      rrSweep(sList(0, FOOT.per, 1.2), [
        [D + 0.5, 0.022],
        [D + 7, 0.022],
      ]),
      M(0xbdb6a8, 0.9),
    );
    ring.receiveShadow = true;
    G.add(ring);
    for (const [x, z] of [
      [289.5, -74] /* déplacé hors de l'entrée de l'allée du circuit de F1 (Jul s'y cognait) */,
      [296, -16],
      [318, -74],
      [318, -16],
    ]) {
      const lm = new THREE.Mesh(new THREE.SphereGeometry(0.3, 12, 8), emit(0xfff3c4));
      propPole(x, z, 4.2, 0x263238, lm);
    }
  }
  /* ----- terrain : gazon, lignes, zones des buts aux couleurs des équipes (redessinées à chaque partie) ----- */
  {
    const sh = new THREE.Shape();
    const ss = sList(0, FOOT.per, 1.5);
    ss.forEach((s, i) => {
      const [u, v] = rrAt(s, 0);
      if (i) sh.lineTo(u, -v);
      else sh.moveTo(u, -v);
    });
    const base = new THREE.Mesh(new THREE.ShapeGeometry(sh), M(0x3c8a37, 0.95));
    base.rotation.x = -PI / 2; /* (u, −v) couché : y de la forme → −z → v */
    base.position.y = 0.02;
    base.receiveShadow = true;
    G.add(base);
    const cv = document.createElement('canvas');
    cv.width = 1440;
    cv.height = 640;
    const ft = new THREE.CanvasTexture(cv);
    ft.encoding = THREE.sRGBEncoding;
    ft.anisotropy = 4;
    const field = new THREE.Mesh(
      new THREE.PlaneGeometry(109.73, 48.77),
      new THREE.MeshStandardMaterial({ map: ft, roughness: 0.95 }),
    );
    field.rotation.x = -PI / 2;
    field.position.y = 0.032;
    field.receiveShadow = true;
    field.userData.field = 1; /* texture redessinée : hors des lots */
    G.add(field);
    FB.fieldTex = { cv, t: ft };
    /* poteaux des buts (jaunes) sur les lignes de fond : poteau à l'arrière, col de cygne, barre à 3,05 m */
    const yel = M(0xffd600, 0.5);
    for (const s of [-1, 1]) {
      const ub = s * 56.4,
        ue = s * 54.86;
      box(0.36, 3.05, 0.36, 0, ub, 0, 0, { ...P0, mat: yel });
      box(Math.abs(ub - ue) + 0.2, 0.22, 0.22, 0, (ub + ue) / 2, 3.0, 0, { ...P0, mat: yel });
      box(0.16, 0.16, 5.64, 0, ue, 3.05, 0, { ...P0, mat: yel });
      for (const v of [-2.82, 2.82]) box(0.12, 9.1, 0.12, 0, ue, 3.05, v, { ...P0, mat: yel, shadow: false });
      const [x, z] = F2W(ub, 0);
      colliders.push({ x0: x - 0.3, x1: x + 0.3, z0: z - 0.3, z1: z + 0.3, h: 99 });
      /* coussin bleu au pied du poteau */
      box(0.7, 1.8, 0.7, 0x1a2a4f, ub, 0, 0, { ...P0, shadow: false });
    }
    /* tables de boissons des équipes (bords de touche) : solides */
    for (const v of [-27.6, 27.6])
      for (const u of [-12, 12]) {
        box(2.4, 0.9, 0.8, 0x37474f, u, 0, v, P0);
        for (let i = 0; i < 3; i++)
          box(0.4, 0.5, 0.4, [0xff8f00, 0x43a047, 0xff8f00][i], u - 0.8 + i * 0.8, 0.9, v, { ...P0, shadow: false });
        const [x, z] = F2W(u, v);
        colliders.push({ x0: x - 0.5, x1: x + 0.5, z0: z - 1.3, z1: z + 1.3, h: 99 });
      }
  }
  /* ----- estrades : 4 sections (les portes A à D sont de vrais passages au milieu de chaque côté) ----- */
  const prof = [
    [0, 0],
    [0, fRowY(0)],
  ];
  for (let k = 0; k < rows; k++) {
    prof.push([dep * (k + 1), fRowY(k)]);
    if (k < rows - 1) prof.push([dep * (k + 1), fRowY(k + 1)]);
  }
  prof.push([D, top + 1.1], [D + 0.5, top + 1.1], [D + 0.5, 0]);
  const secs = FOOT.gates.map(([s], i) => [s + gw, (i < 3 ? FOOT.gates[i + 1][0] : FOOT.per) - gw]);
  {
    const sm = new THREE.MeshStandardMaterial({ color: 0xbdb7ad, roughness: 0.9, flatShading: true, side: 2 });
    for (const [s0, s1] of secs) {
      const m = new THREE.Mesh(rrSweep(sList(s0, s1, 1.6), prof), sm);
      m.castShadow = m.receiveShadow = true;
      G.add(m);
      for (const s of [s0, s1]) G.add(new THREE.Mesh(capGeo(s, prof), sm));
      /* muret avant, mur arrière, côtés des portes : le dedans des gradins est fermé */
      colStrip(s0, s1, -0.3, 1.2);
      colStrip(s0, s1, D - 0.8, D + 0.6);
      colStrip(s0, s0 + 0.9, 0, D + 0.6);
      colStrip(s1 - 0.9, s1, 0, D + 0.6);
    }
    /* bordure bleue sur le muret avant */
    for (const [s0, s1] of secs) {
      const b = new THREE.Mesh(
        rrSweep(sList(s0, s1, 1.6), [
          [-0.02, 0.7],
          [-0.02, 1.2],
        ]),
        M(0x1a2a4f, 0.6),
      );
      G.add(b);
    }
    /* toits au-dessus des côtés (ouest et est) */
    const rm = M(0x1a2a4f, 0.6);
    for (const sv of [-1, 1]) {
      const v = sv * (cb + R + D - 2.8);
      const rf = box(2 * ca, 0.3, 7.2, 0, 0, top + 5.4, v, { ...P0, mat: rm });
      rf.rotation.x = sv * 0.08;
      for (let u = -ca + 2; u <= ca - 2; u += 11.8) {
        if (Math.abs(u) < gw + 0.5) continue;
        box(0.35, 4.6, 0.35, 0xeceff1, u, top + 1, sv * (cb + R + D + 0.3), { ...P0, shadow: false });
      }
    }
    /* façade : arches et fenêtres autour */
    for (let k = 0; k < 90; k++) {
      const s = (k / 90) * FOOT.per;
      if (FOOT.gates.some(([g]) => Math.abs(s - g) < gw + 2 || Math.abs(s - g - FOOT.per) < gw + 2)) continue;
      const [u, v] = rrAt(s, D + 0.56),
        r = outRot(s);
      box(2.2, 4.2, 0.12, 0x263238, u, 0, v, { ...P0, shadow: false }).rotation.y = r;
      const [u2, v2] = rrAt(s, D + 0.57);
      box(1.6, 1.4, 0.1, 0x90caf9, u2, 5.4, v2, { ...P0, shadow: false }).rotation.y = r;
    }
    /* nom du stade sur la façade ouest (au-dessus de la porte A, vu de la place) */
    const ng = new THREE.Group();
    const [nu0, nv0] = rrAt(0, D + 0.9);
    ng.position.set(nu0, top + 5.6, nv0);
    ng.rotation.y = outRot(0);
    G.add(ng);
    label('STADE BORÉAL', '#1a2a4f', '#ffffff', 20, 3.4, ng);
    /* portes : enseigne, poutre jaune et actions pour s'asseoir */
    for (const [s, nm] of FOOT.gates) {
      const ag = new THREE.Group();
      const [au, av] = rrAt(s, D + 1.1);
      ag.position.set(au, top + 1.8, av);
      ag.rotation.y = outRot(s);
      G.add(ag);
      label('PORTE ' + nm, '#263238', '#ffd54f', 4, 1, ag);
      const [pu, pv] = rrAt(s, D + 0.3);
      box(0.4, 0.5, 2 * gw, 0xffd54f, pu, top + 0.9, pv, P0).rotation.y = outRot(s) + PI / 2;
      /* plancher de béton dans le passage de la porte */
      const fl = new THREE.Mesh(
        rrSweep(sList(s - gw, s + gw, 1), [
          [-1, 0.03],
          [D + 0.5, 0.03],
        ]),
        M(0xbdb6a8, 0.9),
      );
      fl.receiveShadow = true;
      G.add(fl);
      const back = sAt(s, D + 3),
        seat = [s + 6.5, 4];
      FOOT.free.push(seat, [s - 6.5, 8]);
      for (const [x, z] of [back, sAt(s, D / 2), sAt(s, -1.6)])
        spots.push({
          x,
          z,
          r: 2.6,
          where: -1,
          label: "S'asseoir dans les estrades",
          act: () => sitFoot(seat[0], seat[1], back),
        });
    }
  }
  /* ----- sièges et spectateurs (instanciés pour la performance) ----- */
  {
    const seats = [];
    for (const [s0, s1] of secs)
      for (let k = 0; k < rows; k++) {
        const d = k * dep + 0.5;
        let s = s0 + 0.45;
        while (s < s1 - 0.4) {
          seats.push([s, k]);
          s += rrAt(s, 0)[4] ? (0.8 * R) / (R + d) : 0.8;
        }
      }
    FOOT.free.push([4.5, 2]); /* billet VIP au 50 verges */
    const taken = (s, k, i) => (i * 7919) % 100 < 56 && !FOOT.free.some(([a, kk]) => kk === k && Math.abs(s - a) < 1.6);
    /* sièges dessinés seulement là où personne n'est assis (un spectateur cache le sien) */
    const empty = seats.filter(([s, k], i) => !taken(s, k, i));
    const dm = new THREE.Object3D();
    const si = new THREE.InstancedMesh(new THREE.BoxGeometry(0.55, 0.42, 0.5), M(0x1a2a4f, 0.6), empty.length);
    const seatXZ = (s, k) => sAt(s, k * dep + 0.5);
    empty.forEach(([s, k], i) => {
      const [x, z] = seatXZ(s, k);
      dm.position.set(x, fRowY(k) + 0.21, z);
      dm.rotation.set(0, faceField(s), 0);
      dm.updateMatrix();
      si.setMatrixAt(i, dm.matrix);
    });
    si.receiveShadow = true;
    scene.add(si);
    const fans = seats.filter(([s, k], i) => taken(s, k, i));
    const n = fans.length;
    const body = new THREE.InstancedMesh(new THREE.BoxGeometry(0.46, 0.62, 0.3), M(0xffffff, 0.8), n);
    const head = new THREE.InstancedMesh(new THREE.SphereGeometry(0.15, 5, 4), M(0xffffff, 0.7), n); /* 30 triangles */
    const shirts = [0x1a2a4f, 0xffffff, 0xc62828, 0x1a2a4f, 0xfdd835, 0x1e88e5, 0x212121, 0xff7043, 0x43a047, 0x6a1b9a];
    const col = new THREE.Color(),
      data = new Float32Array(n * 5);
    fans.forEach(([s, k], i) => {
      data.set([...sAt(s, k * dep + 0.45), fRowY(k), faceField(s), s], i * 5);
      body.setColorAt(i, col.setHex(shirts[(i * 37) % shirts.length]));
      head.setColorAt(i, col.setHex(SKINS[(i * 13) % 5]));
    });
    FOOT.fans = body;
    FOOT.heads = head;
    FOOT.fanData = data;
    scene.add(body, head);
    FOOT.inst.push(si, body, head);
    placeFootFans();
  }
  /* ----- vendeurs dans les estrades ----- */
  secs.forEach(([s0, s1], i) => {
    for (const row of [5, 10]) {
      const k = i * 2 + (row > 6 ? 1 : 0);
      const g = person(0xff8f00, 0xf4f4f4, SKINS[(k * 2 + 1) % 5], 0x3b2a1a, k % 2 === 1, {
        hat: 'cap',
        hatC: 0xc62828,
        plain: true,
        top: 't',
      });
      const tray = new THREE.Group();
      box(0.7, 0.28, 0.42, 0xf5f5f5, 0, 0, 0, { parent: tray });
      for (let j = 0; j < 3; j++) box(0.14, 0.06, 0.32, 0xe0a960, -0.2 + j * 0.2, 0.28, 0, { parent: tray });
      tray.position.set(0, 0.92, 0.36);
      g.add(tray);
      FOOT.vendors.push({ g, row, s: s0 + (s1 - s0) * (row > 6 ? 0.3 : 0.7), dir: k % 2 ? 1 : -1, a: s0, b: s1 });
    }
  });
  /* ----- casse-croûte (comptoirs) sur l'anneau, de part et d'autre des portes A et C ----- */
  for (const [s, nm] of [
    [14, 'HOT-DOGS · POP-CORN'],
    [-14, 'BIÈRE · LIQUEURS'],
    [FOOT.gates[2][0] + 14, 'CASSE-CROÛTE'],
    [FOOT.gates[2][0] - 14, 'CASSE-CROÛTE'],
  ]) {
    const [lu, lv] = rrAt(s, D + 2);
    const g = new THREE.Group();
    g.position.set(lu, 0, lv);
    g.rotation.y = outRot(s);
    G.add(g);
    const P = { parent: g };
    box(4.6, 1.1, 1.4, 0xffffff, 0, 0, 0, P);
    box(4.8, 0.1, 1.6, 0x8d6e63, 0, 1.1, 0, P);
    box(4.6, 3.4, 0.2, 0x1a2a4f, 0, 0, -0.9, P);
    const aw = new THREE.Mesh(
      new THREE.BoxGeometry(5, 0.12, 2),
      TM(T.stripes('#1a2a4f', '#ffffff'), 'fbAw', { roughness: 0.8 }),
    );
    aw.position.set(0, 3.1, 0.2);
    aw.rotation.x = 0.25;
    g.add(aw);
    const l = label(nm, '#1a2a4f', '#ffffff', 4.2, 0.8, g);
    l.position.set(0, 2.45, -0.78);
    const cook = person(0xffffff, 0x263238, SKINS[Math.abs(Math.round(s)) % 5], 0x111111, s > 0, {
      plain: true,
      top: 't',
    });
    cook.position.set(0.6, 0, -0.5);
    g.add(cook);
    FOOT.cooks.push(cook);
    const [x, z] = sAt(s, D + 2);
    colliders.push({ x0: x - 2.4, x1: x + 2.4, z0: z - 2.4, z1: z + 2.4 });
    const [sx, sz] = sAt(s, D + 4.6);
    spots.push({ x: sx, z: sz, r: 1.8, where: -1, label: 'Commander au casse-croûte', act: footFoodMenu });
  }
  /* ----- tours d'éclairage aux 4 coins ----- */
  {
    let a = 0;
    for (const p of FOOT.pcs) {
      if (p.arc) {
        const s = a + p.len / 2,
          [lu, lv] = rrAt(s, D + 3);
        box(0.8, 34, 0.8, 0x90a4ae, lu, 0, lv, P0);
        const [x, z] = sAt(s, D + 3);
        colliders.push({ x0: x - 0.5, x1: x + 0.5, z0: z - 0.5, z1: z + 0.5, h: 99 });
        const g = new THREE.Group();
        g.position.set(lu, 34, lv);
        g.rotation.y = outRot(s) + PI;
        G.add(g);
        box(7, 3.6, 0.5, 0x455a64, 0, 0, 0, { parent: g });
        for (let i = 0; i < 4; i++)
          for (let j = 0; j < 2; j++) {
            const lm = new THREE.Mesh(new THREE.CircleGeometry(0.6, 12), emit(0xfffde7));
            lm.position.set(-2.4 + i * 1.6, 0.9 + j * 1.7, 0.27);
            g.add(lm);
          }
      }
      a += p.len;
    }
  }
  /* ----- esplanade : statues, drapeaux, billetterie, foule ----- */
  {
    const cm = TM(T.concrete(), 'cc');
    const bronze = new THREE.MeshStandardMaterial({ color: 0x8c6239, roughness: 0.35, metalness: 0.65 });
    [
      [-62, 'pass', 'É. BÉLANGER · #12'],
      [-28, 'run', 'S. NADEAU · #28'],
    ].forEach(([z, pose, nm]) => {
      const x = 303;
      FOOT.statues.push([x, z]);
      box(2.6, 1.8, 2.6, 0, x, 0, z, { mat: cm, ts: 2, col: true });
      box(2.9, 0.2, 2.9, 0x9e9e9e, x, 1.8, z, {});
      const g = person(0, 0, 0, 0, false, { hat: 'helmet', plain: true, top: 'long', build: 'muscle', h: 1 });
      g.traverse(o => {
        if (o.isMesh) o.material = bronze;
      });
      g.scale.setScalar(1.7);
      g.position.set(x, 2, z);
      g.rotation.y = -PI / 2;
      const { arms, legs } = g.userData;
      const ball = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), bronze);
      ball.scale.set(0.62, 0.62, 1);
      if (pose === 'pass') {
        arms[1].rotation.set(-2.7, 0, 0);
        ball.position.set(0, -0.66, 0.05);
        arms[1].add(ball);
        arms[0].rotation.set(-1.1, 0, 0.3);
        legs[0].rotation.x = -0.4;
        legs[1].rotation.x = 0.25;
      } else {
        arms[0].rotation.set(-0.9, 0, 0.2);
        ball.position.set(0.05, -0.55, 0.12);
        arms[0].add(ball);
        arms[1].rotation.set(0.8, 0, 0);
        legs[0].rotation.x = -1.1;
        legs[1].rotation.x = 0.6;
      }
      /* statue fusionnée en une seule géométrie (1 appel de dessin au lieu de ~8) */
      g.updateMatrixWorld(true);
      const pos = [],
        nor = [];
      g.traverse(o => {
        if (!o.isMesh) return;
        const q = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
        q.applyMatrix4(o.matrixWorld);
        pos.push(...q.attributes.position.array);
        nor.push(...q.attributes.normal.array);
        q.dispose();
      });
      scene.remove(g);
      const mg = new THREE.BufferGeometry();
      mg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      mg.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
      const sm = new THREE.Mesh(mg, bronze);
      sm.castShadow = true;
      sm.userData.statue = 1;
      scene.add(sm);
      const pg = new THREE.Group();
      pg.position.set(x - 1.32, 0.95, z);
      pg.rotation.y = -PI / 2;
      scene.add(pg);
      label(nm, '#3e2723', '#ffd54f', 2.4, 0.6, pg);
    });
    for (const [z, c, t] of [
      [-70, '#1a2a4f', 'FOOTBALL'],
      [-52, '#ffffff', 'PETITEVILLE'],
      [-38, '#ffffff', 'PETITEVILLE'],
      [-20, '#c62828', 'FOOTBALL'],
    ]) {
      box(0.14, 11, 0.14, 0xcfd8dc, 296, 0, z, { col: true });
      const fg = new THREE.Group();
      fg.position.set(296, 9.9, z + 1.65);
      fg.rotation.y = -PI / 2;
      scene.add(fg);
      label(t, c, c === '#ffffff' ? '#1a2a4f' : '#ffffff', 3.2, 1.7, fg);
    }
    /* billetterie (guichet) */
    const bx = 316,
      bz = -58;
    box(2, 2.6, 3, 0x1a2a4f, bx, 0, bz, { col: true });
    box(2.6, 0.25, 3.4, 0xffffff, bx, 2.6, bz, {});
    const bg = new THREE.Group();
    bg.position.set(bx - 1.02, 2.2, bz);
    bg.rotation.y = -PI / 2;
    scene.add(bg);
    label('BILLETS', '#1a2a4f', '#ffffff', 2.6, 0.6, bg);
    spots.push({
      x: bx - 2.4,
      z: bz,
      r: 1.8,
      where: -1,
      label: 'Billet VIP au 50 verges (15 $)',
      act: () => {
        if (PV.money < 15) return toast('Le billet VIP coûte 15 $.');
        buy(15, 'Billet VIP! Bon match!');
        sitFoot(4.5, 2, [bx - 2.4, bz]);
      },
    });
    /* foule */
    const sh = [0x1a2a4f, 0xffffff, 0xc62828, 0xfdd835, 0x1e88e5, 0x212121, 0x43a047, 0xff7043, 0x6a1b9a, 0x5d4037];
    const groups = [
      [300, -45],
      [312, -70],
      [312, -22],
    ];
    for (let k = 0; k < 24; k++) {
      const g = person(
        sh[k % sh.length],
        [0x2c3e50, 0x5b7fa6, 0x1b1b1b, 0xd2b48c][k % 4],
        SKINS[k % 5],
        0x3b2a1a,
        k % 3 === 1,
        {
          hat: k % 2 ? 'cap' : false,
          hatC: [0x1a2a4f, 0xc62828, 0x1b1b1b][k % 3],
        },
      );
      const c = { g, k, wait: 0, sp: 1.1 + (k % 5) * 0.12, chat: k >= 18, near: footStatueNear, pick: footCrowdPick };
      if (c.chat) {
        const [gx, gz] = groups[Math.floor((k - 18) / 3)],
          a = ((k - 18) % 3) * 2.1;
        c.x = gx + Math.cos(a) * 0.9;
        c.z = gz + Math.sin(a) * 0.9;
        c.face = Math.atan2(gx - c.x, gz - c.z);
      } else {
        c.x = 294 + ((k * 37) % 27);
        c.z = -74 + ((k * 13) % 58);
        if (footStatueNear(c.x, c.z, 1.9)) c.x += 3.2;
        footCrowdPick(c);
      }
      g.position.set(c.x, 0, c.z);
      g.rotation.y = c.chat ? c.face : 0;
      FOOT.crowd.push(c);
    }
  }
  updateFootVendors(0);
  buildFootballGame(G);
  mapLabels.push({ n: 'Stade Boréal (football)', door: { x: 318, z: -45 }, box: [292, 410, -115, 25] });
  PV.curWhere = cw;
}
/* positionne les spectateurs : assis, debout (vague) ou sautant (acclamations) */
export function placeFootFans() {
  const { fans, heads, fanData: D } = FOOT;
  if (!fans) return;
  const m = new THREE.Matrix4(),
    q = new THREE.Quaternion(),
    up = new THREE.Vector3(0, 1, 0),
    v = new THREE.Vector3(),
    one = new THREE.Vector3(1, 1, 1);
  const cheer = PV.t < FOOT.cheerUntil ? FOOT.cheerT : 0,
    wave = PV.t - FOOT.waveT < 10 ? ((PV.t - FOOT.waveT) / 10) * FOOT.per : -99;
  for (let i = 0; i < fans.count; i++) {
    const x = D[i * 5],
      z = D[i * 5 + 1],
      y = D[i * 5 + 2],
      ry = D[i * 5 + 3],
      s = D[i * 5 + 4];
    let lift = 0;
    if (cheer) lift = Math.max(0, Math.sin(PV.t * 9 + i * 1.7)) * 0.35 * cheer + 0.25 * cheer;
    if (wave > -99 && Math.abs(s - wave) < 4) lift = Math.max(lift, 0.55);
    q.setFromAxisAngle(up, ry);
    m.compose(v.set(x, y + 0.75 + lift, z), q, one);
    fans.setMatrixAt(i, m);
    m.compose(v.set(x, y + 1.22 + lift, z), q, one);
    heads.setMatrixAt(i, m);
  }
  fans.instanceMatrix.needsUpdate = true;
  heads.instanceMatrix.needsUpdate = true;
}
/* la foule réagit (intensité 0..1, durée en s) */
export function footCheer(k, dur = 3) {
  FOOT.cheerT = k;
  FOOT.cheerUntil = PV.t + dur;
  const v = nearFoot();
  if (v > 0.05) {
    noise(dur * 0.6, 700, 0.1 * k * v);
    noise(dur * 0.5, 1400, 0.06 * k * v, 0.2);
  }
}
const footFoodMenu = () => foodMenu();
/* s'asseoir dans les estrades : vue des yeux, regard libre (joystick ou glisser), menu par le bouton d'action */
export function sitFoot(s, row, back) {
  const [x, z] = sAt(s, row * FOOT.dep + 0.5);
  setPose('sit', x, z, faceField(s), 'nfl', back, fRowY(row) + 0.45);
  PV.pose.cam = true;
  PV.pose.joy = true;
  PV.pose.btn = () => ({ label: 'Menu des estrades', act: footSeatMenu });
  FOOT.seat = { s, row };
  FOOT.view = 0;
  FOOT.lookYaw = FOOT.lookPitch = 0;
  FOOT.lastYaw = PV.camYaw;
  PV.CAMFN = footSeatCam;
  toast('Bon match! Joystick ou glisser : regarder autour. Bouton : menu des estrades.');
}
const FB_VIEWS = ['Estrades', 'Télé', 'Tableau indicateur', 'Jumbotron'];
const FV3 = (u, y, v) => {
  const [x, z] = F2W(u, v);
  return new THREE.Vector3(x, y, z);
};
/* caméra face à un écran de bout de terrain (u = position, y = centre, hw = demi-largeur) */
function fBoardCam(u, y, hw) {
  const t = Math.tan((29 * PI) / 180),
    d = Math.max(hw / (t * Math.min(camera.aspect, 1.6)), (hw * 0.6) / t) + 3;
  return { p: FV3(u - Math.sign(u) * d, y - 1.5, 0), l: FV3(u, y, 0) };
}
function footSeatCam() {
  const k = FOOT.view;
  if (k === 1) return FB.tvCam();
  if (k === 2) return fBoardCam(FB.sbU, FB.sbY, 13);
  if (k === 3) return fBoardCam(FB.jbU, FB.jbY, 15);
  const p = PV.player.position,
    S = FOOT.seat || { s: 0, row: 4 },
    [u, v] = rrAt(S.s, 0),
    t = FV3(u * 0.45, 0, v * 0.35),
    y = fRowY(S.row) + 1.75,
    a0 = Math.atan2(t.x - p.x, t.z - p.z),
    p0 = Math.atan2(-y, Math.hypot(t.x - p.x, t.z - p.z)) * 0.6;
  const a = a0 + FOOT.lookYaw,
    pt = p0 + FOOT.lookPitch,
    ux = Math.sin(a),
    uz = Math.cos(a);
  return {
    p: new THREE.Vector3(p.x + ux * 0.5, y, p.z + uz * 0.5),
    l: new THREE.Vector3(p.x + ux * 40 * Math.cos(pt), y + Math.sin(pt) * 40, p.z + uz * 40 * Math.cos(pt)),
  };
}
const angDiffF = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a));
function leaveFootSeat() {
  FOOT.seat = null;
  FOOT.call = null;
}
function footSeatMenu() {
  panel(
    'Dans les estrades',
    '<div class="gbtns"><button data-a="c"><b>Changer de vue</b><br>' +
      FB_VIEWS[(FOOT.view + 1) % FB_VIEWS.length] +
      '</button><button data-a="v"><b>Appeler le vendeur</b></button>' +
      '<button data-a="w"><b>Partir la vague</b></button><button data-a="s"><b>Se lever</b></button></div>',
    a => {
      closeMenu();
      if (a === 'c') {
        FOOT.view = (FOOT.view + 1) % FB_VIEWS.length;
        PV.snap = true;
        toast('Vue : ' + FB_VIEWS[FOOT.view]);
      } else if (a === 'v') {
        const s = FOOT.seat ? FOOT.seat.s : 0,
          P = FOOT.per,
          dd = v => Math.abs(((v.s - s + P * 1.5) % P) - P / 2);
        FOOT.call = FOOT.vendors.slice().sort((p, q) => dd(p) - dd(q))[0];
        toast('« Hé! Vendeur! »');
      } else if (a === 'w') {
        FOOT.waveT = PV.t;
        footCheer(0.6, 2);
        toast('La vague fait le tour du stade!');
      } else standUp();
    },
  );
}
export function updateFootball(dt) {
  if (!FOOT.grp) return;
  if (FOOT.seat && !(PV.pose && PV.pose.extra === 'nfl')) leaveFootSeat();
  if (FOOT.seat) {
    FOOT.lookYaw += angDiffF(FOOT.lastYaw, PV.camYaw) - (PV.JOYX || 0) * dt * 1.5;
    FOOT.lookPitch -= (PV.JOYY || 0) * dt * 0.9;
    FOOT.lastYaw = PV.camYaw;
    FOOT.lookYaw = Math.max(-2.4, Math.min(2.4, FOOT.lookYaw));
    FOOT.lookPitch = Math.max(-0.5, Math.min(0.8, FOOT.lookPitch));
  }
  const p = PV.player.position,
    dist = Math.hypot(p.x - FOOT.cx, p.z - FOOT.cz),
    watched = footWatched(), // une télé regarde le poste football : le match continue et se filme
    far = (dist > 240 || PV.inside >= 0) && !watched;
  /* joueurs habillés de loin (corps réaliste) seulement quand on est au stade : sinon, vus du Stade de la Baie
     ou de l'aréna, ils prenaient ~270 appels de dessin */
  /* … et seulement DANS le stade (estrades, terrain, places) : sur l'esplanade, les 26 joueurs et arbitres prioritaires
     prenaient presque toutes les 48 places de corps réalistes, et la foule restait à moitié en corps simplifiés */
  const farOk =
    PV.inside < 0 &&
    ((PV.pose && PV.pose.extra === 'nfl') || (Math.abs(p.x - FOOT.cx) < 50 && Math.abs(p.z - FOOT.cz) < 81));
  if (farOk !== FOOT.farOk) {
    FOOT.farOk = farOk;
    for (const a of FB.actors) a.g.userData.npcFarOk = farOk;
    for (const r of FB.refs) r.g.userData.npcFarOk = farOk;
  }
  /* de loin (Stade de la Baie, aréna) : joueurs, vendeurs et spectateurs cachés (dessins et triangles économisés) */
  const show = (dist < 118 && PV.inside < 0) || watched;
  if (show !== FOOT.shown) {
    FOOT.shown = show;
    for (const o of [
      ...FB.actors.map(a => a.g),
      ...FB.refs.map(r => r.g),
      ...FOOT.vendors.map(v => v.g),
      ...FOOT.cooks,
      FB.ball,
    ])
      o.visible = show;
    for (const o of FOOT.inst) o.visible = show;
  }
  updateFootballGame(dt, far, watched ? Math.min(dist, 160) : dist);
  if (far) return;
  if (PV.t < FOOT.cheerUntil + 0.5 || PV.t - FOOT.waveT < 10.5) placeFootFans();
  footCrowdLod();
  if (dist > 150) return;
  if (!FOOT.crowdCols) {
    /* décors solides de l'esplanade (socles, kiosques, billetterie, mâts, façade) : la foule ne les traverse pas */
    FOOT.crowdCols = colliders.filter(b => b.fl === undefined && b.x1 > 288 && b.x0 < 330 && b.z1 > -84 && b.z0 < -6);
    for (const c of FOOT.crowd) c.cols = FOOT.crowdCols;
  }
  updateFootVendors(dt);
  updateCrowd(dt, FOOT.crowd);
}
/* foule de l'esplanade affichée seulement à moins de ~60 m (7 dessins par personne : vue du Stade de la Baie
   ou de l'aréna, elle doublait presque les appels de dessin) */
function footCrowdLod() {
  const p = PV.player.position;
  for (const c of FOOT.crowd) {
    const d = Math.abs(c.x - p.x) + Math.abs(c.z - p.z);
    if (c.g.visible ? d > 70 : d < 64) c.g.visible = !c.g.visible;
  }
}
/* vendeurs (aussi appelé au build : sinon ils restent à l'origine, au milieu de la rue) */
export function updateFootVendors(dt) {
  for (const v of FOOT.vendors) {
    let moving = true;
    if (FOOT.call === v && FOOT.seat) {
      const d = FOOT.seat.s - v.s;
      if (Math.abs(d) < 0.9 || (d > 0 ? v.s >= v.b - 0.05 : v.s <= v.a + 0.05)) {
        moving = false;
        FOOT.call = null;
        footFoodMenu();
        toast('Vendeur : « Qu’est-ce que je te sers? »');
      } else v.dir = Math.sign(d);
      v.s += v.dir * 1.8 * dt;
    } else {
      v.s += v.dir * dt;
      if (v.s > v.b - 0.5) v.dir = -1;
      if (v.s < v.a + 0.5) v.dir = 1;
    }
    v.s = Math.max(v.a + 0.3, Math.min(v.b - 0.3, v.s));
    const [x, z] = sAt(v.s, v.row * FOOT.dep + 0.12),
      [x2, z2] = sAt(v.s + v.dir * 0.2, v.row * FOOT.dep + 0.12);
    v.g.position.set(x, fRowY(v.row), z);
    v.g.rotation.y = Math.atan2(x2 - x, z2 - z);
    if (moving) walkAnim(v.g, PV.t * 6 + v.row, 0.4);
  }
  if (FOOT.seat && PV.t > FOOT.shoutT) {
    FOOT.shoutT = PV.t + 15;
    toast(
      ['Vendeur : « Hot-dogs! Pop-corn! »', 'Vendeur : « Bière froide! »', 'Vendeur : « Pop-corn chaud! »'][
        Math.floor(PV.t) % 3
      ],
    );
  }
}
