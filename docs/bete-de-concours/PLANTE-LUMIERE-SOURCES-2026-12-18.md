# Fondements et limites du modèle lumineux 2D

Consultation des sources : 18 décembre 2026. Ces travaux motivent les distinctions du modèle ; leurs coefficients ne sont pas importés dans le jeu.

## Sources primaires

### Lumière locale et réponse de la plante entière

Rodriguez-Morrison, Llewellyn et Zheng (2021), *Cannabis Yield, Potency, and Leaf Photosynthesis Respond Differently to Increasing Light Levels in an Indoor Environment*, Frontiers in Plant Science. [Article et résultats](https://www.frontiersin.org/journals/plant-science/articles/10.3389/fpls.2021.646020/full), DOI `10.3389/fpls.2021.646020`.

L’essai en environnement intérieur sur la variété Stillwater, à dominante CBD, distingue réponse photosynthétique locale des feuilles et production florale de la plante. Les auteurs observent des réponses différentes à ces deux échelles ; la réponse d’une feuille n’est donc pas un estimateur suffisant du rendement de la plante. L’augmentation de lumière testée s’accompagne d’une augmentation de biomasse florale dans ce contexte. Cela n’établit ni une loi universelle, ni une relation illimitée, ni un gain de concentration garanti.

**Principe transposé avec limites :** calculer séparément captation du feuillage et exposition des sites. Ne pas convertir directement un indice de lumière locale en grammes de récolte ou en cannabinoïdes.

### Effeuillage et compromis de surface

Phillips, Gill, McGorm et Burton (2025), *LED spectra and defoliation independently shape canopy architecture and cannabinoid yield in indoor Cannabis cultivation*, Industrial Crops and Products, 236, 121918. [Article et résultats](https://www.sciencedirect.com/science/article/pii/S0926669025014645), DOI `10.1016/j.indcrop.2025.121918`.

L’expérience compare spectres et effeuillage chez deux cultivars à faible THC, Black Label et Mountain Strong CBD 1. Les réponses varient selon le cultivar. Une diminution de biomasse florale est observée avec l’effeuillage, et les effets sur les concentrations ne sont pas identiques entre cultivars. Le travail ne justifie donc pas un bonus universel après suppression de feuilles.

**Principe transposé avec limites :** retirer une feuille peut dégager un site mais supprime aussi une surface de captation. La décision doit pouvoir aider localement tout en coûtant à la plante.

## Ce qui appartient au jeu

Le dessin 2D, le nombre de rayons, les masques de feuilles, la part de lumière diffuse, les vitesses de progression, le partage de capacité et le calendrier des relevés sont des conventions de maquette. La source est orientable ; ce n’est ni une mesure de PPFD, ni une reproduction du soleil, ni un éclairage dimensionné pour une culture réelle.

La phase de floraison est choisie explicitement dans l’essai. Elle ne modélise pas le déclenchement photopériodique réel. La commande éteinte suspend l’ajout de progression dans cette maquette ; elle ne prétend pas que tout développement biologique cesse instantanément pendant une nuit réelle. Les réserves de la plante, la respiration, l’eau, la température, le CO₂ et les nutriments ne sont pas raccordés à ce modèle lumineux.

La quantité florale affichée est un indice graphique borné. Aucun dosage, rendement marchand, qualité, concentration en cannabinoïdes ou potentiel thérapeutique n’en est déduit.

## Comparaisons exigées

Même état initial, même nombre de relevés et même phase : lumière éteinte contre active ; sites ombragés contre éclairés ; palissage sans coupe ; retrait partiel contre plante intacte et contre retrait de toutes les feuilles ; phase végétative contre phase florale. Vérifier également l’absence de gain à la simple ouverture, à la sélection, au changement de lampe ou au rechargement, ainsi que l’annulation et la conservation des branches déjà coupées.
