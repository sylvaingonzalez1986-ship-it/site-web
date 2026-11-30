---
name: speckit-analyze
description: Relire en lecture seule la cohérence de la spécification, du plan et des tâches d’un gros chantier Spec Kit Lean.
---

# Examiner la cohérence

1. Exécuter `node .specify/scripts/feature.mjs check specs/<id>` depuis la racine du checkout. Lire la constitution et les trois documents de cette feature.
2. Vérifier la correspondance entre exigences, critères vérifiables, décisions du plan et tâches. Examiner les ambiguïtés, dépendances manquantes, changements de périmètre, contradictions et conflits avec les règles applicables du dépôt.
3. Produire une liste courte de constats classés par impact, avec les identifiants, chemins et corrections ciblées. Garder les fichiers en lecture seule pendant cette analyse.
