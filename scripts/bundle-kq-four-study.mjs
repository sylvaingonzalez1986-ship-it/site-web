import {build} from "vite";
import {readFile,readdir,writeFile,mkdir} from "node:fs/promises";
import {resolve,join} from "node:path";
const out=resolve("output/kq-four-study/build");
const output=resolve("output/kq-four-study/index.html");
await build({configFile:false,publicDir:false,base:"./",logLevel:"warn",resolve:{alias:{"@":resolve("src")}},
 build:{outDir:out,emptyOutDir:true,rollupOptions:{input:resolve("scripts/fixtures/kq-four-study/index.html"),output:{inlineDynamicImports:true}}}});
const assets=await readdir(join(out,"assets"));
const js=await readFile(join(out,"assets",assets.find(x=>x.endsWith(".js"))),"utf8");
const css=await readFile(join(out,"assets",assets.find(x=>x.endsWith(".css"))),"utf8");
let html=await readFile(join(out,"scripts/fixtures/kq-four-study/index.html"),"utf8");
html=html.replace(/<link rel="stylesheet"[^>]+>/,()=>`<style>${css}</style>`);
html=html.replace(/<script type="module"[^>]*src="[^"]+"[^>]*><\/script>/,()=>`<script type="module">${js.replace(/<\/script/gi,"<\\/script")}</script>`);
await mkdir(resolve("output/kq-four-study"),{recursive:true});
await writeFile(output,html);
console.log(output,Buffer.byteLength(html));
