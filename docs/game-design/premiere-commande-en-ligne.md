# Première commande en ligne
10 décembre 2026 · Kanab Quest

Le joueur part avec la boutique de base et l’ordinateur déjà acquis. Dans « Mon stock en vente », le journal des ventes est accessible avant les annonces. Dès qu’un reçu connu fournit un versement, la pancarte indique le montant de la dernière vente ; le détail distingue vente TTC, frais et net crédité. Montant manquant : pas d’estimation ni de zéro inventé. Règles de vente, prix et mouvements de trésorerie inchangés.

## Recette
`CHROME_PATH=/chemin/chromium node scripts/audit-online-commerce.mjs --first-online`.

Dans l’essai isolé, le joueur achète quatre emballages kraft de 5 g pour 1 €, publie quatre paquets à 9,13 € TTC l’unité et garde 10 g en vrac du lot de 30 g. Publier ne fait pas entrer d’argent. Sans audience ni campagne, la première commande arrive à la 49e heure simulée vérifiée par pas d’une heure : un paquet, 9,13 € TTC, 0,23 € de frais de site et 7,38 € nets crédités. Trois paquets (15 g) restent en rayon et le lot témoin n’est pas utilisé. Deux ouvertures du journal relisent le même reçu sans nouveau crédit. Ce délai et ces montants décrivent le scénario, pas une promesse de vente. Test sur composants réels avec moteur de leçon et profil isolé ; Chrome en émulation tactile et clavier sur les actions principales. Pas d’iPhone physique, de compte réel ni d’écriture distante.
