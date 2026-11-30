# Reprendre les 1 000 questions

La base active avant ce lot est la révision `2026-11-19.hemp1000.21707ee3fee6`. Le nom historique du répertoire `quiz-2000` désigne sa chaîne éditoriale. Les 782 entrées ajoutées et les 218 révisions correspondent ensemble à 1 000 IDs actifs. Le [précédent audit](../../quiz-audit-2026-11-19/progress.json) avait déjà relu les 1 000 entrées et en avait corrigé 570, dont 385 sur le contenu.

### Ce que montre l’inventaire du 26 novembre

Le relevé intégral de la banque servie compte 60 articles de rattachement et 658 références distinctes. Les quotas de tirage sont 800 questions sur le cannabis actif, 100 sur l’alimentation et 100 sur les matériaux. Les niveaux comptent 210, 470, 306 et 14 questions. La difficulté représente une estimation éditoriale. Aucune statistique personnelle de joueurs n’a été consultée.

Les trois articles les plus souvent liés sont `ref-histoire-culture` (169), `ref-noms-lignees` (123) et `ref-thc` (85). Une correction peut mener à un article très vaste. Pour les prochains lots, vérifier que le paragraphe nécessaire se retrouve à partir de la correction. Le rayon sol et racines a zéro question compétitive. La pratique libre lui donne sa place sans modifier les quotas.

267 réponses correctes sont seules les plus longues de leur QCM. Dans 27 items, elles dépassent d’au moins 35 % le distracteur le plus long (comparaison des longueurs des chaînes). C’est un signal à relire. Dans un trio de bande dessinée dont le nom officiel comporte cinq mots, raccourcir le nom ferait perdre de la précision. « Dans l’essai de » revient 16 fois en début d’énoncé et « Dans l’étude de » 11 fois. Conserver l’attribution quand elle délimite la conclusion. La varier lorsque le geste ou l’observation peut ouvrir la question.

### Premier lot repris dans la banque

`npm run check:quiz` régénère `output/quiz-2000/inventaire-narratif.json` avec une ligne par ID actif, sa révision de banque, son niveau, son article et les signaux de longueur. Le champ `revisedInThisBatch` distingue les douze textes repris des 988 autres. La version intégrée est `2026-11-26.hemp1000.48fb321b3643`. Les deux empreintes du [reçu indépendant](tournoi-revision.json) couvrent les banques complètes avant et après les retouches.

Les [douze retouches](tournoi-textes.json) couvrent le teillage, les toiles de Locronan et de Noyal-sur-Vilaine, le mot canevas et la corderie de Charlestown. Elles suivent un même champ documentaire pour comparer sérieusement les réponses proches. Les douze identifiants, les quatre options de chaque item, l’index correct, le niveau, le thème et le barème sont conservés. Les textes sont servis après régénération du catalogue. Le code de la banque compétitive reste côté serveur.

- **hemp-hc-009, 024, 038, 039, 040.** Comparer le geste, l’outil, les fibres courtes et le résidu ligneux. Le mot « bourre » désigne ici un usage. [Inventaire régional, techniques de séchage et de teillage](https://patrimoine.bzh/gertrude-diffusion/dossier/IA29010103).
- **hemp-hc-021 et 022.** La carte rattache les Olonnes et les Noyales à leurs lieux respectifs. La fourniture à la Marine royale sous Louis XV est documentée dans le passage sur l’association de Noyal de la fiche nationale, ajoutée à la correction de 022. [Inventaire régional](https://patrimoine.bzh/gertrude-diffusion/dossier/IA29005674) et [inventaire national des savoir-faire textiles](https://www.interchanvre.org/documents/5.actu_presse/newsletters/10/Les_savoir-faire_du_chanvre_textile.pdf).
- **hemp-hc-023.** La partie étymologique justifie l’origine du mot et les sens textiles montrent la diversité des supports. [TLFi, canevas](https://www.cnrtl.fr/definition/canevas).
- **hemp-hc-032, 033, 055.** La chronologie après 1955, les sens de torsion et le bâtiment de goudronnage sont trois faits distincts décrits par le gestionnaire du site. [National Park Service, Ropewalk](https://www.nps.gov/places/ropewalk-cny.htm).
- **hemp-profiles-teillage.** Le texte situe les fibres autour de la partie boisée et décrit le défibrage. [Fiche nationale, savoir-faire du chanvre textile](https://www.interchanvre.org/documents/5.actu_presse/newsletters/10/Les_savoir-faire_du_chanvre_textile.pdf).

**Avant et après.** « Que sépare le teillage du chanvre ? » devient « À la sortie du teillage du chanvre, deux matières issues de la tige sont recueillies à part. Lesquelles ? ». Le corrigé permet de situer chacune dans la tige. Pour `hemp-hc-039`, l’énoncé de départ demandait le nom de l’outil qui cassait la partie ligneuse. Le nouvel énoncé fait reconnaître le chevalet et le mouvement qui casse le bois.

**Prochain lot borné.** Les 988 autres items gardent leur texte de cette version. Rouvrir d’abord les questions d’interprétation dont la longueur des choix donne un indice éventuel, notamment `hemp-q2-a01-charlotte-angel-pedigree`, `hemp-q2-a01-auto-angel-parent-aromes`, `hemp-q2-rm02-shiv-solubles-delay-binder` et `hemp-evidence-cbd-thc-isomeres`. Comparer les distracteurs avec le texte source et le temps de lecture. Toute retouche doit justifier un bénéfice précis. Un éventuel rééquilibrage des niveaux ou des quotas relève d’une décision de gameplay distincte.
