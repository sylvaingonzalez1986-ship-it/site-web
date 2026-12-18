/** Private, offline witness of the actual Canvas component. Not a game build. */
import {build} from "vite";
import {readFile,readdir,writeFile,mkdir} from "node:fs/promises";
import {resolve,dirname,join} from "node:path";
const root=process.cwd();
const out=resolve(root,"output/bed-training/offline");
await mkdir(out,{recursive:true});
await build({root,configFile:false,publicDir:false,logLevel:"warn",resolve:{alias:{"@":resolve(root,"src")}},
  plugins:[{name:"training-next-image",resolveId(id){if(id==="next/image")return "\0fixture-image";},
  load(id){if(id==="\0fixture-image")return 'import{createElement}from"react";export default function Image({priority,fill,unoptimized,...props}){return createElement("img",props)}';}}],
  build:{outDir:out,emptyOutDir:true,rollupOptions:{input:resolve(root,"scripts/fixtures/kq-bed-training.html"),output:{inlineDynamicImports:true}}}});
const assetFiles=await readdir(join(out,"assets"));
let html=await readFile(join(out,"scripts/fixtures/kq-bed-training.html"),"utf8");
const modules=assetFiles.filter(x=>x.endsWith(".js"));
if(modules.length!==1)throw new Error("Offline witness must be one JS chunk");
const js=await readFile(join(out,"assets",modules[0]),"utf8");
const route=resolve(root,"public/placard/sol-vivant");
const webps={};
async function capture(dir,path){
 for(const f of await readdir(dir,{withFileTypes:true})){
  if(f.isDirectory())await capture(join(dir,f.name),path+f.name+"/");
  else if(f.name.endsWith(".webp")&&!["bac-vivant-v1.webp","plante-chanvre.webp","faune-macro.webp"].includes(f.name))
   webps[path+f.name]="data:image/webp;base64,"+(await readFile(join(dir,f.name))).toString("base64");
 }
}
await capture(route,"/placard/sol-vivant/");
for(const css of assetFiles.filter(x=>x.endsWith(".css"))){
 const cssPath=join(out,"assets",css);
 let body=await readFile(cssPath,"utf8");
 for(const m of [...body.matchAll(/url\(["']?(\/[^)"']+)["']?\)/g)]){
  try{
   const path=resolve(root,"public",m[1].slice(1)),bytes=await readFile(path);
   const mime=path.endsWith(".woff2")?"font/woff2":path.endsWith(".png")?"image/png":path.endsWith(".webp")?"image/webp":null;
   if(mime)body=body.replace(m[0],`url("data:${mime};base64,${bytes.toString("base64")}")`);
  }catch{/* browser fallback colors remain */}
 }
 html=html.replace(/<link rel="stylesheet"[^>]+>/,()=>`<style>${body}</style>`);
}
const map=JSON.stringify(webps).replace(/</g,"\\u003c");
const shim=`<script>(()=>{const assets=${map};const d=Object.getOwnPropertyDescriptor(HTMLImageElement.prototype,"src");Object.defineProperty(HTMLImageElement.prototype,"src",{...d,set(value){d.set.call(this,assets[value]??value)}})})();</script>`;
html=html.replace(/<script type="module"[^>]*src="[^"]+"[^>]*><\/script>/,()=>shim+"<script type=\"module\">"+js.replace(/<\/script/gi,"<\\/script")+"</script>");
const output=resolve(root,process.argv[2]??"output/bed-training/Kanab-Quest-Plante-Interactive.html");
await mkdir(dirname(output),{recursive:true});
// The inline asset payload can move the original meta beyond HTML encoding sniffing.
html=html.replace(/<meta\s+charset=[^>]+>/i,"").replace(/<html\b[^>]*>/i, tag=>tag+'<meta charset="utf-8">');
if(html.toLowerCase().indexOf('<meta charset="utf-8">')>512||!html.includes('<meta charset="utf-8">'))throw new Error("UTF-8 declaration must precede the inline payload");
await writeFile(output,html);
console.log(output,Buffer.byteLength(html));
