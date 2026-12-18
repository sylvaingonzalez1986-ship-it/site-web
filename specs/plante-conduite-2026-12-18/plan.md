# Plan de réalisation

## Propriétaires des fichiers

- `astra63_plante_modele` : `src/components/placard/kq-four-study.ts`, son test et modules purs dédiés si nécessaire. Identité des feuilles, impact des sections, historique, validation et compatibilité de reprise ; exposition, captation foliaire et progression lumineuse.
- `astra63_plante_ux` : `scripts/fixtures/kq-four-study/{study.js,study.css,index.html}` et `scripts/audit-kq-four-study.mjs`. Composition de l’illustration, outils, feedback, clavier/tactile et recette navigateur.
- `astra63_feuillage_audit` : audit du chemin de jeu réel et revue indépendante ; droits d’écriture attribués explicitement après diagnostic pour éviter les conflits.
- Coordination : ce dossier, bilan, point d’entrée et checkpoint, intégration, preuves et publication de branche.

## Méthode

1. Partir de la révision actuelle et de l’historique de reprise. Reproduire les problèmes sur les composants existants avec des données fictives.
2. Convenir du contrat entre modèle pur et prototype. Conserver les identifiants de branche et les poses déjà validés. Migrer les sauvegardes locales antérieures avec un format explicite.
3. Rendre les feuilles indépendantes à partir des illustrations existantes, puis ajouter sélection, prévisualisation, gestes et historique. Vérifier les découpes sur captures avant/après.
4. Examiner séparément le feuillage du bac joué et sa relation avec les commandes réellement disponibles. Ne pas présenter un changement de maquette comme intégré au serveur.
5. Suite à la précision de Sylvain, relier la géométrie à une lumière orientable, à la progression par rameau et à une phase florale explicite. Refaire les témoins avec mêmes temps et interventions ; vérifier le compromis entre dégager les sites et conserver les feuilles.
6. Relire les changements, exécuter les suites affectées, le lint ciblé, le contrôle TypeScript et les parcours navigateur utiles. Ne relancer des contrôles larges que pour un risque concret.
7. Livrer sources, bilan et démonstration autonome ; actualiser la branche publique déjà autorisée après vérification de sa tête distante. Aucun déploiement.

## Preuves

Les journaux et captures internes sont sous `/workspace/scratch/6f3f465ad1dd/verification-plante-2026-12-18/`. Les constats reproductibles et résultats finaux sont synthétisés dans le dépôt. La démonstration autonome destinée à Sylvain est aussi conservée dans sa Bibliothèque. Chromium local fournit l’émulation ; un essai Safari sur iPhone physique et un test humain de compréhension restent distincts.
