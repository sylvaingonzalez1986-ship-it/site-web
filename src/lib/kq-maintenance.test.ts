import { afterEach, expect, it, vi } from "vitest";
import { isKqMaintenanceEnabled, isKqMaintenancePlayEntry } from "./kq-maintenance";
afterEach(() => vi.unstubAllEnvs());
it("makes the maintenance switch reversible", () => {
  vi.stubEnv("KQ_GAME_MAINTENANCE", undefined);
  expect(isKqMaintenanceEnabled()).toBe(true);
  vi.stubEnv("KQ_GAME_MAINTENANCE", " false ");
  expect(isKqMaintenanceEnabled()).toBe(false);
});
it("keeps the Carnet and ranking entry outside maintenance", () => {
  expect(isKqMaintenancePlayEntry({})).toBe(false);
  expect(isKqMaintenancePlayEntry({ mode: "jouer" })).toBe(true);
  expect(isKqMaintenancePlayEntry({ vue: "jouer" })).toBe(true);
  expect(isKqMaintenancePlayEntry({ mode: "jouer", vue: "carnet" })).toBe(false);
  expect(isKqMaintenancePlayEntry({ vue: "carnet" })).toBe(false);
  expect(isKqMaintenancePlayEntry({ mode: "classement" })).toBe(false);
});
