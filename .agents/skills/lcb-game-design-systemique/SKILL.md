---
name: lcb-game-design-systemique
description: Concevoir ou auditer les décisions, boucles, dés, soins, incidents et interactions de gameplay de L’Arène. Mobiliser pour une refonte de mécanique, un choix sans intérêt ou une stratégie dominante.
---

# Game design systémique de L’Arène

1. Vérifier la branche et AGENTS.md. Partir d’un objectif exprimé du point de vue du joueur. Identifier le composant joué, la commande serveur, les données persistantes et une sauvegarde fictive de référence.
2. Pour chaque décision, consigner déclencheur → information visible → options matériellement possibles → temps et coût → résultat immédiat → évolution durable → chemin de récupération. Distinguer une information inconnue d’une option impossible. Laisser un mauvais diagnostic plausible. Ne pas transformer le dé en diagnostic.
3. Relier la boucle du geste à celle de la session, puis à l’investissement sur plusieurs cycles. Tester ne rien faire, agir tôt, agir tard et choisir une autre réponse. Signaler une option dominante, redondante ou irréversible sans avertissement.
4. Livrer un schéma court et une hypothèse falsifiable avec état initial, comparaison et critère, plutôt qu’un nouveau système par défaut. Ne pas changer le jeu ou ses récompenses pendant un diagnostic.

Lire [le cas et les points d’entrée de L’Arène](references/arene.md) au besoin. Transmettre les coûts et capacités à `lcb-economie-tycoon`, les invariants à `lcb-simulation-reproductible`, et les indices que le joueur doit percevoir à `lcb-ux-tests-jeu`.

**Exemple :** « @lcb-game-design-systemique, est-ce que consulter l’encyclopédie change vraiment la décision face à un foyer ? »
