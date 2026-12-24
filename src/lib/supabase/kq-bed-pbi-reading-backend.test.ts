import {beforeEach,expect,it,vi} from "vitest";
import {withKqBedPbi} from "./kq-bed-pbi-reading-backend";
import {createKqIncidentState} from "@/lib/kanab-quest-incidents";
import {createKqCultureCycle} from "@/lib/kanab-quest-culture-cycle";
import {getKqBuddieCultivationProfile} from "@/lib/kanab-quest-buddie-cultivation";
import {getKqPlantView,getKqRootDemandPermille} from "@/lib/kq-plant-care";
import {defoliate} from "@/components/placard/kq-four-study";
import type {KqMediumSnapshot} from "@/lib/kq-medium-recipes";
const m=vi.hoisted(()=>({from:vi.fn(),select:vi.fn(),eq:vi.fn(),is:vi.fn(),limit:vi.fn(),clock:vi.fn(),settle:vi.fn()}));
vi.mock("./admin",()=>({createSupabaseServiceClient:()=>({from:m.from})}));
vi.mock("./kanab-quest-culture-cycle-backend",()=>({settleKqCultureCycles:m.clock}));
vi.mock("./kanab-quest-incidents-backend",()=>({settleKqIncidents:m.settle}));
const state={zones:[{id:"z1",running:true},{id:"z2",running:false}],livingSoil:{beds:{z1:{area:1},z2:{area:2}}}} as unknown as KqMediumSnapshot;
beforeEach(()=>{
 vi.clearAllMocks();m.from.mockReturnValue(m);m.select.mockReturnValue(m);m.eq.mockReturnValue(m);m.is.mockReturnValue(m);
 m.limit.mockResolvedValue({data:[{id:"run",incidentVersion:"1",simulation:createKqIncidentState(10)}],error:null});
 m.clock.mockResolvedValue({serverNow:"2026-12-16",businessStartedAt:"2026-12-01"});
});
it("reads the exact owned active zone after the existing clock settlement",async()=>{
 const data=await withKqBedPbi("account",state,"z1");
 expect(m.settle).toHaveBeenCalledWith("account",{serverNow:"2026-12-16",businessStartedAt:"2026-12-01"});
 expect(m.eq.mock.calls).toEqual([["user_id","account"],["warehouse_zone_id","z1"],["status","active"]]);
 expect(data.livingSoil?.beds.z1.pbi).toEqual({status:"current",releases:[]});
 expect(data.livingSoil?.beds.z2).toEqual(state.livingSoil?.beds.z2);
});
it("skips inactive or unavailable zones and preserves the snapshot on a failed or ambiguous read",async()=>{
 expect(await withKqBedPbi("account",state,"z2")).toBe(state);
 expect(await withKqBedPbi("account",state,"unknown")).toBe(state);
 expect(m.from).not.toHaveBeenCalled();
 m.limit.mockResolvedValueOnce({data:null,error:{message:"database unavailable"}});
 expect((await withKqBedPbi("account",state,"z1")).livingSoil?.beds.z1).toEqual({area:1,pbi:{status:"unavailable"}});
 m.limit.mockResolvedValueOnce({data:[{id:"a"},{id:"b"}],error:null});
 expect((await withKqBedPbi("account",state,"z1")).livingSoil?.beds.z1.pbi).toEqual({status:"unavailable"});
});

it("projette le feuillage de la seule zone active et ne transmet jamais la sauvegarde de taille",async()=>{
 const start="2026-01-02T03:04:05.000Z";
 const cycle=createKqCultureCycle({profile:getKqBuddieCultivationProfile("HH2026-022",2),businessStartedAt:start,plantedAt:Date.parse(start)});
 const at=cycle.events[1].opensAt;
 Object.assign(cycle.events[0],{status:"resolved",openedAt:cycle.events[0].opensAt,settledAt:cycle.events[0].closesAt});
 Object.assign(cycle.events[1],{status:"available",openedAt:at});
 cycle.stage="growth";
 const {tick,study,control}=getKqPlantView(cycle,Date.parse(at));
 const plant={version:2 as const,revision:1,zoneId:"z1",checkpoint:{tick,study:defoliate(study,"base@0"),control},
  last:{tick,command:{kind:"defoliate" as const,id:"base@0"}}};
 const expected=getKqRootDemandPermille(cycle,plant,2,Date.parse(cycle.events[2].opensAt));
 expect(expected).toBeLessThan(1000);
 m.clock.mockResolvedValue({serverNow:at,businessStartedAt:start});
 const row={id:"run",cycle,plant,rules:"3",warehouse:"2"};
 m.limit.mockResolvedValueOnce({data:[row],error:null});
 const snapshot=await withKqBedPbi("account",state,"z1");
 expect(snapshot.livingSoil?.beds.z1.cultureObservation).toEqual({runId:"run",cycle,at,nextDemandPermille:expected});
 m.limit.mockResolvedValueOnce({data:[{...row,plant:{...plant,zoneId:"z2"}}],error:null});
 const other=await withKqBedPbi("account",state,"z1");
 expect(other.livingSoil?.beds.z1.cultureObservation).toEqual({runId:"run",cycle,at});
});
