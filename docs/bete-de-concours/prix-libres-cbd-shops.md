# Prix libre auprès des boutiques prospectées

Dans Commerce → Lots → CBD shops, un lot de fleurs déjà noté et arrivé à
maturité peut être proposé à un contact identifié. Le réseau général garde
son barème, comme les grossistes. Les produits transformés et la vente en
ligne gardent aussi leurs règles. Ce sont exclusivement des euros du jeu.

- Référence : 3,00 € TTC/g, hors éventuelle prime sur les arômes. L’intervalle
  de saisie est de 2,10 à 5,00 € TTC/g, au centime. Un prix saisi n'est jamais
  transformé en acceptation automatique.
- Seuil d'acceptation : référence + 0/12/30/6 centimes selon la boutique
  (quartier, fort débit, spécialisée, indépendante), + 30 centimes par point
  de qualité commerciale au-dessus de 7/10, + 5 centimes par tranche de
  100 de réputation (45 centimes au maximum). Ce sont des réglages de jeu.
  Les minimums de jury existants restent obligatoires, avant prise en compte
  de la qualité commerciale après conservation. Une grande boutique n'est
  donc pas nécessairement celle qui accepte le prix le plus élevé.
- L’estimation locale compte les contacts non livrés, qui acceptent le lot
  à ce prix et peuvent encore acheter. Le volume total ne dépasse ni le stock,
  ni le quota commun, ni la somme des capacités individuelles. Une validation
  ne livre qu’une boutique, même si d’autres sont intéressées. Une livraison
  partielle clôt ce contact pour le cycle, comme avant.
- Seul le clic sur « Voir le montant net » demande un devis au serveur.
  L’écriture finale recalcule la limite, valide le prix, le lot, la capacité
  restante et la prime éventuelle dans la transaction existante. Le reçu
  conserve son montant TTC et les retenues. Une requête répétée renvoie le
  même reçu au lieu de vendre à nouveau.

## Cas reproductible

Lot 100 g, note 9/10, réputation 0, contacts de 25/80/40 g, quota partagé
de 60 g : à 3,00 €, 3 boutiques et 60 g au total. À 3,80 €, seule la boutique
spécialisée accepte et peut prendre 40 g. À 3,50 €, vendre 60 g à la boutique
à fort débit donne 210 € TTC et 175 € nets sans dettes ni prime d'arômes.
Les 40 g invendus restent en stock ; le quota de la fenêtre est consommé.

Rejouer les tests en environnement isolé :

```sh
node scripts/test-placard-online.mjs
node scripts/audit-placard-commerce.mjs --shop-pricing
npm run check:supabase-grants
```

## Accès à la prospection

Le nouvel onglet « Prospection » est une entrée principale de Commerce.
Il réutilise la même réservation et le même planning que Personnel.
Le joueur choisit qui part, la ville et le nombre de rendez-vous, confirme
les frais détaillés, puis retrouve le déplacement et les résultats. Les
contacts nommés mènent à la sélection du lot à proposer. Le registre
n’annonce pas une disponibilité commerciale : c’est le devis qui la vérifie.
Personnel conserve son parcours de planification.

Recette navigateur sur profil fictif et moteur de tournées réel :

```sh
node scripts/audit-placard-staff-ui.mjs --commerce-prospecting
```
