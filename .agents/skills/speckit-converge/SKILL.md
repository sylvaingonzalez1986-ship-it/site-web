---
name: speckit-converge
description: Comparer le code et les preuves d’un gros chantier livré à sa spécification, son plan et ses tâches Spec Kit Lean.
---

# Vérifier la couverture du chantier

1. Après la mise en œuvre, exécuter `node .specify/scripts/feature.mjs check specs/<id>` depuis la racine du checkout. Lire la constitution et les trois documents de la feature.
2. Comparer les critères, décisions et tâches au code joué et aux preuves disponibles. Recenser les écarts avérés ou les vérifications qui manquent. Pour chacun, relever la référence et la preuve attendue.
3. Si un élément est déjà couvert par une tâche ouverte, citer cette tâche. Pour tout écart restant sans tâche, ajouter à la fin de `tasks.md` une tâche traçable avec un nouvel identifiant, sous une section `Convergence`. Les changements de ce passage se limitent à cet ajout, en conservant le contenu déjà présent. En l’absence d’ajout, laisser `tasks.md` intact et donner la conclusion.
