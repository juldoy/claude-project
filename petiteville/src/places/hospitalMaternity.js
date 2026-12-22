import * as THREE from 'three';
import { PV } from '../core/state.js';
import { noise, tone } from '../audio.js';
import { SKINS, gc } from '../characters.js';
import { PI, scene } from '../core/engine.js';
import { M, emit, label } from '../core/textures.js';
import { hpBed, hpGlass, hpLieNpc, hpMonitor, hpSitNpc, hpStaff } from './hospital.js';
import { wallZ } from './hospitalFloors.js';
import { setFx } from '../player/eat.js';
import { setPose } from '../player/player.js';
import { toast } from '../ui/hud.js';

/* ---------- Maternité (3e étage de l'hôpital) ----------
   Pouponnière (x -16..-7, z -10..-1, porte à x -8.5) : bercer un bébé, donner le biberon, changer la couche,
   donner le bain, peser un bébé. Salle de naissance (x 3..9.3, z 0..6) : on encourage la maman, le bébé naît. */

/* bébé emmailloté (tête vers -z) */
function hpBundle(c, skin) {
  const g = new THREE.Group();
  const bd = new THREE.Mesh(
    gc('hpbaby', () => new THREE.CapsuleGeometry(0.09, 0.2, 4, 8).rotateX(PI / 2)),
    M(c, 0.8),
  );
  const hd = new THREE.Mesh(
    gc('hpbhd', () => new THREE.SphereGeometry(0.075, 10, 8)),
    M(skin, 0.7),
  );
  hd.position.z = -0.19;
  g.add(bd, hd);
  g.userData.baby = 1;
  scene.add(g);
  return g;
}
/* bébé en couche, couché le long de x (tête vers -x), jambes et bras qui gigotent */
function hpNewborn(skin) {
  const g = new THREE.Group(),
    sk = M(skin, 0.7);
  const torso = new THREE.Mesh(
    gc('hpnbt', () => new THREE.CapsuleGeometry(0.07, 0.12, 4, 8).rotateZ(PI / 2)),
    sk,
  );
  const hd = new THREE.Mesh(gc('hpbhd'), sk);
  hd.position.x = -0.17;
  const diaper = new THREE.Mesh(
    gc('hpdiap', () => new THREE.BoxGeometry(0.12, 0.1, 0.15)),
    M(0xffffff, 0.9),
  );
  diaper.position.x = 0.09;
  g.add(torso, hd, diaper);
  const limb = gc('hplimb', () => new THREE.CapsuleGeometry(0.025, 0.09, 3, 6).translate(0, -0.06, 0));
  const legs = [],
    arms = [];
  for (const s of [-1, 1]) {
    const lg = new THREE.Mesh(limb, sk);
    lg.position.set(0.13, 0.02, s * 0.045);
    lg.rotation.z = PI / 2 + 0.4;
    g.add(lg);
    legs.push(lg);
    const ar = new THREE.Mesh(limb, sk);
    ar.position.set(-0.07, 0.03, s * 0.08);
    ar.rotation.x = s * 1.2;
    g.add(ar);
    arms.push(ar);
  }
  g.userData.baby = 1;
  scene.add(g);
  return { g, legs, arms, diaper };
}
function kick(B, t, amp) {
  B.legs.forEach((l, k) => (l.rotation.z = PI / 2 + 0.4 + amp * Math.sin(t * 7 + k * 2)));
  B.arms.forEach((a, k) => (a.rotation.x = (k ? 1 : -1) * (1.2 + amp * 0.6 * Math.sin(t * 5 + k))));
}
function babyCry(when = 0) {
  for (let k = 0; k < 3; k++) {
    tone(620, 0.3, when + k * 0.45, 'sawtooth', 0.025);
    tone(520, 0.15, when + k * 0.45 + 0.3, 'sawtooth', 0.02);
  }
}
function giggle() {
  [880, 988, 1175, 988].forEach((n, k) => tone(n, 0.09, k * 0.1, 'sine', 0.04));
}
/* berceuse de Brahms (simplifiée) */
function lullaby() {
  const N = [392, 392, 466, 392, 392, 466, 392, 466, 622, 587, 523, 523, 466];
  const D = [0.4, 0.4, 1, 0.4, 0.4, 1, 0.4, 0.4, 0.8, 0.8, 0.6, 0.6, 1.2];
  let w = 0;
  N.forEach((n, k) => {
    tone(n, D[k] * 0.95, w, 'sine', 0.05);
    w += D[k] * 0.8;
  });
}
/* berceuse / fauteuil (face à +z, vers la vitre) */
function rocker(S, x, z, c) {
  const { f } = S;
  f(0.6, 0.45, 0.6, c, x, z, 0, true);
  f(0.6, 0.85, 0.06, c, x, z - 0.3, 0.45, false);
  for (const s of [-0.27, 0.27]) f(0.05, 0.25, 0.6, c, x + s, z, 0.55, false);
}

export function buildMaternity(S) {
  const { f, spot, npc, anim, ox, oz } = S;
  /* ----- pouponnière : vitre sur le corridor, porte à droite ----- */
  f(6.8, 0.9, 0.15, 0xf8bbd0, -12.6, -1, 0, true);
  f(6.8, 1.5, 0.05, 0, -12.6, -1, 0.9, false, { mat: hpGlass() });
  f(6.8, 0.6, 0.15, 0xf8bbd0, -12.6, -1, 2.4, false);
  f(0.8, 3, 0.15, 0xf8bbd0, -7.4, -1, 0, true);
  f(1.4, 0.7, 0.15, 0xf8bbd0, -8.5, -1, 2.3, false);
  wallZ(S, -10, -1, -7, 0xf8bbd0);
  f(8.9, 0.01, 8.9, 0xfce4ec, -11.5, -5.5, 0.012, false, { shadow: false });
  {
    const l = label('POUPONNIÈRE · MATERNITÉ', '#ec407a', '#ffffff', 3.4, 0.45);
    l.position.set(ox - 12.6, 2.75, oz - 0.9);
    const d = label('ENTRÉE', '#ec407a', '#ffffff', 1.2, 0.3);
    d.position.set(ox - 8.5, 2.5, oz - 0.9);
  }
  const babies = [];
  for (let r = 0; r < 2; r++)
    for (let k = 0; k < 3; k++) {
      const x = -15.2 + k * 1.8,
        z = -9.1 + r * 1.8;
      f(0.7, 0.62, 0.45, 0xeceff1, x, z, 0, true);
      f(0.66, 0.26, 0.42, 0, x, z, 0.62, false, { mat: hpGlass() });
      const b = hpBundle([0xf8bbd0, 0x90caf9, 0xfff59d][(r + k) % 3], SKINS[(r * 3 + k) % 5]);
      b.position.set(ox + x, 0.74, oz + z);
      babies.push(b);
    }
  let wave = 0;
  spot(
    -12.6,
    -0.2,
    'Regarder les bébés',
    () => {
      wave = 4;
      giggle();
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
  /* infirmière qui berce un bébé */
  rocker(S, -14.8, -3.0, 0x8d6e63);
  const rk = hpSitNpc(hpStaff(S, -14.8, -3.0, 0, 'nurse', true), 0.47);
  const held = hpBundle(0x90caf9, SKINS[1]);
  held.position.set(ox - 14.8, 0.82, oz - 2.72);
  held.rotation.y = PI / 2;
  /* ----- bercer un bébé et donner le biberon (le bébé dans les bras du joueur) ----- */
  rocker(S, -12.6, -3.0, 0xa1887f);
  rocker(S, -10.4, -3.0, 0x7986cb);
  const mine = hpBundle(0xfff59d, SKINS[3]);
  mine.position.set(ox - 12.6, 0.8, oz - 2.7);
  mine.visible = false;
  const bottle = new THREE.Group();
  {
    const b1 = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.14, 10), M(0xffffff, 0.2));
    const b2 = new THREE.Mesh(new THREE.ConeGeometry(0.02, 0.05, 8), M(0xffcc80, 0.5));
    b2.position.y = 0.095;
    bottle.add(b1, b2);
  }
  bottle.position.set(ox - 10.4, 0.9, oz - 2.6);
  bottle.visible = false;
  bottle.userData.baby = 1;
  scene.add(bottle);
  spot(
    -12.6,
    -2.2,
    'Bercer un bébé',
    () => {
      setPose('sit', ox - 12.6, oz - 3.0, 0, 'hprock', [ox - 12.6, oz - 2.0], 0.47);
      lullaby();
    },
    0.8,
  );
  spot(
    -10.4,
    -2.2,
    'Donner le biberon',
    () => setPose('sit', ox - 10.4, oz - 3.0, 0, 'hpfeed', [ox - 10.4, oz - 2.0], 0.47),
    0.8,
  );
  /* ----- table à langer, bain, pèse-bébé (le long du mur est) ----- */
  f(1.4, 0.9, 0.7, 0xffffff, -8.0, -9.3, 0, true);
  f(1.3, 0.08, 0.6, 0xb3e5fc, -8.0, -9.3, 0.9, false);
  for (let k = 0; k < 3; k++)
    f(0.25, 0.15, 0.2, [0xf8bbd0, 0xb3e5fc, 0xfff59d][k], -8.55 + k * 0.3, -9.55, 0.98, false);
  const chg = hpNewborn(SKINS[2]);
  chg.g.position.set(ox - 8.0, 1.03, oz - 9.25);
  f(1.4, 0.85, 0.7, 0xeceff1, -8.0, -7.3, 0, true);
  f(0.85, 0.25, 0.55, 0xffffff, -8.0, -7.3, 0.85, false);
  const water = new THREE.Mesh(
    new THREE.PlaneGeometry(0.75, 0.45),
    new THREE.MeshStandardMaterial({ color: 0x81d4fa, transparent: true, opacity: 0.6, roughness: 0.1 }),
  );
  water.rotation.x = -PI / 2;
  water.position.set(ox - 8.0, 1.05, oz - 7.3);
  water.userData.baby = 1;
  scene.add(water);
  const bath = hpNewborn(SKINS[4]);
  bath.g.position.set(ox - 8.0, 1.1, oz - 7.3);
  const bubbles = [];
  for (let k = 0; k < 7; k++) {
    const b = new THREE.Mesh(
      gc('hpbub', () => new THREE.SphereGeometry(0.04, 8, 6)),
      M(0xffffff, 0.2),
    );
    b.position.set(ox - 8.3 + (k % 4) * 0.2, 1.08, oz - 7.45 + Math.floor(k / 4) * 0.25);
    b.userData.baby = 1;
    scene.add(b);
    bubbles.push(b);
  }
  f(1.4, 0.85, 0.6, 0xeceff1, -8.0, -5.4, 0, true);
  f(0.6, 0.06, 0.4, 0xb0bec5, -8.0, -5.4, 0.85, false);
  const scr = new THREE.Mesh(new THREE.PlaneGeometry(0.22, 0.08), emit(0x263238));
  scr.position.set(ox - 8.0, 0.75, oz - 5.09);
  scene.add(scr);
  const wb = hpBundle(0xf8bbd0, SKINS[0]);
  wb.position.set(ox - 8.0, 1.02, oz - 5.4);
  wb.rotation.y = PI / 2;
  spot(
    -8.0,
    -8.5,
    'Changer la couche',
    () => setPose('stand', ox - 8.0, oz - 8.45, PI, 'hpdiaper', [ox - 8.0, oz - 8.2], 0),
    0.7,
  );
  spot(
    -8.0,
    -6.6,
    'Donner le bain au bébé',
    () => setPose('stand', ox - 8.0, oz - 6.55, PI, 'hpbath', [ox - 8.0, oz - 6.3], 0),
    0.7,
  );
  spot(
    -8.0,
    -4.6,
    'Peser un bébé',
    () => {
      const kg = (2.9 + Math.random() * 1.3).toFixed(2).replace('.', ',');
      scr.material = emit(0x00e676);
      tone(1200, 0.08, 0, 'sine', 0.05);
      tone(1500, 0.12, 0.12, 'sine', 0.05);
      setTimeout(() => (scr.material = emit(0x263238)), 3000);
      toast('Le pèse-bébé indique ' + kg + ' kg. Un beau bébé en santé!');
    },
    0.7,
  );
  /* ----- animations des soins ----- */
  let said = '',
    snd = 0;
  const once = (k, fn) => {
    if (!said.includes('|' + k)) {
      said += '|' + k;
      fn();
    }
  };
  anim(dt => {
    wave = Math.max(0, wave - dt);
    babies.forEach((b, k) => (b.rotation.y = Math.sin(PV.t * (wave > 0 ? 6 : 0.8) + k) * (wave > 0 ? 0.25 : 0.06)));
    const q = Math.sin(PV.t * 1.4) * 0.06;
    rk.rotation.x = q;
    rk.userData.arms.forEach(a => (a.rotation.x = -1.2));
    held.position.y = 0.82 + q * 0.3;
    kick(chg, PV.t, 0.25);
    kick(bath, PV.t * 0.7, 0.15);
    bubbles.forEach((b, k) => b.scale.setScalar(0.8 + 0.3 * Math.sin(PV.t * 2 + k)));
    const P = PV.pose,
      ex = P ? P.extra : '';
    if (!['hprock', 'hpfeed', 'hpdiaper', 'hpbath'].includes(ex)) {
      said = '';
      mine.visible = bottle.visible = false;
      chg.diaper.visible = true;
      chg.diaper.material = M(0xffffff, 0.9);
      return;
    }
    const pl = PV.player,
      A = pl.userData.arms,
      t = P.t,
      fx = Math.sin(PV.face),
      fz = Math.cos(PV.face);
    if (ex === 'hprock' || ex === 'hpfeed') {
      /* le bébé dans les bras, sur les genoux ; le fauteuil berce doucement */
      const rq = ex === 'hprock' ? Math.sin(t * 1.6) * 0.07 : 0;
      pl.rotation.x = rq;
      A[0].rotation.set(-1.15, 0, -0.45);
      A[1].rotation.set(ex === 'hpfeed' ? -1.45 : -1.15, 0, ex === 'hpfeed' ? 0.15 : 0.45);
      mine.visible = true;
      mine.position.set(pl.position.x + fx * 0.3, 0.86 + rq * 0.4, pl.position.z + fz * 0.3);
      mine.rotation.set(0, PV.face + PI / 2, 0.35);
      if (ex === 'hprock') {
        once('r0', () => toast('Tu berces doucement le bébé… 🎵'));
        if (t > 8)
          once('r1', () => (setFx(1.2, 30, 'Cœur tendre'), toast('Chut… le bébé s’est endormi dans tes bras.')));
      } else {
        bottle.visible = t < 7;
        bottle.position.set(pl.position.x + fx * 0.36 - fz * 0.12, 0.98, pl.position.z + fz * 0.36 + fx * 0.12);
        bottle.rotation.set(0, PV.face, -1.9);
        once('f0', () => toast('Le bébé boit son biberon… glou glou!'));
        snd -= dt;
        if (t > 0.8 && t < 6.5 && snd <= 0) {
          snd = 0.55;
          tone(180 + Math.random() * 40, 0.08, 0, 'sine', 0.05);
        }
        if (t > 7) once('f1', () => (noise(0.25, 260, 0.14), toast('« Rot! » Bravo, le bébé a bien bu.')));
        if (t > 8.5) once('f2', () => (giggle(), setFx(1.2, 30, 'Gardien(ne) de bébé')));
      }
      return;
    }
    /* debout à la table : mains qui s'activent */
    A[0].rotation.set(-1.25 + 0.15 * Math.sin(t * 5), 0, -0.25);
    A[1].rotation.set(-1.25 - 0.15 * Math.sin(t * 5), 0, 0.25);
    if (ex === 'hpdiaper') {
      once('d0', () => toast('On détache la couche sale…'));
      if (t > 1.5)
        once('d1', () => {
          chg.diaper.visible = false;
          toast('Ouf! Ça sent fort… vite, une lingette!');
        });
      if (t > 3.5)
        once('d2', () => {
          chg.diaper.visible = true;
          noise(0.4, 2500, 0.05);
          toast('Un peu de poudre, et une couche toute propre!');
        });
      if (t > 5.5)
        once(
          'd3',
          () => (giggle(), setFx(1.2, 30, 'Pro des couches'), toast('Bébé est tout propre et rit aux éclats!')),
        );
      kick(chg, PV.t, 0.5);
    } else {
      once('b0', () => toast('Un peu d’eau tiède… le bébé adore le bain!'));
      snd -= dt;
      if (t < 6 && snd <= 0) {
        snd = 0.7;
        noise(0.15, 1400, 0.05);
      }
      kick(bath, PV.t, 0.5);
      if (t > 6)
        once(
          'b1',
          () => (giggle(), setFx(1.2, 30, 'Bébé tout propre'), toast('Une serviette douce… bébé sent le bon savon!')),
        );
    }
  });

  /* ----- salle de naissance ----- */
  const wc = 0xe1f5fe;
  S.f(6.3, 3, 0.15, wc, 6.15, 0, 0, true);
  S.f(6.3, 3, 0.15, wc, 6.15, 6, 0, true);
  wallZ(S, 0, 6, 9.3, wc);
  S.f(0.15, 2.98, 2.3, wc, 3, 1.15, 0, true);
  S.f(0.15, 2.98, 2.3, wc, 3, 4.85, 0, true);
  S.f(0.15, 0.68, 1.4, wc, 3, 3, 2.3, false);
  {
    const l = label('SALLE DE NAISSANCE', '#0288d1', '#ffffff', 2.6, 0.4);
    l.position.set(ox + 2.88, 2.6, oz + 3);
    l.rotation.y = -PI / 2;
  }
  const L = hpBed(S, 7.2, 3.5, 0xf8bbd0);
  const mom = hpLieNpc(S, L, 0xf8bbd0, true);
  const belly = new THREE.Mesh(
    gc('hpbelly', () => new THREE.SphereGeometry(0.2, 12, 9)),
    M(0xf8bbd0, 0.8),
  );
  belly.position.set(ox + 7.2, 1.0, oz + 3.75);
  belly.scale.set(1, 0.7, 1);
  belly.userData.baby = 1;
  scene.add(belly);
  hpMonitor(S, 8.4, 2.2, -PI / 2);
  const dad = npc(8.4, 3.4, -PI / 2, { skirt: false, top: 'long' }, false, 0x5c6bc0, 0x263238);
  const mid = hpStaff(S, 7.2, 5.25, PI, 'nurse', true);
  f(0.8, 0.85, 0.6, 0xeceff1, 4.0, 0.8, 0, true);
  f(0.06, 2.0, 0.06, 0xb0bec5, 3.7, 0.6, 0, false);
  f(0.5, 0.08, 0.3, 0, 4.0, 0.7, 1.95, false, { mat: emit(0xffab40), shadow: false });
  const nb = hpBundle(0xfff59d, SKINS[2]);
  nb.position.set(ox + 4.0, 0.95, oz + 0.8);
  nb.visible = false;
  const NAMES = ['Léa', 'Noah', 'Florence', 'Félix', 'Rosalie', 'William', 'Juliette', 'Thomas', 'Alice', 'Arthur'];
  const BR = { t: -1, step: 0 };
  spot(
    5.6,
    4.2,
    'Encourager la maman',
    () => {
      if (BR.t >= 0 && BR.t < 16) return toast('Courage, maman! Ça s’en vient!');
      BR.t = 0;
      BR.step = 0;
      BR.name = NAMES[Math.floor(Math.random() * NAMES.length)];
      belly.visible = true;
      nb.visible = false;
    },
    1.2,
  );
  spot(8.0, 4.8, 'Féliciter le papa', () =>
    toast(BR.t > 6 ? '« Merci! Je suis le papa le plus heureux du monde! »' : '« Je suis tellement nerveux… »'),
  );
  anim(dt => {
    const Ad = dad.userData.arms,
      Am = mid.userData.arms,
      Ao = mom.userData.arms;
    if (BR.t < 0) {
      Ad[0].rotation.set(-0.5, 0, -0.1);
      Ad[1].rotation.set(-0.5, 0, 0.1);
      return;
    }
    BR.t += dt;
    const t = BR.t,
      st = t < 3 ? 1 : t < 6 ? 2 : t < 9 ? 3 : t < 14 ? 4 : 5;
    if (st !== BR.step) {
      BR.step = st;
      if (st === 1) toast('La sage-femme : « Allez, maman, on pousse! »');
      if (st === 2) toast('« Respire… et pousse encore! On voit la tête! »');
      if (st === 3) {
        babyCry();
        belly.visible = false;
        const fille = /a$|e$/.test(BR.name);
        toast(
          'Ouaaah! ' +
            (fille ? "C'est une fille" : "C'est un garçon") +
            ' : ' +
            BR.name +
            ', ' +
            (3 + Math.random()).toFixed(1).replace('.', ',') +
            ' kg!',
        );
      }
      if (st === 4) toast('La sage-femme dépose ' + BR.name + ' sur sa maman. Le papa pleure de joie!');
      if (st === 5)
        (giggle(),
          setFx(1.25, 40, 'Témoin d’une naissance'),
          toast('Félicitations à la famille! Bienvenue, ' + BR.name + '!'));
    }
    /* maman qui serre les draps, sage-femme penchée, papa qui tient la main puis lève les bras */
    const push = st <= 2 ? 0.5 + 0.5 * Math.sin(t * 3) : 0;
    Ao[0].rotation.set(-0.3 * push, 0, -0.25 - 0.4 * push);
    Ao[1].rotation.set(-0.3 * push, 0, 0.25 + 0.4 * push);
    Am[0].rotation.set(st <= 3 ? -1.1 : -0.3, 0, -0.2);
    Am[1].rotation.set(st <= 3 ? -1.1 : -0.3, 0, 0.2);
    if (st >= 3) {
      Ad[0].rotation.set(-2.8 + 0.3 * Math.sin(t * 6), 0, -0.3);
      Ad[1].rotation.set(-2.8 - 0.3 * Math.sin(t * 6), 0, 0.3);
    } else {
      Ad[0].rotation.set(-0.9, 0, -0.1);
      Ad[1].rotation.set(-0.5, 0, 0.1);
    }
    if (st === 3) {
      nb.visible = true;
      nb.position.set(ox + 7.2, 1.15, oz + 4.75);
      nb.rotation.y = PI / 2;
    } else if (st >= 4) {
      nb.visible = true;
      nb.position.set(ox + 7.2, 1.12, oz + 3.0);
      nb.rotation.y = 0.3;
    }
    if (t > 40) BR.t = -1;
  });
}
