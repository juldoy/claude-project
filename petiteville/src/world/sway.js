/* Réactions au contact (plage) : un objet souple (filet de volley, arbuste) plie quand on le pousse à pied ;
   tous (palmiers, chaise du sauveteur aussi) tremblent quand une auto les frappe doucement et cassent (`breakable`) sur un choc fort. À pied, le collider
   reste solide : on ne traverse jamais l'objet, il réagit seulement. Ressort amorti par objet, pivot = origine de l'objet. */
import { PV } from '../core/state.js';
import { poles } from '../places/city.js';

export const SWAY = [];

/* o : Object3D (pivot à sa base) ; c : collider (AABB) ; soft : plie quand le joueur pousse ;
   amp : inclinaison max (rad) ; k : raideur ; bulge : décalage horizontal (m) en plus de l'inclinaison (filet) */
export function addSway(o, c, { soft = false, amp = 0.1, k = 30, bulge = 0 } = {}) {
  c.sway = {
    o,
    c,
    soft,
    amp,
    k,
    bulge,
    ax: 0,
    az: 0,
    vx: 0,
    vz: 0,
    hitT: -9,
    rx0: o.rotation.x,
    rz0: o.rotation.z,
    px0: o.position.x,
    pz0: o.position.z,
    still: true,
  };
  SWAY.push(c.sway);
}

/* objet renversé (poteau cassable) : on remet l'inclinaison à zéro, le renversement prend le relais */
export function swayStop(s) {
  s.ax = s.az = s.vx = s.vz = 0;
  s.still = true;
  s.o.rotation.x = s.rx0;
  s.o.rotation.z = s.rz0;
  if (s.bulge) s.o.position.set(s.px0, s.o.position.y, s.pz0);
}

/* objet qui casse sous un véhicule (reçoit le choc fort) : réutilise les poteaux de physics.js (`poles`) —
   il se renverse autour de son pied, l'auto passe, il se relève 40 s plus tard quand aucune auto n'est proche.
   g : groupe dont l'origine est au pied ; c : son collider (solide à pied) */
export function breakable(g, c, msg) {
  const P = { g, c, down: 0, ang: 0, va: 0, msg };
  c.pole = P;
  poles.push(P);
  return P;
}

/* appelé par physics.js quand une auto frappe le collider (vitesse avant le rebond) : secousse selon la vitesse */
export function swayKick(s, vx, vz) {
  const sp = Math.hypot(vx, vz);
  if (sp < 1.5 || PV.t - s.hitT < 0.3) return;
  const kick = Math.min(1, sp / 14) * s.amp * (s.soft ? 14 : 9);
  s.vx += (vx / sp) * kick;
  s.vz += (vz / sp) * kick;
  s.hitT = PV.t;
  s.still = false;
}

/* distance d'un point à la boîte du collider */
function dBox(c, x, z) {
  const dx = x - Math.max(c.x0, Math.min(x, c.x1)),
    dz = z - Math.max(c.z0, Math.min(z, c.z1));
  return Math.hypot(dx, dz);
}

export function updateSway(dt) {
  if (PV.inside >= 0 || !SWAY.length) return;
  const P = PV.player.position;
  dt = Math.min(dt, 0.05);
  for (const s of SWAY) {
    const c = s.c;
    if (c.pole && c.pole.down) continue;
    if (s.still && (!s.soft || Math.abs(P.x - c.x0) > 30 || Math.abs(P.z - c.z0) > 30)) continue;
    /* à pied : pousser un objet souple le fait plier dans le sens de la marche */
    if (s.soft && !PV.driving && (PV.mvx || PV.mvz) && dBox(c, P.x, P.z) < 0.6) {
      s.vx += PV.mvx * s.amp * 9 * dt;
      s.vz += PV.mvz * s.amp * 9 * dt;
      s.still = false;
    }
    if (s.still) continue;
    /* ressort amorti, inclinaison bornée */
    s.vx += (-s.k * s.ax - 4 * s.vx) * dt;
    s.vz += (-s.k * s.az - 4 * s.vz) * dt;
    s.ax = Math.max(-s.amp, Math.min(s.amp, s.ax + s.vx * dt));
    s.az = Math.max(-s.amp, Math.min(s.amp, s.az + s.vz * dt));
    if (Math.abs(s.ax) + Math.abs(s.az) + Math.abs(s.vx) + Math.abs(s.vz) < 1e-4) {
      s.ax = s.az = s.vx = s.vz = 0;
      s.still = true;
    }
    const o = s.o;
    o.rotation.z = s.rz0 - s.ax;
    o.rotation.x = s.rx0 + s.az;
    if (s.bulge) {
      o.position.x = s.px0 + (s.ax / s.amp) * s.bulge;
      o.position.z = s.pz0 + (s.az / s.amp) * s.bulge;
    }
  }
}
