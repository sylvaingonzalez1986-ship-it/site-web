import {beforeEach,describe,expect,it,vi} from "vitest";
import {POST} from "./route";
import {KQ_MEDIUM_ACCOUNT} from "@/lib/kq-medium-recipes";

const m=vi.hoisted(()=>({session:vi.fn(),care:vi.fn(),settle:vi.fn(),rpc:vi.fn(),project:vi.fn()}));
vi.mock("@/lib/customer-backend",()=>({getCurrentCustomerSessionByBackend:m.session}));
vi.mock("@/lib/kanab-quest-player-request-access",()=>({isKqGameRequestEnabled:()=>true}));
vi.mock("@/lib/security-rate-limit",()=>({getRequestIp:()=>"test",hitRateLimit:()=>({allowed:true}),logRateLimitRejection:vi.fn()}));
vi.mock("@/lib/supabase/admin",()=>({createSupabaseServiceClient:()=>({rpc:m.rpc})}));
vi.mock("@/lib/supabase/kanab-quest-warehouse-care-backend",()=>({getKqWarehouseCare:vi.fn(),getKqWarehouseCareWithClock:m.care}));
vi.mock("@/lib/supabase/kanab-quest-culture-cycle-backend",()=>({settleKqCultureCycles:vi.fn()}));
vi.mock("@/lib/supabase/kanab-quest-incidents-backend",()=>({settleKqIncidents:m.settle}));
vi.mock("@/lib/supabase/kq-bed-pbi-reading-backend",()=>({withKqBedPbi:m.project}));

const owner="fictional-owner";
const requestKey="00000000-0000-4000-8000-000000000033";
const releaseKey="00000000-0000-4000-8000-000000000034";
const command={action:"bed-pbi-withdraw",zoneId:"bac",expectedRevision:9,releaseKey};
const clock={serverNow:"2026-12-17T12:00:00Z",businessStartedAt:"2026-12-12T12:00:00Z"};
const snapshot={livingSoil:{beds:{bac:{revision:10}}}};
const post=(account=owner,overrides:Record<string,unknown>={})=>POST(new Request("http://local.invalid/api/arena/placard/warehouse/medium",{
 method:"POST",headers:{[KQ_MEDIUM_ACCOUNT]:account,"Content-Type":"application/json"},body:JSON.stringify({requestKey,...command,...overrides}),
}));
beforeEach(()=>{
 vi.resetAllMocks();m.session.mockResolvedValue({customerId:owner});
 m.care.mockResolvedValue({clock});m.settle.mockResolvedValue(undefined);
 m.rpc.mockResolvedValue({data:snapshot,error:null});
 m.project.mockResolvedValue({...snapshot,selectedReleaseVisible:false});
});

describe("Retrait PBI par la vraie route du bac",()=>{
 it("rattrape les incidents, conserve le reçu exact et relit seulement le bac concerné",async()=>{
  for(let n=0;n<2;n++){
   const response=await post();expect(response.status).toBe(200);
   expect((await response.json()).selectedReleaseVisible).toBe(false);
  }
  expect(m.settle.mock.calls).toEqual([[owner,clock],[owner,clock]]);
  expect(m.rpc.mock.calls).toEqual(Array(2).fill(["rpc_kq_medium",{p_user_id:owner,p_request_key:requestKey,p_command:command}]));
  expect(m.settle.mock.invocationCallOrder[0]).toBeLessThan(m.rpc.mock.invocationCallOrder[0]);
  expect(m.project.mock.calls).toEqual([[owner,snapshot,"bac",clock],[owner,snapshot,"bac",clock]]);
 });
 it("refuse avant le débit si le compte a changé ou si le rattrapage échoue",async()=>{
  expect((await post("different")).status).toBe(409);
  expect(m.care).not.toHaveBeenCalled();
  m.settle.mockRejectedValueOnce(new Error("clock unavailable"));
  expect((await post()).status).toBe(503);
  expect(m.rpc).not.toHaveBeenCalled();
 });
 it("traduit les refus du serveur sans projeter de succès",async()=>{
  m.rpc.mockResolvedValueOnce({data:null,error:{message:"kq_bed_pbi_pending"}});
  const response=await post();
  expect(response.status).toBe(409);
  expect(await response.json()).toMatchObject({error:expect.stringMatching(/bilan/)});
  expect(m.project).not.toHaveBeenCalled();
 });
});
