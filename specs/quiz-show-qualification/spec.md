# Quiz Show du Quartier

Le candidat entre dans le tournoi depuis QuizzShow. L’enjeu de la première manche est d’obtenir l’une des trois places en demi-finale sur quatre pupitres.

## Règles vérifiées dans le tournoi existant

Le plateau accueille quatre candidats. Après quinze secondes les places libres peuvent être complétées par des performances enregistrées ou par des PNJ identifiés. L’ancienne qualification présentait trois questions chronométrées à quatre choix. Les manches suivantes gardent trois questions chacune, vingt secondes par réponse et le bonus de rapidité. La demi-finale retient deux candidats, la finale un seul pour le défi du fauteuil. L’édition est ouverte toute la semaine. Le meilleur défi expert de chaque joueur réel compte pour le titre, attribué à la clôture du dimanche à minuit, heure de Paris, si le challenger bat le titulaire. Un titulaire préserve son score et un PNJ ne reçoit aucun titre. Références techniques dans les migrations du 14 novembre, en particulier la dernière, `20261114000400_kq_school_tournament_weekly_champion.sql`.

## Critères d’acceptation

1. Chaque candidat reçoit exactement deux énoncés individuels de découverte. Le serveur les fixe avant tout choix, avec leur version et leur ordre de réponses. L’écran présente l’énoncé et le thème avant toute proposition ou information de correction.
2. Une confirmation verrouille Duo (2 choix, 1 point), Carré (4 choix, 2 points) ou Réponse libre (sans proposition, 5 points). La validation de la réponse est distincte. Erreur et passage explicite valent zéro. Une interruption réseau conserve les droits du joueur. Les réponses et les points sont immuables après validation.
3. Le serveur accepte la réponse canonique et ses équivalents vérifiés par égalité normalisée. Les mots-clés, contradictions et confusions de concepts échouent. Le verdict donne le bon terme, l’explication et les points. Les sources restent côté serveur jusqu’au verdict.
4. Trois places sur quatre sont attribuées après résolution des candidatures. Le score sur dix départage en premier, puis le nombre de bonnes réponses et enfin un ordre tiré et fixé par le serveur. Le bilan affiche les deux résultats, le statut et la suite. La durée de saisie ne participe à aucun calcul de qualification.
5. Le joueur distingue l’officiel, l’entraînement et les adversaires simulés. Les anciennes salles conservent leurs règles. L’interprétation des résultats hebdomadaires, les récompenses et les tentatives existantes sont préservées.
6. Le plateau, le présentateur et les pupitres accompagnent l’entrée, les questions, la révélation, les manches suivantes et la sortie. Le texte suffit pour jouer en silence. La réduction des mouvements, le clavier, le focus et le reflow à 320 px sont vérifiables dans l’interface jouée.
7. La session authentifiée porte chaque commande. Deux onglets, un rechargement et une répétition de requête ne permettent ni de changer de formule, ni de créditer deux fois la réponse. Les données publiques sont inspectées sur la salve réelle.

## Choix d’adaptation

Le quota existant exclut l’hypothèse d’un seuil de deux points. La qualification retire l’ancien critère de vitesse de son départage. Le tirage stable existant départage les égalités persistantes. Les manches chronométrées conservent leurs propres règles. Les questions ouvertes proviennent d’une sélection dédiée, plus restreinte que la banque des manches chronométrées.

Chaque siège reçoit deux questions de thèmes distincts. Les quatre paires sont mélangées avant l’attribution des sièges. Les PNJ et les replays jouent leurs deux exactitudes enregistrées en Carré, au tarif commun de deux points par bonne réponse. Leurs temps historiques ne participent pas à la salve. Une session intégrant la salve sans chrono peut servir de replay pour cette édition et les suivantes compatibles.

Le bilan reste au pupitre jusqu’à confirmation. La demi-finale part trois secondes après que chaque qualifié humain encore inscrit a choisi de continuer. Une coupure laisse sa place ouverte. Un départ explicite la libère. Le cumul historique concerne les manches chronométrées. L’ancien format y incluait aussi sa qualification. Le classement hebdomadaire du fauteuil compare dans les deux éditions le même défi sur 450 points.
