# Recette de l’entrepôt contextuel

La [recette Irrigation & nutrition du 1er décembre 2026](../irrigation-nutrition/recette.md) décrit le parcours actuel des soins, des raccordements et des intrants.

## Essayer dans le jeu

Pour jouer sur un profil fictif local, depuis la racine du dépôt, lancer la commande suivante. Le terminal affiche un lien pour le scénario sans station et un autre pour la centrale. Les soins utilisent PostgreSQL embarqué en mémoire. Ctrl+C termine la démonstration.

```powershell
node scripts/audit-warehouse-pilotage.mjs --contextuel --essayer
```

Dans **La Ferme → Entrepôt**, le mode **Aménager** ouvre la scène et son catalogue. Toucher le sol, choisir **Ajouter du matériel → Eau → Centrale**, puis toucher l’emplacement. Confirmer l’aperçu, cocher les zones desservies et ouvrir **Consulter les intrants du mélange**. Le devis récapitule le coût et les changements de service. Enregistrer applique le plan. Le brouillon se retrouve dans le même onglet après un rechargement. L’historique annuler/rétablir dure le temps de l’édition.

Dans **Pilotage**, **S’en occuper** sélectionne les cultures qui demandent de l’eau. Le devis indique les cibles, les exclusions, les litres de jeu, la durée et les doses éventuelles. **Envoyer mon personnage** lance la file. On peut ouvrir les soins d’une seule culture depuis l’arc et modifier sa consigne pendant le cycle. Une centrale installée dispose d’une commande de programmation distincte pour chaque zone desservie.

## Règles observables

- L’arrosoir et l’eau de l’entrepôt sont accessibles dès le départ. Chaque visite mobilise une demi-heure de travail en jeu. La durée affichée comprend le trajet sur les allées du plan enregistré.
- La réserve du cycle part de 66 %. L’eau baisse selon le stade et le temps écoulé, jusqu’à un plancher de 28 %. La consigne initiale de 75 % peut être réglée entre 55 et 90 %. Le besoin d’eau seul ne provoque ni perte de récolte ni fin du cycle. Ces valeurs sont des paramètres de jeu.
- Une centrale occupe une case, dessert au plus 20 m² et atteint six pas de grille. L’irrigation locale d’une zone a priorité. Les anciennes centrales conservent leur répartition automatique jusqu’au choix de raccordements explicites.
- La nutrition de base est utilisable en visite manuelle ou en mélange en centrale. Le complément du mélange exige l’injecteur. La préparation immobilise les doses jusqu’au prochain semis éligible. Les apports ciblés, auxiliaires et fournitures conservent leurs règles. [Matrice des 18 intrants](intrants.md)
- Le serveur règle les échéances de la centrale et de la file dans l’ordre, y compris après une absence et à la transition de stade. Un soin devenu inutile expose son motif. Les doses retenues redeviennent disponibles lors d’une annulation. Les heures de travail et les stocks proviennent des registres existants.

## Vérifications locales

| Parcours | Preuve |
| --- | --- |
| Arc par toucher, liste et Échap, aperçu, panoramique sans déplacement de l’objet, annuler/rétablir | Chrome à 320 × 640, 568 × 320 et 1440 × 900. [Rapport d’aménagement](../../output/warehouse-v4/contextual/report.json) |
| Déplacement et rotation, priorité, reprise | Un stockage existant de 2 × 1 m a été pivoté en 1 × 2 m et déplacé à coût nul. Une réponse perdue après écriture a été rejouée avec la même clé et une seule révision. Le bouton de priorité centre la culture en panne. [Recette dans Chrome](../../scripts/audit-warehouse-context-arc.mjs) |
| Centrale, zone et intrant | L’arc conduit au placement et au raccordement de deux zones. Le stock et l’exigence d’injecteur sont consultables avant la confirmation. Le coût du devis correspond au débit et les deux raccordements reviennent après rechargement. [Rapport et captures](../../output/entrepot-contextuel/apres/rapport-apres.json) |
| Soins et programmes | Deux cultures sans station, devis groupé, trajet du personnage, annulation et rechargement. Une centrale programmée atteint sa consigne à l’échéance. Une mission devenue inutile ne double pas l’arrosage. Les échéances de certains cas de reprise ont été avancées dans la base fictive. [Scénarios navigateur](../../scripts/lib/warehouse-care-browser.mjs) |
| Concurrence et régression | PostgreSQL natif 18.7, deux connexions et attentes de verrou observées. Double validation, course sur la dernière dose, règlement concurrent et exclusion nettoyage/arrosage dans les deux sens. [Six transactions concurrentes](../../output/entrepot-contextuel/concurrence/rapport.json) · [Révisions du plan](../../output/entrepot-contextuel/concurrence/plan-et-autres-transactions.json) |
| Matériel | Centrale avec et sans injecteur, sas d’entretien et trois extracteurs. L’arc, la fiche, l’aperçu et la scène utilisent le même dessin projeté. L’arrosoir équipé sur le personnage utilise son propre maillage. [Références de fabrication](references-visuelles.md) · [Détail de la centrale](../../output/entrepot-contextuel/art/centrale-detail-1440.png) |

Les captures proviennent des composants du jeu avec des profils fictifs, dans Chrome sur Windows. Les vues tactiles sont émulées. La simulation des soins dans ces parcours utilise la migration exécutée sous PGlite. Les écritures d’aménagement côté navigateur utilisent la fixture du devis et de la révision. La concurrence du serveur est vérifiée séparément sous PostgreSQL natif.

### Scène visible à l’ouverture

| Fenêtre | Début de la scène avant → après | Hauteur visible avant → après | Intervalle entre rappels d’affichage, 95e centile avant → après |
| --- | ---: | ---: | ---: |
| 320 × 710 | 687 → 289 px | 23 → 308 px | 16,8 → 16,8 ms |
| 1440 × 900 | 469 → 238 px | 431 → 560 px | 16,7 → 16,7 ms |

Chrome 158, même profil, même scène WebGL au repos, rendu logiciel SwiftShader et rapport de pixels de 1. Mesure sur 60 intervalles `requestAnimationFrame`. La performance d’un téléphone physique pendant un déplacement reste à mesurer. [Avant sur mobile](../../output/entrepot-contextuel/avant/amenager-320.png) · [Après sur mobile](../../output/entrepot-contextuel/apres/amenager-320.png) · [Avant sur bureau](../../output/entrepot-contextuel/avant/amenager-1440.png) · [Après sur bureau](../../output/entrepot-contextuel/apres/amenager-1440.png)

L’arrosage a été capturé à sa durée naturelle. La recette automatisée de la file utilise aussi une fenêtre de travail prolongée dans la base fictive afin de photographier le geste et tester le rechargement. Le mode d’essai interactif conserve les échéances du jeu. [Geste au rythme du jeu](../../output/entrepot-contextuel/acteur/personnage-arrose-horloge-naturelle.png) · [Arc tactile](../../output/warehouse-v4/contextual/arc-320.png) · [Raccordements et intrants](../../output/entrepot-contextuel/apres/raccordements-intrants-320.png)

Les dix contrôles navigateur de l’aménagement et des soins passent sur les deux largeurs. La suite ciblée de neuf fichiers passe ses 158 tests, dont onze cas SQL propres aux soins. Les deux fichiers du personnage et de son équipement passent leurs 30 tests, dont une partie figure également dans la suite ciblée. Compilation de production Next.js, typage final, lint des fichiers d’intégration et contrôle des permissions de 447 migrations réussis.

Les migrations de raccordement `20261128000100` et de soins `20261128000200` ont été déployées le 28 novembre 2026. La simulation a annoncé ces deux versions et le registre du projet Supabase lié les confirme après application. Le retour applicatif préserve les effets déjà comptabilisés. [Vérification et procédure de retour](retour.md)
