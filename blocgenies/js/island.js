/* Bloc-Génies — « Mon île » : construction en blocs isométriques + établi de fabrication */
{
  const U = BG.u, B = BG.blocks, F = BG.fx, P = BG.prog, S = BG.store;
  const I = BG.island = {};
  const N = 10, MAXH = 10;

  I.fresh = () => {
    const c = [];
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const dx = x - 4.5, dy = y - 4.5, d = Math.sqrt(dx * dx + dy * dy);
      c.push(d < 3.2 ? 'dg' : d < 4.3 ? 'a' : '');
    }
    // petit arbre
    c[3 * N + 3] = 'dglllff'; c[3 * N + 4] = 'dg'; 
    return { n: N, c, d: {} };
  };
  I.get = pid => { const d = S.doc('island', pid); return d && d.c ? U.clone(d) : I.fresh(); };

  // ---------- recettes de l'établi
  I.recipes = [
    { id: 'planks', n: '4 planches', in: { l: 1 }, out: { p: 4 } },
    { id: 'glass', n: '1 verre', in: { a: 2 }, out: { y: 1 } },
    { id: 'tbrick', n: '4 pierres taillées', in: { s: 4 }, out: { t: 4 } },
    { id: 'brick', n: '2 briques', in: { d: 2, s: 1 }, out: { b: 2 } },
    { id: 'lantern', n: '2 lanternes', in: { k: 1, i: 1 }, out: { L: 2 } },
    { id: 'hay', n: '1 foin', in: { f: 3 }, out: { h: 1 } },
    { id: 'moss', n: '2 pierres moussues', in: { s: 2, f: 1 }, out: { m: 2 } },
    { id: 'iron', n: '1 bloc de fer', in: { i: 4 }, out: { I: 1 } },
    { id: 'gold', n: "1 bloc d'or", in: { o: 4 }, out: { O: 1 } },
    { id: 'ruby', n: '1 bloc de rubis', in: { r: 4 }, out: { R: 1 } },
    { id: 'jade', n: '1 bloc de jade', in: { j: 4 }, out: { J: 1 } },
    { id: 'crys', n: '1 bloc de cristal', in: { x: 4 }, out: { X: 1 } },
    { id: 'rainbow', n: '2 arcs-en-ciel', in: { r: 1, o: 1, j: 1, x: 1 }, out: { u: 2 } },
    { id: 'neon', n: '2 néons', in: { y: 2, x: 1 }, out: { e: 2 } }
  ];
  I.tools = [
    null,
    { n: 'Pioche de bois', in: { p: 6, l: 2 } },
    { n: 'Pioche de pierre', in: { s: 10, l: 2 } },
    { n: 'Pioche de fer', in: { i: 8, l: 2 } },
    { n: "Pioche d'or", in: { o: 8, i: 4 } },
    { n: 'Pioche de cristal', in: { x: 6, o: 4 } }
  ];
  const can = (p, inp) => Object.entries(inp).every(([c, n]) => (p.inv[c] || 0) >= n);
  const pay = (p, inp) => Object.entries(inp).forEach(([c, n]) => { p.inv[c] -= n; if (!p.inv[c]) delete p.inv[c]; });
  const ing = inp => Object.entries(inp).map(([c, n]) => `<span class="ing">${B.img(c, 'blk btin')}×${n}</span>`).join('');

  // ---------- écran
  let st = null, G_key_rot = null;
  I.render = (root, p) => {
    const isl = I.get(p.id);
    st = { p, isl, sel: Object.keys(p.inv).find(k => p.inv[k] > 0) || null, tool: 'place', rot: 0, pet: null, placedNow: 0 };
    root.innerHTML = `
      <div class="island">
        <div class="ibar">
          <button class="btn sm itool on" data-t="place">🧱 Poser</button>
          <button class="btn sm itool" data-t="mine">⛏ Retirer</button>
          <button class="btn sm itool" data-t="pet">🐾 Animal</button>
          <button class="btn sm itool" data-t="furn">🪑 Meubles</button>
          <button class="btn sm craft">🛠 Établi</button>
        </div>
        <div class="icanvas"><canvas></canvas><button class="irotb l" data-r="-1" aria-label="Tourner à gauche">⟲</button><button class="irotb r" data-r="1" aria-label="Tourner à droite">⟳</button><div class="irotdots">${[0, 1, 2, 3].map(i => `<i class="${i === 0 ? 'on' : ''}"></i>`).join('')}</div><div class="itip">Touche une case pour poser ton bloc</div></div>
        <div class="hotbar"></div>
      </div>`;
    const cv = U.$('canvas', root);
    // l'île doit tenir dans l'écran avec la barre de blocs : sur ordinateur, on réduit la vue au lieu de faire défiler
    const resize = () => {
      const wrap = U.$('.icanvas', root); if (!wrap) return;
      const full = wrap.clientWidth, hb = U.$('.hotbar', root);
      const side = hb && getComputedStyle(hb).gridArea.startsWith('hot');
      const top = wrap.getBoundingClientRect().top + scrollY;
      const avail = innerHeight - top - (side ? 0 : (hb ? hb.offsetHeight + 14 : 0)) - 18;
      const w = Math.round(Math.max(Math.min(full, 300), Math.min(full, avail / .78)));
      const h = Math.round(w * .78), dpr = Math.min(2, devicePixelRatio || 1);
      cv.width = w * dpr; cv.height = h * dpr; cv.style.width = w + 'px'; cv.style.height = h + 'px';
      root.style.setProperty('--ih', (h + 8) + 'px');
      draw(cv);
    };
    const ro = new ResizeObserver(resize); ro.observe(U.$('.icanvas', root));
    addEventListener('resize', resize);
    BG.games.onCleanup(() => { ro.disconnect(); removeEventListener('resize', resize); });
    U.$$('.itool', root).forEach(b => b.onclick = () => { st.tool = b.dataset.t; U.$$('.itool', root).forEach(x => x.classList.toggle('on', x === b)); F.click(); hot(root); tip(root); });
    // rotation de la vue : flèches ou glisser le doigt, avec une petite animation de pivot
    let turning = false;
    const turn = d => {
      if (turning) return; turning = true; F.click();
      const wrap = U.$('.icanvas', root);
      cv.classList.remove('spinL', 'spinR'); void cv.offsetWidth; cv.classList.add(d > 0 ? 'spinR' : 'spinL');
      setTimeout(() => { st.rot = (st.rot + d + 4) % 4; draw(cv); U.$$('.irotdots i', wrap).forEach((e, i) => e.classList.toggle('on', i === st.rot)); }, 160);
      setTimeout(() => { cv.classList.remove('spinL', 'spinR'); turning = false; }, 340);
    };
    U.$$('.irotb', root).forEach(b => b.onclick = e => { e.stopPropagation(); turn(+b.dataset.r); });
    let drag = null, dragged = false;
    cv.onpointerdown = e => { drag = { x: e.clientX, y: e.clientY }; dragged = false; };
    cv.onpointermove = e => {
      if (!drag) return;
      const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
      if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy) * 1.5) { dragged = true; turn(dx > 0 ? -1 : 1); drag = null; }
    };
    cv.onpointerup = cv.onpointercancel = () => { drag = null; };
    G_key_rot = e => { if (e.key === 'q' || e.key === 'Q') turn(-1); if (e.key === 'e' || e.key === 'E') turn(1); };
    addEventListener('keydown', G_key_rot); BG.games.onCleanup(() => removeEventListener('keydown', G_key_rot));
    U.$('.craft', root).onclick = () => I.crafting(p, () => { hot(root); BG.app.topbar(); });
    cv.onclick = e => { if (dragged) { dragged = false; return; } tap(cv, e, root); };
    hot(root); tip(root);
    resize();
    const anim = setInterval(() => { st.t = (st.t || 0) + 1; draw(cv); }, 400);
    BG.games.onCleanup(() => clearInterval(anim));
  };
  function tip(root) { U.$('.itip', root).textContent = st.tool === 'furn' ? (st.furn ? `Touche une case pour poser : ${B.furniture[st.furn].n} (Retirer le remet dans ton sac)` : 'Achète des meubles à la boutique !') : st.tool === 'place' ? (st.sel ? `Touche une case pour poser : ${B.list[st.sel].n}` : 'Ton inventaire est vide : joue pour gagner des blocs !') : st.tool === 'mine' ? 'Touche un bloc pour le reprendre' : (st.pet ? `Touche une case pour placer ton ${B.pets[st.pet].n.toLowerCase()} (touche-le encore pour le retirer)` : 'Adopte un animal dans la boutique !'); }
  function hot(root) {
    const hb = U.$('.hotbar', root); const p = st.p;
    if (st.tool === 'pet') {
      const pets = Object.keys(p.pets || {});
      if (!st.pet && pets.length) st.pet = pets[0];
      hb.innerHTML = pets.length ? pets.map(id => `<button class="slotb ${st.pet === id ? 'on' : ''}" data-pet="${id}">${B.petSVG(id, 'pet')}<small>${U.esc(B.pets[id].n)}</small></button>`).join('') : `<a class="btn sm" href="#boutique">Aller à la boutique</a>`;
      U.$$('[data-pet]', hb).forEach(b => b.onclick = () => { st.pet = b.dataset.pet; F.click(); hot(root); tip(root); });
      return;
    }
    if (st.tool === 'furn') {
      const fs = Object.keys(p.furn || {}).filter(id => p.furn[id] > 0 && B.furniture[id]);
      if (!fs.includes(st.furn)) st.furn = fs[0] || null;
      hb.innerHTML = fs.length ? fs.map(id => `<button class="slotb ${st.furn === id ? 'on' : ''}" data-furn="${id}" title="${U.esc(B.furniture[id].n)}">${B.furnSVG(id)}<b>${p.furn[id]}</b></button>`).join('') : `<a class="btn sm" href="#boutique">Aller à la boutique</a>`;
      U.$$('[data-furn]', hb).forEach(b => b.onclick = () => { st.furn = b.dataset.furn; F.click(); hot(root); tip(root); });
      return;
    }
    const codes = Object.keys(p.inv).filter(k => p.inv[k] > 0 && B.list[k]).sort((a, b) => B.list[a].r - B.list[b].r);
    if (st.sel && !codes.includes(st.sel)) st.sel = codes[0] || null;
    hb.innerHTML = codes.length ? codes.map(c => `<button class="slotb ${st.sel === c ? 'on' : ''}" data-c="${c}" title="${U.esc(B.list[c].n)}">${B.img(c)}<b>${p.inv[c]}</b></button>`).join('') : `<div class="empty">Aucun bloc. Joue aux maths ou au français pour en gagner !</div>`;
    U.$$('[data-c]', hb).forEach(b => b.onclick = () => { st.sel = b.dataset.c; if (st.tool !== 'place') { st.tool = 'place'; U.$$('.itool', root).forEach(x => x.classList.toggle('on', x.dataset.t === 'place')); } F.click(); hot(root); tip(root); });
  }

  // coordonnées vue <-> monde selon la rotation
  const toWorld = (vx, vy) => [[vx, vy], [vy, N - 1 - vx], [N - 1 - vx, N - 1 - vy], [N - 1 - vy, vx]][st.rot];
  function geom(cv) {
    const W = cv.width; const tw = W / (N + 1.2); // largeur d'une tuile
    return { tw, ox: W / 2, oy: tw * 2.3 };
  }
  function draw(cv) {
    if (!st) return;
    const x = cv.getContext('2d'); x.imageSmoothingEnabled = false;
    x.clearRect(0, 0, cv.width, cv.height);
    const { tw, ox, oy } = geom(cv);
    // océan
    const sea = B.tex('w');
    x.save();
    x.beginPath();
    const C = (vx, vy) => [ox + (vx - vy) * tw / 2, oy + (vx + vy) * tw / 4 + tw / 2];
    const e = 1.5; const pts = [C(-e, -e), C(N + e - 1, -e), C(N + e - 1, N + e - 1), C(-e, N + e - 1)];
    x.moveTo(pts[0][0], pts[0][1] - tw / 4); pts.forEach(([a, b]) => x.lineTo(a, b - tw / 4)); x.closePath();
    x.clip();
    if (!I.seaTile) { const c = document.createElement('canvas'); c.width = c.height = 64; const cx = c.getContext('2d'); cx.imageSmoothingEnabled = false; cx.drawImage(sea, 0, 0, 64, 64); I.seaTile = c; }
    const pat = x.createPattern(I.seaTile, 'repeat'); pat.setTransform && pat.setTransform(new DOMMatrix().translate(((st.t || 0) % 16) * 2, 0));
    x.fillStyle = pat; x.fillRect(0, 0, cv.width, cv.height);
    x.restore();
    st.hits = [];
    for (let s = 0; s <= 2 * (N - 1); s++) for (let vx = 0; vx < N; vx++) {
      const vy = s - vx; if (vy < 0 || vy >= N) continue;
      const [wx, wy] = toWorld(vx, vy); const col = st.isl.c[wy * N + wx] || '';
      const sx = ox + (vx - vy) * tw / 2 - tw / 2, sy0 = oy + (vx + vy) * tw / 4;
      const hs = tw * B.ISO_SIDE / B.ISO_W, th = tw * B.ISO_H / B.ISO_W;
      for (let z = 0; z < col.length; z++) {
        const sy = sy0 - z * hs;
        x.drawImage(B.iso(col[z]), sx, sy, tw, th);
        st.hits.push({ vx, vy, wx, wy, z, sx, sy });
      }
      const pet = st.isl.d[wx + ',' + wy];
      if (pet && B.pets[pet]) {
        const img = petImg(pet); const sz = tw * .8; const bob = ((st.t || 0) + wx) % 2 ? 0 : tw * .03;
        if (img.complete) x.drawImage(img, sx + tw / 2 - sz / 2, sy0 - (col.length ? (col.length - 1) * hs + tw / 2 : 0) - sz * .55 - bob, sz, sz * 10 / 12);
      } else if (pet && pet.startsWith('m:') && B.furniture[pet.slice(2)] && col.length) {
        const f = B.furniture[pet.slice(2)]; const img = furnImg(pet.slice(2)); const sz = tw * 1.05, fh = sz * f.rows.length / 12;
        const face = sy0 - (col.length - 1) * hs + tw / 4; // centre du dessus du bloc
        if (img.complete) x.drawImage(img, sx + tw / 2 - sz / 2, face + tw * .1 - fh, sz, fh);
      }
      if (!col.length) st.hits.push({ vx, vy, wx, wy, z: -1, sx, sy: sy0 + tw / 2, ground: true });
    }
  }
  const petImgs = {};
  function petImg(id) {
    if (petImgs[id]) return petImgs[id];
    const im = new Image(); im.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(B.petSVG(id, ''));
    return (petImgs[id] = im);
  }
  const furnImgs = {};
  function furnImg(id) {
    if (furnImgs[id]) return furnImgs[id];
    const im = new Image(); im.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(B.furnSVG(id, ''));
    return (furnImgs[id] = im);
  }
  function inHex(px, py, h, tw) {
    // hexagone du bloc (sprite tw×th) : test simple par losanges et rectangle
    const th = tw * B.ISO_H / B.ISO_W;
    const cx = h.sx + tw / 2, top = h.sy, l = h.sx, r = h.sx + tw;
    if (px < l || px > r || py < top || py > top + th) return false;
    const dx = Math.abs(px - cx) / (tw / 2);
    const yTop = top + dx * tw / 4, yBot = top + th - dx * tw / 4;
    return py >= yTop && py <= yBot;
  }
  function tap(cv, ev, root) {
    const r = cv.getBoundingClientRect(); const sc = cv.width / r.width;
    const px = (ev.clientX - r.left) * sc, py = (ev.clientY - r.top) * sc;
    const { tw } = geom(cv);
    let hit = null;
    for (let k = st.hits.length - 1; k >= 0; k--) {
      const h = st.hits[k];
      if (h.ground) { const cx = h.sx + tw / 2, cy = h.sy - tw / 4; if (Math.abs(px - cx) / (tw / 2) + Math.abs(py - cy) / (tw / 4) <= 1) { hit = h; break; } continue; }
      if (inHex(px, py, h, tw)) { hit = h; break; }
    }
    if (!hit) return;
    const i = hit.wy * N + hit.wx; const col = st.isl.c[i] || ''; const p = st.p; const key = hit.wx + ',' + hit.wy;
    if (st.tool === 'place') {
      if (!st.sel || !(p.inv[st.sel] > 0)) { F.bad(); return; }
      if (col.length >= MAXH) { F.bad(); return; }
      st.isl.c[i] = col + st.sel; p.inv[st.sel]--; if (!p.inv[st.sel]) delete p.inv[st.sel];
      p.totals.placed = (p.totals.placed || 0) + 1; st.placedNow++;
      const done = P.track(p, 'place', 1); BG.app.questToasts(done);
      P.checkBadges(p).forEach(b => BG.app.toast(`Badge débloqué : ${b.n} !`, 'badge'));
      F.pop();
    } else if (st.tool === 'mine') {
      if (!col.length) return;
      if (st.isl.d[key]) { const v = st.isl.d[key]; if (v.startsWith('m:')) { p.furn = p.furn || {}; p.furn[v.slice(2)] = (p.furn[v.slice(2)] || 0) + 1; } delete st.isl.d[key]; F.pop(); }
      else { const c = col[col.length - 1]; st.isl.c[i] = col.slice(0, -1); P.addInv(p, c, 1); F.breakBlock(); }
    } else if (st.tool === 'furn') {
      if (!st.furn || !((p.furn || {})[st.furn] > 0)) { F.bad(); return; }
      if (!col.length || st.isl.d[key]) { F.bad(); return; }
      st.isl.d[key] = 'm:' + st.furn; p.furn[st.furn]--; if (!p.furn[st.furn]) delete p.furn[st.furn];
      F.pop();
    } else if (st.tool === 'pet') {
      if (!st.pet) return;
      if (st.isl.d[key] && st.isl.d[key].startsWith('m:')) { F.bad(); return; }
      if (st.isl.d[key] === st.pet) delete st.isl.d[key];
      else { Object.keys(st.isl.d).forEach(k => { if (st.isl.d[k] === st.pet) delete st.isl.d[k]; }); if (col.length) st.isl.d[key] = st.pet; else { F.bad(); return; } }
      F.pop();
    }
    S.saveDoc('island', p.id, st.isl); S.saveProfile(p);
    hot(root); draw(cv); BG.app.topbar();
  }

  // ---------- établi
  I.crafting = (p, after) => {
    const body = () => `
      <h3>Pioches</h3><p class="muted">Une meilleure pioche trouve des blocs plus rares.</p>
      <div class="rec tool">${B.avatarSVG(p.avatar, p.tool, 'avatar tiny')}<div><b>Ta pioche : ${B.tools[p.tool]}</b>${p.tool < 5 ? `<div>Suivante : ${I.tools[p.tool + 1].n}</div><div class="ings">${ing(I.tools[p.tool + 1].in)}</div>` : '<div>Tu as la meilleure pioche !</div>'}</div>
        ${p.tool < 5 ? `<button class="btn sm" data-tool ${can(p, I.tools[p.tool + 1].in) ? '' : 'disabled'}>Fabriquer</button>` : ''}</div>
      <h3>Recettes</h3>
      ${I.recipes.map(r => `<div class="rec"><div class="ings">${ing(r.in)}</div><span class="arrow">➜</span><div class="ings">${ing(r.out)}</div><button class="btn sm" data-r="${r.id}" ${can(p, r.in) ? '' : 'disabled'}>Fabriquer</button></div>`).join('')}`;
    const m = BG.app.modal('🛠 Établi', body());
    const bind = () => {
      U.$$('[data-r]', m).forEach(b => b.onclick = () => {
        const r = I.recipes.find(x => x.id === b.dataset.r); if (!can(p, r.in)) return;
        pay(p, r.in); Object.entries(r.out).forEach(([c, n]) => P.addInv(p, c, n)); F.coin(); F.shatter(b, Object.keys(r.out)[0], 8);
        S.saveProfile(p); U.$('.mbody', m).innerHTML = body(); bind(); after && after();
      });
      const tb = U.$('[data-tool]', m);
      if (tb) tb.onclick = () => {
        const t = I.tools[p.tool + 1]; if (!can(p, t.in)) return;
        pay(p, t.in); p.tool++; F.levelUp(); F.confetti(80);
        P.checkBadges(p).forEach(b => BG.app.toast(`Badge débloqué : ${b.n} !`, 'badge'));
        S.saveProfile(p); U.$('.mbody', m).innerHTML = body(); bind(); after && after();
        BG.app.toast(`Tu as fabriqué : ${B.tools[p.tool]} !`, 'win');
      };
    };
    bind();
  };
}
