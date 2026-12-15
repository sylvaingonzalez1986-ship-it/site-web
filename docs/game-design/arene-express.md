# Arène de cartes et de dés — Commencer ici

**Chemin : Quartier → bâtiment Arène (à la place du QuizShow) → Préparer ma partie.** Les duels et le classement sont dans la même activité. L’École et son encyclopédie restent dans Destinations ; l’ancien jury des récoltes reste un service de l’exploitation.

## Ce que montre la révision examinée

Base : `d05e277694785847ef3dfe321bf7abe299591000` (master distant confirmé), branche dédiée faisant suite à cette base. Le lot bac vivant `6b03c38` est préservé sur sa branche distincte, non absorbé ni écrasé.

| Existant | Preuve et problème | Décision |
|---|---|---|
| Six étapes historiques | `KQ_STAGES`, `kanab-quest-game.ts` : germination → enracinement → croissance → floraison → récolte → séchage et affinage. Le calendrier de l’exploitation agrège ou renomme certaines phases. | Réutilisation des six étapes sans calendrier long. Pas d’élimination anticipée dans le mode compétition : les échecs restent dans le bilan. |
| Buddies | `KQ_BUDDIES` et collection lottery : avantage `+0/1/2/3/4 XP` selon le Buddie ; Argent et Épique sont des rangs distincts dans cette collection, pas les catégories de la Botte. | Même catalogue, mêmes images, mêmes droits. Profil appliqué figé dans chaque tentative, rotation classée des deux derniers Buddies tenue séparément de la ferme. L’entraînement reste libre ; avec moins de trois Buddies, la rotation classée peut bloquer jusqu’à élargissement de la collection. |
| Botte du Chanvrier | Le mode de la ferme redirige plusieurs anciennes cartes vers les soins. L’ancienne action serveur pouvait débiter une copie et du travail. | 42 droits conservés, 32 cartes de main et 6 cartes de réserve ciblée jouables dans l’arène ; 4 substrats restent au carnet. Maximum six cartes différentes en main. Une utilisation par partie, pas de brûlage ni de double dépense en arène. Voir [le catalogue détaillé](arene-botte.md). |
| Duel et calendrier | `resolveLotLeaguePair`, `kanab-quest-battle.ts` et migrations de la Ligue des lots. Comparaison des profils en trois manches, pas de la moyenne ; journée close à 21 h Paris, pas de reconduction. | Même calcul historique avec départage v2 et cinq axes, cohorte dédiée. Une tentative classée et une soumission par personne et cycle, contre chaque autre résultat admis. Le rendez-vous de 21 h et la tâche toutes les cinq minutes sont réutilisés. Tableau glissant de sept cycles : victoires puis taux ; pas de rang sans duel. |
| QuizShow | Le bâtiment était `collection` dans la carte ; l’API du tournoi créait ou reprenait des salles. Pas de cron QuizShow Vercel : la progression était gérée par l’API. | Le bâtiment ouvre l’arène et le menu ouvre séparément l’École. Pas de nouvelles inscriptions QuizShow ; les liens d’archives, la reprise des salles existantes et leurs résultats restent distincts. |
| Ancien Jury et gains | Verdicts des Fleurs et programme de gains déjà distincts de la Ligue des lots. | Les parcours historiques de récolte restent accessibles. Le nouveau classement ne crédite aucune récompense, fleur, vente ou qualification à un lot réel. |

## Boucle et intégrité

Au départ, choix entraînement ou classé, Buddie et cartes possédées. À chaque étape, une préparation au plus avant le lancer, puis une réaction au plus sur les dés validés. Sans carte, **Stabiliser** dépense 2 XP pour retirer un point de pression et occupe la préparation (paramètre de jeu nouveau). La situation, l’objectif, le prix des cartes puis les dés et l’issue sont affichés. L’épreuve classée a le même scénario pour les participants de la journée ; le serveur tire chaque dé et relance indépendamment.

La moyenne du jury donne un repère /10. Le duel utilise les cinq axes hérités (aspect, arôme, vigueur, maîtrise, régularité), répartis en trois manches. Deux victoires donnent le duel. L’inscription est explicite et ne reconduit rien au lendemain ; un score isolé n’a pas de victoire ni de rang. Une tentative incomplète peut être reprise avant 21 h, pas prolongée au cycle suivant. L’entraînement ne figure jamais dans les paires ou le classement.

Le serveur vérifie l’identité, la propriété et le stade courant. Les tables nouvelles ne sont pas accessibles au joueur : graphe des duels, tentatives et reçus sont isolés. Le client ne reçoit ni graine ni prochaines situations. Une commande et son reçu sont écrits ensemble ; même clé et même commande = relecture ; autre commande ou révision périmée = refus. Aucun changement de tables ferme, anciens droits, historiques et récompenses. Deux appuis concurrents ne peuvent créer ni deux lancers validés ni deux duels.

## Preuves et limites

- Recette moteur + PGlite : deux profils fictifs arrivent séparément au score, la réouverture relit les mêmes dés, le premier cycle ne crée aucun duel avant clôture, le véritable résolveur règle une seule paire puis le classement évolue. L’horloge est avancée en fixture et le témoin ferme est inchangé ; ce n’est pas une observation d’un compte de production.
- Recette navigation : vrais composants shell, village 3D, Arène et École, 390×844 et 844×390 ; clic/toucher, ouverture, retour et encyclopédie. Le tableau d’arène est alimenté par des réponses de test.
- Recette interface : vrai composant, réseau de test, formats 320×640, 390×844, 844×390, 1440×900 : six étapes, carte, reçu perdu, rechargement, inscription et cycle suivant. Pas de mesure iPhone physique ni d’essai de plaisir avec des joueurs.
- Équilibrage : 384 scénarios communs par stratégie. Moyennes indicatives : sans carte 6,53/10 ; même Buddie commun et main testée 6,99 ; Buddie légendaire et même main 7,00. Les scores vont approximativement de 4,4 à 9,5 ; la main a utilisé environ deux cartes par partie dans ce script. Cela montre un effet de la main sur ce cas, pas l’absence de carte dominante, l’équité de toutes les collections ou la durée réelle du jeu humain.
- Vérification restante avant ouverture : deux comptes réellement connectés sur un aperçu privé avec base isolée et tâche du soir, nouvelle journée, vraie reprise sur Safari iPhone, puis observation du rythme et de la compréhension. Aucun passage sur un compte officiel ou une récolte réelle.

### Reproduire en local

```sh
npx vitest run src/lib/kq-competition-engine.test.ts src/lib/kq-competition-cards.test.ts src/lib/supabase/kq-competition-sql.test.ts src/lib/supabase/kq-competition-journey.test.ts src/app/api/arena/placard/competition/route.test.ts
node scripts/audit-placard-navigation.mjs --competition-route
node scripts/audit-kq-competition.mjs
npm run check:supabase-grants
```

Faire appliquer `20261215221000_kq_competition.sql` par le circuit de migrations sur une **base de test**. Pour un parcours classé privé, garder l’accès serveur restreint aux comptes de test, configurer uniquement une base isolée, mettre `KQ_GAME_MAINTENANCE=false` et `KQ_COMPETITION_RANKED_ENABLED=true` dans cet environnement (et le cron privé). En maintenance admin, entraînement seulement. Le classement reste désactivé par défaut ; aucune réécriture d’archives ni activation de récompenses.
