# Devis et réservation de tournée

Avec la migration de réservation installée, **Prospection → Préparer une tournée avec rendez-vous** confirme la tournée du joueur ou d’un salarié. Sur une ancienne base, seul l’aperçu sans écriture est proposé. Les missions au forfait historique, la semaine type et les salaires ne changent pas.

- Les trajets des 17 destinations partent d’une ferme fictive près de Rennes. Distances et durées conventionnelles reprises de l’essai privé, kilomètres aller-retour à 0,22 € de jeu/km. Dès le deuxième rendez-vous : 4 km et 15 min de trajet local par rendez-vous.
- Un rendez-vous bloque 2 h, comme la tranche de prospection existante. Journée type : 8 h maximum pour le joueur ou 7 h pour un salarié, avec une pause repas de 30 min à partir de 4 h d’activité. Pause et déjeuner ne sont pas ajoutés deux fois. Nuit si la suite ne tient pas dans la journée. Déjeuner 12 €, dîner 18 € par nuit.
- L’hôtel économique coûte 45 € (+0 point), le confort 65 € (+5), le haut de gamme 95 € (+8). Bonus seulement après la nuit, plafonné à 90 % comme la prospection actuelle. Si seul le trajet retour est prévu le lendemain, aucun bonus ne s’applique. Aucun résultat n’est garanti.
- Aucun rapprochement avec des tarifs du monde réel, aucune recette présumée. Avec trois rendez-vous à Caen et 40 % avant la nuit, un seul rendez-vous profite du bonus : le confort coûte 20 € de plus pour 0,05 réussite supplémentaire en moyenne, soit l’équivalent de 400 € de coût marginal par contact supplémentaire attendu. Le haut de gamme coûte 30 € de plus que le confort pour 0,03, soit 1 000 €. Ce ne sont que des valeurs à affiner une fois la valeur des contacts mesurée.

Vérification : `node_modules/.bin/vitest run src/lib/kanab-quest-tour-quote.test.ts`. Le parcours Chrome est ajouté au scénario `node scripts/audit-placard-staff-ui.mjs --prospecting-only`.

Le serveur recalcule le devis et réserve toutes les dates ou aucune. Il s’appuie sur les heures disponibles, les congés, le planning, la fin du contrat et l’horloge de la ferme. Les heures actives sont arrondies à la demi-heure supérieure. Les pauses et la nuit ne sont pas débitées en heures de travail. La caisse et les réservations partagent la transaction et son identifiant de confirmation. Chaque rendez-vous a un résultat stable, enregistré au bilan de sa journée. Ces étapes alimentent aussi le suivi cartographique décrit ci-dessous.

## Suivi sur la carte

Dans **Équipe → Journée**, le suivi apparaît après une vraie réservation et se replie sans bloquer le planning. La position se calcule à partir des étapes enregistrées (trajet, rendez-vous, pause, nuit, retour) et du dernier instant serveur connu. Elle n’écrit pas de nouvel état, ne règle aucun rendez-vous et ne modifie pas les horaires après un rafraîchissement. Les comptes sans réservation ne voient pas ce panneau. Un sélecteur apparaît si plusieurs personnes partent en même temps. Le libellé et l’heure restent visibles en mode mouvement réduit. Le tracé est schématique ; la carte élargit son cadrage pour couvrir les destinations hors Bretagne.

Test reproductible : `node_modules/.bin/vitest run src/lib/kanab-quest-tour-map.test.ts`. Un montage React isolé a aussi montré l’aller, l’hôtel après actualisation, le rendez-vous du lendemain et le retour, puis vérifié le cadrage à 320 et 390 px dans Chrome.

## Du rendez-vous à la livraison

Une réussite conserve le numéro du rendez-vous et l’identifiant du contact nommé dans le bilan. « Proposer un lot » ouvre le comptoir avec le bon acheteur ; la vente n’est ni préparée ni débitée avant que le joueur ne la confirme. Une boutique inexistante n’est pas remplacée silencieusement par le réseau général. Le reçu nomme la boutique livrée. Si une ville a épuisé ses noms, les anciens compteurs de réseau restent compatibles, mais le jeu n’invente pas de nouveau nom.

Recette combinée : `node scripts/test-placard-staff-production.mjs` (réservation, rejeu, contrat et refus) ; `node scripts/test-placard-online.mjs` (vraie résolution de tournée dans le moteur puis vente SQL sur la même enseigne, dans une base isolée). À Caen : hôtel Confort, 198,96 € de jeu à la réservation, scénario contrôlé avec un contact identifié, puis 25 g vendus, 75 € TTC et 62,50 € en caisse sans factures échues ; 75 g restent en stock. Le serveur vérifie la qualité minimale de la boutique. Contrôle d’interface séparé avec les vrais composants, un profil fictif et une API simulée.
