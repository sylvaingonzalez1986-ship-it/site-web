# Art des plantes compagnes · coupe du bac

Les quatre compagnes ont chacune quatre silhouettes photographiques générées avec OpenAI ImageGen pour cette scène. Les deux planches ont demandé une vue latérale frontale, fond transparent, tiges au niveau du sol, sans pot ni texte : basilic, alysson maritime, thym et œillet d’Inde dans cet ordre. Première planche : végétatif et floraison. Seconde : jeune plant et sénescence. Il s’agit d’illustrations originales, pas de photographies documentaires ; elles n’ajoutent aucun effet à la simulation.

Production : deux PNG RGBA de 1774 × 887, découpés en deux rangées (à y=440 et y=420 respectivement) et quatre colonnes égales. Recadrage sur l’alpha visible, réduction Lanczos à 256 × 216 maximum, compression WebP transparente (qualité 84, alpha 94), puis mesure du pied de chaque tige en proportion de sa largeur. Les WebP finaux sont dans `public/placard/bed-companions/v1/`. Le pied se raccorde à la surface ou à l’intérieur du pot. Les racines, leur profondeur et la taille de l’image dépendent toujours du relevé du jeu.

La coupe utilise un cache d’images à la demande : elle ne charge que les espèces et stades rencontrés, pas les deux planches complètes. Un WebP absent ne bloque pas la scène ; le dessin de secours conserve le stade et la sélection. Aucun réseau ni calcul écologique n’est ajouté à la boucle d’animation.
