/** Offline rehearsal of the actual component using isolated recorded snapshots; no game API. */
import {build} from "vite";
import {readFile,readdir,writeFile,mkdir,stat} from "node:fs/promises";
import {resolve,dirname,join} from "node:path";
const root=process.cwd(),out=resolve(root,"output/situations-v2/offline");
await mkdir(out,{recursive:true});
await build({root,configFile:false,publicDir:false,logLevel:"warn",resolve:{alias:{"@":resolve(root,"src")}},
 plugins:[{name:"fixture-next-image",resolveId(id){if(id==="next/image")return "\0fixture-image";},
 load(id){if(id==="\0fixture-image")return 'import{createElement}from"react";export default function Image({priority,fill,unoptimized,...props}){return createElement("img",props)}';}}],
 build:{outDir:out,emptyOutDir:true,rollupOptions:{input:resolve(root,"scripts/kq-incident-calendar-v2-fixture/index.html"),output:{inlineDynamicImports:true}}}});
const assetFiles=await readdir(join(out,"assets"));
let html=await readFile(join(out,"scripts/kq-incident-calendar-v2-fixture/index.html"),"utf8");
const modules=assetFiles.filter(x=>x.endsWith(".js"));
if(modules.length!==1)throw new Error("Offline witness must be one JS chunk");
const js=await readFile(join(out,"assets",modules[0]),"utf8");
const assets={},cssVariables=new Map();
const types={webp:"image/webp",png:"image/png",jpg:"image/jpeg",svg:"image/svg+xml",woff2:"font/woff2"};
async function capture(path){
 const type=types[path.split(".").at(-1)];
 if(!type||assets[path])return;
 const full=resolve(root,"public",path.slice(1));
 if(!full.startsWith(resolve(root,"public")+"/"))throw new Error("Path outside public");
 try{if((await stat(full)).isFile())assets[path]="data:"+type+";base64,"+(await readFile(full)).toString("base64");}catch{}
}
async function subtree(dir,path){
 for(const f of await readdir(dir,{withFileTypes:true})){
  if(f.isDirectory())await subtree(join(dir,f.name),path+f.name+"/");
  else await capture(path+f.name);
 }
}
await subtree(resolve(root,"public/placard/sol-vivant"),"/placard/sol-vivant/");
await subtree(resolve(root,"public/materiel-bac"),"/materiel-bac/");
await capture("/placard/ui/culture-sprout-still-v2.webp");
await capture("/placard/ui/culture-sprout-grow-v2.png");
// The legacy diorama still belongs to the source repo, but is not used in
// this actual Mon bac canvas rehearsal.
delete assets["/placard/sol-vivant/bac-vivant-v1.webp"];

for(const css of assetFiles.filter(x=>x.endsWith(".css"))){
 let body=await readFile(join(out,"assets",css),"utf8");
 for(const m of [...body.matchAll(/url\(["']?(\/[^)"']+)["']?\)/g)]){
  await capture(m[1]);
  if(assets[m[1]]){
   const value=assets[m[1]];
   if(value.startsWith("data:image/")){
    if(!cssVariables.has(m[1]))cssVariables.set(m[1],"--kq-inline-art-"+cssVariables.size);
    body=body.replace(m[0],"var("+cssVariables.get(m[1])+")");
   }else{body=body.replace(m[0],'url("'+value+'")');delete assets[m[1]];}
  }
 }
 html=html.replace(/<link rel="stylesheet"[^>]+>/,()=>'<style>'+body+'</style>');
}
// Exact game UI assets used by the fixture and relevant screen, not an external catalogue.
for(const m of js.matchAll(/["'](\/(?:placard\/soil|placard\/ui|materiel-bac|placard\/sol-vivant)\/[a-zA-Z0-9_./-]+\.(?:webp|png|jpg|svg))["']/g)){
 const full=resolve(root,"public",m[1].slice(1));
 try{if((await stat(full)).size<100000)await capture(m[1]);}catch{}
}
const map=JSON.stringify(assets).replace(/</g,"\\u003c");
const inlineVars=JSON.stringify(Object.fromEntries(cssVariables)).replace(/</g,"\\u003c");
const shim='<script>(()=>{const assets='+map+';const vars='+inlineVars+';for(const [path,key] of Object.entries(vars))document.documentElement.style.setProperty(key,"url("+assets[path]+")");const d=Object.getOwnPropertyDescriptor(HTMLImageElement.prototype,"src");Object.defineProperty(HTMLImageElement.prototype,"src",{...d,set(value){d.set.call(this,assets[value]??value)}});for(const p of [HTMLImageElement.prototype,HTMLSourceElement.prototype]){const sd=Object.getOwnPropertyDescriptor(p,"srcset");if(sd?.set)Object.defineProperty(p,"srcset",{...sd,set(v){sd.set.call(this,assets[v]??v)}})}const attr=Element.prototype.setAttribute;Element.prototype.setAttribute=function(k,v){if((k==="src"||k==="href"||k.toLowerCase()==="srcset")&&assets[v])v=assets[v];return attr.call(this,k,v)};})();</script>';
// No production URL: the fixture runs only a synthetic deterministic game state.
const source=js;
html=html.replace(/<script type="module"[^>]*src="[^"]+"[^>]*><\/script>/,()=>shim+"<script type=\"module\">"+source.replace(/<\/script/gi,"<\\/script")+"</script>");
html=html.replace(/<meta\s+charset=[^>]+>/i,"").replace(/<html\b[^>]*>/i,tag=>tag+'<meta charset="utf-8">');
const target=resolve(root,process.argv[2]??"output/situations-v2/Kanab-Quest-Situations-V2.html");
await mkdir(dirname(target),{recursive:true});await writeFile(target,html);
console.log(target,Buffer.byteLength(html),Object.keys(assets).length);
