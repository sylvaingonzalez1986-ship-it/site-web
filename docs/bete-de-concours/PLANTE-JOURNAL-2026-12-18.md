# Conduire : intention, reprise et preuve

## Contrat V2

Le navigateur reçoit `generation`, le cycle serveur, l'heure serveur, le signal de panne immédiat et le checkpoint du run. Il envoie seulement la génération attendue, la zone, l'étape, le relevé, la révision et le geste. Ni masse, ni score, ni position recalculée par le client ne sont acceptés. Une ancienne page qui ne connaît pas la génération reçoit un conflit et une invitation à recharger.

Le checkpoint de reprise contient l'organe visé par le dernier geste, le relevé, l'état de la plante et le témoin sans geste. Le temps simulé dépend des bornes serveur du cycle, pas du nombre de visites ni de gestes au même instant. À la bascule de floraison, le stade change avant le relevé puis avant le geste. Les deux états parcourent les mêmes observations historiques de sol disponibles à chaque relevé. Une panne présente peut éteindre immédiatement les ronds, sans inventer une plage de panne passée. Les secondes perdues historiquement dans le compteur de service restent distinctes et ne sont pas imputées deux fois.

Le journal privé ajoute une ligne par geste accepté : `run_id`, révision, génération, étape, relevé, intention et horodatage. L'index de clé primaire permet de vérifier un ancien reçu sans relire tout le journal. Un même geste rejoué renvoie l'état courant sans écriture ; une intention différente à la même révision, un autre propriétaire, un autre bac, une génération périmée ou une révision serveur dépassée sont refusés. Le verrou de ligne, la comparaison de la date de version du run et l'écriture du reçu dans la même transaction évitent deux crédits concurrents. Le service peut exécuter le RPC, mais pas écrire dans le journal par l'API Data.

Le checkpoint et le calcul d'une lecture ne grandissent pas avec le nombre de commandes passées : le calcul avance d'au plus 30 relevés, jamais une commande par geste historique. Le journal occupe une ligne par commande, sans être envoyé au navigateur. La révision n'est pas un nombre d'actions autorisées. La limite HTTP d'un geste reste 1 Kio, la cadence 60 requêtes par minute par profil/IP, et un garde SQL anti-payload interne borne le checkpoint à 512 Kio. Ceux-ci ne remplacent pas les limites physiques du plant représenté.

## Recette et basculement

```sh
npx vitest run 'src/app/api/arena/placard/runs/[runId]/plant/route.test.ts' src/lib/kq-plant-care.test.ts
npm run check:supabase-grants
```

La recette route emploie la migration SQL dans PGlite sur une base fictive, avec session et transport Supabase simulés. Elle couvre deux intentions concurrentes, le rejeu d'une ancienne réponse, les droits, le mauvais propriétaire et la génération périmée. Elle compare l'évolution au rechargement et à la reprise sur des tests moteur, puis vérifie la clôture du cycle. Elle ne constitue pas un essai du serveur de production ni un test Safari physique.

Le journal V1 n'est pas relu par le moteur V2. La migration change le RPC et retire à `service_role` l'autorisation de l'ancien appel ; elle ne transfère ni ne supprime de partie. Le basculement opérationnel doit être coordonné : fermer l'accès au jeu, appliquer les migrations adaptées, exécuter le reset dédié et vérifié, ouvrir la nouvelle application. Ne pas servir l'ancien client en écriture contre le nouveau RPC. Les possibilités de reprise sont décrites par la procédure de reset, pas par un second moteur.
