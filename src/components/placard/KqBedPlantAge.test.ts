import {describe,expect,it} from "vitest";
import {getKqBuddieCultivationProfile} from "../../lib/kanab-quest-buddie-cultivation";
import {KQ_FAST_GAME_DAY_MS,KQ_LEGACY_GAME_DAY_MS as day} from "../../lib/kanab-quest-game-clock";
import {accelerateKqCultureCycle,createKqCultureCycle,getKqCultureAgeDays} from "../../lib/kanab-quest-culture-cycle";
import {bedPlantAge} from "./KqBedPlantAge";

const plantedAt=Date.UTC(2026,1,1,8);
const input={plantedAt,businessStartedAt:new Date(plantedAt).toISOString(),profile:getKqBuddieCultivationProfile("HH2026-002",2)};
const cycle=createKqCultureCycle(input);
const scheduled=Date.parse(cycle.events[4].opensAt);
const total=getKqCultureAgeDays(cycle,scheduled);
describe("Âge de la plante dans Mon bac",()=>{
 it("compte les jours de jeu révolus depuis le semis, sans arrondir au jour suivant",()=>{
  expect(bedPlantAge(cycle,plantedAt)).toEqual({days:0,planned:total});
  expect(bedPlantAge(cycle,plantedAt+day-1)?.days).toBe(0);
  expect(bedPlantAge(cycle,plantedAt+day)?.days).toBe(1);
  const bloom=Date.parse(cycle.events[2].opensAt);
  expect(bedPlantAge(cycle,bloom)?.days).toBe(getKqCultureAgeDays(cycle,bloom));
 });
 it("suit le calendrier accéléré même après un changement de cadence",()=>{
  const fast=createKqCultureCycle({...input,accelerated:true});
  expect(bedPlantAge(fast,plantedAt+12*KQ_FAST_GAME_DAY_MS)).toEqual({days:12,planned:total});
  const at=plantedAt+11*day;
  const switched=accelerateKqCultureCycle(cycle,at);
  expect(bedPlantAge(switched,at+5*KQ_FAST_GAME_DAY_MS)).toEqual({days:16,planned:total});
 });
 it("respecte la durée propre au lot et continue à compter si la récolte attend",()=>{
  const outside=createKqCultureCycle({...input,mode:"outdoor"});
  expect(bedPlantAge(outside,plantedAt)?.planned).toBe(getKqCultureAgeDays(outside,Date.parse(outside.events[4].opensAt)));
  expect(bedPlantAge(cycle,scheduled+day)?.days).toBe(total+1);
 });
 it("ne confond pas l’absence de date avec le jour zéro et s’efface après récolte",()=>{
  for(const time of [undefined,NaN,plantedAt-1])expect(bedPlantAge(cycle,time)).toBeNull();
  expect(bedPlantAge(undefined,plantedAt)).toBeNull();
  expect(bedPlantAge({...cycle,plantedAt:""},plantedAt)).toBeNull();
  expect(bedPlantAge({...cycle,harvestedAt:cycle.events[4].opensAt},scheduled)).toBeNull();
  expect(bedPlantAge({...cycle,events:[]},plantedAt)).toEqual({days:0,planned:null});
 });
});
