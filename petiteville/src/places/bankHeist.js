/* ---------- Le coup de la banque (mission de vol) ----------
   1. Le Renard (type louche dans le hall) propose le coup.
   2. Voler la carte d'accès du directeur qui fait sa ronde : par derrière, sans qu'il te voie (cône de vue).
      Il remarque la disparition après 90 s : alarme silencieuse si le coffre n'est pas encore ouvert.
   3. Porte sécurisée (carte) → corridor gardé par 2 caméras qui balaient le plancher (cône rouge).
      Panneau électrique : répéter la séquence de fils pour couper les caméras. Repéré = alarme silencieuse.
   4. Roue du coffre : 3 goupilles, appuyer quand l'aiguille passe dans la zone verte. Raté = bruit + soupçons.
   5. Coffre ouvert = alarme : liasses, lingots (lourds : tu ralentis), vitrine de diamants (la police arrive plus vite).
   6. La police arrive (autos qui te poursuivent) : être à plus de 130 m de toutes les autos pendant 8 s pour garder le magot.
      Attrapé = cellule, magot perdu. */
import * as THREE from 'three';
import { PV } from '../core/state.js';
import { kaching, noise, tone } from '../audio.js';
import { SKINS, person, walkAnim } from '../characters.js';
import { $, PI, scene } from '../core/engine.js';
import { M, box, colliders, emit } from '../core/textures.js';
import { cars, spots } from './city.js';
import { angDiff } from '../player/player.js';
import { makeCar } from '../vehicles/car.js';
import { arrest } from '../police.js';
import { hud, toast } from '../ui/hud.js';
import { panel } from './casino.js';
import { closeMenu } from '../ui/menus.js';

export const HST = {
  i: -1,
  ox: 0,
  phase: 'off',
  sus: 0 /* soupçons 0..1 */,
  loot: 0,
  gold: 0,
  cool: 0,
  alarm: false,
  policeT: 0,
  cops: [],
  stars: 2,
};
/* routes du centre-ville où les autos de police peuvent apparaître */
const ROADS = [
  [-20, 2],
  [22, -2],
  [-6.6, -30],
  [6.6, -60],
  [60, 2],
  [-50, -2],
  [-110, 2],
  [90, 2],
  [125, 2],
  [-140, -2],
  [6.6, -110],
  [-6.6, -75],
  [150, 0],
  [-170, 0],
  [0, 30],
];
const CAMS = [
  { x: 6.8, z: -6.6, c: 2.68, a: 0.62, p: 5.5 },
  { x: -6.8, z: -10.8, c: -1.0, a: 0.42, p: 6.5 },
];
const CAM_R = 8,
  CAM_HALF = 0.36;
const MGR_PATH = [
  [-5.6, 4.4],
  [-5.6, -0.4],
  [-0.9, -0.4],
  [-0.9, 4.4],
];

function wall(w, d, x, z, c = 0xcfd6dc, h = 2.6) {
  box(w, h, d, c, HST.ox + x, 0, z);
  colliders.push({ x0: HST.ox + x - w / 2, x1: HST.ox + x + w / 2, z0: z - d / 2, z1: z + d / 2, h: 99 });
}
function addSpot(x, z, r, label, act, cond) {
  const s = { x: HST.ox + x, z, r, where: HST.i, label, act, cond };
  spots.push(s);
  return s;
}

/* appelé par buildInterior (interiors.js) pour la banque : salle des coffres derrière le hall */
export function buildBankHeist(i) {
  HST.i = i;
  HST.ox = 1000 + i * 50;
  const ox = HST.ox;
  /* sols du corridor de sécurité et du coffre */
  box(14, 0.1, 4.8, 0x5f6a72, ox, -0.1, -8.7, { shadow: false });
  box(7, 0.1, 5.8, 0x8d969c, ox, -0.1, -14.2, { shadow: false });
  /* corridor (z -6.3 … -11) */
  wall(0.3, 5, -7.15, -8.7);
  wall(0.3, 5, 7.15, -8.7);
  wall(5.9, 0.3, -4.35, -11.15, 0xb8c0c6);
  wall(5.9, 0.3, 4.35, -11.15, 0xb8c0c6);
  box(2.6, 0.2, 0.3, 0xb8c0c6, ox, 2.4, -11.15);
  /* coffre (z -11.3 … -17) */
  wall(0.3, 5.9, -3.65, -14.2, 0x9aa3a8);
  wall(0.3, 5.9, 3.65, -14.2, 0x9aa3a8);
  wall(7.6, 0.3, 0, -17.15, 0x9aa3a8);
  /* porte sécurisée (dans l'ouverture du mur du hall, x 3.3 … 5.7) */
  HST.sdoor = box(2.4, 2.5, 0.14, 0x6f7b84, ox + 4.5, 0, -6.3);
  HST.sdoor.material = M(0x6f7b84, 0.35, 0.6);
  HST.sdoor.userData.heist = 1;
  HST.sdoorC = { x0: ox + 3.3, x1: ox + 5.7, z0: -6.45, z1: -6.0, h: 99 };
  colliders.push(HST.sdoorC);
  box(0.2, 0.3, 0.08, 0x263238, ox + 6.1, 1.1, -5.98);
  HST.led = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 0.03), emit(0xff1744));
  HST.led.position.set(ox + 6.1, 1.35, -5.93);
  HST.led.userData.heist = 1;
  scene.add(HST.led);
  {
    const s = box(1.6, 0.3, 0.05, 0xc62828, ox + 4.5, 2.5, -5.98);
    s.userData.heist = 1;
  }
  /* porte ronde du coffre, pivot sur le bord ouest */
  HST.vpiv = new THREE.Group();
  HST.vpiv.position.set(ox - 1.25, 0, -11.15);
  HST.vpiv.userData.heist = 1;
  scene.add(HST.vpiv);
  {
    const d = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 1.2, 0.35, 28), M(0xa7b0b5, 0.3, 0.85));
    d.rotation.x = PI / 2;
    d.position.set(1.25, 1.25, 0.05);
    d.castShadow = true;
    HST.vpiv.add(d);
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.2, 14), M(0x37474f, 0.3, 0.8));
    hub.rotation.x = PI / 2;
    hub.position.set(1.25, 1.25, 0.32);
    HST.vpiv.add(hub);
    HST.wheel = new THREE.Group();
    HST.wheel.position.set(1.25, 1.25, 0.42);
    HST.vpiv.add(HST.wheel);
    for (let k = 0; k < 3; k++) {
      const s = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.07, 0.07), M(0xcfd8dc, 0.25, 0.9));
      s.rotation.z = (k * PI) / 3;
      HST.wheel.add(s);
    }
  }
  HST.vdoorC = { x0: ox - 1.3, x1: ox + 1.3, z0: -11.3, z1: -11.0, h: 99 };
  colliders.push(HST.vdoorC);
  /* porte ouverte : rabattue dans le corridor, contre le mur ouest de l'ouverture (solide) */
  HST.vopenC = { x0: ox - 2.2, x1: ox - 1.1, z0: -11.0, z1: -8.7, h: 99 };
  /* caméras de surveillance + cône balayé au sol */
  HST.camO = CAMS.map(c => {
    const g = new THREE.Group();
    g.position.set(ox + c.x, 2.35, c.z);
    g.userData.heist = 1;
    const b = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.18, 0.18), M(0xeceff1, 0.4));
    b.position.x = 0.2;
    g.add(b);
    const l = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, 0.05), emit(0xff1744));
    l.position.set(0.43, 0.02, 0);
    g.add(l);
    scene.add(g);
    const geo = new THREE.CircleGeometry(CAM_R, 14, -CAM_HALF, CAM_HALF * 2);
    geo.rotateX(-PI / 2);
    const cone = new THREE.Mesh(
      geo,
      new THREE.MeshBasicMaterial({ color: 0xff1744, transparent: true, opacity: 0.22, depthWrite: false }),
    );
    cone.position.set(ox + c.x, 0.03, c.z);
    cone.userData.heist = 1;
    cone.userData.noGrid = 1;
    scene.add(cone);
    return { g, cone, l, ang: c.c };
  });
  /* panneau électrique (mur du fond, à l'ouest de la porte du coffre) */
  box(0.9, 1.2, 0.15, 0x546e7a, ox - 4, 0.8, -10.93);
  {
    const t = box(0.5, 0.08, 0.02, 0xfdd835, ox - 4, 1.75, -10.85);
    t.userData.heist = 1;
  }
  /* coffre : étagères de liasses, table de lingots, vitrine de diamants */
  const cashM = M(0x2e7d32, 0.8),
    goldM = M(0xffc83d, 0.35, 0.55);
  HST.piles = [];
  for (const sx of [-1, 1])
    for (const z of [-12.5, -14, -15.5]) {
      box(0.6, 1.4, 1.2, 0x5d4037, ox + sx * 3.15, 0, z);
      colliders.push({ x0: ox + sx * 3.15 - 0.3, x1: ox + sx * 3.15 + 0.3, z0: z - 0.6, z1: z + 0.6, h: 99 });
      const g = new THREE.Group();
      g.position.set(ox + sx * 3.1, 1.4, z);
      g.userData.heist = 1;
      for (let k = 0; k < 6; k++) {
        const c = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.12, 0.45), cashM);
        c.position.set((k % 2) * 0.18 - 0.09, 0.06 + Math.floor(k / 2) * 0.13, ((k * 7) % 3) * 0.3 - 0.3);
        g.add(c);
      }
      scene.add(g);
      const pile = { g, taken: false };
      HST.piles.push(pile);
      addSpot(
        sx * 2.35,
        z,
        1.0,
        '💵 Remplir le sac (+35 $)',
        () => takeLoot(pile, 35, 'Liasses dans le sac!'),
        () => HST.phase === 'loot' && !pile.taken,
      );
    }
  box(1.8, 0.9, 1, 0x455a64, ox, 0, -14.6);
  colliders.push({ x0: ox - 0.9, x1: ox + 0.9, z0: -15.1, z1: -14.1, h: 99 });
  HST.bars = [];
  for (let k = 0; k < 3; k++) {
    const g = new THREE.Group();
    g.position.set(ox - 0.55 + k * 0.55, 0.9, -14.6);
    g.userData.heist = 1;
    for (let j = 0; j < 3; j++) {
      const b = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.1, 0.18), goldM);
      b.position.set(0, 0.05 + Math.floor(j / 2) * 0.1, (j % 2) * 0.2 - 0.1 + (j === 2 ? 0.1 : 0));
      g.add(b);
    }
    scene.add(g);
    HST.bars.push({ g, taken: false });
  }
  addSpot(
    0,
    -13.5,
    1.1,
    () => '🥇 Prendre un lingot (+80 $, lourd) · ' + HST.bars.filter(b => !b.taken).length,
    () => {
      const b = HST.bars.find(q => !q.taken);
      if (!b || HST.phase !== 'loot') return;
      HST.gold++;
      PV.heavy = Math.max(0.64, 1 - 0.12 * HST.gold);
      takeLoot(b, 80, 'Lingot dans le sac… il est lourd! Tu cours moins vite.');
    },
    () => HST.phase === 'loot' && HST.bars.some(b => !b.taken),
  );
  box(0.9, 1, 0.6, 0x263238, ox, 0, -16.6);
  colliders.push({ x0: ox - 0.45, x1: ox + 0.45, z0: -16.9, z1: -16.3, h: 99 });
  HST.case = new THREE.Mesh(
    new THREE.BoxGeometry(0.8, 0.5, 0.5),
    new THREE.MeshStandardMaterial({ color: 0xb3e5fc, transparent: true, opacity: 0.35, roughness: 0.05 }),
  );
  HST.case.position.set(ox, 1.25, -16.6);
  HST.case.userData.heist = 1;
  scene.add(HST.case);
  HST.gems = new THREE.Group();
  HST.gems.position.set(ox, 1.08, -16.6);
  HST.gems.userData.heist = 1;
  for (let k = 0; k < 5; k++) {
    const g = new THREE.Mesh(new THREE.OctahedronGeometry(0.06), M(0xe1f5fe, 0.05, 0.3));
    g.position.set(-0.24 + k * 0.12, 0.05, (k % 2) * 0.1 - 0.05);
    HST.gems.add(g);
  }
  scene.add(HST.gems);
  HST.gemsTaken = false;
  addSpot(
    0,
    -15.8,
    0.9,
    '💎 Briser la vitrine (+150 $, police plus vite)',
    () => {
      if (HST.phase !== 'loot' || HST.gemsTaken) return;
      HST.gemsTaken = true;
      HST.case.visible = HST.gems.visible = false;
      noise(0.35, 4000, 0.5);
      HST.loot += 150;
      HST.policeT -= 12;
      HST.stars = Math.min(4, HST.stars + 1);
      toast('💎 Diamants! La vitre déclenche un 2e signal : la police arrive plus vite!');
    },
    () => HST.phase === 'loot' && !HST.gemsTaken,
  );
  /* gyrophares rouges (allumés pendant l'alarme) */
  HST.beacons = [
    [-6.9, -5.9],
    [6.9, 5.9],
    [0, -10.95],
  ].map(([x, z]) => {
    const m = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 6), emit(0xff1744));
    m.position.set(ox + x, 2.45, z);
    m.visible = false;
    m.userData.heist = 1;
    scene.add(m);
    return m;
  });

  /* le Renard : propose le coup */
  {
    const r = person(0x263238, 0x1b1b1b, SKINS[3], 0x111111, false, {
      top: 'hoodie',
      hat: true,
      shades: true,
      build: 'fit',
    });
    r.position.set(ox - 6.3, 0, 2.6);
    r.rotation.y = PI / 2;
    r.userData.arms[0].rotation.set(-0.3, 0, -0.5);
    r.userData.arms[1].rotation.set(-0.3, 0, 0.5);
    HST.fox = r;
    addSpot(-5.6, 2.6, 1.5, () => (HST.phase === 'off' ? '🕶️ Parler au Renard' : '🕶️ Le Renard'), foxTalk);
  }
  /* le directeur et sa carte d'accès */
  {
    const m = person(0x24365a, 0x24365a, SKINS[1], 0xb0b0b0, false, {
      top: 'jacket',
      build: 'avg',
      style: 'slick',
      boss: true,
      plain: true,
      belt: false,
      shoe: 0x111111,
    });
    m.position.set(ox + MGR_PATH[0][0], 0, MGR_PATH[0][1]);
    const card = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.13, 0.02), M(0xffffff, 0.4));
    card.position.set(0.2, 0.95, -0.12);
    m.add(card);
    /* se faire frôler ne doit pas le retourner vers le joueur (indoorShove), sinon on ne peut jamais être derrière lui */
    m.userData.noShove = 1;
    HST.mgr = { g: m, card, k: 1, wait: 1.5, look: 0, ph: 0 };
    HST.mgrSpot = addSpot(0, 0, 1.7, "🤏 Voler la carte d'accès", stealCard, () => HST.phase === 'card' && behindMgr());
    HST.mgrSpot.x = m.position.x;
    HST.mgrSpot.z = m.position.z;
  }
  /* porte, panneau, roue du coffre */
  addSpot(
    4.5,
    -5.5,
    1.3,
    () => (HST.phase === 'door' ? '💳 Passer la carte' : 'Porte réservée aux employés'),
    () => {
      if (HST.phase === 'door') return openSDoor();
      if (HST.phase === 'off' || HST.phase === 'card') toast("🔒 Il faut une carte d'accès.");
    },
    () => HST.phase === 'off' || HST.phase === 'card' || HST.phase === 'door',
  );
  addSpot(
    -4,
    -10.3,
    1.2,
    () => (HST.wires ? '…' : '⚡ Couper les caméras'),
    startWires,
    () => (HST.phase === 'vault' || HST.phase === 'dial') && !HST.camsOff && !HST.alarm,
  );
  addSpot(
    0,
    -10.4,
    1.3,
    () => (HST.dial ? '🔩 STOP! (' + HST.dial.n + '/3)' : '🔩 Forcer la roue du coffre'),
    dialPress,
    () => HST.phase === 'vault' || HST.phase === 'dial',
  );
  /* agent pour les arrestations (caché dans le vide, loin de la rue) */
  HST.cop = person(0, 0, SKINS[2], 0x111111, false, { uniform: 'police', build: 'fit' });
  HST.cop.position.set(ox, 0, -40);
  HST.cop.visible = false;
  /* interface */
  const hd = document.createElement('div');
  hd.id = 'heist';
  hd.hidden = true;
  document.body.appendChild(hd);
  const mg = document.createElement('div');
  mg.id = 'hmg';
  mg.hidden = true;
  mg.innerHTML = '<canvas id="hdial" width="150" height="150"></canvas><div id="hwires"></div><div id="hmsg"></div>';
  document.body.appendChild(mg);
  mg.addEventListener('pointerdown', e => {
    e.stopPropagation();
    const b = e.target.closest('button');
    if (b && HST.wires) wireTap(+b.dataset.w);
  });
  mg.addEventListener('touchstart', e => e.stopPropagation(), { passive: true });
  if (window.__PV_TEST) window.__heist = HST;
}

/* ---------- briefing ---------- */
function foxTalk() {
  if (HST.phase !== 'off')
    return toast(
      {
        card: '🕶️ « La carte est à sa ceinture. Approche par derrière, jamais devant lui. »',
        door: '🕶️ « La porte grise derrière le comptoir. Vite, avant qu’il remarque! »',
        vault: '🕶️ « Coupe les caméras au panneau électrique, sinon c’est l’alarme silencieuse. »',
        dial: '🕶️ « Concentre-toi sur la roue! »',
        loot: '🕶️ « Qu’est-ce que tu fais là?! Prends le magot et sauve-toi! »',
      }[HST.phase] || '🕶️ « Pas maintenant… »',
    );
  if (PV.t < HST.cool)
    return toast('🕶️ « Trop de police dans le coin. Reviens dans ' + Math.ceil(HST.cool - PV.t) + ' s. »');
  const best = +(localStorage.pv_heist_best || 0);
  panel(
    '🕶️ Le Renard · Le coup de la banque',
    `<p class="gres" style="text-align:left;font-size:15px;line-height:1.35">« J'ai un plan pour vider le coffre.<br>
1. Pique la <b>carte d'accès</b> du directeur, par derrière, sans qu'il te voie.<br>
2. Passe la <b>porte sécurisée</b> derrière le comptoir.<br>
3. Évite les <b>caméras</b> (ou coupe-les au panneau électrique).<br>
4. Force la <b>roue du coffre</b> : arrête l'aiguille dans le vert.<br>
5. Prends le magot et <b>sème la police</b> (130 m pendant 8 s). »</p>
${best ? `<p class="gres">Ton record : ${best} $</p>` : ''}
<button data-a="go"><b>Accepter le coup</b><span>💰</span></button><button data-a="no"><b>Pas maintenant</b></button>`,
    a => {
      closeMenu();
      if (a === 'go') startHeist();
    },
  );
}
function dropCol(c) {
  const k = colliders.indexOf(c);
  if (k >= 0) colliders.splice(k, 1);
}
function resetBank() {
  HST.sdoor.position.x = HST.ox + 4.5;
  if (!colliders.includes(HST.sdoorC)) colliders.push(HST.sdoorC);
  HST.vpiv.rotation.y = 0;
  dropCol(HST.vopenC);
  if (!colliders.includes(HST.vdoorC)) colliders.push(HST.vdoorC);
  HST.led.material = emit(0xff1744);
  HST.piles.forEach(p => ((p.taken = false), (p.g.visible = true)));
  HST.bars.forEach(p => ((p.taken = false), (p.g.visible = true)));
  HST.gemsTaken = false;
  HST.case.visible = HST.gems.visible = true;
  HST.camO.forEach(c => (c.cone.visible = c.l.visible = true));
  HST.mgr.card.visible = true;
  HST.beacons.forEach(b => (b.visible = false));
}
function startHeist() {
  resetBank();
  Object.assign(HST, {
    phase: 'card',
    sus: 0,
    loot: 0,

    gold: 0,
    alarm: false,
    silent: false,
    policeT: 0,
    noticeT: 0,
    camsOff: false,
    dial: null,
    wires: null,
    stars: 2,
    t0: PV.t,
    far: 0,
    caught: 0,
  });
  PV.heavy = 1;
  $('heist').hidden = false;
  tone(220, 0.25, 0, 'triangle', 0.08);
  tone(330, 0.3, 0.25, 'triangle', 0.08);
  toast("🕶️ C'est parti. Le directeur fait sa ronde dans le hall : vole sa carte par derrière!");
}

/* ---------- étape 1 : le directeur ---------- */
function mgrFwd() {
  const r = HST.mgr.g.rotation.y;
  return [Math.sin(r), Math.cos(r)];
}
function behindMgr() {
  const g = HST.mgr.g.position,
    P = PV.player.position,
    dx = P.x - g.x,
    dz = P.z - g.z,
    d = Math.hypot(dx, dz) || 1,
    [fx, fz] = mgrFwd();
  return (dx * fx + dz * fz) / d < -0.2;
}
function mgrSees() {
  const g = HST.mgr.g.position,
    P = PV.player.position,
    dx = P.x - g.x,
    dz = P.z - g.z,
    d = Math.hypot(dx, dz);
  if (d > 5.5 || d < 0.01) return 0;
  const [fx, fz] = mgrFwd(),
    c = (dx * fx + dz * fz) / d;
  return c > Math.cos(1.05) ? 1 - d / 7 : 0;
}
function stealCard() {
  if (HST.phase !== 'card' || !behindMgr()) return;
  HST.mgr.card.visible = false;
  HST.phase = 'door';
  HST.noticeT = PV.t + 90;
  noise(0.08, 3000, 0.2);
  tone(880, 0.1, 0, 'sine', 0.06);
  toast('💳 Carte volée! Il va s’en rendre compte dans 90 s. Vite, la porte grise derrière le comptoir!');
}
function updateMgr(dt) {
  const m = HST.mgr,
    g = m.g;
  if (m.wait > 0) {
    m.wait -= dt;
    /* regarde autour de lui */
    g.rotation.y += Math.sin(PV.t * 1.3) * dt * 1.4;
    walkAnim(g, 0, 0);
  } else if (m.look > 0) {
    m.look -= dt;
    walkAnim(g, 0, 0);
    if (m.look <= 0) m.turnBack = true;
  } else {
    const [tx, tz] = MGR_PATH[m.k],
      wx = HST.ox + tx,
      dx = wx - g.position.x,
      dz = tz - g.position.z,
      d = Math.hypot(dx, dz);
    if (d < 0.08) {
      m.k = (m.k + 1) % MGR_PATH.length;
      m.wait = 1.8 + Math.random() * 1.6;
    } else {
      const a = Math.atan2(dx, dz);
      g.rotation.y += angDiff(g.rotation.y, a) * Math.min(1, dt * (m.turnBack ? 3 : 8));
      if (Math.abs(angDiff(g.rotation.y, a)) < 0.4) {
        m.turnBack = false;
        const s = Math.min(d, 1.15 * dt);
        g.position.x += (dx / d) * s;
        g.position.z += (dz / d) * s;
        m.ph += dt * 6;
        walkAnim(g, m.ph, 0.6);
      }
      /* se retourne parfois en marchant */
      if (PV.t > (m.nextLook || 0)) {
        m.nextLook = PV.t + 2.5;
        if (Math.random() < 0.15) {
          m.look = 1.4;
          g.rotation.y += PI;
        }
      }
    }
  }
  HST.mgrSpot.x = g.position.x;
  HST.mgrSpot.z = g.position.z;
}

/* ---------- étape 2 : porte sécurisée ---------- */
function openSDoor() {
  HST.phase = 'vault';
  HST.led.material = emit(0x00e676);
  /* retirer le collider tout de suite : physics() ne purge pas les colliders « dead » quand on est à pied à l'intérieur */
  dropCol(HST.sdoorC);
  HST.doorAnim = PV.t;
  tone(1320, 0.08, 0, 'square', 0.05);
  tone(1760, 0.12, 0.1, 'square', 0.05);
  noise(0.6, 600, 0.15, 0.1);
  toast('Bip! La porte glisse. Attention aux caméras : reste hors des cônes rouges!');
}

/* ---------- étape 3 : caméras + panneau électrique ---------- */
const WCOL = ['#e53935', '#1e88e5', '#fdd835', '#43a047'];
function showMg(on) {
  $('hmg').hidden = !on;
  document.body.classList.toggle('hmgOn', on);
}
function startWires() {
  if (HST.wires || (HST.phase !== 'vault' && HST.phase !== 'dial') || HST.camsOff || HST.alarm) return;
  const seq = Array.from({ length: 4 }, () => Math.floor(Math.random() * 4));
  HST.wires = { seq, k: 0, show: PV.t, err: 0 };
  $('hdial').style.display = 'none';
  $('hwires').innerHTML = WCOL.map((c, i) => `<button data-w="${i}" style="background:${c}"></button>`).join('');
  $('hmsg').textContent = 'Mémorise la séquence…';
  showMg(true);
}
function wireTap(w) {
  const W = HST.wires;
  if (!W || PV.t < W.show + W.seq.length * 0.7 + 0.2) return;
  const btn = $('hwires').children[w];
  btn.classList.add('cut');
  setTimeout(() => btn.classList.remove('cut'), 180);
  if (w === W.seq[W.k]) {
    tone(600 + W.k * 150, 0.08, 0, 'square', 0.05);
    W.k++;
    $('hmsg').textContent = '✂ ' + W.k + '/' + W.seq.length;
    if (W.k >= W.seq.length) {
      HST.wires = null;
      HST.camsOff = true;
      HST.camO.forEach(c => (c.cone.visible = c.l.visible = false));
      noise(0.4, 300, 0.4);
      showMg(false);
      toast('⚡ Caméras coupées! À la roue du coffre.');
    }
  } else {
    noise(0.25, 5000, 0.5);
    tone(120, 0.3, 0, 'sawtooth', 0.08);
    HST.sus = Math.min(1, HST.sus + 0.3);
    W.seq = Array.from({ length: 4 }, () => Math.floor(Math.random() * 4));
    W.k = 0;
    W.show = PV.t + 0.4;
    $('hmsg').textContent = '⚡ Étincelles! Nouvelle séquence…';
  }
}
function updateWires() {
  const W = HST.wires;
  if (!W) return;
  const P = PV.player.position;
  if (Math.hypot(P.x - (HST.ox - 4), P.z + 10.3) > 2.2 || HST.alarm) {
    HST.wires = null;
    showMg(false);
    return;
  }
  const e = PV.t - W.show,
    k = Math.floor(e / 0.7),
    btns = $('hwires').children;
  for (let i = 0; i < 4; i++)
    btns[i].classList.toggle('lit', e >= 0 && k < W.seq.length && W.seq[k] === i && e - k * 0.7 < 0.5);
  if (e >= W.seq.length * 0.7 && W.k === 0 && !W.told) {
    W.told = true;
    $('hmsg').textContent = 'À toi! Touche les fils dans le même ordre.';
  }
  if (e < W.seq.length * 0.7) W.told = false;
}
function updateCams(dt) {
  const P = PV.player.position;
  let seen = false;
  CAMS.forEach((c, k) => {
    const o = HST.camO[k];
    o.ang = c.c + Math.sin((PV.t * 2 * PI) / c.p) * c.a;
    o.cone.rotation.y = o.ang;
    o.g.rotation.y = o.ang;
    if (HST.camsOff) return;
    const dx = P.x - (HST.ox + c.x),
      dz = P.z - c.z,
      d = Math.hypot(dx, dz);
    if (d < CAM_R && Math.abs(angDiff(o.ang, Math.atan2(-dz, dx))) < CAM_HALF) seen = true;
  });
  if (!seen && HST.phase !== 'card') HST.sus = Math.max(0, HST.sus - dt * 0.08);
  if (seen && P.z < -6.3) {
    HST.sus = Math.min(1, HST.sus + dt * 0.75);
    if (PV.t > (HST.beepT || 0)) {
      HST.beepT = PV.t + 0.3;
      tone(1500, 0.05, 0, 'square', 0.03);
    }
  }
}

/* ---------- étape 4 : la roue du coffre ---------- */
function dialPress() {
  if (HST.phase !== 'vault' && HST.phase !== 'dial') return;
  if (HST.phase === 'vault') {
    HST.phase = 'dial';
    HST.dial = { n: 0, a: Math.random() * 6, dir: 1, cd: 0 };
    newPin();
    $('hdial').style.display = 'block';
    $('hwires').innerHTML = '';
    $('hmsg').textContent = 'Appuie quand l’aiguille est dans le vert';
    showMg(true);
    return;
  }
  const D = HST.dial;
  if (!D || PV.t < D.cd) return;
  D.cd = PV.t + 0.35;
  if (Math.abs(angDiff(D.a, D.tc)) < D.tw / 2) {
    D.n++;
    noise(0.06, 2500, 0.4);
    tone(300 + D.n * 120, 0.12, 0, 'triangle', 0.1);
    HST.wheel.rotation.z += 0.8;
    if (D.n >= 3) return openVault();
    newPin();
    $('hmsg').textContent = 'Clic! Goupille ' + D.n + '/3';
  } else {
    noise(0.3, 220, 0.7);
    tone(90, 0.25, 0, 'square', 0.08);
    HST.sus = Math.min(1, HST.sus + 0.22);
    $('hmsg').textContent = 'CLANG! Trop de bruit…';
  }
}
function newPin() {
  const D = HST.dial;
  D.tw = [0.95, 0.7, 0.48][D.n];
  D.sp = [2.6, 3.3, 4.1][D.n];
  D.tc = D.a + PI * (0.6 + Math.random() * 0.8) * (Math.random() < 0.5 ? 1 : -1);
  D.dir = -D.dir;
}
function updateDial(dt) {
  const D = HST.dial;
  if (!D) return;
  const P = PV.player.position;
  if (Math.hypot(P.x - HST.ox, P.z + 10.4) > 2.2) {
    HST.dial = null;
    HST.phase = 'vault';
    showMg(false);
    return;
  }
  D.a += D.dir * D.sp * dt;
  const cv = $('hdial'),
    g = cv.getContext('2d'),
    c = 75;
  g.clearRect(0, 0, 150, 150);
  g.lineWidth = 14;
  g.strokeStyle = '#37474f';
  g.beginPath();
  g.arc(c, c, 58, 0, 2 * PI);
  g.stroke();
  g.strokeStyle = '#00e676';
  g.beginPath();
  g.arc(c, c, 58, D.tc - D.tw / 2 - PI / 2, D.tc + D.tw / 2 - PI / 2);
  g.stroke();
  g.fillStyle = '#cfd8dc';
  g.beginPath();
  g.arc(c, c, 10, 0, 2 * PI);
  g.fill();
  g.strokeStyle = '#ff5252';
  g.lineWidth = 5;
  g.beginPath();
  g.moveTo(c, c);
  g.lineTo(c + Math.sin(D.a) * 62, c - Math.cos(D.a) * 62);
  g.stroke();
  g.fillStyle = '#fff';
  g.font = '15px sans-serif';
  g.textAlign = 'center';
  g.fillText(D.n + '/3', c, c + 34);
}
function openVault() {
  HST.dial = null;
  showMg(false);
  HST.phase = 'loot';
  dropCol(HST.vdoorC);
  colliders.push(HST.vopenC);
  HST.vAnim = PV.t;
  noise(1.2, 160, 0.5);
  raiseAlarm(false);
  toast('🚨 Le coffre s’ouvre… et l’alarme sonne! Remplis le sac et sauve-toi!');
}
function raiseAlarm(silent) {
  if (HST.alarm) return;
  if (silent) {
    if (HST.silent) return;
    HST.silent = true;
    HST.stars = Math.min(4, HST.stars + 1);
    HST.policeT = PV.t + 40;
    toast('📡 Repéré! Alarme silencieuse : la police arrive dans 40 s.');
    return;
  }
  HST.alarm = true;
  HST.beacons.forEach(b => (b.visible = true));
  HST.policeT = HST.silent ? Math.min(HST.policeT, PV.t + 45) : PV.t + 45;
}
function takeLoot(o, v, msg) {
  if (HST.phase !== 'loot' || o.taken) return;
  o.taken = true;
  o.g.visible = false;
  HST.loot += v;
  kaching();
  toast(msg + ' 💰 ' + HST.loot + ' $');
}

/* ---------- étape 6 : poursuite ---------- */
function farFrom(x, z) {
  const p = PV.driving ? PV.car.position : PV.player.position;
  return Math.hypot(x - p.x, z - p.z);
}
function policeArrive() {
  HST.phase = 'chase';
  HST.chaseT = PV.t;
  HST.far = 0;
  const inBank = PV.inside === HST.i;
  const p = inBank ? { x: 36, z: -8 } : PV.driving ? PV.car.position : PV.player.position;
  const pool = ROADS.map(([x, z]) => ({ x, z, d: Math.hypot(x - p.x, z - p.z) }))
    .filter(r => r.d > (inBank ? 20 : 70) && r.d < 170)
    .sort((a, b) => a.d - b.d);
  const n = HST.stars;
  for (let k = 0; k < n; k++) {
    const r = pool[k % Math.max(1, pool.length)] || { x: 0, z: 0 };
    spawnCop(r.x + (k >= pool.length ? 6 : 0), r.z, p);
  }
  if (inBank) {
    HST.stormT = PV.t + 8;
    toast('🚔 La police encercle la banque! Sors avant qu’elle entre!');
  } else toast('🚔 La police arrive! Sème-la : plus de 130 m pendant 8 s.');
}
function spawnCop(x, z, p) {
  const k = makeCar(0x15171a, 'police'),
    u = k.userData;
  k.position.set(x, 0, z);
  u.h = Math.atan2(p.x - x, p.z - z);
  k.rotation.y = u.h;
  u.spawn = [x, z, u.h];
  u.pursuit = { mode: 0, stuck: 0, rev: 0, tgt: u.h, next: 0, near: [], resp: 0 };
  u.drive = (dt, vf) => copDrive(k, dt, vf);
  cars.push(k);
  HST.cops.push(k);
}
function nearCols(k) {
  const out = [],
    x = k.position.x,
    z = k.position.z;
  for (const c of colliders) {
    if (c.dead || c.fl !== undefined || c.x0 > 900) continue;
    if (c.x1 < x - 24 || c.x0 > x + 24 || c.z1 < z - 24 || c.z0 > z + 24) continue;
    out.push(c);
  }
  return out;
}
function copFree(list, x, z) {
  if (z > 57) return false;
  for (const c of list) {
    const cx = Math.max(c.x0, Math.min(x, c.x1)),
      cz = Math.max(c.z0, Math.min(z, c.z1));
    if ((x - cx) ** 2 + (z - cz) ** 2 < 1.6) return false;
  }
  return true;
}
function copDrive(k, dt, vf) {
  const u = k.userData,
    S = u.pursuit;
  if (PV.inside >= 0 || HST.phase !== 'chase' || PV.JAIL) return [vf * Math.exp(-dt * 3), 0];
  const tgt = PV.driving ? PV.car : PV.player,
    tp = tgt.position,
    lead = PV.driving ? 0.5 : 0;
  const tx = tp.x + (PV.driving ? PV.car.userData.vx * lead : 0),
    tz = tp.z + (PV.driving ? PV.car.userData.vz * lead : 0),
    dx = tx - k.position.x,
    dz = tz - k.position.z,
    d = Math.hypot(dx, dz);
  if (PV.t > S.next) {
    S.next = PV.t + 0.2;
    const list = nearCols(k),
      a = Math.atan2(dx, dz);
    S.tgt = a;
    for (const o of [0, 0.35, -0.35, 0.75, -0.75, 1.15, -1.15, 1.6, -1.6, 2.2, -2.2]) {
      const h = a + o,
        sx = Math.sin(h),
        sz = Math.cos(h),
        x = k.position.x,
        z = k.position.z,
        r = Math.min(9, d);
      if (copFree(list, x + sx * 3, z + sz * 3) && copFree(list, x + sx * r, z + sz * r)) {
        S.tgt = h;
        break;
      }
    }
  }
  /* coincé : marche arrière en braquant à l'opposé */
  if (S.rev > PV.t) {
    const w = -Math.sign(angDiff(u.h, S.tgt) || 1) * 1.4;
    return [Math.max(-7, vf - 16 * dt), w];
  }
  if (Math.abs(vf) < 1.2 && d > 6) S.stuck += dt;
  else S.stuck = Math.max(0, S.stuck - dt);
  if (S.stuck > 1.1) {
    S.stuck = 0;
    S.rev = PV.t + 1.1;
    S.resp++;
    if (S.resp > 4 && d > 60) {
      /* vraiment pris : réapparaît sur une route plus loin */
      const r = ROADS.map(([x, z]) => ({ x, z, d: Math.hypot(x - tp.x, z - tp.z) }))
        .filter(q => q.d > 60 && q.d < 140)
        .sort(() => Math.random() - 0.5)[0];
      if (r) {
        k.position.set(r.x, 0, r.z);
        u.h = Math.atan2(tp.x - r.x, tp.z - r.z);
        u.vx = u.vz = u.w = 0;
        S.resp = 0;
        return [0, 0];
      }
    }
  }
  const da = angDiff(u.h, S.tgt),
    vmax = 17 + 2 * HST.stars,
    want = d < 7 ? Math.min(vmax, 4 + d) : vmax * (Math.abs(da) > 1.2 ? 0.45 : 1);
  vf += Math.sign(want - vf) * Math.min(Math.abs(want - vf), (want > vf ? 13 : 22) * dt);
  const w = Math.max(-1.7, Math.min(1.7, da * 2.8)) * Math.min(1, Math.abs(vf) / 4);
  return [vf, w];
}
function caught(k) {
  if (HST.phase !== 'chase') return;
  HST.phase = 'caught';
  const c = HST.cop,
    P = PV.driving ? PV.car.position : PV.player.position;
  c.position.set(k ? k.position.x * 0.5 + P.x * 0.5 : P.x + 1.2, 0, k ? k.position.z * 0.5 + P.z * 0.5 : P.z);
  c.visible = true;
  const lost = HST.loot;
  arrest({ g: c });
  setTimeout(() => {
    toast('🚓 Attrapé! Le magot de ' + lost + ' $ est saisi. Le Renard a disparu…', 4500);
    endHeist(false);
  }, 1300);
}
function updateChase(dt) {
  const tp = PV.driving ? PV.car.position : PV.player.position;
  let near = 1e9;
  for (const k of HST.cops) {
    if (PV.driving && k === PV.car) continue; /* auto de police volée par le joueur */
    const d = Math.hypot(k.position.x - tp.x, k.position.z - tp.z);
    near = Math.min(near, d);
    const kv = Math.abs(k.userData.vf || 0);
    if (PV.inside < 0 && !PV.JAIL) {
      if (!PV.driving && !PV.swimming && d < 3.6 && kv < 8) return caught(k);
      if (PV.driving && d < 4.6 && Math.abs(PV.car.userData.vf || 0) < 2.5) {
        HST.caught += dt;
        if (HST.caught > 1.8) return caught(k);
      }
    }
  }
  if (!HST.cops.some(k => k !== PV.car && Math.hypot(k.position.x - tp.x, k.position.z - tp.z) < 4.6)) HST.caught = 0;
  HST.near = near;
  /* dans un bâtiment : la police finit par entrer */
  if (PV.inside >= 0) {
    HST.inT = HST.inT || PV.t;
    if (PV.t - HST.inT > 10) {
      HST.inT = 0;
      return caught(null);
    }
  } else HST.inT = 0;
  if (near > 130 && PV.inside < 0) {
    HST.far += dt;
    if (HST.far >= 8) return escaped('Tu as semé la police!');
  } else HST.far = Math.max(0, HST.far - dt * 2);
  if (PV.t - HST.chaseT > 150) return escaped('La police abandonne la poursuite!');
  /* sirènes */
  if (near < 90 && PV.t > (HST.sirT || 0)) {
    HST.sirT = PV.t + 0.5;
    const hi = Math.floor(PV.t * 2) % 2;
    tone(hi ? 960 : 720, 0.45, 0, 'sawtooth', 0.025 * (1 - near / 110));
  }
}
function escaped(msg) {
  const v = HST.loot;
  PV.money += v;
  hud();
  kaching();
  const best = +(localStorage.pv_heist_best || 0);
  if (v > best) localStorage.pv_heist_best = v;
  toast(
    '😎 ' +
      msg +
      ' Tu gardes ' +
      v +
      ' $!' +
      (v > best ? ' Nouveau record!' : '') +
      ' Le Renard te fait un clin d’œil.',
    5500,
  );
  endHeist(true);
}
function endHeist(ok) {
  HST.phase = 'off';
  HST.cool = PV.t + (ok ? 180 : 90);
  HST.dial = HST.wires = null;
  showMg(false);
  PV.heavy = 1;
  $('heist').hidden = true;
  HST.beacons.forEach(b => (b.visible = false));
  HST.mgr.card.visible = true;
  setTimeout(() => {
    HST.cop.visible = false;
    HST.cop.position.set(HST.ox, 0, -40);
  }, 2500);
  for (const k of HST.cops) {
    /* l'auto de police volée par le joueur reste (tous les véhicules se conduisent) */
    if (PV.driving && PV.car === k) {
      k.userData.drive = null;
      k.userData.pursuit = null;
      continue;
    }
    const i = cars.indexOf(k);
    if (i >= 0) cars.splice(i, 1);
    scene.remove(k);
  }
  HST.cops = [];
}
/* annule le coup si on quitte la banque avant l'alarme pendant trop longtemps */
function cancelHeist(msg) {
  toast(msg, 4500);
  endHeist(false);
  HST.cool = PV.t + 20;
}

/* ---------- boucle ---------- */
export function updateHeist(dt) {
  if (HST.i < 0) return;
  const inBank = PV.inside === HST.i;
  if (inBank) {
    updateMgr(dt);
    updateCams(dt);
    if (HST.doorAnim) {
      const k = Math.min(1, (PV.t - HST.doorAnim) / 1.2);
      HST.sdoor.position.x = HST.ox + 4.5 - 2.4 * k;
      if (k >= 1) HST.doorAnim = 0;
    }
    if (HST.vAnim) {
      const k = Math.min(1, (PV.t - HST.vAnim) / 3);
      HST.vpiv.rotation.y = -1.9 * k * k * (3 - 2 * k);
      if (k >= 1) HST.vAnim = 0;
    }
  }
  if (HST.phase === 'off' || HST.phase === 'caught') return;
  updateWires();
  updateDial(dt);
  /* soupçons du directeur */
  if (inBank && (HST.phase === 'card' || HST.phase === 'door')) {
    const s = mgrSees();
    if (s > 0 && HST.phase === 'card') HST.sus = Math.min(1, HST.sus + dt * s * 0.9);
    if (HST.sus >= 1 && HST.phase === 'card') {
      PV.player.position.set(HST.ox, 0, 4.6);
      PV.snap = true;
      return cancelHeist('🧐 « Toi, tu tournes autour de moi depuis tantôt… » Le directeur t’a démasqué! Coup raté.');
    }
  }
  if (!HST.alarm && HST.phase !== 'card' && HST.sus >= 1) raiseAlarm(true);
  if (HST.phase !== 'card' && !inBank && !HST.alarm && !HST.silent && HST.phase !== 'chase') {
    HST.outT = HST.outT || PV.t;
    if (PV.t - HST.outT > 30) return cancelHeist('🕶️ « T’as abandonné? On remet ça plus tard. » Coup annulé.');
  } else HST.outT = 0;
  if (HST.phase === 'card') HST.sus = Math.max(0, HST.sus - dt * 0.05);
  if (HST.noticeT && !HST.alarm && PV.t > HST.noticeT) {
    HST.noticeT = 0;
    if (!HST.silent) {
      HST.sus = 1;
      raiseAlarm(true);
      toast('😠 Le directeur a remarqué que sa carte a disparu! Alarme silencieuse : police dans 40 s.');
    }
  }
  /* alarme */
  if (HST.alarm && (inBank || farFrom(36, -8) < 45) && PV.t > (HST.bellT || 0)) {
    HST.bellT = PV.t + 0.16;
    tone(1250, 0.08, 0, 'square', inBank ? 0.035 : 0.015);
    const on = Math.floor(PV.t * 4) % 2 === 0;
    HST.beacons.forEach(b => (b.visible = on));
  }
  if ((HST.alarm || HST.silent) && HST.phase !== 'chase' && PV.t >= HST.policeT) policeArrive();
  if (HST.phase === 'chase') {
    if (HST.stormT && PV.inside === HST.i && PV.t > HST.stormT) {
      HST.stormT = 0;
      return caught(null);
    }
    if (PV.inside !== HST.i) HST.stormT = 0;
    updateChase(dt);
    if (HST.phase !== 'chase') return;
  }
  if (PV.t > (HST.hudT || 0)) {
    HST.hudT = PV.t + 0.2;
    heistHud();
  }
}
const OBJ = {
  card: 'Vole la carte du directeur (par derrière)',
  door: 'Passe la carte à la porte grise',
  vault: 'Coupe les caméras ou va à la roue du coffre',
  dial: 'Arrête l’aiguille dans le vert',
  loot: 'Remplis le sac et sauve-toi!',
  chase: 'Sème la police!',
};
function heistHud() {
  const t = Math.max(0, Math.ceil(HST.policeT - PV.t)),
    parts = ['⭐'.repeat(HST.stars), '💰 ' + HST.loot + ' $'];
  if ((HST.alarm || HST.silent) && HST.phase !== 'chase') parts.push('🚔 ' + t + ' s');
  if (HST.phase === 'door' && HST.noticeT) parts.push('💳 ' + Math.max(0, Math.ceil(HST.noticeT - PV.t)) + ' s');
  if (HST.phase === 'chase')
    parts.push(HST.near > 130 ? '✅ ' + Math.ceil(8 - HST.far) + ' s' : '🚔 ' + Math.round(HST.near) + ' m');
  const sus =
    HST.phase === 'chase' || HST.alarm
      ? ''
      : `<div class="hsus"><i style="width:${Math.round(HST.sus * 100)}%"></i></div>`;
  $('heist').innerHTML = `<b>${OBJ[HST.phase] || ''}</b><span>${parts.join(' · ')}</span>${sus}`;
}
