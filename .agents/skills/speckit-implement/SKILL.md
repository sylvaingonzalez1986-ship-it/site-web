---
name: speckit-implement
description: Réaliser et vérifier les tâches d’un gros chantier Spec Kit Lean dans le périmètre demandé.
---

# Réaliser un chantier

1. Lire la [commande du preset Lean](../../../.specify/presets/lean/commands/speckit.implement.md). Résoudre le dossier à partir du chemin attribué en exécutant `node .specify/scripts/feature.mjs check specs/<id>` depuis la racine du checkout. Lire la constitution et les trois documents de la feature.
2. Exécuter les tâches dans l’ordre de leurs dépendances et selon `AGENTS.md`. Pour un lot délégué, attribuer le chemin explicite de la feature, les fichiers et la preuve attendue. La coordination centralise les mises à jour de `tasks.md` et du pointeur.
3. Cocher chaque tâche après vérification et relever la preuve correspondante. En cas d’échec, diagnostiquer et corriger dans le périmètre établi. Signaler les écarts restants et remettre à la coordination ceux qui changent le périmètre.
