# Kanab Quest — Bilan des corrections de l’audit global

**Date : 18 décembre 2026 · Réalisation avec trois spécialistes explicitement sélectionnés sur Astra 6.3**

## Commencer ici

Les corrections de code, d’interface, de règles, de tests et de documentation issues de l’audit à **77/100** sont réunies sur la branche locale **astra/audit-global-corrections-2026-12-18**. La base est **caf121853e78372775f11c128108b1829610d2ac**, dernier master récupéré pour cette livraison.

Les 24 constats ont reçu une intervention documentée. La validation humaine et l’étude de rentabilité sur une saison complète restent des travaux distincts à réaliser : elles ne sont pas remplacées par les tests automatisés. La note de 77/100 reste celle de l’audit initial, sans réévaluation artificielle à 90.

**Publication :** le push vers GitHub a été rejeté par le contrôle automatique d’autorisation, qui demande un accord explicite pour publier cette nouvelle branche et son contenu. Aucun autre canal n’a été utilisé pour contourner ce refus. Les changements sont enregistrés localement et fournis dans le dossier de livraison. Aucune migration n’a été appliquée en production et aucun déploiement n’a été effectué. AGENTS.md exige une demande distincte pour le déploiement.

## 1. Résultats et classements

### Résultats de la Table cohérents

Le calcul du bonus d’arôme vérifie désormais la réussite effective de la situation SIT-006. Il ne déduit plus un bonus de la présence du mot « Arômes » dans un texte d’échec. La correction est versionnée pour les nouvelles tentatives ; une partie déjà commencée et un résultat enregistré conservent leurs règles. Le cas témoin passe de 86 et 7,8/10 à 82 et 7,7/10 pour une nouvelle tentative, tandis que sa reprise historique reste inchangée.

L’aperçu du lancer visible utilise le moteur de résolution : réussites, seuils et dangers actifs produisent le même verdict que la confirmation. Le récit distingue un vol évité par la protection, une réussite où la protection n’a pas servi et une perte simulée. La Table ne crée ni ne retire de stock de la ferme.

Le reçu de duel affiche les deux notes, le critère et le départage disponibles, du point de vue du joueur. Les anciens reçus incomplets ne sont pas complétés par des valeurs inventées.

### Classement et préparation explicables

La fenêtre couvre sept journées closes à la bascule de 21 h, heure de Paris. Une journée encore partiellement calculée ne fournit pas de classement définitif. Les inscriptions distinguent réception, absence d’adversaire, calcul en cours et résultat disponible.

La préparation indique les étapes où chaque carte peut être jouée et récapitule la main. La disponibilité des Buddies tient compte des deux dernières tentatives classées commencées, même abandonnées ; l’entraînement reste libre.

Les confirmations et le guide expliquent les circuits : la Table possède son propre classement ; le Général additionne le Carnet, les duels humains de Fleurs et l’entreprise. La mission de premier duel de Fleur peut avancer en entraînement, sans prétendre que cet entraînement compte dans le Général. Le classement actuel aux victoires cumulées conserve son avantage aux journées fréquentées ; cette règle est expliquée, sans remplacement arbitraire de son barème.

## 2. Continuité du lot et fiabilité des confirmations

Loïc suit l’identité du lot observé pour les conseils, le séchage, les erreurs, les attentes, les reçus, la manucure et la préparation commerciale. Un lot voisin ne peut plus fournir le succès du lot suivi. Quand l’identité manque, l’aide reste neutre.

Un reçu de vente sans identité ne valide pas le lot sélectionné à côté. Le transfert distingue maintenant, dans la réponse du serveur, une création et la relecture du même reçu. Le reçu stocké reste immuable ; un double appui ou une réponse perdue ne crée pas un second transfert.

La recette intégrée de deux récoltes appelle la vraie fonction SQL du reçu de masse. Elle couvre les quantités, les droits, le refus avant échéance, la capacité insuffisante, l’ordre inversé et la reprise sans duplication. Le parcours navigateur suit le même lot du Séchoir au Stockage, puis au Commerce et au retour, y compris après un refus.

## 3. Économie et engagements compréhensibles

### Factures et délais

La rubrique Factures utilise une lecture dédiée du résumé de facturation. Une erreur de détail ne se traduit plus par une affirmation d’absence de dette. Un montant de secours provenant du Commerce est identifié comme tel ; le paiement groupé attend une lecture valide.

Le défaut local où le moteur de devis de culture exige une zone active est reproduit et isolé de cette lecture. La cause exacte du HTTP 400 observé en production pendant l’audit n’a toutefois pas été établie.

Les créneaux de travail partagent le calcul du moteur, file d’attente comprise. Les échéances du grossiste et de la climatisation viennent du serveur. Le cas de trois heures de travail donne 30 minutes réelles avant accélération, 20 minutes quand la bascule traverse le créneau témoin et 10 minutes après. La cadence effectivement active en production n’a pas été vérifiée.

### Absence, stockage et vente

Avant une embauche, la projection présente les échéances et la charge à 40 h et 168 h à partir du moteur de paie, sur une copie des contrats. Elle intègre la dette, les autres salariés et les indemnités éventuelles, à trésorerie constante. Elle ne promet pas de vente future. En cas de manque, les heures personnelles et le devis de vente restent consultables.

Le choix de rangement montre une estimation de qualité au prochain changement du lot et prévient du risque de franchir le seuil commercial de 6,50/10. Avant le Jury, la qualité est indicative ; le devis conserve la décision finale de vente. Le reçu distingue TTC, retenues et variation de caisse quand ces données sont connues. Le surplus reste un circuit séparé.

Le Général explique les composantes du score d’entreprise : surface moyenne sur 720 heures réelles, ventes HT de la saison et réputation actuelle. Ce score ne mesure pas le bénéfice. Les coefficients économiques n’ont pas été ajustés sur la base de cette seule revue.

### Dotation de saison

La migration prépare un socle unique de 100 g pour les nouvelles saisons et les saisons prévues ou actives éligibles, sans classement figé, attribution ni tirage déjà enregistré. Les saisons déjà figées ou réglées gardent leurs règles.

Le budget est le maximum entre 100 g et la somme du socle unique, des contributions de ventes, du report autorisé et des ajustements signés. Un complément au minimum est explicite. La présentation de cette ventilation dépend de données qui se réconcilient ; elle ne fabrique pas une promesse à partir d’un relevé ancien incomplet. Les conditions d’éligibilité, de remise et de report restent propres à la version de saison.

Le devis et l’attribution utilisent la même formule. Le reçu SQL fait foi en cas de divergence avec une estimation ancienne. Aucune attribution réelle n’a été exécutée.

## 4. Tutoriel, interface et commandes

Les trois entrées Ferme, Table et Carnet deviennent compactes ; une seule fiche détaillée est affichée après sélection. Les trois parcours restent atteignables en petit paysage. Les retours de Loïc présentent un succès bref avant la prochaine consigne.

Les noms Entrepôt, Encyclopédie, Arène et Jury sont alignés entre menu, carte et panneaux. Le Jury ne surligne plus un bâtiment d’une autre activité. Les retours nécessaires conservent leurs protections et le focus clavier.

Les commandes des lots incluent leur variété et leur référence, et le registre distingue aussi le numéro de ligne. Les unités appartiennent aux quantités correspondantes ; Rangement et Surplus restent séparés. Les niveaux de titres du Stockage suivent une hiérarchie régulière. Au Commerce, le bouton de retour se dégage de l’en-tête fixe quand il reçoit le focus clavier.

Les raisons d’indisponibilité des gestes sur les compagnes indiquent les seuils de biomasse et d’eau. Le retrait de la dernière feuille fonctionnelle affiche un avertissement conditionnel de perte de récolte ; l’annulation n’envoie pas de geste. La direction artistique illustrée, les Buddies et la simulation du bac sont conservés.

Les archives de l’École passent dans un niveau secondaire. La recette de Loïc distingue affichage du devis, compréhension humaine et confirmation effective du semis. « Main légère » reste limité à la compatibilité des anciens contrats.

## 5. Traçabilité des 24 constats

| Constat | Intervention livrée | Preuve ou limite essentielle |
| --- | --- | --- |
| F01 | Bonus d’arôme fondé sur la réussite et versionné. | Cas témoin corrigé, historique préservé. |
| F02 | Fenêtre exacte de sept journées closes. | Horloge et SQL, bascule et changements d’heure. |
| F03 | Conseils et acquis attachés au même lot. | Douze variantes DOM ; identité inconnue neutre. |
| F04 | Lecture dédiée des factures et états inconnus explicites. | Erreurs, nouvelle erreur, vide confirmé et dette ; incident de production non diagnostiqué définitivement. |
| F05 | Créneaux et échéances issus du moteur et du serveur. | Avant, pendant et après accélération. |
| F06 | Effet de chaque circuit annoncé à la décision. | Compréhension humaine encore à mesurer. |
| F07 | Minimum de saison de 100 g formalisé et financements ventilés. | SQL synthétique ; saisons figées préservées ; migration non appliquée. |
| F08 | Deux récoltes reliées au vrai reçu SQL de masse. | 70 tests du bac vivant réussis. |
| F09 | Projection de paie et reprise avec dette. | Horizons 40/168 h ; trésorerie constante. |
| F10 | Alerte de qualité et seuil commercial avant rangement. | Prévision indicative ; devis final conservé. |
| F11 | Aperçu du verdict calculé par le moteur. | Dangers actifs et effets des cartes visibles. |
| F12 | Récit de protection cohérent avec la résolution. | Aucun stock de ferme créé par la Table. |
| F13 | Deux notes et départage issus du reçu. | Anciennes données absentes non inventées. |
| F14 | Rotation, étapes admissibles et main explicites. | Abandon et entraînement compris dans les tests. |
| F15 | États d’inscription et de résolution distincts. | 1, 2, 18 et 100 inscrits ; exclusion des calculs partiels. |
| F16 | Destinations, titres, retours et focus harmonisés. | Repli sans WebGL vérifié ; surlignage 3D visuel à confirmer. |
| F17 | Trois parcours compacts et une fiche active. | Cinq formats émulés et texte agrandi. |
| F18 | Confirmation courte avant prochaine consigne. | Preuve visible sans défilement dans la recette. |
| F19 | Noms accessibles, identités de lots et unités corrigés. | Lecteur d’écran physique à essayer. |
| F20 | Seuils et conséquence du retrait foliaire près du geste. | Annulation et absence de geste envoyé contrôlées. |
| F21 | Score d’entreprise expliqué ; étude de paie reproductible. | Rentabilité d’une saison complète non établie ; coefficients conservés. |
| F22 | Cinq jalons consentis, déduplication et protocole humain. | Séances humaines et rétention J1/J7 non mesurées. |
| F23 | Rangement, surplus, archives et sémantique clarifiés. | Contrôles d’accessibilité ciblés ; aucune certification globale. |
| F24 | Documentation de recette alignée sur le tutoriel actuel. | Présenter un devis ne prouve pas sa lecture. |

## 6. Vérifications et portée des preuves

**Compilation locale de production réussie : Next.js 16.4.6 avec Webpack et le mode allégé déjà prévu dans le dépôt.** La compilation prend 4,8 minutes, la vérification TypeScript complète 2,2 minutes et les 166 pages statiques sont générées. Le processus se termine avec le code 0. La commande utilisée est KQ_CONSTRAINED_BUILD=1 NODE_OPTIONS=--max-old-space-size=6144 npm run build -- --webpack. Aucun contrôle de types n’est désactivé.

L’essai standard Turbopack avait auparavant été tué par l’environnement, avec le code 137. La cause exacte de cet arrêt n’a pas été confirmée. Cette livraison prouve la compilation Webpack locale ; elle ne prétend pas avoir validé le build Turbopack standard ou le déploiement Vercel.

La sélection intégrée passe **361 tests dans 21 fichiers**, sans échec ni test ignoré. La suite distincte du bac vivant passe **70 tests**, avec les migrations de masse et de reprise. Cela représente **431 tests distincts** dans ces deux exécutions. Les lots spécialisés ont d’autres campagnes détaillées dans leurs notes ; leurs totaux ne sont pas additionnés, car plusieurs fichiers se recouvrent.

ESLint sur les 95 fichiers JavaScript et TypeScript modifiés ne relève aucune erreur et conserve deux avertissements de variable inutilisée. Le contrôle de droits Supabase couvre 622 migrations. Le contrôle de format du diff réussit.

Les recettes Chromium utilisent des profils fictifs et des réponses de serveur contrôlées. La post-récolte finale repasse après intégration du dernier correctif de focus, en 320 × 710, 390 × 844 et 1280 × 900, avec la même identité de lot et la même trésorerie à chaque format. Le tutoriel, la Table, les factures, l’embauche et les gestes de culture disposent de formats supplémentaires, notamment 568 × 320 et 844 × 390. Les scénarios testent le clavier, le tactile émulé, le texte à 150 %, la réponse perdue, les refus et les reprises. Certains scénarios forcent le repli sans WebGL ; leurs journaux contiennent l’erreur WebGL attendue.

Le classement SQL à 100 inscrits conserve zéro contribution définitive tant que seuls 4 949 des 4 950 verdicts sont connus. Au dernier verdict, le joueur témoin a 99 duels comptés, conformément aux 99 adversaires attendus par inscrit. Les 100 compteurs n’ont pas été vérifiés individuellement. C’est une preuve de complétude, pas une mesure de temps de traitement.

L’étude de paie compare des retours toutes les 168, 24 ou 4 heures à état initial identique. Pour un CDI de 7 h/semaine, 2 016,36 euros fictifs sont exigibles à 168 h ; pour 35 h/semaine, 10 081,92. Les profils donnent les mêmes montants cumulés et une relecture au même instant ne duplique pas la dette. Ce test isole la paie, sans ventes ni investissements : il ne démontre pas la rentabilité d’une ferme sur une saison.

## 7. Mesures ajoutées et validation restant à réaliser

Les jalons observés couvrent plan confirmé, semis, récolte finalisée, transfert et vente. Les nouveaux appels utilisent une confirmation valide et excluent les essais fictifs. Le consentement analytique est vérifié avant l’accès à la mémoire de session puis avant l’envoi.

Seul le nom du jalon est envoyé : aucun identifiant de compte, de lot ou de reçu, aucun montant. Si Web Crypto et le stockage de session sont disponibles, des empreintes locales bornées aux 256 dernières évitent de compter deux fois le même reçu après rechargement du même onglet. Sinon, cette déduplication locale reste limitée à la mémoire de la page. Un échec de mesure n’empêche jamais le jeu de continuer. Les réponses de transfert rejouées sont explicitement exclues, indépendamment de ce stockage local.

Ces événements ne prouvent ni première vente historique, ni compréhension, ni rétention entre plusieurs appareils. Le protocole prêt à exécuter se trouve dans specs/audit-global-corrections-2026-12-18/validation-humaine.md : cinq débutants, trois habitués, tâches neutres, critères de réussite, échecs conservés et contrôle Safari sur l’iPhone physique. Aucun participant n’a été contacté.

## 8. Migrations préparées et passage à la version cible

| Migration | Effet | Préservation |
| --- | --- | --- |
| 20261218170000_kq_drying_transfer_receipt_replay.sql | Distingue réponse de création et réponse de reprise du transfert. | JSON du reçu stocké, droits, verrouillage et échéances conservés. |
| 20261218180000_kq_competition_entries.sql | Enrichit la lecture du classement avec les inscriptions et leurs états. | Aucun reçu ni résultat historique réécrit. |
| 20261218190000_arena_reward_floor.sql | Formalise le socle garanti et la formule commune du Pot. | Saisons figées, tirées ou attribuées préservées. |

Les fonctions exposées gardent les droits prévus pour le rôle de service. Les migrations de reprise et de dotation inspectent la définition précédente : une divergence inattendue doit interrompre leur transaction. La migration de classement remplace directement la fonction ; la comparaison de sa définition cible fait partie de la vérification préalable sur copie.

Avant activation, récupérer l’état réel des migrations de la cible et exécuter ces trois ajouts dans l’ordre sur une copie correspondante. Vérifier le classement complet, le budget d’une saison éligible et une saison déjà réglée, puis la création et la reprise d’un transfert. Une différence de définition doit être résolue sur la copie avant toute tentative distante. La branche ne déclenche pas automatiquement de déploiement Vercel.

Après autorisation distincte, appliquer la migration contrôlée et la version applicative correspondante, puis effectuer une recette limitée avec un compte dédié. En cas de problème de dotation, suspendre les nouveaux règlements avant toute correction ; ne jamais supprimer des droits déjà attribués. Une inversion automatique de la migration de récompenses n’est pas prévue.

## 9. Dossier et sources de vérification

Le dossier de livraison comprend ce bilan, les quatre notes de réalisation, le protocole humain, les trois migrations, le patch Git et les preuves locales sélectionnées. Le manifeste identifie les révisions exactes et les empreintes des fichiers. Les données de recette sont fictives.

Sources internes principales :

- specs/audit-global-corrections-2026-12-18/competition.md : calcul, reçus, classement et commandes de reproduction.
- specs/audit-global-corrections-2026-12-18/economy.md : factures, cadence, paie, commerce et Pot.
- specs/audit-global-corrections-2026-12-18/interface.md : parcours, noms, clavier, unités et contrôles ciblés d’accessibilité.
- specs/audit-global-corrections-2026-12-18/continuity.md : lot suivi, deux récoltes SQL et mesures consenties.
- specs/audit-global-corrections-2026-12-18/validation-humaine.md : protocole de compréhension et d’appareil réel.

La suite utile est l’autorisation de publier cette branche précise, puis la vérification des migrations sur une copie cible et les essais physiques et humains prévus. La présente livraison ne vaut ni publication GitHub réussie, ni mise en production, ni nouvelle note d’usage.
