import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import type { KqStorageSnapshot } from "@/lib/kanab-quest-api";
import { createKqOperationsLesson, getKqOperationsStorage } from "@/lib/kanab-quest-operations-lesson";
import { getKqHarvestFilters, getKqHarvestRows } from "@/lib/kanab-quest-harvests";
import { readLotPreparation } from "@/lib/kq-postharvest-passport";
import { KqWarehouseHarvests } from "./KqWarehouseHarvests";

function setup() {
  const storage: KqStorageSnapshot = getKqOperationsStorage(createKqOperationsLesson("warehouse"));
  const lot = storage.lots[0];
  lot.flowerStatus = "available";
  lot.projection.stage = "ready";
  lot.trim = { status: "ready", completedGrams: null, totalGrams: null };
  const capacity = lot.projection.capacity!;
  capacity.overflowUnits = 0;
  capacity.protectedUnits = capacity.totalUnits;
  const other = { ...structuredClone(lot), flowerId: "other-lot" };
  storage.lots = [other, lot];
  const submit = vi.fn();
  const render = (requested?: string) => renderToStaticMarkup(createElement(KqWarehouseHarvests, {
    initialFlowerId: lot.flowerId, initialJuryId: requested, storage,
    onOpenWorkshop: vi.fn(), onSellOverflow: vi.fn(), onIndividualJury: submit, onRetry: vi.fn(),
  }));
  return { storage, lot, other, render, submit };
}

describe("direct harvest review", () => {
  it("only opens a preview after an explicit request for this exact lot", () => {
    const { render, submit, lot, other } = setup();
    expect(render()).not.toContain("data-confirm-individual-jury");
    expect(render(other.flowerId)).not.toContain("data-confirm-individual-jury");
    const html = render(lot.flowerId);
    expect(html).toContain('data-jury-phase="preview"');
    expect(html).toContain(`data-confirm-individual-jury="${lot.flowerId}"`);
    expect(html).not.toContain("data-open-individual-jury");
    expect(html).not.toContain(`data-conservation-lot="${other.flowerId}"`);
    expect(submit).not.toHaveBeenCalled();
  });
  it("never confirms after the state changes or the target disappears", () => {
    const { storage, lot, render, submit } = setup();
    lot.projection.capacity!.protectedUnits = 0;
    expect(render(lot.flowerId)).not.toContain("data-confirm-individual-jury");
    lot.projection.stage = "curing";
    expect(render(lot.flowerId)).not.toContain("data-confirm-individual-jury");
    storage.lots.pop();
    const html = render(lot.flowerId);
    expect(html).toContain('data-storage-selection="missing"');
    expect(html).not.toContain("data-confirm-individual-jury");
    expect(submit).not.toHaveBeenCalled();
  });
  it("opens offers for the recorded lot without repeating the jury", () => {
    const { render, lot } = setup();
    lot.individualJury = { scoreTenths: 83, judgedAt: "2026-12-30T09:00:00Z", units: lot.projection.capacity!.totalUnits };
    const html = render(lot.flowerId);
    expect(html).toContain(`data-open-commerce="${lot.flowerId}"`);
    expect(html).not.toContain("data-confirm-individual-jury");
  });
  it("keeps a surplus in the work queue while the jury only lists protected lots", () => {
    const { storage, lot, other } = setup();
    other.projection.capacity!.overflowUnits = 10;
    other.projection.capacity!.protectedUnits -= 10;
    const rows = getKqHarvestRows([], storage);
    const groups = getKqHarvestFilters(rows, storage.serverNow, row => !!row.lot && readLotPreparation(row.lot).eligible);
    expect(groups.jury.map(row => row.id)).toEqual([lot.flowerId]);
    expect(groups.todo.map(row => row.id)).toEqual([other.flowerId, lot.flowerId]);
  });
});
