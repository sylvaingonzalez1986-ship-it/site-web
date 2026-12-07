# Première partie du jeu — protocole pilote

Périmètre : uniquement le jeu du Placard. La page publique de L’Arène, le carnet et la boutique ne font pas partie de cette recette.

Observer 5 à 8 vrais débutants sur iPhone/Safari et PC. Utiliser des comptes fictifs d’essai, ne pas guider sauf si la personne est bloquée, ne pas conserver d’identifiant, d’audio ni de texte saisi. Pour chaque tâche, relever réussite sans aide, réussite avec aide ou blocage, temps et type d’appareil.

| Tâche donnée | Critère de réussite |
| --- | --- |
| Équiper une première zone | Le joueur trouve le prix immédiat, prédit le solde et distingue les charges de cycle avant de confirmer. |
| Semer un premier lot | Un seul semis confirmé ; le joueur identifie la prochaine action et l’heure réelle attendue sans aide. |
| Revenir voir sa culture | Après rechargement, le joueur retrouve le même lot et la même échéance tant qu’elle reste inchangée. À la réouverture, il sait si les dés sont disponibles ou à confirmer. |

Objectif pilote préalable à tout nouveau score : au moins 80 % de réussites sans aide par tâche, sans blocage sur les actions principales. Présenter les effectifs bruts, pas de conclusion statistique sur la rétention.

Deux événements de navigateur, émis uniquement après reçu valide du serveur et consentement analytique : `jeu_premier_plan_confirme` (premier plan opérationnel proposé) et `jeu_semis_confirme` (semis officiel, pas nécessairement le premier). Le test local et le tutoriel ne doivent pas alimenter les chiffres de production. Aucun nom, texte, montant, identifiant de zone ou de lot n’est joint à l’événement. Les dédoublonnements sont limités à la page ; ne pas utiliser ces compteurs d’actions comme cohortes, ni diviser leur volume pour estimer un taux.

Pour comparer le premier semis à 24 h avec l’audit de départ, utiliser uniquement les profils éligibles à une fenêtre complète, regrouper les lots par compte et campagne, exclure les comptes de test connus et donner numérateur/dénominateur. Une suppression ou une remise à zéro peut faire manquer un semis historique. D1/D7 reste hors périmètre : pas d’assimilation entre rechargement automatique et retour volontaire.
