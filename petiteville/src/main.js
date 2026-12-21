import './style.css';
import { start } from './loop.js';
import { init as core_engine_1 } from './core/engine.js';
import { init as core_textures_1 } from './core/textures.js';
import { init as characters_1 } from './characters.js';
import { init as vehicles_car_1 } from './vehicles/car.js';
import { init as places_city_1 } from './places/city.js';
import { init as places_beach_1 } from './places/beach.js';
import { init as places_islands_1 } from './places/islands.js';
import { init as places_minigolf_1 } from './places/minigolf.js';
import { init as music_1 } from './music.js';
import { init as places_buildings_1 } from './places/buildings.js';
import { init as places_basketball_1 } from './places/basketball.js';
import { init as balls_1 } from './balls.js';
import { init as vehicles_radio_1 } from './vehicles/radio.js';
import { init as places_farm_1 } from './places/farm.js';
import { init as places_hotel_1 } from './places/hotel.js';
import { init as places_fantasia_1 } from './places/fantasia.js';
import { init as places_casino_1 } from './places/casino.js';
import { init as ui_hud_1 } from './ui/hud.js';
import { init as audio_1 } from './audio.js';
import { init as player_eat_1 } from './player/eat.js';
import { init as ui_menus_1 } from './ui/menus.js';
import { init as combat_1 } from './combat.js';
import { init as player_emotes_1 } from './player/emotes.js';
import { init as player_body_1, loadBodies } from './player/body.js';
import { init as controls_1 } from './controls.js';
import { init as loop_1 } from './loop.js';
import { init as ui_map_1 } from './ui/map.js';
import { init as vehicles_plane_1 } from './vehicles/plane.js';

const boot = () => {
  const h = window.claude?.hot;
  h?.ready ? h.ready(start) : start(h?.data ?? {});
};
core_engine_1();
core_textures_1();
characters_1();
vehicles_car_1();
places_city_1();
places_beach_1();
places_islands_1();
places_minigolf_1();
music_1();
places_buildings_1();
places_basketball_1();
balls_1();
vehicles_radio_1();
places_farm_1();
places_hotel_1();
places_fantasia_1();
places_casino_1();
ui_hud_1();
audio_1();
player_eat_1();
ui_menus_1();
combat_1();
player_emotes_1();
player_body_1();
controls_1();
loop_1();
ui_map_1();
vehicles_plane_1();
/* on attend la police et le corps réaliste du joueur (au plus 12 s) : rien n'apparaît avant qu'il soit prêt */
Promise.all([
  Promise.race([document.fonts.load('76px "Lilita One"'), new Promise(r => setTimeout(r, 1500))]).catch(() => {}),
  Promise.race([new Promise(r => loadBodies(r)), new Promise(r => setTimeout(r, 12000))]),
]).then(boot);
