# Kanab Quest — scènes 3D vivantes

## Résultat et provenance

Le 18 décembre 2026, Sylvain demande de reprendre la refonte 3D avec Astra 6.3, puis précise vouloir des scènes animées dans tous les bâtiments. Ce lot ajoute ou améliore des activités visibles dans les destinations 3D existantes. Il conserve le bac, la plante, les racines et la faune en 2D, ainsi que l'autonomie de la maquette de taille.

Les trois spécialistes sont explicitement lancés sur `gpt-6.3-astra` : `astra63_interieurs_vivants`, `astra63_ateliers_vivants` et `astra63_bibliotheque_vivante`. Leurs périmètres et critères sont consignés dans [Spec Kit](../../specs/scenes-3d-vivantes-2026-12-18/plan.md). Une relecture croisée complète les contrôles d'intégration.

La finition précédente du terrain, des berges, de la mer et des feuillages avait déjà été réalisée ici avec Astra 6.3 ; voir [le bilan du 17 décembre](REPRISE-ASTRA-2026-12-17-CORRECTIONS.md). Le modèle employé pour toutes les modifications initiales de Léon n'est pas établi par les sources reçues. La configuration `.codex/config.toml` mentionne Astra 6.2 et Sol 6.2 : ce réglage ne prouve pas l'exécution d'un ancien travail et ne décrit pas les trois agents de ce lot. L'installation de Léon n'est pas modifiée.

Base locale : `52897c72b1e138bf06a6c40e8595513a94c7cb81`. Base publique : `db10e2e70731fdb52f7478be04eb457bd3c576cd`. Arbre commun : `bad196544a576f5328a49228fe052f98622e0c58`. Branche autorisée : `astra/ecosysteme-bac-2026-12-18` dans `sylvaingonzalez1986-ship-it/site-web`. Ce travail n'inclut ni fusion dans master, ni déploiement, ni écriture de données de production.

## Constats de l'audit

Les scènes ne partaient pas de zéro. Plusieurs comptoirs possédaient déjà des personnages avec leurs accessoires, le guide saluait, le globe oscillait et les machines disposaient de rotors. Les cinq gestes des comptoirs utilisaient cependant une oscillation commune, le hall imposait `setMotion(false)` et les deux salles après récolte n'avaient aucun cycle d'ambiance.

Dans l'atelier, des fleurs faisaient partie du décor même sans tâche active. Dans la culture, le renderer ne recevait pas l'ensemble des zones autorisées à fonctionner, déjà connu du composant parent. La pause de certains mouvements pouvait les faire repartir de leur pose initiale. Ces états sont traités dans les composants concernés, sans toucher au calcul des tâches ou des ressources.

L'extérieur dispose déjà de ses animations, de ses matières et d'une boucle Fiber à la demande. Son rendu a été examiné à nouveau, puis conservé. Aucune nouvelle texture image ni nouveau modèle téléchargé n'est ajouté par cette passe. Les mouvements, accessoires et éclairages supplémentaires sont construits dans le code ou réutilisent les fabriques existantes.

## Matrice des scènes

| Destination | Activité visible | Condition et portée |
| --- | --- | --- |
| Banque | Le banquier lève, oriente et lit un document. | Le résident et son geste suivent la présence de jour ; la roue du coffre reste liée à la commande existante. |
| Personnel et comptabilité | La plume trace plusieurs traits ; le comptable porte ensuite son regard ailleurs. | Personnages de décor existants ; aucune écriture comptable créée par l'animation. |
| Commerce | Loïc lève et repose son outil au-dessus du colis. | Réutilise le comptoir et l'accessoire existants ; aucune commande ni vente inventée. |
| Maison des cartes | Loïc présente les cartes près du présentoir ; le drapeau réagit brièvement au vent. | Les cartes jouées, leur possession et leurs règles restent inchangées. |
| Missions | Le guide salue, se tourne vers les panneaux et redescend le bras. | La présentation des missions et leurs récompenses sont conservées. |
| Jury | Le juge regarde les bocaux puis incline sa fiche. | Aucun score ou résultat ajouté. Ce kiosque est distinct du hall des duels. |
| Séchoir | Une enseigne suspendue et une feuille punaisée réagissent à un courant d'air. | Ambiance de salle. Le modèle de cette vue ne confirme pas l'activité d'un lot : aucune opération de séchage n'est simulée visuellement. |
| Stockage | Balancement amorti de l'enseigne et d'une feuille du tableau. | Ambiance seulement ; emplacements, capacités et contenu enregistré préservés. |
| Hall de l'arène | Une rafale parcourt les douze fanions en gardant leurs attaches fixes. | Commande de pause ajoutée ; table, chaises, dés et tableau de scores conservés. |
| Bibliothèque | Un visiteur examine l'illustration du livre à la loupe, puis regarde vers le globe. | Visiteur d'ambiance issu du catalogue existant, indépendant des salariés et des joueurs. Le globe suit son axe incliné. |
| Atelier de manucure | Deux coupes, une levée de contrôle et un repère de rotation sur le tambour. | Les gestes, brins et fleurs suivent le travail effectif ; au repos, les personnages déjà présents respirent et bougent légèrement le regard. |
| Entrepôt et culture | Extracteurs décalés entre eux, gestes et inspections conservés, respiration ponctuelle du personnage présent. | Autorisation transmise depuis les zones réellement actives ; aucun fonctionnement automatique en l'absence de cet état. |
| Étagère de soins | Un reflet de fenêtre accompagne l'apparition et le changement de sélection sur le bois. | Transition de 2,8 secondes, puis repos. Produits et cibles restent en place. |

Les réseaux sociaux passent par le commerce. La bibliothèque est atteinte par `KqSchoolEncyclopedia` et le mode `library` du renderer historique ; l'ancien QuizShow n'est pas réactivé. Le créateur de personnage et les dés constituent des composants distincts, conservés. `InteriorCanvas` n'a pas de destination active supplémentaire dans le parcours examiné.

## Animation, pause et reprise

Les salles isométriques commencent leur geste après 0,72 à 1,95 seconde, l'exécutent pendant 2,05 à 3,82 secondes puis se reposent pendant environ 4,2 à 8,95 secondes. Les rythmes diffèrent selon la salle et le cycle. Leur temporisation active est de 66 ms ; il s'agit d'une cadence demandée, pas d'une garantie de fréquence sur l'appareil.

Le lecteur de la bibliothèque travaille pendant trois secondes de temps actif, avec une cadence maximale demandée de 24 images par seconde, puis reste au repos pendant 5,5 secondes. La loupe est attachée à la main. Le personnage utilise une ombre de contact ; la loupe ne laisse pas de silhouette fixe dans la carte d'ombre. La caméra de cette vignette reste fixe, comme avant.

Les contrôles de pause du hall et de la bibliothèque sont utilisables au clavier et au toucher et mesurent au moins 44 px. Ils disparaissent lorsque la préférence de mouvement réduit ou le repli rend leur action inutile. L'étagère possède une transition courte et respecte le mouvement réduit ; elle n'a pas de commande de pause propre.

Les renderers arrêtent leurs rappels hors écran, lorsque l'onglet est masqué et lors du démontage. Les transitions WebGL sont vérifiées dans les composants concernés. Le mouvement réduit reçoit une pose stable. Les extracteurs conservent leur matrice à la première image suivant une pause en pleine rotation. La pause ne modifie aucun état de tâche ou de culture.

La carte d'ombre statique des salles exclut les accessoires mobiles et le bras du salut. Les silhouettes générales restent fixes : les petites rotations des têtes ne sont pas reproduites dans l'ombre. Ce compromis évite de recalculer la carte entière à chaque geste.

## Coût du rendu

Mesures sur Chromium 158, Linux, rendu logiciel SwiftShader et DPR 1. Les appels et triangles ci-dessous concernent une image du canvas, hors HTML. Les dimensions et les modes diffèrent entre familles de scènes : comparer chaque ligne avant/après, pas les familles entre elles. Les captures internes ne sont pas des essais sur téléphone physique.

| Scène et dimensions | Appels avant → après | Triangles avant → après |
| --- | ---: | ---: |
| Banque, 768 × 510 | 73 → 73 | 44 768 → 44 768 |
| Personnel, 768 × 510 | 67 → 67 | 55 738 → 55 738 |
| Commerce, 768 × 510 | 64 → 64 | 51 732 → 51 732 |
| Maison des cartes, 768 × 510 | 54 → 54 | 63 768 → 63 768 |
| Missions, 768 × 510 | 53 → 53 | 37 950 → 37 950 |
| Jury, 768 × 510 | 46 → 46 | 28 350 → 28 350 |
| Séchoir vide, 768 × 510 | 17 → 26 | 3 554 → 3 878 |
| Stockage vide, 768 × 510 | 18 → 27 | 3 890 → 4 170 |
| Hall de l'arène, 768 × 510 | 29 → 32 | 41 864 → 41 864 |
| Bibliothèque, 710 × 500 | 3 → 25 | 17 246 → 51 090 |
| Manucure mixte, 660 × 430 | 48 → 51 | 97 804 → 98 192 |
| Manucure en attente, 660 × 430 | 48 → 48 | 97 804 → 91 768 |
| Culture active, 660 × 430 | 42 → 42 | 110 116 → 110 116 |
| Étagère, 660 × 180 | 22 → 23 | 2 424 → 2 426 |

Les comptages des intérieurs et de la bibliothèque excluent la première image qui calcule les ombres. Les nouvelles respirations ajoutent des rafraîchissements au repos, puis la scène se remet en sommeil. La taille des attributs géométriques ou le nombre de triangles ne représente pas le poids réseau.

La bibliothèque constitue le coût supplémentaire principal. Sur deux courts échantillons de 17 et 27 intervalles actifs, l'intervalle médian/p95 passe de 150/234 ms à 216/334 ms. La machine logicielle est partagée et les captures ajoutent de la contention. Ces valeurs ne démontrent ni un gain de performance ni la fluidité sur iPhone. Un essai physique est nécessaire avant une conclusion sur la fréquence d'animation.

L'extérieur conservé produit 496 304 triangles et 243 appels à 1 080 × 680 dans la fixture de coordination. À 390 × 844, cette fixture mesure 495 128 triangles et 243 appels, avec un état d'activité et de qualité propre à ce protocole. Les compteurs restent stables à l'arrêt ; la boucle n'est pas remplacée par un rendu continu. Ces valeurs ne doivent pas être comparées directement à un autre cadrage du lot précédent.

## Vérifications et livraison

Le contrôle TypeScript complet et le lint ciblé des sources passent. Les six fichiers de tests ciblés couvrent **79 cas distincts réussis** : 47 pour les salles et leurs emprises, 31 pour la culture et son personnage, un test parcourant 25 poses du lecteur. Le fichier du personnage a été rejoué après la correction finale de pause : ses 19 tests font partie du total, ils ne s'y ajoutent pas. Les vérifications comprennent les gestes et pivots, le retour au repos, les états inactifs, la pause, le mouvement réduit, la visibilité, le nettoyage et la restauration de contexte. Les fixtures utilisent les vrais renderers et des données fictives. Les changements de visibilité d'onglet sont simulés par événement ; les pertes WebGL sont provoquées via l'extension du navigateur.

**18 scénarios ciblés du vrai shell sont réussis**, sans erreur dans leurs rapports :

- À 320 × 568, les six salles civiques conservent leur image pendant 1,5 seconde de pause mesurée, reprennent leur dessin, ouvrent leur première activité au toucher puis permettent le retour.
- À 1 440 × 1 000, DPR 1,5, le passage nuit–jour–nuit produit deux images nocturnes RGBA identiques dans chacune des six salles, sur le même canvas et avec mouvement réduit. Aucun résident ni ombre de jour ne reste dans la seconde image nocturne.
- Sans WebGL, à 320 × 568, les six affiches nocturnes sont décodées et le premier service reste accessible au clavier.

L'ancien audit général a également traversé les six salles à 1 440 px. Il a été interrompu volontairement au passage mobile pour exécuter les contrôles ciblés : il ne dispose pas d'un rapport de succès général complet. Ses attentes de libellés, de destinations et de bandeau commun ont été confrontées aux composants actuels, puis corrigées. Le volet des actions secondaires est rouvert avant chaque retour clavier sur mobile. Les assertions d'adresses et de services sont conservées.

Les avertissements de fixture `onNavigate`, de configuration Vite/PostCSS et de dépréciation `THREE.Clock` sont distincts des erreurs de parcours. Les messages de création WebGL impossible sont attendus dans le scénario où le navigateur est volontairement privé de WebGL.

Le [registre de vérification](SCENES-3D-VERIFICATIONS-2026-12-18.json) consigne les résultats, les commandes et les empreintes des sources livrées. Le build Next complet n'est pas relancé pour ce lot de présentation ; les contrôles TypeScript, les bundles de fixture et les parcours du shell sont distingués d'un build de production.

### Rejouer les contrôles ciblés

Depuis la racine du dépôt sous Bash, avec un navigateur Chromium local disponible :

```bash
node node_modules/vitest/vitest.mjs run --maxWorkers=2 src/components/placard/world/building-room-activity.test.ts src/components/placard/world/interior-rooms.test.ts src/components/placard/world/interior-movement.test.ts src/components/placard/KqGrowRoomActorWorld.test.ts src/components/placard/KqGrowRoomWorldArt.test.ts src/components/placard/world/library-activity.test.ts
node --max-old-space-size=4096 node_modules/typescript/bin/tsc --noEmit --pretty false
CHROME_PATH=/chemin/vers/chromium BUILDING_ROOMS_PHASE=mobile-scenes node scripts/audit-placard-navigation.mjs --building-rooms
CHROME_PATH=/chemin/vers/chromium node scripts/audit-placard-navigation.mjs --building-rooms-night
```

Le filtre `BUILDING_ROOMS_PHASE=mobile-scenes` n'altère pas l'audit général lorsqu'il est absent. Les mesures de la bibliothèque et des ateliers sont celles des fixtures isolées décrites plus haut, pas celles de ces deux commandes du shell. Aucun test Safari/WebKit ou iPhone physique n'est revendiqué.

Pour Léon : récupérer la branche autorisée dans une copie de travail isolée, comparer avec les changements locaux plus récents, lire ce bilan puis tester les bâtiments en activité, au repos et après une pause. La récupération du code ne nécessite pas l'accès à Astra 6.3. Ce lot ne requiert aucune nouvelle migration et n'active aucun déploiement automatique.

## Publication vérifiée

Le code est publié au commit [a13263ce126182fd836d5959eb0db2193c697390](https://github.com/sylvaingonzalez1986-ship-it/site-web/commit/a13263ce126182fd836d5959eb0db2193c697390), après le lot plante `db10e2e70731fdb52f7478be04eb457bd3c576cd`. Référence locale : `6f908aacdbea22dc14ceca759db462176e20ca2f`. Arbre commun : `018b3ba7ebfc917e6a576e306dd6118b6649319b`.

La branche publique a été récupérée depuis GitHub et son arbre comparé à la version locale testée. Les identifiants de commits local et public diffèrent ; les contenus de l'arbre sont identiques. La présente confirmation et les cases de livraison sont ajoutées ensuite dans un commit de documentation, sans changement du code testé.
