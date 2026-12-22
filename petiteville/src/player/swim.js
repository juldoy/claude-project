import * as THREE from 'three';
import { PV } from '../core/state.js';
import { noise } from '../audio.js';
import { gc } from '../characters.js';
import { PI, scene } from '../core/engine.js';
import { M, stepH } from '../core/textures.js';
import { APH, ISLES } from '../places/beach.js';
import { PRT } from '../places/islands.js';
import { crumbs } from './eat.js';
import { endEmote } from './emotes.js';
import { toast } from '../ui/hud.js';

/* ---------- baignade ---------- */
export let lastStroke = 0;
export const ripples = [];
export function waveY(x, z) {
  const lx = x - 66,
    lz = z - 129;
  return (
    0.17 +
    0.07 * Math.sin(lx * 0.35 + PV.t * 1.6) +
    0.05 * Math.sin(lz * 0.55 - PV.t * 1.2) +
    0.03 * Math.sin((lx + lz) * 0.9 + PV.t * 2.3)
  );
}
export function landH(I, x, z) {
  if (I === PRT && Math.abs(x - PRT.x) < 6 && Math.abs(z - (PRT.z + 10)) < 3) return PRT.stage || 1.5;
  if (I === APH) {
    const ax = Math.abs(x - APH.x),
      az = Math.abs(z - APH.z);
    if (ax < 6 && az < 4) return 1.8;
    if (ax < 6.5 && az < 4.5) return 1.5;
    if (ax < 7 && az < 5) return 1.2;
  }
  const d = Math.hypot(x - I.x, z - I.z);
  return Math.max(0.35, I.cy + 0.07 * I.R * Math.sqrt(Math.max(0, 1 - (d / I.R) ** 2)));
}
/* quais supplémentaires {x0,x1,z0,z1} (ex. quai des croisières) : dessus à y=0.55, ou à `top` s'il est donné */
export const docks = [];
/* hauteur d'un quai carrossable (d.y défini) sous (x, z), ou -1 : les autos roulent dessus au lieu de couler */
export function dockY(x, z) {
  for (const d of docks) if (d.y !== undefined && x > d.x0 && x < d.x1 && z > d.z0 && z < d.z1) return d.y;
  return -1;
}
/* zones d'eau supplémentaires (piscines, rivière lente) : fonctions (p) → {depth, surf} ou null */
export const waterZones = [];
export function waterState(p) {
  if (PV.inside >= 0 || PV.driving) return null;
  if (p.x > 53.8 && p.x < 56.6 && p.z > 55.5 && p.z < 74.2) return { dock: true, depth: 0 };
  for (const d of docks)
    if (p.x > d.x0 && p.x < d.x1 && p.z > d.z0 && p.z < d.z1) return { dock: true, depth: 0, top: d.top ?? d.y };
  {
    const I = ISLES.find(
      I =>
        Math.hypot(p.x - I.x, p.z - I.z) <
        (I.edge || (I.edge = I.R * Math.sqrt(Math.max(0, 1 - (I.cy / (0.07 * I.R)) ** 2)) - 0.35)),
    );
    if (I) return { dock: true, depth: 0, y: landH(I, p.x, p.z) };
  }
  for (const zf of waterZones) {
    const w = zf(p);
    if (w) return w;
  }
  if (p.z > 59.3) return { depth: Math.min(1.5, (p.z - 59.3) * 0.3), surf: waveY(p.x, p.z) };
  return null;
}
export function ripple(x, z, s = 1, yo) {
  const m = new THREE.Mesh(
    gc('ring', () => new THREE.RingGeometry(0.32, 0.42, 28).rotateX(-PI / 2)),
    new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.6, depthWrite: false }),
  );
  m.position.set(x, (yo ?? waveY(x, z)) + 0.03, z);
  m.scale.setScalar(s);
  scene.add(m);
  ripples.push({ m, life: 1.2 });
}
export function splash(pos, big, yo) {
  const n = big ? 26 : 6,
    y = yo ?? waveY(pos.x, pos.z);
  for (let i = 0; i < n; i++) {
    const m = new THREE.Mesh(
      gc('drop', () => new THREE.SphereGeometry(0.04, 6, 4)),
      M(0xeaf6ff, 0.2),
    );
    m.position.set(pos.x, y + 0.05, pos.z);
    scene.add(m);
    const a = Math.random() * PI * 2,
      v = (big ? 1.5 : 0.6) + Math.random() * (big ? 2.5 : 1);
    crumbs.push({
      m,
      v: new THREE.Vector3(Math.cos(a) * v, (big ? 3.5 : 1.6) + Math.random() * 2, Math.sin(a) * v),
      life: big ? 1 : 0.6,
    });
  }
  ripple(pos.x, pos.z, big ? 1.4 : 0.7, yo);
  if (big) noise(0.5, 900, 0.6);
}
export function startDive() {
  if (PV.driving || PV.pose) return;
  endEmote();
  const p = PV.player.position;
  PV.dive = { t0: PV.t, x: p.x, z: p.z };
  PV.face = 0;
  toast('Plouf!');
}
export function updateSwim(dt, mag, ws) {
  const p = PV.player.position,
    { arms, legs } = PV.player.userData;
  if (PV.dive) {
    const k = Math.min(1, (PV.t - PV.dive.t0) / 0.95);
    p.x = PV.dive.x;
    p.z = PV.dive.z + k * 4.2;
    p.y = 0.55 + 2 * Math.sin(k * PI) - k * 1.9;
    PV.player.rotation.y = PV.face = 0;
    PV.swimTilt = k * 2.3;
    arms[0].rotation.set(-PI, 0, -0.1);
    arms[1].rotation.set(-PI, 0, 0.1);
    legs.forEach(l => (l.rotation.x = 0));
    if (k >= 1) {
      PV.dive = null;
      PV.swimming = true;
      PV.swimTilt = 1.25;
      splash(p, true);
    }
    return;
  }
  if (!ws) {
    if (PV.swimming) {
      PV.swimming = false;
      arms[0].rotation.z = -0.08;
      arms[1].rotation.z = 0.08;
    }
    PV.swimTilt *= Math.exp(-dt * 8);
    const y0 = PV.inside >= 0 ? PV.deckY : stepH(p.x, p.z); /* trottoirs : on marche dessus */
    if (p.y !== y0 && !PV.emote && !PV.pose)
      p.y = Math.abs(p.y - y0) < 0.02 ? y0 : y0 + (p.y - y0) * Math.exp(-dt * 12);
    return;
  }
  if (ws.dock) {
    if (PV.swimming) {
      PV.swimming = false;
      arms[0].rotation.z = -0.08;
      arms[1].rotation.z = 0.08;
      toast(ws.y ? 'Tu arrives sur une île' : 'Tu remontes sur le quai');
    }
    PV.swimTilt *= Math.exp(-dt * 8);
    p.y += ((ws.y ?? ws.top ?? 0.55) - p.y) * Math.min(1, dt * 12);
    return;
  }
  if (ws.depth < 1) {
    if (PV.swimming) {
      PV.swimming = false;
      arms[0].rotation.z = -0.08;
      arms[1].rotation.z = 0.08;
    }
    PV.swimTilt *= Math.exp(-dt * 8);
    p.y += (-ws.depth * 0.9 - p.y) * Math.min(1, dt * 8);
    if (ws.depth > 0.12 && mag > 0.3 && PV.t - PV.lastSpl > 0.32) {
      PV.lastSpl = PV.t;
      splash(p, false);
    }
    return;
  }
  if (!PV.swimming) {
    PV.swimming = true;
    splash(p, true);
    toast('Tu nages!');
  }
  const mv = mag > 0.15,
    tilt = mv ? 1.25 : 0.22;
  PV.swimTilt += (tilt - PV.swimTilt) * Math.min(1, dt * 4);
  p.y += (ws.surf - (mv ? 0.45 : 1.28) + Math.sin(PV.t * 3) * 0.04 - p.y) * Math.min(1, dt * 6);
  if (mv) {
    const w = PV.t * 5;
    arms[0].rotation.set(-(w % (2 * PI)), 0, -0.15);
    arms[1].rotation.set(-((w + PI) % (2 * PI)), 0, 0.15);
    legs[0].rotation.x = Math.sin(PV.t * 14) * 0.35;
    legs[1].rotation.x = -Math.sin(PV.t * 14) * 0.35;
    if (PV.t - lastStroke > PI / 5) {
      lastStroke = PV.t;
      const hp = new THREE.Vector3(Math.floor((PV.t * 5) / PI) % 2 ? 0.3 : -0.3, 1.3, 0.4).applyMatrix4(
        PV.player.matrixWorld,
      );
      splash(hp, false);
    }
  } else {
    arms[0].rotation.set(-0.5, 0, -1.1 + Math.sin(PV.t * 3) * 0.45);
    arms[1].rotation.set(-0.5, 0, 1.1 - Math.sin(PV.t * 3) * 0.45);
    legs[0].rotation.x = Math.sin(PV.t * 3) * 0.45;
    legs[1].rotation.x = -Math.sin(PV.t * 3) * 0.45;
    if (PV.t - lastStroke > 1.4) {
      lastStroke = PV.t;
      ripple(p.x, p.z, 1);
    }
  }
}
