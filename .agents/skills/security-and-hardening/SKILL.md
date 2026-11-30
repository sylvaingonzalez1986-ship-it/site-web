---
name: security-and-hardening
description: Examine défensivement les contrôles d’un changement qui touche à la validation, aux permissions, aux secrets, aux dépendances ou à des données privées.
---

# Examiner et durcir les contrôles

1. Identifier les données sensibles, les acteurs autorisés, les frontières de confiance et les effets irréversibles.
2. Lire les contrôles aux frontières. Valider les entrées avant effet, appliquer les autorisations côté serveur et vérifier les permissions au niveau de la ressource. Préserver le masquage des secrets et la confidentialité des journaux.
3. Pour Supabase, appliquer les règles du dépôt sur les grants nommés, RLS, séquences et RPC. Lors d’une modification de migration, vérifier avec `npm run check:supabase-grants`.
4. Vérifier par lecture et par tests de contrat non offensifs dans des environnements autorisés. Documenter le contrôle manquant, les conditions et l’impact. Cette procédure reste limitée à la défense et exclut la reproduction d’exploits et les workflows offensifs automatisés.
5. Pour les dépendances, préférer les informations d’audit disponibles et examiner le risque applicable avant toute mise à jour. Utiliser les permissions, la gestion des secrets et les scripts d’installation définis par le projet.

Les références [mesures de durcissement](references/hardening-patterns.md) et [contrôles défensifs](references/shared/security-checklist.md) permettent d’approfondir un point précis. Adapter leurs exemples au mandat et aux règles locales.
