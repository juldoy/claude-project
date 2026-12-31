import * as THREE from 'three';
import { PV } from './core/state.js';
import { noise } from './audio.js';
import { $, PI } from './core/engine.js';
import { panel } from './places/casino.js';
import { JUMBO, tvFeedTex } from './places/jumbotron.js';
import { FB, footTvTex } from './places/footballGame.js';
import { standUp } from './player/player.js';
import { closeMenu } from './ui/menus.js';

/* ---------- télé : chaînes animées ---------- */
export const TVC = [
  ['Nouvelles', 'news'],
  ['Météo', 'meteo'],
  ['Hockey', 'hockey'],
  ['Dessins animés', 'cartoon'],
  ['Cuisine', 'cuisine'],
  ['Nature', 'nature'],
  ['Jeu télévisé', 'jeu'],
  ['Musique', 'musique'],
  ['Baseball en direct (Stade de la Baie)', 'baseball'],
  ['Football en direct (Stade Boréal)', 'football'],
];
export const tvs = { ch: 0, cv: null, tx: null, t0: 0 };
export function tvInit() {
  if (tvs.cv) return;
  tvs.cv = document.createElement('canvas');
  tvs.cv.width = 512;
  tvs.cv.height = 288;
  tvs.tx = new THREE.CanvasTexture(tvs.cv);
  tvs.tx.encoding = THREE.sRGBEncoding;
}
export const NEWS = [
  'Un orignal aperçu au dépanneur ce matin',
  'La poutine nommée plat officiel de Petiteville',
  'Record de chaleur : 31 °C à la plage',
  'Le maire promet une deuxième crèmerie',
  'Une citrouille géante de 400 kg à la ferme',
  'Le Néon fête ses 10 ans ce samedi',
  'Bouchon de circulation… de tracteurs',
  'Les Castors de Petiteville en finale!',
];
export function tvDraw() {
  const g = tvs.cv.getContext('2d'),
    W = 512,
    H = 288,
    T = PV.t - tvs.t0,
    k = TVC[tvs.ch][1];
  if (k === 'baseball' && JUMBO.rt) {
    JUMBO.watchT = PV.t; /* le stade continue de filmer même si on est loin */
    return;
  }
  if (k === 'football' && FB.rt) {
    FB.watchT = PV.t; /* le Stade Boréal continue de filmer (et le match de jouer) même si on est loin */
    return;
  }
  g.save();
  if (k === 'news') {
    g.fillStyle = '#0d2b5e';
    g.fillRect(0, 0, W, H);
    g.fillStyle = '#163f8a';
    for (let i = 0; i < 8; i++) g.fillRect(i * 70 - ((T * 20) % 70), 20, 40, 140);
    g.fillStyle = '#5d4037';
    g.fillRect(120, 170, 280, 60);
    const bob = Math.sin(T * 2) * 2;
    g.fillStyle = '#1d3c6e';
    g.fillRect(205, 118 + bob, 100, 60);
    g.fillStyle = '#e8bf9c';
    g.beginPath();
    g.arc(255, 95 + bob, 28, 0, 7);
    g.fill();
    g.fillStyle = '#3b2a1a';
    g.beginPath();
    g.arc(255, 86 + bob, 29, 3.3, 6.1);
    g.fill();
    g.fillStyle = '#222';
    g.fillRect(244, 98 + bob, 5, 4);
    g.fillRect(261, 98 + bob, 5, 4);
    g.fillStyle = '#a0522d';
    g.fillRect(248, 110 + bob, 14, Math.abs(Math.sin(T * 9)) * 5 + 2);
    g.fillStyle = '#c62828';
    g.fillRect(0, 232, W, 26);
    g.fillStyle = '#fff';
    g.font = 'bold 18px sans-serif';
    const tk = NEWS.join('   •   ');
    const x = W - ((T * 90) % (g.measureText(tk).width + W));
    g.fillText(tk, x, 251);
    g.fillStyle = '#fff';
    g.fillRect(0, 258, W, 30);
    g.fillStyle = '#0d2b5e';
    g.font = 'bold 18px sans-serif';
    g.fillText('PETITEVILLE NOUVELLES · ' + NEWS[Math.floor(T / 5) % NEWS.length], 10, 279);
  } else if (k === 'meteo') {
    g.fillStyle = '#4fc3f7';
    g.fillRect(0, 0, W, H);
    g.fillStyle = '#7cb342';
    g.beginPath();
    g.moveTo(60, 280);
    g.bezierCurveTo(40, 120, 180, 40, 300, 60);
    g.bezierCurveTo(420, 80, 470, 200, 440, 280);
    g.fill();
    g.fillStyle = '#fff';
    g.font = 'bold 22px sans-serif';
    g.fillText('MÉTÉO', 20, 32);
    const C = [
      ['Petiteville', 150, 200, 24, 'sun'],
      ['Québec', 300, 120, 19, 'cloud'],
      ['Montréal', 210, 250, 22, 'sun'],
      ['Beauce', 360, 210, 18, 'rain'],
      ['Saguenay', 260, 80, 14, 'snow'],
    ];
    for (const [n, x, y, tp, ic] of C) {
      if (ic === 'sun') {
        g.fillStyle = '#ffd600';
        g.beginPath();
        g.arc(x, y - 28, 14 + Math.sin(T * 3) * 2, 0, 7);
        g.fill();
      } else {
        g.fillStyle = '#eceff1';
        g.beginPath();
        g.arc(x + Math.sin(T) * 4, y - 28, 14, 0, 7);
        g.arc(x + 14 + Math.sin(T) * 4, y - 26, 11, 0, 7);
        g.fill();
        if (ic !== 'cloud') {
          g.fillStyle = ic === 'rain' ? '#1e88e5' : '#fff';
          for (let i = 0; i < 4; i++) g.fillRect(x - 8 + i * 7, y - 12 + ((T * 40 + i * 9) % 18), 3, 6);
        }
      }
      g.fillStyle = '#fff';
      g.font = 'bold 16px sans-serif';
      g.fillText(n + ' ' + tp + '°', x - 30, y);
    }
  } else if (k === 'hockey') {
    g.fillStyle = '#e8f4fb';
    g.fillRect(0, 0, W, H);
    g.strokeStyle = '#c62828';
    g.lineWidth = 4;
    g.beginPath();
    g.moveTo(W / 2, 20);
    g.lineTo(W / 2, 268);
    g.stroke();
    g.strokeStyle = '#1565c0';
    for (const x of [170, 342]) {
      g.beginPath();
      g.moveTo(x, 20);
      g.lineTo(x, 268);
      g.stroke();
    }
    g.strokeStyle = '#c62828';
    g.beginPath();
    g.arc(W / 2, 144, 40, 0, 7);
    g.stroke();
    g.strokeStyle = '#333';
    g.strokeRect(10, 20, W - 20, 248);
    const px = W / 2 + Math.sin(T * 1.3) * 190,
      py = 144 + Math.sin(T * 2.1) * 90;
    for (let i = 0; i < 5; i++) {
      for (const [c, s] of [
        ['#c62828', 1],
        ['#1565c0', -1],
      ]) {
        const x = px + Math.sin(T * 1.7 + i + s) * 60 * s - s * 20,
          y = py + Math.cos(T * 1.4 + i * 1.3) * 70;
        g.fillStyle = c;
        g.beginPath();
        g.arc(x, y, 9, 0, 7);
        g.fill();
      }
    }
    g.fillStyle = '#111';
    g.beginPath();
    g.arc(px, py, 4, 0, 7);
    g.fill();
    const sc = [Math.floor(T / 9) % 5, Math.floor(T / 13) % 4];
    g.fillStyle = 'rgba(0,0,0,0.75)';
    g.fillRect(150, 0, 212, 26);
    g.fillStyle = '#fff';
    g.font = 'bold 18px sans-serif';
    g.fillText('CASTORS ' + sc[0] + ' - ' + sc[1] + ' HARFANGS', 158, 19);
  } else if (k === 'cartoon') {
    g.fillStyle = '#81d4fa';
    g.fillRect(0, 0, W, H);
    g.fillStyle = '#ffee58';
    g.beginPath();
    g.arc(440, 50, 30, 0, 7);
    g.fill();
    g.fillStyle = '#66bb6a';
    g.fillRect(0, 220, W, 68);
    for (let i = 0; i < 5; i++) {
      const x = ((((i * 140 - T * 120) % 700) + 700) % 700) - 60;
      g.fillStyle = '#8d6e63';
      g.fillRect(x, 190, 30, 30);
    }
    const j = Math.abs(Math.sin(T * 3.2)) * 80;
    g.fillStyle = '#ff7043';
    g.beginPath();
    g.ellipse(150, 195 - j, 32, 32 - Math.max(0, 8 - j) * 0.6, 0, 0, 7);
    g.fill();
    g.fillStyle = '#fff';
    g.beginPath();
    g.arc(140, 185 - j, 8, 0, 7);
    g.arc(162, 185 - j, 8, 0, 7);
    g.fill();
    g.fillStyle = '#000';
    g.beginPath();
    g.arc(143, 186 - j, 4, 0, 7);
    g.arc(165, 186 - j, 4, 0, 7);
    g.fill();
    g.beginPath();
    g.arc(152, 200 - j, 10, 0.2, 2.9);
    g.stroke();
    g.fillStyle = '#fff';
    g.font = 'bold 24px sans-serif';
    g.fillText('Les aventures de Boulette', 110, 40);
  } else if (k === 'cuisine') {
    g.fillStyle = '#fff3e0';
    g.fillRect(0, 0, W, H);
    g.fillStyle = '#8d6e63';
    g.fillRect(0, 200, W, 88);
    g.fillStyle = '#424242';
    g.fillRect(170, 150, 170, 60);
    g.fillStyle = '#616161';
    g.beginPath();
    g.ellipse(255, 150, 90, 18, 0, 0, 7);
    g.fill();
    for (let i = 0; i < 5; i++) {
      const y = 130 - ((T * 40 + i * 25) % 90);
      g.fillStyle = `rgba(255,255,255,${0.5 - (130 - y) / 200})`;
      g.beginPath();
      g.arc(220 + i * 18 + Math.sin(T * 2 + i) * 6, y, 10, 0, 7);
      g.fill();
    }
    const ing = ['🥕', '🧅', '🥔', '🍅', '🧄'];
    g.font = '28px sans-serif';
    const fi = Math.floor(T / 1.2) % ing.length,
      fy = ((T % 1.2) / 1.2) * 120;
    g.fillText(ing[fi], 240, 20 + fy);
    const steps = [
      'Faire revenir les oignons',
      'Ajouter les patates',
      'Brasser avec amour',
      "Un soupçon de sirop d'érable",
      'Servir bien chaud!',
    ];
    g.fillStyle = '#e65100';
    g.font = 'bold 20px sans-serif';
    g.fillText('Cuisine avec Ginette', 14, 30);
    g.fillStyle = '#4e342e';
    g.font = '18px sans-serif';
    g.fillText('Étape ' + ((Math.floor(T / 4) % 5) + 1) + ' : ' + steps[Math.floor(T / 4) % 5], 14, 265);
  } else if (k === 'nature') {
    const gr = g.createLinearGradient(0, 0, 0, H);
    gr.addColorStop(0, '#0288d1');
    gr.addColorStop(1, '#01335e');
    g.fillStyle = gr;
    g.fillRect(0, 0, W, H);
    for (let i = 0; i < 7; i++) {
      const x = ((i * 90 + T * (30 + i * 8)) % 620) - 60,
        y = 40 + i * 32 + Math.sin(T + i) * 10;
      g.fillStyle = ['#ff7043', '#ffeb3b', '#e91e63', '#80deea'][i % 4];
      g.beginPath();
      g.ellipse(x, y, 18, 9, 0, 0, 7);
      g.fill();
      g.beginPath();
      g.moveTo(x - 16, y);
      g.lineTo(x - 30, y - 9);
      g.lineTo(x - 30, y + 9);
      g.fill();
    }
    g.fillStyle = '#2e7d32';
    for (let i = 0; i < 9; i++) {
      g.beginPath();
      g.moveTo(i * 60, H);
      g.quadraticCurveTo(i * 60 + Math.sin(T + i) * 15, H - 80, i * 60 + 10, H - 120);
      g.lineTo(i * 60 + 16, H);
      g.fill();
    }
    for (let i = 0; i < 8; i++) {
      g.fillStyle = 'rgba(255,255,255,0.5)';
      g.beginPath();
      g.arc(100 + i * 40, H - ((T * 30 + i * 40) % H), 3, 0, 7);
      g.fill();
    }
    g.fillStyle = '#fff';
    g.font = 'bold 18px sans-serif';
    g.fillText('Le monde sous-marin', 14, 26);
  } else if (k === 'jeu') {
    g.fillStyle = '#4a148c';
    g.fillRect(0, 0, W, H);
    const cx = 180,
      cy = 150,
      r = 110,
      a0 = T * (1.5 + Math.max(0, 3 - (T % 8)) * 1.5);
    const cols = ['#f44336', '#ffeb3b', '#4caf50', '#2196f3', '#ff9800', '#e91e63', '#00bcd4', '#8bc34a'];
    for (let i = 0; i < 8; i++) {
      g.fillStyle = cols[i];
      g.beginPath();
      g.moveTo(cx, cy);
      g.arc(cx, cy, r, a0 + (i * PI) / 4, a0 + ((i + 1) * PI) / 4);
      g.fill();
      g.save();
      g.translate(cx, cy);
      g.rotate(a0 + (i * PI) / 4 + PI / 8);
      g.fillStyle = '#000';
      g.font = 'bold 16px sans-serif';
      g.fillText((i + 1) * 100 + ' $', 50, 6);
      g.restore();
    }
    g.fillStyle = '#fff';
    g.beginPath();
    g.moveTo(cx + r + 4, cy);
    g.lineTo(cx + r + 24, cy - 10);
    g.lineTo(cx + r + 24, cy + 10);
    g.fill();
    g.fillStyle = '#ffd600';
    g.font = 'bold 24px sans-serif';
    g.fillText('LA ROUE', 330, 60);
    g.fillText('CHANCEUSE', 315, 90);
    for (let i = 0; i < 3; i++) {
      g.fillStyle = ['#e91e63', '#2196f3', '#4caf50'][i];
      g.fillRect(320 + i * 55, 190, 40, 60);
      g.fillStyle = '#e8bf9c';
      g.beginPath();
      g.arc(340 + i * 55, 178, 14, 0, 7);
      g.fill();
    }
  } else {
    g.fillStyle = '#120018';
    g.fillRect(0, 0, W, H);
    for (let i = 0; i < 24; i++) {
      const h = 40 + Math.abs(Math.sin(T * (3 + i * 0.3) + i)) * 170;
      g.fillStyle = `hsl(${(i * 15 + T * 60) % 360},90%,55%)`;
      g.fillRect(10 + i * 21, H - 30 - h, 16, h);
    }
    g.fillStyle = '#fff';
    g.font = 'bold 20px sans-serif';
    g.fillText('♪ Palmarès Petiteville', 14, 28);
  }
  g.restore();
  g.fillStyle = 'rgba(0,0,0,0.5)';
  g.fillRect(W - 80, 6, 72, 26);
  g.fillStyle = '#7CFC00';
  g.font = 'bold 18px monospace';
  g.fillText('CH ' + (tvs.ch + 1), W - 74, 25);
  if (T < 0.35) {
    for (let i = 0; i < 2500; i++) {
      g.fillStyle = Math.random() < 0.5 ? '#fff' : '#000';
      g.fillRect(Math.random() * W, Math.random() * H, 3, 3);
    }
  }
  tvs.tx.needsUpdate = true;
}
/* texture à afficher : les postes baseball et football montrent la caméra en direct du stade avec le bandeau de score */
export function tvMap() {
  const k = TVC[tvs.ch][1];
  if (k === 'football' && FB.rt) return footTvTex();
  return k === 'baseball' && JUMBO.rt ? tvFeedTex() : tvs.tx;
}
export function tvOnSet(b) {
  tvInit();
  const m = b.tv,
    mp = tvMap();
  m.map = mp;
  m.emissiveMap = mp;
  m.color.set(0xffffff);
  m.emissive.set(0xffffff);
  m.emissiveIntensity = 0.85;
  m.needsUpdate = true;
  tvs.t0 = PV.t;
}
export function tvOffSet(b) {
  const m = b.tv;
  m.map = null;
  m.emissiveMap = null;
  m.color.set(0x050505);
  m.emissive.set(0);
  m.needsUpdate = true;
}
export function tvMenu() {
  $('menu').classList.add('tvm'); /* liste compacte en bas : la télé reste visible */
  panel(
    'Télé · choisis un poste',
    '<div class="gbtns">' +
      TVC.map(
        ([n], i) => `<button data-a="${i}" class="${tvs.ch === i ? 'on' : ''}"><b>${i + 1}. ${n}</b></button>`,
      ).join('') +
      '<button data-a="off"><b>⏻ Éteindre</b></button></div>',
    a => {
      if (a === 'off') {
        closeMenu();
        standUp();
        return;
      }
      tvs.ch = +a;
      tvs.t0 = PV.t;
      noise(0.15, 4000, 0.08);
      /* on garde la position du défilement de la liste (sinon elle revient au début) */
      const g = document.querySelector('#mlist .gbtns'),
        sx = g ? g.scrollLeft : 0;
      tvMenu();
      const g2 = document.querySelector('#mlist .gbtns');
      if (g2) g2.scrollLeft = sx;
    },
  );
}
