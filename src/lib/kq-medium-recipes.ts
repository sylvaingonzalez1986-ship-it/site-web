import type {KqMycorrhizaReason} from "./kq-mycorrhiza-presentation";
import type {KqBedFoodWeb} from "./kq-bed-food-web";
import type {KqBedResources,ResourcePoints} from "./kq-bed-resources";
import type {KqCultureCycle} from "./kanab-quest-culture-cycle";
import type {KqBedIncidentNotice,KqBedPbiReading} from "./kq-bed-pbi-reading";
import type {KqBedPlacement} from "./kq-bed-companions";
import {isKqBedCompanionSpecies,type KqBedCompanion,type KqBedCompanionContainer,type KqBedCompanionOptions,type KqBedCompanionSpecies,type KqCompanionCutReading} from "./kq-bed-companions";
import {KQ_MULCH_LABELS,isKqMulchMixParts,type KqMulchMix,type KqMulchMixPart,type KqMulchCode,type KqMulchOption,type KqMulchNutrients,type KqMulchOrigin,type KqMulchTopUp} from "./kq-bed-mulch";
export const KQ_MEDIUM_ACCOUNT = "X-Kq-Medium-Account";
export const KQ_MEDIUM_ROUTE = "/api/arena/placard/warehouse/medium";
export type KqBedDosage = {verm:number;structure:number;compost:number;biochar:number};
export type KqBedMixProfile = {holding:number;air:number;dryRate:number;rootStress:number;reserve:number;excess:number;
 minerals?:Pick<KqBedResources,"available"|"slow">;
 scores:{fast:number;balanced:number;wet:number}};
// The bed spends one reserve point when a cycle closes. A surface
// amendment is eligible at reserve <= 2 after the mandatory tidy.
export function getKqBedCyclesBeforeFeed(reserve:number) {
 return Math.max(0,reserve-2);
}
export type KqBedMixCapacity = {capacityMlPerM2:number;minBaseMlPerM2:number;biocharMlPerGram:number;max:KqBedDosage};
export function getKqBedMixVolume(dosage:KqBedDosage,rules:KqBedMixCapacity) {
 const unitMl:KqBedDosage={verm:1000,structure:1000,compost:1000,biochar:rules.biocharMlPerGram};
 const keys=Object.keys(unitMl) as Array<keyof KqBedDosage>;
 const componentsMl=keys.reduce((total,k)=>total+Math.max(0,dosage[k])*unitMl[k],0);
 const maxNow=Object.fromEntries(keys.map(k=>[k,Math.min(rules.max[k],Math.max(0,
  Math.floor((rules.capacityMlPerM2-rules.minBaseMlPerM2-componentsMl+Math.max(0,dosage[k])*unitMl[k])/unitMl[k])))])) as KqBedDosage;
 const baseMl=rules.capacityMlPerM2-componentsMl;
 return {componentsMl,baseMl,maxNow,valid:keys.every(k=>Number.isSafeInteger(dosage[k])&&dosage[k]>=0&&dosage[k]<=maxNow[k])&&baseMl>=rules.minBaseMlPerM2};
}
export type KqBedMixQuote = {area:number;dosage:KqBedDosage;base:number;baseMl?:number;biocharVolumeMl?:number;volumeMl:number;costCents:number;available:boolean;
 zoneId:string;quoteKey:string;profile:KqBedMixProfile;
 rows:{code:string;required:number;onHand:number;packSize:number|null;packs:number;packCents:number|null;unit:"mL"|"g"}[]};
// Replacement value of the *used* quantities, prorated from the quoted
// shop packs. Never confuse this with the cash debit or historical cost.
export function getKqBedConsumedValue(rows:KqBedMixQuote["rows"]) {
 let value=0;
 const unpriced:string[]=[];
 for(const row of rows) {
  if(row.required<=0)continue;
  if(row.packSize===null||row.packSize<=0||row.packCents===null){
   unpriced.push(row.code);
  } else value+=row.required*row.packCents/row.packSize;
 }
 return {pricedCents:Math.round(value),unpriced};
}
export function isKqSameBedDosage(one:KqBedDosage,two:KqBedDosage) {
 return one.verm===two.verm&&one.structure===two.structure&&one.compost===two.compost&&one.biochar===two.biochar;
}
export type KqBedColony = {points:number;capacity:number;status:"absent"|"low"|"steady"|"excess"};
export const KQ_BED_WORM_GUILDS = ["epigeic","endogeic","anecic"] as const;
export type KqBedWormGuild = typeof KQ_BED_WORM_GUILDS[number];
export const KQ_BED_WORM_LABELS = {
 epigeic:{name:"Épigés",role:"Travaillent la litière et accélèrent sa transformation."},
 endogeic:{name:"Endogés",role:"Creusent dans la couche intermédiaire, même sans paillage."},
 anecic:{name:"Anéciques",role:"Ouvrent des galeries profondes sous couvert. L’eau s’y répartit plus vite."},
} as const;
export type KqBedPockets = {
 water:readonly [number,number,number]; worms:readonly [number,number,number];
 springtails:readonly [number,number,number]; woodlice:readonly [number,number,number];
 wormLayers?:Record<KqBedWormGuild,readonly [number,number,number]>;
};
export type KqBedFaunaRelease = KqBedPlacement & {introducedAt:string};
export type KqBedWorm = {id:number;age:number;health:number;layer:0|1|2;stage:"juvenile"|"adult";release?:KqBedFaunaRelease};
export type KqBedWormLife = Partial<Record<KqBedWormGuild,{animals:KqBedWorm[];births:number;deaths:number;serial?:number}>>;
export type KqBedArthropodKind = "springtails"|"woodlice";
export type KqBedArthropod = KqBedWorm & {activity:"refuge"|"litter"|"fragment"};
export type KqBedArthropodLife = Partial<Record<KqBedArthropodKind,{animals:KqBedArthropod[];births:number;deaths:number;serial?:number}>>;
export type KqBedGallerySegment = {id:string;x1:number;y1:number;x2:number;y2:number;progress:number;open:number;guild:KqBedWormGuild;inherited:boolean;actorId?:number};
export type KqBedHabitat = {
 foodWeb?:KqBedFoodWeb;
 active:boolean; pressure:"none"|"dry"|"air"; dry:number; air:number; balanced:number; samples:number;
 galleries?:{top:number;mid:number;deep:number}|null; gallerySegments?:readonly KqBedGallerySegment[]|null;
 restSamples?:number|null; restWaterMinutes?:number|null; restWateredAt?:string|null;
 wormLife?:KqBedWormLife|null; arthropodLife?:KqBedArthropodLife|null; mycelium?:readonly [number,number,number]|null;
 pockets?:KqBedPockets|null; pocketWater?:number|null;
 water:number|null; waterExact?:number|null; airIndex:number|null; wormAirBonus?:number|null; structure:number; dryNow:boolean; airNow:boolean;
};
export type KqBedDecomposers = {
 fungi:"absent"|"forming"|"active"|"slowed"; canIntroduce:boolean;
 breakdownUntil:string|null; breakdownMode:"fungi"|"both"|null;
};
export type KqBedPopulationGroup = KqBedWormGuild|KqBedArthropodKind;
export type KqBedPopulationObservation = "unknown"|"introduced"|"tracked"|"extinct"|"vacated"|"absent";
export type KqBedColonies = {observation?:Partial<Record<KqBedPopulationGroup,KqBedPopulationObservation>>;mulchFast?:boolean;wormGuilds?:Record<KqBedWormGuild,boolean>;woodlice?:KqBedColony;decomposers?:KqBedDecomposers;worms:KqBedColony;springtails:KqBedColony;recycleSteady:boolean;fastCompost:boolean;canRelocate:boolean;habitat?:KqBedHabitat};
export type KqBedNitrogen = {released:number;available:number;absorbed:number;threshold:number;lastSaved:boolean;tracking:boolean};
export type KqBedTimelineEvent = {kind:"mulch"|"mulch-topup"|"remove"|"water"|"sow"|"close"|"introduce"|"relocate"|"bed-companion-plant"|"bed-companion-prune"|"bed-companion-remove"|"bed-companion-water"|"basil-arrival-blocked";at:string;detail?:string;count?:number;from?:string;water?:number;waterLayers?:{before:[number,number,number];after:[number,number,number]};worms?:number;woodlice?:number;springtails?:number;cost?:{cents:number;minutes:number}};
export type KqBedTimelineCheckpoint = {at:string;water?:number;worms?:number;springtails?:number;woodlice?:number};
export type KqBedTimeline = {events:KqBedTimelineEvent[];checkpoint?:KqBedTimelineCheckpoint};
export type KqBedMycorrhiza = {runId:string;appliedAt:string;state:"inoculated"|"establishing"|"established"|"stalled"|"ended";progress:number;mobilizedP:number};
export type KqBedCultureObservation={runId:string;cycle:KqCultureCycle;at:string;nextDemandPermille?:number};
const TOPDRESS_MATERIALS: ReadonlySet<string> = new Set(["kitchen-compost","garden-greens","coffee-compost",
 "terralba-alfalfa","terralba-nettle","terralba-horsetail","terralba-comfrey"]);
export type KqLivingBed = { pbi?:KqBedPbiReading; incidentNotices?:KqBedIncidentNotice[]; area:number; volumeMl:number; revision:number; cycles:number; covered:boolean;
 resources?:KqBedResources;
 recyclingV3?:{pending:ResourcePoints;released:ResourcePoints;nextAt:string|null;awaiting:boolean};
 companionCuts?:KqCompanionCutReading;
 companionMineralReading?:{at:string;plants:{id:string;taken:ResourcePoints}[]};
 cultureObservation?:KqBedCultureObservation;
 mulchTopUp?:KqMulchTopUp|null;
 mulch?:{mix?:KqMulchMix|null;code:KqMulchCode;since:string;until:string;active:boolean}|null; mulchMatter?:number;
 timeline?:KqBedTimeline; cycleMemory?:(KqBedTimelineEvent&{runId?:string})[]; mycorrhiza?:KqBedMycorrhiza; mycorrhizaCanInoculate?:boolean; mycorrhizaReason?:KqMycorrhizaReason;
 faunaPlacements?:Partial<Record<KqBedWormGuild|KqBedArthropodKind,KqBedFaunaRelease>>; companions?:KqBedCompanion[]; companionLitter?:{fresh:number;fragments?:number;processed:number;nitrogenCredited?:number};
 nitrogen?:KqBedNitrogen;
 topdress?:{code:KqMulchCode;since:string;layer:{decomposedPercent:number;released:KqMulchNutrients;remaining:KqMulchNutrients}}|null;
 mulchNutrients?:{returned:KqMulchNutrients;layer:{decomposedPercent:number;reactive?:boolean;released:KqMulchNutrients;remaining:KqMulchNutrients}|null};
 springtails:boolean; worms?:boolean; colonies?:KqBedColonies; residueUnits?:number; wormHabitatReady?:boolean;
 feedSource?:"compost"|"residues"|null; feedCredit?:number|null; careDue:boolean; feedReadyAt:string|null; reserve:number; mix?:{dosage:KqBedDosage;base:number;profile:KqBedMixProfile}|null };
// A projection of the server snapshot, not an extra timer or nutrition loop.
export function getKqBedReservePanel(bed: Pick<KqLivingBed,"reserve"|"feedReadyAt"|"careDue">, running:boolean, compostReady:boolean) {
 const action=running?"running":bed.careDue?"tidy":bed.reserve===0&&bed.feedReadyAt?"wait":
  bed.reserve<=2&&!bed.feedReadyAt?(compostReady?"feed":"restock"):"sow";
 return {available:bed.reserve, pending:bed.feedReadyAt, action};
}
export function getKqSowingSoilStatus(living: KqMediumSnapshot["livingSoil"], zoneId: string) {
 const bed=living?.beds[zoneId];
 if(!bed)return living?.requiredZoneIds?.includes(zoneId)?"unfilled":"legacy";
 if(bed.careDue)return "tidy";
 return bed.reserve>0?"ready":"exhausted";
}
export type KqZoneOlla={litres:number;units:number;x:number;remainingMl:number};
export type KqMediumCommand =
 | {action:"bed-olla-install";zoneId:string;expectedRevision:number;litres:number;x:number;expectedCents:number}
 | {action:"bed-olla-refill";zoneId:string;expectedRevision:number}
 | { action:"bed-companion-plant"; zoneId:string; expectedRevision:number; species:KqBedCompanionSpecies; container:KqBedCompanionContainer; position:number; expectedPriceCents:number; placement?:KqBedPlacement }
 | { action:"bed-companion-prune"|"bed-companion-remove"|"bed-companion-water"; zoneId:string; expectedRevision:number; companionId:string; residueDisposition?:"keep"|"outside" }
 | { action:"bed-mix-quote"; zoneId:string; expectedArea:number; dosage:KqBedDosage }
 | { action:"bed-mix"; zoneId:string; expectedArea:number; dosage:KqBedDosage; quoteKey:string }
 | { action:"bed-fill"; zoneId:string; expectedArea:number; expectedCents:number }
 | { action:"bed-mulch"|"bed-mulch-store"|"bed-topdress"; zoneId:string; expectedRevision:number; material:KqMulchCode; origin:KqMulchOrigin; expectedCents:number; expectedMinutes:number }
 | { action:"bed-mulch-mix"; zoneId:string; expectedRevision:number; parts:[KqMulchMixPart,KqMulchMixPart]; expectedCents:number; expectedMinutes:number }
 | { action:"bed-mulch-topup"; zoneId:string; expectedRevision:number; expectedSince:string; expectedArea:number;
     expectedPercent:number; material:KqMulchCode; origin:KqMulchOrigin; expectedCents:number; expectedMinutes:number }
 | { action:"bed-mulch-remove"; zoneId:string; expectedRevision:number; expectedCents:0; expectedMinutes:number }
 | { action:"bed-mycorrhiza-inoculate"; zoneId:string; expectedRevision:number }
 | { action:"bed-fauna-reinforce"; zoneId:string; expectedRevision:number; kind:KqBedPopulationGroup; expectedCents:number; placement?:KqBedPlacement }
 | { action:"bed-pbi-withdraw"; zoneId:string; expectedRevision:number; releaseKey:string }
 | { action:"bed-fauna-remove-excess"; zoneId:string; expectedRevision:number; kind:"epigeic"|"springtails"|"woodlice"; expectedRemoval:number }
 | { action:"bed-fauna-relocate-one"; zoneId:string; expectedRevision:number; kind:KqBedPopulationGroup; individualId:number }
 | { action:"bed-fauna-reseed"; zoneId:string; expectedRevision:number; kind:KqBedPopulationGroup; expectedCents:number; expectedMinutes:number; placement?:KqBedPlacement }
 | { action:"bed-arthropod-reseed"; zoneId:string; expectedRevision:number; kind:KqBedArthropodKind; expectedCents:number; expectedMinutes:number; placement?:KqBedPlacement }
 | { action:"bed-water-rest"; zoneId:string; expectedRevision:number; expectedMinutes:number }
 | { action:"bed-tidy"; zoneId:string; expectedRevision:number; cover:boolean }
 | { action:"bed-feed"|"bed-remove"; zoneId:string; expectedRevision:number }
 | { action:"bed-recycle"|"bed-relocate-fauna"|"bed-woodlice"; zoneId:string; expectedRevision:number; placement?:KqBedPlacement }
 | { action:"bed-worms"; zoneId:string; expectedRevision:number; expectedCents:number; guild?:KqBedWormGuild; placement?:KqBedPlacement }
 | { action:"bed-fauna"; zoneId:string; expectedRevision:number; expectedCents:number; placement?:KqBedPlacement }
 | { action:"repot"; model:string; zoneId:string; expectedSource:string; expectedArea:number; lotId:string }
 | { action:"buy-pots"; offer:string; expectedCents:number }
 | { action:"reserve-pots"; model:string; zoneId:string; expectedArea:number }
 | { action:"cancel-pots"; model:string; zoneId:string }
 | { action:"buy-olla"; model:string; expectedCents:number }
 | { action:"fill-olla"; model:string; zoneId:string }
 | { action:"buy"; code:string; expectedCents:number }
 | { action:"buy-seed-kit"; expectedCents:number; quantity?:number }
 | { action:"transfer-kit"; code:"KIT-COMPOST"|"KIT-MOLASSES" }
 | { action:"blend"; recipe:string; batches:number; expectedRecipeRevision:number }
 | { action:"reserve"; zoneId:string; lotId:string; expectedArea:number }
 | { action:"cancel"; zoneId:string; lotId:string };
export type KqMediumRecipe = { name:string; outputMl:number; dryRatePercent:number; inputs:Record<string,number> };
export type KqMediumIngredient = { name:string; sourceId:number; sourceVariant:number; priceCents:number } &
 ({packMl:number;packGrams?:never}|{packGrams:number;packMl?:never});
export const getKqMediumPackQuantity=(ingredient:KqMediumIngredient)=>ingredient.packGrams??ingredient.packMl!;
export function formatKqMediumIngredientQuantity(count:number,ingredient?:KqMediumIngredient) {
 if(ingredient?.packGrams!==undefined) return count>=1000
   ? `${(count/1000).toLocaleString("fr-FR")} kg` : `${count.toLocaleString("fr-FR")} g`;
 return `${(count/1000).toLocaleString("fr-FR")} L`;
}
export type KqMediumSnapshot = {
 zoneOllas?:Record<string,{offers:{litres:number;units:number;priceCents:number;coverage:number}[];installed:KqZoneOlla|null}>;
 cashCents:number;
 livingSoil?:{ mlPerM2:number; springtailPriceCents:number; wormPriceCents?:number; faunaPricesPerM2?:boolean; activeFaunaPlacement?:boolean; activeFaunaReseed?:boolean; individualFaunaRelocation?:boolean; canVacateFauna?:boolean; faunaBulkRemoval?:boolean; pbiWithdrawal?:boolean; mycorrhizaAvailable?:boolean; faunaReinforcementCentsPerM2?:Record<KqBedPopulationGroup,number>; faunaReinforcementCaps?:Record<KqBedPopulationGroup,number>; compostFree:number; companionOptions?:KqBedCompanionOptions; requiredZoneIds?:string[]; mixCapacity?:KqBedMixCapacity; mulchOptions?:Record<KqMulchCode,KqMulchOption>; mulchStock?:Partial<Record<KqMulchCode,number>>; mulchMixAvailable?:boolean; mulchWorkMinutes?:number; mulchDuringCulture?:boolean; topdressAvailable?:boolean; beds:Record<string,KqLivingBed> };
 repot?:{zones:{id:string;name:string;sourceModel:string;quantity:number;workHours:number;seedRecipe:string;mediumRate:number}[];
   blendOptions:Record<string,{recipe:string;mediumRate:number}>;
   history:{zoneId:string;destModel:string;addedMl:number;workHours:number;at:string}[]};
 pots?:{models:Record<string,{name:string;mlPerPot:number;dryRatePercent:number;sideOpening?:boolean}>;
   offers:Record<string,{sourceId:number;sourceVariant:number;model:string;quantity:number;priceCents:number}>;
   stock:Record<string,{total:number;free:number}>;
   zones:Record<string,{nextModel:string|null;requiredMl:number;runningModel:string|null}>};
 olla?:{models:Record<string,{name:string;sourceId:number;sourceVariant:number;priceCents:number;capacityMl:number;fillLimitMlPerM2?:number;zoneMaxM2:number;gameSeconds:number}>;
   owned:Record<string,{busyUntil:string|null}>; zones:{id:string;water:number;target:number;area:number;waterMl:number}[];serverNow:string};
 rules: { revision:number; mlPerM2:number; maxBatches:number;
   ingredients:Record<string,KqMediumIngredient>;
   recipes:Record<string,KqMediumRecipe>;
   seedKit?:{name:string;sourceId:number;sourceVariant:number;priceCents:number;contents:Record<string,number>};
   kitComponents?:Record<string,string> };
 inventory:Record<string,number>;
 zones:{id:string;name:string;area:number;running:boolean;lotId:string|null;assignedMl:number|null;pendingArea:number|null;activeRatePercent:number|null}[];
 lots:{id:string;name:string;remainingMl:number;freeMl:number;dryRatePercent:number}[];
};
// Two 1.5 L references presently make the same game offer. The Wepot
// remains usable for a saved owner; the triangle is the displayed purchase.
export function isKqOllaListed(model: string, owned: boolean): boolean {
 return model !== "wepot-15" || owned;
}
const uuid=/^[a-f\d]{8}-[a-f\d]{4}-[a-f\d]{4}-[a-f\d]{4}-[a-f\d]{12}$/i;
const isUuid=(v:unknown):v is string=>typeof v==="string"&&uuid.test(v);
const id=(v:unknown):v is string=>typeof v==="string"&&v.trim().length>0&&v.length<=80;
const int=(v:unknown,min:number,max:number):v is number=>typeof v==="number"&&Number.isSafeInteger(v)&&v>=min&&v<=max;
export function parseKqMediumRequest(value:unknown):{requestKey:string; command:KqMediumCommand}|null {
 if(!value||typeof value!=="object"||Array.isArray(value))return null;
 const {requestKey,action,litres,x,code,expectedCents,recipe,batches,expectedRecipeRevision,zoneId,lotId,expectedArea,model,offer,expectedSource,expectedRevision,cover,dosage,quoteKey,expectedMinutes,material,origin,quantity,guild,kind,species,container,position,expectedPriceCents,companionId,individualId,expectedRemoval,releaseKey,placement:rawPlacement}=value as Record<string,unknown>;
 if(!isUuid(requestKey))return null;
 let placement:KqBedPlacement|undefined;
 if(rawPlacement!==undefined){
  if(!rawPlacement||typeof rawPlacement!=="object"||Array.isArray(rawPlacement))return null;
  const {x,layer,y}=rawPlacement as Record<string,unknown>;
  if(!int(x,60,940)||(layer!==0&&layer!==1&&layer!==2))return null;
  if(!["bed-companion-plant","bed-worms","bed-fauna","bed-woodlice","bed-arthropod-reseed","bed-fauna-reseed","bed-fauna-reinforce"].includes(action as string)
     ||action==="bed-companion-plant"&&layer!==0)return null;
  if(y!==undefined&&(!int(y,0,999)||Math.floor(y*3/1000)!==layer))return null;
  placement={x,layer,...(y===undefined?{}:{y})};
 }
 const placed=placement?{placement}:{};
 if((action==="bed-mix"||action==="bed-mix-quote")&&id(zoneId)&&int(expectedArea,1,1000)&&dosage&&typeof dosage==="object"&&!Array.isArray(dosage)){
  const {verm,structure,compost,biochar}=dosage as Record<string,unknown>;
  if(int(verm,0,150)&&int(structure,0,150)&&int(compost,0,150)&&int(biochar,0,3000)&&verm+structure+compost<=200){
   const blend={zoneId,expectedArea,dosage:{verm,structure,compost,biochar}};
   if(action==="bed-mix-quote")return {requestKey,command:{action,...blend}};
   if(typeof quoteKey==="string"&&/^[a-f0-9]{32}$/.test(quoteKey))return {requestKey,command:{action,...blend,quoteKey}};
  }
 }

 if(action==="bed-fill"&&id(zoneId)&&int(expectedArea,1,1000)&&int(expectedCents,0,100000000))return {requestKey,command:{action,zoneId,expectedArea,expectedCents}};
 if(id(zoneId)&&int(expectedRevision,1,2147483647)){
  if(action==="bed-olla-install"&&int(litres,3,12)&&litres%3===0&&int(x,60,940)&&int(expectedCents,1,10000000)
   &&Object.keys(value).length===7)return {requestKey,command:{action,zoneId,expectedRevision,litres,x,expectedCents}};
  if(action==="bed-olla-refill"&&Object.keys(value).length===4)return {requestKey,command:{action,zoneId,expectedRevision}};
  if(action==="bed-companion-plant"&&isKqBedCompanionSpecies(species)&&(container==="bed"||container==="pot"&&species!=="white-clover")
   &&int(position,0,3)&&int(expectedPriceCents,0,100000000))return {requestKey,command:{action,zoneId,expectedRevision,species,container,position,expectedPriceCents,...placed}};
  if((action==="bed-companion-prune"||action==="bed-companion-remove"||action==="bed-companion-water")&&isUuid(companionId)){
   const disposition=(value as Record<string,unknown>).residueDisposition;
   if(disposition!==undefined&&(action==="bed-companion-water"||(disposition!=="keep"&&disposition!=="outside")))return null;
   return {requestKey,command:{action,zoneId,expectedRevision,companionId,...(disposition===undefined?{}:{residueDisposition:disposition})}};
  }
  if(int(expectedMinutes,30,720)&&expectedMinutes%30===0&&int(expectedCents,0,100000000)){
   if(action==="bed-mulch-mix"){
    const {parts}=value as Record<string,unknown>;
    return isKqMulchMixParts(parts)&&Object.keys(value).length===7
     ?{requestKey,command:{action,zoneId,expectedRevision,parts,expectedCents,expectedMinutes}}:null;
   }
   if(action==="bed-mulch-topup"){
    const {expectedSince,expectedPercent}=value as Record<string,unknown>;
    // Keep the server timestamp verbatim, including PostgreSQL microseconds.
    if(typeof expectedSince!=="string"||!/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d{1,6})?(?:Z|[+-]\d\d:\d\d)$/.test(expectedSince)
     ||!Number.isFinite(Date.parse(expectedSince))
     ||!int(expectedArea,1,1000)||!int(expectedPercent,1,100)||typeof material!=="string"
     ||material==="jute"||!Object.hasOwn(KQ_MULCH_LABELS,material)
     ||(origin!=="stock"&&origin!=="buy"&&origin!=="collect")||Object.keys(value).length!==11)return null;
    return {requestKey,command:{action,zoneId,expectedRevision,expectedSince,expectedArea,expectedPercent,
     material:material as KqMulchCode,origin,expectedCents,expectedMinutes}};
   }
   if(action==="bed-mulch-remove"&&expectedCents===0)return {requestKey,command:{action,zoneId,expectedRevision,expectedCents,expectedMinutes}};
   if(action==="bed-topdress"&&typeof material==="string"&&TOPDRESS_MATERIALS.has(material)
    &&(origin==="buy"||origin==="collect"||origin==="stock")
    &&Object.keys(value).every(key=>["requestKey","action","zoneId","expectedRevision","material","origin","expectedCents","expectedMinutes"].includes(key)))
    return {requestKey,command:{action,zoneId,expectedRevision,material:material as KqMulchCode,origin,expectedCents,expectedMinutes}};
   if((action==="bed-mulch"||action==="bed-mulch-store")&&typeof material==="string"&&Object.hasOwn(KQ_MULCH_LABELS,material)
    &&(origin==="buy"||origin==="collect"||(origin==="stock"&&action==="bed-mulch")))
    return {requestKey,command:{action,zoneId,expectedRevision,material:material as KqMulchCode,origin,expectedCents,expectedMinutes}};
  }
  if(action==="bed-mycorrhiza-inoculate")return Object.keys(value).every(key=>["requestKey","action","zoneId","expectedRevision"].includes(key))
   ?{requestKey,command:{action,zoneId,expectedRevision}}:null;
  if(action==="bed-pbi-withdraw"&&isUuid(releaseKey)
   &&Object.keys(value).every(key=>["requestKey","action","zoneId","expectedRevision","releaseKey"].includes(key)))
   return {requestKey,command:{action,zoneId,expectedRevision,releaseKey:releaseKey.toLowerCase()}};
  if(action==="bed-fauna-remove-excess"&&(kind==="epigeic"||kind==="springtails"||kind==="woodlice")
   &&int(expectedRemoval,0,1000)&&Object.keys(value).every(key=>["requestKey","action","zoneId","expectedRevision","kind","expectedRemoval"].includes(key)))
   return {requestKey,command:{action,zoneId,expectedRevision,kind,expectedRemoval}};
  if(action==="bed-fauna-relocate-one"&&int(individualId,1,2147483647)
   &&(kind==="epigeic"||kind==="endogeic"||kind==="anecic"||kind==="springtails"||kind==="woodlice")
   &&Object.keys(value).every(key=>["requestKey","action","zoneId","expectedRevision","kind","individualId"].includes(key)))
   return {requestKey,command:{action,zoneId,expectedRevision,kind,individualId}};
  if(action==="bed-fauna-reinforce"&&placement&&int(expectedCents,1,10000000)
   &&(kind==="epigeic"||kind==="endogeic"||kind==="anecic"||kind==="springtails"||kind==="woodlice"))
   return {requestKey,command:{action,zoneId,expectedRevision,expectedCents,kind,placement}};
  if(action==="bed-fauna-reseed"&&placement&&int(expectedCents,0,10000000)&&int(expectedMinutes,0,30)
   &&(kind==="epigeic"||kind==="endogeic"||kind==="anecic"||kind==="springtails"||kind==="woodlice")
   &&expectedMinutes===(kind==="woodlice"?30:0))
   return {requestKey,command:{action,zoneId,expectedRevision,expectedCents,expectedMinutes,kind,placement}};
  if(action==="bed-arthropod-reseed"&&int(expectedCents,0,10000000)&&int(expectedMinutes,0,720)
   &&(kind==="springtails"||kind==="woodlice"))return {requestKey,command:{action,zoneId,expectedRevision,expectedCents,expectedMinutes,kind,...placed}};
  if(action==="bed-water-rest"&&int(expectedMinutes,30,720)&&expectedMinutes%30===0)return {requestKey,command:{action,zoneId,expectedRevision,expectedMinutes}};
  if(action==="bed-tidy"&&typeof cover==="boolean")return {requestKey,command:{action,zoneId,expectedRevision,cover}};
  if(action==="bed-feed"||action==="bed-remove"||action==="bed-recycle"||action==="bed-relocate-fauna"||action==="bed-woodlice")return {requestKey,command:{action,zoneId,expectedRevision,...placed}};
  if(action==="bed-fauna"&&int(expectedCents,1,10000000))return {requestKey,command:{action,zoneId,expectedRevision,expectedCents,...placed}};
  if(action==="bed-worms"&&int(expectedCents,1,10000000)){
   if(guild!==undefined&&guild!=="epigeic"&&guild!=="endogeic"&&guild!=="anecic")return null;
   return {requestKey,command:{action,zoneId,expectedRevision,expectedCents,...(guild?{guild}:{}),...placed}};
  }
 }
 if(action==="repot"&&id(model)&&id(zoneId)&&id(expectedSource)&&isUuid(lotId)&&int(expectedArea,1,1000))return {requestKey,command:{action,model,zoneId,expectedSource,expectedArea,lotId}};
 if(action==="buy-pots"&&id(offer)&&int(expectedCents,1,10000000))return {requestKey,command:{action,offer,expectedCents}};
 if(action==="reserve-pots"&&id(model)&&id(zoneId)&&int(expectedArea,1,1000))return {requestKey,command:{action,model,zoneId,expectedArea}};
 if(action==="cancel-pots"&&id(model)&&id(zoneId))return {requestKey,command:{action,model,zoneId}};
 if(action==="buy-olla"&&id(model)&&int(expectedCents,1,10000000))return {requestKey,command:{action,model,expectedCents}};
 if(action==="fill-olla"&&id(model)&&id(zoneId))return {requestKey,command:{action,model,zoneId}};
 if(action==="buy"&&id(code)&&int(expectedCents,1,10000000))return {requestKey,command:{action,code,expectedCents}};
 if(action==="buy-seed-kit"&&int(expectedCents,1,10000000)&&(quantity===undefined||int(quantity,1,5000)))
  return {requestKey,command:{action,expectedCents,...(quantity===undefined?{}:{quantity})}};
 if(action==="transfer-kit"&&(code==="KIT-COMPOST"||code==="KIT-MOLASSES"))return {requestKey,command:{action,code}};
 if(action==="blend"&&id(recipe)&&int(batches,1,20)&&int(expectedRecipeRevision,1,2147483647))return {requestKey,command:{action,recipe,batches,expectedRecipeRevision}};
 if(action==="reserve"&&id(zoneId)&&isUuid(lotId)&&int(expectedArea,1,1000))return {requestKey,command:{action,zoneId,lotId,expectedArea}};
 if(action==="cancel"&&id(zoneId)&&isUuid(lotId))return {requestKey,command:{action,zoneId,lotId}};
 return null;
}
