# Irrigation & nutrition — recette du 1er décembre 2026

Le [pilotage graphique](pilotage-graphique/recette.md) décrit l’interface actuelle, les illustrations du matériel et les captures par état.

Depuis **Entrepôt → Piloter → Irrigation & nutrition**, ouvrir la carte d’une culture, choisir son intervention et consulter le devis. La tournée passe par le point d’eau, puis par chaque zone retenue. Le devis indique l’opérateur, les heures, l’eau et les doses. Au retour, le joueur retrouve l’ordre enregistré et le résultat local.

## Ce qui change pour les cultures existantes

L’ancien programme retenait des unités identifiées pour le prochain semis. Son expiration libérait les unités encore en stock. Une dose consommée avait déjà quitté le registre. La conversion libère les réservations inutilisées, préserve la dose d’une intervention engagée et conserve le calcul convenu au lancement d’une culture ancienne.

Pour les nouveaux semis, le matériel d’eau et la préparation nutritive au semis cessent de majorer automatiquement le rendement. Le bilan de stade tient compte du stress hydrique de chaque zone, avec une perte cumulée plafonnée à 5 %. Un apport récent peut atténuer un trouble compatible sur les plants effectivement traités. Les produits et leurs voies d’application figurent dans la [matrice des intrants](intrants.md).

Les anciennes centrales et leurs injecteurs acquis restent disponibles. Les unités Micro-Drip payées deviennent des lignes disponibles, avec une trace de conversion. Une pose exige une unité par mètre carré de zone. La position, le tracé et le raccordement sont revalidés lors d’un changement du plan. La revente d’un ancien équipement retire les unités correspondantes et protège les lignes encore affectées ailleurs.

## Eau, solution et temps

La cuve commune contient au plus 60 L de jeu et dessert une zone à la fois. Un passage complet dure 14 secondes et distribue 1 L par mètre carré actif. Le programme réévalue le besoin toutes les heures après un premier contrôle à 30 secondes. Un passage manuel peut rendre le prochain passage automatique inutile. Une ressource manquante suspend le programme et son motif reste visible.

Les deux préparations solubles peuvent être apportées manuellement. Préparer en cuve transforme le stock brut en solution. L’injecteur acquis économise la demi-heure de travail du prémélange. Une vidange inscrit le reliquat en pertes. Les passages terminés restent acquis lorsqu’une tournée s’interrompt. L’horloge serveur règle les échéances et le niveau hydrique a un plancher de 28 %. Une absence seule ne résout aucun stade de culture.

Chaque visite manuelle dispose d’une fenêtre de départ de 24 heures à compter de sa mise en file. Si aucun créneau ne se libère, l’ordre indique le blocage. Sur une tournée testée pendant 48 heures, les horaires, l’historique des trois zones et les heures imputées coïncident après une absence unique ou des visites intermédiaires.

## Preuves locales

Chaque visite manuelle dispose d’une fenêtre de départ de 24 heures à compter de sa mise en file. Si aucun créneau ne se libère, l’ordre indique le blocage. Sur une tournée testée pendant 48 heures, les horaires, le stock et les heures imputées coïncident après une absence unique ou des visites intermédiaires.

| Parcours | Résultat observé |
| --- | --- |
| Manuel et tournée | Ordre réel, déplacement et résultat limité à la culture choisie. Les tests de données couvrent les apports sans centrale, le débit d’heures et les doses réservées. |
| Installer et desservir | Depuis Piloter, installation de la centrale, achat des lignes, pose, raccordement, remplissage, cycle immédiat et constat de cuve vide. Aux trois largeurs, la cuve passe de 60 à 54 L pour 6 m² et le secteur voisin garde son état. [Rapport navigateur](preuves/rapport-apres.json) |
| Reprise et cohérence | Tests PostgreSQL embarqués sur la migration, les recettes incompatibles, les interruptions, la capacité, les passages après absence, les changements de stade et l’arbitrage manuel/programme. [Scénarios SQL](../../src/lib/supabase/kanab-quest-warehouse-irrigation-sql.test.ts) |
| Concurrence | Neuf scénarios sur deux connexions PostgreSQL 18.7 indépendantes, dont achats simultanés, double ordre, intervention salariée et règlement concurrent. [Rapport PostgreSQL](preuves/concurrence.json) |
| Interface | Chrome 158, Intel Iris Xe, bureau à 1440 px, toucher émulé à 390 et 320 px. Navigation et retour du focus au clavier. Animation des lignes désactivée à 320 px en mouvement réduit. Vérification finale du titre, de la réserve, de l’aperçu de stade et du prix de l’injecteur. [Contrôle des cartes](preuves/interface.json) |

Les essais navigateur utilisent un profil fictif et PGlite pour les soins. L’achat et la sauvegarde du plan passent par un adaptateur local, et le reçu d’achat de l’injecteur est simulé dans le contrôle d’interface. Pour photographier le geste à 390 et 1440 px, la fixture prolonge sa fenêtre d’affichage avant de régler la véritable échéance SQL. La vérification sur téléphone physique et sur une base Supabase déployée reste ouverte.

**Captures à 320 px** · [Avant](preuves/avant-320.png) · [Cartes après refonte](preuves/apres-320.png) · [Distribution ciblée](preuves/distribution-320.png) · [Cuve vide](../../output/irrigation-nutrition/apres/cuve-vide-320.png).

**Captures à 390 et 1440 px** · [Personnage à l’arrosage](preuves/personnage-arrose-390.png) · [Liaison sur le plan](../../output/irrigation-nutrition/apres/liaison-1440.png) · [Tableau sur ordinateur](../../output/irrigation-nutrition/ui-spot/tableau-1440.png).

Pour rejouer le parcours local et produire les captures, exécuter `node scripts/audit-warehouse-pilotage.mjs --irrigation` depuis la racine.
