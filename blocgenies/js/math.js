/* Bloc-Génies — générateurs de questions de maths */
{
  const U = BG.u;
  const M = BG.math = {};

  M.defaults = () => ({
    ops: { mul: true, div: false, fac: false },
    tables: [2, 3, 4, 5, 6, 7, 8, 9, 10],
    maxFactor: 10,            // multiplier jusqu'à
    order: 'mix',             // mix | seq
    missing: false,           // ? × 7 = 56
    swap: true,               // 7×3 et 3×7
    divRemainder: false,      // divisions avec reste
    facMin: 2,                // facteurs : nombres de facMin à facMax
    facMax: 50,
    facTypes: { all: true, prime: true, pairs: false, gcf: false },
    count: 20,
    qTime: 0,                 // secondes par question (0 = aucun)
    answer: 'keypad',         // keypad | choice
    adaptive: true,
    helper: true
  });
  M.norm = s => {
    const d = M.defaults(); s = Object.assign(d, U.clone(s || {}));
    s.ops = Object.assign(d.ops, s.ops); s.facTypes = Object.assign(M.defaults().facTypes, s.facTypes);
    if (!s.tables || !s.tables.length) s.tables = [2];
    if (!s.ops.mul && !s.ops.div && !s.ops.fac) s.ops.mul = true;
    let lo = Math.round(+s.facMin) || 2, hi = Math.round(+s.facMax) || 50;
    lo = Math.min(999, Math.max(2, lo)); hi = Math.min(999, Math.max(2, hi)); if (lo > hi) [lo, hi] = [hi, lo];
    s.facMin = lo; s.facMax = hi;
    return s;
  };

  const factorsOf = n => { const f = []; for (let i = 1; i <= n; i++) if (n % i === 0) f.push(i); return f; };
  M.factorsOf = factorsOf;
  const isPrime = n => n > 1 && factorsOf(n).length === 2;
  const gcd = (a, b) => b ? gcd(b, a % b) : a;

  // clé de fait pour les statistiques : m7x8 (petit nombre en premier), d56/7
  M.key = (a, b) => 'm' + Math.min(a, b) + 'x' + Math.max(a, b);

  // choix multiples plausibles
  function distractors(ans, extra = []) {
    const s = new Set([ans]);
    const cands = [ans + 1, ans - 1, ans + 2, ans - 2, ans + 10, ans - 10, ...extra].filter(v => v >= 0 && v !== ans);
    U.shuffle(cands).forEach(v => { if (s.size < 4) s.add(v); });
    while (s.size < 4) s.add(ans + U.rand(3, 12));
    return U.shuffle([...s]);
  }

  M.makeGen = (settings, stats) => {
    const s = M.norm(settings);
    const facts = stats && stats.facts ? stats.facts : {};
    const ops = Object.keys(s.ops).filter(k => s.ops[k]);
    const recent = [];
    const retry = [];   // faits ratés à reposer bientôt
    let seqI = 0, n = 0;
    const tables = s.tables.slice().sort((a, b) => a - b);
    const maxF = s.maxFactor;

    function pickPair() {
      if (s.order === 'seq') {
        const t = tables[Math.floor(seqI / (maxF + 1)) % tables.length];
        const b = seqI % (maxF + 1); seqI++;
        return [t, b];
      }
      const all = [];
      tables.forEach(t => { for (let b = 0; b <= maxF; b++) all.push([t, b]); });
      const w = ([a, b]) => {
        const k = M.key(a, b); const f = facts[k];
        let wt = 1;
        if (b <= 1 || a <= 1) wt = .35;
        if (s.adaptive && f) { const tot = f.ok + f.ko; const err = tot ? f.ko / tot : .5; wt *= 1 + err * 4 + (f.ms > 6000 ? 1 : 0); if (tot > 6 && err === 0 && f.ms < 3500) wt *= .4; }
        else if (s.adaptive) wt *= 1.6;
        if (recent.includes(k)) wt *= .05;
        return wt;
      };
      return U.weighted(all, w);
    }

    function mul() {
      let [a, b] = pickPair();
      if (s.swap && s.order !== 'seq' && Math.random() < .5) [a, b] = [b, a];
      const ans = a * b, k = M.key(a, b);
      if (s.missing && Math.random() < .4) {
        const hideFirst = Math.random() < .5;
        const shown = hideFirst ? b : a, hid = hideFirst ? a : b;
        if (shown === 0) return { text: `${a} × ${b} = ?`, ans, key: k, a, b, op: 'mul', choices: distractors(ans, [a * (b + 1), (a + 1) * b]) };
        return { text: hideFirst ? `? × ${b} = ${ans}` : `${a} × ? = ${ans}`, ans: hid, key: k, a, b, op: 'mul', choices: distractors(hid) };
      }
      return { text: `${a} × ${b} = ?`, ans, key: k, a, b, op: 'mul', choices: distractors(ans, [a * (b + 1), (a + 1) * b, a * (b - 1)]) };
    }
    function div() {
      let [t, b] = pickPair();
      if (t === 0) t = tables.find(x => x > 0) || 2;
      if (b === 0) b = U.rand(1, Math.max(1, maxF));
      const k = M.key(t, b);
      if (s.divRemainder && Math.random() < .6 && t > 1) {
        const r = U.rand(1, t - 1), dividend = t * b + r;
        return { text: `${dividend} ÷ ${t} = ?`, ans: b, rem: r, key: k, a: t, b, op: 'div', remainder: true };
      }
      const prod = t * b;
      if (s.missing && Math.random() < .3) return { text: `${prod} ÷ ? = ${b}`, ans: t, key: k, a: t, b, op: 'div', choices: distractors(t) };
      return { text: `${prod} ÷ ${t} = ?`, ans: b, key: k, a: t, b, op: 'div', choices: distractors(b) };
    }
    // un nombre au hasard entre lo et hi qui respecte ok(), sinon le premier trouvé, sinon null
    const pickIn = (lo, hi, ok) => {
      if (lo > hi) return null;
      for (let t = 0; t < 80; t++) { const x = U.rand(lo, hi); if (ok(x)) return x; }
      const all = []; for (let x = lo; x <= hi; x++) if (ok(x)) all.push(x);
      return all.length ? U.pick(all) : null;
    };
    function fac() {
      const types = Object.keys(s.facTypes).filter(k => s.facTypes[k]);
      let type = types.length ? U.pick(types) : 'all';
      const lo = s.facMin, hi = s.facMax, custom = lo > 2;
      if (type === 'pairs') {
        const nn = pickIn(Math.max(lo, 6), hi, x => factorsOf(x).length >= 4);
        if (nn === null) type = 'all';
        else {
          const f = factorsOf(nn); const a = U.pick(f.slice(1, -1)); const good = `${a} × ${nn / a}`;
          const bad = new Set(); const top = Math.max(12, Math.ceil(Math.sqrt(nn)) + 4);
          for (let t = 0; bad.size < 3 && t < 200; t++) { const x = U.rand(2, top), y = U.rand(2, Math.max(12, Math.ceil(nn / 2))); if (x * y !== nn && Math.abs(x * y - nn) <= nn * .4 + 6) bad.add(`${x} × ${y}`); }
          while (bad.size < 3) { const x = U.rand(2, 12), y = U.rand(2, 12); if (x * y !== nn) bad.add(`${x} × ${y}`); }
          return { text: `Quelle paire de facteurs donne ${nn} ?`, ans: good, key: 'f' + nn, op: 'fac', choices: U.shuffle([good, ...bad]), fixedChoice: true };
        }
      }
      if (type === 'prime') {
        const nn = U.rand(lo, custom ? hi : Math.min(hi, 100));
        return { text: `${nn} est-il premier ou composé ?`, ans: isPrime(nn) ? 'Premier' : 'Composé', key: 'p' + nn, op: 'fac', choices: ['Premier', 'Composé'], fixedChoice: true, explain: isPrime(nn) ? `${nn} a seulement 2 facteurs : 1 et ${nn}` : `${nn} = ${factorsOf(nn).slice(1, -1).map(f => f + ' × ' + nn / f)[0]}` };
      }
      if (type === 'gcf') {
        let a, b;
        if (custom && hi > lo) {
          for (let t = 0; t < 200; t++) { const x = U.rand(lo, hi), y = U.rand(lo, hi); if (x !== y && gcd(x, y) > 1) { a = x; b = y; break; } }
        }
        if (a === undefined) { const g = U.rand(2, 9); a = g * U.rand(1, 6); b = g * U.rand(2, 7); if (a === b) b += g; }
        const G = gcd(a, b);
        return { text: `Plus grand facteur commun de ${a} et ${b} ?`, ans: G, key: 'g' + a + '-' + b, op: 'fac', choices: distractors(G, [G * 2, Math.max(1, G / 2 | 0)]) };
      }
      // tous les facteurs (sélection multiple) : de préférence un nombre composé
      const from = Math.max(lo, custom ? 2 : 6);
      const nn = pickIn(from, hi, x => factorsOf(x).length >= 3) ?? U.rand(from, Math.max(from, hi));
      const f = factorsOf(nn);
      const pool = new Set(f.length > 12 ? U.shuffle(f).slice(0, 9) : f);
      const target = Math.min(12, nn, f.length + 6);
      const span = Math.min(nn, Math.max(36, Math.ceil(nn / 2)));
      while (pool.size < target) pool.add(U.rand(1, span));
      const cands = [...pool].sort((a, b) => a - b);
      return { text: `Trouve tous les facteurs de ${nn}`, ans: cands.filter(x => nn % x === 0), multi: true, cands, num: nn, key: 'f' + nn, op: 'fac' };
    }

    return {
      settings: s,
      next() {
        n++;
        if (retry.length && retry[0].at <= n) return retry.shift().q;
        const op = U.pick(ops);
        const q = op === 'mul' ? mul() : op === 'div' ? div() : fac();
        recent.push(q.key); if (recent.length > 4) recent.shift();
        q.inputMode = q.multi ? 'multi' : q.remainder ? 'rem' : (q.fixedChoice || s.answer === 'choice') ? 'choice' : 'keypad';
        return q;
      },
      missed(q) { if (s.adaptive && !q.multi) retry.push({ at: n + 3, q: Object.assign({}, q) }); }
    };
  };

  // génération limitée aux facteurs (mode Minerais de facteurs)
  M.factorGen = (settings) => {
    const s = M.norm(settings);
    s.ops = { mul: false, div: false, fac: true }; s.facTypes = { all: true, prime: false, pairs: false, gcf: false };
    return M.makeGen(s, null);
  };

  M.check = (q, input) => {
    if (q.multi) { const a = [...input].sort((x, y) => x - y); return a.length === q.ans.length && a.every((v, i) => v === q.ans[i]); }
    if (q.remainder) return Number(input.q) === q.ans && Number(input.r) === q.rem;
    return String(input) === String(q.ans);
  };
  M.solution = q => {
    if (q.multi) return `Facteurs de ${q.num} : ${q.ans.join(', ')}`;
    if (q.remainder) return `${q.text.replace('?', q.ans + ' reste ' + q.rem)}`;
    if (q.explain) return `${q.ans} — ${q.explain}`;
    if (typeof q.ans === 'string') return String(q.ans);
    return q.text.replace('?', q.ans);
  };

  // stats par fait
  M.record = (stats, q, ok, ms) => {
    stats.facts = stats.facts || {};
    const f = stats.facts[q.key] || (stats.facts[q.key] = { ok: 0, ko: 0, ms: 0 });
    if (ok) f.ok++; else f.ko++;
    f.ms = f.ms ? Math.round(f.ms * .7 + Math.min(ms, 20000) * .3) : Math.min(ms, 20000);
  };
  // niveau de maîtrise 0..4 d'un fait de multiplication
  M.level = (stats, a, b) => {
    const f = stats && stats.facts && stats.facts[M.key(a, b)];
    if (!f) return -1;
    const tot = f.ok + f.ko, acc = f.ok / tot;
    if (tot >= 5 && acc >= .9 && f.ms < 4000) return 4;
    if (tot >= 3 && acc >= .8) return 3;
    if (acc >= .6) return 2;
    if (acc >= .3) return 1;
    return 0;
  };
  M.levelBlocks = ['s', 'c', 'i', 'o', 'X']; // pierre → pavé → fer → or → cristal
}
