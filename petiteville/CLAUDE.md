# Petiteville — contexte du projet

Jeu de ville 3D en monde ouvert, entre GTA (PS5) et Brookhaven (Roblox), jouable sur iPhone dans le navigateur.
Tout le jeu tient dans **un seul fichier** : `index.html` (~4 300 lignes, ~630 Ko), Three.js r149 chargé par CDN
(`https://cdn.jsdelivr.net/npm/three@0.149.0/build/three.min.js`, UMD). Aucune étape de build.
Publié par GitHub Pages : `https://juldoy.github.io/claude-project/petiteville/` (voir `.github/workflows/pages.yml`).

Historique : construit dans une longue conversation Claude (claude.ai, déc. 2026), puis transféré ici.
Conversation d'origine : https://claude.ai/chat/52467110-e2ae-3a15-a8fa-db4448afb858
Ancienne copie publiée en artifact (public) : https://claude.ai/artifact/Wdzp183VAH5D9RGkuGeJK6 —
**la source de vérité est maintenant ce dépôt** (ne plus modifier l'artifact).

## Comment travailler avec l'utilisateur

- Toujours répondre **en français** (Québec), **de façon concise** (pas une page d'explications).
- Il joue surtout **sur son téléphone (iPhone)** : contrôles tactiles (joystick, boutons), écran étroit, audio iOS.
- Il signale des bugs en phrases courtes ; corriger, vérifier, puis résumer en quelques puces ce qui a changé.
- Dire « mis à jour » plutôt que « publié ».
- Être honnête sur ce qui a été vérifié (test headless, capture) et ce qui ne l'a pas été.
- Il est tech lead/développeur : le vocabulaire technique est OK, mais il veut surtout le résultat en jeu.

## Règles permanentes du jeu (demandées par l'utilisateur)

1. **Tout bâtiment doit pouvoir être visité de l'intérieur.** Jamais de bâtiment décoratif fermé.
   Exceptions acceptées : comptoirs, kiosques, guichets.
2. **Aucune bulle de bande dessinée, ni étoiles/particules blanches** lors des impacts.
3. **Pas de récompense en argent** dans les jeux de la cour d'école.
4. **Enfants : jamais frappables.** Ils ne sont pas dans `npcs[]` (pas de punch, tacle, voiture, ballon).
   Ils bloquent le joueur comme un obstacle et s'écartent des voitures (`KIDS[]`, `updateKids`).
5. Pas de sons de fontaines/bornes-fontaines ni de volley-ball (retirés à sa demande). Pas de « toc toc » de bateau.
6. Tous les poteaux/lampadaires doivent pouvoir revoler quand on les frappe en auto (`propPole`/`addProp`).

## Architecture (repères dans `index.html`)

- **Personnages** : `person(shirt,pants,skin,hair,fem,opts)` s'ajoute à la scène. `userData.arms[0|1]` (épaule),
  chaque bras a `userData.fore` (avant-bras, coude à y=-0.3). `walkAnim(g,phase,amp)`. `opts.h` = taille (enfants ≈0.56–0.64).
- **Joueur** : `player`, `face` (orientation), `camYaw`, `pose`/`setPose`/`standUp`, `emote`/`startEmote`/`endEmote`.
- **Bâtiments** : `B[]`, `placeBld(i,cx,cz,rot,w,d,build)` et `shell(i,W,D,wallC,floor,h)` ; intérieurs à `ox=1000+i*50`.
  `enter(i)` / `exitTo` / `setIndoor`, `inside` = index du bâtiment (−1 dehors). Murs de coque `h:99` (non sautables).
- **Collisions** : `colliders[]` en AABB `{x0,x1,z0,z1,h?}` ; avec `h`, sautable si `py ≥ h-0.08`. `blocked(x,z,r,skip,py)`.
- **Actions** : `spots[]` (`spot(x,z,label,act,r)`) → bouton `#act`. `mapLabels[]` pour la carte (`openMap`).
- **PNJ** : `npcs[]` avec modes (`idle`, `chat`, `sit`, `dance`…), `still(g,mode,x,z,rot,{baseY,pis})`.
  Coups : `n.hit`, `n.v`, `n.spin` ; se relèvent après ~4,5 s.
- **Police** : le policier (`n.uniform`) frappé se relève et te poursuit (`n.chase`), puis `arrest()` →
  `jailNow()` en cellule 20 s (`JAIL`, `updateJail` bloque toute sortie). « Visiter la cellule » enferme aussi 20 s.
  `POL={ip,ox,oz}` défini dans l'intérieur du poste.
- **Manger/boire** : `hold(kind)` → `eat`, `updateEat`, `armMouth()` + `solveMouth()` (petite IK : le bord de l'objet
  arrive devant la bouche, sans traverser la tête ; tient compte du rétrécissement après chaque bouchée).
- **Véhicules** : `car`, `driving`, `toggleCar`, `physics`, radio (`radioPanel`), moteur léger (`updateEngine`).
  Bateaux : `boating`, `board`/`leaveBoat`, `waterState`, îles `ISLES=[ISL, APH, PRT]`, `baseY()` tient compte des îles.
- **Manèges** : `RIDE {kind,seat,yawFn,cam,camFn,shoot}`, `rideBoard`/`rideEnd`/`updateRide`. Caméra spéciale :
  `CAMFN` (ou `RIDE.camFn`) retourne `{p,l}`. Joystick global `JOYX/JOYY`. Files d'attente : `queueLine()`.
- **Lieux** (tous visitables) :
  - Centre-ville : maisons (Ta maison, Maison bleue, Maison rouge), dépanneur, pizzeria, café, banque (dépôt, intérêts,
    loto), garage + atelier de modifs d'autos (`wkPanel`, `carMods`), salon Coupe Chic, boutique Style Beauce,
    bibliothèque, gym Force, bar Le Tonneau, discothèque Le Néon, église et école Saint-Joseph, caserne de pompiers,
    poste de police (cellules), bijouterie, hôtel Petiteville (3 étages + 2 suites avec spa, `hotelLift`).
  - Cour d'école : ballon poire, marelle, balançoires, glissade, but de soccer, 16 enfants animés.
  - Ferme : grange, maison de la ferme, silo, animaux, labyrinthe de maïs (`buildCorn`).
  - Zone industrielle : Boulangerie St-Méthode (usine de pain, chaîne de production), Chocolaterie Fantastique.
  - Zoo de Petiteville (savane, lions, tigres, ours, pandas, singes, pingouins, spectacle marin, aquarium, vivarium,
    restos Safari Grill et Resto de la Jungle).
  - Centre commercial « Galeries de la Plage » (`buildMall`) : 5 boutiques profondes, aire de restauration,
    arcade, cinéma. Plage avec volley, casino Royal (machines à sous, roulette, blackjack), mini-golf.
  - Parc d'attractions Fantasia (en face de l'école ; `buildFantasia`, `buildFantasia2`) : montagne russe avec loop,
    grande roue, carrousel, tours de chute, chaises volantes, simulateur 4D, bateau pirate, tasses tournantes,
    autos tamponneuses, Mission Galactique (manège intérieur où on tire sur des cibles), jeux de toutous,
    parade de mascottes (collision `mascBump`, vrai câlin `mascHug`), files d'attente réalistes.
  - Îles : île du phare (`ISL`), île d'Aphrodite (`APH`), Party Island (`PRT`, la plus éloignée : DJ `djConsole`,
    beer pong `bpThrow`, piste de danse, bars, feux d'artifice `islandFireworks` seulement via leur bouton).
    Taxi-bateau depuis le quai. Château d'eau destructible (`buildWaterTower`), bornes-fontaines (`updateHydrants`).
  - Dans les maisons : télé avec chaînes (`tvMenu` ; toute télé du jeu doit avoir les mêmes chaînes), frigo et four
    (cuisiner), piano/orgue (`playSong`), changement de tenue (`lookPanel`, `outfit`), danses (`danceMenu`).
- **Audio** : `ac()` crée l'AudioContext → `MASTER` → compresseur. `tone(f,d,when,type,v)`, `noise(d,freq,v,when)`
  (plafond de voix). Déverrouillage iOS : `unlockAudio` (buffer silencieux + `navigator.audioSession.type='playback'`).
- **Boucle** : `loop()` → `update(dt)` → nombreuses fonctions `updateXxx(dt)` ; caméra calculée à la fin
  (hauteur suit le sol via `CYS` dehors).

## Pièges déjà rencontrés (ne pas répéter)

- Collision de noms de fonctions (ex. deux `buildPark`) : la deuxième écrase la première → vérifier avec `grep`.
- Objets animés créés à l'origine (0,0,0) tant qu'ils ne sont pas mis à jour : les positionner dès la construction
  (ex. `updateKids(0,true)`, `insideAnims` exécutés une fois au build).
- Ne jamais accumuler une position dans la variable de base (bug des enfants au soccer qui dérivaient dans la rue).
- `label(...)` exige un parent (passer un `Group` ajouté à la scène, jamais `null`).
- Les PNJ projetés doivent rebondir sur les murs (sinon ils « disparaissent » dans les bâtiments).
- Une caméra spéciale (`CAMFN`) doit toujours être remise à `null` + `camYaw=face` en sortant (beer pong, DJ, câlin).
  `updatePartyIsland` contient un garde-fou qui remet `CAMFN` à null : ajouter une exception si on en crée une nouvelle.
- Les sons : un petit `noise` répété à chaque image crée un « toc toc » ; préférer des sons ponctuels.
- Sur iPhone, éviter les panneaux qui couvrent tout l'écran : boutons compacts, regroupés.

## Vérifier ses changements

1. Syntaxe : `python3 tests/check_syntax.py` (extrait le `<script>` et lance `node --check`).
2. Test sans écran : `python3 tests/smoke.py` (Playwright + Chrome, WebGL logiciel). Il crée une copie de test
   avec Three.js local et un crochet `window.__g`, démarre le jeu, et rapporte les erreurs JS.
   Voir l'en-tête du script pour l'installation (playwright, three@0.149.0 local).
   - Le temps de jeu en headless tourne beaucoup plus lentement que le temps réel (≈0,2–0,3×).
   - Pour placer la caméra dans une capture : `window.__cc=c=>{c.position.set(...);c.lookAt(...)}`.
3. Regarder les captures (`/tmp/*.png`) avant d'annoncer qu'un visuel est réglé.

## Déploiement

Pousser sur `main` déclenche `.github/workflows/pages.yml`, qui copie `petiteville/` dans le site GitHub Pages.
Ne pas copier `tests/` ni `CLAUDE.md` dans le site (le workflow ne copie que `index.html`).
