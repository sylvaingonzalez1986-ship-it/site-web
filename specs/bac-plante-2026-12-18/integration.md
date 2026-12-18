# Intégration du bac et de la conduite de la plante

Ce document décrit les interactions demandées pour le jeu. Le [périmètre du correctif graphique](README.md) distingue les changements livrés des évolutions à raccorder. Les scénarios ci-dessous sont des critères de validation du système complet. Les valeurs d’essai servent à équilibrer le jeu.

## 1. Parcours cible

Depuis la coupe du bac, suivre le même bourgeon avant et après le déplacement d’une branche. Le disque jaune réagit au geste. Si l’éclairage reste suffisant et que le bilan du bac le permet, le bourgeon forme un rameau puis une inflorescence au fil des relevés. Un excès de taille doit ralentir la croissance et pouvoir réduire le rendement.

Comparer la branche à l’état actuel du jeu. Conserver les changements récents, vérifier les migrations déjà présentes et éviter une nouvelle application du correctif. Pour le style, utiliser le [bac et les commandes Estran](references/Bac-et-Plante.webp). Pour les étapes du geste et les proportions, voir [le palissage](references/Palissage.webp) et [la floraison](references/Floraison.webp).

## 2. Un seul état partagé du sol à la fleur

Cartographie le trajet d’une action depuis la coupe du bac jusqu’au reçu de récolte. Retrouve les équivalents actuels de ces fichiers si le dépôt a bougé.

| Responsabilité | Points d’entrée à vérifier |
| --- | --- |
| Cycle, mesures racinaires et pertes | `src/lib/kanab-quest-culture-cycle.ts`, `kq-root-nitrogen.ts`, `kq-bed-nutrient-dial.ts`, `kq-bed-root-diagnosis.ts`, `kq-nutrition-harvest.ts` |
| Croissance, ombres et ramifications | `src/components/placard/kq-four-study.ts`, `kq-bed-cut-graph.ts`, `kq-bed-training.ts`, essais de coupe et de lumière |
| Actions enregistrées | `src/lib/kq-plant-care.ts`, `src/app/api/arena/placard/runs/[runId]/plant/route.ts`, fonction SQL `rpc_kq_plant_care` |
| Rendu partagé | `KqBedEcosystem.tsx`, `KqPlantCare.tsx`, `kq-bed-ecosystem-render.ts`, `kq-plant-art.ts` et modules du correctif |
| Résultat de la partie | `src/lib/kanab-quest-game.ts`, `kq-harvest-composition.ts`, `kq-harvest-mass-receipt.ts` et chaîne de séchage |

Rassemble les règles dans un moteur déterministe utilisable par le serveur et par l’aperçu. Le serveur fixe l’heure, les relevés, les actions acceptées et le résultat. La caméra, le nombre d’images par seconde et la vitesse du téléphone n’influencent jamais la partie. Le bac, « Conduire », la loupe, les jauges et le journal doivent raconter la même histoire après chaque sauvegarde.

Identifie durablement la culture, la zone, la plante représentée, chaque branche, nœud, bourgeon, feuille et site floral. Si le bilan est commun à une zone, indique-le et répartis ses ressources une seule fois. Ne crée pas une réserve complète par plant dessiné. Les coupes du cycle et les nouveaux départs conservent leur filiation. Une rotation de caméra ne peut pas renuméroter les cibles.

### Ordre de calcul à respecter

1. Avance jusqu’au relevé serveur en appliquant les événements dans leur ordre réel. Utilise uniquement les bilans disponibles à cet instant. À heure égale, fixe et teste l’ordre entre changement de stade et geste.
2. Lis le bilan racinaire, la disponibilité en eau et en air, l’état sanitaire, la lumière et le stress déjà accumulé. Calcule la vigueur disponible.
3. Répartis une capacité commune entre entretien, récupération, croissance des axes et remplissage floral selon le stade. Plusieurs nouveaux départs se partagent cette capacité.
4. Enregistre le prélèvement et les changements d’organes une seule fois au rythme du moteur. La surface fonctionnelle et les organes conservés modifient la demande future. Si les prélèvements sont calculés par stade, cumule la demande pour le prochain bilan autorisé. Ne prélève pas un bilan complet à chaque sous-étape.
5. Pour chaque geste confirmé, mets à jour immédiatement géométrie, ombres, surface conservée, sites perdus et stress. La repousse, la récupération et le remplissage attendent le temps simulé. Dix gestes au même instant ne créent aucun relevé supplémentaire.

Conserve les événements nécessaires au rejeu. Une amélioration du bac aujourd’hui ne doit pas effacer une semaine de manque déjà vécue par la plante.

## 3. Faire vivre le sol et rendre les carences lisibles

Raccorde les systèmes existants d’irrigation, d’humidité, d’aération, de racines, de paillage, de décomposition, d’apports, de minéralisation, de faune, de champignons, de ravageurs et d’auxiliaires aux variables qu’ils modifient réellement. Les plantes compagnes aident l’écosystème. Elles ne génèrent ni récolte commerciale ni bonus forfaitaire. Garde les populations, les galeries et les réserves persistantes du bac entre les cycles selon les règles actuelles.

Distingue ce qui vient d’être apporté, ce qui a été libéré dans le sol, ce qui est accessible et ce qui a été absorbé. Respecte les délais et les stocks. Relis `getKqDialReadings`, les reçus `rootNitrogen`, `rootPK.p`, `rootPK.k` et `rootMg`. Le cumul `bed.resources.plant` ne suffit pas pour diagnostiquer le stade en cours.

| État du bilan | Ce que le joueur doit constater |
| --- | --- |
| Relevé absent | Donnée indisponible. Aucune pénalité inventée et aucun faux zéro. |
| Besoins couverts | Développement compatible avec la lumière et l’état du plant. |
| Premier manque | Signal discret de surveillance. Le plant ne change pas brutalement de couleur. |
| Absorption freinée | Le joueur peut voir une réserve présente avec un prélèvement faible. Afficher la cause connue. Conserver les signes d’une carence déjà active. |
| Carence confirmée | Vigueur et développement affectés. Signes localisés sur les feuilles concernées, cohérents dans les deux vues. |
| Reprise | La croissance repart progressivement. Les marques anciennes évoluent avec l’organe. Les nouvelles feuilles peuvent redevenir saines. |

Conventions graphiques du jeu pour les carences confirmées — N, jaunissement progressif des feuilles âgées du bas. P, teintes assourdies et taches localisées. K, bordures et dents qui jaunissent puis brunissent. Mg, éclaircissement entre les nervures encore vertes. Superpose les manques avec mesure. Distingue vieillissement de fin de cycle, problème racinaire, incident et carence. Le relevé produit le dessin. La couleur du dessin ne sert jamais à calculer la pénalité. Retirer une feuille marquée laisse la cause intacte.

La demande en eau et en éléments doit évoluer avec l’état du couvert et les phases du cycle. Respecte les bilans de matière, y compris les retours déjà comptés. Explique dans le journal une chaîne causale courte et vérifiable, par exemple « Réserve présente · absorption freinée · croissance ralentie ». N’affiche une cause précise que si le moteur peut l’établir.

## 4. Lumière verticale et un rond à chaque nœud

- En indoor, la lumière vient du plafond, à la verticale, sur toute la largeur du bac. Supprime l’ancienne lampe latérale du calcul, de la prévisualisation, du rejeu et des légendes. Une lampe éteinte ou en panne fournit zéro lumière directe. Conserve les règles propres aux autres environnements.
- Utilise la géométrie des feuilles réellement présentes, leurs attaches, leur orientation et les obstacles au-dessus de la cible. Une feuille située en dessous ne peut pas faire de l’ombre au-dessus. Réévalue les occultations après chaque déplacement, coupe et évolution du couvert. Sur plusieurs plants, respecte leur position et leur couvert commun.
- Reprends comme référence les cinq rayons verticaux parallèles par site de l’audit. Le disque à fond sombre se remplit en jaune selon la part de lumière directe reçue, de 0 à 100 % par pas de 20 points avec cinq rayons. Garde l’éventuelle lumière diffuse et la vigueur séparées du pourcentage direct. Une carence ne doit pas assombrir le rond d’un bourgeon pleinement exposé.
- En mode Exposition, couvre chaque nœud vivant, y compris les bourgeons dormants, les deux côtés d’un même nœud, les départs, les pointes et les nouveaux étages. Une feuille retirée ne fait pas disparaître le rond du bourgeon resté intact. Les mesures d’attache ajoutées pour la lecture ne créent aucune nouvelle fleur. Retire les repères des organes supprimés. Calcule le nombre à partir de la plante, sans plafonner l’affichage aux seules pointes.
- Au toucher, affiche le site, le pourcentage, ce qui l’occulte et la variation avant/après. Surligne la feuille responsable. Écarte les disques trop proches avec un trait vers leur position exacte. Conserve la sélection au zoom, après un geste et après repousse. Prévois un bouton pour masquer les points et une sélection alternative par liste pour les zones denses. Un appui sur un rond ne doit jamais couper la feuille voisine.

## 5. Conduite jouable, repousse et stress

| Action | Effet immédiat | Suite dans le temps |
| --- | --- | --- |
| Effeuiller | Retirer seulement la feuille ciblée. Afficher la surface perdue et les nœuds gagnant ou perdant du direct. | Moins de surface fonctionnelle. Le bourgeon voisin reste viable s’il est intact. La feuille retirée ne réapparaît pas au même endroit. |
| Tailler | Choisir le point de coupe sur la tige. Prévisualiser les parties qui tombent, ramifications et fleurs comprises. | La cicatrice reste. Les bourgeons conservés sous la coupe peuvent prendre le relais selon leurs ressources et leur exposition. |
| Retirer un gourmand | Supprimer le rameau choisi et ses descendants, sans toucher à la branche sœur. | Les sites retirés cessent de consommer et de produire. Les autres axes se partagent les ressources restantes. |
| Palisser | Saisir la poignée turquoise, déplacer la tige en conservant son ancrage et déplacer tout son sous-arbre. Visualiser le lien jusqu’au bord du bac. | Le lien tient après sauvegarde. Les nouvelles pousses peuvent se redresser vers la lumière. Une attache peut être déplacée ou relâchée. |

Le palissage doit fonctionner au doigt et à la souris avec un contrôle accessible alternatif. Prévisualise en continu les ombres et les points. Une annulation restaure exactement l’état initial. Le déplacement en cours n’envoie pas des dizaines d’actions. Une confirmation correspond à une seule action. Évite les tiges disjointes, les feuilles flottantes et les fleurs sans support.

**Le joueur peut tailler autant de fois qu’il le souhaite** tant qu’une cible vivante et un geste valide existent pendant le cycle jouable. Permets de recouper plus bas sur un axe déjà taillé et de tailler les nouvelles ramifications. Une coupe sur du vide ou un organe déjà retiré est sans effet. Préviens avant la perte de la dernière feuille ou d’un site floral important, puis laisse le joueur assumer son choix.

Fais dépendre le stress du tissu perdu, de la surface restante, du stade, des blessures encore ouvertes et du rapprochement des gestes. Un palissage doux n’inflige pas la blessure d’une section. Les coupes répétées ralentissent réellement la progression, le réveil, la repousse et le remplissage floral. La récupération exige du temps de jeu et dépend de la vigueur du bac. Empêche qu’un plafond de stress rende gratuites toutes les coupes suivantes. Évite aussi une punition uniforme par clic. Un plant fortement effeuillé peut recevoir davantage de lumière sur ses nœuds tout en produisant moins.

Le réveil d’un bourgeon dépend de son exposition durable, de sa viabilité, de la dominance de l’axe, de la vigueur, du stade et de la capacité disponible. Reprends le cas de deux relevés consécutifs de l’audit comme hypothèse d’équilibrage. Un éclairage fugace ne crée pas une branche. Une tige dégagée durablement peut démarrer sans étêtage préalable. Les seuils expérimentaux de l’audit restent à éprouver, notamment sur les bourgeons déjà éclairés au départ.

## 6. Croissance et floraison visibles jusqu’à la récolte

Conserve le même squelette du début à la fin. Un bourgeon éveillé forme progressivement une tige reliée à son nœud, avec entre-nœuds, nouvelles feuilles, puis sites floraux quand le cycle l’autorise. Les pousses vigoureuses et les pousses faibles se distinguent à même âge. Une intervention tardive ne rattrape pas automatiquement le développement perdu.

Reproduis les six repères graphiques de la planche de floraison sur chaque site terminal et latéral. Relie-les au calendrier réel de la culture, à l’âge du site, à son induction et à son remplissage. Ces six aspects n’imposent pas six étapes administratives de plus au joueur.

1. **Préfloraison** — extrémités qui s’allongent et nœuds encore lisibles.
2. **Premiers stigmates** — quelques filaments crème fins, par paires, au contact des petites feuilles.
3. **Bouquets** — petits groupes étagés et portions de tige encore visibles.
4. **Densification** — volumes qui se rapprochent et enveloppent progressivement l’axe.
5. **Gonflement** — bractées en relief, petites feuilles et reflet résineux discret.
6. **Maturation** — certains filaments se recourbent et deviennent cuivrés. Les différences de maturité entre sites restent visibles.

Garde des feuilles dentées et nervurées, des pétioles reliés, des orientations variées et des fleurs qui poussent depuis la structure. Évite les clones de la même tête agrandie. Rattache la taille visible de chaque fleur à sa masse simulée, sans appliquer une seconde réduction graphique si la masse tient déjà compte du manque.

### Rendement et qualité

- Compte chaque site vivant une seule fois. La perte d’une branche fleurie retire sa contribution. S’il ne reste aucun site productif à la récolte, termine le cycle avec zéro gramme de fleurs et sans lot fictif.
- À la base étudiée, le jeu impute déjà les pertes de nutrition, de santé, d’eau, de racines et d’incidents. Affecte à chaque effet une seule voie de calcul. Par exemple, si le score de conduite est relatif, compare à un témoin sans geste dans les mêmes conditions externes et avec les mêmes règles. Décompose l’effet résiduel pour éviter de repayer une perte déjà incluse dans la masse. Vérifie aussi la culture sans geste ni journal.
- Préserve les plafonds de la pièce et le fonctionnement existant de la qualité, de l’homogénéité, de la composition, des lots et du séchage. Relie les effets à leurs causes démontrables. Aucun bonus automatique par coupe ou par nouveau site. Ne crée pas de nouveaux multiplicateurs de cannabinoïdes, terpènes ou flavonoïdes sans mécanisme correspondant dans le jeu.
- Distingue le poids de fleurs fraîches, la référence sèche et le poids réellement obtenu après séchage. Les feuilles et les tiges taillées ne deviennent pas du stock de fleurs. Explique en fin de cycle les gains ou pertes principaux avec des unités et des valeurs issues du serveur.

## 7. Supprimer le quota sans fragiliser les nouvelles parties

Sur la base de l’audit, `KQ_PLANT_COMMAND_LIMIT` vaut 32, le validateur borne la révision, l’interface bloque les gestes et la fonction SQL vérifie à la fois 32 entrées et 8 192 caractères. Le moteur contient aussi `maxCuts`, deux niveaux de section et le verrou d’une seule coupe par axe. Examine l’état actuel de ces contrôles, y compris les identifiants imbriqués et les sauvegardes. Supprime les blocages de gameplay de bout en bout. Remplacer 32 par un entier plus grand déplacerait le problème.

- Enregistre un état de reprise compact et un journal incrémental, ou une solution équivalente à coût borné. Distingue la révision logique du nombre d’actions conservées. Conserve les identités actives, les attaches, le stress, les relevés passés utiles, les bourgeons et le remplissage acquis. Élimine les données mortes sans recréer des organes supprimés.
- Valide côté serveur le propriétaire, la partie, la génération de bêta, la zone, le stade, l’horodatage serveur, la révision et la cible. Le client transmet une intention. Refuse les résultats, scores ou états imposés par le client. Protège les appels contre les doublons, les gestes invalides, les conflits entre deux onglets et les répétitions après coupure réseau. Conserve les limites de débit et de taille par requête.
- Donne le même résultat après compactage, rechargement et reprise hors ligne qu’en déroulé continu. Corrige le cache de score si sa clé ne tient compte que des commandes. Deux bacs aux histoires différentes ne doivent pas partager un résultat par erreur.
- Utilise une nouvelle migration ordonnée si la fonction SQL ou les tables changent. Vérifie les droits, les fonctions RPC, les accès par rôle, l’ordre des migrations et le démarrage depuis une base de test vierge comme depuis le schéma de bêta actuel. La suppression des anciennes parties ne dispense pas de contrôler le schéma. Ne modifie pas en place une migration déjà appliquée.

## 8. Garder la direction artistique du jeu

Reprends le thème **Estran** actif dans le Quartier. Utilise `kq-estran.css`, `ArenaRetro.module.css` et les composants en place. Vérifie l’héritage du thème jusqu’aux dialogues.

- Boutons en plaques biseautées avec relief, filets et rivets. Vert pétrole au repos, or et soulignement à la sélection. Barlow Condensed 800 sur les commandes, Space Grotesk pour le texte. Les angles doivent rester transparents. Réutilise les dessins et les règles de découpe du jeu. Écarte les boutons arrondis génériques et les anciens dessins de secours en papier déchiré.
- Garde le bac en coupe au centre de l’expérience. Même plant, même lumière, mêmes cicatrices et mêmes manques en vue d’ensemble et dans « Conduire ». Garde le mouvement des auxiliaires, les galeries, le mycélium, le paillage et les cadrans illustrés N, P, K, Mg. Assure la cohérence des matières, des ombres et de l’échelle jusque dans les gros plans.
- Au premier niveau, montre la plante, le geste, les nœuds concernés, la surface perdue et le stress attendu. Les détails et l’historique s’ouvrent à la demande. Les quatre commandes sont **Palisser**, **Tailler**, **Effeuiller**, **Gourmands**. Utilise **Exposition** pour les ronds. Propose **Confirmer** et **Annuler** avec une conséquence courte. Ne laisse aucune commande fictive forcer une carence ou avancer le temps dans une partie.
- Prévois le portrait et le paysage, les marges de sécurité de l’iPhone, des cibles tactiles d’au moins 44 px pour les commandes, une loupe et un choix par liste pour les petits organes. Garde le focus visible et le retour clavier. Respecte la réduction des animations. Le tutoriel doit faire comparer avant/après sur un bourgeon réel sans imposer une coupe irréversible.

## 9. Prouver le résultat dans le jeu

Fige la graine, le calendrier, le bac initial, la variété et l’équipement pour chaque comparaison. Garde les mêmes commandes tant que le facteur testé ne change pas. Mesure les valeurs issues du moteur et les reçus finaux. Utilise au minimum les scénarios suivants.

| Essai | Preuve attendue |
| --- | --- |
| 3G, feuille puis palissage | Sous les cinq rayons verticaux, orienter les axes 2 et 3 (indices du moteur) à +30° et −45°. Suivre `2:0`, retirer `2@0` puis ramener l’axe 3 à 0°. Le direct attendu sur ce montage passe de 0 à 20 puis 100 %. Montrer les obstacles retirés du trajet et garder l’identité. |
| 3G, palissage seul | Sur le montage distinct de la planche de palissage, retrouver 0, 60 puis 100 % sans perte de feuille. Annuler puis confirmer. Retrouver l’attache après rechargement. Ces valeurs sont des cas de référence, jamais des résultats codés en dur. |
| Repères et toucher | Comparer le nombre de sites attendus au nombre de ronds, y compris à l’ombre, après recoupe, repousse, zoom et rotation. Sur la plante de départ de l’audit, contrôler les 27 repères, dont trois attaches purement graphiques. Rejouer les huit sélections de feuilles hautes corrigées dans le présent lot. |
| Lumière durable | Comparer un site resté à l’ombre, un site brièvement dégagé et un site durablement exposé. Suivre le même identifiant jusqu’au rameau puis à la fleur. Vérifier la lampe éteinte. |
| Sol et carences | À gestes identiques, comparer un bac équilibré, un premier manque, chaque carence active, des manques combinés, un blocage avec et sans carence préalable, puis la reprise. Vérifier stock, absorption, vigueur, cicatrisation, fleurs et absence de double perte. |
| Intensité de taille | Comparer témoin, palissage seul, coupe modérée, coupes rapprochées et mêmes coupes espacées. Dans un cas volontairement excessif, exiger une croissance ralentie et un rendement inférieur au témoin. Vérifier qu’un geste utile peut améliorer l’exposition sans gain garanti. |
| Aucun quota | Passer les 33ᵉ et 100ᵉ gestes valides sur un scénario adapté. Inclure des recoupes sur axes vivants, des ramifications et un passage au-delà de l’ancienne taille de journal. Vérifier l’absence de verrou caché et le coût mémoire, réseau et calcul. |
| Persistance | Comparer exécution continue, fermeture et reprise, compactage, double appui, nouvelle tentative réseau, commandes concurrentes et deux zones distinctes. Même état accepté, même résultat, aucun prélèvement double. |
| Récolte | Contrôler la culture sans geste, la perte d’une tête, l’absence totale de fleurs, les plafonds, la qualité, les grammes frais, le séchage et le stock final. Aucun lot doublé. |
| Reset global | Profils actif, inactif et administrateur de jeu. Zéro ancienne progression, 10 000 € une fois, carnet intact, avis visible, ancien onglet rejeté, accès au jeu fonctionnel. Créer une nouvelle partie, rejouer la procédure avec le même identifiant et confirmer qu’elle survit. |

Fais les tests unitaires, d’intégration moteur/API/SQL, de permissions et de parcours réel avec des profils fictifs. Lance TypeScript, ESLint, Vitest, les contrôles Supabase du dépôt dont `npm run check:supabase-grants` si concerné, le test des avis de reset et la compilation de production selon la configuration validée du projet. Vérifie au moins 320 × 568, 390 × 844, 667 × 375, 844 × 390 et un ordinateur. Distingue émulation, WebKit et véritable Safari iPhone. Vérifie le chargement, l’accès au bac et la reprise de partie après migration.

## 10. Compatibilité et basculement

La refonte peut repartir sur des parties neuves à la bascule de la bêta. Les sauvegardes créées avec le nouveau moteur doivent ensuite survivre à la reconnexion, au compactage et aux déploiements suivants. Les anciens onglets et les opérations retardées ne doivent pas restaurer une progression obsolète.

Le bilan de migration doit distinguer les profils actifs et inactifs, la progression de jeu et le carnet de dégustation. Vérifier la notification et le caractère unique de la dotation de départ sur une base de test isolée. Aucun reset automatique au démarrage ou à chaque déploiement. La bascule réelle est une opération distincte de ce lot graphique.
