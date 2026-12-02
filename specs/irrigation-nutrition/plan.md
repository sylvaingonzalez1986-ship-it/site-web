# Intégration

| Lot | Chemins | Contrôle |
|---|---|---|
| Simulation et données | Migrations du réseau, care-orders, types de soins | Exécuter les mutations sur une base locale et rapprocher stock, cuve et tâches |
| Interface et interactions | Entrepôt, Piloter, soins, anciens accès | Acheter, poser, raccorder, remplir et lancer depuis le même écran |
| Rendu et recette | Scène de l’entrepôt et scripts navigateur | Relier la géométrie aux zones persistées, vérifier les états et les tailles |
| Intégration | Semis, calcul de récolte versionné, catalogue, tests et bilan | Préserver les anciennes cultures et vérifier le contrat de bout en bout |

Le registre de soins conserve les identifiants de zone, de culture et de centrale. Le champ `network` ajoute la surface équipée, les raccordements, les cuves, les passages et leur historique. Les commandes de mutation utilisent une clé de requête par intention. Le devis des intrants et l'achat de la centrale continuent d'utiliser les services de l'entrepôt.
