# Finition du Quartier · 27 novembre 2026

Les comparaisons proviennent de Chromium et des composants du jeu avec un profil fictif. Les planches juxtaposent les captures du même parcours. Les animaux, les résidents et la marche utilisent leur horloge d’animation.

| Parcours | Observation initiale | Changement intégré |
| --- | --- | --- |
| [Personnage](personnage.webp) | Les iris sombres occupaient presque toute l’ouverture des yeux. Une mèche semblait détachée à la tempe. | Iris et paupières redessinés, sourire élargi, col et emmanchures repris. La coupe courte et la banane sont sculptées dans la calotte commune. |
| [Village, jour et nuit](village.webp) | La caméra montre surtout les grands versants sombres. Les petites touches claires de certaines ardoises ressortaient en damier. | Deux lucarnes distinguent la ferme et le bureau. Couleurs graduées sur les murs et le feuillage, auvents drapés, lumière lunaire renforcée. |
| [Commandes et destinations](mobile.webp) | À 320 × 480, le bouton Arène interceptait le centre de la rotation gauche. | Commandes tactiles regroupées, orientation repliable en portrait, zoom et pause en accès direct, montant et calendrier regroupés sur papier. |
| [Marché](commerce.webp) | Les joints de chaque rangée du parquet s’alignaient et formaient une grille. | Les lames alternent à mi-longueur et un filet de bois souligne le socle de la pièce. Le parquet est partagé avec le bureau et la salle du jury. |

La géométrie et les couleurs sont générées dans les fabriques Three.js existantes. Les modifications réutilisent les matières d’interface du dépôt. Elles ajoutent **0 octet de texture, d’image ou de modèle 3D à télécharger en jeu**. Les images de ce dossier servent à la recette.

Le détail de carte montre la toile du marché et les lucarnes à la taille de rendu d’origine. Le banc du monde a aussi vérifié la marche après un clic au sol, l’ouverture de la ferme, la pause et la préférence de mouvement réduit. [Détail des façades](facades.webp)

À 390 × 844, l’écart entre le haut du premier bouton caméra et le bas du dernier passe de 290 à 232 px. Cinq boutons restent à portée de doigt. Le compas donne accès aux deux rotations. À 320 × 480, le rail replié laisse 33 px au-dessus de Temps libre. Les deux rotations ont été activées au toucher et le focus revient au compas après Échap. Le menu dessert onze destinations et restitue le focus à sa fermeture.

Dans l’inventaire, les filtres, les quantités et le favori ont été exercés à 320, 390 et 1 440 px. Le scénario étendu atteint ensuite le prérequis de tutoriel au lancement de culture dans les deux versions. Dans QuizzShow, les corrections affichent un pictogramme et une explication, puis le clavier permet de passer à la question suivante. Le parcours automatisé a exercé les trente corrections. [Inventaire et exercices](activites.webp)

## Personnage et atelier

Sur Chrome 158 et Intel Iris Xe (ANGLE Direct3D 11, DPR 1), Maël en marche passe de 40 212 à **34 932 triangles**, avec 20 appels de rendu. Les buffers du modèle passent de 1 181 584 à 1 046 404 octets. Sur 75 intervalles, le p95 reste à 16,8 ms pour un acteur et 17,0 ms pour quatre. Ces mesures concernent le banc du personnage.

Le créateur a été exercé à 1 360, 390 et 320 px. Le scénario a enregistré une apparence v2 avec tresses, coiffe et teintures, rechargé le profil local, vérifié les choix et inspecté la tenue en jeu. En marche, le p95 de l’atelier à 390 × 844 passe de 18,5 à 18,0 ms. À 1 360 × 900, il reste à 18,7 ms. La passe après a enregistré un intervalle isolé de 288,8 ms sur ordinateur. [Atelier mobile avant et après](atelier.webp)

## Village en mouvement

Une même page de Chrome 158 a parcouru trois fois chaque version, dans un ordre alterné, après chauffe des serveurs Vite et des caches. Même profil, jour 1 à midi, cadrage initial et DPR 1 sur Intel Iris Xe. Les valeurs ci-dessous sont les médianes des trois essais de quatre secondes. Le délai de rendu inclut la navigation locale jusqu’au signal de disponibilité de la scène.

| Indicateur | 1 440 × 900 avant → après | 390 × 844 tactile émulé avant → après |
| --- | --- | --- |
| Images par seconde | 59,7 → 60,1 | 30,1 → 30,2 |
| Temps d’image p95 | 18,7 → 17,5 ms | 34,0 → 33,9 ms |
| Navigation jusqu’au rendu prêt | 3,08 → 2,31 s | 2,00 → 2,71 s |
| Appels de rendu | 227 → 229 | 227 → 229 |
| Triangles | 518 015 → 517 547 | 516 615 → 516 147 |
| Textures résidentes | 14 → 14 | 14 → 14 |

Sur ordinateur, les p95 après modification s’étendent de 17,2 à 32,3 ms. Sur mobile émulé, les délais d’ouverture après modification vont de 1,80 à 2,85 s. Le délai médian mobile a augmenté sur cette série. Les deux serveurs utilisent des données fictives et le poste est partagé. Les budgets de suivi pour ce cadrage sont un p95 médian de 24 ms sur ordinateur et 36 ms en émulation mobile, avec au plus 235 appels et 15 textures. [Relevés des douze passages](mesures-village.json)

Le navigateur a signalé la favicon absente du serveur de recette et l’avis de dépréciation de `THREE.Clock`. Les parcours de carte et d’atelier se sont terminés sans exception JavaScript. Les mesures de chargement public et les essais sur téléphone physique restent ouverts.

Les 105 tests ciblés du personnage, des pièces, du calendrier et de la vie du village passent. Le lint ciblé, le typage et le build Next.js 16.4.6 passent également. Durant la génération des pages, des lectures distantes de la boutique Supabase ont échoué dans l’environnement isolé.

## Rejouer localement

Depuis la racine du dépôt, lancer le premier script et ouvrir `/arene/placard` sur le port local affiché. Il sert une partie fictive. Dans un autre terminal, le second script rejoue la personnalisation avec son profil de test et écrit les captures de l’atelier.

```powershell
node scripts/audit-placard-navigation.mjs --preview --quarter-menu --building-rooms --school-real
node scripts/audit-village-3d.mjs --avatar-studio --avatar-refit
```

Les relevés bruts se trouvent sous `output/cartoon-recette/{avant,apres}` et `output/qualite-cartoon/{avant,apres}-personnage`. Les essais téléphone utilisent des viewports et entrées tactiles émulés sur le même ordinateur. La sauvegarde dans cette recette utilise des données fictives en mémoire.
