---
name: api-and-interface-design
description: Conçoit ou modifie un contrat API, une interface de module ou une opération qui doit rester compatible avec des clients existants.
---

# Définir le contrat d’une interface

1. Identifier les appelants, le point d’entrée normal, les entrées, sorties, limites, erreurs et autorisations. Réutiliser les types et conventions de réponse établis.
2. Valider ces données aux frontières et garder les vérifications métier auprès de l’état autoritaire. Définir les invariants des lectures et mutations, les unités et la sémantique des valeurs absentes.
3. Examiner les effets répétés. Pour une opération qui peut être rejouée, rattacher la clé d’idempotence à l’intention, vérifier que la requête correspond à cette clé et décider comment résoudre une issue inconnue après délai ou panne. Utiliser une garantie atomique lorsque plusieurs appels peuvent courir ensemble.
4. Pour une liste, définir l’ordre stable, les limites et la pagination adaptées au parcours. Pour une évolution publique, résoudre la compatibilité avec les données et clients anciens avant de retirer un comportement.
5. Vérifier par les points d’entrée et des cas métier significatifs, en particulier les erreurs partielles, reprises et conflits où ils s’appliquent.
