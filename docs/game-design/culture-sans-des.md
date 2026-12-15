# Culture longue — vérifier une étape, pas lancer les dés

Branche de travail à part, après le candidat Arène 2095e4c. Pas de modification des sauvegardes ni de déploiement.

- Sur les cultures indépendantes zonées avec un calendrier, **Vérifier l’étape** engage le travail historique (30 minutes du joueur ou de la réservation salarié, selon le devis). Aucune simulation de dé. Le bilan suivant n’engage pas une seconde fois ces 30 minutes. Les soins, la fenêtre et le calendrier restent disponibles. La clôture d’une fenêtre sans observation n’invente pas de dé ni de pénalité de visite.
- La lecture utilise la vitalité au bilan et, lorsqu’il existe, le relevé d’eau au début de l’étape. Les valeurs 30/65 de vitalité et 25/90 d’eau sont des repères de jeu initiaux, pas des seuils agronomiques. Le score n’ajoute pas de dégâts historiques sur le rendement ; les soins et incidents gardent leurs propres flux. Le séchage est évalué sur ses réglages et son exposition à la finalisation par la chaîne existante, pas par un lancer ou une vitalité fictive.
- Le passage récolte → choix de support → séchage → lot conserve les opérations d’origine et leurs reçus. Une ancienne partie dont le dé a été tiré conserve ce résultat sans frais supplémentaires. La Botte est retirée du nouveau semis zoné sans modifier la collection.
- Les vieux parcours partagés et les scénarios pédagogiques non calendaires ne sont pas migrés par cette branche. Le retrait de ces derniers est à traiter séparément si on veut interdire tous les dés en dehors de l’Arène, y compris les archives et démonstrations.

## Contrôles
Lancer `node scripts/test-placard-culture-work-steps.mjs` (PGlite : observation, 30 min, absence de dé, reçu unique et persistance), les tests `kq-farm-stage-assessment.test.ts`, les recettes système et le scénario navigateur du shell. Deux profils réellement connectés, le réglage de la courbe de rendement et la recette physique restent des conditions avant ouverture.
