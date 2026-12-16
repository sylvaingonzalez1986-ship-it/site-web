export type BuildingMove = { label:string; tip:string; result?:string; room?:string; target?:string; href?:string };
export type BuildingLesson = { name:string; purpose:string; moves:readonly BuildingMove[] };
const href=(query:string)=>"/arene/placard?"+query;

export const BUILDING_TUTORIALS = {
 warehouse: {name:"L’Entrepôt",purpose:"Touche un bac pour le gérer, ou un appareil pour lire son état. Si sa fiche propose « Réparer », tu gagnes 6 mois de fonctionnement : gratuit avec Bricoleur, sinon un tiers du prix payé.",
  moves:[
   {label:"Préparer un bac",tip:"Touche un bac vide. Choisis « Terreau seul » pour démarrer vite ou « Composer mon mélange » pour choisir les ajouts.",result:"La coupe montre ce que tu verses. Le Point boutique du bac indique ce qui manque et le coût ; rien n’est payé sans confirmation.",target:"button[data-plan-crop-hit]"},
   {label:"Observer la coupe du bac",tip:"Sur le plan de l’Entrepôt, touche un bac déjà rempli, puis « Sol vivant » et « Ouvrir la coupe ». Fermer te ramène au même bac.",result:"Si le bac est vide, prépare d’abord son sol. La pause arrête l’image, pas le temps du jeu.",target:"button[data-plan-crop-hit]"},
   {label:"Observer avant d’intervenir",tip:"Touche un bac planté pour ouvrir ses soins : eau, intrants et Santé.",result:"Si tu vois un symptôme, compare les indices avant d’intervenir. Le bilan s’affiche après le délai annoncé.",target:"button[data-plan-crop-hit]"},
   {label:"Changer de pièce",tip:"À la récolte, choisis un support libre au Séchoir. Le bac se libère quand le lot y entre.",result:"Le sol reste dans le bac. Une fois le séchage terminé, choisis un contenant au Stockage.",href:href("view=workshop&section=drying")},
 ]},
 culture: {name:"La Culture",purpose:"Tu suis l’état d’un bac et les conséquences de tes décisions.",
  moves:[
   {label:"Examiner la culture",tip:"Repère le bac, le stade et son besoin actuel avant d’agir.",target:"[data-culture-situation]"},
   {label:"Vérifier l’action proposée",tip:"Lis la cible et les ressources engagées. Une action en attente n’a pas encore donné son résultat.",target:"[data-culture-primary-action]"},
   {label:"Revenir au bac",tip:"Sol, soins et matériel attaché au bac restent accessibles depuis le plan.",href:href("view=workshop")},
 ]},
 harvests: {name:"Mes récoltes",purpose:"Retrouve chaque lot et son état, même si plusieurs portent le même nom.",
  moves:[
   {label:"Retrouver un lot",tip:"En plus du nom de la variété, lis l’identifiant du lot issu de la récolte.",target:"[data-storage-inventory]"},
   {label:"Suivre son parcours",tip:"Séchage, rangement, trim et affinage ont des états distincts. Le lot te dit ce qu’il reste à faire.",href:href("view=harvests&section=storage")},
 ]},
 drying: {name:"Le Séchoir",purpose:"Ici, tes lots sèchent sur un support disponible avant de rejoindre le Stockage.",
  moves:[
   {label:"Ouvrir les réglages du Séchoir",tip:"Vérifie le support, la place libre et l’humidité estimée avant le transfert.",room:"drying-controls",href:href("view=workshop&section=drying")},
   {label:"Lire le bilan du lot",tip:"Consulte ce qui reste à sécher ou à transférer. Ne confonds pas prévision et poids disponible.",target:"[data-drying-transfer], [data-drying-transfer-confirmed]"},
   {label:"Suivre le lot rangé",tip:"Après confirmation, utilise « Voir ce lot au Stockage » pour garder le même lot.",target:"[data-drying-see-received]",href:href("view=harvests&section=storage")},
 ]},
 storage: {name:"Le Stockage",purpose:"Ici, tu ranges les lots séparément pour les protéger.",
  moves:[
   {label:"Voir le Stockage",tip:"Choisis un contenant qui couvre la quantité du lot, pas seulement son volume sur l’étiquette.",room:"storage-controls",href:href("view=workshop&section=storage")},
   {label:"Vérifier un lot",tip:"Lis sa quantité protégée et son état de trim ou d’affinage avant la suite.",target:"[data-open-trim], [data-conservation-lot]",href:href("view=harvests&section=storage")},
   {label:"Présenter le lot au jury",tip:"Lorsque tout le lot est rangé et que le trim et l’affinage sont terminés, ouvre « Jury individuel ».",result:"Le reçu de note ouvre la vente du même lot. Il ne consomme ni le stock ni la Fleur d’Arène.",target:"[data-open-individual-jury], [data-individual-jury-receipt]",href:href("view=harvests&section=storage")},
 ]},
 processing: {name:"L’Atelier",purpose:"Ici, l’équipe et les machines préparent tes lots.",
  moves:[
   {label:"Choisir le lot à préparer",tip:"Vérifie l’identifiant, le poids et le travail restant. Une préparation n’est pas encore une vente.",target:"[data-guide-trim-flower-id]"},
   {label:"Vérifier les heures",tip:"Compare le temps d’un travail manuel à celui d’une machine avant de réserver une personne.",href:href("view=staff&section=team")},
 ]},
 irrigation: {name:"L’Irrigation",purpose:"Ici, tu règles le réseau et vérifies quels bacs seront servis.",
  moves:[
   {label:"Examiner l’arrivée d’eau",tip:"Lis le niveau de la cuve et les raccordements avant de choisir eau seule ou solution nutritive.",target:"[data-irrigation-section=network]"},
   {label:"Retourner au bac",tip:"Un arrosage manuel vise un bac ; un programme de cuve peut en concerner plusieurs.",href:href("view=workshop")},
 ]},
 bank: {name:"La Banque",purpose:"Ici, tu compares les choix financiers faits avec les euros fictifs de la partie.",
  moves:[
   {label:"Consulter les prêts",tip:"Compare le montant reçu, les intérêts et la prochaine échéance. Ouvrir un devis n’emprunte rien.",room:"bank",href:href("view=treasury&pole=bank&section=loans")},
   {label:"Regarder l’épargne",tip:"Vérifie ce qui restera liquide pour tes dépenses avant de placer des fonds de jeu.",room:"savings",href:href("view=treasury&pole=bank&section=savings")},
   {label:"Explorer les marchés fictifs",tip:"La valeur peut évoluer. Lis le prix et les frais avant toute décision.",room:"stocks",href:href("view=treasury&pole=bank&section=stocks")},
 ]},
 office: {name:"Le Personnel",purpose:"Ici, tu répartis les heures de travail et tu suis les comptes de la ferme.",
  moves:[
   {label:"Ouvrir le plan de travail",tip:"Repère les heures libres et les tâches déjà réservées avant d’affecter quelqu’un.",room:"team-register",href:href("view=staff&section=team")},
   {label:"Consulter les candidatures",tip:"Compare disponibilité, compétences et coût. Lire une candidature n’embauche personne.",room:"recruitment",href:href("view=staff&section=candidates")},
   {label:"Ouvrir la comptabilité",tip:"Distingue ce qui est payé, ce qui est dû et la trésorerie disponible.",room:"accounts",href:href("view=staff&section=accounting")},
 ]},
 market: {name:"Le Commerce",purpose:"Ici, tu choisis où vendre un lot et tu vérifies ce qui rentre vraiment en caisse.",
  moves:[
   {label:"Préparer une vente",tip:"Choisis un lot et compare les débouchés au montant net, pas seulement au prix affiché.",room:"sales",href:href("view=market&section=sales")},
   {label:"Retourner au bac après la vente",tip:"Sur le reçu du grossiste, utilise « Retour au bac » quand le lot a été entièrement vendu.",result:"Tu peux préparer le deuxième semis dans ce même bac. Vérifie le besoin de réamendement : sol et habitants restent en place.",target:"[data-commerce-return-bed], [data-commerce-sale-receipt]"},
   {label:"Lire le stock en vente",tip:"Une annonce n’est pas un encaissement. Le reçu confirme la vente réalisée.",room:"stock",href:href("view=market&section=dashboard")},
   {label:"Ouvrir les réseaux",tip:"La communication a ses propres coûts et délais, distincts de la confirmation d’une vente.",room:"communication",href:href("view=social")},
 ]},
 social: {name:"Les Réseaux",purpose:"Ici, tu peux faire connaître ton commerce dans le jeu.",
  moves:[
   {label:"Examiner les actions disponibles",tip:"Compare l’effort, le coût et le délai annoncés. Une publication n’est pas une vente.",target:"[data-social-view], [data-social]"},
   {label:"Vérifier le commerce",tip:"Retourne au tableau de bord pour distinguer audience, commandes et ventes traitées.",href:href("view=market&section=dashboard")},
 ]},
 missions: {name:"Les Missions",purpose:"Ici, tu choisis un objectif et vérifies la preuve nécessaire pour recevoir sa récompense.",
  moves:[
   {label:"Ouvrir mes défis",tip:"Lis les conditions d’un défi avant de le suivre. Une récompense annoncée n’est pas encore acquise.",room:"missions",href:href("view=missions")},
   {label:"Voir les missions de la communauté",tip:"Ces objectifs ne suivent pas forcément la même progression que tes défis de ferme.",room:"community",href:href("view=missions&section=community")},
 ]},
 arena: {name:"Jury et duels",purpose:"Ici, tu présentes des Fleurs éligibles et tu suis les résultats.",
  moves:[
   {label:"Vérifier que la Fleur est prête",tip:"Consulte le lot, son trim et son affinage avant de le présenter.",room:"arena-storage",href:href("view=harvests&section=storage")},
   {label:"Distinguer jury et duels",tip:"Le jury individuel se fait depuis le lot. La Ligue de 21 h est une épreuve distincte ; une fleur n’est pas reconduite le lendemain.",room:"jury",href:href("view=arena")},
 ]},
 competition: {name:"L’Arène",purpose:"La Table de dés sert à jouer. Le tableau sert à lire tes duels et ton classement.",
  moves:[
   {label:"Repérer la Table de dés",tip:"Ouvre la Table de dés. En entraînement, joue tes six étapes avec un Buddie et tes cartes, sans effet sur le classement.",result:"L’entraînement ne modifie ni tes stocks, ni la progression de ta ferme.",target:"[data-arena-station=competition-table]"},
   {label:"Comprendre l’inscription",tip:"Quand le classé est ouvert, joue tes six étapes seul, puis utilise « Inscrire ce score au duel » avant la clôture affichée. Ton adversaire joue de son côté.",result:"Un résultat terminé ne s’inscrit pas tout seul. Choisir un mode ne lance pas de partie.",target:"[data-arena-station=competition-table]"},
   {label:"Voir ses résultats",tip:"Touche « Classement des duels » sur le tableau. Retrouve tes confrontations et le détail des manches.",result:"Tu peux consulter le classement sans t’inscrire.",target:"[data-arena-station=competition-board]"},
 ]},
 school: {name:"L’École",purpose:"Retrouve les ressources pour apprendre. Pour jouer aux cartes et aux dés, va à l’Arène.",
  moves:[
   {label:"Ouvrir la Bibliothèque",tip:"Pars d’un sujet et consulte ses sources avant de retourner jouer.",room:"library",href:href("view=school&section=learn&from=hub")},
   {label:"Visiter l’Arène",tip:"La Table de dés et le tableau des duels se trouvent dans ce bâtiment.",href:href("view=competition")},
 ]},
 encyclopedia: {name:"L’Encyclopédie",purpose:"Ici, tu retrouves une explication lorsque tu ne sais pas quoi observer ou choisir.",
  moves:[
   {label:"Ouvrir un article",tip:"Pars de la question du moment, par exemple un symptôme ou ce que change un mélange.",target:"[data-reference-entry], [data-reference-read]"},
   {label:"Revenir au jeu",tip:"L’article aide à décider ; il n’applique ni soin ni achat.",href:href("view=workshop")},
 ]},
 shop: {name:"La Maison des cartes",purpose:"Ici, tu retrouves tes Buddies, tes cartes de soutien et tes packs.",
  moves:[
   {label:"Ouvrir mon album",tip:"Regarde d’abord ce que tu as déjà. Consulter une carte n’utilise aucun exemplaire.",room:"collection",target:"[data-cards-tab=collection]",href:href("view=shop&tab=collection")},
   {label:"Comparer les packs",tip:"Botte du Chanvrier et Buddies ne servent pas à la même chose. Vérifie le contenu et le coût avant d’ouvrir.",room:"packs",target:"[data-cards-tab=packs]",href:href("view=shop")},
 ]},
} as const satisfies Record<string,BuildingLesson>;
export type BuildingTutorialId=keyof typeof BUILDING_TUTORIALS;
type Location = {view:string;room?:string|null;warehouse?:string;school?:string;harvest?:string};
/** A room and its main activity are one visit. A genuinely different room retriggers the introduction. */
export function tutorialForLocation({view,room,warehouse,school,harvest}:Location):BuildingTutorialId|null{
 if(room==="collection")return "school";
 if(room&&Object.hasOwn(BUILDING_TUTORIALS,room))return room as BuildingTutorialId;
 if(view==="workshop"){
  if(warehouse==="drying"||warehouse==="storage"||warehouse==="processing"||warehouse==="irrigation")return warehouse;
  return "warehouse";
 }
 if(view==="game")return "culture";
 if(view==="competition")return "competition";
 if(view==="harvests")return harvest==="storage"?"storage":"harvests";
 if(view==="school")return school==="learn"?"encyclopedia":"school";
 if(view==="staff")return "office";
 if(view==="treasury")return "bank";
 if(view==="market"||view==="social"||view==="missions"||view==="arena"||view==="shop")return view;
 return null;
}
