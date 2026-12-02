# Du semis au stock

Le calendrier de l’exploitation garde sa vitesse de quatre heures réelles par jour simulé. Le premier jour de la sauvegarde correspond au lundi 1er janvier 2024. Une année ordinaire dure 60 jours et 20 heures réels, une année bissextile 61 jours. Les échéances commerciales gardent leurs propres dates. [Règles et reprise des sauvegardes](../../docs/bete-de-concours/calendrier-culture.md)

Les 52 Buddies conservent leurs identités et leurs illustrations. Dans l’entrepôt équipé, leurs profils couvrent 76 à 116 jours simulés. Les compromis de rendement, de disponibilité du séchoir et de fréquence des soins sont des choix d’équilibrage. Le calendrier du lot fixe cinq fenêtres successives de 24, 28, 24, 32 et 40 heures réelles. Un lancer enregistre son résultat à l’âge atteint. Une fenêtre manquée se ferme avec un bilan neutre. [Profils et sources](profils.md) · [Données des 52 fiches](profils-buddies.csv)

| Parcours vérifié | Observation et preuve |
|---|---|
| Choix du Buddie et calendrier | Les 52 fiches sont accessibles, le focus revient à la sélection et février 2024 affiche son 29ᵉ jour. [Fiche à 320 px, avant à gauche](preuves/fiche-320.webp) · [Sélection sur ordinateur, avant en haut](preuves/selection-1440.webp) · [Agenda mobile](preuves/calendrier-320.webp) · [Rapport](preuves/rapport-fiches.json) |
| Semis en zone 2 | Chrome tactile émulé à 390 × 844 affiche 66,70 € dont 44,70 € d’électricité. Deux validations envoient une requête. La frise affiche cinq jalons à venir et ouvre les soins en zone 2. La réponse HTTP utilise un compte fictif. [Devis](preuves/semis-390.webp) · [Lot en attente](preuves/lot-390.webp) · [Rapport](preuves/rapport-semis.json) |
| Lot complet à horloge contrôlée | Le moteur traite les soins et les cinq rendez-vous. La récolte manuelle démarre six heures réelles de séchage. Le reçu produit alimente le déclencheur de stock dans PostgreSQL isolé. Le contrôle vérifie la masse après trim, jury et répétition de l’enregistrement. [Protocole du cycle complet](../../docs/bete-de-concours/calendrier-culture.md) |
| Deux onglets | Deux connexions PostgreSQL essaient d’ouvrir, d’expirer et de confirmer la même occurrence. Une seule confirmation crédite le résultat. [Rapport des 12 essais concurrents](preuves/rapport-concurrence.json) |
| Village | Quatre saisons au même cadrage, transitions de fin d’hiver et d’automne, pluie, nuit, fenêtre intérieure et reprise après absence. L’essai des soins vérifie le raccordement puis la consommation de 6 L. [Planche des saisons](preuves/village/saisons.webp) · [Recette visuelle et coût mesuré](saisons-recette.md) |

Les anciennes campagnes collectives terminent leur journal partagé. Les nouveaux semis utilisent un lot par zone. La migration a été exercée en base locale. La recette mobile utilise l’émulation tactile de Chrome.
