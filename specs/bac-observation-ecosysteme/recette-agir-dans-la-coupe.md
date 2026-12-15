# Agir directement dans la coupe du bac

**Entrepôt → zone → Sol vivant → Ouvrir la coupe → Agir.** Le panneau conserve les mêmes actions et confirmations que le tableau : plantes compagnes, habitants, paillage, réserve et entretien. L’arrosage en culture et les soins ouvrent leur écran existant (règles et tickets inchangés). Au repos, l’arrosage se confirme dans la coupe. La coupe reste ouverte après les actions propres au bac.

## Placement

- **Plante compagne :** choisir l’espèce et bac/pot, puis **Choisir sur la coupe**, toucher la surface et confirmer. Le trait est continu, avec une marge de bord et d’espacement ; les coûts et le maximum de quatre plantes ne changent pas. Les plantes anciennes gardent leurs points. La position n’est pas un nouveau mécanisme de production.
- **Habitant :** choisir un apport disponible, toucher la terre pour décider du point de dépôt, puis confirmer. Le repère visible indique le lieu et la profondeur enregistrés. Le jeu ne simule pas de tête d’animal avant un premier relevé. Les vers, collemboles et cloportes observés ont ce repère comme origine ; leurs déplacements restent ceux du modèle existant.
- **Galerie :** le premier **nouveau** segment que la guilde creuse commence au point de dépôt. Le geste ne crée pas une galerie en avance, ne réécrit pas les anciennes et ne promet pas qu’un bac déjà saturé creusera de nouveau. La continuité des augmentations et fermetures reste celle de la simulation.
- Le clavier peut sélectionner un point depuis le contrôle de position/de couche. Annuler ne consomme rien. Le serveur compare le coût et la révision, et protège les reçus contre un nouveau débit ou une autre position sous le même identifiant.

## Visuels

Quatre espèces et quatre stades : jeune, établi, fleuri, sénescent. Détourages photo issus d’ImageGen, texture réelle **du sprite** et non photo d’une plante réellement cultivée dans ce bac. Le Canvas choisit la photo selon l’état du modèle, l’ancre au point du plant et garde le même sol. Les pots et les racines procurent un ancrage visuel ; les fleurs et la fin de vie ne changent pas les calculs. Les 16 WebP font moins de 500 Ko au total ; seuls les stades présents sont demandés. Voir la provenance dans `docs/bete-de-concours/bac-compagnes-art.md`.

## Preuves

- `node_modules/.bin/vitest run src/lib/supabase/kq-living-beds.test.ts src/components/placard/kq-bed-ecosystem-render.test.ts src/components/placard/kq-bed-companion-sprites.test.ts`
- `CHROME_PATH=/chemin/chromium node scripts/audit-kq-bed-warehouse-immersion.mjs --placements` : prendre le point d’une plante puis d’un dépôt, annuler une première confirmation, retrouver le point après réouverture et vérifier deux commandes seulement. Navigateur avec données fictives ; écritures réelles couvertes séparément par la RPC isolée.
- `CHROME_PATH=/chemin/chromium node scripts/audit-kq-bed-warehouse-immersion.mjs --photo-all` : les quatre fichiers floraison sont effectivement peints sur le Canvas ; portraits 320 et 390 px, paysage 844 px.
- RPC réelle en base isolée : plantation à x=355 ; refuse un plant à x=405, trop près ; dépôt d’un endogé à x=617, y=423, milieu ; le nouveau segment part à (0,617 ; 0,423), le segment déjà présent reste à sa place. Rejouer la même clé ne prélève qu’une fois et modifier le point sous la même clé est rejeté.

Non validés : Safari/iPhone physique, économie ou partie réelle en ligne. Les traitements de protection biologique de la culture (produits PBI) ne deviennent pas des habitants du sol : leurs règles restent dans les soins, sans nouveau bonus.
