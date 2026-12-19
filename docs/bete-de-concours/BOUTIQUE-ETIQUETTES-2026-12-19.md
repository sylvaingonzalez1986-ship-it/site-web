# Kanab Quest — Atelier, Vitrine, Ventes et Progrès

Le nouveau parcours est dans Commerce → Ma boutique. La vitrine est un aperçu client, pas un canal de commande : son panier d’essai ne modifie ni les séries, ni la trésorerie. Les prix, emballages, commandes simulées et campagnes continuent de passer par le commerce du jeu. Le site marchand réel est hors périmètre.

## Étiquettes

- Décor, Style, Texte et Album. Marque, variété imprimée et poids imprimé ne modifient pas les caractéristiques du lot. Les marques anciennes restent lisibles ; aucun nouveau motif n’est proposé.
- Le brouillon local est séparé par compte, lot, format et contenant. Imprimer sauvegarde un modèle dans l’album du compte sans débiter le joueur. Préparer les paquets copie ce modèle dans la série, sans réécrire les anciennes séries ni les reçus de vente.
- Une confirmation ambiguë peut réutiliser la même demande pour l’achat d’emballages ou la création d’une série. Les transactions existantes restent la seule autorité sur les débits et stocks.

## Vérification et mise en service

- `node scripts/test-placard-online.mjs` : SQL en base isolée (données fictives) ; compatibilité sans étiquette, séries et modèles conservés, reprise sans deuxième débit, droits.
- `CHROME_PATH=/chemin/vers/chrome node scripts/audit-kq-shop-labels.mjs` : composants réels du parcours Commerce avec données fictives et réseau limité à la boucle locale. Le clavier et les tailles émulées ne remplacent pas Safari sur appareil.
- `npm run check:supabase-grants`, `node scripts/kq-language-packs.mjs --check` et build Webpack du dépôt.
- La migration `20261219190000_kq_online_shop_labels.sql` précède le code qui appelle le nouvel RPC. Elle ajoute deux colonnes facultatives, sans réinitialiser ni réécrire les données existantes. Vérifier la cible, la sauvegarde et les définitions actives. Si une signature a dérivé, la transaction doit échouer sans changement.
- En cas de retour à la version précédente de l’application, garder les nouvelles colonnes et les étiquettes. Ne pas supprimer les données créées après activation.
