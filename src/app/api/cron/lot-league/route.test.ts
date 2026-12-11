import { afterEach, describe, expect, it, vi } from "vitest";
import { GET } from "./route";

const { rpc } = vi.hoisted(() => ({ rpc: vi.fn() }));
vi.mock("@/lib/supabase/admin", () => ({ createSupabaseServiceClient: () => ({rpc}) }));

afterEach(()=>{ vi.unstubAllEnvs(); rpc.mockReset(); });
const request=(bearer:string)=>new Request("http://localhost/api/cron/lot-league",{headers:{authorization:`Bearer ${bearer}`}});

describe("league cron",()=>{
 it("does not touch the database without an authorized request or when disabled",async()=>{
   vi.stubEnv("CRON_SECRET","test-secret");
   vi.stubEnv("KQ_LOT_LEAGUE_ENABLED","false");
   expect((await GET(request("secret-wrong"))).status).toBe(401);
   expect(await (await GET(request("test-secret"))).json()).toEqual({status:"disabled"});
   expect(rpc).not.toHaveBeenCalled();
 });
 it("does not start any public evening during the admin preview",async()=>{
   vi.stubEnv("CRON_SECRET","test-secret");
   vi.stubEnv("KQ_LOT_LEAGUE_ENABLED","true");
   vi.stubEnv("KQ_GAME_MAINTENANCE","true");
   rpc.mockResolvedValueOnce({data:[]});
   expect(await (await GET(request("test-secret"))).json()).toEqual({admitted:0,decided:0});
   expect(rpc).toHaveBeenCalledExactlyOnceWith("rpc_kq_lot_league_pending",{p_limit:150});
 });
 it("settles only the dedicated league, in bounded batches",async()=>{
   vi.stubEnv("CRON_SECRET","test-secret");
   vi.stubEnv("KQ_LOT_LEAGUE_ENABLED","true");
   const lots=(id:string)=>({id,variety:"Lot",rulesVersion:2,stats:{appearance:80,aroma:80,vigor:80,mastery:80,regularity:80}});
   rpc.mockResolvedValueOnce({data:2}).mockResolvedValueOnce({data:[{season:"S1",a:lots("a"),b:lots("b")}]})
      .mockResolvedValueOnce({data:1});
   expect(await (await GET(request("test-secret"))).json()).toEqual({admitted:2,decided:1});
   expect(rpc.mock.calls.map(x=>x[0])).toEqual(["rpc_kq_lot_league_freeze","rpc_kq_lot_league_pending","rpc_kq_lot_league_write"]);
   expect(rpc.mock.calls[2][1].p_results[0]).toMatchObject({a:"a",b:"b",rounds:expect.any(Array)});
 });
});
