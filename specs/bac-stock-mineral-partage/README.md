# Réserve minérale partagée du bac : reprise privée

Le jeu distingue le dernier bilan du plant principal et le stock tiré du registre du bac. Sans bilan de stade, le cadran et le menu Nutrition utilisent le stock, en conservant la différence entre un zéro relevé et l’absence de donnée. La section Sol montre les transferts cumulés aux compagnes si le registre les porte. Les archives de bilans restent inchangées.

## Contrat du moteur au repos

- Points de jeu par surface du bac. Le coefficient de chaque espèce convertit une augmentation de biomasse simulée en milli-points demandés, avec report de la fraction. Aucun transfert ne part d’un pot séparé, d’une plante en sénescence ou d’une croissance nulle. Aucune fixation d’azote n’est supposée. Ces cinq profils sont des réglages de jeu, pas des dosages ni des mesures scientifiques transposables.
- Le pas reprend les 14 400 secondes effectives du moteur des compagnes. Le calcul utilise les plantes identifiées et les conditions du projecteur déjà existant, non les données envoyées par le joueur. Le débit entier est plafonné au **stock disponible déjà comptabilisé** (ni réserve lente ni apport simplement prévu).
- Le débit déplace, sans créer ni perdre de points, `available` vers `companionUptake`. Ce dernier est **un cumul des transferts**, et ne prétend pas mesurer les minéraux encore présents dans la biomasse après une taille, ni un recyclage. Le détail du jour garde par identifiant et élément le demandé et le débité. La priorité v1 est stable par position puis identifiant. Le manque n’est pas encore réinjecté dans la croissance.
- La fonction interne verrouille la ligne du bac, borne le rattrapage à 12 pas et enregistre le reçu et la fin du pas atomiquement. Une relecture ou un deuxième appel au même instant ne débite rien. Absence, actions courantes et sorties de culture doivent respecter le même ordre de prélèvement avant tout déploiement.
- La migration est inactive par défaut, ne modifie aucun registre historique et ne donne aucun droit public, authentifié ni service à cette fonction. Pas de cron ni de déclenchement web dans ce lot. Un bac non inscrit, une culture active ou un état déjà avancé sans reçu est explicitement refusé. **Il reste à raccorder le rattrapage aux mutations du sol et aux bilans actifs.**
- Le premier bilan d’une nouvelle culture doit reprendre le solde de son bac après les retraits déjà scellés. Les premiers bilans ne relisent pas une ancienne estimation saisie côté interface.

## Vérification

Sur données fictives. Avec les dépendances du projet :
```sh
npx vitest run src/lib/supabase/kq-companion-mineral-rest.test.ts src/lib/kq-bed-nutrient-dial.test.ts src/components/placard/KqBedResourceReading.test.ts
npx vitest run src/lib/supabase/kq-living-beds.test.ts
npm run check:supabase-grants
CHROME_PATH=/chemin/vers/chromium node scripts/audit-kq-bed-warehouse-immersion.mjs --mineral-stock
```

Le test SQL ciblé contrôle une croissance déterministe fournie par le banc (pas une preuve agronomique). Le scénario sol vivant charge les vraies migrations antérieures, puis vérifie la croissance d’une compagne et le passage au premier bilan du plant. L’audit navigateur suit les composants réels depuis l’Entrepôt avec réponses fictives, pas un compte joueur en production. Une validation sur Safari iPhone physique reste distincte.

## Candidat de raccordement à la culture active (non activé)

La seconde migration prépare le débit des compagnes avant le bilan du plant principal, y compris avant le règlement de l’irrigation provoqué par l’ouverture de ce bilan. Le plant principal part du stock restant ; seules ses références de calcul changent sur les bacs explicitement inscrits. Les anciennes lectures, les cures, l’azote de surface et les réserves mycorhiziennes restent dans leurs comptes propres. Un rejeu ne prélève rien de plus. Plusieurs nouvelles étapes dans une seule écriture et un bilan hors ordre sont refusés sur un bac inscrit ; le serveur normal règle les étapes une par une.

**Pas d’activation à ce stade.** Il faut encore conserver les étapes déjà projetées lors d’une intervention qui déplace l’horloge des compagnes avant le prochain bilan (arrosage, taille/retrait, rempotage, etc.), vérifier l’enchaînement réel sur ces gestes et étudier l’inscription des bacs existants sans prélèvement rétroactif. Le traitement régulier des bacs au repos n’est pas raccordé à une tâche serveur. Un blocage sûr en recette n’est pas acceptable pour une culture de joueur en production.

## Rattrapage des gestes et des bacs au repos (non activé)

Le projecteur garde un témoin compact de croissance par plante et par pas lorsque le bac est inscrit. Un arrosage peut avancer l’état physique sans perdre les étapes non encore prélevées ; le règlement consomme les témoins datés et les retire de la file après création des reçus. Une lacune explicite n’est jamais convertie en croissance nulle. Un pot n’entre pas dans la file et la taille ultérieure ne change pas les témoins déjà enregistrés.

Le nouveau worker de repos borne chaque invocation à dix bacs et quatre pas par bac, et ne lit que les bacs inscrits sans culture. Il saute les lignes déjà verrouillées et espace les tentatives bloquées. Son entrée Vercel est protégée par le secret de tâche ; aucun identifiant de joueur ne sort. Tant qu’aucun bac n’est inscrit, cette tâche n’active ni ne débite rien.

Avant mise en service : définir une inscription forward-only (aucun demi-pas antérieur ni ancien relevé à réécrire), rapprocher l’ordre des apports crédités et des bilans en retard, puis vérifier un cycle complet connecté de la version cible avant la migration et l’activation. Les migrations locales seules ne constituent pas une activation.

## Bascule datée et réserves au bon moment

La politique de déploiement est **vide lors des migrations**. Une mise en service explicite date la politique ; le worker inscrit ensuite les bacs compatibles sous verrou. Un bac avec une ancienne fenêtre d’ouverture en attente, en fin de cycle, sans profil des trois bilans ou avec un compost encore à régler est différé. L'inscription projette la plante à la date courante selon l'ancien moteur, ne prélève rien, et ignore le fragment de pas commun qui a commencé avant l'inscription. Les anciennes lectures ne sont pas recalculées. Un refus d'inscription ne bloque pas la partie.

Après inscription, les recettes de compost, de sortie de culture et de libération des tranches restent les mêmes. Leur remise en stock garde une date : le règlement d'un ancien pas ne peut pas dépenser un apport qui n'était pas encore accessible. La tâche de repos clôt un compost acheté par le mécanisme existant, sous verrou, avec son reçu et sa date habituels ; le résultat n'est ajouté qu'une fois.

Le contrôle de publication compare l’arbre entier à la recette, rejoue l’accès Entrepôt → Mon bac → Nutrition → Sol en émulation et alimente l’essai avec un registre fictif sorti du moteur SQL. L’activation consiste ensuite à insérer la politique une seule fois après migrations et déploiement, à vérifier que l’inscription ne change ni stock ni bilan, puis à vérifier les prélèvements au prochain relevé. Aucun prélèvement instantané n’est attendu au moment de la bascule.

En cas d’incident après la bascule, mettre la politique en pause (paused=true) plutôt que d’effacer les curseurs. Les bilans du plant continuent de partir du stock réel ; seuls les nouveaux prélèvements des compagnes et les inscriptions s’arrêtent. Pour reprendre après une pause, fixer la date de démarrage de chaque bac déjà inscrit à l’heure de reprise avant de lever la pause, sous verrou. Ainsi les intervalles non joués ne sont pas facturés a posteriori.
