# Kanab Quest — bilan des corrections Astra du 17 décembre 2026

## Résultat livré

La copie privée reçue a été améliorée sur trois chantiers : la continuité de la plante 2D, la fiabilité des observations du bac et la finition du Quartier 3D. Les trois lots ont été réalisés par des agents lancés explicitement avec `gpt-6.3-astra`, avec une revue croisée et une intégration finale. L'installation Codex de Léon n'a pas été modifiée par ce travail.

Le bac, la plante, les racines et la faune restent en **2D**. Le nouveau moteur de taille reste dans la **maquette isolée** prévue par la note de reprise. Les correctifs du bac et du Quartier portent sur leurs composants existants. Aucun push, déploiement, accès aux données de production ou changement de schéma n'a été effectué.

Le paquet de correction contient les sources modifiées, un patch Git, un manifeste des empreintes, le prototype HTML autonome, les captures et les journaux disponibles. Il s'applique à la base locale `3fe18569eea0bb8bc97818ce341f6760fd8dd145`, sur la branche de reprise privée. Le commit désigne la base annoncée dans l'archive, qui ne contenait pas d'historique Git.

## 1. Continuité et retaille de la plante 2D

Chaque rameau possède désormais une identité qui dépend de son ascendance et de son côté gauche ou droit. Son point d'attache est calculé dans le repère du parent. Une coupe fixe sa longueur à l'instant de l'intervention ; sa voisine peut continuer à s'allonger. Les nouvelles pousses peuvent à leur tour être retaillées, puis produire leurs propres rameaux. La même règle s'applique à chaque génération, à partir du quatrième relevé.

Le palissage d'une branche déplace sa descendance autour de la même attache. Il conserve les autres axes et les orientations déjà enregistrées. Le geste tactile peut être annulé, et une liste accompagnée d'un curseur permet de régler l'orientation au clavier. Cette alternative reste utile quand beaucoup de repères se superposent.

Le prototype conserve l'atlas d'origine. Les trois premières poses permettent de revoir les étapes initiales. Le retour à « Quatre tiges » retrouve les interventions enregistrées. Le rechargement du navigateur restaure cet état local après validation de ses données ; des données corrompues ramènent à un état initial exploitable.

La revue croisée a décelé un décalage entre les cibles tactiles et le dessin pendant les 450 ms d'interpolation suivant un relevé. Les gestes de coupe et de palissage sont maintenant suspendus pendant cette transition, avec un état de commande explicite. Un toucher commencé trop tôt reste sans effet même s'il se termine après. Le mode de mouvement réduit rend les commandes disponibles immédiatement.

**Vérifications :** 18 tests ciblés, dont une chaîne de 24 générations dans le modèle ; parcours navigateur de trois générations aux formats 320 × 640, 390 × 844 et 844 × 390. Les parcours vérifient les poses, la coupe, le palissage tactile et au clavier, l'annulation, la caméra stable au moment de la coupe, le rechargement, la remise à zéro et le toucher pendant la transition. Aucune requête HTTP du prototype autonome n'est nécessaire.

**Limite de portée :** la maquette commence juste après la coupe d'apex, conformément aux poses reçues. Sa persistance reste locale au navigateur. Elle n'est pas branchée aux cycles, aux achats ou aux sauvegardes serveur du jeu. Vingt-quatre générations constituent une vérification logique, pas une promesse de lisibilité d'une plante très dense sur un téléphone.

### Essai rapide

1. Ouvrir le fichier HTML autonome dans un navigateur capable d'exécuter son JavaScript.
2. Choisir « Quatre tiges », puis « Tailler une tige », sélectionner un repère et confirmer.
3. Avancer de quatre relevés, puis retailler une des nouvelles pousses.
4. Choisir « Palisser », déplacer une extrémité et observer la branche voisine.
5. Recharger la page : les interventions doivent être retrouvées. « Recommencer » efface uniquement cet essai local.

Un aperçu de fichier dans une application mobile peut ne pas exécuter le JavaScript. Pour une recette Safari réelle, Léon peut servir ce HTML depuis un aperçu local privé accessible à l'iPhone.

## 2. Observations du bac 2D

Trois défauts ont été reproduits puis corrigés.

| Situation | Comportement initial reproduit | Comportement corrigé |
|---|---|---|
| Retour après cinq minutes de veille, avec seulement 400 ms d'avancée de `performance.now()` | La lecture attendue n'était pas déclenchée | L'horloge civile complète l'horloge monotone uniquement au retour ; une nouvelle lecture est déclenchée |
| Groupe d'animaux encore en attente d'observation | Le journal pouvait afficher une fausse diminution, par exemple 2 → 0 collemboles | Les effectifs inconnus restent distincts des zéros réellement observés |
| Nouveau relevé après avoir ouvert un ancien trajet nutritif | Une sélection devenue invisible empêchait les animations suivantes | Seule la sélection correspondant au couple de relevés courant bloque le lancement automatique |

Les parcours vérifient aussi la conservation de la comparaison d'eau, une animation de transfert de nutriment depuis le paillage et la reprise après veille. Ils utilisent des relevés fictifs et ne changent aucun coefficient de simulation. Le mécanisme évite les lectures simultanées dans une instance active ; il n'est pas un verrou entre plusieurs onglets ou entre deux instances successives.

**Vérifications :** 40 tests ciblés ; parcours sur Chromium 159 aux trois formats de la maquette, sans requête POST. Les journaux avant et après correction sont fournis. Deux diagnostics ESLint `react-hooks/purity` concernant des appels d'horloge déjà présents dans `KqBedEcosystem.tsx` restent identiques à ceux de l'archive initiale.

## 3. Finition du Quartier 3D

La passe supplémentaire améliore les berges en granit, les deux embouchures, l'écume, les nuances de l'eau, les feuillages, les herbes et le raccord des arbres au sol. Elle réutilise les lots graphiques déjà présents dans l'archive : les nouveaux détails de cette passe sont produits dans le code, sans nouveau modèle 3D lourd ni nouvelle texture image à télécharger.

Les coordonnées et les obstacles de navigation gardent la même empreinte. Les coupes, nuances et normales des feuillages ont été travaillées pour mieux prendre la lumière. Une partie des petites géométries a été simplifiée, ce qui compense les détails ajoutés aux rives.

| Mesure | Source reçue | Version corrigée | Évolution |
|---|---:|---:|---:|
| Triangles du terrain complet, toutes couches incluses | 153 012 | 123 900 | −19,0 % |
| Attributs géométriques CPU du terrain, hors indices | 17 327 520 octets | 14 272 128 octets | −17,6 % |
| Triangles de la vue de jeu à 1 080 × 680 | 519 176 | 496 304 | −4,4 % |
| Appels de rendu de cette vue | 243 | 243 | Stable |
| Triangles de la vue à 390 × 844 | 496 360 | 473 488 | −4,6 % |
| Appels de rendu de cette vue | 214 | 214 | Stable |

Le total du terrain complet et le nombre de triangles effectivement dessinés ne décrivent pas le même périmètre : la vue de jeu contient aussi les bâtiments, personnages et autres éléments visibles. Les octets d'attributs ne correspondent ni au poids du téléchargement ni à toute la mémoire GPU.

**Vérifications :** 56 tests dans neuf suites, ESLint ciblé sans erreur, captures avant et après avec même caméra et même état. Chromium 159 utilise SwiftShader, DPR 1 et le mouvement réduit pour ces comparaisons. Elles n'établissent aucun gain de FPS sur un appareil physique. Les avertissements de fixture `onNavigate` et de dépréciation `THREE.Clock` étaient présents avant la correction.

## 4. Entrepôt et intégration

La recette de navigation attendait encore une ancienne adresse et remplaçait l'Entrepôt par un texte fixe. Ses deux scripts suivent maintenant la route courante et utilisent le véritable composant Entrepôt avec un plan fictif.

Les scénarios 1 440 × 900 et 320 × 710 vérifient l'ouverture de l'Entrepôt réel, la présence du canevas WebGL, le retour au Quartier, la position du personnage et la conservation du canevas du village. Le Marché utilisé pendant l'aller-retour reste simulé. Le rapport final contient deux réussites, zéro erreur JavaScript, 50 requêtes GET locales et aucune écriture. À 320 px, cette recette utilise souris et clavier ; elle ne constitue pas un essai tactile.

La génération des types Next et le contrôle TypeScript complet du projet réussissent. Une annotation de type a été précisée dans un test préexistant de la plante ; ses assertions sont inchangées.

**Compilation optimisée vérifiée avec Webpack, en mode `compile` :** la commande ci-dessous se termine avec le code 0, après compilation, collecte des données de routes et des traces. La phase de compilation a pris 2,9 minutes dans cet environnement.

```bash
NEXT_TELEMETRY_DISABLED=1 SENTRY_AUTH_TOKEN= SENTRY_ORG= SENTRY_PROJECT= NODE_OPTIONS=--max-old-space-size=4096 node node_modules/next/dist/bin/next build --webpack --experimental-build-mode=compile
```

Ce mode ne finalise pas la génération des pages : Next demande ensuite le mode `generate` ou `generate-env`. La configuration du projet et son compilateur par défaut n'ont pas été changés. Les tentatives avec Turbopack ont été arrêtées par l'environnement avec le code 137, sans diagnostic de compilation exploitable ; leur cause exacte n'a pas été établie. Le build normal de production reste donc à exécuter dans l'environnement de développement de Léon avant toute publication.

## 5. Reproduire les contrôles

Environnement de réalisation : Node 24.24.0, dépendances du verrou existant, Next 16.4.6, Vitest 4.1.12, Chromium 159.0.8154.112. Aucun changement de version de dépendance.

```bash
node scripts/bundle-kq-four-study.mjs
node_modules/.bin/vitest run src/components/placard/kq-four-study.test.ts src/components/placard/kq-bed-cut-graph.test.ts src/components/placard/kq-bed-cut-specimen.test.ts src/components/placard/kq-bed-cut-save-trial.test.ts
node_modules/.bin/vitest run src/lib/kq-bed-{observed-population,passive-refresh,timeline-reading,nutrient-route,observation-clock,fauna-overview}.test.ts src/components/placard/kq-bed-ecosystem-render.test.ts
node_modules/.bin/vitest run src/components/placard/world/village-{terrain,life,marine,calendar,lantern,animals,korrigans,sheep,npc-routine}.test.ts --maxWorkers=2

CHROME_PATH=/chemin/vers/chromium node scripts/audit-kq-four-study.mjs
CHROME_PATH=/chemin/vers/chromium KQ_TEST_PASSIVE_ONLY=1 node scripts/audit-kq-active-bed-worms.mjs
CHROME_PATH=/chemin/vers/chromium node scripts/audit-placard-navigation.mjs --warehouse-player

node node_modules/next/dist/bin/next typegen
node --max-old-space-size=4096 node_modules/typescript/bin/tsc --noEmit --pretty false
```

La syntaxe entre accolades des commandes Vitest est celle de Bash ; dans un autre terminal, énumérer les fichiers. Les recettes navigateur interceptent les services avec des données fictives. Elles ne demandent pas d'identifiants de production.

## 6. Application privée et suite

Le `COMMENCER-ICI.md` à la racine du paquet explique comment vérifier le manifeste puis appliquer `Correctifs-Astra.patch`. Les fichiers complets sous `sources/` servent à la revue ou à une intégration manuelle. Le patch a été contrôlé contre les contenus initiaux extraits de l'archive, puis son résultat comparé aux empreintes finales.

Si Léon a continué à modifier les mêmes fichiers depuis l'export, il doit intégrer les différences dans sa copie de travail préservée. Le contrôle doit signaler ces écarts ; il ne faut pas écraser automatiquement un fichier divergent. Le paquet n'effectue aucune publication et ne contient pas les dépendances ni les secrets de connexion.

Avant une publication de l'ensemble des lots transmis, les vérifications restantes sont la recette sur Safari iPhone physique, la persistance serveur de la maquette si son intégration est validée, la rotation de la Bibliothèque, le Créateur et un build de production complet dans l'environnement de développement de Léon. Les scènes intérieures, le séchoir, le stockage, l'atelier et l'Arène sont présents dans le travail initial ; cette passe n'est pas une nouvelle validation exhaustive de chacun de leurs parcours.

## Provenance

- Deux segments privés `.zip.001` et `.zip.002`, réunis en une archive de 874 862 841 octets.
- SHA-256 de l'archive initiale : `63b160cf8f9e1e43b3c2ed3e90a34a73553c86718b983cfaef6cf7f95827a247`.
- Base indiquée dans les notes : `3fe18569eea0bb8bc97818ce341f6760fd8dd145`.
- SHA-256 du HTML autonome final : `cbdfbd1cba68038a6a72bf1c3ab0ec7c230028cbf3cd07e6db2bd632bc393a30`.
- Le manifeste du paquet fournit les empreintes avant et après de chaque fichier source livré.
