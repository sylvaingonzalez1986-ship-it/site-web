import {beforeEach,describe,expect,it,vi} from "vitest";

const deps=vi.hoisted(()=>({session:vi.fn(),care:vi.fn(),cycles:vi.fn(),rpc:vi.fn(),rate:vi.fn(),log:vi.fn()}));
vi.mock("@/lib/customer-backend",()=>({getCurrentCustomerSessionByBackend:deps.session}));
vi.mock("@/lib/supabase/kanab-quest-warehouse-care-backend",()=>({getKqWarehouseCare:deps.care,getKqWarehouseCareWithClock:deps.care}));
vi.mock("@/lib/supabase/kanab-quest-culture-cycle-backend",()=>({settleKqCultureCycles:deps.cycles}));
vi.mock("@/lib/supabase/admin",()=>({createSupabaseServiceClient:()=>({rpc:deps.rpc})}));
vi.mock("@/lib/kanab-quest-player-request-access",()=>({isKqGameRequestEnabled:async()=>true}));
vi.mock("@/lib/security-rate-limit",()=>({getRequestIp:()=>"test",hitRateLimit:deps.rate,logRateLimitRejection:deps.log}));
import {GET,POST} from "@/app/api/arena/placard/warehouse/medium/route";

import {KQ_MEDIUM_ACCOUNT} from "@/lib/kq-medium-recipes";

const url="http://localhost/api/arena/placard/warehouse/medium";
const topUp={action:"bed-mulch-topup",origin:"buy",material:"leaves",expectedCents:500,expectedMinutes:30,
 expectedSince:"2026-12-19T10:00:00.123456+00:00",expectedArea:1,expectedPercent:40};
describe("remise à jour des relevés du bac",()=>{
 beforeEach(()=>{
   vi.resetAllMocks();deps.rate.mockResolvedValue({allowed:true});deps.session.mockResolvedValue({customerId:"owner"});
   deps.care.mockResolvedValue({});deps.rpc.mockResolvedValue({data:{cashCents:10000},error:null});
 });
 it("termine les arrosages dus avant de lire l’historique, sans créer de commande de substrat",async()=>{
   const r=await GET(new Request(url+"?habitat=1"));
   expect(r.status).toBe(200);
   expect(deps.care).toHaveBeenCalledOnce();
   expect(deps.care).toHaveBeenCalledWith("owner");
   expect(deps.care.mock.invocationCallOrder[0]).toBeLessThan(deps.rpc.mock.invocationCallOrder[0]);
   expect(deps.rpc).toHaveBeenCalledWith("rpc_kq_medium",{p_user_id:"owner",p_request_key:null,p_command:null});
 });
 it.each([
   {action:"bed-olla-install",litres:6,x:450,expectedCents:2600},
   {action:"bed-olla-refill"},
   topUp,
   {action:"bed-topdress",origin:"collect",material:"garden-greens",expectedCents:0,expectedMinutes:90}
 ])("règle les arrosages avant $action et ne relance pas le calcul des cycles",async fields=>{
   const requestKey="4cbce7ad-f7d2-48c3-85ce-f215b4439772";
   const command={...fields,zoneId:"bac",expectedRevision:2};
   const post=()=>POST(new Request(url,{method:"POST",
     headers:{"Content-Type":"application/json",[KQ_MEDIUM_ACCOUNT]:"owner"},body:JSON.stringify({...command,requestKey})}));
   deps.care.mockRejectedValueOnce(new Error("offline"));
   expect((await post()).status).toBe(503);
   expect(deps.rpc).not.toHaveBeenCalled();
   deps.care.mockClear();
   expect((await post()).status).toBe(200);
   expect(deps.care).toHaveBeenCalledOnce();
   expect(deps.care.mock.invocationCallOrder[0]).toBeLessThan(deps.rpc.mock.invocationCallOrder[0]);
   expect(deps.cycles).not.toHaveBeenCalled();
   expect(deps.rpc).toHaveBeenCalledWith("rpc_kq_medium",{p_user_id:"owner",p_request_key:requestKey,p_command:command});
 });
 it("verrouille le compte et le devis du complément avant les soins et explique les refus du serveur",async()=>{
   const command={...topUp,zoneId:"bac",expectedRevision:2,requestKey:"4cbce7ad-f7d2-48c3-85ce-f215b4439772"};
   const post=(changes:object,account="owner")=>POST(new Request(url,{method:"POST",
    headers:{"Content-Type":"application/json",[KQ_MEDIUM_ACCOUNT]:account},body:JSON.stringify({...command,...changes})}));
   expect((await post({},"other")).status).toBe(409);
   for(const changed of [{expectedSince:undefined},{expectedSince:"2026"},{expectedSince:"hier"},{material:"jute"},
    {expectedPercent:0},{expectedPercent:101},{expectedPercent:2.5},{expectedArea:0},{expectedMinutes:1},
    {expectedCents:-1},{expectedRevision:undefined},{origin:"free"},{quantity:200}]){
    expect((await post(changed)).status).toBe(400);
   }
   expect(deps.care).not.toHaveBeenCalled();expect(deps.rpc).not.toHaveBeenCalled();
   for(const [code,label] of [["kq_bed_mulch_full","paillage est plein"],["kq_bed_mulch_changed","quantité"],
     ["kq_bed_mulch_root_pending","relevé racinaire est en attente. Actualise le bac"],
     ["kq_bed_mulch_unavailable","ne peut plus être complété"],["kq_medium_stock","stock libre"]]){
    deps.rpc.mockResolvedValueOnce({data:null,error:{message:code}});
    const response=await post({});
    expect(response.status).toBe(409);
    expect((await response.json()).error).toContain(label);
   }
 });
 it("sert le journal à deux lecteurs, sans régler la prochaine échéance de culture",async()=>{
   const snapshot={cashCents:10000,livingSoil:{beds:{bac:{timeline:{events:[{kind:"sow",at:"2026-12-14T08:30:00Z"}]}}}}};
   deps.rpc.mockResolvedValue({data:snapshot,error:null});
   // Simulate an overdue calendar path that would write if it were called.
   deps.care.mockImplementation(async()=>{throw new Error("Un rattrapage serait déclenché.");});
   const results=await Promise.all([GET(new Request(url)),GET(new Request(url))]);
   for(const r of results){expect(r.status).toBe(200);expect(await r.json()).toEqual(snapshot);}
   expect(deps.care).not.toHaveBeenCalled();
   expect(deps.rpc.mock.calls).toEqual(Array(2).fill(["rpc_kq_medium",{p_user_id:"owner",p_request_key:null,p_command:null}]));
 });
 it("ne met pas à jour l’arrosage pour une lecture du magasin, ni pour un visiteur anonyme",async()=>{
   expect((await GET(new Request(url))).status).toBe(200);
   deps.session.mockResolvedValue(null);
   expect((await GET(new Request(url+"?habitat=1"))).status).toBe(401);
   expect(deps.care).not.toHaveBeenCalled();
 });
 it("limite le rattrapage habitat avant de régler la moindre commande",async()=>{
   deps.rate.mockResolvedValue({allowed:false,retryAfterSeconds:17});
   const r=await GET(new Request(url+"?habitat=1"));
   expect(r.status).toBe(429);expect(r.headers.get("Retry-After")).toBe("17");
   expect(deps.log).toHaveBeenCalledOnce();
   expect(deps.care).not.toHaveBeenCalled();expect(deps.rpc).not.toHaveBeenCalled();
 });
 it("ne renvoie pas une estimation obsolète si l’arrosage n’a pas pu être réglé",async()=>{
   deps.care.mockRejectedValue(new Error("offline"));
   expect((await GET(new Request(url+"?habitat=1"))).status).toBe(503);
   expect(deps.rpc).not.toHaveBeenCalled();
 });
 it("accepte le geste d’arrosage au repos du bon compte et transmet la clé sans la modifier",async()=>{
   const requestKey="4cbce7ad-f7d2-48c3-85ce-f215b4439772",command={action:"bed-water-rest",zoneId:"bac",expectedRevision:2,expectedMinutes:30};
   const post=(account:string)=>POST(new Request(url,{method:"POST",
     headers:{"Content-Type":"application/json",[KQ_MEDIUM_ACCOUNT]:account},body:JSON.stringify({...command,requestKey})}));
   expect((await post("other")).status).toBe(409);
   expect(deps.care).not.toHaveBeenCalled();expect(deps.rpc).not.toHaveBeenCalled();
   expect((await post("owner")).status).toBe(200);
   expect(deps.care.mock.invocationCallOrder[0]).toBeLessThan(deps.rpc.mock.invocationCallOrder[0]);
   expect(deps.rpc).toHaveBeenCalledWith("rpc_kq_medium",{p_user_id:"owner",p_request_key:requestKey,p_command:command});
 });
 it("envoie le renfort de la bonne zone et du bon compte après les arrosages dus",async()=>{
   const requestKey="4cbce7ad-f7d2-48c3-85ce-f215b4439772";
   const command={action:"bed-fauna-reinforce",zoneId:"bac",kind:"epigeic",expectedRevision:2,expectedCents:1500,placement:{x:815,y:250,layer:0}};
   const post=(body:object,account="owner")=>POST(new Request(url,{method:"POST",
     headers:{"Content-Type":"application/json",[KQ_MEDIUM_ACCOUNT]:account},body:JSON.stringify({...body,requestKey})}));
   expect((await post(command,"other")).status).toBe(409);
   for(const changed of [{placement:undefined},{placement:{x:815,y:250,layer:2}},{kind:"aphid"},{expectedCents:0}]){
    expect((await post({...command,...changed})).status).toBe(400);
   }
   expect(deps.care).not.toHaveBeenCalled();expect(deps.rpc).not.toHaveBeenCalled();
   deps.rpc.mockResolvedValue({data:null,error:{message:"kq_bed_reinforce_capacity"}});
   const result=await post(command);
   expect(result.status).toBe(409);
   expect(await result.json()).toMatchObject({error:expect.stringMatching(/capacité.*Rien n’a été débité/)});
   expect(deps.care.mock.invocationCallOrder[0]).toBeLessThan(deps.rpc.mock.invocationCallOrder[0]);
   expect(deps.rpc).toHaveBeenCalledWith("rpc_kq_medium",{p_user_id:"owner",p_request_key:requestKey,p_command:command});
 });
 it("applique une dose seulement au bon compte et sans prix fourni par le client",async()=>{
   const requestKey="4cbce7ad-f7d2-48c3-85ce-f215b4439772";
   const command={action:"bed-mycorrhiza-inoculate",zoneId:"bac",expectedRevision:2};
   const post=(body:object,account="owner")=>POST(new Request(url,{method:"POST",
     headers:{"Content-Type":"application/json",[KQ_MEDIUM_ACCOUNT]:account},body:JSON.stringify({...body,requestKey})}));
   expect((await post(command,"other")).status).toBe(409);
   for(const changed of [{expectedRevision:undefined},{expectedRevision:-1},{expectedCents:0},{placement:{x:815,y:250,layer:0}}]){
    expect((await post({...command,...changed})).status).toBe(400);
   }
   expect(deps.care).not.toHaveBeenCalled();expect(deps.rpc).not.toHaveBeenCalled();
   deps.rpc.mockResolvedValue({data:null,error:{message:"kq_bed_mycorrhiza_stock"}});
   const result=await post(command);
   expect(result.status).toBe(409);
   expect(await result.json()).toMatchObject({error:expect.stringMatching(/Aucune dose.*stock/i)});
   expect(deps.care.mock.invocationCallOrder[0]).toBeLessThan(deps.rpc.mock.invocationCallOrder[0]);
   expect(deps.rpc).toHaveBeenCalledWith("rpc_kq_medium",{p_user_id:"owner",p_request_key:requestKey,p_command:command});
 });

});
