# Suivi du chantier

## Préparation

- [x] T01 — Restaurer l'export privé et l'historique exact ; vérifier l'empreinte de l'archive et l'import du bundle dans un dépôt témoin. R11.
- [x] T02 — Restaurer séparément les 27 corrections précédentes, commit `280650108559b00434ae836e7bddc203d5d4571a`, et vérifier les 4 435 empreintes de l'audit. R10/R11.
- [x] T03 — Lire AGENTS.md, le contexte Next installé et les contrats ; sélectionner `specs/ecosysteme-bac-2026-12-18`. R1–R11.

## Réalisation parallèle sur fichiers distincts

- [x] T04 — Reçus N et sauvegarde mycorhizienne complète, migrations 090000/090001 et tests RPC. R1/R2.
- [x] T05 — Registre minéral persistant, conversion et transferts finis, migration 091000 et validateur. R3/R4/R7.
- [x] T06 — Réseau alimentaire, carbone, résidus et proies, migration 092000 et chemins incidents. R5/R6/R7/R8.

## Intégration

- [x] T07 — Types du snapshot et consultation des résultats dans les panneaux 2D existants. R10 ; dépend T05/T06.
- [x] T08 — Scénarios combinés, conservation, parité, doublons, compatibilité. R1–R9 ; dépend T04/T05/T06.
- [x] T09 — Contrôles de types, permissions, build normal et parcours mobile synthétique ; consigner les limites. R10/R11.
- [x] T10 — Revue croisée, commits cohérents et import du cœur dans un dépôt témoin ; preuves, hashes et bilan. R11.

## État

Les 148 tests ciblés et d’intégration passent sur les quatre migrations. Après correction de la suppression physique, les deux suites SQL concernées ont été rejouées : 71 tests passent. TypeScript complet et permissions SQL réussis. Le build normal Turbopack a été interrompu avec le code 137 ; le build complet Webpack a réussi. Cinq erreurs de lint préexistaient sur `2806501` ; elles sont corrigées et les trois fichiers concernés passent ESLint. Le lint global complet n’a pas été relancé après ce correctif ciblé. Les parcours Chromium des panneaux et de la maquette isolée ont été rejoués, avec données fictives. Aucun accès de production.

Sylvain a ensuite autorisé la publication de la branche publique. La publication se fait sur `astra/ecosysteme-bac-2026-12-18`, avec correspondance des commits et comparaison exacte des arbres de livraison (deux illustrations de documentation conservées dans l’annexe graphique) ; `master` et la production restent hors de cette opération. Le registre de publication et la référence distante donnent l’état de livraison.
