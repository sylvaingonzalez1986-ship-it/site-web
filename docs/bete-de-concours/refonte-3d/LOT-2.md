# Lot 2 · Détails des scènes existantes
Base de comparaison : `1793626`. Les fichiers de la coupe 2D et toutes les mécaniques sont conservés. Le chantier n'est pas une migration des écrans 2D.

| Surface | Ajouts du lot | Preuve |
|---|---|---|
| Quartier, façades et espace naturel | Attaches des gouttières, raccords zinc et bandes courtes de pavés. Ferrures du bateau et trame des vitrages ; relief tonal de pelage. Pas de changement d'emprises ni de navigation. | Planche ImageGen hors ressources joueur ; tests du relief, de la mer et de la faune. |
| Banque, Personnel, Marché, Missions, Jury et Boutique | Plateaux assemblés, lambris et chaises, casiers, pièces de quincaillerie, présentoirs et comptoirs. | 12 cas sur le vrai composant en Chromium, 320 et 390 px : 38 accès clavier, 12 taps du canvas, 38 destinations identiques. |
| Séchoir et Stockage | Claies et filets, cerclage des fûts, étiquettes des bocaux, relief du climatiseur, panneaux et évents intégrés aux murs existants. | Sept équipements × quatre rotations testés par le constructeur Three ; emprises vérifiées, pas de variation hors pièces. Les fixtures 320/390 utilisent les vrais contrôles avec snapshot fictif. |
| Atelier, étagère d'intrants | Ventelles, pieds et relief de contrôle de la machine ; joints, semelles et stries des emballages. | Vrais renderers en fixture Chromium 320/390 ; captures, taille et clic du contrôle de fixture. |
| Entrepôt | Détails des diffuseurs et des attaches sur appareils réels de la scène, grille et charnières de la salle. | Tests de calage et du plan de secours ; déplacement et sauvegarde à valider de bout en bout. |
| Bibliothèque | Joints de l'échelle, chants du folio, bord distinct de la lampe. | Aucun changement d'état de recherche, d'accessibilité ni d'ancres. Capture jouable à compléter. |
| Personnages et créateur | Trame diffuse sur la marinière, sans changer l'identité, le rig ou le choix sauvegardé. | Tests ciblés personnages, vêtements et mouvement ; validation visuelle de tous les profils non acquise. |
| Hall de l'Arène et dés | Reprise du hall déjà intégrée au lot 1. Les apparences validées des dés et des cartes sont conservées. | Tests du moteur de dés et des sorties de compétition ; aucun calcul de résultat modifié. |

La direction commune s'appuie sur le bois, le granit, l'ardoise, le laiton et le métal peint. La nouvelle planche du Quartier n'est ni une texture ni un plan : les accessoires s'interprètent dans les emprises du jeu, même lorsque la référence générée en invente d'autres. Le premier atelier Blender reste reproductible par `scripts/art/lanterne-quartier.py`. Les ajouts du lot 2 sont procéduraux, conçus comme des quantités bornées dans les lots de matériaux existants. Les seules nouvelles images du dépôt sont des références de fabrication, hors runtime.

## Mesures et limites
Les six salles civiques, comptées séparément puis agrégées, passent de **282 660 à 264 288 triangles** et de **32,11 à 29,88 Mo d'attributs CPU** ; ce ne sont ni des Mo transférés, ni des images/seconde. Les ajouts du Séchoir et Stockage coûtent entre 120 et 1 324 triangles par appareil testé selon le modèle ; la charge croît avec le matériel réellement placé. Aucun nouvel actif réseau de jeu. Aucun aperçu production connecté, essai iPhone réel, test Safari WebKit ou publication. Pour le parcours complet, retester depuis l’entrée du vrai shell, puis mesurer le paquet optimisé dans le circuit autorisé.
