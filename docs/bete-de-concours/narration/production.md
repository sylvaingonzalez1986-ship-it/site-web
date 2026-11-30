# Produire un lot pour le Quartier

Astra donne à chaque intervenant le lot, l’intention de lecture, le point d’entrée dans le jeu et les IDs concernés. Deux lots d’écriture ou d’intégration peuvent avancer ensemble. Le relecteur reçoit les textes exacts puis rend ses décisions par ID. L’auteur reprend uniquement les passages signalés.

| Rôle du projet | Entrée et résultat attendu |
| --- | --- |
| `lcb-narrative-writer` | Une situation, les fiches et la mémoire disponible. Livre les scènes, les sorties et leurs voix. |
| `lcb-science-writer` | Une question de terrain et un registre de faits. Livre un article original, ses sections et leurs limites. |
| `lcb-quiz-designer` | Une notion et la version active de la banque. Cherche d’abord un item à améliorer. Livre distracteurs, correction et section pertinente. |
| `lcb-narrative-engineer` | Des IDs et des transitions. Raccorde à l’entrée réelle, exerce lecture, réponse, réessai et retour. |
| `lcb-editorial-reviewer` | Lot versionné d’un autre auteur. Recherche une autre bonne réponse, une voix interchangeable, un souvenir impossible ou une source trop faible. Rend les exemples et le verdict. |

Les profils de projet se trouvent dans [le répertoire des agents](../../../.codex/agents). Les compétences d’écriture, de pédagogie et de validation sont dans [les compétences du projet](../../../.agents/skills). Le skill `dialogue-systems` a été ajouté au même [commit amont](https://github.com/gamedev-skills/awesome-gamedev-agent-skills/tree/c6ca6c41c839b68319ffc08430b99ab768debc32/skills/disciplines/dialogue-systems) que `game-docs` et `game-ui-ux`. Les trois fichiers Markdown de dialogue ont été lus depuis les objets Git. Les 38 empreintes existantes ont été vérifiées contre leurs sources et les octets Git du dépôt. Licence Apache-2.0 et empreintes figurent dans le [manifeste](../../../.agents/third-party/awesome-gamedev-agent-skills/manifest.json).

**Contrat d’édition.** Le corpus social nomme chaque auteur, prédécesseur, choix, rappel et destination. Une scène terminale peut avoir une liste de choix vide. Les leçons portent un ID d’article, des ancres de sections et des sources par section. Les exercices portent une notion, une opération, un niveau, une seule bonne réponse et des références. Une révision compétitive compatible conserve l’identité et les options, archive la version relue, puis régénère la distribution à partir de la chaîne d’intégration. Pour changer le fait demandé ou la bonne réponse, décider du retrait et de la nouvelle identité dans le circuit éditorial du tournoi avant de l’intégrer.

**Reprendre le travail.** Comparer le volume et la version avec le [suivi du tournoi](tournoi.md) et le [registre des leçons](formation-quiz.md). Utiliser les sources déjà ouvertes, consigner le fait autorisé et sa limite. Passer du brouillon à la relecture puis au jeu local après correction. Les scores de la partie restent calculés par le tournoi. Conserver la vérification mobile et le chemin de retour dans la preuve de chaque lot.

**Commande type.** « Fais écrire à `lcb-narrative-writer` une publication Instagram sur le tissu prêté à Lou et les réponses que Jade pourrait y laisser. Intègre-les au fil Instagram existant. Pour le volet QuizzShow, confie la leçon à `lcb-science-writer` et fais d’abord rechercher les questions existantes par `lcb-quiz-designer`. Confie le raccordement à `lcb-narrative-engineer` et la relecture indépendante à `lcb-editorial-reviewer`. Livre les IDs, les sources et le parcours joué. »

### Vérification dans Codex le 26 novembre 2026

L’App Server VS Code `0.171.0-alpha.13` a annoncé `gpt-6.2-astra` et `gpt-6.2-sol`. Dans le projet approuvé, `config/read` a sélectionné Astra. `skills/list` avec rechargement a trouvé les trois compétences éditoriales et `dialogue-systems` actives, sans erreur. Les cinq descriptions de rôles sont apparues dans le contexte local rendu par `codex debug prompt-input`.

La première rédaction et l’intégration ont utilisé deux agents Sol et un relecteur QA indépendant pendant l’installation. Après redémarrage, cinq appels natifs distincts à `spawn_agent` avec le nom exact du rôle ont abouti dans le même espace de travail. L’auteur a suivi le papier de Sami et la chute de corde de Lou jusque dans leurs branches silencieuses. Le vulgarisateur a fait préciser la définition d’un nœud. Le concepteur de quiz a repéré un indice directement donné dans l’énoncé G13. L’ingénieur a rejoué le retour de l’exercice à 320 et 1440 px. Le relecteur a confronté ces dernières modifications aux sources et aux choix disponibles. Le [visa éditorial](relecture.md) identifie les fichiers relus.
