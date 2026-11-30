---
name: debugging-and-error-recovery
description: Isole la cause d’une régression, d’un échec de test, d’un build cassé ou d’un comportement inattendu dans le périmètre autorisé.
---

# Diagnostiquer une régression

1. Capturer le comportement attendu et observé, la première erreur utile, l’environnement et l’entrée minimale. Retirer secrets et données personnelles des traces.
2. Examiner les modifications pertinentes et suivre l’état de l’entrée à la sortie. Enquêter sur une hypothèse à la fois. Réduire les entrées et trouver la première divergence.
3. Quand un diagnostic historique est utile, consulter les révisions avec des commandes de lecture telles que `git log`, `git show` et `git diff`. Pour un essai exécutable sur une autre révision, utiliser une copie isolée et préserver la copie de travail partagée.
4. Corriger la cause dans le périmètre demandé. Pour une revue ou un diagnostic, restituer la preuve et la correction proposée.
5. Rejouer le cas précis et les chemins voisins que la correction peut toucher. Ajouter une régression si les tests existants ne couvrent pas un risque concret ou si le mandat en demande une.

Si l’erreur est intermittente, noter ses conditions et sa fréquence. Une reproduction de bug fonctionnel reste distincte du développement ou de la reproduction d’un exploit. Traiter un défaut de sécurité par revue défensive des contrôles.
