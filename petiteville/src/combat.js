import * as THREE from 'three';
import { PV } from './core/state.js';
import { noise } from './audio.js';
import { carry } from './balls.js';
import { $ } from './core/engine.js';
import { rnd } from './core/textures.js';
import { endMg, mg } from './places/barGames.js';
import { bb, endBB } from './places/basketball.js';
import { vb, volleyHit } from './places/beach.js';
import { npcs } from './places/city.js';
import { endGolf, golf } from './places/minigolf.js';
import { endEmote } from './player/emotes.js';
import { toast } from './ui/hud.js';

/* ---------- coups de poing et plaquages ---------- */
export let tackleT = -9;
export function tackle(n, dx, dz) {
  tackleT = PV.t;
  n.hit = PV.t;
  n.v = new THREE.Vector3(dx * 7, 3.2, dz * 7);
  n.spin = 7 + rnd() * 5;
  noise(0.16, 200, 1);
  PV.shake = Math.max(PV.shake, 0.35);
  toast(n.uniform ? 'Tu as plaqué le policier!' : ['Plaqué!', 'Touché!', 'Quel plaquage!'][Math.floor(rnd() * 3)]);
}
export function punch() {
  if (mg) {
    endMg();
    toast('Partie terminée');
    return;
  }
  if (bb.on) {
    endBB();
    return;
  }
  if (carry) return;
  if (golf.on) {
    endGolf(false);
    toast('Partie de mini-putt abandonnée');
    return;
  }
  if (vb.on) {
    volleyHit();
    return;
  }
  if (PV.driving || PV.pose || PV.t - PV.punchT < 0.45) return;
  endEmote();
  PV.punchT = PV.t;
  noise(0.09, 700, 0.25);
  const fx = Math.sin(PV.face),
    fz = Math.cos(PV.face),
    p = PV.player.position;
  let hit = false,
    cop = false;
  for (const n of npcs) {
    if (n.hit) continue;
    const dx = n.g.position.x - p.x,
      dz = n.g.position.z - p.z,
      d = Math.hypot(dx, dz);
    if (d < 1.7 && (dx * fx + dz * fz) / (d || 1) > 0.35) {
      hit = true;
      n.hit = PV.t;
      const pk = PV.t < PV.strongUntil ? 1.8 : 1;
      n.v = new THREE.Vector3(fx * 5.5 * pk, 3.8 * pk, fz * 5.5 * pk);
      n.spin = 6 + rnd() * 5;
      if (n.uniform) {
        cop = true;
        toast('Hé! Pas le policier!');
      }
    }
  }
  if (hit) {
    setTimeout(() => {
      noise(0.14, 220, 0.9);
      PV.shake = Math.max(PV.shake, 0.25);
    }, 120);
    if (!cop) toast(['Pow!', 'Bam!', 'K.O.!', 'Boum!'][Math.floor(rnd() * 4)]);
  }
}
export let running = false;

export function init() {
  $('run').addEventListener('pointerdown', e => {
    e.preventDefault();
    e.stopPropagation();
    running = !running;
    $('run').classList.toggle('on', running);
    $('run').textContent = running ? 'Marcher' : 'Courir';
  });
  $('punch').addEventListener('pointerdown', e => {
    e.preventDefault();
    e.stopPropagation();
    punch();
  });
  addEventListener('keydown', e => {
    if (e.target && e.target.tagName === 'INPUT') return;
    if ((e.code === 'KeyF' || e.code === 'Space') && $('intro').style.display === 'none') {
      e.preventDefault();
      punch();
    }
  });
}
