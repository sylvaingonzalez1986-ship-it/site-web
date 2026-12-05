# Pilote Sattle / Les Chanvriers Bretons

Ce pilote est isolé du checkout Next.js. Les factures, achats, reçus et effets sont fictifs dans PostgreSQL embarqué. Aucun accès Supabase, appel à la carte, paiement, envoi d'e-mail, secret ni variable Vercel. Il ne faut pas appliquer `schema.sql` à la boutique.

## Reproduire (Node.js 22+)

```sh
cd pilots/sattle
npm ci --ignore-scripts
npm test
npm run demo
```

Ouvrir http://127.0.0.1:3821. Créer la facture fictive de 12,99 €, simuler le paiement, puis vérifier plusieurs fois. Un seul reçu et une seule validation sont enregistrés. La démo n'affiche aucun QR ou lien payable.

## Ce qui a été vérifié

- Les centimes EUR du serveur sont conservés sans arrondi flottant, puis vérifiés contre chaque facture, avec sa référence.
- L'allocation de la facture est persistée avant l'appel. Deux demandes n'ouvrent pas deux factures. Une réponse perdue se récupère par recherche de la référence unique; le pilote ne refait pas de facture automatiquement.
- La page ne peut pas déclarer une commande payée. Le contrôle utilise exclusivement la facture stockée côté serveur, une preuve Lightning vérifiée et une écriture SQL atomique liée à la commande et à son hash. Réémettre ou lire la confirmation ne répète pas la validation.
- Pas de confirmation sur montant/référence divergents, preuve incohérente, état ambigu, paiement partiel ou réseau indisponible. Le pilote expose uniquement le BOLT11 en mode attente; l'adresse on-chain n'est ni montrée ni utilisée pour autoriser l'envoi. Le SDK peut néanmoins en réserver une côté marchand : à contrôler avant un essai réel.
- Les commandes carte et Swiss Bitcoin Pay ne sont pas traitées par ce pilote. L'expiration requiert un constat du prestataire après sa période de sécurité. Les nouveaux essais automatiques et le basculement carte après une facture Sattle sont hors pilote; ne pas les activer tant qu'un paiement simultané n'est pas exclu.

## Passer à un Preview Vercel privé (non effectué)

1. Créer une intégration Sattle dédiée au pilote **Node.js**, différente d'une future intégration de production. Vérifier la clé uniquement via `SATTLEME_INTEGRATION_KEY` côté serveur dans le périmètre Preview. Ne pas la coller dans le chat ni dans un commit. Pas de clé dans le checkout historique.
2. Prévoir une base de test séparée, un preview authentifié et des emails et traitements métier neutralisés. Préserver la méthode par tentative; l'ancien cron et les webhooks ne voient que les factures historiques. Le nouvel adaptateur décide d'une confirmation après lecture et vérification, pas via un webhook (non fourni par le SDK 1.0).
3. Avant de fournir une clé, configurer les destinations sortantes autorisées côté serveur (relais Nostr, service Lightning, sources de cours; exclure réseau local, redirections et nœud privé sur le pilote). Le constructeur refuse de démarrer sans transports explicites et ne journalise pas les erreurs contenant des paramètres. Confirmer sur Vercel Node.js >= 22 et tester délai/reprise avec les transports choisis. Appel initial en lecture seule (`merchant()`) pour confirmer le compte et les limites, sans divulguer la clé ou les données du portefeuille.
4. Si cet accès fonctionne, créer sur demande une facture de test à très petit montant avec une référence dédiée et sans client. Le propriétaire fait lui-même le paiement de test; conserver la preuve de réconciliation et vérifier qu'une seule commande de test change d'état. Vérifier séparément les frais, le mode de versement (notamment l'ancien 95 % EUR / 5 % BTC) et le traitement des remboursements, non inclus dans le SDK.
5. Pour production seulement après approbation : migration qui isole les tentatives par prestataire, reprise après incident, nouvelle option derrière un bouton d'arrêt qui bloque les nouvelles factures sans arrêter le rapprochement, parcours ancien maintenu jusqu'à la fin des commandes déjà lancées. Tester les doubles livraisons, effets métier (stock, fidélité, notifications), tentative concurrente côté carte et rapprochement d'une commande réelle. Ne pas appliquer cette base de démo à la production.

Sources : [SDK officiel](https://github.com/SwissBitcoinPay/checkout-node), [spécification Sattle](https://github.com/SwissBitcoinPay/checkout-spec).

### Contrôle Vercel marchand séparé

`api/merchant.mjs` est une fonction en lecture seule. La déployer dans un projet Vercel distinct, racine `pilots/sattle`, sans domaine marchand, sans variables communes et avec protection des aperçus. Elle répond 404 en production ou hors de la branche `leon/sattle-pilote`. Elle requiert en plus un jeton de vérification distinct dans un en-tête d'autorisation. Activer les variables système Vercel nécessaires au contrôle de la branche. Aucun secret ne doit être transmis par URL, dans le code ou dans le chat. Avant branchement, contrôler l'isolation du projet, le blocage public et la prise en charge des destinations sortantes. Configurer les hôtes de relais attendus dans `SATTLE_PILOT_RELAY_HOSTS` et le jeton indépendant dans `SATTLE_PILOT_ACCESS_TOKEN`, les deux uniquement pour le Preview dédié. Ensuite seulement, renseigner `SATTLEME_INTEGRATION_KEY` de la même façon.

Cette fonction n'accepte ni données client ni facture. Elle contacte uniquement les relais approuvés et les métadonnées Lightning HTTPS de Breez. Le SDK peut changer de prestataire ou de relais : un échec du filtre doit être examiné, pas contourné. Un succès indique compte joignable, pas commande payée.
