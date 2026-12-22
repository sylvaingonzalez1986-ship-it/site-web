# Mon commerce V7 · intégration réelle des travaux (pilote)

## Règles et portée

- Tout reste dans l'économie fictive de Kanab Quest. Aucun compte de production n'est utilisé par la recette.
- Échéances serveur : 30 min + 5 min de jeu par paquet conditionné ; 8 h de jeu par palier Studio ; 2 jours de jeu pour les articles de collection. La réservation du vrac et des emballages et les prélèvements restent immédiats. La durée n'ajoute pas une seconde consommation d'heures de personnel ; les heures comptées par les règles existantes restent celles du moteur. Seules les références prêtes reçoivent des commandes.
- Une livraison nommée fractionnée conserve le plafond du profil et celui du moteur partagé. Le reliquat n'est rouvert qu'après 7 jours de jeu, sans augmentation ; aucune transition de récolte n'efface le délai. Les anciennes marques de livraison à quantité absente restent saturées dans leur époque originelle.
- Les délais utilisent exclusivement la fonction continue `kq_game_elapsed_deadline`, donc 1 h de jeu = 600 secondes nominales, soit 10 min réelles avant bascule, 3 min 20 s réelles après bascule. Les échéances sont recalculées depuis l'origine et la durée, y compris si une bascule intervient entre commande et réalisation.
- Les stocks de produits dérivés en fabrication sont inclus dans la valeur au coût d'acquisition, comptabilisés une fois, mais pas dans la quantité physique vendable. Les ventes, dettes, frais, TVA, seuils et conditions de progression restent ceux des RPC existants.
- Le serveur termine les travaux en ordre chronologique dans la boucle de règlement existante, sous le verrou transactionnel du propriétaire ; une écriture et un reçu sont validés ensemble. Le traitement d'échéance ne débite rien. Le rappel automatique inclut les travaux dus sans autre activité. Aucun reset, nouveau crédit, publication marketing réelle ou rachat d'invendus.

## Activation contrôlée et retour

Les migrations `20261222230100_kq_named_shop_relationship_pilot.sql` et
`20261222230200_kq_online_work_orders_pilot.sql` laissent les deux capacités **désactivées**. La configuration et les enregistrements privés ne sont pas accessibles via Data API, même à son rôle technique.
L'activation d'un joueur fictif se fait en recette isolée avec `kq_commerce_v7_pilots`; les lignes individuelles ont priorité sur le réglage général.

Après validation séparée et calibration des cadences, le déploiement général des **nouvelles** opérations peut être effectué par une migration administrative explicite :

```sql
INSERT INTO public.kq_commerce_v7_policy(singleton,named_shop_recontact,commerce_work_orders)
VALUES(true,true,true)
ON CONFLICT(singleton) DO UPDATE SET named_shop_recontact=EXCLUDED.named_shop_recontact,
 commerce_work_orders=EXCLUDED.commerce_work_orders;
```

La commande ci-dessus n'est pas exécutée par les migrations pilotes. Les deux booléens sont indépendants. Remettre un booléen à false n'annule ni les réservations déjà payées ni les travaux en cours : ceux-ci sont livrés à leur échéance. Un contact déjà partiellement livré redevient fermé pour son époque si le pilote est désactivé ; aucune quantité ne se recrée.

La durée de recontact de 7 jours reste le paramètre expérimental du laboratoire. Le quota n'augmente pas, mais les revenus peuvent croître grâce au reliquat qui était auparavant perdu ; cela reste à calibrer (voir `commerce-relation-laboratoire.md`). Les délais de fabrication ne créent ni audience ni revenu supplémentaire, mais retardent l'accès au produit ou à l'amélioration achetée. Une seconde lecture indépendante des migrations et le parcours mobile sont indispensables avant activation générale.

## Contrôles réels en recette

`node scripts/test-placard-online.mjs` applique les migrations contre PGlite isolé, sans identifiant ni donnée réelle :
2 085 assertions PostgreSQL réussies, dont ancien contact/ancienne sauvegarde, refus de double paiement, 10 g + 15 g sans dépasser 25 g, délai inter-époque continu, et trois échéances (8 paquets, Studio identité niveau 1, 10 stickers). Un contrôle à 1 ms de la livraison laisse les lots en attente ; aucun crédit de vente n'est acquis avant l'échéance. Le rattrapage hors connexion, la désactivation du pilote pendant un travail payé, le plafonnement du stock et la valeur d'inventaire sont vérifiés. Une politique générale fictive ne retarde pas les anciennes annonces. Les permissions SQL sont vérifiées par rôle.
La recette utilise une seule transaction PostgreSQL embarquée : elle ne remplace pas un essai à deux connexions simultanées en préproduction. Aucun iPhone physique ni compte réel.
