/** Export the actual Entrepôt and coupe, with only synthetic browser fixtures. */
import assert from "node:assert/strict";
import {cp,mkdir,readFile,rename,writeFile,rm} from "node:fs/promises";
import {resolve} from "node:path";
import {pathToFileURL} from "node:url";
const root=process.cwd();
const buildEntry=resolve("output/kq-bac-lot-preview-src/index.html");
const dist=resolve(process.argv[2]??"output/kq-bac-lot-preview");
await mkdir(resolve(buildEntry,".."),{recursive:true});
const audit=await readFile("scripts/audit-kq-bed-warehouse-immersion.mjs","utf8");
const index=audit.indexOf("const temp=resolve");
assert(index>0);
const prefix=audit.slice(0,index);
const outer=prefix+String.raw`
source=source.replace("import { createServer, transformWithOxc }","import { createServer, build, transformWithOxc }");
source=source.replace("const server = await createServer({","const server = await build({");
source=source.replace("await server.listen();","");
source=source.replace("const query=new URLSearchParams(location.search);","const query=new URLSearchParams(location.search);query.set('compact','');");
source=source.replace("const fetchOriginal=window.fetch.bind(window);","const originalFetch=window.fetch.bind(window);const fetchOriginal=(input,init)=>{const u=new URL(String(input),location.origin);if(u.origin!==location.origin||u.pathname.startsWith('/api/'))return Promise.resolve(Response.json({error:'Hors de cette partie témoin.'},{status:403}));return originalFetch(input,init);};");
source=source.replace("window.fetch=async(url,init={})=>{","window.fetch=async(url,init={})=>{if(init.method && init.method!=='GET')return Response.json({error:'Aperçu en lecture seule.'},{status:403});");
source=source.replace("id in modules","id==='/fixture-entry.jsx' || id in modules").replace("return '\\0'+id;if", "return '\\0'+(id==='/fixture-entry.jsx'?'warehouse-v4-entry':id);if");
source=source.replace("publicDir: resolve(root, 'public')","publicDir:false,base:'./',build:{outDir:__DIST,emptyOutDir:true,reportCompressedSize:false,rollupOptions:{input:__ENTRY}},define:{'process.env.NEXT_PUBLIC_KQ_FINANCIAL_SUPPORT_URL':'\"\"','process.env.NEXT_PUBLIC_SUPABASE_URL':'\"\"','process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY':'\"\"'}");
assert(source.includes("const server = await build")&&source.includes("warehouse-v4-entry':id")&&source.includes("const originalFetch"));
source=source.replace("__DIST",JSON.stringify(process.env.KQ_NO_REMOTE_DIST)).replace("__ENTRY",JSON.stringify(process.env.KQ_NO_REMOTE_ENTRY));
const fixture=resolve("scripts/.kq-bed-preview-build.mjs");
try{await writeFile(fixture,source);await import(fixture);}finally{await rm(fixture,{force:true});}
`;
const generator=resolve("scripts/.kq-bed-preview-generate.mjs");
await writeFile(buildEntry,`<!doctype html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Mon bac • essai privé</title>
<style>@font-face{font-family:KqDisplay;src:url('/src/app/fonts/BarlowCondensed-Latin-Bold.woff2');font-weight:700 900;font-display:swap}@font-face{font-family:KqBody;src:url('/src/app/fonts/SpaceGrotesk-Latin-Variable.woff2');font-weight:300 700;font-display:swap}:root{--font-display:KqDisplay;--font-body:KqBody;--font-sans:KqBody;color-scheme:light}*{box-sizing:border-box}body{margin:0;background:#163331;color:#f8efd1;font-family:KqBody,system-ui}nav{display:flex;flex-wrap:wrap;align-items:center;gap:.45rem 1rem;margin:auto;max-width:70rem;padding:.65rem 1rem}nav[hidden]{display:none}nav a[aria-current]{background:#e8c775;color:#173a32;padding:.15rem .4rem;border-radius:.2rem;text-decoration:none}nav a{color:inherit;text-underline-offset:.2rem}small{display:block;width:100%;margin-bottom:.2rem}#root{max-width:76rem;margin:auto;color:#182f29}button,input,select{font-family:inherit}</style></head>
<body><nav aria-label="Choisir le bac témoin"><strong>Mon bac • partie fictive</strong><a href="?">Bac habité</a><a href="?faunaCase=extinction">Colonies éteintes</a><a href="?faunaCase=introduced">Nouvelle guilde</a><a href="?faunaCase=refuges">Comparer les refuges</a><a href="?faunaCase=refuges-arroses">Avant / après arrosage</a><a href="?faunaCase=matiere">Suivre l’azote</a><a href="?faunaCase=journal">Journal du bac</a><a href="?companions">Galeries et compagnes</a><small>Ouvre le plan dans l’Entrepôt, puis la zone et « Mon bac ». Dans « Bac est », cherche les habitants en profondeur. Pour comparer les refuges, ouvre « Indices » dans chacun des deux bacs. Les relevés y viennent du moteur de test. Dans « Avant / après », le bac Est montre le résultat du même arrosage. Aucun accès aux vraies sauvegardes.</small></nav>
<nav id="matter-stages" hidden aria-label="Étapes du bilan d’azote" style="background:#21483e"><a href="?faunaCase=matiere&etat=avant">1. Avant décomposition</a><a href="?faunaCase=matiere&etat=disponible">2. Azote disponible</a><a href="?faunaCase=matiere&etat=absorbe">3. Après la culture</a><small>Dans la première zone, ouvre Sol → Paillage → Azote disponible. Le Bac Est montre un ancien couvert.</small></nav>
<script>{const nav=document.getElementById("matter-stages"),q=new URLSearchParams(location.search);nav.hidden=q.get("faunaCase")!=="matiere";for(const a of nav.querySelectorAll("a"))if(new URL(a.href).searchParams.get("etat")===(q.get("etat")||"avant"))a.setAttribute("aria-current","step");}</script>
<nav id="timeline-help" hidden aria-label="Parcours du journal"><a href="?faunaCase=journal">Retour après absence</a><a href="?faunaCase=journal&vue=apres">Après arrosage</a><small>Dans la première zone, ouvre « Mon bac », « Voir de près » puis « Relevés ». Le bac Est sert de témoin sans événements. Les relevés de cet appareil restent séparés du journal enregistré.</small></nav>
<script>document.getElementById("timeline-help").hidden=new URLSearchParams(location.search).get("faunaCase")!=="journal";</script>
<nav id="companion-help" hidden aria-label="Comparer les observations des compagnes" style="background:#21483e"><a href="?companions&amp;observation=earlier">Avant</a><a href="?companions">Après</a><small>Zone 01 → Mon bac → Voir de près. Le menu « Observer… » présente l’alysson et la galerie de surface. Ces deux états sont des témoins fictifs, pas une partie sauvegardée. L’aperçu ne peut pas faire d’achat.</small></nav>
<script>document.getElementById("companion-help").hidden=!new URLSearchParams(location.search).has("companions");</script>
<div id="root" data-kq-skin="estran"></div><script type="module" src="/fixture-entry.jsx"></script><script>document.addEventListener("click",event=>{const a=event.target.closest("#root a[href]");if(!a)return;event.preventDefault();},{capture:true});</script></body></html>`);
process.env.KQ_NO_REMOTE_DIST=dist;process.env.KQ_NO_REMOTE_ENTRY=buildEntry;
try {await writeFile(generator,outer);await import(pathToFileURL(generator).href);} finally {await rm(generator,{force:true});}
const nested=resolve(dist,"output/kq-bac-lot-preview-src/index.html");
await rename(nested,resolve(dist,"index.html"));
const htmlPath=resolve(dist,"index.html");
const html=await readFile(htmlPath,"utf8");
await writeFile(htmlPath,html.replaceAll("../../assets/","./assets/"));
const allow=["placard/soil","placard/sol-vivant","placard/ui","placard/warehouse-v2","placard/warehouse-v3","placard/warehouse-v4","placard/warehouse-room-v1.webp","placard/warehouse-sprites-v1.webp","materiel-bac/jardiflo-cp10010040.webp"];
for(const file of allow) {
 await mkdir(resolve(dist,file,".."),{recursive:true});
 await cp(resolve(root,"public",file),resolve(dist,file),{recursive:true,dereference:true});
}
console.log("Aperçu généré :",dist);
