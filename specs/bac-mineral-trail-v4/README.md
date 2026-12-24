# V4 — piste de preuve minérale (laboratoire)

**Périmètre** : points fictifs du jeu Kanab Quest, sans unité physique. Ce chantier est une couche d'observation, et non une correction qui modifie les performances du jeu ou un modèle agronomique.

## Contrat

- L'installation de `20261224200000_kq_mineral_trail_v4.sql` ne sélectionne aucun bac.
- Un opérateur du laboratoire peut appeler `kq_trail_v4_enroll(user, zone)` sur un bac au repos, dont l'entretien n'est pas dû. Cette fonction privée, non accordée au rôle service, prend le verrou du bac et conserve l'état agrégé initial; elle est idempotente.
- `rpc_kq_trail_v4_snapshot(user, zone)` est une lecture seule destinée au serveur et doit rester filtrée par l'utilisateur authentifié dans tout futur parcours. Aucune route publique n'est créée. La réponse non activée est `{"version":4,"status":"disabled"}`.
- Une fois activée, la réponse contient `startsAt`, `baselineAttribution:"unassigned"`, `baseline`, `current`, `delta`, `balance`, `chainValid`, `events`, `recentEvents`, `roots`, `companions`, `cropResidues`. Les listes récentes ont une borne de 25, les comptes et sommes couvrent tout l'intervalle de consultation.
- `baseline`, `current` et `delta` décrivent les comptes `opening`, `inputs`, `available`, `slow`, `plant`, `exports`, `companionUptake`, `locked` avec quatre points entiers `n,p,k,mg`. Les deltas peuvent être négatifs; les soldes absolus restent ceux autorisés par le moteur V3. `exports` est une sortie **nette** des restitutions de récolte.
- La preuve par compte est `opening + inputs − available − slow − plant − exports − companionUptake − locked = 0` pour chacun des quatre éléments. Chaque mouvement effectivement posté est enregistré sous le verrou du bac, dans la transaction du moteur. Une annulation efface la trace; une répétition sans mouvement ne crée aucun événement.
- La piste est attachée au bac : sa suppression volontaire entraîne aussi la suppression de sa piste. Ce n’est pas une archive immuable après suppression du bac. Une vérification de chaîne contrôle la continuité et la numérotation des événements depuis le baseline jusqu'au solde actuel. Ce contrôle effectue un scan intégral des événements du bac, même si les listes récentes sont bornées. Il est destiné à une lecture de laboratoire ponctuelle, pas à une boucle de polling d’interface; aucune action de mutation.

## Attribution et limites

- `roots` expose les lectures sources persistées des cultures privées démarrées depuis l'enrôlement : par partie et étape de jeu, avec prise effective et existence du témoin pour chaque élément. Un témoin absent n'est pas une mesure de zéro; le champ `has_*` conserve cette distinction et la valeur `taken[element]` est nulle. `roots.coverage` compte les mesures présentes/absentes dans les lignes déjà observées; `roots.taken` somme uniquement les points attestés, ou reste nul sans témoin pour cet élément. Les étapes futures non lues ne sont pas incluses.
- `companions` expose les reçus de prélèvement effectivement postés depuis/ancrés à la date d'enrôlement (date d'échéance du moteur), leurs identifiants, demandes et débits de jeu. Le prélèvement partagé est **un compte cumulatif**, non une mesure de la biomasse actuellement vivante. Une échéance de rejeu peut couvrir une période amorcée avant l'enrôlement; le journal ne la reconstitue pas comme un nouveau stock.
- `cropResidues` expose séparément les reçus V3 des seules cultures commencées depuis l'enrôlement, leur capture et leur restitution cumulée. Une capture est un sous-compte des exports et pas une nouvelle entrée. Le reçu et le retour ne doivent jamais être additionnés comme un second apport.
- Les sources sont observées dans les tables moteur actuelles. La trace d'un mouvement comptable n'attribue pas automatiquement un état ancien à un individu; si une partie/son témoin a été retiré du jeu, le journal agrégé ne fabrique pas une répartition détaillée. Les anciens reçus peuvent contribuer à un mouvement agrégé après activation sans devenir des témoins V4.
- Les `inputs` V3 mêlent apports comptabilisés et certains retours internes; ils ne constituent pas une mesure d'entrées uniquement externes. Le retour des résidus V3 est visible séparément et réduit le compte des exports. Ne pas additionner ces comptes.
- Aucune estimation rétroactive des tissus, aucune attribution des P/K/Mg déjà prélevés aux résidus de compagnes, aucun changement des réserves ou des rendements n'est introduit ici. Les crédits et les rythmes restent ceux du jeu V3.

## Vérification

`npx vitest run src/lib/supabase/kq-mineral-trail-v4.test.ts --maxWorkers=1`

La micro-reproduction SQL emploie les fonctions de conservation V3 existantes et des lignes synthétiques, distincte du parcours moteur de culture. Elle vérifie défaut OFF, ancrage sans mutation, répétition, annulation, débits et retours, exclusion du passé, permissions et détection d'une trace volontairement rompue. Cette recette seule ne prouve pas une activation générale, ni un fonctionnement sur iPhone.

La recette ciblée utilise aussi les fonctions SQL originales de lecture racinaire, transfert de bac et capture/restitution du moteur V3 (extraites sans recalibrage) avec un schéma réduit. Elle teste des écritures réelles et la piste au moyen du RPC de consultation serveur. La frontière « conserver les résidus » est posée par fixture; le parcours complet des routes d'emploi du couvert, du repos et de l'interface reste un test distinct.

Contrôles du 24 décembre (laboratoire local) : 5 tests de fonctionnement PGlite; 6 tests PostgreSQL 17.12 natif, dont deux sessions concurrentes avec validation et annulation de la première; ESLint ciblé sans erreur. Aucune activation hébergée ni publication.
