import * as THREE from 'three';
import { renderer, scene } from './engine.js';

export let glassMat, chrome;

/* ---------- textures procédurales ---------- */
export const rgb = (c, f = 1) =>
  `rgb(${Math.min(255, ((c >> 16) & 255) * f) | 0},${Math.min(255, ((c >> 8) & 255) * f) | 0},${Math.min(255, (c & 255) * f) | 0})`;
export function tex(draw, S = 256) {
  const cv = document.createElement('canvas');
  cv.width = cv.height = S;
  const g = cv.getContext('2d');
  draw(g, S);
  const t = new THREE.CanvasTexture(cv);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.encoding = THREE.sRGBEncoding;
  t.anisotropy = renderer.capabilities.getMaxAnisotropy();
  return t;
}
/* grain : n petits carrés noirs (ou blancs) translucides. Même tirage qu'avant, mais regroupés par opacité
   (sur 8 bits, comme la toile la stocke) : un seul fillStyle par groupe au lieu d'un par carré (~2× plus rapide au
   chargement). Superposer des carrés de même couleur donne le même résultat dans n'importe quel ordre. */
export function speck(g, S, n, a, light) {
  const groups = new Map();
  for (let i = 0; i < n; i++) {
    const k = Math.round(Math.random() * a * 255);
    let l = groups.get(k);
    if (!l) groups.set(k, (l = []));
    l.push(Math.random() * S, Math.random() * S, 1 + Math.random() * 2, 1 + Math.random() * 2);
  }
  const c = light ? '255,255,255,' : '0,0,0,';
  for (const [k, l] of groups) {
    if (!k) continue;
    g.fillStyle = 'rgba(' + c + k / 255 + ')';
    for (let j = 0; j < l.length; j += 4) g.fillRect(l[j], l[j + 1], l[j + 2], l[j + 3]);
  }
}
export const TX = {},
  MT = {};
export const once = (k, f) => TX[k] || (TX[k] = f());
export const T = {
  siding: c =>
    once('sd' + c, () =>
      tex((g, S) => {
        for (let y = 0; y < S; y += 32) {
          const gr = g.createLinearGradient(0, y, 0, y + 32);
          gr.addColorStop(0, rgb(c, 1.1));
          gr.addColorStop(1, rgb(c, 0.85));
          g.fillStyle = gr;
          g.fillRect(0, y, S, 32);
          g.fillStyle = 'rgba(0,0,0,.28)';
          g.fillRect(0, y + 30, S, 2);
        }
        speck(g, S, 1800, 0.06);
      }),
    ),
  brick: c =>
    once('bk' + c, () =>
      tex((g, S) => {
        g.fillStyle = '#b9b2a6';
        g.fillRect(0, 0, S, S);
        for (let r = 0; r < 16; r++)
          for (let k = -1; k < 6; k++) {
            const f = 0.8 + Math.random() * 0.35;
            g.fillStyle = rgb(c, f);
            g.fillRect(k * 48 + (r % 2) * 24 + 2, r * 16 + 2, 44, 12);
          }
        speck(g, S, 2500, 0.12);
      }),
    ),
  shingle: c =>
    once('sh' + c, () =>
      tex((g, S) => {
        for (let r = 0; r < 8; r++)
          for (let k = -1; k < 9; k++) {
            g.fillStyle = rgb(c, 0.75 + Math.random() * 0.45);
            g.fillRect(k * 32 + (r % 2) * 16, r * 32, 31, 30);
            g.fillStyle = 'rgba(0,0,0,.35)';
            g.fillRect(k * 32 + (r % 2) * 16, r * 32 + 28, 32, 4);
          }
        speck(g, S, 3000, 0.15, true);
      }),
    ),
  stone: () =>
    once('st', () =>
      tex((g, S) => {
        g.fillStyle = '#d8d4cb';
        g.fillRect(0, 0, S, S);
        for (let r = 0; r < 4; r++)
          for (let k = -1; k < 3; k++) {
            g.fillStyle = rgb(0xd8d4cb, 0.9 + Math.random() * 0.15);
            g.fillRect(k * 128 + (r % 2) * 64 + 2, r * 64 + 2, 124, 60);
          }
        speck(g, S, 4000, 0.08);
      }),
    ),
  asphalt: () =>
    once('as', () => {
      const t = tex((g, S) => {
        g.fillStyle = '#41444a';
        g.fillRect(0, 0, S, S);
        speck(g, S, 9000, 0.25);
        speck(g, S, 5000, 0.08, true);
      });
      t.repeat.set(2, 40);
      return t;
    }),
  concrete: () =>
    once('cc', () =>
      tex((g, S) => {
        g.fillStyle = '#cbc7bf';
        g.fillRect(0, 0, S, S);
        speck(g, S, 6000, 0.08);
        speck(g, S, 3000, 0.1, true);
        g.fillStyle = 'rgba(0,0,0,.25)';
        g.fillRect(0, 0, S, 3);
        g.fillRect(0, 0, 3, S);
      }),
    ),
  grass: () =>
    once('gr', () => {
      const t = tex((g, S) => {
        g.fillStyle = '#5d9a3c';
        g.fillRect(0, 0, S, S);
        for (let i = 0; i < 5000; i++) {
          g.fillStyle = `hsl(${85 + Math.random() * 30},${40 + Math.random() * 25}%,${25 + Math.random() * 25}%)`;
          g.fillRect(Math.random() * S, Math.random() * S, 1.5, 3 + Math.random() * 3);
        }
      });
      t.repeat.set(60, 60);
      return t;
    }),
  wood: c =>
    once('wd' + c, () =>
      tex((g, S) => {
        for (let y = 0; y < S; y += 32) {
          g.fillStyle = rgb(c, 0.8 + Math.random() * 0.35);
          g.fillRect(0, y, S, 32);
          g.fillStyle = 'rgba(0,0,0,.3)';
          g.fillRect(0, y + 31, S, 1);
          g.fillRect(Math.random() * S, y, 1, 32);
          for (let k = 0; k < 6; k++) {
            g.fillStyle = 'rgba(60,30,10,.12)';
            g.fillRect(0, y + Math.random() * 32, S, 1);
          }
        }
      }),
    ),
  paint: c =>
    once('pt' + c, () =>
      tex((g, S) => {
        g.fillStyle = rgb(c);
        g.fillRect(0, 0, S, S);
        speck(g, S, 2000, 0.04);
      }),
    ),
  tile: (a, b) =>
    once('tl' + a + b, () =>
      tex((g, S) => {
        g.fillStyle = a;
        g.fillRect(0, 0, S, S);
        g.fillStyle = b;
        g.fillRect(0, 0, S / 2, S / 2);
        g.fillRect(S / 2, S / 2, S / 2, S / 2);
        g.fillStyle = 'rgba(0,0,0,.15)';
        g.fillRect(0, 0, S, 2);
        g.fillRect(0, 0, 2, S);
        g.fillRect(0, S / 2, S, 2);
        g.fillRect(S / 2, 0, 2, S);
      }),
    ),
  stripes: (a, b) =>
    once('sp' + a + b, () =>
      tex((g, S) => {
        for (let x = 0; x < S; x += 64) {
          g.fillStyle = a;
          g.fillRect(x, 0, 32, S);
          g.fillStyle = b;
          g.fillRect(x + 32, 0, 32, S);
        }
      }),
    ),
  rolldoor: () =>
    once('rd', () =>
      tex((g, S) => {
        for (let y = 0; y < S; y += 16) {
          const gr = g.createLinearGradient(0, y, 0, y + 16);
          gr.addColorStop(0, '#e3e6e8');
          gr.addColorStop(1, '#9aa1a6');
          g.fillStyle = gr;
          g.fillRect(0, y, S, 16);
        }
      }),
    ),
};
export function M(c, r = 0.85, m = 0) {
  const k = 'm' + c + '_' + r + '_' + m;
  return MT[k] || (MT[k] = new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m }));
}
export const mat = c => M(c);
export function TM(t, k, o = {}) {
  return MT[k] || (MT[k] = new THREE.MeshStandardMaterial(Object.assign({ map: t, roughness: 0.9 }, o)));
}
export const emit = c =>
  MT['e' + c] || (MT['e' + c] = new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: 1.2 }));
export function uvScale(g, w, h, d, ts) {
  const uv = g.attributes.uv,
    dm = [
      [d, h],
      [d, h],
      [w, d],
      [w, d],
      [w, h],
      [w, h],
    ];
  for (let f = 0; f < 6; f++)
    for (let k = 0; k < 4; k++) {
      const i = f * 4 + k;
      uv.setXY(i, (uv.getX(i) * dm[f][0]) / ts, (uv.getY(i) * dm[f][1]) / ts);
    }
  uv.needsUpdate = true;
}
export const colliders = [];
/* rend solide (à pied et en véhicule) un objet fixe déjà placé dans un groupe : boîte hw × hd autour de sa position monde */
export function solidMesh(o, hw, hd = hw, h) {
  let r = o;
  while (r.parent) r = r.parent;
  r.updateMatrixWorld(true);
  const p = o.getWorldPosition(new THREE.Vector3());
  const c = { x0: p.x - hw, x1: p.x + hw, z0: p.z - hd, z1: p.z + hd };
  if (h !== undefined) c.h = h;
  colliders.push(c);
}
/* surfaces basses où l'on marche dessus (trottoirs) : {x0,x1,z0,z1,h} — voir stepH() */
export const steps = [];
/* hauteur du sol (trottoir) sous (x, z), 0 ailleurs */
export function stepH(x, z) {
  let h = 0;
  for (const s of steps) if (s.h > h && x > s.x0 && x < s.x1 && z > s.z0 && z < s.z1) h = s.h;
  return h;
}
export function box(w, h, d, c, x, y, z, o = {}) {
  const g = new THREE.BoxGeometry(w, h, d),
    m0 = o.mat || mat(c);
  if (m0.map && o.ts !== 0) uvScale(g, w, h, d, o.ts || 2);
  const m = new THREE.Mesh(g, m0);
  m.position.set(x, y + h / 2, z);
  m.castShadow = o.shadow !== false;
  m.receiveShadow = true;
  (o.parent || scene).add(m);
  if (o.col) colliders.push({ x0: x - w / 2, x1: x + w / 2, z0: z - d / 2, z1: z + d / 2, h: y + h });
  if (o.step) steps.push({ x0: x - w / 2, x1: x + w / 2, z0: z - d / 2, z1: z + d / 2, h: y + h });
  return m;
}
export function label(text, bg, fg, w, h, parent = scene) {
  const cv = document.createElement('canvas');
  cv.width = 512;
  cv.height = 128;
  const g = cv.getContext('2d');
  const gr = g.createLinearGradient(0, 0, 0, 128);
  gr.addColorStop(0, bg);
  gr.addColorStop(1, 'rgba(0,0,0,.35)');
  g.fillStyle = bg;
  g.fillRect(0, 0, 512, 128);
  g.fillStyle = gr;
  g.globalAlpha = 0.35;
  g.fillRect(0, 0, 512, 128);
  g.globalAlpha = 1;
  g.strokeStyle = fg;
  g.lineWidth = 6;
  g.strokeRect(10, 10, 492, 108);
  g.fillStyle = fg;
  g.font = '72px "Lilita One", sans-serif';
  {
    const w = g.measureText(text).width;
    if (w > 460) g.font = Math.floor((72 * 460) / w) + 'px "Lilita One", sans-serif';
  }
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.shadowColor = 'rgba(0,0,0,.4)';
  g.shadowBlur = 6;
  g.fillText(text, 256, 70);
  const t = new THREE.CanvasTexture(cv);
  t.encoding = THREE.sRGBEncoding;
  const m = new THREE.Mesh(
    new THREE.PlaneGeometry(w, h),
    new THREE.MeshStandardMaterial({
      map: t,
      roughness: 0.5,
      emissive: 0xffffff,
      emissiveMap: t,
      emissiveIntensity: 0.35,
    }),
  );
  parent.add(m);
  return m;
}
export const checker = (a, b, rep) => TM(T.tile(a, b), 'ck' + a + b, { roughness: 0.35 });
export let seed = 11;
export const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
/* fusion de géométries (arbres, buissons) pour la performance */
export function merged(list) {
  let n = 0;
  const geos = list.map(({ g, m, c }) => {
    const q = g.index ? g.toNonIndexed() : g.clone();
    q.applyMatrix4(m);
    n += q.attributes.position.count;
    return [q, c];
  });
  const pos = new Float32Array(n * 3),
    nor = new Float32Array(n * 3),
    col = new Float32Array(n * 3);
  let o = 0;
  for (const [q, c] of geos) {
    const p = q.attributes.position,
      nn = q.attributes.normal;
    for (let i = 0; i < p.count; i++) {
      pos.set([p.getX(i), p.getY(i), p.getZ(i)], (o + i) * 3);
      nor.set([nn.getX(i), nn.getY(i), nn.getZ(i)], (o + i) * 3);
      col.set([c.r, c.g, c.b], (o + i) * 3);
    }
    o += p.count;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 }));
  m.castShadow = m.receiveShadow = true;
  scene.add(m);
  return m;
}
export function blob(r, detail = 1) {
  const g = new THREE.IcosahedronGeometry(r, detail),
    p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      y = p.getY(i),
      z = p.getZ(i),
      k = 1 + 0.16 * Math.sin(x * 7.1 + y * 13.7 + z * 5.3) + 0.08 * Math.sin(x * 19.3 - z * 11.1);
    p.setXYZ(i, x * k, y * k * 0.85, z * k);
  }
  g.computeVertexNormals();
  return g;
}

export function init() {
  glassMat = new THREE.MeshStandardMaterial({ color: 0x2b3d4f, roughness: 0.05, metalness: 0.9, envMapIntensity: 1.6 });
  chrome = M(0xd9dde2, 0.2, 1);
}
