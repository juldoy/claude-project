import * as THREE from 'three';
import { PV } from '../core/state.js';
import { tone } from '../audio.js';
import { SKINS, gc, person } from '../characters.js';
import { PI, scene } from '../core/engine.js';
import { M, colliders } from '../core/textures.js';
import { toast } from '../ui/hud.js';

/* ---------- Église : une cérémonie différente à chaque visite ----------
   messe (curé + fidèles), mariage, funérailles, baptême d'un bébé.
   Chaque cérémonie = un Group caché/affiché ; ses colliders sont repoussés au loin quand elle est cachée. */
export const CHURCH = { list: [], cur: -1, last: -1 };

const NAMES = ['mass', 'wedding', 'funeral', 'baptism'];
const MSG = {
  mass: '⛪ Messe du dimanche : le curé dit la messe.',
  wedding: '💍 Un mariage! Les mariés échangent leurs vœux.',
  funeral: '🕊️ Des funérailles : la famille se recueille.',
  baptism: '👶 Un baptême : le curé baptise un bébé.',
};

export function buildChurchCeremonies(S) {
  const { ox, oz } = S;
  const R = Math.random;
  const mk = name => {
    const g = new THREE.Group();
    g.visible = false;
    g.position.set(ox, 0, oz); /* groupe placé dans l'église (jamais à l'origine) */
    scene.add(g);
    const c = { name, g, cols: [], arms: [], t0: 0 };
    CHURCH.list.push(c);
    return c;
  };
  /* les objets sont positionnés en coordonnées du monde, puis rangés dans le groupe de la cérémonie */
  const add = (c, o) => {
    o.position.x -= ox;
    o.position.z -= oz;
    c.g.add(o);
    return o;
  };
  /* collider qui suit la visibilité de la cérémonie */
  const col = (c, x, z, w, d, h) => {
    const k = { x0: ox + x - w / 2, x1: ox + x + w / 2, z0: oz + z - d / 2, z1: oz + z + d / 2, h };
    c.cols.push({ k, on: { ...k } });
    colliders.push(k);
  };
  const box = (c, w, h, d, color, x, y, z, rough = 0.7) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), M(color, rough));
    m.position.set(ox + x, y + h / 2, oz + z);
    m.castShadow = true;
    return add(c, m);
  };
  const flowers = (c, x, y, z, color, n = 7, r = 0.18) => {
    for (let k = 0; k < n; k++) {
      const f = new THREE.Mesh(
        gc('chFl', () => new THREE.SphereGeometry(0.07, 8, 6)),
        M(k % 3 ? color : 0x66bb6a, 0.8),
      );
      const a = (k / n) * PI * 2;
      f.position.set(ox + x + Math.cos(a) * r * (k % 2 ? 1 : 0.5), y + (k % 2) * 0.06, oz + z + Math.sin(a) * r);
      add(c, f);
    }
  };
  const priest = (c, x, z, y, rot) => {
    const p = person(0x111111, 0x111111, SKINS[0], 0xd8d8d8, false, { top: 'long', plain: true });
    p.position.set(ox + x, y, oz + z);
    p.rotation.y = rot;
    /* étole et chasuble blanche */
    const ch = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.62, 0.05), M(0xf5f1e6, 0.8));
    ch.position.set(0, 1.12, 0.17);
    p.add(ch);
    const st = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.6, 0.02), M(0xd4af37, 0.4));
    st.position.set(0, 1.12, 0.2);
    p.add(st);
    add(c, p);
    c.priest = p;
    return p;
  };
  const guest = (c, x, z, shirt, pants, fem, o = {}) => {
    const p = person(
      shirt,
      pants,
      SKINS[Math.floor(R() * 5)],
      [0x2a1a10, 0x8a5a2b, 0x111111, 0xc9a26b][Math.floor(R() * 4)],
      fem,
      o,
    );
    p.position.set(ox + x, 0, oz + z);
    p.rotation.y = PI;
    return add(c, p);
  };
  /* fidèles assis sur les bancs (jamais sur la place du milieu : elle reste au joueur) */
  const seated = (c, fill, colors) => {
    for (let r = 0; r < 6; r++)
      for (const s of [-1, 1])
        for (const d of [-1.3, 1.3]) {
          if (R() > fill) continue;
          const fem = R() < 0.5;
          const p = guest(c, s * 3.4 + d, -3 + r * 1.9, colors(fem), colors(false) & 0x444444, fem, {
            top: fem ? (R() < 0.5 ? 'dress' : 'jacket') : 'jacket',
          });
          p.position.y = 0.45 - 0.8 * p.userData.hs;
          p.userData.legs.forEach(l => (l.rotation.x = -PI / 2));
          c.sit = c.sit || [];
          c.sit.push(p);
        }
  };
  const pick = a => a[Math.floor(R() * a.length)];

  /* ----- messe ----- */
  {
    const c = mk('mass');
    priest(c, 0, -10.1, 0.4, 0);
    seated(c, 0.6, () => pick([0x2c3e50, 0x8e5aa8, 0x6d4c41, 0x1565c0, 0x455a64, 0xad1457]));
    /* missel ouvert sur l'autel */
    box(c, 0.4, 0.04, 0.3, 0xfaf3dc, 0, 1.4, -9.4);
    c.anim = t => {
      const q = 0.5 + 0.5 * Math.sin(t * 0.6);
      c.priest.userData.arms.forEach((a, k) => a.rotation.set(-0.3 - q * 0.6, 0, (k ? 1 : -1) * (0.3 + q * 0.7)));
    };
    c.music = () => {
      /* cantique à l'orgue */
      [262, 294, 330, 262, 349, 330, 294, 262].forEach((n, k) => {
        tone(n, 0.9, k * 0.75, 'sine', 0.05);
        tone(n / 2, 0.9, k * 0.75, 'triangle', 0.03);
      });
    };
  }

  /* ----- mariage ----- */
  {
    const c = mk('wedding');
    priest(c, 0, -8.6, 0.4, 0);
    const groom = guest(c, -0.45, -6.9, 0x111111, 0x111111, false, { top: 'jacket', hat: false, plain: true });
    const bride = guest(c, 0.45, -6.9, 0xffffff, 0xffffff, true, { top: 'dress', shoe: 0xffffff });
    /* voile de la mariée */
    const v = new THREE.Mesh(
      new THREE.ConeGeometry(0.22, 0.9, 12, 1, true),
      new THREE.MeshStandardMaterial({ color: 0xffffff, transparent: true, opacity: 0.6, side: THREE.DoubleSide }),
    );
    v.position.set(0, 1.45, -0.05);
    bride.add(v);
    /* bouquet */
    const bq = new THREE.Group();
    bq.position.set(0, 0.95, 0.3);
    bride.add(bq);
    for (let k = 0; k < 6; k++) {
      const f = new THREE.Mesh(
        gc('chFl', () => new THREE.SphereGeometry(0.07, 8, 6)),
        M(k % 2 ? 0xffffff : 0xf8bbd0),
      );
      f.position.set(Math.cos(k) * 0.07, 0, Math.sin(k) * 0.07);
      bq.add(f);
    }
    bride.userData.arms.forEach(a => a.rotation.set(-0.6, 0, 0));
    groom.userData.arms.forEach((a, k) => a.rotation.set(0, 0, (k ? 1 : -1) * 0.1));
    col(c, 0, -6.9, 1.6, 0.6, 99);
    /* fleurs blanches au bout des bancs et arche */
    for (let r = 0; r < 6; r++) for (const s of [-1, 1]) flowers(c, s * 1.2, 0.95, -3 + r * 1.9, 0xffffff, 5, 0.1);
    for (const s of [-1, 1]) {
      box(c, 0.12, 2.6, 0.12, 0xffffff, s * 1.3, 0, -7.5);
      for (let k = 0; k < 6; k++) flowers(c, s * 1.3, 0.4 + k * 0.4, -7.5, k % 2 ? 0xffffff : 0xf8bbd0, 4, 0.12);
      col(c, s * 1.3, -7.5, 0.3, 0.3, 99);
    }
    box(c, 2.72, 0.12, 0.12, 0xffffff, 0, 2.6, -7.5);
    seated(c, 0.65, f =>
      f ? pick([0xf48fb1, 0x81d4fa, 0xfff59d, 0xce93d8, 0xa5d6a7]) : pick([0x263238, 0x37474f, 0x1a237e]),
    );
    c.anim = t => {
      const q = Math.sin(t * 0.5);
      c.priest.userData.arms.forEach((a, k) => a.rotation.set(-0.4, 0, (k ? 1 : -1) * (0.5 + q * 0.4)));
      /* les mariés se regardent par moments */
      const look = Math.max(0, Math.sin(t * 0.35)) * 1.2;
      groom.rotation.y = PI - look;
      bride.rotation.y = PI + look;
    };
    c.music = () => {
      /* marche nuptiale (Wagner, domaine public) */
      [
        [196, 0.6],
        [262, 0.9],
        [262, 0.3],
        [262, 1.2],
        [196, 0.6],
        [294, 0.9],
        [247, 0.3],
        [262, 1.2],
      ].reduce((w, [n, d]) => {
        tone(n, d + 0.2, w, 'sine', 0.06);
        tone(n * 2, d, w, 'triangle', 0.02);
        return w + d;
      }, 0);
    };
  }

  /* ----- funérailles ----- */
  {
    const c = mk('funeral');
    priest(c, 0, -8.6, 0.4, 0);
    /* cercueil sur son support, dans l'allée */
    box(c, 0.9, 0.55, 2.2, 0x9e9e9e, 0, 0, -5.4, 0.4);
    box(c, 0.72, 0.5, 2.1, 0x4e2c1a, 0, 0.55, -5.4, 0.35);
    box(c, 0.76, 0.08, 2.14, 0x3e2316, 0, 1.05, -5.4, 0.3);
    for (const s of [-1, 1]) box(c, 0.03, 0.05, 1.6, 0xd4af37, s * 0.375, 0.75, -5.4, 0.3);
    flowers(c, 0, 1.15, -5.6, 0xffffff, 9, 0.22);
    flowers(c, 0, 1.15, -5.0, 0xe53935, 7, 0.15);
    col(c, 0, -5.4, 0.95, 2.25, 99);
    /* photo sur chevalet + couronne */
    box(c, 0.05, 1.3, 0.05, 0x5d4037, 1.6, 0, -6.3);
    box(c, 0.55, 0.7, 0.04, 0x212121, 1.6, 1.1, -6.25);
    box(c, 0.45, 0.58, 0.02, 0xbcaaa4, 1.6, 1.16, -6.22);
    col(c, 1.6, -6.3, 0.6, 0.4, 99);
    for (let k = 0; k < 12; k++) {
      const a = (k / 12) * PI * 2;
      const f = new THREE.Mesh(
        gc('chFl', () => new THREE.SphereGeometry(0.07, 8, 6)),
        M(k % 2 ? 0xffffff : 0x2e7d32),
      );
      f.position.set(ox - 1.6 + Math.cos(a) * 0.32, 1 + Math.sin(a) * 0.32, oz - 6.3);
      add(c, f);
    }
    box(c, 0.05, 0.9, 0.05, 0x5d4037, -1.6, 0, -6.3);
    col(c, -1.6, -6.3, 0.4, 0.3, 99);
    seated(c, 0.7, () => pick([0x111111, 0x1c1c1c, 0x263238, 0x2b2b2b]));
    c.anim = t => {
      const q = 0.5 + 0.5 * Math.sin(t * 0.4);
      c.priest.userData.arms.forEach((a, k) => a.rotation.set(-0.5 - q * 0.3, 0, (k ? 1 : -1) * 0.2));
    };
    c.music = () => {
      /* marche funèbre (Chopin, domaine public), lente à l'orgue */
      [
        [131, 1],
        [131, 0.75],
        [131, 0.25],
        [131, 1],
        [156, 0.75],
        [147, 0.25],
        [147, 0.75],
        [131, 0.25],
        [131, 0.75],
        [123, 0.25],
        [131, 1.5],
      ].reduce((w, [n, d]) => {
        tone(n, d * 1.4 + 0.2, w, 'sine', 0.07);
        tone(n * 1.5, d * 1.4, w, 'sine', 0.025);
        return w + d * 1.4;
      }, 0);
    };
  }

  /* ----- baptême ----- */
  {
    const c = mk('baptism');
    /* fonts baptismaux */
    const fx = 2.4,
      fz = -6;
    const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.3, 0.85, 14), M(0xe8e0cc, 0.6));
    ped.position.set(ox + fx, 0.425, oz + fz);
    add(c, ped);
    const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.3, 0.22, 18), M(0xece6d6, 0.5));
    bowl.position.set(ox + fx, 0.96, oz + fz);
    add(c, bowl);
    const wat = new THREE.Mesh(new THREE.CircleGeometry(0.4, 18), M(0x64b5f6, 0.1));
    wat.rotation.x = -PI / 2;
    wat.position.set(ox + fx, 1.06, oz + fz);
    add(c, wat);
    col(c, fx, fz, 0.9, 0.9, 99);
    const pr = priest(c, fx, fz - 0.85, 0, 0);
    /* parents : la mère tient le bébé */
    const mom = guest(c, fx - 0.75, fz + 0.55, 0x90caf9, 0x37474f, true, { top: 'dress' });
    const dad = guest(c, fx + 0.75, fz + 0.6, 0x37474f, 0x263238, false, { top: 'jacket' });
    mom.rotation.y = PI - 0.7;
    dad.rotation.y = PI + 0.7;
    const baby = new THREE.Group();
    const robe = new THREE.Mesh(new THREE.CapsuleGeometry(0.1, 0.32, 4, 10), M(0xffffff, 0.9));
    robe.rotation.z = PI / 2;
    baby.add(robe);
    const hd = new THREE.Mesh(
      gc('chBaby', () => new THREE.SphereGeometry(0.1, 12, 10)),
      M(SKINS[0], 0.7),
    );
    hd.position.set(0.26, 0.03, 0);
    baby.add(hd);
    baby.position.set(0, 1.0, 0.3);
    mom.add(baby);
    mom.userData.arms.forEach((a, k) => {
      a.rotation.set(-1.1, 0, (k ? 1 : -1) * -0.25);
      if (a.userData.fore) a.userData.fore.rotation.x = -0.9;
    });
    col(c, fx - 0.75, fz + 0.55, 0.5, 0.5, 99);
    col(c, fx + 0.75, fz + 0.6, 0.5, 0.5, 99);
    /* parrain et marraine */
    const gm = guest(c, fx - 0.4, fz + 1.4, 0xf8bbd0, 0x37474f, true, { top: 'dress' });
    const gp = guest(c, fx + 0.5, fz + 1.4, 0x5d4037, 0x263238, false, { top: 'jacket' });
    col(c, fx, fz + 1.4, 1.4, 0.5, 99);
    gm.rotation.y = gp.rotation.y = PI;
    seated(c, 0.35, () => pick([0x81d4fa, 0xfff59d, 0xa5d6a7, 0x37474f, 0xce93d8]));
    c.anim = t => {
      /* le curé verse l'eau sur le front du bébé, de temps en temps */
      const q = Math.max(0, Math.sin(t * 0.8));
      pr.userData.arms[1].rotation.set(-0.6 - q * 0.8, 0, -0.3);
      pr.userData.arms[0].rotation.set(-0.4, 0, 0.3);
      baby.rotation.z = Math.sin(t * 2) * 0.05;
    };
    c.music = () => {
      [523, 659, 784, 659, 523, 784, 1047].forEach((n, k) => tone(n, 1.2, k * 0.5, 'sine', 0.04));
    };
  }

  S.anim(() => {
    const c = CHURCH.list[CHURCH.cur];
    if (c && c.anim) c.anim(PV.t);
  });
  showCeremony(0);
}

function showCeremony(n) {
  CHURCH.cur = n;
  CHURCH.list.forEach((c, k) => {
    c.g.visible = k === n;
    for (const { k: col, on } of c.cols) {
      if (k === n) Object.assign(col, on);
      else Object.assign(col, { x0: 1e9, x1: 1e9, z0: 1e9, z1: 1e9 });
    }
  });
  const c = CHURCH.list[n];
  if (c && c.anim) c.anim(PV.t || 0);
}

/* appelée en entrant dans l'église : jamais deux fois de suite la même cérémonie */
export function startCeremony() {
  let n = Math.floor(Math.random() * NAMES.length);
  if (n === CHURCH.last) n = (n + 1) % NAMES.length;
  CHURCH.last = n;
  showCeremony(n);
  const c = CHURCH.list[n];
  toast(MSG[c.name]);
  try {
    c.music();
  } catch (e) {}
}
