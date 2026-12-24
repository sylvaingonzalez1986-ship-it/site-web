# Kanab Quest — catalogue de missions V2
Recette de conception · 24 décembre 2026 · aucun déploiement

## Règles de progression
Les 72 missions historiques (12 parcours de 6 paliers), leurs codes, leur XP, leurs récompenses et leurs reçus restent inchangés. Le fichier catalogue-actuel.json recense les 72 définitions du dépôt master observé. Les 3 entrées illustrées restent Simulation, Arène, Carnet. La recommandation du jour n'est pas une nouvelle mission rémunérée : priorité à un gain déjà réclamable, puis à l'objectif épinglé, puis à une mission ouverte et commencée. Si les données sont indisponibles, afficher « Progression indisponible », jamais zéro. Aucun objectif déjà réalisé n'est imposé à nouveau.

## Simulation : conserver les 10 parcours, diversifier les objectifs
Les paliers existants restent utilisables. Les actions intermédiaires suivantes sont des repères contextuels non rémunérés, pas de nouveaux compteurs cumulables. Une étape doit être prouvée avant de la déclarer terminée.
| Parcours | Repère utile | Preuve et règle |
|---|---|---|
| Culture | Terminer une activité et effectuer un bilan | Bilan enregistré sur une étape distincte, puis événement récolte si mission récolte |
| Qualité | Lire le résultat et l'évolution | Résultat effectif du lot ; conserver les seuils historiques |
| Préparation | Suivre un lot jusqu'au stockage | Lot unique avec opération terminée ; une opération lancée ou annulée ne compte pas |
| Manucure | Terminer un lot | Identifiant du lot unique ; jamais de lot vide |
| Vente en ligne | Satisfaire un client fictif | Vente effectivement encaissée ; valoriser le reçu, pas une annonce |
| Partenaires | Honorer une livraison | Vente/livraison à partenaire enregistrée ; fidélité active comme aujourd'hui |
| Prospection | Terminer une tournée | Mission terminée ; un refus du prospect est une tournée achevée, pas un partenariat gagné |
| Personnel | Déléguer puis vérifier la fin | ID tâche terminée, pas une affectation |
| Réseaux fictifs | Lire les conséquences d'un choix | ID épisode/choix validé, pas relecture |
| Finances | Vérifier les échéances puis régler | Facture positive intégralement soldée ; ne pas créer de facture pour gagner un badge |

Deux nouveaux succès à préparer, sans seuil de récompense tant que la persistance n'est pas prouvée :
- « Un nouvel élan » : même espace après une activité terminée, remise en état effectivement enregistrée, nouvelle activité distincte. Un nouveau compte, un autre espace ou un reset ne compte pas.
- « Comptes à l'équilibre » : période close de 30 jours de jeu, au moins une opération commerciale achevée, résultat d'exploitation positif avec recettes encaissées et coûts attribuables exhaustifs. Si attribution des coûts absente, ne pas afficher de succès ni de profit calculé. Aucun apport de départ, gain de mission ou avance bancaire ne compte comme chiffre d'affaires. Les repères ne changent aucune mécanique économique.

## Arène
Les six nouveaux paliers sont des succès complémentaires à la collection et aux anciens verdicts de fleurs, sans remplacer leurs identifiants. Le premier est un repère local, pas un succès de compte. Les cinq suivants donnent un emblème/titre cosmétique unique uniquement après vérification serveur. Pas de nouvel XP, de monnaie ou de pack à ce stade : la règle des packs hebdomadaires V10.1 attribue déjà un pack par deux journées terminées, au maximum deux par semaine. Les cartes et gains existants restent intacts.

| Palier | Défi | Critère exact | Récompense proposée |
|---|---|---|---|
| 1 | Premiers dés | Terminer six étapes de l'entraînement local | Marque de découverte sur cet appareil, sans droit de gain |
| 2 | Première victoire | Une confrontation humaine gagnée avec arbitre sur une journée close | Emblème Première victoire |
| 3 | L'équipe des cinq | 5 Buddies distincts dans des dossiers de championnat déposés, pas simplement sélectionnés | Emblème Diversité |
| 4 | Trois pouvoirs, trois victoires | 3 pouvoirs distincts présents dans 3 journées closes gagnantes au moins ; les anciennes parties à pouvoir libre restent historiques | Emblème Tacticien |
| 5 | Le rendez-vous du champion | 10 journées de championnat distinctes terminées, pas 10 affrontements automatiques issus de la même journée | Titre Assidu |
| 6 | Le podium | Top 3 d'une semaine close admissible, au moins 4 joueurs classés et au moins 3 journées closes admissibles pour le joueur | Titre Podium |

Source réelle : kq_v8_attempts, propriétaire issu de la session, jour de clôture Paris, submitted_at non nul, état terminé, entrée persistée. Victoire et classement recalculés par l'arbitre, jamais par un POST du navigateur. La route board expose seulement les sept journées closes : ne pas confondre historique exhaustif et fenêtre visible. La restitution des paliers cumulés nécessite une lecture serveur paginée ou un registre serveur idempotent. Fixer la bascule au début d'une journée, sans rétroactivité incertaine ; conserver les anciennes preuves valides seulement si elles sont vérifiables. Au palier 4 appliquer la règle des pouvoirs fixes effectivement en vigueur à la date du dépôt. Le seuil podium utilise un instantané de semaine close, pas le classement provisoire. Pas de victoire contre Loïc, duel local ou égalité comptées comme victoire classée.

## Collection et concours historiques
Conserver les 6 paliers collection (5/10/15/25/35/50 Buddies jouables distincts) et les 6 paliers des verdicts (1/5/15/30/60/100 fleurs distinctes). Aucun transfert de compteur entre concours historiques et cartes/dés. En collection, attribuer le repère « deck complet » uniquement lorsque les 6 cartes valides sont sélectionnées ; ce repère n'ouvre aucun pack, ne consomme aucune carte et ne change pas les conditions de propriété. Les doublons ne comptent pas deux fois.

## Carnet : parcours gratuit de découverte
L'illustration est celle déjà utilisée dans le vrai Carnet (mascotte au carnet vert). Les exercices restent strictement fictifs, sans achat, consommation, avis public ou note produit réelle.
| Palier | Défi | Critère exact à développer | Récompense |
|---|---|---|---|
| 1 | Les familles | Ouvrir 3 fiches pédagogiques distinctes | Repère local Découverte |
| 2 | Mon premier carnet | Terminer le parcours de démonstration existant, vérification de toutes les étapes requises | Repère local Premier exercice |
| 3 | La mémoire des arômes | Identifier correctement 5 familles distinctes dans un quiz fictif | Repère local Mémoire |
| 4 | Le comparateur | Compléter trois profils fictifs distincts avec tous les champs pédagogiques requis puis les afficher ensemble | Repère local Comparateur |
| 5 | Le quiz | Au moins 8 bonnes réponses sur 10 questions distinctes, nouvelle sélection si rejeu | Repère local Connaisseur |
| 6 | Parcours accompli | Les cinq objectifs précédents terminés dans le même espace de pratique | Repère local Explorateur |

Seul le palier 2 a une preuve locale existante dans kq-notebook-practice.ts. Les autres nécessitent des contenus et interfaces, pas des données inventées. Les preuves locales sont éditables et propres au navigateur ; elles ne donnent donc ni XP serveur, ni récompense économique, ni classement, ni bon réel. Les avis personnels et leurs conditions existantes ne changent pas. Si on veut ensuite une progression synchronisée, il faut un module de quiz/fiches versionné et vérifié serveur. Les réponses et publications des clients ne deviennent pas des exercices fictifs.

## Prochain raccordement technique
1. Garder les RPC rpc_kq_mission_state et rpc_kq_claim_mission et leurs 72 codes identiques.
2. Ajouter un endpoint distinct, authentifié, en lecture seule pour les preuves du parcours Arène ; source serveur, pas le JSON du navigateur. Conserver les preuves d'entraînement et Carnet localement et sans droit de gain.
3. Ajouter le registre de succès cosmétiques unique par propriétaire et code, vérification serveur dans une transaction, réclamation répétée = même reçu. Aucun changement de monnaie, inventaire, classement ou récompenses existants.
4. Mettre à jour uniquement l'écran Objectif : une action prioritaire par univers, progressions à la demande, visuels actuels ; aucune incitation à acheter. Tester à 320/390 px, paysage, ordinateur et Safari.
5. Tests SQL à deux propriétaires, doublons, concurrence, ancienne sauvegarde, reprise, refus avant clôture, relecture seule, ancienne édition, semaine incomplète et absence de données. Le banc fourni ne valide que le contrat de décision sur des données fictives, pas les RPC ni l'interface.

## Références inspectées
- src/lib/kanab-quest-missions.ts
- src/lib/kanab-quest-mission-progression.ts
- src/lib/supabase/kanab-quest-missions-backend.ts
- src/app/api/arena/placard/competition-v8/route.ts
- src/lib/kq-v8/service.mjs, depot.mjs, arbitre.mjs
- supabase/migrations/20261220151500_kq_bottes_v101.sql
- src/lib/kq-notebook-practice.ts

Dépôt : https://github.com/sylvaingonzalez1986-ship-it/site-web
Les critères nouveaux sont une spécification de recette, non activés. Aucun push, migration ou appel à un compte joueur.

## Candidat de raccordement — état du 24 décembre, recette privée
- Objectif : les dix familles Simulation sont lues depuis le RPC Missions existant. Les étapes proposent des repères contextuels et ouvrent la famille exacte ; les 72 codes, les récompenses, XP et reçus restent inchangés.
- Arène : nouveau GET authentifié `/api/arena/placard/objectives-arena` ; agrégats limités au propriétaire, résultats recalculés à partir des dépôts humains clos. Lecture bornée et données incomplètes refusées ; podium non confirmé si une semaine ne peut être vérifiée. Aucune écriture de badge/inventaire/monnaie/classement ; distinctions calculées visibles dans le panneau, pas de titre de profil à réclamer. Le défi d’entraînement guidé avec Loïc réutilise la preuve locale réelle du parcours V9 à six étapes (préfixe loic-v9), jamais un ancien verdict ni une victoire. Le duel libre sans preuve n’est pas compté. Le pulse du jour reste indépendant.
- Carnet : parcours d'apprentissage fictif distinct, stockage local par propriétaire et illustration existante. Il ne valide ni une dégustation réelle, ni un achat, ni un gain.
- À laisser désactivés : les deux succès conditionnels « Un nouvel élan » et « Comptes à l'équilibre » ; pas de preuve générale sur toute la remise en état et la clôture comptable. Le GET trésorerie existant appelle `settleKqStaffIfAvailable` ; ne pas l'ajouter à une lecture d'objectif, qui doit rester sans mutation de jeu. Le résultat d'exploitation inclut notamment des primes : ne pas le reprendre tel quel comme preuve de rentabilité par vente.
- Les objectifs n'accordent aucun nouveau droit à un pack, à un gain réel ou à un point de classement. Aucun changement de données, aucune migration, aucun déploiement.

- Une relecture indépendante a identifié le risque d’un onglet resté ouvert après changement de compte. Les trois lectures d’objectif vérifient désormais le propriétaire attendu contre celui de la session et renvoient son écho uniquement si demandé ; un écart est refusé avant lecture du jeu. L’ancien appel sans en-tête reste compatible.

## Alignement visuel du 24 décembre (retouche)
Les deux surfaces chargent désormais explicitement le skin Ardoise & estran existant et la typographie Baloo 2 du Quartier. Le matériau de secours papier déchiré n'est plus utilisé dans leurs propres contrôles. Les marqueurs sont locaux à Objectifs/Carnet, sans changement du site marchand, des routes, des règles, de l'illustration ou des données. Les tests navigateur comparent les styles calculés de chaque bouton et lien visible au jeu réel : matériau SVG partagé, état choisi doré, Baloo 2 chargée, casse naturelle, cibles accessibles et absence de débordement.

### Palette enrichie
Les contrôles utilisent exclusivement les teintes existantes Ardoise & estran : pétrole, ardoise, abricot pour les familles, doré pour l'état actif et l'action principale. Le texte s'adapte au fond. Les audits navigateur vérifient les quatre teintes, la forme officielle, l'état sélectionné et un contraste textuel d'au moins 4,5:1 sur les contrôles actifs, y compris les légendes.
