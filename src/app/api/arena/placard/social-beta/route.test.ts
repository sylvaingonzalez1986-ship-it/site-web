import { beforeEach, describe, expect, it, vi } from "vitest";
const account = vi.hoisted(() => ({ email: "tester@example.com", session: true }));
const { rate, log } = vi.hoisted(() => ({ rate: vi.fn(), log: vi.fn() }));
vi.mock("@/lib/customer-backend", () => ({ getCurrentCustomerSessionByBackend: async () => account.session ? { customerId: "test-id", customer: { email: account.email } } : null }));
vi.mock("@/lib/kanab-quest-player-request-access", () => ({ isKqGameRequestEnabled: async () => true }));
vi.mock("@/lib/kanab-quest-request-origin", () => ({ isKqSameOriginRequest: (r:Request) => r.headers.get("origin") === "https://game.test" }));
vi.mock("@/lib/security-rate-limit", () => ({ hitRateLimit: rate, getRequestIp: () => "127.0.0.1", logRateLimitRejection: log }));
import { GET, POST } from "./route";
const post = "La pluie revient vendredi. Je rentre ce qui est prêt jeudi, le reste attendra.";
function request(origin = "https://game.test", body:unknown = {post}) {
  return new Request("https://game.test/api/arena/placard/social-beta", { method:"POST", headers:{origin,"content-type":"application/json"}, body:JSON.stringify(body)});
}
const provider = vi.fn(async (url:string, init:RequestInit) => {
  const b = JSON.parse(String(init.body));
  expect(b.model).toBe("gpt-5.4");
  expect(JSON.parse(b.input).post).toBe(post);
  if(url.endsWith("input_tokens")) return Response.json({input_tokens:700});
  expect(b.store).toBe(false); expect(b.tools).toEqual([]);
  return Response.json({status:"completed",model:"gpt-5.4-2026-03-05",output:[{type:"message",role:"assistant",content:[{type:"output_text",text:"Rentre ce qui est prêt. Tout couper pour devancer la pluie, ce serait dommage."}]}]});
});
describe("private production beta", () => {
  beforeEach(() => {
    account.session = true; account.email = "tester@example.com";
    vi.stubEnv("ADMIN_ALLOWED_EMAILS", account.email);
    vi.stubEnv("KQ_SOCIAL_BETA_ENABLED","true");
    vi.stubEnv("KQ_SOCIAL_BETA_OPENAI_API_KEY","sk-fake-test-only");
    rate.mockReset().mockResolvedValue({allowed:true});
    log.mockClear(); provider.mockClear(); vi.stubGlobal("fetch", provider);
  });
  it("denies signed-out and non-beta users, and rejects an unrelated origin",async()=>{
    account.session=false;
    expect((await GET()).status).toBe(404);
    account.session=true; account.email="another@example.com";
    expect((await POST(request())).status).toBe(404);
    expect((await POST(request("https://unrelated.test"))).status).toBe(403);
    expect(provider).not.toHaveBeenCalled();
  });
  it("fails closed when the key is absent or the quota is exceeded",async()=>{
    vi.stubEnv("KQ_SOCIAL_BETA_OPENAI_API_KEY","");
    expect(await (await GET()).json()).toEqual({enabled:true,connected:false});
    expect((await POST(request())).status).toBe(503);
    vi.stubEnv("KQ_SOCIAL_BETA_OPENAI_API_KEY","sk-fake-test-only");
    rate.mockResolvedValueOnce({allowed:false, retryAfterSeconds: 31});
    const rejected = await POST(request());
    expect(rejected.status).toBe(429);
    expect(rejected.headers.get("Retry-After")).toBe("31");
    expect(log).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ key: "kq-social-beta:minute", retryAfterSeconds: 31 }));
    rate.mockRejectedValueOnce(new Error("quota storage offline"));
    expect((await POST(request())).status).toBe(503);
    expect(provider).not.toHaveBeenCalled();
  });
  it("makes one bounded response, with the right character and real model label",async()=>{
    const r=await POST(request());
    expect(r.status).toBe(200);
    expect(await r.json()).toMatchObject({kind:"reply",person:"luz",name:"Luz",model:"gpt-5.4-2026-03-05"});
    expect(provider).toHaveBeenCalledTimes(2);
  });
});
