# Kanab Quest — feuillage, palissage, taille et lumière

## Résultat et périmètre

Cette passe améliore la plante 2D et relie ses interventions à la lumière dans la maquette autonome. Elle corrige aussi deux incohérences du composant de bac existant. Les trois intervenants ont été lancés explicitement sur `gpt-6.3-astra`, puis leur travail a été relu et intégré par la coordination.

Le travail prolonge la branche publique `astra/ecosysteme-bac-2026-12-18`, à partir de la tête publique `48cc74992e1a166ecc0a00d27cf0fc3c90271e77` et de l’arbre local identique. L’autorisation de Sylvain porte déjà sur la publication de cette branche. Aucune fusion dans `master`, migration de base ou mise en production n’appartient à ce lot.

**La conduite avec lumière et floraison reste dans la maquette indépendante.** Elle n’est pas branchée aux cultures, stocks, coûts, rendements ou sauvegardes serveur. La correction de lecture du feuillage concerne, elle, le chemin du bac existant.

### Publication vérifiée

Le [commit public du code](https://github.com/sylvaingonzalez1986-ship-it/site-web/commit/1b38ef090ad6c8609d97e8136b0e7c822f046530) est `1b38ef090ad6c8609d97e8136b0e7c822f046530`. Il correspond au commit local `1db11f0b8040303db48b1ab988d110ede20f85c9`, avec l’arbre identique `b835bcb08e4edefcd64929c6445c9f3a5d0a5d36`. Une récupération par Git public a confirmé cette égalité. Les identifiants de commit diffèrent parce que la connexion GitHub crée ses propres métadonnées de commit.

La tête de branche peut ensuite inclure le reçu de publication de cette documentation. `master` a été vérifiée inchangée à `ef9556cf314f79e5908cdf5e4e3fa33f66db9918`. Le déploiement automatique de la branche reste désactivé dans `vercel.json`.

## Qui avait réalisé la version précédente ?

L’archive de Léon contenait une première maquette. La passe du 17 décembre réalisée ici l’avait déjà reprise avec Astra 6.3 : tailles récursives, attaches stables, déplacements des descendants, reprise locale et protection des gestes pendant les transitions. Les preuves figurent dans [le bilan de cette passe](REPRISE-ASTRA-2026-12-17-CORRECTIONS.md) et dans [son plan](../../specs/reprise-astra-2026-12-17/plan.md).

Le nom d’auteur Git et la configuration du projet ne prouvent pas quel modèle a exécuté chaque changement initial chez Léon. Ce lot ne lui attribue donc pas de modèle non vérifié. Son accès à Astra 6.3 n’est pas nécessaire pour récupérer et essayer le code terminé.

## Constats de l’audit

| Constat reproduit | Conséquence | Correction ou traitement |
|---|---|---|
| La maquette à quatre tiges n’avait pas d’effeuillage individuel. | Impossible de choisir une feuille et de conserver ce retrait. | 19 feuilles identifiées dans la pose initiale, puis identités propres sur les repousses. |
| Des poignées voisines se rapprochaient fortement à 320 px. | Un toucher pouvait sélectionner la mauvaise cible. | Marqueurs distincts, sélection visible et choix explicite des cibles proches, avec listes et commandes clavier. |
| Une intervention confirmée n’avait pas d’annulation. | Une erreur imposait de recommencer l’essai. | Annuler/rétablir, jusqu’à 32 actions dans la session. |
| Le lecteur de sauvegarde acceptait certaines chronologies impossibles. | Une repousse pouvait être plus avancée que ne le permettait la coupe mère. | Validation des ascendances et des compteurs, en conservant les anciens états valides et les âges plafonnés. |
| Carence confirmée et absorption limitée pouvaient se masquer. | Le feuillage redevenait neutre alors que le serveur conservait la carence. | La carence active reste visible ; le libellé indique aussi le frein d’absorption. |
| L’essai de conduite `?v2` refusait un sixième retrait mais affichait un succès. | L’annonce et l’état réel divergeaient. | Cibles retirées au plafond, limite annoncée et absence de faux succès. |
| L’ancienne démonstration lumineuse suivait une feuille prédéfinie ; l’autre utilisait un éclairage binaire sans coût de perte foliaire. | Pas de lien complet entre gestes, captation et fleurs ; tout retirer pouvait être avantageux. | Nouveau calcul géométrique de lumière, captation des feuilles conservées et capacité partagée. |
| Une première variante du nouveau calcul modifiait seulement l’intensité gauche/droite. | Changer la source ne déplaçait pas réellement les ombres. | La direction des cinq échantillons change désormais avec la source ; témoins d’occlusion vérifiés au même point. |

## Ce qui change pour le joueur

### Choisir précisément son geste

Les outils **Tailler**, **Effeuiller** et **Palisser** sont distincts. La coupe annonce le sommet et les feuilles qui seront retirés ; un sommet fleuri est signalé. L’effeuillage enlève uniquement la feuille choisie. Les trois grandes feuilles du tronc sont également accessibles. Les petits bouquets terminaux restent solidaires des pointes : ils ne sont pas de nouvelles feuilles individuelles.

Le palissage conserve l’attache et déplace les descendants du rameau. Le curseur constitue une alternative au glissement. La sélection suit les mêmes coordonnées que le dessin. Les gestes sont suspendus pendant l’interpolation, et un glissement annulé ne change pas la plante.

Les retraits et orientations restent enregistrés après un relevé ou un rechargement. L’historique d’annulation est limité à la session ; l’état courant, lui, est conservé localement. Un message signale un stockage indisponible ou une reprise invalide.

### Relier les gestes à la lumière

La lumière vient du haut, de gauche, de droite ou peut être éteinte. Les ombres sont calculées à partir des silhouettes conservées, transformées par le palissage. La carte et le tableau par pointe utilisent les valeurs du même moteur.

| Geste | Effet immédiat | Aux relevés suivants |
|---|---|---|
| Déplacer un rameau | Change les positions et les zones éclairées ou ombragées. | Modifie la vitesse des sites concernés. |
| Retirer une feuille | Peut dégager un site et diminue la surface de captation. | Le gain local est confronté à la capacité foliaire restante. |
| Sectionner une tige | Retire le sommet, les feuilles concernées et ses fleurs éventuelles. | Les nouveaux départs progressent séparément selon leur lumière. |
| Changer la source | Recalcule l’exposition et les ombres. | Influence uniquement les progrès futurs. |
| Activer la floraison | Change la phase de l’essai. | Les pointes matures conservées développent leurs inflorescences. |

L’ombre ne vaut pas systématiquement zéro : une part de lumière diffuse subsiste. Le mode éteint n’ajoute aucune progression. Retirer toutes les feuilles arrête la capacité de croissance et de développement floral de cette maquette. Multiplier les pointes ne permet pas de dépenser plus que la capacité partagée.

### Voir les fleurs se développer

La floraison est une phase explicite, distincte de la croissance végétative. Les inflorescences se dessinent progressivement sur les pointes conservées. Les sites éclairés et ombragés peuvent donc présenter des développements différents après le même nombre de relevés. Une coupe de sommet retire son développement floral ; celui-ci ne se reporte pas automatiquement sur ses nouveaux départs.

Les pourcentages décrivent la progression de l’essai. Une valeur inférieure au seuil complet ne s’affiche pas à 100 % par simple arrondi. Aucun gramme de récolte ou résultat de qualité n’est calculé.

## Règles documentées du modèle

Toutes les valeurs suivantes sont des **coefficients de jeu**, choisis pour le prototype :

- 5 directions échantillonnées autour de l’axe de la source ; décalage central gauche/droite de ±0,62 dans les coordonnées du dessin.
- Silhouettes projetées dans des bandes de 2 unités graphiques ; un repère par feuille sert à estimer son exposition. La surface est celle du masque, rapportée à la grande feuille gauche initiale.
- Part diffuse de 25 % du champ local lorsqu’aucun rayon direct n’atteint le repère. Les sources latérales ont aussi une atténuation spatiale propre à cette scène.
- Captation = somme des surfaces conservées pondérées par leur exposition. Ce sont des unités d’illustration, pas des photons, du carbone ou des grammes.
- Capacité commune par relevé = `12 × captation`. Le facteur par site est borné par `min(1, captation / 0,8, capacité / nombre de sites actifs)`.
- Progression d’un rameau = lumière locale × facteur, plafonnée à 7 unités. En phase florale, une pointe arrivée à ce seuil ajoute au plus le quart de ce gain à son indice floral, plafonné à 1.
- L’addition des gains de pousse et de quatre fois les gains floraux ne dépasse pas le budget commun. Une coupe fige la longueur du parent ; les deux descendants ont leur progression propre.
- La sécurité de la reprise est bornée à 512 coupes au total, sans plafond séparé de profondeur. Cela ne promet pas la lisibilité de milliers d’organes sur un téléphone.

Les [sources primaires et limites de transposition](PLANTE-LUMIERE-SOURCES-2026-12-18.md) expliquent pourquoi la lumière locale, la captation du feuillage et la réponse de toute la plante sont séparées. Aucun coefficient publié dans ces recherches n’a été importé.

## Vérifications

Les tests d’intégration ciblés passent : **56 tests dans 9 fichiers**, couvrant modèle, coupe, reprise, conduite, feuillage, canopée et rendu du bac. Le contrôle ESLint des huit fichiers TypeScript modifiés se termine sans erreur ni avertissement.

La recette indépendante fournit [ses résultats chiffrés](PLANTE-LUMIERE-SCENARIOS-2026-12-18.json) et se rejoue avec `node scripts/audit-kq-four-light.mjs`. Elle comprend les témoins lumière éteinte, ombre, palissage, effeuillage, floraison, reprise et partage de capacité, ainsi que 960 transitions à graine fixée. Les 271 avances de cette séquence respectent le budget de progression.

Exemples dans les unités fictives du modèle :

- Un même rameau parti de 1,50 atteint 2,50 sous lumière centrale et 1,76425 sous lumière droite au relevé suivant, dans le témoin retenu.
- Une suppression ciblée débloque deux puis quatre rayons sur cinq depuis la gauche ; depuis la droite, les cinq rayons étaient déjà libres. La même suppression n’est donc pas avantageuse dans les deux orientations.
- Après deux relevés centrés, un passage dans le noir puis deux relevés à gauche, les quatre indices floraux sont affichés à 99 %, 95 %, 70 % et 52 %. Rechargement, annulation et rétablissement conservent les valeurs correspondantes.
- Sans aucune feuille, la captation et le gain valent zéro dans l’essai.

Le contrôle TypeScript du projet complet passe. Le bundle HTML autonome se construit, et ESLint passe aussi sur les trois scripts modifiés. Le build Next complet n’a pas été relancé pour ce lot : les changements concernent la maquette autonome et les composants couverts par la compilation TypeScript et les parcours du bac.

La recette Chromium 158 passe en émulation tactile **320 × 640, 390 × 844 et 844 × 390**, ainsi qu’en vue bureau **1 250 × 940**. Elle vérifie trois générations, les gestes annulés, les cibles proches, l’effeuillage, le palissage clavier/tactile, l’obscurité, la floraison différenciée et la reprise. Le prototype autonome n’émet aucune requête HTTP. Avec mouvement réduit à 390 px, l’empreinte du canevas en pleine floraison est identique après rechargement. Le contrôle distinct du composant de bac à 320 px confirme les deux correctifs de diagnostic et de limite de retrait.

Les détails sont consignés dans [le fichier de vérifications](PLANTE-CONDUITE-VERIFICATIONS-2026-12-18.json). Les captures internes servent à la revue visuelle ; elles ne constituent pas une validation par un joueur ou sur iPhone physique.

## Essayer et reprendre avec Léon

Depuis la racine du dépôt :

```bash
node scripts/bundle-kq-four-study.mjs
# Ouvrir output/kq-four-study/index.html dans un navigateur
CHROME_PATH=/chemin/vers/chromium node scripts/audit-kq-four-study.mjs
node scripts/audit-kq-four-light.mjs
node node_modules/vitest/vitest.mjs run --maxWorkers=2 src/components/placard/kq-four-study.test.ts src/components/placard/kq-bed-training.test.ts src/lib/kq-bed-foliage.test.ts
```

Essai conseillé : ouvrir **4 tiges**, choisir une feuille, comparer l’exposition annoncée puis retirer et annuler. Palisser une tige et changer le côté de la lumière. Activer la floraison puis avancer plusieurs relevés. Éteindre la lumière, avancer et vérifier l’absence de progrès ; recharger pour retrouver le même état.

Léon doit récupérer cette branche en préservant ses éventuels changements locaux plus récents. La présente maquette et les anciens essais de conduite ne doivent pas être activés dans les parties par simple ajout d’un drapeau. Une intégration au jeu exige un contrat serveur distinct : phase réelle du cycle, ressources, coût des gestes, reprise temporelle, identité des organes et sauvegarde des interventions.

## Limites conservées

Le calcul reste une approximation 2D, avec lumière estimée aux repères et surfaces de masques. La photo ne décrit pas une canopée 3D. Les faisceaux dessinés indiquent la direction générale, pas chaque trajet de photon. Un léger raccord de texture peut subsister sur le tronc entièrement effeuillé.

La phase de floraison est manuelle dans l’essai ; elle ne simule pas la photopériode. Pas de respiration, de réserve carbonée de la plante ni de couplage aux stocks N/P/K/Mg du bac dans cette maquette. Les coefficients ne prédisent ni une culture réelle ni sa récolte. La recette Safari sur iPhone physique et un essai humain de compréhension restent à faire.
