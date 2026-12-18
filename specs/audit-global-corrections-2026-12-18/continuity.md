# Continuité des lots, reçus et mesures

## F03 — Le même objet pour les preuves et les conseils

Les messages de Loïc utilisent `sameKqLoicObject`, comme les acquis. Un lot voisin ne peut plus fournir le statut de séchage, l’erreur, l’attente de confirmation, le reçu, le conseil de stockage ou la préparation commerciale du lot suivi. Une identité absente reste neutre. Les messages du transfert dans `KqWarehouse` portent l’identifiant du lot qui a déclenché l’opération.

Le scénario navigateur existant de post-récolte couvre douze variantes DOM : lot A prêt, voisin en séchage, reçu d’un autre lot, ordre inversé, erreurs et attentes propres ou étrangères, reçu propre ou masqué, identité inconnue et manucure du lot suivi derrière celle d’un voisin. La chaîne conserve ses essais de refus, retour vers le Stockage, double appui et continuité Commerce. Un reçu commercial sans identité ne produit plus de preuve pour le lot sélectionné ; cinq cas de rendu couvrent notamment ce défaut.

## F08 — Reçu de masse réel dans le scénario intégré

La recette de deux récoltes installe la migration `20261218121000_kq_harvest_mass_receipt.sql` et transmet les appels vers sa vraie fonction SQL. Aucun stock n’est simulé par une réponse inconditionnelle. Le scénario vérifie deux récoltes, droits, refus avant échéance, capacité insuffisante, ordre inversé et transfert au plus une fois.

Résultat final : les 70 tests de `src/lib/supabase/kq-living-beds.test.ts` réussissent avec les migrations de masse et de reprise. Trois assertions historiques ont été adaptées pour distinguer `replayed: true` dans la réponse de reprise du JSON immuable conservé en base. Les tests de masse ciblés restent complémentaires.

## F22 — Mesures bornées aux actions confirmées

Le module de mesure couvre désormais plan, semis, récolte finalisée, transfert et vente. Les nouveaux appels utilisent une réponse de serveur validée, hors essai fictif. Un reçu rejoué n’est pas assimilé à une nouvelle récolte ou vente.

Le consentement analytique est vérifié avant toute lecture de la mémoire de session puis avant l’envoi. Les identifiants de lot, de compte et de reçu ne sont jamais envoyés. Seul le nom du jalon est transmis. Si Web Crypto et la mémoire de session sont disponibles, un condensat SHA-256 du jalon et du reçu, limité aux 256 derniers, évite le double compte après rechargement du même onglet. Si l’un est indisponible, le jeu continue et cette déduplication locale reste limitée à la mémoire du module.

La migration `20261218170000_kq_drying_transfer_receipt_replay.sql` distingue une création de transfert et la relecture du même reçu, sans modifier le reçu enregistré. Le client mesure uniquement `replayed: false`, ce qui protège aussi les reprises dans un autre onglet et après changement de consentement. Un serveur antérieur reste utilisable mais ne produit pas ce jalon de transfert tant que son caractère nouveau n’est pas établi.

Ces événements mesurent des confirmations observées. Ils ne démontrent ni première vente historique du compte, ni compréhension, ni rétention entre plusieurs appareils. Le protocole humain et la mesure de progression sur plusieurs cycles restent nécessaires ; aucun taux n’est inventé.

## Commandes

```bash
./node_modules/.bin/vitest run --maxWorkers=2 src/lib/kanab-quest-sylvain-observations.test.ts src/lib/kq-loic-cycle.test.ts src/lib/kq-first-session-measurement.test.ts
./node_modules/.bin/vitest run --maxWorkers=2 src/lib/supabase/kq-living-beds.test.ts
CHROME_PATH=/tmp/chromium KQ_JOURNEY_PORT=0 KQ_FIRST_SALE_HANDOFF=local KQ_LOIC_CYCLE=1 node scripts/audit-placard-journey-continuity.mjs --postharvest-chain
```
