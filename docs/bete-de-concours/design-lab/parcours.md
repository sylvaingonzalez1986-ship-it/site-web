# Recette sur L’Arène : intervenir sans connaître la réponse

Référence jouée : `f59c02d`, branche locale `leon/enquetes-culture`. Compte, zones et produits de recette fictifs. Aucun changement de jeu ni de production.

## Conception systémique : quelle décision existe réellement ?

La boucle courte est **observer → enquêter → choisir → constater**. L'alerte donne un symptôme sans révéler la cause, l’inspection fournit un nouvel indice, et la recherche renvoie au moins deux hypothèses plausibles. La situation propose deux arbitrages distincts : engager un produit sans certitude ou investir un peu de temps dans le diagnostic ; attendre ou isoler pour protéger les voisins, sans traiter la cause. Une action matériellement admissible peut consommer une charge sans rien soigner. Un jet favorable ne remplace donc pas une décision juste. La boucle se referme à la récolte : rendement et qualité du lot gardent la trace des dégâts, et la contamination touche les espaces de jeu suivants.

**Faiblesse à valider avant de modifier :** le soin disponible, la protection des voisins et l'explication de la perte ne sont pas la même information. Montrer la conséquence immédiate (une charge utilisée, effet différé) et l'état du foyer, sans dévoiler l'intrant efficace. Tester sans consigne : une personne doit savoir distinguer un diagnostic incertain, un geste en attente et un dégât définitif ; elle doit pouvoir citer un indice ayant motivé son choix plutôt que cliquer au hasard. Ce test n'a pas été mené avec un joueur.

## Simulation reproductible : le délai compte plus que le jet

```sh
KQ_INCIDENT_REVIEW=1 ./node_modules/.bin/vitest run --reporter=verbose --silent=false \
  src/lib/kanab-quest-incident-schedule.test.ts \
  src/lib/kanab-quest-incidents.test.ts
```

22 tests passés. La recette intégrée part du même foyer interne de tétranyques, sur la première de trois zones, avec le même soin adapté et la même « Réussite parfaite ». Le bilan est calculé par la vraie fonction de récolte à J+8 depuis le foyer. Les grammes et points sont ceux du lot initial ; les zones comptent les foyers présents au bilan.

| Délai du même soin | Récolte du lot initial | Qualité | Zones touchées au bilan |
|---|---:|---:|---:|
| J0 | 179,7 g | 20 pts | 1 |
| J+3 | 143,8 g | 10 pts | 2 |
| J+5 | 136,6 g | 8 pts | 3 |

Le test du mauvais soin est distinct : à partir d'un foyer de même type, il compare les états des foyers au jour 6, avec et sans action inadaptée et avec le meilleur jet. Ces états sont strictement égaux ; le mauvais geste est enregistré comme sans effet. Un test séparé vérifie qu’un soin tardif peut éviter une deuxième propagation mais ne rend jamais le rendement perdu. Les tests vérifient aussi le rattrapage une fois par jour après sérialisation, l’effet des cloisons, l’absence de propagation des carences, la non-divulgation de la cause et l'absence de malus systématique de CBD ou de terpènes pour ce foyer. Un scénario choisi ne représente ni la distribution de toutes les récoltes ni un audit de l’équilibrage des jets. Les données sont fictives et rejouables.

## UX : même culture témoin, mobile et bureau

```sh
CHROME_PATH=/chemin/vers/chromium node scripts/audit-culture-care.mjs --incidents-vivants
```

Le contrôle a passé cinq vérifications avec `KqCultureCarePanel` et `KqLivingIncidentPanel`, moteur TypeScript réel, et appels vers `/api/arena/placard/runs/[runId]/incidents` et `…/care` simulés (les vraies routes et la migration `20261204000100_kq_incident_persistence.sql` ne sont pas exécutées par ce navigateur).

- 320 × 710, 390 × 844 et 844 × 390 émulés : toucher de l’action sans recouvrement, affichage de l’indice distinctif, deux pistes trouvées, retour puis indice retrouvé au rechargement. Pas de débordement horizontal.
- 1280 × 900 : mêmes données et même résultat au clic. L’ordinateur affiche les noms des phases ; le mobile les condense. Les captures montrent la même information qui guide la décision (symptômes, encyclopédie et réserve), sans dévoiler le diagnostic dans l’alerte.
- 390 px : une action inadaptée reste proposée, affiche un coût d’une charge et n’est débitée qu’une fois dans le montage ; aucun effet malgré le meilleur jet injecté. Les dégâts définitifs restent lisibles au retour. Aucune erreur JavaScript ou requête externe interceptée.
- Les captures sont dans `output/incidents-vivants-ui/enquete-{320,390,844,1280}.png` et `soin-inadapte-390.png` ; `result.json` enregistre les assertions. L’illustration de Loïc apparaît sous forme de texte alternatif dans le montage local : ces images prouvent les éléments HTML et les interactions testées, pas la qualité de rendu de tous les assets.

**Ce qui reste à faire :** clavier et focus de bout en bout, appareil physique, retour de vrais joueurs, puis vrai test serveur sur base isolée (deux onglets et connexions distinctes). À la prochaine recette humaine, noter sans orienter ce que chacun croit savoir, son geste, sa compréhension du coût et du délai, et s’il distingue l’évolution du foyer de la perte de récolte. L’émulation n’établit ni la compréhension, ni le plaisir. Pas de comparaison indépendante « avec / sans compétence » ni d’amélioration chiffrée.

## Compétences mises en pratique

Chargement explicite des trois `SKILL.md` et leurs références `references/arene.md` de `lcb-game-design-systemique` (cartographie et hypothèse falsifiable), `lcb-simulation-reproductible` (scénario à hasard constant et témoin) et `lcb-ux-tests-jeu` (même état à quatre largeurs, geste réel et limites). Ce rapport n’atteste pas par lui-même la découverte automatique après redémarrage de l’environnement.

## Économie : aménager d’abord, préserver la capacité à relancer

```sh
node scripts/arena-design-economy.mjs
```

La compétence `lcb-economie-tycoon` et sa référence ont été chargées explicitement. Les dépenses, prix, limites de stockage, préparation du lot et devis de vente viennent des fonctions de la branche. Le temps simulé jusqu’au lot séché (168 h), la note fixe (8,8), la charge de départ et les cadences sont des hypothèses affichées par le programme, pas des observations de télémétrie. Le dépôt ne gagne aucun prérequis, dépendance ou changement du jeu par ce laboratoire.

Sur 2 000 € du jeu, le plan de départ coûte 919,35 € ; la réserve de cycle vaut 135,80 € (dont 45 € pour le labo), et le plan présente 1 kg de séchage / 1,2 kg de stockage, avec un lot estimé de 252,5 g. Au même horizon de 56 jours :

| Profil | Cadence | Lots écoulés | Argent disponible |
| --- | ---: | ---: | ---: |
| Occasionnel (grossiste) | 72 h | 6 | 2 781,30 € |
| Régulier (boutique à la prochaine visite) | 24 h | 7 | 4 413,00 € |
| Optimisateur (boutique à maturité) | 6 h | 7 | 4 413,00 € |
| Témoin à même cadence (grossiste) | 6 h | 8 | 3 393,45 € |

À cadence identique, la vente à maturité rapporte 1 019,55 € de trésorerie en plus à cet horizon malgré un lot de moins : le choix du canal compte ici davantage que la fréquence de connexion seule. Vérifier la robustesse avec notes et prix variables avant de conclure à une stratégie dominante. Premier seuil catalogue centrale + prochain cycle : 942,42 €, donc abordable après aménagement dans ce cas. Centrale + sas + réserve (15 942,42 €) ne l’est dans aucune des trajectoires sur douze lots. Au test défavorable de 20 g, aucun profil n’a la réserve nécessaire pour relancer dans ce modèle fermé ; ce résultat signale une question de reprise, sans établir que le jeu complet n’a aucun autre débouché.
