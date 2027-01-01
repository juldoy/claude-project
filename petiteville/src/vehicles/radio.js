import { PV } from '../core/state.js';
import { AC, MASTER, ac, stopMelody, tone } from '../audio.js';
import { $ } from '../core/engine.js';
import { SONGS, playSong } from '../music.js';
import { panel } from '../places/casino.js';
import { cars } from '../places/city.js';
import { polLights } from '../player/eat.js';
import { doJump } from '../player/jump.js';
import { updateJail } from '../police.js';
import { toast } from '../ui/hud.js';
import { closeMenu } from '../ui/menus.js';
import { wk } from './garage.js';

/* ---------- radio des véhicules ---------- */
export const RADIO = [
  ['dance', 'Dance'],
  ['rap', 'Rap'],
  ['popr', 'Pop'],
  ['latino', 'Latino'],
];
export const radio = { st: null, i: 0 };
export function radioPlay() {
  if (!radio.st) return;
  const L = SONGS[radio.st];
  radio.i = radio.i % L.length;
  playSong(radio.i, radio.st);
  toast('📻 ' + RADIO.find(r => r[0] === radio.st)[1] + ' · ' + L[radio.i][0]);
  $('radio').classList.add('on');
}
export function radioOff() {
  radio.st = null;
  stopMelody();
  PV.songEnd = 0;
  $('radio').classList.remove('on');
}
export function radioPanel() {
  PV.radioMenu = true;
  const cur = radio.st ? SONGS[radio.st][radio.i % SONGS[radio.st].length][0] : '';
  panel(
    '📻 Radio' + (cur ? ' · ' + cur : ''),
    '<div class="gbtns">' +
      RADIO.map(
        ([k, n]) =>
          `<button data-a="${k}" class="${radio.st === k ? 'on' : ''}"><b>${n}</b>${radio.st === k ? '<span>♪</span>' : ''}<small>${SONGS[k].length} chansons</small></button>`,
      ).join('') +
      '</div><div class="gbtns"><button data-a="next"><b>⏭ Chanson suivante</b></button><button data-a="off"><b>Éteindre</b></button></div>',
    a => {
      if (a === 'off') {
        radioOff();
        toast('Radio éteinte');
      } else if (a === 'next') {
        if (!radio.st) return;
        radio.i++;
        radioPlay();
      } else {
        radio.st = a;
        radio.i = Math.floor(Math.random() * SONGS[a].length);
        radioPlay();
      }
      radioPanel();
    },
  );
}
export let cmotor = null;
function stopMotor() {
  const m = cmotor;
  cmotor = null;
  try {
    m.g.gain.setTargetAtTime(0, m.a.currentTime, 0.08);
    m.o.stop(m.a.currentTime + 0.4);
    m.o2.stop(m.a.currentTime + 0.4);
  } catch (e) {}
}
export function updateEngine() {
  const on = PV.driving && !wk && PV.car && !PV.car.userData.bike && !PV.car.userData.sink;
  // contexte audio recréé (iOS) : l'ancien moteur est muet, on le rebâtit sur le nouveau
  if (cmotor && cmotor.a !== AC) cmotor = null;
  /* électrique (Hyundai IONIQ, Kona électrique, NEXO) : sifflement doux au lieu du moteur ; rebâti en changeant d'auto */
  const ev = !!(on && PV.car.userData.ev) || !!(on && PV.car.userData.h2);
  if (cmotor && on && cmotor.ev !== ev) stopMotor();
  if (on && !cmotor) {
    try {
      const a = ac();
      if (a) {
        const o = a.createOscillator(),
          o2 = a.createOscillator(),
          f = a.createBiquadFilter(),
          g = a.createGain();
        o.type = ev ? 'sine' : 'sawtooth';
        o2.type = ev ? 'sine' : 'triangle';
        o.frequency.value = 36;
        o2.frequency.value = 72;
        f.type = 'lowpass';
        f.frequency.value = 220;
        f.Q.value = 0.7;
        g.gain.value = 0;
        o.connect(f);
        o2.connect(f);
        f.connect(g).connect(MASTER || a.destination);
        o.start();
        o2.start();
        g.gain.setTargetAtTime(0.022, a.currentTime, 0.3);
        cmotor = { o, o2, f, g, a, ev };
      }
    } catch (e) {}
  } else if (!on && cmotor) stopMotor();
  if (cmotor) {
    const u = PV.car.userData,
      sp = Math.min(1, Math.hypot(u.vx || 0, u.vz || 0) / (u.max || 15)),
      r = cmotor.a.currentTime,
      lv = radio.st ? 0.6 : 1;
    const e = cmotor.ev;
    /* F1 : moteur aigu qui hurle à haut régime */
    const hi = u.f1 ? 2.4 : 1;
    cmotor.o.frequency.setTargetAtTime(e ? 220 + sp * 900 : (34 + sp * 62) * hi, r, 0.15);
    cmotor.o2.frequency.setTargetAtTime(e ? 330 + sp * 1350 : (68 + sp * 124) * hi, r, 0.15);
    cmotor.f.frequency.setTargetAtTime(e ? 2400 : 200 + sp * 420, r, 0.2);
    cmotor.g.gain.setTargetAtTime((e ? 0.004 + sp * 0.008 : 0.018 + sp * 0.022) * lv, r, 0.2);
  }
}
export function updateRadio() {
  updateEngine();
  updateJail();
  const show = PV.driving && !wk;
  $('radio').style.display = show ? 'block' : 'none';
  const em = PV.driving && !wk && ['police', 'pompier', 'ambulance'].includes(PV.car.userData.type);
  $('siren').style.display = em ? 'block' : 'none';
  if (!em && PV.siren) {
    PV.siren = false;
    $('siren').classList.remove('on');
  }
  if (PV.siren && PV.t > PV.sirenT) {
    PV.sirenT = PV.t + 0.5;
    const hi = Math.floor(PV.t * 2) % 2;
    tone(hi ? 960 : 700, 0.45, 0, 'sawtooth', 0.035);
  }
  {
    const on = Math.floor(PV.t * 3) % 2;
    polLights.forEach((m, i) => (m.visible = i % 2 === on));
    for (const k of cars) {
      const fl = k.userData.flash;
      if (fl)
        fl.forEach(
          (m, i) =>
            (m.visible = !((PV.siren && k === PV.car) || k.userData.pursuit) || (i + Math.floor(PV.t * 6)) % 2 === 0),
        );
    }
  }
  if (PV.t - PV.polSlide < 1.1 && PV.inside >= 0) {
    const k = Math.min(1, (PV.t - PV.polSlide) / 1),
      p = PV.player.position;
    p.y = 3.2 * (1 - k * k);
    PV.player.userData.arms.forEach(a => (a.rotation.x = -2.8));
    if (k >= 1) {
      p.y = 0;
      PV.polSlide = -9;
      PV.player.userData.arms.forEach((a, j) => a.rotation.set(0, 0, j ? 0.08 : -0.08));
      toast("Wouuush! Prêt pour l'appel!");
    }
  }
  if (!PV.driving && radio.st) {
    radioOff();
    if (PV.radioMenu) closeMenu();
  }
  if (PV.driving && radio.st && PV.t > PV.songEnd + 0.4) {
    radio.i++;
    radioPlay();
  }
}

export function init() {
  $('jump').addEventListener('pointerdown', e => {
    e.preventDefault();
    e.stopPropagation();
    doJump();
  });
  $('siren').addEventListener('pointerdown', e => {
    e.preventDefault();
    e.stopPropagation();
    PV.siren = !PV.siren;
    $('siren').classList.toggle('on', PV.siren);
  });
  $('radio').addEventListener('pointerdown', e => {
    e.preventDefault();
    e.stopPropagation();
    radioPanel();
  });
}
