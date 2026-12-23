/** Synthetic game-state settlement checks. No database or live player. */
import assert from "node:assert/strict";
import {createServer} from "vite";
import {mkdir,writeFile} from "node:fs/promises";
import {resolve} from "node:path";
const out=resolve(process.env.KQ_PLANT_EVIDENCE??"output/nodal-flower");
await mkdir(out,{recursive:true});
const server=await createServer({configFile:false,server:{middlewareMode:true,watch:null},resolve:{alias:{"@":resolve("src")}},optimizeDeps:{noDiscovery:true,include:[]}});
try{
 const {initialStudy,advance,orient,section,defoliate}=await server.ssrLoadModule("/src/components/placard/kq-four-study.ts");
 const {naturalStudy}=await server.ssrLoadModule("/src/components/placard/kq-plant-habit.ts");
 const {withNodalFlowerModel}=await server.ssrLoadModule("/src/components/placard/kq-plant-nodal.ts");
 const {settleKqPlantCare}=await server.ssrLoadModule("/src/lib/kq-plant-care.ts");
 const grow=(s,n)=>{for(let i=0;i<n;i++)s=advance(s);return s;};
 const fixtures=[
  ["A",s=>s],
  ["B",s=>orient(s,"1",-.3)],
  ["C",s=>section(s,"2",1)],
  ["D",s=>defoliate(s,"base@0")],
 ];
 const results=[];
 for(const [name,gesture] of fixtures){
  const legacy=naturalStudy(initialStudy()), trial=withNodalFlowerModel(naturalStudy(initialStudy()));
  const receipts=[legacy,trial].map(s=>{
   const base=grow(s,8),study=grow(gesture(base),9),control=grow(base,9);
   const care={version:2,zoneId:"fixture",revision:1,checkpoint:{tick:17,study,control},last:{tick:17,command:{kind:"orient",key:"2",angle:.2}}};
   const receipt=settleKqPlantCare(care);
   assert.deepEqual(settleKqPlantCare(JSON.parse(JSON.stringify(care))),receipt);
   assert.ok(receipt.yieldPercent<=5&&receipt.yieldPercent>=-100);
   assert.ok(receipt.qualityPoints<=2&&receipt.qualityPoints>=-2);
   return receipt;
  });
  if(name==="A")for(const r of receipts){assert.equal(r.yieldPercent,0);assert.equal(r.qualityPoints,0);}
  results.push({fixture:name,legacy:receipts[0],nodal:receipts[1],deltaYield:receipts[1].yieldPercent-receipts[0].yieldPercent,deltaQuality:receipts[1].qualityPoints-receipts[0].qualityPoints});
 }
 await writeFile(resolve(out,"receipts.json"),JSON.stringify(results,null,2));
 console.log(JSON.stringify(results));
}finally{await server.close()}
