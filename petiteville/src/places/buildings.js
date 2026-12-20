import * as THREE from 'three';
import { buildAirport } from './airport.js';
import { PV } from '../core/state.js';
import { kaching, sizzle, tone } from '../audio.js';
import { SKINS, gc, person, walkAnim } from '../characters.js';
import { PI, scene } from '../core/engine.js';
import { M, T, TM, box, checker, chrome, colliders, emit, glassMat, label, merged, tex } from '../core/textures.js';
import { songMenu } from '../music.js';
import { DART, POOL, dartTex, startDarts, startPool } from './barGames.js';
import { buildCourt } from './basketball.js';
import { buildChoco } from './chocolaterie.js';
import { B, gableRoof, makeWindow, spots } from './city.js';
import { buildFantasia, buildSimulator } from './fantasia.js';
import { buildFantasia2 } from './fantasia2.js';
import { buildHotelFloors } from './hotel.js';
import { buildIndusInteriors, buildIndustrie } from './industrie.js';
import { buildMall } from './mall.js';
import { buildStadium } from './stadium.js';
import { buildArena } from './arena.js';
import { buildAquapark } from './aquapark.js';
import { buildCruise } from './cruise.js';
import { buildOuest } from './ouest.js';
import { buildPark } from './park.js';
import { buildServices } from './services.js';
import { buildZoo, buildZooInteriors } from './zoo.js';
import { hold } from '../player/eat.js';
import { startEmote } from '../player/emotes.js';
import { lookPanel, openLook } from '../player/look.js';
import { setPose } from '../player/player.js';
import { hud, toast } from '../ui/hud.js';
import { openMenu } from '../ui/menus.js';

/* ---------- nouveaux lieux : bibliothèque, bar, gym, église, parc ---------- */
export const insideAnims = {};
export const parkFx = { ducks: [], swings: [], fountain: null, feedT: 0 };
export function placeBld(i, cx, cz, rot, w, d, build) {
  const g = new THREE.Group();
  g.position.set(cx, 0, cz);
  g.rotation.y = rot;
  scene.add(g);
  const sr = Math.round(Math.sin(rot)),
    cr = Math.round(Math.cos(rot)),
    hx = (Math.abs(cr) * w) / 2 + (Math.abs(sr) * d) / 2,
    hz = (Math.abs(sr) * w) / 2 + (Math.abs(cr) * d) / 2;
  colliders.push({ x0: cx - hx, x1: cx + hx, z0: cz - hz, z1: cz + hz });
  const dx = cx + (sr * d) / 2,
    dz = cz + (cr * d) / 2;
  B[i].door = { x: dx, z: dz, nx: sr, nz: cr };
  B[i].exit = [dx + sr * 1.7, dz + cr * 1.7, Math.atan2(sr, cr), Math.atan2(-sr, -cr)];
  box(2.4, 0.05, 3, 0, dx + sr * 1.6, 0, dz + cr * 1.6, {
    mat: TM(T.concrete(), 'cc'),
    ts: 3,
    shadow: false,
  }).rotation.y = rot;
  build(g, w, d);
  return g;
}
export function shell(i, W, D, wallC, floorMat, h = 3) {
  PV.curWhere = i;
  const ox = 1000 + i * 50,
    oz = 0,
    b = B[i];
  b.ox = ox;
  b.W = W;
  b.D = D;
  b.spawnZ = D / 2 - 1.4;
  b.exitZ = D / 2 - 0.35;
  const f = (w, hh, d, c, dx, dz, y = 0, col = true, o = {}) =>
    box(w, hh, d, c, ox + dx, y, oz + dz, Object.assign({ col }, o));
  const wm = TM(T.paint(wallC), 'pw' + wallC);
  f(W, 0.1, D, 0, 0, 0, -0.1, false, { mat: floorMat, ts: 2, shadow: false });
  f(W + 0.6, h, 0.3, 0, 0, -D / 2 - 0.15, 0, true, { mat: wm });
  f(0.3, h, D, 0, -W / 2 - 0.15, 0, 0, true, { mat: wm });
  f(0.3, h, D, 0, W / 2 + 0.15, 0, 0, true, { mat: wm });
  f(W / 2 - 1, 0.6, 0.3, 0, -(W / 4 + 0.5), D / 2 + 0.15, 0, true, { mat: wm });
  f(W / 2 - 1, 0.6, 0.3, 0, W / 4 + 0.5, D / 2 + 0.15, 0, true, { mat: wm });
  for (let k = colliders.length - 5; k < colliders.length; k++) colliders[k].h = 99;
  f(2, 0.03, 1.2, 0x795548, 0, D / 2 - 0.6, 0, false, { shadow: false });
  const spot = (dx, dz, label, act, r = 1.2) => spots.push({ x: ox + dx, z: oz + dz, r, where: i, label, act });
  const seat = (dx, dz, rot, hh, back, label = "S'asseoir", extra = 'chair') =>
    spots.push({
      x: ox + dx,
      z: oz + dz,
      r: 1,
      where: i,
      label,
      act: () => setPose('sit', ox + dx, oz + dz, rot, extra, [ox + back[0], oz + back[1]], hh),
    });
  const npc = (dx, dz, rot, o = {}, fem = false, shirt = 0x3b6ea5, pants = 0x2c3e50) => {
    const p = person(
      shirt,
      pants,
      SKINS[Math.abs(i + Math.round(dx * 3)) % 5],
      [0x2a1a10, 0x8a5a2b, 0x111111][Math.abs(Math.round(dx)) % 3],
      fem,
      o,
    );
    p.position.set(ox + dx, 0, oz + dz);
    p.rotation.y = rot;
    return p;
  };
  insideAnims[i] = [];
  return { ox, oz, f, spot, seat, npc, anim: fn => insideAnims[i].push(fn) };
}
export const FACTS = [
  'Le Québec compte plus de 500 000 lacs.',
  "Le sirop d'érable du Québec représente environ 70 % de la production mondiale.",
  'La Beauce est surnommée la « Beauce-Pays ».',
  'Le pont de Québec a longtemps été le plus long pont cantilever au monde.',
  'La poutine serait née dans le Centre-du-Québec dans les années 1950.',
  "Le château Frontenac est l'hôtel le plus photographié au monde.",
];
export function buildPlaces() {
  const i0 = B.length;
  B.push(
    { n: 'Bibliothèque', k: 'biblio' },
    { n: 'Bar Le Tonneau', k: 'pub' },
    { n: 'Gym Force', k: 'gym' },
    { n: 'Église Saint-Joseph', k: 'eglise' },
  );
  const [IL, IB, IG, IE] = [i0, i0 + 1, i0 + 2, i0 + 3];
  /* ----- extérieurs ----- */
  placeBld(IL, -15, -32, PI / 2, 12, 10, (g, w, d) => {
    const P = { parent: g };
    box(w, 6, d, 0, 0, 0, 0, { ...P, mat: TM(T.stone(), 'stone'), ts: 3 });
    box(w + 0.4, 0.5, d + 0.4, 0xece8df, 0, 6, 0, P);
    for (const x of [-3.6, -1.2, 1.2, 3.6]) {
      const c = new THREE.Mesh(
        gc('col', () => new THREE.CylinderGeometry(0.32, 0.38, 4.6, 16)),
        M(0xf0ece3, 0.5),
      );
      c.scale.set(0.7, 1, 0.7);
      c.position.set(x, 2.3, d / 2 + 0.6);
      g.add(c);
    }
    box(w, 0.4, 1.6, 0xece8df, 0, 4.6, d / 2 + 0.6, P);
    box(2, 3, 0.12, 0x4e342e, 0, 0, d / 2 + 0.06, P);
    for (const x of [-4.2, 4.2]) {
      const wn = makeWindow(1.6, 2.2, null);
      wn.position.set(x, 2.3, d / 2 + 0.01);
      g.add(wn);
    }
    const l = label('BIBLIOTHÈQUE', '#2e3b4e', '#f3e7c3', 6, 0.9, g);
    l.position.set(0, 5.4, d / 2 + 0.06);
  });
  placeBld(IB, 15, -32, -PI / 2, 10, 9, (g, w, d) => {
    const P = { parent: g };
    box(w, 5, d, 0, 0, 0, 0, { ...P, mat: TM(T.brick(0x5d2e1f), 'bk5d'), ts: 2 });
    box(w + 0.4, 0.4, d + 0.4, 0x222222, 0, 5, 0, P);
    box(1.8, 2.7, 0.12, 0x2b1a0f, 0, 0, d / 2 + 0.06, P);
    for (const x of [-3, 3]) {
      const wn = makeWindow(1.6, 1.2, null);
      wn.position.set(x, 2, d / 2 + 0.01);
      g.add(wn);
    }
    const l = label('BAR LE TONNEAU', '#1b1b1b', '#ffb300', 5.5, 1, g);
    l.position.set(0, 3.6, d / 2 + 0.08);
    l.material.emissiveIntensity = 0.9;
    for (const x of [-2, 2]) {
      const br = new THREE.Mesh(
        gc('barrel', () => new THREE.CylinderGeometry(0.42, 0.42, 0.9, 14)),
        TM(T.wood(0x8a5a2b), 'barrelw'),
      );
      br.position.set(x, 0.45, d / 2 + 0.6);
      g.add(br);
    }
  });
  placeBld(IG, 15, -50, -PI / 2, 12, 10, (g, w, d) => {
    const P = { parent: g };
    box(w, 6, d, 0, 0, 0, 0, { ...P, mat: TM(T.paint(0x5f6b73), 'gymw') });
    box(w + 0.3, 0.4, d + 0.3, 0xe53935, 0, 6, 0, P);
    box(w - 1, 3.2, 0.08, 0, 0, 0.6, d / 2 + 0.02, { ...P, mat: glassMat });
    box(2, 2.9, 0.1, 0x111111, 0, 0, d / 2 + 0.08, P);
    const l = label('GYM FORCE', '#e53935', '#ffffff', 5, 1, g);
    l.position.set(0, 4.8, d / 2 + 0.06);
  });
  placeBld(IE, -15, -54, PI / 2, 10, 16, (g, w, d) => {
    const P = { parent: g },
      sm = TM(T.stone(), 'stone');
    box(w, 7, d, 0, 0, 0, 0, { ...P, mat: sm, ts: 3 });
    const rf = gableRoof(d, w, 4, sm, TM(T.shingle(0x37474f), 'sh37'));
    rf.rotation.y = PI / 2;
    rf.position.y = 7;
    g.add(rf);
    box(3.4, 15, 3.4, 0, 0, 0, d / 2 - 1.6, { ...P, mat: sm, ts: 3 });
    const sp = new THREE.Mesh(new THREE.ConeGeometry(2.4, 7, 4), M(0x546e7a, 0.6));
    sp.rotation.y = PI / 4;
    sp.position.set(0, 18.5, d / 2 - 1.6);
    sp.castShadow = true;
    g.add(sp);
    box(0.15, 1.6, 0.15, 0xd4af37, 0, 22, d / 2 - 1.6, P);
    box(0.9, 0.15, 0.15, 0xd4af37, 0, 22.9, d / 2 - 1.6, P);
    const bell = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.6, 0.8, 14, 1, true), M(0xc9a54a, 0.3, 0.9));
    bell.position.set(0, 12.6, d / 2 - 1.6);
    g.add(bell);
    for (const s of [-1, 1]) box(0.06, 1.6, 1.6, 0x111111, s * 1.72, 11.8, d / 2 - 1.6, P);
    box(1.6, 1.6, 0.06, 0x111111, 0, 11.8, d / 2 + 0.12, P);
    box(2.2, 3.4, 0.12, 0x5d4037, 0, 0, d / 2 + 0.06, P);
    const gl = new THREE.MeshStandardMaterial({
      color: 0x7e57c2,
      emissive: 0x5e35b1,
      emissiveIntensity: 0.4,
      roughness: 0.2,
    });
    for (const z of [-4, 0, 4])
      for (const s of [-1, 1]) {
        const wn = new THREE.Mesh(new THREE.PlaneGeometry(1, 2.6), gl);
        wn.position.set(s * (w / 2 + 0.01), 3.4, z);
        wn.rotation.y = (s * PI) / 2;
        g.add(wn);
      }
    const ro = new THREE.Mesh(
      new THREE.CircleGeometry(0.9, 20),
      new THREE.MeshStandardMaterial({ color: 0xe53935, emissive: 0xb71c1c, emissiveIntensity: 0.4 }),
    );
    ro.position.set(0, 5.2, d / 2 + 0.02);
    g.add(ro);
  });
  box(19, 0.05, 2.6, 0, 16.5, 0, -40.5, { mat: TM(T.concrete(), 'cc'), ts: 3, shadow: false });
  buildPark();
  /* ----- intérieurs ----- */
  /* ===== bibliothèque (refaite) ===== */
  {
    const S = shell(IL, 20, 16, 0xe8dcc5, TM(T.wood(0x8d6e4a), 'libf', { roughness: 0.6 }), 3.2);
    const { f, spot, seat, npc } = S,
      ox = S.ox,
      oz = S.oz;
    const books = [],
      bg = new THREE.BoxGeometry(1, 1, 1),
      bc = [
        0xc0392b, 0x2980b9, 0xf1c40f, 0x27ae60, 0x8e44ad, 0xe67e22, 0x6d4c41, 0x1abc9c, 0x34495e, 0xd35400, 0x7f8c8d,
        0xffffff,
      ],
      m4 = new THREE.Matrix4(),
      q = new THREE.Quaternion(),
      v = new THREE.Vector3(),
      sc = new THREE.Vector3();
    const shelf = (cx, cz, len, alongX, h, two) => {
      const W2 = alongX ? len : 0.6,
        D2 = alongX ? 0.6 : len;
      f(W2, h, D2, 0x5d4037, cx, cz);
      const lv = Math.floor(h / 0.5);
      for (const side of two ? [-1, 1] : [1])
        for (let L = 0; L < lv; L++) {
          let a = -len / 2 + 0.08;
          while (a < len / 2 - 0.1) {
            const w = 0.05 + Math.random() * 0.05,
              hh = 0.28 + Math.random() * 0.14;
            const off = side * 0.31;
            const px = alongX ? cx + a + w / 2 : cx + off,
              pz = alongX ? cz + off : cz + a + w / 2;
            books.push({
              g: bg,
              m: m4
                .clone()
                .compose(
                  v.set(ox + px, 0.08 + L * 0.5 + hh / 2, oz + pz),
                  q.identity(),
                  sc.set(alongX ? w : 0.16, hh, alongX ? 0.16 : w),
                ),
              c: new THREE.Color(bc[Math.floor(Math.random() * bc.length)]),
            });
            a += w + 0.005;
          }
        }
    };
    shelf(0, -7.55, 19.4, true, 2.6, false);
    shelf(-9.55, -3, 6, false, 2.6, false);
    shelf(9.55, -3, 6, false, 2.6, false);
    for (const z of [-4.8, -2.2]) for (const x of [-5.6, 5.6]) shelf(x, z, 4.4, true, 2, true);
    merged(books);
    const gl = new THREE.Group();
    gl.position.set(ox, 0, oz - 3.5);
    scene.add(gl);
    const gs = new THREE.Mesh(
      new THREE.SphereGeometry(0.42, 24, 16),
      new THREE.MeshStandardMaterial({
        map: tex((g, S2) => {
          g.fillStyle = '#2b6cb0';
          g.fillRect(0, 0, S2, S2);
          g.fillStyle = '#4caf50';
          for (let k = 0; k < 14; k++) {
            g.beginPath();
            g.ellipse(
              Math.random() * S2,
              30 + Math.random() * (S2 - 60),
              20 + Math.random() * 30,
              12 + Math.random() * 25,
              Math.random() * 3,
              0,
              PI * 2,
            );
            g.fill();
          }
        }),
        roughness: 0.5,
      }),
    );
    gs.position.y = 1.15;
    gl.add(gs);
    const gst = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.25, 0.75, 10), M(0x5d4037, 0.6));
    gst.position.y = 0.38;
    gl.add(gst);
    colliders.push({ x0: ox - 0.45, x1: ox + 0.45, z0: oz - 3.95, z1: oz - 3.05 });
    insideAnims[IL] = insideAnims[IL] || [];
    insideAnims[IL].push(dt => (gs.rotation.y += dt * (PV.libGlobeSpin > PV.t ? 4 : 0.2)));
    spot(
      0,
      -2.6,
      'Faire tourner le globe',
      () => {
        PV.libGlobeSpin = PV.t + 2.5;
        setTimeout(
          () =>
            toast(
              [
                'Le Canada est le 2e plus grand pays au monde.',
                "L'Islande n'a presque pas de moustiques.",
                'Le Nil traverse 11 pays.',
                "L'Australie est plus large que la Lune.",
                "Le lac Baïkal contient 20 % de l'eau douce du monde.",
              ][Math.floor(Math.random() * 5)],
            ),
          2500,
        );
      },
      1.1,
    );
    f(3.4, 0.78, 1.6, 0x795548, 0, 1.6);
    for (const x of [-0.9, 0.9]) {
      const lp = new THREE.Mesh(
        gc('lampb', () => new THREE.SphereGeometry(0.12, 8, 6)),
        emit(0xfff1c4),
      );
      lp.position.set(ox + x, 0.98, oz + 1.6);
      scene.add(lp);
    }
    for (const [x, z, r] of [
      [-0.9, 2.75, PI],
      [0.9, 2.75, PI],
      [-0.9, 0.45, 0],
      [0.9, 0.45, 0],
    ]) {
      f(0.45, 0.48, 0.45, 0x5d4037, x, z, 0, false);
      seat(x, z, r, 0.48, [x, z + (r ? 1 : -1)], 'Lire un livre', 'read');
    }
    for (const x of [-8, -5.8]) {
      f(1.6, 0.75, 0.8, 0xf5f5f5, x, 5.2);
      f(0.7, 0.45, 0.05, 0x111111, x, 4.95, 0.85, false);
      const scr = new THREE.MeshStandardMaterial({ color: 0x050505, emissive: 0x000000 });
      const s2 = new THREE.Mesh(new THREE.PlaneGeometry(0.64, 0.38), scr);
      s2.position.set(ox + x, 1.08, oz + 4.98);
      s2.rotation.y = PI;
      scene.add(s2);
      f(0.45, 0.48, 0.45, 0x212121, x, 4.3, 0, false);
      spots.push({
        x: ox + x,
        z: oz + 3.6,
        r: 1,
        where: IL,
        label: "Utiliser l'ordinateur",
        act: () => {
          setPose('sit', ox + x, oz + 4.3, 0, 'pc', [ox + x, oz + 3.4], 0.48);
          PV.pose.scr = scr;
          setTimeout(
            () =>
              toast(
                [
                  'Tu cherches des recettes de pouding chômeur.',
                  'Tu regardes la météo de la Beauce.',
                  'Tu lis les nouvelles du jour.',
                ][Math.floor(Math.random() * 3)],
              ),
            1500,
          );
        },
      });
    }
    for (const [x, z, r] of [
      [5.6, 1.6, -PI / 2],
      [7.6, 2.6, PI],
    ]) {
      f(0.9, 0.45, 0.9, 0x8e2b23, x, z);
      f(
        r === PI ? 0.9 : 0.2,
        0.6,
        r === PI ? 0.2 : 0.9,
        0x7b1f1f,
        x + (r === PI ? 0 : 0.35),
        z + (r === PI ? 0.35 : 0),
        0.45,
        false,
      );
      seat(x, z, r, 0.45, [x + (r === PI ? 0 : -1), z + (r === PI ? -1 : 0)], 'Lire le journal', 'news');
    }
    f(0.5, 0.6, 0.5, 0x5d4037, 6.5, 1.2);
    f(0.6, 1.5, 1.4, 0xc0392b, -9.6, 1.6);
    for (let k = 0; k < 6; k++)
      f(
        0.04,
        0.3,
        0.22,
        [0xffeb3b, 0x29b6f6, 0xff7043, 0x66bb6a, 0xab47bc, 0xef5350][k],
        -9.28,
        1.0 + 0.15 + Math.floor(k / 3) * 0.4,
        1.2 + (k % 3) * 0.3,
        false,
        { shadow: false },
      );
    spot(
      -8.5,
      1.6,
      'Lire une bande dessinée',
      () => {
        hold('comic');
        setTimeout(
          () =>
            toast(
              ['« Ils sont fous ces Romains! »', 'Le chat a encore mangé la lasagne...', 'Tintin part en Amérique!'][
                Math.floor(Math.random() * 3)
              ],
            ),
          900,
        );
      },
      1.2,
    );
    f(3, 1, 0.8, 0x4e342e, 6.5, 5.8);
    npc(6.5, 6.6, PI, { top: 'long' }, true, 0x6d4c41);
    spot(
      6.5,
      4.8,
      'Emprunter un livre',
      () => {
        toast(
          'Tu empruntes « ' +
            ['Les Belles-sœurs', 'Maria Chapdelaine', 'Le Survenant', "Bonheur d'occasion", 'Les Anciens Canadiens'][
              Math.floor(Math.random() * 5)
            ] +
            ' »',
        );
        hold('book');
      },
      1.2,
    );
    npc(-5.6, -1.4, PI, { top: 'jacket' }, false, 0x2f8f7a);
    npc(5.6, -3.5, 0, {}, true, 0xb83b4a);
    {
      const p = npc(0.9, 0.45, 0, {}, true, 0x8e5aa8);
      p.position.y = 0.48 - 0.8 * p.userData.hs;
      p.userData.legs.forEach(l => (l.rotation.x = -PI / 2));
      p.userData.arms[1].rotation.x = -1;
    }
  }
  /* ===== bar (vrais jeux) ===== */
  {
    const S = shell(IB, 16, 14, 0x3e2a1e, TM(T.wood(0x5d3a1a), 'pubf', { roughness: 0.7 }));
    const { f, spot, seat, npc, anim } = S,
      ox = S.ox,
      oz = S.oz;
    f(8, 1.1, 0.9, 0x3e2723, -1, -4.6);
    f(8.2, 0.08, 1.1, 0xb08850, -1, -4.6, 1.1, false);
    f(8, 2.2, 0.3, 0x2b1a0f, -1, -6.75);
    for (let k = 0; k < 16; k++) {
      const bt = new THREE.Mesh(
        gc('bottle', () => new THREE.CylinderGeometry(0.05, 0.06, 0.32, 8)),
        M([0x2e7d32, 0x8d6e63, 0x1565c0, 0xc62828, 0xf9a825][k % 5], 0.2),
      );
      bt.position.set(ox - 4.6 + k * 0.48, 1.5, oz - 6.5);
      scene.add(bt);
    }
    npc(-1, -5.6, 0, { top: 't' }, false, 0x111111);
    spot(-1, -3.2, 'Commander', () => openMenu('bar'), 1.4);
    for (const x of [-4, -2.5, 1, 2.5]) {
      const st = new THREE.Mesh(
        gc('stool', () => new THREE.CylinderGeometry(0.25, 0.2, 0.72, 12)),
        M(0x6d4c41, 0.7),
      );
      st.position.set(ox + x, 0.36, oz - 3.7);
      scene.add(st);
      if (x !== -2.5 && x !== 2.5) seat(x, -3.7, PI, 0.72, [x, -2.7]);
    }
    {
      const p = npc(-2.5, -3.7, PI, { top: 'jacket' }, false, 0x8d6e63);
      p.position.y = 0.72 - 0.8 * p.userData.hs;
      p.userData.legs.forEach(l => (l.rotation.x = -PI / 2));
      const q2 = npc(2.5, -3.7, PI, {}, true, 0x8e5aa8);
      q2.position.y = 0.72 - 0.8 * q2.userData.hs;
      q2.userData.legs.forEach(l => (l.rotation.x = -PI / 2));
    }
    POOL.cx = ox + 4.3;
    POOL.cz = oz + 1.6;
    POOL.y = 0.86;
    f(3.4, 0.86, 1.9, 0x5d4037, 4.3, 1.6);
    const felt = new THREE.Mesh(new THREE.PlaneGeometry(2.8, 1.4), M(0x1b5e20, 0.95));
    felt.rotation.x = -PI / 2;
    felt.position.set(POOL.cx, 0.865, POOL.cz);
    scene.add(felt);
    for (const [px, pz] of POOL.pockets) {
      const pk = new THREE.Mesh(
        gc('pocket', () => new THREE.CircleGeometry(0.085, 16)),
        M(0x050505, 1),
      );
      pk.rotation.x = -PI / 2;
      pk.position.set(POOL.cx + px, 0.868, POOL.cz + pz);
      scene.add(pk);
    }
    spot(4.3, 3.3, 'Jouer au billard', () => startPool(), 1.4);
    DART.bx = ox - 7.82;
    DART.by = 1.73;
    DART.bz = oz + 2;
    {
      const db = new THREE.Mesh(
        new THREE.CircleGeometry(0.47, 40),
        new THREE.MeshStandardMaterial({ map: dartTex(), roughness: 0.8 }),
      );
      db.rotation.y = PI / 2;
      db.position.set(DART.bx, DART.by, DART.bz);
      scene.add(db);
      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.48, 0.03, 8, 40), M(0x111111, 0.5));
      rim.rotation.y = PI / 2;
      rim.position.copy(db.position);
      scene.add(rim);
    }
    f(0.05, 0.02, 0.6, 0xffffff, -5.4, 2, 0, false, { shadow: false });
    spot(-5.2, 2, 'Jouer aux fléchettes', () => startDarts(), 1.3);
    f(1.1, 1.3, 0.6, 0x4a148c, 6.6, -6.65);
    {
      const rg = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.04, 8, 28, PI), M(0xffc107, 0.3));
      rg.position.set(ox + 6.6, 1.3, oz - 6.34);
      scene.add(rg);
    }
    {
      const top = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 0.6, 28), M(0x6a1b9a, 0.4));
      top.rotation.x = PI / 2;
      top.position.set(ox + 6.6, 1.3, oz - 6.65);
      scene.add(top);
      const jl = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 0.45), emit(0xff9800));
      jl.position.set(ox + 6.6, 0.95, oz - 6.34);
      scene.add(jl);
      const gr = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 0.35), M(0x222222, 0.9));
      gr.position.set(ox + 6.6, 0.4, oz - 6.34);
      scene.add(gr);
      anim(() => jl.material.color.setHSL((PV.t * 0.2) % 1, 1, 0.5));
    }
    spot(6.6, -5.4, 'Juke-box : choisir une chanson', () => songMenu('juke'), 1.3);
    for (const z of [3.5, 5.6]) {
      f(1.2, 0.5, 0.6, 0x7b1f1f, -4, z);
      f(1.2, 1.1, 0.15, 0x7b1f1f, -4, z + 0.38, 0, false);
      f(1.2, 0.75, 0.8, 0x3e2723, -4, z - 0.75);
    }
  }
  /* ===== gym (refait, plus de machines) ===== */
  {
    const S = shell(IG, 22, 16, 0xeceff1, checker('#2b2b2b', '#333333'), 3.2);
    const { f, spot, npc, anim } = S,
      ox = S.ox,
      oz = S.oz;
    f(10, 2.2, 0.05, 0, 2, -7.75, 0.4, false, { mat: glassMat });
    const tread = x => {
      f(0.9, 0.25, 2, 0x263238, x, -6.2);
      f(0.9, 1.3, 0.12, 0x111111, x, -7.25, 0.25, false);
      f(0.8, 0.02, 1.8, 0x111111, x, -6.2, 0.25, false, { shadow: false });
      for (const s2 of [-1, 1]) f(0.05, 1.1, 0.05, 0x9e9e9e, x + s2 * 0.42, -7.05, 0.25, false);
    };
    tread(-9.5);
    tread(-8);
    spot(
      -9.5,
      -4.7,
      'Courir sur le tapis',
      () => {
        PV.player.position.set(ox - 9.5, 0.25, oz - 6.2);
        PV.face = PI;
        startEmote('run');
        toast("C'est parti!");
      },
      1,
    );
    {
      const rn = npc(-8, -6.2, PI, { top: 'tank', build: 'fit' }, true, 0xe53935);
      rn.position.y = 0.25;
      anim(() => walkAnim(rn, PV.t * 12, 0.9));
    }
    const bike = x => {
      f(0.25, 0.5, 1.1, 0x37474f, x, -6.3);
      f(0.35, 0.08, 0.45, 0x111111, x, -6.0, 0.85, false);
      f(0.08, 0.6, 0.08, 0x37474f, x, -6.75, 0.5, false);
      f(0.6, 0.05, 0.05, 0x111111, x, -6.75, 1.1, false);
      const fw = new THREE.Mesh(
        gc('fly', () => new THREE.CylinderGeometry(0.28, 0.28, 0.06, 18).rotateZ(PI / 2)),
        M(0x9e9e9e, 0.3, 0.8),
      );
      fw.position.set(ox + x, 0.35, oz - 6.8);
      scene.add(fw);
      return fw;
    };
    const fw1 = bike(-6),
      fw2 = bike(-4.5);
    spot(
      -6,
      -4.9,
      'Vélo stationnaire',
      () => {
        setPose('sit', ox - 6, oz - 6, PI, 'bike', [ox - 6, oz - 4.8], 0.88);
        PV.pose.fw = fw1;
        toast('Pédale!');
      },
      0.9,
    );
    {
      const bk = npc(-4.5, -6, PI, { top: 't', build: 'avg' }, false, 0x1e88e5);
      bk.position.y = 0.88 - 0.8 * bk.userData.hs;
      anim(() => {
        const a = PV.t * 6;
        bk.userData.legs[0].rotation.x = -1.2 + Math.sin(a) * 0.5;
        bk.userData.legs[1].rotation.x = -1.2 - Math.sin(a) * 0.5;
        bk.userData.arms.forEach(r => (r.rotation.x = -1));
        fw2.rotation.x += 0.15;
      });
    }
    f(0.35, 0.18, 2.4, 0x263238, -2, -6);
    f(0.5, 0.12, 0.45, 0x111111, -2, -5.6, 0.18, false);
    f(0.6, 0.5, 0.3, 0x37474f, -2, -7.1);
    spot(
      -2,
      -4.3,
      'Rameur',
      () => {
        setPose('sit', ox - 2, oz - 5.6, PI, 'row', [ox - 2, oz - 4.2], 0.3);
        toast('Rame!');
      },
      0.9,
    );
    f(0.5, 0.45, 1.8, 0x263238, 1.5, -5.2);
    for (const s2 of [-1, 1]) f(0.08, 1.4, 0.08, 0x9e9e9e, 1.5 + s2 * 0.55, -6.0, 0, false);
    const bar = new THREE.Group();
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 1.6, 8).rotateZ(PI / 2), chrome);
    bar.add(rod);
    for (const s2 of [-1, 1]) {
      const pl = new THREE.Mesh(
        gc('plate', () => new THREE.CylinderGeometry(0.22, 0.22, 0.06, 16).rotateZ(PI / 2)),
        M(0x111111, 0.5),
      );
      pl.position.x = s2 * 0.65;
      bar.add(pl);
    }
    bar.position.set(ox + 1.5, 1.4, oz - 6.0);
    scene.add(bar);
    gymFx.bar = bar;
    spot(
      1.5,
      -3.9,
      'Développé couché',
      () => {
        setPose('lie', ox + 1.5, oz - 4.4, 0, 'gymbench', [ox + 1.5, oz - 3.6], 0.47);
        toast('Pousse!');
      },
      1,
    );
    for (const [a, c] of [
      [-1, -1],
      [1, -1],
      [-1, 1],
      [1, 1],
    ])
      f(0.1, 2.4, 0.1, 0x424242, 5 + a * 0.7, -5.5 + c * 0.6, 0, false);
    f(1.6, 0.06, 0.06, 0x424242, 5, -6.1, 2.4, false);
    colliders.push({ x0: ox + 4.2, x1: ox + 5.8, z0: oz - 6.2, z1: oz - 4.8 });
    {
      const sq = npc(5, -5.5, 0, { top: 'tank', build: 'muscle' }, false, 0x111111);
      const sb = bar.clone();
      scene.add(sb);
      sq.userData.arms.forEach(r => r.rotation.set(-2.6, 0, 0));
      anim(() => {
        const q2 = 0.5 + 0.5 * Math.sin(PV.t * 2.2);
        sq.position.y = -0.32 * q2;
        sq.userData.legs.forEach(l => (l.rotation.x = -0.9 * q2));
        sb.position.set(ox + 5, 1.68 - 0.32 * q2, oz - 5.5 - 0.05);
      });
    }
    const bag = new THREE.Mesh(new THREE.CapsuleGeometry(0.3, 0.9, 4, 12), M(0xb71c1c, 0.6));
    bag.position.set(ox + 9, 1.5, oz - 5);
    scene.add(bag);
    gymFx.bag = bag;
    f(0.06, 1, 0.06, 0x9e9e9e, 9, -5, 2.2, false);
    f(1.2, 0.06, 0.06, 0x9e9e9e, 9.5, -5, 3.1, false);
    spot(
      9,
      -3.6,
      'Frapper le sac',
      () => {
        PV.player.position.set(ox + 9, 0, oz - 4.25);
        PV.face = PI;
        startEmote('bag');
      },
      1,
    );
    f(0.6, 0.8, 4, 0x37474f, -10.4, 1.5);
    for (let k = 0; k < 6; k++) {
      const db = new THREE.Mesh(
        gc('dumb', () => new THREE.CapsuleGeometry(0.07, 0.25, 4, 8).rotateZ(PI / 2)),
        M(0x212121, 0.4),
      );
      db.position.set(ox - 10.4, 0.88, oz - 0.2 + k * 0.65);
      db.rotation.y = PI / 2;
      scene.add(db);
    }
    spot(
      -8.8,
      3.2,
      'Faire des haltères',
      () => {
        PV.player.position.set(ox - 9.3, 0, oz + 3.3);
        PV.face = -PI / 2;
        startEmote('curl');
      },
      1,
    );
    {
      const b1 = npc(-9.2, 0.3, -PI / 2, { top: 'tank', build: 'muscle' }, false, 0x1e88e5);
      const dbs = [0, 1].map(k => {
        const d = new THREE.Mesh(
          gc('dumb', () => new THREE.CapsuleGeometry(0.07, 0.25, 4, 8).rotateZ(PI / 2)),
          M(0x212121, 0.4),
        );
        d.position.set(0, -0.64, 0.03);
        b1.userData.arms[k].add(d);
        return d;
      });
      anim(() => {
        const q2 = 0.5 + 0.5 * Math.sin(PV.t * 3);
        b1.userData.arms.forEach(a => (a.rotation.x = -1.6 * q2));
      });
    }
    for (const s2 of [-1, 1]) f(0.12, 2.6, 0.12, 0x424242, -3.5 + s2 * 0.8, 2.5, 0, true);
    f(1.8, 0.06, 0.06, 0x9e9e9e, -3.5, 2.5, 2.4, false);
    spot(
      -3.5,
      3.8,
      'Faire des tractions',
      () => {
        PV.player.position.set(ox - 3.5, 0, oz + 2.5);
        PV.face = PI;
        startEmote('pull');
      },
      1,
    );
    f(1, 0.5, 1.8, 0x263238, 1.5, 3);
    f(0.9, 0.9, 0.15, 0x111111, 1.5, 3.95, 0.5, false);
    f(1, 0.8, 0.1, 0x37474f, 1.5, 1.95, 0.3, false);
    spot(
      1.5,
      5,
      'Presse à jambes',
      () => {
        setPose('sit', ox + 1.5, oz + 3.3, PI, 'legpress', [ox + 1.5, oz + 5], 0.5);
        toast('Pousse avec les jambes!');
      },
      1,
    );
    for (const [x, z] of [
      [6, 3],
      [8.2, 3],
    ]) {
      f(0.8, 0.02, 2, 0x7e57c2, x, z, 0, false, { shadow: false });
    }
    {
      const y1 = npc(6, 3.8, 0, { top: 'tank' }, true, 0x26a69a);
      y1.rotation.x = -PI / 2;
      y1.position.y = 0.17;
      anim(() => {
        const q2 = Math.sin(PV.t * 1.2);
        y1.userData.arms[0].rotation.set(-2.8, 0, -0.3 + q2 * 0.2);
        y1.userData.arms[1].rotation.set(-2.8, 0, 0.3 - q2 * 0.2);
      });
    }
    {
      const y2 = npc(8.2, 3, PI, { top: 't' }, false, 0xef6c00);
      anim(() => {
        const q2 = 0.5 + 0.5 * Math.sin(PV.t * 1.5);
        y2.userData.arms.forEach((a, k) => a.rotation.set(0, 0, (k ? 1 : -1) * (0.2 + q2 * 2.6)));
      });
    }
    for (let k = 0; k < 6; k++) f(0.6, 2, 0.5, [0x1565c0, 0x1976d2][k % 2], 10.7, -1.5 + k * 0.62);
  }
  {
    const S = shell(IE, 14, 22, 0xf3ede0, TM(T.stone(), 'stone'), 4);
    const { f, spot, seat, anim } = S;
    f(1.8, 0.02, 18, 0xb71c1c, 0, 0, 0, false, { shadow: false });
    for (let r = 0; r < 6; r++) {
      const z = -3 + r * 1.9;
      for (const s of [-1, 1]) {
        const x = s * 3.4;
        f(4.2, 0.45, 0.55, 0x6d4c41, x, z);
        f(4.2, 0.9, 0.1, 0x5d4037, x, z + 0.3, 0, false);
        seat(x, z, PI, 0.45, [x + (s < 0 ? 2.2 : -2.2), z]);
      }
    }
    f(6, 0.4, 3, 0xe8e0cc, 0, -9.2);
    f(2.6, 1, 1, 0xffffff, 0, -9.4, 0.4);
    f(0.15, 1.6, 0.15, 0xd4af37, 0, -10.6, 1.4, false);
    f(0.8, 0.15, 0.15, 0xd4af37, 0, -10.6, 2.5, false);
    const gl = [0xe53935, 0x1e88e5, 0xfdd835, 0x43a047, 0x8e24aa];
    for (let k = 0; k < 4; k++)
      for (const s of [-1, 1]) {
        const wn = new THREE.Mesh(
          new THREE.PlaneGeometry(1, 2.4),
          new THREE.MeshBasicMaterial({ color: gl[(k + (s > 0 ? 2 : 0)) % 5] }),
        );
        wn.position.set(S.ox + s * 6.98, 2.4, S.oz - 7 + k * 4);
        wn.rotation.y = (-s * PI) / 2;
        scene.add(wn);
      }
    const cand = [];
    f(1.6, 0.9, 0.5, 0x5d4037, 5.4, -7);
    for (let k = 0; k < 8; k++) {
      const c = new THREE.Mesh(
        gc('cand', () => new THREE.CylinderGeometry(0.035, 0.035, 0.18, 8)),
        M(0xfff8e1, 0.5),
      );
      c.position.set(S.ox + 4.8 + (k % 4) * 0.4, 0.99, S.oz - 7 + (k > 3 ? 0.15 : -0.1));
      scene.add(c);
      const fl = new THREE.Mesh(
        gc('flame', () => new THREE.ConeGeometry(0.025, 0.07, 6)),
        new THREE.MeshBasicMaterial({ color: 0xffb300 }),
      );
      fl.position.set(c.position.x, 1.13, c.position.z);
      fl.visible = k < 3;
      scene.add(fl);
      cand.push(fl);
    }
    anim(() => cand.forEach((fl, k) => (fl.scale.y = 1 + Math.sin(PV.t * 15 + k) * 0.25)));
    spot(5.4, -5.9, 'Allumer un lampion (1 $)', () => {
      if (PV.money < 1) return toast('Il te faut 1 $.');
      const off = cand.find(c => !c.visible);
      if (!off) return toast('Tous les lampions sont allumés.');
      PV.money -= 1;
      hud();
      off.visible = true;
      toast('Tu allumes un lampion et fais un vœu.');
    });
    f(2, 1.6, 1, 0x4e342e, -5.4, -8.8);
    for (let k = 0; k < 7; k++) f(0.12, 1.2 + k * 0.12, 0.12, 0xd4af37, -6.2 + k * 0.27, -9.4, 1.6, false);
    f(1.4, 0.45, 0.4, 0x4e342e, -5.4, -7.9, 0, false);
    spot(-5.4, -7.2, "Jouer de l'orgue", () => {
      setPose('sit', S.ox - 5.4, S.oz - 7.9, PI, 'piano', [S.ox - 5.4, S.oz - 6.9], 0.45);
      PV.pose.inst = 'organ';
      songMenu('organ');
    });
    spot(-4.4, 9.2, 'Sonner les cloches', () => {
      [392, 330, 262, 392, 330, 262].forEach((n, k) => {
        tone(n, 2.4, k * 0.7, 'sine', 0.12);
        tone(n * 2.01, 1.6, k * 0.7, 'sine', 0.04);
      });
      toast('Ding, dong! Les cloches sonnent sur toute la ville.');
    });
    const pr = person(0x111111, 0x111111, SKINS[0], 0xd8d8d8, false, { top: 'long', plain: true });
    pr.position.set(S.ox, 0.4, S.oz - 8.4);
    for (const [x, z, fe] of [
      [-3.4, -1.1, true],
      [3.4, 0.8, false],
      [-3.4, 2.7, false],
    ]) {
      const p = person(fe ? 0x8e5aa8 : 0x2c3e50, 0x263238, SKINS[x > 0 ? 3 : 1], 0x3b2a1a, fe, {
        top: fe ? 'dress' : 'jacket',
      });
      p.position.set(S.ox + x, 0.45 - 0.8 * p.userData.hs, S.oz + z);
      p.rotation.y = PI;
      p.userData.legs.forEach(l => (l.rotation.x = -PI / 2));
    }
  }
  buildShops();
  buildCourt();
  buildOuest();
  buildServices();
  buildIndustrie();
  buildIndusInteriors();
  buildZoo();
  buildZooInteriors();
  buildChoco();
  buildMall();
  buildStadium();
  buildArena();
  buildCruise();
  buildHotelFloors();
  buildFantasia();
  buildSimulator();
  buildFantasia2();
  buildAquapark();
  buildAirport();
  for (const k in insideAnims) {
    try {
      (insideAnims[k] || []).forEach(fn => fn(0));
    } catch (e) {}
  }
}
export const gymFx = { bar: null, bag: null };
/* ---------- boutique de vêtements & salon de coiffure ---------- */
export let plook = {
  fem: false,
  build: 'fit',
  top: 't',
  shirt: 0xff7a1a,
  pants: 0x34495e,
  skirt: false,
  shoe: 0x2b2b2b,
  style: 'short',
  hair: 0x3b2a1a,
  beard: false,
  hat: false,
  hatC: 0x1b1b1b,
  shades: false,
  chain: false,
  hoops: false,
  belt: false,
  bracelet: false,
  skin: 0xe8bf9c,
  uniform: null,
};
export const hx = c => '#' + c.toString(16).padStart(6, '0');
export const CLOTH_C = [
  0xffffff, 0xd9d9d9, 0x7a7a7a, 0x1b1b1b, 0xc62828, 0xff7a1a, 0xfdd835, 0x9ccc65, 0x2e7d32, 0x26a69a, 0x4fc3f7,
  0x1565c0, 0x1d2b4a, 0x7e57c2, 0xec407a, 0xf8bbd0, 0x8d6e63, 0x5d4037, 0xd7ccc8, 0x556b2f,
];
export const PANTS_C = [
  0x34495e, 0x1f3a5f, 0x5b7fa6, 0x1b1b1b, 0x7a7a7a, 0xd2b48c, 0x8d6e63, 0x556b2f, 0xffffff, 0xc62828, 0x7e57c2,
  0xec407a, 0x2e7d32, 0xfdd835,
];
export const SHOE_C = [
  0x2b2b2b, 0xf2f2f2, 0x6b4a33, 0x3e2723, 0x1f3a5f, 0xb3261e, 0xfdd835, 0x43a047, 0xec407a, 0x9e9e9e,
];
export const HAIR_C = [
  ['Noir', 0x111111],
  ['Brun foncé', 0x3b2a1a],
  ['Brun', 0x6b4423],
  ['Châtain', 0x8a5a2b],
  ['Blond foncé', 0xb08850],
  ['Blond', 0xe0c070],
  ['Platine', 0xf0e6c8],
  ['Roux', 0xb5502a],
  ['Auburn', 0x7a2e1e],
  ['Gris', 0x9e9e9e],
  ['Blanc', 0xeeeeee],
  ['Rose', 0xf06292],
  ['Bleu', 0x3f7fe0],
  ['Vert', 0x43a047],
  ['Violet', 0x8e44ad],
  ['Turquoise', 0x26c6da],
];
export const SKIN_C = [
  ['Très pâle', 0xf6dcc8],
  ['Pâle', 0xf0cfb4],
  ['Beige', 0xe8bf9c],
  ['Doré', 0xd9a77f],
  ['Latino', 0xc68e63],
  ['Bronzé', 0xa86f48],
];
export const STYLES = [
  ['bald', 'Rasé (chauve)'],
  ['buzz', 'Coupe militaire'],
  ['short', 'Courte classique'],
  ['slick', "Gominée vers l'arrière"],
  ['sidepart', 'Raie de côté'],
  ['spiky', 'En pics'],
  ['mohawk', 'Mohawk'],
  ['mullet', 'Mulet (Longueuil)'],
  ['manbun', 'Chignon homme'],
  ['curly', 'Bouclée'],
  ['afro', 'Afro'],
  ['bob', 'Carré (bob)'],
  ['long', 'Longue'],
  ['pony', 'Queue de cheval'],
  ['bun', 'Chignon haut'],
  ['pigtails', 'Couettes'],
  ['braids', 'Tresses'],
];
export const BEARDS = [
  [false, 'Aucune'],
  ['stubble', 'Barbe de 3 jours'],
  ['full', 'Barbe complète'],
  ['stache', 'Moustache'],
  ['goatee', 'Bouc'],
];
export const TOPS = [
  ['t', 'T-shirt'],
  ['long', 'Chandail'],
  ['tank', 'Camisole'],
  ['hoodie', 'Coton ouaté'],
  ['jacket', 'Veston'],
  ['dress', 'Robe'],
  ['shirtless', 'Torse nu'],
];
export const HATS = [
  [false, 'Aucun'],
  ['cap', 'Casquette'],
  ['tuque', 'Tuque à pompon'],
  ['beanie', 'Bonnet'],
  ['cowboy', 'Chapeau de cowboy'],
  ['fedora', 'Fedora'],
  ['tophat', 'Haut-de-forme'],
];
export const BUILDS = [
  ['thin', 'Mince'],
  ['avg', 'Moyen'],
  ['fit', 'En forme'],
  ['big', 'Costaud'],
  ['muscle', 'Musclé'],
];
export const PRESETS = [
  [
    'Décontracté',
    { top: 't', shirt: 0xffffff, pants: 0x5b7fa6, shoe: 0xf2f2f2, hat: false, skirt: false, uniform: null },
  ],
  [
    'Chic',
    {
      top: 'jacket',
      shirt: 0x1b1b1b,
      pants: 0x1b1b1b,
      shoe: 0x3e2723,
      hat: false,
      skirt: false,
      uniform: null,
      chain: false,
    },
  ],
  [
    'Sportif',
    {
      top: 'tank',
      shirt: 0xc62828,
      pants: 0x7a7a7a,
      shoe: 0xf2f2f2,
      hat: 'cap',
      hatC: 0xc62828,
      uniform: null,
      skirt: false,
    },
  ],
  [
    'Hiver québécois',
    {
      top: 'hoodie',
      shirt: 0xc62828,
      pants: 0x1b1b1b,
      shoe: 0x3e2723,
      hat: 'tuque',
      hatC: 0x1565c0,
      uniform: null,
      skirt: false,
    },
  ],
  [
    'Cowboy',
    {
      top: 'long',
      shirt: 0x8d6e63,
      pants: 0x1f3a5f,
      shoe: 0x6b4a33,
      hat: 'cowboy',
      hatC: 0x6b4a33,
      uniform: null,
      skirt: false,
      belt: true,
    },
  ],
  [
    'Rappeur',
    {
      top: 'hoodie',
      shirt: 0x1b1b1b,
      pants: 0x1b1b1b,
      shoe: 0xf2f2f2,
      hat: 'cap',
      hatC: 0x1b1b1b,
      chain: true,
      shades: true,
      uniform: null,
      skirt: false,
    },
  ],
  ['Soirée', { top: 'dress', shirt: 0xc62828, shoe: 0x1b1b1b, hat: false, uniform: null, hoops: true }],
  [
    'Gentleman',
    {
      top: 'jacket',
      shirt: 0x5d4037,
      pants: 0x5d4037,
      shoe: 0x3e2723,
      hat: 'tophat',
      hatC: 0x1b1b1b,
      uniform: null,
      skirt: false,
    },
  ],
  ['Policier', { uniform: 'police', top: 'long', hat: 'cap', hatC: 0x1d2b4a, skirt: false }],
  ['Serveur', { uniform: 'waiter', top: 'long', hat: false, skirt: false }],
];
export const WARD = [
  ['Tenues', 'tenues'],
  ['Hauts', 'top'],
  ['Couleur du haut', 'shirt'],
  ['Bas', 'pants'],
  ['Souliers', 'shoe'],
  ['Chapeaux', 'hat'],
  ['Accessoires', 'acc'],
  ['Silhouette', 'body'],
];
export const SALON = [
  ['Coupes', 'style'],
  ['Couleur', 'hair'],
  ['Barbe', 'beard'],
  ['Teint', 'skin'],
];
export function buildShops() {
  const i0 = B.length;
  B.push({ n: 'Boutique Style Beauce', k: 'linge' }, { n: 'Salon Coupe Chic', k: 'coiffure' });
  const [IC, IH] = [i0, i0 + 1];
  placeBld(IC, -15, -70, PI / 2, 12, 10, (g, w, d) => {
    const P = { parent: g };
    box(w, 5, d, 0, 0, 0, 0, { ...P, mat: TM(T.paint(0xf3e5f5), 'pwshop') });
    box(w + 0.4, 0.4, d + 0.4, 0x6a1b9a, 0, 5, 0, P);
    box(w - 2, 3, 0.08, 0, 0, 0.5, d / 2 + 0.02, { ...P, mat: glassMat });
    box(1.8, 2.8, 0.1, 0x4a148c, 0, 0, d / 2 + 0.08, P);
    for (const x of [-3.5, 3.5]) {
      const mq = person(0xec407a, 0x1b1b1b, 0xf2f2f2, 0xf2f2f2, x < 0, {
        plain: true,
        style: 'bald',
        top: x < 0 ? 'dress' : 'jacket',
      });
      mq.position.set(0, 0, 0);
      g.add(mq);
      mq.position.set(x, 0, d / 2 - 0.6);
    }
    const l = label('BOUTIQUE STYLE', '#6a1b9a', '#ffffff', 5.5, 0.9, g);
    l.position.set(0, 4.2, d / 2 + 0.06);
  });
  placeBld(IH, 15, -68, -PI / 2, 10, 9, (g, w, d) => {
    const P = { parent: g };
    box(w, 4.6, d, 0, 0, 0, 0, { ...P, mat: TM(T.paint(0xe0f7fa), 'pwsal') });
    box(w + 0.4, 0.4, d + 0.4, 0x00838f, 0, 4.6, 0, P);
    box(w - 2, 2.6, 0.08, 0, 0, 0.6, d / 2 + 0.02, { ...P, mat: glassMat });
    box(1.8, 2.7, 0.1, 0x006064, 0, 0, d / 2 + 0.08, P);
    const pole = new THREE.Mesh(
      new THREE.CylinderGeometry(0.15, 0.15, 1.2, 16),
      new THREE.MeshStandardMaterial({
        map: T.stripes ? T.stripes('#c62828', '#ffffff') : null,
        color: T.stripes ? 0xffffff : 0xc62828,
        roughness: 0.4,
      }),
    );
    pole.position.set(1.6, 1.8, d / 2 + 0.25);
    g.add(pole);
    const l = label('SALON COUPE CHIC', '#00838f', '#ffffff', 5, 0.9, g);
    l.position.set(0, 3.8, d / 2 + 0.06);
  });
  /* ===== intérieur boutique ===== */
  {
    const S = shell(IC, 20, 14, 0xfaf3fb, TM(T.wood(0xd7b98e), 'shopf', { roughness: 0.5 }), 3.2);
    const { f, spot, npc, anim } = S,
      ox = S.ox,
      oz = S.oz;
    f(4, 1.05, 0.8, 0xf5f5f5, 6.5, -4.8);
    f(4.2, 0.06, 1, 0x6a1b9a, 6.5, -4.8, 1.05, false);
    npc(6.5, -5.8, 0, { top: 'jacket' }, true, 0x6a1b9a, 0x1b1b1b);
    spot(6.5, -3.6, 'Caisse : tenues complètes', () => openLook('ward', 'tenues'), 1.3);
    const rack = (x, z, cols, long) => {
      f(0.05, 1.6, 0.05, 0x9e9e9e, x - 1.1, z, 0, false);
      f(0.05, 1.6, 0.05, 0x9e9e9e, x + 1.1, z, 0, false);
      f(2.3, 0.04, 0.04, 0xbdbdbd, x, z, 1.55, false);
      for (let k = 0; k < 9; k++) {
        const c = cols[k % cols.length];
        f(0.06, long ? 1.1 : 0.7, 0.5, c, x - 0.95 + k * 0.24, z, long ? 0.42 : 0.82, false);
        f(0.06, 0.25, 0.1, 0x9e9e9e, x - 0.95 + k * 0.24, z, long ? 1.5 : 1.48, false, { shadow: false });
      }
    };
    rack(-6, -3, [0xc62828, 0x1565c0, 0xffffff, 0x2e7d32, 0xfdd835]);
    spot(-6, -1.8, 'Rayon t-shirts et chandails', () => openLook('ward', 'top'), 1.2);
    rack(-6, 1, [0xec407a, 0x7e57c2, 0x1b1b1b, 0xf8bbd0], true);
    spot(-6, 2.2, 'Rayon robes et jupes', () => openLook('ward', 'pants'), 1.2);
    rack(-1.5, -3, [0x1b1b1b, 0x5d4037, 0x7a7a7a, 0x1d2b4a], true);
    spot(-1.5, -1.8, 'Rayon vestons et couleurs', () => openLook('ward', 'shirt'), 1.2);
    for (let k = 0; k < 4; k++) {
      f(2.2, 0.04, 0.5, 0xffffff, 2.5, -6.7, 0.4 + k * 0.6, false);
      for (let j = 0; j < 5; j++)
        f(0.28, 0.12, 0.3, SHOE_C[(j + k * 3) % SHOE_C.length], 1.7 + j * 0.4, -6.7, 0.48 + k * 0.6, false, {
          shadow: false,
        });
    }
    spot(2.5, -5.4, 'Rayon souliers', () => openLook('ward', 'shoe'), 1.2);
    for (let k = 0; k < 3; k++)
      for (let j = 0; j < 4; j++) {
        const ht = new THREE.Mesh(
          gc('hatd', () => new THREE.SphereGeometry(0.15, 12, 8, 0, PI * 2, 0, PI / 2)),
          M(CLOTH_C[(k * 4 + j * 3) % CLOTH_C.length], 0.6),
        );
        ht.position.set(ox - 9.6, 0.9 + k * 0.6, oz - 4.5 + j * 0.55);
        scene.add(ht);
      }
    f(0.3, 0.04, 2.4, 0xffffff, -9.7, -3.7, 0.85, false);
    f(0.3, 0.04, 2.4, 0xffffff, -9.7, -3.7, 1.45, false);
    f(0.3, 0.04, 2.4, 0xffffff, -9.7, -3.7, 2.05, false);
    spot(-8.6, -3.7, 'Rayon chapeaux', () => openLook('ward', 'hat'), 1.2);
    f(1.6, 1, 0.6, 0x212121, -9.2, 2.6);
    {
      const g2 = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.3, 0.5), glassMat);
      g2.position.set(ox - 9.2, 1.15, oz + 2.6);
      scene.add(g2);
      for (let k = 0; k < 4; k++) {
        const j = new THREE.Mesh(
          gc('jw', () => new THREE.TorusGeometry(0.06, 0.012, 6, 14)),
          M(0xd4af37, 0.3, 0.9),
        );
        j.position.set(ox - 9.7 + k * 0.33, 1.05, oz + 2.6);
        scene.add(j);
      }
    }
    spot(-8.2, 2.6, 'Bijoux et accessoires', () => openLook('ward', 'acc'), 1.2);
    for (const z of [-1, 2]) {
      f(1.6, 2.4, 0.2, 0x6a1b9a, 9.5, z, 0);
      f(0.04, 2.6, 1.4, 0, 9.85, z + 0.9, 0, true, { mat: glassMat });
    }
    f(0.1, 2.4, 1.6, 0xd81b60, 8.4, 4.6, 0.05);
    {
      const cur = new THREE.Mesh(new THREE.BoxGeometry(0.05, 2.2, 1.5), M(0xad1457, 0.9));
      cur.position.set(ox + 7.2, 1.25, oz + 4.6);
      scene.add(cur);
      f(1.3, 0.06, 0.06, 0xbdbdbd, 7.8, 4.6, 2.45, false);
    }
    spot(8.3, 4.2, "Cabine d'essayage : changer de look", () => openLook('ward', 'tenues'), 1.2);
    spot(9, 0.2, 'Se regarder dans le miroir', () => openLook('ward', 'body'), 1.1);
    for (const [x, z, fe, c] of [
      [2, 1.5, true, 0xec407a],
      [-3.5, 4, false, 0x26a69a],
      [3.5, 3.5, false, 0x1b1b1b],
    ]) {
      const mq = person(c, 0x1b1b1b, 0xf2f2f2, 0xf2f2f2, fe, {
        plain: true,
        style: 'bald',
        top: fe ? 'dress' : 'jacket',
      });
      mq.position.set(ox + x, 0.15, oz + z);
      mq.rotation.y = PI / 4;
      f(0.6, 0.15, 0.6, 0xeeeeee, x, z, 0, true);
    }
    const sh1 = npc(-4, -0.6, PI / 2, { top: 'long' }, true, 0x7e57c2);
    const sh2 = npc(0.5, 4.8, PI, { top: 't' }, false, 0x43a047);
    anim(() => {
      sh1.rotation.y = PI / 2 + Math.sin(PV.t * 0.6) * 0.6;
      sh2.userData.arms[0].rotation.x = -0.6 + Math.sin(PV.t * 1.5) * 0.2;
    });
  }
  /* ===== intérieur salon de coiffure ===== */
  {
    const S = shell(IH, 16, 12, 0xf1fbfc, checker('#f5f5f5', '#1b1b1b'), 3);
    const { f, spot, seat, npc, anim } = S,
      ox = S.ox,
      oz = S.oz;
    const chairs = [-4.5, -1.5, 1.5];
    for (const x of chairs) {
      f(1.4, 1.8, 0.06, 0, x, -5.85, 0.9, false, { mat: glassMat });
      f(1.6, 0.08, 0.4, 0xffffff, x, -5.7, 0.85, false);
      f(1.6, 0.9, 0.4, 0x37474f, x, -5.7, 0);
      const base = new THREE.Mesh(
        gc('bchb', () => new THREE.CylinderGeometry(0.3, 0.35, 0.1, 16)),
        chrome,
      );
      base.position.set(ox + x, 0.05, oz - 4.3);
      scene.add(base);
      const st = new THREE.Mesh(
        gc('bchs', () => new THREE.CylinderGeometry(0.06, 0.06, 0.4, 8)),
        chrome,
      );
      st.position.set(ox + x, 0.25, oz - 4.3);
      scene.add(st);
      f(0.7, 0.15, 0.6, 0x111111, x, -4.3, 0.45, false);
      f(0.7, 0.7, 0.12, 0x111111, x, -3.98, 0.6, false);
      f(0.3, 0.25, 0.06, 0x111111, x, -3.94, 1.35, false);
    }
    const hc = (x, label) =>
      spot(
        x,
        -3.3,
        label,
        () => {
          setPose('sit', ox + x, oz - 4.3, PI, 'chair', [ox + x, oz - 3.2], 0.55);
          PV.dressCam = { d: 1.6, h: 1.75, ly: 1.14 }; /* tête au-dessus du menu */
          lookPanel('salon', 'style');
        },
        1.1,
      );
    hc(-1.5, "S'asseoir : nouvelle coupe");
    hc(1.5, "S'asseoir : couleur et barbe");
    {
      const cl = npc(-4.5, -4.3, PI, {}, true, 0x90a4ae);
      cl.position.y = 0.55 - 0.8 * cl.userData.hs;
      cl.userData.legs.forEach(l => (l.rotation.x = -PI / 2));
      const cape = new THREE.Mesh(new THREE.ConeGeometry(0.42, 0.9, 16, 1, true), M(0x00838f, 0.8));
      cape.position.set(ox - 4.5, 0.95, oz - 4.3);
      scene.add(cape);
      const hd2 = npc(-3.6, -4.6, PI / 2 + 0.4, { top: 't' }, true, 0x00838f, 0x1b1b1b);
      const sc = new THREE.Mesh(
        gc('scis', () => new THREE.BoxGeometry(0.02, 0.02, 0.14)),
        chrome,
      );
      sc.position.set(0, -0.64, 0.08);
      hd2.userData.arms[1].add(sc);
      anim(() => {
        hd2.userData.arms[1].rotation.x = -1.4 + Math.sin(PV.t * 9) * 0.12;
        hd2.userData.arms[0].rotation.x = -1.1 + Math.sin(PV.t * 2) * 0.1;
      });
    }
    {
      const b2 = npc(0, -3.6, PI * 0.85, { top: 'long' }, false, 0x37474f, 0x1b1b1b);
      anim(() => {
        b2.userData.arms[1].rotation.x = -0.9 + Math.sin(PV.t * 3) * 0.3;
      });
    }
    for (const x of [4.5, 6.2]) {
      f(1.2, 0.9, 0.7, 0x263238, x, -5.6);
      const bw = new THREE.Mesh(
        gc('bowl', () => new THREE.SphereGeometry(0.3, 16, 8, 0, PI * 2, PI / 2, PI / 2)),
        M(0x111111, 0.3),
      );
      bw.position.set(ox + x, 1.15, oz - 5.6);
      scene.add(bw);
      f(0.6, 0.5, 0.7, 0x111111, x, -4.4, 0.2);
    }
    spot(
      5.3,
      -3.6,
      'Lavage de cheveux (2 $)',
      () => {
        if (PV.money < 2) return toast('Il te faut 2 $.');
        PV.money -= 2;
        hud();
        kaching();
        setPose('sit', ox + 4.5, oz - 4.4, PI, 'chair', [ox + 4.5, oz - 3.4], 0.5);
        sizzle();
        toast('Ahhh… un bon shampoing!');
      },
      1.1,
    );
    for (let k = 0; k < 3; k++) {
      const dr = new THREE.Mesh(
        gc('dryer', () => new THREE.SphereGeometry(0.32, 16, 10, 0, PI * 2, 0, PI * 0.6)),
        M(0xf06292, 0.4),
      );
      dr.position.set(ox + 6.8, 1.45, oz - 0.5 + k * 1.4);
      dr.rotation.z = 0.5;
      scene.add(dr);
      f(0.12, 1.2, 0.12, 0xbdbdbd, 7.3, -0.5 + k * 1.4, 0, false);
      seat(6.9, -0.5 + k * 1.4, -PI / 2, 0.5, [5.9, -0.5 + k * 1.4], "S'asseoir sous le séchoir");
    }
    {
      const w1 = npc(6.9, 0.9, -PI / 2, { top: 'long' }, true, 0xba68c8);
      w1.position.y = 0.5 - 0.8 * w1.userData.hs;
      w1.userData.legs.forEach(l => (l.rotation.x = -PI / 2));
    }
    for (let k = 0; k < 3; k++) f(0.9, 0.45, 0.7, 0xd81b60, -7.3, 1 + k * 1.1);
    for (const z of [1, 3.2]) {
      const wt = npc(-7.2, z, PI / 2, {}, z > 2, 0x5c6bc0);
      wt.position.y = 0.45 - 0.8 * wt.userData.hs;
      wt.userData.legs.forEach(l => (l.rotation.x = -PI / 2));
    }
    f(0.8, 0.45, 0.8, 0x8d6e63, -6.6, 2.1);
    f(0.4, 0.03, 0.3, 0xffffff, -6.6, 2.1, 0.46, false);
    f(3, 2, 0.3, 0xffffff, -5, 5.6 - 0.2);
    for (let k = 0; k < 12; k++) {
      const bt = new THREE.Mesh(
        gc('prod', () => new THREE.CylinderGeometry(0.06, 0.06, 0.25, 10)),
        M([0xf06292, 0x4fc3f7, 0xffd54f, 0x81c784][k % 4], 0.3),
      );
      bt.position.set(ox - 6.2 + (k % 6) * 0.48, 0.8 + Math.floor(k / 6) * 0.6, oz + 5.2);
      scene.add(bt);
    }
    f(1.8, 1, 0.6, 0xffffff, 4.5, 3.6);
    npc(4.5, 4.5, PI, { top: 't' }, false, 0x00838f, 0x1b1b1b);
    spot(4.5, 2.6, 'Comptoir : produits capillaires', () => openMenu('salonp'), 1.2);
  }
}

export function init() {
  try {
    const sv = JSON.parse(localStorage.getItem('pv_look') || 'null');
    if (sv) Object.assign(plook, sv);
  } catch (e) {}
}
