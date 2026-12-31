import { PV } from '../core/state.js';
import { kaching } from '../audio.js';
import { $, PI } from '../core/engine.js';
import { mg } from '../places/barGames.js';
import { bb } from '../places/basketball.js';
import { vb } from '../places/beach.js';
import { B } from '../places/city.js';
import { golf, golfCard, golfTotal } from '../places/minigolf.js';
import { hold } from '../player/eat.js';
import { boat, boating } from '../vehicles/boats.js';

export let toastT;

export function hud() {
  $('money').textContent = PV.money + ' $';
  $('bank').textContent = 'Banque : ' + PV.bank + ' $';
  $('place').textContent = PV.farmTxt
    ? PV.farmTxt
    : bb.on
      ? 'Basket · ' + bb.made + ' panier' + (bb.made > 1 ? 's' : '') + ' / ' + bb.shots + ' tirs'
      : mg
        ? mg.k === 'darts'
          ? 'Fléchettes · ' + mg.left + ' dard' + (mg.left > 1 ? 's' : '') + ' · ' + mg.score + ' pts'
          : 'Billard · ' + mg.sunk + '/10 · ' + mg.shots + ' coups'
        : PV.inside < 0
          ? golf.on
            ? 'Mini-putt · Trou ' +
              (golf.h + 1) +
              '/' +
              golf.C.holes.length +
              ' · ' +
              golf.st +
              ' coup' +
              (golf.st > 1 ? 's' : '') +
              ' · Total ' +
              golfTotal().tot
            : PV.lh
              ? 'Sommet du phare'
              : PV.roof
                ? 'Party sur le toit'
                : boating
                  ? 'En ' + boat.userData.n.toLowerCase()
                  : vb.on
                    ? 'Volley · Toi ' + vb.sc[0] + ' - ' + vb.sc[1] + ' Eux'
                    : PV.driving
                      ? 'Petiteville, en ' + PV.car.userData.n.toLowerCase()
                      : 'Petiteville'
          : B[PV.inside].n;
  golfCard();
}
/* durée d'affichage selon la longueur du texte (2,2 s pour un mot, jusqu'à 7 s pour une longue phrase), ou `ms` */
export function toast(s, ms) {
  const e = $('toast');
  e.textContent = s;
  e.classList.add('on');
  clearTimeout(toastT);
  toastT = setTimeout(() => e.classList.remove('on'), ms || Math.max(2200, Math.min(7000, String(s).length * 60)));
}
export function buy(c, msg, item) {
  if (PV.money < c) return toast("Pas assez d'argent. Ramasse des liasses d'argent!");
  PV.money -= c;
  hud();
  toast(msg);
  kaching();
  if (item) hold(item);
}

export function init() {
  /* ---------- État du jeu ---------- */
  PV.money = 0;
  PV.bank = 0;
  PV.inside = -1;
  PV.driving = false;
  PV.camYaw = PI / 2;
  PV.face = 0;
  PV.lastDrag = -9;
  PV.snap = true;
  PV.t = 0;
  PV.cur = null;
  PV.mvx = 0;
  PV.mvz = 0;
  PV.doorCd = 0;
}
