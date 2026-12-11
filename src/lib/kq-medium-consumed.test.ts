import {expect,it} from "vitest";
import {getKqBedConsumedValue} from "./kq-medium-recipes";

it("prices quantities actually used, without pricing a kit-only ingredient or charging the player",()=>{
 expect(getKqBedConsumedValue([
  {code:"base",required:241000,onHand:125000,packSize:25000,packs:5,packCents:1290,unit:"mL"},
  {code:"biochar",required:500,onHand:2000,packSize:1000,packs:0,packCents:690,unit:"g"},
  {code:"compost",required:20000,onHand:20000,packSize:null,packs:0,packCents:null,unit:"mL"},
 ])).toEqual({pricedCents:12781,unpriced:["compost"]});
});
