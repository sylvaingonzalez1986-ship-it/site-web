# Voir où l’eau est passée

Dans **Entrepôt → Zone de culture → Sol vivant → Ouvrir la coupe → Journal**, le dernier arrosage dispose d’un tableau Surface / Milieu / Fond lorsqu’une paire serveur existe. L’état présent reste dans **Indices**. Le tableau affiche deux valeurs et leur différence en points d’indice : ce ne sont ni des pourcentages physiques ni des litres. Une série agrégée montre le dernier passage, jamais un faux bilan de série.

L’arrosage en culture conserve l’état des trois couches juste avant la commande réussie, puis applique aux mêmes couches le répartiteur borné utilisé par le bac au repos. Il n’avance ni le pas écologique ni les âges, ne recharge ni un pot séparé ni une seconde réserve, et la somme des couches correspond au nouvel indice central arrondi multiplié par trois. Au repos, le journal reprend les deux profils de la commande existante. Les anciens arrosages et les règlements hors ordre qui ne permettent pas une comparaison fiable gardent leur événement, sans valeurs inventées.

## Recette
- `node_modules/.bin/vitest run src/lib/kq-bed-timeline-reading.test.ts src/lib/supabase/kq-living-beds.test.ts src/lib/supabase/kq-manual-water-plan.test.ts`
- `CHROME_PATH=/chemin/chromium node scripts/audit-kq-bed-warehouse-immersion.mjs --water-passage`
- Cas discriminant de rendu : 30/50/70 → 40/50/60, moyenne 50 dans les deux cas, mais Surface +10 et Fond −10. Les anciens événements sans paire indiquent explicitement qu’il n’y a pas de comparaison. Recette sur Canvas et panneau réellement montés avec données fictives, tactile émulé, aucun appel d’écriture.
- Cas serveur : le moteur rattrape deux arrosages espacés de trois jours ; une seule série d’événements, deux apports, une heure de travail, profils distincts et aucune écriture de plus à la relance. Au repos, le réel avant/après est récupéré via la commande, sans création d’un deuxième reçu. Un événement retardé n’écrase pas la paire plus récente.

Le répartiteur reste une abstraction par trois couches, pas un modèle hydrologique continu ni une mesure de sol réel. Un iPhone physique, la compréhension spontanée par des joueurs et les interactions plante–ravageur autres que le scénario fictif ciblé n’ont pas été validés. Pas de changement d’arôme ni de marché.
