# Plan d'implémentation

## Base et autorité

Next.js 16.4.6, React 19.2.3, TypeScript, PostgreSQL/Supabase ; PGlite 0.5.8 pour les données fictives. Les règles faisant autorité restent côté serveur. Les migrations historiques sont conservées ; les nouvelles migrations s'appliquent dans leur ordre. Les permissions explicites suivent AGENTS.md. Aucun identifiant de production n'est nécessaire.

## Lots et propriétaires

1. Agent Astra 6.3 transactions : migration `20261218090000_kq_bed_transaction_integrity.sql`, migration de déplacement `20261218090001_kq_bed_relocation_mycorrhiza.sql`, validateur des relevés N, tests ciblés et hooks minimaux des fixtures existantes. Reçus N cumulés à l'échéance, sans double crédit. R1/R2.
2. Agent Astra 6.3 stocks : migration `20261218091000_kq_bed_resource_ledger.sql`, `src/lib/kq-bed-resources.ts`, tests de stocks et cycles. `resource_ledger` v1 dans le bac : ouverture, disponible, réserve lente, entrées, prélèvements végétaux, exports et curseurs observés. R3/R4/R7.
3. Agent Astra 6.3 biologie : migration `20261218092000_kq_bed_food_web.sql`, `src/lib/kq-bed-food-web.ts`, chemin des incidents/auxiliaires et tests. `food_web` v1 dans l'habitat conserve le carbone de jeu entre matière, mycélium par couche, dormance, faune, hôte, symbiose, résidus, respiration et exports. R5/R6/R7/R8.
4. Coordination : types du snapshot, présentation dans les panneaux actuels en 2D, tests d'intégration, documentation, commits et transfert. R9/R10/R11.

La coordination seule change le dossier actif ou crée les commits. Les agents communiquent leur schéma avant les changements partagés. Le grand test SQL existant n'est pas modifié simultanément par plusieurs intervenants.

## Décisions

La conversion de R préalloue le total fini des anciens paliers au lieu de renouveler un budget à chaque culture. Le disponible initial garde le budget du palier courant ; les transferts depuis la réserve lente sont bornés et tracés. Ce choix limite le changement d'économie tout en supprimant la création implicite de ressources.

Les anciennes informations insuffisantes ne sont pas transformées en mesures précises rétroactives. Un état versionné documente sa provenance legacy. Les comptes d'azote de surface existants sont conservés comme sous-compte et ne doivent pas être payés une seconde fois lors de la conversion.

Le coût C de la symbiose et l'accès P sont reliés par un cumul d'accès proposé par l'habitat et un cumul réellement consommé par le registre minéral. Le transfert est borné par le besoin et le stock ; le signal graphique vient du transfert effectif.

## Vérification

Utiliser d'abord les fixtures du dépôt, des horloges fixes et des profils fictifs. Vérifier les véritables RPC, leurs débits et leurs sauvegardes. Ajouter des assertions de conservation et de parité aux nouveaux états. Vérifier les types, les permissions et la construction normale à l'intégration. Une compilation partielle n'est pas un build complet.

Les contrôles navigateur portent sur les composants joués, avec données synthétiques et dimensions mobiles. Un navigateur émulé ne valide pas Safari sur l'iPhone physique. Documenter les limites des tests PGlite pour la concurrence et les éventuels blocages de l'environnement.

## Transfert

La branche est `astra/ecosysteme-bac-2026-12-18`. Le premier commit de restauration des corrections précédentes reste séparé des nouveaux correctifs. L’import du cœur dans un dépôt témoin a été vérifié depuis la base publique `ef9556cf314f79e5908cdf5e4e3fa33f66db9918`.

Sylvain a autorisé la publication publique après la préparation privée. Utiliser la connexion GitHub disponible pour publier le code et les médias d’exécution vérifiés ; conserver à part les deux illustrations de référence dont le transfert binaire bloque, sans modifier `master`. Consigner la correspondance des commits locaux et publiés, leurs identifiants pouvant changer avec ce transport. Les arbres attendus de livraison excluent uniquement ces deux illustrations, archivées sans modification. Désactiver le déploiement automatique Vercel pour cette branche et vérifier la référence distante après publication. Conserver un bundle de secours avec les commits locaux si nécessaire pour reprendre un historique existant.
