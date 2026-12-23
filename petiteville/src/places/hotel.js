import * as THREE from 'three';
import { PV } from '../core/state.js';
import { noise, tone } from '../audio.js';
import { walkAnim } from '../characters.js';
import { PI, scene } from '../core/engine.js';
import { M, blob, box, checker, colliders, emit, label } from '../core/textures.js';
import { songMenu } from '../music.js';
import { ROOF } from './beach.js';
import { shell } from './buildings.js';
import { bathKit, bathTiles, crShower, crSink, crSuiteBath, crToilet } from './bathroom.js';
import { panel } from './casino.js';
import { B } from './city.js';
import { fade, setIndoor } from './doors.js';
import { hold, setFx } from '../player/eat.js';
import { setPose, standUp } from '../player/player.js';
import { hud, toast } from '../ui/hud.js';
import { closeMenu } from '../ui/menus.js';

/* ---------- HÔTEL : étages et chambres ---------- */
export const HOTEL = { lobby: -1, floors: [] };
export function hotelGo(i, x, z, yaw) {
  fade(() => {
    standUp();
    PV.roof = false;
    PV.inside = i;
    setIndoor(true);
    PV.player.position.set(B[i].ox + x, 0, z);
    PV.face = yaw;
    PV.camYaw = yaw;
    hud();
  });
}
export function hotelLift() {
  panel(
    "Ascenseur de l'hôtel",
    '<div class="gbtns">' +
      [
        ['h', "Hall d'entrée"],
        ['1', '1er étage · chambres 101-104'],
        ['2', '2e étage · chambres 201-204'],
        ['3', '3e étage · 2 suites de luxe'],
        ['r', 'Toit-terrasse · piscine'],
      ]
        .map(([k, n]) => `<button data-a="${k}"><b>${n}</b></button>`)
        .join('') +
      '</div>',
    a => {
      closeMenu();
      tone(988, 0.15, 0, 'sine', 0.1);
      tone(784, 0.3, 0.18, 'sine', 0.1);
      if (a === 'h') hotelGo(HOTEL.lobby, 7, -5, 0);
      else if (a === 'r')
        fade(() => {
          standUp();
          PV.inside = -1;
          setIndoor(false);
          PV.roof = true;
          PV.player.position.set(52.4, ROOF.y, 25.1);
          PV.face = 0;
          PV.camYaw = 0;
          hud();
          toast('Bienvenue au party sur le toit!');
        });
      else {
        const fi = HOTEL.floors[+a - 1];
        hotelGo(fi, 0, B[fi].D / 2 - 2, PI);
        toast((a === '1' ? '1er' : a + 'e') + ' étage');
      }
    },
  );
}
export function hTv(S, x, z, ry, w = 1.3, h = 0.75) {
  const m = new THREE.MeshStandardMaterial({ color: 0x050505, roughness: 0.3 });
  const sc = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m);
  sc.position.set(S.ox + x, 0, S.oz + z);
  sc.rotation.y = ry;
  scene.add(sc);
  return { tv: m, mesh: sc };
}
export function buildHotelFloors() {
  HOTEL.lobby = B.findIndex(b => b.k === 'hotel');
  const pal = [
    { car: ['#8e2430', '#7a1e29'], wall: 0xf3e5d0 },
    { car: ['#1f4e79', '#1a4268'], wall: 0xe8eef5 },
    { car: ['#b8860b', '#a4770a'], wall: 0xfaf3e0 },
  ];
  for (let fl = 1; fl <= 3; fl++) {
    const P = pal[fl - 1],
      i = B.length;
    B.push({ n: 'Hôtel · ' + (fl === 1 ? '1er' : fl + 'e') + ' étage', k: 'hotelfl', base: HOTEL.lobby });
    HOTEL.floors.push(i);
    if (fl === 3) {
      buildSuites(i, P);
      continue;
    }
    const S = shell(i, 30, 18, P.wall, checker('#d7ccc8', '#cfc3bd'), 3);
    const { f, spot, seat, npc, anim } = S,
      ox = S.ox,
      oz = S.oz;
    B[i].exitZ = 99;
    f(30, 0.01, 6.6, 0, 0, 5.3, 0.002, false, { mat: checker(P.car[0], P.car[1]), ts: 2, shadow: false });
    f(2.6, 3, 0.4, 0xb0bec5, 0, 8.9, 0, true);
    f(1, 2.3, 0.05, 0x90a4ae, -0.52, 8.68, 0, false);
    f(1, 2.3, 0.05, 0x90a4ae, 0.52, 8.68, 0, false);
    {
      const l = label('ASCENSEUR · ' + (fl === 1 ? '1ER' : fl + 'E') + ' ÉTAGE', '#263238', '#f2c27b', 3.6, 0.45);
      l.position.set(ox, 2.65, oz + 8.66);
      l.rotation.y = PI;
    }
    spot(0, 7.2, "Prendre l'ascenseur", hotelLift, 1.3);
    for (const x of [-13.8, 13.8]) {
      f(0.8, 0.6, 0.8, 0xd4af37, x, 8, 0, true);
      const pl = new THREE.Mesh(blob(0.6), M(0x3f7a33, 0.9));
      pl.position.set(ox + x, 1.1, oz + 8);
      scene.add(pl);
    }
    f(1, 1.4, 0.8, 0xcfd8dc, -6, 8.4, 0, true);
    spot(
      -6,
      7.2,
      'Machine à glace',
      () => {
        noise(0.6, 2500, 0.15);
        toast('Clac clac… un seau de glaçons!');
      },
      1,
    );
    for (let r = 0; r < 4; r++) {
      const cx = -11.25 + r * 7.5,
        num = fl * 100 + r + 1;
      if (r > 0) f(0.2, 3, 11, P.wall, cx - 3.75, -3.5, 0, true);
      const dx = cx - 2;
      f(dx - 0.7 - (cx - 3.75), 3, 0.2, P.wall, (cx - 3.75 + dx - 0.7) / 2, 2, 0, true);
      f(cx + 3.75 - (dx + 0.7), 3, 0.2, P.wall, (dx + 0.7 + cx + 3.75) / 2, 2, 0, true);
      f(1.4, 0.6, 0.2, P.wall, dx, 2, 2.4, false);
      {
        const l = label('CHAMBRE ' + num, '#3e2723', '#f2c27b', 2.4, 0.42);
        l.position.set(ox + cx + 1.4, 2.3, oz + 2.12);
      }
      f(7.3, 0.01, 10.8, 0, cx, -3.5, 0.002, false, {
        mat: M([0xd7ccc8, 0xbcaaa4, 0xcfd8dc, 0xe0d6c8][r], 0.95),
        shadow: false,
      });
      const bx = cx + 1,
        bc = [0x5c6bc0, 0x26a69a, 0xef5350, 0x8d6e63][r];
      f(2.4, 0.4, 2.7, 0x6d4c41, bx, -7.4, 0, true);
      f(2.2, 0.25, 2.5, 0xffffff, bx, -7.4, 0.4, false);
      f(2.25, 0.08, 1.7, bc, bx, -6.9, 0.65, false);
      for (const s of [-0.55, 0.55]) f(0.8, 0.16, 0.45, 0xffffff, bx + s, -8.35, 0.65, false);
      f(2.6, 1.3, 0.15, 0x5d4037, bx, -8.85, 0, false);
      for (const s of [-1.6, 1.6]) {
        f(0.5, 0.55, 0.5, 0x6d4c41, bx + s, -8.5, 0, true);
        const lp = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.16, 0.25, 12), emit(0xfff3c4));
        lp.position.set(ox + bx + s, 0.75, oz - 8.5);
        scene.add(lp);
      }
      {
        const w = new THREE.Mesh(new THREE.PlaneGeometry(2, 1), new THREE.MeshBasicMaterial({ color: 0x81d4fa }));
        w.position.set(ox + bx, 2.05, oz - 8.88);
        scene.add(w);
        f(2.2, 0.08, 0.1, 0xffffff, bx, -8.88, 1.5, false);
        f(2.2, 0.08, 0.1, 0xffffff, bx, -8.88, 2.55, false);
      }
      spot(
        bx + 0.8,
        -5.5,
        'Dormir dans le lit',
        () =>
          fade(() => {
            setPose('lie', ox + bx, oz - 6.25, 0, 'sleep', [ox + bx + 0.8, oz - 5.3], 0.66);
            setFx(1.25, 30, 'Bien reposé');
            toast('Zzz… une bonne nuit dans la chambre ' + num + '!');
          }),
        1,
      );
      f(1.6, 0.6, 0.45, 0x3e2723, bx, -3.4, 0, true);
      f(1.4, 0.85, 0.06, 0x111111, bx, -3.6, 0.62, false);
      const TV = hTv(S, bx, -3.65, PI);
      TV.mesh.position.y = 1.05;
      spot(
        bx - 0.8,
        -5.5,
        'Regarder la télé',
        () => {
          setPose('sit', ox + bx - 0.4, oz - 6.15, 0, 'tv', [ox + bx - 0.8, oz - 5.2], 0.66);
          PV.tvOn = TV;
        },
        1,
      );
      /* salle de bain */
      f(0.15, 2.6, 3.2, 0xffffff, cx - 1.4, -7.4, 0, true);
      f(0.95, 2.6, 0.15, 0xffffff, cx - 3.27, -5.8, 0, true);
      /* tapis minces (dessus à 1,2 cm) et carrelage au-dessus : plus de scintillement (z-fighting) */
      /* même équipement que la suite du navire : douche vitrée, toilette, lavabo-miroir, faïence */
      const K = bathKit(i, ox, oz, f, spot, anim);
      bathTiles(
        K,
        cx - 3.62,
        cx - 1.48,
        -8.92,
        -5.88,
        [
          [cx - 3.63, -8.9, cx - 3.63, -5.9],
          [cx - 3.62, -8.93, cx - 1.48, -8.93],
          [cx - 1.48, -8.9, cx - 1.48, -5.9],
        ],
        0.04,
      );
      crShower(K, cx - 3.1, -8.4, 0);
      crToilet(K, cx - 1.95, -8.6, 0);
      crSink(K, cx - 3.35, -6.55, PI / 2, 0.8);
      f(0.9, 0.45, 0.9, bc, cx + 2.7, -0.4, 0, false);
      f(0.9, 0.8, 0.2, bc, cx + 2.7, 0.05, 0.45, false);
      seat(cx + 2.7, -0.4, PI, 0.45, [cx + 2.7, -1.5], 'Fauteuil');
      f(0.6, 0.5, 0.6, 0x6d4c41, cx + 1.5, -0.4, 0, true);
    }
    if (fl === 1) {
      const m = npc(0, 4.5, PI / 2, { top: 'long' }, true, 0x37474f, 0x263238);
      const cart = box(0.9, 0.9, 0.6, 0x90a4ae, 0, 0, 0, { shadow: false });
      const tw = box(0.7, 0.25, 0.4, 0xffffff, 0, 0, 0, { shadow: false });
      anim(() => {
        const u = Math.sin(PV.t * 0.12),
          x = u * 11;
        m.position.set(ox + x, 0, oz + 4.5);
        m.rotation.y = Math.cos(PV.t * 0.12) > 0 ? PI / 2 : -PI / 2;
        walkAnim(m, PV.t * 6, 0.4);
        const dir = Math.cos(PV.t * 0.12) > 0 ? 1 : -1;
        cart.position.set(ox + x + dir * 0.9, 0.45, oz + 4.5);
        tw.position.set(ox + x + dir * 0.9, 1.02, oz + 4.5);
      });
    } else npc(9, 4, 0, { top: 'jacket' }, false, 0x8e2430, 0x1b1b1b);
  }
}
/* 3e étage : deux suites immenses */
export function buildSuites(i, P) {
  const S = shell(i, 40, 26, P.wall, checker('#efe6d8', '#e3d6c2'), 3.4);
  const { f, spot, seat, npc, anim } = S,
    ox = S.ox,
    oz = S.oz;
  B[i].exitZ = 99;
  f(40, 0.01, 6, 0, 0, 10, 0.002, false, { mat: checker(P.car[0], P.car[1]), ts: 2, shadow: false });
  f(2.6, 3.2, 0.4, 0xd4af37, 0, 12.9, 0, true);
  f(1, 2.4, 0.05, 0xb8860b, -0.52, 12.68, 0, false);
  f(1, 2.4, 0.05, 0xb8860b, 0.52, 12.68, 0, false);
  {
    const l = label('ASCENSEUR · ÉTAGE DES SUITES', '#3e2723', '#f2c27b', 4.2, 0.45);
    l.position.set(ox, 2.85, oz + 12.66);
    l.rotation.y = PI;
  }
  spot(0, 11, "Prendre l'ascenseur", hotelLift, 1.3);
  for (const x of [-18.6, 18.6, -5, 5]) {
    f(0.8, 0.6, 0.8, 0xd4af37, x, 12, 0, true);
    const pl = new THREE.Mesh(blob(0.6), M(0x3f7a33, 0.9));
    pl.position.set(ox + x, 1.1, oz + 12);
    scene.add(pl);
  }
  f(0.3, 3.4, 20, P.wall, 0, -3, 0, true);
  for (const sgn of [-1, 1]) {
    const cx = sgn * 10,
      dx = cx,
      name = sgn < 0 ? 'SUITE ROYALE 301' : 'SUITE PRÉSIDENTIELLE 302',
      bc = sgn < 0 ? 0x8e24aa : 0x1565c0;
    /* mur du corridor avec porte double */
    f(9.1, 3.4, 0.3, P.wall, cx - 5.45, 7, 0, true);
    f(9.1, 3.4, 0.3, P.wall, cx + 5.45, 7, 0, true);
    f(1.8, 0.8, 0.3, P.wall, cx, 7, 2.6, false);
    {
      const l = label(name, '#3e2723', '#f2c27b', 4.4, 0.5);
      l.position.set(ox + cx, 3.05, oz + 7.17);
    }
    f(19.6, 0.01, 19.6, 0, cx, -3, 0.002, false, {
      mat: checker(sgn < 0 ? '#f3e5f5' : '#e3f2fd', sgn < 0 ? '#ead6ee' : '#d4e8fa'),
      ts: 2,
      shadow: false,
    });
    /* grande baie vitrée au fond */
    {
      const w = new THREE.Mesh(new THREE.PlaneGeometry(18, 2.4), new THREE.MeshBasicMaterial({ color: 0x4fc3f7 }));
      w.position.set(ox + cx, 1.8, oz - 12.83);
      scene.add(w);
      for (let k = 0; k <= 6; k++) f(0.1, 2.4, 0.1, 0xffffff, cx - 9 + k * 3, -12.8, 0.6, false);
      f(18, 0.1, 0.1, 0xffffff, cx, -12.8, 3, false);
      f(18, 0.1, 0.1, 0xffffff, cx, -12.8, 0.6, false);
    }
    /* lustre */
    {
      const ch = new THREE.Group();
      for (let k = 0; k < 10; k++) {
        const c = new THREE.Mesh(new THREE.OctahedronGeometry(0.1), emit(0xfff8e1));
        const a = (k / 10) * 6.28;
        c.position.set(Math.cos(a) * 0.7, -0.2 - (k % 2) * 0.25, Math.sin(a) * 0.7);
        ch.add(c);
      }
      const rg = new THREE.Mesh(new THREE.TorusGeometry(0.7, 0.04, 8, 24), M(0xd4af37, 0.2, 1));
      rg.rotation.x = PI / 2;
      ch.add(rg);
      ch.position.set(ox + cx, 3.2, oz - 3);
      scene.add(ch);
      anim(() => (ch.rotation.y += 0.004));
    }
    /* chambre : lit king */
    const bx = cx - 5;
    f(3.4, 0.45, 3.2, 0x4e342e, bx, -10.6, 0, true);
    f(3.2, 0.3, 3, 0xffffff, bx, -10.6, 0.45, false);
    f(3.25, 0.1, 2, bc, bx, -10, 0.75, false);
    for (const s of [-0.8, 0, 0.8]) f(0.85, 0.2, 0.5, 0xffffff, bx + s, -11.75, 0.75, false);
    f(3.8, 1.6, 0.2, 0x3e2723, bx, -12.3, 0, false);
    for (const s of [-2.2, 2.2]) {
      f(0.6, 0.6, 0.6, 0x4e342e, bx + s, -11.7, 0, true);
      const lp = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.2, 0.3, 12), emit(0xfff3c4));
      lp.position.set(ox + bx + s, 0.8, oz - 11.7);
      scene.add(lp);
    }
    spot(
      bx + 1,
      -8.4,
      'Dormir dans le lit king',
      () =>
        fade(() => {
          setPose('lie', ox + bx, oz - 9.9, 0, 'sleep', [ox + bx + 1, oz - 8.2], 0.76);
          setFx(1.35, 40, 'Repos de luxe');
          toast('Zzz… une nuit de rêve dans la ' + name.toLowerCase() + '!');
        }),
      1.1,
    );
    /* salon : sofa + grande télé */
    const tx = cx + 4.5;
    f(4.6, 2.6, 0.2, 0x212121, tx, -12.6, 0.5, false);
    const TV = hTv(S, tx, -12.48, 0, 4.2, 2.3);
    TV.mesh.position.y = 1.8;
    f(4.2, 0.5, 1.2, 0xeceff1, tx, -5.8, 0, false);
    f(4.2, 0.9, 0.35, 0xeceff1, tx, -5.25, 0.5, false);
    for (const s of [-2.25, 2.25]) f(0.35, 0.75, 1.2, 0xeceff1, tx + s, -5.8, 0, true);
    for (const s of [-1.2, 0, 1.2]) f(0.9, 0.2, 0.9, bc, tx + s, -5.9, 0.5, false);
    f(1.8, 0.4, 0.9, 0x6d4c41, tx, -8, 0, true);
    spot(
      tx,
      -7,
      'Regarder la grande télé',
      () => {
        setPose('sit', ox + tx, oz - 5.9, PI, 'tv', [ox + tx, oz - 7.1], 0.6);
        PV.tvOn = TV;
      },
      1.1,
    );
    for (const s of [-1.4, 1.4]) seat(tx + s, -5.9, PI, 0.6, [tx + s, -7.1], 'Sofa');
    /* spa */
    const spx = cx + 5,
      spz = 1.2;
    {
      const rim = new THREE.Mesh(
        new THREE.CylinderGeometry(2, 2.1, 0.7, 32, 1, true),
        new THREE.MeshStandardMaterial({ color: 0xfafafa, roughness: 0.3, side: THREE.DoubleSide }),
      );
      rim.position.set(ox + spx, 0.35, oz + spz);
      scene.add(rim);
      const rt = new THREE.Mesh(new THREE.RingGeometry(1.85, 2.02, 32), M(0xfafafa, 0.3));
      rt.rotation.x = -PI / 2;
      rt.position.set(ox + spx, 0.701, oz + spz);
      scene.add(rt);
      const fl2 = new THREE.Mesh(new THREE.CircleGeometry(1.95, 32), M(0x80deea, 0.3));
      fl2.rotation.x = -PI / 2;
      fl2.position.set(ox + spx, 0.04, oz + spz);
      scene.add(fl2);
      const wt = new THREE.Mesh(
        new THREE.CircleGeometry(1.85, 32),
        new THREE.MeshStandardMaterial({
          color: 0x4dd0e1,
          emissive: 0x00838f,
          emissiveIntensity: 0.35,
          roughness: 0.05,
          transparent: true,
          opacity: 0.85,
        }),
      );
      wt.rotation.x = -PI / 2;
      wt.position.set(ox + spx, 0.62, oz + spz);
      scene.add(wt);
      colliders.push({ x0: ox + spx - 2, x1: ox + spx + 2, z0: oz + spz - 2, z1: oz + spz + 2, h: 0.7 });
      const bub = [];
      for (let k = 0; k < 26; k++) {
        const b = new THREE.Mesh(new THREE.SphereGeometry(0.06, 6, 5), M(0xffffff, 0.2));
        scene.add(b);
        bub.push(b);
      }
      anim(() => {
        wt.position.y = 0.62 + Math.sin(PV.t * 6) * 0.01;
        bub.forEach((b, k) => {
          const u = (PV.t * 0.7 + k * 0.13) % 1,
            a = k * 2.4;
          b.position.set(ox + spx + Math.cos(a) * 1.5 * u, 0.6 + u * 0.15, oz + spz + Math.sin(a) * 1.5 * u);
        });
      });
      const lb = label('SPA PRIVÉ', '#00838f', '#ffffff', 1.8, 0.4);
      lb.position.set(ox + spx, 1.3, oz + spz + 2.15);
      for (const [a, lab] of [
        [PI / 2, 'côté droit'],
        [-PI / 2, 'côté gauche'],
        [0, 'côté avant'],
      ]) {
        const sx = spx + Math.sin(a) * 1.25,
          sz = spz + Math.cos(a) * 1.25,
          ex = spx + Math.sin(a) * 2.7,
          ez = spz + Math.cos(a) * 2.7;
        spot(
          ex,
          ez,
          'Entrer dans le spa',
          () => {
            setPose('sit', ox + sx, oz + sz, a + PI, 'spa', [ox + ex, oz + ez], 0.25);
            setFx(1.2, 40, 'Détendu');
            toast('Les bulles chaudes… le grand luxe!');
            noise(2, 500, 0.2);
          },
          1,
        );
      }
    }
    anim(() => {
      if (PV.pose && PV.pose.extra === 'spa') {
        const A = PV.player.userData.arms;
        A[0].rotation.x = -0.3;
        A[0].rotation.z = -0.9;
        A[1].rotation.z = 0.9;
        if (Math.random() < 0.01) noise(1.5, 500, 0.12);
      }
    });
    /* salle de bain avec douche, toilette, bain */
    f(5.6, 2.8, 0.2, 0xffffff, cx - 7.3, 0.8, 0, true);
    f(0.2, 2.8, 1.4, 0xffffff, cx - 4.4, 1.5, 0, true);
    f(0.2, 2.8, 2.6, 0xffffff, cx - 4.4, 5.5, 0, true);
    {
      const K = bathKit(i, ox, oz, f, spot, anim);
      bathTiles(
        K,
        cx - 9.8,
        cx - 4.5,
        0.9,
        6.9,
        [
          [cx - 9.79, 0.95, cx - 9.79, 6.85],
          [cx - 9.75, 6.89, cx - 4.55, 6.89],
          [cx - 4.51, 0.95, cx - 4.51, 2.2],
          [cx - 4.51, 4.2, cx - 4.51, 6.85],
        ],
        0.03,
      );
      crShower(K, cx - 9.2, 6.3, PI);
      crToilet(K, cx - 7.6, 6.55, PI);
      crSuiteBath(K, cx - 9.2, 3.4, -1);
      crSink(K, cx - 5.4, 6.6, PI, 1.6);
    }
    /* salle à manger + piano */
    f(2.4, 0.08, 1.2, 0x5d4037, cx - 3, -3, 0.75, true);
    f(0.15, 0.75, 0.15, 0x3e2723, cx - 3, -3, 0, false);
    for (const [sx, sz, r] of [
      [-1.5, 0, PI / 2],
      [1.5, 0, -PI / 2],
      [-0.6, -1, 0],
      [0.6, -1, 0],
      [-0.6, 1, PI],
      [0.6, 1, PI],
    ]) {
      f(0.45, 0.45, 0.45, 0x8d6e63, cx - 3 + sx, -3 + sz, 0, false);
      seat(cx - 3 + sx, -3 + sz, r, 0.45, [cx - 3 + sx * 1.6, -3 + sz * 1.8], "S'asseoir à table");
    }
    {
      const fr = new THREE.Mesh(new THREE.SphereGeometry(0.25, 12, 10), M(0xef5350, 0.5));
      fr.position.set(ox + cx - 3, 0.95, oz - 3);
      scene.add(fr);
    }
    f(1.6, 1, 2, 0x111111, cx - 7.6, -5.2, 0, true);
    {
      const lid = box(1.6, 0.06, 2, 0x111111, ox + cx - 7.6, 1.4, oz - 5.6, { shadow: false });
      lid.rotation.x = -0.5;
      f(1.5, 0.05, 0.25, 0xffffff, cx - 7.6, -4.1, 0.95, false);
    }
    f(0.9, 0.45, 0.4, 0x111111, cx - 7.6, -3.5, 0, false);
    spot(
      cx - 7.6,
      -2.9,
      'Jouer du piano à queue',
      () => {
        setPose('sit', ox + cx - 7.6, oz - 3.5, PI, 'piano', [ox + cx - 7.6, oz - 2.6]);
        PV.pose.inst = 'piano';
        songMenu('piano');
      },
      1,
    );
    /* bar */
    f(0.8, 1.1, 3.2, 0x3e2723, cx + 9, -1, 0, true);
    f(1, 0.06, 3.4, 0xd4af37, cx + 9, -1, 1.1, false);
    for (let k = 0; k < 6; k++)
      f(0.12, 0.35, 0.12, [0x2e7d32, 0xc62828, 0xfdd835][k % 3], cx + 9.6, -2.2 + k * 0.45, 1.2, false);
    for (const z of [-2, -0.6]) {
      f(0.4, 0.75, 0.4, 0xd4af37, cx + 7.9, z, 0, false);
      seat(cx + 7.9, z, PI / 2, 0.75, [cx + 7, z], 'Tabouret du bar');
    }
    spot(
      cx + 7.6,
      0.6,
      'Commander au minibar',
      () =>
        panel(
          'Minibar de la suite',
          '<div class="gbtns">' +
            [
              ['soda', 'Boisson gazeuse'],
              ['jus', "Jus d'orange frais"],
              ['laitchoco', 'Lait au chocolat'],
              ['choco', 'Chocolat fin'],
              ['grapes', 'Raisins'],
            ]
              .map(([k2, n]) => `<button data-a="${k2}"><b>${n}</b> · gratuit</button>`)
              .join('') +
            '</div>',
          a => {
            closeMenu();
            hold(a);
            toast("Offert par l'hôtel!");
          },
        ),
      1,
    );
    /* plantes */
    for (const [x, z] of [
      [cx - 9.2, -12],
      [cx + 9.2, -12],
      [cx + 9.2, 5.8],
    ]) {
      f(0.7, 0.6, 0.7, 0xd4af37, x, z, 0, true);
      const pl = new THREE.Mesh(blob(0.7), M(0x3f7a33, 0.9));
      pl.position.set(ox + x, 1.2, oz + z);
      scene.add(pl);
    }
  }
  npc(-12, 10.5, 0, { uniform: 'waiter' }, true);
  npc(12, 10.5, 0, { top: 'jacket' }, false, 0x3e2723, 0x1b1b1b);
}

export function init() {
  /* rien à préparer : les salles de bain utilisent le modèle partagé (bathroom.js) */
}
