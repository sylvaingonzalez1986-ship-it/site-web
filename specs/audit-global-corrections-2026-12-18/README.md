# Corrections de l’audit global — Kanab Quest

## Mandat

Le 18 décembre 2026, après l’audit noté 77/100 de la révision `caf1218`, Sylvain demande : « Effectue tt les changements nécessaires ».

La réalisation couvre les constats F01–F24 : règles et résultats de la Table, continuité des lots, facturation et délais, dotation, préparation économique, navigation, tutoriel, accessibilité et preuves. Trois spécialistes explicitement sélectionnés sur Astra 6.3 réalisent les lots compétition, économie et interface ; la coordination réalise le suivi des lots, les reçus et l’instrumentation.

## Décisions

- Conserver la direction artistique, les Buddies, le bac vivant et les données enregistrées.
- Versionner les corrections du calcul de la Table ; ne pas recalculer les anciens résultats.
- Expliquer les circuits Table/Général sans modifier arbitrairement leurs contributions.
- Formaliser le minimum demandé de 100 g par saison dans la formule serveur ; préserver les attributions historiques et présenter les compléments au financement.
- Distinguer une information indisponible d’un montant nul confirmé ; utiliser les échéances et cadences du serveur.
- Présenter les conséquences économiques et les raisons d’indisponibilité avant le geste ; ne pas modifier les coefficients de rentabilité sans étude commune des profils.
- Conserver les migrations préparées dans le dépôt. La branche de livraison ne déclenche pas de déploiement automatique. La production nécessite la demande distincte prévue par AGENTS.md.

## Preuves

Les détails de chaque lot et les commandes de reproduction sont dans `competition.md`, `economy.md`, `interface.md` et `continuity.md`. Le bilan intégré est dans `docs/bete-de-concours/AUDIT-GLOBAL-CORRECTIONS-2026-12-18.md`.

Les essais utilisent des données fictives, Chromium local et PGlite. Un test local ou une émulation ne remplace ni Safari sur l’iPhone physique, ni un essai de compréhension avec un débutant. La note de l’audit n’est pas automatiquement relevée à 90.

## Livraison locale

431 tests distincts dans les deux sélections intégrées, TypeScript complet, compilation Next.js 16.4.6 en mode Webpack allégé, ESLint ciblé et contrôle des droits sur 622 migrations réussis. L’essai standard Turbopack a été interrompu avec le code 137 ; sa validation n’est pas revendiquée. Le parcours post-récolte final passe sur trois formats. Les résultats structurés sont dans verification.json.

Le push a été rejeté par le contrôle automatique d’autorisation, qui demande un accord explicite de publication de cette nouvelle branche sur GitHub. Aucun autre canal de publication n’a été essayé. La copie locale et le dossier de livraison permettent de revoir et de reprendre les changements. Le protocole de compréhension est dans validation-humaine.md.
