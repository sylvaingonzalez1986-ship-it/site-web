import { describe, expect, it } from "vitest";
import { getNotebookFlowerAction, getNotebookPersonalStatus, normalizeNotebookSearch } from "./contest-notebook-home";

describe("notebook home actions", () => {
  it("only offers personal notes for unlocked lots or existing reviews", () => {
    expect(getNotebookPersonalStatus(false, undefined, true)).toBeNull();
    expect(getNotebookPersonalStatus(true)).toBe("to-review");
    expect(getNotebookPersonalStatus(true, undefined, true)).toBe("draft");
    expect(getNotebookPersonalStatus(true, "pending")).toBe("pending");
    expect(getNotebookPersonalStatus(true, "rejected", true)).toBe("draft");
    expect(getNotebookPersonalStatus(true, "approved", true)).toBe("approved");
  });

  it("never claims a lot can be ordered just because it has a link", () => {
    expect(getNotebookFlowerAction("not_purchased", null, true)).toMatchObject({ kind: "product", label: "Voir le lot en boutique" });
    expect(getNotebookFlowerAction("not_purchased", null, false).kind).toBe("unavailable");
    expect(getNotebookFlowerAction("not_purchased", null, true, true)).toMatchObject({ kind: "unavailable", hint: expect.stringContaining("épuisé") });
    expect(getNotebookFlowerAction("ok", "to-review", true, true).kind).toBe("notes");
    expect(getNotebookFlowerAction("not_authenticated", null, true).kind).toBe("login");
    expect(getNotebookFlowerAction("missing_profile", "to-review", true).label).toBe("Choisir mon pseudo");
    expect(getNotebookFlowerAction("already_reviewed", "rejected", true).label).toBe("Voir ce qui est à corriger");
  });

  it("finds accent-insensitive flower and producer names", () => {
    expect(normalizeNotebookSearch("  Crêpe Suzette ")).toBe("crepe suzette");
    expect(normalizeNotebookSearch("IznôFarm")).toBe("iznofarm");
  });
});
