# Flux de L’Arène
Partir du moteur `src/lib/kanab-quest.ts` et des libellés de vente/équipement. Suivre les appels serveur et la migration réellement active pour le lot. Garder les euros du jeu et le stock physique séparés. Trois profils peuvent partager les mêmes jets puis varier cadence et politique de dépense ; contrôler un second cas à cadence identique. Pour l’équipement, distinguer disponibilité des fonds, réinvestissement et délai jusqu’au prochain cycle où le bonus s’applique.

## Provenance vérifiée le 4 décembre 2026
- [Agency Agents : economy-designer.md](https://github.com/msitarzewski/agency-agents/blob/dca2ec4dfad654e7e0b355786aa79566ecdeb7d1/game-development/economy-designer.md), 173 048 étoiles, MIT, © 2025 AgentLand Contributors. Flux, profils selon le temps réel disponible, aucun ajout de monétisation.
- [Awesome : roblox-simulator-economy](https://github.com/gamedev-skills/awesome-gamedev-agent-skills/tree/e76df68d84fa7c2e059d2f2f9935cd51465fb988/skills/other-engines/roblox-simulator-economy), 13 164 étoiles, Apache-2.0. SKILL.md, references/formulas.md, references/server-patterns.md et scripts balance.luau, economy_math.luau, test_economy_math.luau lus statiquement : délai d’accès et rentabilité, mais prix et opérations du serveur L’Arène.
- [OpenRCT2 : Finance.cpp](https://github.com/OpenRCT2/OpenRCT2/blob/8fbc59b2f44d4dd49d0c76fe4514497b2520fa58/src/openrct2/management/Finance.cpp#L167), 16 650 étoiles, GPL-3.0. Séparer coût courant et coût d’achat.
- [OpenTTD : economy.cpp](https://github.com/OpenTTD/OpenTTD/blob/da93ef0921823a23d9e77bfb7a0f990f3dbc5e92/src/economy.cpp#L657), 8 558 étoiles, GPL v2 (en-tête). Distinguer cadence du bilan et calcul des flux.

Adaptations originales de méthodes, sans copie de code, d’assets ni exécution ou installation de script fournisseur. Les liens sont épinglés à la révision consultée.

## Exercice exécutable de ce dépôt
À la racine : `node scripts/arena-design-economy.mjs` (dépendances existantes, aucun service en ligne). Lire ses hypothèses et sa sortie JSON avant de réutiliser un résultat. Le scénario présente les soldes en centimes et les quantités en dixièmes de gramme. Modifier une variable à la fois pour tester un arbitrage ; ne pas utiliser ce modèle de projection comme un test serveur.
