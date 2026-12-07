import { beforeEach, describe, expect, it, vi } from "vitest";

const { deny, readStore, buildCsv } = vi.hoisted(() => ({ deny: vi.fn(), readStore: vi.fn(), buildCsv: vi.fn() }));
vi.mock("@/lib/admin-guard", () => ({ denyIfNotAdminApi: deny }));
vi.mock("@/lib/data-backend", () => ({ readStoreByBackend: readStore }));
vi.mock("@/lib/mondial-relay-export", () => ({ buildMondialRelayCsv: buildCsv }));
vi.mock("@/lib/customer-backend", () => ({ getCustomerByIdByBackend: vi.fn() }));

import { POST } from "./route";

function request(body: Record<string, unknown> = {}) {
  return new Request("https://lcb.example.test/api/admin/exports/mondial-relay", {
    method:"POST", headers:{"Content-Type":"application/json"}, body: JSON.stringify({orderIds:["DEMO"], ...body}),
  });
}

describe("one-off Mondial Relay export settings", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    deny.mockResolvedValue(null);
    readStore.mockResolvedValue({
      orders:[{id:"DEMO"}], products:[],
      content:{logistics:{mondialRelay:{collectionType:"R",collectionRelayId:"111111",collectionCountry:"FR"}}},
    });
    buildCsv.mockReturnValue({csv:"fixture,csv",errors:[]});
  });

  it("uses validated overrides only for this export", async () => {
    expect((await POST(request({collectionRelayId:" 222222 ", collectionCountry:" be "}))).status).toBe(200);
    expect(buildCsv.mock.lastCall?.[0].config).toEqual({collectionType:"R",collectionRelayId:"222222",collectionCountry:"BE"});
    expect((await POST(request())).status).toBe(200);
    expect(buildCsv.mock.lastCall?.[0].config).toEqual({collectionType:"R",collectionRelayId:"111111",collectionCountry:"FR"});
  });

  it("rejects malformed relay values in mode R", async () => {
    expect((await POST(request({collectionRelayId:"bad"}))).status).toBe(400);
    expect((await POST(request({collectionCountry:123}))).status).toBe(400);
    expect(buildCsv).not.toHaveBeenCalled();
  });

  it("ignores an unfinished relay entry after switching to mode D", async () => {
    expect((await POST(request({collectionType:"D",collectionRelayId:"123",collectionCountry:"F"}))).status).toBe(200);
    expect(buildCsv.mock.lastCall?.[0].config.collectionType).toBe("D");
  });

  it("requires admin permission", async () => {
    deny.mockResolvedValue(Response.json({error:"Non autorisé"}, {status:401}));
    expect((await POST(request())).status).toBe(401);
    expect(readStore).not.toHaveBeenCalled();
  });
});
