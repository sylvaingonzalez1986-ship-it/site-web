import { beforeEach, expect, it, vi } from "vitest";

const fake = vi.hoisted(() => ({ identity:vi.fn(),allow:vi.fn(),rate:vi.fn(),log:vi.fn(),db:vi.fn(),run:vi.fn() }));
vi.mock("@/lib/customer-backend", () => ({ getCurrentCustomerSessionByBackend:fake.identity }));
vi.mock("@/lib/kanab-quest-player-request-access", () => ({ isKqPlayerIdentityEnabled:fake.allow }));
vi.mock("@/lib/security-rate-limit", () => ({ getRequestIp:()=>"127.0.0.1",hitRateLimit:fake.rate,logRateLimitRejection:fake.log }));
vi.mock("@/lib/supabase/admin", () => ({ createSupabaseServiceClient:fake.db }));
vi.mock("@/lib/kq-v8/depot.mjs", () => ({ createStore:vi.fn() }));
vi.mock("@/lib/kq-v8/service.mjs", () => ({ run:fake.run }));

import { arenaPublicPlayerKey } from "@/lib/arena-public-player-key";
import { GET, POST } from "./route";

const url = "https://tests.example/api/arena/placard/competition-v8";
const owner = "05eb3ec2-b39c-456e-a6ac-aa0f84517241";
const session = {customerId:owner,customer:{email:"player@example.test"}};
const post = () => POST(new Request(url,{method:"POST",headers:{origin:"https://tests.example"},body:JSON.stringify({action:"step"})}));

beforeEach(() => {
  vi.clearAllMocks(); fake.identity.mockResolvedValue(session);
  fake.allow.mockResolvedValue(true); fake.rate.mockResolvedValue({allowed:true});
});

it("refuse avant le stockage tant que l’identité n’est pas autorisée",async()=>{
  fake.allow.mockResolvedValue(false);
  expect((await post()).status).toBe(403);
  expect(fake.identity).toHaveBeenCalledExactlyOnceWith("identity");
  expect(fake.allow).toHaveBeenCalledExactlyOnceWith(session);
  expect(fake.rate).not.toHaveBeenCalled();
  expect(fake.db).not.toHaveBeenCalled();
  expect(fake.run).not.toHaveBeenCalled();
});

it("journalise la limite du championnat et ne lance pas de deuxième coup",async()=>{
  fake.rate.mockResolvedValue({allowed:false,retryAfterSeconds:22});
  const result = await post();
  expect(result.status).toBe(429);
  expect(result.headers.get("Retry-After")).toBe("22");
  expect(fake.log).toHaveBeenCalledExactlyOnceWith({
    endpoint:"POST /api/arena/placard/competition-v8",key:`kq:v8:${owner}:127.0.0.1`,ip:"127.0.0.1",
    retryAfterSeconds:22,windowSeconds:60,maxHits:45,
  });
  expect(fake.db).not.toHaveBeenCalled();
  expect(fake.run).not.toHaveBeenCalled();
});

it("refuse une lecture issue d’un onglet d’un autre compte",async()=>{
 const result=await GET(new Request(url+"?action=pulse",{headers:{"X-Kq-Objective-Owner":"other"}}));
 expect(result.status).toBe(409);expect(fake.db).not.toHaveBeenCalled();expect(fake.run).not.toHaveBeenCalled();
 fake.run.mockResolvedValue({day:"2026-12-24",total:null,now:0});
 const own=await GET(new Request(url+"?action=pulse",{headers:{"X-Kq-Objective-Owner":owner}}));
 expect(own.status).toBe(200);expect(own.headers.get("X-Kq-Objective-Owner")).toBe(owner);
});

it("refuse tout coup issu d'une préparation d'un autre compte avant débit, stockage ou limite",async()=>{
 const id=Number.parseInt(arenaPublicPlayerKey(owner).slice(0,13),16)+1;
 for(const action of ["start","step","reroll"]) {
  const request=new Request(url,{method:"POST",headers:{origin:"https://tests.example","X-Kq-Arena-Player":String(id+1)},body:JSON.stringify({action})});
  expect((await POST(request)).status).toBe(409);
 }
 expect(fake.rate).not.toHaveBeenCalled();expect(fake.db).not.toHaveBeenCalled();expect(fake.run).not.toHaveBeenCalled();
 fake.run.mockResolvedValue({});
 const same=new Request(url,{method:"POST",headers:{origin:"https://tests.example","X-Kq-Arena-Player":String(id)},body:JSON.stringify({action:"step"})});
 expect((await POST(same)).status).toBe(200);expect(fake.run).toHaveBeenCalledWith(undefined,expect.objectContaining({id,owner}),{action:"step"});
});
