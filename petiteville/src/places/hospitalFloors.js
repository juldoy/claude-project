import * as THREE from 'three';
import { PV } from '../core/state.js';
import { kaching, noise, tone } from '../audio.js';
import { SKINS, gc } from '../characters.js';
import { $, PI, scene } from '../core/engine.js';
import { M, checker, chrome, emit, label } from '../core/textures.js';
import { shell } from './buildings.js';
import { panel } from './casino.js';
import {
  HP_C,
  hpGlass,
  hpBed,
  hpChair,
  hpIV,
  hpLieNpc,
  hpLift,
  hpMonitor,
  hpShop,
  hpSitNpc,
  hpStaff,
} from './hospital.js';
import { setFx } from '../player/eat.js';
import { setPose } from '../player/player.js';
import { hud, toast } from '../ui/hud.js';
import { closeMenu } from '../ui/menus.js';

/* ---------- Hôpital : 2e étage (imagerie, IRM, bloc, labo) et 3e étage (maternité, chambres, cafétéria) ---------- */
const HW = 32,
  HD = 20,
  HH = 3.6;

/* ascenseur côté façade (z = +D/2), comme les étages de l'hôtel */
function hpFloorLift(S, txt) {
  const { f, spot, ox, oz } = S;
  f(2.6, 3, 0.3, 0xb0bec5, 0, HD / 2 - 0.15, 0, true);
  for (const x of [-0.52, 0.52]) f(1, 2.3, 0.05, 0x90a4ae, x, HD / 2 - 0.32, 0, false);
  const l = label(txt, '#263238', '#ffffff', 3.2, 0.42);
  l.position.set(ox, 2.65, oz + HD / 2 - 0.33);
  l.rotation.y = PI;
  spot(0, HD / 2 - 1.5, "Prendre l'ascenseur", hpLift, 1.3);
  /* distributeur de désinfectant */
  f(0.2, 0.3, 0.12, 0xeceff1, 2.2, HD / 2 - 0.36, 1.1, false);
  spot(
    2.2,
    HD / 2 - 1.2,
    'Se désinfecter les mains',
    () => {
      noise(0.25, 3000, 0.08);
      toast('Pschht! Mains propres, prêt à visiter.');
    },
    0.8,
  );
}
/* mur intérieur le long de z avec une ouverture de porte (de x0 à x1, porte centrée en dx, largeur 1.4) */
function wallX(S, x0, x1, z, dx, c, glass = null) {
  const { f } = S,
    h = 3;
  const a = dx - 0.7,
    b = dx + 0.7;
  if (a > x0) f(a - x0, h, 0.15, c, (x0 + a) / 2, z, 0, true);
  if (x1 > b) f(x1 - b, h, 0.15, c, (b + x1) / 2, z, 0, true);
  f(1.4, 0.7, 0.15, c, dx, z, 2.3, false);
  if (glass) {
    /* baie vitrée (galerie d'observation) : bas plein, vitre au-dessus */
    const [g0, g1] = glass;
    f(g1 - g0, 0.02, 0.17, c, (g0 + g1) / 2, z, 0.95, false);
  }
}
/* 2,98 m : sous le dessus des murs en x qu'il croise (dessus au même niveau = scintillement) */
function wallZ(S, z0, z1, x, c) {
  S.f(0.15, 2.98, z1 - z0, c, x, (z0 + z1) / 2, 0, true);
}

/* ---------- 2e étage ---------- */
function buildFloor2(i) {
  const S = shell(i, HW, HD, 0xf1f6fb, checker('#e3f2fd', '#d6e6f2'), HH);
  S.where = i;
  const { f, spot, anim, ox, oz } = S;
  hpFloorLift(S, 'ASCENSEUR · 2E ÉTAGE');
  /* murs : 3 salles au fond (z -10..4), corridor devant */
  wallZ(S, -10, 4, -5.5, 0xe3f2fd);
  wallZ(S, -10, 4, 5.5, 0xe3f2fd);
  wallX(S, -16, -5.5, 4, -11, 0xe3f2fd);
  wallX(S, -5.5, 5.5, 4, 0, 0xe3f2fd);
  /* bloc : mur bas + grande vitre d'observation (on voit l'opération depuis le corridor) */
  f(1.4, 3, 0.15, 0xe3f2fd, 7.6, 4, 0, true);
  f(7.3, 0.95, 0.15, 0xe3f2fd, 12, 4, 0, true);
  f(7.3, 1.5, 0.05, 0, 12, 4, 0.95, false, { mat: hpGlass() });
  f(7.3, 0.55, 0.15, 0xe3f2fd, 12, 4, 2.45, false);
  f(0.35, 3, 0.15, 0xe3f2fd, 15.825, 4, 0, true);
  f(1.4, 0.7, 0.15, 0xe3f2fd, 6.2, 4, 2.3, false);
  for (const [x, t, c] of [
    [-11, 'RADIOLOGIE', '#1565c0'],
    [0, 'IRM · AUCUN MÉTAL', '#6a1b9a'],
    [12, 'BLOC OPÉRATOIRE', '#2e7d32'],
  ]) {
    const l = label(t, c, '#ffffff', 2.8, 0.42);
    l.position.set(ox + x, 2.75, oz + 4.09);
  }
  /* ----- radiologie ----- */
  f(0.85, 0.85, 2.2, 0xeceff1, -11, -3.2, 0, true);
  f(0.8, 0.04, 2.1, 0xffffff, -11, -3.2, 0.85, false, { shadow: false });
  f(0.3, 2.9, 0.3, 0xb0bec5, -12.4, -4.0, 0, true);
  f(1.4, 0.22, 0.35, 0xcfd8dc, -11.75, -4.0, 2.3, false);
  f(0.55, 0.35, 0.55, 0x90a4ae, -11, -4.0, 1.95, false);
  /* cabine du technicien (verre plombé) */
  f(0.15, 1.0, 3.6, 0xb0bec5, -13.6, 1.6, 0, true);
  f(0.05, 1.3, 3.6, 0, -13.6, 1.6, 1.0, false, { mat: hpGlass() });
  f(1.6, 0.8, 0.6, 0x546e7a, -15, 1.0, 0, true);
  f(0.5, 0.34, 0.04, 0x111111, -15, 0.85, 0.85, false);
  hpStaff(S, -15, 2.0, PI, 'nurse', false);
  /* négatoscope avec la radiographie (s'allume après le cliché) */
  const xr = (() => {
    const cv = document.createElement('canvas');
    cv.width = 192;
    cv.height = 320;
    const g = cv.getContext('2d');
    g.fillStyle = '#0d1b2a';
    g.fillRect(0, 0, 192, 320);
    g.strokeStyle = '#e3f2fd';
    g.fillStyle = '#e3f2fd';
    g.lineCap = 'round';
    g.lineWidth = 7;
    g.beginPath();
    g.arc(96, 38, 24, 0, PI * 2);
    g.fill();
    const L = (a, b, c, d) => {
      g.beginPath();
      g.moveTo(a, b);
      g.lineTo(c, d);
      g.stroke();
    };
    L(96, 64, 96, 190);
    for (let k = 0; k < 6; k++) {
      g.lineWidth = 4;
      g.beginPath();
      g.ellipse(96, 92 + k * 13, 38 - k * 2, 7, 0, 0, PI);
      g.stroke();
    }
    g.lineWidth = 7;
    L(58, 78, 134, 78);
    L(58, 78, 42, 160);
    L(134, 78, 150, 160);
    L(42, 160, 36, 220);
    L(150, 160, 156, 220);
    g.beginPath();
    g.ellipse(96, 200, 34, 16, 0, 0, PI * 2);
    g.stroke();
    L(80, 214, 74, 300);
    L(112, 214, 118, 300);
    const m = new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(cv), color: 0x2a3440 });
    const p = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 1.66), m);
    p.position.set(ox - 8.4, 1.75, oz - 9.88);
    scene.add(p);
    f(1.16, 1.82, 0.05, 0xeceff1, -8.4, -9.93, 0.84, false);
    return m;
  })();
  for (let k = 0; k < 3; k++) {
    const ap = new THREE.Mesh(
      gc('hpapron', () => new THREE.BoxGeometry(0.5, 0.85, 0.05)),
      M([0x1565c0, 0x6a1b9a, 0x00897b][k], 0.6),
    );
    ap.position.set(ox - 15.2 + k * 0.6, 1.4, oz - 9.9);
    scene.add(ap);
  }
  spot(
    -10.0,
    -2.6,
    'Passer une radiographie',
    () => {
      xr.color.set(0x2a3440);
      setPose('lie', ox - 11, oz - 2.2, 0, 'xray', [ox - 9.9, oz - 2.6], 1.02);
    },
    1.1,
  );
  let xst = -1;
  anim(() => {
    const P = PV.pose;
    if (!P || P.extra !== 'xray') return (xst = -1);
    if (P.t > 0.2 && xst < 0) {
      xst = 0;
      toast('« Ne bouge plus… on retient son souffle! »');
    }
    if (P.t > 2 && xst === 0) {
      xst = 1;
      noise(0.5, 4000, 0.08);
      tone(120, 0.5, 0, 'sawtooth', 0.04);
      toast('Bzzzt! Clic! Radiographie prise.');
    }
    if (P.t > 3.5 && xst === 1) {
      xst = 2;
      xr.color.set(0xffffff);
      toast('Résultat au négatoscope : aucune fracture, tes os sont solides!');
    }
  });
  /* ----- IRM ----- */
  f(3.2, 2.8, 1.6, 0xf5f5f5, 0, -7.2, 0, true);
  f(3.3, 0.32, 1.65, 0x7e57c2, 0, -7.2, 2.5, false);
  {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.08, 8, 28), M(0xb39ddb, 0.4));
    ring.position.set(ox, 1.1, oz - 6.34);
    scene.add(ring);
    const hole = new THREE.Mesh(new THREE.CircleGeometry(0.5, 24), M(0x1a1a2e, 0.9));
    hole.position.set(ox, 1.1, oz - 6.36);
    scene.add(hole);
  }
  f(0.7, 0.72, 2.4, 0xeceff1, 0, -5.0, 0, true);
  f(0.62, 0.06, 2.6, 0xd1c4e9, 0, -5.1, 0.74, false, { shadow: false });
  f(1.4, 0.9, 0.6, 0x546e7a, 3.8, 2.6, 0, true);
  f(0.6, 0.38, 0.04, 0x111111, 3.8, 2.4, 0.95, false);
  spot(
    1.0,
    -3.6,
    'Passer un IRM',
    () => {
      setPose('lie', ox, oz - 3.9, 0, 'mri', [ox + 1.0, oz - 3.2], 0.93);
      const P = PV.pose,
        eye = new THREE.Vector3(ox + 3.6, 2.1, oz - 2.4),
        look = new THREE.Vector3(ox, 0.9, oz - 6.2);
      P.cam = true;
      PV.CAMFN = () => ({ p: eye, l: look });
    },
    1.1,
  );
  let mst = -1,
    knock = 0;
  anim(dt => {
    const P = PV.pose;
    if (!P || P.extra !== 'mri') return (mst = -1);
    const t = P.t,
      z0 = oz - 3.9,
      z1 = oz - 5.7;
    const u = t < 1.5 ? 0 : t < 4 ? (t - 1.5) / 2.5 : t < 10 ? 1 : t < 12.5 ? 1 - (t - 10) / 2.5 : 0;
    PV.player.position.z = z0 + (z1 - z0) * u;
    if (mst < 0) {
      mst = 0;
      toast('« Reste bien immobile, ça fait du bruit mais ça ne fait pas mal. »');
    }
    if (t > 4 && t < 10) {
      knock -= dt;
      if (knock <= 0) {
        knock = 0.22;
        tone(Math.floor(t * 2) % 2 ? 180 : 240, 0.09, 0, 'square', 0.03);
      }
    }
    if (t > 12.5 && mst === 0) {
      mst = 1;
      toast('Images parfaites : ton cerveau est en pleine forme!');
    }
  });
  /* ----- bloc opératoire ----- */
  f(0.75, 0.95, 2.1, 0x546e7a, 11, -3.5, 0, true);
  const opL = { x: 11, z: -2.6, y: 1.08 };
  hpLieNpc(S, opL, 0xe0f2f1, false);
  f(0.95, 0.04, 1.4, HP_C.scrubs, 11, -3.0, 1.22, false, { shadow: false });
  {
    f(0.06, 1.2, 0.06, 0xb0bec5, 11, -3.6, 2.4, false);
    for (const dx of [-0.45, 0.45]) {
      const lamp = new THREE.Mesh(
        gc('hplamp', () => new THREE.CylinderGeometry(0.42, 0.5, 0.14, 18)),
        emit(0xfffde7),
      );
      lamp.position.set(ox + 11 + dx, 2.45, oz - 3.6);
      scene.add(lamp);
    }
  }
  f(1.0, 1.3, 0.7, 0x78909c, 12.6, -5.6, 0, true);
  hpMonitor(S, 13.2, -4.6, -PI / 4, 1.3);
  hpIV(S, 10.0, -4.8);
  f(0.9, 0.04, 0.5, 0, 12.4, -1.9, 0.95, false, { mat: chrome });
  f(0.06, 0.95, 0.06, 0x9e9e9e, 12.4, -1.9, 0, false);
  for (let k = 0; k < 5; k++) f(0.05, 0.02, 0.28, 0xcfd8dc, 12.1 + k * 0.14, -1.9, 0.99, false, { shadow: false });
  const surg = [
    hpStaff(S, 10.15, -3.7, PI / 2, 'surgeon', true),
    hpStaff(S, 11.85, -3.3, -PI / 2, 'surgeon', false),
    hpStaff(S, 11, -5.05, 0, 'surgeon', true),
  ];
  anim(() => {
    surg.forEach((s, k) => {
      const A = s.userData.arms,
        q = Math.sin(PV.t * (1.6 + k * 0.3) + k);
      if (k < 2) {
        A[0].rotation.set(-1.05 + 0.12 * q, 0, -0.15);
        A[1].rotation.set(-1.05 - 0.12 * q, 0, 0.15);
      } else A[1].rotation.set(-0.6 + 0.1 * q, 0, 0.1);
    });
  });
  spot(10.2, -1.6, 'Assister la chirurgienne', surgeryGame, 1.1);
  /* ----- labo (bout ouest du corridor) ----- */
  f(6, 0.9, 0.7, 0xeceff1, -12.5, 9.45, 0, true);
  f(6.1, 0.05, 0.8, 0x37474f, -12.5, 9.45, 0.9, false);
  f(0.25, 0.5, 0.3, 0x263238, -14, 9.5, 0.95, false);
  f(0.06, 0.2, 0.06, 0x111111, -14, 9.4, 1.45, false);
  const cent = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.3, 0.3, 16), M(0xeceff1, 0.3, 0.3));
  cent.position.set(ox - 11.4, 1.1, oz + 9.45);
  cent.userData.spin = 1;
  scene.add(cent);
  for (let k = 0; k < 6; k++) {
    const tb = new THREE.Mesh(
      gc('hptube', () => new THREE.CylinderGeometry(0.025, 0.025, 0.16, 6)),
      M([0xe53935, 0xfdd835, 0x43a047, 0x1e88e5, 0x8e24aa, 0xff7043][k], 0.3),
    );
    tb.position.set(ox - 13.1 + k * 0.08, 1.03, oz + 9.4);
    scene.add(tb);
  }
  hpStaff(S, -12.5, 8.5, 0, 'doctor', true);
  spot(
    -14,
    8.3,
    'Regarder au microscope',
    () => {
      const r = [
        'Des globules rouges en forme de beigne!',
        'Une bactérie toute gigotante… ouache!',
        'Des cellules de pelure d’oignon, super belles.',
        'Un cheveu géant! C’est peut-être le tien?',
      ];
      toast(r[Math.floor(Math.random() * r.length)]);
    },
    1,
  );
  let spinT = 0;
  spot(
    -11.4,
    8.3,
    'Lancer la centrifugeuse',
    () => {
      spinT = 4;
      tone(300, 4, 0, 'sawtooth', 0.02);
      toast('Vrrrrrr… les échantillons tournent à 3000 tours/minute!');
    },
    1,
  );
  anim(dt => {
    if (spinT > 0) {
      spinT -= dt;
      cent.rotation.y += dt * 30;
    }
  });
  /* ----- bancs du corridor (face à la vitre du bloc) ----- */
  for (const x of [10.5, 13.5]) {
    f(2, 0.45, 0.5, 0x546e7a, x, 7.2, 0, true);
    f(2, 0.06, 0.5, 0x1e88e5, x, 7.2, 0.45, false);
    f(2, 0.5, 0.06, 0x1e88e5, x, 7.45, 0.5, false);
    for (const s of [-0.5, 0.5]) S.seat(x + s, 7.2, PI, 0.5, [x + s, 6.3], "S'asseoir et regarder l'opération");
  }
  return S;
}
/* mini-jeu : passer les bons instruments à la chirurgienne */
const INSTR = ['Scalpel', 'Pince', 'Compresse', 'Fil de suture', 'Ciseaux', 'Écarteur'];
function surgeryGame() {
  const G = { n: 0, ok: 0, ask: INSTR[Math.floor(Math.random() * INSTR.length)] };
  /* bande compacte en bas de l'écran (#menu.tvm) : l'opération reste visible */
  const show = msg => {
    panel(
      'Bloc opératoire · ' + G.ok + '/4',
      `<p class="gres">${msg}</p><div class="gbtns">` +
        INSTR.map(n => `<button data-a="${n}"><b>${n}</b></button>`).join('') +
        '</div>',
      a => {
        if (a === G.ask) {
          G.ok++;
          tone(880, 0.1, 0, 'sine', 0.07);
        } else tone(200, 0.2, 0, 'square', 0.05);
        const prev = G.ask;
        G.n++;
        if (G.ok >= 4) {
          closeMenu();
          PV.money += 15;
          hud();
          kaching();
          setFx(1.3, 30, 'Héros du bloc');
          toast('Opération réussie! La chirurgienne te remercie : +15 $');
          return;
        }
        G.ask = INSTR[Math.floor(Math.random() * INSTR.length)];
        show((a === prev ? 'Parfait! ' : 'Non, ça c’est : ' + a + '! ') + '« ' + G.ask + ', s’il vous plaît! »');
      },
    );
    $('menu').classList.add('tvm');
  };
  show('La chirurgienne tend la main : « ' + G.ask + ', s’il vous plaît! »');
}

/* ---------- 3e étage ---------- */
function buildFloor3(i) {
  const S = shell(i, HW, HD, 0xfffaf0, checker('#fff8e1', '#f6ecd2'), HH);
  S.where = i;
  const { f, spot, seat, npc, anim, ox, oz } = S;
  hpFloorLift(S, 'ASCENSEUR · 3E ÉTAGE');
  /* ----- pouponnière derrière une vitre ----- */
  f(9, 0.9, 0.15, 0xf8bbd0, -11.5, -1, 0, true);
  f(9, 1.5, 0.05, 0, -11.5, -1, 0.9, false, { mat: hpGlass() });
  f(9, 0.6, 0.15, 0xf8bbd0, -11.5, -1, 2.4, false);
  wallZ(S, -10, -1, -7, 0xf8bbd0);
  {
    const l = label('POUPONNIÈRE · MATERNITÉ', '#ec407a', '#ffffff', 3.4, 0.45);
    l.position.set(ox - 11.5, 2.75, oz - 0.9);
  }
  const babies = [];
  for (let r = 0; r < 2; r++)
    for (let k = 0; k < 3; k++) {
      const x = -14 + k * 2.5,
        z = -7.2 + r * 2.8;
      f(0.7, 0.62, 0.45, 0xeceff1, x, z, 0, true);
      f(0.66, 0.26, 0.42, 0, x, z, 0.62, false, { mat: hpGlass() });
      const c = [0xf8bbd0, 0x90caf9, 0xfff59d][(r + k) % 3],
        bb = new THREE.Group();
      bb.position.set(ox + x, 0.74, oz + z);
      bb.userData.baby = 1;
      const bd = new THREE.Mesh(
        gc('hpbaby', () => new THREE.CapsuleGeometry(0.09, 0.2, 4, 8).rotateX(PI / 2)),
        M(c, 0.8),
      );
      const hd = new THREE.Mesh(
        gc('hpbhd', () => new THREE.SphereGeometry(0.075, 10, 8)),
        M(SKINS[(r * 3 + k) % 5], 0.7),
      );
      hd.position.z = -0.19;
      bb.add(bd, hd);
      scene.add(bb);
      babies.push(bb);
    }
  /* infirmière qui berce un bébé dans la berceuse */
  f(0.6, 0.45, 0.6, 0x8d6e63, -9, -2.3, 0, true);
  f(0.6, 0.8, 0.06, 0x8d6e63, -9, -2.6, 0.45, false);
  const rk = hpSitNpc(hpStaff(S, -9, -2.3, 0, 'nurse', true), 0.47);
  const held = new THREE.Mesh(gc('hpbaby'), M(0x90caf9, 0.8));
  held.position.set(ox - 9, 1.0, oz - 2.0);
  held.rotation.y = PI / 2;
  held.userData.baby = 1;
  scene.add(held);
  let wave = 0;
  spot(
    -11.5,
    0.2,
    'Regarder les bébés',
    () => {
      wave = 4;
      [523, 659, 784].forEach((n, k) => tone(n * 1.5, 0.12, k * 0.15, 'sine', 0.04));
      toast(
        [
          'Areuh areuh! Un bébé te fait un sourire.',
          'Le petit bébé bleu bâille… trop mignon!',
          'Bienvenue au monde, petits Petitevillois!',
        ][Math.floor(Math.random() * 3)],
      );
    },
    1.4,
  );
  anim(dt => {
    wave = Math.max(0, wave - dt);
    babies.forEach((b, k) => (b.rotation.y = Math.sin(PV.t * (wave > 0 ? 6 : 0.8) + k) * (wave > 0 ? 0.25 : 0.06)));
    const q = Math.sin(PV.t * 1.4) * 0.06;
    rk.rotation.x = q;
    rk.userData.arms.forEach(a => (a.rotation.x = -1.2));
    held.position.y = 1.0 + q * 0.4;
  });
  /* ----- chambres 301 et 302 ----- */
  wallZ(S, -10, -2.5, 2, 0xfff3e0);
  wallZ(S, -10, -2.5, 10, 0xfff3e0);
  wallX(S, -7, 2, -2.5, 0.5, 0xfff3e0);
  wallX(S, 2, 10, -2.5, 8.5, 0xfff3e0);
  for (const [cx, num] of [
    [-2.5, 301],
    [6, 302],
  ]) {
    {
      const l = label('CHAMBRE ' + num, '#5d4037', '#ffffff', 1.8, 0.36);
      l.position.set(ox + cx + 3, 2.75, oz - 2.4);
    }
    const L = hpBed(S, cx - 1.6, -7.6, num === 301 ? 0xb39ddb : 0x80cbc4);
    hpMonitor(S, cx - 0.6, -9.3, 0);
    f(0.5, 0.55, 0.45, 0xd7ccc8, cx - 2.75, -8.9, 0, true);
    {
      /* fenêtre (vue sur la plage) */
      const w = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 1.2), new THREE.MeshBasicMaterial({ color: 0x81d4fa }));
      w.position.set(ox + cx + 1.4, 1.8, oz - 9.88);
      scene.add(w);
      f(2.4, 0.08, 0.1, 0xffffff, cx + 1.4, -9.88, 1.16, false);
      f(2.4, 0.08, 0.1, 0xffffff, cx + 1.4, -9.88, 2.4, false);
    }
    /* télé murale face au lit */
    const m = new THREE.MeshStandardMaterial({ color: 0x050505, roughness: 0.3 });
    const sc = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 0.62), m);
    sc.position.set(ox + cx - 1.6, 2.0, oz - 2.67);
    sc.rotation.y = PI;
    scene.add(sc);
    const TV = { tv: m, mesh: sc };
    f(1.2, 0.72, 0.05, 0x111111, cx - 1.6, -2.62, 1.64, false);
    /* fauteuil des visiteurs */
    f(0.8, 0.45, 0.8, 0x8d6e63, cx + 1.8, -6.2, 0, true);
    f(0.8, 0.12, 0.8, 0xa1887f, cx + 1.8, -6.2, 0.45, false);
    f(0.12, 0.6, 0.8, 0xa1887f, cx + 2.15, -6.2, 0.5, false);
    /* fleurs sur la table de chevet */
    for (let k = 0; k < 4; k++) {
      const fl = new THREE.Mesh(gc('hpflw'), M([0xe91e63, 0xffeb3b, 0xff9800, 0x9c27b0][k], 0.6));
      fl.position.set(ox + cx - 2.75 + (k % 2) * 0.12 - 0.06, 0.78 + Math.floor(k / 2) * 0.1, oz - 8.9);
      scene.add(fl);
    }
    if (num === 301) {
      hpLieNpc(S, L, 0xb39ddb, true);
      const v = npc(cx + 1.8, -6.2, -PI / 2, { skirt: false }, false, 0x5d4037, 0x263238);
      hpSitNpc(v, 0.57);
      const bl = new THREE.Mesh(gc('hpball'), M(0xffd54f, 0.3));
      bl.position.set(ox + cx - 2.75, 1.9, oz - 8.9);
      bl.userData.ball = 1;
      scene.add(bl);
      f(0.01, 1.1, 0.01, 0xeeeeee, cx - 2.75, -8.9, 0.6, false, { shadow: false });
      spot(
        cx + 0.5,
        -4.8,
        'Rendre visite à la patiente',
        () => {
          toast(
            [
              '« Oh, de la visite! Merci d’être venu. »',
              '« Le docteur dit que je sors demain! »',
              '« La nourriture est meilleure qu’on pense. »',
            ][Math.floor(Math.random() * 3)],
          );
        },
        1.2,
      );
    } else {
      seat(cx + 1.8, -6.2, -PI / 2, 0.57, [cx + 0.9, -6.2], "S'asseoir dans le fauteuil");
      spot(
        cx - 0.6,
        -6.9,
        'Se reposer dans le lit',
        () => {
          setPose('lie', ox + L.x, oz + L.z, 0, 'sleep', [ox + cx - 0.5, oz - 5.6], L.y);
          setFx(1.25, 30, 'Bien reposé');
          toast('Ahhh… un bon repos à l’hôpital.');
        },
        0.9,
      );
      spot(
        cx - 1.6,
        -5.9,
        'Regarder la télé au lit',
        () => {
          setPose('sit', ox + L.x, oz + L.z - 0.7, PI, 'tv', [ox + cx - 0.5, oz - 5.6], 0.78);
          PV.tvOn = TV;
        },
        0.9,
      );
    }
  }
  /* ----- poste des infirmières ----- */
  f(4, 1.1, 0.8, 0xffb74d, -1, 3, 0, true);
  f(4.2, 0.05, 1.0, 0xfff8e1, -1, 3, 1.1, false);
  f(0.5, 0.34, 0.04, 0x111111, -1.6, 2.8, 1.15, false);
  hpStaff(S, -1, 2.1, 0, 'nurse', true);
  spot(
    -1,
    4.1,
    'Parler à l’infirmière',
    () => {
      toast(
        [
          '« Les heures de visite sont jusqu’à 20 h! »',
          '« Trois bébés sont nés ce matin! »',
          '« La cafétéria a du Jell-O aux fraises aujourd’hui. »',
        ][Math.floor(Math.random() * 3)],
      );
    },
    1.3,
  );
  /* bancs de la salle des familles (côté façade) */
  for (const x of [-10, -5.5]) {
    f(2, 0.45, 0.5, 0x8d6e63, x, 9.3, 0, true);
    f(2, 0.06, 0.5, 0xffb74d, x, 9.3, 0.45, false);
    f(2, 0.5, 0.06, 0xffb74d, x, 9.55, 0.5, false);
    for (const s of [-0.5, 0.5]) seat(x + s, 9.3, PI, 0.5, [x + s, 8.4], "S'asseoir sur le banc");
  }
  /* ----- cafétéria (côté est) ----- */
  f(0.8, 1.0, 6, 0xa1887f, 14.6, -6, 0, true);
  f(1.0, 0.05, 6.1, 0xeceff1, 14.6, -6, 1.0, false);
  for (let k = 0; k < 4; k++)
    f(0.5, 0.06, 0.4, [0xffcc80, 0xe57373, 0x81c784, 0xfff176][k], 14.6, -8 + k * 1.3, 1.05, false, { shadow: false });
  npc(15.4, -6, -PI / 2, { skirt: false, top: 't', hat: true }, true, 0xffffff, 0x37474f);
  {
    const l = label('CAFÉTÉRIA', '#6d4c41', '#ffffff', 3, 0.55);
    l.position.set(ox + 15.88, 2.6, oz - 6);
    l.rotation.y = -PI / 2;
  }
  spot(
    13.5,
    -6,
    'Commander à la cafétéria',
    () =>
      hpShop('Cafétéria', [
        ['Soupe poulet et nouilles', 4, 'Comme celle de grand-maman', 'water'],
        ['Sandwich jambon-fromage', 5, 'Pain frais', 'muffin'],
        ['Jell-O aux fraises', 2, 'Il bouge tout seul!', 'popsicle'],
        ['Pomme', 1, 'Une par jour…', 'apple'],
        ['Café', 2, 'Turbo café 15 s', 'cafe'],
      ]),
    1.3,
  );
  const eaters = [];
  for (const [tx, tz] of [
    [11.6, -5.2],
    [11.6, -1.2],
    [11.6, 2.8],
  ]) {
    f(1.0, 0.75, 1.0, 0xeceff1, tx, tz, 0, true);
    for (const [dx, dz, rot] of [
      [0, -0.85, 0],
      [0, 0.85, PI],
      [-0.85, 0, PI / 2],
      [0.85, 0, -PI / 2],
    ]) {
      const x = tx + dx,
        z = tz + dz,
        bk = hpChair(S, x, z, rot, 0xff8a65),
        taken = (tz === -1.2 && dx < 0) || (tz === 2.8 && dz > 0) || (tz === -5.2 && dz < 0);
      if (taken) {
        const k = eaters.length,
          p = npc(
            x,
            z,
            rot,
            { skirt: false, shades: false },
            k % 2 === 0,
            [0x26a69a, 0x7e57c2, 0xef5350][k % 3],
            0x37474f,
          );
        hpSitNpc(p, 0.49);
        eaters.push(p);
      } else seat(x, z, rot, 0.49, bk, "S'asseoir à la table");
    }
  }
  anim(() => {
    eaters.forEach((p, k) => {
      const c = (PV.t * 0.6 + k * 1.7) % 3;
      p.userData.arms[1].rotation.x = c < 0.6 ? -2.0 : -0.4;
    });
  });
  /* plantes */
  for (const [x, z] of [
    [-15.3, 9.3],
    [15.3, 9.3],
  ]) {
    f(0.6, 0.5, 0.6, 0xd7ccc8, x, z, 0, true);
    const pl = new THREE.Mesh(
      gc('hpplant', () => new THREE.SphereGeometry(0.55, 10, 8)),
      M(0x3f7a33, 0.9),
    );
    pl.position.set(ox + x, 1.05, oz + z);
    scene.add(pl);
  }
  return S;
}

export function buildHospFloors(i2, i3) {
  buildFloor2(i2);
  buildFloor3(i3);
}
