# Trajet des nutriments du bac vivant

Depuis la coupe : Journal ou Nutrition → Voir le trajet des nutriments.
Le composant utilise les snapshots de la zone sélectionnée et le bilan de
culture déjà validé côté serveur. Les deux vues sont indépendantes :

- **Libérés** : différence N/P/K des deux relevés du même dépôt, sur le même
  cycle. Pas de flux sur remplacement, régression ou donnée absente.
- **Prélevés** : `rootNitrogen.surfaceTaken`, nouveau relevé du cycle
  courant. Il s’agit du compte commun du sol, pas d’une preuve de provenance du
  dernier dépôt. L’animation aboutit à des points de la géométrie des racines
  visibles. Aucun prélèvement P/K/Mg estimé et aucun changement de barème.

Les points illustrent le flux et leur nombre est plafonné pour la lisibilité ;
les chiffres sont exacts (unités du jeu). Pas de nouvel enregistrement serveur,
pas d’animation automatique à l’ouverture ni à la reprise. Deux observations
sont nécessaires ; l’historique de comparaison appartient à cet appareil.
Safari iPhone physique et sauvegarde connectée de recette restent à vérifier.
La frise illustrée et les autres finitions propres au Site d’aperçu ne sont
pas annoncées comme livrées par ce raccordement.

## Auxiliaires et nouveaux relevés

La phase **Matière** dessine des débris ocre près des cloportes dont le
dernier état est « fragment », ou d’un épigé adulte quand le moteur signale
un brassage accéléré et que le paillage progresse. Les mouvements illustrent
leur activité : la partie ne mémorise pas le trajet de chaque fragment et on
ne leur attribue jamais un point N, P ou K. Un organisme au refuge ou non suivi
n’est pas présenté en train de fragmenter. Les prédateurs PBI et les
collemboles ne se voient pas attribuer ces transports.

Un changement vérifié pendant l’observation ouvre une courte séquence :
matière s’il y a un auxiliaire documenté, libération, puis prélèvement si
chacun est mesuré. Une phase sans flux est omise. Ne rien lancer à l’ouverture,
à la répétition du même relevé, pendant une intervention ou avec la réduction
de mouvement. La relecture volontaire reste disponible dans Journal ou Nutrition.

## Reproduire

Depuis la racine du dépôt, sur une base de test isolée :

```sh
export KQ_CONTINUOUS_BED_WITNESS=/tmp/kq-route-sql.json
npx vitest run src/lib/kq-bed-nutrient-route.test.ts src/components/placard/KqBedNutritionLedger.test.ts src/lib/supabase/kq-living-beds.test.ts src/lib/supabase/kq-root-nitrogen.test.ts
KQ_TEST_FAUNA_FLOW=1 CHROME_PATH=/chemin/vers/chromium node scripts/audit-kq-bed-nutrient-route.mjs
```

Le navigateur monte les vrais composants du bac avec ces snapshots de la
recette SQL et une réponse HTTP locale. Il n’ouvre aucune sauvegarde réelle.
Témoin consoude : +2 N / +1 P / +2 K libérés ; 5 N prélevés du sol.

## Continuité du bilan racinaire dans la coupe

Le rafraîchissement du bac pouvait mettre à jour le paillage sans mettre à
jour le bilan de culture conservé par l’écran Entrepôt. La lecture explicite
de l’habitat de la zone renvoie maintenant le cycle actif du même compte
avec l’heure du serveur et les bilans validés. Elle réutilise le rattrapage des
soins et du calendrier déjà autorisé ; le Journal et la relecture ne lancent
pas d’action. L’ouverture standard de l’atelier ne joint pas ce cycle.

Le témoin fait avancer la culture dans une base isolée et passe par le vrai
gestionnaire de lecture du jeu. Sans session, il ne rend pas les données.
Une autre zone ne reçoit pas le cycle. Répéter une lecture ne débite pas une
seconde fois la réserve. Le navigateur rejoue ces réponses HTTP authentifiées
par une identité fictive, avec un Entrepôt dont le bilan ne se rafraîchit pas :
la coupe doit quand même afficher puis animer les 5 points prélevés. Cela ne
valide pas une connexion Supabase hébergée ni un iPhone physique.

Pour rejouer ce volet, produire le témoin SQL avec le premier bloc de
commandes, puis relancer le navigateur avec `KQ_TEST_CONNECTED_FLOW=1`
(et éventuellement `KQ_TEST_CONNECTED_ONLY=1`).

## Réintroduire et déposer sans retirer le paillage

La roue Nutrition ouvre une recommandation pour la carence sélectionnée : N,
P et K utilisent le profil du catalogue, le stock et le devis du jeu. Si
l’accès aux racines est limité, vérifier l’eau et l’air passe avant l’apport.
Une recommandation propose le maximum libérable, pas une correction promise au
prochain relevé. Le magnésium garde le parcours liquide compatible. L’apport
recommandé figure une seule fois ; les autres matières restent à un toucher.
La validation demande toujours une confirmation avant consommation.

L’apport nutritif est un dépôt distinct : le couvert, sa date et sa
protection ne changent pas. Sept matières sont possibles, une couche
nutritive en décomposition à la fois. Chacune a une courbe d’âge en jeu ; le
signal de faune favorable à la pose peut raccourcir la courbe. Il ne s’agit
pas d’une nouvelle simulation d’humidité de la couche, d’un effet Mg ou
d’une attribution d’un flux à un organisme. Les points N/P/K rejoignent les
comptes existants et ne sont pas crédités une seconde fois après retrait du
couvert, remplacement ou rejeu. La coupe montre séparément les deux
matières.

Depuis Habitants, les résidents déclarés éteints peuvent être réintroduits
pendant la culture pour les bacs compatibles. La commande garde les
conditions du milieu, le devis, le point de départ choisi et les relevés
de la colonie précédente. Une colonie non relevée, simplement faible ou
encore vivante ne peut pas être remplacée ainsi. Le renfort est une autre
commande. Cloportes au repos : même liste de couvertures organiques que le
reste du bac ; la toile seule ne compte pas comme matière organique nourricière.

Migrations locales dans l’ordre `20261217110000`, `20261217111000`.
Recette SQL isolée : appliquer les deux puis rejouer à deux relevés, garder
le couvert en déposant, recharger, réintroduire, enlever le couvert seul et
vérifier le compte d’azote. Recettes des composants effectivement utilisés :
`scripts/audit-kq-bed-topdress.mjs` et
`KQ_TEST_FAUNA_RESEED=1 node scripts/audit-kq-active-bed-worms.mjs`.
Les réponses HTTP du navigateur sont des fixtures ; les tests SQL
exécutent les commandes du jeu. Production, compte réel et iPhone physique
non testés.
