/* Film du cinéma du centre commercial : « Capitaine Éclair » (~4 min en boucle), dessiné sur un canevas 400×160 */
export const HERO_LEN = 240;
const SCENES = [
  [0, 'titre'],
  [10, 'ville'],
  [40, 'robot'],
  [70, 'arrivee'],
  [92, 'combat'],
  [140, 'autobus'],
  [168, 'eclair'],
  [190, 'victoire'],
  [215, 'generique'],
];
const lerp = (a, b, k) => a + (b - a) * Math.max(0, Math.min(1, k));
function filmSky(g, top, bot) {
  const gr = g.createLinearGradient(0, 0, 0, 160);
  gr.addColorStop(0, top);
  gr.addColorStop(1, bot);
  g.fillStyle = gr;
  g.fillRect(0, 0, 400, 160);
}
function skyline(g, t, shake, night) {
  const sx = shake ? Math.sin(t * 40) * 2 : 0;
  for (let i = 0; i < 14; i++) {
    const w = 22 + ((i * 37) % 18),
      h = 40 + ((i * 53) % 60),
      x = i * 30 - 8 + sx;
    g.fillStyle = night ? '#263238' : ['#78909c', '#90a4ae', '#607d8b'][i % 3];
    g.fillRect(x, 140 - h, w, h);
    g.fillStyle = night ? '#ffe082' : '#cfd8dc';
    for (let r = 0; r < h / 12 - 1; r++)
      for (let c = 0; c < w / 8 - 1; c++) if ((i + r * 3 + c) % 4) g.fillRect(x + 4 + c * 8, 146 - h + r * 12, 3, 5);
  }
  g.fillStyle = '#455a64';
  g.fillRect(0, 140, 400, 20);
  g.fillStyle = '#ffeb3b';
  for (let x = -((t * 30) % 40); x < 400; x += 40) g.fillRect(x, 149, 18, 2);
}
/* héros : cape rouge, costume bleu, éclair sur la poitrine */
function hero(g, x, y, t, fly, s = 1) {
  g.save();
  g.translate(x, y);
  g.scale(s, s);
  g.fillStyle = '#d32f2f';
  g.beginPath();
  if (fly) {
    g.moveTo(-2, -4);
    g.lineTo(-26, -6 + Math.sin(t * 14) * 4);
    g.lineTo(-22, 6 + Math.sin(t * 14 + 1) * 4);
    g.lineTo(-2, 4);
  } else {
    g.moveTo(-6, -16);
    g.lineTo(-10 + Math.sin(t * 6) * 3, 10);
    g.lineTo(6 + Math.sin(t * 6) * 3, 10);
    g.lineTo(6, -16);
  }
  g.fill();
  g.fillStyle = '#1565c0';
  if (fly) {
    g.fillRect(-4, -4, 22, 8);
    g.fillRect(-14, -3, 12, 6);
    g.fillStyle = '#f2c79b';
    g.beginPath();
    g.arc(23, 0, 5, 0, 7);
    g.fill();
    g.fillStyle = '#1565c0';
    g.fillRect(18, -8, 14, 3);
  } else {
    g.fillRect(-6, -16, 12, 16);
    g.fillRect(-6, 0, 5, 14);
    g.fillRect(1, 0, 5, 14);
    g.fillRect(-10, -15, 4, 12);
    g.fillRect(6, -15, 4, 12);
    g.fillStyle = '#f2c79b';
    g.beginPath();
    g.arc(0, -22, 6, 0, 7);
    g.fill();
    g.fillStyle = '#212121';
    g.fillRect(-6, -28, 12, 4);
    g.fillStyle = '#1565c0';
    g.fillRect(-6, -24, 12, 3);
  }
  g.fillStyle = '#ffeb3b';
  g.beginPath();
  const ex = fly ? 6 : -3,
    ey = fly ? -3 : -14;
  g.moveTo(ex + 3, ey);
  g.lineTo(ex, ey + 5);
  g.lineTo(ex + 3, ey + 5);
  g.lineTo(ex + 1, ey + 10);
  g.lineTo(ex + 7, ey + 3);
  g.lineTo(ex + 4, ey + 3);
  g.fill();
  g.restore();
}
/* robot géant : yeux rouges, antenne */
function robot(g, x, t, hp, broken) {
  const step = Math.sin(t * 3) * 3;
  g.save();
  g.translate(x, 140);
  g.fillStyle = '#546e7a';
  g.fillRect(-22, -40 + step, 16, 40 - step);
  g.fillRect(6, -40 - step, 16, 40 + step);
  g.fillStyle = '#78909c';
  g.fillRect(-30, -100, 60, 62);
  g.fillRect(-46, -96, 14, 44);
  g.fillRect(32, -96, 14, 44);
  g.fillStyle = '#90a4ae';
  g.fillRect(-18, -128, 36, 28);
  g.fillStyle = eyeCol(t, broken);
  g.fillRect(-12, -120, 8, 6);
  g.fillRect(4, -120, 8, 6);
  g.fillStyle = '#37474f';
  g.fillRect(-1, -142, 2, 14);
  g.fillStyle = '#f44336';
  g.beginPath();
  g.arc(0, -143, 3, 0, 7);
  g.fill();
  g.fillStyle = '#37474f';
  for (let i = 0; i < 3; i++) g.fillRect(-20 + i * 14, -86, 10, 4);
  g.restore();
  if (hp !== undefined) bars(g, hp);
}
const eyeCol = (t, broken) => (broken ? '#424242' : Math.sin(t * 8) > 0 ? '#ff1744' : '#ff8a80');
function bars(g, hp) {
  g.fillStyle = 'rgba(0,0,0,0.5)';
  g.fillRect(250, 6, 144, 12);
  g.fillStyle = '#f44336';
  g.fillRect(252, 8, 140 * hp, 8);
  g.fillStyle = '#fff';
  g.font = 'bold 9px sans-serif';
  g.textAlign = 'left';
  g.fillText('ROBOTRON', 254, 26);
}
/* réplique : sous-titre en haut de l'écran (pas de bulle de bande dessinée) */
function filmSay(g, who, txt) {
  g.fillStyle = 'rgba(0,0,0,0.55)';
  g.fillRect(0, 30, 400, 20);
  g.fillStyle = '#ffeb3b';
  g.font = 'bold 12px sans-serif';
  g.textAlign = 'center';
  g.fillText(who + ' : « ' + txt + ' »', 200, 44);
}
function caption(g, txt) {
  g.fillStyle = 'rgba(0,0,0,0.55)';
  g.fillRect(0, 138, 400, 22);
  g.fillStyle = '#fff';
  g.font = 'bold 12px sans-serif';
  g.textAlign = 'center';
  g.fillText(txt, 200, 153);
}
function boom(g, x, y, r, t) {
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * 6.28 + t * 3;
    g.fillStyle = i % 2 ? '#ff9800' : '#ffeb3b';
    g.beginPath();
    g.arc(x + Math.cos(a) * r * 0.6, y + Math.sin(a) * r * 0.6, r * 0.5, 0, 7);
    g.fill();
  }
}
function people(g, t, run, cheer) {
  for (let i = 0; i < 9; i++) {
    const x = run ? ((i * 47 + t * (60 + i * 6)) % 440) - 20 : 40 + i * 38,
      jump = cheer ? Math.abs(Math.sin(t * 6 + i)) * 6 : 0,
      y = 140 - jump;
    g.fillStyle = ['#e53935', '#43a047', '#fdd835', '#8e24aa', '#fb8c00'][i % 5];
    g.fillRect(x - 3, y - 14, 6, 9);
    g.fillStyle = '#37474f';
    g.fillRect(x - 3, y - 5, 2, 5);
    g.fillRect(x + 1, y - 5, 2, 5);
    g.fillStyle = '#f2c79b';
    g.beginPath();
    g.arc(x, y - 17, 3, 0, 7);
    g.fill();
    if (cheer) {
      g.fillRect(x - 5, y - 22, 2, 7);
      g.fillRect(x + 3, y - 22, 2, 7);
    }
  }
}
function bus(g, x, y, rot) {
  g.save();
  g.translate(x, y);
  g.rotate(rot);
  g.fillStyle = '#fbc02d';
  g.fillRect(-26, -10, 52, 18);
  g.fillStyle = '#b3e5fc';
  for (let i = 0; i < 5; i++) g.fillRect(-22 + i * 9, -7, 7, 6);
  g.fillStyle = '#212121';
  g.beginPath();
  g.arc(-16, 9, 4, 0, 7);
  g.arc(16, 9, 4, 0, 7);
  g.fill();
  g.restore();
}
/* t : secondes depuis le début de la séance */
export function drawHeroFilm(g, time) {
  const t = time % HERO_LEN;
  let si = 0;
  for (let i = 0; i < SCENES.length; i++) if (t >= SCENES[i][0]) si = i;
  const [t0, k] = SCENES[si],
    s = t - t0;
  g.textAlign = 'center';
  if (k === 'titre') {
    filmSky(g, '#0d1b3e', '#1a237e');
    for (let i = 0; i < 40; i++) {
      g.fillStyle = '#fff';
      g.fillRect((i * 97) % 400, (i * 41) % 160, 1.5, 1.5);
    }
    if (Math.sin(s * 5) > 0.6) {
      g.strokeStyle = '#ffeb3b';
      g.lineWidth = 3;
      g.beginPath();
      g.moveTo(320, 0);
      g.lineTo(300, 50);
      g.lineTo(330, 60);
      g.lineTo(305, 120);
      g.stroke();
    }
    g.globalAlpha = Math.min(1, s / 2);
    g.fillStyle = '#ffeb3b';
    g.font = 'bold 34px sans-serif';
    g.fillText('CAPITAINE ÉCLAIR', 200, 78);
    g.fillStyle = '#fff';
    g.font = '13px sans-serif';
    g.fillText('Un film de super-héros · Studios Petiteville', 200, 104);
    g.globalAlpha = 1;
  } else if (k === 'ville') {
    filmSky(g, '#64b5f6', '#e3f2fd');
    skyline(g, t, false, false);
    people(g, t, false, false);
    if (s > 8) {
      g.fillStyle = '#b71c1c';
      g.fillRect(0, 0, 400, 18);
      g.fillStyle = '#fff';
      g.font = 'bold 11px sans-serif';
      g.textAlign = 'left';
      g.fillText(
        'ALERTE · Un robot géant approche de Petiteville · Restez à l’abri · ALERTE',
        400 - (((s - 8) * 60) % 900),
        13,
      );
    }
    caption(g, s < 15 ? 'Une belle journée à Petiteville...' : 'Mais une menace approche...');
  } else if (k === 'robot') {
    filmSky(g, '#ff8a65', '#ffccbc');
    skyline(g, t, true, false);
    robot(g, lerp(460, 280, s / 12), t);
    people(g, t, true, false);
    if (s > 14) filmSay(g, 'Robotron', 'JE VAIS DÉTRUIRE LA VILLE!');
    if (s > 22) boom(g, 210, 90, 14, t);
    caption(g, s < 14 ? 'Le terrible Robotron attaque!' : 'Tout le monde se sauve!');
  } else if (k === 'arrivee') {
    filmSky(g, '#ff8a65', '#ffccbc');
    skyline(g, t, false, false);
    robot(g, 280, t);
    if (s < 6) hero(g, lerp(-30, 110, s / 6), lerp(30, 110, s / 6), t, true);
    else hero(g, 110, 128, t, false);
    if (s > 8) filmSay(g, 'Capitaine Éclair', 'Pas dans ma ville!');
    caption(g, 'Capitaine Éclair arrive à la rescousse!');
  } else if (k === 'combat') {
    filmSky(g, '#7e57c2', '#d1c4e9');
    skyline(g, t, s % 8 < 1, false);
    const hp = lerp(1, 0.45, s / 46);
    const hx = 120 + Math.sin(s * 1.3) * 60,
      hy = 60 + Math.cos(s * 2.1) * 30;
    robot(g, 290 + Math.sin(s * 0.7) * 10, t, hp);
    if (s % 4 < 1.2) {
      g.strokeStyle = '#ff1744';
      g.lineWidth = 3;
      g.beginPath();
      g.moveTo(285, 22);
      g.lineTo(hx + 40 + Math.sin(s * 9) * 30, hy + 40);
      g.stroke();
    }
    hero(g, hx, hy, t, true);
    if (s % 4 > 2.4 && s % 4 < 3.2) boom(g, 270, 60, 10, t);

    caption(g, s < 24 ? 'Le combat fait rage!' : 'Capitaine Éclair esquive les lasers!');
  } else if (k === 'autobus') {
    filmSky(g, '#7e57c2', '#d1c4e9');
    skyline(g, t, false, false);
    robot(g, 300, t, 0.45);
    const fall = s > 8 ? Math.min(1, (s - 8) / 4) : 0;
    const by = s < 8 ? 40 : lerp(40, 100, fall),
      bx = s < 8 ? 258 : lerp(258, 150, fall);
    bus(g, bx, by, s < 8 ? -0.2 : 0.3 - fall * 0.3);
    if (s > 10) hero(g, bx, by + 22, t, false);
    if (s < 8) filmSay(g, 'Passagers', 'AU SECOURS!');
    else if (s > 13) filmSay(g, 'Capitaine Éclair', 'Je vous tiens!');
    caption(g, s < 8 ? 'Robotron lance un autobus!' : 'Capitaine Éclair rattrape l’autobus!');
  } else if (k === 'eclair') {
    filmSky(g, '#1a237e', '#3949ab');
    skyline(g, t, true, true);
    const hp = lerp(0.45, 0, (s - 6) / 8);
    robot(g, 300, t, hp, s > 14);
    hero(g, 100, 60, t, true);
    if (s > 4 && s < 15) {
      g.strokeStyle = Math.sin(s * 30) > 0 ? '#ffeb3b' : '#ffffff';
      g.lineWidth = 4;
      g.beginPath();
      g.moveTo(125, 58);
      for (let i = 1; i <= 6; i++) g.lineTo(125 + i * 28, 58 + (i % 2 ? -10 : 10) - i * 3);
      g.stroke();
    }
    if (s > 13) boom(g, 300, 80, 14 + (s - 13) * 6, t);
    if (s < 4) filmSay(g, 'Capitaine Éclair', 'ÉCLAIR SUPRÊME!');
    caption(g, s < 14 ? 'Le coup final!' : 'Robotron est vaincu!');
  } else if (k === 'victoire') {
    filmSky(g, '#ff7043', '#ffe0b2');
    g.fillStyle = '#ffeb3b';
    g.beginPath();
    g.arc(200, 120, 30, 0, 7);
    g.fill();
    skyline(g, t, false, false);
    people(g, t, false, true);
    hero(g, 200, 128 - Math.min(10, s * 2), t, false, 1.3);
    if (s > 4) filmSay(g, 'Capitaine Éclair', 'Petiteville est sauvée!');
    caption(g, 'Bravo, Capitaine Éclair!');
  } else {
    filmSky(g, '#000', '#111');
    g.fillStyle = '#fff';
    const lines = [
      'FIN',
      '',
      'Capitaine Éclair',
      'Robotron',
      'Les citoyens de Petiteville',
      '',
      'Réalisation : Studios Petiteville',
      'Musique : Orchestre de la Baie',
      '',
      'Capitaine Éclair reviendra...',
    ];
    g.font = 'bold 14px sans-serif';
    lines.forEach((l, i) => g.fillText(l, 200, 170 + i * 20 - s * 12));
  }
}
