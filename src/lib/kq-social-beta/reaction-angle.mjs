import {focusFor} from './focus.mjs';
import {readStance} from './grounding.mjs';
import {selectFollowers} from './feed-roster.mjs';

// Editorial cues, not replies. These only apply to unedited authored posts.
const angles={
  'Qui tient la caisse ?':[
    ['nora','Parle de ce qu’une petite boutique apporte au client si la ferme vend aussi en direct. Le nom sur le sachet est acquis, ne repars pas là-dessus.'],
    ['ines','Raconte ce qui se passe quand tu cherches une réponse après l’achat : à qui écris-tu si la boutique te renvoie vers un producteur que tu ne connais pas ?'],
  ],
  'Le devis sans nom':[
    ['mael','Explique la différence entre un débouché tous les mois et un engagement sur le volume. Ne répète pas la question du nom.'],
    ['roz','Propose une décision concrète à prendre sur le bon à tirer quand deux marques se partagent la face, sans répéter la promesse de Nora.'],
  ],
  '« Fort » sans le reste':[
    ['cleo','Prends position sur la manière de corriger publiquement le rapprochement entre les deux photos sans rediffuser le montage. Ne demande pas de nouveau la photo du dos.'],
    ['elsa','Distingue lire un dos de sachet et pouvoir rattacher un document au même lot. Ne prétends pas connaître le produit ni avoir obtenu un document.'],
  ],
  'La caisse au mauvais endroit':[
    ['luz','Explique ce que tu ferais dans l’atelier pour ne pas remettre la caisse en attente dans les départs. Ne raconte pas qu’un colis a été livré.'],
    ['sam','Prends le point de vue du transporteur : ce qui peut changer sur la tournée quand un départ est annulé. Ne promets pas de date.'],
  ],
};
export function planReaction({post,digest,scene,choice}) {
  const valid=[0,1].includes(choice)&&scene?.options?.[choice]===post;
  const prior=valid?scene.outcomes?.[choice]:undefined;
  const planned=valid?(scene.voice?.[choice]??(Object.hasOwn(angles,scene.title)&&angles[scene.title][choice])):null;
  if (planned && planned[0]!==prior?.who) {
    return {prior,person:{id:planned[0],tone:'conversation',allowQuestion:scene.title==='Qui tient la caisse ?'&&choice===0},angle:planned[1]};
  }
  const stance=valid?null:readStance(post);
  if (stance) return {prior,stance,person:{id:stance.person,tone:'conversation',allowQuestion:false}};
  const focus=valid?null:focusFor(post);
  if(focus?.metaOnly) return {prior};
  if(focus?.topic){
    const skeptic=focus.topic.id==='remises'&&parseInt(digest.slice(0,2),16)%5===0;
    return {prior,person:{id:skeptic?'mika':focus.topic.person,tone:skeptic?'critique':'conversation',allowQuestion:false}};
  }
  const eligible=selectFollowers(post,digest).filter(p=>p.id!==prior?.who);
  return {prior,person:eligible.find(p=>p.tone==='critique')??eligible[0]};
}

export function repeatsThread(text, lines) {
  const normalize=s=>s.toLocaleLowerCase('fr').normalize('NFD').replace(/\p{M}/gu,'');
  const tokens=s=>normalize(s).match(/[a-z0-9]{2,}/g)??[];
  const shingles=s=>{const words=tokens(s);return new Set(words.slice(3).map((_,i)=>words.slice(i,i+4).join(' ')));};
  const candidate=shingles(text);
  return lines.filter(Boolean).some(line=>{
    if (tokens(text).join(' ')===tokens(line).join(' ')) return true;
    const source=shingles(line);
    return candidate.size>=3&&[...candidate].filter(x=>source.has(x)).length/candidate.size>=.65;
  });
}
