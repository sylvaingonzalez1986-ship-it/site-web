# Formation de QuizzShow

## Point de départ

Au 26 novembre 2026, le catalogue joué comptait **52 articles et 137 fiches**, dont 28 fiches terpènes, répartis en neuf rayons. Les 168 leçons de l’ancien index sont archivées. Le lecteur actuel ouvre les articles directement par ID et conserve les redirections historiques. Avec les trois leçons, le catalogue passe à **55 articles et 137 fiches**.

La banque compétitive comptait **1 000 QCM**, soit 800 `active`, 100 `food` et 100 `materials`. Le tirage est partagé par le serveur et conserve les questions dans le plan de la partie. Le quiz solo historique renvoie vers le tournoi avec un statut 410. Le tournoi exige une session et n’autorise pas le titulaire du fauteuil à rejoindre le défi en tant que challenger. Le titre de la semaine est réglé à la clôture du dimanche, heure de Paris, sur le score de finale. La finale est jouée sur trois questions expertes, avec 100 points par bonne réponse et jusqu’à 50 de rapidité par question. Le titulaire peut accéder à l’encyclopédie.

| Thème de la banque | QCM compétitifs avant le lot | Facile | Intermédiaire | Difficile | Expert |
| --- | ---: | ---: | ---: | ---: | ---: |
| La plante | 56 | 1 | 1 | 1 | 0 |
| Variétés et génétique | 100 | 0 | 1 | 1 | 1 |
| Arômes et terpènes | 78 | 1 | 1 | 1 | 0 |
| Cannabinoïdes | 180 | 1 | 0 | 1 | 1 |
| Sol et racines | 0 | 0 | 1 | 1 | 1 |
| Santé du chanvre | 11 | 0 | 1 | 2 | 0 |
| Fibres et matériaux | 84 | 1 | 1 | 1 | 0 |
| Culture et prévention | 184 | 0 | 1 | 1 | 1 |
| Graines et alimentation | 91 | 1 | 1 | 0 | 1 |
| Histoire et anecdotes | 216 | 1 | 1 | 0 | 1 |
| Total du lot d’entraînement | 1 000 | 6 | 9 | 9 | 6 |

La répartition initiale par niveau était de 210, 470, 306 et 14. Le nouveau lot compte trois QCM par thème et dix par leçon. Les quatre dernières colonnes de la matrice décrivent le nouveau lot. Il est jouable en entraînement libre dans l’encyclopédie et sans calcul de score. Ses réponses et explications sont des données pédagogiques du client. Le tournoi conserve ses données privées, ses résultats et son filtre éditorial de publication. Les opérations demandées sont de repérer (5), distinguer (6), comparer (5), interpréter (9) et choisir une preuve (5).

## Trois leçons

| Leçon | Ce que le lecteur saura faire sur un exemple neuf | Section principale | Module et passage |
| --- | --- | --- | --- |
| Du chanvre au cordage | Situer les deux fractions d’une tige et écrire une légende qui sépare l’objet conservé de l’histoire de sa collecte. | `coupe-de-la-tige` | `history/formation-fibres-cordage` |
| Lire une odeur | Dire ce qu’un carnet d’odeurs mesure et choisir le document qui répond à une question sur un lot. | `du-mot-a-la-mesure` | `molecules/formation-lire-une-odeur` |
| Lire une observation botanique | Séparer le comptage d’une feuille, son contexte et ce que permet l’identification du spécimen. | `reperer-la-feuille` | `plant/formation-observer-une-feuille` |

Lien de lecture `/arene/placard?view=school&section=learn&module={module}&passage={passage}`. Pour une section, ajouter `#cannabis-{passage}-{section}`. Pour l’entraînement, ajouter `#cannabis-{passage}-practice`. La page d’accueil de l’encyclopédie, les rayons et la recherche permettent aussi d’ouvrir les leçons. Lors d’une ouverture depuis un fil, `discussion={id}` conserve l’action de retour. La première vérification de réponse est un geste distinct de l’ouverture du lien. Le signal d’une tentative contient l’ID de leçon pour rattacher correctement le retour narratif au fil.

Les [30 entrées d’entraînement](../../../src/lib/kanab-quest-formation-practice.ts) portent chacune un ID stable, un thème, un niveau, une notion, une opération, l’ancre cible, quatre choix et la correction du piège. Les [leçons et références](../../../src/lib/kanab-quest-formation.ts) contiennent chaque passage consulté, le niveau d’accès et sa limite. Les exercices à plusieurs indices distinguent une observation locale, une comparaison corrigée et une conclusion transférable. Par exemple, résoudre le conflit de la notice AAA2086 mobilise deux documents de provenance et une formulation prudente. Lire les millimètres cubes de l’akène mobilise la grandeur et le périmètre du résultat, sans déduire une teneur.

## Registre factuel du lot

Sources primaires consultées le 26 novembre 2026. Pour les notices de musée et d’herbier, la consultation porte sur la notice et les métadonnées accessibles.

| Document | Ce qui soutient la leçon | Limite explicitée |
| --- | --- | --- |
| [Amarasinghe et al., 2022](https://pmc.ncbi.nlm.nih.gov/articles/PMC9043397/) | Méthodes et résultats anatomiques, faisceaux périphériques et variabilité entre positions de coupe. Traction, quantité et clarté au tableau 3. | Collection de génotypes et positions définies. |
| [RMG, AAA2086](https://www.rmg.co.uk/collections/objects/rmgc-object-2085) | Objet de chanvre catalogué, trois torons, don de 1892 et piste McClintock incertaine. | Aucune origine de production ni attribution certaine de la collecte. |
| [National Park Service, Charlestown](https://home.nps.gov/articles/000/cny-ropemaking.htm) | Documentation de l’atelier et des torsions opposées qui assemblent les fils puis les torons. | Aucune attribution du fragment AAA2086 à cet atelier. |
| [RMG, P63383CT](https://www.rmg.co.uk/collections/objects/rmgc-object-1176008) | Notice de la photographie d’octobre 1965, câble d’amarrage et champ matériau du support. | Scène locale, sans généralisation à d’autres cordages. |
| [Amaducci et al., 2008](https://www.votehemp.com/wp-content/uploads/2018/09/Characterisation_of_hemp_Cannabis_sativa_roots_under_different_growing_conditions.pdf) | Introduction et résultats autour de la figure 3, unité et profil en profondeur. | Profondeurs observées dans deux campagnes en Italie du Nord. |
| [Isaacson et al., 2025](https://pmc.ncbi.nlm.nih.gov/articles/PMC12539713/) | Méthodes sensorielles, lexique de référence et discussion du d-limonène et du chevauchement des profils. | Comparaisons dans un panel et un ensemble d’échantillons donnés. |
| [Oswald et al., 2021](https://pmc.ncbi.nlm.nih.gov/articles/PMC8638000/) | Résultats chromatographiques sur les composés soufrés associés aux arômes. | Présence et associations établies sur les échantillons analysés. |
| [Gilbert et DiVerdi, 2018](https://journals.plos.org/plosone/article?id=10.1371/journal.pone.0192247) | Discordance entre puissance perçue à l’odeur et THC mesuré. Les deux portions G13 partagent une seule analyse de THC. | Résultat propre à l’expérience et à ses échantillons. |
| [Punja et al., 2023](https://pmc.ncbi.nlm.nih.gov/articles/PMC10294073/) | Introduction et résultats, différence entre un décompte total et l’identification d’espèces. | Le comptage dépend de la méthode. |
| [Hesami, Pepe et Jones, 2023](https://www.mdpi.com/2223-7747/12/20/3646) | Section 2.1 et figures 1–2, variation de nombre et de dimensions des folioles selon la position. | Série d’observation d’un cultivar dans les conditions de l’étude. |
| [Balant et al., 2024](https://doi.org/10.1111/nph.19817) | Méthodes de numérisation, exclusions et interprétation du modèle de forme. | La validation dépend du type de feuille et des données étudiées. |
| [Kew, K001039632](https://records.data.kew.org/occurrences/96cb63ef-e4e5-4397-9288-ed6991fb2ce0?lang=en-US) | Numéro et détermination de l’exemplaire conservé en herbier. | Le nom et le numéro ne donnent ni cultivar commercial ni profil chimique. |
| [Gargiulo, Marsala et Mele, 2026](https://www.mdpi.com/2304-8158/15/13/2287) | Sections 3.1–3.2, volumes des parties d’un akène et densité de poils selon la face. | La figure 3 décrit un seul akène d’exemple. Les volumes ne sont ni une masse ni une composition. |

## Vérification

37 tests ciblés couvrent le catalogue, les redirections historiques, l’intégrité de la banque compétitive, le tirage et les questions d’entraînement. Le contrôle de la nouvelle matrice vérifie l’unicité des IDs et des énoncés, les quatre choix, la concision, les dix thèmes et les liens entre les corrections et les sources des sections. La comparaison des énoncés normalisés avec la banque compétitive ne relève aucun doublon textuel. Les essais écrits par l’auteur établissent la cohérence technique du lot. La validation éditoriale distincte reste au registre de coordination.

Chromium sur Windows avec profil fictif en mémoire. Six ouvertures directes des trois entraînements à 320 × 740 et 1360 × 900. Le clavier permet de sélectionner, valider, suivre le lien de correction et passer à la question suivante. Le focus atteint la section ciblée et aucune largeur de questionnaire ne déborde. Une série de dix questions va jusqu’au récapitulatif et se réinitialise avec « Recommencer ». Rapport local `output/formation/chromium.json` et captures `output/formation/*-320.png` et `output/formation/*-1360.png`. Le format de 320 px est une émulation.
