import {describe,expect,it} from "vitest";
import {getKqFaunaOverview} from "./kq-bed-fauna-overview";
import type {KqBedColonies} from "./kq-medium-recipes";

const base:KqBedColonies={worms:{points:1,capacity:4,status:"low"},springtails:{points:1,capacity:4,status:"low"},
 woodlice:{points:0,capacity:4,status:"absent"},observation:{epigeic:"tracked",endogeic:"introduced",anecic:"extinct",springtails:"tracked",woodlice:"unknown"},
 recycleSteady:false,fastCompost:false,canRelocate:false};
describe("visual fauna overview",()=>{
 it("distinguishes the worm guilds without counting individuals",()=>{
  const result=getKqFaunaOverview(base);
  expect(result.worms.info).toBe("1/3 groupes suivis");
  expect(result.worms.marks.map(m=>m.state)).toEqual(["tracked","introduced","extinct"]);
 });
 it("shows a real game index, but no zero when the colony is unknown",()=>{
  const result=getKqFaunaOverview(base);
  expect(result.springtails.index).toEqual({value:1,max:4});
  expect(result.woodlice).toEqual({state:"unknown",info:"À observer",index:null});
  expect(result.fungi.info).toBe("Non relevé");
 });
 it("does not confuse installation, absence and extinction",()=>{
  const r=getKqFaunaOverview({...base,observation:{epigeic:"absent",endogeic:"absent",anecic:"absent",springtails:"introduced",woodlice:"extinct"}});
  expect([r.worms.state,r.springtails.state,r.woodlice.state]).toEqual(["absent","introduced","extinct"]);
  expect(r.springtails.index).toBeNull();
 });
});

it("signale un bac vidé volontairement sans réutiliser l’indice résiduel",()=>{
 const r=getKqFaunaOverview({...base,observation:{epigeic:"vacated",endogeic:"absent",anecic:"absent",springtails:"vacated",woodlice:"absent"}});
 expect(r.worms).toMatchObject({state:"vacated",info:"Déplacés"});
 expect(r.springtails).toEqual({state:"vacated",info:"Déplacés",index:null});
});
