import * as THREE from 'three';
import { PV } from '../core/state.js';
import { $, LITE, renderer, scene } from '../core/engine.js';
import { saveGame } from '../save.js';
import { PEOPLE } from '../characters.js';
import { B } from '../places/city.js';
import { mapLabels } from '../places/zoo.js';
import { PAR } from '../places/paradise.js';
import { renderNear } from '../core/perf.js';
import { mpPanel } from '../net/multi.js';

/* ---------- carte ---------- */
export const mapS = { z: 1, px: 0, py: 0, W: 0, H: 0, b: null, sc: 1 };
export function mapWorldPos() {
  if (PV.inside >= 0 && B[PV.inside].door) return B[PV.inside].door;
  const o = typeof PV.driving !== 'undefined' && PV.driving && PV.car ? PV.car.position : PV.player.position;
  return { x: o.x, z: o.z };
}
/* rendu de la ville vue du ciel, fait une seule fois puis gardé (avant : ~15 s à chaque ouverture, image
   2600 px qui faisait planter Safari sur iPhone). Sans ombres ni personnages, au plus MAP_PX pixels de côté. */
const MAP_PX = 2048;
/* objets plus petits que ce rayon (m) non dessinés sur la carte : à ~1,5 px/m ils ne font que quelques pixels.
   Sans ça, la 1re ouverture envoyait au GPU toute la ville d'un coup (+8 000 géométries, +370 textures, +30 shaders
   jamais vus de loin) : pic de mémoire qui faisait recharger la page par Safari sur iPhone (« le jeu redémarre »). */
const MAP_MIN_R = 2;
/* ressources déjà sur le GPU : three ajoute un écouteur « dispose » à chaque géométrie/texture envoyée */
const onGpu = o => !!(o._listeners && o._listeners.dispose && o._listeners.dispose.length);
function gpuRes(fn) {
  const seen = new Set();
  scene.traverse(o => {
    if (o.geometry && !seen.has(o.geometry)) {
      seen.add(o.geometry);
      fn(o.geometry);
    }
    if (o.material)
      for (const m of [].concat(o.material))
        for (const k in m) {
          const t = m[k];
          if (t && t.isTexture && !seen.has(t)) {
            seen.add(t);
            fn(t);
          }
        }
  });
}
/* enseignes (`label`, toile 512×128, verticales donc invisibles vues du ciel) pas encore envoyées au GPU :
   ~270 textures (~70 Mo) chargées pour rien à la 1re ouverture */
function farSigns() {
  const out = [];
  scene.traverseVisible(o => {
    const t = o.isMesh && !Array.isArray(o.material) && o.material.map;
    if (t && !onGpu(t) && t.image && t.image.height <= 128 && t.image.width >= 4 * t.image.height) out.push(o);
  });
  return out;
}
/* île Paradis = île secrète : tout ce qui est posé dessus ou autour est caché pendant le rendu de la carte
   (sauf les très grandes surfaces comme la mer) */
function secretObjs() {
  return scene.children.filter(o => {
    if (!o.visible) return false;
    const g = o.geometry;
    if (g && !g.boundingSphere) g.computeBoundingSphere();
    /* centre réel (les lots regroupés de batch.js sont à l'origine, sommets en coordonnées du monde) */
    const bs = g && g.boundingSphere,
      x = o.position.x + (bs ? bs.center.x : 0),
      z = o.position.z + (bs ? bs.center.z : 0);
    return Math.hypot(x - PAR.x, z - PAR.z) < PAR.R + 22 && (!bs || bs.radius < 80);
  });
}
function renderMapBase(x0, x1, z0, z1, W, H) {
  const cam = new THREE.OrthographicCamera(x0, x1, -z0, -z1, 270, 320);
  cam.position.set(0, 300, 0);
  cam.up.set(0, 0, -1);
  cam.lookAt(0, 0, 0);
  const rt = new THREE.WebGLRenderTarget(W, H),
    fog = scene.fog,
    sh = renderer.shadowMap.autoUpdate,
    hid = PEOPLE.filter(p => p.visible).concat(secretObjs()),
    before = new Set();
  gpuRes(r => onGpu(r) && before.add(r));
  hid.push(...farSigns());
  scene.fog = null;
  renderer.shadowMap.autoUpdate = false; /* garder l'ombre déjà calculée : pas de passe d'ombres sur toute la carte */
  hid.forEach(p => (p.visible = false));
  renderer.setRenderTarget(rt);
  renderNear(cam, Infinity, 900, MAP_MIN_R);
  renderer.setRenderTarget(null);
  hid.forEach(p => (p.visible = true));
  renderer.shadowMap.autoUpdate = sh;
  scene.fog = fog;
  const cv = document.createElement('canvas');
  cv.width = W;
  cv.height = H;
  const g = cv.getContext('2d'),
    id = g.createImageData(W, H);
  /* pixels lus directement dans l'image (une copie de 16 Mo de moins) ; image à l'envers, retournée au dessin */
  renderer.readRenderTargetPixels(rt, 0, 0, W, H, new Uint8Array(id.data.buffer));
  rt.dispose();
  /* libère ce qui n'a été envoyé au GPU que pour la carte (renvoyé automatiquement si on s'en approche) */
  gpuRes(r => onGpu(r) && !before.has(r) && r.dispose());
  g.putImageData(id, 0, 0);
  return cv;
}
export function openMap() {
  const ds = B.filter(b => b.door && b.door.x < 900 && !b.noMap).concat(mapLabels);
  let x0 = 1e9,
    x1 = -1e9,
    z0 = 1e9,
    z1 = -1e9;
  ds.forEach(b => {
    x0 = Math.min(x0, b.door.x);
    x1 = Math.max(x1, b.door.x);
    z0 = Math.min(z0, b.door.z);
    z1 = Math.max(z1, b.door.z);
    /* lieu plus grand que sa porte (ex. Stade Boréal) : toute son étendue sur la carte */
    if (b.box) {
      x0 = Math.min(x0, b.box[0]);
      x1 = Math.max(x1, b.box[1]);
      z0 = Math.min(z0, b.box[2]);
      z1 = Math.max(z1, b.box[3]);
    }
  });
  const pp = mapWorldPos();
  x0 -= 30;
  x1 += 30;
  z0 -= 30;
  z1 += 30;
  const sc = Math.min(5, MAP_PX / (x1 - x0), MAP_PX / (z1 - z0)),
    W = Math.round((x1 - x0) * sc),
    H = Math.round((z1 - z0) * sc),
    key = [x0, x1, z0, z1].join();
  if (!mapS.base || mapS.key !== key) {
    mapS.base = renderMapBase(x0, x1, z0, z1, W, H);
    mapS.key = key;
  }
  mapS.b = { x0, z0 };
  mapS.sc = sc;
  mapS.W = W;
  mapS.H = H;
  const cv = $('mapcv');
  if (cv.width !== W) cv.width = W;
  if (cv.height !== H) cv.height = H;
  const g = cv.getContext('2d');
  g.setTransform(1, 0, 0, -1, 0, H);
  g.drawImage(mapS.base, 0, 0);
  g.setTransform(1, 0, 0, 1, 0, 0);
  const P = (x, z) => [(x - x0) * sc, (z - z0) * sc];
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  const fs = Math.max(11, Math.round(sc * 2.6));
  g.font = fs + "px 'Lilita One',sans-serif";
  ds.forEach(b => {
    const [a, c] = P(b.door.x, b.door.z);
    g.fillStyle = '#ffd23f';
    g.beginPath();
    g.arc(a, c, fs * 0.35, 0, 7);
    g.fill();
    const tw = g.measureText(b.n).width + 10;
    g.fillStyle = 'rgba(16,34,58,.85)';
    g.fillRect(a - tw / 2, c - fs * 1.75, tw, fs * 1.3);
    g.fillStyle = '#fff';
    g.fillText(b.n, a, c - fs * 1.1);
  });
  /* joueur hors du cadre (ex. en avion au large) : flèche collée au bord */
  const [a, c] = P(Math.max(x0 + 5, Math.min(x1 - 5, pp.x)), Math.max(z0 + 5, Math.min(z1 - 5, pp.z))),
    r = fs * 0.9,
    fa = PV.inside < 0 && typeof PV.driving !== 'undefined' && PV.driving && PV.car ? PV.car.rotation.y : PV.face;
  g.save();
  g.translate(a, c);
  g.rotate(-fa + Math.PI);
  g.fillStyle = '#e53935';
  g.strokeStyle = '#fff';
  g.lineWidth = 3;
  g.beginPath();
  g.moveTo(0, -r * 1.3);
  g.lineTo(r * 0.8, r * 0.8);
  g.lineTo(0, r * 0.35);
  g.lineTo(-r * 0.8, r * 0.8);
  g.closePath();
  g.fill();
  g.stroke();
  g.restore();
  $('mapv').classList.add('on');
  const w = $('mapw');
  mapS.z = Math.max(w.clientWidth / W, w.clientHeight / H) * 1.6;
  mapCenter(a, c);
}
export function mapCenter(a, c) {
  const w = $('mapw');
  mapS.px = w.clientWidth / 2 - a * mapS.z;
  mapS.py = w.clientHeight / 2 - c * mapS.z;
  mapApply();
}
export function mapApply() {
  const w = $('mapw'),
    mz = Math.min(w.clientWidth / mapS.W, w.clientHeight / mapS.H);
  mapS.z = Math.max(mz, Math.min(4, mapS.z));
  mapS.px = Math.min(0, Math.max(w.clientWidth - mapS.W * mapS.z, mapS.px));
  mapS.py = Math.min(0, Math.max(w.clientHeight - mapS.H * mapS.z, mapS.py));
  if (mapS.W * mapS.z < w.clientWidth) mapS.px = (w.clientWidth - mapS.W * mapS.z) / 2;
  if (mapS.H * mapS.z < w.clientHeight) mapS.py = (w.clientHeight - mapS.H * mapS.z) / 2;
  $('mapcv').style.transform = `translate(${mapS.px}px,${mapS.py}px) scale(${mapS.z})`;
}
export function mapZoom(f, cx, cy) {
  const w = $('mapw');
  cx = cx ?? w.clientWidth / 2;
  cy = cy ?? w.clientHeight / 2;
  const ox = (cx - mapS.px) / mapS.z,
    oy = (cy - mapS.py) / mapS.z;
  mapS.z *= f;
  mapApply();
  mapS.px = cx - ox * mapS.z;
  mapS.py = cy - oy * mapS.z;
  mapApply();
}

export function init() {
  $('emap').onclick = e => {
    e.stopPropagation();
    openMap();
  };
  $('mcl').onclick = () => $('mapv').classList.remove('on');
  /* graphismes complets / allégés (engine.js) : le lissage ne change qu'au lancement → on sauvegarde et on recharge */
  $('mgfx').textContent = LITE ? '⚙️ Allégé' : '⚙️ Complet';
  $('mgfx').onclick = () => {
    const to = LITE ? 'full' : 'lite';
    if (
      !confirm(
        (LITE
          ? 'Passer aux graphismes complets (plus beaux, plus lourds) ?'
          : 'Passer aux graphismes allégés (plus fluides) ?') + '\nLe jeu va se recharger ; ta partie est sauvegardée.',
      )
    )
      return;
    try {
      localStorage.setItem('pv_gfx', to);
    } catch (e) {}
    saveGame();
    location.reload();
  };
  $('mmp').onclick = () => {
    $('mapv').classList.remove('on');
    mpPanel();
  };
  $('mzi').onclick = () => mapZoom(1.4);
  $('mzo').onclick = () => mapZoom(1 / 1.4);
  $('mme').onclick = () => {
    const p = mapWorldPos();
    mapCenter((p.x - mapS.b.x0) * mapS.sc, (p.z - mapS.b.z0) * mapS.sc);
  };
  {
    const w = $('mapw'),
      pts = new Map();
    let ld = 0;
    w.addEventListener('pointerdown', e => {
      w.setPointerCapture(e.pointerId);
      pts.set(e.pointerId, [e.clientX, e.clientY]);
      if (pts.size === 2) {
        const [p1, p2] = [...pts.values()];
        ld = Math.hypot(p1[0] - p2[0], p1[1] - p2[1]);
      }
    });
    w.addEventListener('pointermove', e => {
      if (!pts.has(e.pointerId)) return;
      const o = pts.get(e.pointerId);
      if (pts.size === 1) {
        mapS.px += e.clientX - o[0];
        mapS.py += e.clientY - o[1];
        mapApply();
      }
      pts.set(e.pointerId, [e.clientX, e.clientY]);
      if (pts.size === 2) {
        const [p1, p2] = [...pts.values()],
          d = Math.hypot(p1[0] - p2[0], p1[1] - p2[1]),
          r = w.getBoundingClientRect();
        if (ld) mapZoom(d / ld, (p1[0] + p2[0]) / 2 - r.left, (p1[1] + p2[1]) / 2 - r.top);
        ld = d;
      }
    });
    const up = e => {
      pts.delete(e.pointerId);
      ld = 0;
    };
    w.addEventListener('pointerup', up);
    w.addEventListener('pointercancel', up);
    w.addEventListener(
      'wheel',
      e => {
        e.preventDefault();
        const r = w.getBoundingClientRect();
        mapZoom(e.deltaY < 0 ? 1.15 : 1 / 1.15, e.clientX - r.left, e.clientY - r.top);
      },
      { passive: false },
    );
  }
}
