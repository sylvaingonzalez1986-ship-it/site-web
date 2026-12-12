# Kanab Quest · Recette continue du 12 décembre

Base : même arbre que le candidat privé `cf822a97`, récupéré à partir du correctif archivé. Le vrai jeu n’est pas utilisé.

## Résultats

- Interface Chromium tactile : profil neuf et choix du métier accessibles en 667 × 375 et 844 × 390, guide fermable. À 844 × 390, depuis le profil neuf, le guide mène à l’Entrepôt, à **Aménager**, puis à **Ajouter du matériel**. Le bac en bois est disponible (**Choisir et placer**) et la consultation ne débite rien. Le raccourci de plan de départ de l’ancienne disposition n’est pas affiché dans cette variante. Le reste de la chaîne n’a pas été joué dans ce navigateur.
- Simulation Relève : même dossier du départ sans matériel jusqu’au reçu, sans lot préparé d’avance. Sauvegarde relue entre les étapes, même identifiant du semis, affinage à échéance sur horloge fictive, verdict d’entraînement, même lot en stockage et chez le grossiste. Vente de 131,5 g (276,15 € TTC fictifs, 185,42 € versés), reste 0 g. Une demande avec un montant modifié est refusée ; le rejeu de la clé après rechargement renvoie le reçu identique, sans second crédit ni mouvement de stock.
- Suite générale locale : 857 fichiers Vitest / 9 594 tests sur le candidat, puis scénario de continuité séparé ; tests d’intégration SQL et politique SEO de la CI passés. La CI GitHub n’a pas été relancée.
- Non démontré : un profil neuf joignant la vente dans un seul navigateur, le trajet manuel complet de l’installation jusqu’au semis, une partie réelle sur téléphone physique et le test sans indication auprès de six novices.

## Reproduire

Sur le dépôt et sans compte réel, installer les dépendances ; renseigner `CHROME_PATH` avec un Chromium local.

```sh
KQ_FIRST_SALE_HANDOFF=local node scripts/audit-placard-journey-continuity.mjs --loic-welcome
npx vitest run src/lib/kq-first-sale-continuity.test.ts
```

Le premier rapport est dans `output/parcours-loic/loic-welcome/rapport.json`. Le second accepte `KQ_FIRST_SALE_REPORT_FILE` pour enregistrer son journal JSON. Lorsque le parcours navigateur atteindra et rechargera le semis sans double écriture, le premier script pourra exporter sa propre sauvegarde fictive ; `KQ_FIRST_SALE_PROFILE_FILE` la transmettra à la simulation sans fabriquer un nouveau lot.
