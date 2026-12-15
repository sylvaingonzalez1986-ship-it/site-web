# Recette hydrique : stabiliser le raccord avant de compter les racines

## Correctif du socle

Le remplissage d’une olla ouvre un débit progressif ; il ne verse pas ses litres dans le sol à l’instant du remplissage. La commande prenait la valeur entière de la vue Soins comme nouvelle ancre. Selon la fraction, elle faisait apparaître ou disparaître de l’humidité avant le premier débit. Pour le bac en culture solo, elle conserve désormais l’humidité exacte donnée par la courbe autoritaire. L’écran Soins arrondit cette même courbe. Le devis, le contrôle du seuil, la contenance du matériel, le temps facturé et les trajets historiques des campagnes ne changent pas.

- État : bac de 1 m², réserve de 48,4 points de jeu, même phase, même instant, aucun débit préalable. Témoin avant correction : ancre passée à 48 au remplissage. Après correction, conserver 48,4 ; comparer ensuite au même instant sans diffusion et contrôler un seul reçu en deux sessions.
- Témoins après correction : bac sans compagne, thym dans le bac et même thym en pot. Le gradient, l’affichage arrondi et `waterExact` continuent de dériver de la courbe du bac. Le test relève encore **la même trajectoire pour les trois cas** : la demande des compagnes dans le bac n’est pas prélevée à ce stade. La correction n’ajoute ni valeur agronomique mesurée ni conversion entre points de sol et litres de l’appareil.

## Suite

La réserve ne peut pas être débitée dans le moteur des compagnes et à nouveau dans l’arrosage. Les changements de demande doivent prendre effet à une frontière datée, sans faire passer l’ancre d’eau devant une échéance de soin déjà due. Conserver un témoin sans compagne strictement identique hors de ce correctif, et mesurer `waterExact` sur une fraction près du manque d’eau : comparer répartition, ouverture répétée, rattrapage hors ligne, événement d’arrosage unique et bac voisin inchangé. Le plan du lot recense les raccords actifs et au repos à éprouver avant publication.

Commande PGlite : `node_modules/.bin/vitest run src/lib/supabase/kq-living-beds.test.ts` (53/53 sur le candidat). Même suite sur PostgreSQL 17 avec les variables de la [recette basilic](recette-basilic.md), dont double commande de remplissage sur des connexions distinctes. Les mises en place utilisent des données fictives ; ni téléphone physique ni production ne sont exercés.
