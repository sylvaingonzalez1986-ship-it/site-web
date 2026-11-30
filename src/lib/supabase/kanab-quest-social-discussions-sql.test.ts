import { readFile } from "node:fs/promises";
import { PGlite } from "@electric-sql/pglite";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { isKqDiscussionSnapshot } from "../kanab-quest-social-discussions";

const db = new PGlite();
const owner = "10000000-0000-4000-8000-000000000001";
const other = "10000000-0000-4000-8000-000000000002";

beforeAll(async () => {
  await db.exec(`CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role;
    CREATE SCHEMA auth; CREATE TABLE auth.users(id UUID PRIMARY KEY);`);
  await db.exec(await readFile("supabase/migrations/20261126000100_kq_social_discussions.sql", "utf8"));
  await db.query("INSERT INTO auth.users VALUES ($1), ($2)", [owner, other]);
  await db.exec("SET ROLE service_role");
}, 30000);
afterAll(() => db.close());

async function access(userId: string, threadId?: string, choiceId?: string, parent?: string) {
  const { rows: [{ result }] } = await db.query<{ result: unknown }>(
    "SELECT public.rpc_kq_social_discussions($1, $2, $3, $4) AS result", [userId, threadId ?? null, choiceId ?? null, parent ?? null],
  );
  if (!isKqDiscussionSnapshot(result)) throw new Error("Unexpected snapshot");
  return result;
}

describe("discussion history RPC", () => {
  it("unlocks after explicitly continuing without a reply and survives a fresh read", async () => {
    expect(await access(owner)).toEqual({ version: 1, ownerId: owner, history: [] });
    await expect(access(owner, "suite", "lecture", "debut")).rejects.toThrow("discussion_locked");
    const passed = await access(owner, "debut");
    expect(await access(owner, "debut")).toEqual(passed);
    const picked = await access(owner, "suite", "lecture", "debut");
    expect(await access(owner)).toEqual(picked);
    expect(picked.history).toEqual(expect.arrayContaining([
      expect.objectContaining({ threadId: "debut", choiceId: null, chosenAt: null }),
      expect.objectContaining({ threadId: "suite", choiceId: "lecture", chosenAt: expect.any(String) }),
    ]));
    expect((await access(other)).history).toEqual([]);
    await expect(access(other, "suite", "lecture", "debut")).rejects.toThrow("discussion_locked");
  });

  it("keeps the first reply and timestamps when submissions are retried or conflict", async () => {
    const read = await access(owner, "question");
    const first = await access(owner, "question", "choix-a");
    expect(first.history.find(entry => entry.threadId === "question")?.readAt).toBe(read.history.find(entry => entry.threadId === "question")?.readAt);
    expect(await access(owner, "question", "choix-a")).toEqual(first);
    expect(await access(owner, "question")).toEqual(first);
    await expect(access(owner, "question", "choix-b")).rejects.toThrow("discussion_already_chosen");
    expect(await access(owner)).toEqual(first);
  });

  it("removes direct table reads even for service_role and exposes the RPC only to the server", async () => {
    await expect(db.query("SELECT * FROM public.kq_social_discussions")).rejects.toThrow("permission denied");
    const grants = await db.query<{ direct: boolean; rpc: boolean }>(`SELECT
      has_table_privilege('authenticated','public.kq_social_discussions','select') AS direct,
      has_function_privilege('authenticated','public.rpc_kq_social_discussions(uuid,text,text,text)','execute') AS rpc`);
    expect(grants.rows).toEqual([{ direct: false, rpc: false }]);
  });
});
