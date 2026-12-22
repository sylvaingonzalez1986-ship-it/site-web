# Mon commerce · laboratoire de relations B2B (non intégré)

Base : `6d75ec59`. Aucun compte réel, API, migration ni écriture de sauvegarde.
Le changement étudié est **le fractionnement plafonné des livraisons**, non la
création d'une nouvelle source de demande. La date de recontact persiste indépendamment
de chaque récolte. Ni la reconnexion, ni un nouveau lot, ni un changement d'écran
ne doit réouvrir un quota. Les récoltes, finances et prospection utilisent
une seule horloge du jeu.

## Sources et hypothèses

- Règles à préserver : `src/lib/kanab-quest-prospected-shops.ts` (profils, capacités
  250/800/400/600 unités = 25/80/40/60 g, qualités minimales 6,5/7,5/8/7),
  `supabase/migrations/20261204000200_kq_prospected_shop_sales.sql` (une livraison
  par contact/cycle, acquisition et idempotence), `src/lib/kanab-quest-commerce.ts`
  (plafond partagé, disponibilité, contrôles du lot et tarifs).
- Le laboratoire ne reproduit pas tout le moteur : il n'exécute pas la quote réelle.
  Il utilise le repère brut éligible actuel, 3 €/g TTC contre 2,10 € TTC au
  grossiste, soit 250/175 centimes HT/g et 75 centimes de prime. Les événements,
  tarifs alternatifs, plafonds glissants, qualité évolutive et frais éventuels
  du vrai moteur restent hors périmètre. En production, ne pas introduire
  ces tarifs comme des constantes nouvelles.
- Même scénario déterministe, 4 contacts déjà acquis à Caen, une dépense de
  prospection initiale (165,20 €), trésorerie fictive initiale 500 €, et 3
  époques d'autorisation de budget, espacées artificiellement de 60 jours.
  Chaque époque reçoit des lots **déjà mûrs et vendables**
  (15/40/70/100/55 g, qualités 6,8/7,6/8,2/7,3/8,5, dates J1/8/18/22/30).
  Ces dates ne sont pas un calendrier de récolte ou de production recommandé.
  Les profils partagent le même état initial, mais consultent les commandes
  tous les 7/3/1 jours de jeu.
- Plafond nominal global 500 g par époque (4 partenaires, multiplicateur 1,
  événement normal) dans cette fixture. Contact individuel capé à sa
  capacité initiale entière ; le total nommé ne peut dépasser 205 g/époque.
  Les autres offres B2B partageront le plafond réel : scénario quota serré
  testé à 15 g ; aucun nouveau panier global. Le grossiste de ce modèle
  accepte les lots de référence restant depuis 14 jours, sans limite ;
  en vrai, son quota devra également être respecté.
- Achat de contacts et renouvellement de marché non simulés ; aucun revenu
  gratuit, mais pas de coût de livraison marginal, de travail, de loyer,
  de production, de pertes de stockage ou de fiscalité autre que la
  conversion HT. Tous les calculs en grammes entiers et centimes entiers,
  non dans la granularité native en décigrammes. Ce n'est ni une prévision
  économique ni une validation des prix par de vrais commerçants.

## Candidat

1. Une époque budgétaire autoritaire existante ouvre au plus une fois un
   reliquat par contact acquis. Une transition de récolte ne déclenche
   elle-même aucun crédit ni aucune nouvelle date de recontact.
2. Chaque livraison acceptée réduit le stock et le reliquat de ce contact
   et le budget B2B partagé. Refuser si lot inadmissible, prix invalide
   dans le vrai moteur, quota ou stock insuffisants. Échéance fixe de
   recontact à la date effective + 7 jours de jeu, **paramètre d'essai**.
3. Un recontact ouvre uniquement l'accès au reliquat; tant que ce reliquat
   est nul, aucune quantité nouvelle. Les fenêtres manquées ne s'empilent
   pas. Le changement de l'époque budgétaire ne supprime pas le délai
   de recontact. Si une époque est remplacée, les reliquats non livrés de
   l'ancienne époque ne se reportent pas.
4. Si le joueur ne souhaite pas fractionner, le comportement reste celui
   d'une vente unique. Idempotence à payload identique et refus d'une
   clé réutilisée avec contenu différent.

Le délai de 7 jours est un choix de recette hebdomadaire en temps **jeu**,
pas une valeur calibrée. Les variantes 3/7/14 jours atteignent les mêmes
615 g à 180 jours dans cette fixture et les jours de récupération de
la prospection sont identiques. Ce scénario ne discrimine donc pas ces
cadences : **ne pas activer de nouvelle cadence réelle** avant une recette
avec autres rythmes de disponibilité, coûts de livraison, aléas et quotas
glissants. Il ne faut pas multiplier le temps de jeu par un nouveau facteur
commerce ni réutiliser l'horloge des duels.

## Reproduction

```sh
node scripts/simulate-kq-merchant-relationship.mjs
node scripts/simulate-kq-merchant-relationship.mjs 3
node scripts/simulate-kq-merchant-relationship.mjs 14
node --test scripts/simulate-kq-merchant-relationship.node-test.mjs
```

Résultat du candidat 7 jours : 7 tests réussis, aucune dépendance.
Les tableaux comparent les deux bras, **ancien → candidat**.

| Profil | Horizon (j jeu) | Masse B2B (g) | Masse grossiste (g) | Stock (g) | Livraisons B2B | Trésorerie finale (€ HT) |
|---|---:|---:|---:|---:|---:|---:|
| Débutant | 30 | 155→195 | 0→0 | 125→85 | 4→6 | 722,30→822,30 |
| Débutant | 90 | 280→400 | 125→75 | 155→85 | 8→13 | 1 253,55→1 466,05 |
| Débutant | 180 | 405→615 | 435→225 | 0→0 | 12→21 | 2 108,55→2 266,05 |
| Régulier | 30 | 125→195 | 0→0 | 155→85 | 4→6 | 647,30→822,30 |
| Régulier | 90 | 250→400 | 155→75 | 155→85 | 8→13 | 1 231,05→1 466,05 |
| Régulier | 180 | 375→615 | 465→225 | 0→0 | 12→21 | 2 086,05→2 266,05 |
| Expérimenté | 30 | 125→205 | 0→0 | 155→75 | 4→7 | 647,30→847,30 |
| Expérimenté | 90 | 250→410 | 155→75 | 155→75 | 8→14 | 1 231,05→1 491,05 |
| Expérimenté | 180 | 375→615 | 465→225 | 0→0 | 12→21 | 2 086,05→2 266,05 |

À 180 jours, 840 g reçus et 840 g vendus dans chacun des bras, toujours
à stock final nul. Le plafond nommé est exactement 3 × 205 = 615 g.
La prime de prix totale candidat est 461,25 €, contre 303,75 € ou
281,25 € selon le profil. Le candidat ne crée donc pas de quantité
vendable, mais récupère du quota qui était perdu par une livraison
partielle unique. Son avantage brut à 180 jours (157,50–180 €) serait
annulé par un coût unitaire moyen supplémentaire des neuf livraisons
de 17,50–20 €. À horizon court, la différence de liquidités inclut la
valeur du stock non vendu et ne doit pas être assimilée à du profit.
Trésorerie minimale : 334,80 € dans tous les cas (aucune autre dépense
modélisée, donc ce résultat n'évalue pas la faillite du joueur).

Seuil de récupération du coût de Caen par la seule prime : 221 g
(arrondi à l'entier supérieur), soit neuf ventes de 25 g si le seul
contact est de ce type. Dans le scénario quatre contacts, jour de
récupération ancien→candidat : débutant 78→71, régulier 79→70,
expérimenté 78→68. Aucun avant J30.

## Intégration future, sans remodeler les sauvegardes

- Garder les identifiants stables de ville/contact et la prospection acquise.
  Ajouter un état relationnel versionné séparé (contact, époque
  de capacité autoritaire, unités effectivement livrées, prochaine date),
  pas une remise à zéro. Un ancien contact marqué servi reste fermé pour
  son époque si la quantité historique ne peut être reconstruite avec
  certitude à partir du reçu/quote existant. Aucun crédit historique.
- Utiliser l'horloge canonique de la simulation et son temps projeté au
  serveur ; une seule transition de l'époque de demande existante,
  distincte de l'arrivée d'un lot. L'échéance de recontact sert uniquement à
  refuser/autoriser une nouvelle demande sur le reliquat. Vérifier la
  capacité agrégée glissante réelle et ses unités équivalentes ; ne pas
  remplacer ces mécanismes par l'hypothèse 60 jours/500 g du laboratoire.
  Si l'autorité actuelle de quota dépend précisément de la récolte, sa
  modification demande une spec séparée et une mesure de capacité à
  horizon égal ; aucune nouvelle époque définie ici.
- Conserver les quotes, validations serveur de propriété/qualité actuelle,
  prix, maturité, stock et plafond partagé. Relecture au moment de la
  vente sous verrou transactionnel et même clé idempotente couvrant
  stock, débit du reliquat, budget partagé, reçu et trésorerie.
- Tests indispensables avant toute activation : ancienne sauvegarde,
  campagne identique rejouée, campagne tardive, expiration quote,
  deux sessions PostgreSQL et concurrence entre clients/commandes
  génériques, qualité qui se dégrade après quote, stock partagé avec
  vente grossiste, écarts d'arrondis natifs, rattrapage après absence,
  horloge pause/reprise et non-interaction avec le vrai classement.
  Les tests Node n'éprouvent pas des connexions PostgreSQL concurrentes ;
  ils prouvent uniquement les invariants de la transition séquentielle.
- Recette interface : date de reprise lisible, « X g restant sur Y g »,
  choix quantité, coût/temps de livraison avant confirmation, motif clair
  si refus. Déploiement éteint par défaut, pas de réattribution rétroactive,
  activation graduelle seulement après autorisation.
