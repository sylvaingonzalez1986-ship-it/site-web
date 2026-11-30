# Entrée du Marché et retour à la sélection d’accueil

Recette du 28 novembre 2026 sur l’application Next locale, avec le catalogue chargé par la boutique. Chrome 158.0.8127.37 sous Windows, en émulation tactile et au clavier sur ordinateur.

## Ce que voit un visiteur

Le lien « Voir tout le Marché » ouvre la liste complète. Lors de la recette, elle comptait 19 références distinctes, dont 2 maison, 8 dans « Mes voisins » et 9 dans « Les copains ». Les catégories et les types de culture se déplient avec « Filtres ». Les portraits de producteurs suivent les résultats.

À **390 × 844**, la première image commence à **499 px**, contre **1 270 px** dans le relevé public. Les deux prix sont entièrement visibles à **739 et 752 px**. Small Bud Mix affiche **1,00 €/g TTC** avec son visuel d’étiquette et Legendary Platinium **4,00 €/g TTC** avec sa photo de fleur. À 320 px, les premières images sont visibles à 569 px et les prix demandent de défiler. La grille tient dans les six largeurs essayées de 320 à 1 440 px. [Avant, 390 px](preuves/marche-public-390.webp) · [Après, 390 px](preuves/lot-1-marche-390.webp) · [Après, 1 440 px](preuves/lot-1-marche-1440.webp) · [Mesures par écran](preuves/lot-1-marche.json)

## Revenir à son choix

| Parcours essayé à 390 et 1 440 px | Résultat |
|---|---|
| Accueil → « Voir Caramelo » → Précédent ou « Retour aux résultats » | Les quatre produits de l’accueil réapparaissent. « Voir Caramelo » récupère le focus avec 0 px d’écart. |
| Accueil → Caramelo → fiche suivante → « Retour aux résultats » | Retour sur « Voir Caramelo » avec 0 px d’écart. Le bouton Suivant du navigateur a également rouvert la fiche après Précédent. |
| Mes voisins → Filtres → Greenhouse → « Voir Skunk » → retour | Quatre produits, même culture active et panneau ouvert. « Voir Skunk » récupère le focus avec 0 px d’écart, par les deux chemins. |
| Tout le Marché → portrait de La Vaca Del Diablo → Échap | Le portrait présente deux références. Échap ramène au bouton du producteur à sa position initiale. |

Un ancien lien du Marché filtré par culture conserve sa portée maison. L’activation rapide de « Mes voisins » puis « Filtres » conserve aussi les voisins, même si le navigateur traite les deux clics avant le rafraîchissement visuel. [Relevés des retours](preuves/lot-1-retours.json)

Avec une image retardée de 1,8 seconde et une carte déplacée de la quatrième à la première place, le retour retrouve « Voir Skunk » à 1 px près. Un essai a forcé le navigateur à remonter en haut de page à la fin du chargement pour vérifier le recalage. Lorsqu’une référence disparaît, le titre « Produits des voisins » reçoit le focus. En développement, deux passages du scénario répété sur mobile ont dépassé le délai de navigation de 20 secondes. Les deux rejeux instrumentés ont abouti. Sur le build final servi localement, la recette complète a réussi à 390 et 1 440 px, y compris le repli clavier. [Relevés du scénario différé et du build final](preuves/lot-1-retours.json)

Sur mobile, les deux photos de la première rangée s’ouvrent en grand. L’ajout de 1 g de Small Bud Mix donne une ligne à 1,00 € TTC au panier. La carte de Bretagne donne accès à neuf références. Le catalogue chargé pendant cet essai ne proposait aucun choix de format sur ces cartes. [Contrôles du zoom, du panier et de la région](preuves/lot-1-retours.json)

Cette livraison est locale. L’effet sur les ajouts au panier et les ventes reste à mesurer après mise en ligne. Les lots suivants prolongent le retour de fiche au comparatif et affichent le montant de la sélection avant ajout. [Recette des lots suivants](lots-2-3.md) · [Plan de mesure](mesure.md)

Le 30 novembre 2026, Chrome a vérifié le tri par prix à 390 et 1 440 px sur les 19 produits du Marché, de 1 à 7 € TTC dans les deux sens. « Ordre du Marché » rétablit l’ordre initial. Le choix reste actif sur les quatre produits de « Mes voisins » filtrés par culture Greenhouse, après rechargement et au retour d’une fiche. Le même contrôle trie les neuf produits de Bretagne.
