# Travailler sur Les Chanvriers Bretons avec Codex

Ouvrir la racine du dépôt dans VS Code et démarrer une conversation dans ce projet déjà approuvé. Le binaire de l’extension fournit `codex` dans le terminal de cette session. Sous Windows, utiliser PowerShell et `npm.cmd`. La configuration du projet sélectionne Astra pour le fil principal et Sol pour l’exécution, avec un effort moyen et jusqu’à trois spécialistes indépendants. Vérifier la sélection affichée lorsqu’un fil a déjà un modèle choisi. [Configuration locale](../.codex/config.toml) · [Sous-agents Codex](https://learn.chatgpt.com/docs/agent-configuration/subagents) · [Découverte des skills](https://learn.chatgpt.com/docs/build-skills)

## Choisir un intervenant

| Demande | Rôle | Preuve attendue |
| --- | --- | --- |
| Boutique, comptes, fidélité, paiements, dons ou droits des données | `lcb-web-commerce` | Parcours serveur et cas de test, dont répétition d’une opération si pertinente |
| Retour à la liste, focus clavier, lisibilité et états sur téléphone | `lcb-ui-ux` | Geste reproduit, état avant/après, dimensions et capture |
| Catégorie CBD, fiche producteur, indexation ou citation IA | `lcb-seo` | URL, HTML servi, signal mesuré et source datée |
| Progression, inventaire, économie ou récompense du jeu | `lcb-game-systems` | Exemple chiffré, règle serveur et effet sur une sauvegarde fictive |
| Visage, bâtiment, matériau ou animation dans le village | `lcb-game-art` | Rendu du composant joué et mesure sur le matériel ou l’émulation indiqués |
| Page producteur, voix d’un PNJ, leçon ou quiz | `lcb-editorial` | Texte sourcé ou fiction identifiée, prêt pour relecture |
| Recette indépendante ciblée | `lcb-quality` | Critère, procédure, résultat et limites |
| Comprendre abandon, ventes ou retour joueur | `lcb-analytics` | Source, période, définition, dénominateur et limites |

L’orchestrateur choisit le rôle métier ou un spécialiste existant selon le résultat demandé. Une recette HUD peut aller directement à `interface_mobile`, une mesure de rendu à `performance`, un QCM à `lcb-quiz-designer`. Pour un lot pédagogique, appliquer la répartition et la relecture déjà prévues. Un diagnostic ciblé tient dans un seul fil d’exécution. Chaque brief donne objectif, périmètre de lecture ou d’écriture, propriétaire des fichiers et preuve attendue. [Équipe du Quartier](bete-de-concours/equipe-codex.md) · [Production éditoriale](bete-de-concours/narration/production.md)

## Laboratoire de conception de L’Arène
Pour une demande de game design, charger seulement la discipline qui répond à la décision :
- `$lcb-game-design-systemique` : boucles, choix et critères de réussite.
- `$lcb-economie-tycoon` : trajectoires de trésorerie et de capacité.
- `$lcb-simulation-reproductible` : règles, temps, dés et persistance.
- `$lcb-ux-tests-jeu` : parcours joués et compréhension, en complément de `$lcb-ui-ux`.

Les versions projet et personnelles répondent à deux périmètres différents. Dans ce dépôt, privilégier la version projet correspondante afin de garder références et outils alignés sur la branche. Voir [la recette du laboratoire](bete-de-concours/design-lab/parcours.md). Le chargement de ces compétences n’autorise ni le déploiement, ni un changement de règles du jeu.

## Repères du projet

- **Commerce.** Next.js App Router 16.4.6, React 19.2.3, TypeScript, Tailwind 4 et Supabase. Partir de `src/app/boutique/`, `src/lib/shop-origin.ts`, `src/components/CheckoutButton.tsx`, `src/components/checkout/` et `src/lib/supabase/`. Viva et Bitcoin Lightning ont des parcours distincts. Pour les dons, suivre `src/app/soutenir/`. Vérifier les montants, l’état final serveur et les droits déclarés par migration. Sylvain fixe le prix juste dès 1 g, les formats et toute décision de remise. Distinguer stock marchand, achats réels et monnaie du jeu.
- **Direction artistique.** Identité verte et bretonne, Space Grotesk pour le texte, Barlow Condensed pour les titres, Caveat pour les touches manuscrites. Les fichiers de référence sont `src/app/layout.tsx`, `src/app/globals.css` et les illustrations existantes. Pour le village isométrique, partir des captures du menu Quartier, des matériaux papier et encre et des références visuelles d’AGENTS.md. Vérifier la silhouette, le geste et le coût visibles à 320 px dans le jeu. Three.js 0.187.0 et React Three Fiber 9.8.1 sont les moteurs de rendu présents.
- **Commandes.** `npm.cmd run dev` pour la preview, `npm.cmd exec -- vitest run <fichier.test.ts>` pour un comportement, `npm.cmd run lint` et `npm.cmd run build` à l’intégration. Après modification d’une migration, `npm.cmd run check:supabase-grants`. Lire les cibles et sorties d’un audit avant lancement. Des opérations commerciales se testent avec des fixtures.
- **Mesure.** Vercel Analytics, consentement et instrumentation Sentry sont présents dans le code. Une preuve d’instrumentation ne fournit ni chiffres de vente ni accès à un tableau de bord. Travailler sur export autorisé et daté pour Search Console, conversion et retours. Les requêtes CBD Bretagne et CBD breton restent prioritaires. Pour CBD naturel, CBD français, CBD producteur ou CBD pas cher, rattacher l’intention à une offre et un prix effectivement visibles.
- **Visibilité IA.** OAI-SearchBot concerne la recherche, GPTBot l’entraînement, ChatGPT-User certaines visites à l’initiative d’une personne. Pour les autres services, vérifier la documentation de leur éditeur. Mesurer les citations observées et le trafic attribuable. Ni `llms.txt` ni un endpoint expérimental ne prouvent une citation. [Documentation des robots OpenAI](https://developers.openai.com/api/docs/bots)

## Capacités locales

L’extension VS Code a fourni Codex CLI `0.171.0-alpha.13.2` lors de la recette du 27 novembre 2026. Depuis cette racine, `node scripts/check-codex-environment.mjs` relit la configuration effective, recharge les skills via l’App Server et interroge le catalogue des modèles du compte. Le contrôle fonctionne depuis le terminal ayant accès au projet approuvé et à la session Codex. Lancer un rôle dans une nouvelle conversation permet de contrôler aussi l’exécution par nom.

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
