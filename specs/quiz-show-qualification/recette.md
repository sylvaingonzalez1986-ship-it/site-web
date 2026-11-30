# Jouer au Quiz Show

Depuis le Quartier, ouvrir **QuizzShow → Tournoi → Participer au tournoi**. Le pupitre annonce le départage avant l’inscription. Lire le premier énoncé, choisir et confirmer une formule, puis valider la réponse. Après la seconde correction, choisir **Voir mon bilan**. Un qualifié passe en demi-finale lorsque tous les qualifiés humains encore inscrits sont prêts.

La [prévisualisation locale](http://127.0.0.1:3386/arene/placard?view=school&section=tournament) utilise un profil fictif et la RPC du tournoi dans PostgreSQL embarqué. Pour la relancer depuis la racine du dépôt, exécuter en PowerShell les deux lignes suivantes. Les profils et résultats de cette prévisualisation sont en mémoire pour la durée du processus.

```powershell
$env:NAVIGATION_AUDIT_PORT = '3386'
npm.cmd run preview:school
```

Le tournoi officiel accepte une nouvelle participation après le résultat, sauf pour le détenteur du fauteuil. L’entraînement est accessible dans **QuizzShow → Encyclopédie → Leçons avec entraînement**. Le tournoi peut compléter les places avec des replays et des personnages simulés. Les titres vont aux joueurs en direct.

## Preuves

| Parcours | Captures du jeu |
| --- | --- |
| Ancienne qualification à quatre choix immédiats | [Ordinateur](../../output/quiz-show-qualification/avant/question-1440.png) · [Mobile](../../output/quiz-show-qualification/avant/question-320.png) |
| Entrée et plateau animé | [Entrée sur ordinateur](../../output/quiz-show-qualification/apres/entree-1440.png) · [Entrée mobile](../../output/quiz-show-qualification/apres/entree-320.png) · [Noé et les quatre candidats](../../output/quiz-show-qualification/apres/pupitres-320.png) |
| Choix stratégique après lecture | [Ordinateur](../../output/quiz-show-qualification/apres/formules-1440.png) · [Mobile](../../output/quiz-show-qualification/apres/formules-320.png) |
| Formules verrouillées | [Duo](../../output/quiz-show-qualification/apres/duo-320.png) · [Carré](../../output/quiz-show-qualification/apres/carre-320.png) · [Réponse libre dans une fenêtre raccourcie](../../output/quiz-show-qualification/apres/saisie-390.png) |
| Verdict et passage | [Correction](../../output/quiz-show-qualification/apres/verdict-320.png) · [Bilan mobile](../../output/quiz-show-qualification/apres/bilan-320.png) · [Bilan ordinateur](../../output/quiz-show-qualification/apres/bilan-1440.png) · [Demi-finale en paysage](../../output/quiz-show-qualification/apres/demi-finale-paysage.png) |
| Résultat hebdomadaire | [Fauteuil sur ordinateur](../../output/quiz-show-qualification/apres/fauteuil-1440.png) · [Fauteuil sur mobile](../../output/quiz-show-qualification/apres/fauteuil-320.png) |

- 52 tests Vitest sur le contrat HTTP, les commandes, le tirage, les corrections et la projection des données. [Résultats](../../output/quiz-show-qualification/vitest.json)
- 13 parcours sur PostgreSQL natif 18.7, dont deux connexions concurrentes, la déconnexion prolongée, les égalités entre quatre humains, les deux générations de replays et l’attribution unique du titre. Douze parcours également exercés avec PGlite. [Recette exécutable](../../scripts/test-school-quiz-show.mjs)
- Dans Chrome, une tentative qualifiée en Duo puis en Réponse libre a poursuivi les neuf questions chronométrées jusqu’au fauteuil. La reprise du Duo a conservé les choix. Une panne HTTP 503 a permis de réessayer sans pénalité. La deuxième tentative a joué un Carré passé volontairement et une réponse libre erronée. [Rapport navigateur](../../output/quiz-show-qualification/apres/rapport.json)
- Le contrôle des permissions couvre 445 migrations. Le build de production passe. Les huit énoncés du corpus sont retrouvés dans les fichiers serveur et aucun dans les 224 fichiers JavaScript publics du build examiné. [Build](../../output/quiz-show-qualification/build-final.log) · [Contrôle des bundles](../../output/quiz-show-qualification/bundles.json)

## Rendu et coût mesurés

Chrome 158 a rendu le plateau en WebGL 2 avec ANGLE, Direct3D 11 et un GPU Intel Iris Xe. La fenêtre tactile émulée de 320 × 740 utilisait un DPR de 1. Sur 60 intervalles d’affichage, le 95e percentile à l’entrée était de 16,8 ms dans les deux versions. En question, il était de 17,1 ms avant et de 17,0 ms après. Ces courts échantillons mesurent la cadence du navigateur. [Mesures avant](../../output/quiz-show-qualification/avant/rapport.json) · [Mesures après](../../output/quiz-show-qualification/apres/rapport.json) · [GPU et prévisualisation](../../output/quiz-show-qualification/preview.json)

Sur le nouveau plateau visible avec Noé et quatre candidats, environ une seconde d’observation a donné 20 images WebGL et 2 199 appels de dessin avec les mouvements actifs. Avec la préférence de mouvements réduits, la même vue a donné une image et 110 appels. Sur l’écran de question avec le plateau hors champ, le compteur est resté à zéro pendant l’échantillon.

À la première question, les fichiers distincts servis depuis `/placard/` représentaient 328 826 octets avant et 288 742 après. Ces sommes portent sur la taille des fichiers demandés dans ce parcours et excluent les scripts, les polices et le répertoire des avatars. Le portrait réutilisé de Noé dans `/contest/` pèse 110 304 octets à sa taille d’origine. Les applaudissements et les notes sont synthétisés dans Web Audio et ajoutent zéro fichier sonore à télécharger.

La saisie libre, le focus et la validation ont été exercés à 390 × 435 pour représenter la place disponible avec un clavier ouvert. Le passage en paysage a été joué à 844 × 390. Un essai sur les claviers système d’iOS et d’Android et une mesure prolongée sur téléphone physique restent à faire.

## Fichiers de la refonte

| Périmètre | Fichiers |
| --- | --- |
| Règles, données et reprise | [Migration](../../supabase/migrations/20261127000100_kq_school_quiz_show.sql), [contrat](../../src/lib/kanab-quest-school-tournament.ts), [tirage](../../src/lib/kanab-quest-school-tournament-server.ts), [projection](../../src/lib/kanab-quest-school-tournament-snapshot.ts), [backend](../../src/lib/supabase/kanab-quest-school-tournament-backend.ts) |
| Rédaction | [Banque privée](../../src/lib/kanab-quest-school-qualification-bank.ts), [Noé](../../src/lib/kq-quiz-show-host.ts), [registre des sources et relecture](editorial.md) |
| Écrans | [Tournoi](../../src/components/placard/KqSchoolTournament.tsx) et [styles](../../src/components/placard/KqSchoolTournament.module.css), [qualification](../../src/components/placard/KqSchoolQualification.tsx) et [styles](../../src/components/placard/KqSchoolQualification.module.css), [présentateur](../../src/components/placard/KqQuizShowPresenter.tsx) et [styles](../../src/components/placard/KqQuizShowPresenter.module.css), [classement](../../src/components/placard/KqSchoolRankings.tsx) |
| Plateau et son | [Scène](../../src/components/placard/KqQuizzShowScene.tsx), [décor](../../src/components/placard/world/quizzshow-set.ts), [candidats et présentateur](../../src/components/placard/world/quizzshow-candidates.ts), [renderer](../../src/components/placard/world/quizzshow-renderer.ts), [générique, public et ponctuations en Web Audio](../../src/components/placard/useKqQuizShowAudio.ts) |
| Navigation et recette | [QuizzShow](../../src/components/placard/KqSchool.tsx), [sortie Arène](../../src/components/placard/PlacardPlayerShell.tsx), [transport local](../../scripts/school-tournament-fixture.mjs), [prévisualisation](../../scripts/audit-placard-navigation.mjs), [audit navigateur](../../scripts/audit-quiz-show-qualification.mjs), [audit de l’ancienne édition](../../scripts/audit-quiz-2000-ui.mjs), [tests éditoriaux](../../src/lib/kanab-quest-school-qualification-bank.test.ts), [tests du tirage](../../src/lib/kanab-quest-school-tournament-server.test.ts), [tests backend](../../src/lib/supabase/kanab-quest-school-tournament-backend.test.ts) |

## Migration et retour

La migration transactionnelle `20261127000100` a été appliquée le 27 novembre 2026 au projet Supabase lié `eyowwwpdmfrulhkpvlnf`. Le registre distant confirme cette version. Les salles ouvertes sont identifiées par leur plan enregistré. Les clients du nouveau jeu reprennent aussi les anciennes salles.

Pour un retour fonctionnel, positionner **`KQ_QUIZ_SHOW_LEGACY_ROOMS=1` côté serveur**. Les nouvelles salles reprennent alors le format antérieur. Les salles en cours terminent leur version, les résultats et les historiques restent interprétables. Les replays sans mesure de temps en qualification sont exclus des salles chronométrées de l’ancienne édition. Enlever le paramètre réactive la nouvelle édition pour les prochaines salles. Cette procédure conserve les colonnes de progression utilisées par les tentatives existantes.

Les deux sens de compatibilité ont été exercés sur les bases de recette locales.
