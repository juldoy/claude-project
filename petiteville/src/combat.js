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
import { startReturn } from './npcs/walkers.js';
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

/* ---------- riposte : le PNJ revient vers le joueur et le frappe (série de coups) ---------- */
function endRiposte(n) {
  const g = n.g,
    A = g.userData.arms;
  n.riposte = null;
  A[0].rotation.set(0, 0, -0.08);
  A[1].rotation.set(0, 0, 0.08);
  for (const a of A) if (a.userData.fore) a.userData.fore.rotation.set(0, 0, 0);
  walkAnim(g, 0, 0);
  /* il repart à pied vers sa place (avant : téléporté, on le voyait disparaître) */
  startReturn(n);
}
/* coups de la série : [début (s), bras (0 gauche, 1 droit), coup final qui met le joueur au sol] */
const COMBO = [
  [0, 0, false],
  [0.38, 1, false],
  [0.95, 1, true],
];
/* geste d'un coup de poing : armé (coude plié, poing près de l'épaule) puis bras tendu droit devant */
function punchArm(a, k, big, side) {
  const fo = a.userData.fore,
    sz = side ? 0.08 : -0.08;
  if (k < 0 || k >= 1) {
    a.rotation.set(-0.35, 0, sz);
    if (fo) fo.rotation.set(-1.9, 0, 0);
    return;
  }
  const wind = big ? 0.45 : 0.3;
  if (k < wind) {
    const u = k / wind;
    a.rotation.set(-0.35 + (big ? 0.55 : 0.25) * u, 0, sz + (side ? 1 : -1) * (big ? 0.35 : 0.1) * u);
    if (fo) fo.rotation.set(-1.9 - 0.3 * u, 0, 0);
  } else {
    const u = Math.min(1, (k - wind) / 0.18),
      back = Math.max(0, (k - wind - 0.3) / (1 - wind - 0.3));
    a.rotation.set(-1.55 * u * (1 - back) - 0.35 * back, 0, sz);
    if (fo) fo.rotation.set(-2.2 * (1 - u) - 1.9 * back, 0, 0);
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
    /* il arrive en courant, poings levés (garde) */
    A[0].rotation.set(-0.35, 0, -0.08);
    A[1].rotation.set(-0.35, 0, 0.08);
    for (const q of A) if (q.userData.fore) q.userData.fore.rotation.set(-1.9, 0, 0);
    if (d > 0.95) {
      const sp = 5.6 * dt;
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
      /* walkAnim balance les bras : on garde la garde */
      A[0].rotation.set(-0.35, 0, -0.08);
      A[1].rotation.set(-0.35, 0, 0.08);
    } else {
      r.hitT = PV.t;
      r.done = 0;
      walkAnim(g, 0, 0);
    }
    g.rotation.y = a;
    return true;
  }
  const t = PV.t - r.hitT;
  g.rotation.y = Math.atan2(dx, dz);
  /* suit le joueur qui recule (sauf quand il est au sol) */
  if (d > 1.05 && t < 1.2 && !(PV.hitBack && PV.hitBack.down)) {
    const sp = Math.min(d - 1, 3.5 * dt);
    if (!blocked(g.position.x + (dx / d) * sp, g.position.z + (dz / d) * sp, 0.3, null)) {
      g.position.x += (dx / d) * sp;
      g.position.z += (dz / d) * sp;
    }
  }
  for (let i = 0; i < 2; i++) {
    /* coup en cours pour ce bras */
    let k = -1,
      big = false;
    for (const [t0, arm, fin] of COMBO)
      if (arm === i) {
        const dur = fin ? 0.6 : 0.34,
          kk = (t - t0) / dur;
        if (kk >= 0 && kk < 1) {
          k = kk;
          big = fin;
        }
      }
    punchArm(A[i], k, big, i);
  }
  /* le corps suit le coup final (épaules qui tournent) */
  g.rotation.y += t > 0.95 && t < 1.55 ? -0.35 * Math.sin(((t - 0.95) / 0.6) * PI) : 0;
  while (r.done < COMBO.length) {
    const [t0, , fin] = COMBO[r.done],
      at = t0 + (fin ? 0.6 * 0.55 : 0.34 * 0.5);
    if (t < at) break;
    r.done++;
    if (d < 1.7 && !PV.driving && PV.inside < 0 && !PV.pose) {
      endEmote();
      noise(fin ? 0.22 : 0.14, fin ? 140 : 220, fin ? 1 : 0.9);
      PV.shake = Math.max(PV.shake, fin ? 0.75 : 0.38);
      hurtFlash(fin ? 0.7 : 0.4);
      /* recul du joueur (aucune bulle de texte, demande de Jul) ; le dernier coup le met au sol */
      PV.hitBack = { t: PV.t, x: dx / d, z: dz / d, down: fin };
      /* face à l'agresseur : il tombe vers l'arrière, loin de lui */
      PV.face = Math.atan2(-dx, -dz);
    }
  }
  if (t > 2) endRiposte(n);
  return true;
}
/* bord de l'écran qui rougit un instant quand on se fait frapper */
function hurtFlash(a) {
  const e = $('hurt');
  if (!e) return;
  e.style.transition = 'none';
  e.style.opacity = a;
  void e.offsetWidth;
  e.style.transition = 'opacity .7s ease-out';
  e.style.opacity = 0;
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
