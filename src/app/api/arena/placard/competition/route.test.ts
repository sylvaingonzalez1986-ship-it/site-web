import { beforeEach, expect, it, vi } from "vitest";
const fake = vi.hoisted(() => ({ identity:vi.fn(), allow:vi.fn(), board:vi.fn(), command:vi.fn(), rate:vi.fn(), logRejection:vi.fn() }));
vi.mock("@/lib/customer-backend", () => ({ getCurrentCustomerSessionByBackend:fake.identity }));
vi.mock("@/lib/kanab-quest-player-request-access", () => ({ isKqPlayerIdentityEnabled:fake.allow }));
vi.mock("@/lib/supabase/kq-competition", () => ({
  CompetitionConflict: class extends Error {}, getCompetitionBoard:fake.board, runCompetitionAction:fake.command,
}));
vi.mock("@/lib/security-rate-limit", () => ({ getRequestIp:()=>"127.0.0.1",hitRateLimit:fake.rate,logRateLimitRejection:fake.logRejection }));
import { GET, POST } from "./route";

const url = "https://tests.example/api/arena/placard/competition";
const owner = "05eb3ec2-b39c-456e-a6ac-aa0f84517241";
const session = { customerId:owner, customer:{ email:"player@example.test" } };
const attemptId = "be8a30cd-330e-4766-a725-cb1664494bfd";
const key = "359d4bc2-409d-4973-93eb-81fe6bb4f938";
const post = (body:unknown, origin="https://tests.example") => POST(new Request(url,{ method:"POST", headers:{origin}, body:JSON.stringify(body) }));

beforeEach(() => {
  vi.clearAllMocks(); fake.identity.mockResolvedValue(session);
  fake.allow.mockResolvedValue(true); fake.rate.mockResolvedValue({allowed:true});
  fake.board.mockResolvedValue({day:"2026-12-16"}); fake.command.mockResolvedValue({day:"2026-12-16"});
});

it("n’autorise que le profil vérifié et des lectures non cachées", async () => {
  const good = await GET();
  expect(good.headers.get("Cache-Control")).toContain("no-store");
  expect(fake.board).toHaveBeenCalledWith(owner);
  fake.identity.mockResolvedValueOnce(null);
  expect((await GET()).status).toBe(403);
  expect(fake.board).toHaveBeenCalledTimes(1);
});

it("ignore les dés, score et identité proposés et refuse une autre origine", async () => {
  const action = {action:"roll",revision:1,attemptId,key};
  expect((await post({...action, dice:[6,6,6], score:10, ownerId:"rival"})).status).toBe(200);
  expect(fake.command).toHaveBeenCalledExactlyOnceWith(owner, action);
  expect((await post(action,"https://other.example")).status).toBe(403);
  expect(fake.command).toHaveBeenCalledTimes(1);
});

it("refuse un deck mal formé ou une charge trop grande et ne révèle pas la base", async () => {
  expect((await post({action:"start",mode:"ranked",buddieCode:"HH2026-001",deck:["invalid"],key})).status).toBe(400);
  expect((await post({padding:"x".repeat(5000)})).status).toBe(413);
  expect(fake.command).not.toHaveBeenCalled();
  fake.command.mockRejectedValueOnce(new Error("secret"));
  const failure=await post({action:"roll",attemptId,revision:0,key});
  expect(failure.status).toBe(503);
  expect(await failure.text()).not.toContain("secret");
});

it("réévalue l’accès à chaque requête et ne touche pas à la partie refusée", async () => {
  const cmd = {action:"roll",attemptId,revision:0,key};
  expect((await GET()).status).toBe(200);
  expect(fake.identity).toHaveBeenNthCalledWith(1, "identity");
  fake.allow.mockResolvedValue(false);
  expect((await POST(new Request(url, {method:"POST",headers:{origin:"https://tests.example"},body:JSON.stringify(cmd)}))).status).toBe(403);
  expect((await GET()).status).toBe(403);
  expect(fake.allow.mock.calls).toEqual([[session],[session],[session]]);
  expect(fake.board).toHaveBeenCalledTimes(1);
  expect(fake.rate).not.toHaveBeenCalled();
  expect(fake.command).not.toHaveBeenCalled();
});

it("renvoie Retry-After, journalise le refus par joueur et ne lance aucune action", async () => {
  fake.rate.mockResolvedValueOnce({allowed:false,retryAfterSeconds:26});
  const result = await post({action:"submit",attemptId,revision:6,key});
  expect(result.status).toBe(429);
  expect(result.headers.get("Retry-After")).toBe("26");
  expect(result.headers.get("Cache-Control")).toContain("no-store");
  expect(fake.rate).toHaveBeenCalledExactlyOnceWith({key:`kq:competition:${owner}:127.0.0.1`,windowSeconds:60,maxHits:45});
  expect(fake.logRejection).toHaveBeenCalledExactlyOnceWith({
    endpoint:"POST /api/arena/placard/competition",key:`kq:competition:${owner}:127.0.0.1`,ip:"127.0.0.1",
    retryAfterSeconds:26,windowSeconds:60,maxHits:45,
  });
  expect(fake.command).not.toHaveBeenCalled();
});

it("échoue sans mutation ni erreur interne exposée si la protection anti-abus est indisponible", async () => {
  fake.rate.mockRejectedValueOnce(new Error("erreur interne du limiteur"));
  const result = await post({action:"submit",attemptId,revision:6,key});
  expect(result.status).toBe(503);
  expect(await result.text()).not.toContain("erreur interne du limiteur");
  expect(fake.command).not.toHaveBeenCalled();
});
