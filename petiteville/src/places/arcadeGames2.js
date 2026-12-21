/* Jeux de l'arcade (2/2) : Tir au panier, Robot-combat, Hockey sur coussin d'air. Moteur dans arcade.js. */
import { arcRR, arcText } from './arcadeGames.js';

/* ---------- TIR AU PANIER : glisser vers le haut pour lancer (direction + force), 45 s ---------- */
const HP_BX = 180,
  HP_BY = 470,
  HP_RY = 150,
  HP_DUR = 0.75;
function hpHoopX(s) {
  return s.score < 10 ? HP_BX : HP_BX + Math.sin(s.t * (1 + s.score / 40)) * 95;
}
function hpBall(g, x, y, r, rot) {
  g.fillStyle = '#ff7043';
  g.beginPath();
  g.arc(x, y, r, 0, 7);
  g.fill();
  g.strokeStyle = '#3e2723';
  g.lineWidth = Math.max(1, r / 12);
  g.beginPath();
  g.arc(x, y, r, 0, 7);
  g.moveTo(x - r, y);
  g.lineTo(x + r, y);
  g.moveTo(x + Math.sin(rot) * r, y - Math.cos(rot) * r);
  g.lineTo(x - Math.sin(rot) * r, y + Math.cos(rot) * r);
  g.stroke();
}
export const ARC_HOOPS = {
  id: 'hoops',
  name: 'Tir au panier',
  col: '#ff9100',
  help: ['Glisse le doigt vers le haut pour lancer.', 'Le panier bouge après 10 points.', '45 secondes!'],
  init: () => ({ t: 0, left: 45, score: 0, ball: null, sw: null, streak: 0, msg: null }),
  update(s, dt, A) {
    s.t += dt;
    s.left -= dt;
    if (s.msg) s.msg[2] -= dt;
    const b = s.ball;
    if (b) {
      b.u += dt / HP_DUR;
      if (b.u >= 1 && !b.res) {
        const hx = hpHoopX(s),
          e = Math.abs(b.tx - hx),
          ok = (b.p > 0.28 && b.p < 0.56 && e < 24) || (b.p >= 0.56 && b.p < 0.75 && e < 14);
        b.res = ok ? 'in' : 'out';
        b.hx = hx;
        if (ok) {
          s.streak++;
          const pts = (e < 9 ? 3 : 2) + (s.streak >= 3 ? 1 : 0);
          s.score += pts;
          s.msg = [
            e < 9 ? 'Parfait! +' + pts : b.p >= 0.56 ? 'Par la planche! +' + pts : 'Panier! +' + pts,
            '#76ff03',
            0.9,
          ];
          if (s.streak === 3) s.msg = ['EN FEU! +' + pts, '#ff9100', 1.2];
          A.hiss(0.25, 3000, 0.06);
          A.sfx(784, 0.1, 'triangle', 0.07);
        } else {
          s.streak = 0;
          s.msg = [b.p <= 0.28 ? 'Trop court!' : b.p >= 0.56 ? 'Trop fort!' : 'À côté!', '#ef5350', 0.8];
          A.sfx(150, 0.15, 'square', 0.06);
        }
      }
      if (b.u > 1.6) s.ball = null;
    }
    if (s.left <= 0) A.over(s.score, s.score + ' points en 45 secondes');
  },
  draw(g, s) {
    const gr = g.createLinearGradient(0, 0, 0, 540);
    gr.addColorStop(0, '#263238');
    gr.addColorStop(1, '#37474f');
    g.fillStyle = gr;
    g.fillRect(0, 0, 360, 540);
    g.fillStyle = '#c69c6d';
    g.beginPath();
    g.moveTo(0, 540);
    g.lineTo(60, 260);
    g.lineTo(300, 260);
    g.lineTo(360, 540);
    g.fill();
    g.strokeStyle = '#fff';
    g.lineWidth = 2;
    g.beginPath();
    g.ellipse(180, 420, 120, 40, 0, Math.PI, 0);
    g.stroke();
    const hx = hpHoopX(s),
      b = s.ball,
      behind = b && b.u > 0.55;
    /* planche */
    arcRR(g, hx - 70, HP_RY - 80, 140, 92, 4, '#eceff1');
    g.strokeStyle = '#e53935';
    g.lineWidth = 3;
    g.strokeRect(hx - 26, HP_RY - 40, 52, 36);
    const hoop = () => {
      g.strokeStyle = '#ff5722';
      g.lineWidth = 4;
      g.beginPath();
      g.ellipse(hx, HP_RY, 28, 8, 0, 0, 7);
      g.stroke();
      g.strokeStyle = 'rgba(255,255,255,0.8)';
      g.lineWidth = 1.5;
      g.beginPath();
      for (let k = -3; k <= 3; k++) {
        g.moveTo(hx + k * 8, HP_RY + 4);
        g.lineTo(hx + k * 5, HP_RY + 34);
      }
      g.stroke();
    };
    if (!behind) hoop();
    if (b) {
      let x, y, r;
      if (b.u <= 1) {
        const endY = HP_RY - 8 - (b.p - 0.42) * 120;
        x = b.sx + (b.tx - b.sx) * b.u;
        y = HP_BY + (endY - HP_BY) * b.u - Math.sin(Math.PI * b.u) * 170 * Math.min(1.4, b.p / 0.42);
        r = 30 - 16 * b.u;
      } else {
        const v = b.u - 1;
        r = 14;
        if (b.res === 'in') {
          x = b.hx;
          y = HP_RY + v * 260;
        } else {
          x = b.tx + (b.tx < b.hx ? -1 : 1) * v * 120;
          y = HP_RY - 8 - Math.sin(Math.min(1, v * 3) * Math.PI) * 40 + v * v * 500;
        }
      }
      hpBall(g, x, y, r, b.u * 12);
    }
    if (behind) hoop();
    if (!b) hpBall(g, HP_BX, HP_BY, 30, 0);
    if (s.msg && s.msg[2] > 0) arcText(g, s.msg[0], 180, 300, 24, s.msg[1]);
    g.fillStyle = 'rgba(0,0,0,0.4)';
    g.fillRect(20, 20, 320, 12);
    g.fillStyle = s.left < 10 ? '#ef5350' : '#76ff03';
    g.fillRect(20, 20, (320 * Math.max(0, s.left)) / 45, 12);
    arcText(g, Math.ceil(Math.max(0, s.left)) + ' s', 180, 52, 16, '#fff');
  },
  down(s, x, y) {
    if (!s.ball) s.sw = [x, y];
  },
  up(s, x, y) {
    if (!s.sw || s.ball) return (s.sw = null);
    const dx = x - s.sw[0],
      dy = y - s.sw[1];
    s.sw = null;
    if (dy > -30) return;
    s.ball = { sx: HP_BX, tx: HP_BX + dx * 0.9, p: -dy / 540, u: 0, res: null };
  },
  key(s, code, on) {
    if (on && code === 'Space' && !s.ball) s.ball = { sx: HP_BX, tx: HP_BX, p: 0.42, u: 0, res: null };
  },
};

/* ---------- ROBOT-COMBAT : ◀ ▶ bouger, FRAPPER, BLOQUER ; 2 manches gagnantes ---------- */
const RB_FLOOR = 400,
  RB_BTN = [
    ['◀', 10, 'l'],
    ['▶', 95, 'r'],
    ['BLOQUER', 185, 'b'],
    ['FRAPPER', 270, 'p'],
  ];
function rbNew(x, face, col) {
  return { x, face, col, hp: 100, st: 'idle', t: 0, cd: 0, hit: 0 };
}
function rbRound(s) {
  s.me = rbNew(110, 1, '#29b6f6');
  s.cpu = rbNew(250, -1, '#ef5350');
  s.rt = 45;
  s.pause = 1.5;
  s.ai = 0;
}
function rbPunch(s, a, b, A) {
  if (a.cd > 0 || a.st === 'hit') return;
  a.st = 'punch';
  a.t = 0;
  a.cd = 0.55;
  a.done = false;
  A.sfx(220, 0.06, 'square', 0.04);
  a.tgt = b;
}
function rbUpdate(s, r, dt, A) {
  r.cd = Math.max(0, r.cd - dt);
  r.hit = Math.max(0, r.hit - dt);
  r.t += dt;
  if (r.st === 'punch') {
    if (!r.done && r.t > 0.15) {
      r.done = true;
      const o = r.tgt;
      if (Math.abs(o.x - r.x) < 82) {
        const blk = o.st === 'block';
        const dmg = blk ? 3 : 12;
        o.hp = Math.max(0, o.hp - dmg);
        o.x += r.face * (blk ? 8 : 28);
        if (r === s.me) s.score += dmg * 10;
        if (!blk) {
          o.st = 'hit';
          o.t = 0;
          o.hit = 0.3;
          A.hiss(0.12, 900, 0.1);
          A.sfx(90, 0.15, 'sawtooth', 0.07);
        } else A.sfx(1200, 0.05, 'square', 0.04);
      }
    }
    if (r.t > 0.35) r.st = 'idle';
  } else if (r.st === 'hit' && r.t > 0.3) r.st = 'idle';
  r.x = Math.max(30, Math.min(330, r.x));
}
function rbDraw(g, r, t) {
  const f = r.face,
    x = r.x,
    y = RB_FLOOR,
    bob = r.st === 'idle' ? Math.sin(t * 6) * 2 : 0;
  const body = r.hit > 0 ? '#ff8a80' : r.col;
  g.fillStyle = '#37474f';
  g.fillRect(x - 18, y - 40, 12, 40);
  g.fillRect(x + 6, y - 40, 12, 40);
  arcRR(g, x - 26, y - 100 + bob, 52, 62, 8, body);
  arcRR(g, x - 18, y - 132 + bob, 36, 30, 6, '#90a4ae');
  g.fillStyle = r.hp > 0 ? '#ffeb3b' : '#424242';
  g.fillRect(x + f * 4 - 4, y - 122 + bob, 10, 6);
  g.fillStyle = '#37474f';
  g.fillRect(x - 2, y - 146 + bob, 4, 14);
  /* bras avant : tendu en frappant, levé en bloquant */
  const ext = r.st === 'punch' ? Math.sin(Math.min(1, r.t / 0.3) * Math.PI) * 46 : 0;
  g.fillStyle = '#546e7a';
  if (r.st === 'block') {
    g.fillRect(x + f * 22 - 6, y - 128 + bob, 12, 46);
    arcRR(g, x + f * 22 - 10, y - 136 + bob, 20, 18, 5, '#263238');
  } else {
    const ax = x + f * 20,
      len = 24 + ext;
    g.fillRect(f > 0 ? ax : ax - len, y - 88 + bob, len, 12);
    arcRR(g, ax + f * len - 10, y - 92 + bob, 20, 20, 6, '#263238');
  }
}
export const ARC_ROBOTS = {
  id: 'robots',
  name: 'Robot-combat',
  col: '#76ff03',
  help: ['◀ ▶ pour bouger, FRAPPER pour cogner,', 'BLOQUER pour te protéger.', 'Gagne 2 manches! (clavier : ← → F B)'],
  init() {
    const s = { t: 0, score: 0, win: 0, lose: 0, round: 1, held: {}, msg: '' };
    rbRound(s);
    return s;
  },
  update(s, dt, A) {
    s.t += dt;
    if (s.pause > 0) {
      s.pause -= dt;
      return;
    }
    const me = s.me,
      cpu = s.cpu,
      kd = A.keys,
      held = k => Object.values(s.held).includes(k);
    const L = held('l') || kd.ArrowLeft || kd.KeyA,
      R = held('r') || kd.ArrowRight || kd.KeyD,
      blk = held('b') || kd.KeyB || kd.ShiftLeft || kd.ArrowDown;
    if (me.st !== 'punch' && me.st !== 'hit') {
      me.st = blk ? 'block' : 'idle';
      if (!blk) me.x += ((R ? 1 : 0) - (L ? 1 : 0)) * 130 * dt;
    }
    if (me.x > cpu.x - 50) me.x = cpu.x - 50;
    /* IA : s'approche, frappe, bloque parfois (plus agressive à chaque manche) */
    s.ai -= dt;
    const d = cpu.x - me.x,
      lvl = s.round;
    if (cpu.st !== 'punch' && cpu.st !== 'hit') {
      if (me.st === 'punch' && d < 90 && cpu.st !== 'block' && Math.random() < 0.02 + lvl * 0.012) {
        cpu.st = 'block';
        cpu.t = 0;
      }
      if (cpu.st === 'block' && cpu.t > 0.6) cpu.st = 'idle';
      if (s.ai <= 0 && cpu.st === 'idle') {
        s.ai = 0.45 - lvl * 0.06;
        if (d > 75) cpu.mv = -1;
        else if (Math.random() < 0.4 + lvl * 0.08) rbPunch(s, cpu, me, A);
        else if (Math.random() < 0.3) cpu.mv = 1;
        else cpu.mv = 0;
      }
      if (cpu.st === 'idle') cpu.x += (cpu.mv || 0) * 110 * dt;
    }
    if (cpu.x < me.x + 50) cpu.x = me.x + 50;
    rbUpdate(s, me, dt, A);
    rbUpdate(s, cpu, dt, A);
    s.rt -= dt;
    if (me.hp <= 0 || cpu.hp <= 0 || s.rt <= 0) {
      const iWin = me.hp > cpu.hp;
      if (iWin) {
        s.win++;
        s.score += 500;
      } else s.lose++;
      s.msg = iWin ? 'Manche gagnée!' : 'Manche perdue…';
      A.sfx(iWin ? 880 : 200, 0.3, 'triangle', 0.08);
      if (s.win >= 2 || s.lose >= 2)
        return A.over(
          s.score,
          s.win >= 2 ? 'Victoire ' + s.win + ' à ' + s.lose + '!' : 'Défaite ' + s.win + ' à ' + s.lose,
        );
      s.round++;
      rbRound(s);
      s.pause = 2;
    }
  },
  draw(g, s) {
    const gr = g.createLinearGradient(0, 0, 0, RB_FLOOR);
    gr.addColorStop(0, '#1a237e');
    gr.addColorStop(1, '#4527a0');
    g.fillStyle = gr;
    g.fillRect(0, 0, 360, 540);
    for (let k = 0; k < 40; k++) {
      g.fillStyle = ['#7986cb', '#9575cd', '#4fc3f7'][k % 3];
      g.beginPath();
      g.arc(9 + k * 9, 250 + (k % 3) * 9 + Math.sin(s.t * 5 + k) * 2, 5, 0, 7);
      g.fill();
    }
    g.fillStyle = '#616161';
    g.fillRect(0, RB_FLOOR, 360, 140);
    g.fillStyle = '#ffeb3b';
    g.fillRect(0, RB_FLOOR, 360, 4);
    rbDraw(g, s.me, s.t);
    rbDraw(g, s.cpu, s.t);
    for (const [r, x] of [
      [s.me, 12],
      [s.cpu, 192],
    ]) {
      g.fillStyle = 'rgba(0,0,0,0.5)';
      g.fillRect(x, 14, 156, 14);
      g.fillStyle = r.col;
      g.fillRect(x + 2, 16, 152 * (r.hp / 100), 10);
    }
    arcText(g, 'TOI ' + '●'.repeat(s.win), 14, 46, 14, '#29b6f6', 'left');
    arcText(g, '●'.repeat(s.lose) + ' ROBOTRON', 346, 46, 14, '#ef5350', 'right');
    arcText(g, 'Manche ' + s.round + ' · ' + Math.ceil(Math.max(0, s.rt)), 180, 70, 15, '#fff');
    if (s.pause > 0) arcText(g, s.msg && s.round > 1 && s.pause > 1 ? s.msg : 'COMBAT!', 180, 200, 30, '#ffeb3b');
    for (const [t, x, k] of RB_BTN) {
      const on = Object.values(s.held).includes(k);
      arcRR(g, x, 440, 80, 80, 14, on ? '#ffffff' : k === 'p' ? '#e53935' : k === 'b' ? '#1e88e5' : '#455a64');
      arcText(g, t, x + 40, 486, t.length > 1 ? 14 : 26, on ? '#000' : '#fff');
    }
  },
  down(s, x, y, id, A) {
    if (y < 430) return;
    const b = RB_BTN.find(([, bx]) => x >= bx - 4 && x < bx + 85);
    if (!b) return;
    if (b[2] === 'p') return rbPunch(s, s.me, s.cpu, A);
    s.held[id] = b[2];
  },
  up(s, x, y, id) {
    delete s.held[id];
  },
  key(s, code, on, A) {
    if (on && (code === 'KeyF' || code === 'Space' || code === 'ArrowUp')) rbPunch(s, s.me, s.cpu, A);
  },
};

/* ---------- HOCKEY SUR COUSSIN D'AIR : déplacer son maillet avec le doigt ; premier à 7 ---------- */
const HK = { x0: 20, x1: 340, y0: 40, y1: 520, gw: 55, pr: 14, mr: 24 };
function hkServe(s, toMe) {
  s.p = { x: 180, y: toMe ? 330 : 230, vx: 0, vy: 0 };
  s.wait = 0.8;
}
function hkHit(s, m, A) {
  const p = s.p,
    dx = p.x - m.x,
    dy = p.y - m.y,
    d = Math.hypot(dx, dy),
    min = HK.pr + HK.mr;
  if (d >= min || d === 0) return;
  const nx = dx / d,
    ny = dy / d;
  p.x = m.x + nx * min;
  p.y = m.y + ny * min;
  const rv = (p.vx - m.vx) * nx + (p.vy - m.vy) * ny;
  if (rv < 0) {
    p.vx -= 1.9 * rv * nx;
    p.vy -= 1.9 * rv * ny;
    A.sfx(500, 0.04, 'square', 0.05);
  }
  const sp = Math.hypot(p.vx, p.vy);
  if (sp > 950) {
    p.vx *= 950 / sp;
    p.vy *= 950 / sp;
  }
}
export const ARC_HOCKEY = {
  id: 'hockey',
  name: 'Hockey sur coussin d’air',
  col: '#40c4ff',
  help: ['Déplace ton maillet (en bas) avec le doigt.', 'Compte dans le but d’en haut.', 'Premier à 7 buts!'],
  init() {
    const s = {
      t: 0,
      score: 0,
      me: 0,
      cpu: 0,
      m: { x: 180, y: 460, vx: 0, vy: 0, tx: 180, ty: 460 },
      c: { x: 180, y: 90, vx: 0, vy: 0 },
    };
    hkServe(s, true);
    return s;
  },
  update(s, dt, A) {
    s.t += dt;
    const m = s.m,
      c = s.c,
      p = s.p,
      kd = A.keys;
    const kx = (kd.ArrowRight || kd.KeyD ? 1 : 0) - (kd.ArrowLeft || kd.KeyA ? 1 : 0),
      ky = (kd.ArrowDown || kd.KeyS ? 1 : 0) - (kd.ArrowUp || kd.KeyW ? 1 : 0);
    if (kx || ky) {
      m.tx += kx * 420 * dt;
      m.ty += ky * 420 * dt;
    }
    m.tx = Math.max(HK.x0 + HK.mr, Math.min(HK.x1 - HK.mr, m.tx));
    m.ty = Math.max(290 + HK.mr, Math.min(HK.y1 - HK.mr, m.ty));
    const ox = m.x,
      oy = m.y;
    m.x += (m.tx - m.x) * Math.min(1, dt * 25);
    m.y += (m.ty - m.y) * Math.min(1, dt * 25);
    m.vx = (m.x - ox) / Math.max(dt, 1e-3);
    m.vy = (m.y - oy) / Math.max(dt, 1e-3);
    /* IA : défend devant son but, attaque la rondelle dans sa moitié */
    /* en attaque, vise derrière la rondelle, dans l'axe de ton but */
    const atk = p.y < 270 && p.vy < 200,
      ax = 180 - p.x,
      ay = HK.y1 - p.y,
      al = Math.hypot(ax, ay) || 1,
      gx = atk ? p.x - (ax / al) * 20 : 180 + (p.x - 180) * 0.5,
      gy = atk ? p.y - (ay / al) * 20 : 80;
    const cox = c.x,
      coy = c.y,
      cs = 330 + Math.min(s.me, 6) * 25;
    const ddx = gx - c.x,
      ddy = gy - c.y,
      dd = Math.hypot(ddx, ddy);
    if (dd > 1) {
      const k = Math.min(dd, cs * dt) / dd;
      c.x += ddx * k;
      c.y += ddy * k;
    }
    c.x = Math.max(HK.x0 + HK.mr, Math.min(HK.x1 - HK.mr, c.x));
    c.y = Math.max(HK.y0 + 12, Math.min(250 - HK.mr, c.y));
    c.vx = (c.x - cox) / Math.max(dt, 1e-3);
    c.vy = (c.y - coy) / Math.max(dt, 1e-3);
    if (s.wait > 0) {
      s.wait -= dt;
      return;
    }
    const steps = 3;
    for (let i = 0; i < steps; i++) {
      const h = dt / steps;
      p.x += p.vx * h;
      p.y += p.vy * h;
      if (p.x < HK.x0 + HK.pr || p.x > HK.x1 - HK.pr) {
        p.x = Math.max(HK.x0 + HK.pr, Math.min(HK.x1 - HK.pr, p.x));
        p.vx *= -0.9;
        A.sfx(300, 0.03, 'square', 0.03);
      }
      const inGoal = Math.abs(p.x - 180) < HK.gw;
      if (p.y < HK.y0 + HK.pr || p.y > HK.y1 - HK.pr) {
        if (inGoal && (p.y < HK.y0 - 6 || p.y > HK.y1 + 6)) {
          const mine = p.y < HK.y0;
          if (mine) {
            s.me++;
            s.score += 100;
          } else s.cpu++;
          A.sfx(mine ? 880 : 220, 0.25, 'triangle', 0.08);
          A.sfx(mine ? 1320 : 165, 0.3, 'triangle', 0.08, 0.15);
          if (s.me >= 7 || s.cpu >= 7) {
            if (s.me >= 7) s.score += 500;
            return A.over(s.score, (s.me > s.cpu ? 'Tu gagnes ' : 'Tu perds ') + s.me + ' à ' + s.cpu);
          }
          return hkServe(s, !mine);
        }
        if (!inGoal) {
          p.y = Math.max(HK.y0 + HK.pr, Math.min(HK.y1 - HK.pr, p.y));
          p.vy *= -0.9;
          A.sfx(300, 0.03, 'square', 0.03);
        }
      }
      hkHit(s, m, A);
      hkHit(s, c, A);
      p.x = Math.max(HK.x0 + HK.pr, Math.min(HK.x1 - HK.pr, p.x));
      if (Math.abs(p.x - 180) >= HK.gw) p.y = Math.max(HK.y0 + HK.pr, Math.min(HK.y1 - HK.pr, p.y));
    }
    /* rondelle coincée : petite poussée vers le centre */
    s.slow = Math.hypot(p.vx, p.vy) < 25 ? (s.slow || 0) + dt : 0;
    if (s.slow > 2) {
      p.vx = (180 - p.x) * 1.5;
      p.vy = (280 - p.y) * 1.5;
      s.slow = 0;
    }
    const fr = Math.exp(-0.35 * dt);
    p.vx *= fr;
    p.vy *= fr;
  },
  draw(g, s) {
    g.fillStyle = '#0d47a1';
    g.fillRect(0, 0, 360, 540);
    arcRR(g, HK.x0 - 8, HK.y0 - 8, HK.x1 - HK.x0 + 16, HK.y1 - HK.y0 + 16, 18, '#eceff1');
    arcRR(g, HK.x0, HK.y0, HK.x1 - HK.x0, HK.y1 - HK.y0, 12, '#e3f2fd');
    g.strokeStyle = '#ef5350';
    g.lineWidth = 3;
    g.beginPath();
    g.moveTo(HK.x0, 280);
    g.lineTo(HK.x1, 280);
    g.stroke();
    g.strokeStyle = '#42a5f5';
    g.beginPath();
    g.arc(180, 280, 46, 0, 7);
    g.stroke();
    for (const y of [HK.y0, HK.y1]) {
      g.beginPath();
      g.arc(180, y, HK.gw + 10, y === HK.y0 ? 0 : Math.PI, y === HK.y0 ? Math.PI : 0);
      g.stroke();
      g.fillStyle = '#263238';
      g.fillRect(180 - HK.gw, y - 5, HK.gw * 2, 10);
    }
    const p = s.p;
    g.fillStyle = '#212121';
    g.beginPath();
    g.arc(p.x, p.y, HK.pr, 0, 7);
    g.fill();
    for (const [m, col] of [
      [s.m, '#e53935'],
      [s.c, '#43a047'],
    ]) {
      g.fillStyle = col;
      g.beginPath();
      g.arc(m.x, m.y, HK.mr, 0, 7);
      g.fill();
      g.fillStyle = 'rgba(255,255,255,0.35)';
      g.beginPath();
      g.arc(m.x, m.y, HK.mr * 0.45, 0, 7);
      g.fill();
    }
    arcText(g, String(s.cpu), 340, 262, 26, '#43a047', 'right');
    arcText(g, String(s.me), 340, 318, 26, '#e53935', 'right');
  },
  down(s, x, y) {
    s.m.tx = x;
    s.m.ty = y - 30;
  },
  move(s, x, y) {
    s.m.tx = x;
    s.m.ty = y - 30;
  },
};
