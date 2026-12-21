// Facultatif : fournit ARENA_PLAYWRIGHT et ARENA_CHROME comme la recette de l’Arène.
// Monte le vrai panneau React dans une route locale fictive et interdit tout appel API.
import assert from "node:assert/strict";
import {createServer} from "vite";
const entry="/__loic_fixture_entry.js";
const vite=await createServer({configFile:false,optimizeDeps:{noDiscovery:true,include:["react","react-dom/client","react/jsx-dev-runtime"]},server:{host:"127.0.0.1",port:0},plugins:[{
 name:"loic-fixture",
 enforce:"pre",
 resolveId(id){if(id===entry||id==="next/link")return "\0"+id},
 load(id){
  if(id==="\0next/link")return 'import React from "react";export default function Link(props){return React.createElement("a",props)}';
  if(id==="\0"+entry)return `import React from "react";
  import {createRoot} from "react-dom/client";
  import {KqLoicTable} from "/src/components/placard/KqLoicTable.tsx";
  createRoot(document.querySelector("#root")).render(React.createElement(KqLoicTable,{owner:"fixture"}));`;
 },
 configureServer(server){
  server.middlewares.use(async(req,res,next)=>{
   if(req.url?.startsWith("/api/")){res.writeHead(500).end("Aucun appel API autorisé dans l’exercice");return;}
   if(new URL(req.url??"/","http://localhost").pathname!=="/arene/placard")return next();
   const html=await server.transformIndexHtml(req.url,'<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><div id="root"></div><script type="module" src="'+entry+'"></script>');
   res.setHeader("Content-Type","text/html").end(html);
  });
 }
}]});
await vite.listen();
const url="http://127.0.0.1:"+vite.httpServer.address().port;
const {chromium,webkit,devices}=await import(process.env.ARENA_PLAYWRIGHT||"playwright");
const isWebKit=process.env.ARENA_ENGINE==="webkit";
const browser=await (isWebKit?webkit:chromium).launch(!isWebKit&&process.env.ARENA_CHROME?{executablePath:process.env.ARENA_CHROME}:{});
const launch="/arene/placard?view=competition&guide=loic-dice";
const proofKey="kq:loic:dice:proof:v1:fixture";
try {
 const context=await browser.newContext({...devices["iPhone 13"],viewport:{width:isWebKit?390:320,height:740}});
 const p=await context.newPage(),errors=[],api=[];
 p.on("pageerror",error=>errors.push(String(error)));
 p.on("request",request=>{if(new URL(request.url()).pathname.startsWith("/api/"))api.push(request.url())});
 await context.route("**/*",route=>route.request().url().startsWith(url+"/")?route.continue():route.abort());
 const click=async act=>{await p.waitForTimeout(320);await p.locator('[data-act="'+act+'"]').tap()};
 const key=()=>p.evaluate(key=>localStorage.getItem(key),proofKey);
 const entry=async()=>{await p.getByRole("button",{name:/Jouer les six étapes|Reprendre l’exercice|Refaire l’exercice/}).tap();await p.locator("section.pass, section.table").waitFor();};
 await p.goto(url+launch);await entry();
 await p.getByText("Buddie et six Bottes de prêt", {exact:false}).waitFor();
 assert.equal(await key(),null);
 await click("loicStart9");
 await p.locator(".table.play7").waitFor();
 await click("slot-0");await click("slot-1");
 for(let i=0;i<5;i++){
  await click("lock");await p.locator(".table.revealed").waitFor();
  if(i<4){await click("next");await p.locator(".table.play7").waitFor()}
 }
 assert.equal(await key(),null);
 await click("menu");await click("loicExit9");
 await p.getByText("5 étapes sur 6 validées.").waitFor();
 assert.equal(await key(),null);
 await p.reload();await entry();
 await p.locator(".table.revealed").waitFor();
 assert.equal(await p.evaluate(()=>g.at),5);
 await click("next");await p.locator(".table.play7").waitFor();
 assert.equal(await p.evaluate(()=>g.at),5);
 await click("lock");await p.getByText("Six étapes terminées", {exact:false}).waitFor();
 await click("loicExit9");await p.getByText("Exercice terminé · 6 étapes sur 6.").waitFor();
 const id=await key();assert.match(id,/^loic-v9:[a-z0-9-]+$/);
 await p.reload();await p.getByText("Exercice terminé · 6 étapes sur 6.").waitFor();assert.equal(await key(),id);
 assert.deepEqual(api,[]);assert.deepEqual(errors,[]);
 assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>document.documentElement.clientWidth),false);
 console.log(isWebKit?"WebKit":"Chromium","— aucun Buddie, aucun appel serveur ; retour/rechargement à 5/6 sans preuve ; 6/6, preuve unique.");
} finally {
 await browser.close();await vite.close();
}
