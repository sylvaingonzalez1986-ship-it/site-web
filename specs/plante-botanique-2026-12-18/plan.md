# Plan d'intégration

## Responsabilités

- Coordination : recherche primaire/vidéos, référence ImageGen, spécification, revue causale et sécurité, vérifications d'intégration, documentation et Git.
- `astra63_architecture_audit` (`gpt-6.3-astra`) : moteur pur `kq-four-study.ts`, module de développement partagé si nécessaire, tests du graphe et des flux.
- `astra63_production_audit` (`gpt-6.3-astra`) : adaptateur temporel/journal de conduite, route et backend, RPC dédiée et tests locaux, profil de bac, reçu de récolte, seules fonctions de bulletin dans `KanabQuestDicePrototype.tsx`.
- `astra63_plante_interface` (`gpt-6.3-astra`) : rendu/commandes maquette, composant de conduite jouable, intégration dans `KqLivingBedControls`/`KqBedEcosystem`, recette navigateur.

## Ordre et contrats

1. Relever les chemins d'exécution réellement consommés et conserver les anciens essais.
2. Définir les identités de nœuds, bourgeons, rameaux, feuilles et inflorescences dans le moteur pur. Préserver la lecture des sauvegardes locales valides.
3. Établir le journal de commandes serveur et l'horloge de croissance/floraison. Séparer projection sans effet de bord, commande validée et reçu final de production.
4. Réutiliser ce moteur pour la scène et l'aperçu. Le serveur ne reçoit pas de score, de géométrie ou de récolte calculée par le client.
5. Vérifier témoins, composition temporelle, perte irréversible d'organes, budget, idempotence, conflits et permissions avec données fictives.
6. Vérifier le parcours joué, la reprise et le rendu sur Chromium tactile/clavier. Documenter l'absence de test Safari physique.
7. TypeScript projet, lint ciblé, tests pertinents, vérification des grants si migration, manifeste des sources ; commit et publication sur branche avec contrôle de tête, sans déploiement.

## Recherche et direction visuelle

La structure suit les distinctions issues de Spitzer-Rimon et al. (2019), les expériences de signalisation par photoassimilats de Mason et al. (2014, pois, transposition limitée), et les résultats situés d'architecture/lumière/qualité. Les vidéos servent à repérer les organes et les mouvements ; ne pas prétendre avoir visionné un flux inaccessible. ImageGen produit une référence artistique de bractées, stigmates et rameaux. Le moteur et les règles, et non l'image, constituent la preuve structurale.

## Risques à résoudre

- Explosion exponentielle des ramifications, coût de rejeu et dimension des sauvegardes.
- Développement artificiellement gratuit par répétition d'actions, ouverture de l'écran ou adoption tardive du nouveau système.
- Croissance/qualité appliquées deux fois, ou oubliées par une transition automatique de culture.
- Concurrence avec arrosage/incidents/settlement et conflits de versions.
- Nouveau rendu déconnecté de la scène du bac ou cible tactile décalée de son organe.
- Coefficients de jeu confondus avec une calibration scientifique.

Les résultats, limites et décisions finales sont consignés dans `docs/bete-de-concours/PLANTE-BOTANIQUE-2026-12-18.md`.
