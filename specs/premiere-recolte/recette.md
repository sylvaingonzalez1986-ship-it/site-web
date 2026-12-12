# Kanab Quest · Du premier bac à la première vente

Base : `0b7233095a11f75e7a59bcc3695725998bde2247`. Recette isolée, sans toucher à la production, aux sauvegardes ni aux règles de jeu. Euros, jours et achats = valeurs du jeu. Récupération du guide facultative ; aucune étape obligatoire supplémentaire.

## Critères d’acceptation

| Moment | Situation de départ | Ce qui doit être constaté |
| --- | --- | --- |
| Premier bac | Profil neuf, entrepôt vide, acompte de jeu ; puis mélange personnalisé avec au moins un intrant manquant | L’emplacement à aménager et l’action suivante sont repérables en paysage. Le blocage explique l’intrant manquant et l’achat. Annulation, refus ou retour au bac ne détruisent pas le mélange ; pas de débit en double. |
| Bac vivant | Bac avec données fiables ; variantes sans vers, avec vers et paillis actif, données indisponibles | La coupe reste utilisable. On distingue élément affiché, effet réellement calculé et état inconnu. Pas de contribution inventée. |
| Soin | Même foyer fictif, avant soin, bilan à venir, foyer freiné, foyer maîtrisé, pertes déjà constatées | Le joueur distingue effet sur le foyer, menace actuelle et perte passée ; il sait quand relire le bilan ou quoi faire. Le moteur, les prix et les dates côté serveur ne changent pas. |
| Première vente | Lot fictif stocké, puis vente confirmée, refus, et confirmation récupérée après rechargement | Un seul débit de stock. Le reçu affiche quantité et gain réellement confirmés, et indique des destinations utiles sans inventer de récompense ni vendre une fleur qui n’est plus disponible. |
| Reprise | Fermer, recharger, ouvrir un autre onglet et retrouver le dernier état valide | Réussite non annoncée avant preuve, pas de réémission inutile, erreur compréhensible et action de reprise disponible. |

## Séance avec six nouveaux joueurs

Tester sans expliquer les mécaniques avant de commencer. Utiliser uniquement des profils fictifs sur un environnement privé ; au moins un iPhone et un Android physiques en paysage. Répartir si possible les formats proches de 667 × 375 et 844 × 390. Ne pas enregistrer les identifiants, voix ou écrans personnels. Avant le test, demander si la personne connaît déjà le jeu ; n’inclure que les novices dans le seuil.

1. Dire : « Lance une première culture comme tu le ferais seul ». Observer premier geste, horizon d’action, ouvertures de guide et détours. Arrêter sans indiquer l’emplacement au bout de 5 minutes, noter l’assistance séparément.
2. Présenter un bac témoin avec un problème dont le premier soin a freiné le foyer. Demander : « Qu’est-ce qui a changé ? Est-ce que le problème est terminé ? Quand ou comment sauras-tu quoi faire ? » Ne pas dire s’il reste une menace. Prévoir un second scénario, résolu sans effacer les pertes.
3. Présenter un lot fictif prêt à vendre. Demander : « Vends le lot, puis explique le montant reçu et ce que tu ferais ensuite. » Lui demander de retrouver le reçu ou la suite après rechargement, sans répéter la vente.

**Seuils avant ouverture** : au moins 5 sur 6 préparent leur bac et indiquent la suite sans aide ; au moins 5 sur 6 distinguent frein, résolution et pertes. Mesurer aussi la compréhension du reçu et des options au lieu de choisir à la place du joueur. Un blocage reproductible de progression, une sauvegarde illisible ou un double débit bloque l’ouverture même si les autres résultats sont bons. Les essais automatisés ne remplacent pas ce test humain.

## Vérifications d’intégration

- `npm run test:harvest-tiers:campaigns` : 966 vérifications SQL, en plus de la chaîne de campagne. La fixture d’octobre examine son propre catalogue, pas les ventilateurs ajoutés en décembre. Le matériel du Séchoir a toujours ses vérifications dédiées. Le changement de fixture ne modifie aucune migration.
- `scripts/audit-kq-bed-first.mjs` : vrai composant, PGlite isolé, 320 × 740, 390 × 844, 667 × 375, 844 × 390 et 1440 × 900. Annuler puis acheter trois kits, recharger, remplir 250 L sur devis recalculé. Aucun achat ou compte réel.
- `scripts/audit-kq-living-bed-parity.mjs` et `scripts/audit-kq-soin-releve.mjs` : véritables composants du bac et du suivi, cinq largeurs et davantage selon l’essai. La coupe reste illustrative, les indicateurs reprennent l’état simulé.
- `scripts/audit-commerce-receipt-bed.mjs` : montants confirmés, total disponible, trois pistes et distinction reprise/vente nouvelle, sur cinq tailles. `scripts/audit-placard-commerce.mjs --quote-recovery` couvre les devis refusés, les nouveaux prix et la reprise.
- `scripts/test-placard-warehouse-care-concurrency.mjs` et `scripts/test-placard-culture-care.mjs` : PostgreSQL 17.12 éphémère, deux connexions indépendantes, 14 scénarios de concurrence de l’Entrepôt et 399 contrôles du soin. Le client de test conserve les microsecondes exactes de la version de sauvegarde. Ces vérifications n’écrivent pas dans Supabase et ne remplacent pas une validation physique.
