# Habitants : intercalaires et retrait des excédents

Base de recette : `f365f8129ae0b8af414124951b86fb602f3b922c`.

- Habitants présente Auxiliaires (faune et microbes), Plantes compagnes et PBI. Les gestes de placement et les fiches du bac restent les mêmes.
- Collemboles et cloportes : montrer le recensement des agents suivis par m², et une estimation de la zone à partir de la surface. Les valeurs sont des représentants de simulation, non un comptage agronomique réel. Ne pas déduire une population numérique d'un statut inconnu.
- L'excédent est l'écart de **l'indice de jeu** à sa capacité, et non une mesure réelle d'individus. Pour une famille indexée avec au moins deux habitants vivants suivis, le retrait groupé conserve `max(1, min(n-1, floor(n*capacité/points)))` agents vivants. Le choix est déterministe, les identifiants les plus anciens restent, et l'indice de la famille ciblée revient à la capacité. Si un seul agent est suivi, seule la pression indicielle est corrigée et la présence reste intacte. Aucun décès fictif, aucune création de stock et pas de crédit nutritif instantané. Le moteur de bilan carboné comptabilise le flux sortant au relevé suivant, comme lors d'un retrait individuel.
- 60 minutes du budget de travail **dans le jeu** après confirmation, 0 € fictif. Réutiliser la transaction propriétaire, le verrou de compte, la révision du bac, le journal et le reçu idempotent existants. Un double appui ne doit pas consommer une seconde heure.
- Pour chaque action, le serveur revalide l'excédent et le dernier recensement avant de modifier les animaux et refuse si le nombre à déplacer diffère du devis confirmé. Ne jamais retirer le dernier sujet via cette action.
- Migration additive `20261222111500_kq_bed_remove_excess.sql` ; le client ne propose le nouveau geste que si le serveur annonce `faunaBulkRemoval`. Aucun reset ou changement de compte, aucun déploiement automatique.

Recettes : `KQ_TEST_HABITANTS_TABS=1 node scripts/audit-kq-active-bed-worms.mjs` (simulation des réponses sur 320/390/844 px) ; `vitest run src/lib/supabase/kq-living-beds.test.ts` (moteur SQL isolé).
