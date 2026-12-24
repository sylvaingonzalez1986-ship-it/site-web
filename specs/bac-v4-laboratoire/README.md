# Bac V4 — laboratoire du jeu Kanab Quest

Ce module est un **prototype abstrait de jeu** : points entiers N/P/K/Mg, cartes d'action et crédits fictifs, sans masse, doses, durée biologique, rendement ni recette transférable à une culture réelle. Il n'est importé ni par une route, ni par une sauvegarde, ni par le moteur V3. Les paramètres sont des conventions d’équilibrage à discuter et à tester, pas des observations scientifiques.

## Deux niveaux de preuve à ne pas confondre

- **Piste V4 réelle du moteur V3** (`specs/bac-mineral-trail-v4`) : trace de mouvements comptables, reçus existants, pas de répartition de biomasse inventée. Désactivée par défaut, enrollment interne au repos seulement.
- **Prototype de comptabilité fermée** (`src/lib/kq-bed-v4-lab.ts`) : tous les compartiments sont définis dès l'ouverture d'une partie fictive, ce qui permet de tester les futures interactions. Aucun rétro-calcul de racines ou de compagnes d'un joueur existant. Le modèle ne convient pas à estimer une culture réelle.

## Contrat du prototype

Les comptes exclusifs sont disponible, lent, plant, racines, compagnes, litière, réserve de résidus, trois groupes d'organismes et sorties cumulées. Le cumul des trois groupes est présenté comme un seul compte « organismes », sans double somme. Chaque reçu enregistre une flèche réelle entre deux comptes. Un point exporté ne revient jamais ; la remise en circulation ne porte que sur le stock distinct et coûte du travail fictif. Le stock ouvert + les entrées externes est égal à la somme de tous les comptes pour chacun des quatre éléments. Les sous-totaux affichés de transferts ne doivent jamais être additionnés aux stocks.

- Avance d'un tour par commande, clé et numéro de tour attendus ; une seconde demande identique renvoie l'état déjà calculé ; une clé contradictoire ou une révision ancienne est refusée.
- Pas de génération de ressources par les acteurs, les scores, le temps ou l'entretien. Les groupes disposent d'une matière commune finie, des flux bornés, et une succession de transferts déterministe ; pas de multi-comptage instantané. Le niveau d'activité est un indice du jeu, pas un nombre d'individus.
- Mémoire structurelle et pression sont des indices séparés, non des quantités minérales. L'état précédent et l'historique des décisions influencent les possibilités du tour. Les événements réels du moteur V3 (galeries, carbone, eau, etc.) n'ont pas été remplacés.
- Le bilan des crédits de jeu est indépendant. Débit de coût avant action, revenus fictifs associés à un export comptable effectivement enregistré et crédités une seule fois à la clôture du cycle. Aucun lien avec les récompenses, achats ou argent du site réel.

## Reproduction

`node scripts/kq-v4-lab-series.mjs output/bed-v4-lab`

La grille utilise 12 politiques abstraites × 3 stocks de départ × 3 suites d'événements, 20 cycles de quatre tours par configuration. Chaque point est contrôlé après chaque tour ; un second lecteur reconstruit chaque transfert et les crédits à partir du journal. Les indices de choix sont comparés séparément sur un front de Pareto (couverture de demande du jeu, mémoire structurelle, crédits, réserve et objectifs de sortie), pas un score global fabriqué. La présence de plusieurs stratégies non dominées **dans ce banc** n'établit pas l'équilibre final du moteur de jeu.

`node_modules/.bin/vitest run src/lib/kq-bed-v4-lab.test.ts --no-cache`

Avant une intégration complète, il faut brancher les nouvelles destinations matière sur les mutations V3 avec activation bornée, conserver l'absence de mesure pour les sauvegardes historiques, définir les lots de résidus réutilisables, vérifier les lectures UI du vrai bac, mesurer les coûts de stockage et de rattrapage, ainsi que l'intégrité de l'ancienne version. Aucun droit public supplémentaire, aucune migration distante ou activation, aucun test sur compte joueur.
