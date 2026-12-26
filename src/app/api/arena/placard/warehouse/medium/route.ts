import {withKqMediumLabels} from "@/lib/supabase/kq-input-labels";
import {withKqBedPbi} from "@/lib/supabase/kq-bed-pbi-reading-backend";
import { NextResponse } from "next/server";
import { readRequestBody } from "@/lib/body-size-guard";
import { getCurrentCustomerSessionByBackend } from "@/lib/customer-backend";
import { isKqGameRequestEnabled } from "@/lib/kanab-quest-player-request-access";
import { getRequestIp, hitRateLimit, logRateLimitRejection } from "@/lib/security-rate-limit";
import { KQ_MEDIUM_ACCOUNT, parseKqMediumRequest } from "@/lib/kq-medium-recipes";
import { getKqWarehouseCare,getKqWarehouseCareWithClock } from "@/lib/supabase/kanab-quest-warehouse-care-backend";
import { settleKqIncidents } from "@/lib/supabase/kanab-quest-incidents-backend";
import { settleKqCultureCycles } from "@/lib/supabase/kanab-quest-culture-cycle-backend";
import { createSupabaseServiceClient } from "@/lib/supabase/admin";

export const runtime="nodejs";
const headers={"Cache-Control":"private, no-store, max-age=0"};
const feedback:Record<string,string>={
 kq_bed_companion_invalid:"Vérifie la plante, le contenant et l’emplacement.",
 kq_bed_companion_slot:"Cet emplacement est occupé ou trop près d’une autre plante.",
 kq_bed_companion_placement:"Choisis un point à la surface, entre les deux bords du bac.",
 kq_bed_fauna_placement_invalid:"Choisis un point valide à l’intérieur de la terre.",
 kq_bed_companion_capacity:"Les racines occupent déjà la place disponible. Essaie un pot séparé ou libère une place.",
 kq_bed_companion_missing:"Cette plante n’est plus dans le bac. Actualise le relevé.",
 kq_bed_companion_prune:"La plante est trop jeune ou en fin de vie pour être taillée.",
 kq_bed_companion_water:"Ce pot n’a pas besoin d’être arrosé maintenant.",
 kq_pot_retired:"Les pots en tissu ne sont plus en vente. Tes anciens pots restent en stock.",
 kq_bed_mix_invalid:"Vérifie les dosages par m² et laisse assez de terreau de base.",
 kq_bed_mix_quote_changed:"Le stock ou le tarif a changé. Calcule de nouveau le mélange.",
 kq_bed_mycorrhiza_roots:"Les conditions du jeu ne permettent plus cette action. Annule, puis actualise le relevé pour lire le motif.",
 kq_bed_mycorrhiza_stock:"Aucune dose d’inoculant disponible. Vérifie le stock et les livraisons.",
 kq_bed_mycorrhiza_exists:"Cette culture a déjà reçu son inoculant.",
 kq_bed_reinforce_population:"Il faut une colonie vivante confirmée pour la renforcer. Actualise le bac.",
 kq_bed_reinforce_capacity:"Cette colonie a atteint sa capacité. Rien n’a été débité.",
 kq_bed_reinforce_habitat:"Cette famille a besoin d’un paillage adapté avant le renfort.",
 kq_bed_arthropod_reseed_water:"Réhydrate ce bac sans le saturer avant d’y réintroduire des habitants.",
 kq_bed_arthropod_reseed_habitat:"Il faut un bac remis en état et un couvert adapté.",
 kq_bed_arthropod_reseed_population:"Cette famille n’est pas déclarée éteinte. Actualise le bac.",
 kq_bed_rest_unknown:"Ce bac n’a pas encore de relevé d’eau au repos.",
 kq_bed_rest_wet:"Ce bac est déjà suffisamment humide.",
 kq_bed_already:"Ce bac contient déjà du sol vivant ; il n’utilise plus de pots.",
 kq_bed_unavailable:"Ce bac n’est pas accessible ou une culture est en cours.",
 kq_bed_plan_changed:"Libère le pot ou le mélange réservé, ou actualise l’état du bac avant de confirmer.",
 kq_bed_feed_unused:"Cet apport n’est pas utile maintenant : vérifie la réserve et l’entretien.",
 kq_bed_worm_habitat:"Ce bac contient déjà des vers ou doit être remis en état.",
 kq_bed_woodlouse_habitat:"Il faut un paillage organique actif et un bac libre pour installer les cloportes.",
 kq_bed_pbi_missing:"Ce groupe n’est plus présent. Actualise le relevé pour vérifier les lâchers.",
 kq_bed_pbi_pending:"Attends le bilan du lâcher avant de déplacer le groupe.",
 kq_bed_relocate_individual:"Cet habitant n’est plus disponible. Actualise le relevé pour en choisir un autre.",
 kq_bed_relocate_last:"Le dernier habitant suivi de cette famille reste dans le bac.",
 kq_bed_no_colony_excess:"La population a changé : il n’y a plus d’excédent à retirer.",
 kq_bed_recycle_unavailable:"Les vers ne peuvent pas lancer ce recyclage. Vérifie les résidus, le couvert et l’apport en cours.",
 kq_bed_mulch_mix_invalid:"Le mélange doit réunir deux matières et couvrir exactement 100 % du bac.",
 kq_bed_mulch_empty:"Ce bac n’a plus de paillage à retirer.",
 kq_bed_mulch_present:"Un paillage est déjà en place ou le bac demande un entretien. Actualise le bac.",
 kq_bed_mulch_full:"Le paillage est plein. Attends que la décomposition libère de la place.",
 kq_bed_mulch_root_pending:"Un relevé racinaire est en attente. Actualise le bac, puis réessaie de compléter le paillage.",
 kq_bed_mulch_changed:"Le paillage ou la quantité à ajouter a changé. Actualise le bac avant de confirmer.",
 kq_bed_mulch_unavailable:"Ce paillage ne peut plus être complété. Actualise le bac pour vérifier son état.",
 kq_bed_topdress_present:"Attends la fin de la décomposition du dépôt en cours.",
 kq_bed_mulch_origin:"Cette façon d’obtenir le paillage n’est pas disponible.",
 player_tour_busy:"Ton personnage est en déplacement pour une tournée.",
 kq_bed_compost:"Il manque des doses libres de lombricompost dans ton stock.",
 kq_repot_zone:"Rempotage indisponible : vérifie la phase, le pot actuel et la réserve d’eau.",
 kq_repot_volume:"Choisis un pot plus grand pour rempoter.",
 kq_repot_mix:"Il faut le même mélange que celui du semis.",
 kq_pot_changed:"La zone ou sa réservation a changé. Actualise avant de confirmer.",
 kq_pot_substrate_reserved:"Libère le substrat réservé avant de changer de contenant.",
 kq_pot_stock:"Il manque des pots libres pour couvrir cette zone.",
 kq_olla_owned:"Tu possèdes déjà ce modèle.",
 kq_olla_busy:"Cette olla est encore en service ou n’est pas dans ton matériel.",
 kq_olla_zone:"Cette zone est trop grande, inactive ou inaccessible.",
 kq_olla_water:"La zone est assez humide ou déjà équipée d’une réserve qui se vide.",
 player_work_exhausted:"Ton personnage a utilisé ses heures pour cette journée de jeu.",
 kq_preparation_operator_busy:"Ton personnage est déjà pris par une autre intervention.",
 kq_medium_invalid:"Cette opération n’est pas valide.",
 kq_medium_replay:"Cette demande a déjà servi pour une autre opération.",
 kq_medium_profile:"Ouvre ton entrepôt avant d’accéder aux mélanges.",
 kq_medium_price:"Le prix a changé. Vérifie le nouvel affichage.",
 kq_medium_cash:"La trésorerie est insuffisante.",
 kq_medium_recipe:"La recette a changé. Actualise l’atelier avant de fabriquer.",
 kq_medium_tco_missing:"Achète la cuve TCO pour y transférer cet ingrédient.",
 kq_medium_stock:"Il manque du stock libre. Vérifie les volumes déjà réservés.",
 kq_medium_zone:"Cette zone est indisponible : choisis une zone libre et accessible.",
 kq_medium_zone_changed:"Cette zone ou sa réservation a changé. Actualise avant de confirmer.",
};
async function requestMedium(request?:Request,refreshHabitat=false) {
 const respond=(body:object,status=200,account?:string)=>NextResponse.json(body,{status,headers:account?{...headers,[KQ_MEDIUM_ACCOUNT]:account}:headers});
 if(!await isKqGameRequestEnabled())return respond({error:"Introuvable."},404);
 const session=await getCurrentCustomerSessionByBackend("identity");
 if(!session)return respond({error:"Non autorisé."},401);
 const account=session.customerId;
 let received:ReturnType<typeof parseKqMediumRequest>=null;
 if(request){
  if(!refreshHabitat&&request.headers.get(KQ_MEDIUM_ACCOUNT)!==account)return respond({error:"Le compte a changé. Recharge l’atelier."},409,account);
  const ip=getRequestIp(request),key=`kq-medium:${account}:${ip}`;
  const rate=await hitRateLimit({key,windowSeconds:60,maxHits:30});
  if(!rate.allowed){
   logRateLimitRejection({endpoint:refreshHabitat?"GET /api/arena/placard/warehouse/medium?habitat=1":"POST /api/arena/placard/warehouse/medium",key,ip,windowSeconds:60,maxHits:30,retryAfterSeconds:rate.retryAfterSeconds});
   return NextResponse.json({error:"Trop de demandes. Réessaie dans un instant."},{status:429,headers:{...headers,[KQ_MEDIUM_ACCOUNT]:account,"Retry-After":String(rate.retryAfterSeconds)}});
  }
 }
 if(request&&!refreshHabitat){
  if(Number(request.headers.get("Content-Length")??0)>4096)return respond({error:"Demande trop volumineuse."},413,account);
  const bounded=await readRequestBody(request); if(!bounded.ok)return bounded.response;
  received=parseKqMediumRequest(await bounded.body.json().catch(()=>null));
  if(!received)return respond({error:feedback.kq_medium_invalid},400,account);
 }
 try{
  // The explicit habitat view uses the same offline catch-up as Irrigation.
  // Settle already-authorized water orders before interpreting dry intervals.
  const action=received?.command.action;
  const movedIndividual=received?.command.action==="bed-fauna-relocate-one"||received?.command.action==="bed-fauna-remove-excess"?received.command:undefined;
  const withdrawnGroup=received?.command.action==="bed-pbi-withdraw"?received.command:undefined;
  const observation=refreshHabitat||movedIndividual||withdrawnGroup?await getKqWarehouseCareWithClock(account):undefined;
  if(withdrawnGroup&&observation)await settleKqIncidents(account,observation.clock);
  // Care already settles the cultivation clock before applying due water orders.
  if(!refreshHabitat&&(action?.startsWith("bed-olla-")||action?.startsWith("bed-companion-")||action==="bed-mulch"||action==="bed-mulch-mix"||action==="bed-mulch-topup"||action==="bed-topdress"||action==="bed-mulch-remove"||action==="bed-water-rest"||action==="bed-arthropod-reseed"||action==="bed-fauna-reseed"||action==="bed-fauna-reinforce"||action==="bed-mycorrhiza-inoculate"))await getKqWarehouseCare(account);
  if(action==="fill-olla"||action==="repot")await settleKqCultureCycles(account);
  const {data,error}=await createSupabaseServiceClient().rpc("rpc_kq_medium",{p_user_id:account,p_request_key:received?.requestKey??null,p_command:received?.command??null});
  if(error){
    const token=error.message.split(/[^a-z_]/).find(x=>Object.hasOwn(feedback,x));
    const ollaMessage=action?.startsWith("bed-olla-")&&token==="kq_olla_owned"?"Cette zone est déjà équipée d’ollas.":
      action?.startsWith("bed-olla-")&&token==="kq_olla_water"?"Réserve pleine ou relevé en attente. Actualise le bac.":undefined;
    const changedExcess=action==="bed-fauna-remove-excess"&&token==="kq_bed_plan_changed";
    const message=changedExcess?"Le nombre d’habitants a changé. Annule, actualise le bac et confirme le nouveau relevé.":withdrawnGroup&&token==="kq_bed_plan_changed"
      ?"Le relevé du bac a changé. Actualise-le, puis sélectionne de nouveau ce groupe." :ollaMessage??(token?feedback[token]:undefined);
    return message?respond({error:message},409,account):respond({error:"Atelier momentanément indisponible."},503,account);
  }
  if(!data)return respond({error:feedback.kq_medium_profile},409,account);
  const observedZone=withdrawnGroup?.zoneId??movedIndividual?.zoneId??(refreshHabitat&&request?new URL(request.url).searchParams.get("zone"):null);
  const snapshot=observedZone&&observedZone.length<=80?await withKqBedPbi(account,data,observedZone,observation?.clock):data;
  return respond(withKqMediumLabels(snapshot),200,account);
 }catch{return respond({error:"Atelier momentanément indisponible."},503,account);}
}
export async function GET(request:Request){const habitat=!!request&&new URL(request.url).searchParams.get("habitat")==="1";return habitat?requestMedium(request,true):requestMedium();}
export async function POST(request:Request){return requestMedium(request);}
