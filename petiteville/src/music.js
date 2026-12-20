import { PV } from './core/state.js';
import { MASTER, ac, melody, pianoNote, stopMelody, tone } from './audio.js';
import { panel } from './places/casino.js';
import { toast } from './ui/hud.js';
import { closeMenu } from './ui/menus.js';

export const SONGS = {
  piano: [
    [
      'Ode à la joie',
      'E4 E4 F4 G4 G4 F4 E4 D4 C4 C4 D4 E4 E4:1.5 D4:0.5 D4:2 E4 E4 F4 G4 G4 F4 E4 D4 C4 C4 D4 E4 D4:1.5 C4:0.5 C4:2',
    ],
    [
      'Frère Jacques',
      'C4 D4 E4 C4 C4 D4 E4 C4 E4 F4 G4:2 E4 F4 G4:2 G4:0.5 A4:0.5 G4:0.5 F4:0.5 E4 C4 G4:0.5 A4:0.5 G4:0.5 F4:0.5 E4 C4 C4 G3 C4:2 C4 G3 C4:2',
    ],
    [
      'Au clair de la lune',
      'C4 C4 C4 D4 E4:2 D4:2 C4 E4 D4 D4 C4:4 C4 C4 C4 D4 E4:2 D4:2 C4 E4 D4 D4 C4:4 D4 D4 D4 D4 A3:2 A3:2 D4 C4 B3 A3 G3:4',
    ],
    [
      'Ah! vous dirai-je, maman',
      'C4 C4 G4 G4 A4 A4 G4:2 F4 F4 E4 E4 D4 D4 C4:2 G4 G4 F4 F4 E4 E4 D4:2 G4 G4 F4 F4 E4 E4 D4:2 C4 C4 G4 G4 A4 A4 G4:2 F4 F4 E4 E4 D4 D4 C4:2',
    ],
    [
      'Vive le vent',
      'E4 E4 E4:2 E4 E4 E4:2 E4 G4 C4:1.5 D4:0.5 E4:4 F4 F4 F4:1.5 F4:0.5 F4 E4 E4 E4:0.5 E4:0.5 E4 D4 D4 E4 D4:2 G4:2 E4 E4 E4:2 E4 E4 E4:2 E4 G4 C4:1.5 D4:0.5 E4:4 F4 F4 F4 F4 F4 E4 E4 E4:0.5 E4:0.5 G4 G4 F4 D4 C4:4',
    ],
    [
      'Lettre à Élise',
      'E5:0.5 D#5:0.5 E5:0.5 D#5:0.5 E5:0.5 B4:0.5 D5:0.5 C5:0.5 A4:1.5 C4:0.5 E4:0.5 A4:0.5 B4:1.5 E4:0.5 G#4:0.5 B4:0.5 C5:1.5 E4:0.5 E5:0.5 D#5:0.5 E5:0.5 D#5:0.5 E5:0.5 B4:0.5 D5:0.5 C5:0.5 A4:1.5 C4:0.5 E4:0.5 A4:0.5 B4:1.5 E4:0.5 C5:0.5 B4:0.5 A4:2',
    ],
  ],
  /* violoniste du navire : grands airs classiques */
  violin: [
    [
      'Petite musique de nuit (Mozart)',
      'G4:1.5 D4:0.5 G4:1.5 D4:0.5 G4:0.5 D4:0.5 G4:0.5 B4:0.5 D5:2 C5:1.5 A4:0.5 C5:1.5 A4:0.5 C5:0.5 A4:0.5 F#4:0.5 A4:0.5 D4:2 G4:1 G4:1.5 B4:0.5 A4:0.5 G4:0.5 G4:0.5 F#4:0.5 F#4:1 A4:1.5 C5:0.5 F#4:0.5 A4:0.5 G4:2',
    ],
    [
      'Canon (Pachelbel)',
      'F#5:2 E5:2 D5:2 C#5:2 B4:2 A4:2 B4:2 C#5:2 D5 C#5 B4 A4 G4 F#4 G4 E4 D4 F#4 A4 G4 F#4 D4 F#4 E4 D4 B3 D4 A4 G4 B4 A4 G4 F#4:4',
    ],
    [
      'Le printemps (Vivaldi)',
      'E5 G#5:0.5 G#5:0.5 G#5 F#5:0.5 E5:0.5 B5:3 B5:0.5 A5:0.5 G#5 G#5:0.5 G#5:0.5 G#5 F#5:0.5 E5:0.5 B5:3 B5:0.5 A5:0.5 G#5 A5:0.5 B5:0.5 A5 G#5 F#5:2 E5:2',
    ],
    [
      'Ave Maria (Schubert)',
      'B4:3 A#4:0.5 B4:0.5 D5:1.5 C#5:0.5 B4:2 C#5:2 D5:1.5 C#5:0.5 B4:1 A4:1 F#4:3 G4:0.5 A4:0.5 B4:2 A4:1 G4:1 F#4:2 E4:1 D4:1 E4:4',
    ],
    [
      'Le cygne (Saint-Saëns)',
      'G5:3 F#5:0.5 B4:0.5 C#5:0.5 D5:0.5 E5:0.5 F#5:0.5 B4:3 D5:1 C#5:2 B4:1 A4:1 G4:3 A4:1 B4:4 A4:3 G4:1 F#4:4',
    ],
    [
      'Hymne à la joie (Beethoven)',
      'E5 E5 F5 G5 G5 F5 E5 D5 C5 C5 D5 E5 E5:1.5 D5:0.5 D5:2 E5 E5 F5 G5 G5 F5 E5 D5 C5 C5 D5 E5 D5:1.5 C5:0.5 C5:2',
    ],
  ],
  organ: [
    [
      'Amazing Grace',
      'D4 G4:2 B4:0.5 G4:0.5 B4:2 A4 G4:2 E4 D4:2 D4 G4:2 B4:0.5 G4:0.5 B4:2 A4:0.5 B4:0.5 D5:5 B4 D5:1.5 B4:0.5 D5:0.5 B4:0.5 G4:2 D4 E4:1.5 G4:0.5 G4:0.5 E4:0.5 D4:2 D4 G4:2 B4:0.5 G4:0.5 B4:2 A4 G4:5',
    ],
    [
      'Douce nuit',
      'G4:1.5 A4:0.5 G4 E4:3 G4:1.5 A4:0.5 G4 E4:3 D5:2 D5 B4:3 C5:2 C5 G4:3 A4:2 A4 C5:1.5 B4:0.5 A4 G4:1.5 A4:0.5 G4 E4:3 A4:2 A4 C5:1.5 B4:0.5 A4 G4:1.5 A4:0.5 G4 E4:3 D5:2 D5 F5:1.5 D5:0.5 B4 C5:3 E5:3 C5 G4 E4 G4:1.5 F4:0.5 D4 C4:4',
    ],
    [
      'Peuple fidèle (Adeste fideles)',
      'G4 G4:2 D4 G4 A4:2 D4:2 B4 A4 B4 C5 B4:2 A4 G4 G4:2 F#4 E4 F#4 G4 A4 B4 F#4:1.5 E4:0.5 D4:3 D5:2 C5 B4 C5:2 B4:2 A4 B4 G4 A4 F#4:1.5 E4:0.5 D4 G4 G4 F#4 G4 A4 G4:2 D4 B4 B4 A4 B4 C5 B4:2 A4 B4 C5 B4 A4 G4 F#4:2 G4 C5 B4:2 A4:1.5 G4:0.5 G4:4',
    ],
    [
      'Les anges dans nos campagnes',
      'B4 B4 B4 D5 D5:1.5 C5:0.5 B4:2 B4 A4 B4 D5 B4:1.5 A4:0.5 G4:2 B4 B4 B4 D5 D5:1.5 C5:0.5 B4:2 B4 A4 B4 D5 B4:1.5 A4:0.5 G4:2 D5:2 E5:0.5 D5:0.5 C5:0.5 B4:0.5 C5:2 D5:0.5 C5:0.5 B4:0.5 A4:0.5 B4:2 C5:0.5 B4:0.5 A4:0.5 G4:0.5 A4:1.5 D4:0.5 G4 A4 B4 C5 B4:2 A4:2 D5:2 E5:0.5 D5:0.5 C5:0.5 B4:0.5 C5:2 D5:0.5 C5:0.5 B4:0.5 A4:0.5 B4:2 C5:0.5 B4:0.5 A4:0.5 G4:0.5 A4:1.5 D4:0.5 G4 A4 B4 A4 G4:4',
    ],
    [
      'Ave Maria de Lourdes',
      'G4 C5 C5 E5 C5 C5 E5 D5 D5 C5 B4:2 G4 B4 B4 D5 B4 B4 D5 C5 C5 B4 C5:3 G4 C5:2 G4 C5:2 G4 C5 D5 B4 C5:3 F5 E5:2 D5 E5:2 G4 C5 D5 B4 C5:4',
    ],
    /* mariages et funérailles (œuvres du domaine public) */
    [
      '💍 Marche nuptiale (Wagner)',
      'G4 C5:1.5 C5:0.5 C5:3 G4 D5:1.5 B4:0.5 C5:3 G4 C5:1.5 F5:0.5 F5:2 E5 D5:1.5 C5:0.5 B4:1.5 C5:0.5 D5:3 G4 C5:1.5 C5:0.5 C5:3 G4 D5:1.5 B4:0.5 C5:3 G4 C5:1.5 E5:0.5 G5:2 E5 C5:1.5 A4:0.5 C5:1.5 B4:0.5 C5:4',
    ],
    [
      '💍 Canon de Pachelbel',
      'F#5:2 E5:2 D5:2 C#5:2 B4:2 A4:2 B4:2 C#5:2 D5:2 C#5:2 B4:2 A4:2 G4:2 F#4:2 G4:2 E4:2 D4 F#4 A4 G4 F#4 D4 F#4 E4 D4 B3 D4 A4 G4 B4 A4 G4 F#4 D4 E4 C#5 D5 F#5 A5 A4 B4 G4 A4 F#4 D4 D5 D5:1.5 C#5:0.5 D5:4',
    ],
    [
      '💍 Marche nuptiale (Mendelssohn)',
      'C5:0.5 C5:0.25 C5:0.25 C5 C5:0.5 C5:0.25 C5:0.25 C5 C5:0.5 C5:0.25 C5:0.25 C5:0.5 C5:0.25 C5:0.25 C5:0.5 C5:0.5 E5:3 E5:0.5 A5:2 G5:0.5 E5:0.5 C5:1.5 E5:0.5 G5:1.5 F5:0.5 E5:1.5 D5:0.5 C5:3 E5:0.5 A5:2 G5:0.5 E5:0.5 C5:1.5 E5:0.5 G5 B5 C6:4',
    ],
    [
      '🕊️ Marche funèbre (Chopin)',
      'C4:1.5 C4 C4:0.5 C4:2 D#4:1.5 D4:0.5 D4 C4:0.5 C4 B3:0.5 C4:3 C4:1.5 C4 C4:0.5 C4:2 D#4:1.5 D4:0.5 D4 C4:0.5 C4 B3:0.5 C4:3 D#4:2 D#4:1.5 D4:0.5 C4:1.5 A#3:0.5 A#3:2 C4:2 G3:3',
    ],
    [
      '🕊️ Plus près de toi, mon Dieu',
      'B4 A4 G4 G4:2 E4 E4:2 D4 G4 B4 A4:3 B4 A4 G4 G4:2 E4 E4:2 D4 G4 A4 G4:3 A4 B4 C5 B4:2 A4 G4:2 E4 G4 A4 B4:3 B4 A4 G4 G4:2 E4 E4:2 D4 G4 A4 G4:4',
    ],
    [
      '🕊️ Ave Verum (Mozart)',
      'D4:2 F#4:2 A4:2 G#4:2 G4:2 G4:2 F#4:2 F#4:2 E4:2 F#4:1.5 E4:0.5 E4:4 D4:2 F#4:2 A4:2 G#4:2 G4:2 G4:2 F#4:2 E4:2 D4:4',
    ],
  ],
  juke: [
    [
      'Route 73 (pop)',
      'E4:0.5 G4:0.5 C5 C5:0.5 B4:0.5 C5 D5 E5:2 D5:0.5 C5:0.5 B4 G4 A4:2 G4 E4:0.5 G4:0.5 A4 A4:0.5 G4:0.5 A4 C5 B4:2 G4:0.5 A4:0.5 B4 D5 C5:3 E5:0.5 E5:0.5 E5 D5 C5 D5:0.5 E5:0.5 G5:2 E5:0.5 D5:0.5 C5 A4 C5:2 D5 E5:0.5 D5:0.5 C5 B4 A4 G4 A4:0.5 B4:0.5 C5:4',
      'pop',
    ],
    [
      'Nuit à Petiteville (pop)',
      'A4:0.5 A4:0.5 C5 E5 D5:0.5 C5:0.5 D5 E5:2 C5:0.5 B4:0.5 A4 G4 A4:3 A4:0.5 C5:0.5 F5 E5 D5:0.5 C5:0.5 D5 E5:2 G5:0.5 E5:0.5 D5 C5 D5:3 E5:0.5 E5:0.5 F5 E5 D5 C5:0.5 D5:0.5 E5:2 C5:0.5 B4:0.5 A4 B4 C5:2 B4:0.5 A4:0.5 G4 B4 A4:4',
      'pop',
    ],
    [
      'Oh! Susanna (country)',
      'C4:0.5 D4:0.5 E4 G4 G4:1.5 A4:0.5 G4 E4 C4:1.5 D4:0.5 E4 E4 D4 C4 D4:3 C4:0.5 D4:0.5 E4 G4 G4:1.5 A4:0.5 G4 E4 C4:1.5 D4:0.5 E4 E4 D4 D4 C4:3 F4:2 A4:2 A4 A4 G4 G4 E4 C4 D4:3 C4:0.5 D4:0.5 E4 G4 G4:1.5 A4:0.5 G4 E4 C4:1.5 D4:0.5 E4 E4 D4 D4 C4:3',
      'country',
    ],
    [
      'Camptown Races (country)',
      'G4:0.5 G4:0.5 E4:0.5 G4:0.5 A4:0.5 G4:0.5 E4 E4:0.5 D4:1.5 E4:0.5 D4:1.5 G4:0.5 G4:0.5 E4:0.5 G4:0.5 A4:0.5 G4:0.5 E4 D4:0.5 D4:0.5 E4:0.5 D4:0.5 C4:2 C4:1.5 C4:0.5 E4:0.5 G4:0.5 C5:2 A4:1.5 A4:0.5 C5:0.5 A4:0.5 G4:2 G4:0.5 G4:0.5 E4:0.5 E4:0.5 G4:0.5 G4:0.5 E4:0.5 E4:0.5 D4:0.5 E4:0.5 D4:0.5 C4:2.5',
      'country',
    ],
    [
      'Red River Valley (country)',
      'G4:0.5 C5:0.5 E5 E5 E5:1.5 D5:0.5 E5 D5 C5:3 G4:0.5 C5:0.5 E5 C5 E5 G5 F5:3 A5:0.5 G5:0.5 F5 F5 E5 E5 D5 E5 F5:3 G4:0.5 B4:0.5 D5 C5 B4 A4 B4 C5:3',
      'country',
    ],
    [
      "She'll Be Comin' Round the Mountain (country)",
      'G4:0.5 A4:0.5 C5 C5 C5 A4 G4 E4 G4 C5:3 C5:0.5 D5:0.5 E5 E5 E5 G5 E5 D5 C5 D5:3 G5:0.5 F5:0.5 E5 E5 E5 D5 C5 C5 C5 A4 A4 A4:0.5 C5:0.5 G4 F4 E4:0.5 F4:0.5 G4 F4 E4 D4 C4:3',
      'country',
    ],
  ],
  disco: [
    [
      'Boule disco',
      'A4:0.5 A4:0.5 C5:0.5 A4:0.5 E5 D5:0.5 C5:0.5 A4 G4:0.5 A4:0.5 C5 A4:2 A4:0.5 A4:0.5 C5:0.5 E5:0.5 G5 E5:0.5 D5:0.5 E5:2 D5:0.5 C5:0.5 A4:0.5 G4:0.5 A4:3',
      'disco',
    ],
    [
      'Plancher lumineux',
      'E5:0.5 E5:0.5 D5:0.5 E5:0.5 G5 E5 D5:0.5 C5:0.5 D5 E5:2 C5:0.5 C5:0.5 B4:0.5 C5:0.5 E5 C5 B4:0.5 A4:0.5 B4 C5:2 E5:0.5 G5:0.5 A5 G5:0.5 E5:0.5 D5 C5:0.5 D5:0.5 E5:3',
      'disco',
    ],
    [
      'Néon 1979',
      'D5:0.5 F5:0.5 A5:0.5 F5:0.5 D5 C5 D5:0.5 F5:0.5 G5 F5:2 D5:0.5 F5:0.5 A5:0.5 C6:0.5 A5 G5 F5:0.5 G5:0.5 A5 D5:2 C5:0.5 D5:0.5 F5 E5:0.5 D5:0.5 C5 D5:3',
      'disco',
    ],
    [
      'Nuit étoilée',
      'G4:0.5 B4:0.5 D5:0.5 G5:0.5 F#5 D5 E5:0.5 D5:0.5 B4 G4:2 G4:0.5 B4:0.5 D5:0.5 G5:0.5 A5 G5 F#5:0.5 E5:0.5 D5 B4:2 C5:0.5 D5:0.5 E5 D5:0.5 C5:0.5 B4 A4:0.5 B4:0.5 G4:3',
      'disco',
    ],
    [
      'Danse en Beauce',
      'C5:0.5 C5:0.5 E5:0.5 G5:0.5 A5 G5 E5:0.5 C5:0.5 D5 E5:2 F5:0.5 F5:0.5 E5:0.5 D5:0.5 C5 D5 E5:0.5 G5:0.5 E5 C5:2 A4:0.5 C5:0.5 D5 E5:0.5 D5:0.5 C5 B4:0.5 G4:0.5 C5:3',
      'disco',
    ],
  ],
  dance: [
    [
      'Nuit blanche à Montréal',
      'A4:0.5 A4:0.5 E5:0.5 A4:0.5 D5:0.5 A4:0.5 C5:0.5 B4:0.5 A4:0.5 A4:0.5 E5:0.5 A4:0.5 G5:0.5 E5:0.5 D5 F4:0.5 F4:0.5 C5:0.5 F4:0.5 A4:0.5 C5:0.5 E5:0.5 D5:0.5 G4:0.5 G4:0.5 D5:0.5 G4:0.5 B4:0.5 D5:0.5 E5 A4:0.5 A4:0.5 E5:0.5 A4:0.5 D5:0.5 A4:0.5 C5:0.5 B4:0.5 A4:0.5 A4:0.5 E5:0.5 A4:0.5 G5:0.5 E5:0.5 D5 F4:0.5 F4:0.5 C5:0.5 F4:0.5 A4:0.5 C5:0.5 E5:0.5 D5:0.5 G4:0.5 G4:0.5 D5:0.5 G4:0.5 B4:0.5 D5:0.5 E5',
      'dance',
    ],
    [
      'Pulsation',
      'E5:0.5 B4:0.5 G4:0.5 B4:0.5 E5:0.5 B4:0.5 G5:0.5 F#5:0.5 E5:0.5 B4:0.5 G4:0.5 B4:0.5 D5 C5 C5:0.5 G4:0.5 E4:0.5 G4:0.5 C5:0.5 G4:0.5 E5:0.5 D5:0.5 D5:0.5 A4:0.5 F#4:0.5 A4:0.5 B4 B4 E5:0.5 B4:0.5 G4:0.5 B4:0.5 E5:0.5 B4:0.5 G5:0.5 F#5:0.5 E5:0.5 B4:0.5 G4:0.5 B4:0.5 D5 C5 C5:0.5 G4:0.5 E4:0.5 G4:0.5 C5:0.5 G4:0.5 E5:0.5 D5:0.5 D5:0.5 A4:0.5 F#4:0.5 A4:0.5 B4 B4',
      'dance',
    ],
    [
      'Laser',
      'C5:0.5 C5:0.5 C6:0.5 C5:0.5 A#4:0.5 C5:0.5 G5:0.5 C5:0.5 D#5:0.5 C5:0.5 F5:0.5 D#5:0.5 D5:0.5 A#4:0.5 C5 G#4:0.5 G#4:0.5 G#5:0.5 G#4:0.5 G4:0.5 G#4:0.5 D#5:0.5 G#4:0.5 A#4:0.5 A#4:0.5 F5:0.5 A#4:0.5 D5 C5 C5:0.5 C5:0.5 C6:0.5 C5:0.5 A#4:0.5 C5:0.5 G5:0.5 C5:0.5 D#5:0.5 C5:0.5 F5:0.5 D#5:0.5 D5:0.5 A#4:0.5 C5 G#4:0.5 G#4:0.5 G#5:0.5 G#4:0.5 G4:0.5 G#4:0.5 D#5:0.5 G#4:0.5 A#4:0.5 A#4:0.5 F5:0.5 A#4:0.5 D5 C5',
      'dance',
    ],
  ],
  rap: [
    [
      'Rue Principale',
      'A3 C4:0.5 A3:0.5 E4 D4:0.5 C4:0.5 A3 C4:0.5 A3:0.5 G3 A3 A3 C4:0.5 A3:0.5 E4 G4:0.5 E4:0.5 D4 C4:0.5 D4:0.5 E4 A3 A3 C4:0.5 A3:0.5 E4 D4:0.5 C4:0.5 A3 C4:0.5 A3:0.5 G3 A3 A3 C4:0.5 A3:0.5 E4 G4:0.5 E4:0.5 D4 C4:0.5 D4:0.5 E4 A3',
      'rap',
    ],
    [
      'Flow du Nord',
      'D4:0.5 D4:0.5 F4 D4:0.5 C4:0.5 A3 D4:0.5 F4:0.5 G4 F4:0.5 D4:0.5 C4 D4 D4:0.5 D4:0.5 F4 A4:0.5 G4:0.5 F4 D4:0.5 C4:0.5 A3:0.5 C4:0.5 D4 D4 D4:0.5 D4:0.5 F4 D4:0.5 C4:0.5 A3 D4:0.5 F4:0.5 G4 F4:0.5 D4:0.5 C4 D4 D4:0.5 D4:0.5 F4 A4:0.5 G4:0.5 F4 D4:0.5 C4:0.5 A3:0.5 C4:0.5 D4 D4',
      'rap',
    ],
    [
      'Beauce Boom Bap',
      'E4 G4:0.5 E4:0.5 B3 D4:0.5 E4:0.5 G4 A4:0.5 G4:0.5 E4 D4 E4 G4:0.5 E4:0.5 B3 D4:0.5 E4:0.5 B4 A4:0.5 G4:0.5 E4 E4 E4 G4:0.5 E4:0.5 B3 D4:0.5 E4:0.5 G4 A4:0.5 G4:0.5 E4 D4 E4 G4:0.5 E4:0.5 B3 D4:0.5 E4:0.5 B4 A4:0.5 G4:0.5 E4 E4',
      'rap',
    ],
  ],
  popr: [
    [
      'Été sans fin',
      'G4:0.5 A4:0.5 B4 B4 B4:0.5 A4:0.5 B4 D5 B4:2 A4:0.5 G4:0.5 E4 G4 A4:2 G4:0.5 A4:0.5 B4 B4 B4:0.5 C5:0.5 D5 E5 D5:2 B4:0.5 A4:0.5 G4 A4 G4:2 G4:0.5 A4:0.5 B4 B4 B4:0.5 A4:0.5 B4 D5 B4:2 A4:0.5 G4:0.5 E4 G4 A4:2 G4:0.5 A4:0.5 B4 B4 B4:0.5 C5:0.5 D5 E5 D5:2 B4:0.5 A4:0.5 G4 A4 G4:2',
      'pop',
    ],
    [
      'Cœur néon',
      'E5:0.5 D5:0.5 C5 C5 E5 G5 A5:2 G5:0.5 E5:0.5 D5 C5 D5:2 E5:0.5 D5:0.5 C5 C5 E5 G5 C6:2 B5:0.5 A5:0.5 G5 E5 C5:2 E5:0.5 D5:0.5 C5 C5 E5 G5 A5:2 G5:0.5 E5:0.5 D5 C5 D5:2 E5:0.5 D5:0.5 C5 C5 E5 G5 C6:2 B5:0.5 A5:0.5 G5 E5 C5:2',
      'pop',
    ],
    [
      'Ciel orange',
      'C5 D5 E5:0.5 G5:0.5 E5 D5 C5:0.5 A4:0.5 C5 D5:2 C5 D5 E5:0.5 G5:0.5 A5 G5 E5:0.5 D5:0.5 C5 C5:2 C5 D5 E5:0.5 G5:0.5 E5 D5 C5:0.5 A4:0.5 C5 D5:2 C5 D5 E5:0.5 G5:0.5 A5 G5 E5:0.5 D5:0.5 C5 C5:2',
      'pop',
    ],
  ],
  latino: [
    [
      'Calor de verano',
      'E5:0.5 E5:0.5 D5:0.5 E5:0.5 F5 E5:0.5 D5:0.5 C5 A4:0.5 C5:0.5 D5 E5:2 D5:0.5 D5:0.5 C5:0.5 D5:0.5 E5 D5:0.5 C5:0.5 B4 G4:0.5 B4:0.5 C5 D5:2 E5:0.5 E5:0.5 D5:0.5 E5:0.5 F5 E5:0.5 D5:0.5 C5 A4:0.5 C5:0.5 D5 E5:2 D5:0.5 D5:0.5 C5:0.5 D5:0.5 E5 D5:0.5 C5:0.5 B4 G4:0.5 B4:0.5 C5 D5:2',
      'latino',
    ],
    [
      'Playa Petiteville',
      'A4:0.5 C5:0.5 E5:0.5 A5:0.5 G5 E5 F5:0.5 E5:0.5 D5 C5 D5:0.5 E5:0.5 A4 G4:0.5 A4:0.5 C5 E5 D5 C5:0.5 B4:0.5 A4:2 A4:0.5 C5:0.5 E5:0.5 A5:0.5 G5 E5 F5:0.5 E5:0.5 D5 C5 D5:0.5 E5:0.5 A4 G4:0.5 A4:0.5 C5 E5 D5 C5:0.5 B4:0.5 A4:2',
      'latino',
    ],
    [
      'Ritmo caliente',
      'D5:0.5 F5:0.5 A5:0.5 F5:0.5 G5 F5:0.5 E5:0.5 D5 A4:0.5 D5:0.5 F5 E5:2 C5:0.5 E5:0.5 G5:0.5 E5:0.5 F5 E5:0.5 D5:0.5 C5 A4:0.5 C5:0.5 E5 D5:2 D5:0.5 F5:0.5 A5:0.5 F5:0.5 G5 F5:0.5 E5:0.5 D5 A4:0.5 D5:0.5 F5 E5:2 C5:0.5 E5:0.5 G5:0.5 E5:0.5 F5 E5:0.5 D5:0.5 C5 A4:0.5 C5:0.5 E5 D5:2',
      'latino',
    ],
  ],
};
export const NOTE = { C: 0, 'C#': 1, D: 2, 'D#': 3, E: 4, F: 5, 'F#': 6, G: 7, 'G#': 8, A: 9, 'A#': 10, B: 11 };
export const NN = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
export function transp(txt, st) {
  return txt
    .split(' ')
    .map(tok => {
      const m = tok.match(/^([A-G]#?)(\d)(:.*)?$/);
      if (!m) return tok;
      const mi = NOTE[m[1]] + (+m[2] + 1) * 12 + st;
      return NN[mi % 12] + (Math.floor(mi / 12) - 1) + (m[3] || '');
    })
    .join(' ');
}
export const nfreq = n => {
  const m = n.match(/^([A-G]#?)(\d)$/);
  return 440 * Math.pow(2, (NOTE[m[1]] + (+m[2] + 1) * 12 - 69) / 12);
};
export let NB = null;
export function drum(when, kind) {
  const a = ac();
  if (!a) return;
  const t0 = a.currentTime + when;
  if (kind === 'kick') {
    const o = a.createOscillator(),
      g = a.createGain();
    o.frequency.setValueAtTime(130, t0);
    o.frequency.exponentialRampToValueAtTime(42, t0 + 0.14);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(0.22, t0 + 0.005);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.2);
    o.connect(g).connect(MASTER || a.destination);
    o.start(t0);
    o.stop(t0 + 0.25);
    o._g = g;
    o._t0 = t0;
    melody.push(o);
    return;
  }
  if (!NB) {
    const n = (a.sampleRate * 0.3) | 0;
    NB = a.createBuffer(1, n, a.sampleRate);
    const c = NB.getChannelData(0);
    for (let i = 0; i < n; i++) c[i] = Math.random() * 2 - 1;
  }
  const s = a.createBufferSource(),
    f = a.createBiquadFilter(),
    g = a.createGain(),
    d = kind === 'hat' ? 0.04 : 0.12;
  s.buffer = NB;
  f.type = kind === 'hat' ? 'highpass' : 'bandpass';
  f.frequency.value = kind === 'hat' ? 7000 : 1800;
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.linearRampToValueAtTime(kind === 'hat' ? 0.05 : 0.14, t0 + 0.003);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + d);
  s.connect(f)
    .connect(g)
    .connect(MASTER || a.destination);
  s.start(t0);
  s.stop(t0 + d + 0.03);
  s._g = g;
  s._t0 = t0;
  melody.push(s);
}
export function playSong(k, inst) {
  stopMelody();
  const [name, txt, style] = SONGS[inst][k],
    q =
      inst === 'organ'
        ? 0.55
        : style === 'dance'
          ? 0.24
          : style === 'rap'
            ? 0.36
            : style === 'latino'
              ? 0.29
              : style === 'disco'
                ? 0.27
                : style === 'pop'
                  ? 0.34
                  : style === 'country'
                    ? 0.3
                    : 0.4;
  let w = 0.08;
  const seq = [];
  for (const tok of txt.split(' ')) {
    const [n, d] = tok.split(':'),
      dur = (+d || 1) * q,
      f = nfreq(n);
    seq.push([w, dur, f]);
    if (inst === 'organ') {
      melody.push(
        tone(f, dur * 1.02, w, 'sawtooth', 0.025),
        tone(f * 2, dur, w, 'sine', 0.02),
        tone(f / 2, dur, w, 'sine', 0.035),
        tone(f * 1.5, dur, w, 'sine', 0.008),
      );
    } else if (style === 'dance') {
      melody.push(tone(f, dur * 0.8, w, 'sawtooth', 0.028), tone(f * 1.005, dur * 0.8, w, 'sawtooth', 0.02));
    } else if (style === 'rap') {
      melody.push(tone(f, dur * 0.6, w, 'triangle', 0.06));
    } else if (style === 'latino') {
      melody.push(
        tone(f, Math.min(dur, 0.22), w, 'square', 0.03),
        tone(f * 2, Math.min(dur, 0.12), w, 'triangle', 0.02),
      );
    } else if (inst === 'juke' || inst === 'disco' || inst === 'popr') {
      melody.push(
        tone(f, dur * 0.9, w, style === 'country' ? 'sawtooth' : 'square', style === 'country' ? 0.03 : 0.03),
      );
    } else if (inst === 'piano') pianoNote(w, f, dur * 1.5, 0.14);
    else if (inst === 'violin')
      /* archet : son soutenu, légèrement désaccordé pour le vibrato */
      melody.push(
        tone(f, dur * 1.05, w, 'sawtooth', 0.022),
        tone(f * 1.004, dur * 1.05, w, 'sawtooth', 0.016),
        tone(f, dur * 1.05, w, 'sine', 0.05),
      );
    else melody.push(tone(f, dur * 1.6, w, 'triangle', 0.15), tone(f * 2, dur * 0.6, w, 'sine', 0.03));
    w += dur;
  }
  if (['juke', 'disco', 'dance', 'rap', 'popr', 'latino'].includes(inst)) {
    const at = x => {
      let r = seq[0];
      for (const s of seq) if (s[0] <= x + 0.01) r = s;
      return r[2];
    };
    for (let b = 0, x = 0.08; x < w - 0.05; b++, x += q / 2) {
      const beat = b % 2 === 0,
        i = ((b / 2) | 0) % 4,
        f = at(x);
      if (style === 'dance') {
        if (beat) drum(x, 'kick');
        else {
          drum(x, 'hat');
          melody.push(tone(f / 4, q * 0.4, x, 'sawtooth', 0.05));
        }
        if (beat && (i === 1 || i === 3)) drum(x, 'snare');
      } else if (style === 'rap') {
        const st = b % 8;
        if (st === 0 || st === 5) {
          drum(x, 'kick');
          melody.push(tone(f / 4, q * 1.6, x, 'sine', 0.16));
        }
        if (st === 2 || st === 6) drum(x, 'snare');
        drum(x, 'hat');
      } else if (style === 'latino') {
        const st = b % 8;
        if (beat) {
          drum(x, 'kick');
          melody.push(tone(f / 4, q * 0.5, x, 'triangle', 0.1));
        }
        if (st === 3 || st === 6) drum(x, 'snare');
        else if (!beat) drum(x, 'hat');
      } else if (style === 'disco') {
        if (beat) drum(x, 'kick');
        else drum(x, 'hat');
        if (beat && (i === 1 || i === 3)) drum(x, 'snare');
        melody.push(tone(b % 2 ? f / 2 : f / 4, q * 0.42, x, 'sawtooth', 0.05));
      } else if (style === 'pop') {
        drum(x, 'hat');
        if (beat && (i === 0 || i === 2)) drum(x, 'kick');
        if (beat && (i === 1 || i === 3)) drum(x, 'snare');
        melody.push(tone(f / 4, q * 0.45, x, 'triangle', 0.09));
      } else {
        if (beat) {
          if (i % 2 === 0) {
            drum(x, 'kick');
            melody.push(tone((i === 0 ? f : f * 0.75) / 4, q * 0.8, x, 'triangle', 0.1));
          } else drum(x, 'snare');
        } else drum(x, 'hat');
      }
    }
  }
  toast('♪ ' + name);
  PV.songEnd = PV.t + w;
}
export function songMenu(inst) {
  const nm = { piano: 'Piano', violin: 'Violon', organ: 'Orgue', juke: 'Juke-box', disco: 'DJ' }[inst];
  panel(
    nm + ' · choisis une chanson',
    '<div class="gbtns">' +
      SONGS[inst].map((s, k) => `<button data-a="${k}"><b>${s[0]}</b></button>`).join('') +
      '</div><button data-a="stop"><b>Arrêter la musique</b></button>',
    a => {
      if (a === 'stop') {
        stopMelody();
        PV.songEnd = 0;
        return;
      }
      playSong(+a, inst);
      closeMenu();
    },
  );
}

export function init() {
  for (const st of ['dance', 'rap', 'popr', 'latino'])
    SONGS[st] = SONGS[st].map(([n, m, sty]) => {
      const A = m,
        B = transp(m, 5),
        C = transp(m, -3);
      return [n, [A, A, B, B, A, C, A, B, B, A].join(' '), sty];
    });
}
