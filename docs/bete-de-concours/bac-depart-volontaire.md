# Une famille peut repartir du bac sans s’éteindre

Dans **Coupe → Habitants**, choisis l’individu par son numéro. Si c’est le dernier, la confirmation le dit. Le déplacement coûte **30 min de travail, 0 €** ; les galeries restent et aucun décès n’est ajouté. Le bac indique **« Déplacés hors du bac »**, pas « Éteints ». C’est un retrait du bac, pas une mise en stock ni un transfert entre bacs.

Dans le même panneau, **Réintroduire** reprend les conditions, l’emplacement et le coût habituels de cette famille. Les nouveaux habitants ont de nouveaux identifiants ; les anciennes naissances, décès et galeries restent dans l’historique. Une remise en état, quand elle est requise, précède l’action. Une famille déplacée ne repart pas seule au prochain relevé.

Le départ complet est visible seulement si le serveur confirme la capacité `canVacateFauna`. Une version serveur précédente continue de protéger le dernier habitant. Ne pas interpréter un indice ancien, un relevé manquant ou un groupe PBI comme des individus sélectionnables.

Tests UI des libellés : `npx vitest run src/lib/kq-bed-observed-population.test.ts src/lib/kq-bed-fauna-overview.test.ts`. Parcours navigateur (transport fictif, composants réels) : `KQ_TEST_VACATE_ONLY=1 CHROME_PATH=/chemin/chromium node scripts/audit-kq-active-bed-worms.mjs`. Suite du bac : `npx vitest run src/lib/supabase/kq-living-beds.test.ts` sur base isolée. Test iPhone physique et production séparés.

## Portrait compact

Quand le dernier individu a quitté le bac, le panneau amène directement la famille concernée et « Réintroduire » à l’écran. Si l’action n’est pas disponible, il affiche la famille et son état sans choisir un autre achat. L’annulation ne retire personne.

Recette : `KQ_TEST_COMPACT_PHONE=1 KQ_TEST_VACATE_ONLY=1 CHROME_PATH=/chemin/chromium node scripts/audit-kq-active-bed-worms.mjs`. Quatre tailles d’écran effectivement visibles, dont un paysage très bas. L’essai couvre l’annulation sans écriture, le même reçu après une réponse perdue simulée, la visibilité et le focus du bouton de retour sans défilement manuel, puis la réintroduction persistée par la fixture. Cette recette ne remplace ni Safari sur iPhone, ni une sauvegarde dans une base de test distante.

## Interface → HTTP → base isolée

`KQ_TEST_HABITANTS_HTTP_BROWSER=1 CHROME_PATH=/chemin/chromium npx vitest run src/lib/supabase/kq-living-beds.test.ts`
rejoue la coupe en 390×664 avec la vraie route médium et le moteur SQL
de la suite. La connexion utilisateur est simulée et la base appartient
entièrement à la fixture. La première réponse de retrait est masquée
après application : la requête est répétée avec le même reçu. Le test
contrôle un seul retrait de 30 min, le coût de la réintroduction (7,50 €
de jeu pour ce bac), les nouveaux habitants après recharge et les galeries
inchangées. Le scénario est annulé après les assertions et ne nécessite
aucun compte, secret, accès Supabase distant ou changement de production.
