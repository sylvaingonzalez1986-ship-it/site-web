# L’intérieur de l’Arène

L’entrée montre désormais les gradins, le portique de pierre et la table à dés dans une perspective illustrée. C’est le même motif pendant la partie : seuls les trois dés renvoyés par le jeu apparaissent sur la table. Pas de nouveau moteur 3D intérieur, ni d’animation qui anticipe le résultat côté client.

La frise identifie l’étape actuelle (numéro, libellé et position) et marque les précédentes d’une coche. Sous la table, la légende explique quelles faces donnent un danger, restent neutres ou constituent une réussite. Le bouton principal reste sous la table, les cartes et le journal en dessous. Les règles, les résultats et le classement sont inchangés.

Recette : `node scripts/audit-kq-competition.mjs` (Chromium, réponses fictives, interface et commandes réelles, quatre tailles, aucune mise en production). La géométrie extérieure agrandie est réintégrée dans le candidat consolidé.

## Nouvelle direction Ardoise & estran

Le SVG de maquette est remplacé par un décor ImageGen illustré (référence : trophée `public/placard/ui/navigation/arena-v2.webp` de la DA actuelle). Asset `public/placard/ui/competition/arene-estran-v1.webp`, 1280 × 427, environ 159 Ko. Gradins en ardoise et granit, porte vert pétrole et laiton, feutre libre pour les dés. Aucun dé n'est peint dans le décor.

Les dés sont ceux du jeu : même composant `KqGameDie`, simplement extrait sans changer son rendu ni ses faces. Les contours des panneaux et boutons utilisent les vrais jetons graphiques Ardoise & estran au lieu des anciens visuels de secours. La recette vérifie le décor chargé, les boutons de la DA, et les trois faces du composant d’origine après un lancer et un rechargement.
