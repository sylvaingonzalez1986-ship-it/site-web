# Mesures de durcissement

| Frontière | Contrôle défensif |
| --- | --- |
| Requêtes SQL | Paramètres liés et noms de colonnes choisis dans une liste autorisée. |
| HTML et URL | Échappement du framework, liste de protocoles et nettoyage éprouvé si l’HTML riche est indispensable. |
| Identité et autorisations | Session validée côté serveur, contrôle du propriétaire de la ressource et privilèges minimaux. |
| Provenance des requêtes | Règles CORS ciblées et protection CSRF quand les cookies authentifient une mutation. |
| Fichiers | Limites de taille, validation du format, stockage isolé et nom attribué par l’application. |
| Appels réseau serveur | Destinations autorisées à la connexion et règles appliquées aussi aux redirections, reprises et résolution DNS. |
| Chemins reçus | Racine approuvée, cible résolue et preuve d’autorité avant une opération destructive autorisée. |
| Secrets | Gestionnaire prévu par l’environnement, lecture côté serveur, exclusion des traces et rotation si exposés. |
| Limites par utilisateur | Compteurs partagés lorsque plusieurs processus servent la même API, avec politique adaptée à l’opération. |
| Sorties de modèle | Sorties traitées comme données et validation par schéma avant de les transmettre à une fonction. |

Pour les dépendances, évaluer module, version, exposition et chemins réellement utilisés. Préférer une mise à jour ciblée et vérifiée. Consulter les [contrôles défensifs](shared/security-checklist.md) pour la revue finale.
