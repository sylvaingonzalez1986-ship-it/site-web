import type {PGlite} from "@electric-sql/pglite";
import {randomUUID} from "node:crypto";
import {readFileSync} from "node:fs";
import {expect} from "vitest";
import type {KqBedResources} from "../kq-bed-resources";

type Mg = {opening:number;available:number;slow:number;crop:number;waiting:number;exported:number;companions:number};
export async function exerciseMgResidueTrial(db:PGlite,source:KqBedResources,otherSession?:()=>PGlite){
 await db.exec(readFileSync("specs/bac-magnesium-provenance/recette-recyclage.sql","utf8"));
 const crop=source.plant.mg;
 // The real game supplies total uptake. The testimony of two marked points
 // in the retained tissue is fictional; no default split is inferred.
 expect(crop).toBe(8);
 const kept=2;
 const at=(d:number)=>new Date(Date.UTC(2026,0,1+d)).toISOString();
 const base={opening:source.opening.mg+source.inputs.mg,available:source.available.mg,slow:source.slow.mg,
  crop,waiting:0,exported:source.exports.mg,companions:source.companionUptake?.mg??0};
 const seed=async(id:string)=>{
  const run=randomUUID();
  await db.query("INSERT INTO mg_trial.beds(id,active_run,opening,available,slow,crop,exported,companions,last_at) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9)",
   [id,run,base.opening,base.available,base.slow,crop,base.exported,base.companions,at(0)]);
  return run;
 };
 const get=async(sql:string,args:unknown[],conn=db)=>{
  const {rows:[row]}=await conn.query<Mg>(sql,args);
  const {opening,available,slow,crop,waiting,exported,companions}=row;
  expect(available+slow+crop+waiting+exported+companions).toBe(opening);
  return {opening,available,slow,crop,waiting,exported,companions};
 };
 const read=(id:string)=>get("SELECT * FROM mg_trial.beds WHERE id=$1",[id]);
 const project=(id:string,d:number)=>get("SELECT * FROM mg_trial.project($1,$2)",[id,at(d)]);
 const settle=(id:string,d:number,conn=db)=>get("SELECT * FROM mg_trial.settle($1,$2)",[id,at(d)],conn);
 const harvest=(id:string,run:string,amount=kept)=>db.query("SELECT * FROM mg_trial.harvest($1,$2,$3,$4,$5)",[id,run,amount,at(1),at(4)]).then(r=>r.rows[0]);
 const remove=(id:string,run:string,d:number)=>db.query("SELECT * FROM mg_trial.remove($1,$2,$3)",[id,run,at(d)]).then(r=>r.rows[0]);
 const expectedWaiting={...base,crop:0,waiting:kept,exported:base.exported+crop-kept};
 const expectedReleased={...expectedWaiting,waiting:0,available:base.available+kept};
 const expectedExport={...expectedWaiting,waiting:0,exported:base.exported+crop};

 const normal=await seed("normal"), absent=await seed("absent"), removed=await seed("removed"),
  exportRun=await seed("export"), neighbour=await seed("neighbour");
 await expect(harvest("normal",normal,crop+1)).rejects.toThrow("mg_trial_invalid_harvest");
 await expect(harvest("normal",neighbour)).rejects.toThrow("mg_trial_invalid_harvest");
 expect(await read("normal")).toEqual(base);
 const receipt=await harvest("normal",normal);
 expect(receipt).toMatchObject({kept,exported_at_harvest:crop-kept,destination:null});
 expect(await harvest("normal",normal)).toEqual(receipt);
 await expect(harvest("normal",normal,0)).rejects.toThrow("mg_trial_receipt_mismatch");
 await expect(harvest("neighbour",normal)).rejects.toThrow("mg_trial_receipt_mismatch");
 expect(await read("neighbour")).toEqual(base);
 expect(await read("normal")).toEqual(expectedWaiting);

 expect(await settle("normal",2)).toEqual(expectedWaiting);
 expect(await settle("normal",3)).toEqual(expectedWaiting);
 expect(await project("normal",4)).toEqual(expectedReleased);
 expect(await project("normal",9)).toEqual(expectedReleased);
 expect(await read("normal")).toEqual(expectedWaiting);
 if(otherSession){
  const first=otherSession(),second=otherSession();
  try{
   expect(await Promise.all([settle("normal",4,first),settle("normal",4,second)]))
    .toEqual([expectedReleased,expectedReleased]);
  }finally{await first.close();await second.close();}
 }else expect(await settle("normal",4)).toEqual(expectedReleased);
 expect(await settle("normal",4)).toEqual(expectedReleased);
 expect(await settle("normal",9)).toEqual(expectedReleased);
 expect(await harvest("normal",normal)).toMatchObject({kept,destination:"soil"});
 await expect(settle("normal",3)).rejects.toThrow("mg_trial_clock");

 await harvest("absent",absent);
 expect(await settle("absent",9)).toEqual(await read("normal"));
 const closed=await db.query<{effective:string}>("SELECT (settled_at=ready_at)::text effective FROM mg_trial.receipts WHERE run_id=$1",[absent]);
 expect(closed.rows[0].effective).toBe("true");
 await harvest("removed",removed);
 await expect(remove("removed",removed,4)).rejects.toThrow("mg_trial_removal_not_pending");
 const removal=await remove("removed",removed,2);
 expect(removal).toMatchObject({kept,destination:"export"});
 expect(await remove("removed",removed,2)).toEqual(removal);
 expect(await settle("removed",9)).toEqual(expectedExport);
 await harvest("export",exportRun,0);
 expect(await settle("export",9)).toEqual(expectedExport);
 expect(await read("neighbour")).toEqual(base);
 const balance=await db.query<{id:string;result:{taken:number;status:string}}>(`
  SELECT id,public.kq_root_pk_balance(available,0,NULL,$1,$2,false) result
  FROM mg_trial.beds WHERE id IN ('normal','removed') ORDER BY id`,[base.available+kept,at(9)]);
 expect(balance.rows).toMatchObject([
  {id:"normal",result:{taken:base.available+kept,status:"covered"}},
  {id:"removed",result:{taken:base.available,status:"short"}},
 ]);
 const rights=await db.query<{readable:boolean;callable:boolean}>(`
  SELECT has_table_privilege('authenticated','mg_trial.receipts','select') readable,
   has_function_privilege('authenticated','mg_trial.harvest(text,uuid,integer,timestamptz,timestamptz)','execute') callable`);
 expect(rights.rows[0]).toEqual({readable:false,callable:false});
}
