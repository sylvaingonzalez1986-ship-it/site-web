# Profils de culture et rendez-vous

## Identités et données

Le choix reste fondé sur les 52 fiches `HH2026-001` à `HH2026-052` de `KQ_BUDDIES`. Le catalogue définit les noms, raretés et avantages de départ. Le résolveur `buddie-artwork.ts` fournit les portraits WebP existants. Les données de collection et de rotation déterminent l’accès au choix. `KqBuddieCarousel` et `KqBuddieVarietyPopover` continuent d’afficher ces informations. Les notices de `buddie-varieties` documentent les noms, histoires et lignées avec leur propre niveau de preuve.

La configuration de `kanab-quest-buddie-cultivation.ts` associe à chaque code ses propriétés de production et de développement. Le format v1 conserve le rendement, les cibles de composition, les arômes et la rareté des anciens lots. Le développement v2 reprend ces valeurs et associe un cycle et des seuils d’irrigation simulés. Les trois profils génériques couvrent le catalogue, y compris les identités dont seul le nom commercial est connu. Les valeurs sont des hypothèses de jeu documentées ici. Toute nouvelle calibration doit employer une autre version.

La fiche affiche le potentiel d’une fleur sèche en g/m² dans le même intérieur de référence et estime les grammes secs dans une zone opérationnelle à partir du devis existant. L’unité reste la même dans les deux cas. Le facteur du Buddie est appliqué une fois au résultat du lot. Les opérations de séchage et de mise en stock utilisent ensuite le lot réel et les capacités du jeu.

[Consulter l’export des 52 fiches Buddies](profils-buddies.csv). Le fichier présente les valeurs de référence en intérieur éclairé, les cinq fenêtres avec leur borne de fermeture exclue et leur durée réelle, et les seuils de vigilance. Les règles extérieures et les hypothèses figurent [dans la configuration v2 ci-dessous](#configuration-v2). La colonne Portrait indique le chemin public utilisé par le jeu. Exécuter `node scripts/export-kq-cultivation-profiles.mjs` depuis le dépôt pour actualiser l’export et vérifier les identités et portraits.

## Configuration v2

Les jours ci-dessous sont des âges de lot. Le décalage d’identité de −2 à +2 jours est intégré aux périodes de transition. Il s’agit d’une variation de jeu indépendante de la rareté.

| Profil de jeu | Installation | Croissance | Transition intérieure contrôlée | Transition saisonnière | Maturation après transition | Récolte après transition | Récolte en intérieur en temps de jeu puis réel | Déficit / excès au bilan |
|---|---:|---:|---:|---|---:|---:|---|---|
| Quantité | J+8 | J+24 | J+53 à J+57 | Âge minimal J+37 à J+41, à compter du 16 au 20 août selon l’identité | 33 j | 59 j | J+112 à J+116, soit 448 à 464 h | ≤ 42 % / ≥ 93 % |
| Équilibre | J+7 | J+21 | J+42 à J+46 | Âge minimal J+32 à J+36, à compter du 6 au 10 août selon l’identité | 29 j | 50 j | J+92 à J+96, soit 368 à 384 h | ≤ 30 % / ≥ 93 % |
| Expression | J+6 | J+18 | J+32 à J+36 | Même âge, indépendant de la saison | 24 j | 44 j | J+76 à J+80, soit 304 à 320 h | ≤ 35 % / ≥ 85 % |

L’installation laisse quelques jours de reprise, puis la croissance ouvre une période plus longue avant la transition. La maturation ouvre un rendez-vous entre le début floral et la récolte, à temps pour anticiper les opérations. Les écarts sont calibrés pour ces décisions de jeu. Pour les profils photopériodiques en extérieur ou sous serre sans éclairage contrôlé, l’âge minimal doit coïncider avec la fenêtre simulée qui se termine à l’entrée d’octobre. Un lot qui manque cette fenêtre attend la suivante. Le modèle de calendrier n’ajoute ni température par serre ni météo. Le parcours de mise en culture disponible dans l’entrepôt concerne des zones intérieures éclairées.

Les niveaux d’eau sont les pourcentages calculés par le réseau de jeu. Chaque bilan en déficit ou en excès ajoute la perte hydrique existante d’un point, plafonnée à cinq points par lot. Le rendement reste sensible à la régularité des interventions et aux moyens d’irrigation sans multiplier la même protection. Le seuil du profil ne modifie ni la consommation d’un cycle d’irrigation ni la contenance du matériel.

| Rendez-vous | Ouverture calculée | Fermeture à compter de l’ouverture | Enjeu porté par les situations et cartes existantes |
|---|---|---|---|
| Installation | Fin de la reprise | 6 j simulés, 24 h réelles | Préparation et vigueur initiale |
| Croissance | Jalon végétatif | 7 j simulés, 28 h réelles | Régularité des soins et espace |
| Transition florale | Âge ou fenêtre saisonnière selon le profil | 6 j simulés, 24 h réelles | Adaptation de conduite quand le lot entre en floraison |
| Maturation | Développement floral avancé | 8 j simulés, 32 h réelles | État du lot et préparation de la récolte |
| Récolte | Maturité des fleurs | 10 j simulés, 40 h réelles | Organisation de la coupe et orientation vers le séchage |

Les ouvertures et fermetures sont les bornes du moteur. La date de récolte annoncée par la fiche est l’ouverture de sa fenêtre. Les soins modifient le potentiel du lot et les conséquences de la conduite. Les jalons du profil restent datés à partir du semis et du mode.

## Vérification d’équilibre

À 6 m² dans une zone intérieure de référence à 250 g secs/m² avant facteur Buddie, les codes 001, 002 et 003 donnent respectivement environ 1 500, 1 372 et 1 254 g secs par lot. La surface est occupée au minimum 114, 96 et 77 jours simulés. Sur 365 jours, en comptant uniquement des cycles entiers et un enchaînement idéal de la même zone, les potentiels théoriques sont environ 4 500, 4 115 et 5 016 g secs. Ces projections supposent des soins idéaux et la capacité de traiter la récolte. Chaque nouveau cycle mobilise une préparation et une capacité de séchage. Le profil de quantité concentre davantage de produit en une opération et réagit déjà au déficit à 39 % d’eau. Le profil rapide demande de surveiller l’excès dès 85 %. Le profil équilibré tolère les deux écarts avec un rendement intermédiaire.

Les tests Vitest comparent les 52 identités et leurs valeurs v1 et v2, les fenêtres de rendez-vous, deux semis convergeant vers la même période de floraison, les modes saisonniers et contrôlés, des potentiels à surface comparable et la réponse réelle du bilan aux mêmes niveaux d’eau.

## Sources de cadrage biologique

- L’échelle BBCH distingue notamment la levée, la croissance végétative, l’apparition des inflorescences et la floraison. Les cinq rendez-vous sont le découpage du jeu. [Mishchenko et al., 2017](https://www.lmaleidykla.lt/ojs/index.php/zemesukiomokslai/article/view/3496)
- La variabilité génétique de la réponse à la durée du jour et les profils autoflorissants motivent les deux règles de transition. Les dates, seuils et âges utilisés sont des paramètres de simulation. [Cornell Hemp](https://hemp.cals.cornell.edu/resources/reports-factsheets/2022-cornell-hemp-field-day-handouts/flowering-time-in-hemp/) et [Terres Inovia](https://www.terresinovia.fr/fr/informations-techniques/chanvre/les-varietes-du-chanvre)
- Les plages de 70 à 90 jours et de 120 à 140 jours concernent les types autoflorissants et de pleine saison de chanvre à fleurs de plein champ décrits dans le contexte de l’Oregon. Elles cadrent l’échelle des ordres de grandeur du jeu et fournissent une comparaison contextualisée. [Oregon State University Extension](https://extension.oregonstate.edu/catalog/em-9571-optimum-irrigation-cbd-type-hemp-plants-field)
- Les fleurs, les fibres et les graines sont des finalités de production distinctes. Les lots simulés ont pour produit la fleur et leur maturation ne dépend pas d’une maturation de graines. [Penn State Extension](https://extension.psu.edu/industrial-hemp-production)
- Le séchage et le stockage appartiennent à l’après-récolte. Les durées et capacités d’entrepôt restent des paramètres du jeu. [Oregon State University Extension](https://extension.oregonstate.edu/catalog/post-harvest-processing-hemp-flowers)
