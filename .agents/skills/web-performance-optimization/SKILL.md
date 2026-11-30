---
name: web-performance-optimization
description: Mesure et corrige les coûts de chargement, de bundle, de rendu navigateur, d’API et de requêtes d’une application web. Pour le framerate d’une scène du jeu, utiliser performance-optimization.
---

# Mesurer la performance web

1. Identifier le parcours lent, fixer le signal pertinent et relever une référence avec les conditions du test. Selon le cas, mesurer LCP, INP, CLS, taille transférée, durée réseau ou latence et charge du serveur.
2. Distinguer initialisation, données, scripts, rendu et réseau. Utiliser les traces navigateur, les métriques existantes et les plans de requêtes d’un environnement autorisé. Rapporter distinctement les mesures de terrain et de laboratoire.
3. Corriger la cause dominante. Par exemple, supprimer un N+1, limiter une liste, adapter la taille d’une image aux breakpoints ou différer un gros module rarement utilisé. Préserver les états, la fraîcheur des données et les autorisations.
4. Refaire la même mesure dans les mêmes conditions et donner les résultats avec unités et conditions. Si le bénéfice manque ou si un autre coût se dégrade significativement, examiner l’hypothèse avant d’étendre le changement.

Le dépôt possède `scripts/audit-seo-lighthouse.mjs` et des audits navigateur spécifiques au jeu. Choisir l’outil correspondant à la mesure et vérifier ses effets. Références ciblées [optimisations](references/optimization-patterns.md) et [contrôles](references/shared/performance-checklist.md).
