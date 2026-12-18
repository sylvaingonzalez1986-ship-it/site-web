# Plan d'exécution

## Base et outils

Archive privée extraite dans un checkout de travail sans historique Git. Manifestes SHA-256 conservés pour produire un correctif vérifiable contre le commit transmis. Dépendances du fichier verrouillé installées avec Node 24, sans changer les versions du projet.

## Répartition

- Agent `astra63_plant_continuity`, modèle demandé `gpt-6.3-astra` : maquette `scripts/fixtures/kq-four-study`, bundle, audit et helpers de coupe dédiés. Continuité et récursion dans le prototype isolé.
- Agent `astra63_3d_finish`, même modèle : renderers 3D existants, en priorité terrain, mer et surfaces du Quartier. Préserver navigation, identités et bac 2D.
- Agent `astra63_bed_state`, même modèle : composants du bac et fonctions pures `src/lib/kq-bed-*`, hors serveur et hors helpers de coupe réservés.
- Coordination : environnement de recette, revue croisée, documents de suivi, compilation et paquet privé. Aucun agent ne publie.

## Validation

Capturer l'état initial, exécuter les tests correspondant aux risques modifiés, puis comparer les parcours à 320 et 390 px en portrait et en paysage. Compiler les aperçus optimisés et vérifier les types. Tester la reprise de contexte ou de scène si le code correspondant change. Les preuves doivent indiquer navigateur, dimensions et limites de mesure.

## Livraison

Fournir le correctif de source, le manifeste de compatibilité, les commandes de reproduction, les captures utiles et le point de reprise. Le projet de base volumineux reste dans ses deux archives privées ; le correctif évite de retransférer les ressources inchangées.
