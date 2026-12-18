export type KqRootNitrogen = {
 at:string; demand:number; availableBefore:number; credited:number; taken:number; remaining:number;
 shortStreak:number; deficiencyActive:boolean; lastDoseAt?:string; surfaceTaken?:number;
 status:"covered"|"access-limited"|"short"|"deficient"|"recovering";
};

const states=["covered","access-limited","short","deficient","recovering"] as const;
const validDate=(v:unknown):v is string=>typeof v==="string"&&Number.isFinite(Date.parse(v));
export type KqRootMineral= Omit<KqRootNitrogen,"lastDoseAt"|"surfaceTaken">&{observedReturn:number};
export type KqRootPK={p:KqRootMineral;k:KqRootMineral};
function isReading(raw:unknown,max:number):raw is KqRootNitrogen {
 if(!raw||typeof raw!=="object")return false;
 const n=raw as KqRootNitrogen;
 const points=(v:unknown)=>typeof v==="number"&&Number.isSafeInteger(v)&&v>=0&&v<=max;
 return validDate(n.at)&&[n.demand,n.availableBefore,n.credited,n.taken,n.remaining,n.shortStreak].every(points)
  &&n.demand>0&&n.shortStreak<=2&&n.taken<=n.demand
  &&(n.surfaceTaken===undefined||points(n.surfaceTaken)&&n.surfaceTaken<=n.taken
    &&n.surfaceTaken===Math.max(0,n.taken-n.availableBefore-n.credited))
  &&n.remaining===n.availableBefore+n.credited+(n.surfaceTaken??0)-n.taken&&typeof n.deficiencyActive==="boolean"
  &&states.includes(n.status)
  &&(n.status==="access-limited"?n.taken===0&&n.shortStreak===0
    :n.status==="short"||n.status==="deficient"?n.taken<n.demand&&n.deficiencyActive===(n.status==="deficient")&&n.shortStreak>0
      :n.taken===n.demand&&!n.deficiencyActive&&n.shortStreak===0);
}
export function isKqRootNitrogen(n:unknown):n is KqRootNitrogen {
 // Several completed base deliveries may fall between two readings.
 return isReading(n,1_000_000_032)&&n.demand<=120&&n.credited%8===0
  &&(n.lastDoseAt===undefined||validDate(n.lastDoseAt)&&Date.parse(n.lastDoseAt)<=Date.parse(n.at))
  &&(n.credited===0||!!n.lastDoseAt);
}
export function isKqRootMineral(r:unknown,at:string):r is KqRootMineral {
 if(!isReading(r,1_000_000_032)||r.at!==at||r.surfaceTaken!==undefined)return false;
 const observed=(r as KqRootMineral).observedReturn;
 return Number.isSafeInteger(observed)&&observed>=0&&observed<=1_000_000_000&&r.credited<=observed;
}
export function isKqRootPK(raw:unknown,at:string):raw is KqRootPK {
 if(!raw||typeof raw!=="object")return false;
 const {p,k}=raw as KqRootPK;
 return isKqRootMineral(p,at)&&isKqRootMineral(k,at);
}
export function isKqRootMg(raw:unknown,at:string):raw is KqRootMineral {
 return isKqRootMineral(raw,at)&&raw.credited%3===0&&raw.observedReturn%3===0;
}

export const KQ_ROOT_N_LABEL={
 covered:"Besoin d’azote couvert",
 "access-limited":"Absorption freinée · eau ou aération",
 short:"Azote insuffisant · à surveiller",
 deficient:"Carence d’azote simulée",
 recovering:"Reprise · besoin d’azote couvert",
} as const;
