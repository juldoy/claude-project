/* 2e film du cinéma : « Le Trésor de l'île Corail » (aventure de pirates, ~4 min), canevas 400×160.
   Joue en alternance avec « Capitaine Éclair » (voir mall.js). */
export const PIRATE_LEN = 240;
const PF_SCENES = [
  [0, 'titre'],
  [10, 'port'],
  [38, 'carte'],
  [62, 'mer'],
  [88, 'tempete'],
  [120, 'ile'],
  [146, 'singe'],
  [170, 'grotte'],
  [192, 'pieuvre'],
  [215, 'retour'],
  [228, 'generique'],
];
const pfK = (a, b, k) => a + (b - a) * Math.max(0, Math.min(1, k));
function pfSky(g, top, bot) {
  const gr = g.createLinearGradient(0, 0, 0, 160);
  gr.addColorStop(0, top);
  gr.addColorStop(1, bot);
  g.fillStyle = gr;
  g.fillRect(0, 0, 400, 160);
}
function pfSea(g, t, y, col, amp = 3) {
  g.fillStyle = col;
  g.beginPath();
  g.moveTo(0, 160);
  for (let x = 0; x <= 400; x += 10) g.lineTo(x, y + Math.sin(x * 0.05 + t * 2) * amp);
  g.lineTo(400, 160);
  g.fill();
}
/* navire : coque brune, 2 mâts, voiles, drapeau */
function pfShip(g, x, y, t, s = 1, tilt = 0) {
  g.save();
  g.translate(x, y);
  g.rotate(tilt + Math.sin(t * 1.5) * 0.04);
  g.scale(s, s);
  g.fillStyle = '#6d4c41';
  g.beginPath();
  g.moveTo(-50, -6);
  g.lineTo(54, -6);
  g.lineTo(40, 12);
  g.lineTo(-40, 12);
  g.fill();
  g.fillStyle = '#4e342e';
  g.fillRect(-50, -12, 18, 6);
  g.fillStyle = '#3e2723';
  g.fillRect(-14, -66, 3, 60);
  g.fillRect(18, -56, 3, 50);
  g.fillStyle = '#fff8e1';
  g.beginPath();
  g.moveTo(-11, -62);
  g.quadraticCurveTo(10, -46, -11, -20);
  g.fill();
  g.beginPath();
  g.moveTo(21, -52);
  g.quadraticCurveTo(38, -38, 21, -18);
  g.fill();
  g.fillStyle = '#e53935';
  g.fillRect(-11, -70, 14, 7);
  g.fillStyle = '#ffeb3b';
  for (let i = 0; i < 4; i++) g.fillRect(-34 + i * 20, 0, 6, 5);
  g.restore();
}
/* capitaine Corail : chapeau à plume, manteau rouge */
function pfCaptain(g, x, y, t, wave) {
  g.save();
  g.translate(x, y);
  g.fillStyle = '#c62828';
  g.fillRect(-6, -16, 12, 16);
  g.fillStyle = '#3e2723';
  g.fillRect(-6, 0, 5, 12);
  g.fillRect(1, 0, 5, 12);
  g.fillStyle = '#c62828';
  g.fillRect(-10, -15, 4, 11);
  g.save();
  g.translate(8, -14);
  g.rotate(wave ? -2.4 + Math.sin(t * 8) * 0.4 : 0);
  g.fillRect(-2, 0, 4, 11);
  g.restore();
  g.fillStyle = '#a1887f';
  g.beginPath();
  g.arc(0, -22, 6, 0, 7);
  g.fill();
  g.fillStyle = '#212121';
  g.beginPath();
  g.moveTo(-11, -26);
  g.lineTo(11, -26);
  g.lineTo(6, -33);
  g.lineTo(-6, -33);
  g.fill();
  g.strokeStyle = '#00e676';
  g.lineWidth = 2;
  g.beginPath();
  g.moveTo(4, -32);
  g.quadraticCurveTo(12, -40, 16, -34);
  g.stroke();
  g.restore();
}
/* perroquet Pico */
function pfParrot(g, x, y, t, fly) {
  g.save();
  g.translate(x, y);
  g.fillStyle = '#43a047';
  g.beginPath();
  g.ellipse(0, 0, 5, 7, 0, 0, 7);
  g.fill();
  g.fillStyle = '#e53935';
  g.beginPath();
  g.arc(0, -7, 4, 0, 7);
  g.fill();
  g.fillStyle = '#ffb300';
  g.fillRect(3, -8, 4, 2);
  if (fly) {
    g.fillStyle = '#1e88e5';
    const w = Math.sin(t * 20) * 8;
    g.beginPath();
    g.moveTo(-2, -2);
    g.lineTo(-12, -2 - w);
    g.lineTo(-4, 3);
    g.fill();
  }
  g.restore();
}
function pfIsland(g, x, y, t) {
  g.fillStyle = '#ffe082';
  g.beginPath();
  g.ellipse(x, y, 90, 18, 0, Math.PI, 0);
  g.fill();
  g.fillStyle = '#66bb6a';
  g.beginPath();
  g.ellipse(x - 10, y - 14, 50, 22, 0, Math.PI, 0);
  g.fill();
  for (const dx of [-40, 30]) {
    g.fillStyle = '#795548';
    g.fillRect(x + dx, y - 50, 4, 40);
    g.fillStyle = '#2e7d32';
    for (let k = 0; k < 5; k++) {
      const a = -Math.PI + (k / 4) * Math.PI + Math.sin(t + k) * 0.08;
      g.beginPath();
      g.ellipse(x + dx + 2 + Math.cos(a) * 12, y - 52 + Math.sin(a) * 6, 13, 4, a, 0, 7);
      g.fill();
    }
  }
}
function pfSay(g, who, txt) {
  g.fillStyle = 'rgba(0,0,0,0.55)';
  g.fillRect(0, 30, 400, 20);
  g.fillStyle = '#ffeb3b';
  g.font = 'bold 12px sans-serif';
  g.textAlign = 'center';
  g.fillText(who + ' : « ' + txt + ' »', 200, 44);
}
function pfCap(g, txt) {
  g.fillStyle = 'rgba(0,0,0,0.55)';
  g.fillRect(0, 138, 400, 22);
  g.fillStyle = '#fff';
  g.font = 'bold 12px sans-serif';
  g.textAlign = 'center';
  g.fillText(txt, 200, 153);
}
function pfChest(g, x, y, open, t) {
  g.fillStyle = '#8d6e63';
  g.fillRect(x - 20, y - 16, 40, 16);
  g.fillStyle = '#ffca28';
  g.fillRect(x - 20, y - 10, 40, 3);
  if (open) {
    g.fillStyle = '#ffd54f';
    for (let i = 0; i < 7; i++) {
      g.beginPath();
      g.arc(x - 15 + i * 5, y - 17 - (i % 2) * 3, 3, 0, 7);
      g.fill();
    }
    g.fillStyle = `rgba(255,235,59,${0.25 + Math.sin(t * 4) * 0.1})`;
    g.beginPath();
    g.moveTo(x - 18, y - 18);
    g.lineTo(x - 50, y - 90);
    g.lineTo(x + 50, y - 90);
    g.lineTo(x + 18, y - 18);
    g.fill();
    g.fillStyle = '#6d4c41';
    g.fillRect(x - 20, y - 34, 40, 6);
  } else {
    g.fillStyle = '#6d4c41';
    g.fillRect(x - 20, y - 24, 40, 8);
  }
}
function pfOctopus(g, x, y, t, hurt) {
  g.fillStyle = hurt ? '#ce93d8' : '#8e24aa';
  for (let i = 0; i < 6; i++) {
    g.save();
    g.translate(x - 40 + i * 16, y);
    g.rotate(Math.sin(t * 3 + i) * 0.5 - 0.2);
    g.fillRect(-4, -40, 8, 44);
    g.restore();
  }
  g.beginPath();
  g.ellipse(x, y - 30, 38, 30, 0, Math.PI, 0);
  g.fill();
  g.fillStyle = '#fff';
  g.fillRect(x - 18, y - 46, 10, 10);
  g.fillRect(x + 8, y - 46, 10, 10);
  g.fillStyle = '#000';
  g.fillRect(x - 15, y - 42, 4, 5);
  g.fillRect(x + 11, y - 42, 4, 5);
}
/* t : secondes depuis le début de la séance */
export function drawPirateFilm(g, time) {
  const t = time % PIRATE_LEN;
  let si = 0;
  for (let i = 0; i < PF_SCENES.length; i++) if (t >= PF_SCENES[i][0]) si = i;
  const [t0, k] = PF_SCENES[si],
    s = t - t0;
  g.textAlign = 'center';
  if (k === 'titre') {
    pfSky(g, '#004d40', '#00897b');
    pfSea(g, t, 120, '#00695c');
    pfShip(g, 320, 118, t, 0.8);
    g.globalAlpha = Math.min(1, s / 2);
    g.fillStyle = '#ffd54f';
    g.font = 'bold 28px sans-serif';
    g.fillText('LE TRÉSOR DE', 170, 62);
    g.fillText("L'ÎLE CORAIL", 170, 94);
    g.fillStyle = '#fff';
    g.font = '12px sans-serif';
    g.fillText('Une aventure de pirates · Studios Petiteville', 170, 116);
    g.globalAlpha = 1;
  } else if (k === 'port') {
    pfSky(g, '#81d4fa', '#e1f5fe');
    pfSea(g, t, 120, '#0288d1');
    g.fillStyle = '#8d6e63';
    g.fillRect(0, 112, 150, 10);
    for (let i = 0; i < 4; i++) g.fillRect(10 + i * 40, 112, 6, 40);
    for (let i = 0; i < 4; i++) {
      g.fillStyle = ['#ef9a9a', '#fff59d', '#a5d6a7', '#90caf9'][i];
      g.fillRect(4 + i * 34, 66, 30, 46);
      g.fillStyle = '#5d4037';
      g.beginPath();
      g.moveTo(2 + i * 34, 66);
      g.lineTo(19 + i * 34, 50);
      g.lineTo(36 + i * 34, 66);
      g.fill();
    }
    pfShip(g, pfK(250, 330, (s - 18) / 10), 118, t);
    pfCaptain(g, s < 14 ? 120 : 230, s < 14 ? 112 : 92, t, s > 6 && s < 14);
    pfParrot(g, s < 14 ? 128 : 240, s < 14 ? 80 : 60, t, s > 12);
    if (s > 4 && s < 14) pfSay(g, 'Capitaine Corail', 'Larguez les amarres, moussaillons!');
    if (s > 15 && s < 24) pfSay(g, 'Pico', 'Cap sur l’aventure! Croâ!');
    pfCap(g, 'Au port de Petiteville, la capitaine Corail prépare son navire...');
  } else if (k === 'carte') {
    g.fillStyle = '#d7b98e';
    g.fillRect(0, 0, 400, 160);
    g.fillStyle = '#c4a26f';
    for (let i = 0; i < 30; i++) g.fillRect((i * 71) % 400, (i * 37) % 160, 6, 2);
    g.strokeStyle = '#6d4c41';
    g.lineWidth = 2;
    g.setLineDash([6, 5]);
    g.beginPath();
    g.moveTo(40, 130);
    const u = Math.min(1, s / 16);
    for (let i = 1; i <= 20 * u; i++) g.lineTo(40 + i * 14, 130 - Math.sin(i * 0.5) * 30 - i * 3);
    g.stroke();
    g.setLineDash([]);
    g.fillStyle = '#795548';
    g.beginPath();
    g.ellipse(330, 66, 40, 22, 0, 0, 7);
    g.fill();
    if (u >= 1) {
      g.strokeStyle = '#d32f2f';
      g.lineWidth = 4;
      g.beginPath();
      g.moveTo(320, 56);
      g.lineTo(340, 76);
      g.moveTo(340, 56);
      g.lineTo(320, 76);
      g.stroke();
    }
    if (s > 4) pfSay(g, 'Capitaine Corail', s < 14 ? 'Cette vieille carte mène au trésor!' : 'Le X marque l’endroit!');
    pfCap(g, 'La carte de l’île Corail');
  } else if (k === 'mer') {
    pfSky(g, '#4fc3f7', '#b3e5fc');
    g.fillStyle = '#fff';
    for (let i = 0; i < 4; i++) {
      const cx = (i * 120 - t * 8) % 520;
      g.beginPath();
      g.ellipse(cx < -60 ? cx + 520 : cx, 30 + i * 9, 30, 9, 0, 0, 7);
      g.fill();
    }
    pfSea(g, t, 118, '#0277bd', 4);
    pfShip(g, 200, 116, t);
    for (let i = 0; i < 3; i++) {
      const dx = ((s * 50 + i * 140) % 500) - 50,
        jy = Math.abs(Math.sin(s * 3 + i)) * 26;
      g.fillStyle = '#90a4ae';
      g.beginPath();
      g.ellipse(dx, 130 - jy, 12, 5, -0.4, 0, 7);
      g.fill();
    }
    pfParrot(g, 160 + Math.sin(t) * 40, 40, t, true);
    if (s > 10 && s < 20) pfSay(g, 'Pico', 'Des dauphins! Des dauphins!');
    pfCap(g, 'En pleine mer, le voyage commence bien...');
  } else if (k === 'tempete') {
    pfSky(g, '#263238', '#455a64');
    const fl = Math.sin(s * 7) > 0.92;
    if (fl) {
      g.fillStyle = 'rgba(255,255,255,0.4)';
      g.fillRect(0, 0, 400, 160);
      g.strokeStyle = '#fff59d';
      g.lineWidth = 3;
      g.beginPath();
      g.moveTo(300, 0);
      g.lineTo(280, 40);
      g.lineTo(305, 48);
      g.lineTo(285, 100);
      g.stroke();
    }
    g.strokeStyle = 'rgba(176,190,197,0.6)';
    g.lineWidth = 1;
    g.beginPath();
    for (let i = 0; i < 60; i++) {
      const rx = (i * 53 + s * 300) % 420,
        ry = (i * 29 + s * 400) % 170;
      g.moveTo(rx, ry);
      g.lineTo(rx - 5, ry + 12);
    }
    g.stroke();
    pfSea(g, t * 2.5, 112, '#37474f', 12);
    pfShip(g, 200, 110 + Math.sin(s * 2.4) * 8, t, 1, Math.sin(s * 1.8) * 0.25);
    if (s > 6 && s < 16) pfSay(g, 'Capitaine Corail', 'Tenez bon! Accrochez-vous au mât!');
    if (s > 20) pfSay(g, 'Pico', 'Terre en vue! Terre en vue!');
    pfCap(g, s < 20 ? 'Une terrible tempête secoue le navire!' : 'Au loin, une île apparaît...');
  } else if (k === 'ile') {
    pfSky(g, '#ffb74d', '#fff3e0');
    pfSea(g, t, 128, '#26a69a');
    pfIsland(g, 220, 130, t);
    g.fillStyle = '#8d6e63';
    g.beginPath();
    g.ellipse(pfK(380, 300, s / 8), 128, 22, 6, 0, 0, Math.PI);
    g.fill();
    pfCaptain(g, s < 10 ? pfK(380, 300, s / 8) : pfK(300, 200, (s - 10) / 8), 112, t, s > 18);
    if (s > 18) pfSay(g, 'Capitaine Corail', 'L’île Corail! Le trésor est tout près!');
    pfCap(g, 'Débarquement sur l’île Corail');
  } else if (k === 'singe') {
    pfSky(g, '#a5d6a7', '#e8f5e9');
    g.fillStyle = '#2e7d32';
    for (let i = 0; i < 9; i++) {
      g.beginPath();
      g.arc(i * 50, 40 + (i % 2) * 14, 40, 0, 7);
      g.fill();
    }
    g.fillStyle = '#558b2f';
    g.fillRect(0, 130, 400, 30);
    const mx = s < 8 ? 300 : pfK(300, 80, (s - 8) / 8);
    g.fillStyle = '#6d4c41';
    g.beginPath();
    g.arc(mx, 110 - Math.abs(Math.sin(s * 8)) * (s > 8 ? 10 : 0), 9, 0, 7);
    g.arc(mx, 96 - Math.abs(Math.sin(s * 8)) * (s > 8 ? 10 : 0), 7, 0, 7);
    g.fill();
    if (s < 18) {
      g.fillStyle = '#d7b98e';
      g.fillRect(mx + 6, 98, 10, 8);
    }
    pfCaptain(g, s < 8 ? 160 : pfK(160, 110, (s - 8) / 8), 128, t, s > 18);
    pfParrot(g, s < 16 ? 190 : pfK(190, mx + 10, (s - 16) / 2), s < 16 ? 70 : 92, t, true);
    if (s > 1 && s < 8) pfSay(g, 'Capitaine Corail', 'Hé! Rends-moi ma carte, petit singe!');
    if (s > 18) pfSay(g, 'Pico', 'Je l’ai! La carte est sauvée!');
    pfCap(g, s < 18 ? 'Un singe farceur vole la carte!' : 'Pico récupère la carte!');
  } else if (k === 'grotte') {
    pfSky(g, '#212121', '#37474f');
    g.fillStyle = '#424242';
    for (let i = 0; i < 10; i++) {
      g.beginPath();
      g.moveTo(i * 44, 0);
      g.lineTo(i * 44 + 22, 26 + (i % 3) * 8);
      g.lineTo(i * 44 + 44, 0);
      g.fill();
    }
    g.fillStyle = '#5d4037';
    g.fillRect(0, 132, 400, 28);
    pfChest(g, 260, 132, s > 10, t);
    pfCaptain(g, pfK(60, 210, s / 8), 120, t, s > 12);
    pfParrot(g, pfK(70, 220, s / 8), 80, t, true);
    if (s > 10) pfSay(g, 'Capitaine Corail', 'LE TRÉSOR! On est riches!');
    pfCap(g, s < 10 ? 'Au fond de la grotte...' : 'Le trésor de l’île Corail!');
  } else if (k === 'pieuvre') {
    pfSky(g, '#4fc3f7', '#b3e5fc');
    pfSea(g, t, 122, '#0277bd', 5);
    const hurt = s > 14;
    pfOctopus(g, 300, 140 + (s > 16 ? (s - 16) * 12 : 0), t, hurt);
    pfShip(g, 140, 118, t);
    if (s > 8 && s < 15) {
      g.fillStyle = '#212121';
      const u = ((s - 8) % 2) / 2;
      g.beginPath();
      g.arc(pfK(180, 290, u), 90 - Math.sin(u * Math.PI) * 30, 4, 0, 7);
      g.fill();
    }
    if (s < 8) pfSay(g, 'Pico', 'UNE PIEUVRE GÉANTE! Croâ!');
    else if (s < 15) pfSay(g, 'Capitaine Corail', 'Feu des canons… de confettis!');
    else pfSay(g, 'Capitaine Corail', 'Elle s’en va! Bon débarras!');
    pfCap(g, 'Une pieuvre géante veut le trésor!');
  } else if (k === 'retour') {
    pfSky(g, '#ff7043', '#ffe0b2');
    g.fillStyle = '#ffeb3b';
    g.beginPath();
    g.arc(200, 120, 30, 0, 7);
    g.fill();
    pfSea(g, t, 120, '#e64a19');
    pfShip(g, pfK(80, 260, s / 13), 118, t);
    pfCap(g, 'De retour à Petiteville, avec le trésor!');
  } else {
    g.fillStyle = '#000';
    g.fillRect(0, 0, 400, 160);
    g.fillStyle = '#fff';
    const lines = [
      'FIN',
      '',
      'Capitaine Corail',
      'Pico le perroquet',
      'Le singe farceur',
      'La pieuvre géante',
      '',
      'Réalisation : Studios Petiteville',
      '',
      'Prochain film : Capitaine Éclair',
    ];
    g.font = 'bold 14px sans-serif';
    lines.forEach((l, i) => g.fillText(l, 200, 170 + i * 20 - s * 18));
  }
}
