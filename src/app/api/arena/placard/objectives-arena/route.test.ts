import {beforeEach, expect, it, vi} from "vitest";
import {arenaPublicPlayerKey} from "@/lib/arena-public-player-key";

const fake=vi.hoisted(()=>({identity:vi.fn(),allow:vi.fn(),rate:vi.fn(),log:vi.fn(),db:vi.fn(),source:vi.fn(),read:vi.fn()}));
vi.mock("@/lib/customer-backend",()=>({getCurrentCustomerSessionByBackend:fake.identity}));
vi.mock("@/lib/kanab-quest-player-request-access",()=>({isKqPlayerIdentityEnabled:fake.allow}));
vi.mock("@/lib/security-rate-limit",()=>({getRequestIp:()=>"127.0.0.1",hitRateLimit:fake.rate,logRateLimitRejection:fake.log}));
vi.mock("@/lib/supabase/admin",()=>({createSupabaseServiceClient:fake.db}));
vi.mock("@/lib/kq-v8/objectives-depot.mjs",()=>({createArenaObjectiveSource:fake.source}));
vi.mock("@/lib/kq-v8/objectives.mjs",()=>({readArenaObjectives:fake.read}));

import {GET} from "./route";
const owner="05eb3ec2-b39c-456e-a6ac-aa0f84517241";
const session={customerId:owner};
const url="https://tests.example/api/arena/placard/objectives-arena";
const read=(suffix="")=>GET(new Request(url+suffix));
const result={days:5,buddies:4,wins:2,powers:1,podium:null};

beforeEach(()=>{
  vi.clearAllMocks();fake.identity.mockResolvedValue(session);fake.allow.mockResolvedValue(true);
  fake.rate.mockResolvedValue({allowed:true});fake.db.mockReturnValue("db");
  fake.source.mockReturnValue("source");fake.read.mockResolvedValue(result);
});

it("ne prend l'identité que dans la session et ne renvoie que les compteurs",async()=>{
  const response=await read();
  expect(response.status).toBe(200);
  expect(await response.json()).toEqual(result);
  expect(response.headers.get("Cache-Control")).toContain("no-store");
  expect(fake.identity).toHaveBeenCalledExactlyOnceWith("identity");
  expect(fake.allow).toHaveBeenCalledExactlyOnceWith(session);
  expect(fake.source).toHaveBeenCalledExactlyOnceWith("db");
  expect(fake.read).toHaveBeenCalledExactlyOnceWith("source",owner,Number.parseInt(arenaPublicPlayerKey(owner).slice(0,13),16)+1);
});

it("rejette toute identité ou date injectée dans l'URL",async()=>{
  expect((await read("?owner_id=other")).status).toBe(400);
  expect((await read("?date=2026-12-25")).status).toBe(400);
  expect(fake.read).not.toHaveBeenCalled();
  expect(fake.db).not.toHaveBeenCalled();
});

it("refuse avant stockage sans session ou accès bêta",async()=>{
  fake.identity.mockResolvedValueOnce(null);
  expect((await read()).status).toBe(401);
  fake.allow.mockResolvedValueOnce(false);
  expect((await read()).status).toBe(403);
  expect(fake.rate).not.toHaveBeenCalled();
  expect(fake.db).not.toHaveBeenCalled();
  expect(fake.read).not.toHaveBeenCalled();
});

it("borne les lectures coûteuses après authentification",async()=>{
  fake.rate.mockResolvedValueOnce({allowed:false,retryAfterSeconds:8});
  const response=await read();expect(response.status).toBe(429);
  expect(response.headers.get("Retry-After")).toBe("8");
  expect(fake.log).toHaveBeenCalledOnce();
  expect(fake.read).not.toHaveBeenCalled();
  expect(fake.db).not.toHaveBeenCalled();
});

it("ne convertit jamais un historique incomplet en zéro",async()=>{
  fake.read.mockRejectedValueOnce(Error("données non prouvées"));
  const response=await read();expect(response.status).toBe(503);
  expect(await response.json()).toEqual({error:"La progression du championnat est momentanément indisponible."});
});

it("exclut un onglet ancien avant tout accès au dépôt",async()=>{
 const old=await GET(new Request(url,{headers:{"X-Kq-Objective-Owner":"other"}}));
 expect(old.status).toBe(409);expect(fake.rate).not.toHaveBeenCalled();expect(fake.db).not.toHaveBeenCalled();expect(fake.read).not.toHaveBeenCalled();
 const own=await GET(new Request(url,{headers:{"X-Kq-Objective-Owner":owner}}));
 expect(own.status).toBe(200);expect(own.headers.get("X-Kq-Objective-Owner")).toBe(owner);
});
