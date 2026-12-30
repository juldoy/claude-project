import * as THREE from 'three';
import { PV } from '../core/state.js';
import { kaching, noise, tone } from '../audio.js';
import { gc } from '../characters.js';
import { $, PI, scene } from '../core/engine.js';
import { M } from '../core/textures.js';
import { carCircles, toggleCar } from '../physics.js';
import { hud, toast } from '../ui/hud.js';
import { closeMenu } from '../ui/menus.js';
import { HY_MODELS } from '../vehicles/hyundai.js';
import { CASSY } from './dealer.js';
import { panel } from './casino.js';

/* ---------- ESSAI ROUTIER DE CASSY AUTO : une vraie mission en épreuves ----------
   3 parcours (Ville, Aéroport, Campagne), chacun une suite d'épreuves : points de passage (faisceau bleu), zone de
   vitesse limitée, slalom de cônes (portes à franchir, cônes qui revolent), radar de vitesse, freinage d'urgence
   (un ballon traverse la rue), contre-la-montre et stationnement final dans une case jaune. Pointage sur 100
   (accrochages, cônes, excès de vitesse… ; bonus radar, freinage, chrono, stationnement), médaille et rabais de
   Cassy (bronze 5 %, argent 7 %, or 10 %). Cassy commente. Records gardés (localStorage `pv_essai`).
   Étapes : cp (point), zone, slalom, radar, stop, park. ax = axe de la route ('x' ou 'z'), dir = sens de marche. */
const ES_PARK = { k: 'park', x: -21.5, z: -180, msg: 'Gare-toi dans la case jaune devant la porte' };
const ES_BACK = { k: 'cp', x: 2, z: -172, r: 10, msg: 'Retourne chez Cassy Auto' };
const esParcours = () => [
  {
    n: 'Ville',
    d: 'Zone de 40, rond-point, freinage d’urgence, stationnement',
    steps: [
      { k: 'cp', x: 0, z: -140, r: 9, msg: 'Sors du lot et prends la route vers le sud' },
      {
        k: 'zone',
        box: [-7, 7, -98, -14],
        lim: 40,
        x: 0,
        z: -12,
        msg: 'Zone de 40 km/h jusqu’au carrefour : respecte la limite',
      },
      { k: 'cp', x: 0, z: 30, r: 6, msg: 'Continue tout droit jusqu’au rond-point' },
      { k: 'cp', x: -5.2, z: 37, r: 3.2, msg: 'Fais le tour du rond-point par la droite' },
      { k: 'cp', x: 0, z: 42.2, r: 3.2, msg: 'Continue le tour' },
      { k: 'cp', x: 5.2, z: 37, r: 3.2, msg: 'Encore un bout' },
      { k: 'cp', x: 0, z: 31.4, r: 3.4, msg: 'Sors du rond-point vers le nord' },
      { k: 'stop', ax: 'z', dir: -1, trig: -14, line: -50, lane: 0, msg: 'Remonte vers le nord… reste alerte!' },
      ES_BACK,
      ES_PARK,
    ],
  },
  {
    n: 'Aéroport',
    d: 'Slalom de cônes, radar de vitesse, demi-tour, freinage',
    steps: [
      { k: 'cp', x: 0, z: -196, r: 9, msg: 'Prends la route de l’aéroport vers le nord' },
      {
        k: 'slalom',
        ax: 'z',
        dir: -1,
        line: 0,
        a: -207,
        n: 5,
        gap: 12,
        off: 2.1,
        half: 1.75,
        msg: 'Slalom! Passe entre chaque paire de cônes',
      },
      { k: 'radar', ax: 'z', dir: -1, at: -318, x: 0, msg: 'Plein gaz jusqu’au radar!' },
      { k: 'cp', x: 0, z: -337, r: 8, msg: 'Fais demi-tour dans le stationnement de l’aéroport' },
      { k: 'stop', ax: 'z', dir: 1, trig: -305, line: -268, lane: 2, msg: 'Redescends vers le sud… reste alerte!' },
      ES_BACK,
      ES_PARK,
    ],
  },
  {
    n: 'Campagne',
    d: 'Zone scolaire, contre-la-montre, slalom, freinage',
    steps: [
      { k: 'cp', x: 0, z: -100, r: 9, msg: 'Prends la route vers le sud' },
      { k: 'cp', x: -22, z: 0, r: 8, msg: 'Au carrefour, tourne vers l’ouest (route de la ferme)' },
      {
        k: 'zone',
        box: [-150, -74, -6, 6],
        lim: 30,
        x: -152,
        z: 0,
        msg: 'Zone scolaire : 30 km/h maximum',
      },
      { k: 'cp', x: -200, z: 0, r: 7, chrono: 1, msg: 'Contre-la-montre! Fonce aux 3 portes' },
      { k: 'cp', x: -250, z: 0, r: 7, msg: 'Porte 2' },
      { k: 'cp', x: -300, z: 0, r: 7, chrono: 2, msg: 'Dernière porte' },
      { k: 'cp', x: -332, z: 0, r: 8, msg: 'Fais demi-tour' },
      {
        k: 'slalom',
        ax: 'x',
        dir: 1,
        line: 0,
        a: -300,
        n: 5,
        gap: 13,
        off: 1.9,
        half: 1.6,
        msg: 'Slalom! Passe entre chaque paire de cônes',
      },
      { k: 'stop', ax: 'x', dir: 1, trig: -220, line: -182, lane: 1.9, msg: 'Retour en ville… reste alerte!' },
      { k: 'cp', x: 0, z: -40, r: 9, msg: 'Au carrefour, remonte vers le nord' },
      ES_BACK,
      ES_PARK,
    ],
  },
];
const ES_SAY = {
  bump: [
    'Cassy : « Ouch! Ma peinture! »',
    'Cassy : « Woh! On l’a pas encore payée, celle-là! »',
    'Cassy : « Mon cœur… doucement! »',
    'Cassy : « Je vais faire semblant que j’ai rien vu. »',
  ],
  fast: [
    'Cassy : « Ralentis, y a une limite! »',
    'Cassy : « Le pied léger, s’il te plaît! »',
    'Cassy : « Un policier va nous arrêter! »',
  ],
  cone: ['Cassy : « Un cône de moins! »', 'Cassy : « Pauvre petit cône… »', 'Cassy : « Les cônes, on les évite! »'],
  good: ['Cassy : « Belle conduite! »', 'Cassy : « T’es un pro! »', 'Cassy : « Wow, tu la maîtrises! »'],
};
const esPick = a => a[Math.floor(Math.random() * a.length)];
const MEDALS = [
  [108, 'or', '🥇', 0.1],
  [88, 'argent', '🥈', 0.07],
  [60, 'bronze', '🥉', 0.05],
];
const ES = { props: null, next: 0, rec: null, el: null, parcours: null };

/* ---------- accessoires (cônes, ballon, ligne d'arrêt, case de stationnement), cachés hors épreuve ---------- */
export function buildTestProps() {
  ES.parcours = esParcours();
  const hide = [-12, -0.5, -216];
  const coneG = gc('esCone', () => new THREE.ConeGeometry(0.24, 0.72, 12)),
    bandG = gc('esBand', () => new THREE.CylinderGeometry(0.13, 0.17, 0.12, 12)),
    baseG = gc('esBase', () => new THREE.BoxGeometry(0.5, 0.05, 0.5)),
    orange = M(0xff6d00, 0.6),
    white = M(0xffffff, 0.5);
  const cones = [];
  for (let i = 0; i < 12; i++) {
    const g = new THREE.Group();
    const c = new THREE.Mesh(coneG, orange);
    c.position.y = 0.41;
    c.castShadow = true;
    const b = new THREE.Mesh(bandG, white);
    b.position.y = 0.48;
    const s = new THREE.Mesh(baseG, orange);
    s.position.y = 0.025;
    g.add(c, b, s);
    g.position.set(...hide);
    g.visible = false;
    scene.add(g);
    cones.push(g);
  }
  const ball = new THREE.Mesh(
    gc('esBall', () => new THREE.SphereGeometry(0.36, 16, 12)),
    M(0xe53935, 0.4),
  );
  ball.position.set(...hide);
  ball.visible = false;
  scene.add(ball);
  const line = new THREE.Mesh(
    gc('esLine', () => new THREE.BoxGeometry(1, 0.02, 0.7)),
    M(0xd50000, 0.6),
  );
  line.position.set(...hide);
  line.visible = false;
  scene.add(line);
  /* case de stationnement : cadre jaune 2,9 × 5,4 m */
  const park = new THREE.Group(),
    ym = new THREE.MeshBasicMaterial({ color: 0xffd600 });
  for (const [w, d, x, z] of [
    [2.9, 0.16, 0, -2.7],
    [2.9, 0.16, 0, 2.7],
    [0.16, 5.4, -1.45, 0],
    [0.16, 5.4, 1.45, 0],
  ]) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, 0.02, d), ym);
    m.position.set(x, 0.04, z);
    park.add(m);
  }
  park.position.set(ES_PARK.x, 0, ES_PARK.z);
  park.visible = false;
  scene.add(park);
  ES.props = { cones, ball, line, park, hide };
  /* crochet de test : épreuve en cours */
  if (window.__PV_TEST)
    window.__essai = () => CASSY.test && { i: CASSY.test.step, st: CASSY.test.P.steps[CASSY.test.step] };
}

/* ---------- départ ---------- */
/* kiosque : modèle puis parcours */
export function pickParcours(mi, drive) {
  const rec = records();
  panel(
    'Essai routier · ' + HY_MODELS[mi].n + ' · choisis ton parcours',
    '<div class="gbtns">' +
      ES.parcours
        .map(
          (p, i) =>
            `<button data-a="${i}"><b>${p.n}</b><span>${rec[i] ? 'Record ' + rec[i] + ' pts' : 'Nouveau'}</span><small>${p.d}</small></button>`,
        )
        .join('') +
      '</div>',
    a => {
      if (!ES.parcours[+a]) return;
      ES.next = +a;
      drive(mi);
    },
  );
}
export function driveLot(mi) {
  closeMenu();
  const k = CASSY.lot[mi];
  if (!k || PV.driving) return;
  const [x, z, h] = k.userData.spawn,
    u = k.userData;
  k.position.set(x, 0, z);
  k.rotation.set(0, h, 0);
  u.h = h;
  u.vx = u.vz = u.w = u.vf = 0;
  u.testDone = false;
  PV.player.position.set(x, 0, z);
  toggleCar();
}
export function startTest(k) {
  const mi = k.userData.lot,
    pi = ES.next;
  /* monter directement dans une auto du lot : le parcours suivant y passe à son tour */
  ES.next = (pi + 1) % ES.parcours.length;
  const P = ES.parcours[pi];
  CASSY.test = {
    k,
    mi,
    pi,
    P,
    step: -1,
    t0: PV.t,
    away: 0,
    score: 100,
    log: [],
    bumpT: PV.bumpT || 0,
    sayT: 0,
    px: k.position.x,
    pz: k.position.z,
    hits: 0,
    cones: 0,
    goodT: PV.t + 25,
  };
  tone(880, 0.12, 0, 'sine', 0.07);
  tone(1175, 0.18, 0.14, 'sine', 0.07);
  nextStep(
    'Essai routier de la ' +
      HY_MODELS[mi].n +
      ' · parcours ' +
      P.n +
      ' (' +
      P.steps.length +
      ' épreuves). Cassy t’accompagne et te note! ',
  );
}
function esHud(R) {
  /* affiché dans la pastille du lieu (en haut à droite), remise par hud() à la fin */
  if (!ES.el) ES.el = $('place');
  const s = Math.round(PV.t - R.t0),
    st = R.P.steps[R.step] || {};
  let extra = '';
  if (st.k === 'zone') extra = ' · max ' + st.lim + ' km/h';
  if (R.chrono) extra = ' · chrono ' + (PV.t - R.chrono).toFixed(1) + ' s';
  ES.el.textContent =
    'Essai ' +
    R.P.n +
    ' · ' +
    Math.min(R.step + 1, R.P.steps.length) +
    '/' +
    R.P.steps.length +
    ' · ' +
    Math.floor(s / 60) +
    ':' +
    String(s % 60).padStart(2, '0') +
    ' · ' +
    Math.max(0, Math.round(R.score)) +
    ' pts' +
    extra;
}
function hideProps() {
  const { cones, ball, line, park, hide } = ES.props;
  for (const c of cones) {
    c.visible = false;
    c.position.set(...hide);
    c.rotation.set(0, 0, 0);
    c.userData.fly = null;
    c.userData.down = false;
  }
  ball.visible = line.visible = park.visible = false;
  ball.position.set(...hide);
  line.position.set(...hide);
}
/* passe à l'épreuve suivante et installe ses accessoires */
function nextStep(pre) {
  const R = CASSY.test;
  R.step++;
  const st = R.P.steps[R.step];
  if (!st) return endTest(true);
  const { cones, ball, line, park } = ES.props,
    beam = CASSY.beam;
  ball.visible = line.visible = park.visible = false;
  beam.visible = true;
  R.sub = { i: 0 };
  const along = (ax, a, lat) => (ax === 'z' ? [lat, a] : [a, lat]);
  if (st.k === 'cp' || st.k === 'zone' || st.k === 'radar') {
    const [bx, bz] = st.k === 'radar' ? along(st.ax, st.at, st.x) : [st.x, st.z];
    beam.position.set(bx, 13, bz);
    beam.material.color.setHex(st.k === 'radar' ? 0xffab00 : st.k === 'zone' ? 0x66bb6a : 0x29b6f6);
    if (st.chrono === 1) R.chronoArm = true;
  } else if (st.k === 'slalom') {
    /* portes alternées : 2 cônes par porte, centrées à ±off de la ligne */
    for (const c of cones) c.visible = false;
    for (let g = 0; g < st.n; g++) {
      const a = st.a + st.dir * g * st.gap,
        side = g % 2 ? 1 : -1,
        mid = st.line + side * st.off;
      for (const s of [-1, 1]) {
        const c = cones[g * 2 + (s > 0 ? 1 : 0)];
        const [x, z] = along(st.ax, a, mid + s * st.half);
        c.position.set(x, 0, z);
        c.rotation.set(0, 0, 0);
        c.userData.fly = null;
        c.userData.down = false;
        c.visible = true;
      }
    }
    const [bx, bz] = along(st.ax, st.a, st.line - st.off);
    beam.position.set(bx, 13, bz);
    beam.material.color.setHex(0xff6d00);
  } else if (st.k === 'stop') {
    beam.visible = false;
    R.sub.armed = false;
  } else if (st.k === 'park') {
    park.visible = true;
    beam.position.set(st.x, 13, st.z);
    beam.material.color.setHex(0xffd600);
  }
  tone(988, 0.12, 0, 'sine', 0.07);
  toast(
    (pre || '') +
      'Épreuve ' +
      (R.step + 1) +
      '/' +
      R.P.steps.length +
      ' : ' +
      st.msg +
      (/[.!?]$/.test(st.msg) ? '' : '.'),
    pre ? 7000 : 0,
  );
  esHud(R);
}
function pts(R, d, why) {
  R.score += d;
  R.log.push((d > 0 ? '+' : '') + Math.round(d) + ' ' + why);
}
function esSay(R, list, force) {
  if (!force && PV.t - R.sayT < 3) return;
  R.sayT = PV.t;
  toast(esPick(list));
}
function endTest(ok) {
  const R = CASSY.test;
  CASSY.test = null;
  CASSY.beam.visible = false;
  CASSY.beam.material.color.setHex(0x29b6f6);
  hideProps();
  hud();
  R.k.userData.testDone = true;
  if (!ok) return toast('Essai routier annulé. L’auto retourne dans le lot.');
  const dt = Math.round(PV.t - R.t0),
    m = HY_MODELS[R.mi],
    sc = Math.max(0, Math.round(R.score)),
    md = MEDALS.find(x => sc >= x[0]);
  const rec = records(),
    best = sc > (rec[R.pi] || 0);
  if (best) {
    rec[R.pi] = sc;
    try {
      localStorage.setItem('pv_essai', JSON.stringify(rec));
    } catch {
      /* stockage plein ou désactivé : record gardé pour la partie */
    }
  }
  const sum = R.log.length ? ' (' + R.log.slice(-4).join(', ') + ')' : '';
  if (!md) {
    tone(330, 0.3, 0, 'triangle', 0.08);
    tone(262, 0.4, 0.3, 'triangle', 0.08);
    return toast(
      'Essai ' +
        R.P.n +
        ' : ' +
        sc +
        ' pts en ' +
        dt +
        ' s' +
        sum +
        '. Cassy : « Euh… on réessaie? Pas de rabais cette fois-ci. »',
      10000,
    );
  }
  if ((CASSY.tested[R.mi] || 0) < md[3]) CASSY.tested[R.mi] = md[3];
  if (CASSY.deal && CASSY.deal.mi === R.mi && !CASSY.deal.price) CASSY.deal = null;
  kaching();
  if (md[1] === 'or') [784, 988, 1175, 1568].forEach((f, i) => tone(f, 0.16, 0.12 * i, 'square', 0.04));
  toast(
    md[2] +
      ' Médaille d’' +
      md[1] +
      '! Essai ' +
      R.P.n +
      ' : ' +
      sc +
      ' pts en ' +
      dt +
      ' s' +
      (best ? ' · nouveau record!' : '') +
      sum +
      '. Cassy : « La ' +
      m.n +
      ', elle te plaît? Je t’offre ' +
      Math.round(md[3] * 100) +
      ' % de rabais. »',
    11000,
  );
}
function records() {
  if (!ES.rec) {
    try {
      ES.rec = JSON.parse(localStorage.getItem('pv_essai') || '{}') || {};
    } catch {
      ES.rec = {};
    }
  }
  return ES.rec;
}
/* ---------- chaque image pendant l'essai ---------- */
export function testTick(dt) {
  const R = CASSY.test,
    k = R.k,
    inIt = PV.driving && PV.car === k;
  flyCones(dt);
  if (!inIt) {
    R.away += dt;
    if (R.away > 15) endTest(false);
    return;
  }
  R.away = 0;
  const u = k.userData,
    kmh = Math.abs(u.vf || 0) * 5,
    x = k.position.x,
    z = k.position.z,
    st = R.P.steps[R.step];
  /* accrochages (murs, autos) */
  if (PV.bumpT && PV.bumpT > R.bumpT + 1.2 && PV.bumpSp >= 4) {
    R.bumpT = PV.bumpT;
    R.hits++;
    R.goodT = PV.t + 25;
    pts(R, -8, 'accrochage');
    noise(0.15, 300, 0.1);
    esSay(R, ES_SAY.bump, true);
  } else if (PV.bumpT > R.bumpT) R.bumpT = PV.bumpT;
  /* compliment après 25 s sans faute */
  if (PV.t > R.goodT && kmh > 15) {
    R.goodT = PV.t + 40;
    esSay(R, ES_SAY.good);
  }
  if (st.k === 'cp' || st.k === 'zone') {
    if (st.k === 'zone') {
      const [x0, x1, z0, z1] = st.box;
      if (x > x0 && x < x1 && z > z0 && z < z1 && kmh > st.lim + 4) {
        R.sub.over = (R.sub.over || 0) + dt;
        if (R.sub.over > 0.5) {
          R.sub.over = 0;
          pts(R, -2, 'excès de vitesse');
          esSay(R, ES_SAY.fast);
        }
      }
    }
    if (Math.hypot(x - st.x, z - st.z) < (st.r || 9)) {
      if (R.chronoArm) {
        R.chronoArm = false;
        R.chrono = PV.t;
      }
      if (st.chrono === 2 && R.chrono) {
        const t = PV.t - R.chrono,
          par = 100 / Math.max(8, u.max * 0.8) + 2.5,
          b = Math.round(Math.max(0, Math.min(10, (10 * (par * 1.8 - t)) / (par * 0.8))));
        R.chrono = 0;
        pts(R, b, 'chrono');
        return nextStep('Chrono : ' + t.toFixed(1) + ' s (+' + b + ')! ');
      }
      return nextStep(st.k === 'zone' ? (R.log.some(l => l.includes('vitesse')) ? '' : 'Limite respectée! ') : '');
    }
  } else if (st.k === 'radar') {
    if (crossed(R, st.ax, st.at, st.dir)) {
      const r = kmh / (u.max * 5),
        b = Math.round(Math.max(0, Math.min(10, ((r - 0.55) / 0.4) * 10)));
      pts(R, b, 'radar');
      tone(1400, 0.08, 0, 'square', 0.05);
      return nextStep('📸 Radar : ' + Math.round(kmh) + ' km/h (+' + b + ')! ');
    }
  } else if (st.k === 'slalom') slalom(R, st, x, z);
  else if (st.k === 'stop') stopStep(R, st, x, z, kmh, dt);
  else if (st.k === 'park') {
    const fx = Math.sin(u.h),
      fz = Math.cos(u.h),
      dx = x - st.x,
      dz = z - st.z,
      lon = Math.abs(dx * fx + dz * fz),
      lat = Math.abs(dx * fz - dz * fx),
      ali = Math.abs(fz);
    if (lat < 0.75 && lon < 1.3 && ali > 0.9 && kmh < 2) {
      R.sub.still = (R.sub.still || 0) + dt;
      if (R.sub.still > 0.6) {
        const b = Math.round(Math.max(0, 10 - lat * 6 - lon * 3 - (1 - ali) * 40));
        pts(R, b, 'stationnement');
        return nextStep('Bien garée! (+' + b + ') ');
      }
    } else R.sub.still = 0;
    if (Math.hypot(dx, dz) < 6 && kmh < 2 && !R.sub.hint && (lat >= 0.75 || ali <= 0.9)) {
      R.sub.hint = true;
      toast('Cassy : « Recule et replace-toi bien droit dans la case. »');
    }
  }
  R.px = x;
  R.pz = z;
  if (PV.t - (R.hudT || 0) > 0.25) {
    R.hudT = PV.t;
    esHud(R);
  }
}
/* la ligne `at` sur l'axe `ax` vient d'être franchie dans le sens `dir` */
function crossed(R, ax, at, dir) {
  const p = (ax === 'z' ? R.pz : R.px) - at,
    c = (ax === 'z' ? R.k.position.z : R.k.position.x) - at;
  return dir < 0 ? p > 0 && c <= 0 : p < 0 && c >= 0;
}
function slalom(R, st, x, z) {
  const { cones } = ES.props;
  /* cônes frappés : ils revolent */
  for (const [cx, cz] of carCircles(R.k))
    for (let i = 0; i < st.n * 2; i++) {
      const c = cones[i];
      if (c.userData.fly || c.userData.down) continue;
      const ddx = c.position.x - cx,
        ddz = c.position.z - cz,
        d = Math.hypot(ddx, ddz);
      if (d < R.k.userData.rad * 0.9 + 0.2) {
        const u = R.k.userData,
          sp = Math.max(4, Math.hypot(u.vx, u.vz));
        c.userData.fly = { vx: (ddx / d) * 2 + u.vx * 0.8, vz: (ddz / d) * 2 + u.vz * 0.8, vy: 2 + sp * 0.25, t: 0 };
        R.cones++;
        pts(R, -5, 'cône');
        noise(0.12, 1200, 0.08);
        esSay(R, ES_SAY.cone);
      }
    }
  /* porte franchie : la voiture doit passer entre ses deux cônes */
  const g = R.sub.i;
  if (g >= st.n) return;
  const a = st.a + st.dir * g * st.gap;
  if (crossed(R, st.ax, a, st.dir)) {
    const side = g % 2 ? 1 : -1,
      mid = st.line + side * st.off,
      lat = (st.ax === 'z' ? x : z) - mid;
    if (Math.abs(lat) > st.half + 0.2) {
      pts(R, -5, 'porte manquée');
      toast('Porte ' + (g + 1) + ' manquée!');
    } else tone(1046 + g * 120, 0.08, 0, 'sine', 0.06);
    R.sub.i++;
    if (R.sub.i >= st.n) {
      const ok = !R.log.slice(-st.n * 3).some(l => l.includes('cône') || l.includes('porte'));
      if (ok) pts(R, 5, 'slalom parfait');
      return nextStep(ok ? 'Slalom parfait (+5)! ' : 'Slalom terminé. ');
    }
    const n2 = st.a + st.dir * (g + 1) * st.gap,
      s2 = (g + 1) % 2 ? 1 : -1,
      lat2 = st.line + s2 * st.off;
    CASSY.beam.position.set(st.ax === 'z' ? lat2 : n2, 13, st.ax === 'z' ? n2 : lat2);
  }
}
function flyCones(dt) {
  for (const c of ES.props.cones) {
    const f = c.userData.fly;
    if (!f) continue;
    f.t += dt;
    f.vy -= 14 * dt;
    c.position.x += f.vx * dt;
    c.position.z += f.vz * dt;
    c.position.y += f.vy * dt;
    c.rotation.x += 9 * dt;
    c.rotation.z += 6 * dt;
    if (c.position.y <= 0 && f.vy < 0) {
      c.position.y = 0.12;
      c.rotation.set(PI / 2, Math.random() * 6, 0);
      c.userData.fly = null;
      c.userData.down = true;
    }
  }
}
/* freinage d'urgence : passé `trig`, un ballon roule dans la rue devant ; il faut s'arrêter avant la ligne rouge */
function stopStep(R, st, x, z, kmh, dt) {
  const { ball, line } = ES.props,
    S = R.sub,
    along = (a, lat) => (st.ax === 'z' ? [lat, a] : [a, lat]);
  if (!S.armed) {
    if (!crossed(R, st.ax, st.trig, st.dir)) return;
    S.armed = true;
    S.t = 0;
    const [lx, lz] = along(st.line, 0);
    line.position.set(lx, 0.03, lz);
    line.scale.set(st.ax === 'z' ? 8 : 1, 1, st.ax === 'z' ? 1 : 8 / 0.7);
    line.rotation.y = 0;
    line.visible = true;
    const [bx, bz] = along(st.line + st.dir * 1.6, -5);
    ball.position.set(bx, 0.36, bz);
    ball.visible = true;
    tone(1568, 0.1, 0, 'square', 0.06);
    tone(1568, 0.1, 0.15, 'square', 0.06);
    toast('⚠ Un ballon roule dans la rue! FREINE avant la ligne rouge!', 3000);
    return;
  }
  S.t += dt;
  /* le ballon traverse lentement, puis s'en va */
  const lat = -5 + Math.min(10, S.t * 2.6),
    [bx, bz] = along(st.line + st.dir * 1.6, lat);
  ball.position.set(bx, 0.36, bz);
  ball.rotation.z -= dt * 7;
  const pos = st.ax === 'z' ? z : x,
    toLine = (st.line - pos) * st.dir,
    front = R.k.userData.len / 2;
  if (S.done) {
    if (S.t > S.done + 1.5) nextStep(S.msg);
    return;
  }
  if (toLine - front < 0) {
    pts(R, -15, 'freinage raté');
    noise(0.2, 400, 0.12);
    S.done = S.t;
    S.msg = 'Cassy : « Le ballon!! On l’a frappé! » ';
    ball.visible = false;
    return;
  }
  if (kmh < 3) {
    const gap = toLine - front,
      b = gap < 4 ? 5 : gap < 10 ? 3 : 1;
    pts(R, b, 'freinage');
    S.done = S.t;
    S.msg = (gap < 4 ? 'Freinage parfait' : 'Bien freiné') + ' (+' + b + ')! ';
    tone(1318, 0.12, 0, 'sine', 0.07);
  }
}
