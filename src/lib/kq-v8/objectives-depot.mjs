// La table existante est déjà lisible uniquement par le rôle serveur.
// Cette source ne possède aucune opération d'écriture.
import {ARENA_OBJECTIVE_LIMITS} from './objectives.mjs';

const {page,datesPerRequest,ownerDays}=ARENA_OBJECTIVE_LIMITS;

async function collect(build,max) {
  const rows=[];
  let expected=null;
  do {
    // Même si le budget restant est nul, une requête bornée vérifie
    // qu'aucune donnée ne manque. Ne jamais tronquer un compteur.
    const size=Math.max(1,Math.min(page,max-rows.length));
    const result=await build().order('day').order('owner_id').range(rows.length,rows.length+size-1);
    if(result.error || !Array.isArray(result.data) || !Number.isSafeInteger(result.count) ||
      result.count<0 || result.count>max || (expected!==null && result.count!==expected)) {
      throw new Error('Historique du championnat indisponible');
    }
    expected=result.count;
    if(result.data.length!==Math.min(size,expected-rows.length))throw new Error('Page du championnat incomplète');
    rows.push(...result.data);
  }while(rows.length<expected);
  return rows;
}

export function createArenaObjectiveSource(client) {
  const submitted=()=>client.from('kq_v8_attempts')
    .select('owner_id,day,entry,submitted_at',{count:'exact'}).not('submitted_at','is',null);
  return {
    own:(owner,liveDay)=>collect(()=>submitted().eq('owner_id',owner).lte('day',liveDay),ownerDays),
    async closed(dates,max) {
      const rows=[];
      for(let offset=0;offset<dates.length;offset+=datesPerRequest) {
        const batch=dates.slice(offset,offset+datesPerRequest);
        const next=await collect(()=>submitted().in('day',batch),max-rows.length);
        rows.push(...next);
      }
      return rows;
    }
  };
}
