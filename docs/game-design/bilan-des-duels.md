# La Ligue des lots dans le Placard

Dans **Jury & duels**, après les fleurs à juger : **Mes lots** montre les duels calculés, les victoires et les duels encore en attente, séparément pour chaque lot. Lorsqu’il existe, le dernier verdict personnel affiche son heure de Paris. Les résultats personnels d’un autre joueur ne sont pas inclus dans les données servies : seul son bilan public agrégé figure au classement.

Un lot isolé, ou deux lots du même propriétaire, ne commencent pas un duel entre eux. Tant qu’un lot n’a joué aucun duel, ne pas annoncer un rang à son propriétaire. Une saison en cours ou une saison clôturée avec des duels encore à calculer garde un classement provisoire. Le classement serveur conserve sa règle (nombre de victoires, puis taux de victoires) et sa limite des 30 premiers plus les lots du joueur.

## Recette privée

- `node scripts/test-placard-lot-league.mjs` : SQL local, cas à 20 propriétaires (190 paires, 19 duels chacun), nouveau lot, pas de duel pour un lot isolé ou de rencontre entre lots du même propriétaire, puis file et verdicts quand un autre joueur rejoint.
- `node scripts/audit-placard-journey-continuity.mjs --league-report` (variable `CHROME_PATH` si nécessaire) : interface locale fictive aux formats mobile et PC ; différencier deux lots homonymes, un verdict et un duel en attente, passer à une archive, revenir sur la saison en cours.
- Pas de mutation de lots, stock, scores, récompenses ou page publique L’Arène. L’affichage du dernier verdict en production nécessitera la migration de lecture `20261206000200_kq_lot_league_personal_results.sql` ; le reste du bilan accepte l’ancienne réponse sans ce champ.
