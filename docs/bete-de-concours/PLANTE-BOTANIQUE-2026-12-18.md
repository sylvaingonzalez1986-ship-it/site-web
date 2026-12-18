# Plante, palissage, taille et production — 18 décembre 2026

## Résultat

Cette passe relie la conduite de la plante au bac jouable et à la récolte. Le même moteur pur sert à l'essai autonome, à l'aperçu des gestes et au calcul serveur. Le bac, les plantes, les racines et la faune restent en 2D. Le lot précédent d'animations 3D est conservé.

Trois spécialistes ont été lancés explicitement sur `gpt-6.3-astra`, avec une coordination et une revue d'intégration distinctes : architecture, interface et production. Le code est destiné à Léon sur `astra/ecosysteme-bac-2026-12-18`. La base locale est `bf22ab27de1afa5cb21c6d278261540baae3811a`, correspondant à la tête publique `f4e29edf268f03cc1132a906cd202fcc472213c5` par son arbre. Le registre de vérification accompagne le commit. Aucune migration n'a été appliquée en production et aucun déploiement n'appartient à ce lot.

**Livraison vérifiée :** le commit public [561280786856eb67871f9b10a92caa70c2ce8f93](https://github.com/sylvaingonzalez1986-ship-it/site-web/commit/561280786856eb67871f9b10a92caa70c2ce8f93) a été récupéré par Git dans un dépôt séparé. Son arbre `94772edc23877c1cc3993007311558a0266f430b` est identique à celui du commit local testé `ac8b1fc25b9c0da64e24944e4a128556d45342d3` ; les 29 empreintes SHA256 des sources ont également été vérifiées. Les commits ultérieurs du présent dossier consignent cette livraison sans changer le moteur. `master` a avancé en parallèle : comparer avant intégration et préserver le travail récent de Léon.

## Constats et corrections

| Constat reproduit | Conséquence | Correction |
| --- | --- | --- |
| La conduite lumineuse était une maquette locale ; les drapeaux d'essai n'étaient pas activés dans le bac joué. | Les gestes ne pouvaient pas modifier une récolte réelle du jeu. | Commandes depuis « Conduire », journal serveur et calcul de récolte par le moteur partagé. |
| Deux nouveaux départs étaient principalement fabriqués au même point après la coupe. | Structure peu crédible et palissage sans reprise axillaire autonome. | Nœuds et bourgeons identifiés avant intervention, positions distinctes, réveil progressif puis rameau. |
| La multiplication des ramifications pouvait confondre nombre de pointes et capacité de production. | Risque de croissance gratuite par répétition. | Captation foliaire et budget partagé, dépenses de réveil/pousse/induction/remplissage, poids des sites selon la taille de l'axe. |
| Les fleurs n'existaient qu'à la pointe de chaque axe. | Petites inflorescences axillaires absentes ou décoratives. | État propre des sites axillaires : induction, développement et structure ; le dessin suit ces états. |
| Une coupe haute supprimait tout l'état floral d'un axe. | Des fleurs sous les ciseaux pouvaient disparaître. | Conservation des inflorescences axillaires situées sous la coupe ; suppression des seuls organes sectionnés. |
| L'aperçu pouvait vieillir sans changement de stade ni de révision. | Une coupe préparée sans fleur pouvait ensuite retirer trois fleurs. | `expectedTick` obligatoire ; refus du geste neuf et actualisation de l'aperçu si le relevé a changé. Un reçu déjà appliqué reste acquittable. |
| La nouvelle plante n'était d'abord visible que dans le dialogue. | Le bac réaffichait une autre structure après fermeture ou avant le premier geste. | Canopée et dialogue dérivés du même moteur dès l'ouverture biologique de la croissance, même sans journal ; reprise contrôlée et perchoirs PBI recalculés. |
| La découpe de l'atlas était recréée par plusieurs vues. | Consommation mémoire inutile sur mobile. | Chargement différé et découpe mutualisée pour les vues du bac et de conduite. |
| Un profil de bac maximal était accepté avec zéro relevé favorable/actif. | Sauvegarde incohérente acceptée. | Validation des gains contre les plafonds dérivés des observations, y compris les gains effectivement réduits au plafond de 99. |
| Le détail de récolte oubliait le potentiel diminué par le service du matériel et masquait les pièces comme « ancienne récolte ». | Décomposition erronée ou invisible malgré un poids final conservé. | Reçu du potentiel et des pertes, séparation du séchage, bulletin cohérent quand le calcul se réconcilie. |

## Développement de la plante

Les nœuds ont une identité indépendante du dessin courant. Une feuille et un bourgeon axillaire sont deux organes : effeuiller enlève la feuille sans effacer le bourgeon. Les descendants restent attachés à leur parent sous palissage. Les feuilles des nouveaux rameaux apparaissent progressivement.

Le réveil d'un bourgeon consomme de la capacité ; l'allongement du rameau vient ensuite. Une orientation peut modifier l'exposition et réduire la dominance représentée dans le jeu, sans coupe préalable. Un rameau établi ne disparaît pas lorsqu'il repasse à l'ombre. Sa progression et ses fleurs ultérieures réagissent aux nouvelles conditions.

La phase végétative, la mise en fleur et le remplissage sont distincts. La lumière reçue au moment où le tissu se forme contribue à son indice de structure. Déplacer la lumière ou la tige ne réécrit pas les fleurs déjà développées. Les bouquets terminaux et les petites inflorescences axillaires ont des états séparés. Une coupe haute peut donc conserver des fleurs sous les ciseaux, contrairement à une coupe basse.

Les retraits entraînent une blessure temporaire et suppriment définitivement les organes concernés. Le traitement ne fait pas réapparaître les feuilles retirées ni les bouquets coupés. La perte de captation après effeuillage peut dépasser le bénéfice local de lumière.

### Ce que montrent les comparaisons

Ces valeurs sont des **indices de jeu**, dans des scénarios synthétiques à durée identique, et non des mesures de grammes ou de rendement agricole :

| Scénario | Résultat observé |
| --- | --- |
| Source gauche, témoin puis deux attaches | Masse florale simulée : 2,87744 → 3,63826. |
| Même source, autre orientation isolée | Masse florale : 2,87744 → 2. Le palissage ne garantit donc pas un gain. |
| Retrait de la feuille `1@3`, source gauche | 2,87744 → 2,87909 : gain très faible. |
| Même retrait, source droite | 2,88355 → 2,85039 : perte. |
| Aperçu de palissage, bourgeon 2D | Exposition 19 → 45 %, tandis que la captation totale passe de 0,79 à 0,70 unité. |
| Coupe haute sur l'axe fleuri testé | Un site retiré, deux petites inflorescences conservées sous la coupe. |
| Quatre coupes hautes tardives | 0,5376 unité florale conservée ; pas de perte totale fictive. |
| Quatre coupes basses tardives ou effeuillage total avant mise en fleur | Aucune masse florale finale dans les scénarios testés. |

Le script `scripts/audit-kq-four-light.mjs` produit les données complètes : 21 cycles comparés, ainsi que 960 transitions reproductibles avec la graine synthétique `20261218`, reprise exacte et contrôle du budget. Les résultats d'un geste dépendent de la géométrie, de la phase, des feuilles conservées et du moment choisi.

## Effets dans le jeu

### Persistance et temps

La conduite est disponible pour les cultures modernes en pièce, `rulesVersion: 3`, avec cycle daté et sans ancienne migration de cycle. Les campagnes, duels et anciennes récoltes conservent leurs contrats. Les commandes sont `orient`, `section`, `defoliate` et `thin`.

Le serveur reçoit une commande, la zone, le stade, la révision et le relevé attendus. Il ne reçoit pas une masse, un score ou une plante calculés par le navigateur. La nouvelle RPC ne peut qu'ajouter une entrée au journal de la culture du propriétaire. Elle vérifie la tête du journal et la date de modification sous verrou. Son exécution est réservée à `service_role`.

Le journal est limité à 32 gestes. Le rejeu suit 18 relevés de croissance puis 12 de floraison, répartis entre les dates biologiques du cycle. Il est borné à la récolte, même après une longue absence. L'ouverture de l'écran n'ajoute pas de relevé ; les délais de rendez-vous et les dates biologiques ne sont pas confondus. L'interface dispose d'une actualisation explicite, et le bac reprend les lectures autoritaires.

Les gestes de ce lot ne débitent ni euros, ni stock, ni temps salarié. Ce choix est affiché. Une éventuelle intégration du travail manuel/RH devra ajouter un contrat de coût transactionnel, sans le simuler uniquement dans l'interface.

### Récolte et qualité

À l'entrée en séchage, le serveur compare la plante conduite à un témoin de même durée et sous la même source gauche. Le journal neutre ne donne aucune prime d'adoption. La masse relative module le rendement, jusqu'à une perte totale si aucune fleur ne subsiste ; le gain positif est plafonné à 5 % et reste soumis au plafond de la pièce.

La structure florale et l'homogénéité peuvent modifier la qualité du jeu de −2 à +2 points. Cette contribution est séparée du facteur de masse pour éviter un double effet qualité → quantité. Les rapports de cannabinoïdes et de terpènes ne dépendent pas de cet ajustement. Les pertes de nutrition, incidents, matériel et séchage gardent leur comptabilité distincte, vérifiée notamment en combinaison avec une panne.

Une culture sans inflorescence est clôturée sans passage au séchoir ni création de carte Fleur. Le moteur réutilise techniquement `cultureDead` et une vitalité nulle pour ce résultat terminal ; le bilan nomme la **perte de récolte sans inflorescence**, sans affirmer une mort biologique instantanée due à la coupe.

Le reçu final est conservé et validé à la reprise. La version 1 du journal dépend du moteur et de ses coefficients : **ne pas changer ces règles sans nouvelle version et stratégie de reprise**, sinon le rejeu strict des reçus historiques ne serait plus valide.

## Interface et dessin

Dans la coupe du bac actif, « Conduire » ouvre les outils Palisser, Tailler, Effeuiller et Gourmands. Une liste d'organes complète la sélection tactile. L'aperçu indique les organes perdus, la variation lumineuse et la captation totale ; il attend une confirmation explicite. Une loupe permet d'inspecter l'attache et les bractées. Les tableaux détaillent les pointes et les bourgeons aux nœuds.

Les fleurs sont dessinées procéduralement à partir de groupes irréguliers de bractées, de petites feuilles et de stigmates par paire. La planche ImageGen guide la direction artistique et reste dans la documentation ; elle n'est pas chargée par le jeu. L'atlas 2D existant de 1 634 918 octets est réutilisé et chargé à l'ouverture de la coupe éligible ou de son dialogue, pas au montage de tous les bacs. Les découpes sont partagées entre les vues. Les teintes de carence restent cohérentes entre la coupe et le dialogue, sans modifier les compteurs du moteur.

Le sol, les habitants, la nutrition et la relecture des anciennes observations restent dans leurs composants existants. La canopée conduite est une vue actuelle dérivée du journal serveur ; elle n'est pas enregistrée comme un faux relevé historique du bac.

## Vérifications et limites

Les preuves détaillées et les empreintes des fichiers se trouvent dans `PLANTE-BOTANIQUE-VERIFICATIONS-2026-12-18.json`.

- Vérification intégrée finale : **219 tests réussis dans 11 fichiers**, dont les 31 tests du moteur ; aucun échec ni test ignoré. TypeScript passe sur le projet complet, ESLint passe sur les 25 fichiers de code sélectionnés, puis sur les quatre derniers fichiers d'interface après correction. Le contrôle des permissions passe sur 616 migrations.
- Scénarios du moteur : 960 transitions et 21 cycles comparés ; reprise des anciennes tailles récursives.
- Serveur : tests de journal, phases, limites, reprise hors ligne, récolte, profil de bac, panne et séchage. La route et la migration sont exécutées avec PGlite local ; le test de clôture utilise les fonctions SQL et le déclencheur du cycle extraits des migrations. Les services annexes sont simulés.
- Navigateur : vrais `KqLivingBedControls` et `KqBedEcosystem`, avec API HTTP locale qui exécute le traitement serveur des commandes en mémoire. Chromium 158, formats 320 × 640, 390 × 844, 844 × 390 et 1 250 × 940. Reprise, erreurs 503/409, clavier, tactile, focus et cohérence des pixels du bac sont vérifiés.
- Recettes complémentaires après retouche du dessin/cache : témoins 320 et 1 250 ; montage puis ouvertures successives donnent un nombre total de découpes d'atlas de 0, 4, 4, 4, 4. À 320, la canopée avant ouverture et après fermeture sans geste est identique ; après intervention et après reprise elle est également identique. Un aperçu périmé est refusé sans double geste. Un scénario de carence vérifie les deux vues sans modifier l'état.
- L'assemblage HTML autonome réussit (2 395 992 octets). Vite avertit de la taille du fichier autonome et d'une option obsolète ; les images embarquées expliquent l'essentiel de son poids. Le plafond mémoire V8 de 2 Go de la première tentative TypeScript a nécessité une relance avec 6 Go, réussie. Aucun build Next de production n'a été exécuté pour ce lot ; aucun test sur iPhone physique ou Safari n'est revendiqué. Aucun test n'utilise une sauvegarde réelle.

Cette version reste une simulation 2D paramétrée : structure de départ à quatre axes issue du dessin existant, éclairage gauche schématique dans la culture, ombres échantillonnées, dominance et blessures simplifiées, pas de spectre, de PPFD, de bilan physiologique complet ni de stocks nocturnes de sucres. Ce n'est pas une génération botanique propre à chaque variété depuis sa germination. Les ressources et incidents du bac influencent la récolte par leurs voies existantes ; ce lot ne prétend pas faire circuler chaque gramme de minéral dans chaque rameau. Les limites et la distinction entre faits et coefficients sont détaillées dans [les sources](PLANTE-BOTANIQUE-SOURCES-2026-12-18.md).

## Reprise par Léon

1. Récupérer la branche et comparer avec sa copie de travail actuelle ; préserver ses éventuelles modifications plus récentes. Lire ce bilan et le registre.
2. Vérifier localement `supabase/migrations/20261218110000_kq_plant_care.sql` et les migrations précédentes réellement manquantes dans son environnement. Celle-ci est nécessaire avant d'activer la route de conduite en production. Elle ne modifie aucun stock ni compte joueur existant.
3. Rejouer le parcours dans la pièce : ouvrir le bac, palisser, lire l'aperçu d'un bourgeon, confirmer, reprendre plus tard, comparer la floraison, tailler haut puis rouvrir le bac.
4. Tester sur Safari iPhone physique. La publication de cette branche n'est pas un déploiement ; sa configuration Vercel reste désactivée.

```sh
node scripts/bundle-kq-four-study.mjs
node scripts/audit-kq-four-light.mjs
CHROME_PATH=/chemin/vers/chromium node scripts/audit-kq-plant-care.mjs
CHROME_PATH=/chemin/vers/chromium node scripts/audit-kq-plant-care.mjs --witness
CHROME_PATH=/chemin/vers/chromium node scripts/audit-kq-plant-care.mjs --cache
CHROME_PATH=/chemin/vers/chromium node scripts/audit-kq-plant-care.mjs --foliage
node --max-old-space-size=6144 node_modules/typescript/bin/tsc --noEmit --pretty false
npm run check:supabase-grants
```

Le dossier [Spec Kit](../../specs/plante-botanique-2026-12-18/spec.md) relie chaque objectif aux preuves correspondantes.
