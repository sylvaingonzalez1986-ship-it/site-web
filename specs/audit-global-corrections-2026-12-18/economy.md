# Économie, temps et dotation

Base `caf1218`. Recette locale du 18 décembre 2026 avec données fictives. Aucun accès aux comptes joueurs, aucune écriture en production, aucune modification du prix des produits réels ou des coefficients de classement.

## Décisions et limites

- **F04.** Factures utilise le résumé de facturation authentifié via `GET /api/arena/placard/energy?invoices=1`. Une erreur laisse le paiement groupé indisponible et identifie le solde de secours comme provenant du commerce. Le moteur de devis de culture peut échouer sans zone active alors que les factures existent. Ce cas est reproduit localement. La cause exacte du HTTP 400 observé en production reste à établir.
- **F05.** Le créneau autonome partage le calcul du moteur, file d’attente comprise. Trois heures de travail donnent 30 min avant bascule, 20 min si elle survient à mi-parcours de l’ancienne durée, 10 min après. Les dates affichées avant validation sont estimées au relevé serveur. Grossiste et climatisation reprennent les échéances reçues, avec décompte et actualisation au retour. La cadence effectivement déployée reste inconnue.
- **F07.** La migration `20261218190000_arena_reward_floor.sql` active la garantie pour les saisons prévues ou actives sans classement figé, attribution ou tirage et pour les saisons futures par défaut. Les saisons déjà figées ou réglées conservent leurs règles. Le Pot devient le plus grand de 100 g et de la somme du socle unique de 100 g, des contributions de ventes, du report autorisé et des ajustements signés. Les ajustements restent audités, le complément au minimum est explicite. Les règles de vente admissible, la clôture, le report et la remise restent propres à la version. Le décompte sépare les places vacantes du Top 10 et la surprise sans candidat. Un relevé sans ventilation vérifiée ne promet aucun plancher. La migration échoue en transaction si les définitions historiques attendues ont changé. Vérifier sur une copie de la base cible avant déploiement.
- **F09.** La projection utilise la fonction de paie du moteur sur des copies des contrats. Elle intègre la dette, les autres salariés et les indemnités éventuelles, à trésorerie constante. En cas de manque, les heures personnelles et le devis de vente restent consultables. Aucun paiement partiel ni vente future ne sont promis.
- **F10.** Le serveur simule la qualité au prochain changement du lot avec le contenant choisi et l’horloge applicable. Avant jury la qualité est indicative. La décision de vente reste celle du devis. Avec la règle professionnelle actuelle, sans bonus et avec quota, le test sur 100 g virtuels donne à 6,50/10 un TTC de jeu de 300 € en CBD shop ou 210 € au grossiste. À 6,49, la boutique refuse et la reprise de base est plafonnée à 30 €. Le surplus à 0,54 €/g est un circuit séparé. Le reçu distingue TTC, retenues et variation de caisse si les montants sont connus.
- **F21.** Le Général explique la surface moyenne des 720 heures réelles, les ventes HT saisonnières et la réputation actuelle. Une perte comptable reste compatible avec des points d’entreprise. Le test ci-dessous isole la paie. Il ne valide ni une stratégie dominante ni la rentabilité d’une saison.

## Comparaison déterministe de reprise

Même sauvegarde fictive, même salariée, même début, accélération ×3 dès l’embauche. Les profils occasionnel, régulier et très présent rouvrent le jeu toutes les 168, 24 et 4 h réelles. Un second passage ne change que le contrat. Aucun tirage, vente, mission, paiement ou autre dépense. Le solde théorique suppose le règlement complet des sommes exigibles.

| CDI, euros fictifs | Dû à 40 h | Dû à 168 h | Solde à 168 h avec 2 000 € | Solde à 168 h avec 10 000 € |
| --- | ---: | ---: | ---: | ---: |
| 7 h/semaine | 504,09 | 2 016,36 | −16,36 | 7 983,64 |
| 35 h/semaine | 2 520,48 | 10 081,92 | −8 081,92 | −81,92 |

Les trois cadences donnent quatre échéances identiques en montant cumulé. La relecture au même instant ne duplique aucune échéance. Un CDD de trois mois teste séparément le solde final et la reprise avec dette. Une comparaison longitudinale complète des stocks, investissements, débouchés et classements reste à mener avant tout rééquilibrage.

## Reproduction

- Vitest, 548 tests distincts dans 22 fichiers. Le fichier de règlement a été rejoué après ajout des cas de divergence du reçu SQL de 0,1 g et de changement de saison.
- PGlite sur schéma synthétique, contributions et retours, report de 61 g, prise en compte unique du socle, deux générations de règlement, correction négative, versement simulé de 27 g, report de 73 g sans candidat, relecture sans second gain. Contrôle des droits sur les 620 migrations de cette branche.
- Chromium local, écran et tactile émulés. Factures, 27 contrôles à 320, 390 et 1440 px, dont nouvel échec et reprise d’un règlement sans double débit. Embauche et rangement à 320, 390, 844 et 1440 px, annulation et refus contrôlés. Le banc historique `audit-storage-placement.mjs` est obsolète (export de composant absent, ancien sélecteur). Le banc `audit-kq-engagements.mjs` monte le composant actuel, avec prévision 6,50 vers 6,49 et contrôle de largeur à la confirmation. Aucune validation sur téléphone physique ni mesure humaine.

```bash
node_modules/.bin/vitest run --maxWorkers=2 src/app/api/arena/placard/energy/route.test.ts src/components/contest/{KqRank,ArenaCustomerRewards}.test.ts src/components/placard/kq-duration-label.test.ts src/lib/{supabase/arena-customer-rewards-backend,arena-customer-rewards,kanab-quest-treasury-tutorial,kanab-quest-staff,kanab-quest-staff-contracts,kanab-quest-staff-production,kanab-quest-staff-weekly,kanab-quest-staff-recovery,kanab-quest-payroll-clock,kanab-quest-commerce,kanab-quest-storage,kanab-quest-prospected-shops,kanab-quest-storage-clock,kanab-quest-storage-placement,kq-overflow-sale,supabase/kanab-quest-commerce-backend,supabase/kanab-quest-energy-backend,supabase/kanab-quest-storage-backend}.test.ts
node scripts/test-arena-prize-funding.mjs
npm run check:supabase-grants
CHROME_PATH=/tmp/chromium node scripts/audit-pay-all-invoices.mjs
CHROME_PATH=/tmp/chromium node scripts/audit-kq-engagements.mjs
CHROME_PATH=/tmp/chromium node scripts/audit-placard-staff-ui.mjs --hiring-outlook
```
