import { PV } from '../core/state.js';
import { noise } from '../audio.js';
import { colliders } from '../core/textures.js';
import { mg } from '../places/barGames.js';
import { golf } from '../places/minigolf.js';
import { baseY, endEmote } from './emotes.js';
import { waterState } from './swim.js';
import { toast } from '../ui/hud.js';
import { boating } from '../vehicles/boats.js';

export function groundAt(x, z) {
  let g = 0;
  for (const c of colliders) {
    if (c.dead || c.h === undefined || c.h > 1.35 || c.h < 0.2 || (c.fl !== undefined && c.fl !== PV.inside)) continue;
    if (x > c.x0 - 0.05 && x < c.x1 + 0.05 && z > c.z0 - 0.05 && z < c.z1 + 0.05 && c.h > g) g = c.h;
  }
  return g;
}
export function doJump() {
  if (
    PV.jumping ||
    PV.driving ||
    boating ||
    PV.pose ||
    PV.swimming ||
    mg ||
    golf.on ||
    (PV.inside < 0 && waterState(PV.player.position) && waterState(PV.player.position).depth > 0.4)
  )
    return;
  endEmote();
  PV.jumping = true;
  PV.jumpVY = 7.4;
  PV.jumpY = PV.floorY;
  noise(0.06, 300, 0.12);
}
export function updateJump(dt) {
  const { legs, arms } = PV.player.userData,
    P = PV.player.position;
  if (!PV.jumping) {
    if (PV.floorY > 0) {
      const g = groundAt(P.x, P.z);
      if (g < PV.floorY - 0.05 || PV.driving || PV.pose || (PV.inside < 0 && false)) {
        if (PV.driving || PV.pose) {
          PV.floorY = 0;
          return;
        }
        PV.jumping = true;
        PV.jumpVY = 0;
        PV.jumpY = PV.floorY;
      } else {
        P.y = baseY() + PV.floorY;
      }
    }
    return;
  }
  PV.jumpVY -= 22 * dt;
  PV.jumpY += PV.jumpVY * dt;
  const g = groundAt(P.x, P.z);
  if (PV.jumpVY < 0 && PV.jumpY <= g) {
    PV.jumpY = g;
    PV.jumping = false;
    PV.floorY = g;
    legs.forEach(l => (l.rotation.x = 0));
    noise(0.05, 200, 0.15);
    if (g > 0) toast('Hop! Sur le dessus!');
  } else if (PV.jumpY <= 0) {
    PV.jumpY = 0;
    PV.jumping = false;
    PV.floorY = 0;
    legs.forEach(l => (l.rotation.x = 0));
    noise(0.05, 200, 0.15);
  } else {
    legs[0].rotation.x = -0.7;
    legs[1].rotation.x = -0.3;
    arms[0].rotation.x = -2.2;
    arms[1].rotation.x = -2.2;
  }
  P.y = baseY() + PV.jumpY;
}
