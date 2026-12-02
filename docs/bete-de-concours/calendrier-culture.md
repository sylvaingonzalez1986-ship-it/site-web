# Horloge de l’exploitation

## Mesure avant modification

Dans `src/lib/kanab-quest-business.ts`, `KQ_GAME_DAY_MS = 4 * 60 * 60 * 1000`. Le moteur compte les jours entiers depuis le `startedAt` enregistré pour l’exploitation. Une minute de jeu représente 10 secondes réelles, une heure de jeu 10 minutes réelles et un jour de jeu 4 heures réelles. En 24 heures réelles, six jours s’écoulent, y compris hors connexion. Le village interpole un échantillon serveur avec `performance.now()` pour son affichage.

Le mois comptable historique dure 30 jours de jeu (120 heures réelles). Les anciennes cultures franchissent leurs étapes avec les actions de jeu. Le nombre de jours écoulés seul ne permet donc pas de reconstruire leur progression. La jauge de travail comptabilise une ressource d’exploitation distincte.

## Convention calendaire

Le premier jour de chaque exploitation correspond au lundi 1er janvier 2024. L’origine réelle reste son horodatage sauvegardé. Le calendrier grégorien prolonge le compteur de jours, en UTC. Une année ordinaire représente 1 460 heures réelles (60 jours et 20 heures), une année bissextile 1 464 heures (61 jours). Les mois de 28, 29, 30 et 31 jours représentent respectivement 112, 116, 120 et 124 heures réelles. Le printemps commence le 1er mars, l’été le 1er juin, l’automne le 1er septembre et l’hiver le 1er décembre.

Les échéances comptables, commerciales, hebdomadaires et d’authentification continuent de suivre leurs propres horodatages.

## Lots et rendez-vous

Chaque nouveau lot réserve sa propre zone et garde l’horodatage de semis, le profil versionné, les cinq fenêtres et les résultats confirmés. Les échéances en millisecondes utilisent toujours 4 heures réelles par jour de jeu. Le navigateur affiche les données à partir d’un échantillon de l’horloge serveur. Le serveur compare les dates avec l’horloge PostgreSQL après acquisition du verrou de l’exploitation.

La fenêtre utilise une borne d’ouverture incluse et une borne de fermeture exclue. Les cinq fenêtres durent 6, 7, 6, 8 et 10 jours de jeu, soit 24, 28, 24, 32 et 40 heures réelles. Un bilan hydrique et nutritionnel de la zone est scellé à l’ouverture quand la zone dispose du suivi. Le bilan applique les seuils du profil et les ressources réellement apportées. Les actions après l’ouverture préparent le rendez-vous suivant. L’instantané est réutilisé à la confirmation et à l’expiration.

En l’absence de décision, une résolution neutre ferme la fenêtre sans lancer de dés, dépenser de carte, gagner d’XP ni de qualité. Il y a au plus deux transitions de rattrapage par fenêtre et les lots en attente sont traités dans l’ordre des dates. Le joueur peut récolter explicitement après expiration. Cette opération démarre le séchage sur la capacité réservée à la mise en culture. Il dure 6 heures réelles, soit 36 heures de jeu, comme pour le lot de production autonome. Le dé post-récolte s’ouvre ensuite et le reçu enregistre une entrée dans le stock existant. Ce lot suit l’affinage préjury déjà en place, le trim et le jury avant une éventuelle vente. La maturation et la récolte utilisent des situations différentes.

## Reprise des sauvegardes

Une culture active individuelle issue du parcours à clics reçoit son calendrier une fois au premier chargement. Le moteur aligne le jalon courant sur cet instant et reconstruit un âge cohérent avec les étapes confirmées. La date de lancement réelle est conservée séparément de la date simulée reconstruite. Il préserve les dés déjà lancés, les décisions, cartes, soins et effets acquis. Un lot historique arrivé au post-récolte peut terminer son opération sans nouvelle attente de séchage. L’origine de l’exploitation et les cultures terminées restent celles de la sauvegarde. Les lots des anciennes campagnes partagées conservent leur journal collectif. Les nouveaux lancements passent par une zone sélectionnée et le reçu idempotent existant.

Une écriture concurrente invalide la révision lue et relance le rattrapage avec la nouvelle révision. Lors d’une reprise, un bilan hydrique ne recule jamais un compteur d’eau déjà réglé par une autre opération. Le premier bilan d’un lot historique peut donc refléter un état réglé après la date reconstruite.

## Vérification du cycle

L’essai de moteur compare des visites quotidiennes et une absence de 180 jours simulés, ainsi que l’ouverture à la milliseconde prévue, la migration d’un lancer en cours et la fin d’un lot historique arrivé au séchoir. Le test PGlite de la migration vérifie un bilan hydrique scellé, le refus d’un accès depuis un autre compte, la reprise concurrente sur révision et le blocage d’un lancer hors fenêtre.

Deux connexions distinctes au cluster PostgreSQL isolé tentent ensuite d’ouvrir, d’expirer et de confirmer chacune le même rendez-vous. Le second processus attend le verrou dans les trois essais. Les deux appels périmés de rattrapage n’écrivent rien. Après expiration, la fenêtre reste close. Pour le lancer validé, le second appel reçoit une erreur de révision et seul le premier inscrit un résultat et crédite 1 XP et 1 point de qualité. Le script de vérification écrit ces mesures dans `output/irrigation-nutrition/concurrence/rapport.json`.

L’essai intégré d’affinage utilise une horloge contrôlée pour les cinq rendez-vous du même lot, réalise les soins par les fonctions métier puis lance explicitement la récolte. Il attend les 6 heures de séchoir avant de construire le reçu à partir du résultat du moteur. Le test insère ce reçu dans un PostgreSQL isolé pour exercer le déclencheur réel du stock, le trim et le calcul du jury. Il vérifie une seule entrée de stock pour la masse récoltée, en dixièmes de gramme, y compris au verdict et après un second appel d’enregistrement. L’insertion du reçu dans cet essai tient lieu de la réponse HTTP de récolte.
