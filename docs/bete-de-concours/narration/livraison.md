# Premier lot narratif du Quartier

Dans le Placard, ouvrir **Commerce → Communiquer** pour publier sur Instagram ou X et consulter les partenariats. L’encyclopédie de **QuizzShow** donne directement accès aux trois leçons et à leurs trente exercices.

| Espace | Diagnostic avant travaux | Livraison locale |
| --- | --- | --- |
| Réseaux | Le jeu comptait 150 scènes d’atelier, 450 options, sept identités fictives et huit partenariats. | L’entrée ouvre directement les publications Instagram et X. Les douze conversations du prototype ont été retirées de la navigation. Un ancien lien de fil ouvre les réseaux sociaux. |
| Encyclopédie | Neuf rayons, 52 articles et 137 fiches. | Trois articles intégrés au catalogue, soit 55 articles et 137 fiches. Chaque leçon contient ses exercices. Un ancien lien vers un passage ouvre toujours ce passage. |
| Quiz | La banque réellement tirée compte 1 000 questions. Un audit antérieur avait déjà corrigé 570 entrées. Une nouvelle banque complète aurait dupliqué ce travail. | Inventaire intégral reproductible, douze textes compétitifs révisés sous leur ID et trente exercices libres répartis entre les trois leçons. La base du classement compte 1 000 questions après intégration. |

Le jeu utilise l’[écran des Réseaux](../../../src/components/placard/KqSocialNetworks.tsx), les [articles et leur bibliographie](../../../src/lib/kanab-quest-formation.ts), les [QCM libres](../../../src/lib/kanab-quest-formation-practice.ts) et les [révisions du tournoi](tournoi-textes.json). La [note technique du prototype](social-technique.md) conserve les références du corpus retiré.

### Deux exemples de relecture

- Dans le brouillon de Jade, « Sami voudrait retirer le troisième avant la photo ». Dans le prototype archivé, « Sami pousse le troisième sous le bocal. Je laisse dépasser le coin. »
- L’ancienne question « Que sépare le teillage du chanvre ? » demandait une définition. La version jouée place le joueur à la sortie de l’atelier. Après réponse, le corrigé lui permet de refaire mentalement la coupe de la tige et de situer la chènevotte. Le [registre du tournoi](tournoi.md) détaille aussi la correction documentaire sur les toiles de Noyal-sur-Vilaine.

### Reprendre le corpus

Les nouvelles discussions et le lot pédagogique disposent d’un [visa indépendant](relecture.md). La [bible](bible.md) et les [six fiches](personnages.md) fixent les voix. La [matrice d’entraînement et les sources](formation-quiz.md) indiquent ce que chaque référence permet d’affirmer. La [méthode de production et sa commande type](production.md) permettent de confier le prochain lot aux mêmes rôles.

Les 150 scènes historiques de l’atelier, les 52 articles et les 137 fiches de départ restent disponibles. Les 988 autres questions du tournoi gardent leur texte de la version précédente. Le prochain lot éditorial identifié porte sur quatre questions dont les longueurs de réponse méritent une lecture en contexte.

### Portée des vérifications

- `npm run check:quiz` valide 1 000 entrées, les sources, les textes relus et les quotas 800/100/100. Comparaison des deux banques jouées par ID, options, clé correcte, thème, niveau et domaine. Douze entrées diffèrent par le texte ou les références. Un tournoi engagé relit le plan qu’il a enregistré. Le script PostgreSQL hebdomadaire réussit ses 88 contrôles, notamment la désignation du champion et la prévention d’une attribution en double.
- La [recette historique du prototype](social-technique.md) consigne les contrôles de sauvegarde et de reprise. Sa migration privée `20261126000100` a été appliquée au projet Supabase lié le 26 novembre 2026. Retirer l’entrée du jeu ne demande aucune opération sur les sauvegardes.
- Le scénario `node scripts/audit-placard-navigation.mjs --social-networks` couvre l’entrée au marché, les anciens liens et les trente exercices de QuizzShow. [Rapport du navigateur](../../../output/placard-navigation/social-networks-report.json)
- La compilation Next.js 16.4.6 et le typage aboutissent. Pendant la génération statique, certaines lectures Supabase du catalogue public de la boutique échouent dans cet environnement au réseau restreint. Les preuves de jeu reposent sur les données locales de recette.
