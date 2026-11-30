# Comparatif de prix et montant avant ajout

Recette locale du 28 novembre 2026 sous Chrome 158, à 320 et 390 px en émulation tactile et à 1 440 px au clavier.

**Comparatif.** Depuis la ligne Caramelo, « Retour aux résultats » et Précédent retrouvent le nom focalisé et la position du tableau. Passer à la fiche suivante conserve la ligne de départ. À 320 px, le premier onglet a retrouvé Caramelo avec un défilement horizontal de 365 px et le second Small Bud Mix à 104 px. Le lien partagé retrouve le nom de la fleur. Si elle sort du comparatif, le titre du tableau reçoit le focus. [Capture à 320 px](preuves/lot23-comparatif-320.webp) · [Mesures par écran](preuves/lot23-comparatif.json)

**Fiche.** Le sous-total TTC près du sélecteur et dans la barre mobile suit la quantité et le format. « Frais et délai d’expédition » présente les tarifs standards pour cette sélection en France métropolitaine, avant les éventuelles remises et les avantages du compte. Les trois jours ouvrés indiqués dans les CGV courent à partir de la confirmation du paiement. Le délai de transport s’y ajoute. [Fiche à 390 px](preuves/lot23-prix-fiche-390.webp)

| Sélection essayée | Articles TTC | Estimation en relais | Estimation à domicile |
|---|---:|---:|---:|
| 2 g de Small Bud Mix | 2,00 € | 6,90 € | 8,90 € |
| 2 g de Cake Brulée | 8,00 € | 12,90 € | 14,90 € |
| Les deux lignes dans le panier | 10,00 € | 14,90 € | 16,90 € |

Le panier a repris les quantités et les prix affichés. Heaven a permis de vérifier la rupture. Les variantes, absentes des produits proposés pendant la recette, ont été vérifiées avec des données de test. Le build final et 89 tests ciblés passent. [Panier à 390 px](preuves/lot23-prix-panier-390.webp) · [Montants relevés sur le build](preuves/lot23-prix.json) · [Tests de calcul](../../../src/components/boutique/product-selection-price.test.ts)

Le prochain lot prévu concerne les différences entre récoltes, leurs photos, leurs notes documentées et le rattachement des analyses aux lots. [Plan de réalisation](realisation.md)
