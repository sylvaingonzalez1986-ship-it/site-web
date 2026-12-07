import {isExplicitRepair, priceStableStance, readStance} from './grounding.mjs';
const flat=s=>(s??'').normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().replace(/[’‘]/g,"'");
const topics=[
 {id:'acces-marche',person:'mika',
  subject:/\b(?:novel food|autorisation de mise sur le marche|licence pour vendre)\b/u,
  shape:/\b(?:petit\w*|gros|prix|cout\w*|euros?|precaution|licence|dossier|budget)\b/u,
  output:/\b(?:licence|dossier|cout\w*|budget|ferme|producteur\w*|tresorerie|acces|barriere|droit d'entree|frais|analyse\w*)\b/u,
  angle:"Réagis au coût d’entrée pour une petite ferme : par exemple, une dépense à avancer avant la première vente. Décris une conséquence concrète et hypothétique du point de vue du personnage. Ne confirme ni le montant cité, ni l’existence d’une licence, ni le statut légal d’une vente."},
 {id:'meteo', person:'luz', subject:/\b(pluie|meteo|averse\w*|orage\w*|intemperie\w*|coup de vent)\b/, shape:/\b(recolt\w*|rentr\w*|coup\w*|parcelle\w*|pret\w*|attend\w*|ramass\w*)\b/, output:/\b(recolt\w*|parcelle\w*|pret\w*|rentr\w*|pluie|meteo|averse\w*|orage\w*|sec|mur\w*)\b/, angle:"Réagis au choix de rentrer seulement ce qui est prêt, ou au moment choisi selon le texte. N’invente ni état des plants ni résultat météo."},
 {id:'remises', person:'anne', subject:/\b(promo\w*|remise\w*|soldes?|black friday|prix (?:barres?|final|de depart)|brad\w*)\b/, output:/\b(prix|tarif\w*|cout\w*|pay\w*|pot|total|ticket|panier|redu\w*|remis\w*|promo\w*|barr\w*|sold\w*|achete\w*|budget|econom\w*|€)\b/, angle:"Réagis à la position réellement exprimée sur la remise et au prix que tu paierais. Si le joueur cite quelqu’un, distingue sa position de celle qu’il cite."},
 {id:'composition',person:'elsa',subject:/\b(cbd fort|neo[ -]?cannabinoide\w*|cannabinoide\w* de synthese|pulveris\w*|composition|molecule\w*)\b/,output:/\b(fort|composition|contien\w*|document\w*|analyse\w*|labo|preuve\w*|molecule\w*|ajou\w*|ingredien\w*|verifi\w*|denomin\w*)\b/,angle:"Distingue ce qui est annoncé de ce qu’on sait du contenu. Ne déduis pas une molécule ou un effet d’un slogan."},
 {id:'volume',person:'mael',subject:/\b(grossiste|volume\w*|stock|au kilo|commande de gros)\b/,shape:/\b(boutique|shop|grossiste|reserve\w*|garde\w*|regulier\w*|tous les|tout le|reassor\w*|client\w*|disponib\w*|volume\w*)\b/,output:/\b(stock|kilo|quantite\w*|volume\w*|garde\w*|reste|regulier\w*|dispo\w*|reser\w*|tout le|place|boutique|habitu\w*|reassor\w*)\b/,angle:"Ça se joue sur ce qu'on promet et ce qu'on garde pour les habitués. Ne décide pas des quantités, du prix ou de l’accord à la place du joueur."},
];
const match=text=>topics.filter(t=>t.subject.test(text)&&(!t.shape||t.shape.test(text)));
const internal=/\b(?:jury|classement|points? xp|note du jury)\b/u;
const pilotCorrection=/\b(?:^non[, ]|ce que je dis|je (?:parle|disais) de|je voulais dire|je te corrige)\b/u;
const correction=/(?:^non(?:[, !.]|$)|\b(?:ce que je dis|je (?:parle|disais) d(?:e|u)|je voulais dire|je te corrige)\b)/u;

export function focusFor(post, exchange, unifiedThread=false) {
 const base=flat(post), last=flat(exchange?.player||post);
 const repairing=!!exchange&&(isExplicitRepair(exchange.player)||(unifiedThread?correction:pilotCorrection).test(last));
 const current=match(last), original=match(base);
 const focus=current.length===1?current[0]:null;
 const shift=!!(exchange&&focus&&!original.some(t=>t.id===focus.id)&&!isExplicitRepair(exchange.player));
 const referential=!!(exchange&&original.length===1&&current.length===0&&(repairing||last.split(/\s+/).length<=7));
 const topic=focus??(referential?original[0]:null);
 const point=referential&&isExplicitRepair(exchange.player)?post:(exchange?.player??post);
 const currentStance=readStance(point);
 // Carry the original point only on an explicit continuation of the comparison.
 // In particular, do not infer agreement if the player now defends promotions or changes subject.
 const comparePaidPrice=/\b(?:prix (?:paye|final|barre)|total (?:du panier|livre)|frais de port)\b/u.test(last)
   && !/\b(?:je prefere (?:les promos|une remise)|etiquett\w*|marge|prix (?:plus (?:haut|bas)|different))\b/u.test(last);
 const priorStance=unifiedThread&&exchange&&repairing&&!shift&&comparePaidPrice?readStance(post):null;
 const stance=unifiedThread&&(currentStance?.id==='prix-stable'||(!currentStance&&priorStance?.id==='prix-stable'))?priceStableStance:currentStance;
 return {topic,shift,repairing,stance,metaOnly:internal.test(last)&&!topic};
}

export function acceptsFocus(focus,text) {
 if(!focus?.topic) return true;
 const out=flat(text), {topic}=focus;
 if(!topic.output.test(out)) return false;
 // Veto obvious derailments, not every word outside this topic.
 return !topics.some(other=>other!==topic && other.subject.test(out) && !topic.subject.test(out) &&
   (other.id==='remises' || other.id==='composition' || other.id==='meteo'));
}
