# Plan de réalisation

## Propriétaires des fichiers

- `astra63_interieurs_vivants` : `world/building-isometric-renderer.ts`, `interior-art.ts`, `building-room-lighting.ts`, `BuildingRoom.tsx`, `KqCompetitionHall.tsx`, modules et tests d'activité spécifiques. Banque, personnel, marché, missions, jury, boutique, séchoir, stockage et hall de l'arène.
- `astra63_ateliers_vivants` : `KqGrowRoomRenderer.ts`, `KqGrowRoomGeometry.ts`, `KqTrimRoomRenderer.ts`, `KqTrimRoomArt.ts`, `KqTrimWorld.tsx`, `KqCareShelfScene.ts` et modules/tests dédiés. Entrepôt, culture et atelier.
- `astra63_bibliotheque_vivante` : `world/quizzshow-renderer.ts`, `quizzshow-set.ts`, wrapper direct si nécessaire, modules/tests d'activité dédiés. Bibliothèque et contrôle de la matrice des destinations.
- Coordination : audit de l'extérieur, relecture croisée, arbitrages entre fichiers partagés, dossier Spec Kit, bilan, checkpoint et publication.

## Méthode

1. Confronter l'inventaire de refonte et les rapports antérieurs au code actuel. Relever les défauts et préserver les finitions déjà vérifiées.
2. Identifier les gestes disponibles et les états autoritatifs. Réutiliser les objets et personnages existants ; un visiteur décoratif n'est pas un salarié du joueur.
3. Ajouter des séquences courtes et des repos avec un temps d'animation suspendable, des pivots plausibles et une reprise maîtrisée.
4. Vérifier les vrais composants avec les fixtures et données fictives existantes. Comparer les compteurs avant/après et examiner visuellement les mouvements.
5. Relire les changements, vérifier les états inactifs, la pause, la reprise, les interactions et le repli WebGL. Effectuer les contrôles d'intégration utiles.
6. Documenter les résultats et limites, publier sur la branche déjà autorisée après contrôle de la tête distante, puis vérifier l'identité de son arbre avec les fichiers testés.

## Preuves

Journaux et captures internes : `/workspace/scratch/6f3f465ad1dd/verification-3d-2026-12-18/`, avec dossiers `interieurs`, `ateliers`, `bibliotheque`, `village` et `integration`. Les captures de travail restent internes. Les fichiers Git sont conservés dans le dépôt ; tout livrable autonome destiné à Sylvain est aussi conservé dans sa Bibliothèque.
