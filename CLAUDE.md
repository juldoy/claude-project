# claude-project — dépôt de mes applications web

Chaque dossier est une application indépendante, publiée sur GitHub Pages
(`https://juldoy.github.io/claude-project/<dossier>/`) par `.github/workflows/pages.yml` à chaque push sur `main`.

- `pianoflow/`, `wavelength/` : projets npm (tests + build dans le workflow).
- `petiteville/` : jeu de ville 3D, projet npm Vite + modules ES (build dans le workflow). Lire `petiteville/CLAUDE.md` avant d'y toucher.
- `chord-rush/`, `blocgenies/` : pages statiques copiées telles quelles.

## Préférences de l'utilisateur

- Répondre **en français** (Québec) et **de façon concise**.
- Les applis sont surtout utilisées **sur iPhone** (Safari) : penser tactile, petit écran, audio iOS, https.
- En ajoutant une nouvelle appli : créer son dossier, l'ajouter à l'étape « Assemble site » du workflow
  et au lien dans l'`index.html` généré.
