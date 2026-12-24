# Carnet · découverte fictive V2

## Périmètre

Un espace distinct du Carnet d'avis, accessible depuis `/arene/carnet/apprendre` à l'identité vérifiée du jeu. Les nouvelles preuves sont des données de navigateur, cloisonnées par propriétaire sous `kq:loic:notebook-learning:v1:…`. Aucun droit de gain, point d'XP, classement, avis, produit, achat ou appel à une API de mutation. Le seul accès à l'exercice historique est `/arene/carnet/regular?learn=notebook&retour=apprendre`, avec retour opt-in aux exercices ; le guide et le Carnet existant gardent leurs propres retours. La preuve historique reste dans sa clé originale et n'est jamais écrite par le nouveau module.

## Critères et lexique

1. Ouvrir trois fiches distinctes ; leur réouverture ne compte plus.
2. Relever la confirmation de l'essai fictif historique, pas le brouillon.
3. Reconnaître correctement chacune des cinq familles à partir d'une description écrite. Une erreur peut être reprise.
4. Renseigner dominante, seconde famille distincte et intensité pour chacune des trois fiches imaginaires. Consulter explicitement la comparaison de ses réponses.
5. Répondre aux dix questions différentes, envoyer les réponses localement, obtenir 8/10. Une tentative nouvelle change la sélection et conserve le meilleur reçu local.
6. Les cinq précédentes sont satisfaites dans ce navigateur pour le même propriétaire.

Les fiches sont des descriptions inventées de mots courants, pas des résultats sensoriels ni des produits. Les familles et libellés reprennent le lexique existant dans `src/types/contest.ts`. Les questions `q-zest`, `q-cedar`, `q-rose`, `q-grass`, `q-caramel`, `q-both` portent uniquement sur les exemples écrits ; `q-strength`, `q-compare`, `q-intensity`, `q-primary`, `q-secondary`, `q-fiction` sur le contenu et les limites des trois fiches fictives. `q-measure` et `q-unknown` reprennent la distinction observation / mesure de la leçon existante `molecules/formation-lire-une-odeur`, registre documentaire `docs/bete-de-concours/narration/formation-quiz.md`. Aucun fait relatif à la composition ou aux effets d'un produit réel n'est déduit des descriptions. Les identifiants sont stables au sein de la version 1 du stockage ; toute évolution de leur signification nécessite une version distincte.

## Recette isolée

- `vitest run src/lib/kq-notebook-learning.test.ts src/lib/kq-notebook-practice.test.ts src/app/arene/carnet/apprendre/page.test.ts` (état, preuve historique, droits).
- `KQ_CHROME=/chemin/chromium node scripts/audit-kq-notebook-learning.mjs` (vrai composant client, identités fictives, 320×640, 390×844, 844×390 et 1440×900 ; preuve d'achèvement de la démonstration injectée uniquement par le banc).
- `CHROME_PATH=/chemin/chromium node scripts/audit-notebook-help.mjs --return-only --output=output/notebook-learning-return --port=3504` (vrai Carnet et vrai composant d'aide : le routeur simulé vérifie les deux destinations ; aucun appel API).

Ces recettes ne visent ni une session de production, ni un iPhone physique, ni une récompense réelle.
