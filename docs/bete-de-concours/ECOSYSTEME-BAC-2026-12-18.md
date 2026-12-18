# Kanab Quest · Reprise du bac vivant au 18 décembre 2026

**Pour Léon · Branche de reprise publique autorisée par Sylvain, sans fusion ni déploiement.** Le bac conserve ses stocks entre les cultures. Les volets Nutrition et Habitants de la coupe 2D permettent de les consulter. La maquette de taille reste isolée.

## Reprendre les changements

La base de travail est l’export privé `3fe1856` complété par les corrections Astra restaurées dans `2806501`. Le cœur de l’écosystème est dans `ae25319` et la finition des horloges de la coupe dans `c492472`. Comparer les changements locaux depuis l’export avant d’intégrer les commits. Le dossier [Spec Kit](../../specs/ecosysteme-bac-2026-12-18/spec.md) décrit les critères de reprise.

Sylvain a ensuite demandé explicitement de mettre la branche en public. La cible est `astra/ecosysteme-bac-2026-12-18` dans `sylvaingonzalez1986-ship-it/site-web`. La configuration Vercel désactive le déploiement automatique de cette branche ; les workflows du dépôt ne publient pas en production sur ce push. Léon peut récupérer les commits avec son environnement habituel, sans accès à Astra 6.3.

Appliquer les quatre migrations de `supabase/migrations/` dans cet ordre sur une copie de test. Elles vérifient la définition des fonctions SQL qu’elles modifient. Si une vérification échoue, comparer la fonction locale et la version attendue avant de poursuivre.

| Migration | Effet |
| --- | --- |
| `20261218090000_kq_bed_transaction_integrity.sql` | Enregistre chaque livraison de base dans un reçu privé. Le relevé additionne les doses livrées depuis le dernier crédit. |
| `20261218090001_kq_bed_relocation_mycorrhiza.sql` | Enregistre la mycorhize au même instant que le déplacement de l’habitant. |
| `20261218091000_kq_bed_resource_ledger.sql` | Conserve les stocks minéraux, débite les prélèvements et règle les livraisons en attente avant suppression de la culture. Suit l’exposition du dépôt de surface. |
| `20261218092000_kq_bed_food_web.sql` | Comptabilise le carbone, les rations, les résidus et les échanges entre racines et mycorhizes. Contrôle l’équilibre en projection et à l’écriture. |

## Lire les bilans

**Nutrition.** N, P, K et Mg sont des points de jeu normalisés pour la surface cultivée. Pour chaque élément, le stock initial et les entrées couvrent le disponible, la réserve lente, la plante, les sorties et l’entretien. À l’ouverture d’un bac de réserve 4, les totaux sont de **60 N, 30 P, 50 K et 20 Mg**, dont 24 N, 12 P, 20 K et 8 Mg immédiatement disponibles. Un nouveau semis ne recrée pas ce capital.

L’azote libéré en surface reste dans un compte séparé jusqu’au prélèvement ou à l’entretien. En fin de culture éligible, préserver un niveau de réserve consomme 12 N, inscrits en entretien. Le carbone de l’hôte peut ouvrir un accès au phosphore lent. L’animation suit uniquement la hausse de `mycoTakenP` sur la même culture.

**Habitants.** Le carbone se mesure en unités de jeu C/m². L’organique, le sol, les champignons, la faune, les résidus, l’hôte et la symbiose se partagent les entrées, déduction faite de la respiration et des sorties. Les compteurs de consommation, de mortalité et de déjections décrivent des transferts déjà inclus dans le bilan. Les auxiliaires de protection biologique consomment un stock fini de proies par foyer, qui peut s’épuiser malgré une pression persistante.

**Anciennes parties.** Les soldes racinaires enregistrés et la dernière livraison encore identifiable servent à la reprise. Les apports écrasés avant migration restent irrécupérables. Les anciens dépôts gardent leur courbe. Pour les nouveaux dépôts de surface, le vieillissement représente 25 % de la progression et l’exposition favorable les 75 % restants. La date nominale seule ne permet pas de remplacer un dépôt encore en décomposition.

Ces coefficients servent au jeu. Ils ne donnent aucune dose agricole. Le bilan carbone ne modélise pas l’immobilisation de N, P, K et Mg dans la biomasse microbienne ou animale. Le stock de proies ne décrit pas une démographie complète.

## Résultats vérifiés

**148 tests ciblés et d’intégration réussis.** Les scénarios SQL et les contrôles de rendu couvrent notamment les cas suivants.

Après le dernier correctif sur la suppression d’une culture, les deux suites SQL concernées ont été rejouées : **71 tests réussis**. Ce rejeu ne s’ajoute pas au nombre de scénarios distincts annoncé ci-dessus.

| Parcours | Résultat observé |
| --- | --- |
| Devis, commande, livraison et rejeu | Deux bases d’une dose créditent 16 N. Une base et un supplément, dans les deux ordres, donnent 8 N et 3 Mg. Le rejeu ne double ni le débit ni le crédit. |
| Déplacement d’un ver | La progression mycorhizienne reste à 6 avant, après et au rejeu au même instant. |
| Quatre cultures sans apport | Les sorties cumulées correspondent au capital initial du bac de réserve 4. Le disponible et la réserve lente finissent à zéro. |
| Suppression physique après deux livraisons tardives | Le bac conserve 26 N, 5 P, 9 K et 9 Mg après `DELETE`. Les reçus disparaissent et une seconde suppression laisse le solde intact. |
| Faune et champignons | Dans le scénario nourri, les collemboles consomment 2 C/m² et produisent des déjections. Le scénario de mortalité compte au moins deux décès et des résidus. Le bilan C reste équilibré, y compris au repos et à la reprise. |
| Phosphore | En présence d’un manque, 1 P passe de la réserve lente à la plante. Il reste 17 P lents, la plante totalise 13 P et les entrées externes de P restent à zéro. |

**Navigateur.** Quatre parcours dans Chromium 158 sur données fictives ont couvert Nutrition et Habitants au toucher émulé en 320 × 640 puis au clavier en 1 280 × 800. Ouverture, défilement, fermeture et restitution du focus ont été vérifiés sans débordement horizontal. Les tests de rendu statique couvrent séparément les données absentes, incohérentes, nulles et historiques. Aucun essai sur iPhone physique ni dans Safari.

| Contrôle global | Résultat |
| --- | --- |
| Types TypeScript | Réussi après `next typegen`, avec un plafond mémoire Node de 4 Go. Aucun contrôle de types désactivé. |
| Lint | Le contrôle global a relevé 5 erreurs et 28 avertissements. Les 5 erreurs étaient déjà présentes sur `2806501` ; elles sont corrigées. Les trois fichiers concernés passent ensuite ESLint avec 0 erreur et 0 avertissement. Le contrôle global complet n'a pas été rejoué après cette correction ciblée. |
| Build standard Turbopack | Interrompu par l’environnement avec le code 137 pendant la compilation ; aucun diagnostic de compilation exploitable. |
| Build complet Webpack | Réussi avec `npm run build -- --webpack`, plafond mémoire Node de 4 Go : compilation, vérification TypeScript, génération et finalisation. Aucun mode « compile uniquement », aucune erreur de types ignorée. La compilation du cœur précède le petit correctif des horloges, vérifié ensuite dans les parcours Chromium. |

La finition déplace les écritures des maquettes après le rendu React, initialise l’horloge d’observation à la première image visible et transmet l’heure du clic aux animations de nutriments. Elle conserve les mêmes horloges et le comportement après masquage. Les panneaux Nutrition/Habitants ont été rejoués à 320 et 1 280 px. La maquette de taille a également été vérifiée à 320, 390 et 844 px sans écriture dans le jeu. Les scénarios restent synthétiques ; aucune base de production n’a été utilisée.

L’import du commit local de l’écosystème dans un dépôt témoin conserve exactement son identifiant et son arbre Git ; `git fsck --full` passe. Le [relevé des vérifications](ECOSYSTEME-BAC-VERIFICATIONS-2026-12-18.json) distingue les contrôles réussis et les limites. Le [registre des commits](ECOSYSTEME-BAC-COMMITS-2026-12-18.json) établit la correspondance avec les identifiants publiés par la connexion GitHub ; les arbres de livraison sont comparés à l’identique, avec seulement deux illustrations de documentation conservées dans l’annexe graphique.

## Fichiers utiles

- Dans `src/lib/`, les contrats sont dans `kq-bed-resources.ts`, `kq-bed-food-web.ts`, `kq-root-nitrogen.ts` et `kq-medium-recipes.ts`. Les proies sont suivies dans `kanab-quest-incidents.ts` et `kanab-quest-incident-schedule.ts`.
- Dans `src/components/placard/`, la coupe utilise `KqBedEcosystem.tsx`, `KqBedResourceReading.tsx`, son module CSS et `KqBedNutritionLedger.tsx`.
- Dans `src/lib/supabase/`, reprendre `kq-bed-transaction-integrity.test.ts` et la suite complète `kq-living-beds.test.ts`, qui installe les migrations et appelle `kq-resource-ledger-fixture.ts` et `kq-bed-food-web-fixture.ts`. Les tests ciblés incluent aussi `src/lib/kq-pbi-rations.test.ts` et `src/components/placard/KqBedResourceReading.test.ts`.
