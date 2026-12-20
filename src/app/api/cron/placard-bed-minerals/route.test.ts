import { afterEach, expect, it, vi } from "vitest";
import { GET } from "./route";

const doubles=vi.hoisted(()=>({rpc:vi.fn()}));
vi.mock("@/lib/supabase/admin",()=>({createSupabaseServiceClient:()=>doubles}));
const request=(token?:string)=>new Request("http://localhost/api/cron/placard-bed-minerals",{
 headers:token?{authorization:`Bearer ${token}`}:{}
});
afterEach(()=>{vi.unstubAllEnvs();doubles.rpc.mockReset();});

it("does not start any settlement without the cron authorization",async()=>{
 vi.stubEnv("CRON_SECRET","fixture-secret");
 expect((await GET(request())).status).toBe(401);
 expect((await GET(request("not-the-secret"))).status).toBe(401);
 expect(doubles.rpc).not.toHaveBeenCalled();
});
it("calls only the bounded readied settling batch and reports real partial failure",async()=>{
 vi.stubEnv("CRON_SECRET","fixture-secret");
 doubles.rpc.mockResolvedValue({data:{processedBeds:2,blockedBeds:1,failedBeds:0,ticks:5}});
 const response=await GET(request("fixture-secret"));
 expect(doubles.rpc).toHaveBeenCalledWith("rpc_kq_rest_companion_minerals_due",{p_limit:10});
 expect(response.status).toBe(503);
 expect(await response.json()).toMatchObject({status:"partial-failure",processedBeds:2,ticks:5});
 doubles.rpc.mockResolvedValue({data:{processedBeds:2,blockedBeds:0,failedBeds:0,ticks:9}});
 expect(await (await GET(request("fixture-secret"))).json()).toEqual({status:"failed"});
});
