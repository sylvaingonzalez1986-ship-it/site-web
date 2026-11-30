---
name: speckit-specify
description: Définir les résultats et critères d’acceptation d’un gros chantier avec le profil Spec Kit Lean de ce dépôt.
---

# Spécifier un chantier

1. Lire la [commande du preset Lean](../../../.specify/presets/lean/commands/speckit.specify.md), la constitution et `.specify/README.md`. Pour le choix du dossier, reprendre le chemin déjà attribué ou laisser la coordination définir un identifiant stable à partir de la demande.
2. Depuis la racine du checkout, exécuter `node .specify/scripts/feature.mjs specify specs/<id>`. Le script prépare le dossier et indique le chemin du fichier. Rédiger directement `spec.md` selon la commande Lean. Lire son contenu avant de reprendre un fichier existant.
3. Numéroter les exigences et critères observables. Consigner les hypothèses réversibles et les décisions ouvertes qui peuvent changer le périmètre.
4. Indiquer le chemin retenu. La coordination effectue séparément `node .specify/scripts/feature.mjs select specs/<id>` si le chantier doit devenir actif dans ce checkout. Transmettre le chemin explicite aux agents qui contribueront.
