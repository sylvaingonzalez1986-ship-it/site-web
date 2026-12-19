import {it,expect} from "vitest";
import {isKqBedFoodWeb,kqMicrobialActivity} from "./kq-bed-food-web";

it("distingue un relevé absent, inactif ou invalide",()=>{
 expect(kqMicrobialActivity(undefined)).toBeNull();
 expect(kqMicrobialActivity({at:"t",groups:{},fungi:[0,0,0]})?.score).toBe(0);
 expect(kqMicrobialActivity({at:"t",groups:{},fungi:[1,2,1]})).toBeNull();
 expect(kqMicrobialActivity({at:"t",groups:{},fungi:[1,1,5]})).toBeNull();
});
it("isole la respiration des champignons sans inclure les déjections",()=>{
 expect(kqMicrobialActivity({at:"t",groups:{},returned:10,fungi:[3,0,0]})).toEqual({score:22,total:2,layers:[50,0,0]});
 expect(kqMicrobialActivity({at:"t",groups:{},fungi:[7,5,3]})).toEqual({score:100,total:9,layers:[100,100,100]});
});
it("combine les flux, en gardant visibles des bactéries sans mycélium",()=>{
 const reading={at:"t",groups:{},fungi:[3,0,0] as [number,number,number]};
 expect(kqMicrobialActivity(reading,[2,1,1])).toEqual({
  total:6,score:40,layers:[67,20,25],fungal:[50,0,0],bacterial:[100,50,50]
 });
 expect(kqMicrobialActivity(reading,[2,3,1])).toBeNull();
});

it("refuse les flux bactériens impossibles et accepte un ancien relevé sans les deux champs",()=>{
 const old={version:1,inputs:0,organic:0,soil:0,fungi:[0,0,0],dormant:0,fauna:0,residues:0,respired:0,host:0,symbiosis:0,exports:0,accessP:0,grazed:0,deaths:0,droppings:0};
 expect(isKqBedFoodWeb(old)).toBe(true);
 const current={...old,inputs:5,bacteria:[4,0,1]};
 expect(isKqBedFoodWeb(current)).toBe(false);
 expect(isKqBedFoodWeb({...old,bacterialRespiration:[0,0,0]})).toBe(false);
 expect(isKqBedFoodWeb({...current,bacterialRespiration:[2,1,1]})).toBe(false);
 expect(isKqBedFoodWeb({...current,bacterialRespiration:[2,0,2]})).toBe(false);
 expect(isKqBedFoodWeb({...current,bacterialRespiration:[2,0,1]})).toBe(true);
});
