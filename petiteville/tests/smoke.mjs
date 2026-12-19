#!/usr/bin/env node
// Test de fumée : build Vite, démarre `vite preview`, joue le scénario du harnais (démarrage, marche,
// les ~485 actions du jeu), capture /tmp/pv_smoke.png et liste les erreurs JS.
// Usage : npm run smoke            (option : --url http://... pour tester un serveur déjà lancé,
//                                   --json fichier.json pour sauver le journal et le comparer à une autre version)
// Requiert Playwright avec Chromium (déjà présent dans l'environnement Claude Code ; sinon `npm i -D playwright`).
import { spawn, execSync } from 'node:child_process';
import fs from 'node:fs';
import { launch, run } from './harness.mjs';

const arg = k => {
  const i = process.argv.indexOf(k);
  return i > 0 ? process.argv[i + 1] : null;
};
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
  const r = await run(b, url, { shot: '/tmp/pv_smoke.png' });
  if (arg('--json')) fs.writeFileSync(arg('--json'), JSON.stringify({ log: r.log, errors: r.errors }, null, 1));
  console.log(`Étapes testées : ${r.log.length} (démarrage, marche, carte, chaque action du jeu)`);
  console.log('Capture : /tmp/pv_smoke.png');
  console.log('Durées (ms) :', JSON.stringify(r.timings));
  console.log('Erreurs JS :', r.errors.length ? '\n' + r.errors.join('\n---\n') : 'aucune');
  process.exitCode = r.errors.length || !r.log.length ? 1 : 0;
} finally {
  await b.close();
  if (srv)
    try {
      process.kill(-srv.pid);
    } catch {}
}
