import * as THREE from 'three';
import { PV } from './core/state.js';
import { noise } from './audio.js';
import { carry } from './balls.js';
import { $, PI } from './core/engine.js';
import { walkAnim } from './characters.js';
import { blocked } from './physics.js';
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
  /* aucune bulle de texte sur les chocs (demande de Jul) */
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
  let hit = false;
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
      /* un PNJ sur trois riposte (le même à chaque fois) ; jamais le policier, qui a sa poursuite */
      if (n.fighter == null) n.fighter = !n.uniform && fightN++ % 3 === 0;
      n.revenge = n.fighter;
    }
  }
  if (hit) {
    setTimeout(() => {
      noise(0.14, 220, 0.9);
      PV.shake = Math.max(PV.shake, 0.25);
    }, 120);
  }
}
let fightN = 0;

/* ---------- riposte : le PNJ revient vers le joueur et le frappe une fois ---------- */
function endRiposte(n) {
  const g = n.g,
    A = g.userData.arms;
  n.riposte = null;
  A[0].rotation.set(0, 0, -0.08);
  A[1].rotation.set(0, 0, 0.08);
  walkAnim(g, 0, 0);
  if (n.home) {
    g.position.set(n.home[0], n.home[3], n.home[1]);
    g.rotation.y = n.home[2];
  }
}
/* appelé par loop.js tant que n.riposte existe ; retourne true (le PNJ ne fait rien d'autre) */
export function updateRiposte(n, dt) {
  const g = n.g,
    r = n.riposte,
    A = g.userData.arms,
    P = PV.player.position,
    dx = P.x - g.position.x,
    dz = P.z - g.position.z,
    d = Math.hypot(dx, dz) || 0.01;
  if (!r.hitT) {
    if (PV.inside >= 0 || PV.driving || PV.JAIL || d > 35 || PV.t - r.t0 > 15) {
      endRiposte(n);
      return true;
    }
    /* bloqué (clôture, mur) : il abandonne au lieu de piétiner */
    if (!r.ck || PV.t - r.ck > 2.5) {
      if (r.ck && r.ld - d < 1) {
        endRiposte(n);
        return true;
      }
      r.ck = PV.t;
      r.ld = d;
    }
    let a = Math.atan2(dx, dz);
    if (d > 0.95) {
      const sp = 5.2 * dt;
      for (const o of [0, 0.6, -0.6, 1.2, -1.2, 1.9, -1.9]) {
        const x = g.position.x + Math.sin(a + o) * sp,
          z = g.position.z + Math.cos(a + o) * sp;
        if (!blocked(x, z, 0.3, null)) {
          g.position.x = x;
          g.position.z = z;
          a += o;
          break;
        }
      }
      walkAnim(g, PV.t * 11, 0.9);
    } else {
      r.hitT = PV.t;
      walkAnim(g, 0, 0);
    }
    g.rotation.y = a;
    return true;
  }
  /* coup de poing du PNJ (même geste que celui du joueur) */
  const k = (PV.t - r.hitT) / 0.35;
  g.rotation.y = Math.atan2(dx, dz);
  if (k < 1) {
    const s = Math.sin(k * PI);
    A[1].rotation.set(-1.6 * s, 0, 0.08);
    A[0].rotation.set(-0.6 * s, 0, -0.08);
  } else {
    A[0].rotation.set(0, 0, -0.08);
    A[1].rotation.set(0, 0, 0.08);
  }
  if (!r.landed && k >= 0.45) {
    r.landed = true;
    if (d < 1.6 && !PV.driving && PV.inside < 0) {
      noise(0.14, 220, 0.9);
      PV.shake = Math.max(PV.shake, 0.3);
      /* recul du joueur bien visible (aucune bulle de texte, demande de Jul) */
      if (!PV.pose) {
        endEmote();
        PV.hitBack = { t: PV.t, x: dx / d, z: dz / d };
      }
    }
  }
  if (PV.t - r.hitT > 1.4) endRiposte(n);
  return true;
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
    if (e.code === 'KeyF' || e.code === 'Space') {
      e.preventDefault();
      punch();
    }
  });
}
