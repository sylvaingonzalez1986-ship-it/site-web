import { beforeEach, describe, expect, it, vi } from "vitest";
const mocks=vi.hoisted(()=>({
 session:vi.fn(),access:vi.fn(),profile:vi.fn(),owned:vi.fn(),from:vi.fn(),rpc:vi.fn(),
}));
vi.mock("@/lib/customer-backend",()=>({getCurrentCustomerSessionByBackend:mocks.session}));
vi.mock("@/lib/kanab-quest-player-request-access",()=>({isKqPlayerIdentityEnabled:mocks.access}));
vi.mock("@/lib/supabase/arena-chanvrier-backend",()=>({getChanvrierProfile:mocks.profile}));
vi.mock("@/lib/supabase/kanab-quest-backend",()=>({getKqPlayerOwnedBuddies:mocks.owned}));
vi.mock("@/lib/supabase/admin",()=>({createSupabaseServiceClient:()=>({from:mocks.from,rpc:mocks.rpc})}));
import { GET } from "./route";
const owner="11111111-1111-4111-8111-111111111111";
const request=()=>new Request("https://example.invalid/api/account/club");
describe("private read-only club preview",()=>{
 beforeEach(()=>{vi.clearAllMocks();mocks.session.mockResolvedValue({customerId:owner,customer:{email:"fixture@example.invalid"}});mocks.access.mockResolvedValue(true);mocks.profile.mockResolvedValue(null);});
 it("rejects anonymous access before accessing game data",async()=>{
  mocks.session.mockResolvedValue(null);
  expect((await GET(request())).status).toBe(401);expect(mocks.profile).not.toHaveBeenCalled();expect(mocks.from).not.toHaveBeenCalled();
 });
 it("rejects account changes before reading game data",async()=>{
  const r=await GET(new Request("https://example.invalid/api/account/club",{headers:{"X-LCB-Club-Owner":"other"}}));expect(r.status).toBe(409);expect(mocks.profile).not.toHaveBeenCalled();expect(mocks.from).not.toHaveBeenCalled();
 });
 it("does not read profiles when game access is closed",async()=>{
  mocks.access.mockResolvedValue(false);
  const r=await GET(request());expect((await r.json()).player).toBe(false);expect(mocks.profile).not.toHaveBeenCalled();expect(mocks.from).not.toHaveBeenCalled();
 });
 it("does not create a player on opening a customer account",async()=>{
  const response=await GET(request());expect(response.headers.get("cache-control")).toContain("no-store");expect((await response.json()).player).toBe(false);expect(mocks.profile).toHaveBeenCalledWith(owner);expect(mocks.from).not.toHaveBeenCalled();
 });
 it("reads only the authenticated player's records and returns actual counts", async()=>{
  mocks.profile.mockResolvedValue({nickname:"Fixture"});
  const eq=vi.fn().mockReturnThis(),select=vi.fn().mockReturnThis();
  const run={select,eq,order:vi.fn().mockReturnThis(),limit:vi.fn().mockReturnThis(),maybeSingle:vi.fn().mockResolvedValue({data:null,error:null})};
  const notes={select:vi.fn().mockReturnThis(),eq:vi.fn().mockResolvedValue({count:2,error:null})};
  mocks.from.mockImplementation(table=>table==="kq_runs"?run:notes);
  mocks.owned.mockResolvedValue([{name:"Fixture Card",imageUrl:"/test.webp"}]);mocks.rpc.mockResolvedValue({data:{showcase:{badges:[],title:null},badges:[]},error:null});
  const response=await GET(request());expect(response.status).toBe(200);
  expect(await response.json()).toMatchObject({player:true,culture:null,album:{count:1},notes:2});
  expect(eq).toHaveBeenCalledWith("user_id",owner);expect(eq).toHaveBeenCalledWith("status","active");expect(eq).toHaveBeenCalledWith("beta_reset_archived",false);expect(notes.eq).toHaveBeenCalledWith("customer_id",owner);
  expect(mocks.owned).toHaveBeenCalledWith(owner);expect(mocks.rpc).toHaveBeenCalledOnce();expect(mocks.rpc).toHaveBeenCalledWith("rpc_chanvrier_progress",{p_user_id:owner});
 });
});
