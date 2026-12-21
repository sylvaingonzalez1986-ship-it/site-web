# Magnésium : provenance et recyclage

## Lot affichage, sans migration

Mon bac → Coupe → Nutrition → Sol → « Magnésium · d’où vient-il ? ».
Les nombres viennent du registre du bac, même sans plante principale. Une
projection est distinguée d’un relevé ancien. Le bilan d’absorption n’est
présent que pour une culture en cours et un stade documenté. Un complément
reconnu à ce stade n’est pas présenté comme la dernière entrée du bac :
le registre conserve des cumuls, pas une chronologie des entrées.

## Raccord suivant, non activé

Le compteur historique de résidus est un indicateur organique, et non une
masse de Mg. Ranger après une récolte ou poser un paillage « résidus » peut lui
donner la même valeur. Le registre minéral verse actuellement le Mg de la
culture close au compte des sorties sans distinguer le devenir des tissus.
Ni ce compteur, ni le carbone, ni le cumul des compagnes ne permettent de
retrouver avec certitude le Mg contenu dans un nouveau lot de résidus.

Avant toute restitution, il faut capter l’origine et la quantité suivie
lorsqu’un tissu sort de la plante, avec un reçu lié à la culture et au bac.
La part laissée au bac passe du compte « plante » à un compte « résidus
en attente », celle réellement emportée passe en « sorties ». Seule une
décomposition réglée peut faire passer des points du compte « résidus en
attente » au disponible. Une lecture, un rejeu ou une reprise après
reconnexion ne crée aucun point et ne renouvelle aucune échéance. Un résidu
ancien sans provenance ne reçoit pas de crédit rétroactif. La règle
d’attribution aux tissus doit être documentée comme convention de jeu,
jamais déduite d’un nombre générique de poignées, ni d’une dose réelle.

Contrat : Mg initial + entrées externes = disponible + réserve lente +
dans la plante + résidus en attente + sorties + prélèvements des compagnes
(non réaffectés dans ce lot). Tester à état initial identique : matière
rendue ou exportée, deux gestes identiques, absence puis reprise, retrait
avant maturité et ancien bac. Ajouter des vers n’est pas une entrée de Mg.
Il faut suivre ces flux côté serveur avant de les représenter en animation.

## Sources

- Gransee et Führs, mobilité et disponibilité du Mg du sol :
  https://doi.org/10.1007/s11104-012-1567-y
- Morad et Bernstein, besoin en croissance et en floraison en milieu
  contrôlé : https://doi.org/10.3390/plants12142676 et
  https://doi.org/10.1186/s42238-025-00358-9
- Synthèse sur la dynamique du Mg dans la litière :
  https://www.sciencedirect.com/science/article/pii/S0016706120325118

## Recette exécutable

`recette-recyclage.sql` ne s’applique jamais à Supabase : le banc installe
son schéma fermé dans une base jetable. Il part du prélèvement du vrai
registre au terme de la culture témoin. Le contenu exact de deux points de
Mg dans les tissus conservés est une donnée **fictive du test**, pas une
proportion imposée aux cultures. Le reste sort du bac. Tant que les résidus
sont en attente, aucun point n’est disponible. Leur retrait avant échéance
exporte le Mg qui restait ; le retour au sol a lieu uniquement à échéance,
à la date inscrite sur le lot. Une lecture peut projeter le transfert sans
l’écrire. Les relectures ne recréditent pas la réserve. Le prochain relevé
racinaire reprend le même calcul qu’avant, mais avec le stock disponible.

Le test est appelé par `src/lib/supabase/kq-living-beds.test.ts` sous
« conserve les quatre ressources du bac au fil des cultures ». Cette recette
ne modifie aucune fonction du jeu. Avant de raccorder le prototype, obtenir
la part de Mg effectivement imputable aux tissus dans le moteur, définir le
devenir des résidus au rangement, puis appliquer le crédit à sa date dans
le rattrapage des compagnes. Ne pas extrapoler à partir des unités actuelles
de paillage, de carbone ou d'un ancien reçu non attribué.

## Attribution proposée V1 et preuve

Le prototype peut remplacer la quantité fictive par le résultat de
`previewKqHarvestMagnesium`. Le serveur de recette utilise le même état
botanique final que le reçu de récolte. V1 donne un poids nominal de jeu
à chaque feuille encore attachée, axe développé et site floral, avec un
compartiment de structure basal non restitué. Ce n'est ni une mesure de
biomasse, ni une concentration de Mg. La part mise en attente est l'entier
inférieur de (points Mg réellement prélevés × poids des feuilles conservées /
poids total). Le reliquat reste non retourné. Une feuille coupée plus tôt
est hors périmètre : ne jamais lui accorder un deuxième crédit au bilan.
Un retour explicite est requis. Une culture sans reçu botanique compatible,
morte, en cours ou provenant d'un autre bac ne reçoit pas d'attribution.
La convention et l'écriture SQL sont éprouvées ensemble par la recette
isolée, sans changer l'ancien reçu botanique, la vente ou le rendement.
Le raccord au rangement et à l'horloge de consommation réelle des
compagnes reste distinct. Aucune activation ni migration distante.

## Rangement et rattrapage des compagnes

`recette-rangement.sql` enveloppe le véritable `rpc_kq_medium` dans une
base jetable et n'accorde aucun droit à un rôle de l'application. La suite
enregistre une attribution de récolte fictive dans un registre privé. Elle
distingue la décision de laisser cette nouvelle récolte sur le bac de
l'ancien paillage qui peut être déjà en place. Une commande rejouée garde
la date d'origine ; un ancien bac sans reçu ne reçoit pas de crédit.

Le retour retranche les points des sorties du même bac et les réintroduit
dans son disponible, sans créer d'entrée. Le blocage daté déjà utilisé par
le moteur des compagnes empêche une consommation avant échéance même si
un rattrapage traite des jours antérieurs après avoir libéré les résidus.
La recette compare les prélèvements sur douze relevés joués séparément
ou d'une traite. Le cas « résidus ensachés » ne restitue rien à ce bac ;
leur réemploi ailleurs n'est pas suivi dans cette recette.

Ce n'est pas une migration activable. Il reste à faire créer le reçu par
la transaction serveur de récolte et à mettre le traitement dans les
points d'entrée réels (rangement, retrait, semis, relevés et worker), avec
l'horloge de production, le partitionnement des droits et l'activation
explicite des nouveaux lots. Une simple lecture ne doit rien appliquer.

## Candidat serveur, désactivé par défaut

Migration `20261221125000_kq_mg_residue_receipts.sql`. La transaction
du Séchoir crée le reçu à partir du Mg réellement débité et des poids
calculés côté serveur. Un devis refusé ne donne pas de reçu. À l'activation,
seules les cultures semées depuis l'instant UTC fourni par
`KQ_MG_RESIDUE_PILOT_FROM`, avec reçu botanique et registre partagé compatible,
peuvent en créer. Sans ce réglage, aucun reçu nouveau. Les anciennes archives
ne sont pas modifiées. La remise au sol utilise les relevés/worker des
compagnes et n'est pas déclenchée par la seule lecture du menu Sol.
La gestion des résidus ensachés dans un autre bac est hors périmètre.

Ordre de mise en service : vérifier les définitions de la base cible,
installer la migration, déployer avec le réglage absent, puis activer une
cohorte datée distinctement. En cas d'arrêt du pilote, retirer le réglage :
ne pas supprimer les reçus déjà créés, laisser la lecture et le traitement
des lots existants se terminer. Pas de correction rétroactive des sols.

En revue : le nombre historique d'unités de résidus est un indicateur grossier
d'action (plafonné à quatre), pas un compte de matière ni un plafond de Mg.
Le choix de compostage manuel ne sait pas isoler un lot : les échéances
sur les reçus encore en attente sont donc reportées, si nécessaire, à la
date de la transformation confirmée. Un reçu déjà exigible n'est ni
repoussé ni crédité une deuxième fois.

Ce déploiement transporte le calcul, mais le verrou de création côté serveur
reste explicitement fermé dans le code : une valeur d'environnement ne suffit
pas à l'ouvrir. L'activation ultérieure exige sa propre révision et une date
de semis UTC. On n'efface pas un reçu si l'on désactive les nouvelles entrées.

## Pilote à un bac, en préparation

L'activation n'est possible que pour une seule paire compte–bac explicitement
enregistrée dans un registre privé. Un contrôle serveur filtre la préparation
du reçu et un second contrôle, dans la transaction du Séchoir, vérifie le
même bac et la date réelle du nouveau semis. Une échéance de fin est
obligatoire (au plus 30 jours). Aucun bac n'est inscrit par la migration.
Sans accès au réglage, le semis et la récolte normaux restent inchangés.
Le contrôle d'une culture finie en recette doit précéder toute ouverture
plus large. Les reçus déjà ouverts gardent leur devenir quand le pilote ferme.
