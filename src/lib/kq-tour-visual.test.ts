import {describe,it,expect} from "vitest";
import type {KqStaffTask} from "./kanab-quest-staff-types";
import {kqVisualTourSummary,kqVisualTourVisits} from "./kq-tour-visual";
const leg=(status:KqStaffTask["status"],part=1):KqStaffTask=>({id:"l"+part,employeeId:"player",kind:"sales",skill:"sales",cityId:"rennes",hours:2,startedAt:"2026-12-05T09:00:00Z",completesAt:"2026-12-05T11:00:00Z",day:part,status,trainingCostCents:0,skillLevel:1,tour:{id:"tour",part,parts:2,hotel:null,steps:[],appointments:[{number:part,chance:70}]}});
describe("visual tour receipt",()=>{
 it("does not reveal a result from a running leg even if premature result exists",()=>{
 const l=leg("running");l.result={version:1,salesAttempts:1,partnersGained:1,tourVisits:[{number:1,success:true,shopId:"rennes:1"}]};
 expect(kqVisualTourSummary([l])).toEqual({visits:[{number:1,status:"pending"}],contacts:undefined,attempts:undefined,completed:false});
 });
 it("shows a named contact and a pending next day without inventing calls",()=>{
 const l=leg("completed");l.result={version:1,salesAttempts:1,partnersGained:1,tourVisits:[{number:1,success:true,shopId:"rennes:1"}]};
 const r=kqVisualTourSummary([l,leg("running",2)]);
 expect(r).toMatchObject({contacts:1,attempts:1,completed:false,visits:[{number:1,status:"success",shopId:"rennes:1"},{number:2,status:"pending"}]});
 });
 it("handles old settled visits with no known result",()=>{
 expect(kqVisualTourSummary([leg("completed")])).toMatchObject({contacts:undefined,attempts:undefined,visits:[{number:1,status:"awaiting"}]});
 });
 it("does not turn a miss, anonymized contact, or different city ID into a shop",()=>{
 const l=leg("completed");l.result={version:1,salesAttempts:3,partnersGained:2,tourVisits:[{number:1,success:false,shopId:"rennes:1"},{number:2,success:true},{number:3,success:true,shopId:"brest:1"}]};
 expect(kqVisualTourVisits([l])).toEqual([{number:1,status:"miss"},{number:2,status:"success"},{number:3,status:"success"}]);
 expect(kqVisualTourSummary([l])).toMatchObject({contacts:2,attempts:3});
 });
});
