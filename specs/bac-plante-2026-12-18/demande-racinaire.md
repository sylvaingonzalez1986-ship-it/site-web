# Couvert et prochains bilans racinaires

L’ouverture serveur d’une phase prend la surface foliaire géométrique de la plante conduite et celle d’un témoin sans geste à la même heure. Le ratio, en millièmes (250–1 250), est figé sur le bilan. L’entretien empêche une demande nulle. Un plant sans geste conserve le besoin prévu par phase. Palisser ne change pas la surface à lui seul ; il peut la faire évoluer ensuite si de nouvelles pousses grandissent.

La migration `20261218195000_kq_plant_root_stage_demand.sql` applique ce facteur aux besoins N, P, K et Mg existants. L’absorption freinée, la réserve mycorhizienne et l’écriture du stock suivent toujours le bilan existant. Ce lot ne déclenche aucun nouveau bilan lors d’un geste, d’un tick ou d’une visite. Il n’ajoute pas de débit hydrique ni d’intégrale de surface sur la phase.

Exemple de jeu : à 500 ‰ sur le bilan de croissance, les besoins [N=6, P=3, K=4, Mg=2] deviennent [3, 2, 2, 1] par arrondi dans le modèle. Ce sont des points de jeu, pas des doses ou des unités agronomiques.
