import {describe,expect,it} from "vitest";
import {parseKqMediumRequest,type KqBedPopulationGroup} from "./kq-medium-recipes";
const command={action:"bed-fauna-relocate-one",zoneId:"bac",expectedRevision:2,kind:"epigeic",individualId:36};
const requestKey="00000000-0000-4000-8000-000000000033";
const parse=(overrides:Record<string,unknown>={})=>parseKqMediumRequest({requestKey,...command,...overrides});
describe("déplacement d’un habitant connu du bac",()=>{
 it.each(["epigeic","endogeic","anecic","springtails","woodlice"] satisfies KqBedPopulationGroup[])("garde l'identifiant et la révision pour %s",kind=>{
  expect(parse({kind})).toEqual({requestKey,command:{...command,kind}});
 });
 it("refuse les groupes illustratifs, identifiants invalides et champs superflus",()=>{
  for(const payload of [{kind:"pbi"},{kind:"fungi"},{individualId:0},{individualId:"36"},{individualId:1.2},
    {individualId:2147483648},{expectedRevision:0},{expectedMinutes:0},{placement:{x:450,layer:0}}]){
   expect(parse(payload)).toBeNull();
  }
 });
});
