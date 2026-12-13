/* Bloc-Génies — progression : niveaux, butin, quêtes du jour, badges, séries */
{
  const U = BG.u, B = BG.blocks;
  const P = BG.prog = {};

  P.need = lvl => 150 + (lvl - 1) * 60;
  P.levelInfo = xp => {
    let lvl = 1, rest = xp || 0;
    while (rest >= P.need(lvl)) { rest -= P.need(lvl); lvl++; }
    return { level: lvl, into: rest, need: P.need(lvl), rank: P.rank(lvl) };
  };
  P.ranks = [[1, 'Débutant'], [5, 'Mineur'], [10, 'Bâtisseur'], [15, 'Architecte'], [25, 'Légende des blocs']];
  P.rank = lvl => P.ranks.filter(r => lvl >= r[0]).pop()[1];

  P.lootTable = [['d', 's', 'l', 'a', 'f', 'c', 'g', 'p'], ['k', 'i', 'h', 'q', 'w', 'y', 'b'], ['o', 'r', 'j', 'z', 'M'], ['x', 'n', 'v', 'e', 'L'], ['u', 'X']];
  // qualité : 0 (surface) à ~3 (très profond / gros combo) ; outil 0..5
  P.loot = (quality = 0, tool = 0) => {
    const q = quality + tool * .25;
    const base = [60, 26, 10, 3.2, .8];
    const w = base.map((b, i) => b * Math.pow(1 + q * .55, i));
    const r = U.weighted([0, 1, 2, 3, 4], i => w[i]);
    return U.pick(P.lootTable[r]);
  };

  P.newProfile = (name, avatar) => ({
    id: U.uid(), name, created: Date.now(), avatar: avatar || B.defaultAvatar(),
    xp: 0, gems: 20, inv: { g: 10, d: 10, l: 4, p: 8, s: 6 }, owned: {}, pets: {}, furn: {}, tool: 0,
    streak: { n: 0, last: '', best: 0 }, quests: null, badges: {},
    records: { sprint: 0, bossLvl: 0, mineDepth: 0, obby: 0 },
    totals: { games: 0, q: 0, ok: 0, ms: 0, words: 0, wordsOk: 0, placed: 0, chests: 0 },
    math: null, presets: [], locked: false, sound: true
  });

  // ---- quêtes du jour
  const QUESTS = [
    { k: 'mathOk', g: 25, t: 'Réponds juste à 25 questions de maths', gems: 6 },
    { k: 'mathOk', g: 50, t: 'Réponds juste à 50 questions de maths', gems: 10 },
    { k: 'combo', g: 10, t: 'Fais un combo de 10', gems: 6 },
    { k: 'combo', g: 15, t: 'Fais un combo de 15', gems: 10 },
    { k: 'frGames', g: 2, t: 'Joue à 2 jeux de français', gems: 6 },
    { k: 'frOk', g: 15, t: 'Écris 15 mots sans faute', gems: 8 },
    { k: 'boss', g: 1, t: 'Bats un golem', gems: 8 },
    { k: 'perfect', g: 1, t: 'Termine une partie à 100 %', gems: 8 },
    { k: 'place', g: 10, t: 'Pose 10 blocs sur ton île', gems: 4 },
    { k: 'games', g: 3, t: 'Joue 3 parties', gems: 6 },
    { k: 'obby', g: 1, t: 'Termine un parcours d’obstacles', gems: 8 },
    { k: 'factors', g: 1, t: 'Joue aux Minerais de facteurs', gems: 6 }
  ];
  P.ensureDay = p => {
    const d = U.today();
    if (p.quests && p.quests.day === d) return false;
    const r = U.seeded(d + p.id);
    const pool = QUESTS.slice(); const list = [];
    const usedK = new Set();
    while (list.length < 3 && pool.length) {
      const i = Math.floor(r() * pool.length); const q = pool.splice(i, 1)[0];
      if (usedK.has(q.k)) continue; usedK.add(q.k);
      list.push({ k: q.k, g: q.g, t: q.t, gems: P.g(q.gems), v: 0, done: false });
    }
    p.quests = { day: d, list, bonus: false };
    return true;
  };
  // value : ajout (somme) sauf pour combo (max)
  P.track = (p, k, value) => {
    P.ensureDay(p);
    const done = [];
    p.quests.list.forEach(q => {
      if (q.done || q.k !== k) return;
      q.v = k === 'combo' ? Math.max(q.v, value) : q.v + value;
      if (q.v >= q.g) { q.v = q.g; q.done = true; p.gems += q.gems; done.push(q); }
    });
    if (!p.quests.bonus && p.quests.list.every(q => q.done)) { p.quests.bonus = true; const bg = P.g(12); p.gems += bg; done.push({ t: 'Toutes les quêtes du jour !', gems: bg, bonus: true }); }
    return done;
  };

  // ---- badges
  P.badges = [
    { id: 'first', n: 'Premiers pas', d: 'Termine ta première partie', ic: 'g', ok: p => p.totals.games >= 1 },
    { id: 'q100', n: 'Mineur appliqué', d: '100 bonnes réponses en maths', ic: 'i', ok: p => p.totals.ok >= 100 },
    { id: 'q500', n: 'Calculateur', d: '500 bonnes réponses en maths', ic: 'o', ok: p => p.totals.ok >= 500 },
    { id: 'q2000', n: 'Génie des nombres', d: '2000 bonnes réponses en maths', ic: 'X', ok: p => p.totals.ok >= 2000 },
    { id: 'c10', n: 'Combo x10', d: 'Fais un combo de 10', ic: 'r', ok: (p, r) => r && r.maxCombo >= 10 },
    { id: 'c25', n: 'Combo x25', d: 'Fais un combo de 25', ic: 'R', ok: (p, r) => r && r.maxCombo >= 25 },
    { id: 'boss', n: 'Tombeur de golems', d: 'Bats ton premier golem', ic: 'n', ok: p => p.records.bossLvl >= 1 },
    { id: 'boss5', n: 'Chasseur légendaire', d: 'Bats 5 golems', ic: 'X', ok: p => p.records.bossLvl >= 5 },
    { id: 'sprint20', n: 'Éclair', d: '20 bonnes réponses en sprint', ic: 'e', ok: p => p.records.sprint >= 20 },
    { id: 'deep30', n: 'Spéléologue', d: 'Descends à 30 m en minage', ic: 'k', ok: p => p.records.mineDepth >= 30 },
    { id: 'obby', n: 'Acrobate', d: 'Termine un parcours d’obstacles', ic: 'u', ok: p => p.records.obby >= 1 },
    { id: 'words50', n: 'As de l’orthographe', d: '50 mots écrits sans faute', ic: 'j', ok: p => p.totals.wordsOk >= 50 },
    { id: 'words300', n: 'Champion des mots', d: '300 mots écrits sans faute', ic: 'J', ok: p => p.totals.wordsOk >= 300 },
    { id: 's3', n: 'En feu', d: 'Joue 3 jours de suite', ic: 'v', ok: p => p.streak.n >= 3 },
    { id: 's7', n: 'Semaine de feu', d: 'Joue 7 jours de suite', ic: 'O', ok: p => p.streak.n >= 7 },
    { id: 'build50', n: 'Bâtisseur', d: 'Pose 50 blocs sur ton île', ic: 'b', ok: p => p.totals.placed >= 50 },
    { id: 'build300', n: 'Grand architecte', d: 'Pose 300 blocs sur ton île', ic: 't', ok: p => p.totals.placed >= 300 },
    { id: 'tool5', n: 'Pioche de cristal', d: 'Fabrique la pioche de cristal', ic: 'x', ok: p => p.tool >= 5 },
    { id: 'pets3', n: 'Ami des animaux', d: 'Adopte 3 animaux', ic: 'h', ok: p => Object.keys(p.pets || {}).length >= 3 },
    { id: 'perfect', n: 'Sans faute', d: 'Termine une partie à 100 %', ic: 'y', ok: (p, r) => r && r.total >= 10 && r.correct === r.total }
  ];
  P.checkBadges = (p, res) => {
    const out = [];
    P.badges.forEach(b => { if (!p.badges[b.id] && b.ok(p, res)) { p.badges[b.id] = U.today(); out.push(b); } });
    return out;
  };

  P.bumpStreak = p => {
    const d = U.today();
    if (p.streak.last === d) return false;
    p.streak.n = p.streak.last === U.yesterday() ? p.streak.n + 1 : 1;
    p.streak.last = d; p.streak.best = Math.max(p.streak.best || 0, p.streak.n);
    return true;
  };

  // vitesse des gemmes choisie par le parent (0.5 lente, 1 normale, 2 rapide)
  P.gemRate = () => { const r = +((BG.store.settings() || {}).gemRate); return r > 0 ? r : 1; };
  P.g = n => n > 0 ? Math.max(1, Math.round(n * P.gemRate())) : 0;

  P.addInv = (p, code, n = 1) => { p.inv[code] = (p.inv[code] || 0) + n; };

  // fin de partie : applique toutes les récompenses
  // res : {subject, mode, correct, total, maxCombo, ms, loot:{code:n}, win, score, xpBonus}
  P.finish = (p, res) => {
    const before = P.levelInfo(p.xp).level;
    const acc = res.total ? res.correct / res.total : 0;
    let xp = res.correct * 10 + Math.min(res.maxCombo, 30) * 2 + (res.win ? 40 : 0) + (res.xpBonus || 0);
    if (res.total >= 5 && acc === 1) xp += 30;
    // gemmes : volontairement rares (environ 30 à 50 par séance au rythme normal)
    let gems = P.g(Math.floor(res.correct / 6) + (res.win ? 2 : 0) + (acc === 1 && res.total >= 5 ? 3 : 0) + Math.floor(res.maxCombo / 15));
    p.xp += xp; p.gems += gems;
    Object.entries(res.loot || {}).forEach(([c, n]) => P.addInv(p, c, n));
    p.totals.games++; p.totals.ms += res.ms || 0;
    if (res.subject === 'math') { p.totals.q += res.total; p.totals.ok += res.correct; }
    else { p.totals.words += res.total; p.totals.wordsOk += res.correct; }
    const streakUp = P.bumpStreak(p);
    const quests = [];
    const T = (k, v) => quests.push(...P.track(p, k, v));
    T('games', 1);
    if (res.subject === 'math') T('mathOk', res.correct); else { T('frGames', 1); T('frOk', res.correct); }
    T('combo', res.maxCombo);
    if (res.mode === 'boss' && res.win) T('boss', 1);
    if (res.mode === 'obby' && res.win) T('obby', 1);
    if (res.mode === 'factors') T('factors', 1);
    if (res.total >= 5 && acc === 1) T('perfect', 1);
    const after = P.levelInfo(p.xp).level;
    if (after > before) p.gems += P.g(5) * (after - before);
    const badges = P.checkBadges(p, res);
    return { xp, gems, acc, before, after, streakUp, quests, badges };
  };

  // coffre-surprise
  P.chest = (p, quality = 0) => {
    const out = [];
    const n = 2 + (Math.random() < .5 ? 1 : 0);
    for (let i = 0; i < n; i++) { const c = P.loot(quality + 1, p.tool); const k = U.rand(1, 3); P.addInv(p, c, k); out.push({ code: c, n: k }); }
    const g = P.g(U.rand(2, 5)); p.gems += g; out.push({ gems: g });
    p.totals.chests = (p.totals.chests || 0) + 1;
    return out;
  };
}
