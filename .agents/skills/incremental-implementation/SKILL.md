---
name: incremental-implementation
description: Découpe un changement conséquent en tranches vérifiables à partir d’un plan ou d’un périmètre déjà accepté.
---

# Livrer par tranches vérifiables

1. Choisir la plus petite tranche complète qui exerce un chemin normal. Pour une dépendance entre couches, convenir du contrat puis vérifier sa première intégration. Commencer par le risque qui peut invalider l’approche.
2. Préserver la compatibilité des données et des appelants pendant chaque évolution. Vérifier les conséquences d’une interruption, d’une reprise ou de plusieurs appels si elles affectent le changement.
3. Utiliser les points de contrôle du plan existant. Exécuter les vérifications ciblées qui apportent une preuve nouvelle. Réserver les suites complètes et le build aux changements qui le justifient ou aux étapes prévues par le dépôt.
4. Après chaque tranche utile, garder assez de contexte pour reprendre. Respecter le périmètre autorisé pour les commits, intégrations et déploiements.

Le découpage peut rester dans le plan courant. Vérifier le résultat final dans le parcours normal, en tenant compte des critères d’acceptation déjà convenus. Voir les [critères de vérification](references/shared/definition-of-done.md) pour choisir les contrôles pertinents.
