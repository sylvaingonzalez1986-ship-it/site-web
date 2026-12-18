import {getKqMulchQuote} from "../../src/lib/kq-bed-mulch";

// Owner-only demo. Reads recorded SQL witness values, not the live game or its clock.
const rules = {
  residues: [null,null,12,15,2,2,8,5,5],
  leaves: [500,105,10,12,2,2,6,3,7],
  straw: [450,90,16,18,1,1,2,2,9],
  chips: [650,150,30,10,2,1,1,1,2],
  "kitchen-compost": [650,60,14,7,3,2,8,6,7],
  "garden-greens": [null,45,8,6,1,2,5,2,6],
  "coffee-compost": [null,90,12,4,2,1,9,2,3],
  "terralba-alfalfa": [490,null,10,5,2,2,8,3,5],
  "terralba-nettle": [590,null,9,6,2,2,7,2,6],
  "terralba-horsetail": [690,null,15,9,1,1,1,1,3],
  "terralba-comfrey": [790,null,13,7,2,2,5,4,8],
  jute: [950,null,24,16,0,0,0,0,0],
};
export const privateSurfaceOptions = Object.fromEntries(Object.entries(rules).map(
  ([code,[priceCents,collectMinutes,days,slow,matter,food,n,p,k]])=>
    [code,{priceCents,collectMinutes,days,slow,matter,food,nutrients:{n,p,k}}]));
const zero = {n:0,p:0,k:0};
const add = (a,b) => ({n:a.n+b.n,p:a.p+b.p,k:a.k+b.k});
const tracks = code => ["leaves","straw","chips","kitchen-compost","garden-greens","coffee-compost","terralba-alfalfa","terralba-nettle","terralba-horsetail","terralba-comfrey"].includes(code);

export function createPrivateBedSurface(storage, witnesses, now=Date.now) {
  const key="kq-private-bed-surface-v1";
  const initial = () => ({stock:{residues:1,leaves:2,straw:2,chips:1,jute:1,"kitchen-compost":1,"garden-greens":1,"coffee-compost":1},work:720,spent:0,version:0,
    layer:null,returned:{...zero},sealedN:0,receipts:{}});
  let state;
  try { state=JSON.parse(storage.getItem(key) || "null") ?? initial(); state.stock={...initial().stock,...state.stock}; } catch { state=initial(); }
  const save = () => { try { storage.setItem(key,JSON.stringify(state)); } catch {} };
  const existing = (bed,water) => {
    const layer=state.layer;
    const due=layer?.wetAt!==null&&layer&&now()-layer.wetAt>=12000;
    const sample=due?witnesses.find(entry=>entry.code===layer.code)?.watered:null;
    const potential=layer?privateSurfaceOptions[layer.code].nutrients:null;
    const reading=sample??(layer&&layer.code!=="jute"?{reactive:true,decomposedPercent:0,released:zero,remaining:potential}:null);
    const released=reading?.released??zero;
    const n=state.sealedN+(tracks(layer?.code)?released.n:0);
    return {...bed,revision:bed.revision+state.version,covered:!!layer,
      mulch:layer?{code:layer.code,since:new Date(layer.placed).toISOString(),
        until:new Date(layer.placed+86400000*privateSurfaceOptions[layer.code].days).toISOString(),active:true}:null,
      mulchNutrients:{layer:reading,returned:add(state.returned,released)},
      nitrogen:{tracking:tracks(layer?.code)||state.sealedN>0,released:n,available:n,absorbed:0,threshold:12,lastSaved:false}};
  };
  function project(snapshot,zoneId,water,method,command) {
    const base=snapshot.livingSoil.beds[zoneId], area=base.area;
    const status={headers:{"X-Kq-Medium-Account":"journey-local-fixture"}};
    const reject=error=>Response.json({error},{...status,status:409});
    if (state.layer && state.layer.wetAt===null&&water>=42){state.layer.wetAt=now();save();}
    const read=()=>Response.json({...snapshot,cashCents:snapshot.cashCents-state.spent,livingSoil:{...snapshot.livingSoil,
      mulchOptions:privateSurfaceOptions,mulchStock:state.stock,mulchWorkMinutes:state.work,mulchDuringCulture:true,
      beds:{...snapshot.livingSoil.beds,[zoneId]:existing(base,water)}}},status);
    if(method==="GET")return read();
    if(method!=="POST"||command?.zoneId!==zoneId||typeof command.requestKey!=="string"||!["bed-mulch","bed-mulch-remove"].includes(command.action))
      return reject("Cet essai permet seulement de déposer ou de retirer un couvert sur le bac témoin.");
    const fingerprint=JSON.stringify(command);
    if(Object.hasOwn(state.receipts,command.requestKey))
      return state.receipts[command.requestKey]===fingerprint?read():reject("Ce reçu correspond à une autre demande.");
    if(command.expectedRevision!==base.revision+state.version)return reject("Le bac a changé. Actualise son relevé.");
    if(command.action==="bed-mulch") {
      const o=command.origin,code=command.material,rule=Object.hasOwn(privateSurfaceOptions,code)?privateSurfaceOptions[code]:null;
      const quote=rule&&["stock","buy","collect"].includes(o)?getKqMulchQuote(rule,area,o):null;
      if(state.layer||!quote||quote.minutes!==command.expectedMinutes||quote.cents!==command.expectedCents
        ||state.work<quote.minutes||snapshot.cashCents-state.spent<quote.cents||o==="stock"&&(state.stock[code]??0)<area)
        return reject("Le couvert ou la réserve a changé. Actualise le bac.");
      if(o==="stock")state.stock[code]-=area;
      state.spent+=quote.cents;state.work-=quote.minutes;
      state.layer={code,placed:now(),wetAt:water>=42?now():null};
    } else {
      const minutes=Math.ceil(area/2)*30;
      if(!state.layer||state.work<minutes||command.expectedMinutes!==minutes||command.expectedCents!==0)
        return reject("Il n’y a pas de couvert à retirer ou le temps manque.");
      const prior=existing(base,water);
      state.returned=prior.mulchNutrients.returned;
      state.sealedN=prior.nitrogen.released;
      state.layer=null;
      state.work-=minutes;
    }
    state.version++;
    state.receipts[command.requestKey]=fingerprint;
    save();
    return read();
  }
  return {project,reset:()=>storage.removeItem(key)};
}
