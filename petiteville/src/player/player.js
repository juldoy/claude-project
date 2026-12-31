import * as THREE from 'three';
import { PV } from '../core/state.js';
import { stopMelody } from '../audio.js';
import { person } from '../characters.js';
import { PI, scene } from '../core/engine.js';
import { indoorPeople } from '../npcs/indoor.js';
import { FACTS, gymFx, plook } from '../places/buildings.js';
import { hold, setFx } from './eat.js';
import { baseY } from './emotes.js';
import { dressBody } from './body.js';
import { tvDraw, tvMap, tvOffSet, tvOnSet, tvs } from '../tv.js';
import { toast } from '../ui/hud.js';

export function makePlayer() {
  const L = plook,
    p = person(L.shirt, L.pants, L.skin, L.hair, L.fem, {
      plain: true,
      build: L.build,
      top: L.top,
      style: L.style,
      beard: L.beard,
      hat: L.hat,
      hatC: L.hatC,
      shades: L.shades,
      chain: L.chain,
      shoe: L.shoe,
      skirt: L.skirt,
      hoops: L.hoops,
      belt: L.belt,
      bracelet: L.bracelet,
      uniform: L.uniform,
      swim: !!L.swim,
      bikini: !!L.swim && L.fem,
      keepHead: true,
    });
  dressBody(p, L);
  p.userData.skinC = new THREE.Color(L.skin);
  p.rotation.order = 'YXZ';
  return p;
}
/* `work` : tenue de travail (police, hôpital, pompier) portée le temps d'un quart, pas gardée au prochain lancement */
export function rebuildPlayer(work) {
  const old = PV.player,
    np = makePlayer(),
    cw = PV.curWhere;
  np.position.copy(old.position);
  np.rotation.copy(old.rotation);
  np.visible = old.visible;
  ['legs', 'arms'].forEach(k =>
    old.userData[k].forEach((l, j) => {
      const nl = np.userData[k][j];
      nl.rotation.copy(l.rotation);
      nl.position.copy(l.position);
      /* objets tenus seulement : l'avant-bras (fore) a son équivalent neuf, sinon on aurait un 3e bras */
      const of = l.userData.fore,
        nf = nl.userData.fore;
      [...l.children].slice(1).forEach(c => c !== of && nl.add(c));
      if (of && nf) {
        nf.rotation.copy(of.rotation);
        [...of.children].slice(1).forEach(c => nf.add(c));
      }
    }),
  );
  [...old.children].slice(5).forEach(c => !c.userData.skinBody && np.add(c));
  np.userData.rowZ = old.userData.rowZ;
  scene.remove(old);
  PV.player = np;
  const ix = indoorPeople.findIndex(q => q.g === np);
  if (ix >= 0) indoorPeople.splice(ix, 1);
  if (work || plook.uniform) return;
  try {
    localStorage.setItem('pv_look', JSON.stringify(plook));
  } catch (e) {}
}
/* ---------- poses ---------- */
export function setPose(kind, x, z, a, extra, back, seatH) {
  standUp();
  PV.pose = { kind, extra, back, t: 0 };
  const p = PV.player.position,
    { legs, arms } = PV.player.userData;
  p.set(x, 0, z);
  PV.face = a;
  if (kind === 'sit') {
    p.y = seatH != null ? seatH - 0.8 : extra === 'piano' ? -0.34 : -0.22;
    PV.player.rotation.set(0, a, 0);
    legs.forEach(l => (l.rotation.x = -PI / 2));
    arms.forEach(l => (l.rotation.x = -0.3));
  } else if (kind === 'stand') {
    /* debout sur place (parterre du concert) */
    p.y = seatH || 0;
    PV.player.rotation.set(0, a, 0);
    legs.forEach(l => (l.rotation.x = 0));
    arms.forEach(l => (l.rotation.x = 0));
  } else if (kind === 'recline') {
    /* chaise longue : (x, z, seatH) = hanches ; dos incliné vers l'arrière, jambes à plat, mains derrière la tête */
    const th = 0.82,
      hh = 0.8;
    PV.player.quaternion.setFromEuler(new THREE.Euler(-th, a, 0, 'YXZ'));
    p.set(x + Math.sin(a) * hh * Math.sin(th), seatH - hh * Math.cos(th), z + Math.cos(a) * hh * Math.sin(th));
    legs.forEach(l => (l.rotation.x = -PI / 2 + th));
    arms.forEach(l => (l.rotation.x = -2.7));
  } else {
    p.y = seatH != null ? seatH : 0.72;
    PV.player.rotation.set(-PI / 2, 0, 0);
    legs.forEach(l => (l.rotation.x = 0));
    arms.forEach(l => (l.rotation.x = 0));
  }
}
export function standUp() {
  if (PV.eat && PV.eat.noeat) {
    if (PV.eat.m.parent) PV.eat.m.parent.remove(PV.eat.m);
    PV.eat = null;
  }
  if (!PV.pose) return;
  const P = PV.pose;
  PV.pose = null;
  PV.player.rotation.set(0, PV.face, 0);
  PV.player.position.y = baseY();
  PV.player.userData.legs.forEach(l => (l.rotation.x = 0));
  PV.player.userData.arms.forEach(l => (l.rotation.x = 0));
  if (P.back) PV.player.position.set(P.back[0], baseY(), P.back[1]);
  if (PV.tvOn) {
    tvOffSet(PV.tvOn);
    PV.tvOn = null;
  }
  if (P.extra === 'piano') stopMelody();
  if (P.scr) P.scr.emissive.set(0);
  if (P.extra === 'gymbench' && gymFx.bar) gymFx.bar.position.set(P.back[0], 1.4, P.back[1] - 2.4);
  if (P.extra === 'swing') PV.player.rotation.x = 0;
  if (P.onEnd) P.onEnd();
  if (P.extra === 'stade' || P.extra === 'arena' || P.cam) {
    PV.CAMFN = null;
    PV.camYaw = PV.face;
  }
}
export function updatePose(dt) {
  PV.pose.t += dt;
  const { arms } = PV.player.userData;
  if (PV.pose.extra === 'piano') {
    arms[0].rotation.x = -1.25 + Math.sin(PV.t * 13) * 0.12;
    arms[1].rotation.x = -1.25 + Math.cos(PV.t * 11) * 0.12;
  }
  if (PV.pose.scr) PV.pose.scr.emissive.setHSL((PV.t * 0.4) % 1, 0.8, 0.3 + 0.15 * Math.sin(PV.t * 11));
  if (PV.pose.extra === 'tv' && PV.tvOn) {
    if (!tvs.cv || PV.tvOn.tv.map !== tvMap()) tvOnSet(PV.tvOn);
    tvDraw();
  }
  if (PV.pose.extra === 'tan' && PV.pose.t > 6 && !PV.pose.done) {
    PV.pose.done = true;
    const c = PV.player.userData.skinC;
    c.lerp(new THREE.Color(0x9c6a45), 0.12);
    PV.player.userData.recolor('skin', c.getHex());
    toast('Belle couleur! Tu es bronzé');
  }
  if (PV.pose.extra === 'news' && !PV.pose.done && PV.pose.t > 1.2) {
    PV.pose.done = true;
    hold('newspaper');
    setTimeout(
      () =>
        toast(
          [
            'À la une : la Beauce célèbre son festival!',
            'Météo : soleil sur Petiteville toute la semaine.',
            'Sports : le club local gagne en prolongation!',
          ][Math.floor(Math.random() * 3)],
        ),
      1200,
    );
  }
  if (PV.pose.extra === 'bike') {
    const { legs, arms } = PV.player.userData,
      a = PV.pose.t * 7;
    legs[0].rotation.x = -1.2 + Math.sin(a) * 0.5;
    legs[1].rotation.x = -1.2 - Math.sin(a) * 0.5;
    arms.forEach(r => (r.rotation.x = -1));
    if (PV.pose.fw) PV.pose.fw.rotation.x += 0.18;
    if (PV.pose.t > 5 && !PV.pose.done) {
      PV.pose.done = true;
      setFx(1.35, 60, 'En forme');
      toast('Super cardio! Tu cours plus vite');
    }
  }
  if (PV.pose.extra === 'row') {
    const { legs, arms } = PV.player.userData,
      q = 0.5 + 0.5 * Math.sin(PV.pose.t * 2.6);
    legs.forEach(l => (l.rotation.x = -0.6 - q * 1.0));
    arms.forEach(r => (r.rotation.x = -1.6 + q * 0.9));
    PV.player.position.z = PV.player.userData.rowZ ?? PV.player.position.z;
    if (PV.pose.t > 5 && !PV.pose.done) {
      PV.pose.done = true;
      setFx(1.35, 60, 'En forme');
      toast('Bon coup de rame! Tu cours plus vite');
    }
  }
  if (PV.pose.extra === 'legpress') {
    const { legs } = PV.player.userData,
      q = 0.5 + 0.5 * Math.sin(PV.pose.t * 2.4);
    legs.forEach(l => (l.rotation.x = -1.9 + q * 0.6));
    if (PV.pose.t > 5 && !PV.pose.done) {
      PV.pose.done = true;
      PV.strongUntil = PV.t + 60;
      setFx(1.1, 60, 'Force');
      toast('Jambes en acier! Tes coups sont plus puissants');
    }
  }
  if (PV.pose.extra === 'read' && !PV.pose.done && PV.pose.t > 1.2) {
    PV.pose.done = true;
    hold('book');
    setTimeout(() => toast('Le savais-tu? ' + FACTS[Math.floor(Math.random() * FACTS.length)]), 1500);
  }
  if (PV.pose.extra === 'gymbench' && gymFx.bar) {
    const q = 0.5 + 0.5 * Math.sin(PV.pose.t * 3.2),
      p = PV.player.position;
    PV.player.userData.arms.forEach(a => {
      a.rotation.x = -PI / 2;
      a.rotation.z = 0;
    });
    gymFx.bar.position.set(p.x, 1.0 + 0.32 * q, p.z - 1.25);
    if (PV.pose.t > 5 && !PV.pose.done) {
      PV.pose.done = true;
      PV.strongUntil = PV.t + 60;
      setFx(1.1, 60, 'Force');
      toast('5 répétitions! Tes coups sont plus puissants');
    }
  }
  if (PV.pose.extra === 'swing' && PV.pose.sw) {
    const a = Math.sin(PV.pose.t * 2.2) * 0.6,
      sw = PV.pose.sw;
    sw.rotation.x = a;
    PV.player.position.set(sw.position.x, sw.position.y - 2.1 * Math.cos(a) - 0.72, sw.position.z - 2.1 * Math.sin(a));
    PV.player.rotation.x = a;
  }
  if (PV.pose.extra === 'sleep' && PV.pose.t > 4) {
    standUp();
    setFx(1.3, 30, 'Reposé');
    toast("Bien dormi! Plein d'énergie");
  }
}
export const OUT = [
  [0xff7a1a, 0x34495e],
  [0x2e86de, 0x2d3436],
  [0xe84393, 0xdfe6e9],
  [0x27ae60, 0x6d4c41],
  [0x1b1b1b, 0x1b1b1b],
  [0xf1c40f, 0x1e3799],
  [0xffffff, 0xc0392b],
  [0x8e44ad, 0x2c3e50],
];
export function outfit() {
  PV.outfitI = (PV.outfitI + 1) % OUT.length;
  plook.shirt = OUT[PV.outfitI][0];
  plook.pants = OUT[PV.outfitI][1];
  plook.uniform = null;
  rebuildPlayer();
  toast('Nouveau style!');
}
export const angDiff = (a, b) => ((((b - a + PI) % (2 * PI)) + 2 * PI) % (2 * PI)) - PI;
