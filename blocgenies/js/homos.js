/* Bloc-Génies — homophones (ces / ses / c'est / s'est…) : banque de phrases + 3 jeux */
{
  const U = BG.u, B = BG.blocks, F = BG.fx, P = BG.prog, S = BG.store, G = BG.games, FR = BG.fr;
  const H = BG.homos = {};

  // apostrophes uniformes, minuscules
  const norm = s => String(s || '').toLowerCase().replace(/[’`´]/g, "'").replace(/\s+/g, ' ').trim();
  H.norm = norm;
  const pretty = s => String(s).replace(/'/g, '’');
  const cap = s => s.charAt(0).toUpperCase() + s.slice(1);

  // ---------- banque intégrée : une seule bonne réponse par phrase dans chaque groupe
  const BANK = [
    { forms: ['ces', 'ses', "c'est", "s'est", 'sais', 'sait'], tips: {
      ces: 'Montre des choses : on peut dire « ces …-là ».',
      ses: 'À lui ou à elle : on peut dire « ses … à lui ».',
      "c'est": 'Veut dire « cela est ».',
      "s'est": 'Verbe avec « se » : il s’est lavé (je me suis lavé).',
      sais: 'Verbe savoir avec je ou tu : je sais, tu sais.',
      sait: 'Verbe savoir avec il, elle ou on : il sait.' }, s: {
      ces: ['Regarde ___ nuages dans le ciel !', '___ souliers-là sont trop petits pour moi.', 'Je veux ___ biscuits-là, pas les autres.', 'Qui a laissé ___ bottes-là dans l’entrée ?', 'Tu vois ___ oiseaux sur le fil ?'],
      ses: ['Léa range ___ crayons dans son coffre.', 'Mon frère a perdu ___ mitaines.', 'Le chat lèche ___ pattes.', 'Elle invite tous ___ amis à sa fête.', 'Le pirate cache ___ trésors sur l’île.'],
      "c'est": ['___ mon jeu préféré !', 'Regarde, ___ la pleine lune ce soir.', '___ l’heure d’aller au lit.', 'Qui est là ? ___ moi !', '___ très amusant de glisser dans la neige.'],
      "s'est": ['Mon chien ___ caché sous le lit.', 'Elle ___ réveillée très tôt.', 'Le bonhomme de neige ___ effondré au soleil.', 'Il ___ brossé les dents avant de dormir.', 'La porte ___ fermée toute seule.'],
      sais: ['Je ___ compter jusqu’à mille.', 'Tu ___ nager comme un poisson.', 'Je ne ___ pas où est ma tuque.', '___-tu jouer aux échecs ?', 'Je ___ que tu aimes les dinosaures.'],
      sait: ['Mon petit frère ___ déjà lire.', 'Elle ___ toutes les réponses.', 'Personne ne ___ où est passé le chat.', 'Il ___ faire du vélo sans les mains.', 'On ___ que l’hiver sera froid.'] } },
    { forms: ['a', 'à'], tips: { a: 'Verbe avoir : on peut dire « avait ».', 'à': 'Petit mot : on ne peut pas dire « avait ».' }, s: {
      a: ['Mon ami ___ un nouveau vélo.', 'Elle ___ mangé toute sa soupe.', 'Le chien ___ très faim.', 'Il y ___ un oiseau sur le toit.', 'Papa ___ oublié ses clés.'],
      'à': ['Je vais ___ l’école en autobus.', 'Nous jouons ___ cache-cache.', 'Il habite ___ Montréal.', 'J’ai donné une carotte ___ mon lapin.', 'On se voit ___ midi.'] } },
    { forms: ['et', 'est'], tips: { et: 'Ajoute quelque chose : on peut dire « et puis ».', est: 'Verbe être : on peut dire « était ».' }, s: {
      et: ['J’aime les pommes ___ les bananes.', 'Il fait froid ___ il neige.', 'Mon chat ___ mon chien dorment ensemble.', 'Prends ton sac ___ ta boîte à lunch.', 'Elle chante ___ elle danse.'],
      est: ['Le ciel ___ tout bleu aujourd’hui.', 'Ma sœur ___ plus grande que moi.', 'Le gâteau ___ délicieux !', 'Où ___ mon soulier ?', 'Mon père ___ parti travailler.'] } },
    { forms: ['son', 'sont'], tips: { son: 'À lui ou à elle : on peut dire « mon ».', sont: 'Verbe être : on peut dire « étaient ».' }, s: {
      son: ['Il promène ___ chien au parc.', 'Elle a oublié ___ manteau.', 'Le roi porte ___ épée.', 'Max fait ___ lit tous les matins.', 'Le bébé tient ___ toutou.'],
      sont: ['Les fleurs ___ jolies.', 'Mes amis ___ arrivés.', 'Où ___ mes bottes ?', 'Les élèves ___ en récréation.', 'Ces bonbons ___ trop sucrés.'] } },
    { forms: ['on', 'ont'], tips: { on: 'Veut dire « nous » ou « quelqu’un » : on peut dire « il ».', ont: 'Verbe avoir : on peut dire « avaient ».' }, s: {
      on: ['___ va au cinéma ce soir.', 'Demain, ___ ira à la plage.', '___ entend les oiseaux chanter.', 'Est-ce qu’___ peut jouer dehors ?', '___ a gagné la partie !'],
      ont: ['Mes cousins ___ un grand jardin.', 'Les chats ___ peur de l’eau.', 'Ils ___ fini leurs devoirs.', 'Les joueurs ___ marqué trois buts.', 'Elles ___ trouvé un trésor.'] } },
    { forms: ['ou', 'où'], tips: { ou: 'Un choix : on peut dire « ou bien ».', 'où': 'Un endroit : « où » pose une question de place.' }, s: {
      ou: ['Veux-tu du jus ___ du lait ?', 'On joue dehors ___ dans le salon ?', 'Rouge ___ bleu, quelle couleur préfères-tu ?', 'Tu peux lire ___ dessiner.', 'Viens lundi ___ mardi.'],
      'où': ['___ est ma tuque ?', 'Je ne sais pas ___ il habite.', 'C’est le parc ___ on joue souvent.', 'D’___ viens-tu ?', '___ vas-tu cet été ?'] } },
    { forms: ['ce', 'se'], tips: { ce: 'Montre quelque chose : ce chien, ce que…', se: 'Devant un verbe : il se lave (je me lave).' }, s: {
      ce: ['___ chien est très gentil.', 'J’aime ___ livre.', 'Regarde ___ que j’ai trouvé !', '___ matin, il pleut.', 'Tout ___ que tu dis est vrai.'],
      se: ['Le chat ___ lave avec sa langue.', 'Ils ___ disputent encore !', 'Elle ___ cache derrière l’arbre.', 'Les enfants ___ lèvent tôt.', 'Il ___ prépare pour le match.'] } },
    { forms: ['mes', 'mais', 'met', 'mets'], tips: { mes: 'À moi : on peut dire « mes … à moi ».', mais: 'Veut dire « pourtant ».', met: 'Verbe mettre avec il, elle ou on.', mets: 'Verbe mettre avec je ou tu.' }, s: {
      mes: ['J’ai perdu ___ lunettes.', '___ parents sont gentils.', 'Je range ___ jouets.', '___ amis viennent jouer.', 'J’adore ___ nouvelles bottes.'],
      mais: ['Je voudrais jouer, ___ il pleut.', 'Il est petit ___ très fort.', 'C’est bon, ___ c’est trop chaud !', 'J’ai couru vite, ___ j’ai perdu.', 'Elle est fatiguée ___ contente.'],
      met: ['Il ___ son manteau.', 'Maman ___ la table.', 'Elle ___ ses bottes pour sortir.', 'Le chef ___ du sel dans la soupe.', 'Mon frère ___ toujours de la musique.'],
      mets: ['Je ___ mon pyjama.', 'Tu ___ ton casque pour faire du vélo.', '___ ta tuque, il fait froid !', 'Je ___ les assiettes dans l’évier.', 'Est-ce que tu ___ du sucre dans ton lait ?'] } },
    { forms: ['la', 'là', "l'a", "l'as"], tips: { la: 'Devant un nom (la pomme) ou pour remplacer (je la vois).', 'là': 'Un endroit : ici, là-bas.', "l'a": 'L’ + avoir avec il ou elle : on peut dire « l’avait ».', "l'as": 'L’ + avoir avec tu : tu l’as.' }, s: {
      la: ['___ neige tombe doucement.', 'J’ouvre ___ fenêtre.', 'Ma poupée ? Je ___ cherche partout.', '___ maîtresse est gentille.', 'Je ___ vois au loin.'],
      'là': ['Mets ton sac ___.', 'Il est ___-bas, près de l’arbre.', 'Viens ici, pas ___ !', 'Je reste ___ jusqu’à ce soir.', 'Qui est ___ ?'],
      "l'a": ['Le ballon ? Paul ___ lancé.', 'Ce dessin, elle ___ fait seule.', 'Mon chat ? Le chien ___ poursuivi.', 'Cette histoire, papa ___ racontée hier.', 'Le gâteau ? Il ___ mangé.'],
      "l'as": ['Ton livre, tu ___ fini ?', 'Ta clé, tu ___ trouvée ?', 'Tu ___ vu, ce film ?', 'Ce jeu, tu ___ aimé ?', 'Ta lettre, tu ___ écrite ?'] } },
    { forms: ['peu', 'peut', 'peux'], tips: { peu: 'Pas beaucoup.', peut: 'Verbe pouvoir avec il, elle ou on.', peux: 'Verbe pouvoir avec je ou tu.' }, s: {
      peu: ['Il reste un ___ de lait.', 'J’ai ___ de temps.', 'Mange un ___ de soupe.', 'Il y a ___ de neige cette année.', 'Attends un ___ !'],
      peut: ['Il ___ courir très vite.', 'Elle ___ venir avec nous.', 'On ___ jouer dehors ?', 'Mon chien ___ sauter haut.', 'Personne ne ___ entrer.'],
      peux: ['Je ___ t’aider.', 'Tu ___ venir chez moi.', 'Est-ce que je ___ avoir un biscuit ?', 'Tu ne ___ pas sortir ce soir.', 'Je ___ nager sous l’eau.'] } },
    { forms: ['leur', 'leurs'], tips: { leur: 'Une seule chose à eux, ou « à eux » devant un verbe.', leurs: 'Plusieurs choses à eux (avec un s).' }, s: {
      leur: ['Les enfants ont perdu ___ ballon.', 'Je ___ donne des bonbons.', 'Ils aiment ___ maison.', 'Dis-___ bonjour !', 'Les oiseaux ont construit ___ nid.'],
      leurs: ['Ils rangent ___ jouets.', 'Les élèves ouvrent ___ cahiers.', 'Mes voisins promènent ___ chiens.', 'Elles ont mis ___ bottes.', 'Les joueurs lacent ___ patins.'] } }
  ];
  const fix = t => t.replace(/'/g, '’');
  // phrases et trucs de la banque pour des formes données (même si le groupe est plus petit)
  H.fromBank = forms => {
    const fs = forms.map(norm); const tips = {}; const s = [];
    BANK.forEach(g => {
      const inter = g.forms.filter(f => fs.includes(f));
      if (inter.length < Math.min(2, fs.length)) return;
      inter.forEach(f => { if (!tips[f]) tips[f] = g.tips[f]; (g.s[f] || []).forEach(t => { if (!s.some(x => x.t === t)) s.push({ t: fix(t), a: f }); }); });
    });
    return { tips, s };
  };

  // ---------- format texte pour le parent : « *Ces* souliers-là… »
  H.toLines = g => g.s.map(x => { const start = /^___/.test(x.t); const w = pretty(start ? cap(x.a) : x.a); return x.t.replace('___', '*' + w + '*'); }).join('\n');
  H.fromLines = (txt, forms) => {
    const fs = forms.map(norm); const out = []; const bad = [];
    String(txt || '').split('\n').map(l => l.trim()).filter(Boolean).forEach(l => {
      const m = l.match(/\*([^*]+)\*/);
      const a = m && norm(m[1]);
      if (!m || !fs.includes(a)) { bad.push(l); return; }
      out.push({ t: l.replace(m[0], '___'), a });
    });
    return { s: out, bad };
  };

  // ---------- jeux
  H.games = {
    bonmot: { n: 'Le bon mot', d: 'Choisis le bon homophone pour compléter la phrase', ic: 'o' },
    detective: { n: 'Détective des fautes', d: 'Bien écrit ou pas ? Trouve et corrige les erreurs', ic: 'i' },
    ecris: { n: 'Écris le mot', d: 'Écoute la phrase et écris l’homophone qui manque', ic: 'X' }
  };
  H.items = lists => {
    const out = [];
    lists.forEach(l => (l.groups || []).forEach(g => {
      const forms = g.forms.map(norm);
      (g.s || []).forEach(x => { if (forms.includes(x.a) && /___/.test(x.t)) out.push({ t: x.t, a: x.a, forms, tips: g.tips || {} }); });
    }));
    return out;
  };
  H.forms = lists => { const s = new Set(); lists.forEach(l => (l.groups || []).forEach(g => g.forms.forEach(f => s.add(norm(f))))); return [...s]; };
  const mast = pid => { const m = U.clone(S.doc('mastery', pid) || { w: {} }); m.h = m.h || {}; return m; };
  H.score = (m, f) => (m && m.h && m.h[f] && m.h[f].s) || 0;
  const mark = (m, f, ok) => {
    const e = m.h[f] || (m.h[f] = { s: 0, n: 0, ok: 0, last: 0 });
    e.n++; if (ok) { e.ok++; e.s = Math.min(5, e.s + .5); } else e.s = Math.max(0, e.s - .8);
    e.last = Date.now();
  };
  // tirage : on insiste sur les formes moins réussies, sans répéter les phrases
  const pick = (items, m, n) => {
    const pool = items.slice(); const out = [];
    while (out.length < n && items.length) {
      if (!pool.length) pool.push(...items);
      const it = U.weighted(pool, x => 6 - H.score(m, x.a) + 1);
      out.push(it); pool.splice(pool.indexOf(it), 1);
    }
    return out;
  };
  const fill = (it, w, cls) => {
    const start = /^___/.test(it.t);
    const word = pretty(start ? cap(w) : w);
    return U.esc(it.t).replace('___', `<b class="${cls}">${U.esc(word)}</b>`);
  };
  const spoken = it => it.t.replace('___', /^___/.test(it.t) ? cap(it.a) : it.a).replace(/'/g, '’');
  const tip = it => it.tips[it.a] ? `<div class="htip">💡 <b>${U.esc(pretty(it.a))}</b> : ${U.esc(it.tips[it.a])}</div>` : '';

  function makeRun(id, p, items) { return { mode: 'h-' + id, subject: 'fr', correct: 0, total: 0, combo: 0, maxCombo: 0, loot: {}, t0: Date.now(), m: mast(p.id), n: items }; }
  function shell(id, p, n) {
    const sh = G.shell({ title: H.games[id].n, onQuit: () => BG.app.go('francais') });
    sh.scene.innerHTML = `<div class="frscene"><div class="miner">${B.avatarSVG(p.avatar, p.tool)}</div><div class="wprog">${Array.from({ length: n }, () => `<i style="background-image:url(${B.texURL('s')})"></i>`).join('')}</div></div>`;
    return sh;
  }
  function gain(R, sh, p, it, ok, k) {
    R.total++; mark(R.m, it.a, ok);
    const el = U.$$('.wprog i', sh.scene)[k];
    if (el) { el.style.backgroundImage = `url(${B.texURL(ok ? U.pick(['o', 'X', 'J', 'O']) : 'n')})`; el.classList.add('done'); }
    if (ok) {
      R.correct++; R.combo++; R.maxCombo = Math.max(R.maxCombo, R.combo); sh.setScore(R.correct); sh.setCombo(R.combo); F.good(R.combo);
      const c = P.loot(.4 + R.combo / 8, p.tool); R.loot[c] = (R.loot[c] || 0) + 1;
      if (el) F.shatter(el, c, 8);
      if (R.combo === 5 || R.combo === 10) { F.float(sh.qcard, 'COMBO x' + R.combo + ' !', '#ffd21f'); F.levelUp(); }
      sh.qcard.classList.add('ok');
    } else { R.combo = 0; sh.setCombo(0); F.bad(); F.shake(sh.qcard); sh.qcard.classList.add('ko'); (R.miss = R.miss || []).push(it.t ? it.t.replace('___', pretty(it.a)) : pretty(it.a)); }
  }
  function finish(R, sh, p, extra) {
    if (!sh.alive || R.finished) return; R.finished = true;
    R.ms = Date.now() - R.t0; R.win = R.total > 0 && R.correct / R.total >= .7;
    S.saveDoc('mastery', p.id, R.m);
    R.extra = extra || `${R.correct} bonne${R.correct > 1 ? 's' : ''} réponse${R.correct > 1 ? 's' : ''} sur ${R.total}`;
    setTimeout(() => { if (!sh.alive) return; sh.close(); BG.app.results(R, p); }, 600);
  }

  H.start = (id, p, lists) => {
    G.cleanup();
    const items = H.items(lists);
    if (!items.length) return;
    ({ bonmot, detective, ecris })[id](p, items);
  };

  // ---------- 1. Le bon mot : phrase à trous, choix parmi les homophones du groupe
  function bonmot(p, items) {
    const R = makeRun('bonmot', p, 12);
    const rounds = pick(items, R.m, Math.min(12, Math.max(8, items.length)));
    const sh = shell('bonmot', p, rounds.length);
    let k = 0;
    const next = () => {
      if (!sh.alive) return;
      sh.hideFeed(); sh.qcard.classList.remove('ok', 'ko'); sh.help.innerHTML = '';
      if (k >= rounds.length) return finish(R, sh, p);
      const it = rounds[k];
      sh.qtext.innerHTML = `<div class="hsent">${fill(it, '?', 'hblank')}</div>`;
      const ch = G.choices(sh.answer, it.forms.map(pretty), val => {
        const ok = norm(val) === it.a;
        gain(R, sh, p, it, ok, k); ch.mark(val, ok); if (!ok) ch.reveal(pretty(it.a));
        sh.qtext.innerHTML = `<div class="hsent">${fill(it, it.a, ok ? 'hblank ok' : 'hblank ko')}</div>`;
        if (ok) sh.help.innerHTML = tip(it);
        else sh.showFeed(`La bonne réponse : <b class="sol">${U.esc(pretty(it.a))}</b>${tip(it)}`, false);
        k++; setTimeout(next, ok ? 1500 : 3200);
      });
    };
    next();
  }

  // ---------- 2. Détective : la phrase est-elle bien écrite ? si non, corrige-la
  function detective(p, items) {
    const R = makeRun('detective', p, 12);
    const rounds = pick(items, R.m, Math.min(12, Math.max(8, items.length)));
    const sh = shell('detective', p, rounds.length);
    let k = 0, found = 0;
    const next = () => {
      if (!sh.alive) return;
      sh.hideFeed(); sh.qcard.classList.remove('ok', 'ko'); sh.help.innerHTML = '';
      if (k >= rounds.length) return finish(R, sh, p, `${found} erreur${found > 1 ? 's' : ''} trouvée${found > 1 ? 's' : ''} · ${R.correct} bonne${R.correct > 1 ? 's' : ''} réponse${R.correct > 1 ? 's' : ''} sur ${R.total}`);
      const it = rounds[k];
      const wrong = Math.random() < .55 && it.forms.length > 1;
      const shown = wrong ? U.pick(it.forms.filter(f => f !== it.a)) : it.a;
      sh.qtext.innerHTML = `<div class="hask">🔎 Ce mot est-il bien écrit ?</div><div class="hsent">${fill(it, shown, 'hword')}</div>`;
      sh.answer.innerHTML = `<div class="choices two"><button class="choice hyes" style="--tex:url(${B.texURL('o')})"><span>✔ Bien écrit</span></button><button class="choice hno" style="--tex:url(${B.texURL('n')})"><span>✘ Erreur !</span></button></div>`;
      let done = false;
      const judge = sayWrong => {
        if (done) return; done = true;
        const right = sayWrong === wrong;
        if (!wrong) {
          gain(R, sh, p, it, right, k);
          sh.qtext.innerHTML = `<div class="hsent">${fill(it, it.a, right ? 'hblank ok' : 'hblank ko')}</div>`;
          if (right) sh.help.innerHTML = '✔ Oui, c’était bien écrit !' + tip(it);
          else sh.showFeed(`C’était bien écrit : <b class="sol">${U.esc(pretty(it.a))}</b>${tip(it)}`, false);
          k++; return setTimeout(next, right ? 1500 : 3200);
        }
        if (!right) {
          gain(R, sh, p, it, false, k);
          sh.qtext.innerHTML = `<div class="hsent">${fill(it, it.a, 'hblank ko')}</div>`;
          sh.showFeed(`Il y avait une erreur ! On écrit <b class="sol">${U.esc(pretty(it.a))}</b>, pas « ${U.esc(pretty(shown))} ».${tip(it)}`, false);
          k++; return setTimeout(next, 3400);
        }
        // erreur trouvée : on la corrige
        found++; F.pop();
        sh.qtext.innerHTML = `<div class="hask">🎯 Bien vu ! Quel mot faut-il écrire ?</div><div class="hsent">${fill(it, shown, 'hword struck')}</div>`;
        const ch = G.choices(sh.answer, it.forms.filter(f => f !== shown).map(pretty), val => {
          const ok = norm(val) === it.a;
          gain(R, sh, p, it, ok, k); ch.mark(val, ok); if (!ok) ch.reveal(pretty(it.a));
          sh.qtext.innerHTML = `<div class="hsent">${fill(it, it.a, ok ? 'hblank ok' : 'hblank ko')}</div>`;
          if (ok) sh.help.innerHTML = tip(it); else sh.showFeed(`On écrit <b class="sol">${U.esc(pretty(it.a))}</b>${tip(it)}`, false);
          k++; setTimeout(next, ok ? 1500 : 3200);
        });
      };
      U.$('.hyes', sh.answer).onclick = () => judge(false);
      U.$('.hno', sh.answer).onclick = () => judge(true);
      G.key(e => { if (done) return; if (e.key === 'ArrowLeft' || e.key === '1') judge(false); if (e.key === 'ArrowRight' || e.key === '2') judge(true); });
    };
    next();
  }

  // ---------- 3. Écris le mot : la phrase est lue, l'enfant écrit l'homophone
  function ecris(p, items) {
    const R = makeRun('ecris', p, 10);
    const rounds = pick(items, R.m, Math.min(10, Math.max(6, items.length)));
    const sh = shell('ecris', p, rounds.length);
    const voice = FR.hasVoice();
    let k = 0;
    const next = () => {
      if (!sh.alive) return;
      FR.stop(); sh.hideFeed(); sh.qcard.classList.remove('ok', 'ko');
      if (k >= rounds.length) return finish(R, sh, p);
      const it = rounds[k];
      sh.qtext.innerHTML = `<div class="hsent">${fill(it, '?', 'hblank')}</div><div class="hforms">${it.forms.map(f => `<span>${U.esc(pretty(f))}</span>`).join('')}</div>`;
      sh.help.innerHTML = voice ? `<button class="hint">${B.icons.sound} Écouter la phrase</button>` : '';
      if (voice) { U.$('.hint', sh.help).onclick = () => FR.say(spoken(it)); setTimeout(() => { if (sh.alive) FR.say(spoken(it)); }, 350); }
      FR.textInput(sh.answer, v => {
        const ok = norm(v) === it.a;
        gain(R, sh, p, it, ok, k);
        sh.qtext.innerHTML = `<div class="hsent">${fill(it, it.a, ok ? 'hblank ok' : 'hblank ko')}</div>`;
        if (ok) sh.help.innerHTML = tip(it);
        else sh.showFeed(`On écrit <b class="sol">${U.esc(pretty(it.a))}</b>${v ? ` (tu as écrit « ${U.esc(v)} »)` : ''}${tip(it)}`, false);
        k++; setTimeout(next, ok ? 1600 : 3400);
      }, 'Écris le mot qui manque…');
    };
    next();
  }
}
