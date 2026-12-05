# Fil social IA : essai privé en production

Compte client connecté figurant dans `ADMIN_ALLOWED_EMAILS` : L’Arène → Réseaux → Essayer les personnages · Bêta. Le jeu normal ne change pas. Les 36 scènes et les échanges sont indépendants du journal, de l’économie et des réseaux publics. L’IA s’appuie sur le message du testeur et le dernier tour, pas sur le titre de la scène. Les personnages peuvent se taire au lieu de changer de sujet.

Configurer `KQ_SOCIAL_BETA_OPENAI_API_KEY` comme variable privée sur le projet Vercel, puis redéployer. Sans clé, les scènes sont lisibles mais aucune réponse n’est simulée ou facturée. Ne pas utiliser une variable publique ni une clé partagée avec d’autres projets. GPT-5.4 est demandé côté serveur.

Protection dès avant l’appel : session client vérifiée, liste d’accès admin, requête d’origine vérifiée, texte limité, réessais verrouillés, fenêtre globale de 16 essais par 24 h et 3 essais par minute et par compte. Une génération maximum par essai, sans outils ni stockage demandé à l’API ; arrêt si plus de 2 000 tokens d’entrée. L’onglet affiche le nom du modèle si celui-ci est renvoyé. Arrêt immédiat au prochain déploiement via `KQ_SOCIAL_BETA_ENABLED=false`. Aucune migration supplémentaire pour le fil : le quota utilise le RPC existant.

## Recette de fusion dans le fil du jeu

Appliquer la migration `20261205001500_kq_social_unified.sql` avant la publication.
Le fil intégré est ouvert aux comptes de test administrateur. Pour le couper,
positionner `KQ_SOCIAL_UNIFIED_ENABLED=false`. Le panneau séparé est retiré.
Le texte du joueur est validé et conservé avec le journal existant ; les commentaires IA
sont réservés une seule fois après la publication, sans impact sur le calcul du jeu.

Vérifications : `npm test -- --run src/lib/*social*.test.ts`,
`npm run test:player-work:sql`, `npm run check:supabase-grants`, et
`node scripts/audit-placard-social-unified.mjs` (Chrome à 390 et 1280 px,
réponses de test, zéro appel externe). L’ancien journal, les comptes et les données de
partenariat n’ont pas à être migrés ; la migration ajoute seulement les réactions et
les coûts de travail des nouveaux gestes.
