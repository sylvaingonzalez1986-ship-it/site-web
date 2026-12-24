# Mon bac · nutrition et vie du sol

Base de travail isolée issue de master 532f1f9. Pour chaque décision de culture, aligner le stock, l’accès et le pronostic du prochain bilan, y compris au retour d’une absence. Les valeurs sont des points de jeu.

## Critères

- À échéance identique, la dose de lombricompost est utilisable une seule fois quel que soit le côté de l’échéance où le semis a eu lieu. Les résidus ne reçoivent aucun crédit minéral fictif. Le bilan ne consomme jamais un apport futur.
- Les quatre éléments partagent le même accès et le même effet des galeries. Conserver les anciens relevés et distinguer l’air du bilan de l’air actuel.
- Relier la croissance des compagnes et les retours du sol au budget minéral. Ne pas activer un déploiement expérimental ni faire payer les anciennes cultures rétroactivement.
- Tester les dosages voisins et annoncer les durées des intrants dans l’unité du calendrier de la culture.
- Anticiper le prochain besoin en gardant visibles l’incertitude et la fin des prélèvements. Rejouer le parcours sur mobile avec des données synthétiques.
- Pas de réinitialisation de partie, pas d’accès supplémentaire à la base, aucune publication dans cette étape.

## Fonctionnement retenu

Les quatre bilans restent les seules écritures de prélèvement du plant principal. Pour un nouveau cycle planifié, chaque bilan estime la part accessible du besoin d’après les relevés intermédiaires d’habitat. Un relevé correspond à 21 600 secondes de référence, soit 1,5 jour de culture. Le dernier instant complète la période s’il tombe entre deux relevés. Le jeu arrondit une seule fois par élément. Avec 6 relevés favorables sur 10 et un besoin de 8 N, les racines ont accès à 5 N au maximum. Un solde inférieur à cette limite compte comme un manque. Une restriction d’accès seule ne crée aucune carence.

Le bilan utilise les ressources arrivées à son échéance et un crédit de compost unique. Il ne reconstitue pas la date d’absorption de chaque point dans l’intervalle. Les cultures déjà en cours conservent leur rythme historique et leurs reçus. Les nouveaux bilans des cultures existantes bénéficient du correctif d’air et de stock. En cas d’historique plus récent que le bilan, aucune galerie future ne procure de bonus.

Sur les bacs déjà inscrits à la réserve commune, les compagnes financent la croissance en points entiers et réutilisent les fractions restantes. L’ordre demeure celui des emplacements puis des identifiants. La restitution d’azote de la litière est plafonnée par le contenu suivi. Rien n’active de force le pilote Mg, ni le partage sur les anciens bacs.

Les nouveaux mélanges lissent le bonus minéral de 0 à 15 L/m² de lombricompost. Au-delà, les caractéristiques physiques continuent de varier. Les durées de paillage suivent le calendrier du serveur. L’écran Besoins distingue le stock actuel, le compost attendu, le besoin et le manque possible. La prévision suppose un accès favorable. Elle exclut les libérations futures incertaines, les apports liquides non distribués et les prélèvements futurs des compagnes. Une matière de surface indique la part libérable avant le prochain bilan, séparée du total.

## Validation avant diffusion

Appliquer les six migrations en ordre croissant sur une base de recette à jour. Elles vérifient les définitions SQL qu’elles remplacent et interrompent la transaction en cas d’écart. Conserver les parties en cours et les paramètres de déploiement. Le fichier kq-living-beds.test.ts rejoue l’ordre historique des migrations puis les six nouveaux lots. Exécuter le fichier entier. Ne jamais utiliser un profil réel pour ce test.

Vérifier sur une nouvelle partie et une reprise les onglets Nutrition, Besoins et Racines, la sortie d’un blocage, un changement de stade hors ligne, l’achat puis le dépôt d’une seule dose et la reprise après récolte. Vérifier également le temps de calcul sur un bac ancien très peuplé et le rendu sur Safari iPhone avant généralisation.

## Résultats de recette

Les deux séries SQL du bac et du repos ont été rejouées sur un cluster PostgreSQL 18.7 local. Les tests de concurrence utilisent des connexions indépendantes et contrôlent le blocage avec pg_blocking_pids. Le premier bilan d’un compost arrivé à échéance laisse un seul débit après validation ou annulation de la première transaction. Sur dix périodes de croissance des compagnes, la seconde connexion ne produit aucun nouveau reçu. Les doubles ouvertures sont testées au niveau du moteur SQL.

Le scénario de rattrapage au repos traite cinq lots de douze périodes, suivis d’une relecture. Le témoin vide, le bac à quatre compagnes puis le bac avec faune ont chacun soixante reçus et un stock valide. Le dernier appel ne produit aucun reçu supplémentaire. Les mesures de temps sont indicatives. Le test compare les reçus datés, la réserve, les fractions restantes et la croissance des plantes après chaque lot avant et après optimisation, avec les mêmes identifiants fictifs.

Dans Nutrition, l’espace disponible détermine le retour à la ligne des noms et les cadrans tiennent compte de la largeur des valeurs. En environnement simulé, tester « Besoins », « Retour », la sélection du potassium et l’apport solide. Une prévision sans manque de potassium ne doit pas recommander un apport ciblé pour cet élément. Le simple fait de consulter ou d’annuler ne doit jamais lancer une commande. Les tests tactiles utilisent les composants du jeu avec une API locale simulée.

## Rattrapage des compagnes au repos · migration 160500

Le règlement traite toujours douze périodes au maximum par appel. Il conserve en mémoire les pas de l’habitat déjà calculés strictement avant le début de la période financée. Le pas à la frontière reste à recalculer, car la litière peut y changer. Chaque période se termine sur une copie de cet historique. Le premier pas entièrement sec reste traité par le moteur de sécheresse existant, qui regroupe les pas secs consécutifs. Le calcul conservé en mémoire s’arrête au dernier pas encore humide.

Cette mémoire existe uniquement pendant l’appel et ne modifie pas le relevé d’habitat du bac. Un changement du relevé de référence l’invalide. Les cultures actives, les intervalles déjà simulés et les appels limités à une seule période conservent leur chemin habituel. La signature historique du projecteur est conservée. La nouvelle fonction interne reste inaccessible aux trois rôles de l’API.

Pour reproduire la comparaison, lancer l’intégralité de kq-living-beds.test.ts en PostgreSQL natif isolé. KQ_TEST_CATCHUP_REPEATS=3 répète trois fois les mesures avant, puis trois fois après. Le contrôle automatique exige la conservation des résultats, sans imposer une durée fixe dépendante de la machine.

## Aide au choix des intrants

La suggestion de départ suit le minéral ciblé. Le comparateur présente un autre dépôt seulement si son devis a la même origine, le même prix et le même temps de travail. Le calcul plafonne chaque élément à son manque prévu. Un excédent de potassium ne couvre aucun besoin de phosphore. L’alternative doit améliorer au moins un manque sans en aggraver aucun. En cas d’égalité, privilégier le plus grand nombre de manques entièrement couverts, puis la durée la plus courte. Le bouton de comparaison change seulement la sélection. Le dépôt passe toujours par le devis puis la confirmation habituels.

La prévision concerne une libération potentielle au prochain bilan. La couche du dessus et l’air sans galeries déterminent sa vitesse du moment. Le taux favorable exige une eau de surface de 42 à moins de 90 et un indice d’air de 30 ou plus. Une mesure absente ou défavorable retient le quart de la vitesse. Les jauges générales continuent de piloter le diagnostic racinaire. Le serveur fixe le crédit réel selon les périodes observées. La durée affichée est un minimum en jours du jeu.

Pour rejouer le choix, simuler un bac de 1 m² avec bonus de décomposition, réserves de matières vides, budget nul et 90 minutes de travail. À 29 jours du bilan, sur surface favorable, prendre un manque de 3 N, 2 P, 3 K et sélectionner N. Les fanes laissent 1 P à couvrir et occupent la surface au moins 36 jours. La collecte de compost couvre ces trois manques et occupe la surface au moins 66 jours. Revenir aux fanes puis annuler sans commande. Contrôler aussi le délai de la prêle, les lectures manquantes, l’air à 29 et à 30, ainsi que l’eau à 90.

Avant la pose d’un paillage, avertir en cas d’air insuffisant ou d’excès d’eau. Préciser qu’un bac au repos montre le dernier relevé. Avant de planter, distinguer le pot autonome du bac. Sans trace de prélèvement des compagnes, garder une formulation conditionnelle. Ne modifier aucun paramètre de déploiement.

## Conservation du mycélium · migration 170500

Lorsqu’une couche a épuisé la matière organique, la décrue de la couche suivante est plafonnée par le mycélium qui y existe. Avec 5 unités organiques et des couches à 8, 0 et 0, on obtient 10, 0 et 0 sans résidu. Avec une unité initialement présente en deuxième couche, on retrouve un résidu. Le test de régression reproduit l’erreur de conservation puis vérifie les deux résultats après migration. La migration protège la définition attendue de kq_bed_feed, sans écrire dans les parties existantes.

## Suivi sur cinq cycles · 23 décembre 2026

Le serveur marque les nouveaux semis intérieurs concernés avec `rootHarvestVersion: 2`. Pour chaque bilan ouvert, une carence confirmée ajoute au plus un demi-point par élément. Le calcul limite le manque à la quantité accessible moins la prise, avec un minimum de zéro, puis divise par la demande. La somme des quatre bilans est arrondie au dixième et plafonnée à quatre points. Les anciennes versions conservent leur barème. La restriction d’accès liée à l’eau et à l’air est déjà prise en compte.

La migration 180000 prolonge temporairement les galeries après une activité de creusement sous paillage humide. Les anciennes galeries ne reçoivent aucun crédit rétroactif. La migration 182000 vérifie les fleurs de compagnes au moment du lâcher d’Orius. Les nouveaux lâchers admissibles peuvent intervenir sur une pression résiduelle en fonction des adultes et de leurs réserves. Les anciens reçus restent inchangés. Voir aussi les notes sur les compagnes et la PBI.

Sur la grille de recette locale, les configurations partagent le premier cycle du même bac de 1 m². Les cycles 2 à 5 reprennent le sol après transfert et rangement, avec six périodes de repos et un apport de lombricompost avant C2 et C4. Les treize surfaces sont croisées avec quatre options de compagnes. Sur le mélange à parts égales de feuilles et de paille, les différentes espèces et les pots portent le nombre total de configurations à 93. Le mélange fractionné reste une surcouche du laboratoire. Les 465 relevés de cycle conservent le bilan des quatre éléments.

Avec trèfle et thym dans le bac et le paillage à parts égales, les prises d’azote sont de 18, 6, 20, 16 puis 4 points. Le magnésium suit 6, 2, 1, 4 puis 0. Le lot cumulé passe de 456,8 à 460,3 g de jeu après graduation. À la fin de C5, 92 configurations n’ont plus de réserve disponible ou lente. Seule la paille sans compagne laisse 3 points de potassium. Les essais de faune et de foyers sont séparés de cette comparaison de poids.
