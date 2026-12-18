import * as THREE from 'three';
import { PV } from '../core/state.js';
import { $, renderer, scene } from '../core/engine.js';
import { B } from '../places/city.js';
import { mapLabels } from '../places/zoo.js';

/* ---------- carte ---------- */
export const mapS = { z: 1, px: 0, py: 0, W: 0, H: 0, b: null, sc: 1 };
export function mapWorldPos() {
  if (PV.inside >= 0 && B[PV.inside].door) return B[PV.inside].door;
  const o = typeof PV.driving !== 'undefined' && PV.driving && PV.car ? PV.car.position : PV.player.position;
  return { x: o.x, z: o.z };
}
export function openMap() {
  const ds = B.filter(b => b.door && b.door.x < 900).concat(mapLabels);
  let x0 = 1e9,
    x1 = -1e9,
    z0 = 1e9,
    z1 = -1e9;
  ds.forEach(b => {
    x0 = Math.min(x0, b.door.x);
    x1 = Math.max(x1, b.door.x);
    z0 = Math.min(z0, b.door.z);
    z1 = Math.max(z1, b.door.z);
  });
  const pp = mapWorldPos();
  x0 = Math.min(x0, pp.x);
  x1 = Math.max(x1, pp.x);
  z0 = Math.min(z0, pp.z);
  z1 = Math.max(z1, pp.z);
  x0 -= 30;
  x1 += 30;
  z0 -= 30;
  z1 += 30;
  const sc = Math.min(5, 2600 / (x1 - x0), 2600 / (z1 - z0)),
    W = Math.round((x1 - x0) * sc),
    H = Math.round((z1 - z0) * sc);
  mapS.b = { x0, z0 };
  mapS.sc = sc;
  mapS.W = W;
  mapS.H = H;
  const cam = new THREE.OrthographicCamera(x0, x1, -z0, -z1, 270, 320);
  cam.position.set(0, 300, 0);
  cam.up.set(0, 0, -1);
  cam.lookAt(0, 0, 0);
  const rt = new THREE.WebGLRenderTarget(W, H),
    fog = scene.fog;
  scene.fog = null;
  renderer.setRenderTarget(rt);
  renderer.render(scene, cam);
  renderer.setRenderTarget(null);
  scene.fog = fog;
  const px = new Uint8Array(W * H * 4);
  renderer.readRenderTargetPixels(rt, 0, 0, W, H, px);
  rt.dispose();
  const cv = $('mapcv');
  cv.width = W;
  cv.height = H;
  const g = cv.getContext('2d'),
    id = g.createImageData(W, H);
  for (let y = 0; y < H; y++) id.data.set(px.subarray((H - 1 - y) * W * 4, (H - y) * W * 4), y * W * 4);
  g.putImageData(id, 0, 0);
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
  const [a, c] = P(pp.x, pp.z),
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
