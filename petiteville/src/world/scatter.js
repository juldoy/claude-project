import { SKINS, person } from '../characters.js';
import { PI } from '../core/engine.js';
import { box } from '../core/textures.js';
import { cars, coins, npcs } from '../places/city.js';
import { FARM_DX } from '../places/farm.js';
import { addCoin } from '../places/islands.js';
import { makeCar } from '../vehicles/car.js';

/* ---------- vie hors du centre-ville : liasses, passants, véhicules garés ----------
   Positions vérifiées contre les colliders (aucune dans un mur, un poteau ou un véhicule). */

const SHIRTS = [0x3b6ea5, 0xe53935, 0x43a047, 0xfdd835, 0x8e24aa, 0xff7043, 0x00897b, 0xf06292, 0x5d4037, 0x90a4ae];
const PANTS = [0x2c3e50, 0x5b7fa6, 0x1b1b1b, 0xd2b48c, 0x5d4037];
const HAIR = [0x3b2a1a, 0x111111, 0x8a5a2b, 0xc9a55a, 0x6b4423];

function someone(k, o = {}) {
  return person(SHIRTS[k % 10], PANTS[(k * 3) % 5], SKINS[(k * 2 + 1) % 5], HAIR[(k * 7) % 5], k % 2 === 1, o);
}

/* liasses de billets (dehors, réapparaissent après 45 s comme celles du centre) */
function scatterCash() {
  for (const [x, z] of [
    /* route de campagne et ferme */
    [-150, -3],
    [-250, 3],
    [-380, -2.5],
    [-500, 2.5],
    [-292 + FARM_DX, 5],
    [-305 + FARM_DX, -12],
    [-275 + FARM_DX, -28],
    /* parc aquatique, Fantasia */
    [-287, -5],
    [-100, -8],
    /* route et aéroport */
    [0, -180],
    [3, -260],
    [-2, -320],
    [-40, -344],
    [38, -344],
    [-145, -392],
    [120, -430],
    [-200, -440],
    /* zone industrielle, zoo */
    [-27, -104],
    [30, -100],
    [72, -40],
    /* stade, aréna, centre commercial */
    [225, -55],
    [265, -66],
    [196, -20],
    [130, 15],
    [160, 48],
    /* plage ouest et quai des croisières */
    [-230, 46],
  ])
    addCoin(x, z, -1);
  /* sur la jetée (dessus à y = 0,55) */
  for (const z of [70, 150]) {
    addCoin(-208, z, -1);
    coins[coins.length - 1].by = 1.55;
  }
}

/* passants qui marchent en ligne droite (aller-retour), au niveau du sol */
function scatterWalkers() {
  let k = 0;
  for (const [alongX, fix, c, lim] of [
    [true, 5.5, -160, 70], // route de campagne, devant Fantasia
    [true, -6, -290, 50], // devant le parc aquatique
    [true, 5.5, -470, 60], // vers la ferme
    [false, 6.5, -245, 80], // route de l'aéroport
    [false, -6.5, -230, 60],
    [true, -347.5, 0, 28], // devant l'aérogare
    [true, -97.3, -27, 15], // zone industrielle
    [false, 10, -125, 25],
    [true, -55, 235, 35], // place de l'aréna
    [true, -64, 240, 45],
    [true, 7.5, 125, 30], // stationnement du centre commercial
    [true, 5.5, 130, 40], // route de l'est
  ]) {
    const g = someone(k + 3),
      p = c + (((k * 37) % 100) / 100 - 0.5) * lim,
      dir = k % 2 ? 1 : -1;
    if (alongX) g.position.set(p, 0, fix);
    else g.position.set(fix, 0, p);
    g.rotation.y = alongX ? (dir > 0 ? PI / 2 : -PI / 2) : dir > 0 ? 0 : PI;
    npcs.push({ g, mode: 'walk', alongX, fix, c, lim, p, dir, sp: 1.2 + (k % 4) * 0.2, beach: true });
    k++;
  }
}

/* gens immobiles : voyageurs avec valise, ouvriers, fermiers */
function scatterIdle() {
  let k = 20;
  for (const [x, z, r, bag] of [
    [-26, -346.3, PI, true],
    [30, -346, PI, true],
    [-140, -392, 0, false], // devant le hangar
    [-30, -105, 0, false],
    [-298 + FARM_DX, 10, -PI / 2, false],
    [-278 + FARM_DX, -12, PI, false], // dans la cour (à -270, il était de l'autre côté de la clôture)
    [60, -40, PI / 2, false], // entrée du zoo
  ]) {
    const g = someone(k++);
    g.position.set(x, 0, z);
    g.rotation.y = r;
    npcs.push({ g, mode: 'idle', home: [x, z, r, 0], ph: k });
    if (bag) box(0.45, 0.65, 0.28, [0x37474f, 0x8e24aa, 0x1565c0][k % 3], x + 0.5, 0, z + 0.2, { col: true });
  }
}

/* véhicules garés (anciens et nouveaux styles) */
function scatterVehicles() {
  for (const [x, z, h, c, ty] of [
    /* quai des croisières : scooter et vélo près de la jetée */
    [-195.5, 55, 0, 0x26c6da, 'scooter'],
    [-193.5, 55, 0, 0xe53935, 'velo'],
    [-228, 45, PI / 2, 0xffd400, 'taxi'],
    /* aérogare */
    [-38, -344.5, PI / 2, 0xffd400, 'taxi'],
    [-20, -344.5, PI / 2, 0xeceff1, 'fourgonnette'],
    [22, -344.5, -PI / 2, 0x1e88e5, 'autobus'],
    /* zone industrielle */
    [-35, -102, 0, 0x546e7a, 'fourgonnette'],
    [-22, -102, 0, 0x8e24aa, 'berline'],
    [40, -100, PI, 0xff7043, 'fourgonnette'],
    /* stade et aréna */
    [194.5, -30, 0, 0xfb8c00, 'autobus'],
    [270, -62, PI / 2, 0xffd400, 'taxi'],
    /* centre commercial, plage, centre-ville */
    [127, 12, 0, 0xffd400, 'taxi'],
    [-34, -2.4, -PI / 2, 0xffd400, 'taxi'],
    /* parc aquatique et zoo */
    [-270, 4, PI / 2, 0xfce4ec, 'creme'],
    [66, -30, 0, 0xfce4ec, 'creme'],
    /* ferme */
    [-290 + FARM_DX, -14, 0, 0x795548, 'fourgonnette'],
  ]) {
    const k = makeCar(c, ty);
    k.position.set(x, 0, z);
    k.rotation.y = k.userData.h = h;
    k.userData.spawn = [x, z, h];
    cars.push(k);
  }
}

export function buildScatter() {
  scatterCash();
  scatterWalkers();
  scatterIdle();
  scatterVehicles();
}
