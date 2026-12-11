# Comptoir unifié de Kanab Quest

Le repère de quantité est disponible dans la préparation du comptoir principal. L'ancien exercice séparé redirige vers le même comptoir, en mode lot fragile. Les liens pause et invendus sont conservés. Les trois illustrations d'emballage et le reçu restent les mêmes dans les parcours. Aucun appel au jeu public ni changement de règles, de tarifs ou de seuil.

Le lot fictif fragile démarre à 6,08/10. À 9,13 € TTC par paquet, le repère ramène le brouillon de six kraft de 5 g à deux. Aucune dépense au moment du choix. Dans l'essai de bout en bout, deux emballages coûtent 0,50 €, la publication ne crédite rien, puis un paquet se vend après 55 h simulées : 7,38 € nets au journal, un paquet de 5 g reste en rayon. Les délais et résultats sont spécifiques à ce scénario.

## Horloge commune

Préparation, rayon, édition du prix et projection de stratégie lisent la même conversion de temps. La fenêtre de qualité d’une annonce déjà préparée repart de son dernier relevé et du palier en cours, pas d’un palier neuf. Aucune modification du moteur de vente ni des données du jeu public.

Aperçu du même comptoir : `?horloge=3` ouvre un lot limite à 5,80/10, quatre kraft de 5 g à 9,13 €. « Modifier le prix » affiche la même cadence que le rayon et un délai d’environ 1 min 40 s réelles avant le seuil. Le lien du scénario le compare à ×1 (5 min réelles). L’heure est figée pour ce comparatif ; la simulation de commande reste réservée aux autres scénarios. Le lot fragile reproduit toujours six paquets envisagés, deux suggérés, un vendu et 7,38 € nets versés après 55 h simulées. Les 15 g bloqués du scénario des invendus n’effacent pas le reçu.

Recette : `scripts/audit-online-clock.mjs`, à données identiques en ×1 et ×3. Chrome en émulation tactile à 320 et 390 px en portrait et 844 × 390 en paysage, clavier à 1 440 px ; pas d’iPhone physique. 260 tests ciblés, plus vérification des scénarios compilés. Pas de push vers le dépôt du jeu, ni déploiement public.
