# Retirer un groupe PBI de la coupe
17 décembre 2026 · Candidat privé

Dans **Coupe → Habitants → Auxiliaires PBI**, ouvrir le lâcher choisi puis **Retirer ce groupe · 30 min**. La confirmation rappelle l’auxiliaire, le jour du lâcher, les 30 minutes de travail et 0 €. La dose utilisée à l’origine n’est pas récupérée. Pendant l’attente du bilan, l’action n’est pas disponible.

Le groupe disparaît de la coupe et reste dans **Lâchers terminés** avec la mention « Retiré du bac » ; le journal du bac enregistre aussi le retrait. Le groupe n'est pas mort naturellement. Sa présence et le relais de sa descendance cessent, sans annuler le soin déjà calculé ni effacer les autres groupes. Une silhouette PBI représente un lâcher, pas un individu. Les vers, collemboles et cloportes identifiés gardent leur retrait par individu.

Le serveur vérifie le reçu du lâcher, son bac et sa culture active, le bilan réglé, le jour du jeu et la révision du bac. L'écriture et le débit de travail sont atomiques. Le même reçu de retrait peut être vérifié sans nouveau débit. Les groupes déjà terminés, les lâchers sans cohorte version 2 et les autres bacs ne sont pas modifiés. Les droits suivent les [fonctions de base de données Supabase](https://supabase.com/docs/guides/database/functions) et la voie serveur existante.

Recette navigateur (composants du jeu, données/transport témoins) : `KQ_TEST_PBI_WITHDRAW_ONLY=1 CHROME_PATH=/chemin/chromium node scripts/audit-kq-active-bed-worms.mjs`, 320×640, 390×844, 844×390. Deux lâchers de la même espèce, annulation sans requête, réponse perdue puis même reçu, seul le groupe choisi quitte la scène, « Retiré du bac » après rechargement. Recette de persistance : `npx vitest run src/lib/supabase/kq-living-beds.test.ts` sur PGlite isolé, sans compte de production. Pas de validation Safari sur iPhone physique.
