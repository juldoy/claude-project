/* Bloc-Génies — zone parent : NIP, profils, listes de mots (photo + saisie), statistiques */
{
  const U = BG.u, B = BG.blocks, F = BG.fx, P = BG.prog, S = BG.store, M = BG.math;
  const PA = BG.parent = {};
  let unlockedUntil = 0;
  let sample = null, sampleTried = false;
  const getSample = async () => { if (!sampleTried) { sampleTried = true; try { sample = window.claude && window.claude.use ? await window.claude.use('sample') : null; } catch (e) { sample = null; } } return sample; };

  async function hashPin(pin) {
    try { const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('bg-' + pin)); return [...new Uint8Array(d)].map(b => b.toString(16).padStart(2, '0')).join(''); }
    catch (e) { return 'p' + pin; }
  }

  // pavé NIP
  PA.pinPad = (title, sub) => new Promise(res => {
    const m = BG.app.modal(title, `<p class="muted">${sub}</p><div class="pindots">${'<i></i>'.repeat(4)}</div><div class="keys pinkeys">${[1, 2, 3, 4, 5, 6, 7, 8, 9].map(n => `<button class="key" data-k="${n}">${n}</button>`).join('')}<button class="key del" data-k="del">⌫</button><button class="key" data-k="0">0</button><button class="key kx" data-k="x">Annuler</button></div>`, { onClose: () => res(null) });
    let v = '';
    const draw = () => U.$$('.pindots i', m).forEach((d, k) => d.classList.toggle('on', k < v.length));
    const press = k => {
      F.click();
      if (k === 'x') { BG.app.closeModal(); res(null); return; }
      if (k === 'del') v = v.slice(0, -1); else if (v.length < 4) v += k;
      draw();
      if (v.length === 4) { const out = v; setTimeout(() => { BG.app.closeModal(true); res(out); }, 150); }
    };
    U.$$('.key', m).forEach(b => b.onclick = () => press(b.dataset.k));
    const kh = e => { if (/^[0-9]$/.test(e.key)) press(e.key); else if (e.key === 'Backspace') press('del'); };
    addEventListener('keydown', kh); m.addEventListener('mclose', () => removeEventListener('keydown', kh));
  });

  PA.unlock = async () => {
    if (Date.now() < unlockedUntil) return true;
    const st = S.settings();
    if (!st || !st.pin) {
      if (!S.confirmed) { BG.app.toast('Connexion à ta sauvegarde en cours… réessaie dans un instant.'); return false; }
      const a = await PA.pinPad('Crée ton code parent', 'Choisis un code à 4 chiffres. Il protège la zone parent.');
      if (!a) return false;
      const b = await PA.pinPad('Confirme le code', 'Entre le même code encore une fois.');
      if (a !== b) { BG.app.toast('Les codes ne sont pas pareils. Recommence.'); return false; }
      S.saveSettings(Object.assign({}, st || {}, { pin: await hashPin(a), created: Date.now() }));
      unlockedUntil = Date.now() + 15 * 60000; return true;
    }
    const v = await PA.pinPad('Zone parent', 'Entre ton code à 4 chiffres.');
    if (!v) return false;
    if (await hashPin(v) === st.pin) { unlockedUntil = Date.now() + 15 * 60000; return true; }
    F.bad(); BG.app.toast('Code incorrect.'); return false;
  };
  PA.lock = () => { unlockedUntil = 0; };

  // ---------- écran
  let tab = 'listes';
  PA.render = (root) => {
    const kids = S.profiles();
    root.innerHTML = `
      <div class="ptabs scroll">${[['listes', '📝 Listes de mots'], ['verbes', '🔤 Verbes'], ['homos', '🎯 Homophones'], ['enfants', '👧👦 Enfants'], ['stats', '📊 Progrès'], ['reglages', '⚙️ Réglages']].map(([k, n]) => `<button class="ptab ${tab === k ? 'on' : ''}" data-t="${k}">${n}</button>`).join('')}</div>
      <div class="pbody"></div>`;
    U.$$('.ptab', root).forEach(b => b.onclick = () => { tab = b.dataset.t; F.click(); PA.render(root); });
    const body = U.$('.pbody', root);
    ({ listes, verbes, homos, enfants, stats, reglages })[tab](body, kids, root);
  };

  // ---------- listes
  function listes(body, kids, root) {
    const all = S.allLists().filter(l => l.type !== 'verbs' && l.type !== 'homos');
    const name = id => (S.profile(id) || {}).name || '?';
    body.innerHTML = `
      <div class="panel">
        <div class="phead"><h2>Listes de mots</h2><button class="btn" id="newList">＋ Nouvelle liste</button></div>
        ${!kids.length ? '<p class="muted">Crée d’abord les profils des enfants (onglet Enfants).</p>' : ''}
        ${all.length ? all.map(l => `
          <div class="lrow ${l.archived ? 'arch' : ''}" data-id="${U.esc(l.id)}">
            <div class="lmain"><b>${U.esc(l.title || 'Liste')}</b>
              <div class="muted">${(l.words || []).length} mots · ${(l.profiles || []).map(id => U.esc(name(id))).join(', ') || 'aucun enfant'}${l.archived ? ' · archivée' : ''}${l.sentences ? ' · phrases ✓' : ''}</div>
              <div class="wchips">${(l.words || []).slice(0, 14).map(w => `<span>${U.esc(w)}</span>`).join('')}${(l.words || []).length > 14 ? '<span>…</span>' : ''}</div></div>
            <div class="lact"><button class="btn sm" data-edit>Modifier</button><button class="btn sm ghost" data-arch>${l.archived ? 'Réactiver' : 'Archiver'}</button></div>
          </div>`).join('') : '<p class="muted">Aucune liste pour l’instant. Ajoute la liste de la semaine en photo ou à la main.</p>'}
      </div>`;
    U.$('#newList', body).onclick = () => editList(null, () => PA.render(root));
    U.$$('.lrow', body).forEach(r => {
      const l = S.list(r.dataset.id);
      U.$('[data-edit]', r).onclick = () => editList(l, () => PA.render(root));
      U.$('[data-arch]', r).onclick = () => { const c = U.clone(l); c.archived = !c.archived; S.saveList(c); PA.render(root); };
    });
  }

  function editList(l, after) {
    const kids = S.profiles();
    const isNew = !l;
    l = l ? U.clone(l) : { id: U.uid(), title: 'Semaine du ' + U.dateFr(), words: [], profiles: kids.length === 1 ? [kids[0].id] : [], created: Date.now() };
    const m = BG.app.modal(isNew ? 'Nouvelle liste de mots' : 'Modifier la liste', `
      <label class="fld"><span>Titre</span><input id="lTitle" maxlength="60" value="${U.esc(l.title)}"></label>
      <div class="fld"><span>Pour qui ?</span><div class="kidpick">${kids.map(k => `<label class="kp"><input type="checkbox" value="${U.esc(k.id)}" ${l.profiles.includes(k.id) ? 'checked' : ''}>${B.avatarSVG(k.avatar, 0, 'avatar tiny')}<b>${U.esc(k.name)}</b></label>`).join('')}</div></div>
      <div class="photo">
        <label class="btn photobtn">📷 Prendre la liste en photo<input id="lPhoto" type="file" accept="image/*" capture="environment" hidden></label>
        <label class="btn ghost photobtn">🖼 Choisir une image<input id="lPhoto2" type="file" accept="image/*" hidden></label>
        <div class="pstat muted" id="pStat">Claude lit les mots sur la photo. Tu pourras corriger avant d’enregistrer.</div>
      </div>
      <label class="fld"><span>Mots (un par ligne)</span><textarea id="lWords" rows="9" placeholder="maison&#10;château&#10;bientôt">${U.esc((l.words || []).join('\n'))}</textarea></label>
      <div class="muted" id="wCount"></div>
      <label class="chk"><input type="checkbox" id="lSent" ${l.sentences ? 'checked' : ''}> Créer des phrases d’exemple pour la dictée (avec Claude)</label>
      <div class="mact">
        ${!isNew ? '<button class="btn danger ghost" id="lDel">Supprimer</button>' : ''}
        <button class="btn ghost" id="lCancel">Annuler</button><button class="btn" id="lSave">Enregistrer</button>
      </div>`);
    const ta = U.$('#lWords', m);
    const parse = () => [...new Set(ta.value.split(/[\n,;]+/).map(w => w.trim().replace(/^\d+[.)\-\s]+/, '').replace(/\s+/g, ' ')).filter(w => w && w.length <= 40))];
    const count = () => { U.$('#wCount', m).textContent = parse().length + ' mot(s)'; };
    ta.oninput = count; count();
    const onPhoto = async e => {
      const file = e.target.files && e.target.files[0]; if (!file) return;
      const stat = U.$('#pStat', m);
      const s = await getSample();
      if (!s) { stat.textContent = 'La lecture de photo n’est pas disponible ici. Tape les mots à la main.'; return; }
      try {
        const lim = s.limits ? await s.limits() : { images: true };
        if (lim && lim.images === false) { stat.textContent = 'La lecture de photo n’est pas disponible ici. Tape les mots à la main.'; return; }
      } catch (er) {}
      stat.innerHTML = '<span class="spin"></span> Claude lit la liste…';
      try {
        const blob = await shrink(file);
        const out = await s.json(`Voici la photo d'une liste de mots d'orthographe (vocabulaire) d'un élève du primaire, en français.
Extrais UNIQUEMENT les mots ou courtes expressions de la liste à apprendre, exactement comme ils sont écrits (avec accents, apostrophes et traits d'union, en minuscules sauf noms propres).
Ignore les titres, numéros, consignes, dates, noms d'élève, signatures et décorations. Ne traduis rien. N'invente aucun mot.
Si un mot a un déterminant (ex. « la maison », « un oiseau »), garde-le comme sur la feuille.
Réponds seulement en JSON : {"titre": "titre de la liste ou chaîne vide", "mots": ["mot1", "mot2"]}`, { images: [blob], modelTier: 'default' });
        const words = (out && Array.isArray(out.mots) ? out.mots : []).map(w => String(w).trim()).filter(Boolean);
        if (!words.length) { stat.textContent = 'Je n’ai trouvé aucun mot. Essaie une photo plus nette, bien éclairée.'; return; }
        const cur = parse();
        ta.value = [...new Set([...cur, ...words])].join('\n'); count();
        if (out.titre && /^Semaine du/.test(U.$('#lTitle', m).value)) U.$('#lTitle', m).value = String(out.titre).slice(0, 60);
        stat.textContent = `✔ ${words.length} mots trouvés. Vérifie-les et corrige au besoin.`;
      } catch (er) {
        console.warn(er);
        stat.textContent = er && er.code === 'not_granted' ? 'Lecture de photo refusée. Tape les mots à la main.' : er && er.code === 'rate_limited' ? 'Trop de demandes, réessaie dans une minute.' : 'Oups, la lecture n’a pas marché. Réessaie ou tape les mots.';
      }
      e.target.value = '';
    };
    U.$('#lPhoto', m).onchange = onPhoto; U.$('#lPhoto2', m).onchange = onPhoto;
    U.$('#lCancel', m).onclick = () => BG.app.closeModal();
    const del = U.$('#lDel', m);
    if (del) del.onclick = async () => { if (await BG.app.confirm('Supprimer cette liste ?', 'Les enfants ne pourront plus y jouer.', 'Supprimer', 'Annuler')) { S.deleteList(l.id); BG.app.closeModal(); after(); } };
    U.$('#lSave', m).onclick = async () => {
      const words = parse();
      if (!words.length) { BG.app.toast('Ajoute au moins un mot.'); return; }
      l.title = U.$('#lTitle', m).value.trim() || 'Liste';
      l.words = words;
      l.profiles = U.$$('.kidpick input:checked', m).map(i => i.value);
      if (!l.profiles.length && kids.length) { BG.app.toast('Choisis au moins un enfant.'); return; }
      const wantSent = U.$('#lSent', m).checked;
      if (!wantSent) delete l.sentences;
      const btn = U.$('#lSave', m); btn.disabled = true;
      if (wantSent) {
        const missing = words.filter(w => !(l.sentences && l.sentences[w]));
        const s = await getSample();
        if (s && missing.length) {
          btn.innerHTML = '<span class="spin"></span> Phrases…';
          try {
            const out = await s.json(`Pour chaque mot de cette liste d'orthographe, écris une phrase courte, simple et amusante (niveau 2e à 4e année du primaire, français du Québec) qui contient exactement ce mot. Maximum 12 mots par phrase.
Mots : ${JSON.stringify(missing)}
Réponds seulement en JSON : {"phrases": {"mot": "phrase"}}`, { modelTier: 'quick' });
            const ph = out && out.phrases && typeof out.phrases === 'object' ? out.phrases : {};
            l.sentences = Object.assign({}, l.sentences || {});
            words.forEach(w => { if (typeof ph[w] === 'string') l.sentences[w] = ph[w].slice(0, 160); });
          } catch (er) { console.warn(er); BG.app.toast('Les phrases n’ont pas pu être créées. La liste est enregistrée quand même.'); }
        } else if (!s) BG.app.toast('Création de phrases indisponible ici.');
      }
      if (l.sentences) Object.keys(l.sentences).forEach(k => { if (!words.includes(k)) delete l.sentences[k]; });
      l.updated = Date.now();
      S.saveList(l);
      F.coin(); BG.app.closeModal(); BG.app.toast('Liste enregistrée ✔'); after();
    };
  }

  // ---------- verbes à conjuguer
  const C = BG.conj;
  function verbes(body, kids, root) {
    const all = S.allLists().filter(l => l.type === 'verbs');
    const name = id => (S.profile(id) || {}).name || '?';
    body.innerHTML = `
      <div class="panel">
        <div class="phead"><h2>Verbes à conjuguer</h2><button class="btn" id="newVerbs">＋ Nouvelle liste de verbes</button></div>
        <p class="muted">Écris seulement le verbe et choisis le temps (ex. <b>aimer</b> au présent) : l’app trouve la conjugaison toute seule. Les enfants écrivent ensuite toutes les formes : j’aime, tu aimes, il/elle aime…</p>
        ${!kids.length ? '<p class="muted">Crée d’abord les profils des enfants (onglet Enfants).</p>' : ''}
        ${all.length ? all.map(l => `
          <div class="lrow ${l.archived ? 'arch' : ''}" data-id="${U.esc(l.id)}">
            <div class="lmain"><b>${U.esc(l.title || 'Verbes')}</b>
              <div class="muted">${(l.verbs || []).length} verbe(s) · ${(l.profiles || []).map(id => U.esc(name(id))).join(', ') || 'aucun enfant'}${l.archived ? ' · archivée' : ''}</div>
              <div class="wchips">${(l.verbs || []).map(it => `<span>${U.esc(it.v)} · ${U.esc((C.tenses[it.t] || it.t).toLowerCase())}</span>`).join('')}</div></div>
            <div class="lact"><button class="btn sm" data-edit>Modifier</button><button class="btn sm ghost" data-arch>${l.archived ? 'Réactiver' : 'Archiver'}</button></div>
          </div>`).join('') : '<p class="muted">Aucune liste de verbes pour l’instant.</p>'}
      </div>`;
    U.$('#newVerbs', body).onclick = () => editVerbs(null, () => PA.render(root));
    U.$$('.lrow', body).forEach(r => {
      const l = S.list(r.dataset.id);
      U.$('[data-edit]', r).onclick = () => editVerbs(l, () => PA.render(root));
      U.$('[data-arch]', r).onclick = () => { const c = U.clone(l); c.archived = !c.archived; S.saveList(c); PA.render(root); };
    });
  }

  function editVerbs(l, after) {
    const kids = S.profiles();
    const isNew = !l;
    l = l ? U.clone(l) : { id: U.uid(), type: 'verbs', title: 'Verbes du ' + U.dateFr(), verbs: [], words: [], profiles: kids.length === 1 ? [kids[0].id] : [], created: Date.now() };
    const m = BG.app.modal(isNew ? 'Nouvelle liste de verbes' : 'Modifier les verbes', `
      <label class="fld"><span>Titre</span><input id="vTitle" maxlength="60" value="${U.esc(l.title)}"></label>
      <div class="fld"><span>Pour qui ?</span><div class="kidpick">${kids.map(k => `<label class="kp"><input type="checkbox" value="${U.esc(k.id)}" ${l.profiles.includes(k.id) ? 'checked' : ''}>${B.avatarSVG(k.avatar, 0, 'avatar tiny')}<b>${U.esc(k.name)}</b></label>`).join('')}</div></div>
      <div class="vadd">
        <label class="fld"><span>Verbes à l’infinitif (un ou plusieurs, séparés par des virgules)</span><input id="vVerb" maxlength="300" placeholder="aimer, finir, aller, être" autocapitalize="off" autocorrect="off" spellcheck="false"></label>
        <div class="fld"><span>Temps</span><div class="tpick">${Object.entries(C.tenses).map(([k, n], i) => `<label class="kp"><input type="checkbox" value="${k}" ${i === 0 ? 'checked' : ''}><b>${n}</b></label>`).join('')}</div></div>
        <button class="btn" id="vAdd">＋ Ajouter les verbes</button>
        <div class="muted small" id="vStat"></div>
      </div>
      <div id="vItems"></div>
      <div class="mact">
        ${!isNew ? '<button class="btn danger ghost" id="vDel">Supprimer</button>' : ''}
        <button class="btn ghost" id="vCancel">Annuler</button><button class="btn" id="vSave">Enregistrer</button>
      </div>`);
    const items = U.$('#vItems', m), stat = U.$('#vStat', m);
    const need = it => C.single(it.t) ? 1 : ['falloir', 'pleuvoir'].includes(it.v) ? (it.t === 'imperatif' ? 0 : 1) : C.slots(it.t).length;
    const draw = () => {
      // conjugaison affichée toute faite ; champs modifiables seulement sur demande (ou si des formes manquent)
      items.innerHTML = l.verbs.length ? l.verbs.map((it, n) => { const edit = it.edit || it.f.filter(Boolean).length < need(it); return `<div class="vitem" data-n="${n}">
        <div class="vih"><b>${U.esc(it.v)}</b> · ${U.esc(C.tenses[it.t] || it.t)}${edit ? '' : '<button class="btn sm ghost" data-ed>✏️ Corriger</button>'}<button class="btn sm ghost" data-rm aria-label="Retirer">✕</button></div>
        ${edit ? `<p class="muted small">${it.edit ? 'Corrige les formes au besoin :' : 'Écris les formes manquantes :'}</p><div class="vforms">${C.slots(it.t).map(i => `<label><span>${U.esc(C.askLabel(it.t, i))}</span><input data-i="${i}" value="${U.esc(it.f[i] || '')}" autocapitalize="off" autocorrect="off" spellcheck="false"></label>`).join('')}</div>`
          : `<div class="vread">${it.f.map((f, i) => f ? `<span>${U.esc(C.full(it.t, i, f))}</span>` : '').join('')}</div>`}
      </div>`; }).join('') : '<p class="muted">Ajoute un premier verbe ci-dessus.</p>';
      U.$$('.vitem', items).forEach(el => {
        const it = l.verbs[+el.dataset.n];
        U.$('[data-rm]', el).onclick = () => { l.verbs.splice(+el.dataset.n, 1); draw(); };
        const ed = U.$('[data-ed]', el); if (ed) ed.onclick = () => { it.edit = true; draw(); };
        U.$$('input', el).forEach(inp => inp.oninput = () => { it.f[+inp.dataset.i] = inp.value.trim(); });
      });
    };
    draw();
    // conjugaison par Claude quand le verbe n'est pas dans le moteur
    const askClaude = async (v, tenses) => {
      const s = await getSample(); if (!s) return null;
      const out = await s.json(`Conjugue le verbe français « ${v} » aux temps suivants : ${tenses.map(t => C.tenses[t]).join(', ')}.
Donne seulement la forme verbale SANS le pronom (ex. pour « j'aime » écris « aime » ; au passé composé écris « ai aimé »). Personnes dans l'ordre : je, tu, il/elle, nous, vous, ils/elles.
Pour un accord avec « être » au passé composé, écris par exemple « suis allé(e) ».
Subjonctif : sans « que » (ex. « aime »). Impératif : seulement tu, nous, vous (laisse "" pour je, il/elle, ils/elles). Participe présent ou passé : la forme en première position, les 5 autres "".
Réponds seulement en JSON : {"valide": true, "temps": {${tenses.map(t => `"${t}": ["", "", "", "", "", ""]`).join(', ')}}}. Si ce n'est pas un verbe français, réponds {"valide": false}.`, { modelTier: 'quick' });
      if (!out || out.valide === false || !out.temps) return false;
      return out.temps;
    };
    const addOne = async (v, tenses) => {
      const fresh = tenses.filter(t => !l.verbs.some(it => it.v === v && it.t === t));
      if (!fresh.length) return 'dup';
      const unknown = [];
      fresh.forEach(t => { const f = C.conjugate(v, t); if (f) l.verbs.push({ v, t, f }); else unknown.push(t); });
      if (!unknown.length) return 'ok';
      stat.innerHTML = `<span class="spin"></span> Claude conjugue « ${U.esc(v)} »…`;
      try {
        const res = await askClaude(v, unknown);
        if (res === false) return 'bad';
        if (res) { unknown.forEach(t => { const sl = C.slots(t); const f = Array.isArray(res[t]) ? [0, 1, 2, 3, 4, 5].map(i => sl.includes(i) ? String(res[t][i] || '').trim() : '') : ['', '', '', '', '', '']; l.verbs.push({ v, t, f }); }); return 'ok'; }
      } catch (er) { console.warn(er); }
      unknown.forEach(t => l.verbs.push({ v, t, f: ['', '', '', '', '', ''] }));
      return 'manual';
    };
    const addFromInput = async () => {
      const verbs = [...new Set(U.$('#vVerb', m).value.toLowerCase().replace(/\b(se|s’|s')\s*/g, ' ').split(/[,;\n\/]+|\s+/).map(x => x.trim()).filter(x => x.length > 1 && !['et', 'se'].includes(x)))];
      const tenses = U.$$('.tpick input:checked', m).map(i => i.value);
      if (!verbs.length) { BG.app.toast('Écris au moins un verbe.'); return; }
      if (!tenses.length) { BG.app.toast('Choisis au moins un temps.'); return; }
      const btn = U.$('#vAdd', m); btn.disabled = true;
      const res = { ok: [], dup: [], bad: [], manual: [] };
      for (const v of verbs) res[await addOne(v, tenses)].push(v);
      btn.disabled = false;
      const msg = [];
      if (res.ok.length) msg.push(`✔ ${res.ok.length} verbe${res.ok.length > 1 ? 's' : ''} conjugué${res.ok.length > 1 ? 's' : ''} automatiquement. Tu n’as rien à taper : touche Enregistrer.`);
      if (res.manual.length) msg.push(`À écrire à la main : ${res.manual.join(', ')}.`);
      if (res.bad.length) msg.push(`Pas des verbes ? ${res.bad.join(', ')} (vérifie l’orthographe).`);
      if (res.dup.length) msg.push(`Déjà dans la liste : ${res.dup.join(', ')}.`);
      stat.textContent = msg.join(' ');
      U.$('#vVerb', m).value = res.bad.join(', '); F.pop(); draw();
    };
    U.$('#vAdd', m).onclick = () => addFromInput();
    U.$('#vVerb', m).onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); U.$('#vAdd', m).click(); } };
    U.$('#vCancel', m).onclick = () => BG.app.closeModal();
    const del = U.$('#vDel', m);
    if (del) del.onclick = async () => { if (await BG.app.confirm('Supprimer ces verbes ?', 'Les enfants ne pourront plus y jouer.', 'Supprimer', 'Annuler')) { S.deleteList(l.id); BG.app.closeModal(); after(); } };
    U.$('#vSave', m).onclick = async () => {
      // verbes écrits mais pas encore ajoutés : on les ajoute avant d'enregistrer
      if (U.$('#vVerb', m).value.trim()) { await addFromInput(); if (U.$('#vVerb', m).value.trim()) return; }
      l.verbs = l.verbs.filter(it => it.f.some(Boolean)).map(it => ({ v: it.v, t: it.t, f: it.f }));
      if (!l.verbs.length) { BG.app.toast('Ajoute au moins un verbe.'); return; }
      const holes = l.verbs.find(it => it.f.filter(Boolean).length < need(it));
      if (holes) { BG.app.toast(`Il manque des formes pour « ${holes.v} ».`); return; }
      l.title = U.$('#vTitle', m).value.trim() || 'Verbes';
      l.profiles = U.$$('.kidpick input:checked', m).map(i => i.value);
      if (!l.profiles.length && kids.length) { BG.app.toast('Choisis au moins un enfant.'); return; }
      l.updated = Date.now();
      S.saveList(l); F.coin(); BG.app.closeModal(); BG.app.toast('Verbes enregistrés ✔'); after();
    };
  }

  // ---------- homophones
  const HO = () => BG.homos;
  function homos(body, kids, root) {
    const all = S.allLists().filter(l => l.type === 'homos');
    const name = id => (S.profile(id) || {}).name || '?';
    body.innerHTML = `
      <div class="panel">
        <div class="phead"><h2>Homophones</h2><button class="btn" id="newHomos">＋ Nouvelle liste d’homophones</button></div>
        <p class="muted">Écris un groupe de mots qui se prononcent pareil (ex. <b>ces, ses, c’est, s’est, sais, sait</b>). L’app prépare les phrases toute seule : banque intégrée pour les groupes connus, sinon Claude les écrit. Tu peux toujours les modifier.</p>
        ${!kids.length ? '<p class="muted">Crée d’abord les profils des enfants (onglet Enfants).</p>' : ''}
        ${all.length ? all.map(l => `
          <div class="lrow ${l.archived ? 'arch' : ''}" data-id="${U.esc(l.id)}">
            <div class="lmain"><b>${U.esc(l.title || 'Homophones')}</b>
              <div class="muted">${(l.groups || []).length} groupe(s) · ${(l.groups || []).reduce((n, g) => n + (g.s || []).length, 0)} phrases · ${(l.profiles || []).map(id => U.esc(name(id))).join(', ') || 'aucun enfant'}${l.archived ? ' · archivée' : ''}</div>
              <div class="wchips">${(l.groups || []).map(g => `<span>${U.esc(g.forms.join(' / ').replace(/'/g, '’'))}</span>`).join('')}</div></div>
            <div class="lact"><button class="btn sm" data-edit>Modifier</button><button class="btn sm ghost" data-arch>${l.archived ? 'Réactiver' : 'Archiver'}</button></div>
          </div>`).join('') : '<p class="muted">Aucune liste d’homophones pour l’instant.</p>'}
      </div>`;
    U.$('#newHomos', body).onclick = () => editHomos(null, () => PA.render(root));
    U.$$('.lrow', body).forEach(r => {
      const l = S.list(r.dataset.id);
      U.$('[data-edit]', r).onclick = () => editHomos(l, () => PA.render(root));
      U.$('[data-arch]', r).onclick = () => { const c = U.clone(l); c.archived = !c.archived; S.saveList(c); PA.render(root); };
    });
  }

  function editHomos(l, after) {
    const kids = S.profiles();
    const isNew = !l;
    l = l ? U.clone(l) : { id: U.uid(), type: 'homos', title: 'Homophones du ' + U.dateFr(), groups: [], words: [], profiles: kids.length === 1 ? [kids[0].id] : [], created: Date.now() };
    const m = BG.app.modal(isNew ? 'Nouvelle liste d’homophones' : 'Modifier les homophones', `
      <label class="fld"><span>Titre</span><input id="hTitle" maxlength="60" value="${U.esc(l.title)}"></label>
      <div class="fld"><span>Pour qui ?</span><div class="kidpick">${kids.map(k => `<label class="kp"><input type="checkbox" value="${U.esc(k.id)}" ${l.profiles.includes(k.id) ? 'checked' : ''}>${B.avatarSVG(k.avatar, 0, 'avatar tiny')}<b>${U.esc(k.name)}</b></label>`).join('')}</div></div>
      <div class="vadd">
        <label class="fld"><span>Un groupe d’homophones (séparés par des virgules)</span><input id="hForms" maxlength="200" placeholder="ces, ses, c’est, s’est, sais, sait" autocapitalize="off" autocorrect="off" spellcheck="false"></label>
        <button class="btn" id="hAdd">＋ Ajouter le groupe</button>
        <div class="muted small" id="hStat"></div>
      </div>
      <div id="hItems"></div>
      <div class="mact">
        ${!isNew ? '<button class="btn danger ghost" id="hDel">Supprimer</button>' : ''}
        <button class="btn ghost" id="hCancel">Annuler</button><button class="btn" id="hSave">Enregistrer</button>
      </div>`);
    const items = U.$('#hItems', m), stat = U.$('#hStat', m);
    const count = (g, f) => g.s.filter(x => x.a === f).length;
    const draw = () => {
      items.innerHTML = l.groups.map((g, n) => {
        const missing = g.forms.filter(f => !count(g, f));
        return `<div class="vitem" data-n="${n}">
          <div class="vih"><b>${U.esc(g.forms.join(' / ').replace(/'/g, '’'))}</b>${g.open ? '' : '<button class="btn sm ghost" data-ed>✏️ Phrases</button>'}<button class="btn sm ghost" data-rm aria-label="Retirer">✕</button></div>
          <div class="hcounts">${g.forms.map(f => `<span class="${count(g, f) ? '' : 'miss'}">${U.esc(f.replace(/'/g, '’'))} : ${count(g, f)} phrase${count(g, f) > 1 ? 's' : ''}</span>`).join('')}</div>
          ${missing.length ? `<p class="small warn">Il manque des phrases pour : <b>${U.esc(missing.join(', ').replace(/'/g, '’'))}</b>. Écris-les ci-dessous.</p>` : ''}
          ${g.open || missing.length ? `<p class="muted small">Une phrase par ligne. Mets le bon mot entre étoiles : <b>*Ces*</b> souliers-là sont trop petits.</p><textarea class="hlines" rows="8">${U.esc(HO().toLines(g))}</textarea>` : ''}
        </div>`;
      }).join('');
      U.$$('.vitem', items).forEach(el => {
        const g = l.groups[+el.dataset.n];
        U.$('[data-rm]', el).onclick = () => { l.groups.splice(+el.dataset.n, 1); draw(); };
        const ed = U.$('[data-ed]', el); if (ed) ed.onclick = () => { g.open = true; draw(); };
        const ta = U.$('.hlines', el); if (ta) ta.onchange = () => { readLines(g, ta); draw(); };
      });
    };
    const readLines = (g, ta) => {
      const r = HO().fromLines(ta.value, g.forms);
      g.s = r.s;
      if (r.bad.length) BG.app.toast(`${r.bad.length} ligne(s) ignorée(s) : mets un des mots du groupe entre *étoiles*.`);
    };
    draw();
    const askClaude = async (forms, need) => {
      const s = await getSample(); if (!s) return null;
      const out = await s.json(`Homophones à pratiquer : ${forms.join(', ')}. Pour des enfants de 8 à 10 ans (français du Québec).
Pour chacune de ces formes : ${need.join(', ')}, écris 5 phrases courtes et simples où le mot est remplacé par ___ (trois soulignés, une seule fois par phrase).
Chaque phrase doit avoir UNE SEULE bonne réponse parmi : ${forms.join(', ')}. Donne aussi pour chaque forme un truc court (15 mots maximum) pour la reconnaître.
Réponds seulement en JSON : {"valide": true, "formes": {"forme": {"truc": "…", "phrases": ["…", "…"]}}}. Si ces mots ne sont pas des homophones français, réponds {"valide": false}.`, { modelTier: 'quick' });
      if (!out || out.valide === false || !out.formes) return false;
      return out.formes;
    };
    const addGroup = async () => {
      const raw = U.$('#hForms', m).value;
      const forms = [...new Set(raw.split(/[,;\n\/]+/).map(x => HO().norm(x)).filter(Boolean))];
      if (forms.length < 2) { BG.app.toast('Écris au moins 2 mots, séparés par des virgules.'); return false; }
      const key = forms.slice().sort().join('|');
      if (l.groups.some(g => g.forms.slice().sort().join('|') === key)) { BG.app.toast('Ce groupe est déjà dans la liste.'); U.$('#hForms', m).value = ''; return true; }
      const bank = HO().fromBank(forms);
      const g = { forms, tips: bank.tips, s: bank.s };
      const need = forms.filter(f => !count(g, f));
      const btn = U.$('#hAdd', m); btn.disabled = true;
      let msg = need.length < forms.length ? `✔ Phrases prêtes pour ${forms.length - need.length} mot(s) (banque intégrée).` : '';
      if (need.length) {
        stat.innerHTML = `<span class="spin"></span> Claude écrit des phrases pour « ${U.esc(need.join(', '))} »…`;
        try {
          const res = await askClaude(forms, need);
          if (res === false) msg += ' Claude ne reconnaît pas ces mots comme des homophones : écris les phrases toi-même.';
          else if (res) {
            need.forEach(f => {
              const e = res[f] || res[f.replace(/'/g, '’')] || Object.entries(res).find(([k]) => HO().norm(k) === f)?.[1];
              if (!e) return;
              if (e.truc) g.tips[f] = String(e.truc).slice(0, 120);
              (e.phrases || []).map(t => String(t).trim()).filter(t => (t.match(/___/g) || []).length === 1).slice(0, 6).forEach(t => g.s.push({ t: t.replace(/_{3,}/, '___'), a: f }));
            });
            const left = forms.filter(f => !count(g, f));
            msg += left.length ? ` Il manque encore des phrases pour : ${left.join(', ')}.` : ' ✔ Claude a écrit les phrases manquantes.';
          } else msg += ' Claude n’est pas disponible : écris les phrases manquantes toi-même.';
        } catch (er) { console.warn(er); msg += ' Claude n’a pas répondu : écris les phrases manquantes toi-même.'; }
      }
      btn.disabled = false;
      l.groups.push(g);
      stat.textContent = msg.trim() + ' Touche Enregistrer quand c’est prêt.';
      U.$('#hForms', m).value = ''; F.pop(); draw();
      return true;
    };
    U.$('#hAdd', m).onclick = () => addGroup();
    U.$('#hForms', m).onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); addGroup(); } };
    U.$('#hCancel', m).onclick = () => BG.app.closeModal();
    const del = U.$('#hDel', m);
    if (del) del.onclick = async () => { if (await BG.app.confirm('Supprimer ces homophones ?', 'Les enfants ne pourront plus y jouer.', 'Supprimer', 'Annuler')) { S.deleteList(l.id); BG.app.closeModal(); after(); } };
    U.$('#hSave', m).onclick = async () => {
      if (U.$('#hForms', m).value.trim()) { const ok = await addGroup(); if (!ok) return; }
      U.$$('.vitem', items).forEach(el => { const ta = U.$('.hlines', el); if (ta) readLines(l.groups[+el.dataset.n], ta); });
      if (!l.groups.length) { BG.app.toast('Ajoute au moins un groupe d’homophones.'); return; }
      const holes = l.groups.find(g => g.forms.some(f => !count(g, f)));
      if (holes) { draw(); BG.app.toast(`Il manque des phrases pour « ${holes.forms.filter(f => !count(holes, f)).join(', ')} ».`); return; }
      l.title = U.$('#hTitle', m).value.trim() || 'Homophones';
      l.profiles = U.$$('.kidpick input:checked', m).map(i => i.value);
      if (!l.profiles.length && kids.length) { BG.app.toast('Choisis au moins un enfant.'); return; }
      l.groups = l.groups.map(g => ({ forms: g.forms, tips: g.tips || {}, s: g.s }));
      l.updated = Date.now();
      S.saveList(l); F.coin(); BG.app.closeModal(); BG.app.toast('Homophones enregistrés ✔'); after();
    };
  }

  // réduit la photo (max 1600 px, JPEG)
  function shrink(file) {
    return new Promise((res, rej) => {
      const url = URL.createObjectURL(file); const im = new Image();
      im.onload = () => {
        const k = Math.min(1, 1600 / Math.max(im.width, im.height));
        const c = document.createElement('canvas'); c.width = Math.round(im.width * k); c.height = Math.round(im.height * k);
        c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); URL.revokeObjectURL(url);
        c.toBlob(b => b ? res(b) : rej(new Error('image')), 'image/jpeg', .85);
      };
      im.onerror = () => { URL.revokeObjectURL(url); rej(new Error('image')); };
      im.src = url;
    });
  }

  // ---------- enfants
  function enfants(body, kids, root) {
    body.innerHTML = `
      <div class="panel"><div class="phead"><h2>Enfants</h2><button class="btn" id="addKid">＋ Ajouter un enfant</button></div>
      ${kids.map(k => `<div class="krow" data-id="${U.esc(k.id)}">${B.avatarSVG(k.avatar, k.tool, 'avatar tiny')}
        <div class="lmain"><b>${U.esc(k.name)}</b><div class="muted">Niveau ${P.levelInfo(k.xp).level} · ${U.esc(P.levelInfo(k.xp).rank)}${k.locked ? ' · réglages maths verrouillés' : ''}</div></div>
        <div class="lact"><button class="btn sm" data-av>Modifier le perso</button><button class="btn sm" data-ren>Renommer</button><button class="btn sm" data-math>Réglages maths</button><button class="btn sm ghost" data-gift>🎁 Gemmes</button><button class="btn sm danger ghost" data-del>Supprimer</button></div></div>`).join('') || '<p class="muted">Aucun enfant. Ajoute un profil pour chacun.</p>'}
      </div>`;
    U.$('#addKid', body).onclick = () => PA.newKid(() => PA.render(root));
    U.$$('.krow', body).forEach(r => {
      const k = () => S.profile(r.dataset.id);
      U.$('[data-av]', r).onclick = async () => { await BG.app.avatarModal(k(), `Le perso de ${k().name}`); PA.render(root); };
      U.$('[data-ren]', r).onclick = async () => { const n = await BG.app.ask('Nouveau nom', k().name); if (n) { const p = U.clone(k()); p.name = n.slice(0, 20); S.saveProfile(p, true); PA.render(root); } };
      U.$('[data-math]', r).onclick = () => { const p = U.clone(k()); BG.app.mathSettingsModal(p, true, () => PA.render(root)); };
      U.$('[data-gift]', r).onclick = async () => { const n = await BG.app.ask('Combien de gemmes offrir ?', '20'); const v = parseInt(n, 10); if (v > 0 && v <= 1000) { const p = U.clone(k()); p.gems += v; S.saveProfile(p, true); BG.app.toast(`${v} gemmes offertes à ${p.name} 💎`); } };
      U.$('[data-del]', r).onclick = async () => { if (await BG.app.confirm(`Supprimer ${k().name} ?`, 'Tout son progrès, son île et ses statistiques seront effacés.', 'Supprimer', 'Annuler')) { S.deleteProfile(r.dataset.id); BG.app.forgetProfile(r.dataset.id); PA.render(root); } };
    });
  }

  PA.newKid = async (after) => {
    const n = await BG.app.ask('Prénom de l’enfant', '');
    if (!n) return;
    const p = P.newProfile(n.trim().slice(0, 20), B.defaultAvatar());
    S.saveProfile(p, true);
    S.saveDoc('island', p.id, BG.island.fresh(), true);
    BG.app.toast(`Profil de ${p.name} créé ✔`);
    await BG.app.avatarModal(p, `Choisis le perso de ${p.name}`);
    after && after(p);
  };

  // ---------- statistiques
  // ---------- historique des parties
  let histDays = 7; const histMore = {};
  const KIND = { math: '🧮 Maths', mots: '📝 Mots', verb: '🔤 Verbes', homo: '🎯 Homophones' };
  const pct = (ok, q) => q ? Math.round(ok / q * 100) : 0;
  const pcls = v => v >= 85 ? 'hi' : v >= 60 ? 'mid' : 'lo';
  function history(k) {
    const all = ((S.doc('log', k.id) || {}).e || []).slice().sort((a, b) => b.t - a.t);
    const since = histDays ? Date.now() - histDays * 864e5 : 0;
    const es = all.filter(e => e.t >= since);
    const seg = `<div class="seg hseg" data-kid="${k.id}">${[[1, 'Aujourd’hui'], [7, '7 jours'], [30, '30 jours'], [0, 'Tout']].map(([v, n]) => `<button type="button" class="${histDays === v ? 'on' : ''}" data-days="${v}">${n}</button>`).join('')}</div>`;
    if (!all.length) return `<h3>Historique des parties</h3><p class="muted">Aucune partie enregistrée pour l’instant. Chaque partie terminée apparaîtra ici (jeu, questions, réussites, erreurs, durée).</p>`;
    const sum = es.reduce((a, e) => (a.q += e.q, a.ok += e.ok, a.ms += e.ms, a), { q: 0, ok: 0, ms: 0 });
    const days = new Set(es.map(e => new Date(e.t).toDateString())).size;
    // par jeu
    const by = {};
    es.forEach(e => { const g = by[e.m] || (by[e.m] = { n: e.n, k: e.k, c: 0, q: 0, ok: 0, ms: 0, last: 0 }); g.c++; g.q += e.q; g.ok += e.ok; g.ms += e.ms; g.last = Math.max(g.last, e.t); });
    const games = Object.values(by).sort((a, b) => b.c - a.c || b.last - a.last);
    // erreurs fréquentes
    const mc = {}; es.forEach(e => (e.x || []).forEach(x => { const key = x.replace(/ \((réponse|écrit|temps)[^)]*\)$/, ''); mc[key] = (mc[key] || 0) + 1; }));
    const freq = Object.entries(mc).filter(([, n]) => n >= 2).sort((a, b) => b[1] - a[1]).slice(0, 12);
    // séances par jour
    const lim = histMore[k.id] || 25; const shown = es.slice(0, lim);
    const byDay = []; shown.forEach(e => { const d = new Date(e.t).toLocaleDateString('fr-CA', { weekday: 'long', day: 'numeric', month: 'long' }); let g = byDay[byDay.length - 1]; if (!g || g.d !== d) byDay.push(g = { d, e: [] }); g.e.push(e); });
    const hm = t => new Date(t).toLocaleTimeString('fr-CA', { hour: '2-digit', minute: '2-digit' });
    const dur = ms => ms < 60000 ? Math.max(1, Math.round(ms / 1000)) + ' s' : U.fmtTime(ms);
    return `<h3>Historique des parties</h3>${seg}
      ${es.length ? `<div class="kpis">
        <div><b>${es.length}</b><small>partie${es.length > 1 ? 's' : ''}${histDays !== 1 ? ` · ${days} jour${days > 1 ? 's' : ''} actif${days > 1 ? 's' : ''}` : ''}</small></div>
        <div><b>${sum.q}</b><small>questions / mots</small></div>
        <div><b class="pc ${pcls(pct(sum.ok, sum.q))}">${pct(sum.ok, sum.q)} %</b><small>réussite (${sum.ok} sur ${sum.q})</small></div>
        <div><b>${U.fmtTime(sum.ms)}</b><small>temps de jeu</small></div>
      </div>
      <div class="htable scroll"><table><thead><tr><th>Jeu</th><th>Parties</th><th>Questions</th><th>Réussite</th><th>Temps</th></tr></thead><tbody>
        ${games.map(g => `<tr><td><small>${KIND[g.k] || ''}</small><br>${U.esc(g.n)}</td><td>${g.c}</td><td>${g.q}</td><td><span class="pc ${pcls(pct(g.ok, g.q))}">${pct(g.ok, g.q)} %</span></td><td>${dur(g.ms)}</td></tr>`).join('')}
      </tbody></table></div>
      ${freq.length ? `<p class="muted" style="margin-bottom:0">Erreurs qui reviennent souvent :</p><div class="wchips">${freq.map(([x, n]) => `<span class="rev">${U.esc(x)} <b>×${n}</b></span>`).join('')}</div>` : ''}
      <h4>Détail des parties</h4>
      <div class="hlog">${byDay.map(g => `<div class="hday"><div class="hdate">${U.esc(g.d)}</div>${g.e.map(e => { const v = pct(e.ok, e.q); return `<div class="hrow">
          <span class="ht">${hm(e.t)}</span>
          <span class="hn"><b>${U.esc(e.n)}</b><small>${KIND[e.k] || ''}${e.d ? ' · ' + U.esc(e.d) : ''}</small></span>
          <span class="hs"><b>${e.ok}/${e.q}</b> <span class="pc ${pcls(v)}">${v} %</span>${e.w && (e.m === 'boss' || e.m === 'obby') ? ' 🏆' : ''}</span>
          <span class="hd">${dur(e.ms)}</span>
          ${e.x && e.x.length ? `<details class="hx"><summary>${e.xn || e.x.length} erreur${(e.xn || e.x.length) > 1 ? 's' : ''}</summary><div class="wchips">${e.x.map(x => `<span class="rev">${U.esc(x)}</span>`).join('')}${e.xn > e.x.length ? `<span>+${e.xn - e.x.length}</span>` : ''}</div></details>` : e.q ? '<span class="hok">✔ aucune erreur</span>' : ''}
        </div>`; }).join('')}</div>`).join('')}</div>
      ${es.length > lim ? `<button class="btn sm ghost hmore" data-kid="${k.id}">Voir plus (${es.length - lim})</button>` : ''}` : `<p class="muted">Aucune partie pendant cette période.</p>`}`;
  }

  function stats(body, kids) {
    if (!kids.length) { body.innerHTML = '<div class="panel"><p class="muted">Aucun enfant.</p></div>'; return; }
    body.onclick = e => {
      const d = e.target.closest('[data-days]'); if (d) { histDays = +d.dataset.days; F.click(); stats(body, kids); return; }
      const mo = e.target.closest('.hmore'); if (mo) { histMore[mo.dataset.kid] = (histMore[mo.dataset.kid] || 25) + 50; stats(body, kids); }
    };
    body.innerHTML = kids.map(k => {
      const st = S.doc('stats', k.id) || { facts: {} };
      const ms = S.doc('mastery', k.id) || { w: {} };
      const li = P.levelInfo(k.xp);
      const facts = Object.entries(st.facts || {}).filter(([key]) => key[0] === 'm').map(([key, f]) => ({ key, ...f, acc: f.ok / (f.ok + f.ko) }));
      const hard = facts.filter(f => f.ok + f.ko >= 2).sort((a, b) => a.acc - b.acc || b.ms - a.ms).slice(0, 8);
      const lists = S.lists(k.id);
      const words = [...new Set(lists.flatMap(l => l.words || []))];
      const mastered = words.filter(w => (ms.w[w] || {}).s >= 4);
      const review = words.filter(w => ms.w[w] && ms.w[w].s < 3);
      const acc = k.totals.q ? Math.round(k.totals.ok / k.totals.q * 100) : 0;
      const wacc = k.totals.words ? Math.round(k.totals.wordsOk / k.totals.words * 100) : 0;
      return `<div class="panel">
        <div class="phead">${B.avatarSVG(k.avatar, k.tool, 'avatar tiny')}<h2>${U.esc(k.name)}</h2><span class="muted">Niveau ${li.level} · ${U.esc(li.rank)}</span></div>
        <div class="kpis">
          <div><b>${U.fmtTime(k.totals.ms || 0)}</b><small>temps de jeu</small></div>
          <div><b>${k.totals.games}</b><small>parties</small></div>
          <div><b>${k.streak.n}</b><small>jours de suite (record ${k.streak.best || 0})</small></div>
          <div><b>${acc} %</b><small>réussite en maths (${k.totals.q} questions)</small></div>
          <div><b>${wacc} %</b><small>réussite en français (${k.totals.words} mots)</small></div>
        </div>
        ${history(k)}
        <h3>Carte des tables</h3>
        ${BG.app.masteryGrid(st, 12)}
        <h3>Faits les plus difficiles</h3>
        ${hard.length ? `<div class="bars">${hard.map(f => { const [a, b] = f.key.slice(1).split('x'); return `<div class="bar"><span>${a} × ${b}</span><i style="width:${Math.round(f.acc * 100)}%"></i><em>${Math.round(f.acc * 100)} % · ${(f.ms / 1000).toFixed(1)} s</em></div>`; }).join('')}</div>` : '<p class="muted">Pas encore assez de réponses.</p>'}
        <h3>Mots</h3>
        <p><b>${mastered.length}</b> maîtrisés sur ${words.length}</p>
        ${review.length ? `<p class="muted">À revoir :</p><div class="wchips">${review.map(w => `<span class="rev">${U.esc(w)}</span>`).join('')}</div>` : ''}
      </div>`;
    }).join('');
  }

  // ---------- réglages
  function reglages(body, kids, root) {
    body.innerHTML = `<div class="panel">
      <h2>Réglages</h2>
      <div class="srow"><div><b>Code parent</b><div class="muted">Change le code à 4 chiffres.</div></div><button class="btn sm" id="chPin">Changer</button></div>
      <div class="srow"><div><b>Sauvegarde</b><div class="muted">${S.mode === 'cloud' ? 'En ligne, sur ton compte Claude. Ouvre l’app sur n’importe quel appareil connecté à ton compte.' : 'Sur cet appareil seulement (mode hors ligne).'}</div></div></div>
      <div class="srow"><div><b>Vitesse des gemmes</b><div class="muted">Combien de gemmes les enfants gagnent en jouant.</div><div class="seg" id="gemRate" style="margin-top:8px;flex-wrap:nowrap">${[[0.5, 'Lente'], [1, 'Normale'], [2, 'Rapide']].map(([v, n]) => `<button type="button" class="${(+(S.settings() || {}).gemRate || 1) === v ? 'on' : ''}" data-r="${v}">${n}</button>`).join('')}</div></div></div>
      <div class="srow"><div><b>Verrouiller la zone parent</b><div class="muted">Elle se verrouille seule après 15 minutes.</div></div><button class="btn sm" id="lockNow">Verrouiller</button></div>
    </div>`;
    U.$('#chPin', body).onclick = async () => {
      const a = await PA.pinPad('Nouveau code', 'Choisis un nouveau code à 4 chiffres.'); if (!a) return;
      const b = await PA.pinPad('Confirme le code', 'Entre le même code encore une fois.');
      if (a !== b) { BG.app.toast('Les codes ne sont pas pareils.'); return; }
      S.saveSettings(Object.assign({}, S.settings() || {}, { pin: await hashPin(a) })); BG.app.toast('Code changé ✔');
    };
    U.$$('#gemRate [data-r]', body).forEach(b => b.onclick = () => { S.saveSettings(Object.assign({}, S.settings() || {}, { gemRate: +b.dataset.r })); BG.app.toast('Vitesse des gemmes : ' + b.textContent); reglages(body, kids, root); });
    U.$('#lockNow', body).onclick = () => { PA.lock(); BG.app.go('accueil'); };
  }
}
