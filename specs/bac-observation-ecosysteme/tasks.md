# Recette et reprise

- [x] Repartir du SHA contrôlé, retrouver les trois références et les règles du dépôt.
- [x] Corriger unité, phase visuelle, changements de position liés au rang, actualisation et relevés bornés.
- [x] Raccorder le dessin et l’inspection des segments au snapshot autoritaire.
- [x] Raccorder le catalogue, les commandes, les fiches et le dessin des quatre compagnes.
- [x] Vérifier le rattrapage des galeries et les commandes des compagnes dans PGlite et PostgreSQL 17.12 natif. Achat, taille et règlement vérifiés avec des connexions distinctes.
- [x] Préparer un aperçu privé du Canvas sur deux états fictifs ; test sur iPhone physique à faire.
- [x] Vérifier le lien basilic–puceron dans le seul scénario fictif explicitement typé. [Recette et conditions](recette-basilic.md). Le tirage ordinaire ne tente pas de déterminer une espèce. Journal vérifié sur trois formats Chromium, pas sur iPhone physique.
- [x] [Socle eau](recette-eau.md) : garder la réserve exacte au remplissage de l’olla ; Soins et coupe utilisent la même courbe en solo.
- [x] [Réserve partagée à l’installation](recette-racines.md) : même eau entre compagne en bac et culture pendant 12 jours de jeu ; pot indépendant ; dates préservées à l’arrosage, au changement de phase et au repos.
- [x] [Cycle hydrique et arrosages programmés](recette-cycle-hydrique.md) : demande établie, arrêt au retrait ou à la sénescence enregistrée et absence sans double débit.
- [x] [Arrosage visible par couche](recette-arrosage-couches.md) : un vrai avant/après dans le journal ; aucune reconstruction si la paire manque.
- [x] [Retour de matière des compagnes](recette-matiere-compagnes.md) : le compte d’azote existant est crédité à l’enregistrement, sans effet rétroactif ni nouveau bonus.
- [x] [Racines localisées et chaîne de litière](recette-habitat-racines.md) : eau conservée, concurrence entre racines d’une même couche, et séparation frais/fragmenté/transformé.
- [x] [Agir dans la coupe](recette-agir-dans-la-coupe.md) : plantes photo, plantation à la position touchée, point de départ des habitants et des nouveaux segments de galerie.
- [ ] Reste hors de la version candidate : les autres chaînes compagne–ravageur avec espèces et arrivées explicitement modélisées. Le scénario du seul puceron vert du pêcher ne généralise pas son effet.
- [ ] Mesurer les grands bacs sur téléphone réel et faire tester la compréhension sans guidage.

Script joué en Chrome : `node scripts/audit-kq-bed-warehouse-immersion.mjs`, puis `--companions` (les captures utilisent des données fictives). SQL : `node_modules/.bin/vitest run src/lib/supabase/kq-living-beds.test.ts`. Tests de continuité séparés dans `kq-bed-observation-clock.test.ts`, `kq-bed-habitat-route.test.ts` et `kq-bed-ecosystem-render.test.ts`.
