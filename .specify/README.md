# Spec Kit Lean

Ce profil adapte le preset officiel [Lean Workflow 1.0.0](presets/lean/preset.yml) de GitHub Spec Kit aux gros chantiers qui cumulent plusieurs parcours, contrats, lots ou risques. Les changements ciblés suivent le processus habituel d’[AGENTS.md](../AGENTS.md).

La [constitution](memory/constitution.md) s’applique à tout le dépôt. Chaque chantier consigne sa portée et son exécution dans `specs/<id>/spec.md`, `plan.md` et `tasks.md`. Utiliser un identifiant stable comme `export-commandes`. La coordination choisit les identifiants uniques avant de lancer des chantiers en parallèle.

## Dans Codex

Utiliser `$speckit-specify`, `$speckit-plan`, `$speckit-tasks` puis `$speckit-implement` selon la phase demandée. Les skills lisent les commandes Lean distribuées avec ce dépôt et rédigent chaque document directement. `$speckit-constitution` met à jour la constitution sur demande du responsable du projet.

Ajouter `$speckit-analyze` avant l’implémentation pour relire un ensemble complexe, et `$speckit-converge` après l’implémentation pour vérifier la couverture du chantier. Ces deux skills viennent du cœur Spec Kit. Les étapes peuvent se suivre dans le même mandat. L’intégration repose sur les skills Codex du dépôt et le helper local.

## Dossier actif et travail en parallèle

La coordination peut sélectionner le dossier dans son checkout avec `node .specify/scripts/feature.mjs select specs/<id>`. Ce geste écrit `.specify/feature.json`, un pointeur ignoré par Git et propre au checkout. Les documents du chantier restent sous `specs/` et peuvent être suivis par Git selon le workflow du dépôt.

Pour une reprise en ligne de commande, `plan`, `tasks` et `check` acceptent un dossier explicite ou prennent `SPECIFY_FEATURE_DIRECTORY` avant le pointeur. Les skills et les agents délégués passent le chemin explicite. Seul `select` écrit le pointeur et sa persistance peut être désactivée par `SPECIFY_FEATURE_NO_PERSIST=1`.

Séquencer les features partageant un checkout. Pour deux features menées simultanément, préparer un worktree par feature et y transmettre le chemin autorisé. Pour plusieurs lots d’une même feature, la coordination conserve la responsabilité de `tasks.md` et attribue des fichiers distincts.

## Vérification locale

Le helper utilise Node.js, déjà nécessaire au dépôt. Pour un essai dans un checkout jetable, utiliser les trois skills de rédaction avec le même dossier, puis vérifier les fichiers.

```text
$speckit-specify Préparer specs/exemple pour un export fictif.
$speckit-plan Planifier specs/exemple.
$speckit-tasks Découper specs/exemple.
```

`node .specify/scripts/feature.mjs check specs/exemple` vérifie ensuite leur présence et leur taille. Les commandes du helper conservent les documents présents. Les skills lisent leur contenu pour toute reprise.

Le [registre des sources](upstream.json) décrit la version amont et les adaptations. La [licence MIT](LICENSE) couvre les éléments dérivés de GitHub Spec Kit.
