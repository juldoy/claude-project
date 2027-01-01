import { PV } from './core/state.js';
import { noise, tone } from './audio.js';
import { walkAnim } from './characters.js';
import { PI } from './core/engine.js';
import { fade, setIndoor } from './places/doors.js';
import { RIDE, rideEnd } from './places/fantasia.js';
import { endEmote } from './player/emotes.js';
import { standUp } from './player/player.js';
import { hud, toast } from './ui/hud.js';
import { boating, leaveBoat } from './vehicles/boats.js';

export function arrest(n) {
  if (PV.JAIL || !PV.POL) return;
  PV.JAIL = { until: 1e9 };
  tone(1800, 0.15, 0, 'square', 0.06);
  tone(1200, 0.3, 0.18, 'square', 0.06);
  noise(0.12, 2500, 0.3, 0.5);
  toast("🚨 Tu es en état d'arrestation! Les menottes…");
  const g = n.g;
  g.rotation.y = Math.atan2(PV.player.position.x - g.position.x, PV.player.position.z - g.position.z);
  setTimeout(
    () =>
      fade(() => {
        try {
          endEmote();
        } catch (e) {}
        if (RIDE)
          try {
            rideEnd();
          } catch (e) {}
        if (boating && typeof leaveBoat === 'function')
          try {
            leaveBoat();
          } catch (e) {}
        if (PV.driving) {
          PV.driving = false;
          PV.player.visible = true;
          PV.car.rotation.z = 0;
          const { legs, arms } = PV.player.userData;
          legs.forEach(l => l.rotation.set(0, 0, 0));
          arms[0].rotation.set(0, 0, -0.08);
          arms[1].rotation.set(0, 0, 0.08);
        }
        try {
          standUp();
        } catch (e) {}
        if (PV.eat && PV.eat.m.parent) {
          PV.eat.m.parent.remove(PV.eat.m);
          PV.eat = null;
        }
        if (n.home) {
          g.position.set(n.home[0], n.home[3], n.home[1]);
          g.rotation.y = n.home[2];
        }
        walkAnim(g, 0, 0);
        jailNow('Clac! 🔒 Tu passes 20 secondes en cellule.');
      }),
    900,
  );
}
export function jailNow(msg) {
  PV.roof = false;
  PV.lh = false;
  PV.loftOn = false;
  PV.inside = PV.POL.ip;
  setIndoor(true);
  PV.player.position.set(PV.POL.ox - 3.9, 0, PV.POL.oz - 5.6);
  PV.player.rotation.set(0, 0, 0);
  PV.face = 0;
  PV.camYaw = PI;
  PV.snap = true;
  hud();
  PV.JAIL = { until: PV.t + 20, nx: PV.t + 5 };
  noise(0.25, 300, 0.6);
  tone(180, 0.15, 0.05, 'square', 0.08);
  toast(msg);
}
export function jailPlayer(msg) {
  if (PV.JAIL) return;
  PV.JAIL = { until: 1e9 };
  fade(() => {
    try {
      standUp();
    } catch (e) {}
    jailNow(msg);
  });
}
export function updateJail() {
  if (!PV.JAIL || PV.JAIL.until > 1e8) return;
  const P = PV.player.position;
  if (PV.inside !== PV.POL.ip || PV.driving || boating || RIDE) {
    if (PV.driving) {
      PV.driving = false;
      PV.player.visible = true;
    }
    if (RIDE)
      try {
        rideEnd();
      } catch (e) {}
    PV.inside = PV.POL.ip;
    setIndoor(true);
    PV.roof = false;
    PV.lh = false;
    PV.loftOn = false;
    P.set(PV.POL.ox - 3.9, 0, PV.POL.oz - 5.6);
    PV.snap = true;
    hud();
  }
  if (PV.t < PV.JAIL.until) {
    /* intérieur de la cellule moins le rayon du joueur (0,45) : sinon il se retrouve dans les barreaux et, une fois
       « coincé », il peut traverser les colonnes */
    P.x = Math.max(PV.POL.ox - 5.0, Math.min(PV.POL.ox - 2.85, P.x));
    P.z = Math.max(PV.POL.oz - 6.5, Math.min(PV.POL.oz - 5.4, P.z));
    if (P.y > 1.2) P.y = 1.2;
  }
  if (PV.t >= PV.JAIL.nx && PV.t < PV.JAIL.until - 1) {
    PV.JAIL.nx = PV.t + 5;
    toast('🔒 Encore ' + Math.ceil(PV.JAIL.until - PV.t) + ' secondes en cellule…');
  }
  if (PV.t >= PV.JAIL.until) {
    PV.JAIL = null;
    fade(() => {
      if (PV.inside === PV.POL.ip) {
        /* assis sur le lit de la cellule : se lever avant de sortir */
        try {
          standUp();
        } catch (e) {}
        PV.player.position.set(PV.POL.ox - 3.9, 0, PV.POL.oz - 4.0);
        PV.face = PI;
        PV.camYaw = PI;
        PV.snap = true;
      }
      toast('🔓 Tu es libéré! Sois sage cette fois…');
    });
    noise(0.2, 400, 0.4);
  }
}
