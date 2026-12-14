/* Bloc-Génies — moteur de jeux de maths + éléments communs (HUD, clavier, choix) */
{
  const U = BG.u, B = BG.blocks, F = BG.fx, M = BG.math, P = BG.prog, S = BG.store;
  const G = BG.games = {};
  let cleanups = [];
  G.cleanup = () => { if (G.current) G.current.alive = false; cleanups.forEach(f => { try { f(); } catch (e) {} }); cleanups = []; };
  G.onCleanup = f => cleanups.push(f);
  G.key = fn => { const h = e => { if (e.target && /input|textarea/i.test(e.target.tagName) && !e.target.dataset.game) return; fn(e); }; addEventListener('keydown', h); G.onCleanup(() => removeEventListener('keydown', h)); };

  // pendant une partie, la page derrière est inerte : le bouton cliqué pour lancer le jeu garde sinon le focus,
  // et la touche Entrée le « reclique », ce qui relançait la partie (et remettait les cœurs à 3)
  const syncInert = () => {
    const g = U.$('#game'), v = U.$('#view'); if (!g || !v) return;
    v.inert = !g.hidden;
    if (!g.hidden && document.activeElement && v.contains(document.activeElement)) document.activeElement.blur();
  };
  const gEl = U.$('#game'); if (gEl) new MutationObserver(syncInert).observe(gEl, { attributes: true, attributeFilter: ['hidden'] });

  // ---------- coque de jeu
  G.shell = ({ title, lives = 0, onQuit }) => {
    G.cleanup();
    const root = U.$('#game');
    root.innerHTML = `
      <header class="hud">
        <button class="hbtn quit" aria-label="Quitter">✕</button>
        <div class="htitle">${U.esc(title)}</div>
        <div class="hlives"></div>
        <div class="hcombo" hidden></div>
        <div class="hscore"><span class="v">0</span>${B.icons.star}</div>
      </header>
      <div class="gtimer" hidden><i></i></div>
      <div class="scene"></div>
      <div class="qcard"><div class="qtext"></div><div class="qtbar" hidden><i></i></div><div class="qhelp"></div><div class="qfeed" hidden></div></div>
      <div class="answer"></div>`;
    root.hidden = false; document.body.classList.add('ingame');
    const sh = {
      alive: true, root, scene: U.$('.scene', root), qcard: U.$('.qcard', root), qtext: U.$('.qtext', root), help: U.$('.qhelp', root),
      feed: U.$('.qfeed', root), answer: U.$('.answer', root), score: U.$('.hscore .v', root),
      setLives(n, max = lives) {
        const el = U.$('.hlives', root); if (!max) { el.innerHTML = ''; return; }
        el.innerHTML = Array.from({ length: max }, (_, i) => i < n ? B.icons.heart : B.icons.heartEmpty).join('');
      },
      setCombo(n) {
        const el = U.$('.hcombo', root);
        if (n < 3) { el.hidden = true; return; }
        el.hidden = false; el.innerHTML = `${B.icons.fire}<b>x${n}</b>`;
        el.classList.remove('bump'); void el.offsetWidth; el.classList.add('bump');
        el.classList.toggle('hot', n >= 10);
      },
      setScore(v) { sh.score.textContent = v; },
      setGameTimer(frac, label) { const t = U.$('.gtimer', root); t.hidden = false; U.$('i', t).style.width = (frac * 100) + '%'; t.classList.toggle('low', frac < .2); t.dataset.l = label || ''; },
      setQTimer(frac) { const t = U.$('.qtbar', root); if (frac === null) { t.hidden = true; return; } t.hidden = false; U.$('i', t).style.width = (frac * 100) + '%'; t.classList.toggle('low', frac < .3); },
      showFeed(html, ok) { sh.feed.innerHTML = html; sh.feed.className = 'qfeed ' + (ok ? 'ok' : 'ko'); sh.feed.hidden = false; },
      hideFeed() { sh.feed.hidden = true; },
      close() { sh.alive = false; G.cleanup(); BG.fr && BG.fr.stop && BG.fr.stop(); root.hidden = true; root.innerHTML = ''; document.body.classList.remove('ingame'); }
    };
    G.current = sh;
    sh.setLives(lives, lives);
    U.$('.quit', root).onclick = async () => {
      F.click();
      if (await BG.app.confirm('Quitter la partie ?', 'Le butin de cette partie sera perdu.', 'Quitter', 'Continuer')) { sh.close(); onQuit && onQuit(); }
    };
    return sh;
  };

  // ---------- clavier numérique
  G.keypad = (box, { rem = false, onSubmit }) => {
    box.innerHTML = `
      <div class="kdisp ${rem ? 'rem' : ''}">
        <div class="kfield on" data-f="q"><small>${rem ? 'quotient' : ''}</small><span></span></div>
        ${rem ? '<div class="kfield" data-f="r"><small>reste</small><span></span></div>' : ''}
      </div>
      <div class="keys">${[7, 8, 9, 4, 5, 6, 1, 2, 3].map(n => `<button class="key" data-k="${n}">${n}</button>`).join('')}
        <button class="key del" data-k="del" aria-label="Effacer">⌫</button><button class="key" data-k="0">0</button><button class="key ok" data-k="ok" aria-label="Valider">✔</button></div>`;
    const val = { q: '', r: '' }; let f = 'q'; let locked = false;
    const draw = () => {
      U.$$('.kfield', box).forEach(el => { el.classList.toggle('on', el.dataset.f === f); U.$('span', el).textContent = val[el.dataset.f] || (el.dataset.f === f ? '' : '·'); });
    };
    const press = k => {
      if (locked) return;
      F.click();
      if (k === 'del') { val[f] = val[f].slice(0, -1); }
      else if (k === 'ok') {
        if (!val[f]) return;
        if (rem && f === 'q') { f = 'r'; draw(); return; }
        locked = true; onSubmit(rem ? { q: val.q, r: val.r } : val.q); return;
      } else if (val[f].length < 4) { val[f] = (val[f] === '0' ? '' : val[f]) + k; }
      draw();
    };
    U.$$('.key', box).forEach(b => b.onpointerdown = e => { e.preventDefault(); b.classList.add('down'); setTimeout(() => b.classList.remove('down'), 120); press(b.dataset.k); });
    U.$$('.kfield', box).forEach(el => el.onclick = () => { f = el.dataset.f; draw(); });
    G.key(e => {
      if (/^[0-9]$/.test(e.key)) press(e.key);
      else if (e.key === 'Backspace') press('del');
      else if (e.key === 'Enter') { e.preventDefault(); press('ok'); }
      else if (rem && (e.key === 'Tab' || e.key === 'ArrowRight' || e.key === 'ArrowLeft')) { e.preventDefault(); f = f === 'q' ? 'r' : 'q'; draw(); }
    });
    draw();
    return { unlock() { locked = false; } };
  };

  // ---------- choix multiples
  const CHOICE_BLOCKS = ['g', 'o', 'j', 'r', 'x', 'i'];
  G.choices = (box, choices, onPick) => {
    box.innerHTML = `<div class="choices ${choices.length === 2 ? 'two' : ''}">${choices.map((c, i) => `<button class="choice" data-i="${i}" style="--tex:url(${B.texURL(CHOICE_BLOCKS[i % CHOICE_BLOCKS.length])})"><span>${U.esc(c)}</span></button>`).join('')}</div>`;
    let done = false;
    const pick = i => { if (done) return; done = true; const b = U.$$('.choice', box)[i]; onPick(choices[i], b); };
    U.$$('.choice', box).forEach(b => b.onclick = () => pick(+b.dataset.i));
    G.key(e => { const n = +e.key; if (n >= 1 && n <= choices.length) pick(n - 1); });
    return { mark(val, ok) { U.$$('.choice', box).forEach((b, i) => { if (String(choices[i]) === String(val)) b.classList.add(ok ? 'right' : 'wrong'); }); }, reveal(ans) { U.$$('.choice', box).forEach((b, i) => { if (String(choices[i]) === String(ans)) b.classList.add('right'); }); } };
  };

  // ---------- sélection multiple (facteurs) : blocs de minerai à casser
  G.multi = (box, q, { onTap, onDone }) => {
    box.innerHTML = `<div class="ores">${q.cands.map(v => `<button class="ore" data-v="${v}" style="--tex:url(${B.texURL(U.pick(['s', 'c', 's']))})"><span>${v}</span></button>`).join('')}</div>`;
    const need = new Set(q.ans); let wrong = 0, done = false;
    U.$$('.ore', box).forEach(b => b.onclick = () => {
      if (done || b.disabled) return;
      const v = +b.dataset.v; b.disabled = true;
      if (need.has(v)) {
        need.delete(v); b.classList.add('mined'); F.breakBlock(); F.shatter(b, U.pick(['o', 'x', 'j', 'r', 'i']), 8); onTap && onTap(true, b);
        if (!need.size) { done = true; onDone(wrong === 0, wrong); }
      } else { wrong++; b.classList.add('bad'); F.bad(); F.shake(b); onTap && onTap(false, b); }
    });
    return { reveal() { U.$$('.ore', box).forEach(b => { if (need.has(+b.dataset.v)) b.classList.add('hint'); }); } };
  };

  // aide visuelle : groupes de points
  G.dots = (a, b) => {
    if (!(a > 0 && b > 0 && a <= 12 && b <= 12)) return '';
    return `<div class="dots" style="--c:${b}">${Array.from({ length: a }, () => `<div class="drow">${'<i></i>'.repeat(b)}</div>`).join('')}</div><div class="dotcap">${a} rangées de ${b}</div>`;
  };

  // ---------- modes de maths
  const MODES = {};
  G.mathModes = MODES;

  MODES.mine = {
    n: 'Minage', d: 'Casse des blocs, trouve des minerais rares en descendant', ic: 'o', lives: 0,
    setup(R, sh, p) {
      R.depth = 0; R.maxQ = R.settings.count;
      sh.scene.innerHTML = `<div class="mine"><div class="miner">${B.avatarSVG(p.avatar, Math.max(1, p.tool))}</div>
        <div class="bigwrap"><div class="bigblock"><div class="crack"></div></div><div class="bname"></div></div>
        <div class="depth"><small>Profondeur</small><b>0 m</b></div></div><div class="tray"></div>`;
      this.roll(R, p); this.draw(R, sh);
    },
    roll(R, p) { R.blk = P.loot(R.depth / 12 + R.combo / 12, p.tool); R.hits = 1 + Math.floor((B.list[R.blk].r) / 2); R.hp = R.hits; },
    draw(R, sh) {
      const bb = U.$('.bigblock', sh.scene); bb.style.backgroundImage = `url(${B.texURL(R.blk)})`;
      const r = B.list[R.blk].r; U.$('.bname', sh.scene).innerHTML = `<span style="color:${B.rarityColor[r]}">${U.esc(B.list[R.blk].n)}</span>${R.hits > 1 ? ` · ${R.hp} coup${R.hp > 1 ? 's' : ''}` : ''}`;
      U.$('.crack', sh.scene).dataset.s = R.hits > 1 ? (R.hits - R.hp) : 0;
      U.$('.depth b', sh.scene).textContent = R.depth + ' m';
      bb.classList.remove('drop'); void bb.offsetWidth; bb.classList.add('drop');
    },
    good(R, sh, p) {
      const miner = U.$('.miner', sh.scene); miner.classList.remove('swing'); void miner.offsetWidth; miner.classList.add('swing');
      R.hp--;
      const bb = U.$('.bigblock', sh.scene);
      if (R.hp > 0) { F.hit(); U.$('.crack', sh.scene).dataset.s = R.hits - R.hp; F.shake(bb); this.draw2(R, sh); return; }
      F.breakBlock(); F.shatter(bb, R.blk, 18);
      R.loot[R.blk] = (R.loot[R.blk] || 0) + 1; R.depth++;
      const tray = U.$('.tray', sh.scene);
      tray.insertAdjacentHTML('afterbegin', B.img(R.blk, 'blk btin'));
      if (tray.children.length > 14) tray.lastElementChild.remove();
      if (B.list[R.blk].r >= 2) F.float(bb, B.rarityName[B.list[R.blk].r] + ' !', B.rarityColor[B.list[R.blk].r]);
      this.roll(R, p); setTimeout(() => this.draw(R, sh), 180);
    },
    draw2(R, sh) { const r = B.list[R.blk].r; U.$('.bname', sh.scene).innerHTML = `<span style="color:${B.rarityColor[r]}">${U.esc(B.list[R.blk].n)}</span> · ${R.hp} coup${R.hp > 1 ? 's' : ''}`; },
    bad(R, sh) { F.shake(U.$('.bigblock', sh.scene)); },
    over: R => R.total >= R.maxQ,
    end(R, p) { R.win = true; p.records.mineDepth = Math.max(p.records.mineDepth || 0, R.depth); R.extra = `Profondeur atteinte : ${R.depth} m`; }
  };

  MODES.sprint = {
    n: 'Sprint 60 s', d: 'Course contre la montre : le plus de bonnes réponses en 60 secondes', ic: 'v', lives: 0,
    setup(R, sh, p) {
      R.time = 60000; R.tEnd = Infinity; R.best = p.records.sprint || 0;
      const goal = Math.max(R.best + 5, 20); R.goal = goal;
      sh.scene.innerHTML = `<div class="sprint"><div class="track"><div class="rails"></div>
        ${R.best ? `<div class="flag" style="left:${R.best / goal * 88 + 4}%"><span>Record ${R.best}</span></div>` : ''}
        <div class="cart" style="left:4%">${B.avatarSVG(p.avatar, 0, 'avatar small')}<div class="cartbox"></div></div></div>
        <div class="big"><b class="sec">60</b><small>secondes</small></div></div>`;
      // écran d'explication + décompte avant de partir le chrono
      const intro = document.createElement('div'); intro.className = 'sprintintro';
      intro.innerHTML = `<div class="panel center"><h2>🏁 Sprint 60 secondes</h2>
        <p>Réponds au <b>plus de questions possible</b> avant la fin du chrono.</p>
        <p>Chaque bonne réponse fait <b>avancer ton wagon</b>. Toutes les 5 bonnes réponses, tu gagnes un bloc.</p>
        <p>Pas de vies à perdre : une erreur te fait seulement perdre un peu de temps.</p>
        <p>${R.best ? `Ton record : <b>${R.best}</b>. Dépasse le drapeau pour le battre !` : 'Ta première course va créer ton record.'}</p>
        <div class="mact"><button class="btn ghost" data-back>Retour</button><button class="btn big" data-go>C’est parti !</button></div></div>`;
      document.body.appendChild(intro);
      G.onCleanup(() => intro.remove());
      U.$('[data-back]', intro).onclick = () => { F.click(); sh.close(); };
      U.$('[data-go]', intro).onclick = () => {
        F.click(); let n = 3;
        const pan = U.$('.panel', intro); pan.innerHTML = `<div class="countd">${n}</div>`; F.tick();
        const cd = setInterval(() => {
          n--;
          if (n > 0) { pan.innerHTML = `<div class="countd">${n}</div>`; F.tick(); return; }
          clearInterval(cd); intro.remove(); F.win(); R.tEnd = Date.now() + R.time;
          const inp = document.querySelector('.ansbox, input'); inp && inp.focus && inp.focus();
        }, 800);
        G.onCleanup(() => clearInterval(cd));
      };
      const iv = setInterval(() => {
        if (R.tEnd === Infinity) return;
        const left = Math.max(0, R.tEnd - Date.now());
        sh.setGameTimer(left / R.time);
        const sec = U.$('.sec', sh.scene); if (sec) sec.textContent = Math.ceil(left / 1000);
        if (left <= 10000 && left > 0 && Math.ceil(left / 1000) !== R.lastS) { R.lastS = Math.ceil(left / 1000); F.tick(); }
        if (left <= 0) { clearInterval(iv); R.timeUp = true; R.forceEnd && R.forceEnd(); }
      }, 100);
      G.onCleanup(() => clearInterval(iv));
    },
    good(R, sh, p) {
      const cart = U.$('.cart', sh.scene);
      cart.style.left = Math.min(92, 4 + R.correct / R.goal * 88) + '%';
      if (R.correct % 5 === 0) { const c = P.loot(R.correct / 10, p.tool); R.loot[c] = (R.loot[c] || 0) + 1; F.float(cart, '+ ' + B.list[c].n, B.rarityColor[B.list[c].r]); F.coin(); }
      if (R.correct === R.best + 1 && R.best > 0) { F.float(cart, 'Nouveau record !', '#ffd21f'); F.win(); }
    },
    bad() {},
    over: R => R.timeUp,
    end(R, p) { R.win = R.correct > (p.records.sprint || 0); if (R.win) R.extra = `Nouveau record : ${R.correct} !`; else R.extra = `Record à battre : ${p.records.sprint}`; p.records.sprint = Math.max(p.records.sprint || 0, R.correct); }
  };

  MODES.boss = {
    n: 'Combat de golem', d: 'Réponds avant que le golem t’atteigne ! Chaque bonne réponse le frappe et le repousse.', ic: 'n', lives: 3,
    setup(R, sh, p) {
      R.lvl = p.records.bossLvl || 0; const gc = B.golemColors[R.lvl % B.golemColors.length];
      R.hits = U.clamp(Math.round(R.settings.count * .6), 6, 18) + Math.floor(R.lvl / 2);
      R.maxHp = R.hits * 10; R.bhp = R.maxHp; R.charge = 0; R.angry = false;
      R.period = Math.max(4000, 6000 - R.lvl * 250); // temps pour répondre avant que le golem frappe
      sh.scene.innerHTML = `<div class="boss"><div class="bossname">${U.esc(gc.n)} · niv. ${R.lvl + 1}</div>
        <div class="hpbar"><i style="width:100%"></i><span>${R.bhp}/${R.maxHp}</span></div>
        <div class="gcharge"><i></i><span>⚡ Attaque du golem</span></div>
        <div class="bstat">Encore <b>${R.hits}</b> coups pour le vaincre !</div>
        <div class="arena"><div class="bhero">${B.avatarSVG(p.avatar, Math.max(1, p.tool))}</div>
          <div class="gmove"><div class="gol">${B.golemSVG(R.lvl)}<div class="crack"></div></div></div></div></div>`;
      const intro = U.$('.gol', sh.scene); intro.classList.add('enter');
      setTimeout(() => F.float(intro, 'Il arrive ! Réponds vite !', '#ffd21f'), 500);
      let last = Date.now();
      const iv = setInterval(() => {
        const now = Date.now(), dt = now - last; last = now;
        if (!sh.alive || R.bhp <= 0 || R.lives <= 0) return;
        R.charge += dt / (R.period * (R.angry ? .75 : 1));
        const bar = U.$('.gcharge', sh.scene); if (!bar) return;
        U.$('i', bar).style.width = Math.min(100, R.charge * 100) + '%';
        bar.classList.toggle('danger', R.charge > .65);
        // le golem avance vers le héros pendant qu'il charge
        // distance réelle entre le golem (position de départ) et le héros : le coup tombe pile au contact
        const mv = U.$('.gmove', sh.scene), hr = U.$('.bhero', sh.scene);
        // offsetLeft ignore les transformations : position de départ fiable
        const sv = U.$('svg', hr) || hr;
        const dist = Math.max(0, mv.offsetLeft - (hr.offsetLeft + sv.getBoundingClientRect().width) - 2);
        R.tx = -Math.min(1, R.charge) * dist; mv.style.transform = `translateX(${R.tx.toFixed(1)}px)`;
        mv.classList.toggle('charging', R.charge > .65);
        if (R.charge > .65 && !R.warned) { R.warned = true; F.tick(); }
        if (R.charge >= 1) MODES.boss.smash(R, sh, 'Aïe ! −1 ❤');
      }, 100);
      G.onCleanup(() => clearInterval(iv));
    },
    smash(R, sh, msg) {
      R.charge = 0; R.warned = false; R.tx = 0; const mv0 = U.$('.gmove', sh.scene); if (mv0) mv0.style.transform = '';
      const fl = document.createElement('div'); fl.className = 'hurtflash'; sh.root.appendChild(fl); setTimeout(() => fl.remove(), 500);
      const g = U.$('.gol', sh.scene), hero = U.$('.bhero', sh.scene);
      g.classList.remove('smash'); void g.offsetWidth; g.classList.add('smash');
      hero.classList.remove('ouch'); void hero.offsetWidth; hero.classList.add('ouch');
      R.lives--; sh.setLives(R.lives, 3); F.shake(sh.root); F.vibrate(150); F.bad();
      F.float(hero, msg, '#ff6b6b');
      if (R.lives <= 0) R.forceEnd && R.forceEnd();
    },
    good(R, sh, p) {
      const sup = R.combo > 0 && R.combo % 5 === 0;
      const dmg = sup ? 30 : U.rand(9, 12);
      R.bhp = Math.max(0, R.bhp - dmg);
      R.charge = 0; R.warned = false; // une bonne réponse repousse le golem
      const g = U.$('.gol', sh.scene), hero = U.$('.bhero', sh.scene);
      hero.classList.remove('attack'); void hero.offsetWidth; hero.classList.add('attack');
      setTimeout(() => {
        if (!sh.alive) return;
        g.classList.remove('hurt'); void g.offsetWidth; g.classList.add('hurt');
        const sl = document.createElement('div'); sl.className = 'slash' + (sup ? ' super' : ''); g.appendChild(sl); setTimeout(() => sl.remove(), 400);
        F.hit(); F.shatter(g, 's', sup ? 22 : 8);
        F.float(g, sup ? `SUPER ! −${dmg}` : `−${dmg}`, sup ? '#ffd21f' : '#fff');
        if (sup) { F.shake(sh.root); const fl = document.createElement('div'); fl.className = 'superflash'; sh.root.appendChild(fl); setTimeout(() => fl.remove(), 450); F.win(); }
        const frac = R.bhp / R.maxHp;
        U.$('.hpbar i', sh.scene).style.width = (frac * 100) + '%';
        U.$('.hpbar span', sh.scene).textContent = R.bhp + '/' + R.maxHp;
        U.$('.crack', sh.scene).className = 'crack' + (frac <= .33 ? ' c2' : frac <= .66 ? ' c1' : '');
        const left = Math.ceil(R.bhp / 10);
        U.$('.bstat', sh.scene).innerHTML = R.bhp <= 0 ? '🏆 <b>Golem vaincu !</b>' : left <= 2 ? `Plus que <b>${left}</b> coup${left > 1 ? 's' : ''} ! Vas-y !` : R.combo % 5 === 4 ? `<span class="next">⚡ Prochain coup : SUPER COUP !</span>` : `Encore <b>${left}</b> coups pour le vaincre !`;
        if (!R.angry && frac <= .5 && R.bhp > 0) { R.angry = true; g.classList.add('angry'); F.float(g, 'En colère !', '#ff5a5a'); }
        if (R.bhp <= 0) { g.classList.add('dead'); F.win(); F.confetti(60); }
      }, 160);
    },
    bad(R, sh) {
      R.charge = Math.min(1, R.charge + .5); // une erreur l'aide à charger
      const g = U.$('.gol', sh.scene); g.classList.remove('roar'); void g.offsetWidth; g.classList.add('roar');
      F.float(g, 'Grrr…', '#ffb31a');
      if (R.charge >= 1) MODES.boss.smash(R, sh, 'Aïe ! −1 ❤');
    },
    over: R => R.bhp <= 0 || R.lives <= 0,
    end(R, p) {
      R.win = R.bhp <= 0;
      if (R.win) {
        p.records.bossLvl = (p.records.bossLvl || 0) + 1;
        const n = 3 + R.lvl; for (let i = 0; i < n; i++) { const c = P.loot(1.5 + R.lvl * .3, p.tool); R.loot[c] = (R.loot[c] || 0) + 1; }
        R.extra = 'Golem vaincu ! Le prochain sera plus fort…';
      } else R.extra = 'Le golem a gagné cette fois. Réponds plus vite pour repousser ses attaques !';
    }
  };

  MODES.obby = {
    n: 'Parcours d’obstacles', d: 'Chaque bonne réponse te fait sauter sur la plateforme suivante. Une erreur, et c’est la lave !', ic: 'u', lives: 3,
    setup(R, sh, p) {
      R.plat = 0; R.nPlat = U.clamp(R.settings.count, 8, 40);
      const cols = ['u', 'e', 'X', 'O', 'R', 'J', 'I', 'y', 'b', 'q'];
      R.pcodes = Array.from({ length: R.nPlat + 1 }, (_, i) => i === R.nPlat ? 'O' : U.pick(cols));
      R.gemAt = new Set(Array.from({ length: R.nPlat }, (_, i) => i).filter(i => i > 0 && i % 3 === 0));
      sh.scene.innerHTML = `<div class="obby"><div class="sky"></div><div class="world">${R.pcodes.map((c, i) => `<div class="plat ${i === R.nPlat ? 'goal' : ''}" style="left:${i * 120}px;bottom:${40 + (i % 3) * 22}px;background-image:url(${B.texURL(c)})">${R.gemAt.has(i) ? `<span class="pgem">${B.icons.gem}</span>` : ''}${i === R.nPlat ? '<span class="pflag">🏁</span>' : ''}</div>`).join('')}
        <div class="runner">${B.avatarSVG(p.avatar, 0, 'avatar small')}</div></div><div class="lava" style="background-image:url(${B.texURL('v')})"></div><div class="obcount">0 / ${R.nPlat}</div></div>`;
      this.place(R, sh, false);
      setTimeout(() => sh.alive && F.float(U.$('.runner', sh.scene), 'Réponds juste pour sauter !', '#ffd21f'), 400);
    },
    place(R, sh, anim) {
      const w = U.$('.world', sh.scene), run = U.$('.runner', sh.scene);
      const x = R.plat * 120, y = 40 + (R.plat % 3) * 22 + 30;
      run.style.left = (x + 20) + 'px'; run.style.bottom = y + 'px';
      const vw = sh.scene.clientWidth || 360;
      w.style.transform = `translateX(${Math.min(0, vw * .3 - x)}px)`;
      U.$('.obcount', sh.scene).textContent = R.plat + ' / ' + R.nPlat;
      U.$$('.plat', sh.scene).forEach((pl, i) => pl.classList.toggle('next', i === R.plat + 1));
      if (anim) {
        run.classList.remove('hop', 'fall'); void run.offsetWidth; run.classList.add('hop');
        // petit nuage de poussière à l'atterrissage
        setTimeout(() => { if (!sh.alive) return; for (let k = 0; k < 6; k++) { const d = document.createElement('div'); d.className = 'dust'; d.style.left = (x + 30 + U.rand(-10, 30)) + 'px'; d.style.bottom = (y - 4) + 'px'; d.style.setProperty('--dx', U.rand(-20, 20) + 'px'); w.appendChild(d); setTimeout(() => d.remove(), 520); } }, 420);
      }
    },
    good(R, sh, p) {
      R.plat++; F.jump(); this.place(R, sh, true);
      if (R.gemAt.has(R.plat)) {
        const pl = U.$$('.plat', sh.scene)[R.plat]; const gm = pl && U.$('.pgem', pl); if (gm) gm.remove();
        const c = P.loot(1 + R.plat / 10, p.tool); R.loot[c] = (R.loot[c] || 0) + 1; F.coin(); F.float(U.$('.runner', sh.scene), '+ ' + B.list[c].n, B.rarityColor[B.list[c].r]);
      }
      if (R.plat >= R.nPlat) { F.win(); F.confetti(80); }
    },
    bad(R, sh) {
      const run = U.$('.runner', sh.scene); run.classList.remove('hop', 'fall'); void run.offsetWidth; run.classList.add('fall');
      F.fall(); R.lives--; sh.setLives(R.lives, 3); F.vibrate(150);
      F.float(run, 'Plouf ! −1 ❤', '#ff6b6b');
      setTimeout(() => { if (!sh.alive) return; const w = U.$('.world', sh.scene); for (let k = 0; k < 8; k++) { const d = document.createElement('div'); d.className = 'splash'; d.style.left = (parseFloat(run.style.left) + 20) + 'px'; d.style.bottom = '20px'; d.style.setProperty('--dx', U.rand(-40, 40) + 'px'); w.appendChild(d); setTimeout(() => d.remove(), 720); } }, 450);
      setTimeout(() => { run.classList.remove('fall'); }, 900);
    },
    over: R => R.plat >= R.nPlat || R.lives <= 0,
    end(R, p) { R.win = R.plat >= R.nPlat; if (R.win) { p.records.obby = (p.records.obby || 0) + 1; R.extra = 'Parcours réussi ! Bravo l’acrobate !'; } else R.extra = `Tu as atteint la plateforme ${R.plat} sur ${R.nPlat}.`; }
  };

  MODES.factors = {
    n: 'Minerais de facteurs', d: 'Casse seulement les blocs qui sont des facteurs du nombre', ic: 'j', lives: 0, factorsOnly: true,
    setup(R, sh, p) {
      R.maxQ = U.clamp(Math.round(R.settings.count / 2), 5, 15);
      sh.scene.innerHTML = `<div class="facs"><div class="miner">${B.avatarSVG(p.avatar, Math.max(1, p.tool))}</div><div class="sign"><small>Nombre</small><b>?</b></div><div class="facfound"></div></div>`;
    },
    onQuestion(R, sh) { U.$('.sign b', sh.scene).textContent = R.q.num; U.$('.facfound', sh.scene).textContent = ''; },
    tap(R, sh, ok, el) {
      if (ok) { const f = U.$('.facfound', sh.scene); f.textContent = R.q.ans.filter(v => U.$(`.ore[data-v="${v}"].mined`, sh.answer)).join(' · '); const c = P.loot(.6, 0); R.loot[c] = (R.loot[c] || 0) + 1; }
    },
    good() {}, bad() {},
    over: R => R.total >= R.maxQ,
    end(R) { R.win = R.correct >= R.maxQ * .7; R.extra = `${R.correct} nombres sur ${R.maxQ} trouvés sans erreur`; }
  };

  // ---------- lancement d'une partie de maths
  G.startMath = (modeId, p) => {
    const MODE = MODES[modeId];
    const statsDoc = U.clone(S.doc('stats', p.id) || { facts: {} });
    const settings = M.norm(p.math);
    const gen = MODE.factorsOnly ? M.factorGen(settings) : M.makeGen(settings, statsDoc);
    const R = { mode: modeId, subject: 'math', settings, correct: 0, total: 0, combo: 0, maxCombo: 0, lives: MODE.lives, loot: {}, t0: Date.now() };
    const sh = G.shell({ title: MODE.n, lives: MODE.lives, onQuit: () => BG.app.go('maths') });
    MODE.setup(R, sh, p);
    let qTimer = 0, finished = false, waiting = false;
    G.onCleanup(() => cancelAnimationFrame(qTimer));
    R.forceEnd = () => { if (!waiting) finish(); else R.endAfter = true; };

    function finish() {
      if (finished || !sh.alive) return; finished = true;
      cancelAnimationFrame(qTimer);
      MODE.end(R, p);
      R.ms = Date.now() - R.t0;
      S.saveDoc('stats', p.id, statsDoc);
      setTimeout(() => { if (!sh.alive) return; sh.close(); BG.app.results(R, p); }, R.win ? 700 : 400);
    }

    function next() {
      if (!sh.alive) return;
      waiting = false;
      if (MODE.over(R) || R.endAfter) return finish();
      sh.hideFeed();
      const q = R.q = gen.next(); R.qStart = Date.now();
      sh.qtext.textContent = q.text;
      sh.qtext.classList.toggle('long', q.text.length > 18);
      sh.qcard.classList.remove('ok', 'ko');
      sh.help.innerHTML = (settings.helper && (q.op === 'mul' || q.op === 'div') && !q.remainder) ? `<button class="hint">💡 Indice</button>` : '';
      const hb = U.$('.hint', sh.help);
      if (hb) hb.onclick = () => { R.usedHint = true; sh.help.innerHTML = q.op === 'mul' ? G.dots(q.a, q.b) : G.dots(q.b, q.a); };
      MODE.onQuestion && MODE.onQuestion(R, sh);
      if (q.inputMode === 'keypad' || q.inputMode === 'rem') G.keypad(sh.answer, { rem: q.inputMode === 'rem', onSubmit: v => answer(M.check(q, v), v) });
      else if (q.inputMode === 'choice') R.ch = G.choices(sh.answer, q.choices, (v, el) => answer(M.check(q, v), v, el));
      else if (q.inputMode === 'multi') G.multi(sh.answer, q, { onTap: (ok, el) => { MODE.tap && MODE.tap(R, sh, ok, el); if (!ok) { R.combo = 0; sh.setCombo(0); } }, onDone: ok => answer(ok, null) });
      // chrono par question
      cancelAnimationFrame(qTimer);
      if (settings.qTime > 0 && !q.multi) {
        const lim = settings.qTime * 1000 * (q.remainder ? 1.6 : 1);
        const loop = () => { const f = 1 - (Date.now() - R.qStart) / lim; sh.setQTimer(Math.max(0, f)); if (f <= 0) { answer(false, null, null, true); return; } qTimer = requestAnimationFrame(loop); };
        loop();
      } else sh.setQTimer(null);
    }

    function answer(ok, v, el, timeout) {
      if (waiting || finished) return; waiting = true;
      cancelAnimationFrame(qTimer);
      const q = R.q; const ms = Date.now() - R.qStart;
      R.total++;
      if (!q.multi || true) M.record(statsDoc, q, ok, ms);
      if (ok) {
        R.correct++; R.combo++; R.maxCombo = Math.max(R.maxCombo, R.combo);
        sh.setScore(R.correct); sh.setCombo(R.combo);
        sh.qcard.classList.add('ok'); F.good(R.combo);
        if (R.ch && el) R.ch.mark(v, true);
        if (R.combo === 10 || R.combo === 20 || R.combo === 30) { F.float(sh.qcard, 'COMBO x' + R.combo + ' !', '#ffd21f'); F.levelUp(); }
        MODE.good(R, sh, p);
        setTimeout(next, R.mode === 'sprint' ? 250 : 550);
      } else {
        R.combo = 0; sh.setCombo(0); gen.missed(q);
        sh.qcard.classList.add('ko'); F.bad(); F.shake(sh.qcard);
        if (R.ch && el) R.ch.mark(v, false);
        if (R.ch && q.inputMode === 'choice') R.ch.reveal(q.ans);
        sh.showFeed((timeout ? '⏱ Temps écoulé ! ' : '') + '✔ ' + U.esc(M.solution(q)), false);
        const said = v == null || v === '' ? '' : typeof v === 'object' ? v.q + (v.r !== undefined && v.r !== '' ? ' reste ' + v.r : '') : String(v);
        (R.miss = R.miss || []).push(M.solution(q) + (timeout ? ' (temps écoulé)' : said ? ` (réponse : ${said})` : ''));
        MODE.bad(R, sh, p);
        setTimeout(next, R.mode === 'sprint' ? 1100 : 1700);
      }
      R.ch = null;
    }
    next();
  };
}
