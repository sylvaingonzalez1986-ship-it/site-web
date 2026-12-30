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
 it.each(["true","false"])("never processes the retired flower league (maintenance %s)",async maintenance=>{
   vi.stubEnv("CRON_SECRET","test-secret");
   vi.stubEnv("KQ_LOT_LEAGUE_ENABLED","true");
   vi.stubEnv("KQ_GAME_MAINTENANCE",maintenance);
   vi.stubEnv("KQ_COMPETITION_RANKED_ENABLED","false");
   expect(await (await GET(request("test-secret"))).json()).toEqual({status:"disabled"});
   expect(rpc).not.toHaveBeenCalled();
 });
});
