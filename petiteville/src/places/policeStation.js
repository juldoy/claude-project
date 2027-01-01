import * as THREE from 'three';
import { PV } from '../core/state.js';
import { kaching, noise, tone } from '../audio.js';
import { walkAnim } from '../characters.js';
import { PI, scene } from '../core/engine.js';
import { M, checker, colliders, emit, label } from '../core/textures.js';
import { plook, shell } from './buildings.js';
import { fade } from './doors.js';
import { hpChair, hpSitNpc } from './hospital.js';
import { hold } from '../player/eat.js';
import { rebuildPlayer } from '../player/player.js';
import { jailPlayer } from '../police.js';
import { spots } from './city.js';
import { toast } from '../ui/hud.js';

const pick = a => a[Math.floor(Math.random() * a.length)];

/* ---------- intérieur du poste de police (18 × 14 m, porte au sud) ----------
   Nord-ouest : cellules. Centre : comptoir du sergent. Nord : centre d'appels 911.
   Est : salle des enquêteurs (4 bureaux). Sud-est : salle de pause. Ouest : photo d'identité, vestiaire, attente. */
export function buildPoliceInterior(IP) {
  const S = shell(IP, 18, 14, 0xe3e8ee, checker('#d5dbe1', '#b9c3cc'), 3.2);
  const { f, spot, seat, npc, anim } = S,
    ox = S.ox,
    oz = S.oz;
  const cop = (x, z, rot, fem = false) => npc(x, z, rot, { uniform: 'police' }, fem);
  /* plafonniers */
  for (const [x, z] of [
    [-5, 0],
    [0, 0],
    [5, 0],
    [0, -4.5],
    [5, -4.5],
    [5, 4.5],
    [-5, 4.5],
  ])
    f(1.2, 0.04, 0.5, 0, x, z, 3.12, false, { mat: emit(0xfffbe6), shadow: false });

  /* comptoir d'accueil et sergent */
  f(5, 1.15, 1, 0x37474f, 0, -1.5);
  f(5.2, 0.08, 1.2, 0x90a4ae, 0, -1.5, 1.15, false);
  f(0.45, 0.3, 0.04, 0x111111, 1.4, -1.75, 1.23, false);
  f(0.3, 0.02, 0.4, 0xfafafa, -1.2, -1.5, 1.24, false, { shadow: false });
  {
    const sg = cop(0, -2.6, 0, true);
    anim(() => {
      sg.rotation.y = Math.sin(PV.t * 0.5) * 0.35;
      sg.userData.arms[1].rotation.x = -0.5 - Math.max(0, Math.sin(PV.t * 0.9)) * 0.5;
    });
  }
  spot(
    0,
    -0.3,
    'Parler au sergent',
    () =>
      toast(
        pick([
          "Tout est calme à Petiteville aujourd'hui.",
          "Quelqu'un a vu un orignal au dépanneur?",
          'Pas de ballons dans la face, OK?',
          'Bonne journée, citoyen!',
          'Le chef veut ses rapports avant midi…',
          'Si tu trouves un portefeuille, rapporte-le ici!',
        ]),
      ),
    1.3,
  );

  buildCells(S, IP);

  /* drapeau du Québec près des cellules */
  f(0.05, 2.4, 0.05, 0xb0bec5, -1.8, -6.6, 0, false, { metal: true });
  f(0.3, 0.05, 0.3, 0x546e7a, -1.8, -6.6, 0, true);
  f(0.02, 0.6, 0.9, 0x0d47a1, -1.8, -6.1, 1.7, false, { shadow: false });
  f(0.03, 0.6, 0.1, 0xffffff, -1.8, -6.1, 1.7, false, { shadow: false });
  f(0.03, 0.1, 0.9, 0xffffff, -1.8, -6.1, 1.95, false, { shadow: false });

  /* écran d'ordinateur partagé (une seule texture) */
  const scr = label('DOSSIERS · SPVM-PV', '#0d47a1', '#e3f2fd', 0.5, 0.3, scene);
  scr.visible = false;
  const screen = (x, y, z, rot = 0) => {
    const m = scr.clone();
    m.visible = true;
    m.position.set(ox + x, y, oz + z);
    m.rotation.y = rot;
    scene.add(m);
  };

  /* centre d'appels 911 (mur nord) */
  {
    f(3, 0.06, 0.8, 0x455a64, 0, -6.5, 0.74, true);
    for (const x of [-1.45, 1.45]) f(0.06, 0.74, 0.8, 0x37474f, x, -6.5, 0, false);
    for (const x of [-0.8, 0, 0.8]) {
      f(0.6, 0.38, 0.04, 0x111111, x, -6.75, 0.88, false);
      f(0.06, 0.1, 0.06, 0x263238, x, -6.75, 0.78, false);
      screen(x, 1.07, -6.72);
    }
    f(0.6, 0.02, 0.18, 0x263238, 0, -6.3, 0.8, false);
    f(0.16, 0.08, 0.2, 0x37474f, 0.7, -6.3, 0.8, false);
    f(0.03, 0.25, 0.03, 0x111111, 0.75, -6.3, 0.88, false);
    /* grand plan de la ville au mur */
    f(3.2, 1.3, 0.04, 0x1b5e20, 0, -6.97, 1.5, false, { shadow: false });
    f(3.0, 0.06, 0.05, 0x9e9e9e, 0, -6.95, 2.1, false, { shadow: false });
    f(0.06, 1.1, 0.05, 0x9e9e9e, -0.4, -6.95, 1.6, false, { shadow: false });
    f(0.06, 1.1, 0.05, 0x9e9e9e, 0.9, -6.95, 1.6, false, { shadow: false });
    for (const [x, y, c] of [
      [-1.1, 2.4, 0xff1744],
      [0.3, 1.8, 0x2979ff],
      [1.2, 2.5, 0xffeb3b],
    ])
      f(0.08, 0.08, 0.05, 0, x, -6.94, y, false, { mat: emit(c), shadow: false });
    const lb = label("CENTRE D'APPELS 911", '#b71c1c', '#ffffff', 1.8, 0.3);
    lb.position.set(ox, 2.95, oz - 6.94);
    /* 2 postes : la répartitrice à gauche, une chaise libre à droite pour le joueur */
    hpChair(S, -0.75, -5.6, PI, 0x263238);
    hpChair(S, 0.85, -5.6, PI, 0x263238);
    seat(0.85, -5.6, PI, 0.49, [0.85, -4.6], 'Prendre un appel 911');
    const dsp = cop(-0.75, -5.6, PI, true);
    hpSitNpc(dsp, 0.49);
    anim(() => {
      const t = PV.t;
      dsp.userData.arms[0].rotation.x = -1.0 + Math.sin(t * 7) * 0.05;
      dsp.userData.arms[1].rotation.x = -0.4 - Math.max(0, Math.sin(t * 0.7)) * 1.3;
      dsp.rotation.y = PI + Math.sin(t * 0.4) * 0.2;
    });
    spot(
      2.1,
      -4.6,
      'Écouter la radio de police',
      () => {
        noise(0.35, 1800, 0.25);
        tone(1200, 0.08, 0.4, 'square', 0.05);
        toast(
          pick([
            '📻 Code 10-4, auto 12 en route vers la plage.',
            '📻 Un lama en liberté près de la ferme… toutes les unités!',
            '📻 Accrochage mineur au rond-point, aucun blessé.',
            '📻 Bruit excessif signalé à la discothèque Le Néon.',
            '📻 Vol de beignes au dépanneur. Suspect : moustache poudrée.',
            '📻 Ambulance demandée au stade, un fan a trop crié.',
          ]),
        );
      },
      1.1,
    );
  }

  /* salle des enquêteurs : 4 bureaux, chacun avec écran, clavier et chaise */
  const desk = (x, z) => {
    f(1.6, 0.06, 0.8, 0x6d4c41, x, z, 0.72, true);
    for (const dx of [-0.77, 0.77]) f(0.06, 0.72, 0.8, 0x5d4037, x + dx, z, 0, false);
    f(1.5, 0.4, 0.03, 0x5d4037, x, z - 0.37, 0.3, false);
    f(0.55, 0.36, 0.04, 0x111111, x, z - 0.22, 0.86, false);
    f(0.06, 0.12, 0.06, 0x263238, x, z - 0.24, 0.78, false);
    screen(x, 1.04, z - 0.195);
    f(0.45, 0.02, 0.15, 0x263238, x, z + 0.1, 0.78, false, { shadow: false });
    f(0.3, 0.06, 0.4, 0xfafafa, x - 0.55, z, 0.78, false, { shadow: false });
    f(
      0.08,
      0.1,
      0.08,
      [0xc62828, 0x1565c0, 0xfafafa, 0x2e7d32][Math.abs(Math.round(x * 3 + z)) % 4],
      x + 0.55,
      z + 0.1,
      0.78,
      false,
    );
    return hpChair(S, x, z + 0.85, PI, 0x263238);
  };
  const typing = (p, ph) =>
    anim(() => {
      const t = PV.t + ph;
      p.userData.arms[0].rotation.x = -1.0 + Math.sin(t * 9) * 0.06;
      p.userData.arms[1].rotation.x = -1.0 + Math.sin(t * 9 + 1.7) * 0.06;
      p.rotation.y = PI + Math.sin(t * 0.3) * 0.12;
    });
  /* bureau A : enquêteur qui tape */
  desk(4.3, -5.5);
  typing(hpSitNpc(cop(4.3, -4.65, PI), 0.49), 0);
  /* bureau B : au téléphone */
  desk(7.3, -5.5);
  {
    const p = hpSitNpc(cop(7.3, -4.65, PI, true), 0.49);
    f(0.2, 0.05, 0.12, 0x212121, 7.75, -5.4, 0.78, false);
    anim(() => {
      p.userData.arms[1].rotation.x = -2.2;
      p.userData.arms[1].rotation.z = 0.35;
      if (p.userData.arms[1].userData.fore) p.userData.arms[1].userData.fore.rotation.x = -1.9;
      p.userData.arms[0].rotation.x = -0.9 + Math.sin(PV.t * 2) * 0.1;
      p.rotation.y = PI + Math.sin(PV.t * 0.8) * 0.3;
    });
  }
  /* bureau C : libre pour le joueur */
  {
    const back = desk(4.3, -2.5);
    seat(4.3, -1.65, PI, 0.49, back, "Travailler à l'ordinateur");
  }
  spot(
    3.25,
    -2.5,
    'Consulter les dossiers',
    () =>
      toast(
        pick([
          '🗂️ Dossier 117 : pancarte « Mini-putt » renversée par un chauffard. Non résolu.',
          '🗂️ Dossier 204 : réclamation… un pingouin du zoo dans un bain moussant.',
          '🗂️ Dossier 318 : bijouterie, alarme déclenchée par un chat.',
          '🗂️ Dossier 412 : quelqu’un nage dans la fontaine chaque nuit.',
          '🗂️ Dossier 509 : orignal aperçu au volant d’une moto. À vérifier.',
        ]),
      ),
    0.9,
  );
  /* bureau D : enquêtrice qui tape */
  desk(7.3, -2.5);
  typing(hpSitNpc(cop(7.3, -1.65, PI, true), 0.49), 2.1);
  /* classeurs et tableau d'enquête */
  for (const z of [-0.6, 0.15]) {
    f(0.55, 1.3, 0.7, 0x78909c, 8.68, z, 0, true, { metal: true });
    for (const y of [0.3, 0.72, 1.12]) f(0.02, 0.04, 0.2, 0x37474f, 8.39, z, y, false);
  }
  f(0.04, 1.2, 2.4, 0xfafafa, 8.97, -4, 1.2, false, { shadow: false });
  for (const [z, y, c] of [
    [-4.8, 1.9, 0xffe082],
    [-4.1, 2.1, 0xb3e5fc],
    [-3.4, 1.8, 0xffccbc],
    [-4.4, 1.5, 0xc8e6c9],
    [-3.6, 1.45, 0xffe082],
  ])
    f(0.02, 0.3, 0.25, c, 8.94, z, y, false, { shadow: false });
  f(0.01, 0.02, 1.3, 0xd32f2f, 8.93, -4.1, 1.85, false, { shadow: false });

  /* salle de pause (sud-est) : beignes, café, distributeur d'eau, sofa */
  f(1.2, 0.9, 0.6, 0x8d6e63, 7.8, 4.5);
  {
    const bx2 = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.12, 0.4), M(0xf48fb1, 0.6));
    bx2.position.set(ox + 7.8, 0.96, oz + 4.5);
    scene.add(bx2);
  }
  spot(
    6.6,
    4.5,
    'Prendre un beigne',
    () => {
      hold('donut');
      toast('Un classique du poste!');
    },
    1.2,
  );
  f(0.7, 0.9, 1.6, 0x5d4037, 8.65, 2.6);
  f(0.74, 0.04, 1.64, 0xcfd8dc, 8.65, 2.6, 0.9, false);
  f(0.35, 0.45, 0.35, 0x212121, 8.7, 2.3, 0.94, false);
  f(0.05, 0.05, 0.02, 0, 8.52, 2.3, 1.25, false, { mat: emit(0xff1744) });
  for (const z of [2.85, 3.0, 3.15]) f(0.08, 0.1, 0.08, 0xfafafa, 8.6, z, 0.94, false);
  spot(
    7.6,
    2.6,
    'Prendre un café',
    () => {
      hold('cafe');
      toast('Café de poste… bien noir.');
    },
    1,
  );
  f(0.35, 1.0, 0.35, 0xeceff1, 8.7, 1.2);
  f(0.28, 0.4, 0.28, 0x81d4fa, 8.7, 1.2, 1.0, false);
  spot(
    7.8,
    1.2,
    "Boire de l'eau",
    () => {
      tone(500, 0.12, 0, 'sine', 0.05);
      tone(380, 0.15, 0.15, 'sine', 0.05);
      toast('Glou glou… rafraîchissant!');
    },
    0.8,
  );
  /* sofa de la salle de pause (face au nord) */
  f(2.4, 0.42, 0.8, 0x37474f, 4.6, 6.5, 0, true);
  f(2.4, 0.8, 0.2, 0x37474f, 4.6, 6.9, 0, false);
  for (const dx of [-1.25, 1.25]) f(0.2, 0.62, 0.8, 0x263238, 4.6 + dx, 6.5, 0, false);
  for (const dx of [-0.55, 0.55]) f(1.0, 0.1, 0.62, 0x546e7a, 4.6 + dx, 6.45, 0.42, false, { shadow: false });
  for (const dx of [-0.55, 0.55]) seat(4.6 + dx, 6.45, PI, 0.52, [4.6 + dx, 5.4]);
  /* agent en pause qui boit son café */
  {
    const p = cop(6.9, 3.6, PI / 2 + 0.4);
    anim(() => {
      const k = Math.max(0, Math.sin(PV.t * 0.8));
      p.userData.arms[1].rotation.x = -0.35 - k * 0.45;
      if (p.userData.arms[1].userData.fore) p.userData.arms[1].userData.fore.rotation.x = -1.1 - k * 0.9;
    });
  }
  /* horloge murale */
  {
    const ck = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.05, 20).rotateX(PI / 2), M(0xfafafa, 0.5));
    ck.position.set(ox + 3, 2.45, oz + 6.96);
    scene.add(ck);
    const hand = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.22, 0.01), M(0x111111));
    hand.geometry.translate(0, 0.1, 0);
    hand.position.set(ox + 3, 2.45, oz + 6.92);
    hand.userData.clock = 1;
    scene.add(hand);
    anim(() => (hand.rotation.z = -PV.t * 0.1));
  }

  /* avis de recherche (mur sud) */
  f(3, 1.8, 0.05, 0xfafafa, -4, 6.85, 0.6, false);
  for (let k = 0; k < 4; k++) {
    const pp = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 0.8), M([0xffe082, 0xfff59d, 0xffcc80, 0xffe0b2][k], 0.9));
    pp.position.set(ox - 5.2 + k * 0.8, 1.5, oz + 6.8);
    pp.rotation.y = PI;
    scene.add(pp);
  }
  spot(
    -4,
    5.6,
    'Lire les avis de recherche',
    () =>
      toast(
        pick([
          'RECHERCHÉ : le voleur de tartes de la ferme',
          'RECHERCHÉ : celui qui arrache les bornes-fontaines',
          'RECHERCHÉ : lanceur de ballons dans la face',
          'RECHERCHÉ : le pirate qui a volé le trésor de l’île Corail',
        ]),
      ),
    1.3,
  );
  /* banc d'attente (mur sud, ouest) avec un citoyen qui attend */
  f(2.1, 0.45, 0.5, 0x8d6e63, -7.7, 6.6, 0, true);
  f(2.1, 0.5, 0.08, 0x6d4c41, -7.7, 6.88, 0.45, false);
  for (const x of [-8.4, -7.7]) seat(x, 6.55, PI, 0.45, [x, 5.6], "S'asseoir sur le banc");
  {
    const p = npc(-7.0, 6.55, PI, { top: 't', hat: false, shades: false }, true, 0xab47bc, 0x37474f);
    hpSitNpc(p, 0.45);
    anim(() => {
      p.userData.legs[0].rotation.x = -PI / 2 + Math.max(0, Math.sin(PV.t * 6)) * 0.12;
      p.rotation.y = PI + Math.sin(PV.t * 0.25) * 0.5;
    });
  }

  /* vestiaire : enfiler l'uniforme */
  f(0.6, 2, 1.4, 0x546e7a, -8.6, 0.5);
  spot(
    -7.5,
    0.5,
    "Enfiler l'uniforme de policier",
    () => {
      Object.assign(plook, { uniform: 'police', top: 'long', hat: 'cap', hatC: 0x1d2b4a, skirt: false });
      rebuildPlayer(true);
      kaching();
      toast('Agent ' + pick(['Tremblay', 'Gagnon', 'Roy', 'Côté']) + ', au rapport!');
    },
    1.2,
  );

  /* photo d'identité : toise au mur ouest, appareil sur trépied */
  {
    f(0.04, 1.6, 1.4, 0xeceff1, -8.97, 3.6, 0.5, false, { shadow: false });
    for (let k = 0; k <= 8; k++)
      f(0.02, 0.015, k % 2 ? 0.5 : 1.3, 0x37474f, -8.94, 3.6, 1.2 + k * 0.1, false, { shadow: false });
    const lb = label('POLICE PETITEVILLE', '#1d2b4a', '#ffffff', 1.3, 0.22);
    lb.position.set(ox - 8.93, 2.25, oz + 3.6);
    lb.rotation.y = PI / 2;
    for (const [dx, dz] of [
      [0.2, 0],
      [-0.12, 0.18],
      [-0.12, -0.18],
    ])
      f(0.03, 1.3, 0.03, 0x212121, -5.8 + dx, 3.6 + dz, 0, false);
    f(0.35, 0.3, 0.3, 0x263238, -5.8, 3.6, 1.3, false);
    f(0.15, 0.15, 0.15, 0x111111, -5.98, 3.6, 1.38, false);
    colliders.push({ x0: ox - 6.05, x1: ox - 5.55, z0: oz + 3.35, z1: oz + 3.85, h: 1.6 });
    spot(
      -7.9,
      3.6,
      "Photo d'identité",
      () =>
        fade(() => {
          PV.player.position.set(ox - 8.4, 0, oz + 3.6);
          PV.face = PI / 2;
          PV.snap = true;
          const num = 1000 + Math.floor(Math.random() * 9000);
          noise(0.06, 3000, 0.3, 0.3);
          toast('📸 Clic! De face… Dossier n° ' + num);
          setTimeout(() => {
            PV.face = PI;
            noise(0.06, 3000, 0.3);
            toast('📸 Clic! De profil. Belle photo, citoyen!');
          }, 1600);
        }),
      0.9,
    );
  }

  /* agent qui fait sa ronde devant le comptoir */
  {
    const p = cop(-5.5, 0.7, PI / 2);
    const X0 = -5.5,
      X1 = 5.6,
      T = 18;
    anim(() => {
      const u = (PV.t % T) / T;
      let x, rot, walk;
      if (u < 0.42) [x, rot, walk] = [X0 + (X1 - X0) * (u / 0.42), PI / 2, true];
      else if (u < 0.5) [x, rot, walk] = [X1, 0, false];
      else if (u < 0.92) [x, rot, walk] = [X1 + (X0 - X1) * ((u - 0.5) / 0.42), -PI / 2, true];
      else [x, rot, walk] = [X0, 0, false];
      p.position.x = ox + x;
      p.rotation.y = rot;
      walkAnim(p, walk ? PV.t * 6 : 0, walk ? 0.45 : 0);
    });
  }
}

/* cellules : barreaux, lits et toilettes solides, un détenu dans la cellule 1 */
function buildCells(S, IP) {
  const { f, spot, seat, anim } = S,
    ox = S.ox,
    oz = S.oz;
  const st = 0x2f3a40,
    BZ = -4.8;
  f(6.8, 0.02, 2.2, 0x868c90, -5.6, -5.9, 0.005, false);
  for (const x of [-5.6, -2.25]) f(0.22, 3.2, 2.2, 0x8d9396, x, -5.9, 0, true);
  f(6.8, 3.2, 0.1, 0x9aa0a3, -5.6, -6.95, 0, false);
  for (let x = -8.9; x <= -2.4; x += 0.16) f(0.05, 3.2, 0.05, st, x, BZ, 0, false);
  for (const y of [0.02, 1.0, 2.15, 3.1]) f(6.7, 0.09, 0.11, st, -5.6, BZ, y, false);
  for (const [cx, n] of [
    [-7.3, 1],
    [-3.9, 2],
  ]) {
    for (const dx of [-0.65, 0.65]) f(0.13, 3.2, 0.16, 0x263238, cx + dx, BZ, 0, false);
    f(1.43, 0.13, 0.16, 0x263238, cx, BZ, 2.25, false);
    f(0.2, 0.3, 0.18, 0x546e7a, cx + 0.5, BZ, 1.05, false);
    f(0.04, 0.1, 0.02, 0x111111, cx + 0.5, BZ + 0.1, 1.15, false);
    const gq = new THREE.Group();
    scene.add(gq);
    const lb = label('CELLULE ' + n, '#b71c1c', '#ffffff', 1.3, 0.32, gq);
    lb.position.set(ox + cx, 2.75, oz + BZ + 0.12);
    /* lit (solide, on peut s'y asseoir) */
    f(1.9, 0.08, 0.75, 0x607d8b, cx - 0.35, -6.5, 0.42, true);
    for (const ex of [-1.2, 0.5]) f(0.06, 0.42, 0.7, 0x607d8b, cx + ex, -6.5, 0, false);
    f(1.8, 0.12, 0.68, 0xcfd8dc, cx - 0.35, -6.5, 0.5, false);
    f(1.1, 0.13, 0.7, 0xe65100, cx - 0.05, -6.5, 0.53, false);
    /* toilette en inox (solide) */
    f(0.42, 0.42, 0.48, 0xb0bec5, cx + 1.05, -5.4, 0, true, { metal: true });
    f(0.44, 0.06, 0.5, 0x90a4ae, cx + 1.05, -5.4, 0.42, false);
  }
  /* barreaux : un seul mur solide, non sautable */
  colliders.push({ x0: ox - 9, x1: ox - 2.15, z0: oz + BZ - 0.1, z1: oz + BZ + 0.1, h: 99 });
  PV.POL = { ip: IP, ox, oz };
  seat(-4.3, -6.15, 0, 0.62, [-4.3, -5.5], "S'asseoir sur le lit");
  /* permis même enfermé (le bouton d'action est bloqué en cellule sauf pour les spots `jail`) */
  spots[spots.length - 1].jail = true;
  /* détenu assis sur le lit de la cellule 1 */
  {
    const p = S.npc(-7.6, -6.15, 0, { top: 't', hat: false, shades: false, beard: true }, false, 0xe65100, 0xe65100);
    hpSitNpc(p, 0.62);
    anim(() => {
      const k = Math.max(0, Math.sin(PV.t * 0.35));
      p.userData.arms[0].rotation.x = -0.35 - k * 0.9;
      p.userData.arms[1].rotation.x = -0.35 - k * 0.9;
      p.rotation.y = Math.sin(PV.t * 0.2) * 0.4;
    });
  }
  spot(
    -3.9,
    -4,
    'Visiter la cellule',
    () => jailPlayer('Clac! 🔒 La porte se referme… tu es pris pour 20 secondes!'),
    1.2,
  );
  spot(
    -7.3,
    -4,
    'Parler au détenu',
    () =>
      toast(
        pick([
          "C'est pas moi! J'ai juste emprunté le camion de pompiers…",
          "Psst… t'aurais pas un beigne?",
          'Je voulais juste nager dans la fontaine!',
          'Mon avocat arrive… je pense.',
        ]),
      ),
    1.1,
  );
}
