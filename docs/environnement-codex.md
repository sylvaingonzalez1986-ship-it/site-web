# Travailler sur Les Chanvriers Bretons avec Codex

Ouvrir la racine du dépôt dans VS Code et démarrer une conversation dans ce projet déjà approuvé. Le binaire de l’extension fournit `codex` dans le terminal de cette session. Sous Windows, utiliser PowerShell et `npm.cmd`. La configuration choisit Astra 6.3 pour la coordination et Sol 6.2 pour les tâches ciblées. Trois spécialistes au plus travaillent simultanément. La seconde lecture sensible utilise Astra 6.3 avec un effort élevé. Vérifier la sélection affichée lorsqu’un fil a déjà un modèle choisi. [Configuration locale](../.codex/config.toml) · [Sous-agents Codex](https://learn.chatgpt.com/docs/agent-configuration/subagents) · [Découverte des skills](https://learn.chatgpt.com/docs/build-skills)

## Profils de travail

La configuration s’applique aux nouveaux fils Codex du projet approuvé. Les réglages de l’application mobile restent propres à la conversation. La vitesse demandée est Standard. La connexion à ChatGPT pour Astra 6.3 demande une CLI au moins en version 0.177.1. Pour le mode persistant, utiliser une version compatible, par exemple 0.178.0 ou ultérieure, et vérifier le catalogue du compte.

| Depuis la racine du dépôt | Usage | Modèle et effort |
| --- | --- | --- |
| `node scripts/codex-session.mjs simple` | Travail délimité | Sol 6.2, moyen |
| `node scripts/codex-session.mjs projet` | Mission ordinaire | Astra 6.3, moyen |
| `node scripts/codex-session.mjs audit` | Analyse transversale | Astra 6.3, élevé |
| `node scripts/codex-session.mjs long` | Essais successifs jusqu’à un résultat vérifiable | Astra 6.3, persistant |

Ajouter `--check` pour contrôler la connexion et le catalogue sans lancer de génération. Le lanceur interactif ne choisit pas de modèle de secours. Vérifier le modèle et l’effort au démarrage avec `/status`. Une mission persistante peut consommer sensiblement plus de quota. L’activation des objectifs par `features.goals` ne sélectionne pas à elle seule le mode persistant. Dans un fil compatible, utiliser `/persistent` ou choisir Astra 6.3 et le bouton ∞ dans l’application de bureau après activation de Persistent mode dans les réglages généraux.

Exemple de mission longue sur une copie de travail dédiée

> Reproduis un double comptage avec un duel fictif. Corrige en local. Vérifie le refus, la perte de réponse et la reconnexion. Termine quand le score, l’historique et le classement concordent après la seconde lecture, ou à la limite de temps convenue. Ne publie rien.

## Protéger les chantiers simultanés

Examiner `git status --short --branch` et `git worktree list` avant de travailler. Pour une nouvelle mission indépendante, `node scripts/codex-worktree.mjs arene` crée la branche `codex/arene` depuis HEAD et une copie de travail dans un dossier frère. Une référence locale ou un commit complet peuvent être fournis en deuxième argument. Aucune actualisation réseau implicite. Ne pas réutiliser le nom d’un autre chantier.

Ouvrir cette copie avant de lancer Codex. Les modifications non validées et fichiers ignorés restent dans la copie d’origine. Si un correctif dépend de changements non validés, identifier leur propriétaire et attendre leur intégration ou coordonner une reprise ciblée. Ne jamais recopier les secrets. Comparer les changements à une base vérifiée et tester le résultat réuni avant toute intégration autorisée.

## Preuve vidéo

Utiliser la vidéo originale quand la lecture est disponible. Pour examiner un instant précis sur un poste équipé de FFmpeg 5.1 ou ultérieur, utiliser `node scripts/codex-video.mjs capture.mp4 3.24`. Le script accepte un fichier local MP4, MOV ou WebM. Il crée un répertoire temporaire privé avec un manifeste et jusqu’à 21 images horodatées sur environ une seconde de part et d’autre du geste. Utiliser un dossier temporaire hors dépôt. Les secondes sont comptées depuis le début de la vidéo.

Lire les images désignées par le manifeste, relever les instants, noter les limites de l’échantillonnage et rejouer le geste sur le même état fictif. Une image manquante ou un geste invisible restent incertains. L’extraction ne traite pas le son. Supprimer uniquement le répertoire temporaire de cet essai une fois les preuves utiles conservées en privé. Ne jamais publier les captures brutes.

## Vérification de l’environnement

Exécuter `node scripts/check-codex-environment.mjs` depuis le projet approuvé pour contrôler les choix effectifs, le registre et les modèles proposés. Le contrôle seul ne prouve aucune génération. Lancer `node --test scripts/codex-worktree.test.mjs scripts/codex-video.test.mjs` pour vérifier l’isolation et les extraits sur des données fictives. Les tests de décodage sont ignorés si FFmpeg est absent.

[Modèles](https://learn.chatgpt.com/docs/models) · [Travail prolongé](https://learn.chatgpt.com/docs/long-running-work) · [Copies Git](https://learn.chatgpt.com/docs/environments/git-worktrees) · [Configuration](https://learn.chatgpt.com/docs/config-file/config-reference)

## Choisir un intervenant

| Demande | Rôle | Preuve attendue |
| --- | --- | --- |
| Boutique, comptes, fidélité, paiements, dons ou droits des données | `lcb-web-commerce` | Parcours serveur et cas de test, dont répétition d’une opération si pertinente |
| Retour à la liste, focus clavier, lisibilité et états sur téléphone | `lcb-ui-ux` | Geste reproduit, état avant/après, dimensions et capture |
| Catégorie CBD, fiche producteur, indexation ou citation IA | `lcb-seo` | URL, HTML servi, signal mesuré et source datée |
| Progression, inventaire, économie ou récompense du jeu | `lcb-game-systems` | Exemple chiffré, règle serveur et effet sur une sauvegarde fictive |
| Visage, bâtiment, matériau ou animation dans le village | `lcb-game-art` | Rendu du composant joué et mesure sur le matériel ou l’émulation indiqués |
| Page producteur, voix d’un PNJ, leçon ou quiz | `lcb-editorial` | Texte sourcé ou fiction identifiée, prêt pour relecture |
| Changement sensible après les premiers tests | `contre_verification` | Avis indépendant sur la même version et contre-exemple recherché |
| Recette indépendante ciblée | `lcb-quality` | Critère, procédure, résultat et limites |
| Comprendre abandon, ventes ou retour joueur | `lcb-analytics` | Source, période, définition, dénominateur et limites |

L’orchestrateur choisit le rôle métier ou un spécialiste existant selon le résultat demandé. Une recette HUD peut aller directement à `interface_mobile`, une mesure de rendu à `performance`, un QCM à `lcb-quiz-designer`. Pour un lot pédagogique, appliquer la répartition et la relecture déjà prévues. Un diagnostic ciblé tient dans un seul fil d’exécution. Chaque brief donne objectif, périmètre de lecture ou d’écriture, propriétaire des fichiers et preuve attendue. [Équipe du Quartier](bete-de-concours/equipe-codex.md) · [Production éditoriale](bete-de-concours/narration/production.md)

## Repères du projet

- **Commerce.** Next.js App Router 16.4.6, React 19.2.3, TypeScript, Tailwind 4 et Supabase. Partir de `src/app/boutique/`, `src/lib/shop-origin.ts`, `src/components/CheckoutButton.tsx`, `src/components/checkout/` et `src/lib/supabase/`. Viva et Bitcoin Lightning ont des parcours distincts. Pour les dons, suivre `src/app/soutenir/`. Vérifier les montants, l’état final serveur et les droits déclarés par migration. Sylvain fixe le prix juste dès 1 g, les formats et toute décision de remise. Distinguer stock marchand, achats réels et monnaie du jeu.
- **Direction artistique.** Identité verte et bretonne, Space Grotesk pour le texte, Barlow Condensed pour les titres, Caveat pour les touches manuscrites. Les fichiers de référence sont `src/app/layout.tsx`, `src/app/globals.css` et les illustrations existantes. Pour le village isométrique, partir des captures du menu Quartier, des matériaux papier et encre et des références visuelles d’AGENTS.md. Vérifier la silhouette, le geste et le coût visibles à 320 px dans le jeu. Three.js 0.187.0 et React Three Fiber 9.8.1 sont les moteurs de rendu présents.
- **Commandes.** `npm.cmd run dev` pour la preview, `npm.cmd exec -- vitest run <fichier.test.ts>` pour un comportement, `npm.cmd run lint` et `npm.cmd run build` à l’intégration. Après modification d’une migration, `npm.cmd run check:supabase-grants`. Lire les cibles et sorties d’un audit avant lancement. Des opérations commerciales se testent avec des fixtures.
- **Mesure.** Vercel Analytics, consentement et instrumentation Sentry sont présents dans le code. Une preuve d’instrumentation ne fournit ni chiffres de vente ni accès à un tableau de bord. Travailler sur export autorisé et daté pour Search Console, conversion et retours. Les requêtes CBD Bretagne et CBD breton restent prioritaires. Pour CBD naturel, CBD français, CBD producteur ou CBD pas cher, rattacher l’intention à une offre et un prix effectivement visibles.
- **Visibilité IA.** OAI-SearchBot concerne la recherche, GPTBot l’entraînement, ChatGPT-User certaines visites à l’initiative d’une personne. Pour les autres services, vérifier la documentation de leur éditeur. Mesurer les citations observées et le trafic attribuable. Ni `llms.txt` ni un endpoint expérimental ne prouvent une citation. [Documentation des robots OpenAI](https://developers.openai.com/api/docs/bots)

## Capacités locales

L’extension VS Code a fourni Codex CLI `0.171.0-alpha.13.2` lors de la recette du 27 novembre 2026. Depuis cette racine, `node scripts/check-codex-environment.mjs` relit la configuration effective, recharge les skills via l’App Server et interroge le catalogue des modèles du compte. Le contrôle fonctionne depuis le terminal ayant accès au projet approuvé et à la session Codex. Le catalogue confirme les noms proposés. Pour vérifier le démarrage effectif, suivre le [contrôle dans VS Code](bete-de-concours/equipe-codex.md#vérifier-dans-vs-code).

Dans la session de recette, Pencil et les connecteurs Codex Apps étaient proposés par l’hôte, notamment Pages, Sites, Runway, Gmail et la gestion des plugins. ImageGen était exposé comme outil. La CLI autonome a retourné une liste MCP vide. Aucun de ces constats n’établit une connexion à Search Console, à Vercel, aux paiements ou à la production. Chrome local et Puppeteer servent aux diagnostics visuels. L’utilisation d’un service facturé requiert l’accord de Sylvain.

## Installation et maintenance

Les profils et skills font partie de la copie de travail. Rouvrir cette racine et lancer une nouvelle conversation réutilise les fichiers présents. Pour une petite correction, passer du diagnostic à la correction puis à la vérification. Pour une refonte, utiliser le parcours Lean avec une constitution commune, trois documents par chantier et un dossier explicite fourni à chaque intervenant. [Prise en main de Spec Kit](../.specify/README.md)

| Source épinglée | Sélection locale |
| --- | --- |
| [Agency Agents, manifeste et licence](../.agents/third-party/agency-agents/manifest.json) | Huit rôles métier condensés. Les profils fournisseur restent hors du registre actif. |
| [Addy Osmani, provenance et licence](../.agents/third-party/addyosmani-agent-skills/README.md) | Contexte et recherche de sources, débogage, navigateur, UI, performance web, sécurité défensive, TDD, implémentation incrémentale, revue, API et accessibilité. Le nom local `web-performance-optimization` distingue le profil web du profil jeu déjà installé. |
| [GitHub Spec Kit, provenance et licence](../.specify/upstream.json) | Preset Lean, suivi dans un checkout et contrôles ponctuels de cohérence et de couverture. |

Pour mettre à jour, récupérer la révision candidate à part, comparer les fichiers retenus aux chemins et empreintes du manifeste, examiner les changements de scripts et de consignes, puis reporter les adaptations utiles et leurs empreintes. Aucun chargement automatique du catalogue fournisseur. Pour retirer une intégration, identifier ses chemins dans le registre correspondant, vérifier le diff de chaque fichier, puis retirer uniquement les entrées choisies et leurs références dans ce guide ou dans les rôles. Conserver les dossiers `specs/<id>` des chantiers et les entrées de jeu antérieures. Relancer le contrôle natif dans une nouvelle conversation ou un terminal du projet.

## Recette du 27 novembre 2026

Le contrôle natif a retrouvé 19 rôles dans le registre et 36 skills projet actifs, dont les huit nouveaux rôles, les douze adaptations Addy et les sept skills Spec Kit. Un fil Codex en lecture seule a lancé `lcb-ui-ux` par son nom avec le skill homonyme. Les métadonnées d’exécution du parent et de l’enfant confirment respectivement `gpt-6.2-astra` et `gpt-6.2-sol`, en effort moyen. Les autres nouveaux rôles ont été contrôlés à la découverte.

Le rôle a lu le composant du sas d’âge et le HTML de la preview locale (HTTP 200). La recette complémentaire dans Chrome 158 avec Puppeteer, en émulation tactile 390 × 844, a placé le focus sur « Non » puis envoyé Entrée. L’avis de refus apparaît, la page tient dans la largeur et le focus se retrouve sur `BODY`. L’annonce du refus par lecteur d’écran reste à vérifier. Le navigateur de recette autorisait uniquement les GET sur la boucle locale. La reproduction interactive a abouti sur l’origine `localhost:3000` annoncée par Next. [Entrée du sas](../output/codex-diagnostic/age-entree-390.png) · [État après refus](../output/codex-diagnostic/age-refus-390.png) (captures locales hors Git).
