import * as THREE from 'three';

export let renderer, scene, camera, sky, sun;

export let KIDS = [];
/* brouillard (début, fin) : il fixe aussi la distance de dessin (renderNear). Plus court sur écran tactile, voir init */
export let FOG = [60, 170];
export const $ = id => document.getElementById(id);
export const PI = Math.PI;
export const SKY = 0xcfe6f7,
  INDOOR = 0x1e1d22;
export function resize() {
  renderer.setSize(innerWidth, innerHeight);
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
}
/* ciel dégradé + environnement pour les reflets */
export function skyMesh() {
  const g = new THREE.SphereGeometry(320, 32, 16),
    p = g.attributes.position,
    col = [];
  const top = new THREE.Color(0x3d86d8),
    hor = new THREE.Color(0xd8ecfb),
    gnd = new THREE.Color(0x8ea27a),
    c = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i) / 320;
    if (y > 0) c.copy(hor).lerp(top, Math.pow(y, 0.6));
    else c.copy(hor).lerp(gnd, Math.min(1, -y * 6));
    col.push(c.r, c.g, c.b);
  }
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  return new THREE.Mesh(
    g,
    new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false, depthWrite: false }),
  );
}

export function init() {
  THREE.ColorManagement.legacyMode = false;
  renderer = new THREE.WebGLRenderer({ canvas: $('c'), antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75));
  renderer.outputEncoding = THREE.sRGBEncoding;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = true;
  /* tablette et téléphone (écran tactile ; l'iPad s'annonce « Macintosh », d'où maxTouchPoints) : ombres PCF simples,
     moins de lectures par pixel que PCFSoft. iPad 9 à 29 images/s, moitié de l'image à attendre la carte graphique
     (choix de Jul, 26 déc. 2026 : bords d'ombre un peu plus nets) */
  const touch = navigator.maxTouchPoints > 1;
  renderer.shadowMap.type = touch ? THREE.PCFShadowMap : THREE.PCFSoftShadowMap;
  /* iPad 9 encore à 30 images/s : sur tablette et téléphone, on voit 30 % moins loin et la carte d'ombres est 2× moins fine
     (choix de Jul, 26 déc. 2026, captures quasi identiques à pied) */
  if (touch) FOG = [45, 130];
  scene = new THREE.Scene();
  scene.background = new THREE.Color(SKY);
  scene.fog = new THREE.Fog(SKY, ...FOG);
  camera = new THREE.PerspectiveCamera(58, 1, 0.1, 700);
  addEventListener('resize', resize);
  resize();
  sky = skyMesh();
  sky.renderOrder = -1;
  scene.add(sky);
  {
    const es = new THREE.Scene();
    es.add(skyMesh());
    const s = new THREE.Mesh(new THREE.SphereGeometry(18, 16, 8), new THREE.MeshBasicMaterial({ color: 0xfff2d0 }));
    s.material.color.multiplyScalar(6);
    s.position.set(150, 220, 100);
    es.add(s);
    const pm = new THREE.PMREMGenerator(renderer);
    scene.environment = pm.fromScene(es, 0.03).texture;
  }
  /* lumière chaude et dorée (look « réaliste chaud ») */
  scene.add(new THREE.HemisphereLight(0xffeedd, 0x6b5a40, 0.35));
  sun = new THREE.DirectionalLight(0xffd8a8, 2.5);
  sun.position.set(30, 50, 20);
  sun.castShadow = true;
  sun.shadow.mapSize.setScalar(touch ? 1024 : 2048);
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.03;
  Object.assign(sun.shadow.camera, { left: -45, right: 45, top: 45, bottom: -45, far: 160 });
  scene.add(sun, sun.target);
}
