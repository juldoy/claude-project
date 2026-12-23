import * as THREE from 'three';
import { PV } from '../core/state.js';
import { FARM_DX } from './farm.js';
import { kaching, noise } from '../audio.js';
import { gc } from '../characters.js';
import { PI, scene } from '../core/engine.js';
import { roomLight } from '../core/perf.js';
import { M, T, TM, blob, box, checker, chrome, colliders, emit, glassMat, label } from '../core/textures.js';
import { TOWER } from './beach.js';
import { placeBld, shell } from './buildings.js';
import { addProp, propSign } from '../world/props.js';
import { B, cars } from './city.js';
import { fade } from './doors.js';
import { hotelLift } from './hotel.js';
import { hold, setFx } from '../player/eat.js';
import { setPose } from '../player/player.js';
import { hud, toast } from '../ui/hud.js';
import { makeCar } from '../vehicles/car.js';
import { buildWaterTower } from '../world/waterTower.js';
import { BAK, RECIPES, bakeColors, buildBakery, recipeScale, updateBakery, updateExtraLoaves } from './bakery.js';

/* ---------- zone industrielle + Boulangerie St-Méthode ---------- */
export const usine = {
  on: true,
  speed: 1.2,
  count: 0,
  loaves: [],
  path: [],
  len: 0,
  belts: [],
  board: null,
  boardCv: null,
  fork: null,
  arm: null,
  last: -1,
};
export function stripeTex(c1, c2) {
  const cv = document.createElement('canvas');
  cv.width = 64;
  cv.height = 64;
  const g = cv.getContext('2d');
  g.fillStyle = c1;
  g.fillRect(0, 0, 64, 64);
  g.fillStyle = c2;
  for (let i = 0; i < 4; i++) g.fillRect(0, i * 16, 64, 5);
  const tx = new THREE.CanvasTexture(cv);
  tx.wrapS = tx.wrapT = THREE.RepeatWrapping;
  tx.encoding = THREE.sRGBEncoding;
  return tx;
}
export function bagTex() {
  const cv = document.createElement('canvas');
  cv.width = 128;
  cv.height = 64;
  const g = cv.getContext('2d');
  g.fillStyle = '#f4f8ff';
  g.fillRect(0, 0, 128, 64);
  g.fillStyle = '#1565c0';
  g.fillRect(0, 0, 128, 14);
  g.fillRect(0, 50, 128, 14);
  g.fillStyle = '#c62828';
  g.font = 'bold 15px sans-serif';
  g.fillText('St-Méthode', 22, 38);
  const tx = new THREE.CanvasTexture(cv);
  tx.encoding = THREE.sRGBEncoding;
  return tx;
}
/* grand tableau du mur du fond + écran du panneau de contrôle */
export function drawUsineBoard() {
  const c = usine.boardCv;
  if (!c) return;
  const g = c.getContext('2d'),
    U = usine,
    R = RECIPES[BAK.recipe],
    O = BAK.order;
  g.fillStyle = '#0b1a2e';
  g.fillRect(0, 0, 1024, 220);
  g.fillStyle = '#4fc3f7';
  g.font = 'bold 34px sans-serif';
  g.fillText('BOULANGERIE ST-MÉTHODE', 24, 42);
  g.fillStyle = BAK.alarm ? '#ff1744' : U.on ? '#76ff03' : '#ff5252';
  g.font = 'bold 30px sans-serif';
  g.fillText(BAK.alarm ? '⚠ ARRÊT D’URGENCE' : U.on ? '● EN MARCHE' : '● ARRÊTÉE', 690, 42);
  g.fillStyle = '#fff';
  g.font = 'bold 54px monospace';
  g.fillText('Pains : ' + U.count, 24, 106);
  g.font = 'bold 30px sans-serif';
  g.fillStyle = '#ffe082';
  g.fillText(R.n + ' · four ' + BAK.temp + ' °C · cadence x' + U.speed.toFixed(1), 450, 98);
  const st = ['PÉTRIN', 'DIVISEUSE', 'ÉTUVE', 'FOUR', 'REFROID.', 'TRANCHEUSE', 'SACS', 'PALETTE'];
  g.font = 'bold 19px sans-serif';
  st.forEach((n, j) => {
    const x = 24 + j * 124,
      lit = U.on && Math.floor(PV.t * 3) % 8 === j;
    g.fillStyle = U.on ? (lit ? '#76ff03' : '#2e7d32') : '#5d4037';
    g.fillRect(x, 124, 112, 34);
    g.fillStyle = '#fff';
    g.fillText(n, x + 8, 148);
  });
  g.font = 'bold 26px sans-serif';
  g.fillStyle = O ? '#ffab00' : '#90a4ae';
  g.fillText(
    O
      ? 'Commande ' +
          O.who +
          ' : ' +
          Math.max(0, U.count - O.start) +
          '/' +
          O.need +
          ' · ' +
          Math.max(0, Math.ceil(O.dur - (PV.t - O.t0))) +
          ' s'
      : 'Aucune commande en cours',
    24,
    200,
  );
  g.fillStyle = '#b3e5fc';
  g.fillText('Palettes livrées : ' + BAK.sent + ' · Tes tâches : ' + BAK.tasks, 610, 200);
  U.board.needsUpdate = true;
  /* écran du pupitre : version compacte */
  const k = BAK.scrCv;
  if (!k) return;
  const h = k.getContext('2d');
  h.fillStyle = '#062033';
  h.fillRect(0, 0, 512, 256);
  h.fillStyle = BAK.alarm ? '#ff1744' : U.on ? '#76ff03' : '#ff5252';
  h.font = 'bold 34px sans-serif';
  h.fillText(BAK.alarm ? 'URGENCE' : U.on ? 'EN MARCHE' : 'ARRÊTÉE', 18, 44);
  h.fillStyle = '#fff';
  h.font = 'bold 30px monospace';
  h.fillText('Pains ' + U.count, 18, 92);
  h.font = 'bold 26px sans-serif';
  h.fillStyle = '#ffe082';
  h.fillText(R.n, 18, 134);
  h.fillText('Four ' + BAK.temp + ' °C   Cadence x' + U.speed.toFixed(1), 18, 172);
  h.fillStyle = O ? '#ffab00' : '#78909c';
  h.fillText(O ? 'Commande ' + Math.max(0, U.count - O.start) + '/' + O.need : 'Pas de commande', 18, 214);
  BAK.scr.needsUpdate = true;
}
export function buildIndustrie() {
  const cw = PV.curWhere;
  PV.curWhere = -1;
  const cm = TM(T.concrete(), 'cc');
  {
    const am = TM(T.asphalt(), 'asph4', { roughness: 0.95 });
    am.map = am.map.clone();
    am.map.repeat.set(2, 20);
    am.map.needsUpdate = true;
    const rd = new THREE.Mesh(new THREE.PlaneGeometry(8, 60), am);
    rd.rotation.x = -PI / 2;
    rd.position.set(0, 0.021, -125);
    rd.receiveShadow = true;
    scene.add(rd);
    for (let z = -98; z > -154; z -= 6) box(0.2, 0.01, 2.4, 0xf2cc3a, 0, 0.03, z, { shadow: false });
    for (const x of [-5.5, 5.5]) box(3, 0.15, 58, 0, x, 0, -124, { mat: cm, step: true, ts: 3, shadow: false });
    const l = label('ZONE INDUSTRIELLE', '#455a64', '#ffeb3b', 4.4, 0.8);
    l.position.set(7.4, 2.6, -97);
    l.rotation.y = -PI / 2;
    /* pancarte percutable (revole sous un véhicule, solide à pied) */
    const zp1 = box(0.12, 2.2, 0.12, 0x5d4037, 7.4, 0, -95.6),
      zp2 = box(0.12, 2.2, 0.12, 0x5d4037, 7.4, 0, -98.4);
    propSign([l, zp1, zp2], [zp1, zp2]);
    const lot = new THREE.Mesh(new THREE.PlaneGeometry(40, 58), am.clone());
    lot.material.map = am.map.clone();
    lot.material.map.repeat.set(8, 12);
    lot.material.map.needsUpdate = true;
    lot.rotation.x = -PI / 2;
    lot.position.set(-27, 0.015, -125);
    lot.receiveShadow = true;
    scene.add(lot);
    const lot2 = lot.clone();
    lot2.position.x = 27;
    scene.add(lot2);
  }
  const IU = B.length;
  B.push({ n: 'Boulangerie St-Méthode', k: 'usine' });
  placeBld(IU, -27, -125, PI / 2, 26, 30, (g, w, d) => {
    const P = { parent: g };
    box(w, 8, d, 0, 0, 0, 0, { ...P, mat: TM(T.paint(0xeceff1), 'pwusine') });
    box(w + 0.5, 0.5, d + 0.5, 0x1565c0, 0, 8, 0, P);
    for (let k = 0; k < 5; k++) box(w - 0.2, 0.06, 0.15, 0xb0bec5, 0, 1.5 + k * 1.4, d / 2 + 0.02, P);
    box(3, 3.2, 0.1, 0x1565c0, 0, 0, d / 2 + 0.06, P);
    box(2.4, 2.6, 0.05, 0, 0, 0, d / 2 + 0.13, { ...P, mat: glassMat });
    box(0.06, 2.6, 0.07, 0x1565c0, 0, 0, d / 2 + 0.16, P);
    box(4.4, 0.25, 2.4, 0x1565c0, 0, 3.3, d / 2 + 1.2, P);
    for (const x of [-2, 2]) box(0.15, 3.3, 0.15, 0x1565c0, x, 0, d / 2 + 2.3, P);
    {
      const e = label('ENTRÉE', '#ffffff', '#1565c0', 2, 0.45, g);
      e.position.set(0, 3.05, d / 2 + 2.42);
    }
    const l = label('BOULANGERIE ST-MÉTHODE', '#1565c0', '#ffffff', 12, 1.6, g);
    l.position.set(0, 6.4, d / 2 + 0.08);
    const wheat = label('🌾 Pain de chez nous depuis 1947', '#ffffff', '#c62828', 7, 0.8, g);
    wheat.position.set(0, 4.5, d / 2 + 0.08);
    for (const x of [-9, 9]) {
      box(5, 4, 0.2, 0x78909c, x, 0, d / 2 + 0.08, P);
      for (let k = 0; k < 8; k++) box(4.8, 0.05, 0.06, 0x546e7a, x, 0.25 + k * 0.48, d / 2 + 0.2, P);
      box(5.4, 1, 1.2, 0x9e9e9e, x, 0, d / 2 + 0.7, P);
      for (const dx of [-2.2, 2.2]) box(0.3, 0.35, 0.15, 0xfdd835, x + dx, 0.6, d / 2 + 1.33, P);
      const q = label('QUAI DE CHARGEMENT', '#37474f', '#fdd835', 4.2, 0.5, g);
      q.position.set(x, 4.4, d / 2 + 0.12);
    }
    for (const z of [-8, 0, 8]) {
      const ch = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.7, 4, 12), M(0x9e9e9e, 0.4, 0.6));
      ch.position.set(z, 10, -6);
      g.add(ch);
    }
  });
  buildWaterTower();
  /* palettes de boîtes : solides à pied, elles revolent quand une auto les frappe */
  for (let k = 0; k < 6; k++) {
    const pg = new THREE.Group();
    pg.position.set(14 + k * 1.5, 0, -118);
    scene.add(pg);
    box(1.2, 0.15, 1.2, 0x8d6e4a, 0, 0, 0, { parent: pg });
    for (let j = 0; j < 2; j++) box(1, 0.4, 1, 0xd7b98e, 0, 0.15 + j * 0.4, 0, { parent: pg });
    addProp(pg, 0.08, { snd: 260, bounce: 0.3 });
  }
  /* intérieur de l'usine */
  {
    const S = shell(IU, 40, 24, 0xeef2f5, checker('#cfd8dc', '#b0bec5'), 6);
    const { f, spot, npc, anim } = S,
      ox = S.ox,
      oz = S.oz;
    const P0 = [
      [-15, -8],
      [14, -8],
      [14, -2],
      [-14, -2],
      [-14, 4],
      [15, 4],
    ].map(([x, z]) => new THREE.Vector3(ox + x, 1.05, oz + z));
    usine.path = P0;
    let L = 0;
    for (let i = 1; i < P0.length; i++) L += P0[i].distanceTo(P0[i - 1]);
    usine.len = L;
    const beltTex = stripeTex('#263238', '#37474f');
    beltTex.repeat.set(1, 8);
    for (let i = 1; i < P0.length; i++) {
      const a = P0[i - 1],
        b = P0[i],
        len = a.distanceTo(b),
        mx = (a.x + b.x) / 2,
        mz = (a.z + b.z) / 2,
        alongX = Math.abs(b.x - a.x) > 0.1;
      const m = new THREE.MeshStandardMaterial({ map: beltTex.clone(), roughness: 0.6 });
      m.map.needsUpdate = true;
      m.map.repeat.set(alongX ? len : 1, alongX ? 1 : len);
      usine.belts.push({ m, dir: alongX ? Math.sign(b.x - a.x) : Math.sign(b.z - a.z), alongX });
      const belt = new THREE.Mesh(new THREE.BoxGeometry(alongX ? len + 1 : 1.1, 0.12, alongX ? 1.1 : len + 1), m);
      belt.position.set(mx, 0.95, mz);
      belt.receiveShadow = true;
      scene.add(belt);
      for (const s2 of [-1, 1]) {
        const rail = new THREE.Mesh(
          new THREE.BoxGeometry(alongX ? len + 1 : 0.06, 0.12, alongX ? 0.06 : len + 1),
          M(0xb0bec5, 0.3, 0.8),
        );
        rail.position.set(mx + (alongX ? 0 : s2 * 0.58), 1.05, mz + (alongX ? s2 * 0.58 : 0));
        scene.add(rail);
      }
      const nl = Math.floor(len / 2.5);
      for (let k = 0; k <= nl; k++) {
        const t2 = k / Math.max(1, nl),
          lx = a.x + (b.x - a.x) * t2,
          lz = a.z + (b.z - a.z) * t2;
        for (const s2 of [-1, 1]) {
          const lg = new THREE.Mesh(
            gc('beltleg', () => new THREE.BoxGeometry(0.08, 0.9, 0.08)),
            M(0x78909c, 0.4, 0.6),
          );
          lg.position.set(lx + (alongX ? 0 : s2 * 0.5), 0.45, lz + (alongX ? s2 * 0.5 : 0));
          scene.add(lg);
        }
      }
      colliders.push({
        x0: Math.min(a.x, b.x) - 0.6,
        x1: Math.max(a.x, b.x) + 0.6,
        z0: Math.min(a.z, b.z) - 0.6,
        z1: Math.max(a.z, b.z) + 0.6,
      });
    }
    /* machines */
    f(2.6, 1.4, 2.6, 0xb0bec5, -17.6, -8);
    {
      const bowl = new THREE.Mesh(
        new THREE.CylinderGeometry(1.1, 0.9, 1, 20, 1, true),
        new THREE.MeshStandardMaterial({ color: 0xcfd8dc, metalness: 0.8, roughness: 0.25, side: THREE.DoubleSide }),
      );
      bowl.position.set(ox - 17.6, 1.9, oz - 8);
      scene.add(bowl);
      const dough = new THREE.Mesh(new THREE.SphereGeometry(0.85, 16, 10), M(0xf3e0b5, 0.9));
      dough.scale.y = 0.45;
      dough.position.set(ox - 17.6, 1.75, oz - 8);
      scene.add(dough);
      usine.dough = dough;
      const hook = new THREE.Mesh(new THREE.TorusGeometry(0.4, 0.06, 8, 16, PI * 1.4), chrome);
      hook.position.set(ox - 17.6, 2.1, oz - 8);
      scene.add(hook);
      f(0.3, 3, 0.3, 0x90a4ae, -18.9, -8);
      f(1.6, 0.3, 0.3, 0x90a4ae, -18.1, -8, 3);
      anim(() => {
        if (usine.on) {
          hook.rotation.y += 0.12 * usine.speed;
          dough.rotation.y += 0.05 * usine.speed;
          dough.scale.x += (1 + Math.sin(PV.t * 4) * 0.05 - dough.scale.x) * 0.05;
          dough.scale.z += (1 - dough.scale.z) * 0.02;
        }
      });
    }
    {
      const l = label('PÉTRIN', '#37474f', '#fff', 2, 0.45);
      l.position.set(ox - 17.6, 3.4, oz - 6.7);
    }
    f(2, 1.9, 1.6, 0x90a4ae, -11, -8, 0.9, false);
    {
      const lt = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 6), emit(0x76ff03));
      lt.position.set(ox - 11, 2.95, oz - 7.2);
      scene.add(lt);
      anim(() => (lt.visible = usine.on && Math.sin(PV.t * 6) > 0));
      const l = label('DIVISEUSE', '#37474f', '#fff', 2, 0.45);
      l.position.set(ox - 11, 3.05, oz - 7.1);
    }
    f(5, 2.6, 1.8, 0xffe0b2, -1, -8, 0.9, false);
    {
      const win = new THREE.Mesh(
        new THREE.PlaneGeometry(4.4, 1.4),
        new THREE.MeshStandardMaterial({
          color: 0xffcc80,
          emissive: 0xff9800,
          emissiveIntensity: 0.5,
          transparent: true,
          opacity: 0.6,
        }),
      );
      win.position.set(ox - 1, 2.3, oz - 7.08);
      scene.add(win);
      const l = label('ÉTUVE (levée)', '#37474f', '#fff', 2.6, 0.45);
      l.position.set(ox - 1, 3.25, oz - 7.05);
    }
    f(12, 2.4, 2, 0x5d4037, 1, -2, 0.9, false);
    for (const x of [-5, 7]) {
      const gl = new THREE.Mesh(new THREE.PlaneGeometry(0.1, 1.2), emit(0xff6d00));
      gl.position.set(ox + x, 1.5, oz - 0.98);
      scene.add(gl);
    }
    {
      const glow = new THREE.Mesh(
        new THREE.PlaneGeometry(10, 0.5),
        new THREE.MeshBasicMaterial({ color: 0xff6d00, transparent: true, opacity: 0.7 }),
      );
      glow.position.set(ox + 1, 1.35, oz - 0.98);
      scene.add(glow);
      anim(() => (glow.material.opacity = 0.5 + Math.sin(PV.t * 7) * 0.2));
      const l = label('FOUR TUNNEL 230 °C', '#b71c1c', '#fff', 3.6, 0.55);
      l.position.set(ox + 1, 2.95, oz - 0.97);
      const ol = new THREE.PointLight(0xff8a3d, 1.2, 8);
      ol.position.set(ox + 1, 1.6, oz);
      scene.add(ol);
      roomLight(ol);
    }
    {
      const sp = new THREE.Group();
      sp.position.set(ox - 14, 0, oz + 1);
      for (let k = 0; k < 5; k++) {
        const ring = new THREE.Mesh(new THREE.TorusGeometry(1.3, 0.06, 6, 24), M(0xb0bec5, 0.3, 0.8));
        ring.rotation.x = PI / 2;
        ring.position.y = 0.8 + k * 0.5;
        sp.add(ring);
      }
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 3.5, 10), M(0x78909c, 0.4, 0.6));
      col.position.y = 1.75;
      sp.add(col);
      scene.add(sp);
      anim(() => {
        if (usine.on) sp.rotation.y += 0.01 * usine.speed;
      });
      const l = label('REFROIDISSEUR', '#37474f', '#fff', 2.6, 0.45);
      l.position.set(ox - 16.2, 3.6, oz + 1);
    }
    f(1.8, 1.8, 1.6, 0xeceff1, 2, 4, 0.9, false);
    {
      const bl = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 0.03, 24).rotateX(PI / 2), chrome);
      bl.position.set(ox + 2, 1.5, oz + 3.15);
      scene.add(bl);
      anim(() => {
        if (usine.on) bl.rotation.z += 0.4;
      });
      const l = label('TRANCHEUSE', '#37474f', '#fff', 2.2, 0.45);
      l.position.set(ox + 2, 2.95, oz + 3.15);
    }
    f(2.2, 2, 1.8, 0x1565c0, 9, 4, 0.9, false);
    {
      const l = label('ENSACHEUSE', '#1565c0', '#fff', 2.2, 0.45);
      l.position.set(ox + 9, 3.15, oz + 3.08);
    }
    {
      const arm = new THREE.Group();
      arm.position.set(ox + 15.5, 0, oz + 6.2);
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.5, 0.6, 12), M(0xff6f00, 0.4));
      base.position.y = 0.3;
      arm.add(base);
      const a1 = new THREE.Group();
      a1.position.y = 0.6;
      const s1 = new THREE.Mesh(new THREE.BoxGeometry(0.2, 1.6, 0.2), M(0xff8f00, 0.4));
      s1.position.y = 0.8;
      a1.add(s1);
      const a2 = new THREE.Group();
      a2.position.y = 1.6;
      const s2 = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.16, 1.4), M(0xff8f00, 0.4));
      s2.position.z = -0.7;
      a2.add(s2);
      a1.add(a2);
      arm.add(a1);
      scene.add(arm);
      usine.arm = { a1, a2, arm };
      const l = label('ROBOT PALETTISEUR', '#e65100', '#fff', 2.6, 0.45);
      l.position.set(ox + 15.5, 3, oz + 7);
    }
    /* tableau de production */
    usine.boardCv = document.createElement('canvas');
    usine.boardCv.width = 1024;
    usine.boardCv.height = 220;
    usine.board = new THREE.CanvasTexture(usine.boardCv);
    usine.board.encoding = THREE.sRGBEncoding;
    {
      const bd = new THREE.Mesh(new THREE.PlaneGeometry(12, 2.58), new THREE.MeshBasicMaterial({ map: usine.board }));
      bd.position.set(ox, 4.68, oz - 11.6);
      bd.rotation.x = 0.22; /* incliné vers la salle : lisible depuis la caméra haute */
      scene.add(bd);
    }
    drawUsineBoard();
    spot(
      12,
      5.6,
      'Goûter un pain tout chaud',
      () => {
        hold('painfrais');
        toast('Pain blanc St-Méthode tout chaud… miam!');
      },
      1.3,
    );
    for (let k = 0; k < 4; k++) f(0.8, 2, 0.5, 0x90a4ae, -19.4 + k * 0.9, 10.9);
    {
      const hn = npc(-17.8, 9.8, PI, { top: 'long', hat: 'beanie', hatC: 0xffffff }, true, 0xffffff, 0x37474f);
    }
    for (const [x, z, r, fe] of [
      [-9, -6.4, PI, false],
      [3.5, -0.6, PI, true],
      [2, 5.6, 0, true],
      [10.6, 5.6, 0, false],
      [-19.3, -6.3, PI, false],
    ]) {
      const w = npc(x, z, r, { top: 'long', hat: 'beanie', hatC: 0xffffff }, fe, 0xffffff, 0x455a64);
      const ph = x;
      anim(() => {
        w.userData.arms[1].rotation.x = -0.9 + Math.sin(PV.t * 2 + ph) * 0.35;
        w.userData.arms[0].rotation.x = -0.7;
      });
    }
    {
      const sup = npc(5, 9, PI * 1.1, { top: 'jacket' }, false, 0x1565c0, 0x263238);
      anim(() => {
        sup.rotation.y = PI + Math.sin(PV.t * 0.4) * 0.8;
      });
    }
    buildBakery(S);
  }
  /* camions de livraison */
  for (const [x, z, h] of [
    [-14, -143, PI / 2],
    [-14, -147, PI / 2],
  ]) {
    const k = makeCar(0xffffff, 'camion');
    k.position.set(x, 0, z);
    k.rotation.y = k.userData.h = h;
    k.userData.spawn = [x, z, h];
    cars.push(k);
    for (const s2 of [-1, 1]) {
      const l = label('ST-MÉTHODE', '#ffffff', '#1565c0', 3.6, 0.8, k);
      l.position.set(s2 * 1.12, 1.9, -0.6);
      l.rotation.y = (s2 * PI) / 2;
    }
  }
  PV.curWhere = cw;
}
export function updateUsine(dt) {
  if (PV.inside < 0 || !usine.path.length || B[PV.inside].k !== 'usine') return;
  const U = usine,
    v = U.on ? 1.4 * U.speed : 0;
  for (const b of U.belts) {
    if (b.alongX) b.m.map.offset.x -= b.dir * v * dt * 0.5;
    else b.m.map.offset.y += b.dir * v * dt * 0.5;
  }
  if (!U.geo) {
    U.geo = { dough: new THREE.SphereGeometry(0.22, 12, 8), loaf: new THREE.BoxGeometry(0.5, 0.28, 0.3) };
    /* matériaux propres à la ligne : leur couleur suit la recette et la température du four */
    U.mat = {
      dough: new THREE.MeshStandardMaterial({ color: 0xf3e0b5, roughness: 0.9 }),
      raw: new THREE.MeshStandardMaterial({ color: 0xefd9a8, roughness: 0.9 }),
      baked: new THREE.MeshStandardMaterial({ color: 0xb5651d, roughness: 0.6 }),
      sliced: new THREE.MeshStandardMaterial({ map: stripeTex('#c4762a', '#f5deb3'), roughness: 0.7 }),
      bag: new THREE.MeshStandardMaterial({ map: bagTex(), roughness: 0.4 }),
    };
    U.mat.sliced.map.repeat.set(4, 1);
    U.mat.sliced.map.rotation = PI / 2;
    bakeColors(U.mat);
  }
  const gap = 1.6,
    n = Math.floor(U.len / gap);
  while (U.loaves.length < n) {
    const m = new THREE.Mesh(U.geo.dough, U.mat.dough);
    m.castShadow = true;
    scene.add(m);
    U.loaves.push({ m, s: U.loaves.length * gap });
  }
  if (!U.seg) {
    U.seg = [];
    let acc = 0;
    for (let i = 1; i < U.path.length; i++) {
      const l = U.path[i].distanceTo(U.path[i - 1]);
      U.seg.push([acc, l]);
      acc += l;
    }
  }
  const sc = recipeScale(),
    palHome = BAK.pal && BAK.pal.home;
  for (const L of U.loaves) {
    L.s += v * dt;
    if (L.s > U.len) {
      L.s -= U.len;
      U.count++;
      if (U.count % 3 === 0) drawUsineBoard();
      const vis = U.crate.filter(c => c.visible).length;
      if (palHome && U.count % 2 === 0 && vis < 6) U.crate[vis].visible = true;
    }
    const st = usinePos(L.s, L.m.position);
    if (st === 'dough' || st === 'dough2') {
      L.m.geometry = U.geo.dough;
      L.m.material = U.mat.dough;
      L.m.scale.set(st === 'dough2' ? 1.1 : 0.8, st === 'dough2' ? 0.7 : 0.8, 1);
    } else {
      L.m.geometry = U.geo.loaf;
      L.m.material = U.mat[st];
      const b = st === 'bag' ? 1.12 : 1;
      L.m.scale.set(sc[0] * b, sc[1] * b, sc[2] * b);
    }
    L.m.rotation.y = U.segI % 2 ? PI / 2 : 0;
  }
  updateExtraLoaves(dt, v, usinePos);
  if (U.arm) {
    const q = PV.t * 1.2 * (U.on ? U.speed : 0);
    U.arm.a1.rotation.y = Math.sin(q) * 1.2;
    U.arm.a2.rotation.x = Math.sin(q * 2) * 0.3;
  }
  updateBakery(dt);
}
/* position sur la chaîne (abscisse s) → place `out` et retourne l'étape du pain */
export function usinePos(s, out) {
  const U = usine,
    seg = U.seg;
  let i = 0;
  while (i < seg.length - 1 && s > seg[i][0] + seg[i][1]) i++;
  U.segI = i;
  const k = (s - seg[i][0]) / seg[i][1],
    a = U.path[i],
    b = U.path[i + 1];
  out.set(a.x + (b.x - a.x) * k, 1.18, a.z + (b.z - a.z) * k);
  const lx = out.x - B[PV.inside].ox;
  if (i === 0) return lx < -11 ? 'dough' : lx < 1.5 ? 'dough2' : 'raw';
  if (i === 1) return 'raw';
  if (i === 2) return lx > 1 ? 'raw' : 'baked';
  if (i === 3) return 'baked';
  return lx < 2 ? 'baked' : lx < 9 ? 'sliced' : 'bag';
}
export function buildIndusInteriors() {
  const cw = PV.curWhere;
  PV.curWhere = -1;
  const defs = [[25, -110, 14, 10, 0x8d6e63, 'SCIERIE BEAUCE', 'Scierie Beauce', 'scierie']];
  for (const [x, z, w, d, c, sign, n, k] of defs) {
    const i = B.length;
    B.push({ n, k });
    placeBld(i, x, z, -PI / 2, d, w, (g, W, D) => {
      const P = { parent: g };
      box(W, 6, D, c, 0, 0, 0, P);
      box(W + 0.3, 0.3, D + 0.3, 0x37474f, 0, 6, 0, P);
      box(2.2, 2.8, 0.1, 0x37474f, 0, 0, D / 2 + 0.06, P);
      box(4, 3.8, 0.08, 0x546e7a, W / 2 - 3, 0, D / 2 + 0.05, P);
      const l = label(sign, '#37474f', '#ffffff', Math.min(W - 1, 8), 1, g);
      l.position.set(0, 4.6, D / 2 + 0.06);
    });
    const S = shell(i, 20, 14, 0xeceff1, TM(T.concrete(), 'cc'), 5);
    const { f, spot, seat, npc, anim } = S,
      ox = S.ox,
      oz = S.oz;
    if (k === 'scierie') {
      f(14, 0.9, 1.2, 0x546e7a, -1, -3);
      const blade = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 0.9, 0.04, 28).rotateX(PI / 2), chrome);
      blade.position.set(ox + 1, 1.3, oz - 3);
      scene.add(blade);
      f(0.8, 1.6, 1.6, 0xffa000, 1, -3, 0.9, false);
      const logs = [];
      for (let k2 = 0; k2 < 3; k2++) {
        const lg = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 2.4, 12).rotateZ(PI / 2), M(0x8d6e4a, 0.9));
        lg.position.set(ox - 7 + k2 * 5, 1.2, oz - 3);
        scene.add(lg);
        logs.push(lg);
      }
      anim(() => {
        blade.rotation.z += 0.5;
        logs.forEach(lg => {
          lg.position.x += 0.03;
          if (lg.position.x > ox + 6) lg.position.x = ox - 8;
          lg.material.color.setHex(lg.position.x > ox + 1 ? 0xd7b98e : 0x8d6e4a);
        });
      });
      for (let k2 = 0; k2 < 4; k2++)
        for (let j = 0; j < 5; j++) f(3, 0.12, 0.25, 0xd7b98e, 6, 2.5 + j * 0.3, 0.1 + k2 * 0.13, false);
      for (let k2 = 0; k2 < 5; k2++) {
        const lg = new THREE.Mesh(
          gc('logp', () => new THREE.CylinderGeometry(0.32, 0.32, 3, 12).rotateZ(PI / 2)),
          M(0x795548, 0.9),
        );
        lg.position.set(ox - 6, 0.32 + (k2 > 2 ? 0.55 : 0), oz + 3 + (k2 % 3) * 0.65);
        scene.add(lg);
      }
      colliders.push({ x0: ox - 7.6, x1: ox - 4.4, z0: oz + 2.6, z1: oz + 5 });
      spot(
        1,
        -1.6,
        'Scier une bille de bois',
        () => {
          noise(1.2, 1800, 0.3);
          noise(1.2, 600, 0.2);
          toast("Bzzzz! De belles planches d'épinette.");
        },
        1.4,
      );
      spot(6, 1.4, 'Sentir le bran de scie', () => toast('Ça sent bon le bois frais de la Beauce!'), 1.2);
      for (const [px, pz, r] of [
        [-3, -4.6, 0],
        [4, 0.5, PI],
      ]) {
        const wk = npc(px, pz, r, { top: 'long', hat: 'cap', hatC: 0xff6f00 }, false, 0xff7043, 0x37474f);
        anim(() => wk.userData.arms.forEach(a => (a.rotation.x = -0.8 + Math.sin(PV.t * 3 + px) * 0.2)));
      }
    } else if (k === 'entrepot') {
      for (const xr of [-6, -2, 2, 6]) {
        for (const y of [0, 1.4, 2.8]) f(1.2, 0.08, 10, 0xff6f00, xr, -0.5, y + 0.1, false);
        for (const zz of [-5.4, 4.4]) f(0.1, 4, 0.1, 0x1565c0, xr, zz);
        colliders.push({ x0: ox + xr - 0.65, x1: ox + xr + 0.65, z0: oz - 5.5, z1: oz + 4.5 });
        for (let j = 0; j < 12; j++) {
          const y = [0, 1.4, 2.8][j % 3];
          f(0.9, 0.8, 0.9, [0xd7b98e, 0xbcaaa4, 0xc8a97e][j % 3], xr, -4.6 + Math.floor(j / 3) * 2.6, y + 0.18, false);
        }
      }
      {
        const fk = new THREE.Group();
        const bd = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1, 1.7), M(0xfdd835, 0.5));
        bd.position.y = 0.7;
        fk.add(bd);
        const ms = new THREE.Mesh(new THREE.BoxGeometry(0.9, 2.4, 0.1), M(0x424242, 0.6));
        ms.position.set(0, 1.4, 0.95);
        fk.add(ms);
        const bxx = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.8, 0.9), M(0xd7b98e, 0.9));
        bxx.position.set(0, 0.7, 1.5);
        fk.add(bxx);
        fk.position.set(ox - 4, 0, oz - 4);
        scene.add(fk);
        anim(() => {
          const q = (PV.t * 0.06) % 1;
          fk.position.set(ox + (q < 0.5 ? -4 : 4) + 0, 0, oz - 4 + ((q * 2) % 1) * 8);
          fk.rotation.y = q < 0.5 ? 0 : PI;
          bxx.position.y = 0.5 + Math.max(0, Math.sin(PV.t * 1.5)) * 0.8;
        });
      }
      spot(
        -4,
        5.6,
        "Faire l'inventaire",
        () => toast('Inventaire : ' + (800 + Math.floor(Math.random() * 400)) + ' boîtes en stock.'),
        1.4,
      );
      spot(
        0,
        5.6,
        'Prendre une boîte vide',
        () => {
          toast('Pratique pour déménager!');
        },
        1.2,
      );
      {
        const wk = npc(4, 5.2, PI, { top: 't', hat: 'cap', hatC: 0x1565c0 }, true, 0x1565c0, 0x263238);
      }
    } else {
      for (const [sx, sz, sc] of [
        [-6, -3, 0x6d4c41],
        [-6, 1, 0x37474f],
      ]) {
        f(3, 0.5, 1.1, sc, sx, sz);
        f(3, 0.9, 0.3, sc, sx, sz - 0.6);
        seat(sx, sz, 0, 0.5, [sx, sz + 1], 'Essayer le sofa');
      }
      f(2, 0.5, 2.6, 0xeceff1, -1.5, -3.6);
      f(2, 1, 0.12, 0x8d6e4a, -1.5, -4.95);
      spot(
        -1.5,
        -1.8,
        'Essayer le lit',
        () =>
          fade(() => {
            setPose('lie', ox - 1.5, oz - 3.8, 0, 'sleep', [ox - 1.5, oz - 1.8], 0.5);
            toast('Matelas très confortable!');
          }),
        1.2,
      );
      f(2, 0.8, 1.2, 0xa1887f, 2.5, -3);
      for (const s2 of [-1, 1]) {
        f(0.5, 0.48, 0.5, 0x8d6e63, 2.5 + s2 * 1.4, -3);
        seat(2.5 + s2 * 1.4, -3, (-s2 * PI) / 2, 0.48, [2.5 + s2 * 2.3, -3], 'Essayer la chaise');
      }
      f(4, 0.9, 1.2, 0x8d6e4a, 6, 3);
      for (let k2 = 0; k2 < 4; k2++) f(0.12, 0.3, 0.6, 0x9e9e9e, 4.5 + k2 * 1, 3, 0.95, false);
      spot(
        6,
        1.8,
        "Fabriquer une chaise à l'atelier",
        () => {
          for (let k2 = 0; k2 < 5; k2++) noise(0.08, 900, 0.3);
          setTimeout(() => toast('Une belle chaise en érable, faite à la main!'), 600);
        },
        1.3,
      );
      f(1.6, 1, 0.8, 0xf5f5f5, -6, 5);
      npc(-6, 5.9, PI, { top: 'jacket' }, true, 0x8e24aa);
      spot(
        -6,
        4,
        'Parler à la vendeuse',
        () =>
          toast(
            [
              'Ce sofa est en solde cette semaine!',
              'Fabriqué en Beauce depuis 1962.',
              'Livraison gratuite à Petiteville!',
            ][Math.floor(Math.random() * 3)],
          ),
        1.3,
      );
      {
        const wk = npc(6, 4.4, PI, { top: 'long' }, false, 0x6d4c41, 0x37474f);
        anim(() => (wk.userData.arms[1].rotation.x = -1 + Math.abs(Math.sin(PV.t * 5)) * 0.6));
      }
    }
  }
  /* hall de l'hôtel */
  {
    const i = B.length;
    B.push({ n: 'Hôtel Petiteville', k: 'hotel' });
    const T0 = TOWER;
    B[i].door = { x: 56, z: T0.z1, nx: 0, nz: 1 };
    B[i].exit = [56, T0.z1 + 1.9, 0, PI];

    const S = shell(i, 20, 14, 0xf3e5d0, checker('#efe6d8', '#cbb994'), 4);
    const { f, spot, seat, npc, anim } = S,
      ox = S.ox,
      oz = S.oz;
    f(5, 1.15, 1, 0x5d4037, -4, -4);
    f(5.2, 0.08, 1.2, 0xd4af37, -4, -4, 1.15, false);
    npc(-4, -5, 0, { uniform: 'waiter' }, true);
    spot(
      -4,
      -2.8,
      'Louer une chambre (10 $)',
      () => {
        if (PV.money < 10) return toast('Il te faut 10 $.');
        PV.money -= 10;
        hud();
        kaching();
        fade(() => {
          setFx(1.3, 30, 'Bien reposé');
          toast("Une bonne nuit à l'hôtel… tu es en pleine forme!");
        });
      },
      1.4,
    );
    for (const x of [3, 6.5]) {
      f(2.6, 0.5, 1, 0x1565c0, x, 1.5);
      f(2.6, 0.9, 0.3, 0x1565c0, x, 2.1);
      seat(x, 1.4, PI, 0.5, [x, 0.4]);
    }
    f(1.2, 0.45, 0.8, 0x8d6e4a, 4.75, 0);
    for (const x of [-8.8, 8.8]) {
      const pl = new THREE.Mesh(blob(0.6), M(0x3f7a33, 0.9));
      pl.position.set(ox + x, 0.9, oz - 5.6);
      scene.add(pl);
      f(0.6, 0.5, 0.6, 0xd4af37, x, -5.6);
    }
    f(2.2, 3, 0.2, 0xb0bec5, 7, -6.85);
    {
      const l = label('ASCENSEUR', '#111111', '#f2c27b', 2, 0.4);
      l.position.set(ox + 7, 3.3, oz - 6.7);
    }
    spot(7, -5.6, "Prendre l'ascenseur", () => hotelLift(), 1.3);
    {
      const g2 = npc(-8, 3, PI / 2, { top: 'jacket' }, false, 0x263238);
      anim(() => (g2.rotation.y = PI / 2 + Math.sin(PV.t * 0.5) * 0.4));
    }
  }
  /* silo */
  {
    const i = B.length;
    B.push({ n: 'Silo à grains', k: 'silo' });
    const sx = -303 + FARM_DX,
      sz = 24;
    B[i].door = { x: sx, z: sz - 2.45, nx: 0, nz: -1 };
    B[i].exit = [sx, sz - 4.2, PI, 0];
    box(1.2, 2.2, 0.1, 0x37474f, sx, 0, sz - 2.45);
    const S = shell(i, 10, 10, 0xb0bec5, TM(T.concrete(), 'cc'), 6);
    const { f, spot, anim } = S,
      ox = S.ox,
      oz = S.oz;
    const pile = new THREE.Mesh(new THREE.ConeGeometry(3.2, 2.4, 24), M(0xe0b84a, 1));
    pile.position.set(ox, 1.2, oz - 1);
    scene.add(pile);
    colliders.push({ x0: ox - 2, x1: ox + 2, z0: oz - 3, z1: oz + 1 });
    for (let k = 0; k < 12; k++) f(0.6, 0.05, 0.08, 0x5d4037, 4.6, -2, 0.3 + k * 0.45, false);
    for (const z of [-2.3, -1.7]) f(0.08, 5.6, 0.08, 0x5d4037, 4.6, z, 0, false);
    {
      const au = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.25, 6, 10), M(0x90a4ae, 0.4, 0.6));
      au.rotation.z = 0.9;
      au.position.set(ox - 2.5, 3, oz + 2);
      scene.add(au);
      anim(() => (au.rotation.x += 0.02));
    }
    spot(
      0,
      2,
      'Plonger les mains dans le grain',
      () => {
        noise(0.8, 2500, 0.15);
        toast('Du bon blé doré… ça chatouille!');
      },
      1.4,
    );
    spot(4, -0.8, "Grimper l'échelle", () => toast('De là-haut, on voit toute la ferme!'), 1.2);
  }
  PV.curWhere = cw;
}
