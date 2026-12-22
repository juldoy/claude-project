import * as THREE from 'three';
import { PV } from '../core/state.js';
import { noise, tone } from '../audio.js';
import { gc, walkAnim } from '../characters.js';
import { $, PI, scene } from '../core/engine.js';
import { M, emit, stepH } from '../core/textures.js';
import { LH, ROOF, SPA, fireRockets, sparks } from '../places/beach.js';
import { gymFx } from '../places/buildings.js';
import { panel } from '../places/casino.js';
import { crumbs, setFx } from './eat.js';
import { splash, waterState } from './swim.js';
import { toast } from '../ui/hud.js';
import { closeMenu } from '../ui/menus.js';

export const BARN = { i: -1, ox: 0 };
export const baseY = () => {
  if (PV.roof) return ROOF.y;
  if (PV.lh) return LH.top + 0.2;
  if (PV.loftOn) return 2.75;
  if (PV.inside >= 0) return PV.deckY;
  /* sur un quai (y compris sa partie au-dessus du sable) : on marche sur les planches, pas au travers */
  if (PV.inside < 0) {
    const w = waterState(PV.player.position);
    if (w && w.dock) return w.y ?? w.top ?? 0.55;
  }
  return stepH(PV.player.position.x, PV.player.position.z);
};
export function updatePoolDive() {
  const p = PV.player.position,
    { arms, legs } = PV.player.userData,
    k = Math.min(1, (PV.t - PV.pdive.t0) / 0.85);
  p.x = 59.4 - k * 4.2;
  p.z = 29.3; /* bout du tremplin (beach.js) */
  p.y = ROOF.y + 0.6 + 1.6 * Math.sin(k * PI) - k * 1.45;
  PV.player.rotation.y = PV.face = -PI / 2;
  PV.swimTilt = k * 2.2;
  arms[0].rotation.set(-PI, 0, -0.1);
  arms[1].rotation.set(-PI, 0, 0.1);
  legs.forEach(l => (l.rotation.x = 0));
  if (k >= 1) {
    PV.pdive = null;
    PV.swimTilt = 0.6;
    arms[0].rotation.set(0, 0, -0.08);
    arms[1].rotation.set(0, 0, 0.08);
    splash(new THREE.Vector3(p.x, 0, p.z), true, ROOF.y);
    toast('Beau plongeon!');
  }
}
export function launchFireworks() {
  for (let i = 0; i < 7; i++)
    setTimeout(() => {
      const m = new THREE.Mesh(
        gc('rocket', () => new THREE.SphereGeometry(0.12, 6, 4)),
        emit(0xfff3b0),
      );
      m.position.set(56 + (Math.random() - 0.5) * 30, ROOF.y + 1, 40 + Math.random() * 25);
      scene.add(m);
      fireRockets.push({ m, vy: 22 + Math.random() * 6, life: 1.1 + Math.random() * 0.4 });
      noise(0.4, 2500, 0.12);
    }, i * 420);
}
export function updateFireworks(dt) {
  for (let i = fireRockets.length; i--;) {
    const r = fireRockets[i];
    r.life -= dt;
    r.m.position.y += r.vy * dt;
    r.vy -= 6 * dt;
    if (r.life <= 0) {
      scene.remove(r.m);
      fireRockets.splice(i, 1);
      const c = [0xff1744, 0x00e5ff, 0xffea00, 0x76ff03, 0xd500f9, 0xff9100][Math.floor(Math.random() * 6)],
        mt = new THREE.MeshBasicMaterial({
          color: c,
          transparent: true,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        });
      for (let k = 0; k < 55; k++) {
        const s = new THREE.Mesh(
          gc('spark', () => new THREE.SphereGeometry(0.16, 5, 4)),
          mt,
        );
        s.position.copy(r.m.position);
        const a = Math.random() * PI * 2,
          b = Math.acos(2 * Math.random() - 1),
          v = 7 + Math.random() * 4;
        scene.add(s);
        sparks.push({
          m: s,
          v: new THREE.Vector3(Math.sin(b) * Math.cos(a) * v, Math.cos(b) * v, Math.sin(b) * Math.sin(a) * v),
          life: 1.6,
          mt,
        });
      }
      noise(0.35, 180, 0.6);
      tone(90, 0.3, 0, 'sine', 0.1);
    }
  }
  for (let i = sparks.length; i--;) {
    const s = sparks[i];
    s.life -= dt;
    s.v.y -= 4 * dt;
    s.v.multiplyScalar(Math.exp(-dt * 1.2));
    s.m.position.addScaledVector(s.v, dt);
    s.m.scale.setScalar(Math.max(0.05, s.life / 1.6));
    if (s.life <= 0) {
      scene.remove(s.m);
      sparks.splice(i, 1);
    }
  }
  if (PV.roof && PV.pose && PV.pose.extra === 'spa') {
    /* bras posés sur le rebord, comme dans le spa des suites */
    const A = PV.player.userData.arms;
    A[0].rotation.x = -0.3;
    A[0].rotation.z = -0.9;
    A[1].rotation.z = 0.9;
  }
  if (PV.roof && SPA.wt) SPA.wt.position.y = SPA.y - 0.01 + Math.sin(PV.t * 6) * 0.01;
  if (PV.roof && PV.t > PV.spaT) {
    PV.spaT = PV.t + 0.12;
    const a = Math.random() * PI * 2,
      r = Math.random() * 1,
      m = new THREE.Mesh(
        gc('bub', () => new THREE.SphereGeometry(0.05, 6, 4)),
        M(0xe0f7fa, 0.2),
      );
    m.position.set(SPA.x + Math.cos(a) * r, SPA.y, SPA.z + Math.sin(a) * r);
    scene.add(m);
    crumbs.push({ m, v: new THREE.Vector3(0, 1.4, 0), life: 0.25, bubble: true });
  }
}
export const DMOVES = {
  disco: 'Disco (pointe au ciel)',
  robot: 'Le robot',
  twist: 'Le twist',
  moonwalk: 'Moonwalk',
  bounce: 'Hip-hop bounce',
  macarena: 'Danse des bras',
  spin: 'Toupie',
  guitar: 'Air guitar',
  wave2: 'La vague',
  jump: 'Sauts de joie',
  chicken: 'Danse du poulet',
  break: 'Breakdance',
};
export function danceMenu() {
  /* bande compacte en bas de l'écran (défilement horizontal) : le danseur reste bien visible */
  $('menu').classList.add('tvm');
  panel(
    'Choisis ton move',
    '<div class="gbtns">' +
      Object.entries(DMOVES)
        .map(
          ([k, n]) => `<button data-a="${k}" class="${PV.emote && PV.emote.k === k ? 'on' : ''}"><b>${n}</b></button>`,
        )
        .join('') +
      '<button data-a="dance"><b>Danse libre</b></button><button data-a="stop"><b>Arrêter de danser</b></button></div>',
    a => {
      if (a === 'stop') {
        endEmote();
        closeMenu();
        return;
      }
      startEmote(a);
      if (a !== 'dance') toast(DMOVES[a] + '!');
      const sl = document.querySelector('#mlist .gbtns')?.scrollLeft || 0;
      danceMenu();
      const gb = document.querySelector('#mlist .gbtns');
      if (gb) gb.scrollLeft = sl; /* garder la position dans la bande de moves */
      PV.menuPos = [PV.player.position.x, PV.player.position.z];
    },
  );
}
export function startEmote(k) {
  if (PV.driving || PV.pose) return;
  endEmote();
  PV.emote = { k, t: 0 };
}
export function endEmote() {
  if (!PV.emote) return;
  if (PV.emote.pisdj) {
    const bar = document.getElementById('djbar');
    if (bar) bar.style.display = 'none';
    PV.CAMFN = null;
    PV.camYaw = PV.face;
  }
  if (PV.emote.db) PV.emote.db.forEach(d => d.parent && d.parent.remove(d));
  PV.emote = null;
  const { arms, legs } = PV.player.userData;
  arms[0].rotation.set(0, 0, -0.08);
  arms[1].rotation.set(0, 0, 0.08);
  legs.forEach(l => l.rotation.set(0, 0, 0));
  PV.player.position.y = baseY();
  PV.player.rotation.set(0, PV.face, 0);
  if (PV.djOn) {
    PV.djOn = false;
    toast('Tu laisses les platines au DJ');
  }
}
export function updateEmote(dt) {
  PV.emote.t += dt;
  const { arms, legs } = PV.player.userData;
  if (DMOVES[PV.emote.k]) {
    const q = PV.t,
      w = Math.sin(q * 6),
      c = Math.cos(q * 6),
      by = baseY();
    arms[0].rotation.set(0, 0, -0.08);
    arms[1].rotation.set(0, 0, 0.08);
    legs.forEach(l => l.rotation.set(0, 0, 0));
    PV.player.rotation.set(0, PV.face, 0);
    PV.player.position.y = by;
    switch (PV.emote.k) {
      case 'disco': {
        const up = Math.sin(q * 3) > 0;
        arms[1].rotation.set(up ? -2.9 : -0.3, 0, up ? 0.4 : 0.6);
        arms[0].rotation.set(0, 0, -0.3);
        PV.player.rotation.y = PV.face + (up ? 0.3 : -0.3);
        legs[0].rotation.x = Math.abs(w) * 0.3;
        PV.player.position.y = by + Math.abs(c) * 0.05;
        break;
      }
      case 'robot': {
        const st = Math.floor(q * 3) % 4;
        arms[0].rotation.set([-1.57, 0, -1.57, -0.8][st], 0, -0.1);
        arms[1].rotation.set([0, -1.57, -0.8, -1.57][st], 0, 0.1);
        PV.player.rotation.y = PV.face + [0, 0.4, 0, -0.4][st];
        break;
      }
      case 'twist': {
        PV.player.rotation.y = PV.face + w * 0.6;
        legs[0].rotation.z = -w * 0.2;
        legs[1].rotation.z = -w * 0.2;
        arms[0].rotation.set(-1, 0, -0.5 - w * 0.3);
        arms[1].rotation.set(-1, 0, 0.5 - w * 0.3);
        PV.player.position.y = by - 0.06 + Math.abs(c) * 0.04;
        break;
      }
      case 'moonwalk': {
        const k2 = (q * 0.8) % 2,
          dir = k2 < 1 ? 1 : -1;
        PV.player.position.x -= Math.sin(PV.face) * dt * 0.9 * dir;
        PV.player.position.z -= Math.cos(PV.face) * dt * 0.9 * dir;
        legs[0].rotation.x = Math.max(0, w) * 0.5;
        legs[1].rotation.x = Math.max(0, -w) * 0.5;
        arms[0].rotation.x = -0.3;
        arms[1].rotation.set(-0.4, 0, 0.3);
        break;
      }
      case 'bounce': {
        PV.player.position.y = by + Math.abs(Math.sin(q * 5)) * 0.15;
        arms[0].rotation.set(-0.6 + Math.sin(q * 5) * 0.4, 0, -0.4);
        arms[1].rotation.set(-0.6 - Math.sin(q * 5) * 0.4, 0, 0.4);
        legs[0].rotation.x = -Math.abs(Math.sin(q * 5)) * 0.4;
        legs[1].rotation.x = -Math.abs(Math.sin(q * 5)) * 0.4;
        break;
      }
      case 'macarena': {
        const st = Math.floor(q * 2.2) % 8;
        const A = [
          [-1.57, 0],
          [-1.57, -1.57],
          [-1.2, -1.57],
          [-1.2, -1.2],
          [-2.6, -1.2],
          [-2.6, -2.6],
          [-0.4, -2.6],
          [-0.4, -0.4],
        ][st];
        arms[0].rotation.set(A[0], 0, -0.2);
        arms[1].rotation.set(A[1], 0, 0.2);
        PV.player.rotation.y = PV.face + (st === 7 ? Math.sin(q * 12) * 0.3 : 0);
        PV.player.position.y = by + (st === 7 ? Math.abs(Math.sin(q * 12)) * 0.05 : 0);
        break;
      }
      case 'spin': {
        PV.player.rotation.y = PV.face + q * 8;
        arms[0].rotation.set(0, 0, -1.4);
        arms[1].rotation.set(0, 0, 1.4);
        PV.player.position.y = by + Math.abs(Math.sin(q * 4)) * 0.06;
        break;
      }
      case 'guitar': {
        arms[0].rotation.set(-1.2, 0, -0.6);
        arms[1].rotation.set(-0.7 + Math.sin(q * 16) * 0.25, 0, 0.5);
        PV.player.rotation.x = -0.15 + Math.abs(w) * 0.1;
        legs[1].rotation.x = -0.3;
        PV.player.position.y = by + Math.abs(w) * 0.04;
        break;
      }
      case 'wave2': {
        arms[0].rotation.set(0, 0, -1.4 + Math.sin(q * 6) * 0.5);
        arms[1].rotation.set(0, 0, 1.4 + Math.sin(q * 6 + 1.5) * 0.5);
        PV.player.position.y = by + Math.max(0, Math.sin(q * 6 + 0.8)) * 0.06;
        PV.player.rotation.y = PV.face + Math.sin(q * 3) * 0.2;
        break;
      }
      case 'jump': {
        const j = Math.abs(Math.sin(q * 4.5));
        PV.player.position.y = by + j * 0.5;
        arms[0].rotation.set(-2.9 * j, 0, -0.3);
        arms[1].rotation.set(-2.9 * j, 0, 0.3);
        legs.forEach(l => (l.rotation.x = -j * 0.5));
        break;
      }
      case 'chicken': {
        const f2 = Math.sin(q * 10);
        arms[0].rotation.set(0.2, 0, -0.6 - Math.max(0, f2) * 0.6);
        arms[1].rotation.set(0.2, 0, 0.6 + Math.max(0, f2) * 0.6);
        PV.player.rotation.x = 0.15;
        PV.player.position.y = by + Math.abs(Math.sin(q * 5)) * 0.06;
        legs[0].rotation.x = Math.max(0, f2) * 0.4;
        break;
      }
      case 'break': {
        const k3 = PV.emote.t % 4;
        if (k3 < 2) {
          PV.player.position.y = by + 0.1;
          PV.player.rotation.set((Math.PI / 2) * 0.95, PV.face + q * 6, 0);
          arms.forEach((a, i) => a.rotation.set(-PI / 2, 0, i ? 0.4 : -0.4));
          legs[0].rotation.set(-1 + w, 0, 0);
          legs[1].rotation.set(-1 - w, 0, 0);
        } else {
          PV.player.rotation.set(0, PV.face + q * 10, 0);
          arms[0].rotation.set(-2.9, 0, -0.2);
          arms[1].rotation.set(-2.9, 0, 0.2);
        }
        break;
      }
    }
    return;
  }
  if (PV.emote.k === 'wave') {
    walkAnim(PV.player, 0, 0);
    arms[1].rotation.x = 0;
    arms[1].rotation.z = 2.5 + Math.sin(PV.t * 12) * 0.35;
    if (PV.emote.t > 2.2) endEmote();
  } else if (PV.emote.k === 'run') {
    walkAnim(PV.player, PV.t * 15, 1);
    PV.player.position.y = 0.25;
    PV.player.rotation.y = PV.face;
    if (PV.emote.t > 5 && !PV.emote.done) {
      PV.emote.done = true;
      setFx(1.35, 60, 'En forme');
      toast('Super cardio! Tu cours plus vite');
    }
  } else if (PV.emote.k === 'bag') {
    walkAnim(PV.player, 0, 0);
    const q = PV.t * 8;
    arms[1].rotation.set(-1.6 * Math.max(0, Math.sin(q)), 0, 0.08);
    arms[0].rotation.set(-1.6 * Math.max(0, -Math.sin(q)), 0, -0.08);
    if (gymFx.bag && Math.abs(Math.sin(q)) > 0.97) {
      gymFx.bag.rotation.x = -0.35;
      if (PV.t - (PV.emote.lp || 0) > 0.3) {
        PV.emote.lp = PV.t;
        noise(0.07, 200, 0.4);
      }
    }
    PV.player.rotation.y = PV.face;
    if (PV.emote.t > 4 && !PV.emote.done) {
      PV.emote.done = true;
      PV.strongUntil = PV.t + 60;
      setFx(1.1, 60, 'Force');
      toast('Quel entraînement! Tes coups sont plus puissants');
    }
  } else if (PV.emote.k === 'pull') {
    walkAnim(PV.player, 0, 0);
    const q = 0.5 + 0.5 * Math.sin(PV.t * 3);
    PV.player.position.y = 0.35 + q * 0.4;
    arms[0].rotation.set(-PI + 0.05, 0, -0.15);
    arms[1].rotation.set(-PI + 0.05, 0, 0.15);
    PV.player.userData.legs.forEach(l => (l.rotation.x = 0.4));
    PV.player.rotation.y = PV.face;
    if (PV.emote.t > 5 && !PV.emote.done) {
      PV.emote.done = true;
      PV.strongUntil = PV.t + 60;
      setFx(1.1, 60, 'Force');
      toast('Belles tractions! Tes coups sont plus puissants');
    }
  } else if (PV.emote.k === 'curl') {
    if (!PV.emote.db)
      PV.emote.db = [0, 1].map(k => {
        const d = new THREE.Mesh(
          gc('dumb', () => new THREE.CapsuleGeometry(0.07, 0.25, 4, 8).rotateZ(PI / 2)),
          M(0x212121, 0.4),
        );
        d.position.set(0, -0.64, 0.03);
        arms[k].add(d);
        return d;
      });
    walkAnim(PV.player, 0, 0);
    const q = 0.5 + 0.5 * Math.sin(PV.t * 3.5);
    arms[0].rotation.set(-1.5 * q, 0, -0.15);
    arms[1].rotation.set(-1.5 * q, 0, 0.15);
    PV.player.rotation.y = PV.face;
    if (PV.emote.t > 5 && !PV.emote.done) {
      PV.emote.done = true;
      PV.strongUntil = PV.t + 60;
      setFx(1.1, 60, 'Force');
      toast('Biceps en feu! Tes coups sont plus puissants');
    }
  } else if (PV.emote.k === 'slide' && PV.slideP) {
    const k = PV.emote.t,
      p = PV.player.position,
      { legs } = PV.player.userData;
    PV.player.rotation.y = PV.face = 0;
    if (k < 1) {
      p.set(PV.slideP.x, 2 * k, PV.slideP.z - 1.1);
      walkAnim(PV.player, PV.t * 10, 0.5);
    } else if (k < 1.3) {
      p.set(PV.slideP.x, 2, PV.slideP.z - 1.1 + ((k - 1) / 0.3) * 1.1);
    } else if (k < 2.3) {
      const u = k - 1.3;
      p.set(PV.slideP.x, 2.05 * (1 - u) + 0.05, PV.slideP.z + u * 4.4);
      legs.forEach(l => (l.rotation.x = -1.3));
      PV.player.position.y -= 0.45;
    } else {
      endEmote();
      toast('Wiii!');
    }
  } else if (PV.emote.k === 'dj') {
    walkAnim(PV.player, 0, 0);
    const q = Math.sin(PV.t * 13);
    arms[0].rotation.set(-1.2 + q * 0.15, 0, -0.08);
    arms[1].rotation.set(-1.2 - q * 0.15, 0, 0.08);
    PV.player.position.y = (PV.emote.by ?? baseY()) + Math.abs(Math.sin(PV.t * 6.6)) * 0.04;
    PV.player.rotation.y = PV.face;
  } else {
    const w = PV.t * 6,
      sn = Math.sin(w);
    PV.player.position.y = baseY() + Math.abs(sn) * 0.08;
    PV.player.rotation.y = PV.face + Math.sin(PV.t * 2.5) * 0.7;
    arms[0].rotation.x = -2.3 + sn * 0.6;
    arms[1].rotation.x = -2.3 - sn * 0.6;
    legs[0].rotation.x = sn * 0.35;
    legs[1].rotation.x = -sn * 0.35;
  }
}

export function init() {
  for (const [id, k] of [
    ['ewave', 'wave'],
    ['edance', 'dance'],
  ])
    $(id).addEventListener('pointerdown', e => {
      e.preventDefault();
      e.stopPropagation();
      PV.emote && PV.emote.k === k ? endEmote() : startEmote(k);
    });
}
