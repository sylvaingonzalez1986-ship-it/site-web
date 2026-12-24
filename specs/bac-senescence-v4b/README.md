# Mémoire du vivant — provenance de la sénescence V4b

**Laboratoire fictif uniquement.** Aucun coefficient de dosage, rendement réel ou calibration agronomique n'est modifié. Aucune activation hébergée.

## Règles vérifiées

- La sénescence naturelle V3 dépose la masse résiduelle en litière fraîche, qui peut ensuite être transformée. La fraction de N déjà financée suit ce dépôt; aucun contenu historique inconnu n'est reconstitué.
- Une compagne morte à biomasse nulle reste inactive. Ni un arrosage ni une nouvelle projection ne la ressuscitent. Elle occupe encore son emplacement jusqu'à un retrait confirmé.
- L'action explicite de retrait libère l'emplacement et clôt les anciennes fenêtres racinaires; elle ne recompte pas la matière déjà déposée. Le choix V3 `outside` concerne seulement la matière encore attachée à la compagne. L'ancienne commande sans disposition conserve sa sémantique historique.
- Le renouvellement est un choix : nouvel identifiant fourni par le reçu du semis, nouveau départ sans N historique attribué, paiement normal unique. Le rejeu du retrait ancien ne touche pas la remplaçante et aucun renouvellement automatique n'est introduit.

## Défaut observé et correction

Dans le projecteur V3, la perte de masse liée au stress ne dépose aucune litière fraîche. Si le dernier point de masse disparaît, l'état devient cependant « senescent ». L'ancien compte organique se fiait à cette étiquette : il pouvait rattacher le N restant à une litière déjà présente mais d'origine différente.

Le témoin synthétique contient cinq unités de litière déjà existante et un dernier point de biomasse financée. La masse finale est nulle, la litière fraîche ne change pas, mais V3 y associe à tort 160 milli-points de N de jeu. Ce chiffre est une valeur de test, pas une mesure ou règle biologique.

V4b utilise le dépôt réellement produit par l'étape du moteur. Seul ce dépôt peut transporter la fraction documentée. La fraction perdue sans dépôt est enregistrée en `organicStressLossNV4b`, compte cumulé de milli-points de jeu non restituables. Le dépôt naturel conserve exactement la règle V3. Les transformations de l'ancienne litière restent ordonnées avant le nouveau dépôt; aucune nouvelle voie de crédit n'est créée.

## Activation distincte

La migration `20261224203000_kq_companion_senescence_v4b.sql` ne sélectionne aucun bac. Le journal d'observation V4 reste indépendant et n'active pas ce pilote. Seule la fonction privée `kq_companion_senescence_v4b_enroll(user,zone)` permet une activation volontaire d'un bac de laboratoire au repos avec curseurs existants alignés. Seules les projections à compter de cet instant sont concernées; aucun compte passé, aucune progression ni aucune sauvegarde n'est réattribué. Aucun accès client ou service à l'enrôlement.

## Preuves

`npx vitest run src/lib/supabase/kq-companion-senescence-v4b.test.ts --maxWorkers=1`

Le test reconstruit les blocs SQL originaux du projecteur V3 (litière, croissance financée, repos et recyclage), avec observations d'habitat fictives contrôlées. Il compare le défaut V3 et V4b, puis la sénescence naturelle (identité du résultat), la conservation de matière et N, le rejeu et l'absence de résurrection après vingt pas.

Le test de retrait et renouvellement utilise le vrai chemin de commande SQL et ses éditions historiques de placement, fenêtres d'occupation et disposition V3, sur schéma réduit. Les services non concernés (trésorerie journalière, journal d'action et enveloppe de lecture) sont des doublures de fixture; le débit portefeuille et les reçus de commande restent exécutés par le code originel. Le parcours HTTP intégral et une recette iPhone physique ne sont pas démontrés par ce test.
