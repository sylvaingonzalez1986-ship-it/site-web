import { expect, it } from "vitest";
import { kqLivingIncidentsEnabled } from "./kanab-quest-incident-release";

it("starts new zoned incident runs in production, without enabling them on shared previews", () => {
  expect(kqLivingIncidentsEnabled(undefined, "production")).toBe(true);
  expect(kqLivingIncidentsEnabled(undefined, "preview")).toBe(false);
  expect(kqLivingIncidentsEnabled(undefined, undefined)).toBe(false);
  expect(kqLivingIncidentsEnabled("1", "preview")).toBe(true);
  expect(kqLivingIncidentsEnabled("0", "production")).toBe(false);
});
