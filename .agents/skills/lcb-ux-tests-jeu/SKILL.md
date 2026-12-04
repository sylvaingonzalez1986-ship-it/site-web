---
name: lcb-ux-tests-jeu
description: Vérifier la compréhension, l’apprentissage et les gestes tactiles des parcours joués de L’Arène ; auditer symptômes, ressources, HUD, coûts et conséquences sur mobile et PC.
---

# UX de jeu et tests joueurs de L’Arène

1. Charger les règles visuelles d’AGENTS.md et s’appuyer sur `lcb-ui-ux` pour les composants, sur `lcb-jeu-3d` si la scène est concernée. Partir de la fiche jouée, pas de la DA d’une démo. Donner d’abord l’état et l’action utile ; placer les détails derrière une demande explicite.
2. Rejouer les mêmes données à 320 et 390 px en portrait, en paysage lorsque prévu et sur ordinateur. Vérifier l’action réelle au toucher ou clavier, le retour au bon état, la confirmation avec cible et coût, focus, débordements, recouvrements et feedback différé. Pour un glisser-déposer, vérifier aussi la sélection puis toucher.
3. Pour chaque écran, capturer l’état, le geste et la conséquence aux mêmes données, en notant viewport et type de simulation. Une capture ne prouve ni le tactile, ni la compréhension.
4. Faire essayer sans orienter : « Qu’est-ce qui a changé ? Que ferais-tu ? Qu’est-ce que ça coûte ? À quoi t’attends-tu ensuite ? » Noter erreurs, temps et raisons énoncées. Séparer fait technique, observation de personne et interprétation ; marquer « non testé » s’il n’y a pas de joueur.
5. Remonter les indices ambigus à `lcb-game-design-systemique`, coûts mal compris à `lcb-economie-tycoon`, et états incohérents à `lcb-simulation-reproductible`. Ne pas donner la solution au nom de la lisibilité.

Lire [les scénarios de recette du jeu](references/arene.md).

**Exemple :** « @lcb-ux-tests-jeu, vérifie inspection → encyclopédie → intervention sur iPhone et PC sans dévoiler l’intrant. »
