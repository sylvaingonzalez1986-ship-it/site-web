---
name: lcb-simulation-reproductible
description: Vérifier temps de simulation, états, aléatoire, rattrapage hors ligne, dés, incidents et équilibre de L’Arène sur des scénarios reproductibles et des cas limites.
---

# Simulation et équilibrage de L’Arène

1. Identifier l’horloge serveur, l’instant de début, la granularité, les bornes, le tirage et le stockage. Ne pas déduire le temps écoulé de l’ouverture d’un écran. Distinguer règles publiques et cause/graine privées.
2. Utiliser les fonctions du jeu et injecter temps, état initial et hasard. Commencer par un cas déterministe et un témoin. Rejouer tôt/tard/inadapté/aucun à conditions égales. Mesurer séparément problème actif, risque de propagation, stress réversible et pertes définitives. Vérifier même tirage et aucune récupération fictive.
3. Tester tranche par tranche contre rattrapage, remise en ligne, limite de phase, doublon de requête et deux sessions. Distinguer moteur pur, navigateur avec fixtures, PostgreSQL à connexions distinctes et production. Ne pas tester sur des sauvegardes réelles.
4. Préférer calcul direct ou balayage de paramètres quand ils suffisent. Pour estimer une dispersion, comparer les politiques sur les mêmes graines ; publier effectif, graines, médiane, quantiles et taux d’échec. Comparer à un cas de référence avant de tirer des conclusions. Tout modèle secondaire liste ses simplifications.
5. Fournir commande, révision, résultats, limites et décision qui en découle.

Lire [le parcours et les tests disponibles](references/arene.md). Transmettre les résultats économiques à `lcb-economie-tycoon` et les transitions visibles à `lcb-ux-tests-jeu`.

**Exemple :** « @lcb-simulation-reproductible, rejoue le même foyer à J0 et après une absence, sans changer le résultat des dés. »
