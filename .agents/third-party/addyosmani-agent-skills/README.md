# Skills adaptés d’Addy Osmani

Le [commit source e997ac5b9a74eab332d5e9793bb38a38c8cfdd74](https://github.com/addyosmani/agent-skills/tree/e997ac5b9a74eab332d5e9793bb38a38c8cfdd74) est distribué sous [licence MIT](LICENSE). Le [manifeste](manifest.json) relie chaque fichier examiné à son emplacement dans le dépôt ou à une décision d’exclusion. Les SHA-256 des fichiers texte utilisent des fins de ligne LF.

Codex découvre les douze entrées adaptées dans `.agents/skills/` au prochain chargement de son catalogue. Elles font partie de la copie du dépôt et se réutilisent sans commande d’installation. Les consignes locales continuent de choisir les parcours, vérifications et outils du projet. `web-performance-optimization` couvre la performance web et serveur. Le skill jeu `performance-optimization` garde son nom.

Les entrées reprennent les méthodes de la source en fiches courtes et activables par tâche. Les références communes sont conservées à un emplacement canonique. Les fiches de contexte et de revue fonctionnent en lecture quand le mandat le demande. Les commandes de test et de mesure du dépôt s’appliquent selon le risque. Les fiches navigateur et accessibilité utilisent les outils déjà configurés. Le script d’accessibilité amont reste hors de l’installation, car il récupère des outils npm pendant l’exécution. Aucun serveur MCP, paquet ou outil tiers supplémentaire n’est installé.

Pour une mise à jour, récupérer le nouveau commit hors de `.agents/skills/`, comparer le manifeste avec les sources épinglées et examiner les ressources et scripts avant modification. Reporter explicitement les adaptations utiles, vérifier les liens relatifs et les noms des entrées, puis actualiser les empreintes.
