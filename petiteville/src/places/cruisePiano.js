import { PV } from '../core/state.js';
import { AC, ac, pianoNote, stopMelody } from '../audio.js';
import { panel } from './casino.js';
import { toast } from '../ui/hud.js';
import { closeMenu } from '../ui/menus.js';

/* ---------- PIANO DUEL du bateau : deux pianistes, mélodie + accompagnement ----------
   Chaque chanson : mélodie (note+octave:temps, R = silence) et accords (nom:temps, N = aucun).
   1er passage : pianiste A à la mélodie, B accompagne ; 2e passage : B reprend une octave plus haut, A accompagne ;
   fin : accord final des deux pianos + glissando. Style d'accompagnement : stride (ragtime), arp, waltz, canon. */
export const DUEL_SONGS = [
  {
    n: 'The Entertainer (Joplin)',
    bpm: 84,
    style: 'stride',
    mel:
      'R:3 D4:0.5 D#4:0.5 E4:0.5 C5:1 E4:0.5 C5:1 E4:0.5 C5:0.5 C5:1.5 C5:0.5 D5:0.5 D#5:0.5 E5:0.5 C5:0.5 ' +
      'D5:0.5 E5:1 B4:0.5 D5:1 C5:1 C5:2 R:1 D4:0.5 D#4:0.5 E4:0.5 C5:1 E4:0.5 C5:1 E4:0.5 C5:0.5 ' +
      'C5:2 R:0.5 A4:0.5 G4:0.5 F#4:0.5 A4:0.5 C5:0.5 E5:1 D5:0.5 C5:0.5 A4:0.5 D5:0.5 D5:3 D4:0.5 D#4:0.5 ' +
      'E4:0.5 C5:1 E4:0.5 C5:1 E4:0.5 C5:0.5 C5:1.5 C5:0.5 D5:0.5 D#5:0.5 E5:0.5 C5:0.5 D5:0.5 E5:1 B4:0.5 D5:1 C5:1 C5:4',
    ch: 'N:4 C:4 C:4 G7:4 C:4 C:4 C:2 D7:2 D7:4 G7:4 C:4 C:4 G7:4 C:4',
  },
  {
    n: 'When the Saints Go Marching In',
    bpm: 150,
    style: 'stride',
    mel:
      'R:1 C4:1 E4:1 F4:1 G4:4 R:1 C4:1 E4:1 F4:1 G4:4 R:1 C4:1 E4:1 F4:1 G4:2 E4:2 C4:2 E4:2 D4:4 ' +
      'R:1 E4:1 E4:1 D4:1 C4:3 C4:1 E4:2 G4:2 G4:1 F4:3 R:1 E4:1 F4:1 G4:1 E4:2 C4:2 D4:4 C4:4',
    ch: 'C:4 C:4 C:4 C:4 C:4 C:4 C:4 G7:4 C:4 C7:4 F:4 F:4 C:4 C:4 G7:4 C:4',
  },
  {
    n: 'Ode à la joie (Beethoven)',
    bpm: 112,
    style: 'arp',
    mel:
      'E4:1 E4:1 F4:1 G4:1 G4:1 F4:1 E4:1 D4:1 C4:1 C4:1 D4:1 E4:1 E4:1.5 D4:0.5 D4:2 ' +
      'E4:1 E4:1 F4:1 G4:1 G4:1 F4:1 E4:1 D4:1 C4:1 C4:1 D4:1 E4:1 D4:1.5 C4:0.5 C4:2 ' +
      'D4:1 D4:1 E4:1 C4:1 D4:1 E4:0.5 F4:0.5 E4:1 C4:1 D4:1 E4:0.5 F4:0.5 E4:1 D4:1 C4:1 D4:1 G3:2 ' +
      'E4:1 E4:1 F4:1 G4:1 G4:1 F4:1 E4:1 D4:1 C4:1 C4:1 D4:1 E4:1 D4:1.5 C4:0.5 C4:2',
    ch: 'C:4 G:4 C:4 G:4 C:4 G:4 C:4 G:2 C:2 G:2 C:2 G:2 C:2 G:4 C:2 G:2 C:4 G:4 C:4 G:2 C:2',
  },
  {
    n: 'Jingle Bells',
    bpm: 160,
    style: 'stride',
    mel:
      'E4:1 E4:1 E4:2 E4:1 E4:1 E4:2 E4:1 G4:1 C4:1.5 D4:0.5 E4:4 F4:1 F4:1 F4:1.5 F4:0.5 F4:1 E4:1 E4:1 E4:0.5 E4:0.5 ' +
      'E4:1 D4:1 D4:1 E4:1 D4:2 G4:2 E4:1 E4:1 E4:2 E4:1 E4:1 E4:2 E4:1 G4:1 C4:1.5 D4:0.5 E4:4 ' +
      'F4:1 F4:1 F4:1 F4:1 F4:1 E4:1 E4:1 E4:0.5 E4:0.5 G4:1 G4:1 F4:1 D4:1 C4:4',
    ch: 'C:4 C:4 C:4 C:4 F:4 C:4 G7:4 G7:4 C:4 C:4 C:4 C:4 F:4 C:4 G7:4 C:4',
  },
  {
    n: 'Für Elise (Beethoven)',
    bpm: 132,
    style: 'arp3',
    mel:
      'E5:0.5 D#5:0.5 E5:0.5 D#5:0.5 E5:0.5 B4:0.5 D5:0.5 C5:0.5 A4:1 R:0.5 C4:0.5 E4:0.5 A4:0.5 ' +
      'B4:1 R:0.5 E4:0.5 G#4:0.5 B4:0.5 C5:1 R:0.5 E4:0.5 E5:0.5 D#5:0.5 E5:0.5 D#5:0.5 E5:0.5 B4:0.5 D5:0.5 C5:0.5 ' +
      'A4:1 R:0.5 C4:0.5 E4:0.5 A4:0.5 B4:1 R:0.5 E4:0.5 C5:0.5 B4:0.5 A4:3',
    ch: 'N:1 N:3 Am:3 E:3 Am:3 N:3 Am:3 E:3 Am:3',
  },
  {
    n: 'Frère Jacques (en canon)',
    bpm: 120,
    style: 'canon',
    mel:
      'C4:1 D4:1 E4:1 C4:1 C4:1 D4:1 E4:1 C4:1 E4:1 F4:1 G4:2 E4:1 F4:1 G4:2 ' +
      'G4:0.5 A4:0.5 G4:0.5 F4:0.5 E4:1 C4:1 G4:0.5 A4:0.5 G4:0.5 F4:0.5 E4:1 C4:1 C4:1 G3:1 C4:2 C4:1 G3:1 C4:2',
    ch: 'C:32',
  },
];
export const DUEL = { on: false, ev: [], i: 0, T0: 0, spb: 0.5, lastA: -9, lastB: -9, end: 0, name: '' };
export const pnFreq = (n, sh = 0) => {
  const m = n.match(/^([A-G])(#?)(\d)$/),
    k = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }[m[1]] + (m[2] ? 1 : 0);
  return 440 * Math.pow(2, (k + (+m[3] + 1) * 12 + sh - 69) / 12);
};
export function chordNotes(c) {
  const m = c.match(/^([A-G]#?)(m|7)?$/);
  if (!m) return null;
  const r = { C: 0, 'C#': 1, D: 2, 'D#': 3, E: 4, F: 5, 'F#': 6, G: 7, 'G#': 8, A: 9, 'A#': 10, B: 11 }[m[1]],
    iv = m[2] === 'm' ? [0, 3, 7] : m[2] === '7' ? [0, 4, 7, 10] : [0, 4, 7];
  return iv.map(i => r + i);
}
export const midiF = mi => 440 * Math.pow(2, (mi - 69) / 12);
/* construit la liste d'événements {t (temps), f, d, v, w ('A'|'B')} pour un passage */
export function duelEvents(S) {
  const ev = [];
  const mel = S.mel.split(' ').map(t => t.split(':')),
    ch = S.ch.split(' ').map(t => t.split(':'));
  const len = mel.reduce((a, [, d]) => a + +d, 0);
  const melody = (t0, who, sh, v) => {
    let t = t0;
    for (const [n, d] of mel) {
      if (n !== 'R') ev.push({ t, f: pnFreq(n, sh), d: +d * 0.95, v, w: who, p: 4 });
      t += +d;
    }
  };
  const accomp = (t0, who) => {
    let t = t0;
    for (const [c, d] of ch) {
      const L = +d,
        cn = chordNotes(c);
      if (cn) {
        const bass = 36 + cn[0],
          hi = cn.map(x => 60 + ((x + 5) % 12) - 5);
        if (S.style === 'stride')
          for (let k = 0; k < L; k++) {
            if (k % 2 === 0)
              ev.push({ t: t + k, f: midiF(bass + (k % 4 === 2 ? 7 : 0)), d: 0.9, v: 0.1, w: who, p: 3 });
            else hi.forEach(x => ev.push({ t: t + k, f: midiF(x - 12), d: 0.45, v: 0.05, w: who, p: 2 }));
          }
        else if (S.style === 'arp' || S.style === 'arp3') {
          const pat = [bass, bass + 7, bass + 12, bass + 12 + (cn[1] - cn[0]), bass + 12, bass + 7];
          for (let k = 0; k < L * 2; k++)
            ev.push({ t: t + k * 0.5, f: midiF(pat[k % pat.length]), d: 0.8, v: 0.06, w: who, p: 3 });
        } else for (let k = 0; k < L; k += 2) ev.push({ t: t + k, f: midiF(bass), d: 1.8, v: 0.08, w: who, p: 3 });
      }
      t += L;
    }
  };
  if (S.style === 'canon') {
    melody(0, 'A', 0, 0.12);
    melody(8, 'B', 12, 0.1);
    melody(16, 'A', -12, 0.1);
    accomp(0, 'A');
    accomp(16, 'B');
    return { ev, len: len + 16 };
  }
  melody(0, 'A', 0, 0.13);
  accomp(0, 'B');
  melody(len, 'B', 12, 0.11);
  melody(len, 'A', 0, 0.06);
  accomp(len, 'A');
  return { ev, len: len * 2 };
}
export function startDuel(k) {
  const S = DUEL_SONGS[k];
  if (!S) return;
  stopMelody();
  const a = ac(),
    { ev, len } = duelEvents(S),
    last = ch => chordNotes(ch.split(' ').slice(-1)[0].split(':')[0]) || [0, 4, 7];
  const fin = last(S.ch);
  /* accord final des deux pianos + glissando */
  fin.forEach(x => {
    ev.push({ t: len, f: midiF(48 + x), d: 3, v: 0.1, w: 'A', p: 4 });
    ev.push({ t: len, f: midiF(72 + x), d: 3, v: 0.08, w: 'B', p: 4 });
  });
  for (let j = 0; j < 10; j++) ev.push({ t: len - 1 + j * 0.1, f: midiF(72 + j * 2), d: 0.3, v: 0.05, w: 'B', p: 3 });
  ev.sort((x, y) => x.t - y.t);
  Object.assign(DUEL, {
    on: true,
    ev,
    i: 0,
    spb: 60 / S.bpm,
    T0: a ? a.currentTime + 0.2 : 0,
    end: PV.t + (len + 3) * (60 / S.bpm) + 0.5,
    name: S.n,
  });
  PV.songEnd = DUEL.end;
  toast('♪ Piano duel : ' + S.n);
}
export function stopDuel() {
  DUEL.on = false;
  stopMelody();
  PV.songEnd = 0;
}
/* programme les notes au fur et à mesure (0,6 s d'avance) */
export function updateDuel() {
  if (!DUEL.on) return;
  if (PV.t > DUEL.end || !AC) {
    DUEL.on = false;
    return;
  }
  const now = AC.currentTime;
  while (DUEL.i < DUEL.ev.length) {
    const e = DUEL.ev[DUEL.i],
      at = DUEL.T0 + e.t * DUEL.spb;
    if (at > now + 0.6) break;
    DUEL.i++;
    if (at < now - 0.05) continue;
    pianoNote(at - now, e.f, e.d * DUEL.spb, e.v, e.p);
    if (e.w === 'A') DUEL.lastA = PV.t + (at - now);
    else DUEL.lastB = PV.t + (at - now);
  }
}
export function duelMenu() {
  panel(
    'Piano duel · choisis une chanson',
    '<div class="gbtns">' +
      DUEL_SONGS.map((s, k) => `<button data-a="${k}"><b>${s.n}</b></button>`).join('') +
      '</div><button data-a="stop"><b>Arrêter</b></button>',
    a => {
      closeMenu();
      if (a === 'stop') return stopDuel();
      startDuel(+a);
    },
  );
}
