# Bac vivant : la descendance prend le relais
17 décembre 2026 · Lot privé, pas de changement de production

Les générations sont déjà affichées dans la coupe. Deux auxiliaires testent maintenant un effet de jeu supplémentaire : **Stratiolaelaps** pour un foyer confirmé de sciarides, **Orius** pour un foyer confirmé de thrips.

- Le lâcher ciblé et payé garde son reçu et son effet initial. Après le premier relevé où la descendance est complètement développée, elle freine ce même foyer s’il est toujours actif. Maximum quatre points de pression simulée par jour et par foyer. Plafond aussi par cohorte. Aucun cumul le jour d’une dose efficace sur ce foyer. Le relais ne résout pas un foyer seul et ne retire pas les dommages déjà subis.
- Pas de bonus sur une autre cible, ni après la fin du groupe. Sans proie compatible restante, aucun relais. La prévention générique reste une action séparée. Un lâcher fait à l’aveugle peut être observé mais n’obtient pas de protection automatique. Les autres espèces et les anciens lâchers conservent leurs règles. Aucun changement de prix, de calendrier, de stock, ni de migration.
- Dans la coupe, le joueur lit la date du dernier effet enregistré en ouvrant l’auxiliaire. La vitalité n’est ni un nombre d’insectes ni un diagnostic. Les valeurs sont des réglages de gameplay, pas une mesure biologique ou une recommandation pour la culture réelle.

## Recette reproductible
`KQ_PBI_CYCLE_WITNESS=/tmp/kq-pbi-relay-sql.json npx vitest run src/lib/kq-pbi-relay.test.ts src/lib/kq-pbi-cohort.test.ts src/lib/kq-bed-pbi-reading.test.ts src/lib/kanab-quest-incident-schedule.test.ts src/lib/kanab-quest-incidents.test.ts src/lib/supabase/kq-incident-offline-sql.test.ts`
`KQ_TEST_PBI_ONLY=1 CHROME_PATH=/chemin/chromium node scripts/audit-kq-active-bed-worms.mjs`

Cas de jeu isolés : pression initiale identique, version antérieure, lâcher aveugle, disparition de la cible, nouveau foyer, second bac, rattrapage et répétition de reçu. Le navigateur monte le vrai composant de la coupe avec une partie témoin ; pas de connexion à une sauvegarde hébergée ni de Safari sur iPhone physique.

## Autorégulation et retrait : état retrouvé après vérification

- **Résidents.** Les indices de vers de surface, collemboles et cloportes convergent vers la capacité du milieu ; la vie suivie individuellement réagit séparément (ressources disponibles, activité et reproduction). L’option **Coupe → Habitants → Réduire l’excédent** n’apparaît que si le serveur confirme un excès dans le bac. Elle remet les indices concernés à leur capacité, débite 30 min de travail, ne débite pas d’argent et garde les individus identifiés et les galeries. Les vers de profondeur n’utilisent pas cet indice. Les populations déjà éteintes ne sont pas candidates.
- **Lâchers PBI.** La vitalité et la descendance décroissent si le signal de proie compatible disparaît. Il n’existe pas encore de quantité de proies partagée entre lâchers, ni d’action pour retirer un lâcher précis ; ne pas assimiler le bouton d’excédent à un retrait d’individus.
- **Suite de conception.** Si l’on veut une surpopulation visible, faire partager le même budget fictif de nourriture aux cohortes d’une espèce et d’un foyer, sans exposer de diagnostic caché. Comparer un lâcher et deux sur les mêmes relevés, résultat borné par la nourriture disponible. Une option distincte de déplacement ciblé doit diminuer la population réellement représentée, sans effacer l’historique, avec confirmation à 0 € et débit unique du temps de travail. Ne pas remplacer le plafonnement actuel sans vérifier que les sauvegardes anciennes restent cohérentes.

## Refonte appliquée ensuite : priorité aux individus et à la nourriture

**Dans la coupe**, toucher un animal vivant (ou choisir son numéro dans Habitants), puis **Déplacer · 30 min**. La confirmation nomme l’individu, affiche 30 minutes de travail et 0 €. La coupe retire uniquement le n° confirmé à la lecture suivante. Les galeries, les autres familles et les compteurs de naissance/mort ne sont pas modifiés par le geste. Le journal conserve l’identifiant du déplacement. Le serveur refuse le dernier habitant de la famille dans ce lot, un ancien relevé, une cible non suivie et un bac qui attend sa remise en état. L’ancien bouton d’indice est réservé au cas où la surpopulation d’indice ne permet pas de choisir plusieurs vrais animaux de la famille.

**PBI** : les nouveaux lâchers confirmés partagent une ration fictive à l’échelle de leur foyer. La mention « Nourriture limitée » vient du moteur ; manquer une ration peut réduire la vitalité et suspend le relais des descendants à ce relevé. La capacité du foyer n’accorde aucune prévention magique, et aucun individu n’est inventé dans une cohorte. Enlever à la main un groupe PBI entier reste distinct : pas de commande ni de promesse pour ce lot.

Recette navigateur, vrais composants et transport de test : `KQ_TEST_INDIVIDUAL_ONLY=1 node scripts/audit-kq-active-bed-worms.mjs`, puis `KQ_TEST_RATIONS_ONLY=1 node scripts/audit-kq-active-bed-worms.mjs`. Recette base : `npx vitest run src/lib/supabase/kq-living-beds.test.ts` (migrations ordonnées, utilisateur fictif). Toujours exécuter la suite complète du bac : son montage SQL est séquentiel. Hors production.
