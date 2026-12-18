import {beforeEach,expect,it,vi} from "vitest";
import {withKqBedPbi} from "./kq-bed-pbi-reading-backend";
import {createKqIncidentState} from "@/lib/kanab-quest-incidents";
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
