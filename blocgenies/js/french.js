/* Bloc-Génies — jeux de français sur la liste de mots */
{
  const U = BG.u, B = BG.blocks, F = BG.fx, P = BG.prog, S = BG.store, G = BG.games;
  const FR = BG.fr = {};

  // ---------- voix
  let tts = null; FR.voiceReady = false;
  FR.initVoice = async () => {
    try { tts = window.claude && window.claude.use ? await window.claude.use('tts') : null; } catch (e) { tts = null; }
    FR.voiceReady = !!tts || ('speechSynthesis' in window);
    return FR.voiceReady;
  };
  FR.hasVoice = () => !!tts || ('speechSynthesis' in window);
  // une seule voix à la fois : chaque nouvel appel coupe le précédent, sans jamais relancer l'ancien mot
  let sayTok = 0;
  FR.stop = () => {
    sayTok++;
    try { tts && tts.stop && tts.stop(); } catch (e) {}
    try { 'speechSynthesis' in window && speechSynthesis.cancel(); } catch (e) {}
  };
  // les voix du navigateur arrivent en retard : sans attendre, le premier mot part avec la voix anglaise par défaut
  const voicesReady = () => new Promise(res => {
    try {
      if (speechSynthesis.getVoices().length) return res();
      speechSynthesis.addEventListener('voiceschanged', () => res(), { once: true });
      setTimeout(res, 1500);
    } catch (e) { res(); }
  });
  const browserSay = (text, rate, tok) => voicesReady().then(() => new Promise(res => {
    try {
      speechSynthesis.cancel();
      if (tok !== sayTok) return res(false);
      const u = new SpeechSynthesisUtterance(text); u.lang = 'fr-CA'; u.rate = rate;
      const v = speechSynthesis.getVoices().find(v => /fr[-_]CA/i.test(v.lang)) || speechSynthesis.getVoices().find(v => /^fr/i.test(v.lang));
      if (v) u.voice = v;
      u.onend = () => res(true); u.onerror = () => res(false);
      speechSynthesis.speak(u);
      setTimeout(() => res(true), 6000);
    } catch (e) { res(false); }
  }));
  FR.say = async (text, rate = .9) => {
    // speak() de Claude remplace déjà la phrase en cours ; on coupe seulement la voix du navigateur
    const tok = ++sayTok; try { 'speechSynthesis' in window && speechSynthesis.cancel(); } catch (e) {}
    if (tts) {
      try { await tts.speak(text, { language: 'fr', rate }); return true; }
      catch (e) {
        // remplacé par un autre mot, arrêté, occupé… : on ne relit rien
        if (tok !== sayTok) return false;
        if (e && e.code === 'not_granted') tts = null;
        else return false;
      }
    }
    if ('speechSynthesis' in window && tok === sayTok) return browserSay(text, rate, tok);
    return false;
  };
  FR.sayWord = (word, list) => {
    const s = list && list.sentences && list.sentences[word];
    return FR.say(s ? `${word}. ${s}. ${word}.` : word);
  };

  // ---------- maîtrise (répétition espacée)
  FR.mastery = pid => U.clone(S.doc('mastery', pid) || { w: {} });
  FR.score = (m, w) => (m.w[w] && m.w[w].s) || 0;
  FR.pickWords = (words, m, n) => {
    const now = Date.now();
    const pool = words.slice(); const out = [];
    while (out.length < n && pool.length) {
      const w = U.weighted(pool, x => { const e = m.w[x]; if (!e) return 8; const days = (now - (e.last || 0)) / 864e5; return (6 - e.s) * (1 + Math.min(days, 7) / 2) + .3; });
      out.push(w); pool.splice(pool.indexOf(w), 1);
    }
    while (out.length < n && words.length) out.push(U.pick(words));
    return out;
  };
  FR.mark = (m, w, ok) => {
    const e = m.w[w] || (m.w[w] = { s: 0, n: 0, ok: 0, last: 0 });
    e.n++; if (ok) { e.ok++; e.s = Math.min(5, e.s + 1); } else e.s = Math.max(0, e.s - 2);
    e.last = Date.now();
  };

  const norm = s => String(s || '').trim().replace(/\s+/g, ' ').replace(/[’`´]/g, "'").replace(/œ/g, 'oe').replace(/Œ/g, 'OE').toLowerCase();
  FR.same = (a, b) => norm(a) === norm(b);
  const base = s => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

  // affichage des différences lettre par lettre
  FR.diff = (typed, word) => {
    const t = [...(typed || '')], w = [...word];
    return w.map((c, i) => `<span class="${t[i] && t[i].toLowerCase() === c.toLowerCase() ? 'dk' : 'dx'}">${U.esc(c)}</span>`).join('');
  };

  // fautes plausibles
  FR.misspell = word => {
    const rules = [
      [/é/g, ['e', 'è', 'ai']], [/è/g, ['é', 'e', 'ê']], [/ê/g, ['è', 'e']], [/à/g, ['a']], [/ç/g, ['c', 'ss']], [/â/g, ['a']], [/î/g, ['i']], [/ô/g, ['o', 'au']], [/û/g, ['u']],
      [/ss/g, ['s', 'c']], [/([aeiouéè])s([aeiouéè])/g, ['$1ss$2', '$1z$2']], [/mm/g, ['m']], [/nn/g, ['n']], [/ll/g, ['l']], [/tt/g, ['t']], [/pp/g, ['p']], [/rr/g, ['r']], [/ff/g, ['f']],
      [/([aeiou])m([bp])/g, ['$1n$2']], [/ph/g, ['f']], [/qu/g, ['k', 'c']], [/eau/g, ['o', 'au']], [/au/g, ['o', 'eau']], [/ai/g, ['é', 'è', 'ei']], [/ei/g, ['ai']],
      [/an/g, ['en']], [/en/g, ['an']], [/ge([ao])/g, ['g$1', 'j$1']], [/g([ei])/g, ['j$1']], [/c([ei])/g, ['s$1']], [/h/g, ['']], [/y/g, ['i']], [/oi/g, ['oa']], [/ou/g, ['u']], [/x$/g, ['s']],
      [/([^aeiou])$/g, ['$1e', '']], [/e$/g, ['']], [/t$/g, ['']], [/s$/g, ['']], [/d$/g, ['t']], [/([bcdfglmnprt])([aeiou])/g, ['$1$1$2']]
    ];
    const out = new Set();
    U.shuffle(rules).forEach(([re, reps]) => {
      if (out.size >= 6) return;
      const m = [...word.matchAll(new RegExp(re.source, re.flags))];
      if (!m.length) return;
      const one = U.pick(m);
      const rep = U.pick(reps);
      const piece = one[0].replace(new RegExp(re.source), rep);
      const v = word.slice(0, one.index) + piece + word.slice(one.index + one[0].length);
      if (v && v !== word && !FR.same(v, word)) out.add(v);
    });
    if (out.size < 3 && word.length > 3) { // inversion de deux lettres
      for (let k = 0; k < 6 && out.size < 3; k++) { const i = U.rand(1, word.length - 2); const v = word.slice(0, i) + word[i + 1] + word[i] + word.slice(i + 2); if (v !== word) out.add(v); }
    }
    return U.shuffle([...out]).slice(0, 3);
  };

  // ---------- coque commune aux jeux de mots
  FR.games = {
    dictee: { n: 'Dictée du villageois', d: 'Écoute le mot et écris-le', ic: 'p', voice: true },
    melange: { n: 'Lettres mélangées', d: 'Remets les blocs-lettres dans l’ordre', ic: 'b' },
    manquantes: { n: 'Lettres manquantes', d: 'Trouve les lettres qui manquent', ic: 'i' },
    eclair: { n: 'Mot éclair', d: 'Mémorise le mot, puis écris-le', ic: 'e' },
    fautes: { n: 'Chasse aux fautes', d: 'Trouve le mot bien écrit', ic: 'r' },
    pluie: { n: 'Pluie de blocs', d: 'Écris les mots avant qu’ils tombent dans la lave', ic: 'v' },
    memoire: { n: 'Mémoire', d: 'Retrouve les paires de blocs', ic: 'j' },
    pont: { n: 'Construis le pont', d: 'Devine le mot lettre par lettre', ic: 'l' }
  };

  function frShell(id, words, p, lives = 0) {
    const sh = G.shell({ title: FR.games[id].n, lives, onQuit: () => BG.app.go('francais') });
    sh.scene.innerHTML = `<div class="frscene"><div class="miner">${B.avatarSVG(p.avatar, p.tool)}</div><div class="wprog">${words.map(() => `<i style="background-image:url(${B.texURL('s')})"></i>`).join('')}</div></div>`;
    return sh;
  }
  const setProg = (sh, i, ok) => { const el = U.$$('.wprog i', sh.scene)[i]; if (el) { el.style.backgroundImage = `url(${B.texURL(ok ? U.pick(['o', 'X', 'J', 'O']) : 'n')})`; el.classList.add('done'); } };

  function makeRun(id, p, list) {
    return { mode: id, subject: 'fr', correct: 0, total: 0, combo: 0, maxCombo: 0, loot: {}, t0: Date.now(), m: FR.mastery(p.id), list };
  }
  function good(R, sh, w, i, p) {
    R.correct++; R.total++; R.combo++; R.maxCombo = Math.max(R.maxCombo, R.combo);
    FR.mark(R.m, w, true); sh.setScore(R.correct); sh.setCombo(R.combo); F.good(R.combo);
    const c = P.loot(.4 + R.combo / 8, p.tool); R.loot[c] = (R.loot[c] || 0) + 1;
    setProg(sh, i, true); sh.qcard.classList.add('ok');
    const el = U.$$('.wprog i', sh.scene)[i]; if (el) F.shatter(el, c, 8);
  }
  function bad(R, sh, w, i, typed) {
    R.total++; R.combo = 0; FR.mark(R.m, w, false); sh.setCombo(0); F.bad(); F.shake(sh.qcard);
    (R.miss = R.miss || []).push(w + (typed ? ` (écrit : ${typed})` : ''));
    setProg(sh, i, false); sh.qcard.classList.add('ko');
    sh.showFeed(`Bonne orthographe : <b class="sol">${U.esc(w)}</b>${typed ? `<div class="diff">${FR.diff(typed, w)}</div>` : ''}`, false);
  }
  function finish(R, sh, p) {
    if (!sh.alive || R.finished) return; R.finished = true;
    R.ms = Date.now() - R.t0; R.win = R.total > 0 && R.correct / R.total >= .7;
    S.saveDoc('mastery', p.id, R.m);
    R.extra = `${R.correct} mot${R.correct > 1 ? 's' : ''} réussi${R.correct > 1 ? 's' : ''} sur ${R.total}`;
    setTimeout(() => { if (!sh.alive) return; sh.close(); BG.app.results(R, p); }, 500);
  }

  // champ texte + barre d'accents
  const ACC = ['é', 'è', 'ê', 'à', 'â', 'ç', 'ù', 'û', 'î', 'ï', 'ô', 'ë', 'œ', "'", '-'];
  FR.textInput = textInput;
  function textInput(box, onSubmit, placeholder = 'Écris le mot…') {
    box.innerHTML = `<form class="tform"><input class="tin" data-game="1" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" enterkeyhint="done" placeholder="${placeholder}"><button class="btn go" type="submit">✔</button></form>
      <div class="accents">${ACC.map(a => `<button type="button" class="acc">${a}</button>`).join('')}</div>`;
    const inp = U.$('.tin', box);
    U.$$('.acc', box).forEach(b => b.onpointerdown = e => {
      e.preventDefault(); F.click();
      const s = inp.selectionStart ?? inp.value.length, en = inp.selectionEnd ?? inp.value.length;
      inp.value = inp.value.slice(0, s) + b.textContent + inp.value.slice(en);
      inp.focus(); inp.setSelectionRange(s + 1, s + 1);
    });
    U.$('.tform', box).onsubmit = e => { e.preventDefault(); if (!inp.value.trim()) return; inp.disabled = true; onSubmit(inp.value); };
    setTimeout(() => inp.focus(), 60);
    return inp;
  }

  // ---------- jeux « un mot à la fois »
  function sequential(id, p, list, n, perWord) {
    const R = makeRun(id, p, list);
    const words = FR.pickWords(list.words, R.m, Math.min(n, list.words.length >= n ? n : Math.max(list.words.length, Math.min(n, list.words.length * 2))));
    const sh = frShell(id, words, p);
    let i = 0;
    const next = () => {
      if (!sh.alive) return;
      sh.hideFeed(); sh.qcard.classList.remove('ok', 'ko'); sh.help.innerHTML = '';
      if (i >= words.length) return finish(R, sh, p);
      const w = words[i];
      FR.stop(); // coupe tout son de l'ancien mot avant d'en montrer un nouveau
      perWord(R, sh, w, i, ok => { FR.stop(); i++; setTimeout(next, ok ? 700 : 2200); });
    };
    next();
  }

  FR.start = (id, p, list) => {
    G.cleanup();
    const W = list.words.filter(Boolean);
    if (!W.length) return;
    list = Object.assign({}, list, { words: W });
    ({ dictee, melange, manquantes, eclair, fautes, pluie, memoire, pont })[id](p, list);
  };

  function dictee(p, list) {
    sequential('dictee', p, list, 10, (R, sh, w, i, done) => {
      sh.qtext.innerHTML = `<button class="speak big" aria-label="Réécouter">${B.icons.sound}<span>Écoute</span></button>`;
      const say = () => { F.click(); FR.sayWord(w, list); };
      U.$('.speak', sh.qtext).onclick = say;
      sh.help.innerHTML = `<button class="hint">👀 Voir 1 seconde</button>`;
      U.$('.hint', sh.help).onclick = () => { sh.help.innerHTML = `<b class="peek">${U.esc(w)}</b>`; setTimeout(() => { sh.help.innerHTML = ''; }, 1000); R.peeked = true; };
      setTimeout(say, 300);
      textInput(sh.answer, v => { if (FR.same(v, w)) { good(R, sh, w, i, p); done(true); } else { bad(R, sh, w, i, v); done(false); } });
    });
  }

  function eclair(p, list) {
    sequential('eclair', p, list, 10, (R, sh, w, i, done) => {
      const t = Math.max(1800, 1200 + w.length * 180);
      sh.qtext.innerHTML = `<span class="flash">${U.esc(w)}</span>`;
      sh.answer.innerHTML = `<div class="memo">Mémorise…</div>`;
      sh.setQTimer(1);
      const t0 = Date.now(); let raf;
      const loop = () => { const f = 1 - (Date.now() - t0) / t; sh.setQTimer(Math.max(0, f)); if (f > 0) raf = requestAnimationFrame(loop); else go(); };
      raf = requestAnimationFrame(loop); G.onCleanup(() => cancelAnimationFrame(raf));
      function go() {
        sh.setQTimer(null); sh.qtext.innerHTML = `<span class="flash hidden">${'■'.repeat(Math.min(w.length, 12))}</span>`;
        const lim = Math.max(8000, 4000 + w.length * 800), t1 = Date.now(); let over = false, raf2;
        const tick = () => {
          if (over || !sh.alive) return;
          const f = 1 - (Date.now() - t1) / lim; sh.setQTimer(Math.max(0, f));
          if (f > 0) { raf2 = requestAnimationFrame(tick); return; }
          over = true; sh.setQTimer(null);
          U.$$('input,button', sh.answer).forEach(e => e.disabled = true);
          bad(R, sh, w, i, null);
          sh.feed.insertAdjacentHTML('afterbegin', '<div><b>⏱ Temps écoulé !</b></div>');
          done(false);
        };
        sh.setQTimer(1); raf2 = requestAnimationFrame(tick); G.onCleanup(() => cancelAnimationFrame(raf2));
        textInput(sh.answer, v => {
          if (over) return; over = true; cancelAnimationFrame(raf2); sh.setQTimer(null);
          if (FR.same(v, w)) { good(R, sh, w, i, p); done(true); } else { bad(R, sh, w, i, v); done(false); }
        });
      }
    });
  }

  function melange(p, list) {
    sequential('melange', p, list, 8, (R, sh, w, i, done) => {
      const letters = [...w];
      let order = U.shuffle(letters.map((c, k) => k));
      if (letters.length > 1 && order.every((v, k) => letters[v] === letters[k])) order = order.reverse();
      const slots = Array(letters.length).fill(null);
      sh.qtext.innerHTML = `<div class="slots">${letters.map((c, k) => c === ' ' ? '<i class="sp"></i>' : `<button class="slot" data-k="${k}"></button>`).join('')}</div>`;
      if (letters.includes(' ')) letters.forEach((c, k) => { if (c === ' ') slots[k] = -1; });
      sh.answer.innerHTML = `<div class="tiles">${order.filter(k => letters[k] !== ' ').map(k => `<button class="tile" data-k="${k}" style="--tex:url(${B.texURL(U.pick(['p', 'a', 'h', 'q', 'I']))})">${U.esc(letters[k])}</button>`).join('')}</div>`;
      if (FR.hasVoice()) { sh.help.innerHTML = `<button class="hint">${B.icons.sound} Écouter</button>`; U.$('.hint', sh.help).onclick = () => FR.sayWord(w, list); setTimeout(() => { if (sh.alive) FR.sayWord(w, list); }, 350); }
      let over = false;
      const check = () => {
        if (slots.some(v => v === null)) return;
        over = true;
        const typed = slots.map((v, k) => v === -1 ? ' ' : letters[v]).join('');
        if (typed === w) { good(R, sh, w, i, p); done(true); } else { bad(R, sh, w, i, typed); done(false); }
      };
      // affiche l'état des cases et des tuiles
      const paint = () => {
        U.$$('.slot', sh.qtext).forEach(sl => { const k = +sl.dataset.k; const v = slots[k]; sl.textContent = v === null ? '' : letters[v]; sl.classList.toggle('full', v !== null); });
        const used = new Set(slots.filter(v => v !== null && v >= 0));
        U.$$('.tile', sh.answer).forEach(t => t.classList.toggle('used', used.has(+t.dataset.k)));
      };
      const typedNow = () => slots.filter(v => v !== null && v >= 0).map(v => letters[v]).join('');
      const place = tk => { const k = slots.findIndex(v => v === null); if (k < 0) return false; slots[k] = tk; return true; };
      U.$$('.tile', sh.answer).forEach(t => t.onclick = () => {
        if (over || t.classList.contains('used')) return;
        if (!place(+t.dataset.k)) return;
        F.pop(); paint(); inp.value = typedNow(); check();
      });
      U.$$('.slot', sh.qtext).forEach(sl => sl.onclick = () => {
        if (over || !sl.classList.contains('full')) return;
        slots[+sl.dataset.k] = null; F.click(); paint(); inp.value = typedNow();
      });
      // clavier : taper les lettres choisit les tuiles correspondantes
      const plain = c => c.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
      sh.answer.insertAdjacentHTML('beforeend', `<input class="tin mkey" data-game="1" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" placeholder="⌨️ ou tape les lettres ici">`);
      const inp = U.$('.mkey', sh.answer);
      inp.oninput = () => {
        if (over) return;
        letters.forEach((c, k) => { if (slots[k] !== -1) slots[k] = null; });
        let ok = '';
        for (const ch of [...inp.value]) {
          if (ch === ' ') continue;
          const used = new Set(slots.filter(v => v !== null && v >= 0));
          const free = letters.map((c, k) => k).filter(k => letters[k] !== ' ' && !used.has(k));
          const tk = free.find(k => letters[k].toLowerCase() === ch.toLowerCase()) ?? free.find(k => plain(letters[k]) === plain(ch));
          if (tk === undefined || !place(tk)) { F.shake(inp); continue; }
          ok += letters[tk];
        }
        inp.value = ok; paint(); if (ok) F.pop(); check();
      };
      if (matchMedia('(pointer: fine)').matches) setTimeout(() => inp.focus(), 60);
    });
  }

  function manquantes(p, list) {
    const pool = 'aeiouéèêàbcdfgjlmnprstvçhqz';
    sequential('manquantes', p, list, 10, (R, sh, w, i, done) => {
      const letters = [...w];
      const idx = letters.map((c, k) => k).filter(k => /\p{L}/u.test(letters[k]));
      const nb = U.clamp(Math.round(idx.length / 3), 1, 3);
      // préférer les lettres « difficiles » (voyelles, accents, doubles, muettes)
      const hard = idx.filter(k => /[aeiouéèêàâîôûçhy]/i.test(letters[k]) || letters[k] === letters[k + 1] || letters[k] === letters[k - 1] || k === letters.length - 1);
      const hide = U.shuffle(hard.length >= nb ? hard : idx).slice(0, nb).sort((a, b) => a - b);
      const fill = {}; let cur = 0;
      const draw = () => { sh.qtext.innerHTML = `<div class="miss">${letters.map((c, k) => hide.includes(k) ? `<b class="gap ${fill[k] ? 'full' : ''} ${hide[cur] === k ? 'cur' : ''}">${U.esc(fill[k] || '_')}</b>` : `<span>${U.esc(c)}</span>`).join('')}</div>`; };
      draw();
      const opts = new Set(hide.map(k => letters[k].toLowerCase()));
      while (opts.size < Math.min(8, hide.length + 5)) opts.add(U.pick([...pool]));
      sh.answer.innerHTML = `<div class="tiles">${U.shuffle([...opts]).map(c => `<button class="tile" style="--tex:url(${B.texURL(U.pick(['p', 'a', 'q']))})">${U.esc(c)}</button>`).join('')}<button class="tile undo" aria-label="Effacer"><span>⌫</span> Effacer</button></div>
        <input class="tin mkey" data-game="1" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" placeholder="⌨️ ou tape les lettres ici">`;
      if (FR.hasVoice()) { sh.help.innerHTML = `<button class="hint">${B.icons.sound} Écouter</button>`; U.$('.hint', sh.help).onclick = () => FR.sayWord(w, list); setTimeout(() => { if (sh.alive) FR.sayWord(w, list); }, 350); }
      let over = false;
      const inp = U.$('.mkey', sh.answer);
      const sync = () => { inp.value = hide.slice(0, cur).map(k => fill[k]).join(''); };
      const finishWord = () => {
        if (cur < hide.length) return;
        over = true; inp.disabled = true;
        const typed = letters.map((c, k) => hide.includes(k) ? fill[k] : c).join('');
        if (FR.same(typed, w)) { good(R, sh, w, i, p); done(true); } else { bad(R, sh, w, i, typed); done(false); }
      };
      U.$$('.tile', sh.answer).forEach(t => t.onclick = () => {
        if (over) return; F.pop();
        if (t.classList.contains('undo')) { if (cur > 0) { cur--; delete fill[hide[cur]]; draw(); sync(); } return; }
        fill[hide[cur]] = t.textContent; cur++; draw(); sync(); finishWord();
      });
      // clavier : chaque lettre tapée remplit le prochain trou
      inp.oninput = () => {
        if (over) return;
        const chars = [...inp.value].filter(ch => /\p{L}/u.test(ch)).slice(0, hide.length);
        hide.forEach(k => delete fill[k]); cur = 0;
        chars.forEach(ch => { fill[hide[cur]] = ch.toLowerCase(); cur++; });
        sync(); draw(); if (chars.length) F.pop(); finishWord();
      };
      if (matchMedia('(pointer: fine)').matches) setTimeout(() => inp.focus(), 60);
    });
  }

  function fautes(p, list) {
    sequential('fautes', p, list, 10, (R, sh, w, i, done) => {
      const bads = FR.misspell(w);
      sh.qtext.innerHTML = `<small class="qsub">Quel mot est bien écrit ?</small>`;
      if (FR.hasVoice()) { sh.help.innerHTML = `<button class="hint">${B.icons.sound} Écouter</button>`; U.$('.hint', sh.help).onclick = () => FR.sayWord(w, list); setTimeout(() => { if (sh.alive) FR.sayWord(w, list); }, 350); }
      const ch = U.shuffle([w, ...bads]);
      const c = G.choices(sh.answer, ch, (v) => {
        if (v === w) { c.mark(v, true); good(R, sh, w, i, p); done(true); }
        else { c.mark(v, false); c.reveal(w); bad(R, sh, w, i, null); done(false); }
      });
    });
  }

  // ---------- pluie de blocs
  function pluie(p, list) {
    const R = makeRun('pluie', p, list);
    const total = U.clamp(list.words.length * 2, 8, 16);
    const words = FR.pickWords(list.words, R.m, Math.min(total, list.words.length));
    while (words.length < total) words.push(U.pick(list.words));
    const sh = G.shell({ title: FR.games.pluie.n, lives: 3, onQuit: () => BG.app.go('francais') });
    R.lives = 3;
    sh.qcard.hidden = true;
    sh.scene.classList.add('rainscene');
    sh.scene.innerHTML = `<div class="rain"></div><div class="lava" style="background-image:url(${B.texURL('v')})"></div>`;
    const rain = U.$('.rain', sh.scene);
    const falling = []; let spawned = 0, last = 0, raf, over = false;
    const speed0 = 28; // px/s
    const spawn = () => {
      const w = words[spawned++];
      const el = document.createElement('div'); el.className = 'drop';
      el.style.backgroundImage = `url(${B.texURL(U.pick(['p', 'a', 'q', 'h', 'I', 'O']))})`;
      el.textContent = w; rain.appendChild(el);
      const maxX = Math.max(0, rain.clientWidth - el.offsetWidth - 8);
      const o = { w, el, x: U.rand(4, Math.max(4, maxX)), y: -40 };
      el.style.left = o.x + 'px'; falling.push(o);
    };
    const inp = textInput(sh.answer, v => {
      const k = falling.findIndex(o => FR.same(o.w, v));
      if (k >= 0) {
        const o = falling.splice(k, 1)[0];
        R.correct++; R.total++; R.combo++; R.maxCombo = Math.max(R.maxCombo, R.combo); FR.mark(R.m, o.w, true);
        sh.setScore(R.correct); sh.setCombo(R.combo); F.breakBlock(); F.shatter(o.el, 'p', 10); o.el.remove();
        const c = P.loot(.4 + R.combo / 8, p.tool); R.loot[c] = (R.loot[c] || 0) + 1;
      } else { F.bad(); F.shake(U.$('.tform', sh.answer)); R.combo = 0; sh.setCombo(0); }
      inp.value = ''; inp.disabled = false; inp.focus();
    }, 'Écris un mot qui tombe…');
    const loop = t => {
      if (over) return;
      if (!last) last = t; const dt = Math.min(.05, (t - last) / 1000); last = t;
      const H = rain.clientHeight;
      const sp = speed0 + spawned * 2.2;
      if (spawned < words.length && (!falling.length || falling[falling.length - 1].y > 70 + Math.max(0, 120 - spawned * 6))) spawn();
      for (let k = falling.length - 1; k >= 0; k--) {
        const o = falling[k]; o.y += sp * dt; o.el.style.transform = `translateY(${o.y}px)`;
        if (o.y > H - 30) {
          falling.splice(k, 1); o.el.classList.add('burn'); setTimeout(() => o.el.remove(), 400);
          R.total++; R.combo = 0; R.lives--; FR.mark(R.m, o.w, false); (R.miss = R.miss || []).push(o.w); sh.setLives(R.lives, 3); sh.setCombo(0); F.fall(); F.vibrate(100);
          if (R.lives <= 0) { over = true; break; }
        }
      }
      if (!over && spawned >= words.length && !falling.length) over = true;
      if (over) { R.extra = ''; finish(R, sh, p); return; }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    G.onCleanup(() => { over = true; cancelAnimationFrame(raf); });
  }

  // ---------- mémoire
  function memoire(p, list) {
    const R = makeRun('memoire', p, list);
    const n = Math.min(6, list.words.length);
    const words = FR.pickWords(list.words, R.m, n);
    const voice = FR.hasVoice();
    const scr = w => { let s = w; for (let k = 0; k < 5 && s === w; k++) s = U.shuffle([...w]).join(''); return s; };
    const cards = U.shuffle(words.flatMap((w, k) => [{ k, w, face: w, kind: 'w' }, { k, w, face: voice ? '🔊' : scr(w), kind: voice ? 'a' : 's' }]));
    const sh = G.shell({ title: FR.games.memoire.n, onQuit: () => BG.app.go('francais') });
    sh.scene.innerHTML = `<div class="frscene"><div class="miner">${B.avatarSVG(p.avatar, p.tool)}</div><div class="memtip">${voice ? 'Associe chaque mot à son bloc sonore 🔊' : 'Associe chaque mot à ses lettres mélangées'}</div></div>`;
    sh.qcard.hidden = true;
    sh.answer.innerHTML = `<div class="mem c${cards.length}">${cards.map((c, i) => `<button class="mcard" data-i="${i}"><span class="back" style="background-image:url(${B.texURL('c')})"></span><span class="front">${U.esc(c.face)}</span></button>`).join('')}</div>`;
    let open = [], found = 0, lock = false; const missed = new Set();
    U.$$('.mcard', sh.answer).forEach(b => b.onclick = () => {
      if (lock || b.classList.contains('open') || b.classList.contains('done')) return;
      const c = cards[+b.dataset.i]; b.classList.add('open'); F.pop();
      if (c.kind === 'a') FR.say(c.w);
      open.push([b, c]);
      if (open.length === 2) {
        lock = true;
        const [[b1, c1], [b2, c2]] = open; open = [];
        if (c1.k === c2.k) {
          setTimeout(() => {
            b1.classList.add('done'); b2.classList.add('done'); found++;
            const ok = !missed.has(c1.k);
            R.total++; if (ok) { R.correct++; R.combo++; R.maxCombo = Math.max(R.maxCombo, R.combo); } else R.combo = 0;
            FR.mark(R.m, c1.w, ok); sh.setScore(R.correct); sh.setCombo(R.combo); F.good(R.combo); F.shatter(b2, 'j', 8);
            const lc = P.loot(.5, p.tool); R.loot[lc] = (R.loot[lc] || 0) + 1;
            lock = false;
            if (found === n) finish(R, sh, p);
          }, 350);
        } else {
          missed.add(c1.k); missed.add(c2.k);
          setTimeout(() => { b1.classList.remove('open'); b2.classList.remove('open'); lock = false; F.click(); }, 900);
        }
      }
    });
  }

  // ---------- construis le pont : écoute le mot, trouve ses lettres, chaque lettre pose une planche
  function pont(p, list) {
    const R = makeRun('pont', p, list);
    const words = FR.pickWords(list.words, R.m, Math.min(5, list.words.length));
    const sh = frShell('pont', words, p);
    const voice = FR.hasVoice();
    let i = 0;
    const KEYS = 'abcdefghijklmnopqrstuvwxyz'.split('');
    const isL = c => /\p{L}/u.test(c);
    const next = () => {
      if (!sh.alive) return;
      sh.hideFeed(); sh.qcard.classList.remove('ok', 'ko');
      if (i >= words.length) return finish(R, sh, p);
      const w = words[i]; const letters = [...w];
      const need = new Set(letters.filter(isL).map(base));
      const got = new Set(); let errors = 0; const MAXE = 6; let over = false;
      const lava = () => 8 + errors / MAXE * 62;
      sh.qtext.innerHTML = `<div class="bridge2">
          <div class="lavaup" style="background-image:url(${B.texURL('v')})"></div>
          <div class="bank l" style="background-image:url(${B.texURL('g', 'side')})"></div>
          <div class="planks">${letters.map(c => `<i class="${isL(c) ? '' : 'on'}" data-b="${isL(c) ? base(c) : ''}"><b style="background-image:url(${B.texURL('p')})">${isL(c) ? '' : U.esc(c)}</b><u>?</u></i>`).join('')}</div>
          <div class="bank r" style="background-image:url(${B.texURL('g', 'side')})"><span class="flag">🚩</span></div>
          <div class="walker">${B.avatarSVG(p.avatar, p.tool, 'avatar small')}</div>
        </div>`;
      const br = U.$('.bridge2', sh.qtext);
      sh.help.innerHTML = `<div class="ptop">${voice ? `<button class="hint">${B.icons.sound} Écouter le mot</button>` : `<span class="pinfo">Le mot a <b>${letters.filter(isL).length}</b> lettres</span>`}
          <span class="errs" title="Erreurs permises"></span></div><div class="pmsg">${voice ? 'Écoute le mot, puis touche <b>ses lettres</b>.' : 'Touche les lettres que tu penses dans le mot.'}</div>`;
      const msg = U.$('.pmsg', sh.help);
      const draw = () => {
        U.$('.lavaup', br).style.height = lava() + '%';
        U.$('.errs', sh.help).innerHTML = '❤'.repeat(MAXE - errors) + `<span>${'♡'.repeat(errors)}</span>`;
        br.classList.toggle('danger', MAXE - errors <= 2);
      };
      draw();
      if (voice) { U.$('.hint', sh.help).onclick = () => FR.sayWord(w, list); setTimeout(() => { if (sh.alive) FR.sayWord(w, list); }, 350); }
      sh.answer.innerHTML = `<div class="abc">${KEYS.map(k => `<button class="ak">${k}</button>`).join('')}</div>`;
      const reveal = (k, all) => {
        let n = 0;
        U.$$('.planks i', br).forEach((el, idx) => {
          if (el.classList.contains('on') || (!all && el.dataset.b !== k)) return;
          el.querySelector('b').textContent = letters[idx]; el.classList.add('on'); if (all) el.classList.add('late'); n++;
        });
        return n;
      };
      const press = (b, k) => {
        if (over || b.disabled) return; b.disabled = true;
        if (need.has(k)) {
          got.add(k); b.classList.add('yes'); F.pop();
          const n = reveal(k);
          msg.innerHTML = `✔ Oui ! ${n > 1 ? `<b>${n}</b> lettres « ${k} »` : `Un « ${k} »`} : ${n > 1 ? `${n} planches posées` : 'une planche posée'} !`;
        } else {
          errors++; b.classList.add('no'); F.bad(); F.shake(br);
          msg.innerHTML = `✘ Pas de « ${k} » dans ce mot… la lave monte !`;
        }
        draw();
        if ([...need].every(x => got.has(x))) {
          over = true; good(R, sh, w, i, p); F.win();
          msg.innerHTML = `🎉 Pont terminé : <b>${U.esc(w)}</b> !`;
          br.classList.add('cross'); i++; setTimeout(next, 2200);
        } else if (errors >= MAXE) {
          over = true; reveal(null, true); br.classList.add('fallen');
          msg.innerHTML = '🔥 La lave a gagné cette fois !';
          bad(R, sh, w, i, null); i++; setTimeout(next, 2800);
        }
      };
      U.$$('.ak', sh.answer).forEach(b => b.onclick = () => press(b, b.textContent));
      G.key(e => { const k = base(e.key || ''); if (k.length === 1 && /[a-z]/.test(k)) { const b = U.$$('.ak', sh.answer).find(x => x.textContent === k); if (b) press(b, k); } });
    };
    // explication avant de commencer
    const intro = document.createElement('div'); intro.className = 'sprintintro';
    intro.innerHTML = `<div class="panel center"><h2>🌉 Construis le pont</h2>
      <p>Ton héros doit traverser la <b>lave</b> 🔥.</p>
      <p>${voice ? '1. <b>Écoute le mot</b> (bouton 🔊 pour le réentendre).' : '1. Un mot de ta liste est caché.'}</p>
      <p>2. Touche les <b>lettres</b> qui sont dans ce mot. Chaque bonne lettre pose une <b>planche</b>.</p>
      <p>3. Une lettre qui n’est pas dans le mot fait <b>monter la lave</b> (tu perds un ❤).</p>
      <p>Pose toutes les planches pour que ton héros traverse !</p>
      <div class="mact"><button class="btn ghost" data-back>Retour</button><button class="btn big" data-go>C’est parti !</button></div></div>`;
    document.body.appendChild(intro);
    G.onCleanup(() => intro.remove());
    U.$('[data-back]', intro).onclick = () => { F.click(); sh.close(); };
    U.$('[data-go]', intro).onclick = () => { F.click(); intro.remove(); next(); };
  }
}
