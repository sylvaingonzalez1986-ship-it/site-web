import { beforeEach, expect, it, vi } from "vitest";

const fake = vi.hoisted(() => ({ identity:vi.fn(), allow:vi.fn(), state:vi.fn(), rate:vi.fn(), logRejection:vi.fn() }));
vi.mock("@/lib/customer-backend", () => ({ getCurrentCustomerSessionByBackend:fake.identity }));
vi.mock("@/lib/kanab-quest-player-request-access", () => ({ isKqPlayerIdentityEnabled:fake.allow }));
vi.mock("@/lib/supabase/kq-bottes-v101", () => ({ getBotteState:fake.state }));
vi.mock("@/lib/security-rate-limit", () => ({ getRequestIp:()=>"127.0.0.1",hitRateLimit:fake.rate,logRateLimitRejection:fake.logRejection }));

import { GET, POST } from "./route";

const url = "https://tests.example/api/arena/placard/bottes-v10";
const owner = "05eb3ec2-b39c-456e-a6ac-aa0f84517241";
const session = {customerId:owner,customer:{email:"player@example.test"}};
const packId = "be8a30cd-330e-4766-a725-cb1664494bfd";
const action = {action:"open",packId};
const post = (body:unknown,origin="https://tests.example") => POST(new Request(url,{method:"POST",headers:{origin},body:JSON.stringify(body)}));

beforeEach(() => {
  vi.clearAllMocks(); fake.identity.mockResolvedValue(session);
  fake.allow.mockResolvedValue(true); fake.rate.mockResolvedValue({allowed:true});
  fake.state.mockResolvedValue({album:[],available:0});
});

it("revalide l’accès à chaque lecture ou mutation et n’appelle rien dans la collection si refusée",async()=>{
  expect((await GET(new Request(url))).status).toBe(200);
  expect(fake.state).toHaveBeenCalledExactlyOnceWith(owner,{action:"read",lot:undefined});

  fake.allow.mockResolvedValue(false);
  expect((await post(action)).status).toBe(403);
  fake.identity.mockResolvedValue(null);
  expect((await post(action)).status).toBe(401);

  expect(fake.identity.mock.calls).toEqual([["identity"],["identity"],["identity"]]);
  expect(fake.allow.mock.calls).toEqual([[session],[session]]);
  expect(fake.state).toHaveBeenCalledTimes(1);
  expect(fake.rate).not.toHaveBeenCalled();
});

it("refuse l’origine non autorisée et garde l’identité vérifiée pour le bon pack",async()=>{
  expect((await post(action,"https://other.example")).status).toBe(403);
  expect(fake.identity).not.toHaveBeenCalled();
  expect(fake.state).not.toHaveBeenCalled();
  expect((await post(action)).status).toBe(200);
  expect(fake.state).toHaveBeenCalledExactlyOnceWith(owner,{...action,lot:undefined});
});

it("annonce le délai, journalise le refus et n’ouvre aucun pack au-delà de la limite",async()=>{
  fake.rate.mockResolvedValueOnce({allowed:false,retryAfterSeconds:26});
  const result = await post(action);
  expect(result.status).toBe(429);
  expect(result.headers.get("Retry-After")).toBe("26");
  expect(result.headers.get("Cache-Control")).toContain("no-store");
  expect(fake.rate).toHaveBeenCalledExactlyOnceWith({key:`kq:bottes-v101:${owner}:127.0.0.1`,windowSeconds:60,maxHits:45});
  expect(fake.logRejection).toHaveBeenCalledExactlyOnceWith({
    endpoint:"POST /api/arena/placard/bottes-v10",key:`kq:bottes-v101:${owner}:127.0.0.1`,ip:"127.0.0.1",
    retryAfterSeconds:26,windowSeconds:60,maxHits:45,
  });
  expect(fake.state).not.toHaveBeenCalled();
});

it("ne touche ni aux packs ni aux cartes si la protection anti-abus est indisponible",async()=>{
  fake.rate.mockRejectedValueOnce(new Error("erreur interne du limiteur"));
  const result = await post({action:"gild",card:1});
  expect(result.status).toBe(503);
  expect(await result.text()).not.toContain("erreur interne du limiteur");
  expect(fake.state).not.toHaveBeenCalled();
});
