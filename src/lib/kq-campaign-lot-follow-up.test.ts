import { describe, expect, it } from "vitest";
import type { KqOfficialFlower } from "./kanab-quest-api";
import { getKqCampaignLotFollowUp, type KqCampaignLotSnapshot } from "./kq-campaign-lot-follow-up";

const serverNow = "2026-12-10T09:00:00Z";
const first = { id: "lot-1", status: "available" } as const;
const second = { id: "lot-2", status: "available" } as const;
const projection = (stage: "curing" | "ready") => ({ stage }) as NonNullable<KqOfficialFlower["storage"]>;
const pending = { flowerId: first.id, varietyName: "Buddie", units: 600, readyAt: "2026-12-10T10:00:00Z", source: "campaign" as const };
const snapshot: KqCampaignLotSnapshot = { serverNow, dryingTransfers: [pending], lots: [] };

describe("destination du lot de campagne", () => {
  it("uses the matching drying lot and the server clock, not the length of the list", () => {
    expect(getKqCampaignLotFollowUp(first, snapshot)).toMatchObject({
      kind: "drying", status: "Séchage en cours", href: "/arene/placard?view=workshop&section=drying&flower=lot-1",
    });
    expect(getKqCampaignLotFollowUp(first, { ...snapshot, serverNow: pending.readyAt }).status).toBe("Prêt à transférer");
    expect(getKqCampaignLotFollowUp(second, snapshot).kind).toBe("unknown");
    expect(getKqCampaignLotFollowUp(first, { ...snapshot, dryingTransfers: [{ ...pending, readyAt: "" }] }).status).toBe("Au Séchoir");
  });
  it("only switches the transferred member to the exact stock lot", () => {
    const next = { ...snapshot, dryingTransfers: [{ ...pending, flowerId: second.id }],
      lots: [{ flowerId: first.id, projection: projection("curing") }] } as KqCampaignLotSnapshot;
    expect(getKqCampaignLotFollowUp(first, next)).toMatchObject({
      kind: "storage", status: "Affinage en cours", href: "/arene/placard?view=workshop&section=storage&flower=lot-1",
    });
    expect(getKqCampaignLotFollowUp(second, next)).toMatchObject({ kind: "drying", href: expect.stringContaining("flower=lot-2") });
  });
  it("keeps historical confirmed affinage and does not invent a room if the API omits location", () => {
    const historic = { ...first, storage: projection("ready") };
    expect(getKqCampaignLotFollowUp(historic)).toMatchObject({ kind: "storage", status: "Affinage terminé" });
    expect(getKqCampaignLotFollowUp(historic, snapshot).kind).toBe("drying");
    expect(getKqCampaignLotFollowUp(first)).toMatchObject({ kind: "unknown", href: "/arene/placard?view=harvests&flower=lot-1" });
    expect(getKqCampaignLotFollowUp({ ...first, status: "queued" }, snapshot).kind).toBe("arena");
  });
});
