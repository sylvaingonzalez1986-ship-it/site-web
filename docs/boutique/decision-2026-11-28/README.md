# Le Marché des Chanvriers Bretons · Dossier de décision

**28 novembre 2026.** Je recommande une entrée boutique qui présente immédiatement les récoltes maison et partenaires, avec le nom de la ferme, deux repères pour choisir et le prix au gramme. À 390 × 844 px sur le site public, le visiteur trouve un raccourci vers les deux produits maison, mais le premier visuel produit commence à **1 270 px**. Dans la maquette, deux références, leurs producteurs, leurs profils et leurs prix sont lisibles ensemble dès le premier écran. [Essayer le prototype](maquettes/index.html) · [Ouvrir le catalogue proposé sur mobile](maquettes/captures/catalogue-390.webp)

| Marché publié · 390 × 844 | Proposé · 390 × 844 |
|---|---|
| <img src="preuves/marche-public-390.webp" width="240" alt="Marché public. Le premier écran présente l’introduction, les onglets et le raccourci vers deux produits."> | <img src="maquettes/captures/catalogue-390.webp" width="240" alt="Maquette. Cake Brulée et Pineapple Mimosa se comparent par prix, arômes et ferme dès le premier écran."> |
| Onglet maison actif. Le portrait précède la grille. | Sélection mixte de huit références dans cette démonstration. Le portrait reste accessible sous les résultats. |

### Ce qui peut donner envie de choisir cette boutique

La promesse la plus concrète est de **pouvoir découvrir une récolte française identifiée en achetant un seul gramme au prix annoncé**. Un exemple du benchmark la rend tangible. La Sour Space Candy de Ty Kanna revient chez LCB à 7,50 € pour 3 g et 12,50 € pour 5 g, hors livraison. La même référence commerciale est proposée à 10 € les 3 g chez Hollyweed et 15 € les 5 g chez L’Herbe en France. Les lots ne sont pas identifiés comme identiques et les grands formats concurrents changent le classement au gramme. Sur un petit panier, le coût livré mérite donc la même lisibilité que le prix de la fleur. [Benchmark de sept enseignes et captures](benchmark.md)

### Cinq priorités pour décider

| Ordre | Décision | Ce qui la motive |
|---|---|---|
| **1** | **Faire voir les produits dès l’arrivée.** Donner une destination fidèle à « Tout voir », indiquer le nombre et la portée des résultats, replier les filtres secondaires et déplacer le portrait développé sous la liste. | Depuis l’accueil, « Tout voir » sous une sélection mixte ouvre deux références maison, dont une en rupture. La catégorie Fleurs en présente 19. |
| **2** | **Retrouver le comparatif de prix ou la sélection d’accueil** en revenant de la fiche. | Depuis la ligne Caramelo du comparatif, la fiche mène en haut de la catégorie. Précédent retrouve la ligne mais perd son focus. Marché filtré, catégorie, portrait et région retrouvent déjà la carte. |
| **3** | **Afficher le montant de la quantité avant l’ajout**, puis rendre les frais et le délai d’expédition accessibles sur la fiche. | Sur Small Bud Mix à 2 g, la fiche laisse seulement 1,00 €/g. Le panier chiffre ensuite 2,00 € de produits, soit 6,90 € en relais ou 8,90 € à domicile dans l’essai invité. |
| **4** | **Rendre les récoltes comparables.** Commencer par la photo représentative du lot, le producteur et son lieu, une ou deux notes documentées, la culture et la disponibilité. Regrouper analyses et avis sur la fiche. | Small Bud Mix a une illustration d’étiquette comme image principale. Cake Brulée dispose d’une vraie photo et d’un PDF d’analyse. Le rattachement à la récolte actuellement vendue reste à établir. |
| **5** | **Mesurer avant de modifier le classement.** Prendre les agrégats et observer cinq parcours courts avant le premier lot, puis décider du suivi consenti. | Small Bud Mix figure dans 17 des 29 commandes payées de la seconde période, Cake Brulée dans une seule. Sans jours commandables et expositions comparables, la cause de cet écart reste ouverte. |

Le bénéfice attendu est une découverte plus facile des partenaires, une comparaison plus rapide et moins de surprises au panier. Ces hypothèses se testent en demandant à une personne de trouver une récolte, de la distinguer d’une autre et d’annoncer le montant qu’elle paiera. Les observations avec des clients restent à organiser. [Reproductions et état des sept signalements](audit.md) · [Lots, dépendances, efforts et critères de validation](realisation.md) · [Données et protocole de mesure](mesure.md)

### La même commande avant et après

| Situation | Site public au 28 novembre | Proposition |
|---|---|---|
| Fiche de Cake Brulée, arrivée directe, 390 × 844 | [Premier écran public](preuves/cake-brulee-public-390.webp) | [Premier écran proposé](maquettes/captures/fiche-390.webp). Prix unitaire avant la photo, total des articles au sélecteur. |
| Panier invité, 2 g de Cake Brulée en relais, 390 × 844 | [Panier public](preuves/cake-panier-public-390.webp) | [Panier proposé](maquettes/captures/panier-390.webp). Les deux donnent **8,00 € + 4,90 € = 12,90 €**. Produits, livraison et prochaine action se lisent ensemble. |
| Catalogue sur ordinateur, 1 440 × 900 | [Marché public](preuves/marche-public-1440.webp) | [Quatre cartes proposées](maquettes/captures/catalogue-1440.webp) · [Fiche en deux colonnes](maquettes/captures/fiche-1440.webp) |

### Ce qui est prêt et ce qui reste à réaliser

- **Pour se prononcer sur la direction**, ouvrir le prototype dans le dépôt. Filtrer « Mes voisins » et « Sous serre », ouvrir Cake Brulée, essayer les deux retours, passer à 2 g et ouvrir le panier. Les huit références utilisent les médias du catalogue, dont l’étiquette de Small Bud Mix. Prix et stocks sont figés pour ce dossier. [Mode d’emploi, sources et captures](maquettes/README.md) · [Brief photographique](maquettes/photographie.md)
- **Pour évaluer le risque technique**, les parcours boutique, fiche et panier ont été essayés en Chrome de 320 à 1 440 px. En production et en local avec profil fictif, l’e-mail invalide et le relais manquant empêchent l’envoi, et le retrait du dernier article rend le focus à une action utile. La confirmation et le suivi Lightning ont été joués sur réponses fictives. Un test général de focus sur une référence retirée reste intermittent, malgré un rejeu isolé réussi. [Résultats et limites](audit.md) · [Recette propre à la maquette](maquettes/recette.json)
- **Pour lancer la réalisation**, valider le périmètre de l’entrée globale et la hiérarchie des cartes. Il restera à intégrer les composants Next et les tarifs, poids, stocks et avantages réels, documenter les notes et les lots, puis réaliser les essais sur appareils physiques et le paiement de bout en bout sur prestataire de test. Le site publié et les règles commerciales n’ont fait l’objet d’aucune modification dans cette mission. [Plan ordonné](realisation.md)

**Suite donnée le 28 novembre.** L’entrée du Marché et les liens de la sélection d’accueil ont été intégrés en local. À 390 px, les deux premiers prix au gramme sont visibles dès l’arrivée. Les essais de retour depuis une fiche ont retrouvé le bouton et sa position de départ. [Recette du premier lot](lot-1.md)

Le comparatif de prix retrouve également sa ligne et sa colonne sur mobile. La fiche chiffre désormais le format et la quantité avant l’ajout, avec une estimation de la livraison. [Recette du comparatif et des montants](lots-2-3.md)
