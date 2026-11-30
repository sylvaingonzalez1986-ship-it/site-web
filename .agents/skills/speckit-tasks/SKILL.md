---
name: speckit-tasks
description: Découper le plan d’un gros chantier Spec Kit Lean en tâches traçables, ordonnées et vérifiables.
---

# Préparer les tâches

1. Lire la [commande du preset Lean](../../../.specify/presets/lean/commands/speckit.tasks.md). Résoudre le dossier à partir du chemin attribué en exécutant `node .specify/scripts/feature.mjs tasks specs/<id>` depuis la racine du checkout. Lire `spec.md`, `plan.md`, la constitution et tout `tasks.md` existant.
2. Rédiger directement `tasks.md` selon la commande Lean, avec des identifiants stables, les chemins cibles, les critères couverts, les dépendances et les preuves attendues. Adapter les phases aux tâches nécessaires et conserver les identifiants et preuves des tâches déjà réalisées.
3. Pour les lots qui peuvent avancer en parallèle dans les conditions d’`AGENTS.md`, préciser les périmètres de fichiers distincts. Faire apparaître les tâches d’intégration et de vérification qui dépendent de ces lots.
