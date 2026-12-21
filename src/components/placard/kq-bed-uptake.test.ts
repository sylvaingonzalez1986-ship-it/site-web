import {describe,expect,it} from "vitest";
import type {KqLivingBed} from "@/lib/kq-medium-recipes";
import type {KqCultureCycle,KqCultureEvent} from "@/lib/kanab-quest-culture-cycle";
import {kqBedRootGeometry} from "./kq-bed-ecosystem-render";
import {kqBedCompanionUptake,kqBedUptake,kqBedUptakePaths,kqBedUptakePoint} from "./kq-bed-uptake";

const at="2026-12-20T08:00:00Z",now=Date.parse(at);
const recorded={at,demand:4,availableBefore:4,credited:0,taken:4,remaining:0,shortStreak:0,
 deficiencyActive:false,status:"covered",observedReturn:0} as const;
const event:KqCultureEvent={kind:"growth",id:"growth",status:"available",openedAt:at,opensAt:at,
 closesAt:"2026-12-20T14:00:00Z",rootNitrogen:{...recorded,surfaceTaken:0},
 rootPK:{p:recorded,k:recorded},rootMg:recorded};
const cycle:KqCultureCycle={version:1,profileVersion:1,plantedAt:"2026-12-19T08:00:00Z",stage:"growth",events:[event]};
const read=(overrides:Partial<KqCultureEvent>)=>kqBedUptake({...cycle,events:[{...event,...overrides}]},true,now);

describe("Prélèvement du stade dans Mon bac",()=>{
 it("affiche les quatre éléments dès la première lecture, même si le sol de surface n’a pas fourni d’azote",()=>{
  expect(read({}).map(r=>r.symbol)).toEqual(["N","P","K","Mg"]);
  expect(read({})[0].taken).toBe(4);
 });
 it("distingue un prélèvement partiel, un blocage et un élément inconnu",()=>{
  const short={...recorded,availableBefore:1,taken:1,shortStreak:1,status:"short" as const};
  const blocked={...recorded,taken:0,remaining:4,status:"access-limited" as const};
  const uptake=read({rootNitrogen:short,rootPK:{p:blocked,k:short},rootMg:undefined});
  expect(uptake).toEqual([{symbol:"N",taken:1,demand:4},{symbol:"P",taken:0,demand:4},{symbol:"K",taken:1,demand:4}]);
  expect(uptake.filter(r=>r.taken>0).map(r=>r.symbol)).toEqual(["N","K"]);
 });
 it("rejette les événements futurs, les dates incohérentes et les chiffres impossibles",()=>{
  expect(read({status:"upcoming"})).toEqual([]);
  expect(read({openedAt:undefined,opensAt:"2026-12-20T09:00:00Z"})).toEqual([]);
  expect(kqBedUptake(cycle,true,now-1)).toEqual([]);
  expect(read({openedAt:"2026-12-19T09:00:00Z"})).toEqual([]);
  for(const taken of [NaN,-1,5,1.2])expect(read({rootMg:{...recorded,taken}})).toHaveLength(3);
 });
 it("ne reporte pas les points sur une autre étape ou après la récolte",()=>{
  expect(kqBedUptake({...cycle,stage:"flowering"},true,now)).toEqual([]);
  expect(kqBedUptake({...cycle,harvestedAt:at},true,now)).toEqual([]);
  expect(kqBedUptake({...cycle,stage:"harvest"},true,now)).toEqual([]);
  expect(kqBedUptake(cycle,false,now)).toEqual([]);
  expect(kqBedUptake(undefined,true,now)).toEqual([]);
 });
 it("part du sol, suit uniquement les segments dessinés et rejoint le pied de la tige",()=>{
  expect(kqBedUptakePaths([])).toEqual([]);
  for(const seed of [1,42,123456]){
   for(const roots of [.02,.30,1]){
    const {paths,collar}=kqBedRootGeometry({seed,roots,branches:roots});
    const previous=new Map(paths.flatMap(p=>p.pts.slice(1).map((v,i)=>[v,p.pts[i]] as const)));
    const tracks=kqBedUptakePaths(paths,610);
    expect(tracks).toHaveLength(4);
    for(const track of tracks){
     expect(track.origin.y).toBeGreaterThan(track.route[0].y);
     expect(track.origin.x).toBeLessThan(562);
     expect(track.route.at(-1)).toBe(collar);
     expect(track.route.slice(0,-1).every((p,i)=>previous.get(p)===track.route[i+1])).toBe(true);
     expect(kqBedUptakePoint(track,0,45)).toEqual(track.origin);
     expect(kqBedUptakePoint(track,.46,45)).toEqual(track.route[0]);
     expect(kqBedUptakePoint(track,.86,45)).toEqual(collar);
     expect(kqBedUptakePoint(track,.94,45).y).toBeLessThan(collar.y);
    }
   }
  }
 });
});

describe("Prélèvement des plantes compagnes dans la coupe",()=>{
 const a={id:"a",container:"bed",stage:"growing",roots:30} as const;
 const companions=[a,{...a,id:"b"},{...a,id:"pot",container:"pot"},{...a,id:"sleep",stage:"senescent"}] as NonNullable<KqLivingBed["companions"]>;
 const nutrients={n:1,p:0,k:0,mg:0};
 const bed={companions,companionMineralReading:{at,plants:[
  {id:"a",taken:nutrients},{id:"b",taken:{...nutrients,n:0,mg:2}},
  {id:"pot",taken:nutrients},{id:"sleep",taken:nutrients},{id:"gone",taken:nutrients}
 ]}};
 it("rattache chaque élément débité à sa vraie racine, sans plant principal",()=>{
  expect(kqBedCompanionUptake(bed,now)).toEqual({"companion:a":["N"],"companion:b":["Mg"]});
 });
 it("n'invente aucun transfert si le reçu manque, est futur, vide ou nul",()=>{
  expect(kqBedCompanionUptake({companions},now)).toEqual({});
  expect(kqBedCompanionUptake(bed,now-1)).toEqual({});
  expect(kqBedCompanionUptake({...bed,companionMineralReading:{at,plants:[]}},now)).toEqual({});
  expect(kqBedCompanionUptake({...bed,companionMineralReading:{at,plants:[
   {id:"a",taken:{n:0,p:-1,k:1.2,mg:0}}
  ]}},now)).toEqual({});
 });
});
