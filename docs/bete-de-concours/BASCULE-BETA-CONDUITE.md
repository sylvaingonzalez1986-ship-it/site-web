# Bascule bêta « conduite + bac vivant »

**État : préparation, aucun reset distant.** Le script n’est ni une migration ni
un démarrage automatique. Il a besoin du moteur intégré et de son journal sur
le même schéma. Les 10 000 € sont du jeu ; le Carnet publié, les comptes et les
droits acquis restent intacts.

## Ce qui repart de zéro

Le [registre de périmètre](../../scripts/lib/kq-beta-reset-conduite-v1.json)
classe explicitement les relations métier par nom. Il compare les données
actuelles et les dépendances, et n’exécute pas le script du 18 décembre.
Ce sont les tables de progression du jeu entier : bac, culture, gestes et
journal, stocks, séchage, banque et trésorerie fictive, personnel, commandes
différées, classement et tentatives. Une table de jeu inconnue, une FK réelle
sur une ligne protégée, ou une dépendance circulaire arrête la recette avant le
reset. En particulier, une ancienne fleur ou un duel référencé depuis une carte
acquise ne sont pas supprimés au prix d’une perte du droit : si ce cas se
présente, construire une archive d’origine dédiée et la tester avant bascule.

Les droits réels et leurs chaînes de provenance restent inchangés (boutique,
facturation, Carnet et récompenses déjà acquises). Un compte fictif reste
rattaché à son identité. Le personnage est conservé comme avatar et non comme
progression. Certaines traces légalement ou techniquement référencées sont
conservées : les anciennes cultures deviennent **abandonnées**, plus jamais
jouables, pour préserver les preuves de cartes. Le marqueur
`beta_reset_archived` les écarte des lectures et de l’historique de jeu,
sans réécrire leur document `state` ni déclencher les règles de culture.
Une campagne liée à une ancienne culture arrête la recette avant tout
effacement au lieu de neutraliser son garde d’identité. Leur état antérieur et celui
des tables réinitialisées sont dans une archive privée transactionnelle. Le
plan vide est créé pour tous les joueurs concernés, sans accès à un ancien kit
et avec les paramètres modernes de séchage. Aucune ancienne dette ni facture
fictive ne devient un paiement.

## Opération isolée

1. Sur une copie locale du schéma (extensions et déclencheurs réels), appliquer
   les migrations, vérifier l'ordre et rejouer le test isolé.
   `20261218191043_kq_skip_legacy_starter_for_initialized_warehouse.sql`
   documente le correctif déjà appliqué en production : ne pas le rejouer sur
   un historique qui le contient. La bascule refuse de travailler sans lui.
2. Préparer `node scripts/prepare-kq-beta-reset-conduite.mjs --preflight`.
   Son SQL en lecture seule renvoie le nombre de profils, l’empreinte du
   périmètre (pas les identités), les tables inconnues et les volumes. Comparer
   profils actifs, inactifs et admin. Ne partager ni les lignes archivées ni
   l’empreinte des joueurs.
3. Générer `node scripts/prepare-kq-beta-reset-conduite.mjs --owners N --owner-digest EMPREINTE`.
   La transaction se termine par **ROLLBACK** par défaut.
   Lancer cette recette uniquement sur la copie isolée, pas comme un essai
   destructeur sur une base partagée, même si elle se termine par ROLLBACK.
4. Après le build et l’accord de bascule approprié, fermer réellement les
   écritures du jeu **y compris la prévisualisation admin et les tâches de
   règlement automatisées**. `KQ_GAME_MAINTENANCE=true` masque le jeu au
   public mais laisse le compte administrateur accéder à la prévisualisation.
   Le cron `/api/cron/placard-online` n'utilise pas cet interrupteur ;
   `/api/cron/lot-league` peut encore clôturer une file historique, et le cron
   `placard-crypto` reste planifié. Suspendre les jobs propres au jeu, drainer
   les appels KQ en vol et vérifier que le serveur clos n'accepte plus une
   écriture de jeu. Ne pas couper les cron/webhooks de paiement de la boutique,
   ni modifier les droits réels ou le Carnet. Prendre un point de restauration
   privé et recalculer la preuve en lecture seule. La transaction archive et vérifie
   les protections, verrouille les tables du jeu, efface uniquement le
   périmètre approuvé, publie l’avis `beta-conduite-v1` et révise le plan
   initial dans le même commit. Seulement alors générer le SQL avec
   `--commit --maintenance-and-queue-paused` ; ce sont des attestations
   d’opérateur, pas un mécanisme distant de fermeture.
5. Avant réouverture générale, faire le test réel depuis une session fictive déjà
   jouée : avis, 10 000 €, Loïc, première ouverture Entrepôt, Séchoir, Bourse,
   puis deuxième lecture sans réapparition de l’ancien kit ou mouvement de
   caisse. Contrôler au lecteur de schéma comptes/avis et traces protégées.
   Un ancien onglet doit voir l’invitation à recharger au retour dans l’onglet
   sur le nouveau client, et le serveur rejette les intentions plante d’une
   autre génération. Les anciens reçus neutralisés protègent aussi contre le
   rejeu de demandes déjà connues. **L’interdiction universelle d’une nouvelle
   demande depuis n’importe quel ancien client n’est pas prouvée** : les
   mutations historiques sans génération doivent être auditées avant
   l’ouverture publique. Contrôler que la migration du journal est en place
   avant d’activer l’API de la plante : l’ancien code, s'il reste accessible
   pendant le changement de signature SQL, échouerait au premier geste.
6. Si un contrôle échoue, garder les écritures jeu fermées. Avant son COMMIT,
   l’opération s’annule en bloc. Après COMMIT, inspecter l’archive privée et
   restaurer sur une copie de secours ; ne jamais restaurer la base entière
   par-dessus de nouvelles commandes, de nouveaux avis ou de nouvelles
   sauvegardes. Une erreur de reçu ou de rendu n’autorise pas à relancer
   l’effacement. Le même identifiant est refusé, même si une nouvelle partie
   a entre-temps démarré.

## Tests

`node scripts/test-kq-beta-reset-conduite.mjs` fait une recette PGlite isolée
sur trois profils fictifs et une identité non-joueuse. Le fixture couvre
archive, rollback, protection Carnet/commerce/KQ, rejet d’une FK protégée,
détection de table inconnue, jeton de requête rejoué et relance du reset
après une nouvelle partie. Il reproduit le refus du garde d’équipement avant
correctif, installe la migration réellement livrée, puis appelle le véritable
initialiseur SQL deux fois après reset, sans racheter le kit ni déplacer la
caisse. Les autres écritures métier utilisent un schéma de fixture : ce
n’est **pas** le serveur complet du monde.

`CHROME_PATH=/chemin/vers/chromium node scripts/audit-kq-beta-conduite-entry.mjs`
exerce les vrais composants d’entrée et d’avis avec réponses fictives, à
320 × 568, 390 × 844, 667 × 375, 844 × 390 et 1440 × 900. Le rapport distingue
l’avis visible, l’effacement ciblé et unique des anciens brouillons et
l’invitation à recharger au retour d’un onglet d’une génération obsolète.
Le quartier fournit un témoin, pas une partie serveur. Le catalogue a été
relu séparément ; ni restauration réelle de la cible ni Safari iPhone
authentifié ne sont validés par ce test.

## Verrou HTTP de recette

`KQ_RELEASE_FREEZE=true` est indépendant de l'écran de maintenance. Pour
le préparer, tester le middleware sur le build destiné à la bascule. Ce
verrou retourne 503 avec `Retry-After` sur l'entrée Placard, ses API joueurs
et admin, les tâches HTTP de jeu, et les demandes de bonus liées au jeu,
sans exception pour un compte administrateur. Les lectures qui règlent
les échéances sont aussi bloquées. Le Carnet, la Boutique, la connexion
et les routes de paiement ne sont pas redirigés par ce verrou.

Ne pas prétendre que le verrou est actif sur la version déjà servie : elle
ne contient pas ce code. Pour fermer les deux versions pendant la promotion,
une règle Vercel temporaire avec le même périmètre est une autre option,
à vérifier sur les domaines directs et sur les alias. Le verrou HTTP
ne suspend pas les tâches pg_cron. Les paiements réels stockent aussi des
droits et peuvent créditer un bonus de jeu par un déclencheur SQL : laisser
les paiements actifs et vérifier en base isolée qu'une commande payée pendant
la fenêtre conserve son reçu, avec versement différé et unique après réouverture.
Ne pas désactiver le traitement des paiements pour régler le conflit.

`npx vitest run src/proxy.test.ts src/lib/kanab-quest-player-request-access.test.ts`
vérifie la fermeture des routes et les exceptions protégées. Ce test
ne prouve ni le gel en production ni la reprise authentifiée après reset.
