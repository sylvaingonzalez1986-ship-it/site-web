# L’intérieur de l’Arène

L’entrée montre désormais les gradins, le portique de pierre et la table à dés dans une perspective illustrée. C’est le même motif pendant la partie : seuls les trois dés renvoyés par le jeu apparaissent sur la table. Pas de nouveau moteur 3D intérieur, ni d’animation qui anticipe le résultat côté client.

La frise identifie l’étape actuelle (numéro, libellé et position) et marque les précédentes d’une coche. Sous la table, la légende explique quelles faces donnent un danger, restent neutres ou constituent une réussite. Le bouton principal reste sous la table, les cartes et le journal en dessous. Les règles, les résultats et le classement sont inchangés.

Recette : `node scripts/audit-kq-competition.mjs` (Chromium, réponses fictives, interface et commandes réelles, quatre tailles, aucune mise en production). La géométrie extérieure agrandie est réintégrée dans le candidat consolidé.

## Nouvelle direction Ardoise & estran

Le SVG de maquette est remplacé par un décor ImageGen illustré (référence : trophée `public/placard/ui/navigation/arena-v2.webp` de la DA actuelle). Asset `public/placard/ui/competition/arene-estran-v1.webp`, 1280 × 427, environ 159 Ko. Gradins en ardoise et granit, porte vert pétrole et laiton, feutre libre pour les dés. Aucun dé n'est peint dans le décor.

Les dés sont ceux du jeu : même composant `KqGameDie`, simplement extrait sans changer son rendu ni ses faces. Les contours des panneaux et boutons utilisent les vrais jetons graphiques Ardoise & estran au lieu des anciens visuels de secours. La recette vérifie le décor chargé, les boutons de la DA, et les trois faces du composant d’origine après un lancer et un rechargement.

## Entrée à ciel ouvert

L’entrée de la compétition utilise le renderer isométrique commun du Quartier. Gradins en arc, appareil de pierre, fanions, porte basse et plateau en feutre sont construits dans le moteur. En touchant la table ou son bouton clavier, le joueur ouvre les modes, sans créer de tentative. Le tableau mène au classement et aux confrontations depuis l’entrée, sans jouer. Les deux boutons restent accessibles si WebGL est indisponible. Le décor illustré en partie et les dés d’origine ne changent pas.

L’entraînement et le classé utilisent les parcours serveur existants. Le mode amical est signalé comme indisponible : la version actuelle ne possède pas de confrontation privée entre deux scores d’entraînement. Aucun score d’entraînement n’alimente le classement. Pas de migration, de modification des règles ou d’activation du classé.

## Finition Ardoise & estran, plein air

Deux créations ImageGen originales, sans interface ni texte : `arene-estran-plein-air-v2.webp` (diorama d'après le vrai maillage et l'illustration homologuée du plateau) et `granit-estran-v1.webp` (nuancier de roche sans ombre, appliqué comme texture du granit 3D). Le diorama sert de vue interactive de secours sans WebGL ; ses deux zones HTML cliquables reprennent la table et le tableau. La texture ne bloque pas la première image et le granit généré par le moteur reste disponible si elle manque. La 3D ajoute les lichens, l'herbe maritime, les fanions et le feutre avec renforts en laiton. Les dés, la caméra fixe, les permissions et les règles de classement ne changent pas.
