import * as THREE from 'three';
import { PI, scene } from '../core/engine.js';
import { M, box, colliders, label } from '../core/textures.js';
import { addGhost, addSlide, buildSupports, drawSlide, slideMats, slideSpot, stairTower } from './aquaSlides.js';

/* ---------- PARC AQUATIQUE : les glissades ----------
   Tour principale (-242,-128) : Kamikaze, Tourbillon (18 m), Le Bol (12 m), Aqua-Coaster (18 m).
   Tour ouest (-289,-153) : La Trappe (capsule à 20 m + boucle), La Tornade (entonnoir, 12 m).
   Bassins de réception : A (x -262..-222, z -84..-72), B (x -306..-276, z -96..-84), petit bassin sous le bol. */
export const AQR = { bowlC: { x: -262, z: -106 }, bowl: null, spiral: null, trap: null, tornado: null };

const v3 = (x, y, z) => new THREE.Vector3(x, y, z);

export function buildAquaRides() {
  const sup = [];
  /* ---- tour principale ---- */
  stairTower(-242, -128, 8, 8, 18, 0x1e88e5);
  {
    const l = label('TOUR DES GLISSADES', '#0d47a1', '#ffeb3b', 7, 1);
    l.position.set(-242, 22.6, -123.6);
  }
  /* 1. Kamikaze : chute presque droite de 18 m */
  const kami = addSlide({
    name: 'Kamikaze',
    color: 0xe53935,
    mu: 0.03,
    pts: [
      v3(-243, 18.2, -123.6),
      v3(-243, 17.7, -121.6),
      v3(-243, 14.5, -117),
      v3(-243, 9.5, -110),
      v3(-243, 5.0, -102),
      v3(-243, 2.3, -94.5),
      v3(-243, 0.7, -87.5),
      v3(-243, 0.25, -82.5),
      v3(-243, 0.2, -79),
    ],
    events: [{ s: 3, msg: 'AAAAAH! Ça descend à pic!', scream: true }],
    endMsg: 'SPLASH! Le Kamikaze, quelle vitesse!',
  });
  /* 2. Tourbillon : tube fermé en spirale (3 tours) */
  {
    const pts = [v3(-237.6, 18, -130), v3(-234.5, 17.7, -129.6)];
    for (let k = 1; k <= 60; k++) {
      const a = PI - (k / 60) * 6 * PI;
      pts.push(v3(-226 + Math.cos(a) * 6, 17.4 - (k / 60) * 14.4, -128 + Math.sin(a) * 6));
    }
    pts.push(v3(-232, 2.5, -120), v3(-232, 1.3, -105), v3(-232, 0.5, -90), v3(-232, 0.25, -82), v3(-232, 0.2, -79));
    AQR.spiral = addSlide({
      name: 'Tourbillon',
      color: 0xffca28,
      tube: true,
      r: 0.85,
      mu: 0.03,
      pts,
      events: [{ s: 20, msg: 'Ça tourne, ça tourne!' }],
      endMsg: 'SPLASH! Tu es tout étourdi!',
    });
  }
  /* 3. Le Bol : on tourne dans un grand bol puis on tombe par le trou dans le bassin */
  {
    const C = AQR.bowlC,
      by = r => 3 + 3 * (r / 7) ** 2,
      pts = [
        v3(-246.5, 12, -129.5),
        v3(-250.5, 11.3, -127.5),
        v3(-256, 9.8, -123),
        v3(-261, 8.2, -118),
        v3(-264.5, 6.9, -114),
      ];
    const a0 = 3.786;
    for (let k = 0; k <= 70; k++) {
      const u = k / 70,
        a = a0 - u * 2.5 * 2 * PI,
        r = 6.2 - 5.2 * Math.pow(u, 0.8);
      pts.push(v3(C.x + Math.cos(a) * r, by(r) + 0.04, C.z + Math.sin(a) * r));
    }
    const sl = addSlide({
      name: 'Le Bol',
      kind: 'tube',
      tubeC: 0x7e57c2,
      color: 0x7e57c2,
      r: 1.0,
      cf: false,
      mu: 0.025,
      pts,
      upFn: p => {
        const dx = p.x - C.x,
          dz = p.z - C.z,
          r = Math.hypot(dx, dz);
        if (r > 7.2) return null;
        const sl2 = (6 * r) / 49;
        return v3((-sl2 * dx) / (r || 1), 1, (-sl2 * dz) / (r || 1)).normalize();
      },
      events: [{ s: 30, msg: 'Tu tournes dans le bol…' }],
      camFn: me => {
        const dx = me.x - C.x,
          dz = me.z - C.z,
          r = Math.hypot(dx, dz);
        if (r > 6.6) return null;
        return { p: v3(C.x - dx * 0.9, 9.5, C.z - dz * 0.9), l: me.clone() };
      },
      endMsg: 'PLOUF! Tu es tombé par le trou!',
    });
    /* tube d'arrivée jusqu'au bord du bol seulement */
    let iRim = sl.F.N;
    for (let i = sl.F.N; i >= 0; i--)
      if (Math.hypot(sl.F.P[i].x - C.x, sl.F.P[i].z - C.z) > 7.4) {
        iRim = i + 2;
        break;
      }
    sl.segs = [[0, iRim, 'open']];
    /* le bol (tour) */
    const prof = [];
    for (let k = 0; k <= 16; k++) {
      const r = 1 + (6.6 * k) / 16;
      prof.push(new THREE.Vector2(r, by(r) - 0.05));
    }
    prof.push(new THREE.Vector2(7.7, by(7.6) + 0.6));
    const bowl = new THREE.Mesh(new THREE.LatheGeometry(prof, 48), slideMats().mk(0x7e57c2, 1));
    bowl.position.set(C.x, 0, C.z);
    bowl.castShadow = bowl.receiveShadow = true;
    scene.add(bowl);
    const film = new THREE.Mesh(
      new THREE.LatheGeometry(
        prof.slice(0, 16).map(v => new THREE.Vector2(v.x, v.y + 0.03)),
        48,
      ),
      slideMats().film,
    );
    film.position.copy(bowl.position);
    scene.add(film);
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * 2 * PI,
        x = C.x + Math.cos(a) * 5.5,
        z = C.z + Math.sin(a) * 5.5,
        h = by(5.5);
      const p = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.25, h, 8), M(0xeceff1, 0.5, 0.3));
      p.position.set(x, h / 2, z);
      scene.add(p);
      colliders.push({ x0: x - 0.3, x1: x + 0.3, z0: z - 0.3, z1: z + 0.3, h: 99 });
    }
    AQR.bowl = sl;
  }
  /* 4. Aqua-Coaster : montagne russe aquatique en bouée, des jets d'eau font remonter les côtes */
  const coaster = addSlide({
    name: 'Aqua-Coaster',
    kind: 'raft',
    tubeC: 0x26c6da,
    color: 0x43a047,
    r: 1.1,
    boost: true,
    pts: [
      v3(-242, 18, -132.5),
      v3(-242, 17.6, -135),
      v3(-243, 15, -141),
      v3(-247, 12, -148),
      v3(-253, 9, -153),
      v3(-260, 6.5, -156.5),
      v3(-266, 7.5, -157),
      v3(-271.5, 9, -154.5),
      v3(-274.5, 8.8, -149),
      v3(-275, 6, -142),
      v3(-274.5, 3.2, -134),
      v3(-274, 2.8, -127),
      v3(-274, 5.2, -119),
      v3(-274, 5.6, -114),
      v3(-273, 3.8, -106),
      v3(-269, 2, -97),
      v3(-262, 1.2, -91.5),
      v3(-256.5, 0.6, -87),
      v3(-256, 0.25, -82),
      v3(-256, 0.2, -79),
    ],
    events: [
      { s: 40, msg: 'Les jets d’eau te font remonter!' },
      { s: 75, msg: 'Wouhou! Une autre descente!', scream: true },
    ],
    endMsg: 'SPLASH! Quelle montagne russe aquatique!',
  });
  /* ---- tour ouest ---- */
  stairTower(-289, -153, 6, 6, 12, 0xff7043);
  /* plateforme de la capsule à 20 m */
  for (const [x, z] of [
    [-285.2, -154.6],
    [-281.8, -154.6],
    [-285.2, -151.4],
    [-281.8, -151.4],
  ]) {
    const p = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 20, 8), M(0xeceff1, 0.5, 0.3));
    p.position.set(x, 10, z);
    scene.add(p);
  }
  /* plancher autour du trou de la trappe */
  box(4, 0.3, 1.2, 0xff7043, -283.5, 19.7, -154.4);
  box(4, 0.3, 1.2, 0xff7043, -283.5, 19.7, -151.6);
  box(1.2, 0.3, 1.6, 0xff7043, -284.9, 19.7, -153);
  box(1.2, 0.3, 1.6, 0xff7043, -282.1, 19.7, -153);
  /* 5. La Trappe : capsule, trappe qui s'ouvre, chute verticale puis boucle */
  {
    const pts = [
      v3(-283.5, 20, -153),
      v3(-283.5, 16, -153),
      v3(-283.5, 11, -152.6),
      v3(-283.5, 6.5, -151),
      v3(-283.5, 3.5, -148),
      v3(-283.5, 2.4, -143.5),
    ];
    for (let k = 0; k <= 16; k++) {
      const f = (k / 16) * 2 * PI;
      pts.push(v3(-283.5 + 3 * (k / 16), 7.4 - 5 * Math.cos(f), -138.5 + 5 * Math.sin(f)));
    }
    pts.push(
      v3(-280.5, 2.3, -131),
      v3(-280.5, 1.5, -118),
      v3(-280.5, 0.8, -104),
      v3(-280.5, 0.3, -95),
      v3(-280.5, 0.2, -91),
    );
    const sl = addSlide({
      name: 'La Trappe',
      color: 0x00acc1,
      tube: true,
      r: 0.75,
      trap: true,
      mu: 0.03,
      pts,
      events: [
        { s: 4, msg: 'CHUTE LIBRE!', scream: true },
        { s: 22, msg: 'LA BOUCLE!' },
      ],
      endMsg: 'SPLASH! Tu as survécu à La Trappe!',
    });
    /* « haut » dans le plan vertical (chute + boucle) : T × x̂ */
    reframe(sl, t => v3(0, t.z, -t.y));
    AQR.trap = sl;
    /* capsule transparente + trappe */
    const cap = new THREE.Mesh(
      new THREE.CylinderGeometry(0.8, 0.8, 2.6, 20, 1, true),
      new THREE.MeshStandardMaterial({ color: 0xb3e5fc, transparent: true, opacity: 0.35, side: THREE.DoubleSide }),
    );
    cap.position.set(-283.5, 21.3, -153);
    scene.add(cap);
    const top = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 0.85, 0.2, 20), M(0x00838f, 0.4));
    top.position.set(-283.5, 22.7, -153);
    scene.add(top);
    const door = new THREE.Group();
    door.position.set(-283.5, 19.95, -153.75);
    const dm = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.08, 1.5), M(0xffeb3b, 0.4));
    dm.position.z = 0.75;
    door.add(dm);
    scene.add(door);
    sl.trapDoor = door;
    const l = label('LA TRAPPE', '#006064', '#ffeb3b', 2.6, 0.5);
    l.position.set(-283.5, 23.3, -152.2);
  }
  /* 6. La Tornade : entonnoir couché, on balance d'une paroi à l'autre */
  {
    const AX = -298,
      Z0 = -141,
      LZ = 24,
      R = u => 1.5 + 4.5 * u,
      Yc = u => 9.5 - 2 * u;
    const pts = [
      v3(-292.5, 12, -153),
      v3(-295, 11.4, -152.5),
      v3(-297.5, 10.4, -150),
      v3(-298, 9.4, -146.5),
      v3(-298, 8.6, -143.5),
    ];
    for (let k = 0; k <= 60; k++) {
      const u = k / 60,
        r = R(u),
        yc = Yc(u),
        peak = 7.6 - 1.5 * u,
        amp = Math.min(1.9, Math.acos(Math.max(-1, Math.min(1, (yc - peak) / r)))),
        th = amp * Math.sin(2 * PI * 2.5 * u);
      pts.push(v3(AX + r * Math.sin(th), yc - r * Math.cos(th) + 0.04, Z0 + LZ * u));
    }
    pts.push(v3(-298, 1.1, -113), v3(-298, 0.8, -106), v3(-298, 0.4, -97), v3(-298, 0.2, -91));
    const sl = addSlide({
      name: 'La Tornade',
      kind: 'raft',
      tubeC: 0xffeb3b,
      color: 0x5e35b1,
      r: 1.1,
      cf: false,
      mu: 0.025,
      vmin: 3,
      pts,
      upFn: p => {
        if (p.z < Z0 - 0.3 || p.z > Z0 + LZ + 0.3) return null;
        const u = (p.z - Z0) / LZ;
        return v3(AX - p.x, Yc(u) - p.y, 0).normalize();
      },
      events: [{ s: 14, msg: 'Dans la tornade! Ça balance!', scream: true }],
      /* dans l'entonnoir : caméra sur l'axe, derrière, qui regarde le glisseur */
      camFn: me => {
        if (me.z < Z0 || me.z > Z0 + LZ) return null;
        const u = (me.z - Z0) / LZ;
        return { p: v3(AX, Yc(u) + 0.8, me.z - 5), l: me.clone().add(v3(0, 0.6, 2)) };
      },
      endMsg: 'SPLASH! La Tornade, wow!',
    });
    const F = sl.F;
    let iA = 0,
      iB = F.N;
    for (let i = 0; i <= F.N; i++) {
      if (!iA && F.P[i].z >= Z0) iA = i;
      if (F.P[i].z <= Z0 + LZ) iB = i;
    }
    sl.segs = [
      [0, iA, 'open'],
      [iB, F.N, 'open'],
    ];
    AQR.tornado = sl;
    /* l'entonnoir */
    const pos = [],
      idx = [],
      nu = 24,
      na = 24;
    for (let i = 0; i <= nu; i++) {
      const u = i / nu;
      for (let j = 0; j <= na; j++) {
        const th = -2.3 + (4.6 * j) / na;
        pos.push(AX + R(u) * Math.sin(th), Yc(u) - R(u) * Math.cos(th), Z0 + LZ * u);
      }
    }
    for (let i = 0; i < nu; i++)
      for (let j = 0; j < na; j++) {
        const a = i * (na + 1) + j,
          b = a + na + 1;
        idx.push(a, b, a + 1, b, b + 1, a + 1);
      }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    const fun = new THREE.Mesh(g, slideMats().mk(0x5e35b1, 1));
    fun.castShadow = fun.receiveShadow = true;
    scene.add(fun);
    for (const u of [0.15, 0.5, 0.85])
      for (const s of [-1, 1]) {
        const x = AX + s * R(u) * 0.8,
          z = Z0 + LZ * u,
          h = Yc(u) - R(u) * 0.55;
        const p = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.26, h, 8), M(0xeceff1, 0.5, 0.3));
        p.position.set(x, h / 2, z);
        scene.add(p);
        colliders.push({ x0: x - 0.3, x1: x + 0.3, z0: z - 0.3, z1: z + 0.3, h: 99 });
      }
  }
  const S = [kami, AQR.spiral, AQR.bowl, coaster, AQR.trap, AQR.tornado];
  for (const sl of S) drawSlide(sl, sup);
  buildSupports(sup);
  /* boutons au pied des tours */
  slideSpot(S[0], -243.5, -121.8, ['#b71c1c', '#ffffff', -0.3, 0]);
  slideSpot(S[1], -236.6, -122.6, ['#f9a825', '#3e2723', -0.3, 0]);
  slideSpot(S[2], -247.6, -126, ['#4527a0', '#ffffff', 0, -PI / 2]);
  slideSpot(S[3], -240, -123, null);
  slideSpot(S[4], -285.2, -148.6, ['#006064', '#ffeb3b', -0.3, 0]);
  slideSpot(S[5], -292.8, -148.8, ['#311b92', '#ffffff', -0.3, 0]);
  /* glisseurs PNJ */
  addGhost(kami, 0, 2);
  addGhost(S[1], 1, 5);
  addGhost(coaster, 2, 1);
  addGhost(coaster, 3, 14);
  addGhost(S[5], 4, 7);
  addGhost(S[2], 5, 10);
}
/* recalcul des « haut » d'une glissade déjà échantillonnée */
export function reframe(sl, upOf) {
  const F = sl.F;
  for (let i = 0; i <= F.N; i++) {
    const u = upOf(F.T[i]);
    u.addScaledVector(F.T[i], -u.dot(F.T[i]));
    if (u.lengthSq() < 0.01) u.copy(i ? F.U[i - 1] : v3(0, 0, 1));
    F.U[i] = u.normalize();
    F.S[i] = new THREE.Vector3().crossVectors(F.U[i], F.T[i]).normalize();
  }
}
