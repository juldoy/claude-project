#!/usr/bin/env node
// Test de fumée : build Vite, démarre `vite preview`, joue le scénario du harnais (démarrage, marche,
// chacune des actions du jeu), capture /tmp/pv_smoke.png et liste les erreurs JS.
// Usage : npm run smoke
//   --url http://...   tester un serveur déjà lancé (sans build)
//   --json f.json      sauver le journal pour le comparer à une autre version (mêmes options de part et d'autre)
//   --grep texte       seulement les actions dont l'étiquette ou le bâtiment contient « texte » (vérif rapide)
//   --shards n         nombre de pages en parallèle (défaut : cœurs − 1, max 3 ; 1 = une seule page, ordre d'origine)
// Requiert Playwright avec Chromium (déjà présent dans l'environnement Claude Code ; en CI : Chrome du runner).
import { spawn, execSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import { launch, perfViews, run } from './harness.mjs';

const arg = k => {
  const i = process.argv.indexOf(k);
  return i > 0 ? process.argv[i + 1] : null;
};
const grep = arg('--grep');
const shards = grep ? 1 : Math.max(1, +arg('--shards') || Math.min(3, os.cpus().length - 1));
let url = arg('--url'),
  srv = null;
if (!url) {
  execSync('npx vite build', { stdio: 'inherit' });
  srv = spawn('npx', ['vite', 'preview', '--host', '127.0.0.1', '--port', '4317', '--strictPort'], {
    stdio: 'ignore',
    detached: true,
  });
  url = 'http://127.0.0.1:4317/claude-project/petiteville/';
  for (let i = 0; i < 150; i++) {
    try {
      if ((await fetch(url)).ok) break;
    } catch {}
    await new Promise(r => setTimeout(r, 200));
  }
}
const b = await launch();
try {
  // tranche 0 : démarrage, marche, capture, carte + 1re tranche des actions ; les autres en parallèle
  // budgets de performance (dessins, triangles, shaders, lampes) dans une page à part, sauf avec --grep (vérif rapide)
  const [pv, ...rs] = await Promise.all([
    grep ? null : perfViews(b, url),
    ...Array.from({ length: shards }, (_, k) =>
      run(b, url, { shot: k ? null : '/tmp/pv_smoke.png', part: [k, shards], intro: !k, grep, full: !!arg('--json') }),
    ),
  ]);
  const log = rs.flatMap(r => r.log),
    errors = rs.flatMap(r => r.errors).concat(pv ? pv.errors : []);
  if (arg('--json')) fs.writeFileSync(arg('--json'), JSON.stringify({ log, errors }, null, 1));
  console.log(`Étapes testées : ${log.length} (démarrage, marche, carte, actions${grep ? ` « ${grep} »` : ''})`);
  console.log(`Pages en parallèle : ${shards}`);
  console.log('Capture : /tmp/pv_smoke.png');
  rs.forEach((r, k) => console.log(`Durées tranche ${k} (ms) :`, JSON.stringify(r.timings)));
  if (pv) console.log('Performance (dessins, triangles k par lieu) :', JSON.stringify(pv.perf));
  console.log('Erreurs JS :', errors.length ? '\n' + errors.join('\n---\n') : 'aucune');
  process.exitCode = errors.length || !log.length ? 1 : 0;
} finally {
  await b.close();
  if (srv)
    try {
      process.kill(-srv.pid);
    } catch {}
}
