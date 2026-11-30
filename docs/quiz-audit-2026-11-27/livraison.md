# Questions du tournoi de l’École

Les 1 000 questions accessibles au début de la mission ont reçu une lecture individuelle de l’énoncé, des choix, de la clé et du corrigé. Le registre compte 768 conservations, 62 reformulations, 42 corrections, un remplacement et 127 suspensions de tirage. Chaque ID a une décision. Les 873 questions jouables comprennent 204 questions de découverte, 407 intermédiaires et 262 avancées. Parmi ces dernières, 12 alimentent le défi du fauteuil. Ces difficultés sont estimées par la rédaction. [Registre individuel](registre.jsonl) · [Inventaire avant et après par source, thème et niveau](inventaire.json)

## Ce qui alimente une partie

Le serveur assemble cinq anciennes banques TypeScript et leurs révisions JSON, ajoute la banque éditoriale, puis applique la liste explicite des IDs actifs. Les 1 000 entrées de départ comprenaient 782 ajouts et 218 révisions. Le tirage final contient 681 ajouts et 192 révisions. Les anciennes routes de quiz et de défi répondent 410 après authentification. Les 436 QCM des anciens modules ne participent pas au tournoi. Aucune traduction, génération à la volée ou banque distante de secours n’intervient dans le chemin inspecté. Le périmètre demandé exclut les exercices.

Le serveur prépare douze questions, trois par manche. Il mélange les propositions avant d’attribuer les lettres et enregistre la clé correspondante avec le plan privé dans Supabase. Le client envoie l’ID du salon, de la question et de la proposition. Le serveur calcule le score et publie le corrigé à la clôture. Les nouveaux plans portent aussi la révision éditoriale. Les anciens plans conservent leur texte, leur ordre et leurs résultats. La banque s’intègre au build de l’application. Aucune migration de questions en base n’est requise.

## Exemples

- **Une seule réponse défendable.** Pour passer de 5 % d’éthanol au plafond canadien de 0,5 %, « réduire au moins par dix » satisfaisait aussi le choix « réduire au moins par deux ». Le second choix dit désormais « diviser exactement par deux ». Le corrigé calcule 2,5 % et 0,5 %. [Règlement canadien, art. 102.3](https://laws-lois.justice.gc.ca/eng/regulations/SOR-2018-144/section-102.3.html)
- **Lire une fiche de variété.** Pour Bedrolite, il fallait connaître par cœur la marque à dominante CBD. Les quatre propositions affichent désormais les teneurs moyennes en CBD et THC du catalogue. Le joueur peut comparer les valeurs et la correction précise leur portée. [Tableau du fabricant](https://bedrocan.com/cannabis-products/cannabis-flowers/)
- **Distinguer un résultat de sa portée.** La question de l’essai THC-AD demandait quel symptôme le dronabinol « a réduit ». Elle précise désormais que l’amélioration apparaît sur une des deux mesures principales. Le corrigé explique le résultat de l’autre mesure. [Publication de l’essai](https://pmc.ncbi.nlm.nih.gov/articles/PMC12681754/)
- **Reconnaître une pratique historique.** Deux propositions pouvaient décrire les *tea-pads*, où le rapport LaGuardia documente la consommation et la vente. La question porte désormais sur l’activité collective des visiteurs et les choix répondent tous à cette question. [Rapport LaGuardia, pages 10–11](https://www.mediwietsite.nl/wp-content/uploads/2018/11/La-Guardia-report-1944.pdf)

Les suspensions concernent notamment des listes de terroirs, de pedigrees ou d’arômes à deviner sans extrait de catalogue, des détails de publication clinique ou analytique sans données à interpréter, des doublons d’objectif et des sources insuffisantes. Les fichiers de lots conservent les propositions des rédacteurs. Le registre indique la décision effectivement appliquée, y compris lorsqu’un remplacement envisagé a abouti à une suspension.

## Sources et validation

Les IDs de sources du registre renvoient à la bibliographie du jeu. Elle conserve titres, liens, dates, passages et limites de consultation, y compris pour les questions suspendues. Les dossiers éditoriaux antérieurs conservent les faits élémentaires par ID. La revue a rouvert les références des cas litigieux et des sujets sensibles sélectionnés. Les autres décisions s’appuient sur les passages et les vérifications antérieures consignés. Aucune statistique distante de réussite ou d’abandon n’a été consultée. [Bibliographie](../../src/lib/kanab-quest-hemp-quiz-public-sources.json) · [Faits par question](../quiz-2000/integrated-editorial.json)

Le contrôle indépendant a relu les changements et les suspensions, ainsi qu’un échantillon de 33 questions couvrant les couples thème et niveau représentés au départ. La vérification s’est étendue aux thèmes où apparaissaient des défauts récurrents. La chaîne d’import vérifie les empreintes de la banque de départ, des lots, la revue distincte, les identifiants, les choix, la clé et les références. La sélection de départ reste archivée et la liste de suspension est explicite. [Empreintes des lots](release.json) · [Contrôle de la banque jouable](../../output/quiz-2000/check.json)

## Recette locale

Le pupitre affiche le thème, le numéro de question et le niveau. À la clôture, il place la bonne réponse et son explication en haut de l’écran. À la fin du tournoi, le carnet permet de rouvrir les corrections vues pendant la visite et d’accéder aux fiches correspondantes. Recharger la page efface ce carnet en mémoire. Le serveur conserve le score.

Le contrôle de publication, 37 tests ciblés, TypeScript et ESLint ont réussi. Les tests couvrent le tirage de chaque ID actif, le mélange des choix, la projection publique avant et après réponse et la compatibilité des plans. Le diagnostic SQL a également rejoué 140 contrôles de tournoi et 88 contrôles hebdomadaires sur base locale.

Chromium 158 sous Windows, avec base PGlite et joueur fictif, a joué une partie de douze questions sur six thèmes. Onze réponses justes, une erreur à zéro point, douze soumissions et une finale enregistrée. Une interruption HTTP 503 a été simulée. La recette du corrigé, du score et du renvoi à la fiche utilise des fenêtres de 320, 390 et 1 440 px. La partie complète a précédé la dernière précision de texte sur le beurre au cannabis. Cette question a une recette ciblée distincte dans la révision finale. Publication en production en attente d’autorisation. [Partie complète](../../output/quiz-audit-2026-11-27/tournoi-complet/report.json) · [Recette ciblée](../../output/quiz-audit-2026-11-27/ui/report.json)

## Retour arrière local

Le fichier compressé contient le JSON réellement chargé avant intervention, y compris les modifications locales déjà présentes. Pour reproduire la révision précédente dans une copie de travail, conserver les fichiers d’audit, donner au reçu de publication une liste `lots` vide et la date `2026-11-26`, puis lancer `npm run integrate:quiz` et `npm run check:quiz`. Les 1 000 IDs de départ doivent redevenir jouables avec l’empreinte de contenu `48fb321b3643`. L’historique des parties est porté par chaque plan de tournoi. [Instantané initial](tournament-before.json.gz)
