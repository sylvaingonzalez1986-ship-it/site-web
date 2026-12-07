# Reprendre la partie après 24 ou 72 heures

Ce test porte sur le jeu du Placard, pas sur l’accueil public de L’Arène. Le résumé « Ma partie » reste la seule porte d’entrée. L’objectif prioritaire (stock non protégé, incident à examiner, etc.) conserve sa place. Une nouveauté au maximum est montrée sous cet objectif.

## Scénarios

- Sur le même navigateur, ouvrir « Ma partie » avec une culture en attente puis revenir après 24 h. Si le serveur confirme les dés, le résumé le dit et permet de retrouver la même culture. Si seule l’heure prévue est dépassée, il indique qu’une confirmation reste nécessaire.
- Après 72 h, revenir avec deux lots de la même variété, dont un seul a fini de s’affiner depuis le dernier relevé. « Voir le lot » doit sélectionner celui qui vient de changer et non le premier de la liste.
- Sans changement, sans relevé de référence ou avec un stockage indisponible : pas de nouveauté inventée. Le résumé ordinaire reste accessible. Les relevés sont locaux au navigateur, à la partie et à la tente ; un autre navigateur peut donc ne pas afficher de comparaison.
- Depuis le lot sélectionné, suivre stockage, trim, jury et Commerce en respectant les contrôles existants. Vérifier l’identifiant du lot à chaque étape. Un clic de navigation ne doit ni lancer les dés ni vendre.

Automatiser ces vérifications avec `node scripts/audit-placard-journey-continuity.mjs --returning-visit` (variable `CHROME_PATH` si nécessaire). La recette repose uniquement sur des données locales fictives et ne mesure pas la rétention. Tester aussi la compréhension sans aide sur Safari iPhone et sur ordinateur avant d’en tirer une conclusion.
