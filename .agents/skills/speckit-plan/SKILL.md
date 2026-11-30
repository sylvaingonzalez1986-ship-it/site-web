---
name: speckit-plan
description: Transformer la spécification d’un gros chantier Spec Kit Lean en plan technique et plan de vérification.
---

# Planifier un chantier

1. Lire la [commande du preset Lean](../../../.specify/presets/lean/commands/speckit.plan.md). Résoudre le dossier à partir du chemin attribué en exécutant `node .specify/scripts/feature.mjs plan specs/<id>` depuis la racine du checkout. Lire `spec.md`, la constitution, les règles applicables du dépôt et tout `plan.md` existant.
2. Examiner les entrées réelles, les contrats existants et les vérifications disponibles. Rédiger directement `plan.md` selon la commande Lean. Consigner les raisons des décisions, les dépendances, les risques applicables et la vérification de chaque critère. Donner des chemins et commandes concrets lorsque disponibles.
3. Indiquer les décisions restantes qui touchent le périmètre ou les contrats. Les recherches et validations courtes peuvent rester dans le plan. Pour une enquête importante, lier sa preuve depuis la section concernée.
