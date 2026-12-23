/** Deterministic game-only geometry/score witness; never reads an account. */
import assert from "node:assert/strict";
import {createServer} from "vite";
import {mkdir,writeFile} from "node:fs/promises";
import {resolve} from "node:path";
const out=resolve(process.env.KQ_PLANT_EVIDENCE??"output/nodal-flower");
await mkdir(out,{recursive:true});
const server=await createServer({configFile:false,server:{middlewareMode:true,watch:null},resolve:{alias:{"@":resolve("src")}},optimizeDeps:{noDiscovery:true,include:[]}});
try{
 const {initialStudy,advance,exposure,branches,flower,section,orient,defoliate}=await server.ssrLoadModule("/src/components/placard/kq-four-study.ts");
 const {naturalStudy}=await server.ssrLoadModule("/src/components/placard/kq-plant-habit.ts");
 const {withNodalFlowerModel,nodalAttachments}=await server.ssrLoadModule("/src/components/placard/kq-plant-nodal.ts");
 const grow=(s,n)=>{for(let i=0;i<n;i++)s=advance(s);return s;};
 const fixtures=[
  ["intact",s=>s],
  ["axe déplacé",s=>orient(s,"1",-.3)],
  ["axe raccourci",s=>section(s,"2",1)],
  ["feuille retirée",s=>defoliate(s,"base@0")],
 ];
 const results=[];
 for(const [name,gesture] of fixtures){
  const legacy=naturalStudy(initialStudy()), trial=withNodalFlowerModel(naturalStudy(initialStudy()));
  const start=[legacy,trial].map(s=>flower(grow(gesture(grow(s,8)),9),true));
  const result=start.map(s=>{
   let maxOverspend=0;
   for(let i=0;i<12;i++){
    const e=exposure(s);
    maxOverspend=Math.max(maxOverspend,e.spent-e.budget);
    assert.ok(e.spent<=e.budget+1e-8);
    s=advance(s);
   }
   const e=exposure(s),keys=new Set(branches(s).flatMap(nodalAttachments).map(n=>n.id));
   if(s.nodalFloral)assert.ok(Object.keys(s.nodalFloral.sites).every(id=>keys.has(id)));
   assert.ok(e.mass<=branches(s).reduce((a,b)=>a+b.scale,0)+1e-8);
   return {mass:e.mass,uniformity:e.uniformity,quality:e.quality,groups:Object.keys(s.nodalFloral?.sites??{}).length,maxOverspend};
  });
  const replay=grow(JSON.parse(JSON.stringify(start[1])),12);
  assert.deepEqual(replay,grow(start[1],12));
  results.push({fixture:name,legacy:result[0],nodal:result[1]});
 }
 await writeFile(resolve(out,"balance.json"),JSON.stringify(results,null,2));
 console.log(JSON.stringify(results));
}finally{await server.close()}
