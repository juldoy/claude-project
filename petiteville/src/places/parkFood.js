/* Kiosques à bouffe du parc Fantasia : comptoirs décorés (auvent rayé festonné, guirlande d'ampoules,
   enseigne géante sur le toit, tableau-menu, machines) et terrasses à parasols (chaises assoyables). */
import * as THREE from 'three';
import { PV } from '../core/state.js';
import { SKINS, person } from '../characters.js';
import { PI, scene } from '../core/engine.js';
import { M, TM, blob, box, colliders, label, steps } from '../core/textures.js';
import { panel } from './casino.js';
import { npcs, spots } from './city.js';
import { hold } from '../player/eat.js';
import { setPose } from '../player/player.js';
import { hud, toast } from '../ui/hud.js';
import { closeMenu } from '../ui/menus.js';

const PF_GEO = {};
const gg = (k, f) => PF_GEO[k] || (PF_GEO[k] = f());
/* rayures verticales (auvents, comptoirs, cornets) */
const PF_TX = {};
function stripes(c1, c2, n = 4) {
  const k = c1 + c2 + n;
  if (PF_TX[k]) return PF_TX[k];
  const cv = document.createElement('canvas');
  cv.width = 128;
  cv.height = 16;
  const g = cv.getContext('2d');
  g.fillStyle = c1;
  g.fillRect(0, 0, 128, 16);
  g.fillStyle = c2;
  for (let i = 0; i < n; i++) g.fillRect((i * 128) / n, 0, 64 / n, 16);
  const t = new THREE.CanvasTexture(cv);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.encoding = THREE.sRGBEncoding;
  return (PF_TX[k] = t);
}
const stripeMat = (c1, c2, n) => TM(stripes(c1, c2, n), 'pfs' + c1 + c2 + n, { roughness: 0.7 });
function mesh(geo, mat, x, y, z, o = {}) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  if (o.rx) m.rotation.x = o.rx;
  if (o.ry) m.rotation.y = o.ry;
  if (o.rz) m.rotation.z = o.rz;
  if (o.s) m.scale.set(o.s[0], o.s[1], o.s[2]);
  m.castShadow = !!o.shadow;
  m.receiveShadow = true;
  scene.add(m);
  return m;
}
/* tableau-menu dessiné (titre + articles et prix) */
function menuBoard(title, menu, col, w, h) {
  const cv = document.createElement('canvas');
  cv.width = 256;
  cv.height = 192;
  const g = cv.getContext('2d');
  g.fillStyle = '#263238';
  g.fillRect(0, 0, 256, 192);
  g.strokeStyle = col;
  g.lineWidth = 8;
  g.strokeRect(6, 6, 244, 180);
  g.fillStyle = col;
  g.font = '30px "Lilita One", sans-serif';
  g.textAlign = 'center';
  g.fillText(title, 128, 42);
  g.font = '21px "Lilita One", sans-serif';
  menu.forEach(([, nm, p], k) => {
    const y = 80 + k * 32;
    g.fillStyle = '#ffffff';
    g.textAlign = 'left';
    g.fillText(nm.length > 15 ? nm.slice(0, 14) + '.' : nm, 18, y);
    g.fillStyle = '#ffeb3b';
    g.textAlign = 'right';
    g.fillText(p + ' $', 238, y);
  });
  const t = new THREE.CanvasTexture(cv);
  t.encoding = THREE.sRGBEncoding;
  return new THREE.Mesh(
    new THREE.PlaneGeometry(w, h),
    new THREE.MeshStandardMaterial({ map: t, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: 0.3 }),
  );
}

/* ---- enseignes géantes sur le toit ---- */
function topCotton(x, y, z) {
  mesh(
    gg('cone', () => new THREE.ConeGeometry(0.42, 1.3, 12, 1, true)),
    stripeMat('#ffffff', '#f48fb1', 6),
    x,
    y + 0.65,
    z,
    { rx: PI, shadow: true },
  );
  const f = gg('fluff', () => new THREE.SphereGeometry(0.75, 16, 12));
  mesh(f, M(0xff8fc8, 1), x, y + 1.6, z, { shadow: true });
  mesh(f, M(0xe1bee7, 1), x + 0.35, y + 1.95, z - 0.1, { s: [0.6, 0.6, 0.6] });
  mesh(f, M(0xffa6d5, 1), x - 0.3, y + 2.0, z + 0.1, { s: [0.55, 0.55, 0.55] });
  /* sucette géante à côté */
  const lx = x + 1.35;
  mesh(
    gg('stick', () => new THREE.CylinderGeometry(0.04, 0.04, 1.2, 6)),
    M(0xffffff, 0.5),
    lx,
    y + 0.6,
    z,
  );
  mesh(
    gg('lolli', () => new THREE.CylinderGeometry(0.42, 0.42, 0.14, 20)),
    stripeMat('#e91e63', '#fff59d', 8),
    lx,
    y + 1.5,
    z,
    { rx: PI / 2, shadow: true },
  );
}
function topPopcorn(x, y, z) {
  mesh(
    gg('bucket', () => new THREE.CylinderGeometry(0.75, 0.5, 1.4, 14)),
    stripeMat('#d32f2f', '#ffffff', 7),
    x,
    y + 0.7,
    z,
    { shadow: true },
  );
  const p = gg('kernel', () => blob(0.22, 1));
  for (let k = 0; k < 18; k++) {
    const a = k * 2.4,
      r = k < 9 ? 0.5 : 0.25,
      yy = y + 1.45 + (k < 9 ? 0 : 0.25) + (k % 3) * 0.06;
    mesh(p, M(k % 4 ? 0xfff3b0 : 0xffe082, 0.9), x + Math.cos(a) * r, yy, z + Math.sin(a) * r, { ry: k });
  }
  mesh(p, M(0xfff3b0, 0.9), x, y + 1.85, z, { s: [1.3, 1.3, 1.3] });
  /* verre de slush géant à côté */
  const sx = x + 1.45;
  mesh(
    gg('slcup', () => new THREE.CylinderGeometry(0.36, 0.26, 0.9, 12)),
    M(0x29b6f6, 0.3),
    sx,
    y + 0.45,
    z,
    { shadow: true },
  );
  mesh(
    gg('sldome', () => new THREE.SphereGeometry(0.36, 12, 6, 0, PI * 2, 0, PI / 2)),
    M(0xe1f5fe, 0.2),
    sx,
    y + 0.9,
    z,
  );
  mesh(
    gg('straw', () => new THREE.CylinderGeometry(0.035, 0.035, 0.8, 6)),
    M(0xff4081, 0.5),
    sx + 0.08,
    y + 1.3,
    z,
    {
      rz: -0.25,
    },
  );
}
function topHotdog(x, y0, z) {
  const y = y0 + 0.35;
  const bun = gg('bun', () => new THREE.CapsuleGeometry(0.42, 2.1, 4, 12));
  mesh(bun, M(0xe0a960, 0.8), x, y + 0.5, z - 0.12, { rz: PI / 2, s: [1, 1, 0.75], shadow: true });
  mesh(bun, M(0xe0a960, 0.8), x, y + 0.5, z + 0.12, { rz: PI / 2, s: [1, 1, 0.75] });
  mesh(
    gg('saus', () => new THREE.CapsuleGeometry(0.27, 2.6, 4, 12)),
    M(0xa8452b, 0.5),
    x,
    y + 0.82,
    z,
    {
      rz: PI / 2,
    },
  );
  /* moutarde en zigzag */
  const mg = gg('must', () => new THREE.BoxGeometry(0.5, 0.06, 0.09));
  for (let k = 0; k < 6; k++) mesh(mg, M(0xffd600, 0.4), x - 1.1 + k * 0.44, y + 1.1, z, { ry: k % 2 ? 0.7 : -0.7 });
}
/* machines derrière le comptoir */
function machine(kind, x, z) {
  if (kind === 'cotton') {
    box(0.8, 0.85, 0.6, 0xeceff1, x, 0.12, z);
    mesh(
      gg('bowl', () => new THREE.CylinderGeometry(0.34, 0.22, 0.25, 14, 1, true)),
      M(0xb0bec5, 0.3, 0.6),
      x,
      1.1,
      z,
    );
    mesh(
      gg('fluff', () => new THREE.SphereGeometry(0.75, 16, 12)),
      M(0xf8bbd0, 0.95),
      x,
      1.18,
      z,
      { s: [0.32, 0.2, 0.32] },
    );
  } else if (kind === 'popcorn') {
    box(0.8, 0.8, 0.6, 0xc62828, x, 0.12, z);
    const gl = new THREE.Mesh(
      gg('pcglass', () => new THREE.BoxGeometry(0.76, 0.7, 0.56)),
      gg('glassM', () => new THREE.MeshStandardMaterial({ color: 0xe1f5fe, transparent: true, opacity: 0.3 })),
    );
    gl.position.set(x, 1.27, z);
    scene.add(gl);
    box(0.72, 0.28, 0.52, 0xfff3b0, x, 0.93, z, { shadow: false });
    box(0.84, 0.12, 0.64, 0xc62828, x, 1.62, z);
  } else if (kind === 'slush') {
    box(1.0, 0.85, 0.55, 0xeceff1, x, 0.12, z);
    [0x29b6f6, 0xef5350, 0x66bb6a].forEach((c, k) => {
      const m = new THREE.Mesh(
        gg('sltank', () => new THREE.BoxGeometry(0.28, 0.5, 0.4)),
        gg(
          'slM' + c,
          () => new THREE.MeshStandardMaterial({ color: c, roughness: 0.2, transparent: true, opacity: 0.85 }),
        ),
      );
      m.position.set(x - 0.32 + k * 0.32, 1.22, z);
      scene.add(m);
    });
  } else if (kind === 'grill') {
    box(1.2, 0.9, 0.6, 0x90a4ae, x, 0.12, z);
    box(1.1, 0.05, 0.5, 0x37474f, x, 1.02, z, { shadow: false });
    const s = gg('grsaus', () => new THREE.CapsuleGeometry(0.04, 0.32, 3, 6));
    for (let k = 0; k < 8; k++)
      mesh(s, M(0xa8452b, 0.5), x - 0.45 + (k % 4) * 0.3, 1.1, z - 0.12 + Math.floor(k / 4) * 0.24, { rx: PI / 2 });
  } else if (kind === 'fryer') {
    box(0.7, 0.9, 0.6, 0xb0bec5, x, 0.12, z);
    box(0.55, 0.12, 0.4, 0xf2c14e, x, 1.0, z, { shadow: false });
  }
}

/* ---- kiosque complet ; face vers +z, comptoir en z ---- */
function stand(o) {
  /* construit face à +z, puis tourne tout le kiosque de `rot` autour de (x, z) pour qu'il fasse face au chemin */
  const n0 = scene.children.length,
    c0 = colliders.length,
    s0 = spots.length,
    t0 = steps.length;
  standBody(o);
  const { x, z, rot = 0 } = o;
  if (!rot) return;
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  g.rotation.y = rot;
  for (const ch of scene.children.slice(n0)) {
    ch.position.x -= x;
    ch.position.z -= z;
    g.add(ch);
  }
  scene.add(g);
  const cs = Math.cos(rot),
    sn = Math.sin(rot),
    P = (px, pz) => [x + (px - x) * cs + (pz - z) * sn, z - (px - x) * sn + (pz - z) * cs];
  const box2 = b => {
    const [ax, az] = P(b.x0, b.z0),
      [bx, bz] = P(b.x1, b.z1);
    b.x0 = Math.min(ax, bx);
    b.x1 = Math.max(ax, bx);
    b.z0 = Math.min(az, bz);
    b.z1 = Math.max(az, bz);
  };
  colliders.slice(c0).forEach(box2);
  steps.slice(t0).forEach(box2);
  for (const sp of spots.slice(s0)) [sp.x, sp.z] = P(sp.x, sp.z);
}
function standBody({ x, z, name, col, c2, menu, top, machines, skin, fem }) {
  const cc = parseInt(col.slice(1), 16),
    W = 3.6,
    zb = z - 1.75; /* mur du fond */
  /* plancher de bois */
  box(W + 0.3, 0.12, 2.9, 0xa1887f, x, 0, z - 0.6, { step: true });
  /* fond et côtés pleins (couleur du kiosque), haut des côtés ouvert */
  box(W, 2.6, 0.12, cc, x, 0.12, zb);
  for (const s of [-1, 1]) box(0.12, 2.6, 1.9, cc, x + s * (W / 2 - 0.06), 0.12, z - 0.8);
  colliders.push({ x0: x - W / 2, x1: x + W / 2, z0: zb - 0.06, z1: z + 0.3, h: 99 });
  /* comptoir : façade rayée + dessus en bois verni */
  box(W, 1.0, 0.5, 0, x, 0.12, z, { mat: stripeMat(col, c2, 8), ts: 0 }).material.map.repeat.set(1, 1);
  box(W + 0.2, 0.07, 0.75, 0xd7a86e, x, 1.12, z + 0.05);
  /* articles sur le comptoir */
  for (let k = 0; k < 3; k++) box(0.18, 0.26, 0.18, [0xffffff, cc, 0xffeb3b][k], x - 1.2 + k * 0.25, 1.19, z - 0.05);
  box(0.4, 0.3, 0.3, 0x455a64, x + 1.2, 1.19, z - 0.05); /* caisse */
  /* machines au fond */
  machines.forEach((k, i) => machine(k, x + (i - (machines.length - 1) / 2) * 1.3, zb + 0.45));
  /* toit et auvent rayé incliné vers l'avant */
  box(W + 0.4, 0.2, 2.4, 0xffffff, x, 2.72, z - 0.75);
  const aw = mesh(
    gg('awn' + W, () => new THREE.BoxGeometry(W + 0.6, 0.06, 1.25)),
    stripeMat(col, '#ffffff', 8),
    x,
    2.55,
    z + 0.95,
    { rx: 0.42, shadow: true },
  );
  void aw;
  /* festons sous l'auvent */
  const fg = gg('fest', () => new THREE.CylinderGeometry(0.2, 0.2, 0.05, 10, 1, false, 0, PI));
  for (let k = 0; k < 10; k++)
    mesh(fg, M(k % 2 ? 0xffffff : cc, 0.7), x - (W + 0.4) / 2 + 0.2 + k * ((W + 0.2) / 9), 2.28, z + 1.5, {
      rx: PI / 2,
      ry: 0,
      rz: PI,
    });
  /* guirlande d'ampoules (une seule géométrie instanciée, couleurs par ampoule) */
  {
    const n = 12,
      im = new THREE.InstancedMesh(
        gg('bulb', () => new THREE.SphereGeometry(0.06, 6, 4)),
        gg('bulbM', () => new THREE.MeshBasicMaterial({ color: 0xffffff })),
        n,
      ),
      m4 = new THREE.Matrix4(),
      cs = [0xffeb3b, 0xff5252, 0x40c4ff, 0x69f0ae],
      c = new THREE.Color();
    for (let k = 0; k < n; k++) {
      const u = k / (n - 1);
      m4.makeTranslation(x - W / 2 + u * W, 2.1 - Math.sin(u * PI * 3) ** 2 * 0.12, z + 1.42);
      im.setMatrixAt(k, m4);
      im.setColorAt(k, c.setHex(cs[k % 4]));
    }
    im.userData.lights = 1;
    scene.add(im);
  }
  /* poteaux avant */
  for (const s of [-1, 1]) box(0.1, 2.2, 0.1, 0xffffff, x + s * (W / 2 - 0.05), 0.12, z + 0.25);
  /* enseigne : panneau + nom */
  box(W - 0.2, 0.75, 0.12, 0xffffff, x, 2.82, z + 0.25);
  const l = label(name, col, '#ffffff', W - 0.4, 0.62);
  l.position.set(x, 3.2, z + 0.32);
  /* tableau-menu sur le côté gauche (vers l'extérieur) */
  const mb = menuBoard('MENU', menu, col, 1.1, 0.82);
  mb.position.set(x - W / 2 - 0.02, 1.75, z - 0.75);
  mb.rotation.y = -PI / 2;
  scene.add(mb);
  /* enseigne géante sur le toit */
  top(x - 0.4, 2.92, z - 0.75);
  /* vendeur derrière le comptoir */
  const v = person(cc, 0x263238, skin, 0x3b2a1a, fem, {});
  v.position.set(x, 0.12, z - 0.75);
  /* poubelle et bac à fleurs */
  mesh(
    gg('bin', () => new THREE.CylinderGeometry(0.28, 0.25, 0.85, 12)),
    M(0x2e7d32, 0.6),
    x + W / 2 + 0.45,
    0.43,
    z + 0.4,
    {
      shadow: true,
    },
  );
  colliders.push({ x0: x + W / 2 + 0.17, x1: x + W / 2 + 0.73, z0: z + 0.12, z1: z + 0.68 });
  box(0.6, 0.45, 0.6, 0x8d6e63, x - W / 2 - 0.45, 0, z + 0.4, { col: true });
  mesh(
    gg('flw', () => blob(0.36, 1)),
    M(0x43a047, 0.9),
    x - W / 2 - 0.45,
    0.72,
    z + 0.4,
  );
  for (let k = 0; k < 4; k++)
    mesh(
      gg('flb', () => new THREE.SphereGeometry(0.08, 6, 4)),
      M([0xff4081, 0xffeb3b, 0xffffff, 0xff7043][k], 0.8),
      x - W / 2 - 0.45 + Math.cos(k * 1.6) * 0.25,
      0.92,
      z + 0.4 + Math.sin(k * 1.6) * 0.25,
    );
  spots.push({
    x,
    z: z + 1.8,
    r: 1.5,
    where: -1,
    label: name.charAt(0) + name.slice(1).toLowerCase(),
    act: () =>
      panel(
        name,
        '<div class="gbtns">' +
          menu.map(([k, nm, p]) => `<button data-a="${k}"><b>${nm}</b> · ${p} $</button>`).join('') +
          '</div>',
        a => {
          const it = menu.find(m => m[0] === a);
          closeMenu();
          if (!it) return;
          if (PV.money < it[2]) return toast('Il te faut ' + it[2] + ' $.');
          PV.money -= it[2];
          hud();
          hold(a);
          toast('Miam!');
        },
      ),
  });
}

/* ---- table à parasol avec chaises (toutes assoyables, sauf celles prises par un PNJ) ---- */
const SEAT_H = 0.46;
function patio(x, z, col, chairs, guests = []) {
  const cc = parseInt(col.slice(1), 16);
  mesh(
    gg('ttop', () => new THREE.CylinderGeometry(0.55, 0.55, 0.05, 16)),
    M(0xffffff, 0.6),
    x,
    0.74,
    z,
    { shadow: true },
  );
  mesh(
    gg('tleg', () => new THREE.CylinderGeometry(0.05, 0.05, 0.74, 6)),
    M(0x9e9e9e, 0.4, 0.6),
    x,
    0.37,
    z,
  );
  mesh(
    gg('tfoot', () => new THREE.CylinderGeometry(0.3, 0.3, 0.04, 12)),
    M(0x9e9e9e, 0.4, 0.6),
    x,
    0.02,
    z,
  );
  colliders.push({ x0: x - 0.5, x1: x + 0.5, z0: z - 0.5, z1: z + 0.5, h: 0.77 });
  /* parasol rayé */
  mesh(
    gg('ppole', () => new THREE.CylinderGeometry(0.03, 0.03, 1.7, 6)),
    M(0xffffff, 0.5),
    x,
    1.6,
    z,
  );
  mesh(
    gg('ptop', () => new THREE.ConeGeometry(1.35, 0.5, 8, 1, true)),
    gg(
      'ptopM' + col,
      () => new THREE.MeshStandardMaterial({ map: stripes(col, '#ffffff', 8), roughness: 0.7, side: THREE.DoubleSide }),
    ),
    x,
    2.5,
    z,
    { shadow: true },
  );
  mesh(
    gg('pknob', () => new THREE.SphereGeometry(0.07, 6, 4)),
    M(cc, 0.5),
    x,
    2.78,
    z,
  );
  /* une boisson sur la table */
  box(0.1, 0.18, 0.1, 0xff7043, x + 0.15, 0.77, z - 0.1, { shadow: false });
  chairs.forEach((a, k) => {
    const sx = x + Math.sin(a) * 0.85,
      sz = z + Math.cos(a) * 0.85,
      face = a + PI; /* tournée vers la table */
    const ch = new THREE.Group();
    ch.position.set(sx, 0, sz);
    ch.rotation.y = face;
    const seat = new THREE.Mesh(
      gg('cseat', () => new THREE.BoxGeometry(0.44, 0.05, 0.42)),
      M(cc, 0.5),
    );
    seat.position.y = SEAT_H;
    const back = new THREE.Mesh(
      gg('cback', () => new THREE.BoxGeometry(0.44, 0.42, 0.05)),
      M(cc, 0.5),
    );
    back.position.set(0, SEAT_H + 0.24, -0.2);
    seat.castShadow = back.castShadow = true;
    ch.add(seat, back);
    const lg = gg('cleg', () => new THREE.CylinderGeometry(0.02, 0.02, SEAT_H, 4));
    for (const [lx, lz] of [
      [-0.19, -0.18],
      [0.19, -0.18],
      [-0.19, 0.18],
      [0.19, 0.18],
    ]) {
      const l = new THREE.Mesh(lg, M(0x9e9e9e, 0.4, 0.6));
      l.position.set(lx, SEAT_H / 2, lz);
      ch.add(l);
    }
    scene.add(ch);
    colliders.push({ x0: sx - 0.2, x1: sx + 0.2, z0: sz - 0.2, z1: sz + 0.2, h: SEAT_H + 0.03 });
    const ex = x + Math.sin(a) * 1.55,
      ez = z + Math.cos(a) * 1.55;
    const gu = guests[k];
    if (gu) {
      const g = person(gu[0], gu[1], gu[2], gu[3], gu[4]);
      g.position.set(sx, 0, sz);
      g.rotation.y = face;
      npcs.push({ g, mode: 'sit', home: [sx, sz, face, SEAT_H + 0.03 - 0.82 * g.userData.hs], ph: k * 1.7 + x });
    } else
      spots.push({
        x: ex,
        z: ez,
        r: 0.9,
        where: -1,
        label: "S'asseoir à la terrasse",
        act: () => setPose('sit', sx, sz, face, 'chair', [ex, ez], SEAT_H),
      });
  });
}

export function buildParkFood() {
  const N4 = [0, PI / 2, PI, -PI / 2],
    N2Z = [0, PI],
    N3 = [PI / 2, PI, -PI / 2];
  stand({
    x: -112,
    z: -17,
    rot: PI / 2 /* face au chemin de l'entrée */,
    name: 'BARBE À PAPA',
    col: '#ec407a',
    c2: '#ffffff',
    menu: [
      ['icecream', 'Crème glacée', 2],
      ['popsicle', 'Sucette géante', 2],
      ['donut', 'Beigne rose', 2],
    ],
    top: topCotton,
    machines: ['cotton', 'cotton'],
    skin: SKINS[2],
    fem: true,
  });
  stand({
    x: -88,
    z: -17,
    rot: -PI / 2,
    name: 'POPCORN & SLUSH',
    col: '#ffa000',
    c2: '#d32f2f',
    menu: [
      ['popcorn', 'Popcorn', 2],
      ['slush', 'Slush', 2],
      ['soda', 'Boisson', 2],
    ],
    top: topPopcorn,
    machines: ['popcorn', 'slush'],
    skin: SKINS[3],
    fem: false,
  });
  stand({
    x: -120,
    z: -90,
    rot: PI /* face à l'allée nord */,
    name: 'HOT-DOGS DU PARC',
    col: '#c62828',
    c2: '#ffd600',
    menu: [
      ['hotdog', 'Hot-dog', 4],
      ['poutine', 'Poutine', 5],
      ['lemonade', 'Limonade', 2],
    ],
    top: topHotdog,
    machines: ['grill', 'fryer'],
    skin: SKINS[1],
    fem: true,
  });
  /* petites allées entre le chemin de l'entrée et les comptoirs */
  for (const [x0, x1] of [
    [-109.6, -102.4],
    [-97.6, -90.4],
  ])
    box(x1 - x0, 0.05, 2.4, 0, (x0 + x1) / 2, -0.004, -17, { mat: M(0xffe0b2, 0.95), shadow: false });
  /* terrasses */
  patio(-117, -15, '#ec407a', N3);
  patio(-106.8, -13.9, '#ab47bc', N3, [[0x26a69a, 0x37474f, SKINS[4], 0x111111, true]]);
  patio(-93.2, -13.9, '#ffa000', N3);
  patio(-83.6, -15.4, '#29b6f6', N2Z, [null, [0xffca28, 0x5b7fa6, SKINS[0], 0x8a5a2b, false]]);
  patio(-125.8, -91.2, '#c62828', N4, [null, [0x5c6bc0, 0x2c3e50, SKINS[2], 0x3b2a1a, false]]);
  patio(-114.2, -91.2, '#ffd600', N4);
  patio(-120, -85.4, '#43a047', N4, [
    [0xef5350, 0x1b1b1b, SKINS[3], 0x111111, true],
    null,
    null,
    [0x8e24aa, 0xd2b48c, SKINS[1], 0xc9a55a, false],
  ]);
}
