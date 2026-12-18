# Examen visuel de la plante — 18 décembre 2026

## Demande et périmètre

Sylvain a signalé, avec deux captures sur iPhone, que l’examen de la plante devient un long compte rendu difficile à parcourir. La fiche doit d’abord montrer les signes, leur localisation connue et l’état du problème, puis donner accès aux gestes. Les explications détaillées restent consultables à la demande.

À sa demande explicite, les trois intervenants de réalisation et de recette sont lancés avec le modèle `gpt-6.3-astra` : `astra63_visuel`, `astra63_interface` et `astra63_recette`. La préparation précédente n’avait modifié aucun composant.

La copie de travail réunit la livraison botanique `12fbd59dfda1d42ac07846087dfd2c8a5410e6d5` et les ajustements du `master` `d8aa8e747c3901823cf658bcc90fe674a62a3867`. Pendant la réalisation, Léon a publié leur intégration au commit `4117bcd9f381920fa945cf8fcad4c5982b074b07`. Son arbre de départ est exactement identique à celui employé pour cette recette : `95e4d8d9e3eaaa3926da484e4a3feb68f786c269`. La branche de livraison repart donc directement de ce nouveau `master`.

Le présent lot concerne l’affichage et le parcours de consultation ; il ne modifie pas les coefficients du moteur, les reçus, les stocks ni le protocole de soin. Il n’ajoute aucune migration.

## Critères d’acceptation

- La fiche commence par une représentation graphique des signes déjà connus, avec des repères accessibles au toucher et au clavier.
- Un signe inconnu ou une localisation non précisée ne produit aucun détail inventé. Le visuel, les libellés accessibles et les noms d’éléments ne révèlent pas la cause cachée.
- « Stable » est distingué d’un problème maîtrisé. Le stress réversible et les pertes définitives gardent leurs propres valeurs et unités.
- La comparaison des signes et les soins restent accessibles sans traverser le récapitulatif. Historique et bilan sont repliés à l’ouverture.
- Le choix de la case, les coûts, les délais, les confirmations, les protections contre un double envoi et le retour du focus sont conservés.
- La fiche tient à 320 et 390 px en portrait, en paysage et sur ordinateur. Une émulation navigateur ne vaut pas un test sur Safari iPhone physique.

## Réalisation

La fiche affiche d’abord une silhouette et la loupe du signe sélectionné. Les trois indices connus se choisissent au toucher ou au clavier, avec une seule phrase détaillée à la fois. Les 45 formulations du catalogue public disposent d’un dessin de repérage ; les textes inconnus restent lisibles sans interprétation visuelle inventée. L’âge du feuillage ne devient pas artificiellement une position sur la plante. L’illustration de silhouette provient du bac existant ; les détails sont des schémas de signes, pas des photographies ni un diagnostic.

L’évolution, le stress réversible et les pertes acquises sont séparés. Le rendement définitivement perdu utilise sa propre échelle en pourcentage ; qualité, potentiel CBD et arômes restent en points. Les anciennes barres vertes associées à la gravité sont retirées. La chronologie, les anciens gestes et les foyers maîtrisés sont repliés. Le guide « Comparer les signes » conserve sa recherche manuelle.

La confirmation d’isolement indique la case exacte. Un foyer disparu oblige à choisir une nouvelle cible ; l’action ne bascule pas sur un autre foyer. Un résultat récent n’apparaît sur la fiche courante que si sa case concorde. Les pertes et le stress restent visibles quand il n’y a plus de signe actif.

## Vérifications

| Contrôle | Résultat et portée |
| --- | --- |
| Tests de rendu | 5 tests réussis : signes partiels, âge du feuillage, points sans identification d’insecte, formulation inconnue et série de quatre indices. |
| TypeScript | Génération des types Next et vérification du projet complet réussies. |
| Lint | ESLint ciblé sur les composants, le modèle de signes et la recette réussi ; contrôle du diff réussi. |
| Navigateur | Chromium 158, 320 × 740, 390 × 844, 390 × 740, 844 × 390 et 1280 × 900. Aucun débordement horizontal constaté ; boutons d’indices de 44 px. |
| Interactions | Indices au clavier et au toucher émulé, historique, ouverture/retour du guide, confirmation d’isolement, annulation par Échap et restitution du focus. |
| Cibles et attente | Double appui : un seul examen. Deux foyers : bonne case à la confirmation. Foyer disparu pendant l’examen : choix demandé, aucune action sur la cible restante. Soin en attente, foyer maîtrisé et lecture seule contrôlés. |
| Devis de soin | Intrants → choix d’un produit → cible et coût exacts → annulation avec focus revenu au produit. Aucune application réelle ni écriture distante. |
| Compilation de production | Next.js 16.4.6, `next build --webpack` réussi, code de sortie 0, dont le contrôle TypeScript intégré et la génération des 166 pages statiques. |

Les API de recette et leurs reçus restent en mémoire, avec des données fictives reprenant le cas des captures. Les chiffres de ces fixtures ne sont pas un relevé de la partie de Sylvain. Le script réutilise le vrai Entrepôt, la fiche de zone et `KqZoneIncidentCare`. Son entrée est **Soins → Examiner les signes**. L’entrée **coupe du sol vivant → examen → Retour à la coupe** n’a pas été rejouée par ce harnais. La fiche de symptômes est partagée, mais cela ne valide pas le retour spécifique à la coupe. Safari sur iPhone physique, lecteur d’écran et compréhension par un joueur restent non testés.

La première compilation a réussi l’assemblage, puis son worker TypeScript a atteint sa limite V8 de 2 Go. La relance avec `NODE_OPTIONS=--max-old-space-size=6144`, transmis aussi aux workers, a terminé l’ensemble du build. Le contrôle TypeScript autonome avait déjà réussi avec la même capacité. Le build utilise une configuration Supabase fictive en boucle locale et des clés de substitution, sans compte distant ni accès de production. Il ne valide pas la configuration Vercel ou Supabase réelle. Journaux : `output/kq-incident-visual/build.log` et `build-initial-memory.log`.

### Reproduire

```sh
npx vitest run src/components/placard/kq-incident-observation-visual.test.ts
node scripts/audit-kq-incident-visual.mjs
node scripts/audit-kq-incident-visual.mjs --actions
node scripts/audit-kq-incident-visual.mjs --before
node node_modules/next/dist/bin/next typegen
node --max-old-space-size=6144 node_modules/typescript/bin/tsc --noEmit --pretty false
NODE_OPTIONS=--max-old-space-size=6144 npm run build -- --webpack
```

Le script accepte `CHROME_PATH` ; la recette utilise `/tmp/chromium`. Le comparatif avant reprend les trois fichiers d’interface du commit public `d8aa8e747c3901823cf658bcc90fe674a62a3867`, dont les octets sont identiques au socle testé. Les captures et journaux locaux sont dans `output/kq-incident-visual/`, hors Git.

## Livraison à Léon

Branche : `astra/examen-plante-visuel-2026-12-18`. Son déploiement Vercel automatique est désactivé, comme celui de la livraison botanique. Lire ce bilan, comparer avec le `master` courant, puis intégrer le lot sans remplacer les autres travaux. Aucun déploiement ni changement de données de production n’est réalisé par cette livraison.

Le lot botanique est déjà présent dans le socle `4117bcd`. Le statut réel de ses migrations dans l’environnement cible doit être vérifié suivant son propre bilan ; cette refonte d’affichage ne les applique pas.
