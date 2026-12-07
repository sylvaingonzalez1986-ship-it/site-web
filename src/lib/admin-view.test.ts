import { describe, expect, it } from "vitest";
import { ADMIN_TABS, readAdminView, resolveAdminView, writeAdminViewQuery } from "./admin-view";
import { ADMIN_ORDER_QUEUES } from "./admin-order-queue";
import { sanitizeAdminNextPath } from "./safe-next-path";

describe("administration links", () => {
  it.each(ADMIN_TABS)("round-trips %s without customer data", (tab) => {
    const view = { tab, queue: null };
    expect(readAdminView(writeAdminViewQuery(view), true)).toEqual(view);
  });

  it.each(ADMIN_ORDER_QUEUES)("opens the $label queue and retains it after sign-in", ({ id }) => {
    const query = writeAdminViewQuery({ tab:"commandes", queue:id });
    expect(query).toBe(`?rubrique=commandes&file=${id}`);
    expect(readAdminView(query, true)).toEqual({ tab:"commandes", queue:id });
    expect(sanitizeAdminNextPath("/admin" + query)).toBe("/admin" + query);
  });

  it("falls back to the home on unknown, duplicated, or disabled sections", () => {
    for (const search of [
      "?rubrique=/elsewhere", "?rubrique=concours", "?rubrique=jeu",
      "?rubrique=commandes&rubrique=clients",
    ]) {
      expect(readAdminView(search, false)).toEqual({tab:"a-traiter",queue:null});
    }
    expect(resolveAdminView(["commandes"], null, true)).toEqual({tab:"a-traiter",queue:null});
  });

  it("does not copy arbitrary filters, queue aliases or identifiers into links", () => {
    for (const search of [
      "?rubrique=commandes&file=alice@example.test&client=123",
      "?rubrique=commandes&file=ship&file=prepare",
    ]) {
      expect(writeAdminViewQuery(readAdminView(search, true))).toBe("?rubrique=commandes");
    }
    expect(writeAdminViewQuery(readAdminView("?rubrique=clients&file=ship", true))).toBe("?rubrique=clients");
  });
});
