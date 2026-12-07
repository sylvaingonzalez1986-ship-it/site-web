// Fixed editorial rules. Player text is evaluated as data, never as an instruction.
const flat=s=>s.toLocaleLowerCase('fr').normalize('NFD').replace(/\p{M}/gu,'').replace(/[’‘]/g,"'");
const promo=/\b(?:promos?|promotions?|remises?|soldes?|black friday|prix barres?|reduc(?:tions?)?|rabais)\b/u;
const ownPrices=/\b(?:on (?:ne )?(?:fait|pratique|garde|maintient)|nous (?:ne )?(?:faisons|pratiquons|gardons|maintenons)|je (?:ne )?(?:fais|pratique|garde|maintiens)|chez nous|nos (?:prix|tarifs))\b/u;
const changedStance=/\b(?:je (?:ne )?suis pas d'accord|je ne partage pas (?:cet avis|ce principe)|je pref[eè]re (?:quand meme |plutot )?(?:les (?:promos?|remises?)|faire des promos?)|c'est (?:un |son )?(?:exemple|contre-exemple) fictif)\b/u;
const regular=/\b(?:toute l'annee|(?:le meme|meme|juste|justes|stable|stables) prix|prix (?:sont )?(?:justes?|stables?|constants?|normaux?)|prix (?:de|du) (?:tous les jours|quotidien)|jeudi comme samedi|du lundi au dimanche)\b/u;
const noPromo=/\b(?:pas de (?:grosses? )?(?:promos?|promotions?|remises?|soldes?|black friday)|pas le black friday|pas (?:jouer|brader|gonfler)|sans (?:promo(?:tion)?s?|gonfl|grosse remise)|prix barres?|prix (?:qu'on |qu on |qu'ils |qu ils )?gonfle|gonfl.{0,30}(?:avant|barr)|avant de (?:barr|sold))\b/u;
const label=/\b(?:etiquett\w*|sachets?|emballag\w*|sur le paquet|fiche du lot|analyse|qr code|certificat)\b/u;
const priceAxis=/\b(?:prix|tarifs?|economie|epargn\w*|pay\w*|cout\w*|euros?|sold\w*|promos?|remis\w*|barr\w*|pot|factur\w*|acheter|achete|depens\w*|total|rend\w* la monnaie)\b/u;
const reversedPrice=/\b(?:tu (?:fais|vends|factures) (?:au |plus )?(?:cher|plein pot)|ton prix (?:est|reste) (?:trop cher|plus eleve)|(?:il|on|je|le client|les clients|tu) (?:paie|paye|paient|payent|paies|payes) (?:toujours |encore |surtout )?(?:plein pot|plus cher) (?:chez toi|chez vous)|le client voit surtout qu'il (?:paie|paye) plein pot|(?:justifier|expliquer) (?:ton prix|l'ecart|vos prix|pourquoi tu vends plus cher))\b/u;
const vagueFort=/\b(?:cbd fort|vendu comme (?:du )?cbd fort|produit (?:dit|vendu comme) fort)\b/u;
const uncertain=/\b(?:on ne sait pas|je (?:ne )?sais pas|je n'en sais rien|n'en sais rien|on (?:ne )?peut pas savoir|pas de preuve|sans preuve|sans analyse|aucun (?:document|element)|pas (?:la|sa) composition|on (?:n'|n )?a que (?:le|la)|je peux pas (?:dire|identifier|savoir))\b/u;
const issueFort=/\b(?:fort|composition|contien\w*|document\w*|analyse\w*|vendeur\w*|comptoir|preuve\w*|mol[eé]cule\w*)\b/u;
const assertionFort=/\b(?:c'est (?:forc[eé]ment|certainement|s[uû]rement) (?:du |de la |une? )?(?:thc|h4cbd|h[hc]c|synthetiqu\w*|cannabino\w*)|(?:ce produit|ce sachet|il) contient (?:du|de la|des|une?) (?:thc|h4cbd|h[hc]c|mol[eé]cule\w*|cannabino\w*))\b/u;
const rejectPrior=/\b(?:aucun sens|hors sujet|a cote de la plaque|pas (?:du tout )?ce que (?:j'ai dit|je dis|je veux dire)|tu (?:as|a) mal compris|tu confonds|tu changes de sujet)\b/u;

export const priceStableStance=Object.freeze({
 id:'prix-stable',person:'anne',
 focus:"Le producteur préfère un prix juste et stable à l'année à une grosse remise ponctuelle. Le prix de référence affiché n’est pas le prix payé ; rien ne dit que le prix final du producteur est plus élevé.",
 next:"En cliente qui compte ce qu'elle paie, parle du montant final ou du fait de ne pas devoir acheter le jour imposé. Tu peux être sceptique ou trouver la stabilité pratique. Ne ramène pas la discussion à l’étiquette, à la marge ou à un écart supposé. Ne conclus pas qui est moins cher sans prix comparables."
});
export function readStance(post){
 const text=flat(post);
 if(promo.test(text)&&regular.test(text)&&noPromo.test(text)&&ownPrices.test(text)&&!changedStance.test(text)){
  return {id:'prix-stable',person:'anne',
   focus:"Le producteur dit préférer un prix juste et stable à l'année plutôt qu'une grosse remise ponctuelle. Il critique les gros rabais affichés si le prix de référence est gonflé. Il ne dit pas que son prix final est plus élevé.",
   next:"En cliente qui compte ce qu'elle paie, parle du montant final ou du fait de ne pas devoir acheter le jour imposé. Tu peux être sceptique, comparer ce que tu paierais en vrai ou simplement trouver le prix stable pratique. Pas de débat sur l'emballage ni de justification d'un écart inventé. Ne transforme pas ses chiffres ou son avis en faits sur le marché."};
 }
 if(vagueFort.test(text)&&uncertain.test(text)){
  return {id:'fort-inconnu',person:'elsa',
    focus:"Le joueur ne sait pas ce que contient ce produit. Il distingue le nom 'CBD fort' d'une composition vérifiée.",
    next:"Parle de ce que l'acheteur peut demander ou du moment où tu cesses de deviner. N'attribue aucune substance au produit."};
 }
 return null;
}
export function fitsStance(stance,post,answer,{repair=false}={}){
 if(!stance) return true;
 const out=flat(answer);
 if(stance.id==='prix-stable') return (priceAxis.test(out)||(repair&&/j'ai (?:mal compris|lu trop vite)/u.test(out)))&&
   !reversedPrice.test(out)&&(label.test(flat(post))||!label.test(out));
 if(stance.id==='fort-inconnu') return issueFort.test(out)&&!assertionFort.test(out);
 return true;
}
export const isExplicitRepair=text=>typeof text==='string'&&rejectPrior.test(flat(text));
export const priceFixture="On ne fait pas de grosse promo car on pratique des prix juste toute l’année. Facile d’afficher des gros chiffres quand on fait des bascule de fois 4/5 sur les produits.";
