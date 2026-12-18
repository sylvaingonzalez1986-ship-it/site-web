# Reprise de la conduite du bac

Source amont : `ebbbb23f557d6564e0f3f5640c0d929d2c8c4b32`. Les dessins et la correction des sélections hautes sont intégrés depuis ce commit, sans réappliquer le ZIP. Les paramètres du modèle sont en unités de jeu ; il ne s’agit pas de mesures agricoles.

## Chaîne de jeu

- **Un seul graphe 2D** : les identifiants des nœuds, bourgeons et pointes restent stables. Cinq trajets verticaux par cible déterminent le remplissage du rond. Éclairage indirect et vigueur restent distincts. Une coupure signalée par la simulation met le direct à zéro sur le relevé courant. Les anciennes pannes n’ont pas été inventées à partir de l’état courant.
- **Un seul budget de croissance** : feuillage, vigueur et blessure modulent ensemble le budget que se partagent les axes. Une courbure ne coupe pas de tissu, un aperçu ne crée pas de relevé, et une succession de coupes ne sature pas un plafond de blessure à partir duquel les gestes seraient gratuits.
- **Les relevés du bac commandent la repousse** : l’état N/P/K/Mg, la disponibilité en eau et la vitalité relevée au changement de phase orientent la vigueur. Un relevé absent ne devient pas un zéro. Le moteur ne débite pas une réserve à chaque pas de croissance. Le couvert peut ajuster le prochain besoin N/P/K/Mg dans les vrais bilans. La demande hydrique variable par couvert et le cumul fin entre bilans ne font pas partie de cette implémentation.
- **Un seul lot après récolte** : l’effet de conduite compare une plante conduite et un témoin soumis au même passé disponible ; les pertes précédemment prises en compte ne sont pas déduites une seconde fois. Le reçu de masse et le séchage gardent leurs propres unités et règles.
- **Journal V2** : état de reprise compact, une ligne SQL par confirmation, contrôle de génération sur le chemin de la plante, révision indépendante du nombre d’actions. Après coupure réseau, un rejeu du même geste ne crée pas un second mouvement.

## Mise en ligne

Ne pas activer les migrations ni lancer le reset comme un simple test en production. Voir le [runbook de bascule](../../docs/bete-de-concours/BASCULE-BETA-CONDUITE.md) pour le gel des écritures, l’archive, l’avis et la reprise.

Une fenêtre fermée doit bloquer aussi les écritures du compte administrateur et les tâches de jeu, sans bloquer la boutique et le Carnet. La protection de génération est prouvée pour la commande de conduite et la réentrée dans le jeu, pas pour toutes les mutations historiques émises depuis un ancien client. Une nouvelle partie ne doit jamais être effacée par la relance d’un déploiement. Un premier puis un second chargement de l’Entrepôt doivent réussir sans faire renaître l’ancien kit ou débiter le portefeuille.
