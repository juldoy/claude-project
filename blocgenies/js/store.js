/* Bloc-Génies — sauvegarde : base de données Claude (privée au compte) ou localStorage en repli */
{
  const U = BG.u;
  const S = BG.store = {};
  let db = null, uid = null;
  S.mode = 'loading';      // 'cloud' | 'local'
  S.confirmed = false;     // vrai quand la base a répondu (pas seulement le cache)
  const cache = { main: {}, lists: {} };
  const dirty = { main: new Map(), lists: new Map() }; // id -> {timer, writing, again}
  const subs = new Set();
  S.on = fn => subs.add(fn);
  const emit = what => subs.forEach(f => { try { f(what); } catch (e) { console.error(e); } });

  const LS = 'blocgenies.v1';
  const lsLoad = () => { try { const o = JSON.parse(localStorage.getItem(LS)); if (o && o.main) return o; } catch (e) {} return { main: {}, lists: {} }; };
  const lsSave = () => { try { localStorage.setItem(LS, JSON.stringify(cache)); } catch (e) {} };

  const colRef = c => c === 'main' ? db.collection('data/users/' + uid) : db.doc('data/users/' + uid + '/lists').collection('words');

  function listen(c) {
    return new Promise(resolve => {
      let done = false;
      const fin = v => { if (!done) { done = true; resolve(v); } };
      setTimeout(() => fin('timeout'), 10000);
      colRef(c).onSnapshot(snap => {
        snap.docs.forEach(d => {
          if (dirty[c].has(d.id)) return;
          cache[c][d.id] = U.clone(d.data());
        });
        snap.docChanges().forEach(ch => {
          if (ch.type === 'removed' && !dirty[c].has(ch.doc.id)) delete cache[c][ch.doc.id];
        });
        if (!snap.metadata.fromCache) fin('ok');
        if (done) emit('remote');
      }, err => { console.warn('db', err); fin('error'); });
    });
  }

  S.init = async () => {
    try {
      if (window.claude && window.claude.use) {
        const got = await Promise.race([
          (async () => {
            const d = await window.claude.use('db');
            const u = await window.claude.use('user');
            const id = u ? await u.id() : null;
            return { d, id };
          })(),
          U.sleep(12000).then(() => null)
        ]);
        if (got && got.d && got.id) {
          db = got.d; uid = got.id; S.mode = 'cloud';
          const [a, b] = await Promise.all([listen('main'), listen('lists')]);
          S.confirmed = a === 'ok' && b === 'ok';
          if (a === 'error' && b === 'error') { db = null; }
        }
      }
    } catch (e) { console.warn(e); db = null; }
    if (!db) {
      S.mode = 'local'; S.confirmed = true;
      const o = lsLoad(); cache.main = o.main || {}; cache.lists = o.lists || {};
    }
    if (S.mode === 'cloud' && !S.confirmed) {
      // on attend la confirmation en arrière-plan
      const iv = setInterval(() => { if (S.confirmed) { clearInterval(iv); emit('remote'); } }, 1000);
    }
    return S.mode;
  };

  async function flush(c, id) {
    const st = dirty[c].get(id); if (!st) return;
    if (st.writing) { st.again = true; return; }
    st.writing = true; st.again = false;
    const data = cache[c][id];
    try {
      if (data === undefined) await colRef(c).doc(id).delete();
      else await colRef(c).doc(id).set(data);
    } catch (e) {
      console.warn('écriture', e);
      if (e && e.code === 'quota_exceeded') emit('quota');
      if (e && e.code === 'unavailable') { st.writing = false; setTimeout(() => flush(c, id), 1500 + Math.random() * 1500); return; }
    }
    st.writing = false;
    if (st.again) flush(c, id); else dirty[c].delete(id);
  }

  function write(c, id, data, now) {
    if (data === undefined) delete cache[c][id]; else cache[c][id] = data;
    if (S.mode !== 'cloud') { lsSave(); return; }
    let st = dirty[c].get(id);
    if (!st) { st = { timer: 0, writing: false, again: false }; dirty[c].set(id, st); }
    clearTimeout(st.timer);
    st.timer = setTimeout(() => flush(c, id), now ? 0 : 700);
  }
  S.flushAll = () => { ['main', 'lists'].forEach(c => dirty[c].forEach((st, id) => { clearTimeout(st.timer); flush(c, id); })); };
  addEventListener('pagehide', S.flushAll);
  document.addEventListener('visibilitychange', () => { if (document.hidden) S.flushAll(); });

  S.get = id => cache.main[id];
  S.put = (id, data, now) => write('main', id, data, now);
  S.del = id => write('main', id, undefined, true);

  // ---- profils
  S.profiles = () => Object.keys(cache.main).filter(k => k.startsWith('profile-')).map(k => cache.main[k]).filter(p => p && p.id).sort((a, b) => (a.created || 0) - (b.created || 0));
  S.profile = pid => cache.main['profile-' + pid];
  S.saveProfile = (p, now) => write('main', 'profile-' + p.id, p, now);
  S.settings = () => cache.main.settings || null;
  S.saveSettings = s => write('main', 'settings', s, true);
  S.doc = (kind, pid) => cache.main[kind + '-' + pid];
  S.saveDoc = (kind, pid, data, now) => write('main', kind + '-' + pid, data, now);
  S.deleteProfile = pid => ['profile', 'island', 'stats', 'mastery', 'log'].forEach(k => write('main', k + '-' + pid, undefined, true));

  // ---- listes de mots
  S.allLists = () => Object.values(cache.lists).filter(l => l && l.id).sort((a, b) => (b.created || 0) - (a.created || 0));
  S.lists = pid => S.allLists().filter(l => l.type !== 'verbs' && l.type !== 'homos' && !l.archived && (l.profiles || []).includes(pid));
  // listes de verbes à conjuguer (même collection, type « verbs »)
  S.verbLists = pid => S.allLists().filter(l => l.type === 'verbs' && !l.archived && (l.profiles || []).includes(pid) && (l.verbs || []).length);
  S.list = id => cache.lists[id];
  S.homoLists = pid => S.allLists().filter(l => l.type === 'homos' && !l.archived && (l.profiles || []).includes(pid) && (l.groups || []).length);
  S.saveList = l => write('lists', l.id, l, true);
  S.deleteList = id => write('lists', id, undefined, true);
}
