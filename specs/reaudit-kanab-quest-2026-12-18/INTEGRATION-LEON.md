# Recette d’intégration privée

- Version de départ réellement servie : `d853e86a5cf7d27d55d8b83541bbde96d6232b1f`.
- Lot livré : `6df3b1c5269f5096a4be9b25def7cc5b9f144a84`, arbre d’origine vérifié `27eedc33a23821007e1d62b9a4dd1fc001f91ea5`.
- Les deux entrées de suivi UX sont réunies. La dernière feuille garde l’annulation côte à côte avec la confirmation, sans réintroduire de quota ni toucher aux rayons, aux effets, au suivi des fleurs ou au palissage. Les avis distinguent la remise à zéro historique, la génération du bac et les versions inconnues.
- Le fichier SQL `20261218191043` est conservé tel que sur la branche de production : ce lot ne modifie aucun fichier de migration. Ne pas rejouer le reset historique ni la remise à zéro générale déjà remplacée par une intervention ciblée.
- Recette sur fichiers et bases locales fictifs. Aucun push, migration distante ni déploiement.
