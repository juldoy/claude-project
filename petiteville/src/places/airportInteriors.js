import * as THREE from 'three';
import { PV } from '../core/state.js';
import { kaching, noise, tone } from '../audio.js';
import { PI, scene } from '../core/engine.js';
import { M, checker } from '../core/textures.js';
import { shell } from './buildings.js';
import { panel } from './casino.js';
import { fade, setIndoor } from './doors.js';
import { hold } from '../player/eat.js';
import { hud, toast } from '../ui/hud.js';
import { closeMenu } from '../ui/menus.js';
import { PLANES, boardPlane } from '../vehicles/plane.js';

/* ---------- AÉROPORT : intérieurs de l'aérogare et de la tour de contrôle ---------- */
export const FLIGHTS = [
  ['08:15', 'PV 101', 'Montréal', '1', 'À l’heure'],
  ['09:40', 'PV 208', 'Québec', '3', 'Embarquement'],
  ['10:05', 'BX 450', 'Gaspé', '2', 'À l’heure'],
  ['11:30', 'PV 316', 'Îles-de-la-Madeleine', '1', 'Retardé'],
  ['12:50', 'AC 772', 'Toronto', '2', 'À l’heure'],
  ['14:20', 'PV 404', 'Sept-Îles', '3', 'À l’heure'],
  ['16:00', 'TS 118', 'Cancún', '2', 'À l’heure'],
];
/* tableau des départs (texture canvas) */
export function departuresBoard() {
  const cv = document.createElement('canvas');
  cv.width = 1024;
  cv.height = 512;
  const g = cv.getContext('2d');
  g.fillStyle = '#0b1726';
  g.fillRect(0, 0, 1024, 512);
  g.fillStyle = '#ffd23f';
  g.font = 'bold 54px sans-serif';
  g.fillText('✈ DÉPARTS', 30, 70);
  g.font = 'bold 34px monospace';
  FLIGHTS.forEach(([h, v, d, p, s], k) => {
    const y = 140 + k * 52;
    g.fillStyle = k % 2 ? '#13253b' : '#0f1f33';
    g.fillRect(20, y - 38, 984, 50);
    g.fillStyle = '#ffffff';
    g.fillText(h, 30, y);
    g.fillStyle = '#90caf9';
    g.fillText(v, 160, y);
    g.fillStyle = '#ffffff';
    g.fillText(d.slice(0, 18), 330, y);
    g.fillText(p, 760, y);
    g.fillStyle = s === 'Retardé' ? '#ff5252' : s === 'Embarquement' ? '#69f0ae' : '#ffd23f';
    g.fillText(s, 810, y);
  });
  return new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(cv) });
}
/* monter dans un avion libre directement depuis la porte d'embarquement */
export function gateBoard() {
  const P =
    PLANES.find(p => p.F.onGround && p.F.ias < 0.5 && Math.hypot(p.F.pos.x - p.home[0], p.F.pos.z - p.home[1]) < 3) ||
    PLANES[0];
  closeMenu();
  fade(() => {
    PV.inside = -1;
    setIndoor(false);
    hud();
    PV.player.position.set(P.F.pos.x + 3, 0, P.F.pos.z);
    boardPlane(P);
  });
}
export function buildTerminalInterior(i) {
  const S = shell(i, 44, 26, 0xf5f5f5, checker('#eceff1', '#cfd8dc'), 5),
    { f, spot, seat, npc, anim, ox, oz } = S;
  /* baie vitrée côté piste (ciel lumineux) */
  const sky = new THREE.MeshStandardMaterial({ color: 0x9fd3ff, emissive: 0x6fb6f0, emissiveIntensity: 0.6 });
  for (let x = -20; x <= 20; x += 5) f(4.6, 3.4, 0.05, 0, x, -12.8, 0.8, false, { mat: sky, shadow: false });
  f(44, 0.2, 0.2, 0xb0bec5, 0, -12.75, 4.2, false);
  /* ----- enregistrement (ouest) ----- */
  f(14, 0.6, 0.15, 0x1565c0, -12, -2.9, 3.4, false);
  for (const x of [-17, -12, -7]) {
    f(3, 1.1, 0.9, 0x37474f, x, -0.5, 0, true);
    f(3.1, 0.06, 1, 0xeceff1, x, -0.5, 1.1, false);
    f(0.6, 0.4, 0.05, 0x101418, x + 0.8, -0.8, 1.16, false);
    f(1.2, 0.3, 0.8, 0x616161, x - 1.5, 0.3, 0, false);
    npc(x, -1.6, 0, { top: 'long' }, x === -12, 0x1565c0, 0x263238);
  }
  spot(-12, 1.2, "S'enregistrer au comptoir", () => {
    noise(0.2, 2500, 0.08);
    const fl = FLIGHTS[1 + Math.floor(Math.random() * (FLIGHTS.length - 1))];
    toast(`Carte d'embarquement : vol ${fl[1]} vers ${fl[2]}, porte ${fl[3]}. Bon voyage!`);
  });
  /* ----- tableau des départs ----- */
  f(7.2, 3.8, 0.3, 0x263238, 0, 4, 1.8, false);
  {
    const b = new THREE.Mesh(new THREE.PlaneGeometry(6.8, 3.4), departuresBoard());
    b.position.set(ox, 3.7, oz + 4.17);
    scene.add(b);
    f(0.2, 1.8, 0.2, 0x90a4ae, 0, 4, 0, true);
  }
  spot(0, 5.6, 'Lire le tableau des départs', () =>
    panel(
      'Départs · Aéroport de Petiteville',
      '<p>' + FLIGHTS.map(([h, v, d, p, s]) => `<b>${h}</b> ${v} → ${d} · porte ${p} · ${s}`).join('<br>') + '</p>',
      () => closeMenu(),
    ),
  );
  /* ----- carrousel à bagages (valises qui tournent) ----- */
  f(8, 0.5, 2.6, 0x546e7a, -10, 8, 0, true);
  f(8.4, 0.08, 3, 0x263238, -10, 8, 0.5, false);
  const bags = [];
  const vc = [0x1e88e5, 0xe53935, 0x43a047, 0x8e24aa, 0xfdd835, 0x212121, 0xff7043];
  for (let k = 0; k < 9; k++) {
    const m = f(0.7, 0.45, 0.35, vc[k % 7], 0, 0, 0, false);
    bags.push(m);
  }
  const loop = s => {
    /* boucle rectangulaire de 21 m autour du carrousel */
    const u = ((s % 21) + 21) % 21;
    if (u < 8) return [-14 + u, 9.2];
    if (u < 10.5) return [-6, 9.2 - (u - 8)];
    if (u < 18.5) return [-6 - (u - 10.5), 6.8];
    return [-14, 6.8 + (u - 18.5)];
  };
  anim(() => {
    bags.forEach((m, k) => {
      const [x, z] = loop(PV.t * 0.6 + k * 2.33);
      m.position.set(ox + x, 0.8, oz + z);
    });
  });
  spot(-10, 10.6, 'Récupérer ta valise', () => {
    noise(0.3, 600, 0.1);
    toast('Ta valise bleue est arrivée! (Elle est un peu cabossée…)');
  });
  /* ----- contrôle de sécurité ----- */
  f(19, 1.2, 0.12, 0, -12.5, -4, 0, true, { mat: M(0x9fc5e8, 0.1, 0.2) });
  f(12, 1.2, 0.12, 0, 16, -4, 0, true, { mat: M(0x9fc5e8, 0.1, 0.2) });
  f(0.3, 2.4, 0.5, 0xb0bec5, 4.3, -4, 0, true);
  f(0.3, 2.4, 0.5, 0xb0bec5, 6.7, -4, 0, true);
  f(2.7, 0.3, 0.5, 0xb0bec5, 5.5, -4, 2.4, false);
  f(1, 1, 3, 0x455a64, 8.6, -4, 0, true);
  f(1.1, 0.7, 1.1, 0x263238, 8.6, -4, 1, false);
  npc(2.6, -5, PI / 2, { top: 'long' }, true, 0x263238, 0x263238);
  spot(5.5, -2.4, 'Passer la sécurité', () => {
    tone(880, 0.12, 0, 'square', 0.05);
    if (Math.random() < 0.3) {
      tone(660, 0.3, 0.15, 'square', 0.06);
      toast('BIP! Ta ceinture… Tu repasses. C’est beau, bon vol!');
    } else toast('Aucun bip : sécurité passée. Direction porte 3!');
  });
  /* ----- salle d'embarquement ----- */
  for (const z of [-7, -9.6])
    for (let x = -18; x <= 0; x += 3) {
      f(2.6, 0.08, 0.6, 0x1565c0, x, z, 0.45, true);
      f(2.6, 0.5, 0.08, 0x1565c0, x, z - 0.32, 0.5, false);
      f(0.1, 0.45, 0.5, 0x90a4ae, x, z, 0, false);
      seat(x - 0.6, z, 0, 0.5, [x - 0.6, z + 1.2], "S'asseoir à la porte");
    }
  npc(-12, -5.6, PI / 2, { top: 'hoodie' }, false, 0x8e24aa, 0x37474f).userData.arms[1].rotation.x = -1.2;
  npc(-3, -8.3, -PI / 2, { top: 't' }, true, 0xff7043, 0x1b1b1b);
  f(2.6, 1.1, 0.9, 0x263238, 14, -9, 0, true);
  npc(14, -10, 0, { top: 'long' }, true, 0x1565c0, 0x263238);
  f(3.6, 2.8, 0.1, 0x37474f, 14, -12.8, 0, false);
  const pl = f(3.2, 0.6, 0.06, 0x1565c0, 14, -12.7, 3, false);
  pl.material = M(0x1565c0, 0.5);
  spot(14, -11.4, 'Porte 3 : embarquer dans un avion', gateBoard, 1.6);
  /* ----- Café Décollage (est) ----- */
  f(6, 1.1, 1, 0x6d4c41, 18, 3, 0, true);
  f(6.2, 0.06, 1.2, 0xd7ccc8, 18, 3, 1.1, false);
  f(6, 2.2, 0.4, 0x4e342e, 18, 0.6, 0, false);
  f(1, 0.6, 0.6, 0x9e9e9e, 16.5, 0.9, 1.15, false);
  npc(18, 1.8, 0, { top: 't', hat: 'beanie', hatC: 0x4e342e }, true, 0xffffff, 0x4e342e);
  const MENU = [
    ['cafe', 'Café filtre', 3],
    ['muffin', 'Muffin aux bleuets', 3],
    ['donut', 'Beigne', 2],
    ['water', "Bouteille d'eau", 2],
    ['chips', 'Chips', 2],
  ];
  spot(18, 4.6, 'Café Décollage', () =>
    panel(
      'Café Décollage',
      '<div class="gbtns">' +
        MENU.map(([k, n, p]) => `<button data-a="${k}"><b>${n}</b> · ${p} $</button>`).join('') +
        '</div>',
      a => {
        const it = MENU.find(m => m[0] === a);
        closeMenu();
        if (!it) return;
        if (PV.money < it[2]) return toast('Il te faut ' + it[2] + ' $.');
        PV.money -= it[2];
        hud();
        kaching();
        hold(a);
        toast('Bon vol!');
      },
    ),
  );
  for (const [x, z] of [
    [16, 7],
    [20, 7],
    [18, 10],
  ]) {
    f(1.2, 0.06, 1.2, 0xfafafa, x, z, 0.75, true);
    f(0.12, 0.75, 0.12, 0x616161, x, z, 0, false);
    seat(x - 1, z, PI / 2, 0.5, [x - 1.8, z], "S'asseoir au café");
  }
  /* ----- boutique hors taxes (sud-ouest) ----- */
  for (let k = 0; k < 3; k++) {
    f(0.5, 2, 3, 0xeceff1, -21, 4 + k * 3.2, 0, true);
    for (let j = 0; j < 4; j++)
      f(
        0.4,
        0.35,
        2.6,
        [0xe91e63, 0x3f51b5, 0xffc107, 0x009688][(k + j) % 4],
        -20.8,
        4 + k * 3.2,
        0.3 + j * 0.45,
        false,
      );
  }
  spot(-19, 7, 'Boutique hors taxes', () =>
    panel(
      'Boutique hors taxes',
      '<div class="gbtns"><button data-a="news"><b>Journal du jour</b> · 2 $</button><button data-a="choco"><b>Chocolat suisse</b> · 4 $</button><button data-a="soda"><b>Boisson gazeuse</b> · 2 $</button></div>',
      a => {
        const pr = { news: 2, choco: 4, soda: 2 }[a];
        closeMenu();
        if (!pr) return;
        if (PV.money < pr) return toast('Il te faut ' + pr + ' $.');
        PV.money -= pr;
        hud();
        kaching();
        hold(a === 'news' ? 'newspaper' : a);
      },
    ),
  );
}
/* ---------- tour de contrôle : salle des contrôleurs ---------- */
export const ATC = [
  'Cessna rouge, piste 27, autorisé décollage, vent 270 à 8 nœuds.',
  'Cessna bleu, roulez point d’attente piste 09 via la bretelle A.',
  'Tous les appareils : altimètre 30.12, visibilité 15 milles, quelques nuages à 4500 pieds.',
  'Cessna jaune, rappelez en finale piste 27.',
  'Trafic : une montgolfière au-dessus de Fantasia, 1500 pieds.',
];
export function buildTowerInterior(i) {
  const S = shell(i, 12, 10, 0xeceff1, checker('#455a64', '#37474f'), 3.6),
    { f, spot, seat, npc, anim, ox, oz } = S;
  const sky = new THREE.MeshStandardMaterial({ color: 0x9fd3ff, emissive: 0x6fb6f0, emissiveIntensity: 0.6 });
  for (const x of [-4, 0, 4]) f(3.6, 1.6, 0.05, 0, x, -4.9, 1.4, false, { mat: sky, shadow: false });
  for (const s of [-1, 1]) f(0.05, 1.6, 7, 0, s * 5.9, -1, 1.4, false, { mat: sky, shadow: false });
  /* pupitres et écrans */
  f(10, 1, 1.2, 0x263238, 0, -3.8, 0, true);
  const scr = [];
  for (const x of [-3.5, -1.2, 1.2, 3.5]) {
    const m = f(1.4, 0.8, 0.06, 0, x, -4.2, 1.05, false, {
      mat: new THREE.MeshStandardMaterial({ color: 0x0a2a12, emissive: 0x0f5a24, emissiveIntensity: 0.9 }),
    });
    m.rotation.x = -0.3;
    scr.push(m);
  }
  /* radar : disque vert et faisceau qui tourne */
  const rd = new THREE.Mesh(
    new THREE.CircleGeometry(0.9, 32),
    new THREE.MeshStandardMaterial({ color: 0x0a2a12, emissive: 0x1b5e20, emissiveIntensity: 1 }),
  );
  rd.rotation.x = -PI / 2;
  rd.position.set(ox, 1.03, oz - 3.6);
  scene.add(rd);
  const beam = new THREE.Mesh(new THREE.PlaneGeometry(0.85, 0.05), new THREE.MeshBasicMaterial({ color: 0x76ff03 }));
  beam.geometry.translate(0.425, 0, 0);
  beam.rotation.x = -PI / 2;
  beam.position.set(ox, 1.04, oz - 3.6);
  scene.add(beam);
  anim(() => {
    beam.rotation.z = PV.t * 2;
    scr.forEach((m, k) => (m.material.emissiveIntensity = 0.7 + 0.3 * Math.sin(PV.t * 3 + k)));
  });
  const c = npc(-2, -2.6, PI, { top: 'long' }, true, 0xffffff, 0x263238);
  c.userData.arms[0].rotation.x = -1;
  npc(2.5, -2.6, PI, { top: 'long' }, false, 0x90caf9, 0x263238);
  seat(0.2, -2.4, PI, 0.5, [0.2, -1], "S'asseoir au pupitre");
  spot(-1, -1.6, 'Écouter la fréquence de la tour', () => {
    tone(1000, 0.08, 0, 'square', 0.04);
    toast('📻 « ' + ATC[Math.floor(Math.random() * ATC.length)] + ' »');
  });
  spot(1.6, -1.6, 'Regarder le radar', () => {
    const lines = PLANES.map(p => {
      const ft = Math.round((p.F.pos.y - 1.25) * 3.281),
        kt = Math.round(p.F.ias * 1.944);
      return (
        `<b>${p.n}</b> : ` + (p.F.onGround ? (kt > 2 ? `roule à ${kt} kt` : 'au sol') : `en vol, ${ft} ft, ${kt} kt`)
      );
    });
    panel('Radar de la tour', '<p>' + lines.join('<br>') + '</p>', () => closeMenu());
  });
}
export function buildAirportInteriors(IT, ITW) {
  buildTerminalInterior(IT);
  buildTowerInterior(ITW);
}
