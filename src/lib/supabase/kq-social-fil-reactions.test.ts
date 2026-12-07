import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { KqSocialHistoryEntry, KqSocialSnapshot } from "../kanab-quest-social-types";

const d = vi.hoisted(() => ({ from: vi.fn(), limit: vi.fn(), reply: vi.fn(), build: vi.fn() }));
vi.mock("./admin", () => ({ createSupabaseServiceClient: () => ({ from: d.from }) }));
vi.mock("../security-rate-limit", () => ({ hitRateLimit: d.limit }));
vi.mock("../kq-social-fil-context", () => ({ buildKqFilReactionInput: d.build }));
vi.mock("../kq-social-beta/dialogue.mjs", () => ({ pilotReply: d.reply, strongModel: "mock" }));
vi.mock("../kq-social-beta/dist/neighbors.mjs", () => ({ neighbors: { anne: { name: "Anne" } } }));
import { generateKqFilReaction } from "./kq-social-fil-reactions";

const entry = { id: "post", action: "publish", filIntegrated: true, platform: "x", createdAt: "2026-12-07T09:25:14Z" } as KqSocialHistoryEntry;
const snapshot = { history: [entry], energy: 7, revision: 3 } as KqSocialSnapshot;
const read = vi.fn(), ticket = vi.fn(), save = vi.fn(), wrote = vi.fn(), linked = vi.fn();
const pipe = (single: typeof read) => {
  const part = { maybeSingle: single, eq: vi.fn(), is: vi.fn(), select: vi.fn() };
  part.eq.mockImplementation((...args) => { linked(...args); return part; });
  part.is.mockImplementation((...args) => { linked(...args); return part; });
  part.select.mockReturnValue(part);
  return part;
};
beforeEach(() => {
  vi.clearAllMocks(); vi.useFakeTimers(); vi.setSystemTime(new Date("2026-12-07T12:00:00Z"));
  vi.stubEnv("KQ_SOCIAL_BETA_OPENAI_API_KEY", "sk-fictif");
  read.mockResolvedValue({ data: { body: null } });
  ticket.mockResolvedValue({ data: null });
  save.mockResolvedValue({ data: { entry_id: "post" } });
  d.from.mockReturnValue({ select: () => pipe(read), upsert: () => pipe(ticket), update: (v: unknown) => { wrote(v); return pipe(save); } });
  d.build.mockReturnValue({ character: "anne" });
  d.reply.mockResolvedValue({ kind: "reply", text: "Réaction fictive." });
  d.limit.mockResolvedValue({ allowed: true });
});
afterEach(() => { vi.unstubAllEnvs(); vi.useRealTimers(); });

describe("réserver une relance sans modifier le post", () => {
  it("réutilise une réservation vide et n’écrit que dans la table des réactions", async () => {
    expect(await generateKqFilReaction("owner", snapshot, entry, true)).toBe("saved");
    expect(d.from.mock.calls.every(([name]) => name === "kq_social_fil_reactions")).toBe(true);
    expect(d.limit.mock.calls.map(([v]) => v.key)).toEqual(["kq-social-fil-retry:owner:post","kq-social-beta-daily"]);
    expect(wrote).toHaveBeenCalledWith({ person: "anne", display_name: "Anne", body: "Réaction fictive." });
    expect(linked).toHaveBeenCalledWith("user_id", "owner");
    expect(linked).toHaveBeenCalledWith("body", null);
    expect(snapshot.energy).toBe(7);
  });
  it("ne consomme aucun quota si la réponse existe", async () => {
    read.mockResolvedValue({ data: { body: "Déjà présent." } });
    expect(await generateKqFilReaction("owner", snapshot, entry, true)).toBe("already");
    expect(d.limit).not.toHaveBeenCalled();
    expect(d.reply).not.toHaveBeenCalled();
  });
  it("refuse le second appel simultané si le verrou atomique ne l’accorde pas", async () => {
    let lease = false;
    d.limit.mockImplementation(async ({ key }) => {
      if (!key.startsWith("kq-social-fil-retry:")) return { allowed: true };
      if (lease) return { allowed: false };
      lease = true; return { allowed: true };
    });
    const results = await Promise.all([generateKqFilReaction("owner", snapshot, entry, true), generateKqFilReaction("owner", snapshot, entry, true)]);
    expect(results.sort()).toEqual(["cooldown", "saved"]);
    expect(d.reply).toHaveBeenCalledTimes(1);
  });
  it("respecte le quota partagé et n’affiche pas de réponse inventée", async () => {
    d.limit.mockResolvedValueOnce({ allowed: true }).mockResolvedValueOnce({ allowed: false });
    expect(await generateKqFilReaction("owner", snapshot, entry, true)).toBe("quota");
    expect(d.reply).not.toHaveBeenCalled();
    expect(wrote).not.toHaveBeenCalled();
  });
});
