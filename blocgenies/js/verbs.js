/* Bloc-Génies — jeux de conjugaison (verbes choisis par le parent) */
{
  const U = BG.u, B = BG.blocks, F = BG.fx, P = BG.prog, S = BG.store, G = BG.games, FR = BG.fr, C = BG.conj;
  const V = BG.verbs = {};

  V.games = {
    tour: { n: 'Tour des verbes', d: 'Écris les 6 formes du verbe et construis une tour', ic: 'O' },
    course: { n: 'Course des pronoms', d: '60 secondes : choisis vite la bonne forme', ic: 'R' },
    paires: { n: 'Pronoms en paires', d: 'Relie chaque pronom à sa forme', ic: 'J' }
  };
  const key = it => it.v + '|' + it.t;
  V.label = it => `${it.v} · ${(C.tenses[it.t] || it.t).toLowerCase()}`;
  // personnes utilisables (falloir / pleuvoir : seulement « il »)
  const persons = it => C.slots(it.t).filter(i => it.f[i]);
  V.pron = (it, i) => C.label(it.t, i, it.f[i]) || C.tenses[it.t];
  const full = (it, i) => C.full(it.t, i, it.f[i]);
  const askL = (it, i) => C.single(it.t) ? "" : C.askLabel(it.t, i);

  // ---------- maîtrise des verbes
  const mast = pid => { const m = U.clone(S.doc('mastery', pid) || { w: {} }); m.v = m.v || {}; return m; };
  V.score = (m, it) => (m && m.v && m.v[key(it)] && m.v[key(it)].s) || 0;
  const mark = (m, it, ok) => {
    const e = m.v[key(it)] || (m.v[key(it)] = { s: 0, n: 0, ok: 0, last: 0 });
    e.n++; if (ok) { e.ok++; e.s = Math.min(5, e.s + .34); } else e.s = Math.max(0, e.s - .7);
    e.last = Date.now();
  };
  const pickItems = (items, m, n) => {
    const out = []; const pool = items.slice();
    while (out.length < n) {
      if (!pool.length) pool.push(...items);
      const it = U.weighted(pool, x => (6 - V.score(m, x)) + 1);
      out.push(it); pool.splice(pool.indexOf(it), 1);
    }
    return out;
  };
  V.items = lists => { const seen = new Set(); const out = []; lists.forEach(l => (l.verbs || []).forEach(it => { if (it && it.v && Array.isArray(it.f) && !seen.has(key(it))) { seen.add(key(it)); out.push(it); } })); return out; };

  function makeRun(id, p) { return { mode: 'v-' + id, subject: 'fr', correct: 0, total: 0, combo: 0, maxCombo: 0, loot: {}, t0: Date.now(), m: mast(p.id) }; }
  function gain(R, sh, p, it, ok) {
    R.total++; mark(R.m, it, ok);
    if (ok) {
      R.correct++; R.combo++; R.maxCombo = Math.max(R.maxCombo, R.combo); sh.setScore(R.correct); sh.setCombo(R.combo); F.good(R.combo);
      if (R.combo % 3 === 0) { const c = P.loot(.4 + R.combo / 8, p.tool); R.loot[c] = (R.loot[c] || 0) + 1; }
      if (R.combo === 6 || R.combo === 12 || R.combo === 18) { F.float(sh.qcard, 'COMBO x' + R.combo + ' !', '#ffd21f'); F.levelUp(); }
    } else { R.combo = 0; sh.setCombo(0); F.bad(); F.shake(sh.qcard); (R.miss = R.miss || []).push(`${it.v} · ${(C.tenses[it.t] || it.t).toLowerCase()}`); }
  }
  function finish(R, sh, p, extra) {
    if (!sh.alive || R.finished) return; R.finished = true;
    R.ms = Date.now() - R.t0; R.win = R.total > 0 && R.correct / R.total >= .7;
    S.saveDoc('mastery', p.id, R.m);
    R.extra = extra || `${R.correct} bonne${R.correct > 1 ? 's' : ''} réponse${R.correct > 1 ? 's' : ''} sur ${R.total}`;
    setTimeout(() => { if (!sh.alive) return; sh.close(); BG.app.results(R, p); }, 600);
  }
  const head = it => it.group ? `<div class="vhead"><b>${U.esc(C.tenses[it.t].toUpperCase())}</b>` + '<span>Relie les paires</span></div>' : `<div class="vhead"><b>${U.esc(it.v.toUpperCase())}</b><span>${U.esc(C.tenses[it.t] || it.t)}</span></div>`;

  V.start = (id, p, lists) => {
    G.cleanup();
    const items = V.items(lists);
    if (!items.length) return;
    ({ tour, course, paires })[id](p, items);
  };

  // ---------- 1. Tour des verbes : 6 étages, un par pronom
  const TIERS = ['s', 'c', 'i', 'o', 'X', 'O'];
  function tour(p, items) {
    const R = makeRun('tour', p);
    const avg = items.reduce((n, it) => n + persons(it).length, 0) / items.length;
    const rounds = pickItems(items, R.m, avg >= 5 ? 3 : avg >= 3 ? 5 : 8);
    const sh = G.shell({ title: V.games.tour.n, onQuit: () => BG.app.go('francais') });
    let r = 0, perfect = 0;
    const startRound = () => {
      if (!sh.alive) return;
      if (r >= rounds.length) return finish(R, sh, p, `${perfect} tour${perfect > 1 ? 's' : ''} parfaite${perfect > 1 ? 's' : ''} sur ${rounds.length}`);
      const it = rounds[r]; const ps = persons(it);
      const order = V.score(R.m, it) >= 3 || rounds.slice(0, r).some(x => key(x) === key(it)) ? U.shuffle(ps.slice()) : ps.slice();
      let k = 0, errs = 0;
      sh.scene.innerHTML = `<div class="vtour"><div class="vhero">${B.avatarSVG(p.avatar, p.tool, 'avatar')}</div>
        <div class="tower">${ps.slice().reverse().map(i => `<div class="floor" data-i="${i}"><span>${U.esc(C.single(it.t) ? '?' : V.pron(it, i))}</span></div>`).join('')}</div>
        <div class="vround">Tour ${r + 1} / ${rounds.length}</div></div>`;
      const ask = () => {
        if (!sh.alive) return;
        sh.hideFeed(); sh.qcard.classList.remove('ok', 'ko');
        if (k >= order.length) return endRound();
        const i = order[k];
        U.$$('.floor', sh.scene).forEach(f => f.classList.toggle('cur', +f.dataset.i === i));
        sh.qtext.innerHTML = `${head(it)}<div class="vq"><span class="vpron">${U.esc(askL(it, i))}</span><span class="vblank">?</span></div>`;
        sh.help.innerHTML = `<button class="hint">💡 Indice</button>`;
        U.$('.hint', sh.help).onclick = () => { sh.help.innerHTML = `<span class="peek">Commence par « ${U.esc(it.f[i].slice(0, Math.max(2, Math.ceil(it.f[i].length / 3))))}… »</span>`; R.hinted = true; };
        FR.textInput(sh.answer, v => {
          const ok = C.check(v, it.f[i]);
          gain(R, sh, p, it, ok);
          const fl = U.$(`.floor[data-i="${i}"]`, sh.scene);
          fl.classList.remove('cur'); fl.classList.add('built', ok ? 'ok' : 'ko');
          fl.style.backgroundImage = `url(${B.texURL(ok ? TIERS[Math.min(5, Math.floor(R.combo / 2))] : 'n')})`;
          fl.innerHTML = `<span>${U.esc(full(it, i))}</span>`;
          if (ok) { sh.qcard.classList.add('ok'); F.shatter(fl, 'o', 6); F.pop(); }
          else { errs++; sh.qcard.classList.add('ko'); sh.showFeed(`La bonne réponse : <b class="sol">${U.esc(full(it, i))}</b>`, false); }
          k++; setTimeout(ask, ok ? 650 : 2300);
        }, 'Écris le verbe…');
      };
      const endRound = () => {
        const tw = U.$('.tower', sh.scene);
        if (!errs) {
          perfect++; tw.classList.add('perfect'); F.win(); F.confetti(60);
          F.float(tw, 'TOUR PARFAITE !', '#ffd21f');
          const c = P.loot(1.2 + r * .3, p.tool); R.loot[c] = (R.loot[c] || 0) + 2;
        } else { F.float(tw, errs === 1 ? 'Presque parfaite !' : 'Tour terminée !', '#fff'); F.coin(); }
        sh.answer.innerHTML = ''; sh.help.innerHTML = '';
        sh.qtext.innerHTML = `${head(it)}<div class="vrecap">${ps.map(i => `<div>${U.esc(full(it, i))}</div>`).join('')}</div>`;
        r++; setTimeout(startRound, errs ? 3200 : 2600);
      };
      ask();
    };
    startRound();
  }

  // ---------- 2. Course des pronoms : 60 s de choix rapides
  function course(p, items) {
    const R = makeRun('course', p);
    const sh = G.shell({ title: V.games.course.n, onQuit: () => BG.app.go('francais') });
    R.best = (p.records && p.records.vcourse) || 0; const goal = Math.max(R.best + 4, 15);
    sh.scene.innerHTML = `<div class="sprint"><div class="track"><div class="rails"></div>
      ${R.best ? `<div class="flag" style="left:${Math.min(92, R.best / goal * 88 + 4)}%"><span>Record ${R.best}</span></div>` : ''}
      <div class="cart" style="left:4%">${B.avatarSVG(p.avatar, 0, 'avatar small')}<div class="cartbox"></div></div></div>
      <div class="big"><b class="sec">60</b><small>secondes</small></div></div>`;
    let tEnd = Infinity, over = false;
    const iv = setInterval(() => {
      if (tEnd === Infinity || over) return;
      const left = Math.max(0, tEnd - Date.now()); sh.setGameTimer(left / 60000);
      const sec = U.$('.sec', sh.scene); if (sec) sec.textContent = Math.ceil(left / 1000);
      if (left <= 10000 && Math.ceil(left / 1000) !== R.lastS) { R.lastS = Math.ceil(left / 1000); F.tick(); }
      if (left <= 0) { over = true; done(); }
    }, 100);
    G.onCleanup(() => clearInterval(iv));
    const done = () => {
      p.records = p.records || {}; const rec = R.correct > R.best;
      p.records.vcourse = Math.max(R.best, R.correct);
      finish(R, sh, p, rec ? `Nouveau record : ${R.correct} !` : `Record à battre : ${R.best}`);
    };
    const choicesFor = (it, i) => {
      const ans = it.f[i]; const set = new Set([ans]);
      U.shuffle(persons(it).map(j => it.f[j])).forEach(f => { if (set.size < 4) set.add(f); });
      if (set.size < 4) Object.keys(C.tenses).filter(t => t !== it.t).forEach(t => { const o = C.conjugate(it.v, t); if (o && o[i] && set.size < 4) set.add(o[i]); });
      if (set.size < 4) FR.misspell(ans.split(' ').pop()).forEach(m => { if (set.size < 4) set.add(ans.replace(/\S+$/, m)); });
      return U.shuffle([...set]);
    };
    let last = '';
    const next = () => {
      if (!sh.alive || over) return;
      sh.hideFeed(); sh.qcard.classList.remove('ok', 'ko');
      let it, i, n = 0;
      do { it = U.weighted(items, x => 6 - V.score(R.m, x) + 1); i = U.pick(persons(it)); n++; } while (key(it) + i === last && n < 10);
      last = key(it) + i;
      sh.qtext.innerHTML = `${head(it)}<div class="vq"><span class="vpron">${U.esc(askL(it, i))}</span><span class="vblank">?</span></div>`;
      const ch = G.choices(sh.answer, choicesFor(it, i), (val, el) => {
        if (over) return;
        const ok = val === it.f[i];
        gain(R, sh, p, it, ok);
        ch.mark(val, ok);
        if (ok) {
          sh.qcard.classList.add('ok');
          const cart = U.$('.cart', sh.scene); cart.style.left = Math.min(92, 4 + R.correct / goal * 88) + '%';
          if (R.correct === R.best + 1 && R.best) { F.float(cart, 'Nouveau record !', '#ffd21f'); F.win(); }
          setTimeout(next, 250);
        } else { ch.reveal(it.f[i]); sh.qcard.classList.add('ko'); sh.showFeed(`<b class="sol">${U.esc(full(it, i))}</b>`, false); setTimeout(next, 1300); }
      });
    };
    // décompte avant le départ
    let c = 3; sh.qtext.innerHTML = `<div class="countd small">Prêt ? ${c}</div>`; sh.answer.innerHTML = '';
    const cd = setInterval(() => {
      c--; F.tick();
      if (c > 0) { sh.qtext.innerHTML = `<div class="countd small">Prêt ? ${c}</div>`; return; }
      clearInterval(cd); F.win(); tEnd = Date.now() + 60000; next();
    }, 800);
    G.onCleanup(() => clearInterval(cd));
  }

  // ---------- 3. Pronoms en paires : relier pronom ↔ forme
  function paires(p, items) {
    const R = makeRun('paires', p);
    const singles = items.filter(it => C.single(it.t));
    items = items.filter(it => persons(it).length >= 3);
    // les participes sont regroupés en tableaux « infinitif ↔ participe »
    for (const t of ['ppresent', 'ppasse']) {
      const grp = U.shuffle(singles.filter(it => it.t === t));
      for (let k = 0; k + 1 < grp.length; k += 4) { const part = grp.slice(k, k + 4); items.push({ v: part.map(x => x.v).join(', '), t, group: part, f: part.map(x => x.f[0]) }); }
    }
    if (!items.length) { BG.app.toast('Ce jeu demande au moins un temps à plusieurs formes ou 2 participes.'); return BG.app.go('francais'); }
    const boards = pickItems(items, R.m, Math.min(3, Math.max(2, items.length)));
    const sh = G.shell({ title: V.games.paires.n, onQuit: () => BG.app.go('francais') });
    sh.scene.innerHTML = `<div class="frscene"><div class="miner">${B.avatarSVG(p.avatar, p.tool)}</div><div class="wprog">${boards.map(() => `<i style="background-image:url(${B.texURL('s')})"></i>`).join('')}</div></div>`;
    let b = 0, errsTot = 0;
    const board = () => {
      if (!sh.alive) return;
      if (b >= boards.length) return finish(R, sh, p, errsTot ? `${errsTot} erreur${errsTot > 1 ? 's' : ''} sur ${boards.length} tableaux` : 'Aucune erreur, bravo !');
      const it = boards[b]; const ps = it.group ? it.group.map((_, i) => i) : persons(it);
      const left = ps.map(i => ({ i, t: it.group ? it.group[i].v : V.pron(it, i) }));
      const right = U.shuffle(ps.map(i => ({ i, t: it.f[i] })));
      let sel = null, matched = 0, errs = 0;
      sh.hideFeed(); sh.qcard.classList.remove('ok', 'ko'); sh.help.innerHTML = '';
      sh.qtext.innerHTML = `${head(it)}<div class="muted small">${it.group ? 'Touche un verbe, puis son participe.' : 'Touche un pronom, puis sa forme.'}</div>`;
      sh.answer.innerHTML = `<div class="pairs"><div class="pcol">${left.map((x, k) => `<button class="pbtn pl" data-k="${k}" style="--tex:url(${B.texURL('p')})"><span>${U.esc(x.t)}</span></button>`).join('')}</div>
        <div class="pcol">${right.map((x, k) => `<button class="pbtn pr" data-k="${k}" style="--tex:url(${B.texURL('s')})"><span>${U.esc(x.t)}</span></button>`).join('')}</div></div>`;
      U.$$('.pl', sh.answer).forEach(btn => btn.onclick = () => { if (btn.disabled) return; F.click(); U.$$('.pl', sh.answer).forEach(x => x.classList.remove('sel')); btn.classList.add('sel'); sel = left[+btn.dataset.k]; });
      U.$$('.pr', sh.answer).forEach(btn => btn.onclick = () => {
        if (btn.disabled) return;
        if (!sel) { F.shake(U.$('.pcol', sh.answer)); return; }
        const x = right[+btn.dataset.k];
        const ok = x.t === it.f[sel.i]; // « aime » va avec je ET il/elle
        gain(R, sh, p, it.group ? it.group[sel.i] : it, ok);
        if (ok) {
          const lb = U.$$('.pl', sh.answer).find(e => left[+e.dataset.k] === sel);
          [lb, btn].forEach(e => { e.disabled = true; e.classList.remove('sel'); e.classList.add('done'); e.style.setProperty('--tex', `url(${B.texURL('o')})`); });
          F.shatter(btn, 'o', 6); sel = null; matched++;
          if (matched === ps.length) {
            const pr = U.$$('.wprog i', sh.scene)[b]; if (pr) { pr.style.backgroundImage = `url(${B.texURL(errs ? 'o' : 'X')})`; pr.classList.add('done'); }
            if (!errs) { F.float(sh.qcard, 'Parfait !', '#ffd21f'); const c = P.loot(1 + b * .3, p.tool); R.loot[c] = (R.loot[c] || 0) + 1; }
            F.win(); errsTot += errs; b++;
            sh.qtext.innerHTML = `${head(it)}<div class="vrecap">${ps.map(i => `<div>${U.esc(it.group ? it.group[i].v + ' → ' + it.f[i] : full(it, i))}</div>`).join('')}</div>`;
            sh.answer.innerHTML = '';
            setTimeout(board, 2400);
          }
        } else { errs++; btn.classList.add('bad'); setTimeout(() => btn.classList.remove('bad'), 400); }
      });
    };
    board();
  }
}
