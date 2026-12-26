import { PV } from '../core/state.js';
import { colliders } from '../core/textures.js';
import { walkAnim } from '../characters.js';
import { blocked, carCircles } from '../physics.js';
import { cars, npcs } from '../places/city.js';

/* ---------- passants (mode 'walk') : contournement des obstacles et retour sur leur trajet ----------
   Demandes de Jul (26 déc. 2026) : les passants ne se traversent plus entre eux, ne traversent plus les boîtes aux
   lettres, bancs, etc. ; ils se décalent sur le côté (à droite d'abord, comme sur un trottoir) pour croiser quelqu'un
   ou contourner un objet. Un PNJ frappé ou qui vient de riposter revient à pied sur son trajet (avant : il se
   téléportait, on le voyait « disparaître »). */

const R = 0.32; // rayon d'un passant
const AHEAD = [0, 0.7, 1.4, 2.1, 2.7]; // points vérifiés devant (m)
const LATS = [0.65, 1.15]; // décalages de côté possibles (m), à droite puis à gauche
const NEAR = 70; // au-delà, pas de contournement (personne ne le voit)

/* colliders fixes le long du trajet (calculés une fois, rafraîchis toutes les 20 s) */
function stripObs(n) {
  const c0 = n.c || 0,
    lm = n.lim || 64,
    lo = c0 - lm - 2.5,
    hi = c0 + lm + 2.5,
    f0 = n.fix - 2,
    f1 = n.fix + 2;
  n.obs = colliders.filter(
    c =>
      c.fl === undefined &&
      !c.tower &&
      !c.roofOnly &&
      c.yMin === undefined &&
      (n.alongX ? c.x1 > lo && c.x0 < hi && c.z1 > f0 && c.z0 < f1 : c.z1 > lo && c.z0 < hi && c.x1 > f0 && c.x0 < f1),
  );
  n.obsT = PV.t;
}

const nearPts = [];
function freeAt(n, x, z) {
  for (const c of n.obs) {
    const cx = Math.max(c.x0, Math.min(x, c.x1)),
      cz = Math.max(c.z0, Math.min(z, c.z1));
    if ((x - cx) ** 2 + (z - cz) ** 2 < R * R) return false;
  }
  for (const q of nearPts) if ((x - q[0]) ** 2 + (z - q[1]) ** 2 < 0.62 * 0.62) return false;
  return true;
}
/* tout le couloir devant (à ce décalage) est libre */
function laneFree(n, lat) {
  for (const d of AHEAD) {
    const p = n.p + n.dir * d,
      f = n.fix + lat;
    if (!(n.alongX ? freeAt(n, p, f) : freeAt(n, f, p))) return false;
  }
  return true;
}

/* appelé à chaque image pour un passant qui marche ; retourne false s'il doit attendre (bloqué) */
export function walkerAvoid(n, dt) {
  const g = n.g,
    P = PV.player.position;
  if (n.lat == null) n.lat = n.latT = 0;
  const far = PV.inside >= 0 || Math.abs(g.position.x - P.x) > NEAR || Math.abs(g.position.z - P.z) > NEAR;
  if (far) {
    n.latT = 0;
    n.waitT = 0;
  } else if (!n.ckT || PV.t - n.ckT > 0.12) {
    n.ckT = PV.t + Math.random() * 0.04;
    if (!n.obs || PV.t - n.obsT > 20) stripObs(n);
    /* voisins : autres PNJ debout, le joueur, les autos proches */
    nearPts.length = 0;
    const x0 = g.position.x,
      z0 = g.position.z;
    for (const m of npcs) {
      if (m === n || m.hit) continue;
      const q = m.g.position;
      if (Math.abs(q.x - x0) < 3 && Math.abs(q.z - z0) < 3 && Math.abs(q.y - g.position.y) < 1.2)
        nearPts.push([q.x, q.z]);
    }
    if (!PV.driving) nearPts.push([P.x, P.z]);
    for (const k of cars)
      if (Math.abs(k.position.x - x0) < 6 && Math.abs(k.position.z - z0) < 6)
        for (const c of carCircles(k)) {
          const r = k.userData.rad;
          /* un cercle d'auto = quelques points (couvre son rayon) */
          for (const [ox, oz] of [
            [0, 0],
            [r * 0.6, 0],
            [-r * 0.6, 0],
            [0, r * 0.6],
            [0, -r * 0.6],
          ])
            nearPts.push([c[0] + ox, c[1] + oz]);
        }
    const right = n.alongX ? n.dir : -n.dir;
    let pick = null;
    if (laneFree(n, n.latT)) pick = n.latT;
    if (pick !== 0 && laneFree(n, 0)) pick = 0;
    if (pick == null)
      for (const l of LATS) {
        if (laneFree(n, l * right)) {
          pick = l * right;
          break;
        }
        if (laneFree(n, -l * right)) {
          pick = -l * right;
          break;
        }
      }
    if (pick == null) n.waitT = n.waitT || PV.t;
    else {
      n.latT = pick;
      n.waitT = 0;
    }
    /* bloqué plus de 1,5 s : demi-tour */
    if (n.waitT && PV.t - n.waitT > 1.5) {
      n.dir *= -1;
      n.waitT = 0;
    }
  }
  const dl = n.latT - n.lat,
    st = 1.6 * dt;
  n.lat += Math.abs(dl) < st ? dl : Math.sign(dl) * st;
  return !n.waitT;
}

/* ---------- retour à pied sur le trajet (après un coup ou une riposte) ---------- */
export function startReturn(n) {
  const g = n.g;
  if (n.mode === 'walk' && n.p != null) {
    const c0 = n.c || 0,
      lm = n.lim || 64,
      a = n.alongX ? g.position.x : g.position.z;
    n.p = Math.max(c0 - lm, Math.min(c0 + lm, a));
    n.lat = n.latT = 0;
    n.off = null;
    n.ret = { t0: PV.t };
  } else if (n.home) n.ret = { t0: PV.t };
}
function retTarget(n) {
  if (n.mode === 'walk' && n.p != null) {
    const y = n.beach ? 0 : 0.15;
    return n.alongX ? [n.p, y, n.fix] : [n.fix, y, n.p];
  }
  return [n.home[0], n.home[3] || 0, n.home[1]];
}
/* appelé par loop.js tant que n.ret existe ; retourne true (le PNJ ne fait rien d'autre) */
export function updateReturn(n, dt) {
  const g = n.g,
    r = n.ret,
    [tx, ty, tz] = retTarget(n),
    dx = tx - g.position.x,
    dz = tz - g.position.z,
    d = Math.hypot(dx, dz),
    P = PV.player.position,
    dp = Math.hypot(P.x - g.position.x, P.z - g.position.z);
  const done = () => {
    g.position.set(tx, ty, tz);
    if (n.home && n.mode !== 'walk') g.rotation.y = n.home[2];
    n.ret = null;
    walkAnim(g, 0, 0);
    return true;
  };
  if (d < 0.25) return done();
  /* plus d'avance (siège, coin) : il est arrivé, on le pose à sa place */
  if (!r.ck || PV.t - r.ck > 0.8) {
    if (r.ck && r.ld - d < 0.1 && d < 1.6) return done();
    r.ck = PV.t;
    r.ld = d;
  }
  /* coincé longtemps, ou trop loin pour être vu : il rejoint sa place */
  if (PV.inside >= 0 || (dp > 45 && PV.t - r.t0 > 2) || PV.t - r.t0 > 25) return done();
  let a = Math.atan2(dx, dz);
  const sp = Math.min(d, 1.5 * dt);
  let moved = false;
  for (const o of [0, 0.6, -0.6, 1.2, -1.2, 1.9, -1.9]) {
    const x = g.position.x + Math.sin(a + o) * sp,
      z = g.position.z + Math.cos(a + o) * sp;
    if (!blocked(x, z, 0.3, null)) {
      g.position.x = x;
      g.position.z = z;
      a += o;
      moved = true;
      break;
    }
  }
  g.position.y += (ty - g.position.y) * Math.min(1, dt * 6);
  g.rotation.y = a;
  walkAnim(g, moved ? PV.t * 7 : 0, moved ? 0.5 : 0);
  return true;
}
