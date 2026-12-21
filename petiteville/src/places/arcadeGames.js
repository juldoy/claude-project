/* Jeux de l'arcade (1/2) : Course de bolides, Danse rythmée, Souris gloutonne. Moteur dans arcade.js. */

/* rectangle arrondi plein */
export function arcRR(g, x, y, w, h, r, col) {
  g.fillStyle = col;
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.fill();
}
export function arcText(g, txt, x, y, size, col, align = 'center') {
  g.fillStyle = col;
  g.font = 'bold ' + size + 'px sans-serif';
  g.textAlign = align;
  g.fillText(txt, x, y);
  g.textAlign = 'left';
}

/* ---------- COURSE DE BOLIDES : glisser le doigt (ou ← →) pour éviter les autos ---------- */
const RC_L = 50,
  RC_R = 310,
  RC_Y = 440;
function rcCar(g, x, y, col, me) {
  arcRR(g, x - 17, y - 30, 34, 60, 8, col);
  arcRR(g, x - 13, y - 18, 26, 14, 4, '#b3e5fc');
  arcRR(g, x - 13, y + 10, 26, 10, 3, 'rgba(0,0,0,0.35)');
  g.fillStyle = '#212121';
  for (const [a, b] of [
    [-20, -22],
    [16, -22],
    [-20, 12],
    [16, 12],
  ])
    g.fillRect(x + a, y + b, 4, 12);
  if (me) {
    g.fillStyle = '#fff';
    g.fillRect(x - 3, y - 30, 6, 60);
  }
}
export const ARC_RACER = {
  id: 'racer',
  name: 'Course de bolides',
  col: '#ff4081',
  help: ['Glisse le doigt à gauche ou à droite', 'pour éviter les autos.', 'Ça va de plus en plus vite!'],
  init: () => ({ x: 180, tx: null, sp: 220, d: 0, cars: [], next: 1, score: 0, t: 0, km: 1 }),
  update(s, dt, A) {
    s.t += dt;
    s.sp = Math.min(560, s.sp + dt * 7);
    s.d += s.sp * dt;
    s.score = Math.floor(s.d / 10);
    if (s.score >= s.km * 100) {
      s.km++;
      A.sfx(880, 0.06);
    }
    const k = (A.keys.ArrowLeft || A.keys.KeyA ? -1 : 0) + (A.keys.ArrowRight || A.keys.KeyD ? 1 : 0);
    if (k) {
      s.x += k * 280 * dt;
      s.tx = null;
    } else if (s.tx != null) s.x += (s.tx - s.x) * Math.min(1, dt * 12);
    s.x = Math.max(RC_L + 20, Math.min(RC_R - 20, s.x));
    s.next -= dt;
    if (s.next <= 0) {
      s.next = Math.max(0.35, 1.1 - s.sp / 900) * (0.7 + Math.random() * 0.6);
      const lane = Math.floor(Math.random() * 4);
      s.cars.push({
        x: RC_L + 32 + lane * 65 + (Math.random() - 0.5) * 24,
        w: (Math.random() - 0.5) * 30,
        y: -40,
        v: 80 + Math.random() * 90,
        c: ['#ffeb3b', '#29b6f6', '#66bb6a', '#ab47bc', '#ff9800', '#eceff1'][Math.floor(Math.random() * 6)],
      });
    }
    for (const c of s.cars) {
      c.y += (s.sp - c.v) * dt;
      c.x = Math.max(RC_L + 20, Math.min(RC_R - 20, c.x + c.w * dt));
      if (Math.abs(c.x - s.x) < 30 && Math.abs(c.y - RC_Y) < 54) {
        A.hiss(0.5, 600, 0.12);
        A.sfx(110, 0.4, 'sawtooth', 0.08);
        return A.over(s.score, 'Accident à ' + Math.round(s.sp / 4) + ' km/h!');
      }
    }
    s.cars = s.cars.filter(c => c.y < 600);
  },
  draw(g, s) {
    const off = s.d % 60;
    g.fillStyle = '#2e7d32';
    g.fillRect(0, 0, 360, 540);
    g.fillStyle = '#388e3c';
    for (let y = -60 + off; y < 540; y += 60) {
      g.fillRect(0, y, RC_L - 8, 30);
      g.fillRect(RC_R + 8, y, 360 - RC_R, 30);
    }
    g.fillStyle = '#455a64';
    g.fillRect(RC_L - 8, 0, RC_R - RC_L + 16, 540);
    for (let y = -60 + off; y < 540; y += 60) {
      g.fillStyle = '#e53935';
      g.fillRect(RC_L - 8, y, 6, 30);
      g.fillRect(RC_R + 2, y, 6, 30);
      g.fillStyle = '#fff';
      g.fillRect(RC_L - 8, y + 30, 6, 30);
      g.fillRect(RC_R + 2, y + 30, 6, 30);
      for (let l = 1; l < 4; l++) g.fillRect(RC_L + l * 65 - 2, y, 4, 28);
    }
    for (const c of s.cars) rcCar(g, c.x, c.y, c.c);
    rcCar(g, s.x, RC_Y, '#e53935', true);
    arcText(g, Math.round(s.sp / 4) + ' km/h', 350, 528, 16, '#fff', 'right');
  },
  down: (s, x) => (s.tx = x),
  move: (s, x) => s.tx != null && (s.tx = x),
  up: s => (s.tx = null),
};

/* ---------- DANSE RYTHMÉE : toucher la colonne quand la flèche arrive sur la ligne ---------- */
const DN_BPM = 120,
  DN_HIT = 440,
  DN_SPD = 300,
  DN_COL = ['#e91e63', '#00e5ff', '#76ff03', '#ffeb3b'],
  DN_NOTE = [523, 587, 659, 784],
  DN_ROT = [Math.PI / 2, 0, Math.PI, -Math.PI / 2];
function dnArrow(g, x, y, k, col, hollow) {
  g.save();
  g.translate(x, y);
  g.rotate(DN_ROT[k]);
  g.beginPath();
  g.moveTo(0, 24);
  g.lineTo(24, 0);
  g.lineTo(10, 0);
  g.lineTo(10, -22);
  g.lineTo(-10, -22);
  g.lineTo(-10, 0);
  g.lineTo(-24, 0);
  g.closePath();
  if (hollow) {
    g.strokeStyle = col;
    g.lineWidth = 3;
    g.stroke();
  } else {
    g.fillStyle = col;
    g.fill();
    g.strokeStyle = '#fff';
    g.lineWidth = 2;
    g.stroke();
  }
  g.restore();
}
function dnJudge(s, k, A) {
  s.flash[k] = 0.15;
  let best = null;
  for (const n of s.notes)
    if (!n.done && n.k === k && Math.abs(n.t - s.t) < 0.16 && (!best || Math.abs(n.t - s.t) < Math.abs(best.t - s.t)))
      best = n;
  if (!best) {
    s.combo = 0;
    s.jd = ['Raté', '#90a4ae', 0.6];
    return;
  }
  best.done = true;
  const e = Math.abs(best.t - s.t),
    perfect = e < 0.06;
  s.combo++;
  s.maxc = Math.max(s.maxc, s.combo);
  s.score += Math.round((perfect ? 100 : 50) * (1 + Math.min(s.combo, 40) / 10));
  s.jd = perfect ? ['PARFAIT!', '#ffeb3b', 0.6] : ['Bien', '#76ff03', 0.6];
  A.sfx(DN_NOTE[k] * (perfect ? 1 : 0.5), 0.18, 'triangle', 0.09);
}
export const ARC_DANCE = {
  id: 'dance',
  name: 'Danse rythmée',
  col: '#00e5ff',
  help: ['Touche la bonne colonne quand', 'la flèche arrive sur la ligne.', 'Clavier : ← ↓ ↑ →'],
  init() {
    const notes = [],
      b = 60 / DN_BPM;
    for (let i = 8; i < 136; i++) {
      const phase = Math.floor(i / 32);
      if (i % 2 && Math.random() > 0.25 + phase * 0.2) continue;
      notes.push({ t: 2 + i * (b / 2), k: Math.floor(Math.random() * 4), done: false });
    }
    return {
      t: 0,
      notes,
      beat: -1,
      score: 0,
      combo: 0,
      maxc: 0,
      flash: [0, 0, 0, 0],
      jd: null,
      end: notes.at(-1).t + 2,
    };
  },
  update(s, dt, A) {
    s.t += dt;
    const bi = Math.floor(((s.t - 2) * DN_BPM) / 60);
    if (bi > s.beat && s.t < s.end - 1.5) {
      s.beat = bi;
      A.sfx(bi % 2 ? 98 : 65, 0.12, 'square', 0.07);
      A.hiss(0.04, 7000, 0.03);
    }
    for (const n of s.notes)
      if (!n.done && s.t - n.t > 0.16) {
        n.done = true;
        s.combo = 0;
        s.jd = ['Manqué', '#ef5350', 0.6];
      }
    for (let k = 0; k < 4; k++) s.flash[k] = Math.max(0, s.flash[k] - dt);
    if (s.jd) s.jd[2] -= dt;
    if (s.t > s.end) A.over(s.score, 'Combo maximum : ' + s.maxc);
  },
  draw(g, s) {
    const gr = g.createLinearGradient(0, 0, 0, 540);
    gr.addColorStop(0, '#1a0033');
    gr.addColorStop(1, '#4a148c');
    g.fillStyle = gr;
    g.fillRect(0, 0, 360, 540);
    for (let k = 0; k < 6; k++) {
      g.fillStyle = `hsla(${(k * 60 + s.t * 90) % 360},90%,60%,0.10)`;
      g.beginPath();
      g.arc(60 + k * 50, 80 + Math.sin(s.t * 2 + k) * 30, 50, 0, 7);
      g.fill();
    }
    for (let k = 0; k < 4; k++) {
      g.fillStyle = s.flash[k] > 0 ? 'rgba(255,255,255,0.18)' : 'rgba(255,255,255,0.05)';
      g.fillRect(22 + k * 80, 0, 76, 540);
      dnArrow(g, 60 + k * 80, DN_HIT, k, DN_COL[k], true);
    }
    for (const n of s.notes) {
      if (n.done) continue;
      const y = DN_HIT - (n.t - s.t) * DN_SPD;
      if (y > -30 && y < 560) dnArrow(g, 60 + n.k * 80, y, n.k, DN_COL[n.k], false);
    }
    if (s.jd && s.jd[2] > 0) arcText(g, s.jd[0], 180, 380, 26, s.jd[1]);
    if (s.combo > 2) arcText(g, 'Combo ×' + s.combo, 180, 510, 18, '#fff');
  },
  down: (s, x, y, id, A) => dnJudge(s, Math.max(0, Math.min(3, Math.floor((x - 20) / 80))), A),
  key(s, code, on, A) {
    const k = { ArrowLeft: 0, KeyD: 0, ArrowDown: 1, KeyF: 1, ArrowUp: 2, KeyJ: 2, ArrowRight: 3, KeyK: 3 }[code];
    if (on && k != null) dnJudge(s, k, A);
  },
};

/* ---------- SOURIS GLOUTONNE : labyrinthe, glisser pour tourner, manger le fromage, fuir les chats ---------- */
const MZ_MAP = [
  '###############',
  '#o.....#.....o#',
  '#.###.###.###.#',
  '#.............#',
  '#.#.###-###.#.#',
  '#.#.#ccccc#.#.#',
  '#...#######...#',
  '###.#.....#.###',
  '#.....###.....#',
  '#.###.###.###.#',
  '#.............#',
  '#.##.#####.##.#',
  '#o.#...#...#.o#',
  '##.#.#.#.#.#.##',
  '#....#...#....#',
  '#.##...#...##.#',
  '#.............#',
  '###############',
];
const MZ_T = 24,
  MZ_Y = 50,
  MZ_DIRS = [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ];
function mzOpen(s, c, r, cat) {
  const ch = (s.grid[r] || '')[c];
  if (ch === undefined || ch === '#') return false;
  return cat || (ch !== 'c' && ch !== '-');
}
function mzReset(s) {
  s.m = { c: 7, r: 10, d: [0, 0], w: [-1, 0], p: 0 };
  s.cats = [
    { c: 6, r: 5, col: '#ff9800' },
    { c: 7, r: 5, col: '#424242' },
    { c: 8, r: 5, col: '#eceff1' },
  ].map((o, k) => ({ ...o, d: [0, 0], p: 0, home: 1 + k * 2.5, scared: 0 }));
  s.pow = 0;
}
function mzStep(s, e, dt, sp, cat, choose) {
  e.p += sp * dt;
  let guard = 0;
  while (guard++ < 3) {
    if (e.p < 1 && (e.d[0] || e.d[1])) return;
    if (e.d[0] || e.d[1]) {
      e.c += e.d[0];
      e.r += e.d[1];
      e.p -= 1;
      if (e.c < 0) e.c = 14;
      if (e.c > 14) e.c = 0;
      if (!cat) mzEat(s, e);
    }
    const nd = choose(e);
    if (nd && mzOpen(s, e.c + nd[0], e.r + nd[1], cat)) e.d = nd;
    else if (!mzOpen(s, e.c + e.d[0], e.r + e.d[1], cat)) {
      e.d = [0, 0];
      e.p = 0;
      return;
    }
    if (!e.d[0] && !e.d[1]) {
      e.p = 0;
      return;
    }
  }
}
function mzEat(s, e) {
  const k = e.r + ',' + e.c;
  if (!s.food.has(k)) return;
  const big = s.food.get(k);
  s.food.delete(k);
  s.score += big ? 50 : 10;
  if (big) {
    s.pow = 7;
    s.cats.forEach(c => (c.scared = 1));
    s.A.sfx(330, 0.3, 'triangle', 0.08);
  } else if (s.bite++ % 2 === 0) s.A.sfx(740, 0.04, 'square', 0.03);
}
function mzFill(s) {
  s.food = new Map();
  s.grid.forEach((row, r) =>
    [...row].forEach((ch, c) => (ch === '.' || ch === 'o') && s.food.set(r + ',' + c, ch === 'o')),
  );
  s.food.delete('10,7');
}
function mzPos(e) {
  return [e.c + e.d[0] * e.p, e.r + e.d[1] * e.p];
}
export const ARC_MAZE = {
  id: 'maze',
  name: 'Souris gloutonne',
  col: '#ffeb3b',
  help: [
    'Glisse le doigt pour tourner.',
    'Mange tout le fromage, évite les chats.',
    'La meule de fromage fait fuir les chats!',
  ],
  init(A) {
    const s = { grid: MZ_MAP, score: 0, lives: 3, lvl: 1, t: 0, bite: 0, sw: null, A, dead: 0 };
    mzFill(s);
    mzReset(s);
    return s;
  },
  update(s, dt, A) {
    s.A = A;
    s.t += dt;
    if (s.dead > 0) {
      s.dead -= dt;
      if (s.dead <= 0) {
        if (s.lives <= 0) return A.over(s.score, 'Niveau ' + s.lvl);
        mzReset(s);
      }
      return;
    }
    const kd = A.keys;
    if (kd.ArrowLeft || kd.KeyA) s.m.w = [-1, 0];
    if (kd.ArrowRight || kd.KeyD) s.m.w = [1, 0];
    if (kd.ArrowUp || kd.KeyW) s.m.w = [0, -1];
    if (kd.ArrowDown || kd.KeyS) s.m.w = [0, 1];
    const m = s.m,
      spd = 1 + (s.lvl - 1) * 0.08;
    /* demi-tour immédiat */
    if (m.w[0] === -m.d[0] && m.w[1] === -m.d[1] && (m.d[0] || m.d[1])) {
      m.c += m.d[0];
      m.r += m.d[1];
      m.d = m.w;
      m.p = 1 - m.p;
    }
    if (!m.d[0] && !m.d[1] && mzOpen(s, m.c + m.w[0], m.r + m.w[1])) m.d = m.w;
    mzStep(s, m, dt, 5 * spd, false, e => e.w);
    s.pow = Math.max(0, s.pow - dt);
    for (const c of s.cats) {
      if (c.home > 0) {
        c.home -= dt;
        c.bob = Math.sin(s.t * 6 + c.c) * 3;
        continue;
      }
      if (!s.pow) c.scared = 0;
      const target = c.scared
        ? [Math.random() * 15, Math.random() * 18]
        : c.col === '#eceff1'
          ? [m.c + m.d[0] * 4, m.r + m.d[1] * 4]
          : [m.c, m.r];
      const inHouse = s.grid[c.r][c.c] === 'c' || s.grid[c.r][c.c] === '-';
      mzStep(s, c, dt, (c.scared ? 2.6 : 4.3) * spd, true, e => {
        const goal = inHouse ? [7, 3] : target;
        let best = null,
          bd = 1e9;
        for (const d of MZ_DIRS) {
          if (d[0] === -e.d[0] && d[1] === -e.d[1] && (e.d[0] || e.d[1])) continue;
          const nc = e.c + d[0],
            nr = e.r + d[1];
          if (!mzOpen(s, nc, nr, true)) continue;
          if (!inHouse && (s.grid[nr][nc] === '-' || s.grid[nr][nc] === 'c')) continue;
          const dd = (nc - goal[0]) ** 2 + (nr - goal[1]) ** 2 + (c.col === '#424242' ? Math.random() * 6 : 0);
          if (dd < bd) {
            bd = dd;
            best = d;
          }
        }
        return best || [-e.d[0], -e.d[1]];
      });
      const [a, b] = mzPos(c),
        [x, y] = mzPos(m);
      if (Math.hypot(a - x, b - y) < 0.6) {
        if (c.scared) {
          s.score += 200;
          Object.assign(c, { c: 7, r: 5, d: [0, 0], p: 0, home: 3, scared: 0 });
          A.sfx(990, 0.15, 'square', 0.06);
          A.sfx(1320, 0.15, 'square', 0.06, 0.1);
        } else {
          s.lives--;
          s.dead = 1.5;
          for (let j = 0; j < 5; j++) A.sfx(600 - j * 90, 0.12, 'square', 0.05, j * 0.11);
          return;
        }
      }
    }
    if (!s.food.size) {
      s.lvl++;
      s.score += 500;
      mzFill(s);
      mzReset(s);
      A.sfx(1046, 0.3, 'triangle', 0.08);
    }
  },
  draw(g, s) {
    g.fillStyle = '#0d0221';
    g.fillRect(0, 0, 360, 540);
    s.grid.forEach((row, r) =>
      [...row].forEach((ch, c) => {
        const x = c * MZ_T,
          y = MZ_Y + r * MZ_T;
        if (ch === '#') {
          arcRR(g, x + 1, y + 1, MZ_T - 2, MZ_T - 2, 5, '#5e35b1');
          arcRR(g, x + 5, y + 5, MZ_T - 10, MZ_T - 10, 3, '#7e57c2');
        } else if (ch === '-') {
          g.fillStyle = '#f48fb1';
          g.fillRect(x, y + 10, MZ_T, 4);
        }
      }),
    );
    for (const [k, big] of s.food) {
      const [r, c] = k.split(',').map(Number),
        x = c * MZ_T + 12,
        y = MZ_Y + r * MZ_T + 12;
      g.fillStyle = '#ffd54f';
      if (big) {
        g.beginPath();
        g.moveTo(x - 8, y + 6);
        g.lineTo(x + 8, y + 6);
        g.lineTo(x + 8, y - 6);
        g.closePath();
        g.fill();
        g.fillStyle = '#ffb300';
        g.beginPath();
        g.arc(x + 3, y + 2, 2, 0, 7);
        g.fill();
      } else g.fillRect(x - 2.5, y - 2.5, 5, 5);
    }
    /* souris */
    const [mx, my] = mzPos(s.m),
      px = mx * MZ_T + 12,
      py = MZ_Y + my * MZ_T + 12,
      ang = Math.atan2(s.m.w[1], s.m.w[0]);
    g.save();
    g.translate(px, py);
    g.rotate(ang);
    if (s.dead > 0) g.scale(s.dead / 1.5, s.dead / 1.5);
    g.strokeStyle = '#f8bbd0';
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(-8, 0);
    g.quadraticCurveTo(-14, Math.sin(s.t * 12) * 5, -18, 0);
    g.stroke();
    g.fillStyle = '#b0bec5';
    g.beginPath();
    g.ellipse(0, 0, 10, 8, 0, 0, 7);
    g.fill();
    g.fillStyle = '#f48fb1';
    for (const e of [-1, 1]) {
      g.beginPath();
      g.arc(2, e * 7, 4, 0, 7);
      g.fill();
    }
    g.fillStyle = '#212121';
    g.beginPath();
    g.arc(10, 0, 2, 0, 7);
    g.arc(5, -3, 1.4, 0, 7);
    g.arc(5, 3, 1.4, 0, 7);
    g.fill();
    g.restore();
    /* chats */
    for (const c of s.cats) {
      const [a, b] = mzPos(c),
        x = a * MZ_T + 12,
        y = MZ_Y + b * MZ_T + 12 + (c.home > 0 ? c.bob || 0 : 0),
        blink = c.scared && s.pow < 2 && Math.sin(s.t * 20) > 0;
      const col = c.scared ? (blink ? '#fff' : '#4fc3f7') : c.col;
      g.fillStyle = col;
      g.beginPath();
      g.arc(x, y + 1, 10, 0, 7);
      g.fill();
      for (const e of [-1, 1]) {
        g.beginPath();
        g.moveTo(x + e * 10, y - 1);
        g.lineTo(x + e * 8, y - 13);
        g.lineTo(x + e * 2, y - 7);
        g.fill();
      }
      g.fillStyle = c.scared ? '#0d47a1' : '#76ff03';
      g.fillRect(x - 6, y - 2, 4, 4);
      g.fillRect(x + 2, y - 2, 4, 4);
      g.strokeStyle = c.col === '#424242' && !c.scared ? '#9e9e9e' : '#424242';
      g.lineWidth = 1;
      g.beginPath();
      for (const e of [-1, 1]) {
        g.moveTo(x + e * 3, y + 5);
        g.lineTo(x + e * 13, y + 3);
      }
      g.stroke();
    }
    arcText(g, 'Niveau ' + s.lvl, 8, 34, 16, '#fff', 'left');
    for (let k = 0; k < s.lives; k++) {
      g.fillStyle = '#b0bec5';
      g.beginPath();
      g.arc(340 - k * 24, 28, 8, 0, 7);
      g.fill();
    }
    arcText(g, 'Glisse le doigt pour changer de direction', 180, 530, 13, '#b39ddb');
  },
  down(s, x, y) {
    s.sw = [x, y];
  },
  move(s, x, y) {
    if (!s.sw) return;
    const dx = x - s.sw[0],
      dy = y - s.sw[1];
    if (Math.hypot(dx, dy) < 16) return;
    s.m.w = Math.abs(dx) > Math.abs(dy) ? [Math.sign(dx), 0] : [0, Math.sign(dy)];
    s.sw = [x, y];
  },
  up(s) {
    s.sw = null;
  },
};
