# Guide de Loïc · branche de réalisation privée

Référence de l’audit et du plan Astra : `b030179586e1bf78f68e220df9162ad792868c11`. Base de réalisation vérifiée sur `upstream/master` : `38a444747785a5130ecb537208fd3653bdd61bbd`. Les fichiers de simulation et la migration du Séchoir restent ceux du master.

## Contrats

- **Ferme.** Loïc renouvelle la prochaine action avec les états réellement visibles : un registre vide ou indisponible ne prouve ni lecture d’un lot ni transfert. Le suivi relie les identifiants de bac, de culture et de fleur, jamais le nom de variété. Un autre lot nécessite un choix explicite. Reçu de transfert, lecture d’offre et réception d’une vente restent des preuves distinctes. Les états de la comptabilité et du relevé de nutrition proviennent des composants existants, et l’aperçu de conduite n’oblige à confirmer aucun geste.
- **Table.** Mode guidé sur les vrais contrôles de la Table. Le joueur peut avancer avec un jeu sans cartes. Les six bilans attendus concernent la même tentative ; un échec ne force pas à rejouer. Sans Buddie, l’exemple local est isolé par compte. Aucun lien ajouté avec les points du Général et aucune inscription automatique.
- **Carnet.** Le cours emploie la fiche fictive qui existait déjà. Sa progression, ses dix notes et sa preuve « Essayé » sont séparées du vrai carnet. Une relecture précède la fin de l’essai. Aucun appel de publication, point ni achat.
- **Acquis.** « Vu » ≠ « Essayé » ≠ « Fait dans ma partie ». Les anciens relevés ne deviennent pas des transactions. La suite locale ne refait pas le semis d’un compte ancien pour remplir un compteur. Historique pédagogique borné et séparé pour le lot suivi ; la progression locale n’est pas synchronisée entre deux appareils.
- **Navigation.** Ni le guide ni la main n’envoient une commande métier. Les confirmations, coûts et échéances restent dans le jeu. Aucun nouveau schéma, aucun paramètre de classement modifié.

## Recette sur données fictives

- `node_modules/.bin/vitest run src/lib/kq-loic-cycle.test.ts src/lib/kanab-quest-sylvain-guide.test.ts src/lib/kanab-quest-sylvain-observations.test.ts src/components/placard/kq-competition-loic.test.ts src/lib/kq-notebook-practice.test.ts src/lib/arena-notebook-lesson-guide.test.ts src/lib/arena-playable-discovery.test.ts`
- L'invitation et les trois entrées : `KQ_FIRST_SALE_HANDOFF=local node scripts/audit-placard-journey-continuity.mjs --loic --loic-invite-mobile` (320×568, 390×844, 568×320, 844×390 et 1440×900). Toucher émulé et clavier. Chaque bouton de l’invitation est visible, d’au moins 44 px, et sa zone est cliquable.
- Même lot : `KQ_FIRST_SALE_HANDOFF=local KQ_LOIC_CYCLE=1 node scripts/audit-placard-journey-continuity.mjs --postharvest-chain` (320, 390 et 1280 px). Refus avec stockage plein, confirmation unique malgré deux clics, lot ciblé à l’affinage, accès au Commerce sans que l’ouverture soit comptée comme vente.
- Devis expiré, confirmation et fraction : `KQ_FIRST_SALE_HANDOFF=local KQ_LOIC_CYCLE=1 node scripts/audit-placard-journey-continuity.mjs --checkout-sql` (390 px, PGlite isolé). Sur le lot fictif, 120 g prêts, 40 g vendus, 80 g restants. Refus et relecture n’ajoutent aucun reçu.
- Table : `KQ_COMPETITION_TOUCH=1 node scripts/audit-kq-competition.mjs --loic-short` à 320×568 et 568×320 ; réponse perdue, rejeu, reprise, exemple sans Buddie et aucune soumission au classement.
- Carnet : recette Chromium à 320 et 390 px, 28 repères, 29 gestes, reprise et redémarrage sans toucher au brouillon réel, aucune API de publication. Les signatures exactes des options figurent dans `scripts/audit-notebook-help.mjs`.

Safari iPhone physique, découverte par de nouveaux joueurs et vérification sur un compte de production restent à faire ; les captures et les tests ne prouvent pas à eux seuls la compréhension. Le dépôt et Vercel ne sont pas modifiés par cette livraison.
