import { describe, expect, it } from "vitest";
import { createKqWarehouseEmpty, createKqWarehouseStarter, type KqWarehouseState } from "./kanab-quest-warehouse";
import { getKqZoneEquipmentEffects } from "./kq-zone-equipment-effects";

const original = createKqWarehouseStarter().zones[0];
const zone = {...original, id:"crop", x:3,y:2,width:2,height:2, active:true, optionCodes:[]};
const far = {...zone,id:"far", x:8,y:8,width:1,height:1};
const climate = {id:"climate",code:"SIM-CLIMATE-UNIT-01",x:1,y:2,assetId:"ac"};
const control = {id:"control",code:"SIM-CONTROL-UNIT-03",x:3,y:1,assetId:"sensor"};
const floor = {...createKqWarehouseEmpty(), zones:[zone,far],roomEquipment:[climate,control]};
const read = (input: KqWarehouseState = floor, options:Parameters<typeof getKqZoneEquipmentEffects>[2] = {}) =>
  getKqZoneEquipmentEffects(input,zone.id,options).effects;
describe("effets du matériel sur le bac",()=>{
  it("affiche chaque famille et pondère les effets par la part de ce bac réellement desservie",()=>{
    const shown=read();
    expect(shown.find(x=>x.id==="climate")).toMatchObject({area:3,zoneArea:4,yieldPercent:.75,qualityPoints:0});
    expect(shown.find(x=>x.id==="climate")?.map).toEqual({width:2,height:2,cells:[{x:0,y:0},{x:0,y:1},{x:1,y:0}]});
    expect(shown.find(x=>x.id==="control")).toMatchObject({area:4,zoneArea:4,yieldPercent:3,qualityPoints:1});
    expect(getKqZoneEquipmentEffects(floor,far.id).effects.some(x=>x.id==="climate" || x.id==="control")).toBe(false);
  });
  it("ne crédite pas deux appareils de la même famille sur la même case",()=>{
    const second={...climate,id:"backup",x:2};
    const shown=read({...floor,roomEquipment:[climate,second,control]});
    expect(shown.filter(x=>x.role==="Climat").reduce((n,x)=>n+(x.area??0),0)).toEqual(4);
  });
  it("distingue l'état inconnu de la panne et réaffecte les cases à l'appareil restant",()=>{
    const backup={...climate,id:"backup",assetId:"backup",x:2};
    const input={...floor,roomEquipment:[climate,backup,control]};
    const a=read(input,{metered:true});
    expect(a.find(x=>x.id==="climate")?.status).toBe("unknown");
    const b=read(input,{metered:true,reports:{ac:{operational:false},backup:{operational:true}}});
    expect(b.find(x=>x.id==="climate")?.status).toBe("broken");
    expect(b.find(x=>x.id==="backup")).toMatchObject({status:"verified",area:4,yieldPercent:1});
  });
  it("ne donne un raccourci de plan qu’à un équipement possédant une cible réelle",()=>{
    const second={...climate,id:"backup",x:2};
    const shown=read({...floor,roomEquipment:[climate,second,control]});
    expect(shown.filter(x=>x.planTarget==="room").map(x=>x.id)).toEqual(["climate","backup","control"]);
    expect(shown.find(x=>x.id==="lamp")?.planTarget).toBe("lighting");
    const legacy=read({...floor,zones:[{...zone,optionCodes:["SIM-CLIMATE-01"]},far]});
    expect(legacy.find(x=>x.id==="module:SIM-CLIMATE-01")).toBeDefined();
    expect(legacy.find(x=>x.id==="module:SIM-CLIMATE-01")?.planTarget).toBeUndefined();
  });
  it("respecte les cloisons et ne montre aucun bonus actif lors d'une coupure",()=>{
    expect(read({...floor,partitions:[{id:"wall",axis:"y",x:2,y:0,length:8}]}).some(x=>x.id==="climate")).toBe(false);
    expect(read(floor,{powerOutage:true}).every(x=>x.status==="off")).toBe(true);
  });
});
