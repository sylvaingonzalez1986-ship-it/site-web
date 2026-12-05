import { agents, classifyPost } from './agents-du-fil.mjs';

export function selectFollowers(post,digest,_sceneTitle="") {
  const interest=classifyPost(post);
  if (!interest.length) return [];
  const score=new Map(interest.map(x=>[x.domain,x.score]));
  // Specific wording overrides broad topic matches ("fiche du lot" vs "prix").
  const direct=[
    [/frais de (livraison|port)|prix livré|panier livré|coût (du port|livré)/i,'transport'],
    [/fiche du lot|numéro de lot|rapport d.analyse|certificat|\bcoa\b/i,'analyse'],
    [/gazy|arôme|odeur|poivr|diesel|skunk|boisé|foin/i,'nez'],
    [/cannabinoïde[s]? de synthèse|pulvéris/i,'synthese'],
  ].find(([pattern])=>pattern.test(post))?.[1];
  if(direct) score.set(direct,(score.get(direct)??0)+6);
  const number=offset=>parseInt(digest.slice(offset,offset+2),16)||0;
  const pool=Object.entries(agents).map(([id,a],i)=>{
    const relevance=a.domains.reduce((sum,d,rank)=>sum+(score.get(d)??0)*(3-rank),0);
    return {id,relevance,order:number(8+i*2),rare:a.mode==='rare'};
  }).filter(a=>a.relevance>0).sort((a,b)=>b.relevance-a.relevance||b.order-a.order);
  const regular=pool.filter(x=>!x.rare);
  const first=regular[0], second=regular.find(x=>x.id!==first?.id && x.relevance>=Math.max(1,(first?.relevance??0)/4));
  const critic=number(0)%5===0?pool.find(x=>x.rare):undefined;
  const selected=[first,critic??second].filter(Boolean);
  return selected.map((a,i)=>({
    id:a.id,
    allowQuestion:!a.rare && i===0 && number(4)%4===0,
    tone:a.rare?'critique':i===0?'complice':'conversation',
  }));
}
