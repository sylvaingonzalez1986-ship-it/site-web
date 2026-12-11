import {beforeEach,describe,expect,it,vi} from "vitest";

const deps=vi.hoisted(()=>({session:vi.fn(),care:vi.fn(),rpc:vi.fn(),rate:vi.fn(),log:vi.fn()}));
vi.mock("@/lib/customer-backend",()=>({getCurrentCustomerSessionByBackend:deps.session}));
vi.mock("@/lib/supabase/kanab-quest-warehouse-care-backend",()=>({getKqWarehouseCare:deps.care}));
vi.mock("@/lib/supabase/admin",()=>({createSupabaseServiceClient:()=>({rpc:deps.rpc})}));
vi.mock("@/lib/kanab-quest-player-request-access",()=>({isKqGameRequestEnabled:async()=>true}));
vi.mock("@/lib/security-rate-limit",()=>({getRequestIp:()=>"test",hitRateLimit:deps.rate,logRateLimitRejection:deps.log}));
import {GET} from "@/app/api/arena/placard/warehouse/medium/route";

const url="http://localhost/api/arena/placard/warehouse/medium";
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
});
