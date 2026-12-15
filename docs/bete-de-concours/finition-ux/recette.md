# Kanab Quest · Finition UX, décision de mise en ligne

## Commencer ici

Point de départ : `378c189f6a6e7c92cfd79bf4e06f15ca6bcf11d9`, audit du 15 décembre 2026 à 13 h 20 (Paris), 72/100 provisoire. Direction **Ardoise & estran**, données de test isolées. Les réglages métier existants sont conservés ; la production n’est pas une fixture.

**En premier** : vérifier sur le candidat la Banque, le rangement et la vente, sans utiliser une sauvegarde réelle pour les écritures. En téléphone physique, commencer une partie fictive puis rejouer Retour et reprise après interruption.

## Grammaire produit

| Rôle | Signe visible | Comportement |
| --- | --- | --- |
| Action principale | Libellé à verbe concret, relief ou accent laiton/émail | Une priorité par décision ; cible et coût visibles avant l’engagement. |
| Action secondaire | Papier, libellé de retour ou de détail | Aucun engagement sans confirmation ; ne pas concurrencer l’action principale. |
| Action irréversible | Nom de l’action et conséquence écrite, mise en garde près du bouton | Confirmation des sorties de stock ou engagements ; « Annuler » toujours explicite. |
| Sélection | Coche, soulignement ou contrôle natif coché | La couleur seule ne suffit pas ; utiliser l’état ARIA adapté, sans transformer un bouton en faux onglet. |
| Indisponible | Bouton désactivé et cause à côté | Dire le prérequis, le manque ou la donnée de référence à actualiser. |
| En cours | Libellé actif ou pousse commune et statut annoncé | Empêcher le double envoi ; permettre une reprise ou une vérification bornée. |
| Réussite | Reçu, conséquence et état textuel | Ne pas annoncer une réussite à la réception d’un clic ; distinguer montant estimé et versé. |

Priorité au portrait, puis paysage, ordinateur, commande au clavier et mouvement réduit. Garder les contrôles natifs de l’école et ne pas imposer de tourner le téléphone. La cible pratique pour les grandes commandes est 44–48 px ; ce n’est pas le minimum de la norme. Pour le texte courant, les [WCAG 2.2 (W3C)](https://www.w3.org/Translations/WCAG22-fr-20260922/) demandent généralement un contraste d’au moins 4,5:1. L’inspection de quelques paires et contrôles ne constitue pas un audit de conformité.

## Recette reproductible

Mettre `CHROME_PATH` sur un exécutable Chromium disponible. Les harnais utilisent des comptes fictifs, des fixtures dynamiques ou des réponses API locales ; la recette de navigation ne valide **pas** le contenu des destinations simulées.

- HUD, destination Jury, couches : `QUARTER_HUD_FINITION=apres node scripts/audit-placard-navigation.mjs --quarter-menu`. Le même scénario avec `QUARTER_HUD_FINITION=avant` sur la révision de référence documente l’ancien comportement.
- Fil et Partenariats : `node scripts/audit-placard-social-unified.mjs --decision-type` (ajouter `--baseline` sur la révision de référence), puis `--receipt-only`.
- Matériel : `node scripts/audit-kq-placed-device.mjs --effects-link`.
- École : `node scripts/audit-placard-navigation.mjs --school-status`.
- Parcours de confirmation : `node scripts/audit-bank-clarity-lot27.mjs --cadence`, `node scripts/audit-kq-harvest-commitments.mjs`.
- Guide : `node scripts/audit-placard-journey-continuity.mjs --loic-welcome`, complété par les scénarios d’arrivée directe et de carnet.
- Compilation hors production : mêmes variables d’environnement et catalogue fictif que l’étape de compilation de `.github/workflows/seo-release.yml`. Ne pas déclencher le flux SEO ni une migration.

## Observation humaine à réaliser

Six joueurs si disponibles : quatre découvrent Kanab Quest, deux reprennent après une interruption. Partie neuve pour le démarrage, sauvegarde fictive préparée pour les engagements. Personne n’utilise sa vraie partie. 15–20 min sans montrer où cliquer ; relever avec accord les hésitations, retours, demandes d’aide, décisions et erreurs. Ne pas mesurer le plaisir avec la seule vitesse.

1. « Mets en route une première culture. Dis-moi quand tu estimes avoir fini cette étape. »
2. « Deux lots portent le même nom. Retrouve celui de cette zone, chiffre l’action puis range-le. »
3. « Avant d’emprunter ou de vendre, dis-moi ce que le jeu prendra et quand. Tu peux annuler. »
4. Simuler un devis périmé, puis une réponse perdue : « Qu’est-ce qui a changé ? Que ferais-tu maintenant ? »
5. Interrompre, reprendre en portrait : « Que devrais-tu faire ensuite ? Quand reviendrais-tu ? »

Objectifs à discuter avant l’essai : aucun engagement involontaire ; au moins cinq personnes sur six retrouvent le bon écran et énoncent le coût et la prochaine échéance sans aide de l’observateur. Noter les écarts par parcours, sans extrapoler des statistiques de rétention.
