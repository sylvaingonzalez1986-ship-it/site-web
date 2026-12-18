# Scènes 3D vivantes

## Mandat

Le 18 décembre 2026, Sylvain demande de reprendre la refonte 3D avec Astra 6.3, d'en auditer l'état et d'améliorer significativement le résultat. Il précise ensuite vouloir des scènes animées dans tous les bâtiments, où des activités visibles se déroulent. Les trois spécialistes de ce lot sont explicitement sélectionnés sur `gpt-6.3-astra` ; la coordination confronte leurs résultats et assure l'intégration.

Base locale : `52897c72b1e138bf06a6c40e8595513a94c7cb81`. Base publique : `db10e2e70731fdb52f7478be04eb457bd3c576cd`, branche `astra/ecosysteme-bac-2026-12-18`. Arbre commun : `bad196544a576f5328a49228fe052f98622e0c58`. La publication sur cette branche est déjà autorisée. Aucune fusion dans master ni mise en production.

## Résultat attendu

Chaque destination 3D existante doit être examinée dans son vrai composant. Les intérieurs doivent proposer une petite scène lisible liée à leur usage : lecture, écriture, présentation, inspection ou travail lorsque l'état réel l'autorise. L'ambiance reste légère, procédurale, avec des périodes de repos. Les matériaux et éclairages suivent la direction cartoon du village breton. Le bac, la plante, les racines et les habitants restent en 2D.

## Critères d'acceptation

- **R1 — Origine établie.** Distinguer les améliorations antérieures exécutées ici avec Astra 6.3 des changements dont le modèle n'est pas prouvé. Un réglage de configuration ne prouve pas une exécution passée.
- **R2 — Couverture des destinations.** Relier chaque bâtiment à son renderer et documenter son activité, ses conditions et les éventuelles limites. Ne pas réactiver l'ancien QuizShow.
- **R3 — Scènes lisibles.** Des gestes ou mécanismes pertinents sont visibles à distance de jeu, sans objets flottants ni répétition uniforme de toutes les scènes. Les personnages conservent leurs identités et apparences.
- **R4 — État cohérent.** Machines, fleurs et opérations de travail suivent l'état réellement disponible. Les visiteurs d'ambiance ne deviennent pas des salariés, scores, stocks ou récompenses fictifs.
- **R5 — Animation maîtrisée.** Respecter la pause, la préférence de mouvement réduit, la visibilité de la scène et de l'onglet. Libérer les ressources au démontage et reprendre sans saut excessif. Conserver la boucle Fiber à la demande dans le village.
- **R6 — Jeu conservé.** Préserver les identifiants, emprises, coordonnées, interactions, placements, sauvegardes, règles économiques et destinations. Aucun changement de serveur ou de base de données.
- **R7 — Accessibilité et repli.** Commandes utilisables au clavier et au toucher à 320 et 390 px ; repli accessible en absence ou perte de WebGL. Aucun contenu essentiel uniquement animé.
- **R8 — Preuves comparables.** Captures et mesures à cadrage comparable sur les vrais renderers, vérifications ciblées et intégration TypeScript. Distinguer Chromium logiciel et appareil physique ; ne pas présenter une émulation comme un essai Safari sur iPhone.
- **R9 — Livraison vérifiable.** Rapport, matrice des scènes et preuves résumées dans le dépôt ; publication autorisée de la branche avec contrôle de l'arbre Git. Aucun nouvel actif réseau lourd ni dépendance sans nécessité démontrée.

## Hors périmètre

Pas de conversion des éléments 2D, modification de gameplay, modèle de rendement, écriture dans une partie réelle, migration, fusion dans master ou déploiement. Le moteur de dés et ses résultats sont conservés. Une scène d'ambiance illustre un lieu ; elle n'invente aucune activité économique enregistrée.
