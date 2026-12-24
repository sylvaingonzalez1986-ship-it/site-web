import {build} from "vite";
import {resolve} from "node:path";
import {mkdir,cp,readdir,readFile,stat} from "node:fs/promises";
const root=process.cwd();
const evidence=JSON.parse(await readFile(resolve(root,"scripts/kq-v4-continuity-preview/evidence.json"),"utf8"));
if(evidence.provenance!=="rpc-verified"||evidence.snapshots?.length!==3||evidence.final?.cycles!==3||evidence.final?.lots?.length!==3)throw new Error("Export refusé : le témoin trois cycles RPC n’est pas validé.");
const out=resolve(root,"../continuity-export");
await build({root,configFile:false,publicDir:false,logLevel:"warn",resolve:{alias:{"@":resolve(root,"src")},dedupe:["react","react-dom"]},
 plugins:[{name:"fixture-next-image",resolveId(id){if(id==="next/image")return "\0fixture-image";},
 load(id){if(id==="\0fixture-image")return 'import{createElement}from"react";export default function Image({priority,fill,unoptimized,...props}){return createElement("img",props)}';}}],build:{outDir:out,emptyOutDir:true,rollupOptions:{input:resolve(root,"scripts/kq-v4-continuity-preview/index.html")}}});
const target=resolve(root,"../preview/.sites-checkout/dist");
await mkdir(resolve(target,"scripts/kq-v4-continuity-preview"),{recursive:true});
await cp(resolve(out,"scripts/kq-v4-continuity-preview/index.html"),resolve(target,"scripts/kq-v4-continuity-preview/index.html"));
await cp(resolve(out,"assets"),resolve(target,"assets"),{recursive:true});
for(const file of await readdir(resolve(out,"assets"))){
 if(!file.endsWith(".js")&&!file.endsWith(".css"))continue;
 const contents=await readFile(resolve(out,"assets",file),"utf8");
 for(const m of contents.matchAll(/\/(?:placard|fonts|materiel-bac)\/[a-zA-Z0-9_./-]+\.(?:webp|png|jpg|svg|woff2)/g)){
  const rel=m[0].slice(1),src=resolve(root,"public",rel),dst=resolve(target,rel);
  if(!src.startsWith(resolve(root,"public")+"/")||!dst.startsWith(target+"/"))continue;
  try{const s=await stat(src);if(s.isFile()){await mkdir(resolve(dst,".."),{recursive:true});await cp(src,dst);}}catch{}
 }
}
console.log("Export d'essai :",target);
