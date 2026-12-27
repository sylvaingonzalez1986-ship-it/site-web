import {describe,expect,it} from "vitest";
import {kqBedArtHour} from "./kq-v3-lumiere";
import {KQ_FAST_GAME_DAY_MS,KQ_LEGACY_GAME_DAY_MS} from "@/lib/kanab-quest-game-clock";
const start=Date.parse("2026-12-27T00:00:00Z"),plantedAt=new Date(start).toISOString();
describe("Horloge uniquement graphique du bac V3",()=>{
 it("ne déduit aucune heure si la lecture ou la culture manque",()=>{
  expect(kqBedArtHour(undefined,start)).toBeUndefined();
  expect(kqBedArtHour({plantedAt},undefined)).toBeUndefined();
  expect(kqBedArtHour({plantedAt},NaN)).toBeUndefined();
  expect(kqBedArtHour({plantedAt:"inconnue"},start)).toBeUndefined();
  expect(kqBedArtHour({plantedAt,spedUpAt:"inconnue"},start)).toBeUndefined();
  expect(kqBedArtHour({plantedAt},start-1)).toBeUndefined();
 });
 it("respecte l'horloge existante, y compris le passage accéléré",()=>{
  expect(kqBedArtHour({plantedAt},start)).toBe(8);
  expect(kqBedArtHour({plantedAt},start+KQ_LEGACY_GAME_DAY_MS/2)).toBe(20);
  expect(kqBedArtHour({plantedAt},start+KQ_LEGACY_GAME_DAY_MS)).toBe(8);
  const cycle=Object.freeze({plantedAt,spedUpAt:new Date(start+KQ_LEGACY_GAME_DAY_MS/2).toISOString()});
  expect(kqBedArtHour(cycle,start+KQ_LEGACY_GAME_DAY_MS/2+KQ_FAST_GAME_DAY_MS/2)).toBe(8);
  expect(cycle.plantedAt).toBe(plantedAt);
 });
});
