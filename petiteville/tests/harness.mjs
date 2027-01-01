// Harnais de test sans écran pour Petiteville (Playwright + Chromium, WebGL logiciel).
// Horloge virtuelle (performance.now, Date.now, setTimeout, requestAnimationFrame) et Math.random déterministe :
// deux exécutions du même code donnent exactement le même journal, ce qui permet de comparer deux versions du jeu.
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');

// budget des géométries en mémoire au départ (Mo), vérifié par le smoke : à baisser quand on allège
export const GEO_BUDGET_MB = 200; // 25 déc. 2026 : 91 Mo après le partage des pièces des personnages (813 Mo avant)
/* ---------- Budgets de performance (garde-fous contre les régressions, demandés par Jul le 26 déc. 2026) ----------
   Vérifiés par le smoke (horloge virtuelle et hasard fixés : valeurs stables d'une exécution à l'autre) : vues des lieux
   dans une page à part au départ du jeu (perfViews), mémoire GPU à la fin de la tournée des actions (run).
   Dessins et triangles = passe principale + ombres, en vue du joueur à chaque lieu (max de 2 images : les ombres
   sont recalculées 1 image sur 2). Marge ~25 % au-dessus des mesures du 26 déc. 2026 (entre parenthèses).
   Dépasser un budget = la PR alourdit le jeu : alléger (voir « Performance » dans CLAUDE.md) ; ne relever un budget
   que pour un ajout voulu, en le disant dans la PR. Après un allègement, baisser le budget. */
export const PERF_VIEWS = {
  'centre-ville': [-4, 1, 530, 600], // (422, 475 k)
  zoo: [120, -85, 545, 875], // (435, 699 k)
  plage: [-26, 52, 690, 680], // (549, 546 k)
  aréna: [252, -100, 320, 640], // (225, 513 k ; 282 sur main le 31 déc., 288 avec le camping : hasard des PNJ décalé, camping à 650 m ; 305 avec le circuit de F1 au loin, 311 avec son grillage, son allée et ses arches, 1er janv. 2027)
  stade: [250, -20, 380, 710], // (290, 566 k ; 352 sur main le 31 déc., 367 avec le camping : même cause)
  football: [318, -45, 620, 1065], // (493, 851 k) Stade Boréal, devant la porte A
  camping: [-400, -40, 435, 525], // (347, 419 k) Camping du Lac-Vert, allée principale (274, 321 k avant le camping)
  f1: [300, -176, 150, 560], // (117, 446 k) Circuit des Aurores, entrée ouest devant les estrades
}; // [x, z, budget dessins, budget triangles (k)]
export const PERF_BUDGET = {
  shaders: 130, // (108 : 58 + 50 variantes « écran filmé » précompilées, 28 déc. 2026) une nouvelle lampe permanente ou un matériau exotique en ajoute
  lamps: 0, // PointLight/SpotLight visibles au départ (chaque lampe coûte sur chaque pixel de la ville)
  gpuGeos: 2150, // (1 716) géométries gardées au GPU après la tournée de toutes les actions (fuite si ça grimpe)
  gpuTex: 330, // (264) textures gardées au GPU après la tournée
};

export const INIT = () => {
  window.__PV_TEST = 1;
  let seed = 12345;
  Math.random = () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  let now = 0,
    id = 0;
  const timers = new Map();
  let rafCb = null;
  const D0 = 1765000000000;
  performance.now = () => now;
  Date.now = () => D0 + now;
  window.setTimeout = (f, ms = 0, ...a) => {
    timers.set(++id, { at: now + Math.max(0, +ms || 0), f, a });
    return id;
  };
  window.setInterval = (f, ms = 0, ...a) => {
    const k = ++id;
    timers.set(k, { at: now + Math.max(1, +ms || 0), f, a, every: Math.max(1, +ms || 0) });
    return k;
  };
  window.clearTimeout = window.clearInterval = k => timers.delete(k);
  window.requestAnimationFrame = cb => {
    rafCb = cb;
    return 1;
  };
  window.cancelAnimationFrame = () => {
    rafCb = null;
  };
  const runTimers = () => {
    for (;;) {
      let best = null;
      for (const [k, t] of timers)
        if (t.at <= now && (!best || t.at < best[1].at || (t.at === best[1].at && k < best[0]))) best = [k, t];
      if (!best) break;
      const [k, t] = best;
      if (t.every) t.at += t.every;
      else timers.delete(k);
      try {
        typeof t.f === 'function' ? t.f(...t.a) : 0;
      } catch (e) {
        (window.__errs ||= []).push(String((e && e.stack) || e));
      }
    }
  };
  window.__adv = ms => {
    now += ms;
    runTimers();
  };
  window.__frame = () => {
    now += 1000 / 60;
    runTimers();
    const cb = rafCb;
    rafCb = null;
    if (cb) {
      try {
        cb(now);
      } catch (e) {
        (window.__errs ||= []).push(String((e && e.stack) || e));
      }
    }
  };
  window.addEventListener('error', e => (window.__errs ||= []).push(String((e.error && e.error.stack) || e.message)));
};

// PV_CHROME_CHANNEL=chrome : utilise le Chrome déjà installé (runners GitHub) au lieu de télécharger Chromium.
export async function launch() {
  return chromium.launch({
    channel: process.env.PV_CHROME_CHANNEL || undefined,
    args: [
      '--use-gl=angle',
      '--use-angle=swiftshader',
      '--enable-unsafe-swiftshader',
      '--autoplay-policy=no-user-gesture-required',
    ],
  });
}

// Démarre le jeu à `url` et exécute le scénario ; retourne { log, errors, page }.
// Découpage (smoke en parallèle) : `part: [k, n]` ne joue que la k-ième tranche (sur n) des actions ;
// `intro: false` saute marche/capture/carte (faites par une seule tranche). `grep` : seulement les actions dont
// l'étiquette ou le lieu contient ce texte (vérif rapide d'un correctif). `full: false` : journal allégé (pas de
// parcours de toute la scène après chaque action, ~1/3 du temps des actions) ; garder `full` pour comparer deux versions.
export async function run(
  browser,
  url,
  { spots = true, shot = null, part = [0, 1], intro = true, grep = null, full = true } = {},
) {
  const page = await browser.newPage({ viewport: { width: 640, height: 420 } });
  const errors = [];
  page.on('pageerror', e => errors.push(String(e.stack || e)));
  await page.addInitScript(INIT);
  await page.route(/fonts\.(googleapis|gstatic)\.com/, r => r.abort());
  // durées réelles de chaque phase (affichées par smoke.mjs) pour repérer ce qui ralentit la CI
  const timings = {};
  let t0 = Date.now();
  const lap = k => {
    timings[k] = Date.now() - t0;
    t0 = Date.now();
  };
  await page.goto(url, { waitUntil: 'load' });
  for (let i = 0; i < 400 && !(await page.evaluate(() => !!window.__g)); i++)
    await page.evaluate(() => window.__adv(50));
  if (!(await page.evaluate(() => !!window.__g))) {
    errors.push("le jeu n'a pas démarré (window.__g absent)");
    return { log: [], errors, page, timings };
  }
  // clics DOM (pas page.click) : sur les runners sans GPU, le compositeur peut bloquer les vérifications d'actionnabilité
  // WebGL logiciel très lent (surtout en CI) : on ne dessine que la dernière image de chaque lot
  const frames = n => page.evaluate(n => window.__frames(n, true), n);
  const click = sel => page.evaluate(sel => document.querySelector(sel).click(), sel);
  lap('chargement');
  // fonctions installées dans la page : une action complète = un seul aller-retour Playwright (bien plus rapide en CI)
  await page.evaluate(full => {
    const r = window.__g.renderer,
      render = r.render;
    let draw = false;
    r.render = function (...a) {
      if (draw) return render.apply(this, a);
    };
    window.__frames = (n, drawLast = false) => {
      for (let i = 0; i < n; i++) {
        draw = drawLast && i === n - 1;
        window.__frame();
      }
      draw = false;
    };
    window.__snap = tag => {
      const g = window.__g,
        P = g.player.position,
        r = x => Math.round(x * 1000) / 1000;
      let n = 0,
        m = 0,
        v = 0,
        s = 0;
      const p = g.camera.position.clone();
      if (full) g.scene.updateMatrixWorld(true);
      if (full)
        g.scene.traverse(o => {
          n++;
          if (o.isMesh) {
            m++;
            v += o.geometry?.attributes?.position?.count || 0;
          }
          if (o.visible) {
            o.getWorldPosition(p);
            s += p.x * 1.3 + p.y * 0.7 + p.z * 0.31;
          }
        });
      const txt = id => (document.getElementById(id)?.textContent || '').slice(0, 60);
      return {
        tag,
        money: g.money,
        inside: g.inside,
        driving: g.driving,
        ride: g.RIDE ? g.RIDE.kind : null,
        p: [r(P.x), r(P.y), r(P.z)],
        cam: [r(g.camera.position.x), r(g.camera.position.z)],
        objs: n,
        meshes: m,
        verts: v,
        wsum: r(s),
        spots: g.spots.length,
        npcs: g.npcs.length,
        coll: g.colliders.length,
        place: txt('place'),
        toast: txt('toast'),
        menu: document.getElementById('menu').hidden ? '' : txt('mtitle'),
      };
    };
  }, full);
  const snap = tag => page.evaluate(tag => window.__snap(tag), tag);
  const log = [];
  await frames(60);
  log.push(await snap('départ'));
  // budget mémoire : géométries de la scène (Mo, tampons comptés une fois). Sur iPhone/iPad, Safari recharge l'onglet
  // quand la mémoire déborde ; ce seuil empêche une régression silencieuse (voir « Performance » dans CLAUDE.md).
  timings.geoMB = await page.evaluate(() => {
    const seen = new Set();
    let n = 0;
    window.__g.scene.traverse(o => {
      const g = o.geometry;
      if (!g || !g.attributes) return;
      for (const a of [...Object.values(g.attributes), g.index])
        if (a && a.array && !seen.has(a.array.buffer)) {
          seen.add(a.array.buffer);
          n += a.array.byteLength;
        }
    });
    return Math.round(n / 1e6);
  });
  if (timings.geoMB > GEO_BUDGET_MB)
    errors.push(
      `géométries : ${timings.geoMB} Mo > budget ${GEO_BUDGET_MB} Mo (personnages ? voir perfHud / CLAUDE.md)`,
    );
  // objets oubliés à l'origine (0,0,0) : ils apparaissent au milieu de la rue principale (déjà arrivé : personnages,
  // spots des mascottes, fantômes/chauves-souris/livres du manoir). Cause commune : `scene.add(obj)` sans position,
  // en comptant sur une animation (qui ne tourne que près du lieu) pour le placer. Vérifié au départ et à la fin.
  const origin = tag =>
    page.evaluate(tag => {
      const g = window.__g,
        out = [];
      g.scene.updateMatrixWorld(true);
      for (const o of g.scene.children) {
        if (o === g.player || !o.visible) continue;
        const e = o.matrixWorld.elements;
        if (Math.abs(e[12]) > 0.01 || Math.abs(e[13]) > 0.01 || Math.abs(e[14]) > 0.01) continue;
        // boîte englobante réelle (les lots fusionnés ont leur géométrie en coordonnées monde : grands, ignorés)
        let bb = null,
          what = '';
        o.traverse(c => {
          if (!c.isMesh || c.isInstancedMesh || !c.geometry) return;
          for (let p = c; p && p !== g.scene; p = p.parent) if (!p.visible) return;
          if (!c.geometry.boundingBox) c.geometry.computeBoundingBox();
          const w = c.geometry.boundingBox.clone().applyMatrix4(c.matrixWorld);
          if (bb) bb.union(w);
          else bb = w;
          what ||= c.geometry.type + ' #' + (c.material?.color?.getHexString?.() || '?');
        });
        if (o.userData.arms) what = 'personnage';
        if (!bb) continue;
        const sx = bb.max.x - bb.min.x,
          sz = bb.max.z - bb.min.z,
          cx = (bb.max.x + bb.min.x) / 2,
          cz = (bb.max.z + bb.min.z) / 2;
        if (Math.max(sx, sz) < 6 && Math.hypot(cx, cz) < 4)
          out.push(
            `${tag} : objet visible à l'origine (0,0,0) (${what}, ${o.children.length} enfants) : le positionner dès sa création`,
          );
      }
      return out;
    }, tag);
  errors.push(...(await origin('départ')));
  if (intro) {
    const key = (code, down) =>
      page.evaluate(
        ([c, d]) =>
          window.dispatchEvent(new KeyboardEvent(d ? 'keydown' : 'keyup', { code: c, key: c, bubbles: true })),
        [code, down],
      );
    await key('KeyW', true);
    await frames(60);
    await key('KeyW', false);
    await frames(10);
    log.push(await snap('marche'));
    await key('KeyD', true);
    await frames(30);
    await key('KeyD', false);
    await frames(10);
    log.push(await snap('tourne'));
    // capture best-effort : sur les runners GitHub, le compositeur ne rend jamais d'image (timeout) → sautée en CI
    lap('départ + marche');
    if (shot && !process.env.CI)
      await page
        .screenshot({ path: shot, timeout: 8000 })
        .catch(e => console.warn('Capture impossible :', e.message.split('\n')[0]));
    lap('capture');
    await click('#emap');
    lap('carte (ouverture)');
    await frames(2);
    log.push(await snap('carte'));
    lap('carte (images)');
    await click('#mcl');
    await frames(2);
  }
  if (spots) {
    // tournée des actions sans aucun rendu : seule la logique compte ici
    const N = await page.evaluate(() => window.__g.spots.length);
    if (intro) lap('carte');
    const [k, n] = part,
      i0 = Math.floor((N * k) / n),
      i1 = Math.floor((N * (k + 1)) / n);
    const g = grep && grep.toLowerCase();
    for (let i = i0; i < i1; i++) {
      if (
        g &&
        !(await page.evaluate(
          ([i, g]) => {
            const G = window.__g,
              s = G.spots[i],
              lab = s && typeof s.label !== 'function' ? s.label : '',
              b = s && s.where >= 0 ? G.B?.[s.where]?.n : '';
            return !!s && (String(lab) + ' ' + (b || '')).toLowerCase().includes(g);
          },
          [i, g],
        ))
      )
        continue;
      const entry = await page.evaluate(i => {
        const g = window.__g,
          s = g.spots[i];
        if (!s) return null;
        try {
          if (g.RIDE) document.getElementById('rideExit').click();
        } catch (e) {}
        try {
          if (g.driving) g.toggleCar();
        } catch (e) {
          (window.__errs ||= []).push('toggleCar: ' + e);
        }
        const w = s.where ?? -1;
        try {
          if (w !== g.inside) {
            if (w >= 0) g.enter(w);
            else g.exitTo(g.inside);
          }
        } catch (e) {
          (window.__errs ||= []).push('enter/exit: ' + e);
        }
        const lab = s.label;
        window.__adv(300);
        window.__frames(2);
        const s2 = g.spots[i];
        if (s2) g.player.position.set(s2.x, 0, s2.z);
        window.__frames(2);
        const s3 = g.spots[i];
        if (s3)
          try {
            s3.act();
          } catch (e) {
            (window.__errs ||= []).push(`act ${i} « ${s3.label} » : ` + (e.stack || e));
          }
        window.__frames(6);
        const r = window.__snap(`spot ${i} · ${typeof lab === 'function' ? 'fn' : String(lab).slice(0, 40)}`);
        try {
          g.closeMenu();
        } catch (e) {}
        return r;
      }, i);
      if (entry) log.push(entry);
    }
  }
  lap('actions');
  await frames(30);
  log.push(await snap('fin'));
  errors.push(...(await origin('fin')));
  lap('fin');
  // budget mémoire GPU après la tournée complète de toutes les actions (fuite si ça grimpe ; gpuSweep libère au loin)
  if (part[1] === 1 && !grep && spots) {
    timings.gpu = await page.evaluate(() => {
      const m = window.__g.renderer.info.memory;
      return [m.geometries, m.textures];
    });
    errors.push(...perfOver('géométries au GPU après la tournée', timings.gpu[0], PERF_BUDGET.gpuGeos));
    errors.push(...perfOver('textures au GPU après la tournée', timings.gpu[1], PERF_BUDGET.gpuTex));
  }
  errors.push(...(await page.evaluate(() => window.__errs || [])));
  return { log, errors, page, timings };
}

const perfOver = (what, v, max) =>
  v > max ? [`performance : ${what} = ${v} > budget ${max} (budgets dans tests/harness.mjs, voir CLAUDE.md)`] : [];

/* Budgets de performance en vue du joueur : page à part (le journal du smoke reste inchangé), au départ du jeu */
export async function perfViews(browser, url) {
  const page = await browser.newPage({ viewport: { width: 640, height: 420 } });
  const errors = [];
  page.on('pageerror', e => errors.push(String(e.stack || e)));
  await page.addInitScript(INIT);
  await page.route(/fonts\.(googleapis|gstatic)\.com/, r => r.abort());
  await page.goto(url, { waitUntil: 'load' });
  for (let i = 0; i < 400 && !(await page.evaluate(() => !!window.__g)); i++)
    await page.evaluate(() => window.__adv(50));
  const perf = await page.evaluate(views => {
    const g = window.__g,
      r = g.renderer,
      P = g.player.position,
      render = r.render;
    let draw = false;
    r.render = function (...a) {
      if (draw) return render.apply(this, a);
    };
    const frames = (n, last) => {
      for (let i = 0; i < n; i++) {
        draw = last && i === n - 1;
        window.__frame();
      }
      draw = false;
    };
    frames(150);
    const out = { vues: {}, lamps: 0 };
    g.scene.traverse(o => {
      if ((o.isPointLight || o.isSpotLight) && o.visible && o.intensity > 0) out.lamps++;
    });
    for (const [k, [x, z]] of Object.entries(views)) {
      P.set(x, 0, z);
      frames(60);
      let calls = 0,
        tris = 0;
      for (let i = 0; i < 2; i++) {
        frames(1, true);
        calls = Math.max(calls, r.info.render.calls);
        tris = Math.max(tris, r.info.render.triangles);
      }
      out.vues[k] = [calls, Math.round(tris / 1000)];
    }
    out.shaders = r.info.programs.length;
    return out;
  }, PERF_VIEWS);
  for (const [k, [calls, tris]] of Object.entries(perf.vues)) {
    errors.push(...perfOver(`dessins (${k})`, calls, PERF_VIEWS[k][2]));
    errors.push(...perfOver(`triangles k (${k})`, tris, PERF_VIEWS[k][3]));
  }
  errors.push(...perfOver('shaders', perf.shaders, PERF_BUDGET.shaders));
  errors.push(...perfOver('lampes permanentes visibles', perf.lamps, PERF_BUDGET.lamps));
  errors.push(...(await page.evaluate(() => window.__errs || [])));
  await page.close();
  return { perf, errors };
}
