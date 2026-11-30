---
name: code-review-and-quality
description: Relit un diff ou une implémentation sous l’angle des régressions, de la sécurité, des contrats et de la maintenabilité.
---

# Relire le changement

1. Identifier le diff, l’état de la copie ou la révision demandée, et le résultat attendu. Sur une copie partagée, distinguer ce qui relève de la demande.
2. Suivre les points d’entrée et les appels réels. Vérifier les données anciennes, limites, erreurs, effets concurrents, diagnostics et autorisations selon le risque. Chercher une couverture adaptée à chaque régression concrète.
3. Évaluer la lisibilité en comptant les branches ou concepts que le lecteur doit tenir ensemble. Chercher en priorité un contrat ou un helper déjà utilisé par les appelants. Une proposition de simplification s’appuie sur le comportement à préserver.
4. Reproduire seulement les problèmes fonctionnels autorisés avec les vérifications pertinentes. Pour un contrôle de sécurité, utiliser une revue défensive et des tests de contrat.
5. Présenter d’abord les constats ayant un impact, avec emplacement, condition, conséquence et correction proposée. Donner les limites de la vérification. Une revue commande des constats. Appliquer des corrections si la demande couvre aussi leur réalisation.

Approfondir avec les [contrôles défensifs](../security-and-hardening/references/shared/security-checklist.md) ou les [contrôles de performance](../web-performance-optimization/references/shared/performance-checklist.md) selon le changement.
