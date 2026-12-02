# Les produits de l’étagère

Le code du produit relie l’objet, son achat et son stock. Le conditionnement commercial décrit le contenant représenté. Les quantités jouées se comptent dans les charges déjà inscrites au registre. La fiche du fabricant documente la nature du produit. Le moteur du jeu fixe ses cibles, ses effets, ses délais et la quantité engagée.

**Équilibrage du jeu.** L’apport manuel engage une à trois doses, dans la limite de la surface et du stock. La première conserve l’effet historique. Une dose supplémentaire prolonge le suivi de trente minutes. La recette ponctuelle de la centrale suit le volume de la zone sélectionnée et la composition de la cuve. Un lâcher ou un soin de Santé engage une unité sur une case de 1 m² et se suit aux prochains bilans. Le jeu conserve les nouveaux lots d’auxiliaires pendant 48 heures après acquisition. Chaque lot a sa propre échéance. Les anciens stocks dont la date de réception est inconnue conservent leurs droits acquis. [Dosage et registre des apports](../../../supabase/migrations/20261202000100_kq_manual_nutrition_dosage.sql) · [Conservation des lots vivants](../../../supabase/migrations/20261202000200_kq_live_care_shelf_life.sql)

| Produit du registre | Forme et destination dans le jeu | Référence |
|---|---|---|
| NovaMax Grow | Flacon de nutrition liquide monocomposant. Apport racinaire manuel ou solution commune de la centrale. | [Terra Aquatica](https://www.terraaquatica.com/mineral-fertiliser-solutions/novamax-html/) |
| CalMag | Flacon de complément calcium-magnésium. Apport racinaire distinct. | [Biobizz](https://biobizz.com/products/calmag) |
| Thé de lombricompost | Extrait liquide appliqué au sol. Le jeu le réserve au soin racinaire local. | [Comptoir des Jardins](https://www.comptoirdesjardins.fr/produits-de-jardin/the-lombricompost-riche-en-humus-2-l.html) |
| Worm·Humus | Sac de lombricompost. Incorporation au substrat. | [Biobizz](https://biobizz.com/products/worm-humus) |
| Bio·Grow | Engrais organique liquide. Soin racinaire sur trouble nutritionnel compatible. | [Biobizz](https://biobizz.com/products/bio-grow) |
| Alg·A·Mic | Extrait d’algues en flacon. Le jeu utilise la voie foliaire sur stress identifié. | [Biobizz](https://biobizz.com/products/alg-a-mic) |
| CANNA Mono Fer | Correcteur liquide. Apport ciblé selon le diagnostic et l’état salin. | [CANNA](https://www.canna.fr/mono-engrais) |
| Perlite | Sac de granulés. Intervention sur la structure du substrat. | [Plagron](https://plagron.com/en/hobby/products/perlite) |
| Aphidius colemani | Auxiliaire vivant, lâcher ciblé sur pucerons. | [Koppert, Aphipar](https://www.koppert.fr/aphipar/) |
| Phytoseiulus persimilis | Auxiliaire vivant, lâcher ciblé sur tétranyques. | [Koppert, Spidex](https://www.koppert.fr/spidex/) |
| Amblyseius swirskii | Auxiliaire vivant, ciblage des thrips dans la simulation. | [Koppert, Swirski-Mite](https://www.koppert.fr/swirski-mite/) |
| Orius laevigatus | Auxiliaire vivant, lâcher sur un foyer de thrips. | [Koppert, Thripor-L](https://www.koppert.fr/thripor-l/) |
| Chrysoperla carnea | Auxiliaire vivant, lâcher sur pucerons et certains thrips. | [Koppert, Chrysopa](https://www.koppert.fr/chrysopa/) |
| Coccinella septempunctata | Auxiliaire vivant, lâcher sur pucerons. | [INRAE](https://ephytia.inrae.fr/fr/C/20817/Biocontrol-Coccinella-septempunctata) |
| Plaques jaunes et bleues | Comptées séparément. Pose physique, plaques bleues associées aux thrips. | [Triangle Outillage](https://www.triangle-outillage.com/fr/pieges-a-insectes/6167-10-plaques-engluees-jaunes-10x22cm.html) |
| Filet d’ombrage | Protection physique appliquée sur une zone en stress thermique. | [Conditionnement du catalogue](../../../src/lib/kanab-quest-warehouse-retail-supplies.json) |

Le savon noir de l’entrepôt concerne le lavage du sol. Les exemples CANNA Coco A/B, Pre·Mix et Entonem du brief éclairent trois décisions de conception. Les deux concentrés correspondent à une préparation pour coco, le mélange sec s’incorpore au support, et ces nématodes ont leurs propres conditions d’application dans l’eau. Les ajouter à un inventaire demanderait des acquisitions et des compatibilités spécifiques. [CANNA Coco](https://www.canna.fr/canna-coco-a-b) · [Biobizz Pre·Mix](https://biobizz.com/products/pre-mix) · [Koppert Entonem](https://www.koppert.fr/entonem/)

Un symptôme appelle une inspection. Le froid, l’humidité du support et l’état des racines peuvent modifier l’absorption des éléments. Les indicateurs de l’interface correspondent aux événements connus de la simulation. [Diagnostic sous serre, UMass](https://www.umass.edu/agriculture-food-environment/greenhouse-floriculture/greenhouse-updates-april-16-2020)
