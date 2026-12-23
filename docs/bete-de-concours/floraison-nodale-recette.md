# Floraison nodale — essai local, non activé

La première correction distribuait l'illustration de la pointe entre les attaches. Cet essai donne une identité stable et un état de jeu distinct à chaque groupe floral attaché à la géométrie existante. Il utilise les indices de lumière du moteur graphique, pas des mesures agronomiques. Les unités, le temps et les coefficients sont exclusivement ceux de Kanab Quest.

- Une lecture du jeu peut amorcer puis développer une grappe. L'aperçu et le rafraîchissement ne modifient pas son histoire.
- Les groupes et la pointe partagent la capacité de leur axe ainsi que le budget global déjà calculé. Aucun score n'est crédité deux fois : les anciens florets indépendants sont désactivés dans l'essai, pas dans les parties historiques.
- Une coupe ou un retrait d'axe retire seulement les groupes géométriquement concernés. Les groupes conservés n'ont pas de crédit rétroactif.
- Les attaches supplémentaires n'ont pas de nouvelles commandes de coupe : elles suivent le tissu effectivement dessiné.
- Les sauvegardes historiques restent dans le moteur antérieur. Le validateur normal refuse explicitement le format d'essai. Aucune activation automatique, migration ou modification de compte.

## Recette
- Tests de floraison, port, exposition, ancien rendu et sauvegardes : vitest ciblé.
- `CHROME_PATH=/chemin/chromium KQ_PLANT_EVIDENCE=/dossier/recette node scripts/audit-kq-plant-care.mjs --nodal-floral-render` : deux lectures sur quatre formats, entrées Mon bac / Conduire, compte fictif, zéro commande.
- `KQ_PLANT_EVIDENCE=/dossier/recette node scripts/audit-kq-nodal-flower-visual.mjs` : comparaison du vrai renderer et relevés du moteur, sans API ni compte.

- `KQ_PLANT_EVIDENCE=/dossier/recette node scripts/audit-kq-nodal-flower-balance.mjs` : quatre architectures fictives, budget non dépassé, reprise identique, 20 à 30 sites dans le modèle nodal. Les scores bruts du jeu changent ; l’un des témoins présente un écart de masse simulée supérieur à 20 % face au moteur antérieur. Ce n’est pas une mesure de rendement réel, ni un bonus à publier.

## Avant toute activation
Vérifier comparaison sur des plantes de formes variées et conservation du budget ; faire relire les règles et le stockage par un intervenant indépendant. Fixer la version par cycle côté serveur, conserver le rejeu des cycles déjà commencés et vérifier les reçus de récolte ainsi que Safari sur iPhone. Les données de l'essai ne sont pas un modèle de production réelle et ne seront pas injectées dans les parties en cours. Les ombres portées par les grappes elles-mêmes ne sont pas modélisées dans cette itération.

## Équilibrage et verrou de version
Comparaison au **reçu réel du jeu** (pas aux seules masses brutes) : quatre
témoins fictifs, même horloge, même témoin par modèle. Écarts de bonus
de rendement V2/V1 entre 0 et 1,1 point de pourcentage en valeur absolue ;
aucun changement de point qualité dans cet échantillon et aucun bonus
à l'adoption pour le scénario identique au témoin. Les plafonds du jeu et
la conservation du budget sont inchangés. Le script
`scripts/audit-kq-nodal-flower-receipts.mjs` produit le comparatif exact.
Ce n'est pas une calibration agricole, ni une garantie d'équivalence de
toutes les stratégies.

Le marqueur `cultureCycle.plantModelVersion: 2` est posé uniquement par le
serveur lors de la création d'une culture zonée individuelle d'un pilote
nommé. `KQ_NODAL_FLORAL_RELEASE=1` et
`KQ_NODAL_FLORAL_PILOT_USERS` doivent tous deux être configurés ; aucune
configuration n'est modifiée par ce chantier. Sans ces deux clés, aucun
nouveau cycle ne change de modèle. Une fois choisi, le modèle est celui
de la partie jusqu'à la récolte, même si le pilote est désactivé entre temps.
Les plantes existantes sans marqueur conservent leurs calculs historiques.

La migration de garde vérifie le marqueur immuable sur `kq_runs`, y compris
les RPC qui réécrivent l'état complet, et le rapproche des deux checkpoints ;
l'ancien modèle ne peut recevoir des données V2. Le journal de 112 gestes,
la répétition de commande et la collecte du reçu restent vérifiés. Les
règles historiques de Mg continuent à comptabiliser des compartiments
nominaux entiers : les groupes nodaux partagent les mêmes deux compartiments
latéraux maximum par axe, pas de création de réserve ou de double crédit.

**Ordre de publication si autorisé :** publier la migration non destructive
avant le code, laisser les deux clés désactivées, vérifier la CI/le domaine,
puis autoriser un pilote nommé distinctement. Aucun ancien cycle n'est
converti et aucune sauvegarde n'est réinitialisée. Après la création d'un
cycle marqué, ne pas déployer un binaire historique qui ne comprend pas
ces checkpoints ; désactiver le pilote ferme les nouveaux départs sans
invalider ceux déjà en cours. Safari iPhone physique à vérifier avant
extension du pilote.
