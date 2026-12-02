# Recette visuelle des saisons du Quartier

## Planche et parcours

L’audit local ouvre le vrai `VillagePrototype` en Chromium SwiftShader avec un compte fictif. La [planche des quatre saisons](preuves/village/saisons.webp) présente le même cadrage à midi, par temps clair, avec le calendrier visuellement masqué et les mouvements réduits. La [comparaison avant/après](preuves/village/avant-apres.webp) reprend les captures du même angle et de la même date. Les [transitions automne/hiver](preuves/village/automne-hiver.webp) et [hiver/printemps](preuves/village/hiver-printemps.webp) montrent quatre dates autour de la bascule de chaque saison.

Le printemps garde des silhouettes moins pleines avec des floraisons ponctuelles. L’été densifie les houppiers et les bordures. Des végétaux persistants restent verts dans l’automne cuivré. En hiver clair, les silhouettes de branches contrastent avec ces persistants. Sur les quatre vues, les entrées, les chemins, la côte, le quai et le phare restent repérables.

Le terrain 3D existant partage les placements et les géométries entre les quatre variantes. Les changements portent sur les formes de houppiers, les branches, les bordures fleuries, les litières de feuilles et les pigments du sol. Le même profil de lumière sert au village, à la mer et au paysage cadré par la baie de la Maison des cartes. Les effets animés décoratifs répondent à la météo et aux préférences de mouvement. La recette couvre les deux états météo représentés, temps clair et pluie.

| Vérification | Preuve |
|---|---|
| Basculements sans remonter le canvas | Comparaison des pixels du village et du rivage à la veille et au lendemain de la bascule, puis aux extrémités d’un intervalle de près d’un mois. La variation entre deux jours adjacents est inférieure à la moitié de la variation longue. |
| Aube, jour, crépuscule et nuit | [Planche de la journée](preuves/village/journee.webp). La mer s’assombrit pendant la nuit. Le clavier permet la sélection de la banque et restaure le focus à la fermeture de son panneau. |
| Pluie estivale | [Sol humide et lumière diffuse avec mouvements réduits](preuves/village/ete-pluie.png) et [vue avec animation](preuves/village/ete-pluie-animee.png). La date et le stade des cultures conservent leurs données. |
| Intérieur ouvert depuis le village | Sélection à la Maison des cartes puis ouverture du vrai rendu intérieur. Le canvas reçoit le même été pluvieux puis hiver clair que la scène extérieure. [Été sous la pluie](preuves/village/interieur-ete-pluie.png) et [hiver clair](preuves/village/interieur-hiver.png). |
| Reprise après absence | Une date serveur du 1er novembre reprend directement en automne, avec l’heure de la fixture. La transition en direct à minuit est aussi vérifiée. [Retour en novembre](preuves/village/retour-novembre.png) |
| Mobile, portrait et paysage | [320 × 680 px](preuves/village/nuit-320.png) et [844 × 390 px](preuves/village/nuit-844.png), ciblage tactile émulé. Le calendrier, le bouton d’équipe et les commandes de caméra gardent leurs zones respectives. Les réglages ouverts tiennent dans l’écran et restent lisibles. |
| Sélection et raccordement d’une zone | Le parcours Piloter sélectionne une culture à 320 px, vérifie la pose, l’aperçu et le raccordement. Au cycle réel, la cuve passe de 60 à 54 L. Cette recette exécute les règles d’irrigation dans PGlite. [Rapport irrigation](preuves/irrigation/rapport-apres.json) |
| Persistance et décor | L’audit calendrier journalise les tentatives de mutation vers les API de jeu. Aucun appel de mutation n’est émis lors des changements de date, de météo ou des entrées en intérieur. |

`node scripts/audit-village-3d.mjs --calendar` reproduit le [rapport chiffré](preuves/village/rapport.json). Pour l’irrigation, `node scripts/audit-warehouse-pilotage.mjs --irrigation` utilise le même parcours que la recette précédente.

## Coût graphique observé

Mesure sur 12 images rendues de nuit à 844 × 390 px, en Chrome 158 avec SwiftShader, interaction tactile émulée, DPR 1 et animations actives. La référence historique vient du même audit mobile avec les anciennes dates de référence. Les durées de soumission sont des observations côté CPU. Les compteurs de géométries et textures indiquent le nombre d’objets déclarés par le renderer.

| Mesure | Référence historique | Version livrée |
|---|---:|---:|
| Appels de rendu | 239 | 219 |
| Triangles | 479 207 | 511 825 |
| Intervalle entre images, médiane / p95 | 33,45 / 50,1 ms | 33,3 / 33,9 ms |
| Soumission CPU, médiane / p95 | 12,8 / 16,6 ms | 3,55 / 12,0 ms |
| Géométries / textures | — | 204 / 9 |

Les différences moyennes de couleur par canal entre jours adjacents puis sur l’intervalle long valent 0,34 et 5,43 pour le passage automne/hiver, puis 0,43 et 6,77 pour hiver/printemps. Le passage du temps clair à la pluie au même jour donne une différence moyenne de 15,03 dans la même zone d’image.

### Chargement et mémoire des géométries

Deux passages successifs avec ordre inversé, midi d’été clair en 1280 × 800 px, DPR 1 et mouvements réduits. Chrome SwiftShader s’ouvre dans un contexte vierge avec le cache HTTP désactivé. Les deux versions utilisent la même fixture Vite. La version antérieure charge depuis `git show` les cinq modules de décor et de rendu de `HEAD` au moment de la mesure (`a64f196f`). Les délais comprennent le chargement du développeur local jusqu’au moment où le canvas annonce qu’il est prêt.

| Mesure | Avant | Après |
|---|---:|---:|
| Navigation → canvas prêt, premier passage | 5,836 s | 5,698 s |
| Navigation → canvas prêt, ordre inversé | 5,086 s | 3,447 s |
| Géométries uniques dans la scène | 283 | 283 |
| Octets des buffers uniques des attributs, morphs et indices | 54 966 476 | 54 448 076 |
| Octets des morphs existants dans ces buffers | 44 736 | 44 736 |
| Octets du cache CPU des positions saisonnières | 0 | 2 011 248 |
| Total des buffers géométriques et du cache saisonnier, en octets | 54 966 476 | 56 459 324 |

Le canvas devient prêt plus tôt dans les deux passages optimisés. Ces délais varient avec les transformations de la fixture Vite locale. Le chargement de production reste à mesurer. La déformation des houppiers réutilise le buffer de positions au changement de jour. Le cache CPU de 1,92 Mio est une copie des positions d’origine sur six groupes de géométries. Une fois ce cache inclus, les buffers mesurés occupent 1,42 Mio de plus hors GPU (+2,7 %). La mesure couvre les tableaux binaires et exclut la mémoire GPU et le poids des objets JavaScript, dont les centres des amas.

`node scripts/audit-village-3d.mjs --calendar-cost --baseline` puis `node scripts/audit-village-3d.mjs --calendar-cost` donnent les rapports [avant](preuves/village/cout-avant.json) et [après](preuves/village/cout-apres.json). Les deux mesures dans l’ordre inverse figurent dans les rapports [après puis avant](preuves/village-cout-reprise/cout-apres.json) et [avant mesuré en second](preuves/village-cout-reprise/cout-avant.json).

## Références de direction artistique

Les floraisons ponctuelles et les éléments saisonniers au sol ont inspiré le contraste de silhouettes et de bordures. [Nintendo, avril](https://play.nintendo.com/media/videos/animal-crossing-new-horizons-exploring-april/) et [Nintendo, automne](https://play.nintendo.com/news-tips/news/animal-crossing-new-horizons-halloween-update/)

La variation coordonnée du décor sur plusieurs couches guide les terrains, massifs et arbres. [GIANTS Software](https://www.farming-simulator.com/newsArticle.php?country=gb&lang=en&news_id=245)

La continuité d’ambiance entre carte et lieux accessibles guide le passage en intérieur. [ConcernedApe](https://www.stardewvalley.net/stardew-valley-1-6-update-full-changelog/)
