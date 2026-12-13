# 🎧 Wavelength — découverte musicale

En ligne : https://juldoy.github.io/claude-project/wavelength/

Suggestions de chansons de toutes les décennies, années et styles, Top 10 / Top 100 / N°1 Billboard (1958 → aujourd'hui), connectées à ton compte Spotify. **Jamais deux fois la même suggestion** (mémoire locale, réinitialisable dans l'Historique).

## Démarrer

```bash
npm install
cp .env.example .env    # puis colle ton Client ID Spotify
npm run dev             # → http://127.0.0.1:5173/claude-project/wavelength/
```

Sans Client ID, l'app fonctionne quand même (suggestions Billboard + liens « Ouvrir dans Spotify »), mais sans pochettes, lecture intégrée ni styles.

## Connecter Spotify (5 min)

1. Va sur https://developer.spotify.com/dashboard → **Create app**.
2. **Redirect URIs** : `https://juldoy.github.io/claude-project/wavelength/` (en ligne) et `http://127.0.0.1:5173/claude-project/wavelength/` (local).
3. Coche **Web API** et **Web Playback SDK**, enregistre.
4. Colle le **Client ID** dans l’app (bouton Connecter Spotify). Celui de PianoFlow est repris automatiquement.
5. En mode développement, ajoute ton courriel Spotify dans **User Management** de l'app.

- **Premium** : la musique joue directement dans l'app (Web Playback SDK).
- **Gratuit** : le lecteur intégré Spotify prend le relais.

## Fonctions

- 🔀 **Surprends-moi** : mélange décennies, années, N°1, Top 10 et styles.
- 📅 Décennies (50s → 2020s), roue des années, 🏆 Top 10 / Top 100 / N°1 Billboard.
- 🎸 32 styles (rock, hip-hop, disco, K-pop, québécois…) via la recherche Spotify.
- 👉 Swipe : droite = j'adore (ajouté aux Titres likés), gauche = suivante. Clavier : `→`, `Espace`, `L`.
- ➕ Playlist « Wavelength · Découvertes » créée automatiquement.
- 🎨 Fond animé aux couleurs de la pochette, vinyle qui tourne pendant la lecture.

## Scripts

| Commande | Rôle |
|---|---|
| `npm run dev` | serveur de dev |
| `npm run build` | build de production (`dist/`) |
| `npm test` | tests du moteur de suggestions |
| `npm run charts` | régénère `src/data/charts.json` depuis le dataset public [billboard-hot-100](https://github.com/mhollingshead/billboard-hot-100) |

Pour héberger (Netlify, Vercel…), ajoute l'URL `https://ton-site/callback` comme Redirect URI dans Spotify et dans `VITE_SPOTIFY_REDIRECT_URI`.
