import { expect, it } from "vitest";
import { formatKqPostHarvestService, isKqPostHarvestService } from "./kq-postharvest-service";

it("keeps historical service readable without treating a record without proof as a physical purchase", () => {
  const meter = { drying: { fan:1800 }, storage:null };
  expect(isKqPostHarvestService(meter)).toBe(true);
  expect(isKqPostHarvestService({...meter,assets:{"dry:fan":{assetId:"fake",paidCents:3990}}})).toBe(false);
  expect(isKqPostHarvestService({...meter,assets:{"dry:fan":{assetId:"11111111-2222-4333-8444-555555555555",paidCents:3990}}})).toBe(true);
  expect(formatKqPostHarvestService(3600)).toBe("6 h de jeu");
});

it("accepts a measured status only with bounded, integer elapsed time", () => {
  const meter = { drying: { fan:1800 }, storage:null };
  const asset = { assetId:"11111111-2222-4333-8444-555555555555",paidCents:3990,failed:false,seconds:10,usableSeconds:2628000 };
  expect(isKqPostHarvestService({...meter,assets:{"dry:fan":asset}})).toBe(true);
  for (const invalid of [{...asset,failed:"false"},{...asset,seconds:-1},{...asset,seconds:2628001},{...asset,usableSeconds:0}]) {
    expect(isKqPostHarvestService({...meter,assets:{"dry:fan":invalid}})).toBe(false);
  }
});
