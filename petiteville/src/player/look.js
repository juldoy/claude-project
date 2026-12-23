import { PV } from '../core/state.js';
import { kaching } from '../audio.js';
import { $, PI } from '../core/engine.js';
import {
  BEARDS,
  BUILDS,
  CLOTH_C,
  HAIR_C,
  HATS,
  PANTS_C,
  PRESETS,
  SALON,
  SHOE_C,
  SKIN_C,
  STYLES,
  TOPS,
  WARD,
  hx,
  plook,
} from '../places/buildings.js';
import { panel } from '../places/casino.js';
import { B } from '../places/city.js';
import { rebuildPlayer, standUp } from './player.js';
import { toast } from '../ui/hud.js';

export function lookPanel(kind, tab) {
  const T = kind === 'salon' ? SALON : WARD;
  tab = tab || T[0][1];
  const L = plook,
    sc = $('menu').querySelector('.mcard').scrollTop;
  const opt = (a, lbl, on) =>
    `<button data-a="${a}" class="${on ? 'on' : ''}"><b>${lbl}</b>${on ? '<span>✓</span>' : ''}</button>`;
  const sw = (k, c, lbl = '') =>
    `<button data-a="${k}=${c}" class="sw${plook[k] === c ? ' on' : ''}" style="background:${hx(c)}" title="${lbl}"></button>`;
  let h =
    '<div class="tabs">' +
    T.map(([n, k]) => `<button data-a="tab:${k}" class="${k === tab ? 'on' : ''}">${n}</button>`).join('') +
    '</div>';
  const grid = a => '<div class="gbtns">' + a.join('') + '</div>',
    sws = a => '<div class="sws">' + a.join('') + '</div>';
  if (tab === 'style') h += grid(STYLES.map(([k, n]) => opt('style=' + k, n, L.style === k)));
  if (tab === 'hair')
    h += grid(
      HAIR_C.map(
        ([n, c]) =>
          `<button data-a="hair=${c}" class="${L.hair === c ? 'on' : ''}"><b><i class="dot" style="background:${hx(c)}"></i>${n}</b></button>`,
      ),
    );
  if (tab === 'beard')
    h += grid(BEARDS.map(([k, n]) => opt('beard=' + k, n, L.beard === k || (L.beard === true && k === 'full'))));
  if (tab === 'skin')
    h += grid(
      SKIN_C.map(
        ([n, c]) =>
          `<button data-a="skin=${c}" class="${L.skin === c ? 'on' : ''}"><b><i class="dot" style="background:${hx(c)}"></i>${n}</b></button>`,
      ),
    );
  if (tab === 'tenues') h += grid(PRESETS.map(([n], i) => opt('preset=' + i, n, false)));
  if (tab === 'top') h += grid(TOPS.map(([k, n]) => opt('top=' + k, n, L.top === k && !L.uniform)));
  if (tab === 'shirt') h += sws(CLOTH_C.map(c => sw('shirt', c)));
  if (tab === 'pants')
    h +=
      grid([opt('skirt=false', 'Pantalon', !L.skirt), opt('skirt=true', 'Jupe', L.skirt)]) +
      sws(PANTS_C.map(c => sw('pants', c)));
  if (tab === 'shoe') h += sws(SHOE_C.map(c => sw('shoe', c)));
  if (tab === 'hat')
    h +=
      grid(HATS.map(([k, n]) => opt('hat=' + k, n, L.hat === k || (L.hat === true && k === 'cap')))) +
      '<small>Couleur du chapeau</small>' +
      sws(CLOTH_C.map(c => sw('hatC', c)));
  if (tab === 'acc')
    h += grid([
      opt('shades=!', 'Lunettes de soleil', L.shades),
      opt('chain=!', 'Chaîne en or', L.chain),
      opt('hoops=!', "Boucles d'oreilles", L.hoops),
      opt('bracelet=!', 'Bracelet', L.bracelet),
      opt('belt=!', 'Ceinture', L.belt),
    ]);
  if (tab === 'body')
    h +=
      grid([opt('fem=false', 'Homme', !L.fem), opt('fem=true', 'Femme', L.fem)]) +
      grid(BUILDS.map(([k, n]) => opt('build=' + k, n, L.build === k)));
  $('menu').classList.add('dress');
  panel(kind === 'salon' ? 'Salon de coiffure' : 'Boutique de vêtements', h, a => {
    if (a.startsWith('tab:')) return lookPanel(kind, a.slice(4));
    let [k, v] = a.split('=');
    if (k === 'preset') {
      Object.assign(plook, PRESETS[+v][1]);
      toast('Tenue : ' + PRESETS[+v][0]);
    } else {
      v = v === '!' ? !plook[k] : v === 'false' ? false : v === 'true' ? true : /^\d+$/.test(v) ? +v : v;
      plook[k] = v;
      if (['top', 'shirt', 'pants', 'skirt'].includes(k)) plook.uniform = null;
    }
    /* choisir des vêtements enlève le maillot de bain (sinon le joueur reste en maillot) */
    if (k === 'preset' || ['top', 'shirt', 'pants', 'skirt', 'shoe'].includes(k)) plook.swim = false;
    rebuildPlayer();
    kaching();
    lookPanel(kind, tab);
  });
  $('menu').querySelector('.mcard').scrollTop = sc;
}
export function openLook(kind, tab) {
  if (PV.driving) return;
  const b = B[PV.inside];
  if (PV.pose) standUp();
  const x = b.ox + 4.5,
    z = 0.5;
  PV.player.position.set(x, 0, z);
  PV.player.rotation.y = PV.face = PI / 2;
  PV.dressCam = { d: 4.4, h: 1.3, ly: -0.1 };
  lookPanel(kind, tab);
  PV.menuPos = [x, z];
}
