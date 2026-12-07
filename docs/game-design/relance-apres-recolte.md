# Repartir après une récolte difficile

Périmètre : la simulation dans le Placard. Ni page publique, ni panier.
La fin d’un lot solo difficile donne un seul conseil fondé sur son résultat :
perte de santé quantifiée si le bilan la confirme, fenêtre passée, lancer
échoué ou qualité artisanale. Une quantité inconnue n’est pas assimilée à zéro.
Un lot reste rangeable. Le nouveau bouton ouvre la préparation, idéalement dans
la même zone ; il ne valide ni dépenses, ni semis, ni vente.

Le devis solo sépare les charges, la somme à prévoir si une analyse est nécessaire,
et le solde lu. Le manque affiché est un écart de prévision, pas une interdiction
de jouer. Les autres factures, les soins éventuels et les recettes attendues
ne sont pas intégrés à cette comparaison. Pas de crédit, de prime, de remise,
de réinitialisation d’inventaire ni de changement des dés.

**Cas défavorable de référence.** À 0,30 €/g au tarif de base biomasse,
20 g représentent 6 € TTC, soit 5 € après la TVA simulée, avant autres frais.
C’est une comparaison de tarif, pas une commande ni une promesse de débouché.
Le scénario testé ne couvre même pas les 45 € d’analyse si celle-ci est facturée ;
il ne faut donc pas présenter la biomasse comme un financement automatique
du prochain cycle. La viabilité sans trésorerie après plusieurs échecs n’est
pas démontrée et relève d’un arbitrage séparé.

Recette sans serveur ni données réelles : tests Vitest du calcul et du résultat,
puis `node scripts/audit-placard-journey-continuity.mjs --harvest-restart`.
Le navigateur utilise une partie fictive, vérifie un résultat faible, nul,
normal et une perte totale, la navigation et l’absence d’écriture.
