# Kanab Quest · Corrections du deuxième audit

18 décembre 2026 · Branche `astra/reaudit-kanab-quest-2026-12-18` issue de `51ca04cc99842f89ae47d56a2e80e1667b1d6c72`.

## Commencer ici

La priorité est de pouvoir reprendre une ferme, engager une dépense et retrouver un lot sans perdre la trace de l’opération. La note de 80/100 décrit la version auditée avant cette livraison. La compréhension et le plaisir restent à mesurer sur la version intégrée.

| Parcours | Comportement à vérifier |
| --- | --- |
| Reprise de bêta | Un avis lié à la version du 18 décembre distingue les 10 000 € initiaux du solde courant. Le joueur retrouve son Carnet, ses cartes et son personnage. L’ancien bandeau du 11 a été retiré. Le bouton reste accessible pendant la lecture. Les versions inconnues restent génériques. |
| Loïc et Entrepôt | Un seul titre actif et un retour au Quartier. Le devis distingue le paiement, les charges et le reste estimé hors mélange. Le guide différencie refus, réponse perdue et reçu, puis montre comment remplir le bac. Les trois parcours ont chacun un exercice. |
| Plante | Au dernier retrait de feuille, l’annulation et la confirmation restent visibles ensemble. Les calculs de lumière, de récolte et de taille ne changent pas ici. |
| Commercial et temps | Le bonus porte sur le volume boutique. À commandes pleines sans événement ni partenaire, 600 g au lieu de 400 g. Un lot admissible de 100 g au prix standard vaut 300 € TTC dans les deux cas. Le grossiste reste soumis à quota. Climat et renouvellement du réseau suivent les échéances du jeu. |
| Stockage | Comparer un retour dans 4, 12, 24 ou 48 h avant de ranger. Le risque de passer sous 6,50 est recherché sur sept jours à conditions constantes. Le devis de vente reste décisif. |
| Banque et entreprise | Accès aux factures, aperçu du disponible après dépôt et retrait, plafond partagé et estimation d’intérêts à sept jours. Le calcul du score et les taux sont inchangés. |
| Table et Général | Mains d’essai de deux ou six cartes, six étapes, reprise locale par profil et par main. Aucun envoi de ces parties au serveur. Exemples de conversion des points, précisions sur les Buddies et la rotation. |

## Base de données et intégration

La protection de l’initialisation déjà présente sur le serveur est reproduite sous le numéro `20261218191043`. La migration vérifie le corps de la fonction, les droits et la garde de l’ancien équipement. La fonction observée en base avait pour empreinte MD5 de prosrc `c5cecfece1363ec90f63eb24f53dfde7`. Vérifier à nouveau avant toute opération. Si la version est déjà inscrite et la fonction identique, la laisser en place. En cas d’écart, examiner la différence et éviter toute application en bloc.

**Ne jamais rejouer la remise à zéro historique `20261218190513` pour intégrer ce lot.** Elle est volontairement absente du chemin de déploiement. Aucun compte n’a été modifié pendant ces corrections.

| Fichier du dépôt | Version déjà observée sur le serveur | Sujet |
| --- | --- | --- |
| 20261218170000 | 20261218181439 | Reçu du Séchoir |
| 20261218180000 | 20261218181452 | Inscriptions à la Table |
| 20261218190000 | 20261218181504 | Minimum du Pot |

Les trois textes SQL concordaient lors du relevé. Comparer les contenus sur la cible avant toute réconciliation de l’historique. Ne pas modifier le registre automatiquement. Rapprocher séparément les changements de `astra/ecosysteme-bac-2026-12-18`, particulièrement les contrôles de la plante et la reprise de l’Entrepôt. La branche de réaudit désactive son propre déploiement Git automatique dans vercel.json.

## Résultats locaux et reproduction

- 794 tests dans 59 fichiers, puis 83 dans 5 fichiers complémentaires distincts. La liste est dans [suites.txt](suites.txt). Le test du jour 21 vérifie les 34 proies restantes sur 40 séparément du témoin historique.
- ESLint sur les 56 fichiers TypeScript et JavaScript concernés. Contrôle des droits sur 623 migrations. Webpack avec 4 096 Mio pour le tas Node, TypeScript et 166 pages statiques générées.
- PostgreSQL local PGlite. Refus avant réparation, double passage de la migration, profil neuf, profil déjà aménagé et absence de doublons. Bourse 45 contrôles, Entrepôt 713, Personnel 65, Stockage 237. Banque et facturation électrique réussies. Les jeux de données sont séparés. Le règlement d’entreprise est simulé dans le test de la Bourse, qui exécute la vraie commande de marché et sa comptabilisation.
- Chromium avec comptes fictifs, toucher émulé et, selon la scène, repli sans WebGL. Devis testé en 320 × 568, 568 × 320, 390 × 844, 844 × 390 et 1 440 × 900, à 100 % et à 150 % de taille de texte. Sur le profil à 2 000 €, une seule dépense de 919,35 € après reprise, 1 080,65 € disponibles et 944,85 € après réserve, hors mélange.
- Atelier et Commerce testés sur quatre formats. Vente sans ordinateur à 390 px avec un identifiant de devis fictif conforme au format UUID. Le simulateur du tutoriel emploie des libellés, que le vrai parcours protège en les refusant. L’adaptation se limite au scénario.
- Les 49 152 confrontations synthétiques, les 60 trajectoires de conservation et les 12 calendriers de dépôt redonnent les résultats de l’audit. Les mains prêtées n’écrivent rien sur le serveur. Le contrôle des parcours classés utilise des réponses simulées.

Depuis la racine du dépôt avec les dépendances installées, définir CHROME_PATH si Chromium ne se trouve pas sur le chemin standard.

```bash
./node_modules/.bin/vitest run --maxWorkers=1 $(cat specs/reaudit-kanab-quest-2026-12-18/suites.txt)
npm run check:supabase-grants
node scripts/test-kq-beta-reset-notices.mjs
for module in market-queue warehouse staff storage electricity bank
do
  node "scripts/test-placard-$module.mjs" || exit 1
done
node scripts/audit-kq-epargne-progression.mjs
node scripts/audit-beta-welcome.mjs
node scripts/audit-kq-room-navigation.mjs
node scripts/audit-kq-competition.mjs --loic-short
KQ_CONSTRAINED_BUILD=1 NODE_OPTIONS=--max-old-space-size=4096 npm run build -- --webpack
```

## Décision économique à instruire

Scénario de sensibilité sur 28 jours. Les quatre spécialités partent avec 10 000 € fictifs hors bonus. Le scénario actif suppose une zone cultivée de 1 m², un équipement de 951,85 €, un lot identique de 250 g vendu chaque semaine et 117,10 € de réserve par lot. Marché stable et réputation nulle. Il s’agit d’une hypothèse de débit de vente. La simulation ne garantit ni ce rendement ni ce délai de production.

| Scénario à J28 | En caisse | Sur le livret | Marge partielle des ventes | Points entreprise |
| --- | ---: | ---: | ---: | ---: |
| Activité sans dépôt, chaque spécialité | 11 079,75 € | 0 € | 2 031,60 € | 12,3 |
| Trésorier actif, dépôt de 5 000 € | 6 079,75 € | 19 600,39 € | 2 031,60 € | 12,3 |
| Trésorier actif, dépôt de 8 000 € | 3 079,75 € | 31 360,84 € | 2 031,60 € | 12,3 |
| Trésorier inactif, dépôt de 10 000 € | 0 € | 39 201,08 € | 0 € | 0 |

La marge est le chiffre d’affaires HT diminué de la réserve des cycles vendus, avant investissement, incidents, personnel et autres coûts. La caisse tient compte de l’investissement. Le livret utilise la fonction SQL du jeu. Les résultats à J1, J7 et J28 sortent en centimes. Le placement finance une extension possible. Son effet indirect sur le rang après réinvestissement reste ouvert.

## Critères avant diffusion

1. Sur une copie isolée cohérente, vérifier ensemble Personnel, Stockage, Entrepôt, initialisation, Énergie et Bourse pour un compte neuf puis équipé. Recharger après une coupure et contrôler compte, stock, débit et reçu.
2. Sur iPhone Safari et Android physiques en portrait et paysage, contrôler les cibles au doigt, le rendu 3D, la lecture vocale, la reprise et la navigation Banque → factures → Banque.
3. Proposer cinq essais sans aide. Faire expliquer le capital, le Commercial, le refus, la perte de qualité et la qualification. Viser quatre réussites sur cinq par tâche et aucune double dépense. Mesurer J1 et J7 avec accord. Ces essais n’ont pas été réalisés ici.
4. Pour décider de l’équilibrage, simuler une saison avec réinvestissement, main-d’œuvre, dettes, dégradation, primes et changements de capacité. Suivre le premier agrandissement, le bénéfice et le rang. Ne pas extrapoler une nouvelle note à partir des seuls tests techniques.
