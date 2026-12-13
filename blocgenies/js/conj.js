/* Bloc-Génies — moteur de conjugaison française (verbes réguliers + irréguliers courants) */
{
  const C = BG.conj = {};
  C.tenses = {
    present: 'Présent',
    imparfait: 'Imparfait',
    futur: 'Futur simple',
    pc: 'Passé composé',
    conditionnel: 'Conditionnel présent',
    pqp: 'Plus-que-parfait',
    ps: 'Passé simple',
    subj: 'Subjonctif présent',
    imperatif: 'Impératif présent',
    ppresent: 'Participe présent',
    ppasse: 'Participe passé'
  };
  C.pronouns = ['je', 'tu', 'il/elle', 'nous', 'vous', 'ils/elles'];
  const vowel = s => /^[aâàeéèêëiîïoôuûùyh]/i.test(s);
  C.pronoun = (i, form) => i === 0 ? (vowel(form) ? 'j’' : 'je') : C.pronouns[i];
  // personnes utilisées par chaque temps
  C.slots = t => t === 'imperatif' ? [1, 3, 4] : (t === 'ppresent' || t === 'ppasse') ? [0] : [0, 1, 2, 3, 4, 5];
  C.single = t => t === 'ppresent' || t === 'ppasse';
  // étiquette devant la forme (« j’ », « que tu », « (nous) », rien pour un participe)
  C.label = (t, i, form) => {
    if (C.single(t)) return '';
    if (t === 'imperatif') return '(' + C.pronouns[i] + ')';
    if (t === 'subj') return i === 0 ? (vowel(form) ? 'que j’' : 'que je') : i === 2 ? 'qu’il/elle' : i === 5 ? 'qu’ils/elles' : 'que ' + C.pronouns[i];
    return C.pronoun(i, form);
  };
  // étiquette de la question (sans connaître la forme)
  C.askLabel = (t, i) => {
    if (C.single(t)) return C.tenses[t];
    if (t === 'imperatif') return '(' + C.pronouns[i] + ')';
    if (t === 'subj') return i === 0 ? 'que je / j’' : i === 2 ? 'qu’il/elle' : i === 5 ? 'qu’ils/elles' : 'que ' + C.pronouns[i];
    return i === 0 ? 'je / j’' : C.pronouns[i];
  };
  C.full = (t, i, form) => { const l = C.label(t, i, form); return l ? (l.endsWith('’') ? l : l + ' ') + form : form; };

  // présent + participe passé + radical du futur pour les irréguliers
  const IRR = {
    'être': { p: ['suis', 'es', 'est', 'sommes', 'êtes', 'sont'], pp: 'été', f: 'ser', imp: 'ét' },
    avoir: { p: ['ai', 'as', 'a', 'avons', 'avez', 'ont'], pp: 'eu', f: 'aur' },
    aller: { p: ['vais', 'vas', 'va', 'allons', 'allez', 'vont'], pp: 'allé', f: 'ir' },
    faire: { p: ['fais', 'fais', 'fait', 'faisons', 'faites', 'font'], pp: 'fait', f: 'fer' },
    dire: { p: ['dis', 'dis', 'dit', 'disons', 'dites', 'disent'], pp: 'dit', f: 'dir' },
    pouvoir: { p: ['peux', 'peux', 'peut', 'pouvons', 'pouvez', 'peuvent'], pp: 'pu', f: 'pourr' },
    vouloir: { p: ['veux', 'veux', 'veut', 'voulons', 'voulez', 'veulent'], pp: 'voulu', f: 'voudr' },
    venir: { p: ['viens', 'viens', 'vient', 'venons', 'venez', 'viennent'], pp: 'venu', f: 'viendr' },
    tenir: { p: ['tiens', 'tiens', 'tient', 'tenons', 'tenez', 'tiennent'], pp: 'tenu', f: 'tiendr' },
    prendre: { p: ['prends', 'prends', 'prend', 'prenons', 'prenez', 'prennent'], pp: 'pris', f: 'prendr' },
    voir: { p: ['vois', 'vois', 'voit', 'voyons', 'voyez', 'voient'], pp: 'vu', f: 'verr' },
    savoir: { p: ['sais', 'sais', 'sait', 'savons', 'savez', 'savent'], pp: 'su', f: 'saur' },
    devoir: { p: ['dois', 'dois', 'doit', 'devons', 'devez', 'doivent'], pp: 'dû', f: 'devr' },
    recevoir: { p: ['reçois', 'reçois', 'reçoit', 'recevons', 'recevez', 'reçoivent'], pp: 'reçu', f: 'recevr' },
    mettre: { p: ['mets', 'mets', 'met', 'mettons', 'mettez', 'mettent'], pp: 'mis', f: 'mettr' },
    partir: { p: ['pars', 'pars', 'part', 'partons', 'partez', 'partent'], pp: 'parti', f: 'partir' },
    sortir: { p: ['sors', 'sors', 'sort', 'sortons', 'sortez', 'sortent'], pp: 'sorti', f: 'sortir' },
    dormir: { p: ['dors', 'dors', 'dort', 'dormons', 'dormez', 'dorment'], pp: 'dormi', f: 'dormir' },
    sentir: { p: ['sens', 'sens', 'sent', 'sentons', 'sentez', 'sentent'], pp: 'senti', f: 'sentir' },
    servir: { p: ['sers', 'sers', 'sert', 'servons', 'servez', 'servent'], pp: 'servi', f: 'servir' },
    courir: { p: ['cours', 'cours', 'court', 'courons', 'courez', 'courent'], pp: 'couru', f: 'courr' },
    mourir: { p: ['meurs', 'meurs', 'meurt', 'mourons', 'mourez', 'meurent'], pp: 'mort', f: 'mourr' },
    ouvrir: { p: ['ouvre', 'ouvres', 'ouvre', 'ouvrons', 'ouvrez', 'ouvrent'], pp: 'ouvert', f: 'ouvrir' },
    offrir: { p: ['offre', 'offres', 'offre', 'offrons', 'offrez', 'offrent'], pp: 'offert', f: 'offrir' },
    cueillir: { p: ['cueille', 'cueilles', 'cueille', 'cueillons', 'cueillez', 'cueillent'], pp: 'cueilli', f: 'cueiller' },
    lire: { p: ['lis', 'lis', 'lit', 'lisons', 'lisez', 'lisent'], pp: 'lu', f: 'lir' },
    'écrire': { p: ['écris', 'écris', 'écrit', 'écrivons', 'écrivez', 'écrivent'], pp: 'écrit', f: 'écrir' },
    boire: { p: ['bois', 'bois', 'boit', 'buvons', 'buvez', 'boivent'], pp: 'bu', f: 'boir' },
    croire: { p: ['crois', 'crois', 'croit', 'croyons', 'croyez', 'croient'], pp: 'cru', f: 'croir' },
    rire: { p: ['ris', 'ris', 'rit', 'rions', 'riez', 'rient'], pp: 'ri', f: 'rir' },
    vivre: { p: ['vis', 'vis', 'vit', 'vivons', 'vivez', 'vivent'], pp: 'vécu', f: 'vivr' },
    suivre: { p: ['suis', 'suis', 'suit', 'suivons', 'suivez', 'suivent'], pp: 'suivi', f: 'suivr' },
    conduire: { p: ['conduis', 'conduis', 'conduit', 'conduisons', 'conduisez', 'conduisent'], pp: 'conduit', f: 'conduir' },
    construire: { p: ['construis', 'construis', 'construit', 'construisons', 'construisez', 'construisent'], pp: 'construit', f: 'construir' },
    'connaître': { p: ['connais', 'connais', 'connaît', 'connaissons', 'connaissez', 'connaissent'], pp: 'connu', f: 'connaîtr' },
    'naître': { p: ['nais', 'nais', 'naît', 'naissons', 'naissez', 'naissent'], pp: 'né', f: 'naîtr' },
    plaire: { p: ['plais', 'plais', 'plaît', 'plaisons', 'plaisez', 'plaisent'], pp: 'plu', f: 'plair' },
    falloir: { p: ['', '', 'faut', '', '', ''], pp: 'fallu', f: 'faudr', only3: true },
    pleuvoir: { p: ['', '', 'pleut', '', '', ''], pp: 'plu', f: 'pleuvr', only3: true },
    asseoir: { p: ['assois', 'assois', 'assoit', 'assoyons', 'assoyez', 'assoient'], pp: 'assis', f: 'assoir' },
    peindre: { p: ['peins', 'peins', 'peint', 'peignons', 'peignez', 'peignent'], pp: 'peint', f: 'peindr' },
    craindre: { p: ['crains', 'crains', 'craint', 'craignons', 'craignez', 'craignent'], pp: 'craint', f: 'craindr' },
    joindre: { p: ['joins', 'joins', 'joint', 'joignons', 'joignez', 'joignent'], pp: 'joint', f: 'joindr' },
    battre: { p: ['bats', 'bats', 'bat', 'battons', 'battez', 'battent'], pp: 'battu', f: 'battr' },
    vaincre: { p: ['vaincs', 'vaincs', 'vainc', 'vainquons', 'vainquez', 'vainquent'], pp: 'vaincu', f: 'vaincr' }
  };
  // radical du passé simple (je …s) des irréguliers
  const PS = { 'être': 'fu', avoir: 'eu', faire: 'fi', dire: 'di', pouvoir: 'pu', vouloir: 'voulu', venir: 'vin', tenir: 'tin', prendre: 'pri', voir: 'vi', savoir: 'su', devoir: 'du', recevoir: 'reçu', mettre: 'mi', partir: 'parti', sortir: 'sorti', dormir: 'dormi', sentir: 'senti', servir: 'servi', courir: 'couru', mourir: 'mouru', ouvrir: 'ouvri', offrir: 'offri', cueillir: 'cueilli', lire: 'lu', 'écrire': 'écrivi', boire: 'bu', croire: 'cru', rire: 'ri', vivre: 'vécu', suivre: 'suivi', conduire: 'conduisi', construire: 'construisi', 'connaître': 'connu', 'naître': 'naqui', plaire: 'plu', falloir: 'fallu', pleuvoir: 'plu', asseoir: 'assi', peindre: 'peigni', craindre: 'craigni', joindre: 'joigni', battre: 'batti', vaincre: 'vainqui' };
  // subjonctif présent irrégulier
  const SUBJ = {
    'être': ['sois', 'sois', 'soit', 'soyons', 'soyez', 'soient'], avoir: ['aie', 'aies', 'ait', 'ayons', 'ayez', 'aient'],
    aller: ['aille', 'ailles', 'aille', 'allions', 'alliez', 'aillent'], faire: ['fasse', 'fasses', 'fasse', 'fassions', 'fassiez', 'fassent'],
    pouvoir: ['puisse', 'puisses', 'puisse', 'puissions', 'puissiez', 'puissent'], savoir: ['sache', 'saches', 'sache', 'sachions', 'sachiez', 'sachent'],
    vouloir: ['veuille', 'veuilles', 'veuille', 'voulions', 'vouliez', 'veuillent'], falloir: ['', '', 'faille', '', '', ''], pleuvoir: ['', '', 'pleuve', '', '', '']
  };
  const IMPER = { 'être': ['sois', 'soyons', 'soyez'], avoir: ['aie', 'ayons', 'ayez'], savoir: ['sache', 'sachons', 'sachez'], vouloir: ['veuille', 'veuillons', 'veuillez'], aller: ['va', 'allons', 'allez'] };
  const PPRES = { avoir: 'ayant', savoir: 'sachant', 'être': 'étant' };
  // verbes conjugués avec « être » au passé composé
  const ETRE = ['aller', 'venir', 'arriver', 'partir', 'entrer', 'sortir', 'rester', 'tomber', 'naître', 'mourir', 'monter', 'descendre', 'retourner', 'devenir', 'revenir', 'rentrer', 'passer', 'apparaître'];
  const SECOND_EXCEPT = ['partir', 'sortir', 'dormir', 'sentir', 'servir', 'mentir', 'courir', 'mourir', 'ouvrir', 'offrir', 'couvrir', 'souffrir', 'cueillir', 'venir', 'tenir', 'acquérir', 'fuir', 'bouillir', 'vêtir'];

  // trouve un irrégulier, y compris avec préfixe (revenir, apprendre, permettre…)
  function findIrr(v) {
    if (IRR[v]) return { pre: '', d: IRR[v], base: v };
    const keys = Object.keys(IRR).sort((a, b) => b.length - a.length);
    for (const k of keys) {
      if (v.endsWith(k) && v.length > k.length && !['avoir', 'être', 'aller', 'dire', 'lire', 'rire', 'voir', 'faire'].includes(k)) return { pre: v.slice(0, -k.length), d: IRR[k], base: k };
    }
    // préfixes sûrs pour quelques verbes courts
    const m = v.match(/^(re|dé|pré|contre|sou|entre|r)(dire|faire|voir|lire)$/);
    if (m && IRR[m[2]]) return { pre: m[1], d: IRR[m[2]], base: m[2] };
    return null;
  }

  const lastVowelE = st => st.match(/^(.*[^e]|)e(ch|[^aeiouyéèêëc])$/); // mener, lever, acheter, achever (pas commencer)
  const lastVowelEacute = st => st.match(/^(.*)é([^aeiouyéèêë]+)$/);

  // présent des verbes en -er avec les changements d'orthographe
  function presentER(v) {
    const st = v.slice(0, -2);
    const end = ['e', 'es', 'e', 'ons', 'ez', 'ent'];
    return end.map((e, i) => {
      let s = st;
      const mute = i !== 3 && i !== 4; // terminaison muette
      if (i === 3) { if (/g$/.test(s)) s += 'e'; if (/c$/.test(s)) s = s.slice(0, -1) + 'ç'; }
      if (mute) {
        if (/(eler|eter)$/.test(v) && !['acheter', 'geler', 'peler', 'modeler', 'harceler', 'congeler', 'déceler', 'racheter', 'crocheter', 'fureter', 'haleter', 'marteler'].includes(v)) s = s + s.slice(-1);
        else if (/[ou]yer$/.test(v)) s = s.slice(0, -1) + 'i';
        else if (lastVowelEacute(s)) { const m = lastVowelEacute(s); s = m[1] + 'è' + m[2]; }
        else if (lastVowelE(s) && !/(eler|eter)$/.test(v) || ['acheter', 'geler', 'peler', 'modeler', 'congeler', 'racheter'].includes(v)) { const m = lastVowelE(s); if (m) s = m[1] + 'è' + m[2]; }
      }
      return s + e;
    });
  }
  // radical du futur des -er
  function futStemER(v) {
    let st = v.slice(0, -2);
    if (v === 'envoyer' || v === 'renvoyer') return st.slice(0, -3) + 'verr';
    if (/(eler|eter)$/.test(v) && !['acheter', 'geler', 'peler', 'modeler', 'congeler', 'racheter'].includes(v)) return st + st.slice(-1) + 'er';
    if (/[ou]yer$/.test(v)) return st.slice(0, -1) + 'ier';
    const m = lastVowelE(st); if (m && !lastVowelEacute(st)) return m[1] + 'è' + m[2] + 'er';
    return v;
  }

  function group(v) {
    if (findIrr(v)) return 'irr';
    if (/er$/.test(v)) return 'er';
    if (/ir$/.test(v) && !SECOND_EXCEPT.some(x => v.endsWith(x))) return 'ir2';
    if (/dre$/.test(v) && !/(indre|oudre)$/.test(v)) return 're';
    return null;
  }

  function present(v) {
    const ir = findIrr(v);
    if (ir) return ir.d.p.map(f => f ? ir.pre + f : '');
    const g = group(v);
    if (g === 'er') return presentER(v);
    if (g === 'ir2') { const st = v.slice(0, -2); return ['is', 'is', 'it', 'issons', 'issez', 'issent'].map(e => st + e); }
    if (g === 're') { const st = v.slice(0, -2); return ['s', 's', '', 'ons', 'ez', 'ent'].map(e => st + e); }
    return null;
  }
  function participle(v) {
    const ir = findIrr(v); if (ir) return ir.pre + ir.d.pp;
    const g = group(v);
    if (g === 'er') return v.slice(0, -2) + 'é';
    if (g === 'ir2') return v.slice(0, -2) + 'i';
    if (g === 're') return v.slice(0, -2) + 'u';
    return null;
  }
  function futStem(v) {
    const ir = findIrr(v); if (ir) return ir.pre + ir.d.f;
    const g = group(v);
    if (g === 'er') return futStemER(v);
    if (g === 'ir2') return v;
    if (g === 're') return v.slice(0, -1);
    return null;
  }
  function impStem(v) {
    const ir = findIrr(v); if (ir && ir.d.imp) return ir.pre + ir.d.imp;
    if (ir && ir.d.only3) return { falloir: 'fall', pleuvoir: 'pleuv' }[ir.base];
    const p = present(v); if (!p || !p[3]) return null;
    return p[3].replace(/ons$/, '');
  }
  const IMP_END = ['ais', 'ais', 'ait', 'ions', 'iez', 'aient'];
  const FUT_END = ['ai', 'as', 'a', 'ons', 'ez', 'ont'];
  const fixSoft = (st, e) => e[0] === 'i' ? st.replace(/ge$/, 'g').replace(/ç$/, 'c') : st;

  const circ = st => st.replace(/([iu])([^iu]*)$/, (m, v, r) => (v === 'i' ? 'î' : 'û') + r);
  function passeSimple(v) {
    const ir = findIrr(v);
    if (ir && ir.base === 'aller') return passeSimple('chanter').map(f => 'all' + f.slice(5));
    if (ir) { const st = PS[ir.base]; if (!st) return null; const S2 = ir.pre + st; return [S2 + 's', S2 + 's', S2 + 't', circ(S2) + 'mes', circ(S2) + 'tes', S2 + 'rent']; }
    const g = group(v);
    if (g === 'er') {
      let st = v.slice(0, -2); const soft = st.replace(/g$/, 'ge').replace(/c$/, 'ç');
      return ['ai', 'as', 'a', 'âmes', 'âtes'].map(e => soft + e).concat([st + 'èrent']);
    }
    if (g === 'ir2' || g === 're') { const st = v.slice(0, -(g === 'ir2' ? 2 : 2)); return ['is', 'is', 'it', 'îmes', 'îtes', 'irent'].map(e => st + e); }
    return null;
  }
  function subjonctif(v) {
    const ir = findIrr(v);
    if (ir && SUBJ[ir.base]) return SUBJ[ir.base].map(f => f ? ir.pre + f : '');
    const p = present(v); if (!p || !p[5]) return null;
    const st = p[5].replace(/ent$/, ''); const imp = impStem(v); if (!imp) return null;
    return [st + 'e', st + 'es', st + 'e', fixSoft(imp, 'i') + 'ions', fixSoft(imp, 'i') + 'iez', st + 'ent'];
  }
  function imperatif(v) {
    const ir = findIrr(v);
    if (ir && ir.d.only3) return null;
    if (ir && IMPER[ir.base]) { const f = IMPER[ir.base]; return ['', ir.pre + f[0], '', ir.pre + f[1], ir.pre + f[2], '']; }
    const p = present(v); if (!p) return null;
    const tu = /es$/.test(p[1]) ? p[1].slice(0, -1) : p[1];
    return ['', tu, '', p[3], p[4], ''];
  }
  function partPresent(v) {
    const ir = findIrr(v);
    if (ir && PPRES[ir.base]) return ir.pre + PPRES[ir.base];
    const st = impStem(v); if (!st) return null;
    return st + 'ant';
  }

  // conjugue : renvoie 6 formes (sans pronom) ou null si le verbe est inconnu
  C.conjugate = (verb, tense) => {
    const v = String(verb || '').trim().toLowerCase().replace(/^se\s+|^s'|^s’/, '');
    if (!/^[a-zàâçéèêëîïôûùüÿœ]+$/.test(v) || v.length < 3) return null;
    const ir = findIrr(v); const only3 = ir && ir.d.only3;
    let out = null;
    if (tense === 'present') out = present(v);
    else if (tense === 'imparfait') { const st = impStem(v); out = st && IMP_END.map(e => fixSoft(st, e) + e); }
    else if (tense === 'futur') { const st = futStem(v); out = st && FUT_END.map(e => st + e); }
    else if (tense === 'conditionnel') { const st = futStem(v); out = st && IMP_END.map(e => st + e); }
    else if (tense === 'pc' || tense === 'pqp') {
      const pp = participle(v); if (!pp) return null;
      if (ETRE.includes(v) || (ir && ETRE.includes(ir.base) && /^(re|de)/.test(ir.pre))) {
        const aux = tense === 'pc' ? ['suis', 'es', 'est', 'sommes', 'êtes', 'sont'] : ['étais', 'étais', 'était', 'étions', 'étiez', 'étaient'];
        const agr = ['(e)', '(e)', '(e)', '(e)s', '(e)(s)', '(e)s'];
        out = aux.map((a, i) => `${a} ${pp}${agr[i]}`);
      } else {
        const aux = tense === 'pc' ? ['ai', 'as', 'a', 'avons', 'avez', 'ont'] : ['avais', 'avais', 'avait', 'avions', 'aviez', 'avaient'];
        out = aux.map(a => `${a} ${pp}`);
      }
    }
    else if (tense === 'ps') out = passeSimple(v);
    else if (tense === 'subj') out = subjonctif(v);
    else if (tense === 'imperatif') out = imperatif(v);
    else if (tense === 'ppresent') { const f = partPresent(v); out = f && [f, '', '', '', '', '']; }
    else if (tense === 'ppasse') { const f = participle(v); out = f && [f, '', '', '', '', '']; }
    if (!out) return null;
    if (only3 && !C.single(tense)) out = out.map((f, i) => i === 2 ? f : '');
    return out;
  };
  C.known = verb => !!C.conjugate(verb, 'present');

  // ---------- correction : accepte avec ou sans pronom, accords (e)(s), apostrophes
  const norm = s => String(s || '').toLowerCase().replace(/[’`´]/g, "'").replace(/\s+/g, ' ').trim();
  const stripPron = s => s.replace(/^(je |j'|j |tu |il\/elle |elle\/il |il |elle |on |nous |vous |ils\/elles |elles\/ils |ils |elles )/, '');
  // variantes acceptées pour une forme comme « allé(e)(s) »
  C.variants = form => {
    const f = norm(form);
    let acc = [''];
    f.split(/(\([^)]*\))/).forEach(part => {
      if (/^\(.*\)$/.test(part)) { const inner = part.slice(1, -1); acc = acc.flatMap(x => [x, x + inner]); }
      else acc = acc.map(x => x + part);
    });
    return [...new Set([f, ...acc])];
  };
  C.check = (typed, form) => {
    const t = stripPron(norm(typed));
    if (!t) return false;
    const vs = C.variants(form).map(stripPron);
    return vs.includes(t);
  };
}
