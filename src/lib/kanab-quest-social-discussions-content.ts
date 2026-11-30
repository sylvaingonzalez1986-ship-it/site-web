import type { KqSocialDiscussionCorpus } from "./kanab-quest-social-discussions-types";

const line = (authorId: string, text: string) => ({ authorId, text });
const choice = (id: string, label: string, authorId: string, text: string) => ({
  id, label, feedback: line(authorId, text),
});

export const KQ_SOCIAL_DISCUSSIONS: KqSocialDiscussionCorpus = {
  characters: [
    { id: "mila", name: "Mila", role: "Photographe du Quartier" },
    { id: "jade", name: "Jade", role: "Productrice, gardienne des échantillons" },
    { id: "noe", name: "Noé", role: "Producteur et bricoleur du dimanche" },
    { id: "ines", name: "Inès", role: "Bénévole à la permanence du quai" },
    { id: "sam", name: "Sami", role: "Client du marché et cuisinier amateur" },
    { id: "visitor", name: "Lou", role: "Apprentie à la voilerie" },
  ],
  arcs: [
    { id: "corde", title: "Le bout du quai", topic: "Fibres et cordages" },
    { id: "odeur", title: "Le nez de la table quatre", topic: "Odeurs et arômes" },
    { id: "feuille", title: "Hors cadre", topic: "Observation botanique" },
  ],
  threads: [
    {
      id: "corde-tiroir", arcId: "corde", authorId: "ines", title: "Une corde, deux écritures",
      body: "Dans le tiroir de la permanence, il y a un bout de corde gros comme mon pouce. Sur l’enveloppe, quelqu’un a écrit « quai nord ». Une autre main a ajouté « chanvre ? ». Samedi, je dois le mettre en vitrine. Je garde le point d’interrogation ?",
      replies: [line("visitor", "Garde aussi l’enveloppe. Au boulot, on reconnaît très bien le sac du patron. Ça ne nous a jamais dit qui avait fait la voile.")],
      choices: [
        choice("verso", "Il y a quelque chose au dos ?", "ines", "Attends… Oui ! Un numéro au crayon, près du rabat. Je sors le registre."),
        choice("legende", "J’écrirais les deux mentions telles quelles.", "ines", "Même le point d’interrogation aura droit à sa belle écriture. Je peux faire ça."),
        choice("humour", "Expose le tiroir, sa provenance est impeccable.", "ines", "Le tiroir a ses défenseurs. Depuis que je l’ai vidé, on me demande déjà de le rendre."),
      ],
    },
    {
      id: "odeur-table", arcId: "odeur", authorId: "sam", title: "La table quatre sent le dimanche",
      body: "Jade m’a tendu un bocal fermé, puis elle a soulevé le couvercle. J’ai dit « le zeste sur le gâteau de ma mère ». Sur sa fiche, la case fait deux centimètres. Je mets quoi dedans ?",
      replies: [line("jade", "Ça dépend. C’est le citron que tu reconnais ou le gâteau qui sort du four ? Je peux agrandir la case.")],
      choices: [
        choice("zeste", "Garde « zeste » et note le souvenir à côté.", "sam", "Ça tient. Et si ma mère passe au stand, elle saura quelle moitié lui revient."),
        choice("aveugle", "Que dit quelqu’un qui n’a pas entendu ta réponse ?", "jade", "Je replie la feuille. La prochaine personne aura le bocal et un bout de papier vierge."),
      ],
    },
    {
      id: "feuille-cadre", arcId: "feuille", authorId: "mila", title: "Ce qui manque au bord de la photo",
      body: "J’ai pris une photo d’une feuille de chanvre pour le panneau du jardin. Tout est net, jusqu’aux dents du bord. Noé me demande où elle tenait sur la tige. C’est précisément là que j’ai coupé l’image.",
      choices: [
        choice("large", "Tu as gardé la photo avant recadrage ?", "mila", "Le fichier entier dort sur ma carte. Pour une fois que mon incapacité à trier rend service."),
        choice("dessin", "Un croquis à côté aiderait à la situer.", "noe", "Je peux dessiner la tige. Pour le reste, il vaut mieux négocier avec quelqu’un qui sait dessiner une feuille."),
        choice("detail", "Garde aussi le détail, on voit chaque dent.", "mila", "Ah, quelqu’un pour ma photo coupée ! Je vais lui trouver une voisine qui montre le reste."),
      ],
    },
    {
      id: "corde-fibres", arcId: "corde", requires: { threadId: "corde-tiroir" }, authorId: "visitor", title: "Les deux bouts de Lou",
      body: "J’ai posé un morceau de tige de chanvre et une chute de cordage sur la table d’Inès. Les visiteurs peuvent toucher ceux-là. Pour le vieux bout, on va laisser ses brins tranquilles. Ils ont tenu jusque-là sans mes services.",
      lesson: { id: "formation-fibres-cordage", title: "Suivre la fibre de la tige au cordage", href: "/arene/placard?view=school&section=learn&module=history&passage=formation-fibres-cordage", quizId: "history", practiceFeedback: line("visitor", "On pourrait mettre ta question d’entraînement sur un rabat. Les gens soulèveraient le carton pour voir la coupe de la tige.") },
      recalls: [{ threadId: "corde-tiroir", choiceId: "verso", authorId: "ines", text: "Ton numéro au crayon m’a menée à une ligne du registre. Lou me tient la page pendant que je déchiffre." }],
      choices: [
        choice("toucher", "Je ferais toucher la tige avant la corde.", "visitor", "Ça me plaît. Je laisse dépasser le bord fibreux. On aura enfin une vitrine où les doigts sont les bienvenus."),
        choice("preuve", "Ton échantillon permet d’identifier le vieux bout ?", "visitor", "Ma chute, je l’ai coupée moi-même. Je peux te montrer comment les brins tournent sur les deux bouts. La case « matière » du carton d’Inès reste vide."),
      ],
    },
    {
      id: "odeur-deux-mots", arcId: "odeur", requires: { threadId: "odeur-table" }, authorId: "jade", title: "Trois nez autour d’un bocal",
      body: "J’ai déplié les papiers pour la photo. « Zeste », « écorce », « fond du sac de sport ». Sami pousse le troisième sous le bocal. Je laisse dépasser le coin. C’est celui que je voudrais faire préciser.",
      recalls: [{ threadId: "odeur-table", choiceId: "aveugle", authorId: "jade", text: "J’ai essayé ta feuille pliée. Personne n’a pu lire le mot du voisin avant de rendre son papier." }],
      lesson: { id: "formation-lire-une-odeur", title: "Du mot à la mesure", href: "/arene/placard?view=school&section=learn&module=molecules&passage=formation-lire-une-odeur", quizId: "molecules", practiceFeedback: line("sam", "J’ai lu la correction à table. Ma mère demande si « ça me rappelle » pourrait tenir sur la fiche. Trois mots, c’est dans nos moyens.") },
      choices: [
        choice("preciser", "Dans le sac, c’est le caoutchouc ou le linge humide ?", "sam", "Le caoutchouc ! C’était moi, le sac de sport. J’avais peur que Jade le prenne pour un avis sur son ménage."),
        choice("mesure", "Et si deux nez disent citron, ça suffit pour nommer la molécule ?", "jade", "Ça me donne deux personnes qui disent citron. Pour écrire un nom de molécule, il me faudrait une mesure d’une autre sorte."),
      ],
    },
    {
      id: "feuille-noeud", arcId: "feuille", requires: { threadId: "feuille-cadre" }, authorId: "noe", title: "La feuille a retrouvé son manche",
      body: "Sur le tirage entier, mon doigt peut partir de la tige et suivre la petite queue de la feuille. J’avais appelé ça « le manche » sur mon croquis. Le mot a fait le tour du jardin avant que j’aie le temps de le gommer.",
      replies: [line("ines", "Pétiole. J’ai appris le mot ce matin. Tu peux laisser « manche » au crayon pour ceux qui arrivent derrière moi.")],
      lesson: { id: "formation-observer-une-feuille", title: "Retrouver la feuille sur la tige", href: "/arene/placard?view=school&section=learn&module=plant&passage=formation-observer-une-feuille", quizId: "plant", practiceFeedback: line("noe", "En voyant le corrigé, j’ai trouvé où poser la pointe de mon crayon sur le dessin. C’était ça, le morceau qui me manquait.") },
      recalls: [{ threadId: "feuille-cadre", choiceId: "large", authorId: "mila", text: "Tu avais demandé l’original. C’est lui que Noé a sous le doigt. Il va finir par polir le papier." }],
      choices: [
        choice("suivre", "Je suivrais ce trait du doigt sur le panneau.", "noe", "Alors je vais écarter les deux feuilles du classeur. Entre la marge et les anneaux, même mon petit doigt se perd."),
        choice("nom", "À quel endroit je dois écrire « pétiole » ?", "ines", "Sur le petit trait qui relie la feuille à la tige. J’avais mis ma flèche sur la tige elle-même, il a fallu décaler la pointe."),
      ],
    },
    {
      id: "corde-vitrine", arcId: "corde", requires: { threadId: "corde-fibres" }, authorId: "ines", title: "Le nom retrouvé",
      body: "Le numéro de l’enveloppe correspond au don de Mme Le Bihan, ancienne voisine du quai nord. C’est son nom qui manquait en vitrine. La ligne suivante, « matière », est vide. J’ai remis le point d’interrogation et appelé sa fille pour l’ouverture.",
      recalls: [{ threadId: "corde-fibres", choiceId: "toucher", authorId: "visitor", text: "Ton idée de commencer par la tige marche. Un gamin l’a prise en premier et c’est sa grand-mère qui a voulu essayer après." }],
      choices: [choice("venir", "Qu’est-ce qu’en a dit sa fille ?", "ines", "Elle reconnaît surtout l’enveloppe. Sa mère gardait tout dans celles du loyer. Ça, personne n’aurait pu le lire dans notre registre.")],
    },
    {
      id: "odeur-carte", arcId: "odeur", requires: { threadId: "odeur-deux-mots" }, authorId: "sam", title: "Une case de plus",
      body: "La fiche neuve est arrivée. Chacun écrit « ça me rappelle… » et plie sa réponse. Jade les déplie quand tout le monde a fini de sentir. J’ai laissé mon gâteau sur la première fiche. Il me plaisait bien.",
      recalls: [{ threadId: "odeur-deux-mots", choiceId: "preciser", authorId: "sam", text: "Grâce à ta question, je peux écrire « caoutchouc » sans avoir à vider mon sac sur la table." }],
      choices: [choice("garder", "Tu me gardes une fiche vierge ?", "sam", "Dans le tiroir de la table quatre. Prends aussi le crayon court. Le grand roule jusqu’au stand de crêpes.")],
    },
    {
      id: "feuille-panneau", arcId: "feuille", requires: { threadId: "feuille-noeud" }, authorId: "mila", title: "Un panneau à deux distances",
      body: "De l’allée on voit la plante. À un pas, la feuille. En approchant le nez, on distingue les dents. J’ai gardé le premier tirage dans le coin. On l’accusait d’être une mauvaise photo, il était juste tout seul.",
      recalls: [{ threadId: "feuille-cadre", choiceId: "dessin", authorId: "noe", text: "Tu avais parlé de croquis. Mila a même gardé le mien. Elle dit que le tremblement du trait aide à le distinguer de la photo." }],
      choices: [],
    },
    {
      id: "tablier-poche", authorId: "visitor", title: "Avis aux propriétaires de poches",
      body: "J’ai repris la couture du tablier du stand de chanvre. Depuis hier, les pièces ne tombent plus par terre. Elles restent dans la doublure. J’ai cousu la poche à l’envers. Si vous me cherchez, je découds.",
      choices: [],
    },
    {
      id: "marche-monnaie", authorId: "noe", title: "Deux minutes pour une ardoise",
      body: "Sur mon ardoise, le prix des graines est lisible de l’autre côté du marché. L’unité, il faut se mettre à genoux. Sami s’est accroupi devant le stand. J’ai cru qu’il cherchait de la monnaie.",
      replies: [line("sam", "Je cherchais combien j’allais dépenser. Ma dignité, je la ramasserai au prochain marché.")],
      choices: [
        choice("unite", "Tu peux écrire « les 100 g » à côté du chiffre ?", "noe", "Il y a la place si j’efface la feuille que j’ai dessinée. Elle m’a pris plus de temps que le prix."),
        choice("essayer", "Je relirais l’ardoise depuis la file d’attente.", "sam", "Depuis ma place on voit surtout le dos de Noé. Je vais lui faire retourner l’ardoise pendant qu’il sert."),
      ],
    },
    {
      id: "photo-manches", authorId: "jade", title: "La photo avec les manches",
      body: "Mila m’a rendu les images où je trie des échantillons à l’atelier. J’aurais choisi celle où on voit mes mains. Elle préfère celle où je remonte mes manches. Je voudrais bien savoir ce qu’elle leur trouve, à mes manches.",
      replies: [line("mila", "Sur la première, le tri est fini. Sur l’autre, je vois le moment où tu décides de t’y mettre."), line("jade", "Si tu gardes celle-là, promets-moi au moins un tirage pour mon père. C’est sa chemise.")],
      choices: [choice("diptyque", "Et si tu envoyais les deux à ton père ?", "jade", "Je les glisserai dans la même enveloppe. Il retournera les deux pour voir si j’ai écrit derrière.")],
    },
  ],
};
