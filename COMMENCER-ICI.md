# Kanab Quest : reprises Astra

## Branche de travail : les trois parcours de Loïc

Lire [le périmètre et la recette](specs/loic-parcours-interactifs/README.md). La branche locale `kq/loic-parcours-interactifs` part du master qui contient le suivi des quantités au Séchoir. Elle refond l’aide de la Ferme, de la Table de dés et du Carnet fictif ; aucune migration, aucun recalcul de classement, aucun déploiement.


## Dernière passe : examen visuel de la plante

**Lire [le bilan de l’examen visuel](docs/bete-de-concours/EXAMEN-PLANTE-VISUEL-2026-12-18.md)**. À la demande de Sylvain, trois intervenants explicitement sélectionnés sur `gpt-6.3-astra` ont remplacé le long compte rendu initial par une plante de repérage, une loupe et des indices sélectionnables. Évolution, stress réversible et pertes définitives sont distingués ; soins et comparaison des signes restent proches du visuel.

La livraison part du `master` botanique `4117bcd9f381920fa945cf8fcad4c5982b074b07` et se trouve sur `astra/examen-plante-visuel-2026-12-18`, sans déploiement automatique. Aucun changement de moteur, de reçus ni nouvelle migration. La recette utilise Chromium et des données fictives ; le bilan distingue les parcours validés et le retour depuis la coupe qui reste à essayer sur Safari iPhone.

## Dernière passe : plante, conduite et production

**Lire [le bilan botanique et son intégration](docs/bete-de-concours/PLANTE-BOTANIQUE-2026-12-18.md)**. Trois spécialistes explicitement sélectionnés sur `gpt-6.3-astra` ont repris les nœuds, bourgeons, rameaux, inflorescences, ombres et conséquences des gestes. La conduite est désormais raccordée au bac jouable, à un journal serveur et au résultat de récolte ; la maquette autonome partage le même moteur.

La coupe haute conserve les fleurs sous les ciseaux. Le palissage peut réveiller des bourgeons ; l'effeuillage coûte de la captation. Les gestes périmés et les conflits sont refusés, les reçus rejoués sans double effet. La planche ImageGen et les sources sont dans [le dossier de provenance](docs/bete-de-concours/PLANTE-BOTANIQUE-SOURCES-2026-12-18.md).

**Code publié et récupéré pour vérification :** [5612807](https://github.com/sylvaingonzalez1986-ship-it/site-web/commit/561280786856eb67871f9b10a92caa70c2ce8f93). L'arbre Git complet et les empreintes des 29 fichiers de code, tests et migration correspondent à la version testée. Les commits suivants de ce dossier consignent la livraison. `master` ayant avancé pendant ce lot, Léon doit intégrer ces changements en conservant ses modifications récentes.

**Migration nouvelle à vérifier avant activation :** `20261218110000_kq_plant_care.sql`. Elle a été testée localement et n'a pas été appliquée en production. Le [registre de vérification](docs/bete-de-concours/PLANTE-BOTANIQUE-VERIFICATIONS-2026-12-18.json) relie les preuves au code. Le bac reste en 2D et la branche de livraison publique reste `astra/ecosysteme-bac-2026-12-18`, sans déploiement automatique. Léon doit comparer avec son travail actuel avant intégration.

Les sections suivantes décrivent les passes antérieures. Le bilan botanique ci-dessus remplace leur ancien constat « maquette non raccordée » pour les cultures modernes prises en charge.

## Passe précédente : scènes 3D vivantes

Sylvain a demandé une reprise des scènes 3D et des animations dans tous les bâtiments. Trois spécialistes ont été lancés explicitement sur `gpt-6.3-astra`. **Lire [le bilan des scènes 3D](docs/bete-de-concours/SCENES-3D-VIVANTES-2026-12-18.md)** pour les gestes, les conditions d'activité, les vérifications et les limites.

Les salles civiques, le hall de l'arène, la bibliothèque, l'atelier, l'entrepôt et l'étagère de soins réutilisent leurs composants existants. Les gestes sont intermittents et les scènes se suspendent lorsqu'elles ne sont plus visibles. Les machines et les fleurs de l'atelier suivent l'activité disponible. Le bac, sa plante, ses racines et ses habitants restent en 2D ; la maquette de taille demeure autonome.

Le [dossier de réalisation](specs/scenes-3d-vivantes-2026-12-18/spec.md) fixe le périmètre et les critères. Ce lot n'ajoute aucune migration. La récupération par Léon passe par la même branche publique autorisée ; comparer les changements à sa copie actuelle et préserver ses travaux plus récents.

**Code publié et récupéré pour vérification :** [a13263c](https://github.com/sylvaingonzalez1986-ship-it/site-web/commit/a13263ce126182fd836d5959eb0db2193c697390). Son arbre est identique à la référence locale testée. Les vérifications et la correspondance des commits figurent dans [le registre 3D](docs/bete-de-concours/SCENES-3D-VERIFICATIONS-2026-12-18.json). Les éventuels commits suivants de ce dossier consignent la livraison.

## Historique : feuillage, taille, palissage et lumière

Le lot du 18 décembre poursuit les améliorations avec trois intervenants lancés explicitement sur Astra 6.3. **Lire [le bilan de la plante](docs/bete-de-concours/PLANTE-CONDUITE-2026-12-18.md)** : 19 feuilles initiales individualisées, gestes réversibles, ombres calculées, progression propre aux rameaux et floraison alimentée par la lumière captée. Le bac reste en 2D.

La conduite lumineuse demeure une maquette autonome ; sa sauvegarde est locale. La correction du feuillage qui conservait mal une carence lors d’un blocage d’absorption concerne le composant de bac existant. Les réserves minérales et le réseau alimentaire du lot précédent sont préservés.

Pour l’essayer : `node scripts/bundle-kq-four-study.mjs`, puis ouvrir `output/kq-four-study/index.html`. Les scénarios causaux se rejouent avec `node scripts/audit-kq-four-light.mjs`. Voir [les règles, critères et tâches](specs/plante-conduite-2026-12-18/spec.md), [les fondements du modèle](docs/bete-de-concours/PLANTE-LUMIERE-SOURCES-2026-12-18.md) et le bilan pour les limites. La branche de livraison publique reste celle ci-dessous, sans déploiement automatique.

## Mise à jour du 18 décembre 2026

La branche de reprise est `astra/ecosysteme-bac-2026-12-18`, dans le dépôt `sylvaingonzalez1986-ship-it/site-web`. Sylvain a autorisé sa publication publique. Elle conserve la coupe du bac en 2D et les améliorations visuelles antérieures. Son déploiement Vercel automatique est désactivé ; aucune fusion dans `master` ni migration de production n’est incluse.

**Léon : commence par [le bilan du bac](docs/bete-de-concours/ECOSYSTEME-BAC-2026-12-18.md)**, puis le [dossier de réalisation](specs/ecosysteme-bac-2026-12-18/spec.md). Les modifications sont déjà réalisées avec des agents lancés explicitement sur Astra 6.3. Leur récupération et leur intégration ne nécessitent pas l’accès à ce modèle.

Les réserves minérales, la nourriture, la mortalité, les résidus et les échanges mycorhiziens disposent de comptes persistants. Le bilan détaille les tests, les limites et les quatre migrations à vérifier sur une base locale. Préserve ton travail plus récent : compare les commits avant de les intégrer dans une copie de travail isolée.

La publication utilise la connexion GitHub. Les identifiants publiés peuvent différer des commits locaux de référence ; le code et les médias utilisés par le jeu sont vérifiés à l’identique. Deux illustrations de référence, non chargées par le jeu, sont conservées dans l’archive graphique fournie séparément. La correspondance des lots figure dans [le registre des commits](docs/bete-de-concours/ECOSYSTEME-BAC-COMMITS-2026-12-18.json).

## Historique : corrections du 17 décembre 2026

**Branche locale :** `reprise-astra-2026-12-17`  
**Commit exporté :** `3fe18569eea0bb8bc97818ce341f6760fd8dd145`  
**Statut :** corrections privées appliquées sur l'archive de référence. Lire `AGENTS.md`, [le bilan des corrections](docs/bete-de-concours/REPRISE-ASTRA-2026-12-17-CORRECTIONS.md) et [la note d'origine](docs/bete-de-concours/REPRISE-ASTRA-2026-12-17.md). La référence de commit désigne la base reçue, pas un nouveau commit créé ici.

## Nouvelle passe Astra

Les trois lots de réalisation ont été confiés à des agents lancés explicitement avec `gpt-6.3-astra`, puis relus et intégrés dans cette copie privée.

- **Plante 2D :** taille récursive, identité et attache stables des rameaux, longueur figée à la coupe, palissage de leur descendance, retour aux poses initiales sans effacer les interventions et reprise locale. Une chaîne de 24 générations est vérifiée par le test du modèle. La maquette reste autonome.
- **Bac 2D :** lecture après veille même quand le chronomètre du navigateur est suspendu, journal sans faux décompte des groupes en attente, reprise des animations nutritives après un nouveau relevé.
- **Quartier 3D :** berges en granit, raccord des embouchures, eau et écume, feuillage et sol. Terrain complet : 153 012 → 123 900 triangles. Les obstacles de navigation gardent la même empreinte.
- **Recette :** les scripts de navigation suivent maintenant la route Entrepôt courante et utilisent son véritable composant avec un plan fictif.

## Contenu déjà présent dans l'archive initiale
- Bac : suivi de l’eau, de la nutrition, de la faune et des dépôts. Maquette de conduite séparée : quatre rameaux à deux niveaux, retaille illustrée et déplacement indépendant des repousses. Le témoin de persistance est local et fictif, pas connecté au jeu.
- 3D existante : matières, façades et éclairage du Quartier, salles, séchoir, stockage, atelier et Arène ; repli et reprise après perte WebGL. Voir [l’inventaire 3D](docs/bete-de-concours/refonte-3d/INVENTAIRE.md).

## Décisions à garder
- Le bac, sa plante, ses racines et ses habitants restent en **2D**. Pas de conversion du bac. La finition 3D ne vise que les scènes et objets déjà en 3D ; ne pas changer les règles, les sauvegardes ni l’identité des personnages.
- Conserver la distinction entre coupe de tige, retrait d'une feuille et suppression d'un rameau, ainsi que les attaches. La maquette reste un essai local ; son moteur validé est maintenant réutilisé par la conduite serveur selon le périmètre du bilan botanique.
- Les agents de cette passe ont utilisé Astra 6.3. L'installation Codex propre à Léon et son éventuel refus de connexion demandent toujours un diagnostic sur sa machine ; cette copie ne modifie pas cette installation.

## Démarrer depuis le dossier décompressé
Installer Node.js 24 et npm, puis :
```sh
npm ci
node scripts/bundle-kq-four-study.mjs
# Ouvrir output/kq-four-study/index.html pour la maquette 2D
npm run preview:village
# Ouvrir http://127.0.0.1:3618 pour l’aperçu 3D (données fictives)
```

Pour l’application Next.js complète : `npm run dev`, puis `http://localhost:3000`. La configuration documentée dans `.env.example` est à fournir séparément pour les services requis, avec un projet de développement isolé. Ne jamais utiliser les identifiants ni les données de production pour cette reprise. Les aperçus isolés ne demandent pas de compte de jeu.

## Tests utiles
```sh
npx vitest run src/components/placard/kq-four-study.test.ts src/components/placard/kq-bed-cut-graph.test.ts src/components/placard/kq-bed-cut-specimen.test.ts src/components/placard/kq-bed-cut-save-trial.test.ts
CHROME_PATH=/chemin/vers/chromium node scripts/audit-kq-four-study.mjs
CHROME_PATH=/chemin/vers/chromium KQ_TEST_PASSIVE_ONLY=1 node scripts/audit-kq-active-bed-worms.mjs
CHROME_PATH=/chemin/vers/chromium node scripts/audit-placard-navigation.mjs --warehouse-player
node node_modules/next/dist/bin/next typegen
node --max-old-space-size=4096 node_modules/typescript/bin/tsc --noEmit --pretty false
```
Les lots plante, bac et 3D ont respectivement 18, 40 et 56 tests ciblés réussis. TypeScript passe sur le projet complet après génération des types Next. Les essais navigateur utilisent Chromium 159 et des données fictives. Voir le bilan pour leurs dimensions, leurs limites et les journaux fournis dans le paquet.

## Reste à corriger ou vérifier
- Rejouer sur Safari iPhone réel : transitions après retaille, lisibilité des attaches en forte densité, gestes de palissage et retour à la coupe. La retaille récursive est implémentée dans le prototype isolé.
- Persistance serveur, isolation et rejeu : réalisés dans le lot botanique ; vérifier la migration avant activation et préserver les anciennes cultures hors périmètre.
- La Bibliothèque en rotation et le Créateur restent des parcours distincts à valider avant une publication de l'ensemble des lots initiaux. Consulter le bilan pour le résultat de compilation ; aucune mesure FPS ni recette sur appareil physique n'est revendiquée.

## Hors archive
Pas d’historique Git, de dépendances installées, de caches, de sorties générées, d’identifiants, de sauvegardes réelles ni d’aperçus privés hébergés. Prévoir un accès au registre npm, Chromium pour les tests navigateur et, uniquement pour les parcours serveur, les services de test et leurs identifiants fournis séparément. `.env.example` est un gabarit, pas un fichier de connexion.

Le cache de collecte éditoriale `docs/encyclopedia-revision/health-commons-cache.json` a été exclu ; il n’est pas utilisé pour lancer les prototypes.
