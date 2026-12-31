// État de jeu partagé : variables réassignées par plusieurs modules (un import ES ne peut pas être réassigné).
// Regroupées par module d'origine.
export const PV = {
  // core/engine
  POL: null,
  JAIL: null,
  HUG: null,
  // places/city
  car: undefined, // initialisé dans places/city.js
  shake: 0,
  bumpT: 0, // physics.js : moment du dernier choc de l'auto conduite (essai routier de Cassy Auto)
  bumpSp: 0, // physics.js : vitesse de ce choc
  player: undefined, // initialisé dans places/city.js
  // places/beach
  roof: false,
  drunkUntil: 0,
  beatT: 0,
  beatI: 0,
  pdive: null,
  djOn: false,
  spaT: 0,
  lh: false,
  // places/houses
  roulWheel: null,
  roulSpinUntil: 0,
  // places/minigolf
  CASI: -1,
  customFn: null,
  // music
  libGlobeSpin: 0,
  songEnd: 0,
  // npcs/indoor
  curWhere: -1,
  // places/buildings
  strongUntil: 0,
  dressCam: null,
  // vehicles/radio
  radioMenu: false,
  // places/farm
  jumpY: 0,
  jumpVY: 0,
  jumping: false,
  floorY: 0,
  deckY: 0,
  fov: 0, // angle de vue imposé (longue-vue de la promenade), 0 = normal (58) // hauteur du plancher de l'intérieur courant (ponts du navire de croisière), 0 ailleurs
  hopT: -9,
  hopP: null,
  // places/fantasia
  CYS: 0,
  JOYX: 0,
  JOYY: 0,
  CAMFN: null,
  CAMLOOK: null,
  // places/fantasia2
  slideP: null,
  // ui/hud
  money: undefined, // initialisé dans ui/hud.js
  bank: undefined, // initialisé dans ui/hud.js
  inside: undefined, // initialisé dans ui/hud.js
  driving: undefined, // initialisé dans ui/hud.js
  camYaw: undefined, // initialisé dans ui/hud.js
  face: undefined, // initialisé dans ui/hud.js
  lastDrag: undefined, // initialisé dans ui/hud.js
  rideLook: 0, // manège à caméra embarquée : rotation du regard (glisser le doigt), revient au centre
  snap: undefined, // initialisé dans ui/hud.js
  t: undefined, // initialisé dans ui/hud.js
  cur: undefined, // initialisé dans ui/hud.js
  mvx: undefined, // initialisé dans ui/hud.js
  mvz: undefined, // initialisé dans ui/hud.js
  doorCd: undefined, // initialisé dans ui/hud.js
  // player/eat
  polSlide: -9,
  siren: false,
  sirenT: 0,
  pose: null,
  eat: null,
  tvOn: null,
  outfitI: 0,
  // ui/menus
  menuK: null,
  menuPos: null,
  // combat
  punchT: -9,
  hitBack: null, // recul du joueur frappé par un PNJ qui riposte {t,x,z,down} (down : coup final, au sol ~2 s)
  // vehicles/boats
  lyreT: 0,
  lyreI: 0,
  // player/swim
  swimming: false,
  heavy: 1, // facteur de vitesse à pied (lingots volés à la banque, bankHeist.js)
  swimTilt: 0,
  lastSpl: 0,
  dive: null,
  // player/emotes
  emote: null,
  loftOn: false,
  farmTxt: '', // places/farmJob : progression du travail aux champs affichée en haut (vide = rien)
  bjump: null,
  // controls
  steer: 0,
};
