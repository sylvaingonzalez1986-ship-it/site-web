/** Enseignes fictives, propres au jeu ; ne désignent pas des commerces réels.
 * L'ordre est permanent : ville et position identifient les contacts déjà acquis.
 * Les villes non raccordées ne deviennent recrutables qu'avec les tournées.
 */
export const KQ_SHOP_CATALOG = [
  { id: "rennes", city: "Rennes", names: [
    "Le Comptoir du Trichome", "La Halle des Fleurs", "L’Herbier Cannabique", "Le Bocal des Lices",
    "Le Chanvre des Pavés", "La Tisane du Korrigan", "La Fleur de Minuit", "L’Atelier des Arômes",
    "La Ruelle Résine", "Le Jardin du Canna",
  ] },
  { id: "saint-malo", city: "Saint-Malo", names: [
    "Le Phare des Terpènes", "Le Chanvre des Remparts", "La Cale aux Fleurs",
    "Le Bocal du Corsaire", "La Résine des Marées", "L’Écume des Trichomes",
  ] },
  { id: "brest", city: "Brest", names: [
    "Le Chanvre de la Rade", "L’Ouest en Fleurs", "La Crique Résineuse", "Les Terpènes du Ponant",
    "Le Comptoir de la Houle", "Trichomes sous le Vent", "Le Bocal du Bout du Monde", "La Feuille du Môle",
    "Le Bosquet CBD", "La Vigie du Chanvre",
  ] },
  { id: "quimper", city: "Quimper", names: [
    "La Pointe du Hash", "Le Bocal de Cornouaille", "Les Fleurs de l’Odet",
    "Les Terpènes de Faïence", "La Ruche au Chanvre", "Le Coffret Résine",
  ] },
  { id: "saint-brieuc", city: "Saint-Brieuc", names: [
    "Le Trichome de la Baie", "La Feuille des Grèves", "Le Chanvre du Gouët",
    "Les Arômes du Sillon", "Le Repaire CBD", "Les Bocaux de Terre et de Miel",
  ] },
  { id: "lannion", city: "Lannion", names: [
    "Les Fleurs du Granit Rose", "La Menthe au Chanvre", "Le Jardin des Trichomes",
    "La Résine du Léguer", "Le Panier Terpénique", "Les Arômes de Brume",
  ] },
  { id: "vannes", city: "Vannes", names: [
    "La Tête dans les Fleurs", "Le Chanvre du Golfe", "Les Trichomes des Îles",
    "La Canopée Fleurie", "Le Coffre des Terpènes", "La Résine des Deux Marées",
  ] },
  { id: "lorient", city: "Lorient", names: [
    "Le Bocal Résineux", "Le Chanvre de l’Escalier", "Les Cales du CBD",
    "La Route des Terpènes", "Le Cargo des Fleurs", "Les Trichomes du Large",
  ] },
  { id: "fougeres", city: "Fougères", names: [
    "Le Chanvre des Douves", "La Fronde CBD", "Le Bocal des Fougères",
  ] },
  { id: "vitre", city: "Vitré", names: [
    "La Fleur des Tourelles", "Le Chanvre sous Charpente", "Le Guet des Terpènes",
  ] },
  { id: "redon", city: "Redon", names: [
    "Le Chanvre des Deux Rives", "Les Fleurs du Canal", "La Péniche aux Trichomes",
  ] },
  { id: "pontivy", city: "Pontivy", names: [
    "Le Bocal du Blavet", "Le Chanvre des Roches", "Les Fleurs du Halage",
  ] },
  { id: "morlaix", city: "Morlaix", names: [
    "Le Viaduc en Chanvre", "Les Terpènes du Dourduff", "La Maison aux Fleurs Hautes",
  ] },
  { id: "dinan", city: "Dinan", names: [
    "La Cabane au Chanvre", "Les Fleurs de la Rance", "La Pente aux Terpènes",
  ] },
  { id: "nantes", city: "Nantes", names: [
    "La Canopée Salée", "Le Hangar aux Fleurs", "Les Terpènes de Loire", "Le Bocal des Machines",
    "La Feuille de l’Estuaire", "Le Chanvre de la Prairie", "L’Orangerie CBD", "Le Trichome du Quai",
    "Les Fleurs de la Grue Jaune", "La Résine du Sable",
  ] },
  { id: "angers", city: "Angers", names: [
    "Les Fleurs du Tuffeau", "Le Chanvre du Schiste", "Le Bocal de la Maine",
    "La Feuille des Ardoises", "L’Orée des Terpènes", "Le Cellier Résine",
  ] },
  { id: "caen", city: "Caen", names: [
    "Le Chanvre de l’Orne", "La Canopée du Calcaire", "Les Fleurs sous les Voûtes", "Le Bocal du Bassin",
    "La Feuille des Abbesses", "La Plaine aux Trichomes", "Le Chanvre des Pommiers", "Les Terpènes d’Albâtre",
    "Le Coffre à Résine", "Le Jardin du CBD",
  ] },
] as const;
