# Équipe Codex du Quartier

Dans Codex de ChatGPT Desktop sur le Mac mini (ou VS Code si c’est le client utilisé), ouvre la copie de travail approuvée du dépôt et démarre une conversation attachée à cette copie. En Codex Cloud, vérifier d’abord que l’environnement est bien associé au dépôt ; un environnement simplement listé ne prouve pas qu’il exécute le bon projet. La [configuration du projet](../../.codex/config.toml) sélectionne GPT-6.3 Astra pour le fil principal et GPT-6.2 Sol pour les sous-agents ordinaires, avec un effort moyen. Le rôle de seconde lecture choisit explicitement Astra 6.3 en effort élevé. La configuration permet jusqu’à trois fils de sous-agents ouverts en plus du fil principal. La mission détermine les rôles à lancer. [Documentation des sous-agents](https://learn.chatgpt.com/docs/agent-configuration/subagents)

| Rôle | Périmètre et preuve attendue |
| --- | --- |
| `jeu_3d` | Scènes, bâtiments et personnages. Actif chargé, geste et observation en scène. |
| `interface_mobile` | Composants, styles, navigation et accessibilité. Parcours, fenêtre, capture ou mesure. |
| `gameplay` | Règles, progression et équilibre. Valeurs utilisées et cas vérifiable. |
| `performance` | Temps de chargement et de rendu, mémoire ou réseau. Scénario et mesures comparables. |
| `sauvegardes_securite` | Persistance et sécurité défensive. Chemin serveur, invariant et vérification locale. |
| `qa` | Relecture indépendante et tests ciblés. Étapes ou commandes et résultats observés. |
| `contre_verification` | Avis indépendant sur les modifications sensibles. Risques, contre-exemples, preuve et limites. |

## Déléguer une mission

Pour les discussions fictives, les leçons et les QCM, les [cinq rôles éditoriaux et leur mode d’emploi](narration/production.md) complètent cette équipe. Leur lancement par nom a été exercé dans le projet le 26 novembre 2026.

Garde un seul agent pour une question ciblée. Pour les travaux qui gagnent à être menés en parallèle, donne à chaque spécialiste une question distincte, les références validées, ses fichiers (aucun chevauchement d’écriture), ses contraintes, les actions autorisées, les tests attendus et la preuve de fin. Le coordinateur tranche les choix partagés, intègre les résultats et vérifie le parcours complet. Avant toute publication, déploiement, message à un tiers ou modification de données réelles, obtenir un accord explicite couvrant l’action et la cible ; ne pas redemander un accord déjà donné dans son périmètre. Pour une interaction en scène, les rôles jeu et interface examinent le même geste dans la même situation. Un diagnostic se fait en lecture seule.

Les procédures `$lcb-jeu-3d`, `$lcb-ui-ux` et `$lcb-seo` sont découvertes dans [`.agents/skills`](../../.agents/skills). Utilise ces compétences pour charger le contexte du métier au moment de la mission. [Documentation des compétences locales](https://learn.chatgpt.com/docs/build-skills#where-codex-loads-local-skills)

## Revoir les changements sensibles

Après le premier contrôle, confier au rôle `contre_verification` un fil distinct en lecture seule avec les critères, la version initiale, les modifications finales et les preuves. Demander son propre verdict. Confronter les deux résultats avant intégration. Le rôle hérite des permissions du fil parent. Son mandat de lecture seule ne remplace pas une restriction technique. Ne lui transmettre aucune donnée réelle de joueur.

Deux cas fictifs permettent de vérifier la distinction entre notification et écriture. Avec 7 points initiaux et 3 points par victoire, le réessai du même duel A doit laisser 10 points après reconnexion. Deux victoires distinctes A et B doivent donner 13 points malgré une notification répétée. En cas de divergence, suivre l’identifiant jusqu’au résultat serveur. Une réussite sur ces exemples ne valide pas le jeu connecté.

[Profils, isolation et preuve vidéo](../environnement-codex.md#profils-de-travail)

## Vérifier le client Codex

Pour contrôler le choix par défaut, vérifier la connexion ChatGPT avec `codex login status` et la configuration active avec `node scripts/check-codex-environment.mjs` dans le terminal du projet approuvé. Voir le [guide Mac et PATH ponctuel](../environnement-codex.md#vérifier-le-client-utilisé-sans-modifier-sa-configuration) si le binaire intégré à ChatGPT est absent du PATH. Le contrôle du catalogue ne lance aucune requête de génération. Lorsque le microtest est autorisé, sans clé API active et avec la connexion ChatGPT, lancer depuis la racine approuvée avec le modèle par défaut pour vérifier effectivement celui-ci.

```sh
codex exec --ephemeral --sandbox read-only "Sans aucun outil, réponds uniquement par le résultat de 137 fois 23 en chiffres."
```

Contrôler le modèle et l’effort indiqués dans le bandeau, la fin de la commande et la réponse `3151`. Pour un profil explicite, si son nom et son effort apparaissent au catalogue du client, le tester séparément avec `--model gpt-6.3-astra -c 'model_reasoning_effort="ultra"'` (exemple d’effort Ultra, aucun changement de configuration permanente). Ne pas confondre modèle demandé, modèle annoncé et réponse réellement retournée. En cas de refus, relever la version du client, le message et ce qui reste non vérifiable ; ne pas répéter des générations coûteuses ni basculer vers une API facturée. Un résultat sur un poste ne valide pas les autres clients. Pour un contrôle de disponibilité seulement, utiliser `--check` sans lancer de microtest.

Lors du précédent essai, le 25 novembre 2026, l’App Server du binaire VS Code `0.171.0-alpha.13` a chargé les réglages de ce dépôt déjà approuvé. `model/list` a retourné les deux modèles de cette époque et `skills/list` avec rechargement forcé a retourné les 13 compétences du projet actives, sans erreur. Les six profils TOML passent la lecture locale. La délégation Sol a servi durant la mission. L’appel des six rôles personnalisés par leur nom reste à vérifier dans un nouveau fil.

Depuis une nouvelle conversation ouverte à la racine du dépôt, tu peux tester un rôle avec cette demande.

> Délègue uniquement au rôle `qa`. En lecture seule, lis la première ligne de `.codex/agents/qa.toml` et rapporte-la avec le modèle du sous-agent si la session l’affiche.

La réponse attendue pour le fichier est `name = "qa"`. Le modèle et le rôle affichés dans le fil enfant permettent de vérifier l’exécution quand le client expose ces informations. Le choix effectif dépend du fil et des modèles disponibles dans la session. Une fois la mission finie, remettre le verdict et les liens en français : « Testé en privé », « Déployé », « Vérifié en production » sont trois états distincts ; fournir une preuve du parcours mobile, préciser émulation ou iPhone physique et au plus trois priorités pour un bilan. [Référence de configuration](https://learn.chatgpt.com/docs/config-file/config-reference)
