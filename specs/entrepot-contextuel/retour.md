# Retour de l’entrepôt contextuel

[Liaisons des postes, migration 20261128000100](../../supabase/migrations/20261128000100_kq_warehouse_station_links.sql) · [Ordres de soin, migration 20261128000200](../../supabase/migrations/20261128000200_kq_warehouse_care_orders.sql)

## Retour applicatif avec les données en place

1. Mettre en maintenance les écritures concernant les plans, les soins et les préparations. Suspendre les appels au parcours des soins pendant le relevé et attendre la fin des requêtes en cours. La lecture `GET /api/arena/placard/warehouse/care-orders` appelle aussi le règlement des missions et peut débiter une dose échue ou lancer la mission suivante. Figer également les transitions de stade si le relevé doit être strictement identique entre deux instants.
2. Conserver les deux migrations dans leur ordre d’application. Depuis la base isolée de recette, vérifier une version de repli de l’interface qui conserve le serveur actuel, la validation du plan et les API de préparation. Le plan doit préserver la différence entre une clé `zoneIds` absente et un tableau vide. Pour un repli qui retire l’écran de soins, garder les écritures de soins en maintenance jusqu’à rétablissement de l’accès ou prévoir un écran compatible pour reprendre la file. Documenter la pause des soins auprès des joueurs concernés.
3. Faire le relevé en lecture seule ci-dessous, puis tester le changement sur une copie isolée. Vérifier le rejeu d’un ordre confirmé, une mission avec dose réservée, un mélange préparé, deux révisions concurrentes du plan et la coexistence des deux programmes sur le même poste. Vérifier les quantités et reçus par profil sur la copie avant de rouvrir les écritures. Un relevé global identique ne prouve pas à lui seul l’intégrité des registres.
4. Une fois la file accessible de nouveau, reprendre par les parcours serveur habituels. Le serveur règle les missions selon leurs horaires et l’état du plan. Contrôler le statut de la première mission reprise et l’unicité du reçu et du débit. Pendant le repli, les ordres en attente restent enregistrés et leurs doses restent réservées tant que les missions sont éligibles. La pause de l’interface peut retarder l’exécution de la file.

La migration des liaisons change la couverture et protège les mélanges encore réservés lors d’un déplacement. L’ancienne projection de couverture ignorerait `zoneIds` et l’ancien déclencheur de plan pourrait retirer un mélange qui n’est plus desservi. La migration des soins ajoute des missions au registre et sépare les programmes d’eau des mélanges. Revenir à l’ancienne clé de programmation créerait une collision si l’eau et un mélange coexistent. Les missions et reçus gardent l’identité des ordres. Les heures de travail, doses consommées et effets sur la culture ont déjà pu être inscrits dans d’autres registres. Conserver ces écritures, les réservations restantes et les ancrages d’eau ensemble.

## Retour complet à l’état d’avant les migrations

Réservé au cas où un point de reprise cohérent existe juste avant `20261128000100` et où toutes les écritures validées depuis ce point sont absentes ou entièrement rapprochées dans un plan de reprise vérifié. Restaurer d’abord sur une instance distincte avec la version applicative correspondante. Comparer les registres, les révisions et les écritures validées sur l’ensemble de la base, y compris les services sans lien avec l’entrepôt. Toute écriture postérieure au point de reprise disparaît de la restauration tant qu’elle n’a pas été reproduite. Un relevé des soins à zéro ne garantit donc pas la sécurité de cette bascule. Après utilisation de la fonctionnalité, le retour applicatif avec les migrations en place préserve les effets déjà réglés.

## Relevé de contrôle

Exécuter avec un rôle d’administration sur la copie isolée où les deux migrations sont présentes. Le relevé contient uniquement des compteurs. `programmes_melange` inclut les entrées expirées encore présentes. `stock_nutrition` compte les doses physiques avant déduction des réservations. `doses_retenues_soins` compte les réservations portées par les missions en cours ou en file, indépendamment de leur éligibilité au moment de la lecture.

```sql
BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY;
SELECT
  (SELECT count(DISTINCT l.user_id)
   FROM public.kq_warehouse_layouts l
   CROSS JOIN LATERAL jsonb_array_elements(CASE
     WHEN jsonb_typeof(l.state->'stationPlacements') = 'array' THEN l.state->'stationPlacements'
     ELSE '[]'::jsonb END) p
   WHERE p ? 'zoneIds') AS plans_avec_liaisons,
  (SELECT count(*) FROM public.kq_warehouse_cleaning_work WHERE care_status IN ('queued','active')) AS missions_en_cours,
  (SELECT count(*) FROM public.kq_warehouse_cleaning_work WHERE care_status = 'completed') AS missions_terminees,
  (SELECT coalesce(sum(public.kq_supply_count(input_units)),0)
   FROM public.kq_warehouse_cleaning_work
   WHERE step = 'nutrition' AND care_status IN ('queued','active')) AS doses_retenues_soins,
  (SELECT coalesce(sum(quantity),0) FROM public.kq_warehouse_input_stock WHERE code = 'WAREHOUSE-NUTRITION-BASE') AS stock_nutrition,
  (SELECT count(*) FROM public.kq_warehouse_preparation_receipts
   WHERE command->>'action' IN ('enqueue','cancel','reorder','setpoint','station')) AS recus_soins,
  (SELECT count(*) FROM public.kq_warehouse_irrigation_programs WHERE program_kind = 'water') AS programmes_eau,
  (SELECT count(*) FROM public.kq_warehouse_irrigation_programs WHERE program_kind = 'preparation') AS programmes_melange,
  (SELECT count(*) FROM public.kq_runs WHERE warehouse_water_at IS NOT NULL OR warehouse_water_target IS NOT NULL) AS cultures_avec_suivi_eau;
ROLLBACK;
```
