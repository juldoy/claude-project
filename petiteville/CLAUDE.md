# Petiteville — contexte du projet

Jeu de ville 3D en monde ouvert, entre GTA (PS5) et Brookhaven (Roblox), jouable sur iPhone dans le navigateur.
Projet **Vite + modules ES** (`src/`, ~55 modules), Three.js r149 en dépendance npm (`three@0.149.0`).
`npm run dev` pour jouer en local, `npm run build` produit `dist/`.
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

## Architecture

Le code vient d'un seul gros script, découpé automatiquement en modules (déc. 2026) sans changer la logique :

- `src/main.js` : appelle les `init()` des modules **dans l'ordre d'origine**, puis démarre (`boot` → `start()` de `loop.js`).
  Chaque module ne fait que déclarer au chargement ; tout ce qui s'exécute (création de matériaux, écouteurs…)
  est dans son `export function init()`. Garder cette règle (un module ne doit rien exécuter au niveau supérieur).
- `src/core/state.js` : objet **`PV`** = variables réassignées par plusieurs modules (`PV.inside`, `PV.money`, `PV.t`,
  `PV.player`, `PV.car`, `PV.driving`, `PV.face`, `PV.camYaw`, `PV.CAMFN`, `PV.eat`, `PV.pose`…). Un import ES ne peut
  pas être réassigné : une nouvelle variable modifiée depuis un autre module va dans `PV`, sinon `export let` dans son module.
- `core/engine.js` (renderer, scène, caméra, `$`, `PI`), `core/textures.js` (`tex`, `M`, `box`, `label`, `colliders`),
  `characters.js`, `audio.js`, `music.js`, `tv.js`, `balls.js`, `combat.js`, `police.js`, `physics.js`, `controls.js`,
  `loop.js` (`update`, `loop`, `start`), `ui/` (hud, menus, carte), `player/` (joueur, manger, gestes, saut, baignade, tenue),
  `vehicles/` (auto, motos, bateaux, garage, radio), `npcs/` (enfants, gens à l'intérieur), `world/` (poteaux, bornes, château d'eau),
  `places/` (un module par lieu : `city`, `buildings`, `zoo`, `mall`, `hotel`, `fantasia`, `casino`, `islands`, `farm`…).
- Trouver une fonction : `grep -rn "function nom" src/`.

- **Personnages** : `person(shirt,pants,skin,hair,fem,opts)` s'ajoute à la scène. `userData.arms[0|1]` (épaule),
  chaque bras a `userData.fore` (avant-bras, coude à y=-0.3). `walkAnim(g,phase,amp)`. `opts.h` = taille (enfants ≈0.56–0.64).
- **Corps réaliste du joueur** (`player/body.js`, modèles CC0 de Quaternius dans `public/models/`, 1,4 Mo) : le
  personnage procédural reste le « squelette de commande » invisible (tout le code continue de tourner
  `legs`/`arms`/`fore` et d'y accrocher les objets) ; `updateBody()` (avant le rendu, dans `loop()`) recopie ces poses sur
  les os (IK à deux os pour la main, genou plié en marchant/assis) et décale `fore` pour que l'objet tenu tombe dans la
  vraie main. `userData.dims` = proportions du bras (utilisées par `solveMouth`). Vêtements = coques lissées sur le même
  squelette (pas de ceinture), jupe/robe = cône rigide. Coiffures réalistes pour une partie du salon (`HAIR_MAP`), les
  autres coiffures, barbes, chapeaux et lunettes = pièces procédurales (`opts.keepHead` → `userData.headParts`) ajustées
  à la vraie tête. **PNJ** : `updateNpcBodies(PEOPLE, cam)` (dans `loop()`) habille au plus 48 PNJ à moins de 34 m (les plus proches d'abord, un PNJ loin cède sa place ; joueurs
  et arbitres de baseball `userData.npcFarOk` jusqu'à 130 m ; pose recopiée 1 image sur 2 au-delà de 20 m)
  (déshabille au-delà de 40 m, 4 par 2 images, tous d'un coup au premier passage) avec les modèles allégés `body_*_lo.glb` (~3 000 triangles) ; couleurs
  lues sur `userData.bodyMesh`, apparence d'origine dans `userData.look`, `undressBody()` restaure tout. `PEOPLE`
  (characters.js) = registre de tous les `person()`. Coques de vêtements et barbes mises en cache (partagées) :
  habiller un PNJ coûte ~1 ms. Modèles allégés chargés avec ceux du joueur (le démarrage les attend).
  Vêtements/cheveux des PNJ sans ombre portée (perf). Tenue de soirée : `partyLook(fem, k)` (characters.js) → `look.party`
  (robe courte satinée, camisole courte + mini-jupe) ; utilisée à la discothèque et au bar. Police réaliste :
  `policeKit()` (chemise bleu pâle rentrée, ceinturon collé au corps, insigne/radio/étui/écussons = pièces rigides
  fixées aux os, « POLICE » dans le dos). Foules (InstancedMesh) non concernées.
  Silhouettes (`shapeGeo`, body.js) : adultes (`hs ≥ 0.8`) par défaut `look.shape` = selon la carrure `'muscled'`/`'athletic'`/`'natural'` (hommes) / `'curvy'`
  (femmes, sablier ; poitrine au hasard `'curvy'` max, `'curvyM'`, `'curvyS'` moyenne ; île Paradis seins nus = `'curvy'` car mamelons à position fixe ; jupe/robe élargies par `HIP_K`) ; `'toned'` sur l'île Paradis ; fillettes `'girl'` (torse aplati : le modèle féminin a une poitrine ; règle de Jul : jamais de poitrine aux enfants, ni bikini ni seins nus si `h < 0.8`), garçons sans forme.
- **Démarrage** : pas d'écran d'accueil (retiré à la demande de Jul) ; « Chargement de la ville… » disparaît au départ.
  Argent à ramasser = liasses de billets (`addCoin` dans `islands.js`, nom historique).
- **Sauvegarde** (`save.js`, localStorage `pv_save`, écrit toutes les 4 s si changé + en quittant l'onglet) : argent,
  banque, dernier endroit sûr à pied (dans un bâtiment : devant sa porte, `exitPos`), autos achetées chez Cassy Auto
  (`userData.hy`, `restoreHyundais`). Relue dans `start()` quand il n'y a pas de reprise à chaud. Look à part (`pv_look`,
  `rebuildPlayer`) ; tenue de travail = `rebuildPlayer(true)` (pas gardée au prochain lancement).
- **Multijoueur** (`src/net/multi.js`, serveur `server/worker.js`) : 4 joueurs max par partie, code de 4 lettres (bouton 👥 de la
  carte, pastille `#mpb`). Chaque appareil garde ses passants/missions/argent ; on relaie position, rotation, look (`plook`),
  les 18 rotations du squelette de commande (bras, avant-bras, jambes : gestes et danses suivent seuls) et l'auto conduite
  (type + couleur, `makeCar`). Avatars = `person()` ordinaires (habillés par `updateNpcBodies`, `npcFarOk`), affichés
  0,2 s en retard (interpolation), seulement dans le même intérieur (`PV.inside`). Solides via `peerBlocked` (physics.js).
  8 envois/s au plus, 1 toutes les 2 s immobile. Joueurs fantômes (PR « fantômes ») : ping toutes les 5 s (réponse auto du
  serveur), salle qui ferme les connexions muettes > 25 s (`sweep` + alarme), avatar caché après 10 s sans état, app en
  arrière-plan = quitte la salle et revient au retour (`visibilitychange`). `pv_mp` = nom, code, reconnexion auto si Safari recharge l'onglet.
  Serveur : Cloudflare Worker `petiteville-multi` + Durable Object `Room` (SQLite, forfait gratuit, hibernation),
  `wss://petiteville-multi.doyon-julien.workers.dev/room/<CODE>`. Tester en local : `npx wrangler dev --port 8799` dans
  `server/` puis `?mp=ws://127.0.0.1:8799`. Pas encore partagés : bateaux, avions, manèges (l'avatar suit quand même la pose).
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
  - Coup de la banque (`places/bankHeist.js`, `HST`) : derrière le hall de la banque, porte sécurisée → corridor (2 caméras
    à cône balayé, panneau électrique = séquence de fils) → coffre (roue à 3 goupilles, liasses, lingots qui ralentissent
    `PV.heavy`, vitrine de diamants). Le Renard (hall) lance le coup ; carte volée au directeur par derrière. Alarme →
    autos de police pilotées (`userData.drive` dans physics.js, `userData.pursuit` = gyrophares) ; semer = > 130 m 8 s.
    Spots conditionnels : `spot.cond()` (loop.js) cache l'action quand elle ne s'applique pas.
  - Cour d'école : ballon poire, marelle, balançoires, glissade, but de soccer, 16 enfants animés.
  - Ferme : grange, maison de la ferme, silo, animaux, labyrinthe de maïs (`buildCorn`). Loin à l'ouest au bout de la
    route de campagne (x≈-570..-650) : tout est décalé de `FARM_DX` (`farm.js`) ; sol et murs de limite prolongés jusqu'à x=-660.
  - Parc aquatique Splash (`places/aquapark.js`, `AQ`) : à l'ouest de Fantasia (x -354..-218, z -162..-10, entrée au sud).
    Piscine à vagues (cycle 30 s / 20 s, `waveH`), rivière lente autour de l'île (`riverBoard`, pose `aqriver`, grotte et cascade),
    Fort Splash sur l'île (`buildWaterPlay`, `updateWaterPlay`) : 2 planchers, seau géant, petits seaux, 4 glissades,
    aire de jets (eau en InstancedMesh), enfants (`AQ.kids`), pataugeoire. Baignade : `waterZones` dans `swim.js` (`aqWater`).
    Planchers surélevés (`AQ.decks`, `aqDeckTop` : plat ou en pente ; on n'y monte que si on arrive à leur hauteur) : ponts
    en dos d'âne (`aqBridge`, la rivière passe dessous), planchers du fort. Garde-fous : collider avec `yMin`/`yMax`
    (physics.js `blocked` : ne bloque le joueur qu'à cette hauteur). Gens dans l'eau non traversables : `aqPeopleAt`
    (loop.js `npcAt`) ; les bouées de la rivière ralentissent/se tassent derrière une autre bouée ou le joueur (`riverAhead`).
    Glissades (`aquaSlides.js` = moteur : trajectoire échantillonnée P/T/U/S, physique, pose `aqslide` + `CAMFN`, glisseurs PNJ ;
    caméra = vue passager `slideCam` (tête sur la glissade, `camera.up` penché, remis dans `slideEnd`), `CAMFN.look` = glisser
    le doigt tourne le regard comme `RIDE.camFn` ; `sl.camFn` garde une vue d'ensemble pour Le Bol et La Tornade ;
    `aquaRides.js` = Kamikaze, Tourbillon, Le Bol, Aqua-Coaster (jets qui remontent), La Trappe (capsule + boucle),
    La Tornade (entonnoir)). Vestiaires (maillot : `plook.swim`, douches, casiers), toilettes, 2 restos (`aquaBuildings.js`).
  - Camping du Lac-Vert (`places/camping.js` = disposition, activités, `CAMP` ; `campUnits.js` = modèles ; `campBuildings.js` =
    intérieurs) : à l'ouest du parc aquatique (x -492..-362, z -158..-8), entrée sur la route de campagne (x -400, barrière qui
    se lève, trou dans la clôture). 33 terrains (`ROWS`/`UNITS`) le long des allées z -50/-95/-140 : roulottes, fifth wheels,
    tentes (sieste), tente-roulotte ; motorisé (`motorise`), VR classe C (`vrc`), golfettes, pick-ups conduisibles (`vehicles/rv.js`) ;
    station de vidange (`userData.act` des VR). Chaque chaise/table/bûche est assoyable (`sitNearest`), assis près d'un feu allumé :
    guimauve à griller (`PV.pose.btn`, `hold('guimauve')`). Accueil/dépanneur (bois de chauffage → feu de Ta roulotte), bloc
    sanitaire, Ta roulotte (fifth wheel visitable, télé, dînette, lit), feu communautaire avec guitariste, jeu de poches.
  - Zone industrielle : Boulangerie St-Méthode (usine de pain, chaîne de production), Chocolaterie Fantastique.
  - Zoo de Petiteville (savane, lions, tigres, ours, pandas, singes, pingouins, spectacle marin, aquarium, vivarium,
    restos Safari Grill et Resto de la Jungle).
  - Centre commercial « Galeries de la Plage » (`buildMall`) : 5 boutiques profondes, aire de restauration,
    arcade, cinéma. Arcade = vrais jeux plein écran (`places/arcade.js` : panneau `#arc`, canevas 360×540, `openArcade(id)`,
    `updateArcade(dt)` remplace la boucle 3D tant qu'il est ouvert ; jeux dans `arcadeGames.js` / `arcadeGames2.js` :
    bolides, danse, souris gloutonne, panier, robots, hockey ; records dans `localStorage.pv_arcade_best`).
    Cinéma : 2 films en alternance (`herofilm.js` Capitaine Éclair, `piratefilm.js` Le Trésor de l'île Corail). Plage avec volley, casino Royal (machines à sous, roulette, blackjack), mini-golf.
  - Stade de la Baie (`places/stadium.js`, match dans `places/baseball.js`, écran géant dans `places/jumbotron.js`) :
    à l'est du centre commercial, marbre au nord, champ extérieur face à la mer (circuits dans la baie, kayaks).
    Repère local du terrain (u vers le champ centre, v vers le champ droit) → monde avec `L2W` ; éléments fixes dans
    `STADE.grp`. Forme des estrades : près du marbre (10 m) et parallèles aux lignes des fausses balles (`rIn(θ)`) ;
    tout ce qui appartient aux estrades passe par `wPos`/`wlp` (et `warpGeo` pour les géométries), jamais `stPos`/`lp`. Portes A/B (vrais passages), place avec statues et foule, estrades (spectateurs instanciés),
    vendeurs (`seatMenu` assis, pose `extra:'stade'` + `CAMFN`), casse-croûte, tableau indicateur, jumbotron
    (télé en direct rendue dans une texture, prochain frappeur avec stats, meilleurs jeux).
    Match : 2 équipes tirées au hasard parmi `TEAMS` (12) à chaque partie (`pickTeams` : jamais une équipe de la partie
    précédente ni un duel récent, historique `localStorage.pv_bsb_hist`), joueurs recréés (noms, numéros, stats au hasard) ;
    la 1re partie de la session commence déjà en cours (manche et pointage au hasard).
  - Stade Boréal, football (`places/football.js` = stade, `places/footballGame.js` = match, `FOOT`, `FB`) : à l'est du Stade
    de la Baie, au bout de la place publique (esplanade x 292..326 ; stade x≈322-422, z≈-126..36 ; mur est repoussé à x=440).
    Repère local (u le long du terrain vers le sud, v vers l'ouest) → monde avec `F2W`. Estrades = « rectangle arrondi » à 6-7 m
    des lignes : tout se place avec `rrAt(s, d)` (s le long du devant des estrades, d = recul), surfaces par `rrSweep`/`capGeo`,
    collisions par `colStrip`. 4 portes (A ouest face à la place, B, C, D) = vrais passages. Places : `sitFoot(s, rangée, back)`,
    pose `extra:'nfl'` + `pose.cam/joy/btn` + `CAMFN` (vues : estrades, télé, tableau, jumbotron), vendeurs, casse-croûte,
    billet VIP, foule de l'esplanade (`updateCrowd(dt, FOOT.crowd)` de stadium.js, `c.near`/`c.pick`), collisions des gens
    (`footPeopleAt`, loop.js). Match : 12 équipes fictives (`NFL_TEAMS`, historique `pv_nfl_hist`), 11 joueurs par équipe des
    deux côtés du ballon, jeux scénarisés (`fAt`) : course, passe (sac, incomplète, interception), dégagement, placement,
    transformation, botté d'envoi ; 1re partie déjà en cours. Match en pause quand on est loin (> 240 m ou dedans).
    Perf : vus de loin (> 118 m), joueurs/vendeurs/spectateurs cachés ; joueurs habillés de loin (`npcFarOk`) seulement
    à moins de 105 m ; foule de l'esplanade affichée à moins de ~65 m ; jumbotron filmé seulement à moins de 110 m.
    : amphithéâtre rond au nord du stade (centre x=252, z=-124),
    porte au sud. Concerts : 8 artistes (`ARTISTS` : chanteuses, chanteurs, groupes), 3 chansons chacun, ordre au hasard
    par session (`ARENA.order`, dernier vu dans `localStorage.pv_arena_last`), `setArtist` recrée le chanteur (+ bassiste
    et guitariste pour un groupe, danseurs pour un solo) ; musique programmée sur l'horloge audio (tonalité, timbre, accords par artiste),
    parterre debout (foule instanciée qui saute au refrain), estrades, loges vitrées, vendeurs de bière, 2 écrans
    latéraux + tableau central 4 faces (télé en direct). Places : `sitArena('stands'|'floor'|'loge')`, pose
    `extra:'arena'` + `CAMFN` (corps caché en vue « mes yeux »). Le soleil est baissé quand on est dedans.
  - Circuit des Aurores, F1 (`places/f1Track.js` = tracé et décor, `F1` ; `places/f1Race.js` = course, `F1R` ;
    `vehicles/f1car.js` = monoplace `CARS.f1`, `F1_TEAMS` : 8 écuries inventées) : au nord du Stade Boréal (x 240..430,
    z -160..-405). Tracé = Catmull-Rom fermée échantillonnée aux 2 m (`F1.P/T/Nn/K`, `F1.V` vitesse conseillée, `f1Near`,
    `f1Lat`), échantillon 0 = ligne de départ. Stands (8 garages ouverts, une F1 conduisible par garage), estrades au sud
    (`f1SeatSit` : regarder une course de 8 pilotes du jeu), podium. Course : `f1StartRace(tours)` ; pilotes du jeu =
    `userData.drive` (physics.js), 5 feux, tours par progression (pas de raccourci), prix 3000 $ → 100 $, podium si top 3.
    `userData.steerK` (physics.js) = braquage propre au véhicule. F1 garées et enseignes (`F1.det`) cachées de loin (perf).
    Grillage rectangulaire (4 colliders, `FENCE`), portail au sud-ouest au bout de l'allée venant de l'esplanade du Stade
    Boréal (x≈297). Bouton `#f1go` « 🏁 Lancer une course » au circuit, `#f1turbo` (3 turbos, flamme `userData.flame`),
    vue télé au départ (`introCam`, `keep`), arches des Aurores (1 mesh), feux d'artifice via `FW.rk` (islands.js).
  - Quai des croisières (`places/cruise.js`, `CRUISE`) : plage prolongée vers l'ouest (mur de limite raccourci à x<-272),
    grande jetée x -218..-198, z 57..172 (`docks` dans `swim.js`, `seaBlocks` dans `boats.js`), navire « Étoile Boréale »
    amarré à l'ouest (coque `buildShipHull`). Les 4 ponts sont de **vrais étages dans le navire** (on voit la ville et la mer) :
    chaque pont est un intérieur (`crDeck(n,W,D,sol,open)`, `B[i].fy` = hauteur du plancher, `PV.deckY`, `baseY()`),
    collisions propres au pont (`c.fl` = index, `h` relatif au plancher, filtrés dans `blocked`/`groundAt`), caméra
    d'épaule qui ne traverse pas les murs (`B[i].camWant` → `crCam`). Repère local x ±11, z ±36 (+z = proue).
    Terminer chaque pont par `crDeckDone(S)`. Coque/murs extérieurs dans `CRUISE.shellG` (toujours visibles), détails dans
    `CRUISE.det[n]` (seul le pont courant est affiché). `places/cruiseDecks.js` : pont 1 cabines (`crCabin` : salle de bain
    douche/lavabo-miroir/toilette, balcon vitré) + suite royale ; pont 2 boutiques (`crShopMenu`, essayage `crLook` →
    `lookPanel` sur place), salle à manger, atrium ; pont 3 restos, piano duel (`cruisePiano.js`, son `pianoNote`),
    bar, spectacle (`crShowSeat` : `CAMFN` vers la scène). Boutiques du pont 2 dans `cruiseShops.js`. Lavabo : gestes animés
    (`crSinkGo(mode)`, pose `extra:'crsink'`, aussi pour les grands miroirs `crMirror`). `places/cruiseTop.js` : pont 4 ouvert, mini-putt 6 trous avec
    le vrai moteur (`buildPuttHoles(holes, y)`, `startGolf({holes,y,fee,end})`), surf au joystick (`crSurf`,
    `PV.pose.joy` = le joystick ne fait pas lever, `PV.pose.btn` = bouton d'action), glissade (`cslide` + `CAMFN`),
    piscines, écran géant, passerelle.
  - Ponts (index de contenu ≠ numéro affiché) : `crDeck(0)` cabines = Pont 3 (y 13.8), `crDeck(1)` promenade = Pont 1 (y 7,
    passerelle du quai), `crDeck(2)` divertissement = Pont 2 (y 10.4), `crDeck(3)` pont soleil = Pont 4. Hauteurs dans
    `CRUISE.fys`, ordre d'affichage (ascenseur, plan, réception) dans `CR_ORDER`.
  - Navire, règles de jouabilité (demandes de Jul) : embarquement au pont 1 (promenade), face à la réception.
    Vues assises (balcons, jacuzzi, spectacle, écran géant) : `crLookCam(eye, look)` (cruise.js) = caméra fixe dont on peut
    tourner la tête (glisser ou joystick). Coiffure/essayage : `PV.dressCam {d,h,ly}` vise sous la tête pour qu'elle reste
    au-dessus du menu (46vh). Tout meuble rigide doit avoir un collider (au besoin invisible, `.visible=false`).
    Quai : un `docks[]` avec `y` est carrossable (`dockY()` dans swim.js, utilisé par physics.js). Liste des postes de télé
    compacte (`#menu.tvm`) pour garder la télé visible.
  - Salles de bain (`places/bathroom.js`) : modèle unique, celui de la suite du navire, partout (navire, maisons, hôtel,
    toilettes du parc aquatique) : `crToilet`, `crSink` (lavabo-miroir + gestes `crSinkGo`), `crShower` (vitrée),
    `crSuiteBath(S, X, Z, côté)` (bain moussant), `bathTiles` (damier + faïence). Pour un intérieur ordinaire :
    `bathKit(i, ox, oz, f, spot, anim)`. Douches et lavabo animés globalement depuis `updateCruise`.
  - Église (`places/church.js`) : une cérémonie au hasard à chaque entrée (messe, mariage, funérailles, baptême),
    jamais deux fois la même de suite ; `B[i].onEnter` (appelé par `enter()` dans `doors.js`) sert de crochet d'entrée.
  - Chaises longues (`places/lounger.js`) : modèle partagé (navire, parc aquatique), `lounger()` / `loungerGeos()`
    (instanciable), collision basse, pose `setPose('recline', …)` via `reclineOn()` (dos sur le dossier) et `reclinePerson()` pour un PNJ.
  - Aéroport de Petiteville (`places/airport.js`, `AIR`) : loin au nord (route x=0 depuis la zone industrielle,
    z -150 → -338), aérogare visitable (enregistrement, sécurité, carrousel, café, boutique, porte 3 = monter direct
    dans un avion : `gateBoard`), tour de contrôle (radar qui liste les avions), hangar ouvert, piste 09-27
    (x -400..400, z=-440, 30 m). Intérieurs dans `airportInteriors.js`. Zone nord fermée par des murs à x=-470/440 et z=-560
    (le mur nord de la ville est ouvert de x=-470 à 440). Sol prolongé jusqu'à z=-950 et mer « infinie » autour de la carte
    (`AIR.sea`, cachée à l'intérieur car les intérieurs sont à x ≥ 1000).
    Avions pilotables (`vehicles/plane.js`, `PLANES`, `FLY`) : pose `'avion'` (`joy`, `cam`, `btn`) + `PV.CAMFN`
    (poursuite / cockpit avec `camera.up` incliné / large ; jamais sous le sol ni dans un bâtiment). Physique dans
    `vehicles/flightModel.js` (Cessna 172 : portance/traînée selon l'angle d'attaque, décrochage ~15°, hélice, stabilité,
    roulette de nez, freins ; testable dans Node). Obstacles : grille de hauteurs `buildFlightGrid` (boîtes englobantes de
    la scène, calculée au 1er embarquement ; `userData.noGrid` pour exclure un objet). Panneau `#fly` (horizon artificiel,
    barre GAZ, volets, freins, vue). Clavier : WASD manche, R/F gaz, B freins, V volets, C vue, Z/X palonnier.
    En sortant de l'avion : `endFlight()` remet brouillard, `camera.far`, `camera.up`.
  - Hôpital de Petiteville (`places/hospital.js`, `HOSP`) : entre la pizzeria et l'école (x -82..-52, z 13..29, porte au nord ;
    les arbres au hasard de `buildCity` évitent cette zone). 3 étages = 3 intérieurs reliés par `hpLift` (comme l'hôtel) :
    rez-de-chaussée (accueil, salle d'attente avec télé, distributrices, pharmacie, 3 boxes d'urgence, salle d'examen
    avec consultation animée `extra:'consult'`, vestiaire du personnel, boutique de cadeaux), `hospitalFloors.js` : 2e
    (radiographie `xray`, IRM `mri` avec `CAMFN`, bloc opératoire + mini-jeu des instruments, labo) et 3e (maternité dans
    `hospitalMaternity.js` : bercer `hprock`, biberon `hpfeed`, couche `hpdiaper`, bain `hpbath`, pèse-bébé, salle de naissance animée ; pouponnière,
    chambres 301-302, poste des infirmières, cafétéria). Modèles partagés : `hpBed`, `hpMonitor` (bips près du moniteur),
    `hpChair`, `hpStaff`, `hpGlass` (vitre intérieure claire : `glassMat` paraît noire vue de haut).
    Ambulance conduisible (type `ambulance`, sirène) sous la marquise est : `userData.act` = missions d'appel d'urgence
    (faisceau rouge, embarquer le patient, déposer aux urgences, argent selon le temps).
  - Parc d'attractions Fantasia (en face de l'école ; `buildFantasia`, `buildFantasia2`) : montagne russe avec loop
    (`places/coaster.js` : parcours `coasterTrack`, vitesse par énergie `V[]`, voie inclinée dans les virages, position
    interpolée `C.at`, caméra du passager à hauteur des yeux avec `camera.up` incliné, remis à la descente),
    grande roue, carrousel, tours de chute, chaises volantes, simulateur 4D, bateau pirate, tasses tournantes,
    autos tamponneuses, Mission Galactique (manège intérieur où on tire sur des cibles), jeux de toutous,
    parade de mascottes (collision `mascBump`, vrai câlin `mascHug`), files d'attente réalistes.
    `places/fantasia3.js` (`FUN`) : La Pieuvre, Montgolfières, glissade La Vague (sacs, `slideY`), Manoir hanté
    (intérieur en serpentin, `B[i].camWant` plus haut pour voir par-dessus les cloisons), testeur de force, bancs.
  - Îles : île du phare (`ISL`), île d'Aphrodite (`APH`), Party Island (`PRT`, la plus éloignée : DJ `djConsole`,
    beer pong `bpThrow`, piste de danse, bars, feux d'artifice `islandFireworks` seulement via leur bouton).
    Taxi-bateau depuis le quai. Château d'eau destructible (`buildWaterTower`), bornes-fontaines (`updateHydrants`).
  - Dans les maisons : télé avec chaînes (`tvMenu` ; toute télé du jeu doit avoir les mêmes chaînes ; poste 9 = baseball
    en direct : `tvMap()` affiche la texture du jumbotron, `JUMBO.watchT` fait filmer le stade même de loin), frigo et four
    (cuisiner), piano/orgue (`playSong`), changement de tenue (`lookPanel`, `outfit`), danses (`danceMenu`).
- **Audio** : `ac()` crée l'AudioContext → `MASTER` → compresseur. `tone(f,d,when,type,v)`, `noise(d,freq,v,when)`
  (plafond de voix). Déverrouillage iOS : `unlockAudio` (buffer silencieux + `navigator.audioSession.type='playback'`).
- **Boucle** : `loop()` → `update(dt)` → nombreuses fonctions `updateXxx(dt)` ; caméra calculée à la fin
  (hauteur suit le sol via `CYS` dehors).
- **Performance** (`core/perf.js`) : `renderNear(cam, dist?)` remplace `renderer.render(scene, cam)` : masque le temps
  du rendu les enfants directs de la scène au-delà du brouillard (petits objets < 2 m dès 60 % de cette distance) et
  saute leurs matrices. Utiliser `renderNear` pour tout nouveau rendu de la scène (écrans en direct, etc.).
  Conséquence : la `matrixWorld` d'un objet lointain peut être périmée → `getWorldPosition` (qui recalcule) plutôt que
  `localToWorld`/`matrixWorld` direct. Ajouter un gros lieu = idéalement un `Group` par zone, enfant direct de la scène.
  `adaptRes()` baisse la résolution (jusqu'à 1×) si < 45 images/s pendant 2 s, la remonte quand c'est fluide.
  Grand écran : au plus ~2,4 M pixels dessinés (MacBook Retina plein écran : 5 M avant).
- **Regroupement** (`core/batch.js`, `updateBatches()` dans `loop()`) : au départ, sous l'écran de chargement (`batchNow` dans `start()`, 24 pas de jeu observés), les petits meshes opaques
  immobiles (≤ 1 200 sommets, sans `userData`) sont fusionnés par case de 100 m (couleur/rugosité/métal dans les sommets) ; les
  originaux restent dans la scène sur le calque 31 (non dessinés). Un original qui bouge, change de matériau/géométrie,
  est masqué ou retiré (lui ou un groupe parent) sort du lot pour toujours. Donc : pour animer un objet, changer sa
  position/rotation/échelle/visible (détecté) ; ne pas modifier `o.matrix` à la main ni les sommets d'une petite géométrie
  partagée sans `needsUpdate`. Un objet qui doit rester à part : lui mettre une clé dans `userData`.
  Le harnais : créer des meshes consomme `Math.random` (uuid) → les PNJ au hasard diffèrent du journal d'avant.

## Performance : règles pour la suite (cible : iPad 9e gén. / iPhone, Safari)

Profil du 22 déc. 2026 (avant → après la PR « fluide sur iPad ») : 1 200 → 800 appels de dessin/image au centre-ville
(dont ~300 pour les ombres), ~1 M triangles, JS 4 à 11 ms/image sur ordinateur (×2 à ×3 sur iPad).
Sur Safari/iPad, le coût principal = **nombre d'appels de dessin** (CPU) et pixels × matériaux PBR (GPU).

- **Matériaux** : toujours `M(couleur, rugosité, métal)` (mis en cache), jamais `new MeshStandardMaterial` pour un
  objet fixe simple. `batch.js` regroupe par case de 100 m tous les petits objets immobiles (≤ 1 200 sommets) dont le
  matériau ne diffère que par la couleur, la rugosité ou le métal (copiés dans les sommets). Ce qui casse le regroupement :
  une clé dans `userData`, une texture unique (étiquettes `label`), la transparence, un multi-matériau, un objet animé
  ou dans un groupe qui bouge. Animer un matériau partagé (couleur, émissif) fait sortir tous ses objets du lot.
- **Lampes** : aucune `PointLight`/`SpotLight` permanente dans la scène (chaque lampe est calculée pour chaque pixel
  de toute la ville). Lampe d'intérieur : `roomLight(l)` (perf.js, allumée seulement à proximité). Effet de flash :
  teinter la lumière d'ambiance (voir feux d'artifice, `FW` dans islands.js). Ajouter/retirer une lampe recompile
  tous les shaders (saccade de 1 à 2 s sur iPhone).
- **Ombres** : `castShadow` seulement pour ce qui dépasse ~0,5 m ; pas d'ombre pour les petits détails, vêtements, cheveux.
- **Écrans en direct** (télé, jumbotron, aréna) : `renderNear` en rendu secondaire réutilise la carte d'ombres (pas de 2e
  passe d'ombres) ; rafraîchir au plus toutes les 0,15 s, jamais à chaque image.
- **Géométries** : réutiliser (`gc(clé, () => geo)`) ; sphères/cylindres avec peu de segments pour les petits objets
  (au-delà de 1 200 sommets, un objet n'est plus regroupé).
- **`update`** : une fonction `updateXxx` doit sortir tout de suite quand le joueur est loin (test de distance simple) ;
  pas de `scene.traverse`, `getObjectByName` ni allocation (`new Vector3`) à chaque image.
- **Mesurer** : scripts de profil headless (renderer.info, nombre d'appels principal/ombres, profil CPU CDP) ;
  comparer les captures avant/après (les regroupements doivent donner une image identique).
- **Compteur `?perf`** (`ui/perfHud.js`) : ajouter `?perf` à l'adresse affiche fps, dessins, GPU, Mo de géométries ;
  « Copier » donne un rapport à coller. Le smoke échoue si les géométries dépassent `GEO_BUDGET_MB` (tests/harness.mjs).
- **Personnages** (`partsMesh`) : position/normale/index sont PARTAGÉS entre personnages aux mêmes pièces
  (25 déc. 2026 : 774 → 91 Mo). Ne jamais les modifier ; seule la couleur (Uint8, `recolor`) est propre à chacun.
- **Libération GPU** (`gpuSweep` dans core/perf.js) : géométries et textures des meshes loin du joueur depuis 30 s sont
  libérées (`dispose`), three les renvoie au GPU au retour. Ne pas garder de référence GPU ailleurs (WebGLRenderTarget,
  ShaderMaterial : jamais libérés par le balayage). Objet retiré de la scène : libérer soi-même ce qui lui est propre
  (ex. `skeleton.dispose()` dans `undressBody`).
- **Ombres** : recalculées 1 image sur 2 par `renderNear` (et dès que le soleil, recentré par pas de 2 m dans loop.js,
  change de place). Ne pas remettre `shadowMap.autoUpdate`/`needsUpdate` ailleurs sans tenir compte de ça.
- **InstancedMesh** : `measure` (perf.js) ne prend que l'étendue des instances ; garder les foules instanciées légères
  (têtes de spectateurs : sphère 6×5 = 48 triangles).

### Garde-fous automatiques et leçons (iPad 9, 26 déc. 2026)

- **Budgets du smoke** (`PERF_VIEWS`, `PERF_BUDGET`, `GEO_BUDGET_MB` dans `tests/harness.mjs`) : dessins et triangles en vue
  du joueur à 7 lieux (centre-ville, zoo, plage, aréna, stade, football, camping), shaders compilés, lampes permanentes (0), géométries et
  textures gardées au GPU après la tournée, Mo de géométries. La CI échoue si un budget est dépassé. Ne relever un budget
  que pour un ajout voulu (le dire dans la PR) ; après un allègement, le baisser. `--grep` saute les vues (la CI les fait).
  Nouveau gros lieu : ajouter sa vue à `PERF_VIEWS` (mesure + ~25 %).
- **Ce que les budgets ne couvrent pas** : la vitesse réelle de la carte graphique (le headless dessine en logiciel :
  ses temps ne veulent rien dire, et il fait des pics de rendu de plusieurs secondes toutes les ~85 images en vidant sa
  file de commandes, ce ne sont pas de vraies saccades), la chaleur des appareils, le coût par pixel (matériaux,
  transparence, reflets). Pour ça : `?perf` sur l'appareil, bouton **Test auto** (normal / sans reflets / sans ombres /
  netteté ×0,75, ~1 min 30) et lignes « saccades, poste le plus long » du rapport.
- **Sur iPad 9, c'est le coût par pixel qui limite** (vitesse quasi identique avec 337 ou 1 230 dessins) : éviter les
  nouveaux matériaux transparents ou `MeshPhysicalMaterial` sur de grandes surfaces, les textures pleine taille, les lampes.
- **Réglages tablette/téléphone** (écran tactile, détecté par `navigator.maxTouchPoints > 1` : l'iPad s'annonce
  « Macintosh ») : ombres `PCFShadowMap` 1024, brouillard `FOG` 45-130 m (engine.js ; la distance de dessin le suit),
  netteté au plus ×1,5 sur téléphone, **cadence fixe 30** (`skipFrame`/`PR.half`, perf.js) quand l'appareil est à la
  netteté minimum et sous ~45 images/s. Ne pas les retirer sans mesure `?perf` sur l'appareil. En test headless,
  Playwright `hasTouch` donne `maxTouchPoints = 1` : le simuler à 5 pour tester ces chemins.
- **Graphismes allégés** (`LITE`, engine.js ; bouton ⚙️ de la carte, `localStorage.pv_gfx`, `?gfx=lite|full`) : d'office sur
  iPad 10,2 po (écran 810×1080, dpr 2, tactile), au choix ailleurs. MeshStandard → Lambert **sur place** (`liteMat`, même objet :
  couleurs animées et lots intacts ; patch de `Object3D.add` + `liteTree(scene)` avant `batchNow`), sans reflets PMREM,
  ombres ±20 m, sans lissage (fixé à la création du contexte → changer de mode recharge la page après `saveGame()`).
  Matériaux à `onBeforeCompile` propre (eau, lots) non touchés. Tester un nouveau lieu aussi avec `?gfx=lite`.
- **Netteté retenue** (`pv_res`, perf.js) : la partie suivante repart à la netteté et à la cadence (30 fixe) de la précédente ;
  sans mémoire, départ au minimum en allégé. Le rapport `?perf` donne le temps de démarrage et les saccades des 15 premières s.
- Un rapport `?perf` se compare au même endroit, iPad reposé (la chaleur double tous les temps après quelques minutes) ;
  un test qui enchaîne des réglages doit tenir compte de la stabilisation du jeu (le 1er réglage paraît toujours plus lent).

## Standards de code (à respecter)

Vérifiés automatiquement par `npm run check` (local, workflow Pages) et par la CI des PR (`petiteville-ci.yml`, + smoke) :

- **Formatage** : Prettier (`.prettierrc.json`, 120 colonnes, apostrophes simples). Lancer `npm run format` avant de committer. En CI et au déploiement, `prettier --write` corrige le formatage avant `npm run check` (il ne bloque plus) ; lint, modules et build bloquent toujours.
- **Lint** : oxlint (`.oxlintrc.json`). 0 erreur ; les avertissements existants sont plafonnés (`--max-warnings` dans
  `package.json`) : **ne pas en ajouter**. Quand on en corrige, baisser le plafond. Attention : une variable « inutilisée »
  peut avoir un effet de bord (ex. `const m = box(...)` ajoute un objet à la scène) → retirer seulement le `const m =`.
- **Règles des modules** (`npm run check:modules`) :
  - rien ne s'exécute au chargement d'un module : seulement imports, fonctions et constantes littérales ; le reste dans `init()`
    (appelé par `main.js`) ou dans une fonction `buildXxx()` ;
  - tout `PV.xxx` doit être déclaré dans `core/state.js` (avec un commentaire s'il est nouveau) ;
  - un nom de premier niveau n'existe que dans un seul module.
- **État** : une variable modifiée seulement dans son module → `export let`. Modifiée par d'autres modules → `PV`.
  Pas de nouvelle variable globale sur `window` (sauf crochets de test).
- **Nommage** : `buildXxx()` construit (appelé au démarrage), `updateXxx(dt)` anime (appelé par `update` de `loop.js`),
  `openXxx()`/`xxxMenu()` ouvre un panneau. Noms de code en anglais court comme l'existant ; commentaires et textes en français.
- **Taille** : un module qui dépasse ~1 500 lignes se découpe (ex. `places/fantasia.js` → un fichier par manège).
- **Tests** : `npm run smoke` doit passer (0 erreur JS) : en local au moins `--grep` sur ce qui a changé, complet en CI. Pour un refactoring sans changement voulu,
  comparer le journal avant/après (`--json`) : il doit être identique.
- **Commits/PR** : messages en français, préfixés « Petiteville : », une fonctionnalité ou un correctif par PR.

### Ajouter un lieu (recette)

1. Créer `src/places/monlieu.js` avec `export function buildMonLieu()` (et `updateMonLieu(dt)` s'il y a de l'animation).
2. L'appeler depuis `buildPlaces()` (`places/buildings.js`) et, au besoin, `updateMonLieu(dt)` dans `update()` (`loop.js`).
3. Bâtiment : `placeBld(...)` + `shell(...)` → **intérieur visitable** (règle n° 1), collisions dans `colliders`,
   actions avec `spots.push(...)`/`spot(...)`, nom sur la carte avec `mapLabels.push(...)`.
4. `npm run check` puis `npm run smoke` (le nombre d'actions testées augmente : normal) et regarder `/tmp/pv_smoke.png`.

## Pièges déjà rencontrés (ne pas répéter)

- **Trottoirs** : surfaces marchables = `box(..., { step: true })` → `steps` / `stepH(x, z)` (textures.js). Le joueur
  et les motos montent dessus ; les autos aussi, roue par roue (hauteur moyenne + tangage/roulis amortis, `physics.js`).
  Tout nouveau trottoir surélevé doit avoir `step: true`.
- **Gel en frappant un objet** : un objet regroupé qui bouge sort de son lot (`batch.js`). Ne jamais refusionner tout
  le lot pour ça (5 à 30 ms) : `eject` rend ses triangles dégénérés (indices à 0). Pas de `concat` de `colliders` par image.
- **Objets de rue** (boîtes aux lettres, poteaux) : `addProp()` (world/props.js) les rend solides et les fait revoler
  quand une auto les frappe.

- **Tout siège créé doit être assoyable** (chaise, fauteuil, banc, sofa, gradin) : un `seat`/spot par place libre, à la bonne
  hauteur ; un PNJ assis l'est toujours sur un vrai siège ; une table a toujours ses chaises.
- Reprise de partie (`start(d)`, snapshot) sur un pont du navire : `setIndoor(false)` + `PV.deckY`, sinon ciel noir.
- Porte de la tour d'embarquement : les 4 ponts partagent le même `B[i].door` ; `enter()` ouvrait le 1er (cabines, en
  intérieur → ciel noir, sous le plancher, face aux ascenseurs). `B[i].enterFn` (ici `boardShip`) remplace `enter()` quand
  on marche dans une porte ; `B[i].noMap` = pas d'étiquette sur la carte.
- Carte (`ui/map.js`) : rendu vu du ciel fait **une seule fois** puis gardé (`mapS.base`), au plus 2048 px, sans passe
  d'ombres ni personnages (avant : 2600 px refaits à chaque ouverture, ~15 s, plantage sur iPhone).
- Coiffures retirées du salon (afro, bouclée, gominée, raie de côté, en pics) : `HAIR_ALIAS` (characters.js) les remplace
  partout. « Carré » = cheveux longs coupés (`BOB_CUT`, body.js). Nouvelle : `plume` (chignon en panache, île d'Aphrodite).

- **InstancedMesh (three r149)** : sa boîte englobante = celle d'une seule instance, à l'origine. `perf.js` mesure
  maintenant les instances et coupe `frustumCulled` ; sans ça les foules instanciées (aréna, stade) étaient invisibles
  mais bloquaient quand même le joueur (« il n'y a rien et j'avance mal »).
- Deux surfaces plates qui se chevauchent (tapis, carrelage) : au moins 1 cm d'écart en hauteur, sinon elles scintillent.

- Collision de noms de fonctions (ex. deux `buildPark`) : vérifier avec `grep -rn` dans `src/` avant d'en créer une.
- Réassigner une variable importée d'un autre module plante (`TypeError`) : passer par `PV` (voir Architecture).
- Objets animés créés à l'origine (0,0,0) tant qu'ils ne sont pas mis à jour : les positionner dès la construction
  (ex. `updateKids(0,true)`, `insideAnims` exécutés une fois au build). Sinon ils apparaissent **au milieu de la rue
  principale** (bug signalé plusieurs fois en ajoutant des personnages/animaux ; ex. vendeurs du stade, déc. 2026).
  Attention aux `updateXxx` qui sortent tôt quand le joueur est loin : appeler le placement au build.
  Ex. fantômes, chauves-souris et livres du manoir hanté (`scene.add` sans position, placés seulement par l'`anim`
  de l'intérieur → « tête » de fantôme dans la rue, PR #104). Règle : tout `scene.add(obj)` reçoit sa position avant.
  Le smoke (`origin()` dans `tests/harness.mjs`) échoue si **tout objet visible** de petite taille (personnage, décor,
  groupe < 6 m) reste à l'origine, au départ et à la fin de la tournée des actions.
- **Limites de la carte** : murs invisibles en dur dans `buildCity` (`places/city.js`, `colliders.push` des bords).
  Un nouveau lieu au-delà doit **repousser ces murs**, sinon le joueur est bloqué avant d'y arriver (bug du stade).
- Ne jamais accumuler une position dans la variable de base (bug des enfants au soccer qui dérivaient dans la rue).
- `label(...)` exige un parent (passer un `Group` ajouté à la scène, jamais `null`).
- Les PNJ projetés doivent rebondir sur les murs (sinon ils « disparaissent » dans les bâtiments).
- Une caméra spéciale (`CAMFN`) doit toujours être remise à `null` + `camYaw=face` en sortant (beer pong, DJ, câlin).
  `updatePartyIsland` contient un garde-fou qui remet `CAMFN` à null : ajouter une exception si on en crée une nouvelle.
- **Véhicule d'intérieur conduit (chariot élévateur de la boulangerie, `places/bakery.js`)** : tester les collisions avec
  `colliders` **et** les gens d'intérieur (`indoorPeople`) ; toute machine posée sur une autre (`f(..., col=false)`) ou
  décor sans collider (refroidisseur) doit recevoir un collider, sinon on passe au travers (signalé par Jul). Ne jamais
  rester coincé : si le déplacement complet bloque, essayer seulement avancer ou seulement tourner. En descendant :
  remettre `PV.camYaw` d'avant la montée + `PV.snap = true` (sinon la caméra repart en biais). Menu sur place
  (panneau de contrôle) : classe `tvm` sur `#menu` pour une bande compacte qui ne couvre pas l'écran.
- Les sons : un petit `noise` répété à chaque image crée un « toc toc » ; préférer des sons ponctuels.
- Sur iPhone, éviter les panneaux qui couvrent tout l'écran : boutons compacts, regroupés.
- **Règle de Jul (menus d'options pendant une action)** : un menu ouvert pendant une action animée (mini-jeu, danse,
  console, chirurgie…) ne doit jamais cacher l'action : bande compacte en bas avec `$('menu').classList.add('tvm')`
  juste après `panel(...)`/`openMenu(...)` (déjà fait : télé, danse, boulangerie, bloc opératoire de l'hôpital).
- Corps couché (`setPose('lie', …)` / PNJ couché) : `seatH` = dessus du matelas **+ 0,13 m**, sinon le dos s'enfonce
  à moitié dans le lit (hôpital : `hpBed` renvoie déjà cette hauteur).
- Murs intérieurs qui se croisent : leurs dessus au même niveau scintillent ; en baisser un de 2 cm (`wallZ` de l'hôpital).

## Vérifier ses changements

1. `npm run check` (formatage, lint, règles des modules, build).
2. `npm run smoke` : build + `vite preview` + Playwright (Chromium, WebGL logiciel). Le harnais (`tests/harness.mjs`)
   fixe l'horloge et `Math.random`, démarre le jeu, marche, ouvre la carte, puis exécute **chacune des ~485 actions**
   (`spots[]`) et liste les erreurs JS. Capture : `/tmp/pv_smoke.png`.
   - `--json fichier.json` sauve le journal (argent, lieu, position, nb d'objets… après chaque action) : deux versions
     du code doivent donner le même journal (comparer avec `cmp`). `--url` pour viser un serveur déjà lancé (ex. `npm run dev`).
   - `--grep texte` : seulement les actions dont l'étiquette ou le bâtiment contient « texte » (~20 s au lieu de ~1 min).
   - Les actions sont réparties sur plusieurs pages en parallèle (`--shards n`, défaut cœurs − 1, max 3 ; 1 en CI, où le parallèle ralentit) et le journal
     est allégé ; `--json` remet le journal complet (comparer deux versions avec les mêmes options, ex. `--shards 1`).
   - Rapidité : le WebGL logiciel est très lent en CI, donc le harnais ne dessine que la dernière image de chaque lot
     de `frames(n)` et aucune pendant les actions ; chaque action = un seul `page.evaluate`. Garder ces règles
     (avant : 14 min en CI). Les durées par phase (par tranche) sont affichées à la fin du smoke.
   - En CI, le smoke utilise le Chrome du runner (`PV_CHROME_CHANNEL=chrome`), sans `playwright install`.
   - Crochet de test : `window.__g` (scène, joueur, spots…) n'existe que si `window.__PV_TEST` est défini.
   - Pour placer la caméra dans une capture : `window.__cc=c=>{c.position.set(...);c.lookAt(...)}`.
3. Regarder les captures (`/tmp/*.png`) avant d'annoncer qu'un visuel est réglé.

### Petit correctif : aller vite

Jul trouve les correctifs mineurs trop longs. Pour un bug simple :

1. Trouver et corriger (`grep -rn`), sans réexplorer tout le code.
2. `npm run format && npm run check`, puis **un seul** `npm run smoke -- --grep <lieu ou action touchés>`.
   Le smoke complet tourne de toute façon dans la CI de la PR : inutile de le lancer aussi en local.
3. Capture seulement si le bug est visuel (une, ciblée avec `__cc`).
4. Commit, PR, fusion dès que la CI est verte, puis annoncer « mis à jour » quand Pages a fini (~1 min).

## Déploiement

Pousser sur `main` déclenche `.github/workflows/pages.yml` : `npm ci && npm run build` dans `petiteville/`,
puis copie de `petiteville/dist` dans le site GitHub Pages (`base` = `/claude-project/petiteville/` dans `vite.config.js`).
