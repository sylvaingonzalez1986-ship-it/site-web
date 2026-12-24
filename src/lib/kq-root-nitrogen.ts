export type KqRootPeriod = {
 samples:number; open:number; dry:number; wet:number; lowAir:number; slot:number; totals:[number,number,number];
};
export type KqRootAccess = { water:number; rawAir:number; galleryBonus:number; air:number; period?:KqRootPeriod };
export type KqRootNitrogen = {
 /** Frozen for all four nutrients. Absent on readings taken before this upgrade. */
 access?:KqRootAccess;
 /** Maximum usable points over a period with impaired access. */
 accessLimit?:number;
 at:string; demand:number; availableBefore:number; credited:number; taken:number; remaining:number;
 shortStreak:number; deficiencyActive:boolean; lastDoseAt?:string; surfaceTaken?:number;
 status:"covered"|"access-limited"|"short"|"deficient"|"recovering";
};

const states=["covered","access-limited","short","deficient","recovering"] as const;
const validDate=(v:unknown):v is string=>typeof v==="string"&&Number.isFinite(Date.parse(v));
export type KqRootMineral= Omit<KqRootNitrogen,"lastDoseAt"|"surfaceTaken"|"access">&{observedReturn:number};
export type KqRootPK={p:KqRootMineral;k:KqRootMineral};
function isReading(raw:unknown,max:number):raw is KqRootNitrogen {
 if(!raw||typeof raw!=="object")return false;
 const n=raw as KqRootNitrogen;
 const points=(v:unknown)=>typeof v==="number"&&Number.isSafeInteger(v)&&v>=0&&v<=max;
 return validDate(n.at)&&[n.demand,n.availableBefore,n.credited,n.taken,n.remaining,n.shortStreak].every(points)
  &&n.demand>0&&n.shortStreak<=2&&n.taken<=n.demand
  &&(n.accessLimit===undefined||points(n.accessLimit)&&n.accessLimit<n.demand&&n.taken<=n.accessLimit
    &&(n.taken===n.accessLimit)===(n.status==="access-limited"))
  &&(n.surfaceTaken===undefined||points(n.surfaceTaken)&&n.surfaceTaken<=n.taken
    &&n.surfaceTaken===Math.max(0,n.taken-n.availableBefore-n.credited))
  &&n.remaining===n.availableBefore+n.credited+(n.surfaceTaken??0)-n.taken&&typeof n.deficiencyActive==="boolean"
  &&states.includes(n.status)
  &&(n.status==="access-limited"?n.taken<=(n.accessLimit??0)&&n.shortStreak===0
    :n.status==="short"||n.status==="deficient"?n.taken<n.demand&&n.deficiencyActive===(n.status==="deficient")&&n.shortStreak>0
      :n.taken===n.demand&&!n.deficiencyActive&&n.shortStreak===0);
}
function validAccess(access:KqRootAccess,reading:KqRootNitrogen) {
 if(!access||typeof access!=="object")return false;
 const {water,rawAir,galleryBonus,air,period}=access;
 if(period!==undefined){
  if(!period||!Array.isArray(period.totals)||period.totals.length!==3)return false;
  const {samples,open,dry,wet,lowAir,slot,totals}=period;
  if(![samples,open,dry,wet,lowAir,slot,...totals].every(v=>Number.isSafeInteger(v)&&v>=0)
   ||samples<1||samples!==open+dry+wet+lowAir||samples>slot+1||totals[0]+totals[1]+totals[2]>slot)return false;
  const capacity=Math.round(reading.demand*open/samples);
  if(reading.accessLimit!==(capacity<reading.demand?capacity:undefined)
   ||(reading.status==="access-limited")!==(capacity<reading.demand&&reading.taken===capacity))return false;
 }else if(reading.accessLimit!==undefined||(reading.status==="access-limited")!==(water<42||water>=90||air<30))return false;
 return Number.isFinite(water)&&water>=0&&water<=100
  &&[rawAir,galleryBonus,air].every(v=>Number.isInteger(v)&&v>=0&&v<=100)
  &&galleryBonus<=6&&air===Math.min(100,rawAir+galleryBonus);
}
export function isKqRootNitrogen(n:unknown):n is KqRootNitrogen {
 // Several completed base deliveries may fall between two readings.
 return isReading(n,1_000_000_032)&&(n.access===undefined?n.accessLimit===undefined:validAccess(n.access,n))
  &&n.demand<=120&&n.credited%8===0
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
