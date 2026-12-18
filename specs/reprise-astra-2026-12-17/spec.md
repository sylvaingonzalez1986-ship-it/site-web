# Reprise privée du 17 décembre avec Astra 6.3

## Mandat

Améliorer les changements de Léon à partir du snapshot privé `3fe18569eea0bb8bc97818ce341f6760fd8dd145`. Aucun push, partage public, déploiement ou accès aux données de production. Les deux parties de l'archive source ont été réunies : SHA-256 `63b160cf8f9e1e43b3c2ed3e90a34a73553c86718b983cfaef6cf7f95827a247`.

## Résultats attendus

1. La maquette de plante 2D conserve son atlas validé et son identité au fil des interventions ; elle accepte la retaille des repousses, puis leur palissage, avec un état local récupérable.
2. Les observations et commandes existantes du bac reflètent des états cohérents et lisibles. Corriger les défauts reproduits sans modifier les règles ni leurs coefficients.
3. La finition des scènes déjà en 3D progresse sur les lacunes du lot transmis, avec un coût graphique documenté et les interactions conservées.
4. Les changements sont livrés en fichiers privés applicables sur cette base exacte, accompagnés de preuves ciblées et d'un point de reprise.

## Invariants

- Bac, plante, racines et faune restent en 2D.
- La maquette de conduite reste isolée du jeu et du serveur jusqu'à validation ; sa persistance locale n'est pas une sauvegarde de production.
- Identités des personnages, coordonnées et emprises, données enregistrées, scores, prix, ressources et déblocages restent inchangés.
- Les causes et graines privées du jeu ne figurent pas dans les preuves publiques ; les données de recette sont fictives.
- Le mandat actuel de Sylvain impose Astra 6.3 aux agents de réalisation, en priorité sur les anciens modèles indiqués dans la documentation du dépôt.

## Acceptation

- Rejouer au moins une chaîne de tailles successives sur plusieurs générations, en conservant les branches non ciblées et les attaches.
- Vérifier la déformation et l'annulation du geste de palissage, l'usage au clavier et le rechargement local.
- Comparer les scènes graphiques avant et après avec même cadrage et mêmes données ; distinguer comptages CPU, rendu navigateur et appareil physique.
- Reproduire les défauts du bac retenus, puis montrer leur correction avec des tests significatifs.
- Vérifier les fichiers modifiés et la compilation pertinente ; ne pas présenter une émulation comme un essai Safari sur iPhone réel.
