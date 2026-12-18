# Feuillage, palissage et taille 2D

## Mandat

Le 18 décembre 2026, Sylvain demande de vérifier l’origine des changements puis d’auditer et d’améliorer nettement l’expérience de feuillage, palissage et taille avec Astra 6.3. Les trois intervenants de ce lot sont lancés explicitement sur `gpt-6.3-astra`. La coordination lit, confronte et intègre leurs résultats.

Base locale : `cb4148eee7e2f13883659b84a09a676926646e8d`. Base publique vérifiée : `48cc74992e1a166ecc0a00d27cf0fc3c90271e77`, branche `astra/ecosysteme-bac-2026-12-18`. Leurs arbres sont identiques. La publication sur cette branche est déjà autorisée ; aucune fusion dans master, migration ou mise en production n’est incluse.

## Résultat attendu

Le joueur doit pouvoir identifier l’organe visé, comprendre la conséquence immédiate de son intervention, effectuer le geste sur petit écran ou au clavier, puis retrouver un état cohérent après un relevé ou un rechargement. Conserver le dessin et la coupe 2D, ainsi que l’autonomie de la maquette de taille vis-à-vis des parties et du serveur.

Pendant ce lot, Sylvain ajoute explicitement la causalité de la lumière : les zones exposées doivent mieux se développer, les zones à l’ombre progresser moins, et les inflorescences se développer en fonction de leur exposition. Ce complément fait partie de la livraison. Le modèle distingue exposition locale et lumière captée par les feuilles de l’ensemble de la plante, afin que tout effeuiller ne soit pas une stratégie systématiquement gagnante.

## Critères d’acceptation

- **R1 — Origine vérifiable.** Citer le dossier de reprise et les changements déjà exécutés ici avec Astra 6.3. Ne pas attribuer un modèle à Léon sans preuve.
- **R2 — Feuilles identifiées.** Une feuille retirée reste retirée après croissance, palissage et reprise locale. Les organes déjà sectionnés ne sont pas proposés comme de nouvelles cibles. Ne pas effacer de tige ou d’autre organe pour masquer une feuille.
- **R3 — Geste compréhensible.** Taille, effeuillage et palissage disposent de cibles distinctes ; la sélection est visible et la conséquence de suppression est annoncée avant confirmation.
- **R4 — Essai réversible.** Un historique borné permet d’annuler et de rétablir les interventions locales ; un glissement annulé ne modifie pas l’état. Le comportement après rechargement est explicite.
- **R5 — Continuité.** Attaches, descendants, coupes et feuilles restent cohérents. Les sauvegardes antérieures valides sont récupérées ; les états impossibles ou déraisonnables sont traités sans exécuter des données externes.
- **R6 — Commandes accessibles.** Les parcours essentiels fonctionnent à 320 et 390 px, en paysage mobile et au clavier. Vérifier les cibles denses, le focus, les animations, les commandes tactiles sans glisser et les débordements.
- **R7 — Jeu existant examiné.** Identifier les chemins réels de rendu et de commande du feuillage et du palissage, distinguer la maquette du jeu, et corriger les défauts confirmés dans le périmètre attribué. Préserver les règles de ressources et les sauvegardes serveur.
- **R8 — Preuves et limites.** Fournir tests du modèle, essais navigateur et contrôle d’intégration adaptés. Distinguer émulation, appareil réel et validation humaine. Aucun coefficient graphique n’est présenté comme un dosage, un résultat de rendement ou une vérité agronomique.
- **R9 — Exposition calculée.** La direction de la lumière et les organes effectivement conservés déterminent l’exposition, avec lumière directe, diffuse et absence de lumière. L’indication visible et le moteur utilisent le même état.
- **R10 — Croissance causale.** Les relevés cumulent la progression propre à chaque rameau selon son exposition et la capacité foliaire. Un déplacement, une coupe ou un changement de lumière modifie les relevés suivants sans réécrire la croissance passée. Le mode éteint n’ajoute pas de progression.
- **R11 — Floraison distincte.** Aucun développement floral en phase végétative. La phase de floraison autorise un développement progressif des sites conservés, lié à la lumière et aux feuilles ; les sites coupés ne continuent pas à fleurir. Aucune conversion en grammes ni en concentration de cannabinoïdes.
- **R12 — Compromis de l’effeuillage.** Retirer une feuille peut éclairer un site mais enlève une surface de captation. La capacité totale doit rester bornée ; multiplier les pointes ne crée pas une source de croissance indépendante de cette capacité. Comparer les témoins intact, partiellement et totalement effeuillé.
- **R13 — Reprise lumineuse.** Les anciennes sauvegardes se reprennent sans perte de leurs gestes ni invention d’une histoire florale. Les nouvelles progressions et la phase survivent au rechargement ; annuler/rétablir ne rejoue aucun gain.

## Hors périmètre

Pas de conversion 3D, remplacement de l’atlas graphique, nouvelle dépendance, modèle de rendement commercial, intégration serveur de la maquette, donnée réelle de joueur, achat de service ou déploiement. Les réserves minérales et le réseau alimentaire livrés au lot précédent sont conservés. Le modèle lumineux est une approximation géométrique 2D avec des coefficients de jeu documentés, pas une mesure de PPFD, un cycle jour/nuit réel ou une simulation agronomique calibrée.
