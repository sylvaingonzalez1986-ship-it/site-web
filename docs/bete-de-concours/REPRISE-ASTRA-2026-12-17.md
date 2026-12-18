# Kanab Quest : reprise du 17 décembre 2026

Branche de travail et d’archivage, **pas une version à déployer**. Base de départ :
`ef9556c`. Les deux lignées locales sont préservées séparément. Cette branche est un
instantané commun, basé sur `master` sans le modifier :
`9a9a394` (bac et geste 2D) et `2292f95` (refonte graphique 3D).

## Contenu

- **Bac 2D :** socle privé des indicateurs, apports, faune, sols, observations et actions. La feuille et les racines restent en 2D. Le prototype de conduite sépare taille entre étages et effeuillage à la barre horizontale ; les anciens essais refusés restent dans l’historique, pas dans le parcours de référence.
- **Maquette dédiée :** quatre tiges à deux niveaux d’attache, quatre poses illustrées, retaille d’une tige d’origine et repousse dans le même style. Sept relevés ; palissage indépendant des deux rameaux issus de la retaille. Atlas et sources dans `scripts/fixtures/kq-four-study/`. La maquette ne modifie aucun état du jeu et n’est pas branchée à la production.
- **Témoin de persistance :** identité propriétaire / zone / cycle, reprise après relecture du fichier local, isolation et rejeu sans double débit fictif. Aucun branchement serveur de ces gestes.
- **Scènes 3D existantes :** matières et façades du Quartier, salles, séchoir, stockage, atelier et Arène ; repli et reprise après perte WebGL. [Inventaire et limites](refonte-3d/INVENTAIRE.md), [lot 2](refonte-3d/LOT-2.md) et [protocole iPhone](refonte-3d/RECETTE-IPHONE.md). Ne pas convertir le bac 2D en 3D.

## À vérifier avant toute intégration

1. Rejouer la maquette sur iPhone réel : qualité de la repousse après une retaille, lisibilité des deux attaches, déplacement des rameaux et retour dans la coupe. Le geste s’arrête à cette génération ; ne pas annoncer une taille récursive.
2. Traiter séparément la persistance serveur, avec un test transactionnel isolé : conservation après changement de stade, pas de fuite entre cycles, pas de double effet au rejeu. N’appliquer ni migrations ni écritures à un environnement réel depuis cette branche.
3. Rejouer l’Entrepôt par l’entrée réelle du Quartier, la rotation Bibliothèque et le Créateur. Le build optimisé du lot 3 avait été interrompu ; poids, fluidité optimisée et Safari physique ne sont pas validés. Les captures précédentes sont des preuves locales, pas des captures de production.
4. Le lancement d’Astra 6.3 dans le lanceur cloud habituel reste bloqué. Diagnostic transmis à l’assistance ; aucun correctif confirmé. Ne pas substituer d’autre modèle ou de clé API.

## Commandes de reprise

```sh
npx vitest run src/components/placard/kq-bed-cut-graph.test.ts src/components/placard/kq-bed-cut-specimen.test.ts src/components/placard/kq-bed-cut-save-trial.test.ts src/components/placard/world/village-lantern.test.ts
node scripts/bundle-kq-four-study.mjs
CHROME_PATH=/chemin/vers/chromium node scripts/audit-kq-four-study.mjs
npm run check:supabase-grants
```

Le dernier script de recette vérifie 320 × 640, 390 × 844 et 844 × 390
en Chromium tactile émulé. Les ressources et références nécessaires
sont suivies ; les sorties locales, comptes, sauvegardes, fichiers de connexion,
candidats du Site privé et scripts temporaires non suivis restent hors de Git.

Le push de la branche de reprise n’est pas un déploiement :
`vercel.json` désactive explicitement les déploiements Git de cette branche.

Contrôles rejoués sur la branche assemblée : 15 tests ciblés, parcours tactile
Chromium aux trois formats ci-dessus, et vérification des décisions d’accès sur
611 migrations. Aucune migration appliquée et aucun déploiement testé ou lancé.
