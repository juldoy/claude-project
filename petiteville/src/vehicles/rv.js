import * as THREE from 'three';
import { gc } from '../characters.js';
import { PI } from '../core/engine.js';
import { M, emit, glassMat, label } from '../core/textures.js';

/* ---------- véhicules du camping : motorisé (classe A), VR classe C, golfette ----------
   Profils dans le repère de makeCar (x = vers l'avant, y = hauteur) ; décor ajouté par `deco` (bx : x latéral, z avant). */
export function addRvTypes(CARS) {
  CARS.motorise = {
    n: 'Motorisé',
    out: 'Sortir du motorisé',
    cam: { d: 14, h: 6.5, a: 4.8, ly: 1.2 },
    max: 17,
    acc: 6,
    L: 11,
    W: 2.55,
    wr: 0.52,
    wz: 3.7,
    rad: 1.3,
    mass: 3,
    top: [
      [5.5, 0.62],
      [5.55, 1.3],
      [5.25, 1.35],
      [5.0, 3.15],
      [4.7, 3.4],
      [-5.45, 3.42],
      [-5.5, 0.62],
    ],
    cab: [
      [5.56, 1.3],
      [5.3, 3.18],
      [4.98, 3.18],
      [5.22, 1.33],
    ],
    deco: decoClassA,
  };
  CARS.vrc = {
    n: 'VR classe C',
    out: 'Sortir du VR',
    cam: { d: 11, h: 5.2, a: 4, ly: 1 },
    max: 19,
    acc: 7,
    L: 7.6,
    W: 2.4,
    wr: 0.42,
    wz: 2.5,
    rad: 1.2,
    mass: 2.2,
    top: [
      [3.75, 0.55],
      [3.8, 1.05],
      [3.5, 1.3],
      [2.85, 1.38],
      [2.2, 1.4],
      [2.15, 2.28],
      [3.15, 2.32],
      [3.35, 2.62],
      [3.1, 3.15],
      [-3.7, 3.2],
      [-3.75, 0.55],
    ],
    cab: [
      [2.88, 1.36],
      [2.25, 2.22],
      [2.1, 2.22],
      [2.1, 1.36],
    ],
    deco: decoClassC,
  };
  CARS.golfette = {
    n: 'Golfette',
    out: 'Descendre de la golfette',
    max: 9,
    acc: 5,
    L: 2.7,
    W: 1.3,
    wr: 0.24,
    wz: 0.88,
    rad: 0.72,
    mass: 0.5,
    top: [
      [1.32, 0.3],
      [1.35, 0.62],
      [1.05, 0.74],
      [0.62, 0.74],
      [0.52, 0.46],
      [-0.95, 0.46],
      [-1.0, 0.78],
      [-1.32, 0.78],
      [-1.35, 0.3],
    ],
    cab: [
      [0.64, 0.74],
      [0.56, 1.72],
      [0.5, 1.72],
      [0.58, 0.74],
    ],
    deco: decoGolf,
  };
}
/* fenêtres, bandes décoratives, porte, échelle, climatiseurs */
function decoClassA(g, S, bodyMat, bx) {
  const dk = M(0x1d262e, 0.25, 0.3),
    s1 = M(0x6d4c41, 0.5),
    s2 = M(0xc9a15a, 0.45),
    wh = M(0xeceff1, 0.5);
  for (const sx of [-1, 1]) {
    const X = sx * (S.W / 2 + 0.01);
    /* fenêtres latérales */
    for (const [z, w] of [
      [3.6, 1.6],
      [1.0, 1.4],
      [-1.6, 1.2],
      [-4.0, 1.0],
    ])
      bx(0.02, 0.75, w, dk, X, 2.25, z);
    /* « vague » de couleur sur le bas de caisse */
    bx(0.02, 0.32, S.L - 0.6, s1, X, 1.05, 0);
    bx(0.02, 0.12, S.L - 1.6, s2, X, 1.32, -0.4);
    bx(0.02, 0.16, 4.5, s1, X, 1.55, 2.4);
    const l = label('HORIZON', '#f4f1ea', '#6d4c41', 1.8, 0.38, g);
    l.position.set(sx * (S.W / 2 + 0.025), 2.95, -2.4);
    l.rotation.y = (sx * PI) / 2;
  }
  /* porte d'entrée côté droit, avec marche */
  bx(0.03, 1.9, 0.75, wh, -(S.W / 2 + 0.02), 1.55, 2.9);
  bx(0.02, 0.45, 0.4, dk, -(S.W / 2 + 0.035), 2.05, 2.9);
  bx(0.45, 0.08, 0.7, M(0x37474f, 0.6), -(S.W / 2 + 0.2), 0.55, 2.9);
  /* arrière : fenêtre, échelle, feux */
  bx(1.4, 0.5, 0.02, dk, 0, 2.6, -S.L / 2 - 0.01);
  for (let y = 0.9; y < 3.4; y += 0.32) bx(0.42, 0.03, 0.03, M(0x9e9e9e, 0.4, 0.6), 0.75, y, -S.L / 2 - 0.08);
  for (const sx of [-1, 1]) bx(0.03, 2.6, 0.03, M(0x9e9e9e, 0.4, 0.6), 0.75 + sx * 0.2, 0.8, -S.L / 2 - 0.08);
  /* toit : 2 climatiseurs, lanterneau */
  for (const z of [2.2, -2.4]) bx(0.8, 0.32, 1.0, wh, 0, 3.58, z);
  bx(0.6, 0.12, 0.6, M(0xb0bec5, 0.4), 0, 3.48, 0);
  /* pare-chocs avant, grille, phares supplémentaires */
  bx(S.W - 0.1, 0.2, 0.15, M(0x263238, 0.5), 0, 0.72, S.L / 2 + 0.02);
  bx(1.4, 0.3, 0.04, M(0x90a4ae, 0.35, 0.6), 0, 1.05, S.L / 2 + 0.04);
  /* bavettes */
  for (const sx of [-1, 1]) bx(0.3, 0.4, 0.02, M(0x111111, 0.9), sx * 0.95, 0.35, -S.wz - 0.75);
}
function decoClassC(g, S, bodyMat, bx) {
  const dk = M(0x1d262e, 0.25, 0.3),
    s1 = M(0x1565c0, 0.5),
    wh = M(0xeceff1, 0.5);
  for (const sx of [-1, 1]) {
    const X = sx * (S.W / 2 + 0.01);
    for (const [z, w] of [
      [0.7, 1.2],
      [-1.6, 1.0],
    ])
      bx(0.02, 0.7, w, dk, X, 2.15, z);
    /* petite fenêtre de la couchette au-dessus de la cabine */
    bx(0.02, 0.3, 0.6, dk, X, 2.75, 2.6);
    bx(0.02, 0.22, S.L - 1.6, s1, X, 1.25, -0.6);
    bx(0.02, 0.1, 3.4, s1, X, 2.95, -1.2);
    /* vitres latérales de la cabine */
    bx(0.02, 0.5, 0.55, glassMat, X, 1.75, 2.45);
    const l = label('NOMADE', '#f4f1ea', '#1565c0', 1.4, 0.32, g);
    l.position.set(sx * (S.W / 2 + 0.025), 1.75, -0.4);
    l.rotation.y = (sx * PI) / 2;
  }
  bx(0.03, 1.8, 0.7, wh, -(S.W / 2 + 0.02), 1.5, -0.4);
  bx(0.02, 0.4, 0.38, dk, -(S.W / 2 + 0.035), 1.95, -0.4);
  bx(1.2, 0.45, 0.02, dk, 0, 2.4, -S.L / 2 - 0.01);
  bx(0.75, 0.3, 0.9, wh, 0, 3.35, -1.0);
  bx(S.W - 0.1, 0.16, 0.12, M(0x263238, 0.5), 0, 0.62, S.L / 2 + 0.02);
  bx(S.W, 0.18, 0.2, M(0x263238, 0.6), 0, 0.62, -S.L / 2);
}
/* golfette : toit sur 4 poteaux, banquette, volant ; on la reconnaît de loin */
function decoGolf(g, S, bodyMat, bx) {
  const wh = M(0xf5f5f5, 0.5),
    blk = M(0x212121, 0.6),
    pole = M(0x9e9e9e, 0.4, 0.6);
  bx(S.W, 0.06, 1.95, wh, 0, 1.78, -0.25);
  for (const sx of [-1, 1]) {
    bx(0.04, 1.05, 0.04, pole, sx * (S.W / 2 - 0.08), 0.75, 0.52);
    bx(0.04, 1.05, 0.04, pole, sx * (S.W / 2 - 0.08), 0.75, -1.05);
  }
  /* banquette (assise + dossier) et panier arrière */
  bx(S.W - 0.2, 0.12, 0.55, M(0xece0c8, 0.7), 0, 0.5, -0.45);
  bx(S.W - 0.2, 0.45, 0.08, M(0xece0c8, 0.7), 0, 0.82, -0.76);
  bx(S.W - 0.3, 0.06, 0.4, blk, 0, 0.8, -1.12);
  /* volant incliné */
  const w = new THREE.Mesh(
    gc('golfwheel', () => new THREE.TorusGeometry(0.16, 0.025, 6, 14)),
    blk,
  );
  w.position.set(0.28, 1.0, 0.35);
  w.rotation.x = -0.9;
  g.add(w);
  bx(0.04, 0.04, 0.4, blk, 0.28, 0.82, 0.45).rotation.x = -0.9;
  /* phares ronds */
  for (const sx of [-1, 1]) bx(0.16, 0.1, 0.04, emit(0xfff6d5), sx * 0.4, 0.55, S.L / 2 + 0.01);
}
