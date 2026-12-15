# Cycle hydrique d’une compagne en bac

La réserve ne redevient pas artificiellement indépendante au 12ᵉ jour. Une nouvelle compagne en bac partage la même courbe d’eau que la culture pendant son installation, puis à un rythme plus faible. Le pot n’a aucune prise sur cette réserve. Il n’y a ni effet sur le marché ni effet aromatique.

Les deux fenêtres sont adjacentes, jamais superposées. Sur 1 m², le thym demande 1 point d’indice par jour d’installation, puis 0,5 jusqu’à la borne de fin de vie du catalogue. Ce sont des paramètres fictifs, pas des litres ni des mesures biologiques. Une taille ne supprime pas les racines ni la demande de base ; un retrait ferme l’intervalle à la date de la commande. Après une sénescence précoce, la prochaine écriture qui enregistre cet état cesse la demande future sans recalculer la période écoulée. Une simple observation, même tardive, ne modifie pas les données. La projection peut donc montrer une sénescence précoce avant sa confirmation persistante et l’arrêt de la demande au prochain point d’écriture. L’échéance maximale reste bornée sans intervention. Le réglage ne repose pas sur une récursion entre croissance et eau.

La migration laisse la fenêtre de 12 jours existante intacte et n’inscrit aucune ancienne plantation. Elle ne modifie ni l’ancrage des arrosages ni leur coût.

## Reproduire sur la branche isolée

- `node_modules/.bin/vitest run src/lib/supabase/kq-living-beds.test.ts src/lib/supabase/kq-manual-water-plan.test.ts`
- Avec le harnais PostgreSQL natif isolé du projet : rejouer `kq-living-beds.test.ts` avec `KQ_TEST_POSTGRES_NATIVE=1`.
- `CHROME_PATH=/chemin/vers/chromium node scripts/audit-kq-bed-warehouse-immersion.mjs --companions`

Départ fictif : profils identiques et réserve 78,4, plantation du thym au jour 1 de la fixture. La recette vérifie 0,75 point sur la journée traversant la coupure de phase, 0,5 point sur un jour de phase établie, puis zéro au-delà de la fin de vie. Un bac à 28, avec une compagne à 1 point de biomasse, est amené au pas de sénescence puis réellement arrosé : la recharge ne ressuscite pas la plante ; la demande antérieure n’est pas remboursée. Une seconde lecture et une taille rejouée ne réouvrent aucun intervalle ni ne créent de matière en double. Le scénario combiné planifie deux arrosages à trois jours de jeu d’intervalle dans le vrai moteur, puis rattrape les deux d’un coup. Le journal regroupe deux arrosages, le registre du joueur débite exactement 1 h et une seconde reprise ne modifie ni l’humidité enregistrée, ni les missions, ni le temps de travail. PGlite valide le scénario combiné ; PostgreSQL natif 17.12 valide le cycle précédent hors scénario combiné.
