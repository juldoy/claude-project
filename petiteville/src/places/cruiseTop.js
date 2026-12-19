import * as THREE from 'three';
import { PV } from '../core/state.js';
import { noise, tone } from '../audio.js';
import { PI, scene } from '../core/engine.js';
import { M, T, TM, emit, label, tex } from '../core/textures.js';
import { panel } from './casino.js';
import { CRUISE, cruiseScreenMat, nextCruiseVideo, shipHorn } from './cruise.js';
import { crDeck, crMenu, crSitNpc } from './cruiseDecks.js';
import { setPose, standUp } from '../player/player.js';
import { splash } from '../player/swim.js';
import { toast } from '../ui/hud.js';
import { closeMenu } from '../ui/menus.js';

/* ---------- ÉTOILE BORÉALE : pont 4, le pont soleil (à ciel ouvert) ----------
   2 piscines + jacuzzi, glissade, écran géant, bar de piscine, simulateur de surf, mini-putt,
   passerelle de commandement à la proue. */
export const CR_TOP = {
  pools: [],
  slide: null,
  board: null,
  wheel: null,
  radar: null,
  putt: null,
  puttTot: 0,
  ball: null,
  mill: null,
  wave: null,
};
export const CR_HOLES = [
  { tee: [-19, 15], cup: [-5, 16], mid: [-12, 13.5] },
  { tee: [-5, 24], cup: [-19, 22], mid: [-12, 26.5] },
  { tee: [-19, 34], cup: [-5, 30], mid: [-12, 32] },
];
export function crInPool(x, z) {
  return CR_TOP.pools.find(p => x > p.x0 && x < p.x1 && z > p.z0 && z < p.z1);
}
export function crSlide() {
  const S = CR_TOP.slide,
    p0 = S.curve.getPointAt(0);
  setPose('stand', p0.x, p0.z, 0, 'cslide', [S.ox + 11, -21], p0.y);
  PV.pose.cam = true;
  PV.CAMFN = () => {
    const k = Math.min(1, PV.pose ? PV.pose.t / 5 : 1),
      p = S.curve.getPointAt(k),
      tg = S.curve.getTangentAt(k);
    return {
      p: new THREE.Vector3(p.x - tg.x * 4, p.y + 2.4, p.z - tg.z * 4),
      l: new THREE.Vector3(p.x + tg.x * 2, p.y, p.z + tg.z * 2),
    };
  };
  noise(0.4, 1200, 0.1);
  toast('Wiiiiii!');
}
export function crSurf() {
  const ox = CR_TOP.ox;
  setPose('stand', ox + 13, 12, PI, 'csurf', [ox + 13, 21.4], 0.7);
  toast('Garde ton équilibre sur la vague!');
}
export function crPutt(n) {
  const H = CR_HOLES[n],
    ox = CR_TOP.ox;
  setPose('stand', ox + H.tee[0], H.tee[1], Math.atan2(H.mid[0] - H.tee[0], H.mid[1] - H.tee[1]), 'cputt', [
    ox + H.tee[0],
    H.tee[1] + 1.2,
  ]);
  CR_TOP.putt = { n, strokes: 1 + Math.floor(Math.random() * 3), t0: PV.t };
  noise(0.06, 1800, 0.2);
}
export function crBridgeMenu(k) {
  if (k === 'radar')
    return panel(
      'Radar de navigation',
      '<p>3 bateaux · 3 îles · Party Island à 2 milles · une baleine à tribord!</p><div class="gbtns"><button data-a="ok"><b>Fermer</b></button></div>',
      () => closeMenu(),
    );
  const A = [
    'Mesdames et messieurs, la piscine est ouverte!',
    'Spectacle du Cirque des Mers dans 10 minutes, salle Aurora!',
    'Le souper est servi au Grand Saint-Laurent!',
    'Ici votre capitaine : la mer est calme, bonne croisière!',
  ];
  panel(
    'Annonce au micro',
    '<div class="gbtns">' + A.map((a, j) => `<button data-a="${j}"><b>${a}</b></button>`).join('') + '</div>',
    a => {
      closeMenu();
      if (!A[+a]) return;
      tone(784, 0.3, 0, 'sine', 0.1);
      tone(659, 0.3, 0.3, 'sine', 0.1);
      tone(523, 0.5, 0.6, 'sine', 0.1);
      toast('📢 ' + A[+a]);
    },
  );
}
export function buildCruiseTop() {
  const W = 44,
    D = 100,
    S = crDeck(3, W, D, 0xffffff, TM(T.wood(0xb08350), 'crteak'), 1.1, 9000); /* isolé : rien d'autre autour */
  const { f, spot, seat, npc, anim, ox, oz } = S;
  CRUISE.top = CRUISE.decks[3];
  CR_TOP.ox = ox;
  /* la mer loin en bas, la coque et les pare-vent vitrés */
  const sea = new THREE.Mesh(new THREE.PlaneGeometry(700, 700), M(0x1d6fa5, 0.3));
  sea.rotation.x = -PI / 2;
  sea.position.set(ox, -14, oz);
  sea.visible = false;
  scene.add(sea);
  CRUISE.sea = sea;
  for (const s of [-1, 1]) {
    f(0.4, 14, D + 0.6, 0xf5f5f5, s * (W / 2 + 0.5), 0, -14, false, { shadow: false });
    f(0.05, 1.2, D, 0, s * (W / 2 + 0.1), 0, 1.1, false, { mat: CRUISE.glass, shadow: false });
  }
  f(W + 1.4, 14, 0.4, 0xf5f5f5, 0, -D / 2 - 0.5, -14, false, { shadow: false });
  f(W + 1.4, 14, 0.4, 0xf5f5f5, 0, D / 2 + 0.5, -14, false, { shadow: false });
  /* kiosque des ascenseurs */
  f(3.5, 3, 0.2, 0xeceff1, -2.75, 42, 0, true);
  f(3.5, 3, 0.2, 0xeceff1, 2.75, 42, 0, true);
  for (const s of [-1, 1]) f(0.2, 3, 8, 0xeceff1, s * 4.5, 46, 0, true);
  /* cheminée */
  {
    const fu = new THREE.Mesh(new THREE.CylinderGeometry(2.4, 2.8, 7, 20), M(0xc62828, 0.5));
    fu.position.set(ox + 15, 3.5, oz + 40);
    scene.add(fu);
    const ft = new THREE.Mesh(new THREE.CylinderGeometry(2.45, 2.45, 1.2, 20), M(0x111111, 0.6));
    ft.position.set(ox + 15, 7.6, oz + 40);
    scene.add(ft);
    f(5, 7, 5, 0, 15, 40, 0, true).visible = false;
  }
  /* --- passerelle de commandement (proue) --- */
  f(21, 3, 0.25, 0xfafafa, -11.5, -38, 0, true);
  f(21, 3, 0.25, 0xfafafa, 11.5, -38, 0, true);
  f(W, 1.8, 0.1, 0, 0, -49.9, 1.1, false, { mat: CRUISE.glass, shadow: false });
  f(W, 0.02, 12, 0x263238, 0, -44, 0.006, false, { shadow: false });
  {
    const l = label('PASSERELLE DE COMMANDEMENT', '#0d1b3d', '#ffffff', 5.6, 0.55);
    l.position.set(ox, 2.6, oz - 37.85);
  }
  f(30, 1, 1.2, 0x37474f, 0, -48.4, 0, true);
  for (let k = 0; k < 8; k++) {
    const sc = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 0.8), emit([0x00e676, 0x40c4ff, 0xffab00][k % 3]));
    sc.position.set(ox - 12 + k * 3.4, 1.35, oz - 48.0);
    sc.rotation.x = -0.5;
    scene.add(sc);
  }
  {
    const w = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.06, 8, 24), M(0x8d6e63, 0.5));
    w.position.set(ox, 1.35, oz - 46.6);
    scene.add(w);
    for (let k = 0; k < 4; k++) {
      const sp = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.05, 0.05), M(0x8d6e63, 0.5));
      sp.rotation.z = (k * PI) / 4;
      w.add(sp);
    }
    CR_TOP.wheel = w;
    S.f(0.2, 1.3, 0.2, 0x5d4037, 0, -46.8, 0, true);
  }
  {
    const r = new THREE.Mesh(new THREE.CircleGeometry(0.6, 24), emit(0x0a3d1f));
    r.rotation.x = -PI / 2;
    r.position.set(ox + 6, 1.02, oz - 48.4);
    scene.add(r);
    const ln = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.01, 0.04), emit(0x00e676));
    ln.geometry.translate(0.3, 0, 0);
    ln.position.set(ox + 6, 1.04, oz - 48.4);
    scene.add(ln);
    CR_TOP.radar = ln;
  }
  f(0.8, 0.5, 0.8, 0x263238, 0, -44.4, 0, true);
  const cap = npc(3.5, -45, PI, { top: 'long', hat: 'cap', beard: true }, false, 0xffffff, 0xffffff);
  void cap;
  npc(-7, -46.6, PI, { top: 'long' }, true, 0x0d1b3d, 0x0d1b3d);
  spot(0, -45.3, 'Prendre la barre du navire', () => {
    setPose('stand', ox, oz - 45.9, PI, 'barre', [ox, oz - 44]);
    PV.snap = true;
    toast('Tu tiens la barre! Cap sur Party Island.');
  });
  spot(-3, -46.8, 'Klaxon du navire', () => {
    shipHorn();
    toast('POUUUUUUT!');
  });
  spot(6, -46.9, 'Regarder le radar', () => crBridgeMenu('radar'), 1);
  spot(-6, -45.2, 'Annonce au micro', () => crBridgeMenu('micro'), 1);
  spot(-12, -48, 'Jumelles', () =>
    toast(
      [
        'Une baleine à bosse à tribord!',
        "L'île du phare à l'horizon.",
        'Des dauphins suivent le navire!',
        'On voit Party Island… ça danse là-bas!',
      ][Math.floor(Math.random() * 4)],
    ),
  );
  spot(3.5, -43.6, 'Parler au capitaine', () =>
    toast(
      [
        'Capitaine : « 4 ponts, 2 piscines, et le meilleur équipage du Saint-Laurent! »',
        'Capitaine : « Ne cours pas sur le pont, matelot! »',
        'Capitaine : « Va essayer le simulateur de surf, c’est mon préféré. »',
      ][Math.floor(Math.random() * 3)],
    ),
  );
  /* --- écran géant --- */
  f(13, 0.4, 0.5, 0x212121, 0, -35.4, 0, true);
  for (const s of [-1, 1]) f(0.4, 14.8, 0.4, 0x212121, s * 6.4, -35.4, 0, true);
  {
    const sc = new THREE.Mesh(new THREE.PlaneGeometry(12.4, 7), cruiseScreenMat());
    sc.position.set(ox, 11, oz - 35.12); /* en hauteur : la caméra de la passerelle passe dessous */
    scene.add(sc);
    f(13, 7.6, 0.2, 0x111111, 0, -35.35, 7.2, false);
  }
  spot(0, -33, "Changer de vidéo sur l'écran géant", nextCruiseVideo, 1.2);
  /* --- piscines et jacuzzi --- */
  const wm = new THREE.MeshStandardMaterial({ color: 0x29b6f6, roughness: 0.1, transparent: true, opacity: 0.85 });
  CR_TOP.wave = wm;
  for (const cx of [-10, 10]) {
    const P = { x0: cx - 6, x1: cx + 6, z0: -27, z1: -17 };
    CR_TOP.pools.push(P);
    const w = new THREE.Mesh(new THREE.PlaneGeometry(12, 10), wm);
    w.rotation.x = -PI / 2;
    w.position.set(ox + cx, 0.07, oz - 22);
    scene.add(w);
    f(12, 0.02, 10, 0x0277bd, cx, -22, 0.01, false, { shadow: false });
    for (const s of [-1, 1]) {
      f(12.6, 0.25, 0.3, 0xffffff, cx, -22 + s * 5.15, 0, false, { shadow: false });
      f(0.3, 0.25, 10, 0xffffff, cx + s * 6.15, -22, 0, false, { shadow: false });
    }
    spot(cx, -15.8, 'Plonger dans la piscine', () => {
      standUp();
      PV.player.position.set(ox + cx, -0.85, oz - 22);
      CRUISE.py = -0.85;
      splash(new THREE.Vector3(ox + cx, 0, oz - 22), true, 0.07);
      toast('Plouf! Elle est bonne!');
    });
  }
  {
    const j = new THREE.Mesh(new THREE.CylinderGeometry(1.8, 1.8, 0.6, 24), M(0xeceff1, 0.4));
    j.position.set(ox, 0.3, oz - 22);
    scene.add(j);
    const w = new THREE.Mesh(new THREE.CircleGeometry(1.6, 24), M(0x80deea, 0.1));
    w.rotation.x = -PI / 2;
    w.position.set(ox, 0.61, oz - 22);
    scene.add(w);
    S.f(3.4, 0.6, 3.4, 0, 0, -22, 0, true).visible = false;
    spot(0, -19.4, 'Jacuzzi du pont soleil', () => {
      setPose('sit', ox, oz - 22, 0, 'jacuzzi', [ox, oz - 19.4], 0.3);
      noise(1.2, 2500, 0.08);
      toast('Les bulles, le soleil, la mer… la belle vie!');
    });
  }
  /* baigneurs */
  for (const [x, z, fem] of [
    [-12, -24, true],
    [-7, -20, false],
    [9, -25, true],
  ]) {
    const p = npc(x, z, Math.random() * 6, { swim: true, bikini: true }, fem, 0xff4081, 0x1565c0);
    p.position.y = -0.75;
  }
  /* --- glissade : tour + tube en spirale qui finit dans la piscine de droite --- */
  {
    const tx = 17,
      tz = -31,
      pts = [];
    for (let k = 0; k <= 40; k++) {
      const a = k * 0.42;
      pts.push(new THREE.Vector3(ox + tx + Math.cos(a) * 3, 8.4 - k * 0.17, oz + tz + Math.sin(a) * 3));
    }
    pts.push(new THREE.Vector3(ox + 13.5, 0.9, oz - 24), new THREE.Vector3(ox + 11, 0.1, oz - 21));
    const curve = new THREE.CatmullRomCurve3(pts);
    const tube = new THREE.Mesh(
      new THREE.TubeGeometry(curve, 160, 0.6, 10, false),
      new THREE.MeshStandardMaterial({
        color: 0xffca28,
        roughness: 0.4,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.8,
      }),
    );
    tube.position.y = -0.35;
    scene.add(tube);
    f(2.4, 8.4, 2.4, 0x1e88e5, tx, tz, 0, true);
    for (let k = 0; k < 8; k++) f(1.2, 0.15, 0.6, 0xeceff1, tx - 1.8, tz + 1.4 - k * 0.4, k * 1.05, false);
    const l = label('GLISSADE', '#1e88e5', '#ffeb3b', 2.2, 0.5);
    l.position.set(ox + tx, 7.4, oz + tz + 1.22);
    CR_TOP.slide = { curve, ox };
    spot(tx - 2.2, tz + 2.6, 'Descendre la glissade', crSlide, 1.2);
  }
  /* --- transats face à l'écran --- */
  for (const x of [-15, -11, -7, 7, 11, 15]) {
    f(0.8, 0.35, 1.9, 0xffffff, x, -10, 0, true);
    const b = S.f(0.8, 0.06, 0.8, 0x1e88e5, x, -10.9, 0.5, false);
    b.rotation.x = 0.7;
  }
  seat(-11, -10, PI, 0.45, [-12.4, -10], "Transat : regarder l'écran géant", 'transat');
  seat(11, -10, PI, 0.45, [12.4, -10], "Transat : regarder l'écran géant", 'transat');
  spot(-7, -8.6, 'Se faire bronzer', () => setPose('lie', ox - 7, oz - 10, 0, 'tan', [ox - 7, oz - 8.6], 0.45));
  spot(7, -8.6, 'Se faire bronzer', () => setPose('lie', ox + 7, oz - 10, 0, 'tan', [ox + 7, oz - 8.6], 0.45));
  {
    const p = npc(-15, -10, 0, { swim: true, bikini: true }, true, 0xffeb3b, 0xffeb3b);
    p.rotation.set(-PI / 2, 0, 0);
    p.position.y = 0.5;
  }
  /* --- bar de la piscine --- */
  f(1, 1.1, 8, 0x00897b, -16, 2, 0, true);
  f(1.1, 0.06, 8.1, 0xfff8e1, -16, 2, 1.1, false);
  f(4.4, 0.15, 9.4, 0xffca28, -18, 2, 2.9, false);
  for (const z of [-2, 6]) f(0.15, 2.9, 0.15, 0x8d6e63, -16, z, 0, false);
  npc(-18, 2, PI / 2, { uniform: 'waiter' }, false);
  {
    const l = label('BAR DE LA PISCINE', '#00897b', '#ffffff', 3.6, 0.55);
    l.position.set(ox - 15.45, 2.4, oz + 2);
    l.rotation.y = PI / 2;
  }
  spot(-14.4, 2, 'Bar de la piscine', () => crMenu('Bar de la piscine', 'bar'), 1.2);
  for (const z of [-1, 5]) {
    f(0.45, 0.75, 0.45, 0x9e9e9e, -14.6, z, 0, false);
    seat(-14.6, z, -PI / 2, 0.75, [-13.4, z], 'Tabouret du bar');
  }
  crSitNpc(S, -14.6, 3, -PI / 2, { swim: true }, true, 0xff7043, 0xff7043, 0.75);
  /* --- simulateur de surf (vague continue) --- */
  {
    const wt = tex((g, Sz) => {
      g.fillStyle = '#29b6f6';
      g.fillRect(0, 0, Sz, Sz);
      g.fillStyle = 'rgba(255,255,255,.55)';
      for (let k = 0; k < 8; k++) g.fillRect(0, k * (Sz / 8), Sz, 6);
    }, 128);
    wt.repeat.set(2, 3);
    const m = new THREE.MeshStandardMaterial({ map: wt, roughness: 0.15, emissive: 0x0277bd, emissiveIntensity: 0.25 });
    const sl = new THREE.Mesh(new THREE.PlaneGeometry(12, 14), m);
    sl.rotation.x = -PI / 2 + 0.12;
    sl.position.set(ox + 13, 0.85, oz + 12);
    scene.add(sl);
    CR_TOP.surfTex = wt;
    f(12.6, 0.4, 0.3, 0xeceff1, 13, 19.2, 0, false);
    for (const s of [-1, 1]) f(0.3, 1.8, 14.4, 0xeceff1, 13 + s * 6.3, 12, 0, true);
    f(12.6, 1.8, 0.3, 0xeceff1, 13, 4.9, 0, true);
    S.f(11.8, 0.6, 13.6, 0, 13, 12, 0, true).visible = false;
    const l = label('SIMULATEUR DE SURF', '#0277bd', '#ffffff', 4, 0.6);
    l.position.set(ox + 13, 2.3, oz + 4.72);
    const bd = S.f(0.55, 0.07, 1.7, 0xffeb3b, 19.9, 21, 0, false);
    CR_TOP.board = bd;
    spot(13, 20.6, 'Simulateur de surf', crSurf, 1.3);
    crSitNpc(S, 4.6, 19, PI / 2, { swim: true }, false, 0x00897b, 0x00897b, 0.45);
    S.f(0.5, 0.45, 1.6, 0xeceff1, 4.6, 19.4, 0, true);
  }
  /* --- mini-putt (3 trous) --- */
  {
    f(19, 0.04, 26, 0x43a047, -11.5, 25, 0, false, { shadow: false });
    for (const H of CR_HOLES) {
      const c = new THREE.Mesh(new THREE.CircleGeometry(0.16, 16), M(0x111111, 0.9));
      c.rotation.x = -PI / 2;
      c.position.set(ox + H.cup[0], 0.05, oz + H.cup[1]);
      scene.add(c);
      f(0.03, 1, 0.03, 0xffffff, H.cup[0] + 0.1, H.cup[1], 0, false);
      f(0.3, 0.2, 0.01, 0xe53935, H.cup[0] + 0.25, H.cup[1], 0.8, false);
      f(0.5, 0.02, 0.5, 0x1b5e20, H.tee[0], H.tee[1], 0.04, false, { shadow: false });
    }
    for (const z of [19.5, 28.5]) f(18, 0.2, 0.2, 0x8d6e63, -11.5, z, 0, false);
    {
      const lh = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.6, 2.4, 12), M(0xe53935, 0.5));
      lh.position.set(ox - 12, 1.2, oz + 24);
      scene.add(lh);
      const lt = new THREE.Mesh(new THREE.SphereGeometry(0.3, 10, 8), emit(0xfff59d));
      lt.position.set(ox - 12, 2.55, oz + 24);
      scene.add(lt);
      S.f(1.2, 2.4, 1.2, 0, -12, 24, 0, true).visible = false;
    }
    {
      f(1.6, 2, 1.6, 0xfff8e1, -12, 35.5, 0, true);
      const mill = new THREE.Group();
      mill.position.set(ox - 12, 2.2, oz + 34.6);
      scene.add(mill);
      for (let k = 0; k < 4; k++) {
        const bl = new THREE.Mesh(new THREE.BoxGeometry(0.25, 1.8, 0.05), M(0x8d6e63, 0.7));
        bl.geometry.translate(0, 0.9, 0);
        bl.rotation.z = (k * PI) / 2;
        mill.add(bl);
      }
      CR_TOP.mill = mill;
    }
    const ball = new THREE.Mesh(new THREE.SphereGeometry(0.08, 10, 8), M(0xffffff, 0.4));
    ball.position.set(ox + CR_HOLES[0].tee[0], 0.12, oz + CR_HOLES[0].tee[1]);
    scene.add(ball);
    CR_TOP.ball = ball;
    const l = label('MINI-PUTT DU MOUSSAILLON', '#2e7d32', '#ffffff', 4.6, 0.6);
    l.position.set(ox - 11.5, 1.6, oz + 12.1);
    l.rotation.y = PI;
    CR_HOLES.forEach((H, n) => spot(H.tee[0], H.tee[1] + 1.2, 'Mini-putt : trou ' + (n + 1), () => crPutt(n), 0.9));
  }
  /* --- animations du pont soleil --- */
  anim(dt => {
    if (CR_TOP.mill) CR_TOP.mill.rotation.z += dt * 1.2;
    if (CR_TOP.radar) CR_TOP.radar.rotation.y -= dt * 2;
    if (CR_TOP.surfTex) CR_TOP.surfTex.offset.y += dt * 1.6;
    CR_TOP.wave.color.setHSL(0.55, 0.85, 0.55 + Math.sin(PV.t * 1.5) * 0.04);
    if (!PV.player) return;
    const p = PV.player.position,
      P = PV.pose,
      ex = P && P.extra;
    /* baignade dans les piscines */
    if (!P && !PV.emote) {
      const inP = crInPool(p.x - ox, p.z - oz);
      CRUISE.py += ((inP ? -0.85 : 0) - CRUISE.py) * Math.min(1, dt * 8);
      if (Math.abs(CRUISE.py) > 0.01) p.y = CRUISE.py;
      if (inP && (PV.mvx || PV.mvz) && PV.t - PV.lastSpl > 0.5) {
        PV.lastSpl = PV.t;
        noise(0.15, 1200, 0.1);
      }
    }
    if (ex === 'cslide') {
      const k = Math.min(1, P.t / 5),
        q = CR_TOP.slide.curve.getPointAt(k),
        tg = CR_TOP.slide.curve.getTangentAt(k);
      p.set(q.x, q.y - 0.3, q.z);
      PV.face = Math.atan2(tg.x, tg.z);
      PV.player.rotation.set(0, PV.face, 0);
      PV.player.userData.arms.forEach(a => (a.rotation.x = -2.8));
      if (k >= 1) {
        standUp();
        PV.player.position.y = CRUISE.py = -0.85;
        splash(new THREE.Vector3(p.x, 0, p.z), true, 0.07);
        toast('SPLASH! On recommence?');
      }
    }
    if (ex === 'csurf') {
      const b = CR_TOP.board,
        x = ox + 13 + Math.sin(P.t * 1.3) * 3.5,
        z = 12 + Math.sin(P.t * 0.8) * 2.2;
      p.set(x, 0.75 + (z - 12) * -0.12, z);
      PV.player.rotation.set(0, PI, Math.sin(P.t * 2.6) * 0.25);
      const A = PV.player.userData.arms;
      A[0].rotation.set(0, 0, -1.3 + Math.sin(P.t * 3) * 0.3);
      A[1].rotation.set(0, 0, 1.3 + Math.cos(P.t * 3) * 0.3);
      b.position.set(x, p.y - 0.05, z);
      b.rotation.set(0, 0, Math.sin(P.t * 2.6) * 0.25);
      if (P.t > 9) {
        const ok = Math.random() < 0.55;
        standUp();
        b.position.set(ox + 19.9, 0, 21);
        b.rotation.set(0, 0, 0);
        if (ok) toast('Belle vague! Tu es un pro du surf!');
        else {
          splash(new THREE.Vector3(x, 0, z), true, 0.8);
          toast('Wipeout! La vague a gagné…');
        }
      }
    }
    if (ex === 'barre') {
      CR_TOP.wheel.rotation.z = Math.sin(P.t * 0.9) * 1.2;
      const A = PV.player.userData.arms;
      A[0].rotation.x = A[1].rotation.x = -1.3;
    }
    const G = CR_TOP.putt;
    if (G) {
      const H = CR_HOLES[G.n],
        k = Math.min(1, (PV.t - G.t0) / (1.3 * G.strokes)),
        st = Math.min(G.strokes - 1, Math.floor(k * G.strokes)),
        a = (k * G.strokes - st) ** 0.6,
        s0 = st / G.strokes,
        s1 = (st + 1) / G.strokes,
        pos = u =>
          u < 0.5
            ? [H.tee[0] + (H.mid[0] - H.tee[0]) * u * 2, H.tee[1] + (H.mid[1] - H.tee[1]) * u * 2]
            : [H.mid[0] + (H.cup[0] - H.mid[0]) * (u - 0.5) * 2, H.mid[1] + (H.cup[1] - H.mid[1]) * (u - 0.5) * 2],
        [bx, bz] = pos(s0 + (s1 - s0) * a);
      CR_TOP.ball.position.set(ox + bx, 0.12, oz + bz);
      if (ex === 'cputt') PV.player.userData.arms[1].rotation.x = -0.6 + Math.sin(PV.t * 6) * 0.2;
      if (k >= 1) {
        CR_TOP.putt = null;
        CR_TOP.puttTot += G.strokes;
        tone(1318, 0.12, 0, 'sine', 0.08);
        toast(
          (G.strokes === 1 ? "Trou d'un coup!" : 'Dans le trou en ' + G.strokes + ' coups!') +
            ' Total : ' +
            CR_TOP.puttTot,
        );
        if (ex === 'cputt') standUp();
      }
    }
  });
}
