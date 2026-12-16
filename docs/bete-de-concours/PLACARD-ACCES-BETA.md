# Bêta publique de Kanab Quest

Tout joueur peut entrer dans le Quartier avec un compte gratuit. Un visiteur qui ouvre `/arene/placard` est dirigé vers la connexion et retrouve ensuite sa destination. Les cartes, les cultures et la progression sont rattachées à l’identité vérifiée de son compte. Le hall, le Carnet et les classements sont consultables sans connexion.

## Réglages de production

Pour ouvrir la bêta après la préouverture de l’Arène, le déploiement utilise les valeurs suivantes.

```dotenv
CONTEST_FEATURE_ENABLED=true
CONTEST_FEATURE_ALLOW_PRODUCTION=true
CONTEST_BETA_ACCESS_ENABLED=false
KQ_GAME_MAINTENANCE=false
KQ_COMPETITION_RANKED_ENABLED=true
```

Avant d’activer les Duels classés, appliquer les migrations de l’Arène et du classement par cycles complets. L’accueil `/arene` affiche l’illustration d’origine, les accès au Carnet et au jeu et le bandeau bêta ; `/arene/placard?view=competition` est le lien direct de l’Arène de jeu.

Sur ce déploiement, une consultation anonyme de `GET /api/contest/access` doit renvoyer `activitiesOpen: true`. Une lecture anonyme de `GET /api/arena/placard/bootstrap` doit renvoyer 401. Un compte ordinaire connecté peut créer son personnage et retrouver sa partie.

Pour repasser en test privé pendant la bêta, définir `CONTEST_BETA_ACCESS_ENABLED=true` et redéployer. Les comptes autorisés proviennent du registre serveur `contest_beta_testers` et de la liste d’administration. Les lots réels conservent leurs contrôles dédiés. Le lancement de la saison dotée utilise `KQ_PLAYER_API_LIVE`, les cinq validations et le dossier de saison.

Pour suspendre les inscriptions aux Duels classés sans fermer le jeu, définir `KQ_COMPETITION_RANKED_ENABLED=false`. Pour revenir à la maintenance, définir `KQ_GAME_MAINTENANCE=true`. Appliquer la modification au prochain déploiement de production ; le Carnet reste ouvert.
