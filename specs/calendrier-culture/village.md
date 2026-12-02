# Saisons du village

La carte Fiber conserve les emplacements et collisions de la place, des chemins, des arbres, des enclos et de la ferme. Les quais, le phare, les rochers, la mer et le continent restent dans la même scène. Le pêcheur, le bateau, les mouettes, le troupeau et les résidents utilisent leurs animations existantes.

Les variations portent sur les formes existantes. Chaque masse de feuilles se contracte autour de son centre au sein du maillage groupé. Les branches restent à leur place. Les jeunes couronnes et quelques floraisons distinguent avril de juillet. En octobre, les feuilles au pied des arbres accompagnent la perte de densité. En janvier, le tronc des caducs et les persistants dessinent la silhouette du village. Le sous-bois et les prairies du continent suivent la même palette. Les ombres sont recalculées quand évoluent les silhouettes ou la hauteur de lumière.

Les poses de référence sont centrées sur janvier, avril, juillet et octobre. Le jour dans le mois grégorien détermine leur interpolation. Une reconnexion échantillonne directement le mois et le jour courants. Le calendrier du serveur fournit également l’heure des lanternes et des visiteurs nocturnes.

La météo du paysage suit une convention décorative de fronts de deux jours dérivés du compteur de l’exploitation. Une éclaircie ou une pluie peut survenir en toute saison. Sous la pluie, le chemin s’assombrit, la lumière devient diffuse et les rides apparaissent en mer. Les gouttes au large réutilisent le lot de particules du village. Le mode mouvements réduits garde le paysage et les rides statiques. Les pièces utilisent l’éclairage extérieur issu du même échantillon et conservent leurs lampes. L’eau des cultures reste comptabilisée par le réseau d’irrigation.

## Références de direction artistique

Les fleurs printanières et les petits amas de feuilles servent de repères locaux, comme les variations observables sur l’île de Nintendo. [Printemps](https://play.nintendo.com/media/videos/animal-crossing-new-horizons-exploring-april/) · [Automne](https://play.nintendo.com/news-tips/news/animal-crossing-new-horizons-halloween-update/)

Arbres, herbes et sol changent ensemble, principe retenu dans la présentation officielle des variantes de Farming Simulator 22. [GIANTS Software](https://www.farming-simulator.com/newsArticle.php?country=gb&lang=en&news_id=245)

Le calendrier suit le joueur du panorama à la Maison des cartes. Les variations visuelles et l’activité des résidents gardent des règles distinctes, dans l’esprit des variations saisonnières de lieux et de personnages de Stardew Valley. [Journal officiel 1.6](https://www.stardewvalley.net/stardew-valley-1-6-update-full-changelog/)

## Prévisualisation locale

`node scripts/audit-village-3d.mjs --preview` ouvre la scène de développement. `?villageDay=106&villageMinute=720&villageWeather=clear` cadre un midi de printemps. Les jours 198, 290 et 16 montrent l’été, l’automne et l’hiver. Le paramètre météo accepte aussi `rain`. La recette reproductible utilise `node scripts/audit-village-3d.mjs --calendar`.
