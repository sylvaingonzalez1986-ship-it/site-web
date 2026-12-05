# Ligue des lots

La ligue compare chaque lot arrivé au terme de l’affinage et du trim avec
les lots des autres joueurs dans sa saison. La date d’éligibilité est celle
de la dernière condition remplie, pas celle d’une connexion du joueur. Deux
lots du même propriétaire ne se rencontrent pas. Le classement est par lot,
d’abord aux victoires, puis au taux de victoire, avec les égalités au classement
et les matchs restant à calculer visibles.

## Séparation des systèmes

- Entrées et résultats dans un registre dédié. Une paire canonique, un seul
  verdict, pas de re-tirage lors d’un chevauchement de cron.
- Un instantané des caractéristiques est figé au premier passage du
  traitement. On respecte l’exposition déjà enregistrée, sans réécrire
  l’historique de stockage. Les trois manches, le format compatible des
  anciennes cartes et le départage viennent du résolveur existant.
- Aucun changement des grammes, des cartes, des récompenses, des ventes
  ou de la fiche du lot. Les parcours existants qui donnent le verdict
  nécessaire à la vente continuent séparément.
- Les saisons ouvertes et clôturées sont consultables ; les matchs en attente
  d’une saison clôturée finissent sans intégrer les récoltes du nouveau cycle.
  Pas d’inscription rétroactive avant la date d’installation de la migration.

## Activation en bêta

Appliquer la migration avant le déploiement. Le contrôle `CRON_SECRET` reste obligatoire et la ligue est alors accessible en bêta.
Le cron admet au plus dix nouveaux lots puis
résout jusqu’à 150 paires par passage de cinq minutes. Le volume à comparer
croît avec le carré du nombre de lots ; surveiller l’attente avant d’augmenter
cette limite ou d’ouvrir une saison de forte affluence. Le flag revient à
faux pour arrêter la ligue sans effacer l’historique.

Tests :
- `node scripts/test-placard-lot-league.mjs` (migration réelle exécutée sur
  une base éphémère, avec fonctions de stockage et données fictives) ;
- `npm test -- --run src/app/api/cron/lot-league/route.test.ts src/lib/kq-lot-league.test.ts src/lib/kanab-quest-battle.test.ts` ;
- `npm run check:supabase-grants`.
