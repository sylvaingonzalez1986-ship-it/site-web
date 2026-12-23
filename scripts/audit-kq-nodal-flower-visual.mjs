import {createServer} from "vite";
import {createCanvas,loadImage} from "@napi-rs/canvas";
import {mkdir,writeFile} from "node:fs/promises";
import {resolve} from "node:path";
const out=resolve(process.env.KQ_PLANT_EVIDENCE??"output/nodal-flower");
await mkdir(out,{recursive:true});
globalThis.document={createElement:()=>createCanvas(1,1)};
const server=await createServer({configFile:false,server:{middlewareMode:true,watch:null},resolve:{alias:{"@":process.cwd()+"/src"}}});
try {
 const {initialStudy,branches,advance,flower,exposure}=await server.ssrLoadModule("/src/components/placard/kq-four-study.ts");
 const {naturalStudy}=await server.ssrLoadModule("/src/components/placard/kq-plant-habit.ts");
 const {withNodalFlowerModel}=await server.ssrLoadModule("/src/components/placard/kq-plant-nodal.ts");
 const {createPlantArt}=await server.ssrLoadModule("/src/components/placard/kq-plant-art.ts");
 const flowers=await Promise.all(["debut","formation","pleine","fin"].map(k=>loadImage("public/placard/sol-vivant/floraison-"+k+".webp")));
 const renderer=createPlantArt(undefined,flowers);
 const sheet=createCanvas(1440,2330),c=sheet.getContext("2d");
 c.fillStyle="#f8efd2";c.fillRect(0,0,1440,2330);
 c.fillStyle="#15392e";c.font="bold 35px sans-serif";c.fillText("Kanab Quest · Floraison par nœud",42,60);
 c.font="24px sans-serif";c.fillText("Simulation fictive · mêmes états initiaux, mêmes relevés de jeu",44,95);
 let baseline=naturalStudy(initialStudy()), trial=withNodalFlowerModel(naturalStudy(initialStudy()));
 for(let i=0;i<17;i++){baseline=advance(baseline);trial=advance(trial);}
 baseline=flower(baseline,true);trial=flower(trial,true);
 let current=0; const stats=[];
 for(const [j,[label,tick]] of [["Premiers signes",2],["Formation",6],["Développement avancé",12]].entries()){
  for(;current<tick;current++){baseline=advance(baseline);trial=advance(trial);}
  const e=exposure(trial);stats.push({reading:tick,sites:e.nodal.length,formed:e.nodal.filter(n=>n.bloom>0).length,
   min:Math.min(...e.nodal.map(n=>n.bloom)),max:Math.max(...e.nodal.map(n=>n.bloom)),
   budget:e.budget,spent:e.spent,mass:e.mass});
  for(const [i,s] of [baseline,trial].entries()){
   const x=i*720,y=125+j*725;
   c.fillStyle="#173a32";c.fillRect(x+12,y+50,696,650);
   c.fillStyle="#163b31";c.font="bold 29px sans-serif";c.fillText((i?"Modèle individuel":"Rendu V1")+" · "+label,x+24,y+31);
   c.save();c.translate(x,y+47);c.scale(1,1.08);renderer.draw(c,s,branches(s),"","",{late:j===2,n:0,p:0,k:0,mg:0,nutritionLoss:0});c.restore();
  }
 }
 await writeFile(resolve(out,"floraison-par-noeud.png"),sheet.toBuffer("image/png"));
 await writeFile(resolve(out,"temoin.json"),JSON.stringify(stats,null,2));
} finally {await server.close()}
