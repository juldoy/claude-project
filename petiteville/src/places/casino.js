import * as THREE from 'three';
import { PV } from '../core/state.js';
import { kaching, noise, tone } from '../audio.js';
import { SKINS, gc, person } from '../characters.js';
import { $, PI, scene } from '../core/engine.js';
import { M, T, TM, box, chrome, colliders, emit, glassMat, label, tex } from '../core/textures.js';
import { B, spots } from './city.js';
import { bulbs } from './fantasia2.js';
import { fires, fishes, slotScreens } from './houses.js';
import { CAS } from './minigolf.js';
import { hud } from '../ui/hud.js';
import { openMenu } from '../ui/menus.js';

export let REDS;

export function buildCasinoOutside() {
  const X = (CAS.x0 + CAS.x1) / 2,
    W = CAS.x1 - CAS.x0,
    D = CAS.z1 - CAS.z0;
  const fac = tex((g, S) => {
    g.fillStyle = '#14110c';
    g.fillRect(0, 0, S, S);
    for (let i = 0; i < 4; i++) {
      g.fillStyle = '#d4af37';
      g.fillRect(i * 64, 0, 4, S);
    }
    g.fillStyle = 'rgba(212,175,55,.5)';
    g.fillRect(0, S - 6, S, 6);
  });
  box(W, 9, D, 0, X, 0, (CAS.z0 + CAS.z1) / 2, { mat: TM(fac, 'casfac', { roughness: 0.3, metalness: 0.6 }), ts: 4 });
  colliders.push({ x0: CAS.x0, x1: CAS.x1, z0: CAS.z0, z1: CAS.z1 });
  box(W + 0.6, 0.5, D + 0.6, 0xd4af37, X, 9, (CAS.z0 + CAS.z1) / 2);
  const sg = label('CASINO ROYAL', '#8b0000', '#ffd54f', 10, 1.8);
  sg.position.set(X, 7.2, CAS.z1 + 0.06);
  box(8, 0.3, 3, 0x8b0000, X, 4, CAS.z1 + 1.5);
  for (let k = 0; k <= 16; k++) {
    const b = new THREE.Mesh(
      gc('mbulb', () => new THREE.SphereGeometry(0.09, 8, 6)),
      emit(0xfff3b0),
    );
    b.position.set(X - 4 + k * 0.5, 3.95, CAS.z1 + 3.02);
    scene.add(b);
    bulbs.push(b);
  }
  for (const dx of [-3.6, 3.6]) {
    const c = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.35, 4, 16), M(0xd4af37, 0.3, 0.9));
    c.position.set(X + dx, 2, CAS.z1 + 2.7);
    c.castShadow = true;
    scene.add(c);
    colliders.push({ x0: X + dx - 0.35, x1: X + dx + 0.35, z0: CAS.z1 + 2.35, z1: CAS.z1 + 3.05 });
  }
  box(2.6, 3, 0.12, 0x2b0000, X, 0, CAS.z1 + 0.05);
  box(2.2, 2.7, 0.05, 0, X, 0, CAS.z1 + 0.12, { mat: glassMat });
  box(2.4, 0.03, 6, 0xb71c1c, X, 0, CAS.z1 + 3.1, { shadow: false });
}
export function buildCasinoInside(i) {
  PV.curWhere = i;
  const ox = 1000 + i * 50,
    oz = 0,
    b = B[i];
  b.ox = ox;
  b.spawnZ = 8.4;
  b.exitZ = 9.6;
  b.exit = [(CAS.x0 + CAS.x1) / 2, CAS.z1 + 1.6, 0, PI];
  const f = (w, h, d, c, dx, dz, y = 0, col = true, o = {}) =>
    box(w, h, d, c, ox + dx, y, oz + dz, Object.assign({ col }, o));
  const spot = (dx, dz, label, act, r = 1.2) => spots.push({ x: ox + dx, z: oz + dz, r, where: i, label, act });
  const carpet = TM(
    tex((g, S) => {
      g.fillStyle = '#6d0f1a';
      g.fillRect(0, 0, S, S);
      g.strokeStyle = '#c9a54a';
      g.lineWidth = 3;
      for (let k = 0; k < 4; k++) {
        g.beginPath();
        g.arc(64 + (k % 2) * 128, 64 + Math.floor(k / 2) * 128, 40, 0, PI * 2);
        g.stroke();
        g.beginPath();
        g.moveTo(64 + (k % 2) * 128, 24 + Math.floor(k / 2) * 128);
        g.lineTo(104 + (k % 2) * 128, 64 + Math.floor(k / 2) * 128);
        g.lineTo(64 + (k % 2) * 128, 104 + Math.floor(k / 2) * 128);
        g.lineTo(24 + (k % 2) * 128, 64 + Math.floor(k / 2) * 128);
        g.closePath();
        g.stroke();
      }
    }),
    'carpet',
    { roughness: 1 },
  );
  f(26, 0.1, 20, 0, 0, 0, -0.1, false, { mat: carpet, ts: 3, shadow: false });
  const wm = TM(T.paint(0x3b0d14), 'caswall');
  f(26.6, 3.2, 0.3, 0, 0, -10.15, 0, true, { mat: wm });
  f(0.3, 3.2, 20, 0, -13.15, 0, 0, true, { mat: wm });
  f(0.3, 3.2, 20, 0, 13.15, 0, 0, true, { mat: wm });
  f(12, 0.6, 0.3, 0, -7, 10.15, 0, true, { mat: wm });
  f(12, 0.6, 0.3, 0, 7, 10.15, 0, true, { mat: wm });
  for (const [w, d, x, z] of [
    [26.6, 0.34, 0, -10.15],
    [0.34, 20, -13.15, 0],
    [0.34, 20, 13.15, 0],
  ])
    f(w, 0.15, d, 0xd4af37, x, z, 0, false);
  f(2, 0.03, 1.2, 0xd4af37, 0, 9.4, 0, false, { shadow: false });
  {
    const l = label('CASINO ROYAL PETITEVILLE', '#2b0000', '#ffd54f', 8, 1.1);
    l.position.set(ox, 2.4, oz - 9.98);
  }
  for (const [x, z] of [
    [-6, -2],
    [6, -2],
    [0, 4],
    [-6, 6],
    [8, 4],
  ]) {
    const sp = new THREE.Mesh(
      gc('flspot', () => new THREE.CircleGeometry(1.6, 24)),
      new THREE.MeshBasicMaterial({
        color: 0xffe9a8,
        transparent: true,
        opacity: 0.12,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    sp.rotation.x = -PI / 2;
    sp.position.set(ox + x, 0.02, oz + z);
    scene.add(sp);
  }
  /* machines à sous */
  for (let k = 0; k < 9; k++) {
    const z = -8 + k * 1.7;
    f(0.9, 1.9, 0.9, 0x8b0000, -12.4, z);
    f(0.95, 0.25, 0.95, 0xd4af37, -12.4, z, 1.9, false);
    const sm = new THREE.MeshStandardMaterial({ color: 0x111111, emissive: 0x000000 });
    const sc = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 0.5), sm);
    sc.rotation.y = PI / 2;
    sc.position.set(ox - 11.94, 1.3, oz + z);
    scene.add(sc);
    slotScreens.push(sm);
    const lv = new THREE.Mesh(
      gc('lever', () => new THREE.CylinderGeometry(0.03, 0.03, 0.6, 6)),
      chrome,
    );
    lv.position.set(ox - 11.95, 1.25, oz + z + 0.55);
    scene.add(lv);
    f(0.45, 0.7, 0.45, 0x2b2b2b, -11.3, z, 0, false);
    spot(-10.6, z, 'Machine à sous', () => openSlots(), 0.85);
    if (k % 3 === 1) {
      const g = person([0x3b6ea5, 0xd2793a, 0x8e5aa8][k % 3], 0x2c3e50, SKINS[k % 5], 0x3b2a1a, k % 2 === 0);
      g.position.set(ox - 11.3, 0.7 - 0.8 * g.userData.hs, oz + z);
      g.rotation.y = -PI / 2;
      g.userData.legs.forEach(l => (l.rotation.x = -PI / 2));
      g.userData.arms[1].rotation.x = -1.1;
    }
  }
  /* roulette */
  {
    const rx = -3,
      rz = -4;
    f(4, 0.85, 2, 0x5d2e0f, rx, rz);
    f(3.7, 0.03, 1.7, 0x0b6623, rx, rz, 0.85, false);
    PV.roulWheel = new THREE.Group();
    const wb = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.7, 0.18, 37), M(0x3e2723, 0.4));
    PV.roulWheel.add(wb);
    for (let k = 0; k < 37; k++) {
      const s = new THREE.Mesh(
        gc('rslot', () => new THREE.BoxGeometry(0.09, 0.02, 0.18)),
        M(k === 0 ? 0x0b8a3a : k % 2 ? 0xc62828 : 0x111111, 0.4),
      );
      const a = (k / 37) * PI * 2;
      s.position.set(Math.cos(a) * 0.5, 0.1, Math.sin(a) * 0.5);
      s.rotation.y = -a;
      PV.roulWheel.add(s);
    }
    const cone = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.25, 12), M(0xd4af37, 0.3, 0.9));
    cone.position.y = 0.18;
    PV.roulWheel.add(cone);
    PV.roulWheel.position.set(ox + rx - 1.3, 0.95, oz + rz);
    scene.add(PV.roulWheel);
    const cr = person(0xf4f4f4, 0x15151a, SKINS[2], 0x111111, true, { uniform: 'waiter' });
    cr.position.set(ox + rx, 0, oz + rz - 1.6);
    spot(rx, rz + 1.6, 'Roulette', () => openRoulette(), 1.4);
    for (const [x, fe] of [
      [rx - 1.2, true],
      [rx + 1.4, false],
    ]) {
      const g = person(fe ? 0xb83b4a : 0x222222, 0x2c3e50, SKINS[fe ? 1 : 3], fe ? 0xc9a55a : 0x2a1a10, fe, {
        top: fe ? 'dress' : 'jacket',
      });
      g.position.set(ox + x, 0, oz + rz + 1.4);
      g.rotation.y = PI;
    }
  }
  /* blackjack */
  for (const [bx2, bz] of [
    [5.5, -4.5],
    [5.5, 3],
  ]) {
    /* demi-disque côté +z (joueurs, spot), côté plat au croupier : la collision suit la table (avant : dessin du côté -z) */
    const tb = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 1.6, 0.85, 28, 1, false, -PI / 2, PI), M(0x5d2e0f, 0.5));
    tb.position.set(ox + bx2, 0.425, oz + bz);
    scene.add(tb);
    const fl = new THREE.Mesh(
      new THREE.CylinderGeometry(1.45, 1.45, 0.03, 28, 1, false, -PI / 2, PI),
      M(0x0b6623, 0.9),
    );
    fl.position.set(ox + bx2, 0.86, oz + bz);
    scene.add(fl);
    for (const [hw, dz] of [
      [1.6, 0.75],
      [1.35, 1.2],
      [0.85, 1.6],
    ])
      colliders.push({ x0: ox + bx2 - hw, x1: ox + bx2 + hw, z0: oz + bz - 0.05, z1: oz + bz + dz });
    const dl = person(0xf4f4f4, 0x15151a, SKINS[0], 0x5a3a1a, bz > 0, { uniform: 'waiter' });
    dl.position.set(ox + bx2, 0, oz + bz - 0.6);
    spot(bx2, bz + 2.4, 'Blackjack', () => openBlackjack(), 1.2);
  }
  /* bar et sécurité */
  f(6, 1.1, 0.9, 0x1a1a1a, 8, 8.6 - 17);
  f(6.2, 0.08, 1.1, 0xd4af37, 8, -8.4, 1.1, false);
  for (let k = 0; k < 10; k++) {
    const bt = new THREE.Mesh(
      gc('bottle', () => new THREE.CylinderGeometry(0.05, 0.06, 0.32, 8)),
      M([0x2e7d32, 0x8d6e63, 0x1565c0, 0xc62828, 0xf9a825][k % 5], 0.2),
    );
    bt.position.set(ox + 5.5 + k * 0.5, 1.5, oz - 9.85);
    scene.add(bt);
  }
  const bt = person(0xf4f4f4, 0x15151a, SKINS[4], 0x111111, false, { uniform: 'waiter' });
  bt.position.set(ox + 8, 0, oz - 9.3);
  spot(8, -7.3, 'Commander', () => openMenu('bar'), 1.4);
  const gd = person(0, 0, SKINS[1], 0x111111, false, { uniform: 'police', build: 'muscle' });
  gd.position.set(ox + 3, 0, oz + 8.6);
  gd.rotation.y = PI;
  for (let k = 0; k < 4; k++) {
    const g = person(
      [0x8e5aa8, 0x2f8f7a, 0xd2793a, 0x111111][k],
      [0x2c3e50, 0x222222][k % 2],
      SKINS[(k + 2) % 5],
      [0x111111, 0x8a5a2b][k % 2],
      k % 2 === 1,
      { top: k % 2 ? 'dress' : 'jacket' },
    );
    g.position.set(ox + (k < 2 ? -2 : 1.2) + (k % 2) * 0.9, 0, oz + 5.2 + (k % 2) * 0.6);
    g.rotation.y = k % 2 ? -PI * 0.7 : PI * 0.3;
  }
}
/* ---------- jeux du casino ---------- */
export function panel(title, html, fn) {
  PV.menuK = 'custom';
  PV.customFn = fn;
  $('mtitle').textContent = title;
  $('mlist').innerHTML = html;
  $('menu').hidden = false;
  PV.menuPos = [PV.player.position.x, PV.player.position.z];
}
export const SYM = ['7', '★', '♥', '♣', '♦', 'BAR'];
export let spinning = false;
export function openSlots() {
  panel(
    'Machine à sous · ' + PV.money + ' $',
    '<div class="reels"><span id="r0">7</span><span id="r1">★</span><span id="r2">♥</span></div><p class="gres" id="sres">Trois pareils : jusqu\'à 100 $</p><button data-a="spin"><b>Tourner</b><span>2 $</span></button>',
    a => {
      if (a === 'spin') spinSlots();
    },
  );
}
export function spinSlots() {
  if (spinning) return;
  if (PV.money < 2) {
    $('sres').textContent = 'Il te faut 2 $.';
    return;
  }
  PV.money -= 2;
  hud();
  spinning = true;
  tone(660, 0.08, 0, 'square', 0.04);
  const res = [0, 1, 2].map(() =>
    Math.random() < 0.25 ? SYM[Math.floor(Math.random() * 2)] : SYM[Math.floor(Math.random() * 6)],
  );
  const iv = setInterval(() => {
    for (let k = 0; k < 3; k++) {
      const el = $('r' + k);
      if (el && !el.dataset.stop) el.textContent = SYM[Math.floor(Math.random() * 6)];
    }
    tone(1200 + Math.random() * 400, 0.03, 0, 'square', 0.015);
  }, 70);
  [900, 1300, 1700].forEach((d, k) =>
    setTimeout(() => {
      const el = $('r' + k);
      if (el) {
        el.dataset.stop = 1;
        el.textContent = res[k];
      }
      tone(300, 0.08, 0, 'square', 0.05);
      if (k === 2) {
        clearInterval(iv);
        spinning = false;
        let w = 0;
        if (res[0] === res[1] && res[1] === res[2]) w = { 7: 100, BAR: 50, '★': 30 }[res[0]] || 20;
        else if (res[0] === res[1] || res[1] === res[2] || res[0] === res[2]) w = 4;
        PV.money += w;
        hud();
        const s = $('sres');
        if (s) s.textContent = w ? (w >= 20 ? 'JACKPOT! ' : 'Gagné! ') + '+' + w + ' $' : 'Perdu... Réessaie!';
        $('mtitle').textContent = 'Machine à sous · ' + PV.money + ' $';
        if (w) {
          kaching();
          if (w >= 20) for (let j = 0; j < 6; j++) tone(800 + j * 120, 0.12, j * 0.09, 'square', 0.05);
        }
        for (let j = 0; j < 3; j++) {
          const el = $('r' + j);
          if (el) delete el.dataset.stop;
        }
      }
    }, d),
  );
}
export function openRoulette() {
  panel(
    'Roulette · ' + PV.money + ' $',
    '<p class="gres" id="rres">Mise 5 $ sur un choix</p><div class="gbtns"><button data-a="red"><b>Rouge</b><span>x2</span></button><button data-a="black"><b>Noir</b><span>x2</span></button><button data-a="even"><b>Pair</b><span>x2</span></button><button data-a="odd"><b>Impair</b><span>x2</span></button><button data-a="low"><b>1 à 18</b><span>x2</span></button><button data-a="n7"><b>Le 7 chanceux</b><span>x36</span></button></div>',
    spinRoulette,
  );
}
export function spinRoulette(a) {
  if (PV.t < PV.roulSpinUntil) return;
  const r = $('rres');
  if (PV.money < 5) {
    r.textContent = 'Il te faut 5 $.';
    return;
  }
  PV.money -= 5;
  hud();
  PV.roulSpinUntil = PV.t + 2.6;
  r.textContent = 'La roue tourne...';
  noise(2.4, 2000, 0.08);
  setTimeout(() => {
    const n = Math.floor(Math.random() * 37),
      red = REDS.has(n),
      win = {
        red: n && red,
        black: n && !red,
        even: n && n % 2 === 0,
        odd: n % 2 === 1,
        low: n >= 1 && n <= 18,
        n7: n === 7,
      }[a],
      pay = win ? (a === 'n7' ? 180 : 10) : 0;
    PV.money += pay;
    hud();
    const el = $('rres');
    if (el)
      el.textContent =
        `${n} ${n === 0 ? 'vert' : red ? 'rouge' : 'noir'} : ` + (pay ? 'gagné +' + pay + ' $!' : 'perdu.');
    if (pay) kaching();
    $('mtitle').textContent = 'Roulette · ' + PV.money + ' $';
  }, 2600);
}
export let bj = null;
export const CARDS = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'V', 'D', 'R'],
  SUITS = ['♠', '♥', '♦', '♣'];
export const cval = h => {
  let s = 0,
    a = 0;
  for (const c of h) {
    const v = c.v === 'A' ? 11 : ['V', 'D', 'R'].includes(c.v) ? 10 : +c.v;
    s += v;
    if (c.v === 'A') a++;
  }
  while (s > 21 && a) {
    s -= 10;
    a--;
  }
  return s;
};
export const ctxt = h => h.map(c => c.v + c.s).join(' ');
export function draw() {
  return { v: CARDS[Math.floor(Math.random() * 13)], s: SUITS[Math.floor(Math.random() * 4)] };
}
export function openBlackjack() {
  bj = { p: [], d: [], over: true, msg: 'Mise 10 $ et bats le croupier sans dépasser 21.' };
  renderBJ();
}
export function renderBJ() {
  const hideD = !bj.over && bj.d.length;
  const dTxt = bj.d.length ? (hideD ? bj.d[0].v + bj.d[0].s + ' ?' : ctxt(bj.d) + ' (' + cval(bj.d) + ')') : '—';
  panel(
    'Blackjack · ' + PV.money + ' $',
    `<div class="bj"><div><small>Croupier</small><b>${dTxt}</b></div><div><small>Toi</small><b>${bj.p.length ? ctxt(bj.p) + ' (' + cval(bj.p) + ')' : '—'}</b></div></div><p class="gres">${bj.msg}</p>` +
      (bj.over
        ? '<button data-a="deal"><b>Distribuer</b><span>10 $</span></button>'
        : '<div class="gbtns"><button data-a="hit"><b>Tirer</b></button><button data-a="stand"><b>Rester</b></button></div>'),
    bjAct,
  );
}
export function bjEnd(msg, pay) {
  bj.over = true;
  PV.money += pay;
  hud();
  bj.msg = msg + (pay ? ' +' + pay + ' $' : '');
  if (pay) kaching();
  renderBJ();
}
export function bjAct(a) {
  if (a === 'deal') {
    if (PV.money < 10) {
      bj.msg = 'Il te faut 10 $.';
      return renderBJ();
    }
    PV.money -= 10;
    hud();
    bj = { p: [draw(), draw()], d: [draw(), draw()], over: false, msg: 'Tirer ou rester?' };
    tone(500, 0.05, 0, 'square', 0.03);
    if (cval(bj.p) === 21) return bjEnd('Blackjack!', 25);
    return renderBJ();
  }
  if (bj.over) return;
  if (a === 'hit') {
    bj.p.push(draw());
    tone(500, 0.05, 0, 'square', 0.03);
    if (cval(bj.p) > 21) return bjEnd('Tu dépasses 21... perdu.', 0);
    return renderBJ();
  }
  if (a === 'stand') {
    while (cval(bj.d) < 17) bj.d.push(draw());
    const p = cval(bj.p),
      d = cval(bj.d);
    if (d > 21 || p > d) return bjEnd('Tu gagnes!', 20);
    if (p === d) return bjEnd('Égalité.', 10);
    return bjEnd('Le croupier gagne.', 0);
  }
}
export function updateCasino(dt) {
  if (PV.roulWheel)
    PV.roulWheel.rotation.y += dt * (PV.t < PV.roulSpinUntil ? (9 * (PV.roulSpinUntil - PV.t)) / 2.6 + 0.3 : 0.15);
  if (PV.inside === PV.CASI) {
    slotScreens.forEach((m, k) =>
      m.emissive.setHSL((PV.t * 0.3 + k * 0.13) % 1, 0.9, 0.35 + 0.15 * Math.sin(PV.t * 5 + k)),
    );
    if (Math.random() < dt * 0.6)
      tone([1046, 1318, 1568, 2093][Math.floor(Math.random() * 4)], 0.12, 0, 'square', 0.012);
  }
  bulbs.forEach((b, k) => (b.visible = (Math.floor(PV.t * 4) + k) % 3 !== 0));
  for (const fr of fires) {
    fr.scale.set(1 + Math.sin(PV.t * 13 + fr.position.x) * 0.12, 1 + Math.sin(PV.t * 9) * 0.18, 1);
    fr.material.color.setHSL(0.07 + Math.sin(PV.t * 7) * 0.02, 1, 0.55);
  }
  for (const fi of fishes) {
    fi.ph += dt * 0.8 * fi.sp;
    fi.m.position.set(
      fi.cx + Math.cos(fi.ph) * 0.8,
      1.7 + Math.sin(fi.ph * 1.7) * 0.25,
      fi.cz + Math.sin(fi.ph * 2) * 0.15,
    );
    fi.m.rotation.y = -fi.ph + (Math.cos(fi.ph) > 0 ? 0 : PI);
  }
}

export function init() {
  REDS = new Set([1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36]);
}
