/* Bloc-Génies — pixel-art dessiné maison : textures de blocs, blocs isométriques, avatars, animaux */
{
  const U = BG.u;
  const B = BG.blocks = {};

  // catalogue : code -> {n: nom, r: rareté 0..4}
  B.list = {
    g: { n: 'Herbe', r: 0 }, d: { n: 'Terre', r: 0 }, s: { n: 'Pierre', r: 0 }, c: { n: 'Pavé', r: 0 },
    l: { n: 'Bûche', r: 0 }, p: { n: 'Planches', r: 0 }, f: { n: 'Feuilles', r: 0 }, a: { n: 'Sable', r: 0 },
    q: { n: 'Neige', r: 0 }, h: { n: 'Foin', r: 1 }, k: { n: 'Charbon', r: 1 }, i: { n: 'Fer', r: 1 },
    b: { n: 'Briques', r: 1 }, y: { n: 'Verre', r: 1 }, t: { n: 'Pierre taillée', r: 1 }, m: { n: 'Pierre moussue', r: 1 },
    o: { n: 'Or', r: 2 }, r: { n: 'Rubis', r: 2 }, j: { n: 'Jade', r: 2 }, w: { n: 'Eau', r: 1 },
    x: { n: 'Cristal', r: 3 }, n: { n: 'Obsidienne', r: 3 }, v: { n: 'Lave', r: 3 },
    I: { n: 'Bloc de fer', r: 2 }, O: { n: "Bloc d'or", r: 3 }, R: { n: 'Bloc de rubis', r: 3 }, J: { n: 'Bloc de jade', r: 3 },
    X: { n: 'Bloc de cristal', r: 4 }, u: { n: 'Arc-en-ciel', r: 4 }, e: { n: 'Néon', r: 3 }, z: { n: 'Citrouille', r: 2 },
    L: { n: 'Lanterne', r: 2 }, M: { n: 'Champignon', r: 2 }
  };
  B.rarityName = ['Commun', 'Peu commun', 'Rare', 'Épique', 'Légendaire'];
  B.rarityColor = ['#c9c9c9', '#5fd35f', '#4aa8ff', '#c561ff', '#ffb31a'];

  const T = 16;
  const mk = (w = T, h = T) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); x.imageSmoothingEnabled = false; return [c, x]; };
  const px = (x, i, j, col) => { x.fillStyle = col; x.fillRect(i, j, 1, 1); };

  function noise(x, rnd, cols, w = T, h = T, y0 = 0) {
    for (let j = y0; j < h; j++) for (let i = 0; i < w; i++) px(x, i, j, cols[Math.floor(rnd() * cols.length)]);
  }
  function ore(x, rnd, base, cols, n = 5) {
    noise(x, rnd, base);
    for (let k = 0; k < n; k++) {
      const cx = 2 + Math.floor(rnd() * 12), cy = 2 + Math.floor(rnd() * 12);
      [[0, 0], [1, 0], [0, 1], [1, 1], [-1, 0], [0, -1]].forEach(([a, b], idx) => { if (idx < 4 || rnd() > .5) px(x, cx + a, cy + b, cols[(idx + k) % cols.length]); });
      px(x, cx, cy, cols[cols.length - 1]);
    }
  }
  function bricks(x, rnd, cols, mortar, bh = 4, bw = 8) {
    noise(x, rnd, cols);
    x.fillStyle = mortar;
    for (let j = 0; j < T; j += bh) {
      x.fillRect(0, j + bh - 1, T, 1);
      const off = (j / bh) % 2 ? bw / 2 : 0;
      for (let i = off; i < T + bw; i += bw) x.fillRect(i % T, j, 1, bh - 1);
    }
  }

  const STONE = ['#8a8a8a', '#7d7d7d', '#959595', '#6f6f6f', '#888'];
  const DIRT = ['#8b5a2b', '#7a4e24', '#94633a', '#6d4420', '#866038'];
  const GRASS = ['#5bb343', '#4fa23a', '#67c24d', '#459534', '#58ad40'];

  const painters = {
    g: (x, r, face) => {
      if (face === 'top') return noise(x, r, GRASS);
      noise(x, r, DIRT);
      for (let i = 0; i < T; i++) { const d = 3 + Math.floor(r() * 3); for (let j = 0; j < d; j++) px(x, i, j, GRASS[Math.floor(r() * 5)]); }
    },
    d: (x, r) => noise(x, r, DIRT),
    s: (x, r) => noise(x, r, STONE),
    c: (x, r) => { noise(x, r, ['#7b7b7b', '#8f8f8f', '#6a6a6a', '#9a9a9a']); x.fillStyle = '#4d4d4d'; for (let k = 0; k < 9; k++) { const i = Math.floor(r() * 16), j = Math.floor(r() * 16); x.fillRect(i, j, 1 + Math.floor(r() * 4), 1); x.fillRect(i, j, 1, 1 + Math.floor(r() * 3)); } },
    l: (x, r, face) => {
      if (face === 'top') { noise(x, r, ['#b8945a', '#a9844d']); x.strokeStyle = '#8a6a3a'; x.lineWidth = 1; [6, 4, 2].forEach(s => x.strokeRect(8 - s + .5, 8 - s + .5, s * 2 - 1, s * 2 - 1)); x.fillStyle = '#5d4325'; x.fillRect(0, 0, 16, 1); x.fillRect(0, 15, 16, 1); x.fillRect(0, 0, 1, 16); x.fillRect(15, 0, 1, 16); return; }
      for (let i = 0; i < T; i++) { const c = ['#6b4a26', '#5d4020', '#7a552c', '#4f361b'][(i + Math.floor(r() * 2)) % 4]; for (let j = 0; j < T; j++) px(x, i, j, r() > .85 ? '#4a321a' : c); }
    },
    p: (x, r) => { noise(x, r, ['#c49a5a', '#b88e4f', '#cfa565', '#b0874a']); x.fillStyle = '#8c6837'; for (let j = 3; j < T; j += 4) x.fillRect(0, j, T, 1); [[4, 0], [12, 4], [2, 8], [10, 12]].forEach(([i, j]) => x.fillRect(i, j, 1, 3)); },
    f: (x, r) => { noise(x, r, ['#3d8b2f', '#2f7524', '#4b9c3a', '#25621c', '#57a845']); },
    a: (x, r) => noise(x, r, ['#e8d9a0', '#dfcd8f', '#f0e2ae', '#d6c383']),
    q: (x, r) => noise(x, r, ['#ffffff', '#f1f6fb', '#e5eef7', '#fafcff']),
    h: (x, r, face) => { noise(x, r, ['#d9b23a', '#c9a12c', '#e6c24c']); x.fillStyle = '#a07c1f'; if (face === 'top') { x.fillRect(0, 7, 16, 2); } else { x.fillRect(0, 3, 16, 1); x.fillRect(0, 12, 16, 1); } },
    k: (x, r) => ore(x, r, STONE, ['#2b2b2b', '#1c1c1c', '#3a3a3a']),
    i: (x, r) => ore(x, r, STONE, ['#d8af93', '#c4957a', '#e8c7b0']),
    o: (x, r) => ore(x, r, STONE, ['#f5c518', '#e0a800', '#fff27a']),
    r: (x, r) => ore(x, r, STONE, ['#e0284a', '#b81a38', '#ff6b85']),
    j: (x, r) => ore(x, r, STONE, ['#21c47b', '#13995e', '#7dffc0']),
    x: (x, r) => ore(x, r, STONE, ['#45e0ff', '#a46bff', '#e4fbff'], 6),
    b: (x, r) => bricks(x, r, ['#a5453a', '#b24e42', '#963c32'], '#d8c8b8'),
    t: (x, r) => bricks(x, r, ['#8d8d8d', '#828282', '#999'], '#5c5c5c', 8, 8),
    m: (x, r) => { bricks(x, r, ['#8d8d8d', '#828282', '#999'], '#5c5c5c', 8, 8); for (let k = 0; k < 40; k++) px(x, Math.floor(r() * 16), Math.floor(r() * 16), ['#4f8a34', '#5e9c3e', '#3f7329'][k % 3]); },
    y: (x, r) => { x.clearRect(0, 0, T, T); x.fillStyle = 'rgba(200,235,255,.25)'; x.fillRect(0, 0, T, T); x.fillStyle = '#dff4ff'; x.fillRect(0, 0, T, 1); x.fillRect(0, 15, T, 1); x.fillRect(0, 0, 1, T); x.fillRect(15, 0, 1, T); [[3, 4], [4, 3], [5, 2], [11, 9], [12, 8]].forEach(([i, j]) => px(x, i, j, '#ffffff')); },
    w: (x, r) => { noise(x, r, ['#2f6fe0', '#2a63cc', '#3b7cf0', '#2559bb']); x.fillStyle = 'rgba(255,255,255,.35)'; for (let j = 2; j < T; j += 5) x.fillRect(Math.floor(r() * 8), j, 5, 1); },
    v: (x, r) => { noise(x, r, ['#ff5a00', '#ff7a00', '#e84400', '#ffa000']); for (let k = 0; k < 12; k++) px(x, Math.floor(r() * 16), Math.floor(r() * 16), '#ffe14d'); },
    n: (x, r) => { noise(x, r, ['#1b1028', '#140b1f', '#24163a', '#0f0817']); for (let k = 0; k < 10; k++) px(x, Math.floor(r() * 16), Math.floor(r() * 16), '#7a4bd1'); },
    I: (x, r) => { noise(x, r, ['#e4e4e4', '#d6d6d6', '#efefef']); x.fillStyle = '#a9a9a9'; x.fillRect(0, 0, 16, 1); x.fillRect(0, 15, 16, 1); x.fillRect(0, 0, 1, 16); x.fillRect(15, 0, 1, 16); x.fillRect(1, 5, 14, 1); x.fillRect(1, 10, 14, 1); },
    O: (x, r) => { noise(x, r, ['#ffd83a', '#f5c518', '#ffe66d']); x.fillStyle = '#d19a00'; x.fillRect(0, 0, 16, 1); x.fillRect(0, 15, 16, 1); x.fillRect(0, 0, 1, 16); x.fillRect(15, 0, 1, 16); x.fillStyle = '#fff6b0'; x.fillRect(2, 2, 4, 1); x.fillRect(2, 2, 1, 4); },
    R: (x, r) => { noise(x, r, ['#e0284a', '#cf1f40', '#f04565']); x.fillStyle = '#8e0f27'; x.fillRect(0, 0, 16, 1); x.fillRect(0, 15, 16, 1); x.fillRect(0, 0, 1, 16); x.fillRect(15, 0, 1, 16); x.fillStyle = '#ff9aac'; x.fillRect(3, 3, 3, 1); x.fillRect(3, 3, 1, 3); },
    J: (x, r) => { noise(x, r, ['#21c47b', '#1ab06c', '#3cd98f']); x.fillStyle = '#0b7a47'; x.fillRect(0, 0, 16, 1); x.fillRect(0, 15, 16, 1); x.fillRect(0, 0, 1, 16); x.fillRect(15, 0, 1, 16); x.fillRect(5, 5, 6, 6); x.fillStyle = '#9dffd0'; x.fillRect(6, 6, 2, 2); },
    X: (x, r) => { noise(x, r, ['#6fe8ff', '#45e0ff', '#9cf0ff', '#b48aff']); x.fillStyle = '#2b9fc2'; x.fillRect(0, 0, 16, 1); x.fillRect(0, 15, 16, 1); x.fillRect(0, 0, 1, 16); x.fillRect(15, 0, 1, 16); x.fillStyle = '#ffffff'; [[3, 3], [4, 4], [11, 3], [10, 11], [5, 11]].forEach(([i, j]) => px(x, i, j, '#fff')); },
    u: (x, r) => { const c = ['#ff3b3b', '#ff9a1f', '#ffe31f', '#3ddc4a', '#2fa8ff', '#8a4dff', '#ff4fd8', '#ff3b3b']; for (let j = 0; j < T; j++) for (let i = 0; i < T; i++) px(x, i, j, c[Math.floor(((i + j) / 32) * 8) % 8]); },
    e: (x, r) => { x.fillStyle = '#16002e'; x.fillRect(0, 0, T, T); x.fillStyle = '#ff2fd6'; x.fillRect(1, 1, 14, 1); x.fillRect(1, 14, 14, 1); x.fillRect(1, 1, 1, 14); x.fillRect(14, 1, 1, 14); x.fillStyle = '#2ff3ff'; x.fillRect(4, 4, 8, 1); x.fillRect(4, 11, 8, 1); x.fillRect(4, 4, 1, 8); x.fillRect(11, 4, 1, 8); },
    z: (x, r, face) => { noise(x, r, ['#f08a1c', '#e27a10', '#f59a33']); x.fillStyle = '#c4620a'; [3, 7, 11].forEach(i => x.fillRect(i, 0, 1, 16)); if (face === 'top') { x.fillStyle = '#4f8a34'; x.fillRect(7, 6, 2, 3); } else { x.fillStyle = '#3a1a00'; x.fillRect(3, 5, 3, 2); x.fillRect(10, 5, 3, 2); x.fillRect(4, 10, 8, 2); x.fillRect(6, 9, 1, 1); x.fillRect(9, 12, 1, 1); } },
    L: (x, r) => { x.fillStyle = '#3d2b1a'; x.fillRect(0, 0, T, T); x.fillStyle = '#ffcf4a'; x.fillRect(2, 2, 12, 12); x.fillStyle = '#fff3b0'; x.fillRect(5, 5, 6, 6); x.fillStyle = '#3d2b1a'; x.fillRect(7, 2, 2, 12); x.fillRect(2, 7, 12, 2); },
    M: (x, r, face) => { if (face === 'top') { noise(x, r, ['#d8263a', '#c41f32']); x.fillStyle = '#fff'; [[3, 3], [10, 4], [6, 9], [12, 11], [3, 12]].forEach(([i, j]) => x.fillRect(i, j, 2, 2)); return; } noise(x, r, ['#f2e6cf', '#e8dabe']); x.fillStyle = '#d8263a'; x.fillRect(0, 0, 16, 5); x.fillStyle = '#fff'; x.fillRect(4, 1, 2, 2); x.fillRect(11, 2, 2, 2); }
  };

  const texCache = {};
  B.tex = (code, face = 'side') => {
    const key = code + face;
    if (texCache[key]) return texCache[key];
    const [c, x] = mk();
    const r = U.seeded(key + 'bloc');
    (painters[code] || painters.s)(x, r, face);
    return (texCache[key] = c);
  };
  const urlCache = {};
  B.texURL = (code, face = 'side') => urlCache[code + face] || (urlCache[code + face] = B.tex(code, face).toDataURL());

  // bloc isométrique 64×72 (côtés de 40 px : un vrai cube, pas écrasé)
  const isoCache = {};
  B.ISO_W = 64; B.ISO_SIDE = 40; B.ISO_H = 32 + B.ISO_SIDE;
  B.iso = (code) => {
    if (isoCache[code]) return isoCache[code];
    const H = B.ISO_SIDE, k = H / 16;
    const [c, x] = mk(64, 32 + H);
    const top = B.tex(code, 'top'), side = B.tex(code, 'side');
    x.setTransform(2, 1, -2, 1, 32, 0); x.drawImage(top, 0, 0);
    x.setTransform(2, 1, 0, k, 0, 16); x.drawImage(side, 0, 0);
    x.setTransform(2, -1, 0, k, 32, 32); x.drawImage(side, 0, 0);
    x.setTransform(1, 0, 0, 1, 0, 0);
    const poly = (pts, col) => { x.beginPath(); pts.forEach(([a, b], k) => k ? x.lineTo(a, b) : x.moveTo(a, b)); x.closePath(); x.fillStyle = col; x.fill(); };
    if (code !== 'y') {
      poly([[0, 16], [32, 32], [32, 32 + H], [0, 16 + H]], 'rgba(0,0,0,.16)');
      poly([[32, 32], [64, 16], [64, 16 + H], [32, 32 + H]], 'rgba(0,0,0,.32)');
    }
    return (isoCache[code] = c);
  };
  const isoUrl = {};
  B.isoURL = code => isoUrl[code] || (isoUrl[code] = B.iso(code).toDataURL());
  B.img = (code, cls = 'blk') => `<img class="${cls}" src="${B.isoURL(code)}" alt="${U.esc(B.list[code]?.n || '')}">`;

  // ---------- sprites en carte de pixels (chaîne -> svg)
  // chaque caractère = une couleur de la palette ; '.' = transparent
  B.sprite = (rows, pal, cls = '') => {
    const h = rows.length, w = rows[0].length;
    let r = '';
    rows.forEach((row, j) => {
      let i = 0;
      while (i < w) {
        const ch = row[i]; let k = i + 1;
        while (k < w && row[k] === ch) k++;
        if (ch !== '.' && pal[ch]) r += `<rect x="${i}" y="${j}" width="${k - i}" height="1" fill="${pal[ch]}"/>`;
        i = k;
      }
    });
    return `<svg class="${cls}" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" shape-rendering="crispEdges" xmlns="http://www.w3.org/2000/svg">${r}</svg>`;
  };

  // ---------- animaux (originaux, pixel 12×10)
  B.pets = {
    mouton: { n: 'Mouton', price: 60, rows: ['............', '..wwwwwww...', '.wwwwwwwwwkk', '.wwwwwwwwwke', '.wwwwwwwwwkk', '.wwwwwwwww..', '..k.k..k.k..', '..k.k..k.k..', '............', '............'], pal: { w: '#f4f4f4', k: '#3b3b3b', e: '#fff' } },
    cochon: { n: 'Cochon', price: 70, rows: ['............', '.....pppppp.', '..ppppppppee', '.pppppppppPP', '.pppppppppPP', '..pppppppp..', '..d.d..d.d..', '..d.d..d.d..', '............', '............'], pal: { p: '#f4a3b5', P: '#e07b93', e: '#222', d: '#c97a8c' } },
    poule: { n: 'Poule', price: 50, rows: ['......rr....', '.....wwwo...', '.....wkwoo..', '..wwwwww....', '.wwwwwww....', '..wwwww.....', '...o..o.....', '...o..o.....', '............', '............'], pal: { w: '#ffffff', r: '#e0284a', o: '#f5a623', k: '#222' } },
    chat: { n: 'Chat', price: 90, rows: ['.o.o........', '.ooo........', '.gog.....o..', '.ooooooooo..', '..oOoOooo...', '..ooooooo...', '..o.o..o.o..', '..o.o..o.o..', '............', '............'], pal: { o: '#f39a3d', O: '#d97a1d', g: '#3ddc4a' } },
    chien: { n: 'Chien', price: 90, rows: ['.bb.........', '.bwwb.......', '.wkww......t', '.wwwwwwwwwt.', '..wwbbwwww..', '..wwwwwwww..', '..w.w..w.w..', '..w.w..w.w..', '............', '............'], pal: { w: '#e8d5b0', b: '#8b5a2b', k: '#222', t: '#8b5a2b' } },
    renard: { n: 'Renard', price: 120, rows: ['.o.o........', '.ooo........', 'okowww......', '.wwoooooooo.', '..ooooooooow', '..ooooooo...', '..k.k..k.k..', '..k.k..k.k..', '............', '............'], pal: { o: '#ff7a1a', w: '#fff', k: '#2a2a2a' } },
    abeille: { n: 'Abeille', price: 80, rows: ['............', '....cc.cc...', '....cccc....', '..yykyykyk..', '.eyykyykyk..', '..yykyykyk..', '............', '............', '............', '............'], pal: { y: '#ffd21f', k: '#222', c: '#cdeeff', e: '#222' } },
    panda: { n: 'Panda', price: 150, rows: ['.k.....k....', 'kwwwwwwwk...', 'wkwwwkwww...', 'wwwkwwwwkkkk', '.wwwwwkkkkkk', '..wwwwkkkkk.', '..k.k..k.k..', '..k.k..k.k..', '............', '............'], pal: { w: '#fafafa', k: '#1e1e1e' } },
    slime: { n: 'Gelée', price: 100, rows: ['............', '...gggggg...', '..gGGggGGg..', '..gGkggkGg..', '..gggggggg..', '..ggggkkgg..', '..gggggggg..', '............', '............', '............'], pal: { g: '#7ee06a', G: '#b8ff9e', k: '#1d5a12' } }
  };
  B.petSVG = (id, cls = 'pet') => { const p = B.pets[id]; return p ? B.sprite(p.rows, p.pal, cls) : ''; };

  // ---------- golem (boss) 16×16 ; couleur selon niveau
  B.golemColors = [
    { n: 'Golem de pierre', a: '#8a8a8a', b: '#6a6a6a', e: '#ff3b3b', m: '#4f8a34' },
    { n: 'Golem de fer', a: '#d8d8d8', b: '#a9a9a9', e: '#ffb31a', m: '#c4957a' },
    { n: "Golem d'or", a: '#ffd83a', b: '#d19a00', e: '#ff2fd6', m: '#fff27a' },
    { n: 'Golem de lave', a: '#3a2a2a', b: '#1b1010', e: '#ffe14d', m: '#ff5a00' },
    { n: 'Golem de cristal', a: '#7ee8ff', b: '#45b0ff', e: '#ffffff', m: '#b48aff' }
  ];
  B.golemSVG = (lvl = 0, cls = 'golem') => {
    const c = B.golemColors[lvl % B.golemColors.length];
    const rows = [
      '....aaaaaaaa....', '...aaaaaaaaaa...', '...abbaaaabba...', '...aeeaaaaeea...', '...aeeaaaaeea...', '...aaaammaaaa...',
      '...aabbbbbbaa...', '.aaaaaaaaaaaaaa.', 'aaamaaaaaaaamaaa', 'aaaaaabbbbaaaaaa', 'aab.aaaaaaaa.baa', 'aab.aamaaaaa.baa',
      'bbb.aaaaaaaa.bbb', '....aaa..aaa....', '....aam..aaa....', '...bbbb..bbbb...'
    ];
    return B.sprite(rows, { a: c.a, b: c.b, e: c.e, m: c.m }, cls);
  };

  // ---------- avatars (personnages-blocs originaux, 16×32)
  B.avatarOptions = {
    skin: ['#fff0e1', '#ffe0c4', '#ffdbb4', '#f6cba0', '#f1c27d', '#e8b48a', '#e0ac69', '#c68642', '#a86b3c', '#8d5524', '#6b3e1e', '#4a2a14'],
    skinFun: ['#7ee06a', '#6fb8ff', '#b48aff', '#a9b3bf'],
    hair: ['#2b1a0e', '#4a2c17', '#6b3e1e', '#8b5a2b', '#a0522d', '#c97b3d', '#d9381e', '#e6be5a', '#f4e1a1', '#fff5d6', '#111111', '#9a9a9a', '#7d4dff', '#ff5fb4', '#24c6ff', '#3ddc4a'],
    hairStyle: ['court', 'frange', 'pics', 'crete', 'milong', 'long', 'queue', 'couettes', 'tresses', 'chignon', 'boucles', 'chauve'],
    eyes: ['#3b6fd6', '#24c6ff', '#2b9a4a', '#6b3e1e', '#8b5a2b', '#222222', '#8a4dff', '#9a9a9a'],
    face: ['sourire', 'grand', 'clin', 'surpris', 'langue'],
    shirt: ['#2fa8ff', '#1b5fb0', '#00c2a8', '#3ddc4a', '#1f7a3a', '#ffe31f', '#ffb31a', '#ff6a00', '#ff3b5c', '#c41f32', '#ff7ad9', '#8a4dff', '#4a1d8f', '#ffffff', '#9a9a9a', '#1e1e1e'],
    pattern: ['uni', 'raye', 'deux', 'etoile', 'eclair'],
    pants: ['#2b4aa8', '#5b8bd9', '#333333', '#6b3e1e', '#c9a46a', '#1f7a3a', '#7d2a8a', '#c41f32', '#ff7ad9', '#e6e6e6'],
    bottom: ['pantalon', 'short'],
    shoes: ['#3a3a3a', '#ffffff', '#6b3e1e', '#ff3b5c', '#2fa8ff', '#ff4fd8'],
    extra: ['aucun', 'bandeau', 'noeud']
  };
  B.labels = {
    hairStyle: { court: 'Court', frange: 'Frange', pics: 'En pics', crete: 'Crête', milong: 'Mi-long', long: 'Long', queue: 'Queue de cheval', couettes: 'Couettes', tresses: 'Tresses', chignon: 'Chignon', boucles: 'Bouclés', chauve: 'Sans cheveux' },
    face: { sourire: 'Sourire', grand: 'Grand sourire', clin: "Clin d'œil", surpris: 'Surpris', langue: 'Langue tirée' },
    pattern: { uni: 'Uni', raye: 'Rayé', deux: 'Deux tons', etoile: 'Étoile', eclair: 'Éclair' },
    bottom: { pantalon: 'Pantalon', short: 'Short' },
    extra: { aucun: 'Rien', bandeau: 'Bandeau', noeud: 'Nœud' }
  };
  B.hats = {
    aucun: { n: 'Aucun', price: 0 },
    casquette: { n: 'Casquette', price: 40 },
    mineur: { n: 'Casque de mineur', price: 80 },
    couronne: { n: 'Couronne', price: 200 },
    sorcier: { n: 'Chapeau de sorcier', price: 150 },
    chat: { n: 'Oreilles de chat', price: 70 },
    ecouteurs: { n: 'Écouteurs', price: 90 },
    viking: { n: 'Casque viking', price: 160 },
    fleur: { n: 'Couronne de fleurs', price: 60 }
  };
  B.glasses = {
    aucun: { n: 'Aucunes', price: 0 },
    soleil: { n: 'Lunettes soleil', price: 50 },
    rondes: { n: 'Lunettes rondes', price: 40 },
    pixel: { n: 'Lunettes pixel', price: 120 }
  };
  B.capes = {
    aucune: { n: 'Aucune', price: 0 },
    rouge: { n: 'Cape rouge', price: 100, c: '#d8263a' },
    bleue: { n: 'Cape bleue', price: 100, c: '#2f6fe0' },
    doree: { n: 'Cape dorée', price: 250, c: '#f5c518' },
    galaxie: { n: 'Cape galaxie', price: 300, c: '#4a1d8f' }
  };
  // objets tenus dans la main (boutique)

  // tenues complètes (boutique) : dessinées par-dessus le corps — torse 4..11×8..19, bras 0..3/12..15, jambes 4..11×20..29, pieds y30..31
  const legs = (r, c, c2) => { r(4, 20, 4, 10, c); r(8, 20, 4, 10, c2 || c); };
  const feet = (r, c, c2) => { r(4, 30, 4, 2, c); r(8, 30, 4, 2, c2 || c); };
  const torso = (r, c, sl, arm) => { r(4, 8, 8, 12, c); r(0, 8, 4, 4, sl || c); r(12, 8, 4, 4, sl || c); if (arm) { r(0, 12, 4, 6, arm); r(12, 12, 4, 6, arm); } };
  const gloves = (r, c) => { r(0, 18, 4, 2, c); r(12, 18, 4, 2, c); };
  B.outfits = {
    aucune: { n: 'Aucune', price: 0 },
    pyjama: { n: 'Pyjama dino', price: 60, d: r => {
      torso(r, '#4fc24a', '#43a83f', '#4fc24a'); r(6, 10, 4, 9, '#c8f0a0'); legs(r, '#4fc24a', '#43a83f'); feet(r, '#2f8a2b');
      r(12, 6, 2, 2, '#2f8a2b'); r(13, 9, 3, 2, '#2f8a2b'); r(13, 13, 3, 2, '#2f8a2b');
    } },
    noel: { n: 'Chandail de Noël', price: 50, d: r => {
      torso(r, '#c41f32', '#a51a2a'); r(4, 10, 8, 1, '#fff'); r(4, 17, 8, 1, '#fff');
      r(7, 12, 2, 1, '#1f7a3a'); r(6, 13, 4, 1, '#1f7a3a'); r(5, 14, 6, 1, '#1f7a3a'); r(7, 15, 2, 1, '#6b3e1e'); r(7, 11, 2, 1, '#ffd21f');
    } },
    soccer: { n: 'Tenue de soccer', price: 70, d: r => {
      torso(r, '#1f9a4a', '#fff'); r(7, 11, 1, 4, '#fff'); r(8, 11, 1, 1, '#fff'); r(8, 13, 1, 1, '#fff');
      r(4, 20, 8, 4, '#fff'); r(8, 20, 4, 4, '#e6e6e6'); r(4, 24, 8, 6, '#1f9a4a'); r(4, 26, 8, 1, '#fff'); feet(r, '#111');
    } },
    karate: { n: 'Kimono de karaté', price: 80, d: (r, S) => {
      torso(r, '#f6f6f6', '#e8e8e8', '#f6f6f6'); r(7, 8, 2, 4, S); r(6, 8, 1, 2, S); r(9, 8, 1, 2, S); r(4, 16, 8, 2, '#111'); r(9, 18, 2, 2, '#111');
      legs(r, '#f6f6f6', '#e4e4e4'); feet(r, S);
    } },
    salopette: { n: 'Salopette', price: 60, d: (r, S, a) => {
      r(5, 13, 6, 7, '#3d6fc4'); r(5, 8, 1, 5, '#3d6fc4'); r(10, 8, 1, 5, '#3d6fc4'); r(7, 14, 2, 2, '#2c55a0'); r(5, 12, 1, 1, '#ffd21f'); r(10, 12, 1, 1, '#ffd21f');
      legs(r, '#3d6fc4', '#3360b0'); r(4, 28, 8, 2, '#2c55a0');
    } },
    hockey: { n: 'Chandail de hockey', price: 90, d: r => {
      torso(r, '#d8263a', '#d8263a', '#d8263a'); r(0, 14, 4, 2, '#fff'); r(12, 14, 4, 2, '#fff'); r(4, 16, 8, 2, '#fff'); r(4, 17, 8, 1, '#1b3f8f');
      r(6, 10, 1, 4, '#fff'); r(7, 10, 2, 1, '#fff'); r(8, 11, 1, 1, '#fff'); r(7, 12, 2, 1, '#fff'); r(9, 13, 1, 1, '#fff'); gloves(r, '#222');
      r(4, 20, 8, 5, '#1e1e1e'); r(4, 25, 8, 5, '#d8263a'); r(4, 27, 8, 1, '#fff'); feet(r, '#222'); r(3, 32, 10, 0.6, '#cfd6dd');
    } },
    pirate: { n: 'Tenue de pirate', price: 100, d: r => {
      torso(r, '#f4efe2', '#f4efe2'); r(4, 8, 2, 11, '#2a2a2a'); r(10, 8, 2, 11, '#2a2a2a'); r(4, 16, 8, 2, '#c41f32'); r(10, 18, 2, 2, '#c41f32');
      legs(r, '#5a3a1e', '#4a2f17'); r(4, 26, 8, 4, '#1a1a1a'); feet(r, '#1a1a1a');
    } },
    pompier: { n: 'Tenue de pompier', price: 110, d: r => {
      torso(r, '#c9a43a', '#b8952f', '#c9a43a'); r(4, 15, 8, 1, '#e6ff3a'); r(0, 15, 4, 1, '#e6ff3a'); r(12, 15, 4, 1, '#e6ff3a'); r(7, 8, 2, 11, '#8a6d1e');
      gloves(r, '#3a3a3a'); legs(r, '#c9a43a', '#b8952f'); r(4, 25, 8, 1, '#e6ff3a'); r(4, 27, 8, 3, '#222'); feet(r, '#222');
    } },
    princesse: { n: 'Robe de princesse', price: 120, d: (r, S) => {
      torso(r, '#ff8ad8', '#ffc0ec'); r(4, 8, 8, 1, '#ffc0ec'); r(7, 11, 2, 2, '#ffd21f');
      r(4, 20, 4, 10, S); r(8, 20, 4, 10, S);
      r(3, 18, 10, 3, '#ff8ad8'); r(2, 21, 12, 4, '#ff6fcf'); r(1, 25, 14, 3, '#ff8ad8'); r(1, 27, 14, 1, '#ffd21f'); feet(r, '#ffd21f');
    } },
    ninja: { n: 'Tenue de ninja', price: 130, d: r => {
      torso(r, '#1e1e24', '#2a2a32', '#1e1e24'); r(4, 15, 8, 2, '#c41f32'); r(11, 17, 1, 3, '#c41f32'); gloves(r, '#1e1e24');
      legs(r, '#1e1e24', '#2a2a32'); r(4, 27, 8, 1, '#3a3a44'); feet(r, '#111');
    } },
    superheros: { n: 'Costume de super-héros', price: 150, d: r => {
      torso(r, '#2f6fe0', '#2f6fe0', '#2f6fe0'); r(6, 10, 4, 4, '#ffd21f'); r(7, 11, 2, 2, '#d8263a'); r(4, 17, 8, 1, '#ffd21f'); gloves(r, '#d8263a');
      legs(r, '#2f6fe0', '#2a62c8'); r(4, 20, 8, 2, '#d8263a'); r(4, 26, 8, 4, '#d8263a'); feet(r, '#d8263a', '#b81f30');
    } },
    astronaute: { n: 'Combinaison d’astronaute', price: 180, d: r => {
      torso(r, '#f2f4f7', '#dfe3e8', '#f2f4f7'); r(5, 10, 3, 2, '#2f6fe0'); r(9, 10, 2, 1, '#d8263a'); r(9, 11, 2, 1, '#fff'); r(4, 16, 8, 1, '#9aa3ad'); r(6, 13, 4, 2, '#9aa3ad'); r(7, 13, 1, 1, '#3ddc4a');
      gloves(r, '#dfe3e8'); legs(r, '#f2f4f7', '#dfe3e8'); r(4, 24, 8, 1, '#9aa3ad'); r(4, 28, 8, 2, '#9aa3ad'); feet(r, '#6b737c');
    } },
    chevalier: { n: 'Armure de chevalier', price: 220, d: r => {
      torso(r, '#b9c0c8', '#9aa3ad', '#b9c0c8'); r(5, 9, 2, 1, '#e6ebf0'); r(7, 10, 2, 7, '#d8263a'); r(5, 12, 6, 2, '#d8263a'); r(4, 18, 8, 2, '#7a838c'); gloves(r, '#7a838c');
      legs(r, '#b9c0c8', '#9aa3ad'); r(4, 24, 8, 1, '#7a838c'); feet(r, '#6b737c');
    } },
    robot: { n: 'Armure de robot', price: 200, d: r => {
      torso(r, '#8c96a3', '#6f7884', '#8c96a3'); r(5, 10, 6, 5, '#3a4250'); r(6, 11, 1, 1, '#ff3b5c'); r(8, 11, 1, 1, '#3ddc4a'); r(10, 11, 1, 1, '#24c6ff'); r(6, 13, 4, 1, '#24c6ff');
      gloves(r, '#5a626e'); legs(r, '#8c96a3', '#6f7884'); r(5, 23, 2, 2, '#3a4250'); r(9, 23, 2, 2, '#3a4250'); feet(r, '#3a4250');
    } },
    legendaire: { n: 'Armure légendaire', price: 300, d: r => {
      torso(r, '#f5c518', '#d9a800', '#f5c518'); r(5, 9, 2, 1, '#fff6b0'); r(6, 11, 4, 4, '#24c6ff'); r(7, 12, 2, 2, '#bff4ff'); r(4, 18, 8, 2, '#b88a00'); gloves(r, '#d9a800');
      legs(r, '#f5c518', '#d9a800'); r(4, 24, 8, 1, '#b88a00'); r(5, 21, 1, 1, '#fff6b0'); feet(r, '#b88a00');
    } }
  };
  B.hands = {
    aucun: { n: 'Rien', price: 0 },
    sucette: { n: 'Sucette géante', price: 30 },
    torche: { n: 'Torche', price: 40 },
    epee_bois: { n: 'Épée en bois', price: 40 },
    canne: { n: 'Canne à pêche', price: 50 },
    hache: { n: 'Hache', price: 60 },
    bouclier: { n: 'Bouclier', price: 70 },
    epee_fer: { n: 'Épée de fer', price: 80 },
    arc: { n: 'Arc', price: 90 },
    marteau: { n: 'Marteau', price: 100 },
    baguette: { n: 'Baguette magique', price: 110 },
    lance: { n: 'Lance', price: 120 },
    epee_cristal: { n: 'Épée de cristal', price: 150 }
  };
  // meubles et décorations pour l'île (achetés à l'unité)
  B.furniture = {
    chaise: { n: 'Chaise', price: 15, rows: ['....pp......', '....pp......', '....pp......', '....pppppp..', '....PPPPPP..', '....p....p..', '....p....p..'], pal: { p: '#b88e4f', P: '#8b5a2b' } },
    fleur: { n: 'Fleur en pot', price: 15, rows: ['....r.r.....', '...rryrr....', '....rrr.....', '.....g......', '....ggg.....', '....tttt....', '....TTTT....', '.....TT.....'], pal: { r: '#ff4fd8', y: '#ffe31f', g: '#3ddc4a', t: '#c4622d', T: '#9a4a20' } },
    drapeau: { n: 'Drapeau', price: 15, rows: ['...krrrrr...', '...krrrrrr..', '...krrrrr...', '...k........', '...k........', '...k........', '...k........', '..kkk.......'], pal: { k: '#3a3a3a', r: '#e0284a' } },
    lanterne: { n: 'Lanterne', price: 20, rows: ['.....kk.....', '....kkkk....', '....kyyk....', '....yYYy....', '....kyyk....', '....kkkk....'], pal: { k: '#3a3a3a', y: '#ffb21f', Y: '#fff3a0' } },
    table: { n: 'Table', price: 25, rows: ['pppppppppppp', 'PPPPPPPPPPPP', '.p........p.', '.p........p.', '.p........p.'], pal: { p: '#b88e4f', P: '#8b5a2b' } },
    banc: { n: 'Banc', price: 25, rows: ['pppppppppppp', '............', 'pppppppppppp', 'PPPPPPPPPPPP', '.k........k.', '.k........k.'], pal: { p: '#c4622d', P: '#8b3a1a', k: '#3a3a3a' } },
    coffre: { n: 'Coffre', price: 30, rows: ['.bbbbbbbbbb.', 'bppppppppppb', 'bbbbbyybbbbb', 'bppppyyppppb', 'bppppppppppb', 'bbbbbbbbbbbb'], pal: { b: '#5d4020', p: '#b88e4f', y: '#ffd21f' } },
    feu: { n: 'Feu de camp', price: 30, rows: ['.....y......', '....yoy.....', '...yoOoy....', '...oOOOo....', '..bbbbbbbb..', '.b..b..b..b.'], pal: { y: '#ffe14d', o: '#ff5a00', O: '#ff9a1f', b: '#6b4423' } },
    sapin: { n: 'Sapin', price: 35, rows: ['.....yy.....', '....gggg....', '...gRggRg...', '....gggg....', '..ggggRggg..', '.gRgggggggg.', '.....bb.....', '.....bb.....'], pal: { g: '#1f8a3a', y: '#ffd21f', R: '#e0284a', b: '#6b4423' } },
    lit: { n: 'Lit', price: 40, rows: ['bb..........', 'bbww........', 'bbwwwrrrrrrr', 'bbrrrrrrrrrr', 'bbbbbbbbbbbb', 'b..........b'], pal: { b: '#8b5a2b', w: '#f4f4f4', r: '#d8263a' } },
    bonhomme: { n: 'Bonhomme de neige', price: 40, rows: ['....kkkk....', '....kkkk....', '...kkkkkk...', '....wwww....', '....kwkw....', '....wwoo....', '...wwwwww...', '..wwwkwwww..', '..wwwwwwww..', '...wwwwww...'], pal: { k: '#2a2a2a', w: '#ffffff', o: '#ff8a1f' } },
    biblio: { n: 'Bibliothèque', price: 45, rows: ['bbbbbbbbbbbb', 'bRGBYRGBYRBb', 'bRGBYRGBYRBb', 'bbbbbbbbbbbb', 'bGYRBGYRBGYb', 'bGYRBGYRBGYb', 'bbbbbbbbbbbb'], pal: { b: '#6b4423', R: '#d8263a', G: '#3ddc4a', B: '#2f6fe0', Y: '#ffd21f' } },
    ecran: { n: 'Écran de jeu', price: 60, rows: ['.kkkkkkkkkk.', '.kbbbbbbbbk.', '.kbgbbbbybk.', '.kbbbbbbbbk.', '.kkkkkkkkkk.', '.....kk.....', '...kkkkkk...'], pal: { k: '#2a2a2a', b: '#1d3b8f', g: '#3ddc4a', y: '#ffd21f' } },
    fontaine: { n: 'Fontaine', price: 80, rows: ['.....ww.....', '....wWWw....', '.....ww.....', '...ssssss...', '.sswwwwwwss.', '.ssssssssss.', '..SSSSSSSS..'], pal: { w: '#45c6ff', W: '#c8fbff', s: '#a8a8a8', S: '#7a7a7a' } },
    trone: { n: 'Trône', price: 120, rows: ['..yyyyyyyy..', '..yRRRRRRy..', '..yRRRRRRy..', '..yRRRRRRy..', '..yyyyyyyy..', '.yyyyyyyyyy.', '..y......y..', '..y......y..'], pal: { y: '#ffd21f', R: '#8e2bd1' } }
  };
  B.furnSVG = (id, cls = 'furn') => { const f = B.furniture[id]; return f ? B.sprite(f.rows, f.pal, cls) : ''; };
  B.tools = ['Mains', 'Pioche de bois', 'Pioche de pierre', 'Pioche de fer', "Pioche d'or", 'Pioche de cristal'];
  B.toolColor = ['#000', '#b88e4f', '#8a8a8a', '#e4e4e4', '#ffd83a', '#6fe8ff'];

  B.defaultAvatar = () => ({ skin: '#ffdbb4', hair: '#6b3e1e', hairStyle: 'court', eyes: '#3b6fd6', face: 'sourire', freckles: false, blush: false, shirt: '#2fa8ff', pattern: 'uni', pants: '#2b4aa8', bottom: 'pantalon', shoes: '#3a3a3a', extra: 'aucun', hat: 'aucun', glasses: 'aucun', cape: 'aucune', hand: 'aucun', outfit: 'aucune' });

  // persos tout prêts (originaux) : seulement des options gratuites
  B.presets = [
    { n: 'Mineur', a: { skin: '#f1c27d', hair: '#4a2c17', hairStyle: 'court', eyes: '#6b3e1e', face: 'sourire', shirt: '#00c2a8', pattern: 'uni', pants: '#2b4aa8', bottom: 'pantalon', shoes: '#3a3a3a', extra: 'aucun' } },
    { n: 'Chevalier', a: { skin: '#ffdbb4', hair: '#e6be5a', hairStyle: 'frange', eyes: '#3b6fd6', face: 'grand', shirt: '#9a9a9a', pattern: 'deux', pants: '#333333', bottom: 'pantalon', shoes: '#3a3a3a', extra: 'aucun' } },
    { n: 'Explorateur', a: { skin: '#e0ac69', hair: '#8b5a2b', hairStyle: 'pics', eyes: '#2b9a4a', face: 'sourire', freckles: true, shirt: '#1f7a3a', pattern: 'raye', pants: '#c9a46a', bottom: 'short', shoes: '#6b3e1e', extra: 'aucun' } },
    { n: 'Magicienne', a: { skin: '#fff0e1', hair: '#7d4dff', hairStyle: 'long', eyes: '#8a4dff', face: 'sourire', blush: true, shirt: '#4a1d8f', pattern: 'etoile', pants: '#7d2a8a', bottom: 'pantalon', shoes: '#ff4fd8', extra: 'noeud' } },
    { n: 'Robot', a: { skin: '#a9b3bf', hair: '#9a9a9a', hairStyle: 'chauve', eyes: '#24c6ff', face: 'surpris', shirt: '#1b5fb0', pattern: 'eclair', pants: '#333333', bottom: 'pantalon', shoes: '#3a3a3a', extra: 'aucun' } },
    { n: 'Ninja', a: { skin: '#c68642', hair: '#111111', hairStyle: 'chignon', eyes: '#222222', face: 'sourire', shirt: '#1e1e1e', pattern: 'uni', pants: '#333333', bottom: 'pantalon', shoes: '#3a3a3a', extra: 'bandeau' } },
    { n: 'Sportive', a: { skin: '#8d5524', hair: '#2b1a0e', hairStyle: 'couettes', eyes: '#6b3e1e', face: 'grand', shirt: '#ff3b5c', pattern: 'deux', pants: '#e6e6e6', bottom: 'short', shoes: '#ffffff', extra: 'aucun' } },
    { n: 'Pirate', a: { skin: '#f6cba0', hair: '#d9381e', hairStyle: 'tresses', eyes: '#2b9a4a', face: 'clin', freckles: true, shirt: '#ffffff', pattern: 'raye', pants: '#6b3e1e', bottom: 'pantalon', shoes: '#6b3e1e', extra: 'bandeau' } }
  ];
  B.randomLook = (keep = {}) => {
    const O = B.avatarOptions, a = Object.assign(B.defaultAvatar(), keep);
    a.skin = Math.random() < .15 ? U.pick(O.skinFun) : U.pick(O.skin);
    ['hair', 'hairStyle', 'eyes', 'face', 'shirt', 'pattern', 'pants', 'bottom', 'shoes', 'extra'].forEach(k => a[k] = U.pick(O[k]));
    if (a.hairStyle === 'chauve' && Math.random() < .7) a.hairStyle = 'court';
    a.freckles = Math.random() < .25; a.blush = Math.random() < .25;
    return a;
  };

  const shade = (hex, f) => { const n = parseInt(String(hex).slice(1), 16) || 0; let r = n >> 16, g = (n >> 8) & 255, b = n & 255; r = Math.round(r * f); g = Math.round(g * f); b = Math.round(b * f); return '#' + ((1 << 24) + (Math.min(255, r) << 16) + (Math.min(255, g) << 8) + Math.min(255, b)).toString(16).slice(1); };
  const light = hex => { const n = parseInt(String(hex).slice(1), 16) || 0; return ((n >> 16) * .3 + ((n >> 8) & 255) * .59 + (n & 255) * .11) > 170; };
  const safeColor = c => /^#[0-9a-f]{6}$/i.test(String(c)) ? c : null;

  // dessin des objets tenus (main droite vers x 13-15, y 17-20)
  function drawHand(id, rect) {
    const wood = '#7a552c';
    const sword = (c, hi) => { rect(13, 5, 2, 11, c); rect(13, 6, 1, 9, hi); rect(13, 4, 1, 1, c); rect(11, 16, 6, 1, '#5a3a1a'); rect(13, 17, 2, 3, wood); rect(13, 20, 2, 1, '#5a3a1a'); };
    if (id === 'epee_bois') sword('#b88e4f', '#d9b47a');
    if (id === 'epee_fer') sword('#cfcfcf', '#ffffff');
    if (id === 'epee_cristal') { sword('#2fc8f0', '#c8fbff'); rect(14, 8, 1, 1, '#ffffff'); }
    if (id === 'hache') { rect(14, 8, 1, 13, wood); rect(15, 8, 3, 4, '#bdbdbd'); rect(15, 8, 3, 1, '#e8e8e8'); rect(12, 9, 2, 2, '#bdbdbd'); }
    if (id === 'arc') { rect(16, 5, 1, 2, '#8b5a2b'); rect(17, 7, 1, 10, '#8b5a2b'); rect(16, 17, 1, 2, '#8b5a2b'); rect(15, 6, 1, 12, '#eeeeee'); }
    if (id === 'baguette') { rect(14, 10, 1, 11, '#5a2d82'); rect(13, 8, 3, 1, '#ffd21f'); rect(14, 7, 1, 3, '#ffd21f'); rect(12, 6, 1, 1, '#fff3a0'); rect(16, 6, 1, 1, '#fff3a0'); }
    if (id === 'torche') { rect(14, 12, 1, 9, wood); rect(13, 9, 3, 3, '#ff7a1a'); rect(14, 8, 1, 2, '#ffe14d'); rect(14, 10, 1, 1, '#ffe14d'); }
    if (id === 'lance') { rect(14, 3, 1, 18, wood); rect(13, 1, 3, 2, '#cfe9ff'); rect(14, 0, 1, 1, '#cfe9ff'); rect(13, 3, 3, 1, '#e0284a'); }
    if (id === 'marteau') { rect(14, 10, 1, 11, wood); rect(12, 7, 5, 3, '#8a8a8a'); rect(12, 7, 5, 1, '#b5b5b5'); }
    if (id === 'canne') { rect(14, 4, 1, 17, '#a0743f'); rect(15, 3, 2, 1, '#a0743f'); rect(17, 3, 1, 10, '#dddddd'); rect(17, 13, 1, 1, '#e0284a'); }
    if (id === 'sucette') { rect(14, 13, 1, 8, '#ffffff'); rect(12, 8, 5, 5, '#ff4fd8'); rect(13, 9, 3, 3, '#ffffff'); rect(14, 10, 1, 1, '#ff4fd8'); }
    if (id === 'bouclier') { rect(0, 10, 5, 8, '#8b5a2b'); rect(1, 11, 3, 6, '#d8263a'); rect(2, 11, 1, 6, '#ffd21f'); rect(1, 13, 3, 1, '#ffd21f'); }
  }
  B.avatarSVG = (a, tool = 0, cls = 'avatar') => {
    const d = B.defaultAvatar(); a = Object.assign(d, a || {});
    ['skin', 'hair', 'eyes', 'shirt', 'pants', 'shoes'].forEach(k => { a[k] = safeColor(a[k]) || d[k] || B.defaultAvatar()[k]; });
    const R = [];
    const rect = (x, y, w, h, c) => R.push(`<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${c}"/>`);
    const S = a.skin, H = a.hair, Hd = shade(H, .78);
    const cape = B.capes[a.cape];
    if (cape && cape.c) { rect(3, 8, 10, 15, shade(cape.c, .75)); }
    // cheveux derrière (longs)
    if (a.hairStyle === 'long') { rect(3, 1, 1, 10, H); rect(12, 1, 1, 10, H); }
    if (a.hairStyle === 'tresses') { for (let y = 1; y < 14; y++) { const c = y % 2 ? H : Hd; rect(3, y, 1, 1, c); rect(12, y, 1, 1, c); } rect(3, 14, 1, 1, '#ff3b5c'); rect(12, 14, 1, 1, '#ff3b5c'); }
    if (a.hairStyle === 'milong') { rect(3, 1, 1, 7, H); rect(12, 1, 1, 7, H); }
    // jambes
    const P = a.pants;
    if (a.bottom === 'short') {
      rect(4, 20, 4, 5, P); rect(8, 20, 4, 5, shade(P, .85));
      rect(4, 25, 4, 5, S); rect(8, 25, 4, 5, shade(S, .92));
    } else { rect(4, 20, 4, 10, P); rect(8, 20, 4, 10, shade(P, .85)); }
    rect(4, 30, 4, 2, a.shoes); rect(8, 30, 4, 2, shade(a.shoes, .85));
    // torse et bras
    const Sh = a.shirt, two = light(Sh) ? (Sh.toLowerCase() === '#ffffff' ? '#2fa8ff' : shade(Sh, .7)) : '#ffffff';
    const deco = light(Sh) && Sh.toLowerCase() !== '#ffffff' ? '#ffffff' : '#ffd21f';
    rect(4, 8, 8, 12, Sh);
    const sleeve = a.pattern === 'deux' ? two : shade(Sh, .9);
    rect(0, 8, 4, 4, sleeve); rect(12, 8, 4, 4, sleeve);
    if (a.pattern === 'raye') { [10, 13, 16].forEach(y => rect(4, y, 8, 1, two)); rect(0, 10, 4, 1, two); rect(12, 10, 4, 1, two); }
    if (a.pattern === 'deux') rect(4, 14, 8, 4, two);
    if (a.pattern === 'etoile') { rect(7, 10, 2, 1, deco); rect(5, 11, 6, 1, deco); rect(6, 12, 4, 1, deco); rect(6, 13, 1, 1, deco); rect(9, 13, 1, 1, deco); }
    if (a.pattern === 'eclair') { rect(8, 9, 2, 1, deco); rect(7, 10, 2, 1, deco); rect(6, 11, 4, 1, deco); rect(8, 12, 1, 1, deco); rect(7, 13, 1, 1, deco); rect(6, 14, 1, 1, deco); }
    rect(4, 18, 8, 2, shade(a.pattern === 'deux' ? two : Sh, .8));
    rect(0, 12, 4, 8, S); rect(12, 12, 4, 8, shade(S, .92));
    const ot = B.outfits[a.outfit]; if (ot && ot.d) ot.d(rect, S, a);
    // outil
    const hd = B.hands[a.hand] && a.hand !== 'aucun' ? a.hand : null;
    if (hd) drawHand(hd, rect);
    else if (tool > 0) {
      const tc = B.toolColor[tool];
      rect(14, 9, 1, 13, '#7a552c'); rect(11, 8, 7, 2, tc); rect(10, 9, 2, 2, tc); rect(17, 9, 2, 2, tc);
    }
    // tête
    rect(4, 0, 8, 8, S);
    const hs = a.hairStyle;
    const top = () => { rect(4, 0, 8, 2, H); };
    const sides = (n = 2) => { rect(4, 2, 1, n, H); rect(11, 2, 1, n, H); };
    if (hs === 'court') { top(); sides(); }
    if (hs === 'frange') { top(); rect(4, 2, 6, 1, H); rect(4, 3, 1, 1, H); rect(11, 2, 1, 2, H); }
    if (hs === 'pics') { top(); sides(1); rect(4, -1, 2, 1, H); rect(7, -2, 2, 2, H); rect(10, -1, 2, 1, H); rect(6, -1, 1, 1, Hd); }
    if (hs === 'crete') { rect(7, -2, 2, 3, H); rect(6, 0, 4, 1, H); }
    if (hs === 'milong') { top(); rect(3, 1, 1, 1, H); rect(12, 1, 1, 1, H); sides(4); }
    if (hs === 'long') { top(); sides(5); }
    if (hs === 'queue') { top(); sides(); rect(12, 1, 2, 2, H); rect(13, 3, 2, 6, H); rect(13, 3, 2, 1, '#ff3b5c'); }
    if (hs === 'couettes') { top(); sides(); rect(2, 2, 2, 1, '#ff4fd8'); rect(12, 2, 2, 1, '#ff4fd8'); rect(1, 3, 3, 4, H); rect(12, 3, 3, 4, H); rect(1, 7, 2, 1, Hd); rect(13, 7, 2, 1, Hd); }
    if (hs === 'tresses') { top(); sides(3); }
    if (hs === 'chignon') { top(); sides(); rect(6, -3, 4, 3, H); rect(6, -1, 4, 1, Hd); }
    if (hs === 'boucles') { rect(3, -1, 10, 3, H); rect(3, 2, 2, 4, H); rect(11, 2, 2, 4, H); rect(5, 2, 1, 1, H); rect(10, 2, 1, 1, H); rect(4, -1, 1, 1, Hd); rect(8, 0, 1, 1, Hd); rect(11, -1, 1, 1, Hd); }
    // visage
    const mouth = shade(S, .55), E = safeColor(a.eyes) || '#3b6fd6';
    rect(5, 4, 2, 1, '#fff'); rect(6, 4, 1, 1, E);
    if (a.face === 'clin') rect(9, 4, 2, 1, mouth); else { rect(9, 4, 2, 1, '#fff'); rect(9, 4, 1, 1, E); }
    if (a.face === 'surpris') { rect(5, 3, 2, 1, '#fff'); rect(9, 3, 2, 1, '#fff'); rect(7, 6, 2, 2, '#5a1a1a'); }
    else if (a.face === 'grand') { rect(6, 6, 4, 1, '#5a1a1a'); rect(7, 6, 2, 1, '#ffffff'); rect(6, 5, 1, 1, mouth); rect(9, 5, 1, 1, mouth); }
    else if (a.face === 'langue') { rect(6, 6, 4, 1, '#5a1a1a'); rect(8, 7, 2, 1, '#ff6b85'); }
    else { rect(7, 6, 2, 1, mouth); rect(6, 5, 1, 1, mouth); rect(9, 5, 1, 1, mouth); }
    if (a.freckles) { rect(5, 5, 1, 1, shade(S, .78)); rect(10, 5, 1, 1, shade(S, .78)); }
    if (a.blush) { rect(4, 5, 1, 1, '#ff9aac'); rect(11, 5, 1, 1, '#ff9aac'); }
    // accessoires gratuits
    if (a.extra === 'bandeau') rect(4, 2, 8, 1, '#ff3b5c');
    if (a.extra === 'noeud') { rect(9, -1, 1, 2, '#ff4fd8'); rect(11, -1, 1, 2, '#ff4fd8'); rect(10, 0, 1, 1, '#d81b8f'); }
    // lunettes
    if (a.glasses === 'soleil') { rect(4, 3, 8, 1, '#111'); rect(5, 4, 2, 1, '#111'); rect(9, 4, 2, 1, '#111'); }
    if (a.glasses === 'rondes') { rect(4, 4, 1, 1, '#444'); rect(7, 4, 2, 1, '#444'); rect(11, 4, 1, 1, '#444'); rect(5, 3, 2, 1, '#444'); rect(9, 3, 2, 1, '#444'); rect(5, 5, 2, 1, '#444'); rect(9, 5, 2, 1, '#444'); }
    if (a.glasses === 'pixel') { rect(4, 3, 8, 1, '#111'); rect(5, 4, 2, 1, '#111'); rect(9, 4, 2, 1, '#111'); rect(5, 4, 1, 1, '#fff'); rect(9, 4, 1, 1, '#fff'); }
    // chapeaux
    const h = a.hat;
    if (h === 'casquette') { rect(4, -1, 8, 2, '#d8263a'); rect(4, 1, 10, 1, '#a51c2c'); }
    if (h === 'mineur') { rect(3, -1, 10, 2, '#f5c518'); rect(3, 1, 10, 1, '#c99a00'); rect(7, -2, 2, 2, '#fff7b0'); }
    if (h === 'couronne') { rect(4, -1, 8, 2, '#ffd83a'); rect(4, -3, 1, 2, '#ffd83a'); rect(7, -3, 2, 2, '#ffd83a'); rect(11, -3, 1, 2, '#ffd83a'); rect(7, 0, 2, 1, '#e0284a'); }
    if (h === 'sorcier') { rect(3, 0, 10, 1, '#4a1d8f'); rect(5, -2, 6, 2, '#5b27ad'); rect(6, -4, 4, 2, '#5b27ad'); rect(7, -6, 2, 2, '#5b27ad'); rect(7, -3, 1, 1, '#ffd83a'); }
    if (h === 'chat') { rect(4, -2, 2, 2, H === '#111111' ? '#444' : H); rect(10, -2, 2, 2, H === '#111111' ? '#444' : H); rect(4, -1, 1, 1, '#ff9aac'); rect(11, -1, 1, 1, '#ff9aac'); }
    if (h === 'ecouteurs') { rect(4, -1, 8, 1, '#222'); rect(3, -1, 1, 6, '#222'); rect(12, -1, 1, 6, '#222'); rect(2, 3, 2, 3, '#ff2fd6'); rect(12, 3, 2, 3, '#ff2fd6'); }
    if (h === 'viking') { rect(4, -1, 8, 2, '#9a9a9a'); rect(2, -3, 2, 3, '#f4f0e0'); rect(12, -3, 2, 3, '#f4f0e0'); rect(4, 1, 8, 1, '#7a7a7a'); }
    if (h === 'fleur') { rect(4, -1, 8, 1, '#3ddc4a'); [[4, '#ff4fd8'], [7, '#ffe31f'], [10, '#2fa8ff']].forEach(([x, c]) => rect(x, -2, 2, 2, c)); }
    return `<svg class="${cls}" width="18" height="38" viewBox="0 -6 18 38" shape-rendering="crispEdges" xmlns="http://www.w3.org/2000/svg">${R.join('')}</svg>`;
  };

  // petites icônes pixel
  B.icons = {
    gem: B.sprite(['..cccc..', '.cCCCCc.', 'cCCwCCCc', 'cCCCCCCc', '.cCCCCc.', '..cCCc..', '...cc...'], { c: '#1aa0c8', C: '#45e0ff', w: '#fff' }, 'ico'),
    heart: B.sprite(['.rr.rr.', 'rRrrrrr', 'rrrrrrr', '.rrrrr.', '..rrr..', '...r...'], { r: '#e0284a', R: '#ff9aac' }, 'ico'),
    heartEmpty: B.sprite(['.kk.kk.', 'k..k..k', 'k.....k', '.k...k.', '..k.k..', '...k...'], { k: '#555' }, 'ico'),
    fire: B.sprite(['...o....', '..oo..o.', '..ooo.oo', '.oOOooo.', 'ooOyOOoo', 'oOyyyOoo', '.oOyyOo.', '..oooo..'], { o: '#ff5a00', O: '#ff9a1f', y: '#ffe14d' }, 'ico'),
    star: B.sprite(['...y...', '...y...', 'yyyyyyy', '.yyyyy.', '..yyy..', '.yy.yy.', 'y.....y'], { y: '#ffd21f' }, 'ico'),
    xp: B.sprite(['.gggg.', 'gGGGGg', 'gGwGGg', 'gGGGGg', '.gggg.'], { g: '#2f9a2f', G: '#7dff5a', w: '#fff' }, 'ico'),
    chest: B.sprite(['.bbbbbbbbbb.', 'bpppppppppppb'.slice(0, 12), 'bppppppppppb', 'bbbbbyybbbbb', 'bppppyyppppb', 'bppppppppppb', 'bppppppppppb', 'bbbbbbbbbbbb'], { b: '#5d4020', p: '#b88e4f', y: '#ffd21f' }, 'ico chest'),
    lock: B.sprite(['..kkk..', '.k...k.', '.k...k.', 'yyyyyyy', 'yyykyyy', 'yyykyyy', 'yyyyyyy'], { k: '#666', y: '#ffd21f' }, 'ico'),
    clock: B.sprite(['..www..', '.wkkkw.', 'wkkwkkw', 'wkkwwkw', 'wkkkkkw', '.wkkkw.', '..www..'], { w: '#fff', k: '#2fa8ff' }, 'ico'),
    sound: B.sprite(['...k...', '..kk.k.', 'kkkk..k', 'kkkk..k', 'kkkk..k', '..kk.k.', '...k...'], { k: 'currentColor' }, 'ico')
  };
}
