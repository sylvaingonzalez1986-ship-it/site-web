import {expect, it} from "vitest";
import {kqInputLabel, withKqInputLabel, withKqMediumLabels} from "./kq-input-labels";
import type {KqMediumSnapshot} from "../kq-medium-recipes";

it("keeps product codes and inventory data intact when reading old labels",()=>{
 const product={name:"Lombricompost Terralba · 1 kg",code:"CARE-TERRALBA-LC1",availableQuantity:2};
 expect(withKqInputLabel(product)).toEqual({...product,name:"Lombricompost · 1 kg"});
 expect(product.name).toBe("Lombricompost Terralba · 1 kg");
 expect(kqInputLabel("Filtre Terralba 400 µm")).toBe("Filtre 400 µm");
 expect(kqInputLabel("Terralba Olla")).toBe("Olla");
 expect(kqInputLabel("BioBizz CalMag")).toBe("BioBizz CalMag");
});

it("cleans the displayed labels in old batches, recipes and equipment only",()=>{
 const medium={
  rules:{ingredients:{soil:{name:"Terreau Terralba"}},recipes:{kit:{name:"Substrat de semis · Kit Terralba"}},seedKit:{name:"Kit Semis Terralba"}},
  lots:[{name:"Substrat de semis · Kit Terralba",remainingMl:180}],
  olla:{models:{bottle:{name:"Olla bouteille Terralba"}}},
  zones:[{id:"north",name:"Zone Terralba"}],
 } as unknown as KqMediumSnapshot;
 const result=withKqMediumLabels(medium);
 expect(JSON.stringify([result.rules,result.olla,result.lots])).not.toMatch(/terralba/i);
 expect(result.lots[0]).toEqual({name:"Substrat de semis · Kit",remainingMl:180});
 expect(result.zones).toBe(medium.zones);
});
