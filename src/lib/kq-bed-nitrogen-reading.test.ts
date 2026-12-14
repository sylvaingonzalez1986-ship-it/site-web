import {describe,expect,it} from "vitest";
import {getKqBedNitrogenReading} from "./kq-bed-nitrogen-reading";
const start={released:12,absorbed:0,available:12,threshold:12,lastSaved:false,tracking:true};
describe("Azote du paillage : le relevé ne confond pas historique et solde",()=>{
 it("déduit le seuil restant sans créer de points",()=>{
  expect(getKqBedNitrogenReading(start)?.remaining).toBe(0);
  expect(getKqBedNitrogenReading({...start,released:14,available:2,absorbed:12,lastSaved:true}))
   .toMatchObject({available:2,absorbed:12,remaining:10,lastSaved:true});
 });
 it("distingue l’ancien couvert d’un stock existant",()=>{
  expect(getKqBedNitrogenReading({...start,tracking:false})?.available).toBe(12);
  expect(getKqBedNitrogenReading(undefined)).toBeNull();
 });
 it("n’affiche pas un solde incohérent comme un stock utilisable",()=>{
  expect(getKqBedNitrogenReading({...start,available:13})).toBeNull();
  expect(getKqBedNitrogenReading({...start,threshold:0})).toBeNull();
 });
});
