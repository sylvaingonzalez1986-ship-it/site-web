import { beforeEach, describe, expect, it, vi } from "vitest";

const { session, rate, enabled, rpc } = vi.hoisted(() => ({ session: vi.fn(), rate: vi.fn(), enabled: vi.fn(), rpc: vi.fn() }));
const logRejection = vi.hoisted(() => vi.fn());
vi.mock("@/lib/customer-backend", () => ({ getCurrentCustomerSessionByBackend: session }));
vi.mock("@/lib/security-rate-limit", () => ({
  hitRateLimit: rate, getRequestIp: () => "192.0.2.1", logRateLimitRejection: logRejection,
}));
vi.mock("@/lib/kanab-quest-player-request-access", () => ({ isKqGameRequestEnabled: enabled }));
vi.mock("@/lib/supabase/admin", () => ({ createSupabaseServiceClient: () => ({ rpc }) }));

import { KQ_SOCIAL_DISCUSSIONS } from "@/lib/kanab-quest-social-discussions-content";
import { GET, POST } from "./route";

const url = "http://localhost/api/arena/placard/social/discussions";
const ownerId = "12345678-1234-4123-8123-123456789abc";
const snapshot = { version: 1, ownerId, history: [] };
const scene = KQ_SOCIAL_DISCUSSIONS.threads.find(thread => thread.requires && thread.choices.length)!;
const command = { threadId: scene.id, choiceId: scene.choices[0].id };
const write = (body: unknown = command, headers: Record<string, string> = {}) => POST(new Request(url, {
  method: "POST", body: JSON.stringify(body), headers: { "X-Kq-Discussion-Owner": ownerId, ...headers },
}));

beforeEach(() => {
  vi.resetAllMocks();
  enabled.mockResolvedValue(true);
  session.mockResolvedValue({ customerId: ownerId });
  rate.mockResolvedValue({ allowed: true });
  rpc.mockResolvedValue({ data: snapshot, error: null });
});

describe("discussion requests", () => {
  it("loads a private snapshot and gets the prerequisite from authored data", async () => {
    const response = await GET(new Request(url));
    expect(await response.json()).toEqual(snapshot);
    expect(response.headers.get("cache-control")).toContain("private, no-store");
    expect((await write()).status).toBe(200);
    expect(rpc).toHaveBeenLastCalledWith("rpc_kq_social_discussions", {
      p_user_id: ownerId, p_thread_id: scene.id, p_choice_id: command.choiceId, p_required_id: scene.requires!.threadId,
    });
  });

  it("rejects cross-origin writes and writes left open from another account", async () => {
    expect((await write(command, { origin: "https://example.com" })).status).toBe(403);
    expect((await write(command, { "X-Kq-Discussion-Owner": "another-account" })).status).toBe(409);
    session.mockResolvedValue(null);
    expect((await GET(new Request(url))).status).toBe(401);
    expect(rpc).not.toHaveBeenCalled();
  });

  it.each(["GET", "POST"])("logs a rate-limited %s and returns the retry delay", async (method) => {
    rate.mockResolvedValue({ allowed: false, retryAfterSeconds: 17 });
    const response = method === "GET" ? await GET(new Request(url)) : await write();
    const limit = { key: `kq_social_discussions:${ownerId}`, maxHits: 60, windowSeconds: 60 };
    expect(rate).toHaveBeenCalledExactlyOnceWith(limit);
    expect(logRejection).toHaveBeenCalledExactlyOnceWith({
      ...limit, endpoint: `${method} /api/arena/placard/social/discussions`, ip: "192.0.2.1", retryAfterSeconds: 17,
    });
    expect(response.status).toBe(429);
    expect(response.headers.get("Retry-After")).toBe("17");
    expect(rpc).not.toHaveBeenCalled();
  });

  it("rejects wrong identifiers, additional properties, and a large streamed body", async () => {
    expect((await write({ ...command, choiceId: "nonexistent" })).status).toBe(400);
    expect((await write({ ...command, userId: "another-account" })).status).toBe(400);
    expect((await write({ padding: "x".repeat(513) })).status).toBe(413);
    expect(rpc).not.toHaveBeenCalled();
  });

  it("reports prerequisite and competing reply conflicts as recoverable errors", async () => {
    rpc.mockResolvedValue({ error: { message: "discussion_locked" } });
    expect((await write()).status).toBe(409);
    rpc.mockResolvedValue({ error: { message: "discussion_already_chosen" } });
    expect((await write()).status).toBe(409);
  });
});
