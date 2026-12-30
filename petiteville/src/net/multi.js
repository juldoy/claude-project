/* ---------- multijoueur (première version) ----------
   Jusqu'à 4 joueurs dans une partie, rejointe avec un code de 4 lettres. Chaque appareil fait tourner son propre jeu
   (passants, circulation, missions, argent restent locaux) et dessine les autres joueurs : on n'échange que la
   position, le look, l'auto conduite et la pose (rotations des bras/jambes du squelette de commande, donc les gestes,
   danses, poses assises suivent sans code spécial). Graphismes allégés et complets se mélangent sans problème.
   Serveur : Cloudflare Worker + Durable Object (server/worker.js), un simple relais.
   Sans serveur (hors ligne, en panne), le jeu solo continue normalement : rien n'est créé tant qu'on ne rejoint pas.
   Les avatars sont des `person()` ordinaires : `updateNpcBodies` les habille du corps réaliste allégé (priorité
   `npcFarOk`), comme un passant de plus. */
import * as THREE from 'three';
import { PV } from '../core/state.js';
import { $, scene } from '../core/engine.js';
import { person } from '../characters.js';
import { CARS, makeCar } from '../vehicles/car.js';
import { plook } from '../places/buildings.js';
import { indoorPeople } from '../npcs/indoor.js';
import { panel } from '../places/casino.js';
import { closeMenu } from '../ui/menus.js';
import { toast } from '../ui/hud.js';

const SERVER = 'wss://petiteville-multi.doyon-julien.workers.dev';
const SEND_MS = 125; /* 8 envois/s au plus (forfait gratuit : ~17 h de jeu à 4 par jour) */
const BEAT_MS = 2000; /* immobile : un envoi toutes les 2 s */
const STALE_MS = 10000; /* un joueur actif envoie au moins toutes les 2 s */
const DELAY_MS = 200; /* les autres sont affichés avec 0,2 s de retard pour glisser entre deux messages */
const CODE_CH = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
/* état de la connexion */
export const MP = {
  pingI: 0,
  paused: false,
  ws: null,
  code: '',
  id: '',
  name: '',
  want: false,
  tries: 0,
  sentT: 0,
  last: '',
  lookS: '',
  lookT: 0,
};
/* autres joueurs : id → { name, look, g (avatar), car, tag, buf: [[t, état]...], inside } */
export let PEERS = null; /* Map, créée dans init() */

const r2 = v => Math.round(v * 100) / 100;
function server() {
  const q = new URLSearchParams(location.search).get('mp'); /* tests : ?mp=ws://127.0.0.1:8799 */
  return q || SERVER;
}
function saveMp() {
  try {
    localStorage.setItem('pv_mp', JSON.stringify({ code: MP.code, name: MP.name, on: MP.want }));
  } catch (e) {}
}
function lookOut() {
  const L = {};
  for (const k in plook) if (typeof plook[k] !== 'object' || plook[k] === null) L[k] = plook[k];
  return L;
}

/* ---------- connexion ---------- */
export function mpJoin(code) {
  code = String(code || '')
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '');
  if (code.length < 3 || code.length > 8) return toast('Code de partie invalide.');
  mpLeave(true);
  MP.code = code;
  MP.want = true;
  MP.tries = 0;
  saveMp();
  open();
}
function open() {
  let ws;
  try {
    ws = new WebSocket(server() + '/room/' + MP.code);
  } catch (e) {
    return lost();
  }
  MP.ws = ws;
  ws.onopen = () => {
    MP.tries = 0;
    clearInterval(MP.pingI);
    /* signe de vie toutes les 5 s (réponse automatique du serveur, gratuite) : un joueur muet 25 s est retiré */
    MP.pingI = setInterval(() => ws.readyState === 1 && ws.send('{"t":"ping"}'), 5000);
    MP.lookS = JSON.stringify(lookOut());
    ws.send(JSON.stringify({ t: 'hi', name: MP.name || 'Joueur', look: JSON.parse(MP.lookS) }));
  };
  ws.onmessage = e => {
    let o;
    try {
      o = JSON.parse(e.data);
    } catch (er) {
      return;
    }
    onMsg(o);
  };
  ws.onclose = () => {
    clearInterval(MP.pingI);
    if (MP.ws !== ws) return;
    MP.ws = null;
    MP.id = '';
    clearPeers();
    lost();
  };
  ws.onerror = () => {};
}
function lost() {
  badge();
  if (!MP.want) return;
  if (++MP.tries > 5) {
    MP.want = false;
    saveMp();
    badge();
    return toast('Multijoueur : serveur injoignable. Le jeu solo continue.');
  }
  if (MP.tries === 1) toast('Multijoueur : connexion perdue, je réessaie…');
  setTimeout(() => MP.want && !MP.ws && open(), 1000 * MP.tries * MP.tries);
}
export function mpLeave(quiet) {
  MP.want = false;
  MP.paused = false;
  clearInterval(MP.pingI);
  const ws = MP.ws;
  MP.ws = null;
  MP.id = '';
  if (ws)
    try {
      ws.close(1000);
    } catch (e) {}
  clearPeers();
  saveMp();
  badge();
  if (!quiet) toast('Tu as quitté la partie.');
}
function onMsg(o) {
  if (o.t === 'welcome') {
    const first = !MP.id;
    MP.id = o.id;
    for (const p of o.peers || []) {
      if (!PEERS.has(p.id)) addPeer(p.id, p.name, p.look);
      if (p.s) push(p.id, p.s);
    }
    if (first)
      toast(`Partie ${MP.code} : ${PEERS.size ? PEERS.size + ' autre(s) joueur(s) déjà là' : 'en attente des autres'}`);
    badge();
  } else if (o.t === 'join') {
    const old = PEERS.get(o.id);
    if (old) {
      /* nouveau look : on refait l'avatar, on garde le reste */
      const buf = old.buf;
      dropPeer(o.id);
      addPeer(o.id, o.name, o.look).buf = buf;
    } else {
      addPeer(o.id, o.name, o.look);
      toast(`${o.name} a rejoint la partie`);
    }
    badge();
  } else if (o.t === 's') push(o.id, o);
  else if (o.t === 'leave') {
    const p = PEERS.get(o.id);
    if (p) toast(`${p.name} a quitté la partie`);
    dropPeer(o.id);
    badge();
  } else if (o.t === 'full') {
    MP.want = false;
    saveMp();
    toast('Cette partie est pleine (4 joueurs maximum).');
  }
}

/* ---------- avatars ---------- */
function nameTag(name) {
  const cv = document.createElement('canvas');
  cv.width = 256;
  cv.height = 64;
  const x = cv.getContext('2d');
  x.font = 'bold 34px "Lilita One", sans-serif';
  const w = Math.min(248, x.measureText(name).width + 28);
  x.fillStyle = 'rgba(20,30,60,0.75)';
  x.beginPath();
  if (x.roundRect) x.roundRect(128 - w / 2, 8, w, 48, 24);
  else x.rect(128 - w / 2, 8, w, 48);
  x.fill();
  x.fillStyle = '#fff';
  x.textAlign = 'center';
  x.textBaseline = 'middle';
  x.fillText(name, 128, 33, 240);
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(cv), depthWrite: false }));
  s.scale.set(1.2, 0.3, 1);
  s.userData.mpTag = true;
  return s;
}
function addPeer(id, name, look) {
  const L = Object.assign({}, plook, look || {}),
    cw = PV.curWhere;
  PV.curWhere = -1; /* sinon person() l'inscrit comme « gens de l'intérieur » du bâtiment courant */
  const g = person(L.shirt, L.pants, L.skin, L.hair, !!L.fem, {
    plain: true,
    build: L.build,
    top: L.top,
    style: L.style,
    beard: L.beard,
    hat: L.hat,
    hatC: L.hatC,
    shades: L.shades,
    chain: L.chain,
    shoe: L.shoe,
    skirt: L.skirt,
    hoops: L.hoops,
    belt: L.belt,
    bracelet: L.bracelet,
    uniform: L.uniform,
    swim: !!L.swim,
    bikini: !!L.swim && !!L.fem,
  });
  PV.curWhere = cw;
  const ix = indoorPeople.findIndex(q => q.g === g);
  if (ix >= 0) indoorPeople.splice(ix, 1);
  g.rotation.order = 'YXZ';
  g.visible = false; /* caché (et loin de l'origine) jusqu'au premier état reçu */
  g.position.set(0, -50, 0);
  g.userData.npcFarOk = true; /* habillé en priorité, visible de loin */
  g.userData.mpPeer = id;
  const tag = nameTag(String(name || 'Joueur'));
  tag.position.set(0, 2.15, 0);
  g.add(tag);
  const p = { id, name: String(name || 'Joueur'), look: L, g, tag, car: null, carK: '', buf: [], inside: -1 };
  PEERS.set(id, p);
  return p;
}
function dropPeer(id) {
  const p = PEERS.get(id);
  if (!p) return;
  PEERS.delete(id);
  scene.remove(p.g);
  p.tag.material.map.dispose();
  p.tag.material.dispose();
  if (p.car) scene.remove(p.car);
}
function clearPeers() {
  for (const id of [...PEERS.keys()]) dropPeer(id);
}
function push(id, s) {
  const p = PEERS.get(id);
  if (!p) return;
  p.buf.push([performance.now(), s]);
  if (p.buf.length > 12) p.buf.shift();
}
/* obstacles pour physics.js `blocked` : on ne traverse pas les autres joueurs ni leurs autos */
export function peerBlocked(x, z, r) {
  if (!PEERS.size) return false;
  const me = PV.driving && PV.car ? PV.car.position : PV.player.position;
  for (const p of PEERS.values()) {
    if (p.inside !== PV.inside) continue;
    const o = p.car && p.car.visible ? p.car : p.g.visible ? p.g : null;
    if (!o || o.position.y > 2.2 + (PV.deckY || 0)) continue;
    const rr = r + (o === p.car ? 1.1 : 0.35),
      dx = x - o.position.x,
      dz = z - o.position.z;
    if (dx * dx + dz * dz >= rr * rr) continue;
    /* déjà collés (arrivée dans la partie) : on peut s'éloigner, pas se rapprocher */
    const mx = me.x - o.position.x,
      mz = me.z - o.position.z;
    if (mx * mx + mz * mz < rr * rr && dx * dx + dz * dz >= mx * mx + mz * mz) continue;
    return true;
  }
  return false;
}

/* ---------- envoi de mon état ---------- */
function myState() {
  const P = PV.player,
    u = P.userData,
    b = [];
  for (const a of u.arms) {
    b.push(r2(a.rotation.x), r2(a.rotation.y), r2(a.rotation.z));
    const f = a.userData.fore;
    if (f) b.push(r2(f.rotation.x), r2(f.rotation.y), r2(f.rotation.z));
    else b.push(0, 0, 0);
  }
  for (const l of u.legs) b.push(r2(l.rotation.x), r2(l.rotation.y), r2(l.rotation.z));
  const s = {
    t: 's',
    p: [r2(P.position.x), r2(P.position.y), r2(P.position.z)],
    r: [r2(P.rotation.x), r2(P.rotation.y), r2(P.rotation.z)],
    b,
    v: P.visible ? 1 : 0,
    i: PV.inside,
  };
  const k = PV.driving && PV.car;
  if (k) {
    const ty = CARS[k.userData.type] ? k.userData.type : 'berline',
      col = k.userData.bodyMat ? k.userData.bodyMat.color.getHex() : 0x888888;
    s.c = [
      ty,
      col,
      r2(k.position.x),
      r2(k.position.y),
      r2(k.position.z),
      r2(k.rotation.x),
      r2(k.rotation.y),
      r2(k.rotation.z),
    ];
  }
  return s;
}
function sendState(now) {
  const ws = MP.ws;
  if (!ws || ws.readyState !== 1 || !MP.id) return;
  /* look changé (boutique, salon, maillot) : on le renvoie (vérifié 1 fois/s) */
  if (now - MP.lookT > 1000) {
    MP.lookT = now;
    const ls = JSON.stringify(lookOut());
    if (ls !== MP.lookS) {
      MP.lookS = ls;
      ws.send(JSON.stringify({ t: 'hi', name: MP.name || 'Joueur', look: JSON.parse(ls) }));
    }
  }
  if (now - MP.sentT < SEND_MS) return;
  const s = JSON.stringify(myState());
  if (s === MP.last && now - MP.sentT < BEAT_MS) return;
  MP.last = s;
  MP.sentT = now;
  ws.send(s);
}

/* ---------- affichage des autres (interpolation) ---------- */
const lerpA = (a, b, k) => {
  let d = b - a;
  while (d > Math.PI) d -= 2 * Math.PI;
  while (d < -Math.PI) d += 2 * Math.PI;
  return a + d * k;
};
function showPeer(p, now) {
  const buf = p.buf;
  if (!buf.length) return;
  /* plus rien reçu depuis 10 s (joueur parti sans prévenir) : on le cache au lieu de le laisser figé */
  const stale = now - buf[buf.length - 1][0] > STALE_MS;
  if (stale !== !!p.stale) {
    p.stale = stale;
    badge();
  }
  if (stale) {
    p.g.visible = false;
    if (p.car) p.car.visible = false;
    return;
  }
  const rt = now - DELAY_MS;
  while (buf.length > 2 && buf[1][0] <= rt) buf.shift();
  let A = buf[0][1],
    B = A,
    k = 0;
  if (buf.length > 1 && buf[0][0] <= rt) {
    B = buf[1][1];
    k = Math.min(1, (rt - buf[0][0]) / Math.max(1, buf[1][0] - buf[0][0]));
    /* téléportation (entrée dans un bâtiment, saut de plus de 15 m) : pas de glissade */
    if (A.i !== B.i || Math.hypot(A.p[0] - B.p[0], A.p[2] - B.p[2]) > 15) k = 1;
  }
  const g = p.g;
  p.inside = B.i;
  const here = B.i === PV.inside;
  g.visible = here && !!B.v;
  if (g.visible) {
    g.position.set(A.p[0] + (B.p[0] - A.p[0]) * k, A.p[1] + (B.p[1] - A.p[1]) * k, A.p[2] + (B.p[2] - A.p[2]) * k);
    g.rotation.set(lerpA(A.r[0], B.r[0], k), lerpA(A.r[1], B.r[1], k), lerpA(A.r[2], B.r[2], k));
    const u = g.userData;
    let j = 0;
    const set = (o, n) => {
      if (o)
        o.rotation.set(lerpA(A.b[n], B.b[n], k), lerpA(A.b[n + 1], B.b[n + 1], k), lerpA(A.b[n + 2], B.b[n + 2], k));
    };
    if (A.b && B.b && A.b.length === 18 && B.b.length === 18) {
      for (const a of u.arms) {
        set(a, j);
        set(a.userData.fore, j + 3);
        j += 6;
      }
      for (const l of u.legs) {
        set(l, j);
        j += 3;
      }
    }
  }
  /* auto conduite */
  const c = B.c,
    ca = A.c && A.c[0] === (c && c[0]) ? A.c : c;
  if (c && here) {
    const key = c[0] + ':' + c[1];
    if (!p.car || p.carK !== key) {
      if (p.car) scene.remove(p.car);
      p.car = makeCar(c[1], CARS[c[0]] ? c[0] : 'berline');
      p.car.userData.mpPeer = p.id;
      p.carK = key;
    }
    const K = p.car;
    K.visible = true;
    K.position.set(ca[2] + (c[2] - ca[2]) * k, ca[3] + (c[3] - ca[3]) * k, ca[4] + (c[4] - ca[4]) * k);
    K.rotation.set(lerpA(ca[5], c[5], k), lerpA(ca[6], c[6], k), lerpA(ca[7], c[7], k));
    K.userData.h = K.rotation.y;
  } else if (p.car) p.car.visible = false;
}

/* appelé à chaque image depuis loop() (avant l'habillage des PNJ, qui recopie les poses) */
export function updateMulti() {
  if (!MP.ws && !PEERS.size) return;
  const now = performance.now();
  sendState(now);
  for (const p of PEERS.values()) showPeer(p, now);
}

/* ---------- interface ---------- */
const live = () => [...PEERS.values()].filter(p => !p.stale).length;
function badge() {
  const e = $('mpb');
  if (!e) return;
  const on = MP.want && MP.code;
  e.hidden = !on;
  if (on) e.textContent = (MP.id ? '👥 ' : '⏳ ') + MP.code + ' · ' + (MP.id ? live() + 1 : '…');
}
export function mpPanel() {
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const on = MP.want && MP.code;
  const who = [...PEERS.values()]
    .filter(p => !p.stale)
    .map(p => esc(p.name))
    .join(', ');
  panel(
    'Multijoueur',
    (on
      ? `<p class="gres">Partie <b>${MP.code}</b> · ${MP.id ? live() + 1 + ' joueur(s)' : 'connexion…'}${who ? '<br>Avec : ' + who : ''}</p>` +
        '<p class="gres">Donne ce code à tes amis (4 joueurs maximum).</p>' +
        '<button data-a="leave"><b>Quitter la partie</b></button>'
      : '<p class="gres">Jouez à 4 maximum : chacun garde ses passants, ses missions et son argent.</p>') +
      `<p><input id="mpname" maxlength="16" placeholder="Ton nom" value="${esc(MP.name)}" style="font-size:18px;padding:8px;width:60%;border-radius:10px;border:0"></p>` +
      (on
        ? ''
        : '<button data-a="new"><b>Créer une partie</b><span>nouveau code</span></button>' +
          `<p><input id="mpcode" maxlength="8" placeholder="CODE" autocapitalize="characters" autocomplete="off" value="${esc(MP.code)}" style="font-size:22px;padding:8px;width:40%;border-radius:10px;border:0;text-transform:uppercase;letter-spacing:3px"></p>` +
          '<button data-a="join"><b>Rejoindre avec ce code</b></button>'),
    a => {
      const nm = $('mpname');
      if (nm) MP.name = nm.value.trim().slice(0, 16);
      if (a === 'new') {
        let c = '';
        for (let i = 0; i < 4; i++) c += CODE_CH[Math.floor(Math.random() * CODE_CH.length)];
        mpJoin(c);
      } else if (a === 'join') mpJoin(($('mpcode') || {}).value);
      else if (a === 'leave') mpLeave();
      saveMp();
      if (a === 'new' || a === 'join' || a === 'leave') closeMenu();
    },
  );
}

export function init() {
  PEERS = new Map();
  const b = document.createElement('button');
  b.id = 'mpb';
  b.hidden = true;
  b.onclick = e => {
    e.stopPropagation();
    mpPanel();
  };
  document.body.appendChild(b);
  try {
    const sv = JSON.parse(localStorage.getItem('pv_mp') || 'null');
    if (sv) {
      MP.name = sv.name || '';
      MP.code = sv.code || '';
      /* Safari a rechargé l'onglet en pleine partie : on y retourne */
      if (sv.on && MP.code) setTimeout(() => mpJoin(MP.code), 1500);
    }
  } catch (e) {}
  if (!MP.name) MP.name = 'Joueur ' + Math.floor(10 + Math.random() * 90);
  /* app en arrière-plan (iPhone verrouillé, autre app) : on quitte proprement la salle pour ne pas rester figé chez
     les autres, et on revient tout seul au retour */
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      if (!MP.ws) return;
      const ws = MP.ws;
      MP.ws = null;
      MP.id = '';
      MP.paused = true;
      clearInterval(MP.pingI);
      try {
        ws.close(1000);
      } catch (e) {}
      clearPeers();
      badge();
    } else if (MP.paused) {
      MP.paused = false;
      if (MP.want && !MP.ws) {
        MP.tries = 0;
        open();
      }
    }
  });
}
