---
name: test-driven-development
description: Écrit une régression ciblée quand un test est demandé ou nécessaire pour un changement de comportement. Utilise un test avant le correctif lorsque cela rend la preuve plus claire.
---

# Prouver le comportement avec un test

1. Trouver le test et la commande qui couvrent le contrat. Le dépôt utilise Vitest et plusieurs commandes SQL ou de recette spécialisées.
2. Écrire ou adapter le plus petit test qui observe le résultat utile à l’appelant. Préférer de petits jeux de données synthétiques et des assertions sur l’état accessible ou la sortie.
3. Si cela apporte une preuve, exécuter le test avant le correctif et confirmer que l’échec correspond au défaut. Corriger puis vérifier à nouveau. Une couverture existante peut suffire et un test de caractérisation déjà passant peut servir de référence.
4. Pour une opération à effets, vérifier les reprises, les erreurs partielles ou la concurrence quand ces cas affectent le contrat. Réutiliser les helpers existants et éviter les mocks qui masquent le chemin utile.
5. Lancer les autres contrôles selon le risque, le périmètre et les règles du dépôt. Pour un parcours navigateur, utiliser les audits locaux disponibles.

Consulter les [exemples JS et TS](references/shared/testing-patterns.md) si le test demande un modèle absent du dépôt.
