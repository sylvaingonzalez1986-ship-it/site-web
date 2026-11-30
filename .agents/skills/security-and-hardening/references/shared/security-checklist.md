# Contrôles défensifs

- Autorisation validée pour la bonne identité, ressource et opération. Les montants, droits et décisions sensibles reposent sur les données du serveur.
- Privilèges du client, du rôle serveur et des fonctions à privilèges vérifiés. Les grants Supabase suivent les consignes dans `AGENTS.md`.
- Entrées validées avant effet. Les erreurs retournent les informations utiles à la récupération et masquent secrets, détails internes et données des autres utilisateurs.
- Journaux, rétention, accès aux données, secrets et dépendances vérifiés au niveau nécessaire au changement.
- Versions verrouillées et changements de dépendances expliqués. Lire la documentation officielle du gestionnaire et de sa version si les scripts d’installation sont concernés.
- Les tests de contrat sont ciblés et utilisent des données fictives dans l’environnement autorisé. Relever précisément les frontières qui restent non vérifiées.

Pour une grille de référence consulter [OWASP Top 10](https://owasp.org/Top10/) et [OWASP GenAI Security Project](https://genai.owasp.org/llm-top-10/). Adapter les catégories au changement.
