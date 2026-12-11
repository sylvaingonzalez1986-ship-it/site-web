# Première vente sans équipement
10 décembre 2026 · Kanab Quest

Le joueur arrive dans Commerce avec une récolte déjà préparée et validée, mais sans ordinateur, site, clientèle ni boutique partenaire. Le regard doit aller vers un acheteur disponible. Le joueur doit distinguer une vente payée après confirmation d’une annonce qui attend des commandes. Il doit pouvoir confirmer après avoir vu le montant net, sans autre achat.

- Si le devis le permet, les CBD shops restent accessibles sans partenaire grâce au quota de base du réseau général. À défaut, le grossiste remonte en premier si son offre est utilisable. On conserve les autres circuits et la fiche détaillée du lot ; l’ordre du profil équipé ne change pas.
- La boutique en ligne non accessible affiche l’étape à effectuer et non les commandes d’emballage. L’ordinateur coûte 450 € dans le jeu ; le site de base n’a pas d’abonnement, avec 2,5 % de frais sur les ventes. Un compte équipé retrouve les trois familles d’emballage.
- Aucun changement des prix, des conditions d’acceptation, de l’API ou du moteur.

## Recette
Lancer `CHROME_PATH=/chemin/chromium node scripts/audit-online-commerce.mjs --first-sale`. L’essai utilise les composants Commerce et le moteur de leçon, sans trafic extérieur ni écriture réelle. Le lot sélectionné fait 30 g ; on en vend 20 g. Le lot témoin de 10 g reste intact. Le scénario à 7,6/10, avec demande aromatique, crédite 53,75 € (CBD shops) ; le scénario à 5/10 crédite 5 € (grossiste). Ce ne sont pas des tarifs généraux. On contrôle également l’annulation sans débit, le versement unique et les emballages sur un profil équipé. Formats Chrome 320×740 et 390×844, paysage 844×390 et bureau 1440×900 ; tactile émulé et clavier sur les étapes clés. Ni iPhone physique ni compréhension observée auprès d’un joueur. Les essais n’incluent pas le trajet récolte–jury ni la première commande automatique du profil équipé.
