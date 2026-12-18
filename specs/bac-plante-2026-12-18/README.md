# Kanab Quest · Du sol à la fleur

Base du correctif graphique `51ca04cc99842f89ae47d56a2e80e1667b1d6c72`. Cette branche contient directement le code du correctif, une correction de la sélection des feuilles hautes et les contrôles associés. Inutile de réappliquer le patch du dossier envoyé séparément.

## Ce que contient le commit

- Le couvert du bac et le dialogue « Conduire » relisent le même bilan racinaire de la zone. La couleur, la position et la progression des marques changent selon le nutriment et l’état du relevé. La feuille sélectionnée garde son surlignage. Les marques ne déplacent pas les points d’accueil des auxiliaires.
- Les inflorescences terminales et axillaires utilisent les quatre illustrations de floraison du jeu. Le dessin vectoriel reste disponible en secours.
- Le mode lumière dessine des disques séparés sur les pointes et les bourgeons vivants visibles. Chaque disque indique la part directe reçue selon le moteur en place. Les commandes du bac et de la plante reprennent les plaques du thème Estran.
- Les identifiants de feuilles comme `0@2` et les niveaux de section comme `0:1` sont traités séparément. La sélection des feuilles hautes pouvait faire échouer le dessin de la plante.

## À intégrer par Léon

Lire le [cahier d’intégration et ses scénarios de validation](integration.md). L’éclairage vertical, la suppression du quota, le lien entre vigueur et rythme de croissance, les gestes au doigt et le calcul final de production restent à intégrer ou à ajuster. La base du commit utilise encore une lampe à gauche et limite le journal à 32 gestes. Le correctif graphique ne modifie ni les droits, ni les migrations, ni la persistance, ni les coefficients de rendement.

La remise à zéro de la bêta relève du basculement du moteur. Aucun effacement de partie, déploiement ou changement de compte ne découle de ce commit.

## Références de conception

Les planches proviennent des démonstrations de travail. Elles illustrent la cible de l’intégration. La première fait foi pour les commandes, les deux autres pour le mouvement et les stades.

- [Bac, signes foliaires et commandes Estran](references/Bac-et-Plante.webp)
- [Palissage et suivi de 3G](references/Palissage.webp)
- [Six aspects de la floraison](references/Floraison.webp)

## Rejouer les vérifications

Depuis la racine du projet, avec les dépendances installées et `CHROME_PATH` défini vers Chromium, lancer les deux parcours séparément. Le test utilise une horloge et des données fictives sur le port local 3679.

```sh
node scripts/audit-kq-plant-care.mjs --foliage
node scripts/audit-kq-plant-care.mjs
```

Le premier compare un témoin et une carence N dans les deux vues, sans modifier la conduite enregistrée. Le second contrôle notamment les 19 sélections de feuilles sans enregistrement, les gestes, la reprise et un conflit de révision. Les mesures se trouvent dans `output/plant-care/` par défaut. Les tests unitaires du profil sont dans `src/lib/kq-bed-leaf-pattern.test.ts`.

## État des vérifications du 18 décembre 2026

- TypeScript ciblé et ESLint sur les sources modifiées, puis 77 tests Vitest réussis sur 11 fichiers.
- Scénario de conduite sur Chromium 158, en émulation 320 × 640, 390 × 844, 844 × 390 et 1250 × 940. Reprise de la plante après fermeture, conflit de révision et absence de modification sur simple aperçu.
- Contrôle complémentaire du composant avec les quatre carences et le témoin. Les deux vues ont chacune produit cinq rendus distincts. Les 12 emplacements des auxiliaires sont restés stables.
- À vérifier lors de l’intégration du moteur sur la branche cible, la compilation complète Webpack, les données persistantes et Safari sur iPhone physique.
