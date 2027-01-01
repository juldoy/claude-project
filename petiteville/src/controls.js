import { PV } from './core/state.js';
import { $ } from './core/engine.js';
import { toast } from './ui/hud.js';

export let zl, zr, joy, knob;

/* ---------- Contrôles ---------- */
export const keys = {};
export let jx = 0,
  jy = 0,
  joyId = null,
  jc = [0, 0],
  dragId = null,
  lastX = 0;
export const JR = 60;
export function joyMove(x, y) {
  let dx = x - jc[0],
    dy = y - jc[1],
    d = Math.hypot(dx, dy);
  if (d > JR) {
    jc[0] += dx * (1 - JR / d);
    jc[1] += dy * (1 - JR / d);
    dx *= JR / d;
    dy *= JR / d;
    d = JR;
    joy.style.left = jc[0] + 'px';
    joy.style.top = jc[1] + 'px';
  }
  const k = d < JR * 0.12 ? 0 : (d / JR - 0.12) / 0.88 / (d / JR || 1);
  jx = (dx / JR) * k;
  jy = (dy / JR) * k;
  knob.style.transform = `translate(${dx}px,${dy}px)`;
}
export const endJoy = e => {
  if (e.pointerId !== joyId) return;
  joyId = null;
  jx = jy = 0;
  joy.classList.remove('on');
  joy.style.left = '';
  joy.style.top = '';
  knob.style.transform = '';
};
export const resetJoy = () => {
  joyId = null;
  jx = jy = 0;
  joy.classList.remove('on');
  joy.style.left = '';
  joy.style.top = '';
  knob.style.transform = '';
  dragId = null;
};
export const endDrag = e => {
  if (e.pointerId === dragId) dragId = null;
};

export function init() {
  addEventListener('keydown', e => {
    if (e.target && e.target.tagName === 'INPUT') {
      if (e.key === 'Enter') {
        const b = [...document.querySelectorAll('#mlist button')].find(x => x.dataset.a === 'w');
        b && b.click();
      }
      return;
    }
    keys[e.code] = 1;
    if ((e.code === 'KeyE' || e.code === 'Enter') && PV.cur) {
      PV.cur.act();
    }
  });
  addEventListener('keyup', e => (keys[e.code] = 0));
  zl = $('zoneL');
  zr = $('zoneR');
  joy = $('joy');
  knob = $('knob');
  zl.addEventListener('pointerdown', e => {
    joyId = e.pointerId;
    jc = [e.clientX, e.clientY];
    joy.style.left = jc[0] + 'px';
    joy.style.top = jc[1] + 'px';
    joy.classList.add('on');
    try {
      zl.setPointerCapture(e.pointerId);
    } catch (_) {}
    joyMove(e.clientX, e.clientY);
  });
  zl.addEventListener('pointermove', e => {
    if (e.pointerId === joyId) joyMove(e.clientX, e.clientY);
  });
  zl.addEventListener('pointerup', endJoy);
  zl.addEventListener('pointercancel', endJoy);
  zl.addEventListener('lostpointercapture', endJoy);
  addEventListener('pointerup', e => {
    if (e.pointerId === joyId) endJoy(e);
    if (e.pointerId === dragId) dragId = null;
  });
  addEventListener('pointercancel', e => {
    if (e.pointerId === joyId) endJoy(e);
    if (e.pointerId === dragId) dragId = null;
  });
  addEventListener(
    'touchend',
    e => {
      if (!e.touches || e.touches.length === 0) resetJoy();
    },
    { passive: true },
  );
  addEventListener('touchcancel', () => resetJoy(), { passive: true });
  addEventListener('blur', resetJoy);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) resetJoy();
  });
  for (const z of [zl, zr])
    for (const ev of ['touchstart', 'touchmove']) z.addEventListener(ev, e => e.preventDefault(), { passive: false });
  document.addEventListener('contextmenu', e => e.preventDefault());
  /* Safari iOS ignore user-scalable=no : bloquer le zoom par pincement et par double-tape */
  for (const ev of ['gesturestart', 'gesturechange', 'dblclick'])
    document.addEventListener(ev, e => e.preventDefault());
  zr.addEventListener('pointerdown', e => {
    dragId = e.pointerId;
    lastX = e.clientX;
    try {
      zr.setPointerCapture(e.pointerId);
    } catch (_) {}
  });
  zr.addEventListener('pointermove', e => {
    if (e.pointerId !== dragId) return;
    PV.camYaw -= (e.clientX - lastX) * 0.0065;
    PV.rideLook -= (e.clientX - lastX) * 0.0065;
    lastX = e.clientX;
    PV.lastDrag = PV.t;
  });
  zr.addEventListener('pointerup', endDrag);
  zr.addEventListener('pointercancel', endDrag);
  zr.addEventListener('lostpointercapture', endDrag);
  $('act').addEventListener('pointerdown', e => {
    e.preventDefault();
    /* en cellule : seuls le lit (spot `jail`) et « Se lever » restent permis */
    if (PV.JAIL && PV.JAIL.until < 1e8 && !PV.pose && !(PV.cur && PV.cur.jail)) {
      toast('🔒 Tu es enfermé! Attends la fin de ta peine.');
      return;
    }
    PV.cur && PV.cur.act();
  });
}
