import { PV } from '../core/state.js';
import { stopMelody } from '../audio.js';
import { $, INDOOR, PI, SKY, scene, sky } from '../core/engine.js';
import { endMg } from './barGames.js';
import { B } from './city.js';
import { endEmote } from '../player/emotes.js';
import { standUp } from '../player/player.js';
import { hud } from '../ui/hud.js';

export function fade(fn) {
  $('fade').style.opacity = 1;
  setTimeout(() => {
    fn();
    PV.snap = true;
    $('fade').style.opacity = 0;
  }, 220);
}
export function setIndoor(on) {
  const c = on ? INDOOR : SKY;
  scene.background.set(c);
  scene.fog.color.set(c);
  sky.visible = !on;
}
export function enter(i) {
  standUp();
  endEmote();
  PV.loftOn = false;
  PV.bjump = null;
  PV.floorY = 0;
  PV.jumping = false;
  fade(() => {
    PV.inside = i;
    PV.player.position.set(B[i].ox, 0, B[i].spawnZ ?? 4);
    PV.camYaw = PI;
    PV.face = PI;
    setIndoor(true);
    hud();
    if (B[i].onEnter) B[i].onEnter();
  });
}
/* devant la porte extérieure du bâtiment i : [x, z, face, camYaw] (étage sans porte : celle du rez-de-chaussée) */
export function exitPos(i) {
  const b = B[B[i].base ?? i];
  if (b.exit) return b.exit.slice(0, 4);
  return [b.k === 'garage' ? b.x + (b.s < 0 ? 3.2 : -3.2) : b.x, b.s * 8.2, b.s < 0 ? 0 : PI, b.s < 0 ? PI : 0];
}
/* `then` (facultatif) : appelé une fois dehors, après le fondu */
export function exitTo(i, then) {
  endMg();
  PV.loftOn = false;
  PV.bjump = null;
  PV.floorY = 0;
  PV.jumping = false;
  stopMelody();
  PV.songEnd = 0;
  fade(() => {
    /* étage sans porte extérieure (hôtel, hôpital) : on ressort par le rez-de-chaussée */
    PV.inside = -1;
    stopMelody();
    PV.songEnd = 0;
    const [x, z, face, yaw] = exitPos(i);
    PV.player.position.set(x, 0, z);
    PV.face = face;
    PV.camYaw = yaw;
    setIndoor(false);
    hud();
    if (then) then();
  });
}
