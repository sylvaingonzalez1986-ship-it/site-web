# Kanab Quest : recette mobile avant livraison

**Socle**, pas certification globale d'un lot ni bouton de publication. Les contrôles
existants restent applicables : le contrôle global de lancement n'est pas remplacé,
et les parcours affectés (sauvegarde, commerce, arène, sol, etc.) doivent aussi être
rejoués sur le **même commit et arbre exacts**. Le résultat ne constitue jamais une
autorisation de publier. Garder les preuves de la révision testée, les scénarios
du lot, les captures et les limites dans le dossier privé de livraison (hors Git).

1. Créer une copie de travail isolée, committer localement le candidat exact et
   vérifier qu'il est propre. Ne pas écraser d'autres travaux, ne pas utiliser de données réelles.
2. Depuis le candidat, exécuter :

   ```sh
   # Fournir CHROME_PATH si Chromium n'est pas détecté sur la machine.
   node scripts/audit-placard-journey-continuity.mjs --release-entry
   node --test scripts/lib/kq-mobile-release-evidence.test.mjs scripts/lib/kq-rendered-contrast.test.mjs
   node scripts/verify-kq-mobile-release.mjs --fixture=output/kq-mobile-release/<horodatage>/fixture-report.json
   ```

   Le premier script réutilise la fixture du Quartier existante. Il démarre sur
   `127.0.0.1`, rend le **vrai ContestArenaHub** à `/arene`, vérifie la destination
   du vrai contrôle « Jouer », le touche et attend la navigation jusqu'à
   `/arene/placard`, avec les vrais composants du Quartier. Le menu doit être
   atteignable (44 px), s'ouvrir et ne pas créer de débordement horizontal. Les libellés des destinations sont également contrôlés
   sur la face SVG effectivement sélectionnée par la cascade CSS, ou la surface
   de fond résolue pour les boutons sans image. « Mon quartier » courant est
   également sondé sur les pixels effectivement rendus, par comparaison avec le
   même rectangle sans le texte. Les sous-titres sont sondés séparément. Le seuil
   4,5:1 est appliqué au 90e percentile des pixels modifiés pour le hub et aux
   couleurs résolues pour les autres contrôles : heuristique ciblée, pas mesure
   intégrale des textures ni certification WCAG exhaustive. Les états
   courant, repos, focus, survol, pression et désactivé (ce dernier forcé dans la
   fixture sans action métier) sont vérifiés sur les destinations de référence.
   En absence de pointeur desktop dans Chromium headless, la sonde de survol
   active temporairement les deux règles `hover:hover` existantes via CSSOM,
   puis restaure leur condition. Ce contrôle synthétique de la branche CSS ne
   prouve pas l’utilisation d’une souris physique. Les
   tailles 375×558, 390×844 et 844×390 sont obligatoires, avec deux captures PNG
   par format (contenu et empreintes SHA-256 vérifiés, dimensions, chemins et
   empreintes distincts). Aucune requête distante, aucun appel réseau aux API et
   aucune mutation, même fictive, n'est attendu au cours de ce parcours.
   Next/authentification, route serveur et données de compte sont **simulés**.
   L'émulation Chromium montre un parcours local, pas Safari/WebKit et pas un
   iPhone physique. Un échec du script laisse une preuve négative ; ne pas
   réutiliser une ancienne preuve d'un autre commit.

3. **iPhone physique Safari :** avec un compte privé fictif ou une fixture locale,
   ouvrir réellement `/arene`, toucher Jouer, vérifier navigation et menu
   avec Safari barres visibles/masquées, zones sûres, orientation portrait/paysage,
   lisibilité et geste. Noter modèle, version iOS/Safari, date et capture. Rejouer
   aussi les gestes propres au lot. Un rapport WebKit d'émulation, un screenshot de
   navigateur, un user-agent modifié ou une CI ne prouve aucun test physique.
   Si le téléphone n'est pas accessible, documenter explicitement l'écart et
   attendre l'autorisation spécifique de Sylvain pour cette **révision exacte**.
   Un échec physique constaté n'est pas assimilable à une absence de test.

   Créer les fichiers de preuve manuelle dans le dossier du rapport fixture,
   avec captures privées copiées au même endroit et SHA-256 calculés sur les
   fichiers. Ne jamais réutiliser une capture Chromium comme preuve physique :
   les chemins et empreintes doivent être différents. Le contrôle automatisé
   vérifie PNG/IHDR, dimensions et empreinte, pas un décodage intégral. Exemple structure (tous les identifiants et valeurs sont à renseigner
   à partir de la preuve réelle, ne pas copier ce modèle comme une attestation) :

   ```json
   {
     "schema":"kq-mobile-release-evidence-v1",
     "kind":"physical-review",
     "revision":{"commit":"<sha>","tree":"<sha arbre>"},
     "device":{"physical":true,"family":"iPhone","model":"<modèle>","iosVersion":"<version>","browser":"Safari","browserVersion":"<version>"},
     "reviewedAt":"<ISO>",
     "scope":"private-test-account-or-fixture",
     "realSaveChanged":false,
     "reference":"<preuve datée privée>",
     "checks":{"entry":true,"touch-navigation":true,"game-shell":true,"menu":true,"safe-areas":true,"orientation":true,"safari-bars-visible-hidden":true,"readability":true},
     "captures":[{"path":"<capture.png>","sha256":"<sha256>"}]
   }
   ```

   N'utiliser `--manual=...` que pour un contrôle réel. Sinon
   `--exception=...` référence l'accord effectif, daté, de Sylvain pour cet écart :
   `{"kind":"explicit-user-authorization","scope":"missing-physical-iphone-safari-review","revision":{"commit":"<sha>","tree":"<sha arbre>"},"reference":"<réponse explicite de Sylvain>","reason":"<écart accepté>","at":"<ISO>"}`.
   Aucun accord ne peut être généré par un script, et un accord sur l'absence
   de test n'est pas un test ni une permission générale de publication.

4. Le vérificateur retourne séparément `testeEnPrive`, `deploye`,
   `verifieEnProduction`, `mobileFoundationReady` (socle uniquement),
   `releaseAuthorized: false`, `lotSpecificProofRequired: true` et
   `physicalIPhoneSafari`. Un retour 0 indique seulement un socle mobile prêt ;
   le lot et l'autorisation restent à contrôler. Pour déclarer déployé, fournir
   `--deployment=...` (même schéma, kind `deployment`, révision exacte,
   `target: "production"`, `state: "ready"`, identifiant, date ISO
   `observedAt` et référence de déploiement, et `authorization` structurée comme
   ci-dessus, scope `production-site-web`). Le script ne consulte ni ne lance Vercel.
   Pour une vérification en production, fournir en plus `--production=...`
   (kind `production-observation`, même schéma/révision/identifiant
   `deploymentId`, `method: "read-only"`, `realSaveChanged: false`,
   `startPath: "/arene"`, `endPath: "/arene/placard"`, `publicRoutes` des deux
   chemins à 200, `identityObserved: true`, `identitySource`, `reference` et
   `observedAt` après déploiement). Un statut Vercel vert n'est pas une
   observation du domaine servi. Ne jamais présenter une simple vérification
   anonyme des GET comme un test connecté d'un compte joueur ; indiquer la limite.
   Les déclarations humaines requièrent contrôle des références par l'intégrateur.

Le vérificateur n'autorise aucun effet externe, ne lance aucune CI,
aucune migration, aucune sauvegarde, aucun déploiement ni achat.
Une identité différente, preuve périmée (>14 jours), capture absente,
mutation, requête interdite ou contrôle manquant bloque le socle.
