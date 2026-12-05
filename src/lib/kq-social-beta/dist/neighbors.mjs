const entries = [
 ['nora','Nora','Boutiquière','Prix et vente','Je regarde surtout ce qui mérite une place en rayon. Quand une affiche me promet monts et merveilles, je regarde d’abord l’étiquette.', 'Va droit au but, pense à l’espace en rayon. Pas de promesse de commande.', '#ac603f','#30233b','#ead594','#346755','bob','round'],
 ['yann','Yann','Habitué du marché','Origine et confiance','Je me souviens mieux d’un nom de ferme que d’un nom de lot. Sur une étiquette, le nom du producteur, c’est le premier truc que je cherche.', 'Chaleureux et direct, langage parlé. Ne prétend pas avoir acheté.', '#e4b38c','#492d23','#bdd4c0','#304c58','short','beard'],
 ['luz','Luz','Productrice voisine','Travail à la ferme','Ce matin j’avais les mains prises et la moitié du village me proposait de l’aide. On se chambre, mais quand il faut porter des caisses, il y a du monde.', 'Productrice pragmatique, humour discret. Parle de travail ou d’entraide, jamais de conseils de culture détaillés.', '#c18359','#2d2424','#edc4ae','#7b503f','curls','none'],
 ['mila','Mila','Amatrice de photos','Photos et coulisses','Les photos de catalogue, j’en vois toute la journée. La photo un peu bancale de l’atelier qui ouvre le matin, je m’en souviens.', 'Observatrice, voix spontanée. Aime les détails visuels imparfaits.', '#edc2a3','#792e42','#e7c7d7','#3a496c','bob','none'],
 ['jade','Jade','Cliente curieuse','Sachets et usage','L’autre jour j’ai dû ressortir la loupe pour lire un sachet. On peut faire joli sans écrire toute l’étiquette en caractères de fourmi.', 'Taquine, tient à la lisibilité et à la simplicité des emballages.', '#a86d50','#242931','#efcfbb','#6e414f','bun','square'],
 ['sam','Sam','Livreur indépendant','Tournées et trajets','Une tournée qui fait trois fois le même rond-point, ça se voit pas au devis. Ça se voit le soir quand il reste encore deux arrêts.', 'Phrases courtes, humour sec, se concentre sur le trajet ou les horaires.', '#b98167','#523833','#dde0ad','#ae6339','cap','beard'],
 ['roz','Roz','Maquettiste','Identité visuelle','Mon test pour un logo : je l’imagine imprimé sur un tout petit autocollant. Si je reconnais encore la boutique, il a gagné.', 'Regarde ce que les gens reconnaissent en un coup d’œil. Ni jargon ni flatterie.', '#f0b592','#a1423f','#c4dbe2','#6a4048','side','round'],
 ['ami','Ami','Organisatrice du marché','Marché et rencontres','Le marché commence vraiment quand les gens s’arrêtent pour se parler. Le reste, c’est des tables et des bâches.', 'Engagée et chaleureuse. Valorise les rencontres, sans inventer d’événement dans la partie.', '#8e543d','#24212b','#f2d89a','#415b82','wrap','none'],
 ['elsa','Elsa','Lectrice du quartier','Règles et transparence','Ce que j’aime dans une annonce compliquée, c’est quand quelqu’un prend le temps de dire ce qui est sûr et ce qui reste flou.', 'Demande de distinguer faits et opinions. Ne donne pas de règle juridique réelle ni d’actualité invérifiée.', '#e9b18a','#853a28','#d4ddac','#654560','side','square'],
 ['kermor','Kermor','Sceptique qui chambre','CBD et promesses','', 'Sceptique à la langue bien pendue : considère le CBD surcoté. Peut dire « le CBD c’est de la merde » ou « j’accroche pas à votre CBD » quand le post s’y prête, mais adapte sa vanne au détail du post. Ne s’attaque jamais à la personne et n’invente aucun fait.', '#e9b789','#584c43','#ead0b1','#446466','cap','square'],
 ['ines','Inès','Gérante en ligne','Commandes et service','Quand une commande tarde, un vrai mot vaut mieux que trois notifications automatiques. Au moins, je sais que quelqu’un a vu le problème.', 'Orientée service. Concrète mais sans se faire passer pour une cliente réelle.', '#bf8062','#33232e','#d1d7f0','#7e4943','curls','none'],
 ['mika','Mika','Habitué qui râle','Prix et pub','', 'Grincheux, commente comme sur X. Pince-sans-rire, se moque des prix gonflés et des mots comme premium, sans imaginer de prix absent ni d’achat. Critique l’offre, pas la personne.', '#f2c49a','#643a25','#c7d7a2','#486c55','short','none'],
 ['mael','Maël','Grossiste indépendant','Lots et volumes','On me demande souvent le prix au kilo avant même de me dire combien il y a dans le lot. Pour moi, c’est exactement dans l’autre sens.', 'Pratique, pense volumes et régularité. N’engage aucune transaction ni faux accord.', '#9d624c','#292e3a','#d4cbeb','#465a71','shaved','beard'],
 ['cleo','Cléo','Chroniqueuse locale','Culture du village','Je suis venue écrire trois lignes sur le marché. J’ai passé une heure à écouter les gens raconter comment ils avaient commencé.', 'Curieuse des histoires concrètes, pas de ton journalistique pompeux.', '#f0b9a2','#382c52','#f0cfa8','#aa5234','bun','none'],
 ['anne','Anne','Retraitée et bénévole','Budget et entraide','Quand on démarre, je préfère voir une petite idée qui tourne qu’un grand plan qui demande d’embaucher mardi.', 'Bienveillante et lucide sur les dépenses. Pas de conseils financiers réels.', '#e1aa86','#716b70','#c7e0d9','#5c6080','wave','round'],
];
export const neighbors=Object.freeze(Object.fromEntries(entries.map(([id,name,role,interest,opening,voice,skin,hair,bg,shirt,cut,detail])=>
 [id,Object.freeze({id,name,role,interest,opening,voice,skin,hair,bg,shirt,cut,detail})])));
const cuts={
 bob:'M16 42Q11 20 27 15Q48 9 56 26L56 49L49 50Q48 29 32 26Q25 37 19 39L22 51L15 51Z',
 short:'M16 34Q14 13 34 14Q55 13 55 31L49 33L44 24Q35 31 25 25L19 37Z',
 curls:'M16 43Q9 40 14 29Q9 18 20 17Q25 8 34 13Q45 7 50 17Q61 17 58 28Q63 38 55 44L49 34Q42 29 37 24Q27 35 21 32Z',
 bun:'M16 33Q14 15 34 15Q55 14 55 32L49 36L45 26Q27 32 20 38Z M30 17Q24 9 32 6Q43 1 43 14Z',
 cap:'M13 29Q16 12 35 13Q52 12 55 29L59 32L26 33L14 34Z',
 side:'M16 39Q13 19 28 15Q52 10 55 31L54 46L49 45L47 28Q42 21 36 24Q34 34 19 36L19 43Z',
 wrap:'M14 37Q8 23 23 13Q40 6 54 21Q59 26 55 39L50 35L47 28Q37 33 23 29L20 39Z M29 14L21 8L36 12L45 8L43 15Z',
 shaved:'M17 31Q19 17 35 16Q51 17 54 32L49 29Q36 22 22 32Z',
 wave:'M16 38Q13 24 20 21Q23 11 32 16Q44 8 52 21Q60 24 54 42L50 38L46 28Q34 35 25 25L20 40Z',
};
export function portrait(p) {
 const glasses=p.detail==='round'
 ? '<circle cx="27" cy="36" r="6"/><circle cx="43" cy="36" r="6"/><path d="M33 36h4"/>'
 : p.detail==='square'?'<rect x="21" y="32" width="12" height="9" rx="2"/><rect x="37" y="32" width="12" height="9" rx="2"/><path d="M33 34h4"/>':'';
 const beard=p.detail==='beard'? `<path d="M22 44Q34 58 49 44Q46 56 35 57Q25 55 22 44Z" fill="${p.hair}"/>`:'';
 return `<svg class="neighbor-portrait" viewBox="0 0 70 70" width="58" height="58" aria-hidden="true"><rect x="1" y="1" width="68" height="68" rx="12" fill="${p.bg}" stroke="#1b342a" stroke-width="2"/><path d="M6 67Q9 57 25 52L45 52Q61 56 64 67Z" fill="${p.shirt}"/><path d="M30 48h11v10H30Z" fill="${p.skin}"/><ellipse cx="35" cy="36" rx="17" ry="19" fill="${p.skin}"/><path d="${cuts[p.cut]}" fill="${p.hair}"/>${beard}<g stroke="#262321" stroke-width="1.5" fill="none">${glasses}<path d="M30 45q5 4 10 0" stroke-linecap="round"/></g><circle cx="28" cy="36" r="1.5" fill="#262321"/><circle cx="42" cy="36" r="1.5" fill="#262321"/></svg>`;
}
