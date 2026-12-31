import * as THREE from 'three';
import { PV } from '../core/state.js';
import { noise, tone } from '../audio.js';
import { PI, scene } from '../core/engine.js';
import { M, once, tex } from '../core/textures.js';
import { person, walkAnim } from '../characters.js';

/* ---------- Les Gardiens Boréals : équipe de héros ORIGINALE du quartier général (heroHQ.js) ----------
   Demande de Jul (31 déc. 2026). Noms, costumes, emblème et pouvoirs inventés pour Petiteville (aucun personnage
   existant). Chaque héros = person() en combinaison (`top:'long'`) + accessoires (cape, emblème, tiare, épaulettes)
   et un effet de pouvoir animé (meshes créés au build, à la position du héros, montrés pendant le pouvoir).
   Rien ne s'exécute au chargement du module. */

export const HERO_DEFS = [
  {
    id: 'aurore',
    n: 'Aurore',
    fem: true,
    suit: 0x00897b,
    pants: 0x004d40,
    boot: 0xffd54f,
    skin: 0xdeaa80,
    hair: 0x1a1a1a,
    style: 'long',
    cape: 0x7e57c2,
    tiara: 0xffd54f,
    power: 'aurora',
    line: 'Les aurores veillent sur Petiteville. Personne ne passe!',
    pw: 'rubans d’aurore et lévitation',
  },
  {
    id: 'basalte',
    n: 'Basalte',
    suit: 0x37383d,
    pants: 0x26272b,
    boot: 0xff6d00,
    skin: 0xbb7d52,
    hair: 0x111111,
    style: 'buzz',
    build: 'muscle',
    h: 1.14,
    pads: 0xff6d00,
    power: 'quake',
    line: 'Le sol m’obéit. Recule un peu… BOUM!',
    pw: 'onde de choc de lave',
  },
  {
    id: 'volta',
    n: 'Volta',
    fem: true,
    suit: 0xfdd835,
    pants: 0x212121,
    boot: 0x212121,
    skin: 0xf1d2b6,
    hair: 0xf5f5f5,
    style: 'pony',
    visor: true,
    power: 'volt',
    line: 'Un petit 10 000 volts pour bien commencer la journée!',
    pw: 'éclairs entre les mains',
  },
  {
    id: 'givre',
    n: 'Givre',
    suit: 0xe3f2fd,
    pants: 0x90caf9,
    boot: 0x42a5f5,
    skin: 0xe8bf9c,
    hair: 0xcfd8dc,
    style: 'short',
    cape: 0x64b5f6,
    power: 'ice',
    line: 'On garde la tête froide, même en plein été.',
    pw: 'cristaux de glace',
  },
  {
    id: 'brasier',
    n: 'Brasier',
    suit: 0xc62828,
    pants: 0x4e1010,
    boot: 0xff9100,
    skin: 0xcd9466,
    hair: 0x3b1a0a,
    style: 'short',
    beard: 'stubble',
    pads: 0xff9100,
    power: 'fire',
    line: 'Attention, c’est chaud! Je vise la cible du fond.',
    pw: 'boules de feu',
  },
  {
    id: 'ombre',
    n: 'Ombre-Lune',
    fem: true,
    suit: 0x1a1f3d,
    pants: 0x0d1024,
    boot: 0xb0bec5,
    skin: 0xf1d2b6,
    hair: 0xb0bec5,
    style: 'bob',
    cape: 0x283593,
    power: 'blink',
    line: 'Tu me vois… et maintenant, tu ne me vois plus.',
    pw: 'téléportation dans l’ombre',
  },
  {
    id: 'zephyr',
    n: 'Zéphyr',
    suit: 0x2e7d32,
    pants: 0xf5f5f5,
    boot: 0xffffff,
    skin: 0xdeaa80,
    hair: 0xc58b3a,
    style: 'short',
    visor: true,
    power: 'speed',
    line: 'Trois tours du QG en deux secondes. Chronomètre-moi!',
    pw: 'super vitesse',
  },
  {
    id: 'sylve',
    n: 'Sylve',
    fem: true,
    suit: 0x558b2f,
    pants: 0x5d4037,
    boot: 0x5d4037,
    skin: 0xcd9466,
    hair: 0x8d4a1f,
    style: 'long',
    tiara: 0x9ccc65,
    power: 'vines',
    line: 'Regarde : une graine, et hop, un jardin!',
    pw: 'lianes et fleurs',
  },
  {
    id: 'echo',
    n: 'Écho',
    fem: true,
    suit: 0x8e24aa,
    pants: 0x4a148c,
    boot: 0xe1bee7,
    skin: 0xbb7d52,
    hair: 0x111111,
    style: 'bun',
    power: 'sound',
    line: 'Bienvenue au QG des Gardiens Boréals! Fais comme chez toi.',
    pw: 'ondes sonores',
  },
  {
    id: 'prisme',
    n: 'Dr Prisme',
    suit: 0xf5f5f5,
    pants: 0x37474f,
    boot: 0x00bcd4,
    skin: 0xf1d2b6,
    hair: 0x9e9e9e,
    style: 'slick',
    beard: 'goatee',
    shades: true,
    power: 'holo',
    line: 'Mes hologrammes calculent 3 milliards de choses par seconde.',
    pw: 'écrans holographiques',
  },
  {
    id: 'maree',
    n: 'Marée',
    suit: 0x1565c0,
    pants: 0x0d47a1,
    boot: 0x4dd0e1,
    skin: 0xbb7d52,
    hair: 0x111111,
    style: 'buzz',
    build: 'fit',
    cape: 0x00acc1,
    power: 'water',
    line: 'Une bulle d’eau? Je peux en faire une grosse comme un autobus.',
    pw: 'sphère d’eau',
  },
  {
    id: 'gravitas',
    n: 'Gravitas',
    fem: true,
    suit: 0x4527a0,
    pants: 0x1a0f3d,
    boot: 0x9575cd,
    skin: 0xe8bf9c,
    hair: 0x5d2a8a,
    style: 'pony',
    pads: 0x9575cd,
    power: 'gravity',
    line: 'La gravité? Juste une suggestion.',
    pw: 'objets qui flottent',
  },
];

/* emblème de l'équipe : étoile polaire à 8 branches dorée sur un ciel marine, arc d'aurore vert et violet */
export function emblemTex() {
  return once('hqEmblem', () =>
    tex((g, S) => {
      const c = S / 2;
      g.fillStyle = '#0d1b3d';
      g.fillRect(0, 0, S, S);
      g.lineWidth = S * 0.05;
      const au = g.createLinearGradient(0, S * 0.2, S, S * 0.5);
      au.addColorStop(0, '#26c6da');
      au.addColorStop(0.5, '#69f0ae');
      au.addColorStop(1, '#b388ff');
      g.strokeStyle = au;
      g.beginPath();
      g.arc(c, S * 0.95, S * 0.62, PI * 1.2, PI * 1.8);
      g.stroke();
      g.fillStyle = '#ffd54f';
      g.beginPath();
      for (let k = 0; k < 16; k++) {
        const a = (k / 16) * PI * 2 - PI / 2,
          long = k % 4 === 0,
          r = k % 2 ? S * 0.09 : long ? S * 0.4 : S * 0.24;
        g.lineTo(c + Math.cos(a) * r, c + Math.sin(a) * r);
      }
      g.closePath();
      g.fill();
      g.strokeStyle = '#ffd54f';
      g.lineWidth = S * 0.035;
      g.beginPath();
      g.arc(c, c, S * 0.46, 0, PI * 2);
      g.stroke();
    }),
  );
}
export function emblemMat() {
  return once('hqEmbM', () => {
    const t = emblemTex();
    return new THREE.MeshStandardMaterial({ map: t, emissiveMap: t, emissive: 0xffffff, emissiveIntensity: 0.35 });
  });
}
const CAPE = {};
export function capeMat(c) {
  return (CAPE[c] ||= new THREE.MeshStandardMaterial({ color: c, roughness: 0.55, side: THREE.DoubleSide }));
}
/* cape : trapèze légèrement courbé, pivot au haut (épaules) ; `w` = largeur aux épaules */
export function capeGeo(w = 0.42, len = 1.05) {
  return once('capeG' + w + len, () => {
    const gg = new THREE.PlaneGeometry(1, 1, 4, 6),
      p = gg.attributes.position;
    for (let k = 0; k < p.count; k++) {
      const u = p.getX(k) + 0.5,
        v = 0.5 - p.getY(k) /* 0 en haut, 1 en bas */,
        wd = w + v * 0.38,
        x = (u - 0.5) * wd;
      p.setXYZ(k, x, -v * len, -0.06 * Math.cos((u - 0.5) * PI) - v * 0.05);
    }
    gg.computeVertexNormals();
    return gg;
  });
}
const add = (o, x, y, z, parent) => {
  o.position.set(x, y, z);
  parent.add(o);
  return o;
};
const basic = (c, op = 0.85, addB = false) =>
  new THREE.MeshBasicMaterial({
    color: c,
    transparent: true,
    opacity: op,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: addB ? THREE.AdditiveBlending : THREE.NormalBlending,
  });

/* ---------- fabrication d'un héros ---------- */
export function makeHero(d, x, z, rot) {
  if (!TV.v)
    Object.assign(TV, {
      v: new THREE.Vector3(),
      e: new THREE.Euler(),
      up: new THREE.Vector3(0, 1, 0),
      p: new THREE.Vector3(),
      q: new THREE.Vector3(),
    });
  const g = person(d.suit, d.pants, d.skin, d.hair, !!d.fem, {
    top: 'long',
    skirt: false,
    plain: true,
    shoe: d.boot,
    style: d.style,
    build: d.build || (d.fem ? 'fit' : 'fit'),
    h: d.h || 1,
    beard: d.beard || false,
    hat: false,
    shades: !!(d.visor || d.shades),
    chain: false,
    bracelet: false,
    hoops: false,
    shape: d.fem ? 'curvyM' : undefined,
  });
  g.position.set(x, 0, z);
  g.rotation.y = rot;
  g.userData.noShove = true;
  const em = new THREE.Mesh(
    once('hqEmbG', () => new THREE.CircleGeometry(0.075, 20)),
    emblemMat(),
  );
  add(em, 0, 1.24, d.fem ? 0.215 : 0.185, g).rotation.x = d.fem ? -0.35 : -0.12;
  let cape = null;
  if (d.cape) {
    cape = add(new THREE.Mesh(capeGeo(), capeMat(d.cape)), 0, 1.44, -0.16, g);
    cape.rotation.x = 0.12;
  }
  if (d.tiara) {
    const t = new THREE.Mesh(
      once('hqTiara', () => new THREE.TorusGeometry(0.11, 0.012, 6, 20, PI)),
      M(d.tiara, 0.3, 0.6),
    );
    add(t, 0, 1.7, 0.01, g).rotation.x = -0.25;
  }
  if (d.pads)
    for (const s of [-1, 1]) {
      const p = new THREE.Mesh(
        once('hqPad', () => new THREE.SphereGeometry(0.1, 10, 6, 0, PI * 2, 0, PI / 2)),
        M(d.pads, 0.4, 0.3),
      );
      p.scale.set(1.25, 0.55, 1.1);
      add(p, s * 0.25, 1.39, 0, g);
    }
  const H = {
    d,
    g,
    home: { x, z, rot },
    cape,
    st: 0,
    pt: 0,
    next: 3 + Math.random() * 6,
    show: 0,
    fx: null,
    path: null,
  };
  H.fx = FX[d.power] ? FX[d.power].build(H) : null;
  return H;
}

/* position (monde) de la main i du héros selon les rotations du bras de commande (sans matrixWorld) */
const TV = { v: null, e: null, up: null, p: null, q: null }; /* vecteurs de travail (créés au 1er héros) */
export function handPos(H, i, out) {
  const g = H.g,
    a = g.userData.arms[i];
  out.set(0, -0.62, 0).applyEuler(TV.e.copy(a.rotation));
  out.x += (i ? 1 : -1) * 0.24;
  out.y += 1.33;
  out.multiplyScalar(g.scale.x).applyAxisAngle(TV.up, g.rotation.y).add(g.position);
  return out;
}
/* point devant le héros (distance f, hauteur y) */
export function frontPos(H, f, y, out) {
  const g = H.g;
  return out.set(g.position.x + Math.sin(g.rotation.y) * f, y, g.position.z + Math.cos(g.rotation.y) * f);
}
function armsSet(g, lx, lz, rx, rz) {
  const A = g.userData.arms;
  A[0].rotation.set(lx, 0, -lz - 0.08);
  A[1].rotation.set(rx, 0, rz + 0.08);
}
const env = (u, a = 0.15, b = 0.2) => Math.max(0, Math.min(1, u / a, (1 - u) / b)); /* montée/descente 0..1 */

/* ---------- effets de pouvoir : build(H) crée les meshes (à la position du héros), run(H, u, t, k) anime
   (u = avancement 0..1 du pouvoir, k = 1 démonstration demandée par le joueur), off(H) cache ---------- */
const FX = {
  aurora: {
    build(H) {
      const rib = [0x26c6da, 0x69f0ae, 0xb388ff].map(c => {
        const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1, 1, 18), basic(c, 0.55, true));
        m.position.copy(H.g.position);
        m.visible = false;
        m.userData.fx = 1;
        scene.add(m);
        return m;
      });
      return { rib };
    },
    run(H, u, t) {
      const e = env(u),
        g = H.g;
      g.position.y = e * (0.45 + Math.sin(t * 2.2) * 0.08);
      armsSet(g, -0.5 * e, 1.3 * e, -0.5 * e, 1.3 * e);
      H.fx.rib.forEach((m, i) => {
        m.visible = e > 0.02;
        m.position.set(g.position.x, 0, g.position.z);
        const p = m.geometry.attributes.position;
        for (let k = 0; k < p.count; k++) {
          const v = Math.floor(k / 2) / 18,
            side = k % 2 ? 1 : -1,
            a = t * 1.7 + i * 2.09 + v * 4.2,
            r = (0.55 + v * 0.35) * (0.4 + e * 0.6);
          p.setXYZ(k, Math.cos(a) * r, 0.15 + v * 2.4 * e + side * 0.1, Math.sin(a) * r);
        }
        p.needsUpdate = true;
        m.geometry.computeBoundingSphere();
        m.material.opacity = 0.55 * e;
      });
    },
    off(H) {
      H.fx.rib.forEach(m => (m.visible = false));
      H.g.position.y = 0;
    },
  },
  quake: {
    build(H) {
      const ring = new THREE.Mesh(new THREE.RingGeometry(0.8, 1, 40), basic(0xff6d00, 0.8, true));
      ring.rotation.x = -PI / 2;
      ring.position.set(H.g.position.x, 0.04, H.g.position.z);
      ring.visible = false;
      scene.add(ring);
      const rocks = [];
      for (let k = 0; k < 5; k++) {
        const r = new THREE.Mesh(
          once('hqRock', () => new THREE.DodecahedronGeometry(0.16)),
          M(0x4e342e, 0.9),
        );
        r.position.set(H.g.position.x, -0.3, H.g.position.z);
        r.visible = false;
        scene.add(r);
        rocks.push(r);
      }
      const glow = new THREE.Mesh(new THREE.CircleGeometry(1.4, 24), basic(0xff3d00, 0.5, true));
      glow.rotation.x = -PI / 2;
      glow.position.set(H.g.position.x, 0.03, H.g.position.z);
      glow.visible = false;
      scene.add(glow);
      return { ring, rocks, glow, hit: false };
    },
    run(H, u, t, k) {
      const g = H.g,
        F = H.fx;
      if (u < 0.35) {
        const a = u / 0.35;
        armsSet(g, -2.9 * a, 0.2, -2.9 * a, 0.2);
        g.position.y = Math.sin(a * PI) * 0.25;
        F.hit = false;
      } else {
        const b = Math.min(1, (u - 0.35) / 0.08);
        armsSet(g, -2.9 + 2.3 * b, 0.25, -2.9 + 2.3 * b, 0.25);
        g.position.y = 0;
        if (!F.hit) {
          F.hit = true;
          if (nearHero(g, 14)) {
            noise(0.5, 120, 0.3 * (k ? 1 : 0.5));
            tone(55, 0.5, 0, 'sine', 0.2 * (k ? 1 : 0.5));
          }
        }
        const w = (u - 0.35) / 0.65,
          R = 0.6 + w * (k ? 6 : 4);
        F.ring.visible = F.glow.visible = true;
        F.ring.scale.setScalar(R);
        F.ring.material.opacity = 0.85 * (1 - w);
        F.glow.material.opacity = 0.55 * (1 - w);
        F.rocks.forEach((r, i) => {
          const a = i * 1.26 + 0.3,
            d = 0.9 + w * 2.2,
            hgt = Math.max(-0.3, Math.sin(Math.min(1, w * 1.6) * PI) * 1.3 - 0.05);
          r.visible = true;
          r.position.set(g.position.x + Math.cos(a) * d, hgt, g.position.z + Math.sin(a) * d);
          r.rotation.set(t * 3 + i, t * 2, 0);
        });
      }
    },
    off(H) {
      const F = H.fx;
      F.ring.visible = F.glow.visible = false;
      F.rocks.forEach(r => (r.visible = false));
      H.g.position.y = 0;
    },
  },
  volt: {
    build(H) {
      return boltFx(H, 0xfff176, 14);
    },
    run(H, u, t, k) {
      const e = env(u, 0.1, 0.15),
        F = H.fx;
      armsSet(H.g, -1.45 * e, 0.25 * e, -1.45 * e, 0.25 * e);
      handPos(H, 0, F.a);
      handPos(H, 1, F.b);
      if (H.aim) F.c.copy(H.aim);
      else frontPos(H, 4, 1.3, F.c);
      F.hand.forEach((h, i) => {
        h.visible = e > 0.05;
        h.position.copy(i ? F.b : F.a);
        h.scale.setScalar(0.6 + Math.random() * 0.6);
      });
      if (PV.t - F.last > 0.06) {
        F.last = PV.t;
        const mid = TV.v.copy(F.a).add(F.b).multiplyScalar(0.5);
        boltPath(F, 0, 7, F.a, F.b, 0.08);
        boltPath(F, 7, 7, mid, F.c, u > 0.3 && e > 0.5 ? 0.25 : 0);
        if (k && nearHero(H.g, 12) && Math.random() < 0.5) noise(0.05, 5000, 0.05);
      }
      F.seg.forEach((s, i) => (s.visible = e > 0.3 && (i < 7 || u > 0.3)));
    },
    off(H) {
      H.fx.seg.forEach(s => (s.visible = false));
      H.fx.hand.forEach(s => (s.visible = false));
    },
  },
  ice: {
    build(H) {
      const cr = [];
      const m = new THREE.MeshStandardMaterial({
        color: 0xb3e5fc,
        emissive: 0x4fc3f7,
        emissiveIntensity: 0.5,
        roughness: 0.1,
        metalness: 0.2,
        transparent: true,
        opacity: 0.85,
      });
      for (let k = 0; k < 7; k++) {
        const c = new THREE.Mesh(
          once('hqIce', () => new THREE.ConeGeometry(0.12, 0.9, 5)),
          m,
        );
        c.position.copy(H.g.position);
        c.visible = false;
        scene.add(c);
        cr.push(c);
      }
      const frost = new THREE.Mesh(new THREE.CircleGeometry(1.2, 24), basic(0xe1f5fe, 0.6));
      frost.rotation.x = -PI / 2;
      frost.position.set(H.g.position.x, 0.035, H.g.position.z);
      frost.visible = false;
      scene.add(frost);
      return { cr, frost, p: new THREE.Vector3() };
    },
    run(H, u, t, k) {
      const e = env(u, 0.3, 0.25),
        F = H.fx;
      armsSet(H.g, -1.3 * e, 0.1, -1.5 * e, -0.15 * e);
      frontPos(H, 1.6, 0, F.p);
      F.frost.visible = true;
      F.frost.position.set(F.p.x, 0.035, F.p.z);
      F.frost.scale.setScalar(0.3 + e * (k ? 1.4 : 0.9));
      F.frost.material.opacity = 0.6 * e;
      F.cr.forEach((c, i) => {
        const a = i * 0.9 + H.g.rotation.y,
          d = i ? 0.25 + (i % 3) * 0.18 : 0,
          s = e * (k ? 1.3 : 0.9) * (i ? 0.6 + (i % 2) * 0.4 : 1.2);
        c.visible = s > 0.03;
        c.scale.set(s, s, s);
        c.position.set(F.p.x + Math.cos(a) * d, 0.45 * s, F.p.z + Math.sin(a) * d);
        c.rotation.set(Math.cos(a) * 0.35 * (i ? 1 : 0), 0, Math.sin(a) * 0.35 * (i ? 1 : 0));
      });
    },
    off(H) {
      H.fx.cr.forEach(c => (c.visible = false));
      H.fx.frost.visible = false;
    },
  },
  fire: {
    build(H) {
      const ball = () => {
        const b = new THREE.Mesh(
          once('hqFire', () => new THREE.SphereGeometry(0.13, 12, 8)),
          basic(0xff6d00, 0.9, true),
        );
        const c = new THREE.Mesh(
          once('hqFireC', () => new THREE.SphereGeometry(0.07, 8, 6)),
          basic(0xffeb3b, 1, true),
        );
        b.add(c);
        b.position.copy(H.g.position);
        b.visible = false;
        scene.add(b);
        return b;
      };
      const boom = new THREE.Mesh(
        once('hqBoom', () => new THREE.SphereGeometry(0.5, 14, 10)),
        basic(0xff7043, 0.7, true),
      );
      boom.position.copy(H.g.position);
      boom.visible = false;
      scene.add(boom);
      return { hb: [ball(), ball()], shot: ball(), boom, a: new THREE.Vector3(), c: new THREE.Vector3(), snd: 0 };
    },
    run(H, u, t, k) {
      const F = H.fx,
        e = env(u, 0.12, 0.1);
      const throwU = 0.45;
      if (u < throwU) armsSet(H.g, -1.2 * e, 0.3, -1.6 * e - u * 1.5, -0.1);
      else armsSet(H.g, -1.2 * e, 0.3, -1.5 * e, -0.05);
      F.hb.forEach((b, i) => {
        b.visible = e > 0.05 && !(i === 1 && u > throwU);
        handPos(H, i, b.position);
        b.scale.setScalar((0.7 + Math.sin(t * 25 + i) * 0.2) * (k ? 1.5 : 1));
      });
      if (H.aim) F.c.copy(H.aim);
      else frontPos(H, 5, 1.3, F.c);
      if (u > throwU && u < 0.75) {
        const w = (u - throwU) / 0.3;
        if (!F.snd && nearHero(H.g, 12)) noise(0.4, 900, k ? 0.12 : 0.05);
        F.snd = 1;
        handPos(H, 1, F.a);
        F.shot.visible = true;
        F.shot.position.lerpVectors(F.a, F.c, w);
        F.shot.scale.setScalar(k ? 2 : 1.4);
      } else F.shot.visible = false;
      if (u >= 0.75) {
        const w = (u - 0.75) / 0.25;
        F.boom.visible = true;
        F.boom.position.copy(F.c);
        F.boom.scale.setScalar(0.3 + w * (k ? 2.6 : 1.8));
        F.boom.material.opacity = 0.75 * (1 - w);
      } else {
        F.boom.visible = false;
        if (u < throwU) F.snd = 0;
      }
    },
    off(H) {
      const F = H.fx;
      F.hb.forEach(b => (b.visible = false));
      F.shot.visible = F.boom.visible = false;
    },
  },
  blink: {
    build(H) {
      const ring = new THREE.Mesh(new THREE.RingGeometry(0.3, 0.7, 30), basic(0x7c4dff, 0.8, true));
      ring.rotation.x = -PI / 2;
      ring.position.set(H.g.position.x, 0.05, H.g.position.z);
      ring.visible = false;
      scene.add(ring);
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 2.2, 20, 1, true), basic(0x311b92, 0.45, true));
      col.position.set(H.g.position.x, 1.1, H.g.position.z);
      col.visible = false;
      scene.add(col);
      return { ring, col, moved: false, spots: H.d.blinkTo || [], idx: 0 };
    },
    run(H, u, t, k) {
      const F = H.fx,
        g = H.g,
        s0 = g.userData.hs;
      /* disparaît (rétrécit) dans une colonne d'ombre, réapparaît ailleurs */
      const out = Math.min(1, u / 0.3),
        back = Math.max(0, (u - 0.5) / 0.3);
      let s = 1;
      if (u < 0.4) s = 1 - out;
      else if (u < 0.5) s = 0.001;
      else s = Math.min(1, back);
      if (u >= 0.4 && !F.moved && F.spots.length) {
        F.moved = true;
        F.idx = (F.idx + 1) % F.spots.length;
        const [x, z, r] = F.spots[F.idx];
        g.position.set(x, 0, z);
        g.rotation.y = r;
        if (k && nearHero(g, 14)) tone(180, 0.4, 0, 'sine', 0.12);
      }
      if (u < 0.4) F.moved = false;
      g.scale.setScalar(Math.max(0.001, s) * s0);
      F.ring.visible = F.col.visible = true;
      F.ring.position.set(g.position.x, 0.05, g.position.z);
      F.col.position.set(g.position.x, 1.1, g.position.z);
      const fade = 1 - s;
      F.ring.scale.setScalar(0.6 + fade * 1.4);
      F.ring.material.opacity = 0.9 * fade;
      F.col.material.opacity = 0.5 * fade;
      armsSet(g, -0.4, 0.5, -0.4, 0.5);
    },
    off(H) {
      H.fx.ring.visible = H.fx.col.visible = false;
      H.g.scale.setScalar(H.g.userData.hs);
    },
  },
  speed: {
    /* Zéphyr court en ovale (heroHQ.js fournit H.lap) ; traînée de rubans verts derrière lui */
    build(H) {
      const tr = [];
      for (let k = 0; k < 12; k++) {
        const m = new THREE.Mesh(
          once('hqTrail', () => new THREE.BoxGeometry(0.08, 1.2, 0.6)),
          basic(0x76ff03, 0.5, true),
        );
        m.position.set(H.g.position.x, 0.9, H.g.position.z);
        m.visible = false;
        scene.add(m);
        tr.push(m);
      }
      return { tr, hist: [], a: 0 };
    },
    run() {},
    off() {},
  },
  vines: {
    build(H) {
      const vines = [],
        fl = [];
      for (let k = 0; k < 6; k++) {
        const v = new THREE.Group(),
          st = new THREE.Mesh(
            once('hqVine', () => new THREE.CylinderGeometry(0.03, 0.05, 1, 6)),
            M(0x33691e, 0.8),
          );
        st.position.y = 0.5;
        v.add(st);
        const lf = new THREE.Mesh(
          once('hqLeaf', () => new THREE.SphereGeometry(0.09, 6, 4)),
          M(0x7cb342, 0.7),
        );
        lf.scale.set(1.6, 0.4, 0.9);
        lf.position.set(0.08, 0.6, 0);
        v.add(lf);
        v.position.copy(H.g.position);
        v.visible = false;
        scene.add(v);
        vines.push(v);
        const f = new THREE.Mesh(
          once('hqFlower', () => new THREE.SphereGeometry(0.1, 8, 6)),
          M([0xff4081, 0xffeb3b, 0xffffff, 0xff7043, 0xba68c8, 0xffeb3b][k], 0.5),
        );
        f.scale.y = 0.6;
        f.position.copy(H.g.position);
        f.visible = false;
        scene.add(f);
        fl.push(f);
      }
      return { vines, fl, p: new THREE.Vector3() };
    },
    run(H, u, t, k) {
      const F = H.fx,
        e = env(u, 0.35, 0.2);
      armsSet(H.g, -0.9 * e, 0.4 * e, -0.9 * e, 0.4 * e);
      frontPos(H, 1.1, 0, F.p);
      F.vines.forEach((v, i) => {
        const a = (i / 6) * PI * 2 + H.g.rotation.y,
          hgt = e * (k ? 2.2 : 1.5) * (0.6 + (i % 3) * 0.2);
        v.visible = hgt > 0.05;
        v.position.set(F.p.x + Math.cos(a) * 0.4, 0, F.p.z + Math.sin(a) * 0.4);
        v.scale.set(1, Math.max(0.01, hgt), 1);
        v.rotation.set(Math.sin(t * 1.5 + i) * 0.2, a, Math.cos(t * 1.3 + i) * 0.15);
        const f = F.fl[i];
        f.visible = e > 0.6;
        f.position.set(v.position.x + Math.sin(v.rotation.z) * -hgt, hgt, v.position.z + Math.sin(v.rotation.x) * hgt);
        f.scale.setScalar(Math.max(0.01, (e - 0.6) * 2.5));
        f.scale.y *= 0.6;
      });
    },
    off(H) {
      H.fx.vines.forEach(v => (v.visible = false));
      H.fx.fl.forEach(v => (v.visible = false));
    },
  },
  sound: {
    build(H) {
      const rings = [];
      for (let k = 0; k < 4; k++) {
        const r = new THREE.Mesh(
          once('hqSnd', () => new THREE.TorusGeometry(0.4, 0.025, 6, 32)),
          basic(0xe040fb, 0.8, true),
        );
        r.position.copy(H.g.position);
        r.visible = false;
        scene.add(r);
        rings.push(r);
      }
      return { rings, p: new THREE.Vector3(), snd: -1 };
    },
    run(H, u, t, k) {
      const F = H.fx,
        e = env(u, 0.1, 0.1);
      armsSet(H.g, -1.5 * e, 0.35 * e, -1.5 * e, 0.35 * e);
      const n = Math.floor(u * 6);
      if (k && n !== F.snd && nearHero(H.g, 12)) {
        F.snd = n;
        tone(520 + n * 90, 0.18, 0, 'sine', 0.08);
      }
      F.rings.forEach((r, i) => {
        const w = (u * 3 + i / 4) % 1;
        frontPos(H, 0.5 + w * (k ? 5 : 3.5), 1.35, r.position);
        r.rotation.y = H.g.rotation.y;
        r.scale.setScalar(0.4 + w * (k ? 3 : 2));
        r.material.opacity = 0.85 * (1 - w) * e;
        r.visible = e > 0.05;
      });
    },
    off(H) {
      H.fx.rings.forEach(r => (r.visible = false));
    },
  },
  holo: {
    build(H) {
      const t2 = once('hqHoloT', () =>
          tex((g, S) => {
            g.fillStyle = 'rgba(0,40,60,1)';
            g.fillRect(0, 0, S, S);
            g.strokeStyle = '#4dd0e1';
            g.lineWidth = 3;
            g.strokeRect(6, 6, S - 12, S - 12);
            g.fillStyle = '#80deea';
            for (let k = 0; k < 9; k++) g.fillRect(20, 26 + k * 24, 40 + ((k * 53) % 150), 8);
            g.beginPath();
            g.arc(S * 0.72, S * 0.7, S * 0.16, 0, PI * 2);
            g.stroke();
          }, 128),
        ),
        mat = new THREE.MeshBasicMaterial({
          map: t2,
          transparent: true,
          opacity: 0.6,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          side: THREE.DoubleSide,
        });
      const pn = [];
      for (let k = 0; k < 4; k++) {
        const p = new THREE.Mesh(
          once('hqHoloG', () => new THREE.PlaneGeometry(0.55, 0.4)),
          mat,
        );
        p.position.set(H.g.position.x, 1.4, H.g.position.z);
        scene.add(p);
        pn.push(p);
      }
      return { pn, mat };
    },
    idle: true,
    run(H, u, t, k) {
      const F = H.fx,
        e = u < 0 ? 0 : env(u, 0.2, 0.2),
        g = H.g;
      if (u >= 0) armsSet(g, -1.2 * e, 0.6 * e, -1.2 * e, 0.6 * e);
      F.pn.forEach((p, i) => {
        const a = t * (0.4 + e * 2.5) + (i / 4) * PI * 2,
          r = 0.85 + e * (k ? 1.1 : 0.6);
        p.visible = true;
        p.position.set(
          g.position.x + Math.cos(a) * r,
          1.45 + Math.sin(t * 1.3 + i) * 0.08 + e * 0.3,
          g.position.z + Math.sin(a) * r,
        );
        p.lookAt(g.position.x, p.position.y, g.position.z);
      });
    },
    off(H) {
      const g = H.g;
      armsSet(g, 0, 0, 0, 0);
    },
  },
  water: {
    build(H) {
      const ball = new THREE.Mesh(
        once('hqWater', () => new THREE.SphereGeometry(0.3, 18, 12)),
        new THREE.MeshStandardMaterial({
          color: 0x29b6f6,
          roughness: 0.05,
          metalness: 0.1,
          transparent: true,
          opacity: 0.7,
          emissive: 0x01579b,
          emissiveIntensity: 0.4,
        }),
      );
      ball.position.set(H.g.position.x, 1.2, H.g.position.z);
      scene.add(ball);
      const drops = [];
      for (let k = 0; k < 6; k++) {
        const d = new THREE.Mesh(
          once('hqDrop', () => new THREE.SphereGeometry(0.08, 8, 6)),
          ball.material,
        );
        d.position.copy(ball.position);
        d.visible = false;
        scene.add(d);
        drops.push(d);
      }
      return { ball, drops };
    },
    idle: true,
    run(H, u, t, k) {
      const F = H.fx,
        g = H.g,
        e = u < 0 ? 0 : env(u, 0.2, 0.25);
      armsSet(g, -1.1 - e * 0.6, 0.25, -1.1 - e * 0.6, 0.25);
      const c = frontPos(H, 0.5 + e * 0.3, 1.25 + e * 0.6, F.ball.position);
      const s = 1 + e * (k ? 1.6 : 0.9);
      F.ball.scale.set(s * (1 + Math.sin(t * 6) * 0.06), s * (1 + Math.cos(t * 5) * 0.06), s);
      F.ball.visible = true;
      F.drops.forEach((d, i) => {
        const a = t * 3 + (i / 6) * PI * 2,
          r = 0.5 + e * 1.1;
        d.visible = e > 0.1;
        d.position.set(c.x + Math.cos(a) * r, c.y + Math.sin(a * 2) * 0.2, c.z + Math.sin(a) * r);
      });
    },
    off(H) {
      H.fx.drops.forEach(d => (d.visible = false));
    },
  },
  gravity: {
    build(H) {
      const items = [];
      const g = H.g;
      for (let k = 0; k < 4; k++) {
        const it = new THREE.Mesh(
          once('hqCrate' + (k % 2), () =>
            k % 2 ? new THREE.BoxGeometry(0.55, 0.55, 0.55) : new THREE.DodecahedronGeometry(0.3),
          ),
          M(k % 2 ? 0x8d6e63 : 0x607d8b, 0.8),
        );
        it.castShadow = true;
        const a = g.rotation.y + (k - 1.5) * 0.7,
          x = g.position.x + Math.sin(a) * 1.6,
          z = g.position.z + Math.cos(a) * 1.6;
        it.position.set(x, k % 2 ? 0.275 : 0.24, z);
        it.userData.base = [x, it.position.y, z];
        scene.add(it);
        items.push(it);
      }
      const halo = new THREE.Mesh(new THREE.RingGeometry(1.4, 1.7, 36), basic(0xb388ff, 0.5, true));
      halo.rotation.x = -PI / 2;
      halo.position.set(g.position.x, 0.04, g.position.z);
      halo.visible = false;
      scene.add(halo);
      return { items, halo };
    },
    run(H, u, t, k) {
      const F = H.fx,
        g = H.g,
        e = env(u, 0.25, 0.3);
      armsSet(g, -0.6 - e * 1.6, 0.6, -0.6 - e * 1.6, 0.6);
      F.halo.visible = e > 0.03;
      F.halo.material.opacity = 0.55 * e;
      F.halo.rotation.z = t;
      F.items.forEach((it, i) => {
        const [bx, by, bz] = it.userData.base,
          a = t * 0.9 + (i / 4) * PI * 2,
          r = 1.6 + e * 0.3,
          ox = g.position.x + Math.cos(a) * r,
          oz = g.position.z + Math.sin(a) * r;
        it.position.set(
          bx + (ox - bx) * e,
          by + e * ((k ? 2.4 : 1.6) + Math.sin(t * 2 + i) * 0.25),
          bz + (oz - bz) * e,
        );
        it.rotation.set(t * e * (0.5 + i * 0.2), t * e * 0.7, 0);
      });
    },
    off(H) {
      const F = H.fx;
      F.halo.visible = false;
      F.items.forEach(it => {
        const [bx, by, bz] = it.userData.base;
        it.position.set(bx, by, bz);
        it.rotation.set(0, 0, 0);
      });
    },
  },
};
/* éclair : segments en boîtes minces (une ligne WebGL ferait 1 pixel sur iPhone) */
export function boltFx(H, c, n) {
  const seg = [],
    hand = [];
  const m = basic(c, 0.95, true);
  for (let k = 0; k < n; k++) {
    const s = new THREE.Mesh(
      once('hqSeg', () => new THREE.BoxGeometry(0.035, 0.035, 1)),
      m,
    );
    s.position.copy(H.g.position);
    s.visible = false;
    scene.add(s);
    seg.push(s);
  }
  for (let k = 0; k < 2; k++) {
    const h = new THREE.Mesh(
      once('hqSpark', () => new THREE.SphereGeometry(0.09, 10, 8)),
      m,
    );
    h.position.copy(H.g.position);
    h.visible = false;
    scene.add(h);
    hand.push(h);
  }
  return { seg, hand, a: new THREE.Vector3(), b: new THREE.Vector3(), c: new THREE.Vector3(), last: 0 };
}
export function boltPath(F, i0, n, a, b, jit) {
  TV.p.copy(a);
  const L = a.distanceTo(b);
  for (let k = 0; k < n; k++) {
    const s = F.seg[i0 + k],
      w = (k + 1) / n;
    TV.q.lerpVectors(a, b, w);
    if (k < n - 1) {
      const j = Math.max(jit, L * 0.06);
      TV.q.x += (Math.random() - 0.5) * j;
      TV.q.y += (Math.random() - 0.5) * j;
      TV.q.z += (Math.random() - 0.5) * j;
    }
    s.position.lerpVectors(TV.p, TV.q, 0.5);
    s.scale.set(1, 1, Math.max(0.01, TV.p.distanceTo(TV.q)));
    s.lookAt(TV.q);
    TV.p.copy(TV.q);
  }
}
function nearHero(g, r) {
  const P = PV.player.position;
  return Math.abs(P.x - g.position.x) < r && Math.abs(P.z - g.position.z) < r;
}

/* ---------- animation de l'équipe (appelée seulement dans le QG) ----------
   H.st : 0 au repos, 1 pouvoir en cours (durée H.dur). H.show = démonstration demandée (plus grand, plus long). */
export function startPower(H, show = false) {
  if (!H.fx || H.st === 1) return false;
  H.st = 1;
  H.pt = 0;
  H.dur = show ? 4 : 2.6 + Math.random();
  H.show = show ? 1 : 0;
  return true;
}
export function heroIdle(H, t) {
  const g = H.g,
    A = g.userData.arms,
    b = Math.sin(t * 1.6 + H.home.x) * 0.04;
  if (H.d.id === 'aurore' || H.d.id === 'basalte') {
    /* mains sur les hanches : pose de cheffe / de colosse */
    A[0].rotation.set(-0.15, 0, -0.75);
    A[1].rotation.set(-0.15, 0, 0.75);
    A[0].userData.fore.rotation.set(-1.6, 0, 0);
    A[1].userData.fore.rotation.set(-1.6, 0, 0);
  } else armsSet(g, b, 0.05, -b, 0.05);
}
export function relaxFore(H) {
  const A = H.g.userData.arms;
  A[0].userData.fore.rotation.set(0, 0, 0);
  A[1].userData.fore.rotation.set(0, 0, 0);
}
export function updateHero(H, dt, t, auto) {
  if (H.cape) H.cape.rotation.x = 0.12 + Math.sin(t * 1.8 + H.home.z) * 0.05 + (H.moving ? 0.5 : 0);
  if (H.st === 1) {
    H.pt += dt;
    const u = Math.min(1, H.pt / H.dur);
    relaxFore(H);
    FX[H.d.power].run(H, u, t, H.show);
    if (u >= 1) {
      H.st = 0;
      H.show = 0;
      FX[H.d.power].off(H);
      H.next = 5 + Math.random() * 9;
    }
    return;
  }
  if (H.fx && FX[H.d.power].idle) FX[H.d.power].run(H, -1, t, 0);
  else if (!H.moving) heroIdle(H, t);
  if (auto && !H.moving) {
    H.next -= dt;
    if (H.next <= 0) startPower(H);
  }
}
/* marche vers une suite de points [x, z] puis se tourne vers `rot` ; vrai quand arrivé */
export function heroWalk(H, dt, speed = 3.2) {
  const P = H.path;
  if (!P || !P.pts.length) {
    H.moving = false;
    return true;
  }
  const g = H.g,
    [x, z] = P.pts[0],
    dx = x - g.position.x,
    dz = z - g.position.z,
    d = Math.hypot(dx, dz);
  H.moving = true;
  relaxFore(H);
  if (d < 0.15) {
    P.pts.shift();
    if (!P.pts.length) {
      g.rotation.y = P.rot;
      walkAnim(g, 0, 0);
      H.moving = false;
      H.path = null;
      return true;
    }
    return false;
  }
  const s = Math.min(d, speed * dt);
  g.position.x += (dx / d) * s;
  g.position.z += (dz / d) * s;
  g.rotation.y = Math.atan2(dx, dz);
  H.wph = (H.wph || 0) + dt * speed * 3;
  walkAnim(g, H.wph, 0.7);
  return false;
}
export function stopPower(H) {
  if (H.st === 1) {
    H.st = 0;
    FX[H.d.power].off(H);
  }
}
/* traînée de Zéphyr : 12 rubans aux dernières positions */
export function speedTrail(H, on) {
  const F = H.fx,
    g = H.g;
  F.hist.unshift([g.position.x, g.position.z, g.rotation.y]);
  if (F.hist.length > 24) F.hist.length = 24;
  F.tr.forEach((m, i) => {
    const h = F.hist[i * 2];
    m.visible = on && !!h && i > 0;
    if (!h) return;
    m.position.set(h[0], 0.9, h[1]);
    m.rotation.y = h[2];
    m.scale.set(1, 1 - i / 14, 1);
  });
}
