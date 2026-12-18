# Structure, lumière et inflorescences — sources et transposition

Consultation : 18 décembre 2026. Le code est une simulation de jeu ; aucune valeur ci-dessous ne constitue une calibration agricole. Les paramètres du moteur sont consignés dans le bilan technique, séparément des résultats de recherche.

## Sources primaires consultées

| Source | Observation retenue et limite | Décision pour le jeu |
| --- | --- | --- |
| Spitzer-Rimon et al., 2019, *Architecture and Florogenesis in Female Cannabis sativa Plants*, [article](https://www.frontiersin.org/journals/plant-science/articles/10.3389/fpls.2019.00350/full), DOI 10.3389/fpls.2019.00350. Figures 4 et 5 inspectées. | Des unités répétées portent feuilles, bractées, fleurs et axes axillaires. Les inflorescences sont constituées de ramifications condensées. Des fleurs solitaires et le changement d'architecture de l'inflorescence ne représentent pas un même événement. Les génotypes étudiés diffèrent. | Identifier les nœuds, bourgeons et descendants. Séparer croissance, mise en fleur et grossissement. Dessiner des groupes irréguliers de bractées, avec stigmates fins et feuilles réduites, sur un support existant. Ne pas imposer une fleur à toute axille. |
| Mason et al., 2014, *Sugar demand, not auxin, is the initial regulator of apical dominance*, [article](https://www.pnas.org/doi/10.1073/pnas.1322045111), DOI 10.1073/pnas.1322045111. | Les expériences sur le pois relient la reprise des bourgeons après décapitation à la disponibilité des sucres issus des feuilles. Retirer les feuilles matures peut empêcher cette reprise. Ce résultat n'est pas une vitesse de croissance mesurée pour le chanvre. | Réserve commune de capacité foliaire ; réveil et pousse coûtent des ressources. La taille n'offre pas automatiquement deux rameaux gratuits. Les paramètres hormonaux ne sont pas simulés quantitativement. |
| Danziger et Bernstein, 2021, *Shape Matters: Plant Architecture Affects Chemical Uniformity in Large-Size Medical Cannabis Plants*, [article](https://www.mdpi.com/2223-7747/10/9/1834), DOI 10.3390/plants10091834. | L'étude relie architecture, pénétration lumineuse et différences entre positions dans la plante. Ses traitements ne démontrent pas un gain universel de qualité ou de concentration. | Mesurer séparément développement floral et homogénéité des sites. Aucun raccourci « plus de soleil = plus de CBD/terpènes » ni bonus universel d'effeuillage. |
| Rodriguez-Morrison et al., 2021, *Cannabis Yield, Potency, and Leaf Photosynthesis Respond Differently to Increasing Light Levels in an Indoor Environment*, [article](https://www.frontiersin.org/journals/plant-science/articles/10.3389/fpls.2021.646020/full), DOI 10.3389/fpls.2021.646020. | La réponse d'une feuille et la réponse productive de la plante entière ne se confondent pas, dans l'essai sur Stillwater à dominante CBD. | Captation foliaire et exposition des sites sont deux calculs. Les indices graphiques ne sont pas une mesure de PPFD, de carbone ou de cannabinoïdes. Voir aussi le dossier lumière précédent. |

## Vidéos trouvées

Les métadonnées et descriptions publiques suivantes ont été consultées. Les flux YouTube n'ont pas pu être lus dans l'outil de recherche : **aucun visionnage intégral ni repère temporel n'est revendiqué**. Leur rôle est pédagogique ; les règles s'appuient sur les articles primaires et leurs photographies inspectées.

1. **DeBacco University — Cannabis Female Flower Anatomy** (4 mars 2019), [vidéo](https://www.youtube.com/watch?v=2LivQxSdLRU). Repérage visuel des organes floraux. La terminologie populaire « calyx/pistil » doit être confrontée aux distinctions bractées/stigmates de la source botanique.
2. **DeBacco University — Plant Architecture Effects on Chemical Uniformity**, [vidéo](https://www.youtube.com/watch?v=dWrfNiPOhmo). Présentation du travail de Danziger et Bernstein sur architecture et distribution dans la plante. Ne pas transformer la présentation en coefficient de jeu ni en promesse de qualité.
3. **Mason et al. — Movie S1**, [MP4 supplémentaire de l'article PNAS](https://www.pnas.org/doi/suppl/10.1073/pnas.1322045111/suppl_file/sm01.mp4). L'article décrit un suivi temporel du développement de bourgeons chez le pois. Le serveur du média renvoie 403 dans cet environnement ; la copie publique Europe PMC a renvoyé 503. Le mouvement n'a donc pas été inspecté. La description est attribuée à l'article, sans prétendre transposer les délais au chanvre.

## ImageGen : référence artistique produite

[rameaux-inflorescences-imagegen-2026-12-18.png](plante-botanique/references/rameaux-inflorescences-imagegen-2026-12-18.png) a été générée avec l'outil ImageGen intégré, puis inspectée. Le [prompt intégral](plante-botanique/references/imagegen-prompt.txt) est conservé. Aucune photo scientifique n'a été copiée dans le visuel.

La planche guide la palette, les silhouettes, la continuité d'une branche courbe, les départs axillaires et l'aspect des bractées/stigmates. Elle reste une **interprétation artistique** : certains détails sont agrandis pour la lisibilité et la géométrie n'est pas une preuve botanique. Le moteur valide les attaches et les transitions. Les photographies scientifiques consultées restent des références distinctes.

Le PNG de référence appartient à la documentation. Il n'est ni importé dans le jeu, ni téléchargé pour dessiner une fleur. Le rendu utilise le code procédural partagé et les ressources graphiques existantes.

## Conventions assumées

L'exposition est un champ 2D et un échantillonnage d'ombres, non une simulation spectrale ou un calcul radiatif 3D. Une capacité foliaire commune représente l'approvisionnement sans simuler tous les stocks de sucres ni la respiration nocturne. La phase de la culture dirige la mise en fleur ; la lumière locale dirige son développement sans créer un organe hors de la structure. Les blessures et les conséquences de production sont des réglages de jeu, à évaluer avec témoins et tests de conservation.

L'eau, les minéraux, les incidents et le matériel conservent leurs mécanismes autoritaires existants. Leur effet ne doit pas être ajouté deux fois par le nouveau calcul. Le détail de cette articulation et ses limites figure dans le bilan de livraison.
