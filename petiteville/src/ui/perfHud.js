/* ---------- Compteur de performance (caché) ----------
   Visible seulement avec `?perf` dans l'adresse (ex. https://juldoy.github.io/claude-project/petiteville/?perf).
   Affiche images/s, temps de calcul par image, saccades, dessins, triangles, mémoire GPU (nombre de géométries et
   textures envoyées), résolution. Le bouton « Copier » met un rapport texte dans le presse-papiers (à coller à Claude).
   Sans `?perf`, rien n'est créé et `perfFrame` sort tout de suite. */
import { LITE, renderer, scene, sun } from '../core/engine.js';
import { gpuStats, halfRate, testRes } from '../core/perf.js';
import { PV } from '../core/state.js';

export let PERF = null;

/* mémoire des géométries de la scène (Mo, tampons comptés une fois) : coûteux, calculé toutes les 5 s */
function geoMB() {
  const seen = new Set();
  let n = 0;
  scene.traverse(o => {
    const g = o.geometry;
    if (!g || !g.attributes) return;
    for (const k in g.attributes) {
      const a = g.attributes[k].array;
      if (a && !seen.has(a.buffer)) {
        seen.add(a.buffer);
        n += a.byteLength;
      }
    }
    const ix = g.index && g.index.array;
    if (ix && !seen.has(ix.buffer)) {
      seen.add(ix.buffer);
      n += ix.byteLength;
    }
  });
  return Math.round(n / 1e6);
}

function report() {
  const P = PERF,
    i = renderer.info,
    p = PV.player ? PV.player.position : { x: 0, z: 0 },
    mem = performance.memory ? Math.round(performance.memory.usedJSHeapSize / 1e6) + ' Mo' : 'n/d';
  return [
    'Petiteville ?perf — ' + new Date().toLocaleString('fr-CA'),
    'Appareil : ' + navigator.userAgent,
    `Écran : ${innerWidth}×${innerHeight} css, dpr ${devicePixelRatio}, rendu ×${renderer.getPixelRatio().toFixed(2)}${halfRate() ? ' · cadence fixe 30' : ''} · graphismes ${LITE ? 'allégés' : 'complets'}`,
    `Images/s : ${P.fps} (pire seconde ${P.fpsMin}) · calcul ${P.ms} ms/image · saccades > 50 ms : ${P.hitches}`,
    `Postes (ms/image, « rendu » = envoi des dessins + attente de la carte graphique) : ${P.parts}`,
    `Image entière : ${P.fps ? (1000 / P.fps).toFixed(1) : '?'} ms · ombres ${renderer.shadowMap.enabled ? 'oui' : 'NON (test)'} · reflets ${scene.environment ? 'oui' : 'NON (test)'}`,
    `Dessins : ${P.calls} · triangles : ${Math.round(P.tris / 1000)} k`,
    `GPU : ${i.memory.geometries} géométries, ${i.memory.textures} textures, ${i.programs.length} shaders (libérés : ${gpuStats.geos} géo, ${gpuStats.tex} tex)`,
    `Géométries en mémoire : ${P.geo} Mo · tas JS : ${mem}`,
    `Lieu : ${document.getElementById('place')?.textContent || '?'} (x ${Math.round(p.x)}, z ${Math.round(p.z)}) · intérieur ${PV.inside}`,
    `Saccades, poste le plus long : ${
      Object.entries(P.hc)
        .map(([k, v]) => k + ' ' + v)
        .join(' · ') || 'aucune'
    }`,
    `Pire saccade : ${P.worst.ms.toFixed(0)} ms (${P.worst.txt || '-'})`,
    `Démarrage : jeu prêt en ${P.play ? (P.play / 1000).toFixed(1) : '?'} s · 15 premières s : ${P.early.n} saccades, ${(P.early.sum / 1000).toFixed(1)} s perdues, pire ${P.early.worst.toFixed(0)} ms`,
    `Partie : ${Math.round((performance.now() - P.t0) / 1000)} s`,
  ].join('\n');
}

/* ---------- Test automatique (bouton « Test auto ») ----------
   Le joueur reste immobile ~2 min : 4 réglages l'un après l'autre (normal, sans reflets, sans ombres, netteté ×0,75),
   8 s pour se stabiliser puis 15 s de mesure chacun. Le rapport final compare les temps d'image. */
let AUTO = null;
const STEPS = [
  ['normal', () => {}],
  ['sans reflets', () => (scene.environment = null)],
  ['sans ombres', () => (sun.castShadow = false)],
  ['netteté ×0,75', () => testRes(0.75)],
];
function autoSet(k) {
  const A = AUTO;
  scene.environment = A.env;
  sun.castShadow = true;
  testRes(0);
  STEPS[k][1]();
  Object.assign(A, { k, t: performance.now(), n: 0, sum: 0, work: 0, worst: 0, calls: 0 });
}
function autoFrame(now, gap, work) {
  const A = AUTO;
  const el = now - A.t;
  if (el < 8000) {
    A.btn.textContent = `Test ${A.k + 1}/4…`;
    return;
  }
  if (gap < 2000) {
    A.n++;
    A.sum += gap;
    A.work += work;
    A.worst = Math.max(A.worst, gap);
    A.calls += renderer.info.render.calls;
  }
  if (el < 23000) return;
  const ms = A.sum / A.n;
  A.res.push(
    `${STEPS[A.k][0]} : ${(1000 / ms).toFixed(0)} i/s · image ${ms.toFixed(1)} ms · calcul ${(A.work / A.n).toFixed(1)} ms · ` +
      `pire ${A.worst.toFixed(0)} ms · ${Math.round(A.calls / A.n)} dessins`,
  );
  if (A.k + 1 < STEPS.length) return autoSet(A.k + 1);
  autoSet(0);
  const r = report() + '\nTest auto (8 s + 15 s par réglage, immobile) :\n' + A.res.join('\n');
  A.btn.textContent = 'Copier le test';
  A.btn.onclick = () =>
    navigator.clipboard ? navigator.clipboard.writeText(r).catch(() => prompt('Rapport :', r)) : prompt('Rapport :', r);
  AUTO = null;
}

/* appelé à la fin de chaque image de la boucle ; t0 = performance.now() au début de l'image */
/* temps par poste (ms/image) : perfMark('nom') ajoute le temps écoulé depuis le repère précédent (loop.js) */
export function perfMark(k) {
  const P = PERF;
  if (!P) return;
  const now = performance.now();
  P.mk[k] = (P.mk[k] || 0) + now - P.mt;
  P.fk[k] = (P.fk[k] || 0) + now - P.mt;
  P.mt = now;
}
export function perfStart(t0) {
  if (PERF) {
    PERF.mt = t0;
    PERF.fk = {};
  }
}
export function perfFrame(t0) {
  const P = PERF;
  if (!P) return;
  const now = performance.now(),
    work = now - t0,
    gap = now - P.last;
  P.last = now;
  if (!P.play) P.play = now; /* 1re image de jeu (écran de chargement retiré) */
  else if (now - P.play < 15000 && gap > 50) {
    P.early.n++;
    P.early.sum += gap;
    P.early.worst = Math.max(P.early.worst, gap);
  }
  P.calls = renderer.info.render.calls;
  P.tris = renderer.info.render.triangles;
  P.n++;
  P.work += work;
  if (gap > 50 && gap < 2000) {
    P.hitches++;
    /* saccade : où est passé le temps ? postes de cette image, et « hors boucle » = temps entre deux images
       (attente de la carte graphique, ramasse-miettes, autre tâche du navigateur) */
    const parts = Object.entries(P.fk);
    parts.push(['hors boucle', Math.max(0, gap - work)]);
    parts.sort((a, b) => b[1] - a[1]);
    P.hc[parts[0][0]] = (P.hc[parts[0][0]] || 0) + 1;
    if (gap > P.worst.ms) P.worst = { ms: gap, txt: parts.map(([k, v]) => k + ' ' + v.toFixed(0)).join(' · ') };
  }
  if (AUTO) autoFrame(now, gap, work);
  if (now - P.sec < 1000) return;
  const fps = Math.round((P.n * 1000) / (now - P.sec));
  P.hist.push(fps);
  if (P.hist.length > 10) P.hist.shift();
  P.fps = fps;
  P.fpsMin = Math.min(...P.hist);
  P.ms = (P.work / P.n).toFixed(1);
  P.parts = Object.entries(P.mk)
    .map(([k, v]) => k + ' ' + (v / P.n).toFixed(1))
    .join(' · ');
  P.mk = {};
  P.n = 0;
  P.work = 0;
  P.sec = now;
  if (now - P.geoT > 5000) {
    P.geoT = now;
    P.geo = geoMB();
  }
  const i = renderer.info;
  P.txt.textContent =
    `${P.fps} i/s (min ${P.fpsMin}) · ${P.ms} ms\n` +
    `${P.calls} dessins · ${Math.round(P.tris / 1000)} k tri\n` +
    `GPU ${i.memory.geometries} géo · ${i.memory.textures} tex\n` +
    `géo ${P.geo} Mo · ×${renderer.getPixelRatio().toFixed(2)} · sacc. ${P.hitches}\n` +
    P.parts;
}

export function init() {
  if (!/[?&]perf\b/.test(location.search)) return;
  const box = document.createElement('div');
  box.style.cssText =
    'position:fixed;left:4px;top:calc(env(safe-area-inset-top) + 100px);z-index:99;background:rgba(0,0,0,.6);color:#9f9;' +
    'font:11px/1.3 ui-monospace,monospace;padding:4px 6px;border-radius:6px;white-space:pre;pointer-events:auto';
  const txt = document.createElement('div');
  txt.textContent = 'perf…';
  const btn = document.createElement('button');
  btn.textContent = 'Copier';
  btn.style.cssText = 'margin-top:3px;font:11px sans-serif;padding:2px 8px;border-radius:4px;border:0';
  btn.addEventListener('click', e => {
    e.stopPropagation();
    const r = report();
    const done = () => (btn.textContent = 'Copié!');
    if (navigator.clipboard) navigator.clipboard.writeText(r).then(done, () => prompt('Rapport :', r));
    else prompt('Rapport :', r);
    setTimeout(() => (btn.textContent = 'Copier'), 1500);
  });
  /* test : ombres coupées (pour voir si la carte graphique est le frein) ; recompile les matériaux (petite saccade) */
  const sh = document.createElement('button');
  sh.textContent = 'Ombres : oui';
  sh.style.cssText = btn.style.cssText + ';margin-left:4px';
  sh.addEventListener('click', e => {
    e.stopPropagation();
    renderer.shadowMap.enabled = !renderer.shadowMap.enabled;
    scene.traverse(o => {
      if (o.material) for (const m of [].concat(o.material)) m.needsUpdate = true;
    });
    sh.textContent = 'Ombres : ' + (renderer.shadowMap.enabled ? 'oui' : 'non');
  });
  /* test : reflets du ciel coupés (scene.environment) ; three recompile seul, sans défaire les regroupements */
  const rf = document.createElement('button');
  let env = null;
  rf.textContent = 'Reflets : oui';
  rf.style.cssText = sh.style.cssText;
  rf.addEventListener('click', e => {
    e.stopPropagation();
    [env, scene.environment] = [scene.environment, env];
    rf.textContent = 'Reflets : ' + (scene.environment ? 'oui' : 'non');
  });
  /* test : netteté ×0,75 imposée (pour voir si le coût suit le nombre de pixels) */
  const rs = document.createElement('button');
  rs.textContent = 'Netteté : auto';
  rs.style.cssText = sh.style.cssText;
  rs.addEventListener('click', e => {
    e.stopPropagation();
    const on = rs.textContent.endsWith('auto');
    testRes(on ? 0.75 : 0);
    rs.textContent = 'Netteté : ' + (on ? '×0,75' : 'auto');
  });
  const at = document.createElement('button');
  at.textContent = 'Test auto';
  at.style.cssText = sh.style.cssText;
  at.addEventListener('click', e => {
    e.stopPropagation();
    if (AUTO || at.onclick) return;
    AUTO = { btn: at, env: scene.environment, res: [] };
    autoSet(0);
  });
  box.append(txt, btn, sh, rf, rs, document.createElement('br'), at);
  document.body.append(box);
  const now = performance.now();
  PERF = { txt, n: 0, work: 0, sec: now, last: now, t0: now, hist: [], fps: 0, fpsMin: 0, ms: 0 };
  Object.assign(PERF, {
    calls: 0,
    tris: 0,
    hitches: 0,
    geo: 0,
    geoT: -1e9,
    mk: {},
    mt: now,
    parts: '',
    fk: {},
    hc: {},
    play: 0,
    early: { n: 0, sum: 0, worst: 0 },
    worst: { ms: 0, txt: '' },
  });
}
