import * as THREE from 'three';

/* ---------- MODÈLE DE VOL (avion léger type Cessna 172) ----------
   Physique simplifiée mais réaliste : portance/traînée selon l'angle d'attaque et la vitesse (q = ½ρV²),
   décrochage vers 15°, hélice dont la poussée baisse avec la vitesse, stabilité en tangage (l'avion revient
   à son angle de compensation), effet girouette en lacet, roulis amorti, freins et roulette de nez au sol.
   Repère local de l'avion : +Z = nez, +Y = dessus, -X = aile droite.
   Taux angulaires : F.wp = cabré (+ = nez vers le haut), F.wy = lacet (+ = à droite), F.wr = roulis (+ = aile droite basse). */
export const ACFT = {
  m: 1050, // masse (kg)
  S: 16.2, // surface alaire (m²)
  rho: 1.225,
  g: 9.81,
  tmax: 3300, // poussée statique plein gaz (N)
  vprop: 100, // vitesse où l'hélice ne pousse plus (m/s)
  cd0: 0.032,
  k: 0.045,
  cl0: 0.35,
  cla: 5.0, // pente de portance (par rad)
  astall: 0.26, // angle de décrochage (rad ≈ 15°)
  hg: 1.25, // hauteur du centre de gravité sur ses roues
  wb: 2.4, // empattement (roulette de nez → train principal)
  qref: 0.5 * 1.225 * 45 * 45,
  trim: 0.03, // angle d'attaque visé manche au neutre (≈ 90 kt)
  pitchMax: 0.2, // cabré maximal au sol (queue touche la piste)
};

/* état initial d'un avion stationné */
export function newFlight(x, y, z, h) {
  const F = {
    pos: new THREE.Vector3(x, y + ACFT.hg, z),
    vel: new THREE.Vector3(),
    q: new THREE.Quaternion().setFromEuler(new THREE.Euler(0, h, 0, 'YXZ')),
    wp: 0,
    wy: 0,
    wr: 0,
    thr: 0,
    flaps: 0, // 0, 0.5 (10°), 1 (30°)
    onGround: true,
    alpha: 0,
    beta: 0,
    stall: false,
    ias: 0,
    vs: 0,
    agl: 0,
    gload: 1,
  };
  return F;
}

/* vecteurs de travail (créés au premier pas de simulation) */
let FM = null;
export function fmScratch() {
  return (FM ||= {
    f: new THREE.Vector3(),
    u: new THREE.Vector3(),
    r: new THREE.Vector3(),
    vd: new THREE.Vector3(),
    ld: new THREE.Vector3(),
    acc: new THREE.Vector3(),
    dq: new THREE.Quaternion(),
    w: new THREE.Vector3(),
    e: new THREE.Euler(0, 0, 0, 'YXZ'),
  });
}

/* coefficient de portance selon l'angle d'attaque (avec volets) */
export function liftCoef(a, flaps) {
  const cl0 = ACFT.cl0 + flaps * 0.45,
    as = ACFT.astall - flaps * 0.02,
    clmax = cl0 + ACFT.cla * as;
  if (a > as) return Math.max(0.55, clmax - (a - as) * 3.2);
  return Math.max(-0.7, cl0 + ACFT.cla * a);
}

/* Un pas de simulation.
   inp = { pitch (-1..1, + = tirer le manche), roll (-1..1, + = à droite), yaw (-1..1, + = à droite), brake (0..1) }
   surf(x, z) → { y, water } : hauteur du sol (ou de l'eau) sous l'avion.
   Retourne un événement éventuel : { touch: vitesse verticale } à l'atterrissage, { crash: raison }. */
export function flightStep(F, dt, inp, surf) {
  const { m, S, g } = ACFT,
    { f: _f, u: _u, r: _r, vd: _vd, ld: _ld, acc: _acc, dq: _dq, w: _w, e: _e } = fmScratch();
  _f.set(0, 0, 1).applyQuaternion(F.q);
  _u.set(0, 1, 0).applyQuaternion(F.q);
  _r.set(-1, 0, 0).applyQuaternion(F.q);
  const V = F.vel.length(),
    vf = F.vel.dot(_f),
    vu = F.vel.dot(_u),
    vr = F.vel.dot(_r),
    rho = ACFT.rho * Math.exp(-Math.max(0, F.pos.y) / 8500),
    q = 0.5 * rho * V * V,
    qn = q / ACFT.qref,
    sq = Math.sqrt(qn);
  const alpha = V > 2 ? Math.atan2(-vu, Math.max(0.5, vf)) : 0,
    beta = V > 2 ? Math.atan2(vr, Math.max(0.5, Math.abs(vf))) : 0;
  F.alpha = alpha;
  F.beta = beta;
  const cl = liftCoef(alpha, F.flaps),
    cd = ACFT.cd0 + ACFT.k * cl * cl + F.flaps * 0.03 + Math.abs(beta) * 0.3;
  F.stall = !F.onGround && alpha > ACFT.astall - F.flaps * 0.02 && V > 5;
  _acc.set(0, -g, 0);
  if (V > 0.5) {
    _vd.copy(F.vel).divideScalar(V);
    /* portance ⟂ vitesse, dans le plan de symétrie de l'avion */
    _ld.crossVectors(_r, _vd);
    if (_ld.lengthSq() > 1e-6) _ld.normalize();
    _acc.addScaledVector(_ld, (q * S * cl) / m);
    _acc.addScaledVector(_vd, (-q * S * cd) / m);
    /* force latérale du fuselage en dérapage */
    _acc.addScaledVector(_r, (-q * S * 0.9 * beta) / m);
  }
  const thrust = F.thr * ACFT.tmax * Math.max(0, 1 - Math.max(0, vf) / ACFT.vprop) * (rho / ACFT.rho);
  _acc.addScaledVector(_f, thrust / m);
  /* ----- moments (accélérations angulaires) ----- */
  const elev = Math.max(-1, Math.min(1, inp.pitch)),
    ail = Math.max(-1, Math.min(1, inp.roll)),
    rud = Math.max(-1, Math.min(1, inp.yaw || 0));
  /* tangage : la gouverne de profondeur commande l'angle d'attaque, la stabilité ramène vers l'angle de compensation */
  const prop = 0.25 * F.thr * Math.max(0, 1 - V / 30); // souffle de l'hélice sur la queue (efficace à basse vitesse)
  let dP = (qn + prop) * (11 * elev - 40 * (alpha - ACFT.trim - F.flaps * 0.02)) - 6 * F.wp * (sq + 0.3);
  let dR = (qn + prop * 0.5) * 4 * ail - 5 * F.wr * (sq + 0.15) - 2 * beta * qn;
  let dY = qn * 20 * beta + (qn + prop) * 3 * rud - 4 * F.wy * (sq + 0.2);
  _e.setFromQuaternion(F.q, 'YXZ');
  const bank = _e.z;
  /* légère stabilité spirale (dièdre d'une aile haute) */
  dR -= 0.8 * bank * qn;
  /* décrochage : une aile tombe, le nez pique */
  if (F.stall) {
    dR += Math.sin(F.pos.x * 0.7 + F.pos.z * 0.3) * 3 * qn;
    dP -= 4 * qn;
  }
  F.wp += dP * dt;
  F.wr += dR * dt;
  F.wy += dY * dt;
  /* ----- sol ----- */
  const s = surf(F.pos.x, F.pos.z),
    gy = s.y + ACFT.hg;
  let ev = null;
  if (F.onGround) {
    /* roulage : roulette de nez, frottement, freins, pas de glissade latérale */
    const steer = Math.max(-1, Math.min(1, inp.roll + rud)),
      sw = Math.max(0, 1 - Math.abs(vf) / 25);
    F.wy = F.wy * (1 - sw) + sw * ((vf * Math.tan(steer * 0.55)) / ACFT.wb);
    F.wr = 0;
    const lift = (q * S * cl) / m,
      N = Math.max(0, g - lift),
      mu = 0.025 + (inp.brake || 0) * 0.55;
    if (Math.abs(vf) > 0.05) _acc.addScaledVector(_f, -Math.sign(vf) * mu * N);
    else if (F.thr < 0.08) {
      F.vel.multiplyScalar(0.5);
    }
    _acc.y = Math.max(0, _acc.y);
  }
  F.vel.addScaledVector(_acc, dt);
  if (F.onGround) {
    /* pneus : on enlève la vitesse latérale */
    const lat = F.vel.dot(_r);
    F.vel.addScaledVector(_r, -lat * Math.min(1, dt * 10));
    if (F.thr < 0.08 && F.vel.length() < 0.25 && (inp.brake || F.vel.length() < 0.08)) F.vel.set(0, 0, 0);
  }
  F.pos.addScaledVector(F.vel, dt);
  /* rotation : vecteur de rotation local (-cabré autour de X, -lacet autour de Y, +roulis autour de Z) */
  _w.set(-F.wp, -F.wy, F.wr);
  const wl = _w.length();
  if (wl > 1e-7) {
    _dq.setFromAxisAngle(_w.divideScalar(wl), wl * dt);
    F.q.multiply(_dq).normalize();
  }
  if (F.onGround) {
    if (F.vel.y > 0.02) F.onGround = false;
    else {
      F.pos.y = gy;
      F.vel.y = Math.max(0, F.vel.y);
      _e.setFromQuaternion(F.q, 'YXZ');
      const pitch = -_e.x;
      let np = pitch;
      if (pitch < 0) {
        np = 0;
        F.wp = Math.max(0, F.wp);
      } else if (pitch > ACFT.pitchMax) {
        np = ACFT.pitchMax;
        F.wp = Math.min(0, F.wp);
      }
      /* sans vitesse, le poids ramène la roulette de nez au sol */
      if (V < 20) F.wp -= (1 - V / 20) * 2 * dt;
      _e.set(-np, _e.y, 0, 'YXZ');
      F.q.setFromEuler(_e);
    }
  } else if (F.pos.y <= gy) {
    /* contact avec le sol ou l'eau */
    _e.setFromQuaternion(F.q, 'YXZ');
    const sink = -F.vel.y,
      pitch = -_e.x;
    if (s.water) ev = { crash: "Amerrissage forcé! L'avion a coulé." };
    else if (sink > 5) ev = { crash: 'Atterrissage beaucoup trop brutal! (' + Math.round(sink * 197) + ' ft/min)' };
    else if (Math.abs(_e.z) > 0.3) ev = { crash: "Une aile a touché le sol! Remets l'avion à plat avant de toucher." };
    else if (pitch < -0.12) ev = { crash: "Le nez a piqué dans le sol! Cabre légèrement à l'arrondi." };
    else {
      ev = { touch: sink };
      F.onGround = true;
      F.pos.y = gy;
      F.vel.y = 0;
      F.wr = 0;
      _e.set(-Math.max(0, Math.min(ACFT.pitchMax, pitch)), _e.y, 0, 'YXZ');
      F.q.setFromEuler(_e);
    }
  }
  /* instruments */
  F.ias = V;
  F.vs = F.vel.y;
  F.agl = F.pos.y - ACFT.hg - s.y;
  F.gload = F.onGround ? 1 : (cl * q * S) / (m * g);
  return ev;
}
