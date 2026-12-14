/* Bloc-Génies — application : écrans, navigation, récompenses */
{
  const U = BG.u, B = BG.blocks, F = BG.fx, M = BG.math, P = BG.prog, S = BG.store, G = BG.games, FR = BG.fr, I = BG.island, PA = BG.parent;
  const A = BG.app = {};
  const view = () => U.$('#view');
  let curId = null, route = '', last = null;
  const LSK = 'blocgenies.device';
  const dev = (() => { try { return JSON.parse(localStorage.getItem(LSK)) || {}; } catch (e) { return {}; } })();
  const saveDev = () => { try { localStorage.setItem(LSK, JSON.stringify(dev)); } catch (e) {} };

  A.cur = () => curId ? S.profile(curId) : null;
  A.forgetProfile = id => { if (curId === id) { curId = null; dev.cur = null; saveDev(); } };

  // ---------- modale, confirmation, question, toasts
  let modalClose = null;
  A.modal = (title, html, opts = {}) => {
    A.closeModal(true);
    const root = U.$('#modal');
    root.innerHTML = `<div class="mback"></div><div class="mbox${opts.wide ? ' wide' : ''}" role="dialog" aria-modal="true" aria-label="${U.esc(title)}"><div class="mhead"><h2>${U.esc(title)}</h2><button class="hbtn mx" aria-label="Fermer">✕</button></div><div class="mbody">${html}</div></div>`;
    root.hidden = false;
    const box = U.$('.mbox', root);
    modalClose = opts.onClose || null;
    U.$('.mx', root).onclick = () => A.closeModal();
    U.$('.mback', root).onclick = () => { if (!opts.sticky) A.closeModal(); };
    const esc = e => { if (e.key === 'Escape') A.closeModal(); };
    addEventListener('keydown', esc); box.addEventListener('mclose', () => removeEventListener('keydown', esc));
    return box;
  };
  A.closeModal = (silent) => {
    const root = U.$('#modal'); if (root.hidden) return;
    const box = U.$('.mbox', root); box && box.dispatchEvent(new Event('mclose'));
    root.hidden = true; root.innerHTML = '';
    const f = modalClose; modalClose = null; if (!silent && f) f();
  };
  A.confirm = (title, text, yes = 'Oui', no = 'Non') => new Promise(res => {
    const m = A.modal(title, `<p>${U.esc(text)}</p><div class="mact"><button class="btn ghost" data-n>${U.esc(no)}</button><button class="btn" data-y>${U.esc(yes)}</button></div>`, { onClose: () => res(false) });
    U.$('[data-y]', m).onclick = () => { A.closeModal(true); res(true); };
    U.$('[data-n]', m).onclick = () => { A.closeModal(true); res(false); };
  });
  A.ask = (title, def = '') => new Promise(res => {
    const m = A.modal(title, `<form class="askf"><input class="askin" maxlength="40" value="${U.esc(def)}" autocomplete="off"><div class="mact"><button type="button" class="btn ghost" data-n>Annuler</button><button class="btn" type="submit">OK</button></div></form>`, { onClose: () => res(null) });
    const inp = U.$('.askin', m); setTimeout(() => { inp.focus(); inp.select(); }, 50);
    U.$('form', m).onsubmit = e => { e.preventDefault(); const v = inp.value.trim(); A.closeModal(true); res(v || null); };
    U.$('[data-n]', m).onclick = () => { A.closeModal(true); res(null); };
  });
  A.toast = (text, kind = '') => {
    const t = document.createElement('div'); t.className = 'toast ' + kind; t.textContent = text;
    U.$('#toasts').appendChild(t);
    setTimeout(() => t.classList.add('out'), 2600); setTimeout(() => t.remove(), 3100);
  };
  A.questToasts = list => (list || []).forEach((q, k) => setTimeout(() => { A.toast(`${q.bonus ? '🏆' : '✅'} ${q.t} +${q.gems} gemmes`, 'quest'); F.coin(); }, k * 700));

  // ---------- barre du haut
  A.topbar = () => {
    const p = A.cur(); const t = U.$('#top');
    if (!p || route === 'profils' || route === '') { t.hidden = true; return; }
    t.hidden = false;
    const li = P.levelInfo(p.xp);
    t.innerHTML = `
      <a class="tme" href="#accueil" aria-label="Accueil">${B.avatarSVG(p.avatar, 0, 'avatar tiny')}<span class="tname">${U.esc(p.name)}</span></a>
      <div class="tlvl" title="${U.esc(li.rank)}"><b>${li.level}</b><div class="xpbar"><i style="width:${li.into / li.need * 100}%"></i></div></div>
      <div class="tstat gems" id="tGems">${B.icons.gem}<b>${p.gems}</b></div>
      <div class="tstat fire ${p.streak.last === U.today() ? 'lit' : ''}" title="Jours de suite">${B.icons.fire}<b>${p.streak.n}</b></div>
      <button class="hbtn snd" aria-label="Son">${F.sound ? '🔊' : '🔈'}</button>
      <a class="hbtn" href="#profils" aria-label="Changer de joueur">👥</a>`;
    U.$('.snd', t).onclick = () => { F.sound = !F.sound; dev.sound = F.sound; saveDev(); if (!F.sound) F.setMusic(false); A.topbar(); F.click(); };
  };

  // ---------- navigation
  A.go = r => { if (location.hash.slice(1) === r) render(); else location.hash = r; };
  addEventListener('hashchange', render);
  function render() {
    G.cleanup(); A.closeModal(true);
    const g = U.$('#game'); if (!g.hidden) { g.hidden = true; g.innerHTML = ''; document.body.classList.remove('ingame'); }
    route = location.hash.slice(1);
    const p = A.cur();
    if (!p && route !== 'parent') route = 'profils';
    if (route === 'parent') return parentRoute();
    if (p) { P.ensureDay(p); }
    const fn = { profils, accueil, maths, francais, ile, boutique, perso, succes, carte }[route] || accueil;
    if (!fn) route = 'accueil';
    document.body.dataset.route = route;
    fn(view(), p);
    A.topbar();
    scrollTo(0, 0);
  }
  async function parentRoute() {
    document.body.dataset.route = 'parent'; route = 'parent';
    U.$('#top').hidden = true;
    view().innerHTML = `<div class="page"><div class="ptitle"><a class="btn sm ghost" href="${A.cur() ? '#accueil' : '#profils'}">← Retour</a><h1>Zone parent</h1></div><div class="lockwait muted">Entre ton code…</div></div>`;
    const ok = await PA.unlock();
    if (route !== 'parent') return;
    if (!ok) { A.go(A.cur() ? 'accueil' : 'profils'); return; }
    view().innerHTML = `<div class="page"><div class="ptitle"><a class="btn sm ghost" href="${A.cur() ? '#accueil' : '#profils'}">← Retour</a><h1>Zone parent</h1></div><div id="pRoot"></div></div>`;
    PA.render(U.$('#pRoot'));
  }

  // ---------- choix du joueur
  function profils(root) {
    route = 'profils'; document.body.dataset.route = 'profils';
    const kids = S.profiles();
    const waiting = !kids.length && !S.confirmed;
    root.innerHTML = `
      <div class="hero">
        <h1 class="logo"><span>BLOC</span><span>GÉNIES</span></h1>
        <p class="tag">Maths et français dans un monde en blocs</p>
        ${waiting ? `<div class="panel center"><span class="spin"></span> Connexion à ta sauvegarde…</div>` :
        kids.length ? `<div class="kids">${kids.map(k => { const li = P.levelInfo(k.xp); return `<button class="kid" data-id="${U.esc(k.id)}"><div class="kidav">${B.avatarSVG(k.avatar, k.tool)}</div><b>${U.esc(k.name)}</b><small>Niveau ${li.level} · ${U.esc(li.rank)}</small>${k.streak.n ? `<span class="kfire">${B.icons.fire}${k.streak.n}</span>` : ''}</button>`; }).join('')}</div>
          <p class="who">Qui joue ?</p>` :
        `<div class="panel center welcome"><h2>Bienvenue !</h2><p>Un parent crée un code secret, puis un profil pour chaque enfant.</p><button class="btn big" id="start">Commencer</button></div>`}
        <div class="pfoot"><a class="btn ghost sm" href="#parent">${B.icons.lock} Zone parent</a>
        ${S.mode === 'local' ? '<span class="offline">Hors ligne : progrès gardés sur cet appareil</span>' : ''}</div>
      </div>
      <div class="ground"></div>`;
    U.$$('.kid', root).forEach(b => b.onclick = () => { F.click(); curId = b.dataset.id; dev.cur = curId; saveDev(); A.go('accueil'); });
    const st = U.$('#start', root);
    if (st) st.onclick = async () => {
      F.click();
      if (!(await PA.unlock())) return;
      const addLoop = async () => {
        await PA.newKid();
        render();
        if (await A.confirm('Ajouter un autre enfant ?', 'Tu pourras aussi en ajouter plus tard dans la zone parent.', 'Oui', 'Plus tard')) addLoop();
      };
      addLoop();
    };
  }

  // ---------- accueil
  function accueil(root, p) {
    const li = P.levelInfo(p.xp);
    const q = p.quests;
    const lists = S.lists(p.id);
    root.innerHTML = `
      <div class="page home">
        <section class="stage">
          <a class="pedestal" href="#perso" aria-label="Changer mon perso">${B.avatarSVG(p.avatar, p.tool, 'avatar avbig')}<div class="ped" style="background-image:url(${B.texURL('g', 'side')})"></div></a>
          <div class="hello">
            <h1>Salut ${U.esc(p.name)} !</h1>
            <p class="rank">${U.esc(li.rank)} · niveau ${li.level}</p>
            <a class="btn sm ghost editav" href="#perso">✏️ Changer mon perso</a>
            <div class="xpbig"><i style="width:${li.into / li.need * 100}%"></i><span>${li.into} / ${li.need} XP</span></div>
            <p class="muted">${p.streak.last === U.today() ? `🔥 ${p.streak.n} jour${p.streak.n > 1 ? 's' : ''} de suite. Bravo !` : p.streak.n ? `Joue aujourd’hui pour garder ta série de ${p.streak.n} jour${p.streak.n > 1 ? 's' : ''} !` : 'Joue une partie pour allumer ta série 🔥'}</p>
          </div>
        </section>
        <section class="big2">
          <a class="bigcard math" href="#maths"><div class="bc-ic">${B.img('o', 'blk huge')}</div><div><h2>Mine des maths</h2><p>Tables, divisions, facteurs</p></div></a>
          <a class="bigcard fr" href="#francais"><div class="bc-ic">${B.img('p', 'blk huge')}</div><div><h2>Village des mots</h2><p>${lists.length ? `${lists[0].words.length} mots à pratiquer` : 'Ta liste de mots'}</p></div></a>
        </section>
        <section class="quests panel">
          <h2>Quêtes du jour</h2>
          ${q.list.map(x => `<div class="quest ${x.done ? 'done' : ''}"><div class="qinfo"><b>${U.esc(x.t)}</b><div class="qbar"><i style="width:${x.v / x.g * 100}%"></i></div></div><span class="qrew">${x.done ? '✔' : `+${x.gems}`}${B.icons.gem}</span></div>`).join('')}
          <p class="muted small">Réussis les 3 quêtes pour un bonus de 30 gemmes.</p>
        </section>
        <section class="tiles4">
          <a class="tcard" href="#ile">${B.img('g', 'blk big')}<b>Mon île</b></a>
          <a class="tcard" href="#boutique">${B.icons.gem}<b>Boutique</b></a>
          <a class="tcard" href="#perso">${B.avatarSVG(p.avatar, 0, 'avatar tiny')}<b>Mon perso</b></a>
          <a class="tcard" href="#succes">${B.icons.star}<b>Succès</b></a>
        </section>
      </div>`;
  }

  // ---------- maths
  const OPN = { mul: '×', div: '÷', fac: 'facteurs' };
  function settingsSummary(s) {
    const t = s.tables.slice().sort((a, b) => a - b);
    const ops = Object.keys(s.ops).filter(k => s.ops[k]).map(k => OPN[k]).join(' · ');
    return `${ops} · tables ${t.length > 6 ? t[0] + ' à ' + t[t.length - 1] : t.join(', ')}${s.ops.fac ? ` · facteurs ${s.facMin} à ${s.facMax}` : ''} · ${s.count} questions${s.qTime ? ' · ' + s.qTime + ' s' : ''}${s.answer === 'choice' ? ' · choix' : ''}`;
  }
  function maths(root, p) {
    const s = M.norm(p.math);
    const modes = G.mathModes;
    root.innerHTML = `
      <div class="page">
        <div class="ptitle"><a class="btn sm ghost" href="#accueil">← Accueil</a><h1>Mine des maths</h1></div>
        <div class="panel setsum"><div><b>Mission</b><div class="muted">${U.esc(settingsSummary(s))}</div></div>
          <button class="btn" id="openSet">${p.locked ? B.icons.lock + ' Réglages' : '⚙ Réglages'}</button></div>
        ${(p.presets || []).length ? `<div class="presets scroll">${p.presets.map((pr, i) => `<button class="chip" data-pr="${i}">${U.esc(pr.name)}</button>`).join('')}</div>` : ''}
        <div class="modes">
          ${Object.entries(modes).map(([id, m]) => `<button class="mode" data-m="${id}" style="--tex:url(${B.texURL(m.ic)})"><div class="mic">${id === 'boss' ? B.golemSVG(p.records.bossLvl || 0, 'gmini') : B.img(m.ic, 'blk big')}</div><div><h3>${U.esc(m.n)}</h3><p>${U.esc(m.d)}</p>${rec(id, p)}</div></button>`).join('')}
          <a class="mode" href="#carte" style="--tex:url(${B.texURL('X')})"><div class="mic">${B.img('X', 'blk big')}</div><div><h3>Carte au trésor</h3><p>Tes tables en blocs : de la pierre au cristal</p></div></a>
        </div>
      </div>`;
    U.$('#openSet', root).onclick = () => A.mathSettingsModal(p, false, () => maths(root, A.cur()));
    U.$$('[data-pr]', root).forEach(b => b.onclick = () => { if (p.locked) { A.toast('Les réglages sont verrouillés par un parent.'); return; } p.math = U.clone(p.presets[+b.dataset.pr].s); S.saveProfile(p); F.click(); A.toast('Préréglage chargé : ' + p.presets[+b.dataset.pr].name); maths(root, p); });
    U.$$('[data-m]', root).forEach(b => b.onclick = () => { F.click(); startMath(b.dataset.m); });
  }
  function rec(id, p) {
    const r = p.records || {};
    if (id === 'sprint' && r.sprint) return `<span class="mrec">Record : ${r.sprint}</span>`;
    if (id === 'boss') return `<span class="mrec">Golem niv. ${(r.bossLvl || 0) + 1}</span>`;
    if (id === 'mine' && r.mineDepth) return `<span class="mrec">Record : ${r.mineDepth} m</span>`;
    if (id === 'obby' && r.obby) return `<span class="mrec">${r.obby} parcours réussi${r.obby > 1 ? 's' : ''}</span>`;
    return '';
  }
  function startMath(id, override) {
    const p = A.cur(); if (!p) return;
    if (override) { const saved = p.math; p.math = override; last = { kind: 'math', id, override }; G.startMath(id, p); p.math = saved; return; }
    last = { kind: 'math', id }; G.startMath(id, p);
  }

  // panneau des réglages
  let setTab = 'mul';
  A.mathSettingsModal = (p, parentMode, after) => {
    if (!A._setOpen) setTab = (p.math && p.math.ops && p.math.ops.fac && !p.math.ops.mul && !p.math.ops.div) ? 'fac' : 'mul';
    A._setOpen = false;
    if (p.locked && !parentMode) {
      const m = A.modal('Réglages verrouillés', `<p>Un parent a choisi tes réglages de mission.</p><p class="muted">${U.esc(settingsSummary(M.norm(p.math)))}</p><div class="mact"><button class="btn" data-ok>OK</button></div>`);
      U.$('[data-ok]', m).onclick = () => A.closeModal(); return;
    }
    const s = M.norm(p.math);
    const seg = (key, opts) => `<div class="seg" data-k="${key}">${opts.map(([v, l]) => `<button type="button" data-v="${v}" class="${String(s[key]) === String(v) ? 'on' : ''}">${l}</button>`).join('')}</div>`;
    const tog = (path, label) => { const [a, b] = path.split('.'); const v = b ? s[a][b] : s[a]; return `<button type="button" class="tog ${v ? 'on' : ''}" data-t="${path}">${label}</button>`; };
    const maxT = Math.max(12, s.maxFactor, ...s.tables);
    const m = A.modal(parentMode ? `Réglages maths de ${p.name}` : 'Réglages de mission', `
      <div class="ptabs stabs">${[['mul', '✖️ Tables ÷'], ['fac', '🔢 Facteurs'], ['partie', '🎮 Partie']].map(([k, n]) => `<button type="button" class="ptab ${setTab === k ? 'on' : ''}" data-st="${k}">${n}</button>`).join('')}</div>
      <div class="sset">
        <section data-sec="mul">
        <p class="muted small">Multiplications et divisions pratiquées dans les parties de tables.</p>
        <div class="togs">${tog('ops.mul', '× Multiplications')}${tog('ops.div', '÷ Divisions')}</div>
        <h3>Tables</h3>
        <div class="tables" id="tbls">${Array.from({ length: (maxT > 12 ? 20 : 12) + 1 }, (_, n) => `<button type="button" class="tb ${s.tables.includes(n) ? 'on' : ''}" data-n="${n}">${n}</button>`).join('')}</div>
        <div class="row-btns"><button type="button" class="chip" data-tb="all">Toutes</button><button type="button" class="chip" data-tb="none">Aucune</button><button type="button" class="chip" data-tb="easy">Faciles (2, 5, 10)</button><button type="button" class="chip" data-tb="hard">Difficiles (6 à 9)</button><button type="button" class="chip" data-tb="ext">${maxT > 12 ? 'Jusqu’à 12' : 'Jusqu’à 20'}</button></div>
        <h3>Multiplier jusqu’à</h3>${seg('maxFactor', [[10, '× 10'], [12, '× 12'], [15, '× 15'], [20, '× 20']])}
        <h3>Ordre</h3>${seg('order', [['mix', 'Mélangé'], ['seq', 'En ordre']])}
        <div class="togs">${tog('missing', 'Nombre manquant (? × 7 = 56)')}${tog('swap', 'Inverser (3 × 7 et 7 × 3)')}${tog('divRemainder', 'Divisions avec reste')}</div>
        </section>
        <section data-sec="fac">
        <p class="muted small">Le jeu « Minerais de facteurs » utilise toujours ces réglages. Tu peux aussi mêler des facteurs aux parties de tables.</p>
        <div class="togs">${tog('ops.fac', 'Mêler des facteurs aux parties de tables')}</div>
        <h3>Types de questions</h3>
        <div class="togs">${tog('facTypes.all', 'Tous les facteurs')}${tog('facTypes.prime', 'Premier ou composé')}${tog('facTypes.pairs', 'Paires de facteurs')}${tog('facTypes.gcf', 'Plus grand facteur commun')}</div>
        <h3>Nombres à utiliser</h3><div class="frange">De <input type="number" id="facMin" inputmode="numeric" min="2" max="999" value="${s.facMin}"> à <input type="number" id="facMax" inputmode="numeric" min="2" max="999" value="${s.facMax}"></div><div class="row-btns">${[[2, 30], [2, 50], [2, 100], [2, 144]].map(([a, b]) => `<button type="button" class="chip" data-fr="${a}-${b}">${a} à ${b}</button>`).join('')}</div>
        </section>
        <section data-sec="partie">
        <h3>Nombre de questions</h3>${seg('count', [[10, '10'], [20, '20'], [30, '30'], [50, '50']])}
        <h3>Chrono par question</h3>${seg('qTime', [[0, 'Aucun'], [15, '15 s'], [10, '10 s'], [6, '6 s'], [4, '4 s']])}
        <h3>Réponse</h3>${seg('answer', [['keypad', 'Clavier'], ['choice', 'Choix multiples']])}
        <div class="togs">${tog('adaptive', 'Insister sur mes erreurs')}${tog('helper', 'Bouton indice 💡')}</div>
        ${parentMode ? `<h3>Parent</h3><label class="chk"><input type="checkbox" id="lockS" ${p.locked ? 'checked' : ''}> Verrouiller ces réglages (l’enfant ne peut pas les changer)</label>` : ''}
        <h3>Préréglages</h3>
        <div class="presets wrap">${(p.presets || []).map((pr, i) => `<span class="chip pre">${U.esc(pr.name)} <button type="button" data-del="${i}" aria-label="Supprimer">✕</button></span>`).join('') || '<span class="muted">Aucun</span>'}</div>
        <button type="button" class="btn ghost sm" id="savePre">＋ Enregistrer comme préréglage</button>
        </section>
      </div>
      <div class="mact sticky"><button class="btn ghost" data-c>Annuler</button><button class="btn" data-s>Enregistrer</button></div>`);
    const showSec = () => { U.$$('[data-sec]', m).forEach(x => x.hidden = x.dataset.sec !== setTab); U.$$('[data-st]', m).forEach(x => x.classList.toggle('on', x.dataset.st === setTab)); };
    U.$$('[data-st]', m).forEach(b => b.onclick = () => { setTab = b.dataset.st; F.click(); showSec(); });
    showSec();
    const redrawTables = () => U.$$('.tb', m).forEach(b => b.classList.toggle('on', s.tables.includes(+b.dataset.n)));
    U.$$('.seg', m).forEach(g => U.$$('button', g).forEach(b => b.onclick = () => { const k = g.dataset.k; s[k] = isNaN(+b.dataset.v) ? b.dataset.v : +b.dataset.v; U.$$('button', g).forEach(x => x.classList.toggle('on', x === b)); F.click(); }));
    U.$$('.tog', m).forEach(b => b.onclick = () => { const [a, c] = b.dataset.t.split('.'); if (c) s[a][c] = !s[a][c]; else s[a] = !s[a]; b.classList.toggle('on'); F.click(); });
    U.$$('.tb', m).forEach(b => b.onclick = () => { const n = +b.dataset.n; s.tables = s.tables.includes(n) ? s.tables.filter(x => x !== n) : [...s.tables, n]; redrawTables(); F.click(); });
    U.$$('[data-tb]', m).forEach(b => b.onclick = () => {
      const k = b.dataset.tb; const all = U.$$('.tb', m).map(x => +x.dataset.n);
      if (k === 'all') s.tables = all.filter(n => n > 0); if (k === 'none') s.tables = []; if (k === 'easy') s.tables = [2, 5, 10]; if (k === 'hard') s.tables = [6, 7, 8, 9];
      if (k === 'ext') { s.facMin = +U.$('#facMin', m).value || 2; s.facMax = +U.$('#facMax', m).value || 50; p.math = Object.assign({}, s, { tables: s.tables.filter(n => maxT > 12 ? n <= 12 : true), maxFactor: maxT > 12 ? Math.min(s.maxFactor, 12) : s.maxFactor }); if (maxT <= 12) p.math.tables = [...new Set([...s.tables, 13])]; A._setOpen = true; A.mathSettingsModal(p, parentMode, after); return; }
      redrawTables(); F.click();
    });
    U.$$('[data-fr]', m).forEach(b => b.onclick = () => { const [a, c] = b.dataset.fr.split('-'); U.$('#facMin', m).value = a; U.$('#facMax', m).value = c; F.click(); });
    const collect = () => { s.facMin = +U.$('#facMin', m).value || 2; s.facMax = +U.$('#facMax', m).value || 50; const out = M.norm(s); if (!s.tables.length) out.tables = [2]; return out; };
    U.$('#savePre', m).onclick = async () => {
      const cur = collect();
      const n = await A.ask('Nom du préréglage', 'Mes tables');
      if (!n) { A._setOpen = true; A.mathSettingsModal(p, parentMode, after); return; }
      p.presets = (p.presets || []).concat([{ name: n.slice(0, 24), s: cur }]).slice(-8);
      p.math = cur; S.saveProfile(p, true);
      A._setOpen = true; A.mathSettingsModal(p, parentMode, after);
    };
    U.$$('[data-del]', m).forEach(b => b.onclick = () => { p.presets.splice(+b.dataset.del, 1); p.math = collect(); S.saveProfile(p, true); A._setOpen = true; A.mathSettingsModal(p, parentMode, after); });
    U.$('[data-c]', m).onclick = () => A.closeModal();
    U.$('[data-s]', m).onclick = () => {
      if (!s.tables.length && (s.ops.mul || s.ops.div)) { setTab = 'mul'; showSec(); A.toast('Choisis au moins une table.'); return; }
      if (!Object.values(s.facTypes).some(Boolean)) { setTab = 'fac'; showSec(); A.toast('Choisis au moins un type de question sur les facteurs.'); return; }
      p.math = collect();
      if (parentMode) p.locked = U.$('#lockS', m).checked;
      S.saveProfile(p, true); A.closeModal(); F.coin(); A.toast('Réglages enregistrés ✔'); after && after();
    };
  };

  // carte au trésor des tables
  A.masteryGrid = (stats, n = 12, clickable = false) => {
    const lv = (a, b) => M.level(stats, a, b);
    let h = `<div class="mgrid ${clickable ? 'click' : ''}" style="--n:${n + 1}"><span class="mh">×</span>`;
    for (let b = 1; b <= n; b++) h += `<span class="mh">${b}</span>`;
    for (let a = 1; a <= n; a++) {
      h += `<button class="mh row" data-row="${a}" ${clickable ? '' : 'tabindex="-1"'}>${a}</button>`;
      for (let b = 1; b <= n; b++) { const l = lv(a, b); h += `<span class="mc" title="${a} × ${b} = ${a * b}" style="${l >= 0 ? `background-image:url(${B.texURL(M.levelBlocks[l])})` : ''}">${a * b}</span>`; }
    }
    return h + `</div><div class="mleg">${['Pas encore', 'Pierre', 'Pavé', 'Fer', 'Or', 'Cristal'].map((t, i) => `<span><i style="${i ? `background-image:url(${B.texURL(M.levelBlocks[i - 1])})` : ''}"></i>${t}</span>`).join('')}</div>`;
  };
  function carte(root, p) {
    const st = S.doc('stats', p.id) || { facts: {} };
    root.innerHTML = `<div class="page"><div class="ptitle"><a class="btn sm ghost" href="#maths">← Mine</a><h1>Carte au trésor</h1></div>
      <div class="panel"><p>Chaque case devient plus précieuse quand tu connais le fait par cœur et vite. Touche un numéro de rangée pour miner cette table.</p>${A.masteryGrid(st, 12, true)}</div></div>`;
    U.$$('.mh.row', root).forEach(b => b.onclick = () => { const t = +b.dataset.row; const s = M.norm(p.math); s.ops = { mul: true, div: false, fac: false }; s.tables = [t]; s.maxFactor = Math.max(10, s.maxFactor); s.count = Math.min(s.count, 20); F.click(); startMath('mine', s); });
  }

  // ---------- français
  function francais(root, p) {
    const lists = S.lists(p.id);
    const vlists = S.verbLists(p.id);
    const hlists = S.homoLists(p.id);
    if (!lists.length && !vlists.length && !hlists.length) {
      root.innerHTML = `<div class="page"><div class="ptitle"><a class="btn sm ghost" href="#accueil">← Accueil</a><h1>Village des mots</h1></div>
        <div class="panel center"><div class="bigico">${B.img('p', 'blk huge')}</div><h2>Pas encore de liste</h2><p>Demande à un parent d’ajouter ta liste de mots de la semaine (en photo ou à la main) des verbes à conjuguer ou des homophones, dans la zone parent.</p><a class="btn" href="#parent">${B.icons.lock} Zone parent</a></div></div>`;
      return;
    }
    const ms = S.doc('mastery', p.id) || { w: {} };
    const lvlBlk = s => ['s', 's', 'c', 'i', 'o', 'X'][Math.floor(s)];
    let wordsHtml = '', list = null;
    if (lists.length) {
      let lid = dev['list-' + p.id]; if (!lists.find(l => l.id === lid)) lid = lists[0].id;
      list = lists.find(l => l.id === lid);
      const sc = w => (ms.w[w] && ms.w[w].s) || 0;
      const review = list.words.filter(w => ms.w[w] && sc(w) < 3).length;
      wordsHtml = `
        ${lists.length > 1 ? `<div class="presets scroll">${lists.map(l => `<button class="chip ${l.id === lid ? 'on' : ''}" data-l="${U.esc(l.id)}">${U.esc(l.title)}</button>`).join('')}</div>` : ''}
        <div class="panel words">
          <div class="phead"><h2>${U.esc(list.title)}</h2><span class="muted">${list.words.length} mots${review ? ` · ${review} à revoir` : ''}</span></div>
          <div class="wblocks">${list.words.map(w => `<button class="wb" data-w="${U.esc(w)}" style="--tex:url(${B.texURL(lvlBlk(sc(w)))})" title="Écouter">${U.esc(w)}</button>`).join('')}</div>
          <p class="muted small">Plus tu réussis un mot, plus son bloc devient précieux : pierre → fer → or → cristal. ${FR.hasVoice() ? 'Touche un mot pour l’entendre.' : ''}</p>
        </div>
        <div class="modes">
          ${Object.entries(FR.games).map(([id, g]) => `<button class="mode" data-g="${id}" style="--tex:url(${B.texURL(g.ic)})"><div class="mic">${B.img(g.ic, 'blk big')}</div><div><h3>${U.esc(g.n)}</h3><p>${U.esc(g.d)}</p></div></button>`).join('')}
        </div>`;
    }
    let verbsHtml = '';
    if (vlists.length) {
      const its = BG.verbs.items(vlists);
      const mv = Object.assign({ v: {} }, ms);
      verbsHtml = `
        <div class="panel words verbsp">
          <div class="phead"><h2>🔤 Verbes à conjuguer</h2><span class="muted">${its.length} verbe${its.length > 1 ? 's' : ''}</span></div>
          <div class="wblocks">${its.map(it => `<span class="wb" style="--tex:url(${B.texURL(lvlBlk(BG.verbs.score(mv, it)))})">${U.esc(BG.verbs.label(it))}</span>`).join('')}</div>
          <p class="muted small">Écris toutes les formes : j’aime, tu aimes, il/elle aime… Ton bloc devient plus précieux à chaque réussite.</p>
        </div>
        <div class="modes">
          ${Object.entries(BG.verbs.games).map(([id, g]) => `<button class="mode" data-vg="${id}" style="--tex:url(${B.texURL(g.ic)})"><div class="mic">${B.img(g.ic, 'blk big')}</div><div><h3>${U.esc(g.n)}</h3><p>${U.esc(g.d)}</p></div></button>`).join('')}
        </div>`;
    }
    let homoHtml = '';
    if (hlists.length) {
      const forms = BG.homos.forms(hlists);
      const mh = Object.assign({ h: {} }, ms);
      homoHtml = `
        <div class="panel words homop">
          <div class="phead"><h2>🎯 Homophones</h2><span class="muted">${forms.length} mots qui se prononcent pareil</span></div>
          <div class="wblocks">${forms.map(f => `<span class="wb" style="--tex:url(${B.texURL(lvlBlk(BG.homos.score(mh, f)))})">${U.esc(f.replace(/'/g, '’'))}</span>`).join('')}</div>
          <p class="muted small">Ils se prononcent pareil mais ne s’écrivent pas pareil. Trouve le bon dans chaque phrase !</p>
        </div>
        <div class="modes">
          ${Object.entries(BG.homos.games).map(([id, g]) => `<button class="mode" data-hg="${id}" style="--tex:url(${B.texURL(g.ic)})"><div class="mic">${B.img(g.ic, 'blk big')}</div><div><h3>${U.esc(g.n)}</h3><p>${U.esc(g.d)}</p></div></button>`).join('')}
        </div>`;
    }
    root.innerHTML = `
      <div class="page">
        <div class="ptitle"><a class="btn sm ghost" href="#accueil">← Accueil</a><h1>Village des mots</h1></div>
        ${wordsHtml}${verbsHtml}${homoHtml}
      </div>`;
    U.$$('[data-l]', root).forEach(b => b.onclick = () => { dev['list-' + p.id] = b.dataset.l; saveDev(); francais(root, p); });
    U.$$('button.wb', root).forEach(b => b.onclick = () => FR.sayWord(b.dataset.w, null));
    U.$$('[data-g]', root).forEach(b => b.onclick = () => {
      F.click();
      const id = b.dataset.g;
      if (id === 'memoire' && list.words.length < 2) { A.toast('Il faut au moins 2 mots.'); return; }
      last = { kind: 'fr', id, list: list.id }; FR.start(id, A.cur(), list);
    });
    U.$$('[data-hg]', root).forEach(b => b.onclick = () => {
      F.click(); last = { kind: 'homo', id: b.dataset.hg }; BG.homos.start(b.dataset.hg, A.cur(), S.homoLists(p.id));
    });
    U.$$('[data-vg]', root).forEach(b => b.onclick = () => {
      F.click(); last = { kind: 'verb', id: b.dataset.vg }; BG.verbs.start(b.dataset.vg, A.cur(), S.verbLists(p.id));
    });
  }

  // ---------- île
  function ile(root, p) {
    root.innerHTML = `<div class="page"><div class="ptitle"><a class="btn sm ghost" href="#accueil">← Accueil</a><h1>Mon île</h1><span class="muted">Construis avec les blocs gagnés !</span></div><div id="iRoot"></div></div>`;
    I.render(U.$('#iRoot', root), p);
  }

  // ---------- boutique
  let shopTab = 'outfits';
  const PACKS = [{ c: 'u', n: 4, price: 60 }, { c: 'e', n: 4, price: 50 }, { c: 'X', n: 2, price: 80 }, { c: 'O', n: 3, price: 60 }, { c: 'L', n: 4, price: 30 }, { c: 'w', n: 6, price: 20 }, { c: 'v', n: 3, price: 40 }, { c: 'z', n: 4, price: 25 }, { c: 'M', n: 4, price: 25 }, { c: 'n', n: 4, price: 40 }, { c: 'q', n: 10, price: 15 }, { c: 'y', n: 6, price: 20 }, { c: 'b', n: 8, price: 20 }, { c: 'f', n: 8, price: 10 }];
  function boutique(root, p) {
    const tabs = [['outfits', '👕 Vêtements'], ['hats', '🎩 Chapeaux'], ['glasses', '🕶 Lunettes'], ['capes', '🦸 Capes'], ['hands', '⚔️ Objets'], ['furn', '🪑 Meubles'], ['pets', '🐾 Animaux'], ['blocks', '🧱 Blocs'], ['chest', '🎁 Coffres']];
    const item = (kind, id, it, preview) => {
      const key = kind + ':' + id; const own = it.price === 0 || p.owned[key] || (kind === 'pet' && p.pets[id]);
      return `<div class="sitem ${own ? 'own' : ''}"><div class="sprev">${preview}</div><b>${U.esc(it.n)}</b>${own ? '<span class="owned">✔ À toi</span>' : `<button class="btn sm buy" data-k="${key}" data-price="${it.price}" ${p.gems < it.price ? 'disabled' : ''}>${B.icons.gem} ${it.price}</button>`}</div>`;
    };
    const prevAv = patch => B.avatarSVG(Object.assign({}, p.avatar, patch), 0, 'avatar small');
    let grid = '';
    if (shopTab === 'outfits') grid = `<p class="muted small" style="grid-column:1/-1">Des tenues complètes pour ton perso ! Tu peux les changer quand tu veux dans « Mon perso ».</p>` + Object.entries(B.outfits).filter(([id]) => id !== 'aucune').map(([id, it]) => item('outfit', id, it, prevAv({ outfit: id }))).join('');
    if (shopTab === 'hats') grid = Object.entries(B.hats).filter(([id]) => id !== 'aucun').map(([id, it]) => item('hat', id, it, prevAv({ hat: id }))).join('');
    if (shopTab === 'glasses') grid = Object.entries(B.glasses).filter(([id]) => id !== 'aucun').map(([id, it]) => item('glasses', id, it, prevAv({ glasses: id }))).join('');
    if (shopTab === 'capes') grid = Object.entries(B.capes).filter(([id]) => id !== 'aucune').map(([id, it]) => item('cape', id, it, prevAv({ cape: id }))).join('');
    if (shopTab === 'hands') grid = Object.entries(B.hands).filter(([id]) => id !== 'aucun').map(([id, it]) => item('hand', id, it, prevAv({ hand: id }))).join('');
    if (shopTab === 'furn') grid = `<p class="muted small" style="grid-column:1/-1">Achète des meubles, puis place-les sur ton île avec le bouton 🪑 Meubles.</p>` + Object.entries(B.furniture).map(([id, it]) => { const n = (p.furn || {})[id] || 0; return `<div class="sitem"><div class="sprev">${B.furnSVG(id)}</div><b>${U.esc(it.n)}</b>${n ? `<span class="owned">Tu en as ${n}</span>` : ''}<button class="btn sm buyf" data-f="${id}" ${p.gems < it.price ? 'disabled' : ''}>${B.icons.gem} ${it.price}</button></div>`; }).join('');
    if (shopTab === 'pets') grid = Object.entries(B.pets).map(([id, it]) => item('pet', id, it, B.petSVG(id, 'pet big'))).join('');
    if (shopTab === 'blocks') grid = PACKS.map((k, i) => `<div class="sitem"><div class="sprev">${B.img(k.c, 'blk big')}</div><b>${k.n} × ${U.esc(B.list[k.c].n)}</b><button class="btn sm buyp" data-i="${i}" ${p.gems < k.price ? 'disabled' : ''}>${B.icons.gem} ${k.price}</button></div>`).join('');
    if (shopTab === 'chest') grid = `<div class="sitem wide"><div class="sprev">${B.icons.chest}</div><b>Coffre mystère</b><p class="muted">2 ou 3 lots de blocs (parfois rares !) et des gemmes.</p><button class="btn buyc" ${p.gems < 30 ? 'disabled' : ''}>${B.icons.gem} 30</button></div>`;
    root.innerHTML = `<div class="page"><div class="ptitle"><a class="btn sm ghost" href="#accueil">← Accueil</a><h1>Boutique</h1><div class="wallet">${B.icons.gem}<b>${p.gems}</b></div></div>
      <div class="ptabs scroll">${tabs.map(([k, n]) => `<button class="ptab ${shopTab === k ? 'on' : ''}" data-t="${k}">${n}</button>`).join('')}</div>
      <div class="shop">${grid}</div>
      <p class="muted small center">Gagne des gemmes en jouant, en réussissant tes quêtes et en montant de niveau.</p></div>`;
    U.$$('.ptab', root).forEach(b => b.onclick = () => { shopTab = b.dataset.t; F.click(); boutique(root, p); });
    U.$$('.buy', root).forEach(b => b.onclick = () => {
      const price = +b.dataset.price; if (p.gems < price) return;
      const [kind, id] = b.dataset.k.split(':');
      p.gems -= price;
      if (kind === 'pet') { p.pets[id] = 1; } else { p.owned[b.dataset.k] = 1; p.avatar[kind] = id; }
      F.coin(); F.confetti(60); S.saveProfile(p, true);
      P.checkBadges(p).forEach(x => A.toast(`Badge débloqué : ${x.n} !`, 'badge'));
      A.toast(kind === 'pet' ? 'Nouvel ami ! Place-le sur ton île 🐾' : 'Équipé sur ton perso ✔', 'win');
      boutique(root, p); A.topbar();
    });
    U.$$('.buyp', root).forEach(b => b.onclick = () => { const k = PACKS[+b.dataset.i]; if (p.gems < k.price) return; p.gems -= k.price; P.addInv(p, k.c, k.n); F.coin(); F.shatter(b, k.c, 10); S.saveProfile(p, true); A.toast(`+${k.n} ${B.list[k.c].n} dans ton inventaire`); boutique(root, p); A.topbar(); });
    U.$$('.buyf', root).forEach(b => b.onclick = () => { const id = b.dataset.f, it = B.furniture[id]; if (p.gems < it.price) return; p.gems -= it.price; p.furn = p.furn || {}; p.furn[id] = (p.furn[id] || 0) + 1; F.coin(); F.confetti(40); S.saveProfile(p, true); A.toast(`${it.n} ajouté ! Place-le sur ton île 🪑`, 'win'); boutique(root, p); A.topbar(); });
    const bc = U.$('.buyc', root);
    if (bc) bc.onclick = () => { if (p.gems < 30) return; p.gems -= 30; const loot = P.chest(p, .5); S.saveProfile(p, true); showChest(loot, () => boutique(root, p)); A.topbar(); };
  }

  function showChest(loot, after) {
    const m = A.modal('Coffre mystère', `<div class="chestbox"><button class="chestbtn" aria-label="Ouvrir">${B.icons.chest}<span>Touche pour ouvrir !</span></button><div class="chestloot" hidden>${loot.map(l => l.gems ? `<div class="li">${B.icons.gem}<b>+${l.gems}</b></div>` : `<div class="li">${B.img(l.code, 'blk big')}<b>${l.n} × ${U.esc(B.list[l.code].n)}</b><small style="color:${B.rarityColor[B.list[l.code].r]}">${B.rarityName[B.list[l.code].r]}</small></div>`).join('')}</div><div class="mact"><button class="btn" data-ok hidden>Super !</button></div></div>`, { onClose: after });
    const btn = U.$('.chestbtn', m);
    btn.onclick = () => {
      btn.classList.add('opening'); F.chest();
      setTimeout(() => { btn.hidden = true; U.$('.chestloot', m).hidden = false; U.$('[data-ok]', m).hidden = false; F.confetti(70); U.$$('.chestloot .li', m).forEach((el, i) => { el.style.animationDelay = (i * .15) + 's'; }); }, 650);
    };
    U.$('[data-ok]', m).onclick = () => A.closeModal();
  }

  // ---------- éditeur d'avatar (écran Mon perso, création d'un profil, zone parent)
  A.avatarEditor = (root, p, { onSave, onCancel, saveLabel = 'Enregistrer' } = {}) => {
    const a = Object.assign(B.defaultAvatar(), U.clone(p.avatar));
    const O = B.avatarOptions, L = B.labels;
    let tab = 'pret';
    const TABS = [['pret', '✨ Persos tout prêts'], ['peau', '🙂 Peau et visage'], ['cheveux', '💇 Cheveux'], ['vet', '👕 Vêtements'], ['acc', '🎩 Accessoires']];
    root.innerHTML = `<div class="pgrid aved">
      <div class="panel pv"><div class="pvav"></div><div class="pvped" style="background-image:url(${B.texURL('g', 'side')})"></div>
        <button class="btn sm ghost" data-rand>🎲 Surprise</button></div>
      <div class="panel">
        <div class="ptabs scroll">${TABS.map(([k, n]) => `<button class="ptab" data-tab="${k}">${n}</button>`).join('')}</div>
        <div class="avtab"></div>
        <div class="mact">${onCancel ? '<button class="btn ghost" data-cancel>Annuler</button>' : ''}<button class="btn" data-save>${U.esc(saveLabel)}</button></div>
      </div></div>`;
    const keepPaid = () => ({ hat: a.hat, glasses: a.glasses, cape: a.cape, hand: a.hand, outfit: a.outfit });
    const prev = () => { const el = U.$('.pvav', root); el.innerHTML = B.avatarSVG(a, p.tool, 'avatar avbig'); el.classList.remove('pop'); void el.offsetWidth; el.classList.add('pop'); };
    const sw = (k, vals) => `<div class="swatches" data-k="${k}">${vals.map(v => `<button class="sw ${a[k] === v ? 'on' : ''}" data-v="${v}" style="background:${v}" aria-label="Couleur ${v}"></button>`).join('')}</div>`;
    const chips = (k, vals, labels, preview) => `<div class="opts" data-k="${k}">${vals.map(v => `<button class="chip ${a[k] === v ? 'on' : ''} ${preview ? 'pchip' : ''}" data-v="${v}">${preview ? B.avatarSVG(Object.assign({}, a, { [k]: v }), 0, 'avatar mini') : ''}<span>${U.esc(labels[v])}</span></button>`).join('')}</div>`;
    const tog = (k, label) => `<button class="tog ${a[k] ? 'on' : ''}" data-tog="${k}">${label}</button>`;
    const owned = (kind, dict) => Object.entries(dict).filter(([id, it]) => it.price === 0 || (p.owned || {})[kind + ':' + id]);
    const shopOpt = (k, kind, dict) => `<div class="opts" data-k="${k}">${owned(kind, dict).map(([id, it]) => `<button class="chip pchip ${a[k] === id ? 'on' : ''}" data-v="${id}">${B.avatarSVG(Object.assign({}, a, { [k]: id }), 0, 'avatar mini')}<span>${U.esc(it.n)}</span></button>`).join('')}</div>`;
    const draw = () => {
      U.$$('[data-tab]', root).forEach(b => b.classList.toggle('on', b.dataset.tab === tab));
      const t = U.$('.avtab', root);
      if (tab === 'pret') t.innerHTML = `<p class="muted">Choisis un perso, puis change ce que tu veux dans les autres onglets.</p>
        <div class="presetg">${B.presets.map((pr, i) => `<button class="preset" data-pre="${i}">${B.avatarSVG(Object.assign(B.defaultAvatar(), pr.a, keepPaid()), 0, 'avatar mini')}<b>${U.esc(pr.n)}</b></button>`).join('')}</div>`;
      if (tab === 'peau') t.innerHTML = `<h3>Peau</h3>${sw('skin', O.skin)}<h4>Couleurs fantaisie</h4>${sw('skin', O.skinFun)}
        <h3>Yeux</h3>${sw('eyes', O.eyes)}<h3>Expression</h3>${chips('face', O.face, L.face, true)}
        <h3>Détails</h3><div class="togs">${tog('freckles', 'Taches de rousseur')}${tog('blush', 'Joues roses')}</div>`;
      if (tab === 'cheveux') t.innerHTML = `<h3>Couleur</h3>${sw('hair', O.hair)}<h3>Coiffure</h3>${chips('hairStyle', O.hairStyle, L.hairStyle, true)}`;
      if (tab === 'vet') t.innerHTML = `${owned('outfit', B.outfits).length > 1 ? `<h3>Tenue de la boutique</h3>${shopOpt('outfit', 'outfit', B.outfits)}${a.outfit && a.outfit !== 'aucune' ? '<p class="muted small">Ta tenue cache tes vêtements. Choisis « Aucune » pour les voir.</p>' : ''}` : '<p class="muted small">👕 Des tenues complètes t’attendent dans la boutique !</p>'}<h3>Chandail</h3>${sw('shirt', O.shirt)}<h4>Motif</h4>${chips('pattern', O.pattern, L.pattern, true)}
        <h3>Bas</h3>${chips('bottom', O.bottom, L.bottom, true)}${sw('pants', O.pants)}<h3>Souliers</h3>${sw('shoes', O.shoes)}`;
      if (tab === 'acc') t.innerHTML = `<h3>Dans les cheveux</h3>${chips('extra', O.extra, L.extra, true)}
        <h3>Chapeau</h3>${shopOpt('hat', 'hat', B.hats)}<h3>Lunettes</h3>${shopOpt('glasses', 'glasses', B.glasses)}<h3>Cape</h3>${shopOpt('cape', 'cape', B.capes)}<h3>Dans la main</h3>${shopOpt('hand', 'hand', B.hands)}
        <p class="muted small">Gagne des gemmes pour acheter d’autres chapeaux, lunettes, capes et objets à la boutique.</p>`;
    };
    root.onclick = e => {
      const b = e.target.closest('button'); if (!b || !root.contains(b)) return;
      if (b.dataset.tab) { tab = b.dataset.tab; F.click(); draw(); return; }
      if (b.dataset.v !== undefined) { const g = b.closest('[data-k]'); if (!g) return; a[g.dataset.k] = b.dataset.v; F.click(); prev(); draw(); return; }
      if (b.dataset.tog) { a[b.dataset.tog] = !a[b.dataset.tog]; F.click(); prev(); draw(); return; }
      if (b.dataset.pre !== undefined) { Object.assign(a, B.defaultAvatar(), B.presets[+b.dataset.pre].a, keepPaid()); F.pop(); prev(); draw(); return; }
      if (b.hasAttribute('data-rand')) { Object.assign(a, B.randomLook(keepPaid())); F.pop(); prev(); draw(); return; }
      if (b.hasAttribute('data-save')) { F.coin(); onSave && onSave(U.clone(a)); return; }
      if (b.hasAttribute('data-cancel')) { F.click(); onCancel && onCancel(); }
    };
    prev(); draw();
  };
  A.avatarModal = (p, title) => new Promise(res => {
    const m = A.modal(title || `Le perso de ${p.name}`, '<div class="avmount"></div>', { wide: true, sticky: true, onClose: () => res(false) });
    A.avatarEditor(U.$('.avmount', m), p, {
      saveLabel: 'C’est mon perso !',
      onSave: av => { const cur = U.clone(S.profile(p.id) || p); cur.avatar = av; S.saveProfile(cur, true); A.closeModal(true); A.toast('Perso enregistré ✔'); A.topbar(); res(true); },
      onCancel: () => { A.closeModal(true); res(false); }
    });
  });

  // ---------- perso (écran)
  function perso(root, p) {
    root.innerHTML = `<div class="page perso"><div class="ptitle"><a class="btn sm ghost" href="#accueil">← Accueil</a><h1>Mon perso</h1></div><div id="avRoot"></div></div>`;
    A.avatarEditor(U.$('#avRoot', root), p, {
      onSave: av => { const cur = A.cur(); cur.avatar = av; S.saveProfile(cur, true); A.toast('Perso enregistré ✔'); A.go('accueil'); },
      onCancel: () => A.go('accueil')
    });
  }

  // ---------- succès
  function succes(root, p) {
    const r = p.records || {};
    root.innerHTML = `<div class="page"><div class="ptitle"><a class="btn sm ghost" href="#accueil">← Accueil</a><h1>Succès</h1><span class="muted">${Object.keys(p.badges).length} / ${P.badges.length}</span></div>
      <div class="kpis panel">
        <div><b>${r.sprint || 0}</b><small>record sprint</small></div><div><b>${r.mineDepth || 0} m</b><small>plus profond</small></div>
        <div><b>${r.bossLvl || 0}</b><small>golems vaincus</small></div><div><b>${r.obby || 0}</b><small>parcours</small></div>
        <div><b>${p.totals.ok}</b><small>bonnes réponses</small></div><div><b>${p.totals.wordsOk}</b><small>mots réussis</small></div>
      </div>
      <div class="badges">${P.badges.map(b => `<div class="badge ${p.badges[b.id] ? 'got' : ''}">${B.img(b.ic, 'blk big')}<b>${U.esc(b.n)}</b><small>${U.esc(b.d)}</small></div>`).join('')}</div></div>`;
  }

  // ---------- résultats
  // journal des parties, pour les statistiques de la zone parent
  A.gameName = mode => {
    const id = String(mode || '');
    const g = id.startsWith('v-') ? (BG.verbs.games || {})[id.slice(2)] : id.startsWith('h-') ? (BG.homos.games || {})[id.slice(2)] : (G.mathModes[id] || FR.games[id]);
    return g ? g.n : id;
  };
  function logRun(R, p) {
    try {
      const doc = U.clone(S.doc('log', p.id) || { e: [] }); doc.e = doc.e || [];
      const kind = R.subject === 'math' ? 'math' : String(R.mode).startsWith('v-') ? 'verb' : String(R.mode).startsWith('h-') ? 'homo' : 'mots';
      const miss = [...new Set(R.miss || [])];
      doc.e.push({
        t: Date.now(), m: R.mode, k: kind, n: A.gameName(R.mode),
        d: R.subject === 'math' && R.settings ? settingsSummary(R.settings).split(' · ').filter(x => !/questions$|^\d+ s$|choix/.test(x)).join(' · ') : R.list && R.list.title ? R.list.title : '',
        q: R.total || 0, ok: R.correct || 0, ms: R.ms || 0, w: R.win ? 1 : 0, x: miss.slice(0, 12), xn: miss.length
      });
      if (doc.e.length > 400) doc.e = doc.e.slice(-400);
      S.saveDoc('log', p.id, doc);
    } catch (e) { console.warn('log', e); }
  }
  A.results = (R, p) => {
    const sum = P.finish(p, R);
    S.saveProfile(p, true);
    logRun(R, p);
    const stars = sum.acc >= .95 ? 3 : sum.acc >= .75 ? 2 : sum.acc > 0 ? 1 : 0;
    const lootList = Object.entries(R.loot).sort((a, b) => B.list[b[0]].r - B.list[a[0]].r);
    const li = P.levelInfo(p.xp);
    const g = U.$('#game'); g.hidden = false; document.body.classList.add('ingame');
    const title = R.win ? (R.mode === 'boss' ? 'Golem vaincu !' : R.mode === 'obby' ? 'Parcours réussi !' : 'Excellent !') : R.correct ? 'Bien joué !' : 'Continue !';
    g.innerHTML = `<div class="results">
      <h1 class="rtitle">${title}</h1>
      <div class="stars">${[0, 1, 2].map(i => `<span class="${i < stars ? 'on' : ''}" style="animation-delay:${.2 + i * .25}s">${B.icons.star}</span>`).join('')}</div>
      ${R.extra ? `<p class="rextra">${U.esc(R.extra)}</p>` : ''}
      <div class="rstats">
        <div><b>${R.correct}/${R.total}</b><small>bonnes réponses</small></div>
        <div><b>${Math.round(sum.acc * 100)} %</b><small>précision</small></div>
        <div><b>x${R.maxCombo}</b><small>meilleur combo</small></div>
      </div>
      <div class="rgain"><span>${B.icons.xp} +${sum.xp} XP</span><span>${B.icons.gem} +${sum.gems}</span></div>
      <div class="xpbig"><i style="width:${li.into / li.need * 100}%"></i><span>Niveau ${li.level} · ${li.into}/${li.need}</span></div>
      ${lootList.length ? `<h3>Butin</h3><div class="loot">${lootList.map(([c, n]) => `<div class="li">${B.img(c, 'blk big')}<b>×${n}</b></div>`).join('')}</div>` : ''}
      <button class="chestbtn small" id="rChest">${B.icons.chest}<span>Coffre-surprise !</span></button>
      <div class="ract"><button class="btn ghost" id="rMenu">Menu</button><button class="btn" id="rAgain">Rejouer</button></div>
    </div>`;
    if (R.win || stars === 3) { F.win(); F.confetti(); } else F.coin();
    U.$$('.loot .li', g).forEach((el, i) => el.style.animationDelay = (.3 + i * .08) + 's');
    // coffre-surprise
    const cb = U.$('#rChest', g); let opened = false;
    cb.onclick = () => {
      if (opened) return; opened = true;
      const loot = P.chest(p, stars / 2); S.saveProfile(p, true);
      cb.classList.add('opening'); F.chest();
      setTimeout(() => { cb.outerHTML = `<div class="loot chestout">${loot.map(l => l.gems ? `<div class="li">${B.icons.gem}<b>+${l.gems}</b></div>` : `<div class="li">${B.img(l.code, 'blk big')}<b>×${l.n}</b></div>`).join('')}</div>`; F.confetti(50); }, 600);
    };
    U.$('#rMenu', g).onclick = () => { F.click(); A.go(R.subject === 'math' ? 'maths' : 'francais'); };
    U.$('#rAgain', g).onclick = () => { F.click(); replay(); };
    // annonces
    let d = 900;
    if (sum.after > sum.before) { setTimeout(() => levelUp(sum.after), d); d += 2600; }
    sum.badges.forEach(b => { setTimeout(() => { A.toast(`🏅 Badge débloqué : ${b.n} !`, 'badge'); F.levelUp(); }, d); d += 900; });
    setTimeout(() => A.questToasts(sum.quests), d);
    if (sum.streakUp && p.streak.n > 1) setTimeout(() => A.toast(`🔥 ${p.streak.n} jours de suite !`, 'win'), 600);
  };
  function levelUp(lvl) {
    F.levelUp(); F.confetti(150);
    const o = document.createElement('div'); o.className = 'lvlup';
    o.innerHTML = `<div><small>NIVEAU</small><b>${lvl}</b><span>${U.esc(P.rank(lvl))}</span><em>+${P.g(5)} gemmes</em></div>`;
    document.body.appendChild(o); o.onclick = () => o.remove(); setTimeout(() => o.remove(), 2500);
  }
  function replay() {
    if (!last) return A.go('accueil');
    U.$('#game').hidden = true;
    if (last.kind === 'math') startMath(last.id, last.override);
    else if (last.kind === 'homo') { const hl = S.homoLists(A.cur().id); if (hl.length) BG.homos.start(last.id, A.cur(), hl); else A.go('francais'); }
    else if (last.kind === 'verb') { const vl = S.verbLists(A.cur().id); if (vl.length) BG.verbs.start(last.id, A.cur(), vl); else A.go('francais'); }
    else { const l = S.list(last.list); if (l) FR.start(last.id, A.cur(), l); else A.go('francais'); }
  }

  // ---------- démarrage
  async function boot() {
    try { F.sound = dev.sound !== false; } catch (e) {}
    const mode = await S.init();
    FR.initVoice();
    if (dev.cur && S.profile(dev.cur)) curId = dev.cur;
    U.$('#loading').classList.add('gone'); setTimeout(() => U.$('#loading').remove(), 600);
    render();
    S.on(what => {
      if (what === 'quota') { A.toast('La sauvegarde est pleine. Supprime de vieilles listes dans la zone parent.'); return; }
      if (curId && !S.profile(curId) && S.confirmed) { curId = null; }
      if (!curId && dev.cur && S.profile(dev.cur)) curId = dev.cur;
      // rafraîchir les écrans calmes seulement
      if (!U.$('#game').hidden || !U.$('#modal').hidden) return;
      if (['profils', 'accueil', 'francais', 'succes'].includes(route)) { render(); }
      else A.topbar();
    });
  }
  boot();
}
