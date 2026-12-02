# Piloter l’irrigation sur l’installation

Toucher la centrale ouvre la préparation et la distribution. Toucher une culture ouvre ses soins. La ligne posée possède sa propre extrémité sélectionnable. Son aperçu de raccordement reste gratuit jusqu’à la confirmation. Sur mobile, la centrale et la culture choisie partagent le même cadre. Pendant une distribution, la vue de la centrale cadre la zone alimentée.

La centrale reprend le châssis aluminium, la pompe bleue, les raccords et le coffret du modèle vendu dans l’entrepôt. Une cuve attenante porte la jauge de volume. ImageGen a produit ce dessin et les trois stades de feuillage à partir d’illustrations du jeu. Les bacs acquis, les lignes Micro-Drip et les produits utilisent directement les images du catalogue. [Centrale du catalogue à gauche, installation jouée à droite](centrale-catalogue-et-jeu.webp) · [Modèles sources et prompts](../../../docs/bete-de-concours/irrigation-illustrations-v1.json)

| État capturé | 320 px | 390 px | 1440 px |
| --- | --- | --- | --- |
| Ancienne vue de cuve vide | [Avant](avant/cuve-vide-320.png) | [Avant](avant/cuve-vide-390.png) | [Avant](avant/cuve-vide-1440.png) |
| Intervention manuelle en route | [Mobile](apres/manuel-320.webp) | [Mobile](apres/manuel-390.webp) | [Bureau](apres/manuel-1440.webp) |
| Lignes posées, raccordement à valider | [Mobile](apres/lignes-posees-320.webp) | [Mobile](apres/lignes-posees-390.webp) | [Bureau](apres/lignes-posees-1440.webp) |
| Distribution en cours | [Mobile](apres/distribution-320.webp) | [Mobile](apres/distribution-390.webp) | [Bureau](apres/distribution-1440.webp) |
| Cuve vide, programme suspendu | [Mobile](apres/cuve-vide-320.webp) | [Mobile](apres/cuve-vide-390.webp) | [Bureau](apres/cuve-vide-1440.webp) |
| Zones au repos | [Mobile](apres/repos-320.webp) | [Mobile](apres/repos-390.webp) | [Bureau](apres/repos-1440.webp) |
| Préparation nutritive | [Mobile](apres/preparation-320.webp) | [Mobile](apres/preparation-390.webp) | [Bureau](apres/preparation-1440.webp) |

Les contrôles utilisent le composant de Piloter dans Chrome, un profil fictif et le registre de soins PostgreSQL embarqué. Ils couvrent l’achat de six lignes à 16,26 €, la pose, l’aperçu, le raccordement, le remplissage et le cycle. La culture est reçoit 6 L et la cuve passe de 60 à 54 L. Le rechargement après suspension conserve cette distribution unique. La préparation nutritive affiche les flacons et les cibles avant toute consommation. Le parcours vérifie aussi le retour du focus par Échap, les mouvements réduits à 320 px et l’accès à la création de zone depuis un entrepôt vide. [Mesures et contrôles](apres/rapport.json)

Les tailles mobiles sont émulées. Le placement et l’enregistrement du plan utilisent l’adaptateur local de la recette. Les captures avant proviennent de la version précédente du module aux mêmes largeurs. La fixture après équipe la culture est d’une table du catalogue pour vérifier son illustration à vide et en culture.
