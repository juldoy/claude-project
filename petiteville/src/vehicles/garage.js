import * as THREE from 'three';
import { PV } from '../core/state.js';
import { kaching, noise } from '../audio.js';
import { jy, keys } from '../controls.js';
import { $, PI } from '../core/engine.js';
import { M, glassMat } from '../core/textures.js';
import { hx } from '../places/buildings.js';
import { panel } from '../places/casino.js';
import { B } from '../places/city.js';
import { fade, setIndoor } from '../places/doors.js';
import { hud, toast } from '../ui/hud.js';
import { closeMenu } from '../ui/menus.js';

/* ---------- atelier du garage (modifier son auto) ---------- */
export let wk = null;
export const WK_COL = [
  0xe74c3c, 0xc0392b, 0xff7a1a, 0xf1c40f, 0x27ae60, 0x1abc9c, 0x2980b9, 0x1d2b4a, 0x8e44ad, 0xff6fa8, 0x111111,
  0x555b61, 0xbdc3c7, 0xffffff, 0x8d6e63, 0xd4af37,
];
export const WK_RIM = [
  ['Chrome', 0xd9dde2, 1, 0.2],
  ['Noir mat', 0x1b1b1b, 0.3, 0.7],
  ['Or', 0xd4af37, 1, 0.25],
  ['Blanc', 0xf4f4f4, 0.4, 0.4],
  ['Rouge', 0xc62828, 0.6, 0.3],
  ['Bleu', 0x1e88e5, 0.6, 0.3],
  ['Bronze', 0x8d6e3c, 0.9, 0.35],
  ['Vert lime', 0x76ff03, 0.5, 0.35],
];
export const WK_GLASS = [
  ['Claires', 0xbfe3f5, 0.35],
  ['Teintées', 0x2a2f35, 0.8],
  ['Noires', 0x020202, 1],
  ['Bleutées', 0x2f7fd8, 0.6],
  ['Miroir doré', 0xd4af37, 1],
];
export const WK_NEON = [
  ['Aucun', null],
  ['Bleu', 0x2979ff],
  ['Rose', 0xff4081],
  ['Vert', 0x00e676],
  ['Violet', 0xaa00ff],
  ['Rouge', 0xff1744],
  ['Blanc', 0xffffff],
];
export const WK_SPOIL = [
  ['Aucun', 0],
  ['Petit aileron', 1],
  ['Gros aileron de course', 2],
];
export const WK_SUSP = [
  ['Normale', 0],
  ['Abaissée', -0.12],
  ['Très basse', -0.22],
  ['Surélevée (4x4)', 0.32],
];
export function carMods(k) {
  const u = k.userData;
  if (!u.mods) u.mods = { rim: 0, glass: 0, neon: 0, spoil: 0, susp: 0 };
  return u.mods;
}
export function applyMods(k) {
  const u = k.userData,
    m = carMods(k);
  if (!u.rimMat) {
    u.rimMat = M(0xd9dde2, 0.2, 1).clone(); // clone : M() est en cache, partagé par toutes les autos
    u.wheels.forEach(w => {
      if (w.children[1]) w.children[1].material = u.rimMat;
      if (w.children[2]) w.children[2].material = u.rimMat;
    });
  }
  const R = WK_RIM[m.rim];
  u.rimMat.color.set(R[1]);
  u.rimMat.metalness = R[2];
  u.rimMat.roughness = R[3];
  if (!u.glass) {
    u.glass = glassMat.clone();
    k.children.forEach(c => {
      if (c.material === glassMat) c.material = u.glass;
    });
  }
  const G = WK_GLASS[m.glass];
  u.glass.color.set(G[1]);
  u.glass.transparent = G[2] < 1;
  u.glass.opacity = G[2];
  u.glass.metalness = m.glass === 4 ? 1 : 0.3;
  u.glass.roughness = m.glass === 4 ? 0.1 : 0.05;
  u.glass.needsUpdate = true;
  if (u.neonM) {
    k.remove(u.neonM);
    u.neonM = null;
  }
  const nc = WK_NEON[m.neon][1];
  if (nc != null) {
    const nm = new THREE.Group();
    const gl = new THREE.Mesh(
      new THREE.PlaneGeometry(u.W + 1.6, u.L + 1.4),
      new THREE.MeshBasicMaterial({ color: nc, transparent: true, opacity: 0.85, depthWrite: false }),
    );
    gl.rotation.x = -PI / 2;
    gl.position.y = 0.03;
    nm.add(gl);
    const tm = new THREE.MeshBasicMaterial({ color: nc });
    for (const sx of [-1, 1]) {
      const tb = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, u.L * 0.8), tm);
      tb.position.set(sx * (u.W / 2 - 0.05), 0.28, 0);
      nm.add(tb);
    }
    for (const sz of [-1, 1]) {
      const tb = new THREE.Mesh(new THREE.BoxGeometry(u.W * 0.8, 0.06, 0.06), tm);
      tb.position.set(0, 0.28, sz * (u.L / 2 - 0.2));
      nm.add(tb);
    }
    const pl = new THREE.PointLight(nc, 2.5, 5);
    pl.position.y = 0.3;
    nm.add(pl);
    k.add(nm);
    u.neonM = nm;
  }
  if (u.spoilM) {
    k.remove(u.spoilM);
    u.spoilM = null;
  }
  if (m.spoil && !u.bike) {
    const g = new THREE.Group(),
      rz = Math.min(...u.top.map(p => p[0])),
      ry = Math.max(...u.top.filter(p => p[0] < rz + 0.8).map(p => p[1]));
    const big = m.spoil === 2;
    const wing = new THREE.Mesh(new THREE.BoxGeometry(u.W - 0.1, 0.05, big ? 0.5 : 0.32), u.bodyMat);
    wing.position.set(0, ry + (big ? 0.42 : 0.22), rz + 0.3);
    g.add(wing);
    for (const s of [-1, 1]) {
      const st = new THREE.Mesh(new THREE.BoxGeometry(0.06, big ? 0.42 : 0.22, 0.1), M(0x111111, 0.5));
      st.position.set(s * (u.W / 2 - 0.35), ry + (big ? 0.21 : 0.11), rz + 0.32);
      g.add(st);
    }
    k.add(g);
    u.spoilM = g;
  }
  const dy = WK_SUSP[m.susp][1] - (u.suspDy || 0);
  if (dy) {
    k.children.forEach(c => {
      if (!u.wheels.includes(c) && c !== u.neonM) c.position.y += dy;
    });
    u.suspDy = WK_SUSP[m.susp][1];
  }
}
export function wkPanel(tab) {
  tab = tab || 'paint';
  const k = wk.car,
    u = k.userData,
    m = carMods(k),
    sc = $('menu').querySelector('.mcard').scrollTop;
  const T = [
    ['Peinture', 'paint'],
    ['Jantes', 'rim'],
    ['Vitres', 'glass'],
    ['Néons', 'neon'],
    ['Aileron', 'spoil'],
    ['Suspension', 'susp'],
    ['Moteur', 'perf'],
  ].filter(x => !u.bike || !['glass', 'spoil'].includes(x[1]));
  const opt = (a, lbl, on, sub) =>
    `<button data-a="${a}" class="${on ? 'on' : ''}"><b>${lbl}</b>${on ? '<span>✓</span>' : ''}${sub ? `<small>${sub}</small>` : ''}</button>`;
  let h =
    '<div class="tabs">' +
    T.map(([n, kk]) => `<button data-a="tab:${kk}" class="${kk === tab ? 'on' : ''}">${n}</button>`).join('') +
    '</div>';
  const grid = a => '<div class="gbtns">' + a.join('') + '</div>';
  if (tab === 'paint')
    h +=
      '<div class="sws">' +
      WK_COL.map(
        c =>
          `<button data-a="paint=${c}" class="sw${u.bodyMat.color.getHex() === c ? ' on' : ''}" style="background:${hx(c)}"></button>`,
      ).join('') +
      '</div>' +
      grid([
        opt('shine=1', 'Fini miroir', u.bodyMat.roughness < 0.15),
        opt('shine=0', 'Fini mat', u.bodyMat.roughness > 0.5),
        opt('shine=2', 'Fini normal', u.bodyMat.roughness >= 0.15 && u.bodyMat.roughness <= 0.5),
      ]);
  if (tab === 'rim')
    h += grid(
      WK_RIM.map((r, i) => opt('rim=' + i, `<i class="dot" style="background:${hx(r[1])}"></i>${r[0]}`, m.rim === i)),
    );
  if (tab === 'glass') h += grid(WK_GLASS.map((r, i) => opt('glass=' + i, r[0], m.glass === i)));
  if (tab === 'neon')
    h += grid(
      WK_NEON.map((r, i) =>
        opt(
          'neon=' + i,
          (r[1] != null ? `<i class="dot" style="background:${hx(r[1])}"></i>` : '') + r[0],
          m.neon === i,
        ),
      ),
    );
  if (tab === 'spoil') h += grid(WK_SPOIL.map((r, i) => opt('spoil=' + i, r[0], m.spoil === i)));
  if (tab === 'susp') h += grid(WK_SUSP.map((r, i) => opt('susp=' + i, r[0], m.susp === i)));
  if (tab === 'perf')
    h += grid([
      opt('turbo', 'Turbo · 50 $', false, 'Niveau ' + (u.turbo || 0) + '/3 · vitesse max ' + u.max * 5 + ' km/h'),
      opt('wash', 'Lave-auto · 5 $', false, 'Carrosserie brillante'),
    ]);
  h +=
    '<small style="display:block;margin:2px 0 6px;color:#5b6675">Glisse ton doigt sur l\'écran pour tourner autour de l\'auto</small><button data-a="exit" style="background:#10223a;color:#fff"><b>Sortir du garage avec mon auto</b></button>';
  $('menu').classList.add('dress', 'wkm');
  panel('Garage · ' + u.n, h, a => {
    if (a === 'exit') return exitWk();
    if (a.startsWith('tab:')) return wkPanel(a.slice(4));
    const [kk, v] = a.split('=');
    if (kk === 'paint') u.bodyMat.color.set(+v);
    else if (kk === 'shine') {
      u.bodyMat.roughness = v === '1' ? 0.06 : v === '0' ? 0.7 : 0.28;
      u.bodyMat.metalness = v === '0' ? 0.1 : 0.55;
    } else if (kk === 'turbo') {
      if (PV.money < 50) return toast('Il te faut 50 $.');
      if (u.turbo >= 3) return toast('Turbo déjà au maximum!');
      PV.money -= 50;
      hud();
      u.turbo = (u.turbo || 0) + 1;
      u.max += 6;
      u.acc += 4;
      toast('Turbo ' + u.turbo + '/3 : ' + u.max * 5 + ' km/h');
    } else if (kk === 'wash') {
      if (PV.money < 5) return toast('Il te faut 5 $.');
      PV.money -= 5;
      hud();
      u.bodyMat.roughness = 0.06;
      u.bodyMat.envMapIntensity = 1.8;
      noise(1.2, 3000, 0.2);
      toast('Elle brille comme neuve!');
    } else {
      m[kk] = +v;
      applyMods(k);
    }
    kaching();
    wkPanel(tab);
  });
  PV.menuPos = null;
  $('menu').querySelector('.mcard').scrollTop = sc;
}
export function enterWk(i) {
  const b = B[i],
    k = PV.car,
    u = k.userData;
  PV.doorCd = PV.t + 2;
  fade(() => {
    wk = { car: k, i };
    PV.camYaw = PI / 2 + 0.75;
    PV.inside = i;
    setIndoor(true);
    k.position.set(b.ox, 0, 0);
    u.h = PI / 2 - 0.55;
    k.rotation.set(0, PI / 2 - 0.55, 0);
    u.vx = u.vz = u.w = 0;
    applyMods(k);
    hud();
    wkPanel('paint');
    toast('Bienvenue au garage! Modifie ta ' + u.n.toLowerCase() + '.');
  });
}
export function exitWk() {
  if (!wk) return;
  const b = B[wk.i],
    k = wk.car,
    u = k.userData;
  closeMenu();
  fade(() => {
    const x = b.x + (b.s < 0 ? -2.6 : 2.6),
      h = PI / 2;
    PV.inside = -1;
    setIndoor(false);
    k.position.set(x, 0, b.s * 4.6);
    u.h = h;
    k.rotation.set(0, h, 0);
    u.vx = u.vz = u.w = 0;
    PV.camYaw = h;
    wk = null;
    PV.doorCd = PV.t + 2;
    hud();
    toast('Ta ' + u.n.toLowerCase() + ' est prête!');
  });
}
export function checkWkDoor() {
  if (!PV.driving || wk || PV.inside >= 0 || PV.t < PV.doorCd) return;
  const b = B.find(b => b.k === 'garage');
  if (!b) return;
  const u = PV.car.userData,
    rx = b.x + (b.s < 0 ? -2.6 : 2.6),
    fz = Math.cos(u.h) * b.s;
  if (
    Math.abs(PV.car.position.x - rx) < 2.6 &&
    PV.car.position.z * b.s > 6.3 &&
    PV.car.position.z * b.s < 10.5 &&
    fz > 0.6 &&
    (u.vf > 0.5 || jy < -0.3 || keys.KeyW || keys.ArrowUp)
  )
    enterWk(B.indexOf(b));
}
